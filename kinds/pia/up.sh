#!/bin/bash
set -euo pipefail
profile=$FITOUT_MANIFEST_DIR/$FITOUT_PARAM_PROFILE
name=$(basename "$profile" .ovpn)
ca=$HOME/.local/share/networkmanagement/certificates/nm-openvpn/$name-ca.pem
st=$FITOUT_STATE

# Preserve an existing GNOME import and its keyring entry.
ids=$(nmcli -g NAME connection show)
if grep -Fxq "$name" <<< "$ids"; then
  uuid=$(nmcli -g connection.uuid connection show id "$name")
  [[ $uuid != *$'\n'* ]] || { echo "Multiple connections named $name" >&2; exit 1; }
  remote=$(awk '/^remote / {print $2 ":" $3}' "$profile")
  data=$(nmcli -e no -g vpn.data connection show uuid "$uuid")
  if [[ ", $data, " != *", remote = $remote, "* || ", $data, " != *", ca = $ca, "* ]] ||
    ! cmp -s "$ca" <(sed -n '/^-----BEGIN CERTIFICATE-----/,/^-----END CERTIFICATE-----/p' "$profile"); then
    echo "Existing $name does not match the PIA profile" >&2
    exit 1
  fi
  echo "$uuid" > "$st/uuid"
  exit 0
fi

[[ ! -e $ca && ! -L $ca ]] || { echo "Refusing to overwrite $ca" >&2; exit 1; }
fitout run -- nmcli connection import type openvpn file "$profile"
uuid=$(nmcli -g connection.uuid connection show id "$name")
echo "$uuid" > "$st/uuid"
touch "$st/created"
sha256sum "$ca" > "$st/ca.sha256"
fitout run -- nmcli connection modify uuid "$uuid" connection.permissions "user:$(id -un)" connection.autoconnect no
fitout finish "In GNOME Settings → Network → VPN → $name → Identity, enter your PIA username and password."
