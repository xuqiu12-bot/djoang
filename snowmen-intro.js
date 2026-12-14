window.makeSnowmenIntro = (smallScreen, endTime) => {
  const smooth = THREE.MathUtils.smoothstep;
  const mix = THREE.MathUtils.lerp;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, .1, 85);
  const group = new THREE.Group();
  scene.add(group);
  const snow = 0xa3dfff;
  const coal = 0x263e65;
  const carrot = 0xffab67;
  const wood = 0xd9996d;
  const cheeks = 0xf395a8;
  const sphere = new THREE.SphereGeometry(1, 27, 18);
  const twig = new THREE.CylinderGeometry(.72, 1, 1, 8);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const vector = new THREE.Vector3();
  const lightMap = winterEffects.lightMap();
  let seed = 86313;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function shape(parent, color, x, y, z, sx, sy, sz, geometry = sphere) {
    const part = new THREE.Object3D();
    part.position.set(x, y, z);
    part.scale.set(sx, sy, sz);
    part.userData = {geometry, color, size: Math.max(sx, sy, sz)};
    parent.add(part);
    return part;
  }

  function connect(mesh, start, end, width) {
    vector.subVectors(end, start);
    mesh.position.copy(start).addScaledVector(vector, .5);
    mesh.scale.set(width, vector.length(), width);
    mesh.quaternion.setFromUnitVectors(yAxis, vector.normalize());
  }

  function character(girl) {
    const root = new THREE.Group();
    const upper = new THREE.Group();
    const head = new THREE.Group();
    root.add(upper);
    upper.add(head);
    group.add(root);
    const cloth = girl ? 0xff658f : 0x3b8fee;
    const edge = girl ? 0xffacc6 : 0x81e9ff;
    const hat = 0x5582c4;
    shape(upper, snow, 0, .58, 0, .65, .62, .62);
    shape(upper, snow, 0, 1.23, .0, .53, .55, .51);
    head.position.y = 1.84;
    shape(head, snow, 0, 0, .025, .448, .45, .432);
    shape(upper, cloth, 0, 1.513, 0, .44, .12, .43, new THREE.CylinderGeometry(1, 1, 2, 28));
    shape(upper, edge, 0, 1.55, 0, .447, .022, .44);
    const scarfTail = new THREE.Group();
    scarfTail.position.set(girl ? -.36 : .35, 1.51, .20);
    upper.add(scarfTail);
    const scarfEdge = new THREE.BoxGeometry(1, 1, 1);
    shape(scarfTail, cloth, 0, -.215, .03, .205, .46, .088, scarfEdge);
    for (let i = 0; i < 3; ++i) shape(scarfTail, edge, 0, -.34 - i * .045, .079, .206, .021, .016, scarfEdge);
    shape(upper, edge, scarfTail.position.x, 1.48, .245, .11, .106, .082);
    for (const y of [.63, .91, 1.17]) shape(upper, coal, 0, y, y < .72 ? .61 : .484, .052, .058, .039);

    const eyes = [];
    for (const side of [-1, 1]) {
      eyes.push(shape(head, coal, side * .135, .094, .405, .043, .050, .033));
      shape(head, snow, side * .135 - .010, .112, .435, .012, .013, .008);
      shape(head, cheeks, side * .239, -.055, .356, .071, .041, .025).rotation.y = .46 * side;
    }
    const nose = shape(head, carrot, 0, -.006, .482, .071, .266, .070, new THREE.ConeGeometry(1, 1, 12));
    nose.rotation.x = Math.PI / 2;
    for (let i = -3; i <= 3; ++i) {
      shape(head, 0xcb728b, i * .041, -.178 + .006 * i * i, .421 - .004 * i * i, .023, .022, .023);
    }

    if (girl) {
      shape(head, cloth, 0, .373, -.03, .411, .33, .393);
      shape(head, edge, 0, .335, .005, .425, .078, .407, new THREE.CylinderGeometry(.98, 1, 2, 28));
      shape(head, snow, .082, .708, -.054, .122, .115, .116);
      for (let i = 0; i < 6; ++i) {
        const a = i / 6 * Math.PI * 2;
        shape(head, cheeks, Math.sin(a) * .073 - .19, .37 + Math.cos(a) * .073, .375, .04, .043, .023);
      }
      shape(head, carrot, -.19, .37, .399, .037, .037, .018);
    } else {
      const cap = new THREE.Group();
      cap.position.y = .395;
      cap.rotation.z = .135;
      head.add(cap);
      const brim = new THREE.CylinderGeometry(1, 1, 2, 30);
      shape(cap, hat, 0, 0, 0, .489, .033, .450, brim);
      shape(cap, hat, 0, .154, -.02, .328, .168, .308, new THREE.CylinderGeometry(.85, 1, 2, 30));
      shape(cap, edge, 0, .062, -.018, .330, .038, .307, brim);
    }
    const arms = [-1, 1].map(side => ({
      side, shoulder: new THREE.Vector3(side * .43, 1.27, .03),
      joint: new THREE.Vector3(), tip: new THREE.Vector3(), near: new THREE.Vector3(),
      first: shape(upper, wood, 0, 0, 0, .044, .32, .044, twig),
      second: shape(upper, wood, 0, 0, 0, .035, .31, .035, twig),
      sleeve: shape(upper, edge, 0, 0, 0, .089, .082, .085),
      mitten: shape(upper, cloth, 0, 0, 0, .132, .092, .111),
      thumb: shape(upper, cloth, 0, 0, 0, .063, .061, .058),
    }));
    const boots = [-.27, .27].map(x => shape(root, hat, x, .075, .14, .199, .117, .254));
    return {root, upper, head, arms, scarfTail, boots, eyes};
  }
  const couple = [character(false), character(true)];

  function particleCloud({positions, colors, glints}, gain) {
    const buffers = new THREE.BufferGeometry();
    buffers.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    buffers.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    buffers.setAttribute('glint', new THREE.BufferAttribute(glints, 1));
    const state = {time: {value: 0}, fade: {value: 1}, pixel: {value: 1}, gain: {value: gain}};
    const material = new THREE.ShaderMaterial({uniforms: state, vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float glint;
        uniform float time, fade, pixel, gain;
        varying vec3 tint;
        varying float light;
        void main() {
          vec4 eye = modelViewMatrix * vec4(position,1.);
          float shimmer = pow(.5+.5*cos(glint*79.+time*5.2),11.);
          tint = color;
          light = fade * (.65 + .38*glint + .57*shimmer) * gain;
          gl_PointSize = pixel * clamp((1.92+2.0*pow(glint,6.)+1.9*shimmer)*10.8/max(4.,-eye.z),1.,6.3);
          gl_Position = projectionMatrix * eye;
        }
      `,
      fragmentShader: `
        varying vec3 tint;
        varying float light;
        void main() {
          float d = length(gl_PointCoord-.5)*2.;
          gl_FragColor = vec4(tint,light*exp(-3.7*d*d)*(1.-smoothstep(.68,1.,d)));
        }
      `,
    });
    const points = new THREE.Points(buffers, material);
    points.frustumCulled = false;
    scene.add(points);
    return {buffers, state};
  }

  function sampleParts(parent, isBackground) {
    const points = [], colors = [], glints = [], parts = [];
    const normal = new THREE.Vector3();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    parent.traverse(part => {
      const {geometry, color, size} = part.userData;
      if (!geometry) return;
      const start = points.length;
      const samples = Math.ceil((isBackground ? 115 : 3250) * (smallScreen ? .69 : 1) * Math.max(.016, size ** 2));
      const hue = new THREE.Color(color).convertLinearToSRGB();
      const {position} = geometry.attributes;
      const indices = geometry.index;
      const area = [];
      let total = 0;
      for (let i = 0; i < indices.count; i += 3) {
        a.fromBufferAttribute(position, indices.getX(i));
        b.fromBufferAttribute(position, indices.getX(i + 1)).sub(a).multiply(part.scale);
        c.fromBufferAttribute(position, indices.getX(i + 2)).sub(a).multiply(part.scale);
        total += normal.crossVectors(b,c).length();
        area.push(total);
      }
      for (let i = 0; i < samples; ++i) {
        const weight = total * random();
        let low = 0, high = area.length - 1;
        while (low < high) {
          const mid = (low + high) >> 1;
          if (area[mid] < weight) low = mid + 1;
          else high = mid;
        }
        const j = low * 3;
        a.fromBufferAttribute(position, indices.getX(j));
        b.fromBufferAttribute(position, indices.getX(j + 1)).sub(a);
        c.fromBufferAttribute(position, indices.getX(j + 2)).sub(a);
        normal.crossVectors(b,c).normalize();
        const r = Math.sqrt(random());
        const q = r * random();
        a.addScaledVector(b,r-q).addScaledVector(c,q);
        if (geometry === sphere) a.normalize().multiplyScalar(.83 + .17 * random() ** .35);
        points.push(a.x,a.y,a.z);
        const lit = .44 + .46 * Math.max(0, normal.y * .31 + normal.z * .89 - normal.x * .27) + random() * .19;
        colors.push(hue.r*lit,hue.g*lit,hue.b*lit);
        glints.push(random());
      }
      parts.push({part,start,end:points.length});
    });
    return {local: new Float32Array(points), positions: new Float32Array(points.length),
      colors: new Float32Array(colors), glints: new Float32Array(glints), parts};
  }

  function poseParticles(data) {
    const {local, positions, parts} = data;
    for (const {part, start, end} of parts) {
      const e = part.matrixWorld.elements;
      for (let i = start; i < end; i += 3) {
        const x = local[i], y = local[i+1], z = local[i+2];
        positions[i] = e[0]*x + e[4]*y + e[8]*z + e[12];
        positions[i+1] = e[1]*x + e[5]*y + e[9]*z + e[13];
        positions[i+2] = e[2]*x + e[6]*y + e[10]*z + e[14];
      }
    }
  }

  const actors = sampleParts(group,false);
  const actorCloud = particleCloud(actors, 1.28);
  actorCloud.buffers.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const landscape = new THREE.Group();
  scene.add(landscape);
  const distantSnow = 0x6b9fde;
  const distantPine = 0x347b91;
  const cone = new THREE.ConeGeometry(1, 1, 10);
  for (let i = 0; i < 29; i++) {
    const x = (random() - .5) * 39;
    const z = -9.1 - random() * 10;
    const size = .58 + random() * 1.36;
    for (let j = 0; j < 3; j++) {
      const radius = size * (.64 - .12 * j);
      const y = .52 + size * (.40 + j * .39);
      shape(landscape, distantPine, x, y, z, radius, size * 1.02, radius * .9, cone);
      shape(landscape, distantSnow, x, y + size * .11, z, radius * .85, size * .84, radius * .80, cone);
    }
  }
  const moon = winterEffects.glow(lightMap, 0x93c5ff, .40);
  moon.position.set(-5.6, 6.1, -12);
  moon.scale.setScalar(8);
  group.add(moon);
  shape(landscape, 0xc8eaff, -5.6, 6.1, -12, .58, .58, .58);
  landscape.updateMatrixWorld(true);
  const terrain = sampleParts(landscape,true);
  poseParticles(terrain);
  const terrainCloud = particleCloud(terrain, .31);
  const groundCount = smallScreen ? 1550 : 3180;
  const ground = {positions: new Float32Array(groundCount * 3), colors: new Float32Array(groundCount * 3),
    glints: new Float32Array(groundCount)};
  for (let i = 0; i < groundCount; ++i) {
    const x = (random()-.5) * 30, z = 4 - random() * 26;
    const y = -.075 + Math.cos(x*.39+z*.32)*.095 + (random()-.5)*.08;
    const blue = .45 + random()*.45;
    ground.positions.set([x,y,z],i*3);
    ground.colors.set([blue*.34,blue*.63,blue],i*3);
    ground.glints[i] = random();
  }
  const groundCloud = particleCloud(ground, .58);

  const count = smallScreen ? 580 : 1140;
  const snowData = new Float32Array(count * 4);
  for (let i = 0; i < count; ++i) snowData.set([random(), random(), random(), random()], i * 4);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('grain', new THREE.BufferAttribute(snowData, 4));
  const uniforms = {time: {value: 0}, px: {value: 1}, burst: {value: 0}, travel: {value: 0}};
  const snowMotes = new THREE.Points(geometry,new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec4 grain;
      uniform float time, px, burst, travel;
      varying float light;
      void main() {
        vec3 q;
        if (grain.w < .45) {
          q = vec3((grain.x-.5)*25. + sin(time*.65+grain.y*22.)*.35,
            fract(grain.y-time*(.014+.027*grain.z))*9., 5.-grain.z*22.);
          light = (.27 + .50*grain.z) * (1. - travel);
        } else {
          float angle = grain.x * 6.2831853 + burst * 2.1 + travel * 3.2;
          float radius = (.37 + grain.y * 4.3) * (.22 + burst) * (1. - travel*.83);
          q = vec3(cos(angle)*radius, (burst*2.72 + grain.z*burst*2.6)*(1.-travel), sin(angle)*radius*.79);
          light = smoothstep(.01,.19,burst) * (.30 + .68*grain.z);
        }
        vec4 eye = modelViewMatrix * vec4(q, 1.);
        gl_PointSize = px * clamp((1.5+pow(grain.x,3.)*3.6)*10./max(4.,-eye.z),1.,7.);
        gl_Position = projectionMatrix * eye;
      }
    `,
    fragmentShader: `
      varying float light;
      void main() {
        float radius = length(gl_PointCoord-.5)*2.;
        gl_FragColor = vec4(.79,.92,1.,light*exp(-3.15*radius*radius)*(1.-smoothstep(.62,1.,radius)));
      }
    `,
  }));
  snowMotes.frustumCulled = false;
  scene.add(snowMotes);
  const light = winterEffects.glow(lightMap, 0xb6ddff, 0);
  light.position.set(0, .15, .5);
  scene.add(light);

  return (renderer, aspect, t) => {
    const run = smooth(t, .03, 2.27);
    const reach = smooth(t, 1.42, 2.42);
    const embrace = smooth(t, 2.17, 2.86);
    const faceCamera = smooth(t, 1.96, 2.74);
    const bounce = (1 - reach) * smooth(t, .02, .44);
    const transition = smooth(t, 3.58, endTime);
    const fade = 1 - smooth(t, 3.72, endTime - .08);
    const portrait = aspect < .85;
    const startWidth = Math.min(4.58, 4.7 * aspect);
    for (const [i, actor] of couple.entries()) {
      const sign = i === 0 ? -1 : 1;
      const cadence = Math.min(t, 2.8);
      const stride = 10.9 * cadence - 1.3 * cadence * cadence + i * 1.73;
      const squeeze = Math.sin(embrace * Math.PI);
      actor.root.position.set(sign * (mix(startWidth, .63, run) - squeeze * .06), 0,
        (-.34 + i * .19) * (1 - embrace) + sign * .085 * embrace);
      actor.root.rotation.y = -sign * mix(.64, .82, embrace);
      const stepLift = (.5 - .5 * Math.cos(stride * 2)) ** .72;
      actor.upper.position.y = stepLift * .18 * bounce + Math.sin(t * 5.1) * .027 * embrace;
      actor.upper.rotation.set(.13 * bounce, 0, sign * (.13 * bounce + .094 * reach) + Math.sin(t * 5.1) * .03 * embrace);
      actor.head.rotation.set(-.03 - .07 * embrace, sign * mix(-.11, .87, faceCamera),
        sign * (.08 + .055 * embrace));
      actor.scarfTail.rotation.x = .3 + (.57 + .25 * Math.sin(stride + i)) * bounce;
      actor.scarfTail.rotation.z = sign * (.08 + .22 * bounce);
      for (const [j, boot] of actor.boots.entries()) {
        const step = Math.sin(stride + j * Math.PI);
        boot.position.z = .18 + step * .28 * bounce;
        boot.position.y = .068 + Math.max(0, step) * .16 * bounce;
        boot.rotation.x = step * .44 * bounce;
      }
      for (const arm of actor.arms) {
        const s = arm.side;
        const front = s === sign;
        const swing = Math.sin(stride + s * Math.PI / 2);
        arm.joint.set(s * .67, mix(1.01, 1.29, reach), .10 + .18 * swing * bounce + .19 * reach);
        arm.tip.set(s * (.83 + .20 * reach), 1.13 + .12 * swing * bounce + .22 * reach,
          .19 + .44 * swing * bounce + .46 * reach);
        if (embrace > 0) {
          const elbow = arm.near.set(sign * (front ? .61 : .12), front ? 1.22 : 1.38, front ? .61 : -.40);
          arm.joint.lerp(actor.upper.worldToLocal(elbow), embrace);
          const glove = arm.near.set(-sign * (front ? .79 : .93), front ? 1.24 : 1.42, front ? .39 : -.27);
          arm.tip.lerp(actor.upper.worldToLocal(glove), embrace);
        }
        connect(arm.first, arm.shoulder, arm.joint, .044);
        connect(arm.second, arm.joint, arm.tip, .035);
        arm.sleeve.position.copy(arm.tip).lerp(arm.joint, .22);
        arm.mitten.position.copy(arm.tip);
        arm.mitten.rotation.y = s * .43;
        arm.near.set(s * -.05, .056, .06).add(arm.tip);
        arm.thumb.position.copy(arm.near);
      }
      const squint = smooth(t, 2.16, 2.76) * .63;
      for (const eye of actor.eyes) eye.scale.y = .05 * (1 - squint);
    }
    group.updateMatrixWorld(true);
    poseParticles(actors);
    actorCloud.buffers.attributes.position.needsUpdate = true;
    for (const {state} of [actorCloud,terrainCloud,groundCloud]) {
      state.time.value = t;
      state.fade.value = fade;
      state.pixel.value = renderer.getPixelRatio();
    }
    moon.material.opacity = .24 * fade;
    light.material.opacity = smooth(t, 3.83, 4.36) * .64;
    light.scale.setScalar(.42 + transition * 4.0);
    uniforms.time.value = t;
    uniforms.px.value = renderer.getPixelRatio();
    uniforms.burst.value = smooth(t, 2.30, 4.02);
    uniforms.travel.value = transition;

    camera.aspect = aspect;
    camera.fov = portrait ? 49 : 37;
    camera.position.set(.28 * Math.sin(t * .8), mix(2.37, 1.77, run),
      mix(10.85 - 1.28 * run, portrait ? Math.max(5.2, 2.48 / aspect) : 5.68, embrace));
    camera.lookAt(0, mix(1.13, 1.24, reach) + transition * .08, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
};
