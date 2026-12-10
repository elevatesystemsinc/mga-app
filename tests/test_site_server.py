"""The site server for an organization's own domain (server/site-server.js): a stubbed site_by_host answers the MGA for wcccmga.org;
the page served there carries the MGA's name, tagline and logo in its <title>, icons and Open Graph tags (what a text message's link
preview reads), /site-icon.png is the hub's logo, a Flagstick host gets the page untouched, a stranger host too, an unknown path is the
app (the static site's rewrite), and version.json is served as a file. Run: python3 tests/test_site_server.py"""
import subprocess,sys,os,json,time,urllib.request,base64
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PNG=base64.b64encode(bytes.fromhex('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005fe02fe0d7f2a5d0000000049454e44ae426082')).decode()
STUB=f"""const {{createServer}}=require('{ROOT}/server/site-server.js');
const site={{tenant:'wccc',org:'mga',status:'on',doc:{{org:{{name:'Men’s Golf Association',short:'MGA'}},club:'Walnut Creek Country Club',tagline:'Golf, friends and a full season.',brand:'data:image/png;base64,{PNG}',icon:'data:image/png;base64,{PNG}',card:'data:image/png;base64,{PNG}'}}}};
createServer({{lookup:async h=>(h==='wcccmga.org'||h==='www.wcccmga.org')?site:null}}).listen(10077,()=>console.log('up'));"""
def check(label,ok,r):
    print(('OK  ' if ok else 'FAIL'),label,r); return 0 if ok else 1
def get(path,host):
    rq=urllib.request.Request('http://127.0.0.1:10077'+path,headers={'Host':host})
    with urllib.request.urlopen(rq,timeout=5) as r: return r.status,r.headers.get('content-type',''),r.read()
bad=0
p=subprocess.Popen(['node','-e',STUB],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
try:
    for _ in range(50):
        try: get('/version.json','x'); break
        except Exception: time.sleep(0.1)
    st,ct,b=get('/','wcccmga.org'); h=b.decode()
    bad+=check('wcccmga.org: the page carries the MGA’s title, description and the navy preview card (og:image → /site-card.png) and its icon, no Flagstick title or favicon',st==200 and '<title>Men’s Golf Association</title>' in h and '<meta property="og:title" content="Men’s Golf Association">' in h and 'og:description" content="Golf, friends and a full season."' in h and 'og:image" content="https://wcccmga.org/site-card.png"' in h and 'og:image:width" content="1200"' in h and 'rel="icon" type="image/png" sizes="512x512" href="https://wcccmga.org/site-icon.png"' in h and 'apple-touch-icon" sizes="512x512" href="https://wcccmga.org/site-icon.png"' in h and '<title>Flagstick</title>' not in h and '<link rel="icon" href="favicon.png' not in h and 'og:url" content="https://wcccmga.org/"' in h,(st,h.count('og:')))
    st,ct,b=get('/mga/site','www.wcccmga.org'); bad+=check('www. and any path: the same branded app page (the static rewrite)',st==200 and '<title>Men’s Golf Association</title>' in b.decode() and 'boot();' in b.decode(),(st,ct))
    st,ct,b=get('/site-card.png','wcccmga.org'); bad+=check('/site-card.png is the preview card as a PNG',st==200 and ct=='image/png' and b[:8]==b'\x89PNG\r\n\x1a\n',(st,ct))
    st,ct,b=get('/site-icon.png','wcccmga.org'); bad+=check('/site-icon.png is the hub’s logo as a PNG',st==200 and ct=='image/png' and b[:8]==b'\x89PNG\r\n\x1a\n',(st,ct,len(b)))
    st,ct,b=get('/','wccc.flagstickhub.com'); h=b.decode(); bad+=check('a Flagstick host gets the page untouched',st==200 and '<title>Flagstick</title>' in h and '<meta property="og:title"' not in h and '<link rel="icon" href="favicon.png' in h,(st,))
    st,ct,b=get('/','www.somebody.org'); h=b.decode(); bad+=check('a host nobody owns gets the page untouched (and the app says no club there)',st==200 and '<title>Flagstick</title>' in h,(st,))
    try: get('/site-icon.png','www.somebody.org'); bad+=check('no icon for a stranger host',False,'200')
    except urllib.error.HTTPError as e: bad+=check('no icon for a stranger host',e.code==404,e.code)
    st,ct,b=get('/version.json','wcccmga.org'); bad+=check('version.json is served as the file',st==200 and 'application/json' in ct and json.loads(b).get('build'),(st,ct))
    st,ct,b=get('/register.html','wcccmga.org'); bad+=check('another page of the site is served as itself',st==200 and '<!doctype html>' in b.decode().lower() and 'Men’s Golf Association</title>' not in b.decode(),(st,))
    try: get('/../CLAUDE.md','wcccmga.org'); r='served'
    except urllib.error.HTTPError as e: r=e.code
    bad+=check('a path with .. cannot leave public/',r=='served' or r in (403,404),r)
    for path in ['/CLAUDE.md','/src/core.js','/tests/_harness.py','/tenants-setup.sql','/docs/tenancy.md','/supabase/functions/mail/index.ts','/tools/demo/run_seed.py','/server/site-server.js','/build.sh','/render.yaml','/README.md','/public/index.html','/%2e%2e/CLAUDE.md','/..%2fCLAUDE.md']:
        try: st,ct,b=get(path,'wccc.flagstickhub.com'); r=(st,ct,len(b)); ok=st==200 and 'text/html' in ct and b.rstrip().endswith(b'</html>') and b'boot();' in b
        except urllib.error.HTTPError as e: r=e.code; ok=e.code in (403,404)
        bad+=check(f'{path} is not served — only public/ is on the web (the path falls through to the app)',ok,r)
    for name in sorted(os.listdir(os.path.join(ROOT,'public'))):
        st,ct,b=get('/'+name,'wccc.flagstickhub.com'); bad+=check(f'/{name} is served as the file',st==200 and b==open(os.path.join(ROOT,'public',name),'rb').read(),(st,ct))
    extra=sorted(set(os.listdir(os.path.join(ROOT,'public')))-{f+'.html' for f in 'index cashier checkin score rules gamecast survey register book auction member pos expo clock proposal'.split()}-{'version.json'}-set(os.listdir(os.path.join(ROOT,'src','static'))))
    bad+=check('public/ holds the built pages, version.json and src/static/ — nothing else',not extra,extra)
finally:
    p.terminate()
print('ALL OK' if not bad else f'{bad} FAILED'); sys.exit(1 if bad else 0)
