# 死路 / 玩法类型 / 解锁引用 / 立绘 id 一致性
import json, subprocess, sys
js = r'''
const fs=require("fs"), vm=require("vm");
let code=fs.readFileSync("js/script.js","utf8").replace(/^\s*export\s+/gm,"");
code += "\n;globalThis.__X = {S:SCRIPT, C:CHARACTERS, P:typeof PORTRAITS!=='undefined'?PORTRAITS:{}, R:typeof COMPOSE_RECIPES!=='undefined'?COMPOSE_RECIPES:{}};";
const ctx={console, window:{}, document:{}, navigator:{}, location:{}}; ctx.globalThis=ctx; vm.createContext(ctx);
vm.runInContext(code, ctx, {timeout:20000});
process.stdout.write(JSON.stringify(ctx.__X));
'''
out=subprocess.run(['node','-e',js],capture_output=True,text=True,cwd='.')
if out.returncode!=0: print(out.stderr[:500]); sys.exit(1)
X=json.loads(out.stdout); S=X['S']; C=X['C']; P=X['P']; R=X['R']
print('SCRIPT',len(S),'CHARACTERS',list(C),'PORTRAITS',list(P),'RECIPES',list(R)[:8])
# 死路：无 next / choices / 非 ending
dead=[]
for k,v in S.items():
    if not isinstance(v,dict): continue
    nxt=v.get('next'); ch=v.get('choices') or []
    if not nxt and not ch:
        dead.append((k, v.get('ending'), v.get('text','')[:24]))
print('无出口节点', len(dead))
for d in dead: print('  ',d)
# 跳转目标存在性（next）
bad=[]
for k,v in S.items():
    if not isinstance(v,dict): continue
    nxt=v.get('next')
    if nxt and nxt not in S: bad.append((k,nxt))
print('next 指向不存在', len(bad), bad[:8])
# 玩法类型
mg={}
for k,v in S.items():
    if isinstance(v,dict) and v.get('miniGame'): mg.setdefault(v['miniGame'],[]).append(k)
print('玩法类型', {k:len(v) for k,v in mg.items()})
# 立绘 id
charbad=[]
for k,v in S.items():
    if not isinstance(v,dict): continue
    c=v.get('char'); cs=v.get('chars') or []
    if c and c not in P: charbad.append(('char',k,c))
    for it in cs:
        cid=it.get('id') if isinstance(it,dict) else it
        if cid and cid not in P: charbad.append(('chars',k,cid))
print('立绘 id 不存在', len(charbad), charbad[:6])
# 解锁引用：letter / cg_unlock / keywords
import collections
letters=collections.Counter(); cgs=collections.Counter(); kws=collections.Counter()
for k,v in S.items():
    if not isinstance(v,dict): continue
    if v.get('letter'): letters[v['letter']]+=1
    for x in (v.get('cg_unlock') or ([] if isinstance(v.get('cg_unlock'),str) else [])): cgs[x]+=1
    if isinstance(v.get('cg_unlock'),str): cgs[v['cg_unlock']]+=1
    for x in (v.get('keywords') or []): kws[x]+=1
print('letter 引用', len(letters), list(letters)[:6])
print('cg_unlock 引用', len(cgs), list(cgs)[:6])
print('keywords 引用', len(kws), list(kws)[:8])
