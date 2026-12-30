"""逐格量画面走多快，找「慢到像停住」的段。
  python -I -X utf8 scripts/slow_spots.py 片.mp4 [--from 格] [--to 格] [--line 10] [--json 出.json]
稠密光流，整幅分 16×9 块，取各块的中位（一半画面至少走这么快），单位 %W/s（每秒走过画宽的百分之几）。
另报：心 = 画心 40%×50% 的中位；胀 = 每格放大百分之几，正是推近，负是后退；动 = 走到 6 以上的块占几成。
后面列出连着 4 格以上低于 --line的地方，要一处处看，不是过关线：读字、看脸、静场本来就低，看要看的那件自己在不在走。
正中有东西钉死时整幅中位没用，看它外面那一圈。全黑、炸白、快门糊掉的格读不准。"""
import argparse, json
import cv2, numpy as np

W, H = 640, 360


def run(path, a=0, b=None):
    c = cv2.VideoCapture(path); fps = c.get(cv2.CAP_PROP_FPS) or 24; c.set(cv2.CAP_PROP_POS_FRAMES, max(0, a - 1)); D = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = (xx - W / 2) / (W / 2), (yy - H / 2) / (W / 2); out, p, f = [], None, max(0, a - 1)
    while b is None or f < b:
        ok, im = c.read()
        if not ok: break
        g = cv2.cvtColor(cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
        if p is not None:
            v = D.calc(p, g, None); m = np.hypot(v[..., 0], v[..., 1]) / W * 100 * fps; s = cv2.GaussianBlur(p, (0, 0), 2); t = np.hypot(cv2.Sobel(s, 3, 1, 0), cv2.Sobel(s, 3, 0, 1)) > 12     # 只认有纹理的地方
            B = [np.median(m[q][t[q]]) for r in range(9) for k in range(16) for q in [(slice(r * 40, r * 40 + 40), slice(k * 40, k * 40 + 40))] if t[q].mean() > .06]; z = 0.
            if t.sum() > 500:
                n = int(t.sum()); o, i = np.zeros(n), np.ones(n); z = np.linalg.lstsq(np.concatenate([np.stack([X[t], i, o], 1), np.stack([Y[t], o, i], 1)]), np.concatenate([v[..., 0][t], v[..., 1][t]]) / (W / 2), rcond=None)[0][0]
            q = (slice(90, 270), slice(192, 448)); k = t[q]
            out.append(dict(f=f, med=float(np.median(B)) if B else None, mid=float(np.median(m[q][k])) if k.sum() > 200 else None, zoom=float(z * 100), mov=float((np.array(B) >= 6).mean()) if B else 0., n=len(B)))
        p = g; f += 1
    return out


def main():
    k = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); k.add_argument('film'); k.add_argument('--from', dest='f0', type=int, default=0); k.add_argument('--to', dest='f1', type=int); k.add_argument('--line', type=float, default=10); k.add_argument('--json'); o = k.parse_args()
    d = run(o.film, o.f0, o.f1); s = lambda x: '  --' if x is None else f'{x:4.0f}' if x >= 9.95 else f'{x:4.1f}'
    if not d: raise SystemExit(f'读不出画面：{o.film}')
    for i in range(0, len(d), 12): print(f"F{d[i]['f']:<5}" + ' '.join(s(x['med']) for x in d[i:i + 12]))
    slow, cur = [], []
    for x in d + [None]:
        if x and x['med'] is not None and x['n'] >= 12 and x['med'] < o.line: cur.append(x)
        else:
            if len(cur) >= 4: slow.append(cur)
            cur = []
    print(f'\n连着 4 格以上低于 {o.line:g} 的地方：' + ('' if slow else '没有'))
    for c in slow:
        lo = min(c, key=lambda x: x['med']); mid = [x['mid'] for x in c if x['mid'] is not None]
        print(f"  F{c[0]['f']}–{c[-1]['f']}（{len(c)} 格）中位 {np.median([x['med'] for x in c]):.1f}，最慢 F{lo['f']} {lo['med']:.1f}，画心 {np.median(mid) if mid else 0:.1f}，每格胀 {np.median([x['zoom'] for x in c]):+.1f}%，在动的块 {np.mean([x['mov'] for x in c]):.0%}")
    if o.json: json.dump(d, open(o.json, 'w', encoding='utf-8'))


if __name__ == '__main__': main()
