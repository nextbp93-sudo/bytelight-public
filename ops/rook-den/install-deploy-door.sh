#!/bin/bash
set -euo pipefail

# One-time owner-run installer. It grants only the fixed Rook deployment helper.
[ "$(id -u)" -eq 0 ] || { echo "Run this installer with sudo." >&2; exit 1; }
repo=/home/bytelight/workspace/bytelight
source_helper="$repo/ops/rook-den/deploy-rook-den"
[ -f "$source_helper" ] || { echo "Deploy helper is missing." >&2; exit 1; }

install -o root -g root -m 0755 "$source_helper" /usr/local/sbin/deploy-rook-den
cat > /etc/sudoers.d/bytelight-rook-deploy <<'EOF'
bytelight ALL=(root) NOPASSWD: /usr/local/sbin/deploy-rook-den
EOF
chmod 0440 /etc/sudoers.d/bytelight-rook-deploy
visudo -cf /etc/sudoers.d/bytelight-rook-deploy
echo "Rook's narrow deployment door is installed."
