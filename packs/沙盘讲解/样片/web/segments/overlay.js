// overlay.js — 平面层：打字机标题、卫星翻牌标签、字幕、白闪转场、最后的 2D logo 与字标
(function () {
  const SAND = window.SAND, E = SAND.E, R = SAND.ramp;
  const CUES = window.CUES || [];
  const STAR_PX = [816, 384];
  let el = {};
  const css = `
  .hk-title{position:absolute;left:120px;top:250px;font:700 64px "Microsoft YaHei";color:#f3efff;letter-spacing:4px;text-shadow:0 0 24px rgba(169,147,230,.7)}
  .hk-title .caret{color:#a993e6;font-style:normal}
  .hk-sub{display:none}
  .hk-cap{position:absolute;color:#f3efff;text-shadow:0 0 26px rgba(169,147,230,.75),0 2px 10px rgba(0,0,0,.8)}
  .hk-cap .l{display:block;white-space:nowrap}
  .hk-cap .s{font:600 26px "Segoe UI","Microsoft YaHei";letter-spacing:8px;color:#a993e6}
  .hk-cap .m{font:700 60px "Microsoft YaHei";letter-spacing:4px;margin-top:6px}
  .hk-cap .b{font:800 92px "Segoe UI","Microsoft YaHei";letter-spacing:2px;color:#fff}
  .hk-cap .caret{color:#d97757;font-style:normal}
  .hk-cap .rule{display:block;height:3px;margin:14px 0 10px;background:linear-gradient(90deg,#d97757,#a993e6 60%,transparent);transform-origin:0 50%}
  .hk-card{position:absolute;padding:8px 22px;border-radius:12px;background:rgba(18,16,30,.82);border:1px solid rgba(169,147,230,.6);font:600 28px "Segoe UI","Microsoft YaHei";color:#fff;transform-origin:50% 100%;white-space:nowrap}
  .hk-card b{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:10px;vertical-align:middle}
  .hk-flash{position:absolute;inset:0;background:#fff}
  .hk-logo{position:absolute;width:150px;height:150px;margin:-75px 0 0 -75px;filter:drop-shadow(0 0 22px rgba(169,147,230,.9))}
  .hk-orbit{position:absolute;width:240px;height:90px;margin:-45px 0 0 -120px;border:3px solid rgba(190,170,255,.85);border-radius:50%;box-shadow:0 0 14px rgba(169,147,230,.9)}
  .hk-word{position:absolute;left:96px;top:560px;font:800 78px "Segoe UI";color:#fff;letter-spacing:2px;text-shadow:0 0 30px rgba(169,147,230,.8)}
  .hk-word .caret{color:#d97757;font-style:normal}
  .hk-tag{position:absolute;left:102px;top:672px;font:500 32px "Microsoft YaHei";color:#d9d0ff;letter-spacing:6px}
  `;
  // 屏显台词（替代配音）：每条有构图位置，打字机进、删字退，横线生长
  const CAPS = [
    { tin: 4.3, tout: 6.6, x: 120, y: 300, lines: [['s', 'HAKIMI · STARLIGHT', 0], ['m', '我是哈基米', 0.25], ['m', '你的星光小猫娘', 0.9]] },
    { tin: 7.4, tout: 10.7, x: 120, y: 150, lines: [['s', 'NODE', 0], ['m', '每一颗星', 0.2], ['m', '都是一个节点', 0.8]] },
    { tin: 11.2, tout: 14.8, x: 120, y: 150, lines: [['s', 'CONNECT', 0], ['m', '把它们连起来', 0.2], ['b', 'Crossnode', 1.8]] },
    { tin: 15.6, tout: 21.3, x: 120, y: 110, lines: [['s', 'ANY MODEL · ANY MACHINE', 0], ['m', '不管哪个模型、哪台机器', 0.3], ['m', '我都帮主人串起来！', 1.9]] },
    { tin: 25.4, tout: 26.8, x: 120, y: 300, lines: [['m', '今天也一起加油吧！', 0]] },
  ];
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
      el.caps = CAPS.map(() => mk('hk-cap'));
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
      // 屏显台词
      CAPS.forEach((c, i) => {
        const d = el.caps[i];
        if (t < c.tin || t > c.tout + 1.2) { d.style.display = 'none'; return; }
        d.style.display = 'block';
        const dr = SAND.drift(t + i * 3);
        d.style.left = c.x + dr.x * 60 + 'px'; d.style.top = c.y + dr.y * 60 + 'px';
        const rk = E.outCubic(R(t, c.tin, c.tin + 0.5)) * (1 - E.inCubic(R(t, c.tout + 0.4, c.tout + 0.9)));
        let h = '';
        c.lines.forEach(([cls, txt, dl], j) => {
          const s = SAND.type(t, txt, c.tin + dl, cls === 's' ? 30 : 14, c.tout + (c.lines.length - 1 - j) * 0.12);
          h += `<span class="l ${cls}">${s || '&nbsp;'}</span>`;
          if (j === 0) h += `<span class="rule" style="width:${cls === 's' ? 380 : 0}px;transform:scaleX(${rk})"></span>`;
        });
        d.innerHTML = h;
      });
      // 字幕
      const cue = CUES.find((c) => t >= c.t && t < c.t + c.d + 0.15);
      el.sub.textContent = '';
    },
  });
})();
