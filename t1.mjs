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
for (const [w,h] of [[844,390],[820,400],[768,576],[667,375],[1024,600],[320,480]]) {
 const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 const p=await ctx.newPage();
 await p.goto(`http://localhost:${PORT}/`);
 await p.waitForFunction(()=>typeof Saves!=='undefined'&&window.__game,null,{timeout:20000});
 await p.evaluate(()=>{Saves.updateSetting('textSpeed',9);Saves.updateSetting('bgm',false);window.__game.newGame();});
 await p.waitForTimeout(300);
 await p.locator('#tutorial-layer .tutorial-ok').click({timeout:2000}).catch(()=>{});
 await p.evaluate(()=>window.__game.gotoNode('d2_noon_2'));
 await p.waitForTimeout(2000);
 const r=await p.evaluate(()=>{
  const g=(id)=>{const e=document.getElementById(id); if(!e) return null; const r=e.getBoundingClientRect(); return [Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)];};
  const ov=(a,b)=>{if(!a||!b) return null; const w=Math.min(a[2],b[2])-Math.max(a[0],b[0]), h=Math.min(a[3],b[3])-Math.max(a[1],b[1]); return (w>0&&h>0)?[Math.round(w),Math.round(h)]:null;};
  const top=g('top-bar'), day=g('day-bar'), heart=g('heart-bar'), dlg=g('dialog-box');
  return {top,day,heart,dlg, ov_top_day:ov(top,day), ov_top_heart:ov(top,heart), ov_day_heart:ov(day,heart), ov_day_dlg:ov(day,dlg), vw:innerWidth, vh:innerHeight};
 });
 console.log(w+'x'+h, JSON.stringify(r));
 await ctx.close();
}
await b.close();server.close();
