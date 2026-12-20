#!/bin/zsh
# 시험 서버(30002)와 보이지 않는 크롬(9333)을 띄운다. 끌 때는 down.zsh
cd ${0:A:h}
curl -s -o /dev/null localhost:9333/json/version || { nohup "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir=$PWD/chrome --remote-debugging-port=9333 --use-angle=metal --enable-gpu --ignore-gpu-blocklist --window-size=1600,1000 --mute-audio --no-first-run about:blank > chrome.log 2>&1 & echo $! > chrome.pid; }
(nohup zsh serve.sh > srv.log 2>&1 &); ok=1; for i in {1..90}; do curl -s -o /dev/null -w "%{http_code}\n" localhost:30002/join | grep -q 200 && { ok=0; break; }; sleep 1; done; pgrep -f "main.mjs --dataPath=$PWD/srv" > srv.pid; exit $ok
