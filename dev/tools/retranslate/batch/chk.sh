#!/bin/bash
cd /tmp/PF2e-publish/dev; node tools/retranslate/sync_names.mjs; python3 tools/retranslate/sync_refs.py
node tools/terms/unify.mjs | grep -v '바뀐 곳 없음' | cut -c1-260 | head -${1:-40}
python3 /tmp/pf-retranslate/dup.py
