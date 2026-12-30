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
print('没过的',n); sys.exit(bool(n))
