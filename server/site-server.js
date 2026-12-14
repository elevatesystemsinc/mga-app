/* Flagstick — the site server for an organization's own domain (www.wcccmga.org).
   Render's static site serves one index.html to every host, so a text message or Slack preview of wcccmga.org read "Flagstick" with the
   Flagstick crest: a link preview is built from the HTML as served, before any script runs. This small server (Node built-ins only, no
   dependencies) serves the same built files from public/ (the folder build.sh writes — never the repository itself) and, for a host that is not under the Flagstick domain, asks `site_by_host`
   which organization owns it and rewrites the page's <title>, icons and Open Graph tags to that organization — its name, its tagline and its
   logo (served at /site-icon.png from the brand the hub published). Everything else (the hub's routes, the public pages, version.json) is
   served as the static site serves it, with the same /* → index.html rewrite. Run: node server/site-server.js (PORT, default 10000).
   The Supabase address and anon key are read from config.js, so there is nothing to configure on Render beyond the custom domain. */
'use strict';
const http=require('http'), fs=require('fs'), path=require('path'), https=require('https');
const ROOT=path.resolve(__dirname,'..','public'), PORT=+process.env.PORT||10000;
const CFG=(()=>{ try{ const s=fs.readFileSync(path.join(ROOT,'config.js'),'utf8'); const url=(/url:\s*"([^"]+)"/.exec(s)||[])[1], key=(/anonKey:\s*"([^"]+)"/.exec(s)||[])[1]; return {url,key}; }catch(e){ return {}; } })();
const BASE_DOMAIN=(process.env.BASE_DOMAIN||'flagstickhub.com').toLowerCase();
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.txt':'text/plain; charset=utf-8','.webp':'image/webp','.woff2':'font/woff2','.pdf':'application/pdf'};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* which organization owns a host — site_by_host through the REST API, cached a minute (a miss is cached too) */
const cache=new Map();
function restLookup(host){ return new Promise(res=>{ if(!CFG.url||!CFG.key) return res(null);
  const u=new URL(CFG.url+'/rest/v1/rpc/site_by_host'), body=JSON.stringify({p_host:host});
  const q=https.request({method:'POST',hostname:u.hostname,path:u.pathname,headers:{'content-type':'application/json','apikey':CFG.key,'authorization':'Bearer '+CFG.key,'content-length':Buffer.byteLength(body)}},r=>{ let d=''; r.on('data',c=>d+=c); r.on('end',()=>{ try{ const j=JSON.parse(d); res(j&&j.doc?j:null); }catch(e){ res(null); } }); });
  q.on('error',()=>res(null)); q.setTimeout(4000,()=>{ q.destroy(); res(null); }); q.end(body); }); }
async function siteFor(host,lookup){ host=String(host||'').toLowerCase().split(':')[0]; if(!host||host===BASE_DOMAIN||host.endsWith('.'+BASE_DOMAIN)||/^(localhost|127\.)/.test(host)) return null;
  const c=cache.get(host); if(c&&Date.now()-c.at<60000) return c.site; const site=await (lookup||restLookup)(host); cache.set(host,{at:Date.now(),site}); return site; }
/* the page, rewritten for the organization: title, icons, Open Graph */
/* the preview picture (og:image) is the logo on a navy 1200×630 card the hub renders (doc.card); the icons are the navy square (doc.icon) */
const pngOf=v=>{ const m=/^data:(image\/(?:png|jpeg));base64,(.+)$/.exec(v||''); return m?[m[0],m[2],m[1]]:null; };   // [whole, base64, mime] — the strip is a JPEG
const iconOf=D=>pngOf(D.icon||D.brand), cardOf=D=>pngOf(D.card||D.icon||D.brand), stripOf=D=>pngOf(D.strip);
/* A tournament's public pages on the organization's own host — rules.html (the rules & pairings link posted in BAND), score.html, gamecast.html with ?e=<slug>:
   the preview names the tournament and carries the association's logo (the owner, Dec 10, 2026, on the first card: "Now it's huge. downsize a lil and use the
   association logo"). The picture is the short strip the hub publishes (doc.strip, the logo on navy 1200×420, served at /site-strip.png); without one, the square icon. */
const EVENT_PAGES={'rules.html':'Rules & pairings','score.html':'Live scoring','gamecast.html':'GameCast'};
const evCache=new Map();
function restEvent(tenant,slug){ return new Promise(res=>{ if(!CFG.url||!CFG.key||!slug) return res(null);
  const u=new URL(CFG.url+'/rest/v1/rpc/golf_event'), body=JSON.stringify(tenant?{p_slug:slug,p_tenant:tenant}:{p_slug:slug});
  const q=https.request({method:'POST',hostname:u.hostname,path:u.pathname,headers:{'content-type':'application/json','apikey':CFG.key,'authorization':'Bearer '+CFG.key,'content-length':Buffer.byteLength(body)}},r=>{ let d=''; r.on('data',c=>d+=c); r.on('end',()=>{ try{ const j=JSON.parse(d); res(j&&j.name?j:null); }catch(e){ res(null); } }); });
  q.on('error',()=>res(null)); q.setTimeout(4000,()=>{ q.destroy(); res(null); }); q.end(body); }); }
async function eventFor(tenant,slug,lookup){ slug=String(slug||'').trim().toLowerCase().slice(0,200); if(!slug) return null; const k=(tenant||'')+'|'+slug, c=evCache.get(k); if(c&&Date.now()-c.at<60000) return c.ev;
  const ev=await (lookup||restEvent)(tenant,slug); if(evCache.size>500) evCache.clear(); evCache.set(k,{at:Date.now(),ev}); return ev; }
function eventPage(html,site,host,page,ev,search){ const D=site.doc||{}, org=D.org&&D.org.name||'', kind=EVENT_PAGES[page], S=ev&&ev.sheet||null;
  const name=String(S&&S.title||ev&&ev.name||'').replace(/\s·\s[A-Z][a-z]{2} \d{1,2}(, \d{4})?$/,''), title=name?`${name} — ${kind}`:(org?`${org} — ${kind}`:kind);
  const d=ev&&/^\d{4}-\d\d-\d\d$/.test(ev.date||'')?new Date(ev.date+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',timeZone:'UTC'}):'', where=[d,S&&S.course].filter(Boolean).join(' · ');
  const what=page==='rules.html'?'The format and rules, and every group’s starting hole — find your name.':page==='score.html'?'Enter your group’s scores and follow the leaderboard as they come in.':'Follow the round live, hole by hole.';
  const descr=(where?where+'. ':'')+what, strip=stripOf(D), icon=iconOf(D), base='https://'+host, img=strip?base+'/site-strip.png':icon?base+'/site-icon.png':'';
  const tags=`<title>${esc(title)}</title>\n<meta name="description" content="${esc(descr)}">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="${esc(org||'Flagstick')}">\n<meta property="og:title" content="${esc(title)}">\n<meta property="og:description" content="${esc(descr)}">\n<meta property="og:url" content="${esc(base+'/'+page+(search||''))}">`+
    (img?`\n<meta property="og:image" content="${img}">`+(strip?`\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="420">\n<meta name="twitter:card" content="summary_large_image">`:`\n<meta property="og:image:width" content="512">\n<meta property="og:image:height" content="512">\n<meta name="twitter:card" content="summary">`)+`\n<meta name="twitter:image" content="${img}">`:'')+
    (icon?`\n<link rel="icon" type="image/png" sizes="512x512" href="${base}/site-icon.png">\n<link rel="apple-touch-icon" sizes="512x512" href="${base}/site-icon.png">`:'');
  html=html.replace(/<!--OG[\s\S]*?-->\s*/g,'').replace(/<!--\/OG-->\s*/g,'').replace(/<meta (?:property="og:[^"]*"|name="(?:description|twitter:[^"]*)")[^>]*>\s*/g,'');   // the file's own generic preview goes
  if(icon) html=html.replace(/<link rel="icon"[^>]*>\s*/,'').replace(/<link rel="apple-touch-icon"[^>]*>\s*/,'');
  return html.replace(/<title>[^<]*<\/title>/,()=>tags); }
function brandPage(html,site,host){ const D=site.doc||{}, name=D.org&&D.org.name||'', descr=D.tagline||(name+(D.club?' · '+D.club:'')), icon='https://'+host+'/site-icon.png', hasLogo=!!iconOf(D), card='https://'+host+'/site-card.png', hasCard=!!cardOf(D);
  const tags=`<title>${esc(name)}</title>\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="${esc(name)}">\n<meta property="og:title" content="${esc(name)}">\n<meta property="og:description" content="${esc(descr)}">\n<meta property="og:url" content="https://${esc(host)}/">\n<meta name="description" content="${esc(descr)}">\n<meta name="apple-mobile-web-app-title" content="${esc(name)}">`+(hasCard?`\n<meta property="og:image" content="${card}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="${card}">`:'')+(hasLogo?`\n<link rel="icon" type="image/png" sizes="512x512" href="${icon}">\n<link rel="apple-touch-icon" sizes="512x512" href="${icon}">`:'');
  if(hasLogo) html=html.replace(/<link rel="icon"[^>]*>\s*/,'').replace(/<link rel="apple-touch-icon"[^>]*>\s*/,'');   // the Flagstick icons go before the organization's are written in
  return html.replace(/<title>[^<]*<\/title>/,tags); }
function createServer(o){ o=o||{}; const lookup=o.lookup, evLookup=o.event;
  return http.createServer(async(req,res)=>{ try{
    const host=req.headers['x-forwarded-host']||req.headers.host||'', url=new URL(req.url,'http://x'), p=decodeURIComponent(url.pathname);
    if(p==='/site-icon.png'||p==='/site-card.png'||p==='/site-strip.png'){ const site=await siteFor(host,lookup); const b=site&&site.doc&&(p==='/site-card.png'?cardOf(site.doc):p==='/site-strip.png'?stripOf(site.doc):iconOf(site.doc)); if(!b){ res.writeHead(404); return res.end(); } const buf=Buffer.from(b[1],'base64'); res.writeHead(200,{'content-type':b[2]||'image/png','content-length':buf.length,'cache-control':'public, max-age=300'}); return res.end(buf); }
    let file=path.normalize(path.join(ROOT,p)); if(file!==ROOT&&!file.startsWith(ROOT+path.sep)){ res.writeHead(403); return res.end(); }
    let st=null; try{ st=fs.statSync(file); }catch(e){} if(st&&st.isDirectory()){ file=path.join(file,'index.html'); try{ st=fs.statSync(file); }catch(e){ st=null; } }
    if(!st){ file=path.join(ROOT,'index.html'); }   // the static site's rewrite: every path is the app
    const ext=path.extname(file).toLowerCase(), type=MIME[ext]||'application/octet-stream';
    if(ext==='.html'&&path.basename(file)==='index.html'){ let html=fs.readFileSync(file,'utf8'); const site=await siteFor(host,lookup); if(site) html=brandPage(html,site,String(host).split(':')[0]); res.writeHead(200,{'content-type':type,'cache-control':'no-cache'}); return res.end(html); }
    if(ext==='.html'&&EVENT_PAGES[path.basename(file)]){ const site=await siteFor(host,lookup); if(site){ const pg=path.basename(file), ev=await eventFor(site.tenant,url.searchParams.get('e'),evLookup); res.writeHead(200,{'content-type':type,'cache-control':'no-cache'}); return res.end(eventPage(fs.readFileSync(file,'utf8'),site,String(host).split(':')[0],pg,ev,url.search)); } }
    res.writeHead(200,{'content-type':type,'cache-control':ext==='.json'?'no-cache':'public, max-age=300'}); fs.createReadStream(file).pipe(res); }
    catch(e){ res.writeHead(500,{'content-type':'text/plain'}); res.end('site server: '+e.message); } }); }
if(require.main===module){ createServer().listen(PORT,()=>console.log('Flagstick site server on '+PORT+' serving '+ROOT)); }
module.exports={createServer,brandPage,siteFor,eventPage};
