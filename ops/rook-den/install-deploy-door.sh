#!/bin/bash
set -euo pipefail

# One-time owner-run installer. Execute from a reviewed, root-controlled bundle.
[ "$(id -u)" -eq 0 ] || { echo "Run this installer with sudo." >&2; exit 1; }
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
source_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
[[ "$(stat -c '%u:%a' "$source_dir")" == 0:700 ]] ||
  { echo "Extract the reviewed installer bundle to a root-only directory first." >&2; exit 1; }
private=$(mktemp -d)
trap 'rm -rf -- "$private"' EXIT
layout=/usr/local/libexec/rook-den
unit_root=/etc/systemd/system

for file in install-deploy-door.sh deploy-rook-den rook-runtime rook-maintenance; do
  bash -n "$source_dir/$file"
done
for unit in rook-den.service rook-den-scheduler.service rook-den-backup.service; do
  [[ "$(systemctl show "$unit" -p User --value)" == rook ]] ||
    { echo "$unit must run as rook." >&2; exit 1; }
done
cat > "$private/sudoers" <<'EOF'
bytelight ALL=(root) NOPASSWD: /usr/local/sbin/deploy-rook-den
EOF
chmod 0440 "$private/sudoers"
visudo -cf "$private/sudoers"
install -d -o root -g root -m 0755 "$layout" /opt/rook-den/venvs
install -o root -g root -m 0755 "$source_dir/rook-runtime" "$source_dir/rook-maintenance" "$layout/"
install -o root -g root -m 0644 "$source_dir/rook-db.py" "$layout/rook-db.py"
install -o root -g root -m 0644 "$source_dir/rook-den-maintenance@.service" "$unit_root/"

install_override() {
  local service=$1 source=$2
  local dropin="$unit_root/$service.d"
  install -d -o root -g root -m 0755 "$dropin"
  install -o root -g root -m 0644 "$source_dir/$source" "$dropin/40-rook-maintenance.conf"
}
install_override rook-den.service runtime-web.conf
install_override rook-den-scheduler.service runtime-scheduler.conf
install_override rook-den-backup.service runtime-backup.conf

systemd-analyze verify "$unit_root/rook-den.service" "$unit_root/rook-den-scheduler.service" \
  "$unit_root/rook-den-backup.service" "$unit_root/rook-den-maintenance@.service"
systemctl daemon-reload
install -o root -g root -m 0755 "$source_dir/deploy-rook-den" /usr/local/sbin/deploy-rook-den
install -o root -g root -m 0440 "$private/sudoers" /etc/sudoers.d/bytelight-rook-deploy
echo "Rook's narrow deployment door is installed."
