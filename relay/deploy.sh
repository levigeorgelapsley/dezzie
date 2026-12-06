#!/bin/bash
# Copy the relay to the Pi and (re)load its systemd user units. Usage: relay/deploy.sh [pi address]
set -euo pipefail
PI=${1:-192.168.1.19}
SSH=(ssh -o HostKeyAlias=192.168.1.15 "levi@$PI")
cd "$(dirname "$0")"
"${SSH[@]}" 'mkdir -p ~/dezzie-relay ~/.config/systemd/user'
scp -o HostKeyAlias=192.168.1.15 relay.py "levi@$PI:dezzie-relay/relay.py"
scp -o HostKeyAlias=192.168.1.15 dezzie-relay.socket dezzie-relay.service "levi@$PI:.config/systemd/user/"
"${SSH[@]}" 'systemctl --user daemon-reload && systemctl --user enable --now dezzie-relay.socket && systemctl --user stop dezzie-relay.service 2>/dev/null; systemctl --user status dezzie-relay.socket --no-pager | head -5; tailscale funnel status'
