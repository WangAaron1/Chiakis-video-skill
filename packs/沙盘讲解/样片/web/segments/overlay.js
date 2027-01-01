// overlay.js — 平面层：打字机标题、卫星翻牌标签、字幕、白闪转场、最后的 2D logo 与字标
(function () {
  const SAND = window.SAND, E = SAND.E, R = SAND.ramp;
  const CUES = window.CUES || [];
  const STAR_PX = [816, 384];
  let el = {};
  const css = `
  .hk-title{position:absolute;left:120px;top:250px;font:700 64px "Microsoft YaHei";color:#f3efff;letter-spacing:4px;text-shadow:0 0 24px rgba(169,147,230,.7)}
  .hk-title .caret{color:#a993e6;font-style:normal}
  .hk-sub{position:absolute;left:0;right:0;bottom:70px;text-align:center;font:500 40px "Microsoft YaHei";color:#fff;text-shadow:0 2px 8px #000,0 0 18px rgba(0,0,0,.8)}
  .hk-card{position:absolute;padding:8px 22px;border-radius:12px;background:rgba(18,16,30,.82);border:1px solid rgba(169,147,230,.6);font:600 28px "Segoe UI","Microsoft YaHei";color:#fff;transform-origin:50% 100%;white-space:nowrap}
  .hk-card b{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:10px;vertical-align:middle}
  .hk-flash{position:absolute;inset:0;background:#fff}
  .hk-logo{position:absolute;width:150px;height:150px;margin:-75px 0 0 -75px;filter:drop-shadow(0 0 22px rgba(169,147,230,.9))}
  .hk-orbit{position:absolute;width:240px;height:90px;margin:-45px 0 0 -120px;border:3px solid rgba(190,170,255,.85);border-radius:50%;box-shadow:0 0 14px rgba(169,147,230,.9)}
  .hk-word{position:absolute;left:120px;top:560px;font:800 96px "Segoe UI";color:#fff;letter-spacing:2px;text-shadow:0 0 30px rgba(169,147,230,.8)}
  .hk-word .caret{color:#d97757;font-style:normal}
  .hk-tag{position:absolute;left:126px;top:690px;font:500 36px "Microsoft YaHei";color:#d9d0ff;letter-spacing:6px}
  `;
  T3.register({
    id: 'overlay', start: 0, end: 30, z: 10,
    init(layer) {
      const st = document.createElement('style'); st.textContent = css; layer.appendChild(st);
      const mk = (cls, tag = 'div') => { const d = document.createElement(tag); d.className = cls; layer.appendChild(d); return d; };
      el.title = mk('hk-title');
      el.cards = (window.HAKIMI ? window.HAKIMI.sats : []).map((o) => { const c = mk('hk-card'); c.innerHTML = `<b style="background:#${o.s.col.toString(16).padStart(6, '0')}"></b>${o.s.name}`; return c; });
      el.orbit = mk('hk-orbit');
      el.logo = mk('hk-logo', 'img'); el.logo.src = 'assets/logo.svg';
      el.word = mk('hk-word'); el.tag = mk('hk-tag');
      el.sub = mk('hk-sub');
      el.flash = mk('hk-flash');
    },
    render(t) {
      // 镜头 1 标题（打字机进、删字退）
      el.title.innerHTML = SAND.type(t, '主人，欢迎回到猫窝', 0.5, 12, 3.6);
      // 卫星翻牌标签（跟随 3D 投影）
      const H = window.HAKIMI;
      el.cards.forEach((c, i) => {
        const o = H.sats[i];
        const tin = 15.9 + i * 0.35 + 0.5;
        const k = E.outBack(R(t, tin, tin + 0.45)) * (1 - E.inCubic(R(t, 21.7 + i * 0.1, 22.1 + i * 0.1)));
        if (k <= 0.001 || !o.g.visible) { c.style.display = 'none'; return; }
        const w = o.g.position.clone(); w.y += 1.75;
        const [x, y] = H.project(w);
        c.style.display = 'block';
        c.style.left = x + 'px'; c.style.top = y + 'px';
        c.style.transform = `translate(-50%,-100%) perspective(600px) rotateX(${(1 - k) * 90}deg) translateY(${Math.sin(t * 1.3 + i) * 4}px)`;
      });
      // 白闪转场 24.75–25.35，镜头 2 星芒剥离时小闪
      const fl = Math.max(Math.sin(Math.PI * R(t, 24.75, 25.35)), 0.35 * Math.sin(Math.PI * R(t, 3.95, 4.3)));
      el.flash.style.opacity = fl; el.flash.style.display = fl > 0.001 ? 'block' : 'none';
      // 壁纸回归：掌心星芒换成 logo
      const lk = E.outBack(R(t, 25.2, 25.9));
      const on = t >= 25.2;
      el.logo.style.display = el.orbit.style.display = on ? 'block' : 'none';
      if (on) {
        const z = 1.06 - 0.06 * E.outCubic(R(t, 25, 27));
        const x = STAR_PX[0] + (STAR_PX[0] - 1920 * (STAR_PX[0] / 1920)) * 0, y = STAR_PX[1];
        const bob = Math.sin(t * 2.2) * 6;
        el.logo.style.left = x + 'px'; el.logo.style.top = y + bob + 'px';
        el.logo.style.transform = `scale(${lk * z}) rotate(${Math.sin(t * 1.5) * 6}deg)`;
        el.orbit.style.left = x + 'px'; el.orbit.style.top = y + bob + 'px';
        el.orbit.style.transform = `rotate(${-18 + Math.sin(t) * 4}deg) scale(${lk}) rotateZ(${t * 40}deg)`;
        el.orbit.style.borderTopColor = 'transparent';
      }
      // 字标
      el.word.innerHTML = SAND.type(t, 'Crossnode · Hakimi', 27.0, 16);
      el.tag.textContent = t > 28.2 ? '星光小猫娘 · 为主人连接一切' : '';
      el.tag.style.transform = `translateY(${(1 - E.outCubic(R(t, 28.2, 28.8))) * 30}px)`;
      el.tag.style.opacity = E.outCubic(R(t, 28.2, 28.8));
      // 字幕
      const cue = CUES.find((c) => t >= c.t && t < c.t + c.d + 0.15);
      el.sub.textContent = cue ? cue.text : '';
    },
  });
})();
