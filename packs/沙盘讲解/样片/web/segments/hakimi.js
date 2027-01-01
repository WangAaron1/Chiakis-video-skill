// hakimi.js — 壁纸 + 3D 沙盘（一个 WebGL 渲染器，壁纸是正交底层，3D 叠在上面）
// 分镜：.bili_study/样片分镜_哈基米logo.md
(function () {
  const W = 1920, H = 1080;
  const BG_N = 276;                       // assets/bg/0001..0276.jpg = 壁纸 0–11.5s
  const STAR_PX = [816, 384];             // 壁纸里掌心星芒的位置（1920 坐标）
  const C = { or: 0xd97757, pu: 0xa993e6, bar: 0xf5f3ec, eye: 0x2a211a, tile: 0x1b1a19, night: 0x07060d };
  const K = 0.1;                          // logo.svg 单位 → 世界
  const sv = (x, y) => [(x - 16) * K, -(y - 16) * K];
  const GROUND = -2.2;
  const SATS = [
    { name: 'Claude', col: 0xd97757 }, { name: 'Codex', col: 0x7fb2ff }, { name: 'Gemini', col: 0x9b8cff },
    { name: 'DeepSeek', col: 0x4d6bfe }, { name: 'Grok', col: 0xdedede },
  ];
  // 镜头与壁纸的时间安排
  const T_BG_OUT = 6.6, T_BG_IN = 25;     // 壁纸在 0–6.6 与 25–30 可见
  const bgTime = (t) => (t < 12 ? t : 6.5 + (t - T_BG_IN));   // 29s → 10.5s（眨眼）

  const SAND = window.SAND, E = SAND.E, R = SAND.ramp;
  const imgs = [];
  for (let i = 0; i < BG_N; i++) {
    const im = new Image();
    T3.hold(new Promise((r) => { im.onload = im.onerror = r; }));
    im.src = `assets/bg/${String(i + 1).padStart(4, '0')}.jpg`;
    imgs.push(im);
  }

  let THREE, renderer, composer, bloom, cam, scene, oScene, oCam, bgCanvas, bgCtx, bgTex, bgMesh, bgMat;
  let star, starRing, tile, tileRim, nodeO, nodeP, bar, eyes = [], dots = [], groundMat, grid, scanRing;
  let sats = [], starFrom, starLight, dcK = null;
  const clipPlane = { p: null };

  function makeStarShape(r1, r2) {
    const s = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 2 + i * Math.PI / 4, r = i % 2 ? r2 : r1;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      i ? s.lineTo(x, y) : s.moveTo(x, y);
    }
    s.closePath();
    return s;
  }
  function roundRect(w, h, rad) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + rad, y); s.lineTo(x + w - rad, y); s.quadraticCurveTo(x + w, y, x + w, y + rad);
    s.lineTo(x + w, y + h - rad); s.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    s.lineTo(x + rad, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rad);
    s.lineTo(x, y + rad); s.quadraticCurveTo(x, y, x + rad, y);
    return s;
  }
  const glowMat = (col, k = 2.2) => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: k, roughness: 0.35, metalness: 0.1 });

  T3.register({
    id: 'hakimi3d', start: 0, end: 30, z: 0,
    init(layer) {
      THREE = window.THREE;
      const F = window.THREE_FILM3D;
      const rs = T3.RS || 1;
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(rs);
      renderer.setSize(W, H);
      renderer.localClippingEnabled = true;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      Object.assign(renderer.domElement.style, { position: 'absolute', left: 0, top: 0, width: W + 'px', height: H + 'px' });
      layer.appendChild(renderer.domElement);

      // ---- 壁纸底层（正交）
      bgCanvas = document.createElement('canvas'); bgCanvas.width = W; bgCanvas.height = H;
      bgCtx = bgCanvas.getContext('2d');
      bgTex = new THREE.CanvasTexture(bgCanvas); bgTex.colorSpace = THREE.SRGBColorSpace;
      oScene = new THREE.Scene(); oScene.background = new THREE.Color(C.night);
      oCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
      bgMat = new THREE.MeshBasicMaterial({ map: bgTex, toneMapped: false, transparent: true });
      bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat); bgMesh.position.z = -1;
      oScene.add(bgMesh);

      // ---- 3D 沙盘
      scene = new THREE.Scene();
      scene.fog = new THREE.Fog(C.night, 14, 42);
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(new F.RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.35;
      cam = new THREE.PerspectiveCamera(35, W / H, 0.1, 100);
      scene.add(new THREE.AmbientLight(0x8a80c0, 0.35));
      const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 8, 6); scene.add(key);
      const lo = new THREE.PointLight(C.or, 12, 12); lo.position.set(-2.5, 0, 3); scene.add(lo);
      const lp = new THREE.PointLight(C.pu, 12, 12); lp.position.set(2.5, 1, 3); scene.add(lp);

      groundMat = new THREE.MeshStandardMaterial({ color: 0x0d0b16, roughness: 0.55, metalness: 0.35, transparent: true });
      const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 96), groundMat);
      ground.rotation.x = -Math.PI / 2; ground.position.y = GROUND; scene.add(ground);
      grid = new THREE.GridHelper(60, 60, 0x3b3366, 0x1d1933);
      grid.position.y = GROUND + 0.005; grid.material.transparent = true; scene.add(grid);
      scanRing = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.32, 96), new THREE.MeshBasicMaterial({ color: C.pu, transparent: true, side: THREE.DoubleSide, toneMapped: false }));
      scanRing.rotation.x = -Math.PI / 2; scanRing.position.y = GROUND + 0.02; scene.add(scanRing);

      // 星空背景粒子
      const rnd = SAND.rng(7), pts = [];
      for (let i = 0; i < 900; i++) { const a = rnd() * Math.PI * 2, e = rnd() * 0.9 + 0.05, r = 38; pts.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r - 4, Math.sin(a) * Math.cos(e) * r); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfc6ff, size: 0.09, fog: false })));

      // 星芒
      star = new THREE.Group();
      const sm = new THREE.Mesh(new THREE.ExtrudeGeometry(makeStarShape(1, 0.26), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 }), glowMat(0xd9d0ff, 1.4));
      sm.geometry.center(); star.add(sm);
      starRing = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.025, 8, 128), glowMat(C.pu, 2));
      star.add(starRing);
      starLight = new THREE.PointLight(0xcfc4ff, 0, 10); star.add(starLight);
      scene.add(star);

      // Logo：底板 + 双节点 + 连杆 + 眼睛
      clipPlane.p = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GROUND);
      const tw = 39.4 * K;
      tile = new THREE.Mesh(new THREE.ExtrudeGeometry(roundRect(tw, tw, tw * 28 / 128), { depth: 0.35, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4, curveSegments: 24 }),
        new THREE.MeshStandardMaterial({ color: C.tile, roughness: 0.3, metalness: 0.6, clippingPlanes: [clipPlane.p] }));
      tile.geometry.translate(0, 0, -0.35); scene.add(tile);
      tileRim = new THREE.Mesh(new THREE.ExtrudeGeometry(roundRect(tw + 0.16, tw + 0.16, tw * 28 / 128 + 0.08), { depth: 0.06, bevelEnabled: false, curveSegments: 24 }),
        new THREE.MeshStandardMaterial({ color: 0x2e2d2a, emissive: C.pu, emissiveIntensity: 0.9, clippingPlanes: [clipPlane.p] }));
      tileRim.geometry.translate(0, 0, -0.45); scene.add(tileRim);
      const [ox, oy] = sv(9, 20), [px, py] = sv(23, 12);
      nodeO = new THREE.Mesh(new THREE.SphereGeometry(0.6, 48, 32), glowMat(C.or, 0.55)); nodeO.userData.home = [ox, oy, 0.55];
      nodeP = new THREE.Mesh(new THREE.SphereGeometry(0.6, 48, 32), glowMat(C.pu, 0.55)); nodeP.userData.home = [px, py, 0.55];
      scene.add(nodeO, nodeP);
      bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.64, 8, 16), glowMat(C.bar, 0.4));
      bar.rotation.z = (34 - 90) * Math.PI / 180; bar.position.set(0, 0, 0.55); scene.add(bar);
      for (const ex of [7.4, 10.6]) {
        const [x, y] = sv(ex, 19);
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshBasicMaterial({ color: C.eye }));
        e.userData.home = [x, y, 1.1]; eyes.push(e); scene.add(e);
      }
      for (let i = 0; i < 3; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), glowMat(0xffffff, 6)); dots.push(d); scene.add(d); }

      // 卫星节点（模型们）
      SATS.forEach((s, i) => {
        const a = Math.PI / 2 + (i - 2) * 0.62, r = 7.2;
        const g = new THREE.Group(); g.userData.home = [Math.cos(a + Math.PI) * r * -1 * 0 + Math.sin((i - 2) * 0.62) * r, GROUND, -Math.cos((i - 2) * 0.62) * r * 0.55 + 1.5];
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.5, 32), new THREE.MeshStandardMaterial({ color: 0x1b1a22, metalness: 0.6, roughness: 0.35, clippingPlanes: [clipPlane.p] }));
        ped.position.y = 0.25; g.add(ped);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 24), new THREE.MeshStandardMaterial({ color: s.col, emissive: s.col, emissiveIntensity: 1.2, clippingPlanes: [clipPlane.p] }));
        orb.position.y = 0.95; g.add(orb);
        scene.add(g);
        const link = new THREE.Mesh(new THREE.BoxGeometry(1, 0.025, 0.06), new THREE.MeshBasicMaterial({ color: s.col, toneMapped: false, transparent: true }));
        link.position.y = GROUND + 0.03; scene.add(link);
        const ld = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), glowMat(s.col, 5)); scene.add(ld);
        sats.push({ g, link, ld, s });
      });

      composer = new F.EffectComposer(renderer);
      composer.setPixelRatio(rs); composer.setSize(W, H);
      const p1 = new F.RenderPass(oScene, oCam);
      const p2 = new F.RenderPass(scene, cam); p2.clear = false; p2.clearDepth = true;
      bloom = new F.UnrealBloomPass(new THREE.Vector2(W, H), 0.7, 0.55, 0.82);
      composer.addPass(p1); composer.addPass(p2); composer.addPass(bloom); composer.addPass(new F.OutputPass());

      // 星芒起飞点：壁纸里星芒像素 → 镜头 2 姿态下 z=1.5 平面上的点
      cam.position.set(0, 0, 12); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
      const ndc = new THREE.Vector3(STAR_PX[0] / W * 2 - 1, -(STAR_PX[1] / H * 2 - 1), 0.5).unproject(cam);
      const dir = ndc.sub(cam.position).normalize(), k = (1.5 - cam.position.z) / dir.z;
      starFrom = cam.position.clone().add(dir.multiplyScalar(k));
      window.HAKIMI = { cam, sats, project: (v) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H, p.z]; } };
      // 新中心：数据中心（dc.js，傻龙）。有它就停用旧 logo 中心与旧卫星
      if (window.DCKit) {
        dcK = window.DCKit.create({ THREE, scene, GROUND, clip: clipPlane.p, colors: { or: C.or, pu: C.pu, bar: C.bar } });
        for (const o of [tile, tileRim, nodeO, nodeP, bar, ...eyes, ...dots]) o.parent.remove(o);
        for (const o of sats) { scene.remove(o.g, o.link, o.ld); }
        const colMap = Object.fromEntries(SATS.map((x) => [x.name, x.col]));
        window.HAKIMI.sats = dcK.sats.map((s) => ({ g: s.g, s: { name: s.name, col: s.col != null ? s.col : (colMap[s.name] ?? 0xa993e6) } }));
      }
    },

    render(t) {
      const d = SAND.drift(t);
      // ---------- 壁纸
      const bgOn = t < T_BG_OUT || t >= T_BG_IN;
      bgMesh.visible = bgOn;
      if (bgOn) {
        const f = Math.max(0, Math.min(BG_N - 1, Math.round(bgTime(t) * 24)));
        let z = 1, ox = 0, oy = 0, s = 1, dim = 1;
        if (t < T_BG_OUT) {
          z = 1 + 0.22 * E.inOut(R(t, 0, 4.2));                        // 镜头 1：慢推向星芒
          const k = 1 - E.inCubic(R(t, 4.0, 6.5));                      // 镜头 2：壁纸退后、压暗
          s = 0.55 + 0.45 * k; dim = 0.1 + 0.9 * k;
        } else {
          z = 1.06 - 0.06 * E.outCubic(R(t, 25, 27));
        }
        const cx = STAR_PX[0] / W, cy = STAR_PX[1] / H;
        const sw = W / z, sh = H / z;
        const sx = (W - sw) * cx, sy = (H - sh) * cy;
        bgCtx.drawImage(imgs[f], sx + d.x * 40, sy + d.y * 40, sw, sh, 0, 0, W, H);
        bgTex.needsUpdate = true;
        bgMesh.scale.set(s, s, 1);
        bgMat.color.setScalar(dim);
        bgMat.opacity = t < T_BG_OUT ? 1 : E.outCubic(R(t, 25, 25.25));
      }

      // ---------- 镜头
      const p = SAND.path(t, [
        [0, [0, 0, 12, 0, 0, 0]], [6.8, [0, 0, 12, 0, 0, 0]],
        [9.5, [-1.5, 0.4, 8.8, 0, -0.8, 0]], [11.2, [0.9, 0.3, 8.2, 0, -0.8, 0]],
        [14.6, [0.5, 0.15, 7.2, 0, -0.8, 0]],
        [17.8, [0, 6.2, 18.2, 0, -1.2, 0.5]], [22.2, [2.8, 5.4, 17.4, 0, -1.2, 0.5]],
        [24.9, [0, -0.3, 5.4, 0, -0.8, 0]],
      ]);
      cam.position.set(p[0] + d.x * 3, p[1] + d.y * 3, p[2]);
      cam.lookAt(p[3] + d.x, p[4] + d.y, p[5]);
      cam.rotateZ(d.r);

      // ---------- 地面淡入（壁纸下沉成沙盘）
      const gk = E.outCubic(R(t, 5.0, 7.0)) * (1 - R(t, 24.6, 25));
      groundMat.opacity = gk; grid.material.opacity = gk * 0.8;
      grid.visible = groundMat.visible = gk > 0.001;

      // ---------- 星芒：4.0 从壁纸剥离，飞到中央；8.2 分裂
      const sIn = R(t, 4.0, 6.8), sSplit = R(t, 8.2, 8.8);
      star.visible = t >= 4.0 && sSplit < 1;
      if (star.visible) {
        const k = E.inOut(sIn);
        const to = [0, 0.3, 1.5];
        star.position.set(starFrom.x + (to[0] - starFrom.x) * k, starFrom.y + (to[1] - starFrom.y) * k + Math.sin(k * Math.PI) * 0.8, 1.5);
        const sc = (0.13 + 0.67 * E.outBack(sIn)) * (1 - E.inCubic(sSplit)) + 0.001;
        star.scale.setScalar(sc);
        star.rotation.set(0, t * 1.4, Math.sin(t * 0.9) * 0.15);
        starRing.rotation.set(1.2 + Math.sin(t) * 0.1, 0, t * 0.8);
        starLight.intensity = 6 * sc;
      }

      if (dcK) {
        dcK.update(t);
        scanRing.visible = false;
        bloom.strength = (bgOn && t < T_BG_OUT ? 0.15 + 0.5 * R(t, 4, 6.6) : bgOn ? 0.12 : 0.65) + 0.9 * Math.exp(-Math.pow((t - 13.2) / 0.25, 2)) + 0.5 * Math.exp(-Math.pow((t - 4.05) / 0.2, 2));
        composer.render(); return;
      }
      // ---------- Logo 底板：红警式升起 7.0–8.6；22.0 后保持；25 后隐藏
      const inLogo = t >= 6.9 && t < 25;
      const tb = SAND.build(t, 7.0, 1.6), rb = SAND.build(t, 7.25, 1.6);
      tile.visible = tileRim.visible = inLogo;
      tile.position.y = -4.6 * (1 - tb); tileRim.position.y = -4.6 * (1 - rb);
      scanRing.visible = t > 6.9 && t < 9.4;
      scanRing.material.opacity = Math.sin(Math.PI * R(t, 6.9, 9.4));
      scanRing.scale.setScalar(0.6 + 1.2 * R(t, 6.9, 9.4));

      // 双节点：从星芒处分裂飞出 8.2–9.6
      const nk = E.outBack(R(t, 8.2, 9.6));
      for (const n of [nodeO, nodeP]) {
        n.visible = inLogo && t >= 8.2;
        const h = n.userData.home;
        n.position.set(h[0] * nk, 0.3 + (h[1] - 0.3) * nk, 1.5 + (h[2] - 1.5) * nk);
        n.scale.setScalar(0.2 + 0.8 * Math.min(1, nk) + 0.04 * Math.sin(t * 2 + h[0]));
      }
      // 连杆生长 11.3–12.3（讲到「连起来」）
      const bk = E.outExpo(R(t, 11.3, 12.3));
      bar.visible = inLogo && bk > 0.001; bar.scale.set(1, bk, 1);
      // 数据光点在连杆上流动
      const a = nodeO.userData.home, b = nodeP.userData.home;
      dots.forEach((dt, i) => {
        const k = SAND.fract(t * 0.9 + i / 3);
        dt.visible = inLogo && t > 12.3;
        dt.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0.8);
      });
      // 眼睛弹出 13.0（「Crossnode」这个词），偶尔眨眼
      const ek = E.outBack(R(t, 13.0, 13.4));
      const blink = (t > 17 && SAND.fract((t - 17) / 3.1) < 0.05) ? 0.15 : 1;
      eyes.forEach((e) => { const h = e.userData.home; e.visible = inLogo && ek > 0.001; e.position.set(h[0], h[1], h[2]); e.scale.set(ek, ek * blink, ek); });
      // 成形闪光卡点
      bloom.strength = (bgOn && t < T_BG_OUT ? 0.15 + 0.5 * R(t, 4, 6.6) : bgOn ? 0.12 : 0.65) + 1.2 * Math.exp(-Math.pow((t - 13.4) / 0.25, 2)) + 0.5 * Math.exp(-Math.pow((t - 4.05) / 0.2, 2));

      // ---------- 卫星节点 15.8–22，卖掉 22.0–23.2
      sats.forEach((o, i) => {
        const tin = 15.9 + i * 0.35, bk2 = SAND.build(t, tin, 0.9, 22.0 + i * 0.12, 0.8);
        const h = o.g.userData.home;
        o.g.visible = bk2 > 0.001 && t < 25;
        o.g.position.set(h[0], h[1] - 2.2 * (1 - bk2), h[2]);
        o.g.children[1].position.y = 0.95 + Math.sin(t * 1.6 + i) * 0.08;
        // 连线：从卫星滑向 logo 底部
        const lk = E.outCubic(R(t, tin + 0.7, tin + 1.5)) * (1 - E.inCubic(R(t, 21.8, 22.6)));
        const dx = 0 - h[0], dz = 0.2 - h[2], L = Math.hypot(dx, dz);
        o.link.visible = lk > 0.001 && t < 25;
        o.link.scale.set(L * lk, 1, 1);
        o.link.rotation.y = -Math.atan2(dz, dx);
        o.link.position.set(h[0] + dx * lk / 2, GROUND + 0.03, h[2] + dz * lk / 2);
        const q = SAND.fract(t * 0.6 + i * 0.27);
        o.ld.visible = lk > 0.98 && t < 22;
        o.ld.position.set(h[0] + dx * q, GROUND + 0.12, h[2] + dz * q);
      });

      composer.render();
    },
  });
})();
