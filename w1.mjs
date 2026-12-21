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
for (const [w,h] of [[320,480],[844,390]]) {
 const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,60)));
 await p.goto(`http://localhost:${PORT}/`);
 await p.waitForFunction(()=>typeof Saves!=='undefined'&&window.__game,null,{timeout:20000});
 await p.evaluate(()=>{Saves.updateSetting('textSpeed',9);Saves.updateSetting('bgm',false);window.__game.newGame();});
 await p.waitForTimeout(300);
 await p.locator('#tutorial-layer .tutorial-ok').click({timeout:2000}).catch(()=>{});
 for (const id of ['true_choice','afterword_entry','true_break_4','afterword_reply','afterword_mailbox_reply']) {
   await p.evaluate(x=>window.__game.gotoNode(x),id);
   await p.waitForTimeout(2600);
   const r=await p.evaluate(()=>{
     const c=document.getElementById('choices');
     const vis=[...c.querySelectorAll('button')].filter(b=>b.offsetParent);
     const out=[];
     for(const b of vis){const r=b.getBoundingClientRect(); if(r.top<-1||r.bottom>innerHeight+1){
        const el=document.elementFromPoint(r.left+r.width/2, Math.max(1,Math.min(innerHeight-1,r.top+r.height/2)));
        out.push({t:b.textContent.trim().slice(0,10), rect:[Math.round(r.top),Math.round(r.bottom)], hit:el?el.tagName:null});}}
     const ta=c.querySelector('textarea');
     const tb=ta&&ta.getBoundingClientRect();
     return {nBtn:vis.length, outOfView:out.length, sample:out.slice(0,2), textarea: tb?[Math.round(tb.top),Math.round(tb.bottom),tb.top>=0&&tb.bottom<=innerHeight]:null,
       chScroll:[Math.round(c.scrollHeight),Math.round(c.clientHeight)], vh:innerHeight};
   });
   console.log(w+'x'+h, id, JSON.stringify(r));
 }
 console.log(w+'x'+h,'errs='+errs.length, errs.slice(0,2).join('|'));
 await ctx.close();
}
await b.close();server.close();
