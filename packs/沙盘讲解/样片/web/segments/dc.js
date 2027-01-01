// Miniature data centre. All motion is evaluated at absolute film time.
(() => {
  const NODES = [
    // name, colour, x, z, cable arch height. Keep the rear node clear of the roof.
    ['Claude',   0xd97757, -6.45,  1.35, .73],
    ['Codex',    0x7fb2ff, -3.85, -1.65, 1.05],
    ['Gemini',   0x9b8cff,  1.95, -2.50, .63],
    ['DeepSeek', 0x4d6bfe,  4.25, -1.15, .91],
    ['Grok',     0xdedede,  6.55,  1.45, .63]
  ];
  const FIRST = 15.9, STEP = .35, RETRACT = 21.8;
  const SEGMENTS = 80, SIDES = 6, TAU = Math.PI * 2;

  function create({ THREE: T, scene, GROUND, clip, colors }) {
    const { ramp: R, E, fract } = window.SAND;
    const vec = (x,y,z) => new T.Vector3(x,y,z);
    const clippingPlanes = [clip];
    function group(parent, x=0, y=0, z=0) {
      const g = new T.Group();
      parent.add(g);
      g.position.set(x,y,z);
      return g;
    }
    const root = group(scene), hub = group(root,0,GROUND);
    const metal = color => new T.MeshStandardMaterial({
      color, metalness:.48, roughness:.35, clippingPlanes
    });
    const light = (color, gain=1) => new T.MeshBasicMaterial({
      color:new T.Color(color).multiplyScalar(gain), clippingPlanes, fog:false
    });
    const shell = metal(0x596078), inset = metal(0x161a2b), edge = metal(0xa4acc3);
    const unit = new T.BoxGeometry(), sphere = new T.SphereGeometry(1,24,16);
    const packet = new T.SphereGeometry(1,10,8), white = light(colors.bar,4);
    function mesh(parent, geo, mat, x=0, y=0, z=0) {
      const o = new T.Mesh(geo,mat);
      o.position.set(x,y,z);
      parent.add(o);
      return o;
    }
    function box(parent,mat,x,y,z,w,h,d) {
      const o = mesh(parent,unit,mat,x,y,z);
      o.scale.set(w,h,d);
      return o;
    }
    function stack(parent,mat,x,y,z,w,h,d) {
      const o = new T.InstancedMesh(unit,mat,8);
      const m = new T.Matrix4().makeScale(w,h,d);
      for (let i=0;i<8;i++) o.setMatrixAt(i,m.setPosition(x,y+i*.19,z));
      parent.add(o);
    }
    function ring(parent,mat,y,r,width,arc=TAU) {
      const o = mesh(parent,new T.TorusGeometry(r,width,6,48,arc),mat,0,y);
      o.rotation.x = -Math.PI/2;
      return o;
    }
    function disk(parent,mat,y,top,bottom,height) {
      return mesh(parent,new T.CylinderGeometry(top,bottom,height,32),mat,0,y);
    }

    // Each duct has a bright filament, a wider additive sheath and travelling packets.
    function cable(a,b,arch,color,radius,count) {
      const curve = new T.QuadraticBezierCurve3(a,a.clone().lerp(b,.5).add(vec(0,2*arch,0)),b);
      const g = group(root), glow = light(color,1.8);
      Object.assign(glow,{transparent:true,opacity:.22,depthWrite:false,blending:T.AdditiveBlending});
      const pipes = [1,2.65].map((scale,i) => mesh(g,
        new T.TubeGeometry(curve,SEGMENTS,radius*scale,SIDES,false),i ? glow : light(color,2.1)));
      const dots = Array.from({length:count},()=>mesh(g,packet,white));
      const tip = mesh(g,packet,light(color,4));
      return (length,phase) => {
        const steps = Math.round(length*SEGMENTS);
        g.visible = steps>0;
        for (const pipe of pipes) pipe.geometry.setDrawRange(0,steps*SIDES*6);
        curve.getPointAt(steps/SEGMENTS,tip.position);
        tip.scale.setScalar(radius*2.7);
        dots.forEach((dot,i) => {
          const travel = phase-i/count, u = fract(travel);
          dot.visible = travel>=0 && u<steps/SEGMENTS;
          curve.getPointAt(u,dot.position);
          dot.scale.setScalar(radius*(2.2+.45*Math.sin(TAU*(u+i*.37))));
        });
      };
    }

    const base = group(hub);
    box(base,inset,0,.095,0,2.48,.19,1.39);
    box(base,edge,0,.2,0,2.39,.055,1.31);
    const endpoints = [-.77,.77].map(x=>vec(x,GROUND+2.49,0));
    const racks = [-.77,0,.77].map((x,i) => {
      const g = group(hub,x), col = [colors.or,colors.bar,colors.pu][i];
      const led = light(col), tint = new T.Color(col);
      box(g,shell,0,1.15,0,.725,1.86,1.14);
      box(g,inset,0,1.14,.57,.63,1.69,.05);
      stack(g,shell,0,.47,.607,.554,.15,.041);
      stack(g,inset,-.057,.47,.632,.355,.058,.014);
      stack(g,led,.197,.47,.634,.084,.055,.016);
      box(g,led,0,1.925,.61,.55,.036,.03);
      box(g,edge,0,2.077,0,.73,.05,1.16);
      if (i!==1) {
        disk(g,inset,2.145,.25,.29,.09);
        ring(g,light(col,1.55),2.192,.218,.019);
      } else {
        for (let j=-2;j<=2;j++) box(g,inset,0,2.105,j*.14,.47,.016,.069);
      }
      return t => {
        const rise = R(t,7.2+i*.21,8.18+i*.21);
        g.position.y = -2.25*(1-E.outCubic(rise));
        led.color.copy(tint).multiplyScalar(.08+E.inOut(R(t,13,13.4))*
          (2.5+.53*Math.cos((t-13.4)*9+i*.8)));
      };
    });
    const cores = endpoints.map((end,i) => {
      const col = i ? colors.pu : colors.or;
      const g = group(hub), orb = mesh(g,sphere,new T.MeshStandardMaterial({
        color:col,emissive:col,emissiveIntensity:1,roughness:.24,clippingPlanes
      }));
      orb.scale.setScalar(.206);
      const hoop = ring(g,light(col,2),0,.269,.012,TAU*.78);
      const start = vec(0,.3-GROUND,1.5), dest = vec(end.x,2.49,0);
      return t => {
        const k = E.inOut(R(t,8.2,9.6)), jump = Math.sin(k*Math.PI);
        g.visible = t>8.2;
        g.scale.setScalar(E.outCubic(R(t,8.2,8.73)));
        g.position.lerpVectors(start,dest,k);
        g.position.x += (i ? 1 : -1)*jump*.54;
        g.position.y += jump*.75;
        hoop.rotation.set(-1.18,.28*Math.sin(t*2+i),t*(i ? 2 : -2));
        orb.material.emissiveIntensity = 1.15+.32*Math.sin(t*5+i);
      };
    });
    const bridge = cable(...endpoints,.07,colors.bar,.026,3);

    const sats = NODES.map(([name,col,x,z,arch],i) => {
      const g = group(root,x,GROUND,z), tin = FIRST+i*STEP, off = RETRACT+i*.07;
      const rim = light(col,1.75);
      disk(g,inset,.105,.59,.69,.21);
      disk(g,rim,.234,.555,.57,.048);
      disk(g,shell,.31,.46,.54,.11);
      disk(g,inset,.37,.37,.41,.06);
      const orbit = ring(g,rim,1.01,.474,.016,TAU*.77);
      const pulse = ring(g,rim,.025,1,.018);
      const orb = mesh(g,sphere,new T.MeshStandardMaterial({
        color:col,emissive:col,roughness:.22,metalness:.15,clippingPlanes
      }),0,1.01);
      orb.scale.setScalar(.335);
      const line = cable(vec(x,GROUND+1.01,z),endpoints[x<0 ? 0 : 1],arch,col,.027,4);
      return { name,g, animate(t) {
        const rise = E.outCubic(R(t,tin,tin+.7)), sink = E.inOut(R(t,off+.49,off+1.12));
        g.visible = t>tin && t<off+1.12 && t<23.2;
        g.position.y = GROUND-1.61*(1-rise+sink);
        orb.position.y = orbit.position.y = 1.01+.066*Math.sin(3.7*t+i);
        orb.material.emissiveIntensity = .82+.22*Math.sin(5*t+i);
        orbit.rotation.set(-1.1,.49*Math.sin(2*t+i),2.3*t+i);
        const wave = fract((t-tin-.7)*.94);
        pulse.scale.setScalar(.63+.51*wave);
        // Dip the wave below the clipping plane before each cycle.
        pulse.position.y = .026-.054*Math.pow(2*wave-1,8);
        line(E.inOut(R(t,tin+.7,tin+1.55))*(1-E.inOut(R(t,off,off+.5))),
             (t-tin-1.55)*(.68+i*.042));
      }};
    });
    function update(t) {
      root.visible = t>=7 && t<25;
      base.position.y = -.25*(1-E.outCubic(R(t,7,7.45)));
      racks.forEach(fn=>fn(t));
      cores.forEach(fn=>fn(t));
      bridge(E.inOut(R(t,11.3,12.3)),(t-12.3)*.89);
      sats.forEach(s=>s.animate(t));
    }
    update(0);
    return {update,sats:sats.map(({name,g})=>({name,g}))};
  }
  window.DCKit = {create};
})();
