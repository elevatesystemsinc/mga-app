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
const pngOf=v=>/^data:image\/png;base64,(.+)$/.exec(v||'');
const iconOf=D=>pngOf(D.icon||D.brand), cardOf=D=>pngOf(D.card||D.icon||D.brand);
function brandPage(html,site,host){ const D=site.doc||{}, name=D.org&&D.org.name||'', descr=D.tagline||(name+(D.club?' · '+D.club:'')), icon='https://'+host+'/site-icon.png', hasLogo=!!iconOf(D), card='https://'+host+'/site-card.png', hasCard=!!cardOf(D);
  const tags=`<title>${esc(name)}</title>\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="${esc(name)}">\n<meta property="og:title" content="${esc(name)}">\n<meta property="og:description" content="${esc(descr)}">\n<meta property="og:url" content="https://${esc(host)}/">\n<meta name="description" content="${esc(descr)}">\n<meta name="apple-mobile-web-app-title" content="${esc(name)}">`+(hasCard?`\n<meta property="og:image" content="${card}">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="${card}">`:'')+(hasLogo?`\n<link rel="icon" type="image/png" sizes="512x512" href="${icon}">\n<link rel="apple-touch-icon" sizes="512x512" href="${icon}">`:'');
  if(hasLogo) html=html.replace(/<link rel="icon"[^>]*>\s*/,'').replace(/<link rel="apple-touch-icon"[^>]*>\s*/,'');   // the Flagstick icons go before the organization's are written in
  return html.replace(/<title>[^<]*<\/title>/,tags); }
function createServer(o){ o=o||{}; const lookup=o.lookup;
  return http.createServer(async(req,res)=>{ try{
    const host=req.headers['x-forwarded-host']||req.headers.host||'', url=new URL(req.url,'http://x'), p=decodeURIComponent(url.pathname);
    if(p==='/site-icon.png'||p==='/site-card.png'){ const site=await siteFor(host,lookup); const b=site&&site.doc&&(p==='/site-card.png'?cardOf(site.doc):iconOf(site.doc)); if(!b){ res.writeHead(404); return res.end(); } const buf=Buffer.from(b[1],'base64'); res.writeHead(200,{'content-type':'image/png','content-length':buf.length,'cache-control':'public, max-age=300'}); return res.end(buf); }
    let file=path.normalize(path.join(ROOT,p)); if(file!==ROOT&&!file.startsWith(ROOT+path.sep)){ res.writeHead(403); return res.end(); }
    let st=null; try{ st=fs.statSync(file); }catch(e){} if(st&&st.isDirectory()){ file=path.join(file,'index.html'); try{ st=fs.statSync(file); }catch(e){ st=null; } }
    if(!st){ file=path.join(ROOT,'index.html'); }   // the static site's rewrite: every path is the app
    const ext=path.extname(file).toLowerCase(), type=MIME[ext]||'application/octet-stream';
    if(ext==='.html'&&path.basename(file)==='index.html'){ let html=fs.readFileSync(file,'utf8'); const site=await siteFor(host,lookup); if(site) html=brandPage(html,site,String(host).split(':')[0]); res.writeHead(200,{'content-type':type,'cache-control':'no-cache'}); return res.end(html); }
    res.writeHead(200,{'content-type':type,'cache-control':ext==='.json'?'no-cache':'public, max-age=300'}); fs.createReadStream(file).pipe(res); }
    catch(e){ res.writeHead(500,{'content-type':'text/plain'}); res.end('site server: '+e.message); } }); }
if(require.main===module){ createServer().listen(PORT,()=>console.log('Flagstick site server on '+PORT+' serving '+ROOT)); }
module.exports={createServer,brandPage,siteFor};
