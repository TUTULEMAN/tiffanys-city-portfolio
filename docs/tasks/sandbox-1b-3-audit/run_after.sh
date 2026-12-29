#!/bin/bash
# After-queue: load-order probe, slow-slide break proofs, third normal full run.
set -u
cd /c/Users/imgay/Projects/agent-server/reaudit2-sandbox-1b-3
PY=/c/Users/imgay/Projects/deal-crawler/.venv/Scripts/python.exe
A=docs/tasks/sandbox-1b-3-audit
LOG=$A/logs
W=$(cygpath -m /tmp)
SHOTS="$W/reaudit2-1b3-shots"
mkdir -p "$SHOTS" "$LOG"
fp() { powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$A/fingerprint.ps1" > "$1"; }
brun() {
  local name=$1; shift
  fp "$LOG/fingerprint-$name-before.json"
  "$PY" tests/browser_check.py --shots "$SHOTS" "$@" > "$LOG/$name.log" 2>&1
  echo "EXIT=$?" >> "$LOG/$name.log"
  fp "$LOG/fingerprint-$name-after.json"
  echo "done $name $(tail -2 "$LOG/$name.log" | tr '\n' ' ')"
}
runfull() {
  local name=$1
  fp "$LOG/fingerprint-$name-before.json"
  "$PY" tests/browser_check.py --shots "$SHOTS" > "$LOG/browser-full-$name.log" 2>&1
  echo "EXIT=$?" >> "$LOG/browser-full-$name.log"
  fp "$LOG/fingerprint-$name-after.json"
  echo "done $name $(tail -2 "$LOG/browser-full-$name.log" | tr '\n' ' ')"
}
fp "$LOG/fingerprint-probe-load-order-before.json"
( cd "$A" && "$PY" audit_load_order.py ) > "$LOG/probe-load-order.log" 2>&1
echo "EXIT=$?" >> "$LOG/probe-load-order.log"
fp "$LOG/fingerprint-probe-load-order-after.json"
echo "done probe-load-order"
brun slow-oldwait-750 --root "$W/reaudit2-slow-oldwait" --only "world roles"
brun slow-newwait --root "$W/reaudit2-slow-newwait" --only "world roles"
runfull run4-normal
echo "AFTER_DONE"
