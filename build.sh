#!/usr/bin/env bash
# Builds the site into public/ from src/. public/ is the ONLY folder that goes on the web (the Publish Directory of each Render static
# site, and what server/site-server.js serves): the built pages, version.json and the files in src/static/ (config.js, the icons and
# crests). Nothing else in the repository is served: no CLAUDE.md, no src/, no tests/, no *-setup.sql, no functions.
# public/ is rebuilt from scratch on every run: a file the pages need at runtime goes in src/static/, never straight into public/.
# Every page gets the same build stamp; version.json makes open devices reload to the new build.
set -euo pipefail
cd "$(dirname "$0")"
rm -rf public; mkdir public; cp -R src/static/. public/
BUILD=${BUILD:-$(date -u +%Y%m%d%H%M%S)}; export BUILD
MODULES="modcore core ui logins portal office propcore proposals treasury golfcore golf games calccore pdffonts calcutta checklist ckcore checkin surveys raffle payouts billcore poscore billing pay pos poslib bookings staff calendar settings comms notices fund crm rounds signup memreg site points budgetlog tour"
{ cat src/head.html; printf '<script>\n'; for m in $MODULES; do cat "src/$m.js"; done
  sed "s/__BUILD__/$BUILD/" src/autoupdate.js; printf 'boot();\n</script>\n</body>\n</html>\n'; } > public/index.html
python3 - <<'PY'
import os
B=os.environ['BUILD']; au=open('src/autoupdate.js').read().replace('__BUILD__',B).strip('\n')
for page,core,marker in [('cashier','calccore','/*CALCCORE*/'),('checkin','ckcore','/*CKCORE*/'),('score','golfcore','/*GOLFCORE*/'),('gamecast','golfcore','/*GOLFCORE*/'),('survey',None,None),('register',None,None),('book',None,None),('auction',None,None),('member','billcore','/*BILLCORE*/'),('pos','billcore','/*BILLCORE*/'),('expo',None,None),('clock',None,None),('proposal','billcore','/*BILLCORE*/')]:
    s=open(f'src/{page}_src.html').read()
    assert (not marker or marker in s) and '/*AUTOUPDATE*/' in s, f'{page}: markers missing'
    if marker: s=s.replace(marker,open(f'src/{core}.js').read().strip('\n'))
    if '/*MODCORE*/' in s: s=s.replace('/*MODCORE*/',open('src/modcore.js').read().strip('\n'))
    if '/*PDFFONTS*/' in s: s=s.replace('/*PDFFONTS*/',open('src/pdffonts.js').read().strip('\n'))
    if '/*PROPCORE*/' in s: s=s.replace('/*PROPCORE*/',open('src/propcore.js').read().strip('\n'))
    if '/*POSCORE*/' in s: s=s.replace('/*POSCORE*/',open('src/poscore.js').read().strip('\n'))
    open(f'public/{page}.html','w').write(s.replace('/*AUTOUPDATE*/',au))
PY
# rules.html = the scoring page under its own address, with its own link-preview tags: a link posted in BAND is read before any script runs,
# so the title, the description and the picture have to be in the file itself (score_src.html, between <!--OG and /OG-->)
python3 - <<'PY'
import re
s=open('public/score.html').read()
og='''<title>Rules &amp; pairings · Flagstick</title>
<meta name="description" content="The tournament format and rules, and every group's starting hole — find your name.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Flagstick">
<meta property="og:title" content="Rules, pairings &amp; hole assignments">
<meta property="og:description" content="The tournament format and rules, and every group's starting hole — find your name.">
<meta property="og:image" content="https://app.flagstickhub.com/og-rules.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="420">
<meta name="twitter:card" content="summary_large_image">'''
out,n=re.subn(r'<title>Live Scoring · Flagstick</title>\n<!--OG.*?<!--/OG-->',lambda m:og,s,flags=re.S)
assert n==1,'score_src.html: the OG block is missing'
out=out.replace('<b id="evName">Live Scoring</b>','<b id="evName">Rules &amp; pairings</b>')
open('public/rules.html','w').write(out)
PY
for f in index cashier checkin score rules gamecast survey register book auction member pos expo clock proposal; do   # syntax-check every page's script
  python3 -c "import re; s=open('public/$f.html').read(); open('/tmp/_chk_$f.js','w').write('\n'.join(re.findall(r'<script>(.*?)</script>',s,flags=re.S)))"
  node --check "/tmp/_chk_$f.js"
done
printf '{"build":"%s"}' "$BUILD" > public/version.json
# every file a page names on its own host must be in public/ (a missing one would only show as a broken image or a dead link once deployed)
python3 - <<'CHK'
import re,os,sys
have=set(os.listdir('public')); miss=set()
for f in sorted(have):
    if not f.endswith('.html'): continue
    s=open('public/'+f).read()
    names=re.findall(r"""(?:["'`]|SITE_BASE\}|SIG_HOST\})([a-z0-9-]+\.(?:html|png|svg))\b""",s)+re.findall(r"""src=["']([a-z0-9-]+\.js)["']""",s)+re.findall(r"""fetch\(['"]([a-z0-9-]+\.[a-z]+)""",s)
    miss|={f+' names '+n for n in names if n not in have}
if miss: sys.exit('NOT IN public/ (put it in src/static/): '+'; '.join(sorted(miss)))
CHK
# UNTIL the Publish Directory of both Render static sites (mga-app, mga-hub) is `public`, Render still serves the repository root, so
# the same files are written there too. Once the setting is switched: delete the next line and `git rm` the root copies (CLAUDE.md §1).
cp -R public/. .
echo "BUILD_OK $BUILD"

# the Edge Functions: a TypeScript syntax error means the function fails to BOOT and every call answers 503 (Dec 1, 2026: a
# duplicate `const c` in sms took the whole function down). esbuild strips the types, node --check parses the result.
if npx --no-install esbuild --version >/dev/null 2>&1 || npx -y esbuild --version >/dev/null 2>&1; then
  for d in supabase/functions/*/; do f=$(basename "$d"); [ -f "$d/index.ts" ] || continue
    npx -y esbuild "$d/index.ts" --bundle --platform=neutral --format=esm --external:npm:* --external:jsr:* --external:https:* --log-level=error --outfile="/tmp/_fn_$f.js" >/dev/null && node --check "/tmp/_fn_$f.js" || { echo "FUNCTION SYNTAX ERROR: $f"; exit 1; }
  done
  echo "FUNCTIONS_OK"
else echo "(esbuild not available: Edge Functions not syntax-checked)"; fi
