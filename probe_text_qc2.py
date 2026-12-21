# 全字段扫：递归所有字符串；另查极短正文、空选项、选项与 next 不对应
import re, json, subprocess, sys
js = r'''
const fs=require("fs"), vm=require("vm");
let code=fs.readFileSync("js/script.js","utf8").replace(/^\s*export\s+/gm,"");
code += "\n;globalThis.__S = SCRIPT; globalThis.__C = CHARACTERS;";
const ctx={console, window:{}, document:{}, navigator:{}, location:{}}; ctx.globalThis=ctx; vm.createContext(ctx);
vm.runInContext(code, ctx, {timeout:20000});
process.stdout.write(JSON.stringify({S:ctx.__S, C:ctx.__C}));
'''
out=subprocess.run(['node','-e',js],capture_output=True,text=True,cwd='.')
if out.returncode!=0: print('err',out.stderr[:400]); sys.exit(1)
data=json.loads(out.stdout); S=data['S']; C=data['C']
def walk(o,path,acc):
    if isinstance(o,str): acc.append((path,o))
    elif isinstance(o,dict):
        for k,v in o.items(): walk(v,f'{path}.{k}',acc)
    elif isinstance(o,list):
        for i,v in enumerate(o): walk(v,f'{path}[{i}]',acc)
strings=[]; walk(S,'SCRIPT',strings)
print('字符串字段数', len(strings))
issues=[]
for path,t in strings:
    if not t or len(t)<1: continue
    for pat in ['TODO','FIXME','${','undefined','NaN','[object']:
        if pat in t: issues.append(('占位符',path,pat,t[:50]))
    for m in re.finditer(r'([。！？，、；：])\1+',t): issues.append(('标点重复',path,m.group(0),t[:50]))
    for a,b in [('「','」'),('『','』'),('“','”'),('（','）'),('《','》')]:
        if t.count(a)!=t.count(b): issues.append(('引号不配对',path,f'{a}{t.count(a)}/{b}{t.count(b)}',t[:60]))
    for m in re.finditer(r'[\u4e00-\u9fa5][,;:!?][\u4e00-\u9fa5]',t): issues.append(('半角标点',path,m.group(0),t[:50]))
print('全字段问题', len(issues))
for i in issues[:20]: print(i)
# 极短正文
short=[(k,v.get('text','')) for k,v in S.items() if isinstance(v,dict) and isinstance(v.get('text'),str) and 0<len(v['text'])<=3]
print('正文<=3字的节点', len(short)); print(short[:12])
# 空正文
empty=[k for k,v in S.items() if isinstance(v,dict) and v.get('text')=='' and not v.get('choices')]
print('空正文且无选项', len(empty), empty[:10])
# 选项
bad_opt=[]
for k,v in S.items():
    if not isinstance(v,dict): continue
    for i,o in enumerate(v.get('choices') or []):
        txt=o.get('text') or o.get('label') or ''
        nxt=o.get('next') or o.get('to') or ''
        if not txt.strip(): bad_opt.append(('空选项',k,i))
        if not nxt: bad_opt.append(('无跳转',k,i,txt[:20]))
        elif nxt not in S: bad_opt.append(('跳转不存在',k,i,nxt))
print('选项问题', len(bad_opt)); [print(x) for x in bad_opt[:15]]
