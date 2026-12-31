"""crew.py 的检查：两个进程对着跑一遍发、收、交回、返修、验收。python -X utf8 scripts/test_crew.py"""
import re, subprocess as sp, sys, tempfile
from pathlib import Path
C=[sys.executable,'-X','utf8',str(Path(__file__).with_name('crew.py'))]; T=tempfile.TemporaryDirectory(); P=Path(T.name)/'片'; P.mkdir(); (P/'work').mkdir(exist_ok=True); (P/'wish.txt').write_text('一只纸船过河','utf-8')
def run(*a):
    r=sp.run([*C,*map(str,a)],capture_output=True,text=True,encoding='utf-8'); return r.returncode,(r.stdout+r.stderr).strip()
def bg(*a): return sp.Popen([*C,*map(str,a)],stdout=sp.PIPE,stderr=sp.STDOUT,text=True,encoding='utf-8')
n=0
def ok(what,c,extra=''):
    global n; n+=not c; print('过' if c else '没过',what,'' if c else extra)
st=lambda b: re.search(r'^状态：([^（\n]+)',b.read_text('utf-8'),re.M)[1]
run('set',P,'--with','Claude Code','--give','三维'); r,o=run('brief',P,'三维','纸船模型'); B=next((P/'work/搭档').glob('*.md'))
ok('草稿不能交回',run('done',B)[0]==1); ok('有空不能发',run('send',B)[0]==1)
w=bg('wait',P,'--as','Claude Code','--hours','0.01'); other=bg('wait',P,'--as','别人','--hours','0.001')
B.write_text(re.sub(r'（填：[^）]*）','已填',B.read_text('utf-8')),'utf-8'); r,o=run('send',B); ok('发出去',r==0 and '--as "Claude Code"' in o,o)
o=w.communicate(timeout=20)[0]; ok('搭档自己收到全文','纸船模型' in o and '# 任务书：三维' in o,o); ok('名字不对的收不到','纸船模型' not in other.communicate(timeout=20)[0]); ok('标成在做',st(B)=='在做',st(B))
ok('没交回不能验收',run('accept',B)[0]==1); ok('没交回不能退',run('redo',B,'x')[0]==1); ok('交回空着不让交',run('done',B)[0]==1)
w=bg('wait',P,'--hours','0.01'); t=B.read_text('utf-8')
for a,b in (('加了哪些文件：','加了哪些文件：\n  - web/assets/boat/boat.glb'),('看哪几格：','看哪几格：0、40'),('自己定的事：\n','自己定的事：没有\n'),('没查过的：','没查过的：没有')): t=t.replace(a,b)
B.write_text(t,'utf-8'); r,o=run('done',B); ok('交回',r==0,o); ok('导演自己收到','boat.glb' in w.communicate(timeout=20)[0])
for k in (1,2):
    r,o=run('redo',B,f'第 {k} 处不对'); ok(f'退第 {k} 次',r==0 and (('收回来' in o)==(k>=2)),o)
    o=bg('wait',P,'--as','Claude Code','--hours','0.01').communicate(timeout=20)[0]; ok('搭档收到返修',f'第 {k} 处不对' in o); ok('返修没填不让交',run('done',B)[0]==1)
    t=B.read_text('utf-8'); i=t.rfind('## 交回（'); B.write_text(t[:i]+re.sub(r'：$','：没有',t[i:],flags=re.M),'utf-8'); ok('返修交回',run('done',B)[0]==0)
ok('验收',run('accept',B)[0]==0 and st(B)=='验收'); ok('验收后不再重复送到',"到时间了" in bg('wait',P,'--hours','0.001').communicate(timeout=20)[0])

# 「交回」被误删、漏写：不让交，任务书一个字不动；合法的照样交得出去
FIRST=('改了、加了哪些文件','在哪看、看哪几格','自己定的事','没做到的、没查过的'); AGAIN=('改了哪些文件','改前改后看哪几格','没做到的')
Q=Path(T.name)/'误删'; (Q/'work').mkdir(parents=True); (Q/'wish.txt').write_text('一只纸船过河','utf-8'); run('set',Q,'--with','另一个','--give','三维'); run('brief',Q,'三维','纸船模型'); D=next((Q/'work/搭档').glob('*.md'))
D.write_text(re.sub(r'（填：[^）]*）','已填',D.read_text('utf-8')),'utf-8'); run('send',D)
cut=lambda t,h: t[:t.rfind('\n'+h)]+'\n'                                     # 从最后一个这样的标题起全删掉
def fill(t,v='没有'): i=t.rfind('\n## 交回（'); return t[:i]+re.sub(r'：$','：'+v,t[i:],flags=re.M)
def edit(t,k,f): i=t.rfind('\n## 交回（'); return t[:i]+re.sub(rf'^- {k}：.*\n',f,t[i:],flags=re.M)
def refuse(what,text,say):
    D.write_text(text,'utf-8'); was=D.read_bytes(); r,o=run('done',D); ok(what,r==1 and say in o and D.read_bytes()==was and len(list(D.parent.iterdir()))==1,f'退出码 {r}，{o}')
def wrong(name,need,t):
    """t 是这一轮刚发来、还没填的任务书"""
    refuse(f'{name}：整节「交回」没了',cut(t,'## 交回（'),'不见了')
    for k in need:
        refuse(f'{name}：少了「{k}」',edit(fill(t),k,''),f'- {k}：'); refuse(f'{name}：「{k}」写了两次',edit(fill(t),k,lambda m:m[0]*2),'不止一次'); refuse(f'{name}：「{k}」空着',edit(fill(t),k,f'- {k}：\n'),'空着')
    refuse(f'{name}：只敲了空格',fill(t,' \u3000'),'空着')
def right(name,text): D.write_text(text,'utf-8'); r,o=run('done',D); ok(name,r==0 and st(D)=='交回',o)
t=D.read_text('utf-8'); wrong('头一回',FIRST,t); right('头一回：答案缩进写在下一行',fill(t,'\n  - web/assets/boat/boat.glb\n  - 第 0、40 格'))
for k in (1,2):
    run('redo',D,f'第 {k} 处不对'); t=D.read_text('utf-8'); wrong(f'返修 {k}',AGAIN,t)
    if k==1: refuse('返修 1：连导演的话一起删了',cut(t,'## 返修 '),'先向导演要回来')
    D.write_text(t,'utf-8'); bg('wait',Q,'--as','另一个','--hours','0.01').communicate(timeout=20); refuse(f'返修 {k}：收下以后才删的',cut(D.read_text('utf-8'),'## 交回（'),'上一轮填过的不算')
    right(f'返修 {k}：'+('填「没有」' if k==1 else '答案缩进写在下一行'),fill(t,'没有' if k==1 else '\n  第 0、40 格'))
run('redo',D,'第 3 处不对'); right('标题里的提示删掉了也算',fill(D.read_text('utf-8')).replace('## 交回（第 3 次返修）','## 交回'))

# 第几次返修记在「状态」那行，正文删成什么样都认得：签收以后把最新一轮整段删光，旧的交回不能顶上
def fresh(name):
    F=Path(T.name)/name; (F/'work').mkdir(parents=True); (F/'wish.txt').write_text('一只纸船过河','utf-8'); run('set',F,'--with','另一个','--give','三维'); run('brief',F,'三维','纸船模型'); b=next((F/'work/搭档').glob('*.md'))
    b.write_text(re.sub(r'（填：[^）]*）','已填',b.read_text('utf-8')),'utf-8'); run('send',b); return F,b
def sign(F): return bg('wait',F,'--as','另一个','--hours','0.01').communicate(timeout=20)[0]
def idle(F): return '到时间了' in bg('wait',F,'--hours','0').communicate(timeout=20)[0]
top=lambda b: re.search(r'^状态：.*$',b.read_text('utf-8'),re.M)[0]
def hand(b,v='没有'): b.write_text(fill(b.read_text('utf-8'),v),'utf-8'); return run('done',b)
def stop(what,F,b,text,say):
    b.write_text(text,'utf-8'); was=b.read_bytes(); s=st(b); r,o=run('done',b); ok(what,r==1 and say in o and b.read_bytes()==was and st(b)==s and idle(F),f'退出码 {r}，{o}')
old=lambda b: b.write_text(re.sub(r'^(状态：[^（\n]+（[^，）\n]+)，[^）\n]*）',r'\1）',b.read_text('utf-8'),count=1,flags=re.M),'utf-8')     # 变回没记轮次的旧任务书
F,b=fresh('签收后整段删'); sign(F); r,o=hand(b); ok('记轮次：头一回照常交',r==0 and '头一回' in top(b),o)
for k in (1,2):
    run('redo',b,f'第 {k} 处不对'); ok(f'返修 {k}：状态行记着第几次',f'第 {k} 次返修' in top(b),top(b)); sign(F); ok(f'返修 {k}：签收以后还记着',st(b)=='在做' and f'第 {k} 次返修' in top(b),top(b)); t=b.read_text('utf-8')
    stop(f'返修 {k}：签收后从「返修 {k}」删到文末',F,b,cut(t,f'## 返修 {k}'),'先向导演要回来')
    stop(f'返修 {k}：填好了，但导演的话没了',F,b,re.sub(rf'\n## 返修 {k}\n[\s\S]*?(?=\n## 交回（第 {k} 次)','\n',fill(t)),'先向导演要回来')
    stop(f'返修 {k}：只剩标题，导演的话空了',F,b,re.sub(rf'(\n## 返修 {k}\n)[\s\S]*?(?=\n## 交回（第 {k} 次)',r'\1',fill(t)),'先向导演要回来')
    if k==2: i=t.index('\n## 交回（第 1 次返修）'); stop('返修 2：把第 1 次的交回抄过来充数',F,b,cut(t,'## 交回（')+t[i:t.index('\n## 返修 2')],'上一轮填过的不算')
    b.write_text(t,'utf-8'); r,o=hand(b,'没有' if k==1 else '\n  - 第 0、40 格'); ok(f'返修 {k}：没删的照常交，导演收得到',r==0 and st(b)=='交回' and f'第 {k} 处不对' in bg('wait',F,'--hours','0.01').communicate(timeout=20)[0],o)
run('accept',b); b.write_text(b.read_text('utf-8').replace('\n## 返修 1\n','\n## 改过一次\n'),'utf-8'); run('redo',b,'第 3 处不对'); ok('验收后再退，接着数第 3 次','第 3 次返修' in top(b) and '\n## 返修 3\n' in b.read_text('utf-8'),top(b))
sign(F); b.write_text(fill(b.read_text('utf-8')).replace('## 交回（第 3 次返修）','## 交回'),'utf-8'); r,o=run('done',b); ok('留着导演的话，标题只剩「交回」也算',r==0,o)
run('redo',b,'第 4 处不对'); b.write_text(fill(b.read_text('utf-8'))+'\n## 返修 4 改了什么\n\n船头抬高了一点\n','utf-8'); r,o=run('done',b); ok('答案后面自己加了小标题也算',r==0,o)
F,b=fresh('任务书里写着返修'); b.write_text(b.read_text('utf-8').replace('纸船模型','纸船模型。上一位留下的话：\n\n## 返修 2\n\n船头太低',1),'utf-8'); r,o=hand(b); ok('任务书正文里提到返修，头一回照常交',r==0 and '头一回' in top(b),o)
G,b=fresh('旧任务书'); old(b); sign(G); old(b); r,o=hand(b); ok('旧任务书：头一回照常交',r==0,o)
for k in (1,2):
    run('redo',b,f'第 {k} 处不对'); old(b); ok(f'旧任务书返修 {k}：备好了没记轮次的样子','次返修' not in top(b),top(b)); sign(G); t=b.read_text('utf-8')
    stop(f'旧任务书返修 {k}：签收时补记，再整段删也拦得住',G,b,cut(t,f'## 返修 {k}'),'先向导演要回来')
    b.write_text(t,'utf-8'); old(b); r,o=hand(b); ok(f'旧任务书返修 {k}：一直没记轮次也照常交',r==0,o)

# 抄来挪去也只认这一轮；导演的话里写什么标题，都不碍着正常交回
def upto(name,k,what='',bare=()):
    """走到第 k 次返修、搭档刚收下。每轮的答案写着是第几轮，bare 里那几轮的标题只留「交回」"""
    F,b=fresh(name)
    if what: b.write_text(b.read_text('utf-8').replace('纸船模型',what,1),'utf-8')
    for i in range(k):
        t=fill(b.read_text('utf-8'),f'第 {i} 轮答案'); b.write_text(t.replace(f'## 交回（第 {i} 次返修）','## 交回') if i in bare else t,'utf-8'); r,o=run('done',b); assert r==0,o
        run('redo',b,f'第 {i+1} 处不对')
    sign(F); return F,b,b.read_text('utf-8')
def sec(t,h): i=t.rfind('\n'+h+'\n'); j=t.find('\n## ',i+1); return i,len(t) if j<0 else j
def move(t,h,to=None): i,j=sec(t,h); s=t[i:j]; t=t[:i]+t[j:]; k=len(t) if to is None else t.index('\n'+to); return t[:k]+s+t[k:]
F,b,t=upto('提过第二次',2,'纸船模型。上一位留下的话：\n\n## 返修 2\n\n船头太低'); stop('任务书里提过「返修 2」，第 2 次整段删',F,b,cut(t,'## 返修 2'),'上一轮填过的不算')
F,b,t=upto('提过第一次',1,'纸船模型。上一位留下的话：\n\n## 返修 1\n\n船头太低'); i,j=sec(t,'## 返修 1'); u=fill(t); stop('任务书里提过「返修 1」，只删导演这次的话',F,b,u[:i]+u[j:],'先向导演要回来')
F,b,t=upto('抄来挪去',2); I,J=sec(t,'## 交回（第 1 次返修）'); one=t[I:J]; H='## 交回（第 2 次返修）'
stop('只填一行，另两行在上一轮标题下面',F,b,cut(t,H)+f'\n{H}\n\n- 改了哪些文件：新答案\n'+one.replace('- 改了哪些文件：第 1 轮答案\n',''),'少了这几行')
stop('这一节空着，上一轮整节挪到后面',F,b,(cut(t[:I]+t[J:],H)+f'\n{H}\n'+one),'少了这几行')
stop('「返修 2」挪到头一回的「交回」前面，这一节删掉',F,b,cut(move(t,'## 返修 2','## 交回（搭档填'),H),'上一轮填过的不算')
stop('只删导演那句，套话还在',F,b,fill(t).replace('第 2 处不对\n\n',''),'先向导演要回来')
i,j=sec(t,'## 返修 2'); D2='\n## 返修 2\n'; blank2=t[:i]+D2+t[j:]; stop('导演的话删空、标题留着',F,b,blank2,'先向导演要回来')
right2=lambda what,b,text: (b.write_text(text,'utf-8'),(lambda r: ok(what,r[0]==0 and st(b)=='交回',r[1]))(run('done',b)))
right2('照提示在最后补整块，交得出去',b,fill(blank2+f'{D2}\n第 2 处不对\n\n{H}\n\n'+''.join(f'- {k}：\n' for k in AGAIN)))
F,b,t=upto('旧的挪到后面',2); right2('这一轮填齐，上一轮整节在后面也交得出去',b,move(fill(t),'## 交回（第 1 次返修）'))
F,b,t=upto('上一轮裸标题',2,bare=(1,)); i,j=sec(t[:t.rfind(D2)],'## 交回'); stop('这一节没填，上一轮的裸「交回」在后面',F,b,t[:i]+t[j:]+t[i:j],'空着')
for k,why in enumerate(('## 交回\n第二行没写清楚','## 交回（搭档填，没有就写没有）\n这节太短','## 交回（第 1 次返修）\n- 改了哪些文件：没写全','## 返修 5 处\n\n船头、船尾','次数 \\1 和 (?P<x> 都要改')):
    F,b=fresh(f'导演的话{k}'); hand(b); run('redo',b,why); sign(F); t=b.read_text('utf-8'); r,o=hand(b); ok('导演的话写成「'+why.split('\n')[0]+'」也交得出去',r==0 and '第 1 次返修' in top(b),o)
    if k==2: run('redo',b,'再改'); sign(F); stop('导演引过「交回」，第 2 次整段删',F,b,cut(b.read_text('utf-8'),'## 返修 2'),'先向导演要回来')
ok('不写哪里不对，不能退',run('redo',b,' ')[0]==1 and st(b)=='交回')
F,b=fresh('贴着上一份'); b.write_text(b.read_text('utf-8').replace('纸船模型','上一份：\n\n## 交回（搭档填，没有就写没有）\n\n- 自己定的事：没有\n\n## 返修 1\n\n船头太低',1),'utf-8'); r,o=hand(b); ok('任务书里贴着上一份的「交回」「返修」，头一回照常交',r==0,o)
F,b=fresh('旧任务书话里有编号'); old(b); sign(F); hand(b); run('redo',b,'先改船头'); b.write_text(b.read_text('utf-8').replace('先改船头','先改船头\n\n## 返修 3 处\n\n船头、船尾\n\n## 交回（第 2 次返修）时再补船身'),'utf-8'); old(b); sign(F); r,o=hand(b); ok('旧任务书：导演的话里有别的编号，不会数错',r==0 and '第 1 次返修' in top(b),top(b)+o)
F,b=fresh('旧任务书没收先删'); hand(b); run('redo',b,'不对'); old(b); b.write_text(cut(b.read_text('utf-8'),'## 返修 1'),'utf-8'); sign(F); stop('旧任务书：第 1 次返修还没收下就删了',F,b,b.read_text('utf-8'),'先向导演要回来')
print('没过的',n); sys.exit(bool(n))
