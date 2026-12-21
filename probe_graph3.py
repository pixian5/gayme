# 正确口径：出口 = next | choice | letter | if | minigame；并校验所有跳转目标存在
import json, subprocess, sys
js = r'''
const fs=require("fs"), vm=require("vm");
let code=fs.readFileSync("js/script.js","utf8").replace(/^\s*export\s+/gm,"");
code += "\n;globalThis.__X={S:SCRIPT,P:PORTRAITS,CH:CHARACTERS};";
const ctx={console, window:{}, document:{}, navigator:{}, location:{}}; ctx.globalThis=ctx; vm.createContext(ctx);
vm.runInContext(code, ctx, {timeout:20000});
process.stdout.write(JSON.stringify(ctx.__X));
'''
out=subprocess.run(['node','-e',js],capture_output=True,text=True,cwd='.')
if out.returncode!=0: print(out.stderr[:400]); sys.exit(1)
X=json.loads(out.stdout); S=X['S']; P=X['P']
def targets(v):
    t=[]
    if v.get('next'): t.append(v['next'])
    for blk in ('choice','letter'):
        o=v.get(blk)
        if isinstance(o,dict):
            for opt in (o.get('options') or []):
                if opt.get('next'): t.append(opt['next'])
    iv=v.get('if')
    if isinstance(iv,dict):
        for k in ('then','else'):
            if iv.get(k): t.append(iv[k])
    mg=v.get('minigame') or v.get('miniGame')
    return t, bool(mg)
dead=[]; missing=[]
for k,v in S.items():
    if not isinstance(v,dict): continue
    t,isMg=targets(v)
    has=bool(t) or isMg or bool(v.get('ending'))
    if not has: dead.append((k, v.get('text','')[:30]))
    for x in t:
        if x not in S: missing.append((k,x))
print('无任何出口（排除 ending/玩法）', len(dead))
for d in dead: print('  ',d)
print('跳转目标不存在', len(missing))
for m in missing[:10]: print('  ',m)
# 逆向可达：从 prologue_1 出发
import collections
start=[k for k in S if k.startswith('prologue')]
seen=set(); q=collections.deque()
for s in start: q.append(s); seen.add(s)
while q:
    k=q.popleft(); v=S.get(k) or {}
    t,_=targets(v)
    for x in t:
        if x in S and x not in seen: seen.add(x); q.append(x)
print('可达节点', len(seen), '/', len(S), '孤儿', len(S)-len(seen))
orph=[k for k in S if k not in seen]
print('孤儿样例', orph[:12])
