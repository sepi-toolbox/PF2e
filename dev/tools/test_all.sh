#!/bin/sh
# 전체 시험: 찌꺼기 검사 → *_test.mjs 전부(넷씩 나란히) → 떨어진 것만 혼자 다시 → 빌드 흐름(verifyall).  5분쯤 걸린다.
#   sh tools/test_all.sh            전부
#   sh tools/test_all.sh gear rune  이름에 이 말이 든 시험만
# 서버를 스스로 띄우고 끈다. 시험마다 기록은 $PF_LOGS(기본: 임시 폴더)/<시험>.log
# 나란히 돌면 늦어서 떨어지는 시험(주사위, 특성 풍선, 고르는 창 아래 단추)이 있어 떨어진 것은 한 번 더 혼자 돌린다. 그때도 떨어지면 진짜다.
cd "$(dirname "$0")/.." || exit 1
export PF_PORT="${PF_PORT:-8899}" LOGS="${PF_LOGS:-${TMPDIR:-/tmp}/pathforge-test}"
rm -rf "$LOGS"; mkdir -p "$LOGS"
if curl -s -o /dev/null "http://localhost:$PF_PORT/"; then echo "포트 $PF_PORT 를 다른 서버가 쓰고 있습니다. PF_PORT=다른번호 로 돌려 주세요."; exit 2; fi
python3 -m http.server "$PF_PORT" --bind 127.0.0.1 >/dev/null 2>&1 & SRV=$!; trap 'kill $SRV 2>/dev/null' EXIT INT TERM; sleep 1
BAD=0
if [ -d tools/node_modules/acorn ]; then node tools/lint.cjs || BAD=1; else echo "찌꺼기 검사 건너뜀: cd tools && npm install"; fi
LIST=$(ls tools/*_test.mjs | xargs -n1 basename); [ $# -gt 0 ] && LIST=$(for k in "$@"; do echo "$LIST" | grep "$k"; done | sort -u)
cat > "$LOGS/_one.sh" <<'X'
perl -e 'alarm 240; exec @ARGV' node "tools/$1" > "$LOGS/$1.log" 2>&1; echo "$? $1" >> "$LOGS/_sum.txt"
X
echo "$LIST" | xargs -P 4 -n 1 sh "$LOGS/_one.sh"
AGAIN=$(grep -v '^0 ' "$LOGS/_sum.txt" | cut -d' ' -f2); : > "$LOGS/_again.txt"
for t in $AGAIN; do perl -e 'alarm 240; exec @ARGV' node "tools/$t" > "$LOGS/$t.log" 2>&1 && echo "  다시 돌려 통과: $t" || { BAD=1; echo "✘ $t"; tail -8 "$LOGS/$t.log" | cut -c1-300 | sed 's/^/    /'; }; done
echo "시험 $(echo "$LIST" | grep -c .)개, 기록 $LOGS"
[ $# -eq 0 ] && { sh tools/verifyall.sh || BAD=1; }
[ $BAD = 0 ] && echo "모두 통과" || echo "떨어진 것이 있습니다"; exit $BAD
