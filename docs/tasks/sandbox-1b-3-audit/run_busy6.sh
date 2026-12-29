#!/bin/bash
# Full browser check under the builder's busy condition: 6 extra CPU-burn loops.
set -u
cd /c/Users/imgay/Projects/agent-server/reaudit2-sandbox-1b-3
PY=/c/Users/imgay/Projects/deal-crawler/.venv/Scripts/python.exe
A=docs/tasks/sandbox-1b-3-audit
LOG=$A/logs
W=$(cygpath -m /tmp)
SHOTS="$W/reaudit2-1b3-shots"
mkdir -p "$SHOTS" "$LOG"
fp() { powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$A/fingerprint.ps1" > "$1"; }
pids=()
for i in $(seq 1 6); do
  "$PY" -c "x=0
while True:
    x=(x+1)%1000003" >/dev/null 2>&1 &
  pids+=($!)
done
sleep 2
fp "$LOG/fingerprint-run5-busy6-before.json"
"$PY" tests/browser_check.py --shots "$SHOTS" > "$LOG/browser-full-run5-busy6.log" 2>&1
echo "EXIT=$?" >> "$LOG/browser-full-run5-busy6.log"
fp "$LOG/fingerprint-run5-busy6-after.json"
for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null; done
wait 2>/dev/null
echo "BUSY6_DONE $(grep -E 'checks passed|EXIT' "$LOG/browser-full-run5-busy6.log" | tr '\n' ' ')"
