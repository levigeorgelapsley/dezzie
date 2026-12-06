#!/usr/bin/env python3
"""Tests for accounts/server.py: starts it on a free port with a throwaway database and goes through the API.

  python3 accounts/test_server.py        (standard library only)
"""
import itertools
import json
import os
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
GH = 'https://levigeorgelapsley.github.io'
_ips = itertools.count(1)


def new_ip():
    """Each test talks from its own (forwarded) address so the per-IP limits don't leak between tests."""
    n = next(_ips)
    return f'10.0.{n // 250}.{n % 250 + 1}'


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.db = os.path.join(cls.tmp.name, 'test.db')
        cls.port = free_port()
        cls.proc = subprocess.Popen([sys.executable, os.path.join(HERE, 'server.py'), '--port', str(cls.port), '--db', cls.db],
                                    stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        for _ in range(100):
            try:
                socket.create_connection(('127.0.0.1', cls.port), 0.2).close()
                break
            except OSError:
                time.sleep(0.1)
        else:
            raise RuntimeError('server did not start')

    @classmethod
    def tearDownClass(cls):
        cls.proc.terminate()
        out = cls.proc.communicate(timeout=5)[0].decode()
        if 'error' in out.lower() and 'Traceback' in out:
            print(out)
        cls.tmp.cleanup()

    # helpers
    def req(self, method, path, body=None, token=None, ip=None, origin=None, raw=None, headers=None):
        url = f'http://127.0.0.1:{self.port}{path}'
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
        h = {'X-Forwarded-For': ip or self.ip}
        if data is not None:
            h['Content-Type'] = 'application/json'
        if token:
            h['Authorization'] = 'Bearer ' + token
        if origin:
            h['Origin'] = origin
        h.update(headers or {})
        r = urllib.request.Request(url, data=data, method=method, headers=h)
        try:
            with urllib.request.urlopen(r, timeout=10) as resp:
                status, hdrs, text = resp.status, resp.headers, resp.read()
        except urllib.error.HTTPError as e:
            status, hdrs, text = e.code, e.headers, e.read()
            e.close()
        return status, hdrs, (json.loads(text) if text else None)

    def setUp(self):
        self.ip = new_ip()

    def signup(self, name=None, pw='correct horse'):
        name = name or 'u' + uuid.uuid4().hex[:10]
        st, _, j = self.req('POST', '/signup', {'username': name, 'password': pw})
        self.assertEqual(st, 201, j)
        return name, j['token']

    def sql(self, q, *args):
        with sqlite3.connect(self.db) as c:
            c.execute(q, args)

    def rewind(self, name):
        """Pretend the last race was long ago (skips the 60 s cooldown)."""
        self.sql('UPDATE users SET last_race_at = 0 WHERE username = ?', name)

    def report(self, **kw):
        r = dict(map='donegal', mode='solo', laps=2, position=3, finishers=5, time_s=320.5, top_kmh=120,
                 stats=dict(skittled=0, potholes=0, sheep=0, yocks=0, swims=0, cows=0), race_id=uuid.uuid4().hex)
        stats = kw.pop('stats', {})
        r.update(kw)
        r['stats'] = r['stats'] | stats if isinstance(stats, dict) else stats
        return r

    # tests
    def test_health_and_prefix(self):
        for p in ('/', '/dezzie-api', '/dezzie-api/'):
            st, _, j = self.req('GET', p)
            self.assertEqual((st, j['ok']), (200, True))
        st, _, j = self.req('GET', '/dezzie-api/catalogue')
        self.assertEqual(st, 200)
        self.assertEqual(self.req('GET', '/nope')[0], 404)
        self.assertEqual(self.req('GET', '/signup')[0], 405)

    def test_catalogue(self):
        st, _, j = self.req('GET', '/catalogue')
        self.assertEqual(st, 200)
        ups = {u['id']: u for u in j['upgrades']}
        self.assertEqual(set(ups), {'turbo', 'engine', 'tyres', 'pension_tank', 'boost_juice', 'bull_bar', 'horn'})
        self.assertEqual(ups['turbo']['costs'], [150, 400, 900])
        self.assertEqual(ups['turbo']['effect'], {'accel': [1.06, 1.12, 1.20]})
        self.assertEqual(ups['horn']['max'], 1)
        self.assertIn('took_a_dip', [c['id'] for c in j['challenges']])
        self.assertNotIn('test', j['challenges'][0])

    def test_signup_rules(self):
        bad = [('ab', 'longenough'), ('a' * 21, 'longenough'), ('bad name', 'longenough'), ('émile', 'longenough'),
               ('fine_name', 'short'), ('fine_name', 12345678), (None, 'longenough')]
        for name, pw in bad:
            st, _, j = self.req('POST', '/signup', {'username': name, 'password': pw})
            self.assertEqual(st, 400, (name, pw, j))
        name, token = self.signup('Dezzie_' + uuid.uuid4().hex[:6])
        self.assertTrue(len(token) > 30)
        st, _, j = self.req('POST', '/signup', {'username': name.upper(), 'password': 'another one'}, ip=new_ip())
        self.assertEqual(st, 409)
        st, _, j = self.req('GET', '/me', token=token)
        self.assertEqual(j, {'username': name, 'coins': 0, 'coins_earned_total': 0, 'upgrades': {}, 'best': {},
                             'races': 0, 'wins': 0, 'challenges_done': []})

    def test_signup_limit_per_ip(self):
        for _ in range(5):
            self.signup()
        st, hdrs, j = self.req('POST', '/signup', {'username': 'one_too_many', 'password': 'longenough'})
        self.assertEqual(st, 429)
        self.assertTrue(int(hdrs['Retry-After']) > 0)
        self.req('POST', '/signup', {'username': 'one_too_many', 'password': 'longenough'}, ip=new_ip())

    def test_login(self):
        name, _ = self.signup()
        st, _, j = self.req('POST', '/login', {'username': name, 'password': 'wrong password'})
        self.assertEqual(st, 401)
        st, _, j = self.req('POST', '/login', {'username': 'nobody_' + uuid.uuid4().hex[:6], 'password': 'whatever1'})
        self.assertEqual(st, 401)
        st, _, j = self.req('POST', '/login', {'username': name.upper(), 'password': 'correct horse'})
        self.assertEqual(st, 200)
        self.assertEqual(j['profile']['username'], name)
        self.assertEqual(self.req('GET', '/me', token=j['token'])[0], 200)

    def test_login_rate_limit_per_ip(self):
        codes = [self.req('POST', '/login', {'username': f'nobody{i}', 'password': 'whatever1'})[0] for i in range(21)]
        self.assertEqual(codes[:20], [401] * 20)
        self.assertEqual(codes[20], 429)

    def test_login_rate_limit_per_username(self):
        name, _ = self.signup()
        codes = [self.req('POST', '/login', {'username': name, 'password': 'wrong password'}, ip=new_ip())[0] for _ in range(8)]
        self.assertEqual(codes, [401] * 8)
        st, _, _ = self.req('POST', '/login', {'username': name.lower(), 'password': 'correct horse'}, ip=new_ip())
        self.assertEqual(st, 429)   # locked for a while even with the right password, from anywhere

    def test_bearer_and_logout(self):
        name, token = self.signup()
        self.assertEqual(self.req('GET', '/me')[0], 401)
        self.assertEqual(self.req('GET', '/me', token='x' * 43)[0], 401)
        self.assertEqual(self.req('GET', '/me', headers={'Authorization': token})[0], 401)
        _, _, j = self.req('POST', '/login', {'username': name, 'password': 'correct horse'})
        token2 = j['token']
        self.assertEqual(self.req('POST', '/logout', token=token)[0], 200)
        self.assertEqual(self.req('GET', '/me', token=token)[0], 401)
        self.assertEqual(self.req('GET', '/me', token=token2)[0], 200)   # other sessions stay
        with sqlite3.connect(self.db) as c:   # only hashes are stored
            self.assertIsNone(c.execute('SELECT 1 FROM sessions WHERE token_hash = ?', (token2,)).fetchone())

    def test_cors(self):
        for origin in (GH, 'http://localhost:8000', 'https://127.0.0.1:5173', 'http://localhost'):
            st, h, _ = self.req('GET', '/catalogue', origin=origin)
            self.assertEqual((st, h['Access-Control-Allow-Origin']), (200, origin), origin)
            st, h, _ = self.req('OPTIONS', '/race', origin=origin,
                                headers={'Access-Control-Request-Method': 'POST',
                                         'Access-Control-Request-Headers': 'authorization,content-type'})
            self.assertEqual(st, 204)
            self.assertEqual(h['Access-Control-Allow-Origin'], origin)
            self.assertIn('Authorization', h['Access-Control-Allow-Headers'])
            self.assertIn('DELETE', h['Access-Control-Allow-Methods'])
        for origin in ('https://evil.example', 'http://localhost.evil.example', 'https://levigeorgelapsley.github.io.evil.example',
                       'null', 'file://'):
            st, h, _ = self.req('GET', '/catalogue', origin=origin)
            self.assertEqual(st, 403, origin)
            self.assertIsNone(h['Access-Control-Allow-Origin'])
            self.assertEqual(self.req('OPTIONS', '/race', origin=origin)[0], 403, origin)
        st, h, _ = self.req('GET', '/catalogue')   # no Origin (curl, scripts): allowed, no CORS headers
        self.assertEqual(st, 200)
        self.assertIsNone(h['Access-Control-Allow-Origin'])

    def test_race_awards_challenges_daily_and_idempotency(self):
        name, token = self.signup()
        rep = self.report(position=1, time_s=190, top_kmh=172,
                          stats=dict(sheep=12, skittled=30, cows=2, potholes=4, yocks=3))
        st, _, j = self.req('POST', '/race', rep, token=token, origin=GH)
        self.assertEqual(st, 200, j)
        reasons = {a['reason']: a['coins'] for a in j['awarded']}
        self.assertEqual(reasons['Finished the race'], 20)
        self.assertEqual(reasons['1st place'], 100)
        self.assertEqual(reasons['Sheep x12'], 36)
        self.assertEqual(reasons['Pedestrians skittled x30'], 60)
        self.assertEqual(reasons['Cows x2'], 10)
        self.assertEqual(reasons['First race of the day'], 30)
        ch = {a['challenge'] for a in j['awarded'] if 'challenge' in a}
        self.assertEqual(ch, {'first_win', 'speed_150', 'speed_170', 'sheep_10', 'skittled_25', 'dry_win',
                              'quick_donegal', 'win_donegal'})
        self.assertEqual(j['coins'], 256 + 955)
        p = j['profile']
        self.assertEqual((p['coins'], p['coins_earned_total'], p['races'], p['wins']), (1211, 1211, 1, 1))
        self.assertEqual(set(p['challenges_done']), ch)
        self.assertEqual(p['best'], {'top_kmh': 172.0, 'times': {'donegal_2': 190.0}})

        # same race_id again: same answer, nothing more paid (and no cooldown for a resend)
        st, _, j2 = self.req('POST', '/race', rep, token=token)
        self.assertEqual(st, 200)
        self.assertTrue(j2['duplicate'])
        self.assertEqual(j2['awarded'], j['awarded'])
        self.assertEqual(j2['coins'], 1211)

        # cooldown
        st, _, j = self.req('POST', '/race', self.report(), token=token)
        self.assertEqual(st, 429)
        self.assertTrue(j['cooldown'])

        # second race the same day: no daily bonus, no challenges twice; caps on sheep etc.
        self.rewind(name)
        st, _, j = self.req('POST', '/race', self.report(position=1, time_s=195, top_kmh=175,
                                                         stats=dict(sheep=50, skittled=100, cows=20)), token=token)
        self.assertEqual(st, 200, j)
        reasons = {a['reason']: a['coins'] for a in j['awarded']}
        self.assertEqual(reasons, {'Finished the race': 20, '1st place': 100, 'Sheep x30': 90,
                                   'Pedestrians skittled x40': 80, 'Cows x10': 50})
        self.assertEqual(j['coins'], 1211 + 340)

        # next day: daily bonus again; a swim; 2nd place; Cape Town win challenge needs a win, not this
        self.sql("UPDATE users SET last_race_at = 0, last_daily = '2000-01-01' WHERE username = ?", name)
        st, _, j = self.req('POST', '/race', self.report(map='capetown', position=2, finishers=2, time_s=135,
                                                         stats=dict(swims=1)), token=token)
        reasons = {a['reason']: a['coins'] for a in j['awarded']}
        self.assertEqual(reasons, {'Finished the race': 20, '2nd place': 60, 'First race of the day': 30,
                                   'Challenge: Took a dip': 25, 'Challenge: Cape Town under 2:20': 200})
        self.assertEqual(j['profile']['best']['times'], {'donegal_2': 190.0, 'capetown_2': 135.0})

        # alone at the finish: no position bonus, no win
        self.rewind(name)
        st, _, j = self.req('POST', '/race', self.report(position=1, finishers=1), token=token)
        self.assertEqual([a['reason'] for a in j['awarded']], ['Finished the race'])
        self.assertEqual(j['profile']['wins'], 2)

    def test_five_wins(self):
        name, token = self.signup()
        for i in range(5):
            self.rewind(name)
            st, _, j = self.req('POST', '/race', self.report(position=1, laps=1, time_s=160), token=token)
            self.assertEqual(st, 200, j)
            got = [a.get('challenge') for a in j['awarded']]
            self.assertEqual('wins_5' in got, i == 4)
        self.assertEqual(j['profile']['wins'], 5)

    def test_impossible_reports(self):
        name, token = self.signup()
        bad = [dict(time_s=139.9), dict(laps=4, time_s=279), dict(map='capetown', time_s=99), dict(top_kmh=261),
               dict(position=6), dict(position=3, finishers=2), dict(position=0), dict(finishers=6), dict(laps=0),
               dict(laps=1.5), dict(map='mars'), dict(mode='hover'), dict(race_id='short'), dict(race_id='bad id!' * 3),
               dict(stats=dict(sheep=201)), dict(stats=dict(skittled=-1)), dict(stats=dict(cows=2.5)),
               dict(stats=dict(swims=True)), dict(time_s='300'), dict(top_kmh=None), dict(stats=[1, 2])]
        for kw in bad:
            st, _, j = self.req('POST', '/race', self.report(**kw), token=token)
            self.assertEqual(st, 400, (kw, j))
        raw = json.dumps(self.report()).replace('320.5', 'NaN').encode()
        self.assertEqual(self.req('POST', '/race', raw=raw, token=token)[0], 400)
        self.assertEqual(self.req('POST', '/race', raw=b'[1,2]', token=token)[0], 400)
        self.assertEqual(self.req('POST', '/race', raw=b'{not json', token=token)[0], 400)
        self.assertEqual(self.req('POST', '/race', raw=b'{"a":"' + b'x' * 5000 + b'"}', token=token)[0], 413)
        self.assertEqual(self.req('POST', '/race', self.report())[0], 401)
        _, _, me = self.req('GET', '/me', token=token)
        self.assertEqual((me['races'], me['coins']), (0, 0))   # nothing counted, and no cooldown started
        self.assertEqual(self.req('POST', '/race', self.report(), token=token)[0], 200)

    def test_buy(self):
        name, token = self.signup()
        st, _, j = self.req('POST', '/buy', {'upgrade': 'turbo'}, token=token)
        self.assertEqual((st, j['cost'], j['coins']), (402, 150, 0))
        self.assertEqual(self.req('POST', '/buy', {'upgrade': 'rocket'}, token=token)[0], 404)
        self.assertEqual(self.req('POST', '/buy', {'upgrade': 'turbo'})[0], 401)
        self.sql('UPDATE users SET coins = 1000 WHERE username = ?', name)
        st, _, j = self.req('POST', '/buy', {'upgrade': 'turbo'}, token=token)
        self.assertEqual((st, j['upgrade'], j['level'], j['cost'], j['coins']), (200, 'turbo', 1, 150, 850))
        self.assertEqual(j['profile']['upgrades'], {'turbo': 1})
        st, _, j = self.req('POST', '/buy', {'upgrade': 'turbo'}, token=token)
        self.assertEqual((st, j['level'], j['coins']), (200, 2, 450))
        st, _, j = self.req('POST', '/buy', {'upgrade': 'turbo'}, token=token)
        self.assertEqual((st, j['cost']), (402, 900))
        st, _, j = self.req('POST', '/buy', {'upgrade': 'horn'}, token=token)
        self.assertEqual((st, j['level'], j['coins']), (200, 1, 400))
        st, _, j = self.req('POST', '/buy', {'upgrade': 'horn'}, token=token)
        self.assertEqual(st, 409)
        _, _, me = self.req('GET', '/me', token=token)
        self.assertEqual((me['coins'], me['upgrades'], me['coins_earned_total']), (400, {'turbo': 2, 'horn': 1}, 0))

    def test_delete_account(self):
        name, token = self.signup()
        self.req('POST', '/race', self.report(), token=token)
        st, _, _ = self.req('DELETE', '/me', {'password': 'wrong password'}, token=token)
        self.assertEqual(st, 401)
        self.assertEqual(self.req('DELETE', '/me', {'password': 'correct horse'})[0], 401)
        st, _, j = self.req('DELETE', '/dezzie-api/me', {'password': 'correct horse'}, token=token, origin=GH)
        self.assertEqual((st, j['deleted']), (200, True))
        self.assertEqual(self.req('GET', '/me', token=token)[0], 401)
        self.assertEqual(self.req('POST', '/login', {'username': name, 'password': 'correct horse'})[0], 401)
        with sqlite3.connect(self.db) as c:
            for t in ('users', 'sessions', 'races'):
                n = c.execute(f'SELECT COUNT(*) FROM {t} WHERE ' +
                              ('username = ?' if t == 'users' else 'user_id NOT IN (SELECT id FROM users)'),
                              (name,) if t == 'users' else ()).fetchone()[0]
                self.assertEqual(n, 0, t)
        self.signup(name)   # the name is free again

    def test_leaderboard(self):
        a, ta = self.signup()
        b, tb = self.signup()
        self.signup()   # never raced: not listed
        self.sql('UPDATE users SET coins_earned = 999999 WHERE username = ?', b)
        self.req('POST', '/race', self.report(), token=ta)
        self.req('POST', '/race', self.report(), token=tb)
        st, _, j = self.req('GET', '/leaderboard', origin=GH)
        self.assertEqual(st, 200)
        names = [r['username'] for r in j['leaders']]
        self.assertLessEqual(len(names), 20)
        self.assertEqual(names[0], b)
        self.assertIn(a, names)
        self.assertEqual(set(j['leaders'][0]), {'rank', 'username', 'coins_earned_total', 'wins', 'races'})


class SocketActivationTest(unittest.TestCase):
    def test_listen_fds(self):
        """Started the way systemd starts it: the listening socket on fd 3, LISTEN_PID/LISTEN_FDS set."""
        with tempfile.TemporaryDirectory() as tmp, socket.socket() as ls:
            ls.bind(('127.0.0.1', 0))
            ls.listen(8)
            port = ls.getsockname()[1]
            env = dict(os.environ, LISTEN_FDS='1', DEZZIE_DB=os.path.join(tmp, 'sa.db'))
            p = subprocess.Popen(['sh', '-c', 'LISTEN_PID=$$ exec "$0" "$1"', sys.executable, os.path.join(HERE, 'server.py')],
                                 env=env, pass_fds=(3,), preexec_fn=lambda: os.dup2(ls.fileno(), 3),
                                 stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                with urllib.request.urlopen(f'http://127.0.0.1:{port}/dezzie-api/catalogue', timeout=10) as r:
                    self.assertEqual(json.loads(r.read())['currency'], 'quid')
                self.assertTrue(os.path.exists(os.path.join(tmp, 'sa.db')))
            finally:
                p.terminate()
                p.wait(5)


if __name__ == '__main__':
    unittest.main(verbosity=2)
