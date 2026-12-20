#!/bin/zsh
# dev 폴더를 로컬에서 서빙(8899). 끌 때는 kill $(cat $ORACLE_WORK/http.pid)
W=${ORACLE_WORK:-${TMPDIR:-/tmp}/pf-oracle}; mkdir -p $W; D=$(cd "$(dirname "$0")/../.." && pwd)   # sh 로 불러도 되게
curl -sf -o /dev/null localhost:8899/version.json && exit 0
(cd $D && nohup python3 -m http.server 8899 > $W/http.log 2>&1 & echo $! > $W/http.pid)
for i in {1..20}; do curl -sf -o /dev/null localhost:8899/version.json && exit 0; sleep 0.3; done; exit 1
