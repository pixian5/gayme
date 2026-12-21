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
const ctx=await b.newContext({viewport:{width:1280,height:800}});
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,60)));
await p.goto(`http://localhost:${PORT}/`);
await p.waitForFunction(()=>typeof Saves!=='undefined'&&window.__game,null,{timeout:20000});
await p.evaluate(()=>{Saves.updateSetting('textSpeed',9);Saves.updateSetting('bgm',false);window.__game.newGame();});
await p.waitForTimeout(300);
await p.locator('#tutorial-layer .tutorial-ok').click({timeout:2000}).catch(()=>{});
await p.evaluate(()=>window.__game.gotoNode('d4_choice'));
await p.waitForTimeout(2200);
const before=await p.evaluate(()=>({node:window.__game.state.currentNode, focused:document.activeElement.tagName+'.'+(document.activeElement.className||'').toString().split(' ')[0]}));
await p.keyboard.press('1');
await p.waitForTimeout(1200);
const after=await p.evaluate(()=>({node:window.__game.state.currentNode}));
// 菜单：Esc 关闭
await p.evaluate(()=>document.querySelector('[data-menu="config"]').click());
await p.waitForTimeout(600);
const opened=await p.evaluate(()=>!document.getElementById('overlay').classList.contains('hidden'));
await p.keyboard.press('Escape');
await p.waitForTimeout(500);
const closed=await p.evaluate(()=>document.getElementById('overlay').classList.contains('hidden'));
// Tab 焦点在标题页能否落到按钮
await p.evaluate(()=>window.__game.backToTitle());
await p.waitForTimeout(1200);
const tabs=[];
for(let i=0;i<4;i++){await p.keyboard.press('Tab'); tabs.push(await p.evaluate(()=>document.activeElement.tagName+'.'+(document.activeElement.className||'').toString().split(' ')[0]+':'+(document.activeElement.textContent||'').trim().slice(0,6)));}
console.log(JSON.stringify({before, after, opened, closed, tabs, errs:errs.length}));
await b.close();server.close();
