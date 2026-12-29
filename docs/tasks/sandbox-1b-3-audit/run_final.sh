#!/bin/bash
# Final: fixed load-order probe, then the old-wait test (copy's own test) on the slow-slide copy and plain copy.
set -u
cd /c/Users/imgay/Projects/agent-server/reaudit2-sandbox-1b-3
PY=/c/Users/imgay/Projects/deal-crawler/.venv/Scripts/python.exe
A=docs/tasks/sandbox-1b-3-audit
LOG=$A/logs
W=$(cygpath -m /tmp)
SHOTS="$W/reaudit2-1b3-shots"
mkdir -p "$SHOTS" "$LOG"
( cd "$A" && "$PY" audit_load_order.py ) > "$LOG/probe-load-order2.log" 2>&1
echo "EXIT=$?" >> "$LOG/probe-load-order2.log"
echo "done probe-load-order2"
( cd "$W/reaudit2-slow-oldwait" && "$PY" tests/browser_check.py --shots "$SHOTS" --only "world roles" ) > "$LOG/oldwait-750-owntest-slow-slide.log" 2>&1
echo "EXIT=$?" >> "$LOG/oldwait-750-owntest-slow-slide.log"
echo "done oldwait-750-owntest-slow-slide $(tail -2 "$LOG/oldwait-750-owntest-slow-slide.log" | tr '\n' ' ')"
( cd "$W/reaudit2-break-oldwait" && "$PY" tests/browser_check.py --shots "$SHOTS" --only "world roles" ) > "$LOG/oldwait-750-owntest-plain.log" 2>&1
echo "EXIT=$?" >> "$LOG/oldwait-750-owntest-plain.log"
echo "done oldwait-750-owntest-plain $(tail -2 "$LOG/oldwait-750-owntest-plain.log" | tr '\n' ' ')"
echo "FINAL_DONE"
