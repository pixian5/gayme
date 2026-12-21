import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const ROOT=process.cwd();
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.webmanifest':'application/manifest+json','.ogg':'audio/ogg'};
const server=createServer(async(req,res)=>{const p0=req.url.split('?')[0]==='/'?'/index.html':req.url.split('?')[0];
 try{const d=await readFile(join(ROOT,decodeURIComponent(p0)));res.writeHead(200,{'content-type':MIME[extname(p0)]||'application/octet-stream'});res.end(d);}catch{res.writeHead(404);res.end('nf');}});
await new Promise(r=>server.listen(0,r));const PORT=server.address().port;
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844}});
const p=await ctx.newPage();
await p.goto(`http://localhost:${PORT}/`);
await p.waitForFunction(()=>typeof Saves!=='undefined'&&window.__game,null,{timeout:20000});
await p.evaluate(()=>window.__game.newGame());
await p.waitForFunction(()=>typeof SCRIPT!=='undefined'&&Object.keys(SCRIPT).length>100,null,{timeout:20000});
const r=await p.evaluate(()=>{
  const ids=new Set(Object.keys(SCRIPT));
  const outs=(n)=>{const out=[]; const walk=(v,d)=>{ if(d>5||v==null) return;
      if(typeof v==='string'){ if(ids.has(v)) out.push(v); return; }
      if(Array.isArray(v)){ v.forEach(x=>walk(x,d+1)); return; }
      if(typeof v==='object'){ for(const k of Object.keys(v)){ if(k==='text'||k==='loopText'||k==='body'||k==='hint') continue; walk(v[k],d+1);} } };
    walk(n,0); return [...new Set(out)]; };
  const start='prologue_1'; const seen=new Set([start]); const q=[start];
  while(q.length){ const id=q.pop(); const n=SCRIPT[id]; if(!n) continue;
    for(const t of outs(n)) if(!seen.has(t)){seen.add(t);q.push(t);} }
  const unreach=[...ids].filter(id=>!seen.has(id));
  return {total:ids.size, reachable:seen.size, nun:unreach.length, unreach};
});
console.log('total',r.total,'reachable',r.reachable,'unreach',r.nun);
console.log(r.unreach.join(' '));
await b.close();server.close();
