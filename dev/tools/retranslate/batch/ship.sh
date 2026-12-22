#!/bin/bash
# ship.sh <버전> <커밋 제목>
cd /tmp/PF2e-publish/dev; W=/tmp/pf-retranslate
node tools/bump_version.mjs $1 | tail -2
curl -s -o /dev/null localhost:8899/index.html || { nohup python3 -m http.server 8899 >/dev/null 2>&1 & echo $! > $W/srv.pid; sleep 1; }
node tools/core_test.mjs > $W/t1.log 2>&1 & a=$!; node tools/app_screen_test.mjs --ui > $W/t2.log 2>&1 & b=$!
wait $a; ra=$?; wait $b; rb=$?
grep -E '[0-9]+/[0-9]+|오류|실패' $W/t1.log | head -4; echo ---; grep -E '[0-9]+/[0-9]+|오류|실패' $W/t2.log | tail -4; echo "종료 $ra $rb"
[ -f $W/srv.pid ] && kill $(cat $W/srv.pid) && rm $W/srv.pid
if [ $ra = 0 ] && [ $rb = 0 ]; then cd ..; git add -A dev; git commit -qm "$2" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"; git push -q origin HEAD:main && git log --oneline -1; git status --short | head -3; else echo 커밋 안 함; fi
