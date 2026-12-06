#!/usr/bin/env python3
"""Dezzie's Donegal Dash: the online relay.

Pairs two browsers by a four-letter room code and passes their messages back and forth. It runs no game
logic: the host's browser runs the race. Python standard library only (no packages to install).

  python3 relay.py --port 8091      # plain, for testing on the laptop
  (on the Pi it is started by systemd socket activation, see relay/README.md, and it exits by itself after
  IDLE_EXIT seconds with nobody connected, so it uses no memory at all when nobody is playing)

Protocol (text frames, JSON):
  client -> relay, first message: {"t":"host","v":<game version>}  or  {"t":"join","code":"ABCD","v":...}
  relay -> host:  {"t":"room","code":"ABCD"}, later {"t":"peer"} when someone joins
  relay -> guest: {"t":"joined"}
  relay -> either: {"t":"err","msg":...} (then closes), {"t":"left"} when the other one goes
  Once paired, every other message is passed through untouched. {"t":"ka"} keep-alives are dropped.
"""
import argparse
import asyncio
import base64
import hashlib
import json
import os
import secrets
import socket
import struct
import sys
import time

MAX_ROOMS = 30            # rooms open at once
MAX_CONNS = 80            # sockets open at once
MAX_FRAME = 64 * 1024     # biggest message accepted
RATE_MSGS = 150           # messages per second per connection (bucket refill)...
RATE_BURST = 400          # ...and how many it can save up
RATE_BYTES = 300 * 1024   # bytes per second per connection
HELLO_TIMEOUT = 15        # seconds to say host/join
ROOM_TTL = 3 * 3600       # a room lives at most this long
IDLE_TIMEOUT = 90         # close a connection that sends nothing for this long (clients keep-alive every 15 s)
IDLE_EXIT = 600           # socket-activated: exit after this long with no connections
ALLOWED_ORIGINS = ('https://levigeorgelapsley.github.io',)
LOCAL_ORIGIN_HOSTS = ('localhost', '127.0.0.1', '[::1]')
CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'   # no I or O
GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'

rooms = {}        # code -> Room
conns = set()
last_activity = time.monotonic()


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, flush=True)


class Closed(Exception):
    pass


class Conn:
    def __init__(self, reader, writer):
        self.r, self.w = reader, writer
        self.room = None
        self.tokens, self.btokens, self.t = RATE_BURST, RATE_BYTES, time.monotonic()
        self.lock = asyncio.Lock()
        self.closed = False

    async def send(self, text):
        if self.closed:
            return
        data = text.encode() if isinstance(text, str) else text
        n = len(data)
        head = bytes([0x81])
        if n < 126:
            head += bytes([n])
        elif n < 65536:
            head += bytes([126]) + struct.pack('>H', n)
        else:
            head += bytes([127]) + struct.pack('>Q', n)
        try:
            async with self.lock:
                self.w.write(head + data)
                if self.w.transport.get_write_buffer_size() > 1024 * 1024:   # a stuck reader: drop it
                    raise Closed()
                await self.w.drain()
        except Exception:
            self.closed = True

    async def send_json(self, obj):
        await self.send(json.dumps(obj, separators=(',', ':')))

    async def control(self, op, payload=b''):
        try:
            async with self.lock:
                self.w.write(bytes([0x80 | op, len(payload)]) + payload)
                await self.w.drain()
        except Exception:
            self.closed = True

    def charge(self, nbytes):
        now = time.monotonic()
        dt, self.t = now - self.t, now
        self.tokens = min(RATE_BURST, self.tokens + dt * RATE_MSGS) - 1
        self.btokens = min(RATE_BYTES * 2, self.btokens + dt * RATE_BYTES) - nbytes
        return self.tokens >= 0 and self.btokens >= 0

    async def recv(self):
        """The next text/binary message (str or bytes); answers pings; raises Closed."""
        while True:
            h = await self.r.readexactly(2)
            fin, op = h[0] & 0x80, h[0] & 0x0F
            masked, n = h[1] & 0x80, h[1] & 0x7F
            if not masked:
                raise Closed('unmasked')
            if n == 126:
                n = struct.unpack('>H', await self.r.readexactly(2))[0]
            elif n == 127:
                n = struct.unpack('>Q', await self.r.readexactly(8))[0]
            if n > MAX_FRAME:
                raise Closed('too big')
            mask = await self.r.readexactly(4)
            data = bytearray(await self.r.readexactly(n))
            for i in range(n):
                data[i] ^= mask[i & 3]
            if not self.charge(n):
                raise Closed('rate')
            if op == 0x8:
                raise Closed('close')
            if op == 0x9:
                await self.control(0xA, bytes(data[:125]))
                continue
            if op == 0xA:
                continue
            if not fin or op == 0x0:
                raise Closed('fragmented')   # browsers don't fragment messages this small
            if op == 0x1:
                return data.decode('utf-8', 'replace')
            if op == 0x2:
                return bytes(data)
            raise Closed('opcode')


class Room:
    def __init__(self, code, host, version):
        self.code, self.host, self.guest, self.version = code, host, None, version
        self.born = time.monotonic()

    def other(self, c):
        return self.guest if c is self.host else self.host


def new_code():
    for _ in range(50):
        code = ''.join(secrets.choice(CODE_ALPHABET) for _ in range(4))
        if code not in rooms:
            return code
    return None


def origin_ok(origin):
    if not origin:
        return False
    if origin in ALLOWED_ORIGINS:
        return True
    try:
        scheme, rest = origin.split('://', 1)
        host = rest.rsplit(':', 1)[0] if not rest.startswith('[') else rest.split(']')[0] + ']'
        return scheme in ('http', 'https') and host in LOCAL_ORIGIN_HOSTS
    except ValueError:
        return False


async def handshake(reader, writer):
    """Read the HTTP request; return True if it was a WebSocket upgrade we accepted."""
    raw = await asyncio.wait_for(reader.readuntil(b'\r\n\r\n'), 10)
    if len(raw) > 8192:
        return False
    lines = raw.decode('latin-1').split('\r\n')
    hdr = {}
    for ln in lines[1:]:
        if ':' in ln:
            k, v = ln.split(':', 1)
            hdr[k.strip().lower()] = v.strip()
    key = hdr.get('sec-websocket-key')
    if 'websocket' not in hdr.get('upgrade', '').lower() or not key:
        body = b'Dezzie relay: up\n'
        writer.write(b'HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: %d\r\nConnection: close\r\n\r\n' % len(body) + body)
        await writer.drain()
        return False
    if not origin_ok(hdr.get('origin', '')):
        writer.write(b'HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n')
        await writer.drain()
        return False
    acc = base64.b64encode(hashlib.sha1((key + GUID).encode()).digest()).decode()
    writer.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
                  f'Sec-WebSocket-Accept: {acc}\r\n\r\n').encode())
    await writer.drain()
    return True


async def hello(c):
    msg = await asyncio.wait_for(c.recv(), HELLO_TIMEOUT)
    try:
        m = json.loads(msg)
        t, v = m.get('t'), str(m.get('v', ''))[:40]
    except Exception:
        raise Closed('bad hello')
    if t == 'host':
        if len(rooms) >= MAX_ROOMS:
            await c.send_json({'t': 'err', 'msg': 'The relay is full just now. Try again in a while.'})
            raise Closed('full')
        code = new_code()
        if not code:
            raise Closed('no code')
        c.room = rooms[code] = Room(code, c, v)
        await c.send_json({'t': 'room', 'code': code})
        log('room', code, 'opened')
    elif t == 'join':
        code = str(m.get('code', '')).upper().strip()[:8]
        room = rooms.get(code)
        if not room:
            await c.send_json({'t': 'err', 'msg': f'No race with the code {code}. Check it with the host.'})
            raise Closed('no room')
        if room.guest:
            await c.send_json({'t': 'err', 'msg': 'That race already has two players.'})
            raise Closed('room full')
        if room.version != v:
            await c.send_json({'t': 'err', 'msg': 'You and the host have different versions of the game. Both of you reload the page.'})
            raise Closed('version')
        room.guest, c.room = c, room
        await c.send_json({'t': 'joined'})
        await room.host.send_json({'t': 'peer'})
        log('room', code, 'joined')
    else:
        raise Closed('bad hello')


async def serve(reader, writer):
    global last_activity
    last_activity = time.monotonic()
    if len(conns) >= MAX_CONNS:
        writer.close()
        return
    c = Conn(reader, writer)
    conns.add(c)
    try:
        if not await handshake(reader, writer):
            return
        await hello(c)
        while True:
            msg = await asyncio.wait_for(c.recv(), IDLE_TIMEOUT)
            if msg == '{"t":"ka"}':
                continue
            room = c.room
            if not room or time.monotonic() - room.born > ROOM_TTL:
                raise Closed('room expired')
            o = room.other(c)
            if o:
                await o.send(msg)
    except (Closed, asyncio.IncompleteReadError, asyncio.TimeoutError, asyncio.LimitOverrunError, ConnectionError, OSError):
        pass
    finally:
        conns.discard(c)
        c.closed = True
        room = c.room
        if room:
            o = room.other(c)
            if c is room.host:
                rooms.pop(room.code, None)
                log('room', room.code, 'closed')
            else:
                room.guest = None
            if o:
                await o.send_json({'t': 'left'})
                if c is room.host:
                    try:
                        o.w.close()
                    except Exception:
                        pass
        try:
            writer.close()
        except Exception:
            pass
        last_activity = time.monotonic()


async def idle_watch(exit_when_idle):
    while True:
        await asyncio.sleep(15)
        now = time.monotonic()
        for code, room in list(rooms.items()):
            if now - room.born > ROOM_TTL:
                rooms.pop(code, None)
        if exit_when_idle and not conns and now - last_activity > IDLE_EXIT:
            log('idle: exiting (systemd starts it again on the next connection)')
            os._exit(0)


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--port', type=int, default=0, help='listen on 127.0.0.1:PORT (default: the systemd socket)')
    ap.add_argument('--host', default='127.0.0.1')
    a = ap.parse_args()
    if a.port:
        server = await asyncio.start_server(serve, a.host, a.port, limit=16384)
        activated = False
    else:
        if os.environ.get('LISTEN_PID') != str(os.getpid()) or int(os.environ.get('LISTEN_FDS', '0')) < 1:
            sys.exit('no --port and no systemd socket')
        sock = socket.socket(fileno=3)
        server = await asyncio.start_server(serve, sock=sock, limit=16384)
        activated = True
    log('relay listening', server.sockets[0].getsockname())
    asyncio.create_task(idle_watch(activated))
    async with server:
        await server.serve_forever()


if __name__ == '__main__':
    asyncio.run(main())
