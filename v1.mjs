import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const ROOT=process.cwd();
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.webmanifest':'application/manifest+json','.ogg':'audio/ogg'};
const server=createServer(async(req,res)=>{const p=req.url.split('?')[0]==='/'?'/index.html':req.url.split('?')[0];
 try{const d=await readFile(join(ROOT,decodeURIComponent(p)));res.writeHead(200,{'content-type':MIME[extname(p)]||'application/octet-stream'});res.end(d);}catch{res.writeHead(404);res.end('nf');}});
await new Promise(r=>server.listen(0,r));const PORT=server.address().port;
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844}});
const p=await ctx.newPage();
await p.goto(`http://localhost:${PORT}/`);
await p.waitForFunction(()=>typeof Saves!=='undefined'&&window.__game,null,{timeout:20000});
const r=await p.evaluate(()=>{
  // SCRIPT 不在 window 上，从 bundle 里拿？先探测全局名字
  const names=Object.keys(window).filter(k=>/script|nodes|story/i.test(k));
  return {names, hasScript: typeof SCRIPT!=='undefined'};
});
console.log(JSON.stringify(r));
await b.close();server.close();
