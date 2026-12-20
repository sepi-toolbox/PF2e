#!/bin/zsh
# 내가 띄운 것만 PID로 끈다
cd ${0:A:h}; for f in srv.pid chrome.pid; do [ -s $f ] && kill $(cat $f) 2>/dev/null; mv $f $f.old 2>/dev/null; done; sleep 5
