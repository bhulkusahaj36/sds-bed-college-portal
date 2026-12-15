#!/bin/sh
# Joins parts into <repo>/index.html (override with OUT=...). Runs from any cwd.
P=$(cd "$(dirname "$0")" && pwd); OUT=${OUT:-$P/../../index.html}
JS=$(cd "$P" && LC_ALL=C ls [0-9][0-9]*.js)
{ cat "$P/01-head.html" "$P/body.html"; for f in $JS; do cat "$P/$f"; done; printf '</script>\n</body>\n</html>\n'; } > "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
T=$(mktemp); python3 -c "import sys;s=open(sys.argv[1],encoding='utf-8').read();i=s.rfind('<script>');open(sys.argv[2],'w',encoding='utf-8').write(s[i+8:s.rfind('</script>')])" "$OUT" "$T.js" && node --check "$T.js" || echo "!! SYNTAX ERROR in build"; rm -f "$T" "$T.js"
echo "parts: $(echo $JS | tr '\n' ' ')"; wc -c "$OUT"; gzip -9 -c "$OUT" | wc -c
