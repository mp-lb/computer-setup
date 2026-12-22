#!/bin/bash
if [[ -s $FITOUT_STATE/uuid ]] && nmcli connection show uuid "$(cat "$FITOUT_STATE/uuid")" >/dev/null 2>&1; then
  echo up
else
  echo down
fi
