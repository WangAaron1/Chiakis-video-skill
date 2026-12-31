"""spec.py 的检查：每种片都真的生成一份《本片要求》，看开工要问的一条不少、不重复。python -X utf8 scripts/test_spec.py

个人档换成临时的空文件夹，不受这台电脑上记过的默认分工和自己的片种包影响。"""
import json, os, re, subprocess as sp, sys, tempfile, time
from pathlib import Path
sys.stdout.reconfigure(encoding='utf-8'); HERE = Path(__file__).resolve().parent; sys.path.insert(0, str(HERE))
T = tempfile.TemporaryDirectory(); ROOT = Path(T.name); HOME = ROOT / 'home'; HOME.mkdir()
ENV = {**os.environ, 'USERPROFILE': str(HOME), 'HOME': str(HOME)}; n = 0


def ok(what, c, extra=''):
    global n; n += not c; print('过' if c else '没过', what, '' if c else extra)


def run(script, *a):
    r = sp.run([sys.executable, '-X', 'utf8', str(HERE / script), *map(str, a)], capture_output=True, text=True, encoding='utf-8', env=ENV)
    if r.returncode: sys.exit(f'{script} {a} 没跑起来：\n{r.stdout}{r.stderr}')


def asked(p):
    """《本片要求》里「先问用户」那一节的问题"""
    return re.findall(r'^- \[ \] (.+)$', p.read_text('utf-8').split('## 先问用户', 1)[1].split('\n做法看 ', 1)[0], re.M)


def new(name, kind, *crew):
    P = ROOT / name; P.mkdir()
    if crew: run('crew.py', 'set', P, *crew)
    run('spec.py', P, '--type', kind); return P, asked(P / 'work/本片要求.md')


# 每种片一定要问到的：一行一件事，写的是问题里该有的字
MUST = {
    '平面动画': ['时长', '用在哪', '记住', '首歌'],
    '概念短片': ['主题', '首歌', '先说镜头', '时长，收尾'],
    '讲事短片': ['哪件事', '资料来源', '给谁看', '旁白', '首歌'],
    'MV': ['首歌', '使用权', '歌词', '主角', '画风参考'],
    '复刻': ['参考片', '复刻哪一段', '用途', '哪些照原片、哪些换成自己的', '首歌'],
}
COMMON = ['哪几关', '在哪里发布']; WHO = '这支片谁来做'
PACKS = {d['name']: d.get('ask', []) for d in (json.loads(f.read_text('utf-8-sig')) for f in (HERE.parent / 'packs').glob('*/pack.json'))}
ok('自带的片种都查到了', set(PACKS) == set(MUST), f'{sorted(PACKS)} ／ {sorted(MUST)}')
for kind, own in PACKS.items():
    P, Q = new(kind, kind); text = '\n'.join(Q); print(f'{kind}：{len(Q)} 条')
    ok('　片种包的问题一条不少，排在最前', Q[:len(own)] == own, text)
    lost = [w for w in MUST.get(kind, []) + COMMON if w not in text]; ok('　该问的都在', not lost, f'少了 {lost}\n{text}')
    ok('　没有重复的', len(Q) == len(set(Q)) and text.count('首歌') == 1, text)
    ok('　尺子片：复刻不另问，别的都问', ('尺子片' in text) == (kind != '复刻'), text)
    ok('　分工没定，问一次', text.count(WHO) == 1, text)
for how, crew in (('一个人做', ['--alone']), ('两个人分工', ['--with', '搭档', '--split', '想做分开'])):
    for kind in PACKS:
        Q = new(f'{kind}_{how}', kind, *crew)[1]; before = asked(ROOT / kind / 'work/本片要求.md')
        ok(f'{kind}，定了{how}：不再问分工，别的一条不少', Q == [q for q in before if WHO not in q], '\n'.join(Q))
run('crew.py', 'default', '--alone'); ok('记过默认分工：不再问', WHO not in '\n'.join(new('记过默认', 'MV')[1])); run('crew.py', 'default', '--clear')

P = ROOT / 'MV'; page = P / 'work/本片要求.md'; page.write_text('用户改过的', 'utf-8'); run('spec.py', P, '--type', 'MV')
ok('用户改过的《本片要求》不覆盖，另存一份', page.read_text('utf-8') == '用户改过的' and len(list((P / 'work').glob('本片要求_新生成_*.md'))) == 1)

# 时间定在同一分钟：连着存、一起存，谁也不盖谁；--force 照旧覆盖
SAME_MINUTE = '''import datetime, os, sys, time
here, go = sys.argv[1:3]; del sys.argv[1:3]; sys.path.insert(0, here); import spec
class Now(datetime.datetime):
    @classmethod
    def now(cls, tz=None): return cls(2026, 1, 2, 3, 4)
spec.datetime = type('M', (), {'datetime': Now, 'date': datetime.date})
print('好了', flush=True)
while not os.path.exists(go): time.sleep(0.001)
spec.main()'''
GO = ROOT / 'go'; GO.touch()
def start(P, wish, *a, go=GO): return sp.Popen([sys.executable, '-X', 'utf8', '-c', SAME_MINUTE, str(HERE), str(go), str(P), '--type', 'MV', '--wish', wish, *a], stdout=sp.PIPE, stderr=sp.STDOUT, text=True, encoding='utf-8', env=ENV)
def saved(p): o = p.communicate(timeout=60)[0]; m = re.search(r'^已写入 (.+)$', o, re.M); return Path(m[1]) if not p.returncode and m else sys.exit(f'没存成：\n{o}')
def wish(p): return re.search(r'^## .*原话\n\n(.+)', p.read_text('utf-8'), re.M)
def disk(P, but=()): return {f.name: f.read_bytes() for f in (P / 'work').glob('*.md') if f not in but}
def kept(files, wishes): return all((m := wish(p)) and m[1] == w for p, w in zip(files, wishes))

P = new('同一分钟', 'MV', '--alone')[0]; page = P / 'work/本片要求.md'; page.write_bytes('用户改过的\r\n第二行\n'.encode()); raw = page.read_bytes()
A = saved(start(P, '第一稿')); A.write_text(A.read_text('utf-8') + '\n人改过这份草稿\n', 'utf-8'); edited = A.read_bytes(); D = [A, saved(start(P, '第二稿')), saved(start(P, '第三稿'))]
ok('同一分钟连存三次，三份各是各的', [p.name for p in D] == [f'本片要求_新生成_0102_0304{k}.md' for k in ('', '_1', '_2')], str(D))
ok('　人改过的草稿没被盖', A.read_bytes() == edited); ok('　各稿留着各自的原话', kept(D, ['第一稿', '第二稿', '第三稿'])); ok('　原来的《本片要求》一个字节没变', page.read_bytes() == raw)
was = disk(P); W = [f'一起存{k}' for k in range(8)]; go = ROOT / 'go2'; R = [start(P, w, go=go) for w in W]; [p.stdout.readline() for p in R]; time.sleep(0.1); go.touch(); F = [saved(p) for p in R]
ok('八个一起存，八份各是各的', len(set(F)) == 8 and not set(F) & {*D, page} and kept(F, W), '\n'.join(map(str, F))); ok('　先前的草稿和原稿都没动', {k: v for k, v in disk(P).items() if k in was} == was)
was = disk(P, [page]); f = saved(start(P, '强行覆盖', '--force')); ok('写明 --force 才覆盖原来那份，不另存', f == page and kept([page], ['强行覆盖']) and disk(P, [page]) == was)

# 全空的工程同时开工两次：两边都要写 分工.md，都得成，也不留下写了一半的东西
MEET = SAME_MINUTE.replace('spec.main()', """import crew; swap = os.replace; me = f'{go}_{os.getpid()}'
def here(): d, b = os.path.split(go); return sorted(f for f in os.listdir(d) if f.startswith(b + '_') and not f.endswith('_换好'))
def until(c):
    end = time.time() + 20
    while not c() and time.time() < end: time.sleep(0.001)
def meet(a, b):                                                                # 两边都写好旁边那份了，再一前一后换名
    os.replace = swap; open(me, 'x').close(); until(lambda: len(here()) == 2); first = os.path.join(os.path.dirname(go), here()[0])
    if first != me: until(lambda: os.path.exists(first + '_换好')); return swap(a, b)
    try: return swap(a, b)
    finally: open(me + '_换好', 'x').close()
os.replace = meet; spec.main()""")
SHUT = SAME_MINUTE.replace('spec.main()', """import pathlib; take = pathlib.Path.read_text; left = [3]
def busy(p, *a, **k):                                                          # 另一边正好在换名：头三次读 分工.md 被拒
    if p.parts[-2:] == ('work', '分工.md') and left[0]: left[0] -= 1; raise PermissionError(13, '正在换名', str(p))
    return take(p, *a, **k)
pathlib.Path.read_text = busy; spec.main()""")
WHOLE = (ROOT / 'MV/work/分工.md').read_bytes(); SPARE = '本片要求_新生成_0102_0304.md'
def cold(name, code, here=HERE):
    """返回哪里不对，空的就是都对"""
    P = ROOT / name; P.mkdir(); go = ROOT / f'{name}_go'; W = [f'{name}甲', f'{name}乙']
    R = [sp.Popen([sys.executable, '-X', 'utf8', '-c', code, str(here), str(go), str(P), '--type', 'MV', '--wish', w], stdout=sp.PIPE, stderr=sp.STDOUT, text=True, encoding='utf-8', env=ENV) for w in W]
    [p.stdout.readline() for p in R]; go.touch(); O = [p.communicate(timeout=60)[0] for p in R]; F = [P / 'work' / f for f in ('本片要求.md', SPARE)]
    if any(p.returncode for p in R): return '有一边报错：' + ' ／ '.join(o.strip().splitlines()[-1] for p, o in zip(R, O) if p.returncode)
    if {f.name for f in (P / 'work').iterdir()} != {'分工.md', *(f.name for f in F)}: return '多了或少了：' + '、'.join(f.name for f in (P / 'work').iterdir())
    if {m[1] for m in map(wish, F) if m} != set(W) or not all(WHO in '\n'.join(asked(f)) for f in F): return '两份草稿没有各留各的原话'
    return '' if (P / 'work/分工.md').read_bytes() == WHOLE else '分工.md 不完整'
bad = cold('同时换名', MEET); ok('空工程同时开工两次，都写到换名那一步：都成', not bad, bad)
bad = cold('读时换名', SHUT); ok('空工程同时开工两次，读的时候另一边正在换名：都成', not bad, bad)
bad = [b for b in (cold(f'同时开工{k}', SAME_MINUTE) for k in range(10)) if b]; ok('空工程同时开工两次，自然抢，连做十组：都成', not bad, f'{len(bad)} 组不成：{bad[:1]}')

import crew as C
def store(what, fails, text):
    """换名先被挡 fails 次再放行，看存没存成、旁边留没留东西"""
    P = ROOT / what; P.mkdir(); p = P / '分工.md'; p.write_text('原来的', 'utf-8'); [(P / f).write_text('别人的', 'utf-8') for f in ('分工.md.tmp', '分工.md.1_别人.tmp')]; left = [fails]; swap, nap = os.replace, time.sleep
    def shut(a, b):
        if left[0]: left[0] -= 1; raise PermissionError('占着')
        return swap(a, b)
    os.replace, time.sleep = shut, lambda s: None
    try: C.save(p, text); out = '存成'
    except SystemExit as e: out = str(e)
    finally: os.replace, time.sleep = swap, nap
    others = {f.name: f.read_text('utf-8') for f in P.iterdir() if f != p}; return out, p.read_text('utf-8'), others == {'分工.md.tmp': '别人的', '分工.md.1_别人.tmp': '别人的'}
r = store('被占一会儿', 3, '新的'); ok('文件被占一会儿：等到了照样存，别人的临时文件不碰', r == ('存成', '新的', True), str(r))
r = store('一直被占', 99, '新的'); ok('文件一直被占：说清楚，原来的不动，自己的临时文件收走', r[0].startswith('写不进') and r[1:] == ('原来的', True), str(r))

mine = HOME / '.chiaki-video/packs/我的片种'; mine.mkdir(parents=True); (mine / 'pack.json').write_text(json.dumps({'name': '我的片种', 'note': '测试', 'ask': ['给谁做的']}, ensure_ascii=False), 'utf-8')
Q = new('自己的包', '我的片种')[1]; ok('用户自己加的片种：自己的问题和通用的都在', Q[:1] == ['给谁做的'] and len(Q) == 6, '\n'.join(Q))
print('没过的', n); sys.exit(bool(n))
