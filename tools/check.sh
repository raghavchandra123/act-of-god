#!/bin/zsh
cd "${0:A:h}/.."
lock=/private/tmp/claude-501/s/162347563528/scratchpad/check.lock
while ! ( set -o noclobber; echo $$ > $lock ) 2>/dev/null; do p=$(cat $lock 2>/dev/null); [[ -n $p ]] && ! kill -0 $p 2>/dev/null && mv -f $lock $lock.old; sleep 0.5; done
trap "mv -f $lock $lock.old" EXIT INT TERM
ls test/*.test.js | nice -n 15 xargs -P 4 -I{} sh -c 'node --import ./tools/brief.mjs --test --test-reporter=tap {} 2>&1' | awk '/^# (pass|fail) /{n[$2]+=$3} /^ *not ok/{print} END{print "# pass " n["pass"]; print "# fail " n["fail"]+0; exit (n["fail"] > 0 || !n["pass"])}'
