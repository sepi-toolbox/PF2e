#!/bin/bash
cd /tmp/PF2e-publish/dev; c=$1; shift
for f in "$@"; do echo "## $f"; node tools/retranslate/apply.mjs $c $f --write; done
