# 剧本文本质检：重复句、标点连用、引号不配对、占位符残留、半角标点夹中文
import re, json, subprocess, sys
js = r'''
const fs=require("fs"), vm=require("vm");
let code=fs.readFileSync("js/script.js","utf8");
code=code.replace(/^\s*export\s+/gm,"");
code += "\n;globalThis.__S = SCRIPT;";
const ctx={console, window:{}, document:{}, navigator:{}, location:{}}; ctx.globalThis=ctx; vm.createContext(ctx);
vm.runInContext(code, ctx, {timeout:20000});
const S=ctx.__S;
process.stdout.write(JSON.stringify(Object.keys(S).map(k=>({k, t:(S[k]&&S[k].text)||"", sp:(S[k]&&S[k].speaker)||""}))));
'''
out = subprocess.run(['node','-e',js], capture_output=True, text=True, cwd='.')
if out.returncode!=0:
    print('node err', (out.stderr or '')[:600]); sys.exit(1)
nodes=json.loads(out.stdout)
print('节点数', len(nodes))
issues=[]
for n in nodes:
    t=n['t'] or ''
    if not t: continue
    for pat in ['TODO','FIXME','xxx','XXX','${','undefined','NaN']:
        if pat in t: issues.append(('占位符', n['k'], pat, t[:60]))
    for m in re.finditer(r'([。！？，、；：])\1+', t): issues.append(('标点重复', n['k'], m.group(0), t[max(0,m.start()-20):m.start()+20]))
    for m in re.finditer(r'[，。！？；：][。！？；]', t): issues.append(('标点混用', n['k'], m.group(0), t[max(0,m.start()-20):m.start()+20]))
    for a,b in [('「','」'),('『','』'),('“','”'),('（','）'),('《','》')]:
        if t.count(a)!=t.count(b): issues.append(('引号不配对', n['k'], f'{a}{t.count(a)}/{b}{t.count(b)}', t[:70]))
    for m in re.finditer(r'[\u4e00-\u9fa5][,.;:!?][\u4e00-\u9fa5]', t): issues.append(('半角标点', n['k'], m.group(0), t[max(0,m.start()-15):m.start()+15]))
    for m in re.finditer(r'(.{8,24}?)\1', t): issues.append(('相邻重复', n['k'], m.group(0)[:28], t[:60]))
    for m in re.finditer(r'[\u4e00-\u9fa5]  +[\u4e00-\u9fa5]', t): issues.append(('多余空格', n['k'], m.group(0), t[max(0,m.start()-15):m.start()+15]))
print('问题数', len(issues))
from collections import Counter
print(Counter(i[0] for i in issues))
for i in issues[:30]: print(i)
