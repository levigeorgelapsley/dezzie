#!/bin/bash
# Copy the accounts server to the Pi and (re)load its systemd user units. Usage: accounts/deploy.sh [pi address]
# The database (~/dezzie-accounts/dezzie.db) holds real accounts: this never touches it, and backs it up first.
set -euo pipefail
PI=${1:-192.168.1.19}
SSH=(ssh -o HostKeyAlias=192.168.1.15 "levi@$PI")
cd "$(dirname "$0")"
python3 -c "import ast; ast.parse(open('server.py').read())"
"${SSH[@]}" 'mkdir -p ~/dezzie-accounts ~/dezzie-accounts/backups ~/.config/systemd/user &&
  if [ -f ~/dezzie-accounts/dezzie.db ]; then
    python3 -c "import sqlite3,sys; s=sqlite3.connect(sys.argv[1]); d=sqlite3.connect(sys.argv[2]); s.backup(d)" \
      ~/dezzie-accounts/dezzie.db ~/dezzie-accounts/backups/dezzie-$(date +%Y%m%d-%H%M%S).db
    ls -1t ~/dezzie-accounts/backups/dezzie-*.db | tail -n +31 | xargs -r rm --
  fi'
scp -o HostKeyAlias=192.168.1.15 server.py "levi@$PI:dezzie-accounts/server.py"
scp -o HostKeyAlias=192.168.1.15 dezzie-accounts.socket dezzie-accounts.service "levi@$PI:.config/systemd/user/"
"${SSH[@]}" 'systemctl --user daemon-reload && systemctl --user enable --now dezzie-accounts.socket && systemctl --user stop dezzie-accounts.service 2>/dev/null; systemctl --user status dezzie-accounts.socket --no-pager | head -5; curl -s http://127.0.0.1:8092/ ; echo; tailscale funnel status'
