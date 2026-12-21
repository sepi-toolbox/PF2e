#!/bin/sh
# 인터랙션 흐름 자동 검증 — _rendertest.html의 ?flow= 러너를 headless Chrome로 돌려
#   #assert-out(JSON)을 --dump-dom으로 뽑아 단계별 PASS/FAIL을 판정한다.
#   스크린샷(눈 검증)과 달리 스크립트가 통과여부를 판정 → 회귀 테스트로 자동화 가능.
#   exit code: 0=PASS, 1=FAIL(어긋난 단계 있음), 2=러너 미완주.
# 사용:
#   sh tools/verifyflow.sh "flow=class-build&class=cleric&sub=doctrine-warpriest&trainpick=medicine"
#   sh tools/verifyflow.sh                       # 기본 flow=class-build&class=cleric
set -e
DIR="$(cd "$(dirname "$0")/.." && pwd)"          # dev/
QUERY="${1:-flow=class-build&class=cleric}"
cd "$DIR"
python3 - "$QUERY" <<'PYTHON'
import sys, re, json, html, subprocess, tempfile, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
# 임시 포트와 독립 프로필만 사용한다. 이미 실행 중인 서버·브라우저는 건드리지 않는다.
with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server, tempfile.TemporaryDirectory() as profile:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/_rendertest.html?{sys.argv[1]}'
    try:
        result = subprocess.run([chrome, '--headless=new', '--disable-gpu', '--no-first-run',
                                 '--user-data-dir=' + profile, '--virtual-time-budget=20000',
                                 '--dump-dom', url], capture_output=True, timeout=60, check=True)
    except (OSError, subprocess.SubprocessError) as error:
        print(error, file=sys.stderr)
        sys.exit(2)
    finally:
        server.shutdown()
dom = result.stdout.decode('utf-8', errors='replace')
m = re.search(r'<div id="assert-out"[^>]*>(.*?)</div>', dom, re.S)
if not m:
    sys.stderr.write("NO_ASSERT_OUTPUT — 러너가 완주하지 못함\n")
    sys.exit(2)
data = json.loads(html.unescape(m.group(1)))
mark = lambda ok: '\033[32m✔\033[0m' if ok else '\033[31m✘\033[0m'
for a in data['asserts']:
    print(f"  {mark(a['pass'])} {a['name']}" + (f"  ({a['detail']})" if a['detail'] else ""))
ok = data['ok']
print(("\033[32mPASS\033[0m " if ok else "\033[31mFAIL\033[0m ") + f"{data['pass']}/{data['total']}  [{data['flow']}]")
sys.exit(0 if ok else 1)
PYTHON
