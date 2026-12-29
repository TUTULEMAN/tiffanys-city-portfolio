#!/bin/bash
# Second focused re-audit: full browser runs (2 normal + 1 busy) and same-load comparison + break proofs.
set -u
cd /c/Users/imgay/Projects/agent-server/reaudit2-sandbox-1b-3
PY=/c/Users/imgay/Projects/deal-crawler/.venv/Scripts/python.exe
A=docs/tasks/sandbox-1b-3-audit
LOG=$A/logs
W=$(cygpath -m /tmp)
SHOTS="$W/reaudit2-1b3-shots"
mkdir -p "$SHOTS" "$LOG"
fp() { powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$A/fingerprint.ps1" > "$1"; }
runfull() {
  local name=$1
  fp "$LOG/fingerprint-$name-before.json"
  "$PY" tests/browser_check.py --shots "$SHOTS" > "$LOG/browser-full-$name.log" 2>&1
  echo "EXIT=$?" >> "$LOG/browser-full-$name.log"
  fp "$LOG/fingerprint-$name-after.json"
  echo "done $name $(tail -2 "$LOG/browser-full-$name.log" | tr '\n' ' ')"
}
brun() {
  local name=$1; shift
  "$PY" tests/browser_check.py --shots "$SHOTS" "$@" > "$LOG/$name.log" 2>&1
  echo "EXIT=$?" >> "$LOG/$name.log"
  echo "done $name $(tail -2 "$LOG/$name.log" | tr '\n' ' ')"
}
runfull run1-normal
runfull run2-normal

# Busy phase: 8 extra CPU burn loops, same as the first re-audit busy run.
pids=()
for i in $(seq 1 8); do
  "$PY" -c "x=0
while True:
    x=(x+1)%1000003" >/dev/null 2>&1 &
  pids+=($!)
done
sleep 2
runfull run3-busy
brun busy-world-roles-new --only "world roles"
brun busy-break-oldwait-750 --root "$W/reaudit2-break-oldwait" --only "world roles"
brun busy-break-helper-world-roles --root "$W/reaudit2-break-helper" --only "world roles"
brun busy-break-helper-flow --root "$W/reaudit2-break-helper" --only "flow"
for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null; done
wait 2>/dev/null
echo "ALL_RUNS_DONE"
