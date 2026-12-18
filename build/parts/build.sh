#!/bin/sh
# Joins parts into <repo>/index.html (override with OUT=...). Runs from any cwd.
set -eu
export LC_ALL=C
P=$(cd "$(dirname "$0")" && pwd)
OUT=${OUT:-$P/../../index.html}

# A glob sorted under LC_ALL=C preserves the numbered script order.
set -- "$P"/[0-9][0-9]*.js
[ -f "$1" ] || { echo "No JavaScript source parts found" >&2; exit 1; }

# Build beside the target so the final rename is atomic, even when OUT is overridden.
TMP=$(mktemp "$OUT.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
trap 'exit 1' HUP INT TERM
cat "$P/01-head.html" "$P/body.html" "$@" > "$TMP"
printf '</script>\n</body>\n</html>\n' >> "$TMP"

# Check every inline script as a classic browser script, without executing any of them.
# A failure leaves the previously published index untouched and returns non-zero.
node - "$TMP" <<'NODE'
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(process.argv[2], 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)];
if (scripts.length < 2 || scripts.length !== [...html.matchAll(/<script\b[^>]*>/gi)].length) {
  throw new Error('Expected the head and application scripts to be closed correctly');
}
scripts.forEach((match, index) => new vm.Script(match[1], { filename: `index.html:script-${index + 1}` }));
NODE

chmod 644 "$TMP"
mv -f "$TMP" "$OUT"
printf 'parts:'
for f in "$@"; do printf ' %s' "${f##*/}"; done
printf '\n'
wc -c "$OUT"
