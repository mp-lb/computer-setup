#!/bin/bash
set -euo pipefail
st=$FITOUT_STATE
[[ -f $st/created ]] || exit 0
uuid=$(cat "$st/uuid")
ids=$(nmcli -g UUID connection show)
if grep -Fxq "$uuid" <<< "$ids"; then
  fitout run -- nmcli connection delete uuid "$uuid"
fi
# NetworkManager leaves the extracted CA behind. Keep it if replaced.
if sha256sum --check --status "$st/ca.sha256"; then
  fitout run -- rm -f "$HOME/.local/share/networkmanagement/certificates/nm-openvpn/$(basename "$FITOUT_PARAM_PROFILE" .ovpn)-ca.pem"
fi
