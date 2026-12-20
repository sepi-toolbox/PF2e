# 시험 서버: 앱에 든 실행 파일을 node로 쓴다(시스템 node로는 안 뜸). pre.cjs가 electron 표시를 지워야 서버 모드로 뜬다
D=$PWD; cd "/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app"
HOME=$D/srv/home ELECTRON_RUN_AS_NODE=1 exec "/Applications/Foundry Virtual Tabletop.app/Contents/MacOS/Foundry Virtual Tabletop" -r $D/pre.cjs main.mjs --dataPath=$D/srv --port=30002 --world=$(cat $D/world) --headless
