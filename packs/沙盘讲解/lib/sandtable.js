// sandtable.js — 「沙盘讲解」动效小工具（纯函数：同一个 t 永远同一结果）
// 粉猫铁律：不凭空出现/消失（用 build/sink 代替透明度）、镜头永远微晃、讲到啥动啥。
(function () {
  const S = (window.SAND = {});
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  S.cl = cl;
  S.ramp = (t, a, b) => cl((t - a) / (b - a));
  S.E = {
    outCubic: (k) => 1 - Math.pow(1 - k, 3),
    inCubic: (k) => k * k * k,
    inOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
    outBack: (k) => { const c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
    outExpo: (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k)),
  };
  /** 红警式建造进度：0=埋在地下，1=升到位；卖掉(退场)就是反向 */
  S.build = (t, tin, dur, tout, dout) => {
    let k = S.E.outBack(S.ramp(t, tin, tin + dur));
    if (tout != null) k *= 1 - S.E.inCubic(S.ramp(t, tout, tout + (dout || dur)));
    return k;
  };
  /** 镜头常驻微晃（低频多正弦叠加，确定性） */
  S.drift = (t, amp = 1) => ({
    x: amp * (Math.sin(t * 0.71) * 0.06 + Math.sin(t * 1.33 + 2) * 0.025),
    y: amp * (Math.sin(t * 0.53 + 1) * 0.05 + Math.sin(t * 1.17) * 0.02),
    r: amp * Math.sin(t * 0.37 + 0.5) * 0.006,
  });
  /** 关键帧插值：keys=[[t,[...]],...] 分段 inOut */
  S.path = (t, keys) => {
    if (t <= keys[0][0]) return keys[0][1].slice();
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
      const [a, va] = keys[i - 1], [b, vb] = keys[i], k = S.E.inOut((t - a) / (b - a));
      return va.map((v, j) => v + (vb[j] - v) * k);
    }
    return keys[keys.length - 1][1].slice();
  };
  /** 打字机：返回已显示文字；tout 之后反向删字退场 */
  S.type = (t, text, tin, cps = 14, tout) => {
    const ch = [...text];
    if (t < tin) return '';
    let n = Math.min(ch.length, Math.floor((t - tin) * cps));
    if (tout != null && t > tout) n = Math.max(0, ch.length - Math.floor((t - tout) * cps * 2));
    if (n <= 0) return '';
    const caret = (n < ch.length || Math.floor(t * 2.5) % 2 === 0) ? '<i class="caret">▍</i>' : '<i class="caret" style="opacity:0">▍</i>';
    return ch.slice(0, n).join('') + caret;
  };
  S.rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  S.fract = (x) => x - Math.floor(x);
})();
