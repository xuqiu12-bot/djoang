(() => {
  const canvas = document.querySelector('#tree');
  const reset = document.querySelector('#reset-view');
  const fallback = document.querySelector('#scene-fallback');
  const replayOpening = document.querySelector('#replay-opening');
  const controls = document.querySelector('#scene-controls');
  const heading = document.querySelector('#christmas-title');
  const fireworksCanvas = document.querySelector('#fireworks');
  const sceneHint = document.querySelector('#scene-hint');
  const autoView = document.querySelector('#auto-view');
  const swatches = [...document.querySelectorAll('.swatch')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(pointer: coarse)');
  const TWO_PI = Math.PI * 2;
  const GROUND = -3.55;
  const TOP = 3.53;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const mix = (from, to, amount) => from + (to - from) * amount;
  const smooth = (low, high, value) => {
    const x = clamp((value - low) / (high - low), 0, 1);
    return x * x * (3 - 2 * x);
  };

  if (touch.matches) sceneHint.textContent = '拖动旋转 · 双指缩放';

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
  } catch (error) {
    fallback.hidden = false;
    document.body.dataset.scene = 'unavailable';
    reset.disabled = true;
    canvas.removeAttribute('tabindex');
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-6, 6, 6, -6, 0.1, 65);
  const evergreen = new THREE.Group();
  scene.add(evergreen);
  renderer.setClearColor(0x000000, 0);
  const { lightMap, glow, makeRoses, makeFireworks, makeThemeMotes } = winterEffects;
  const { paths, makePrelude, populateStar } = winterChoreography;
  const glowMap = lightMap();
  const fireworks = makeFireworks(fireworksCanvas);

  const uniforms = {
    uTime: { value: 0 },
    uOpening: { value: 0 },
    uBeat: { value: 0 },
    uPlaying: { value: 0 },
    uChorus: { value: 0 },
    uAccent: { value: 0 },
    uReveal: { value: 0 },
    uEntrance: { value: 1 },
    uTheme: { value: 0 },
    uSpread: { value: 0 },
    uSpan: { value: new THREE.Vector2(7, 4) },
    uScale: { value: 1 },
    uSnow: { value: 0 },
  };

  let seed = 38921;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const prelude = makePrelude(scene, random, touch.matches);
  const overture = winterChoreography.makeTreeOverture(scene, touch.matches);
  const snowmenEnd = 4.55;
  const treeEntranceAt = 3.62;
  const snowmenIntro = makeSnowmenIntro(touch.matches, snowmenEnd);
  const seedLight = glow(glowMap, 0x9adeff, 0);
  seedLight.position.y = GROUND + .10;
  scene.add(seedLight);
  const roses = makeRoses(scene, random, touch.matches);

  function radius(level) {
    const whorl = 1 + .088 * Math.cos(level * Math.PI * 24);
    return 2.90 * Math.pow(1 - level, .77) * whorl;
  }

  function addParticle(buffer, radians, distance, y, light, size, level, cluster) {
    buffer.positions.push(Math.cos(radians) * distance, y, Math.sin(radians) * distance);
    buffer.data.push(size, random() * TWO_PI, level, light);
    if (cluster) buffer.clusters.push(...cluster);
  }

  const needles = { positions: [], data: [] };
  const frost = { positions: [], data: [] };
  const clustered = () => ({ positions: [], data: [], clusters: [] });
  const crystals = clustered();
  const snowflakes = clustered();
  const stars = clustered();
  const ribbonGifts = [clustered(), clustered(), clustered()];
  const lights = { positions: [], data: [] };
  const snow = { positions: [], data: [] };
  const filament = [];
  const icyThread = [];
  const quality = touch.matches ? 0.65 : 1;

  for (let i = 0; i < 8000 * quality; i += 1) {
    const level = Math.pow(random(), 1.14) * .985;
    const distance = radius(level) * Math.pow(random(), .48) * .91;
    addParticle(needles, random() * TWO_PI, distance, GROUND + 0.38 + (TOP - GROUND - 0.38) * level,
      .18 + random() * .34, 1.12 + random() * 1.52, level);
  }

  for (let tier = 0; tier < 29; tier += 1) {
    const level = (tier + 0.55) / 30;
    const width = radius(level);
    const branchCount = Math.round(6 + 7 * (1 - level));
    for (let branch = 0; branch < branchCount; branch += 1) {
      const axis = TWO_PI * (branch / branchCount) + tier * 2.39996 + (random() - 0.5) * 0.85;
      const reach = width * (.79 + random() * .26);
      const branchY = GROUND + 0.36 + (TOP - GROUND - 0.36) * level + (random() - 0.5) * 0.23;
      const needleCount = Math.round((75 + 24 * (1 - level)) * quality);
      if ((tier + branch) % 3 === 0) {
        addParticle(frost, axis, reach * 0.93, branchY - 0.05, 0.62 + random() * 0.35, 2.9 + random() * 2.65, level);
      }
      for (let i = 0; i < needleCount; i += 1) {
        const along = 0.16 + 0.84 * Math.pow(random(), 0.73);
        const spread = Math.sin(along * Math.PI) * (.18 + width * .105);
        const twig = Math.floor(along * 7);
        const angle = axis + (random() - .5) * (.17 + spread) + Math.sin(twig * 2.17) * .098;
        const y = branchY - along * (.32 * (1 - level)) + .14 * along ** 5
          + Math.sin(twig * 1.7) * spread * .22 + (random() - .5) * (.10 + spread);
        const tip = Math.pow(along, 5);
        const sparkle = random() > 0.945 ? 0.35 : 0;
        addParticle(needles, angle, reach * along, y, 0.2 + 0.43 * tip + 0.24 * random() + sparkle,
          1.24 + random() * 1.69 + sparkle, level);
      }
    }
  }

  function outline(count, alternating, angularOffset) {
    return Array.from({ length: count }, (_, i) => {
      const theta = angularOffset + i * TWO_PI / count;
      const radius = i % 2 ? alternating : 1;
      return [Math.cos(theta) * radius, Math.sin(theta) * radius, 0];
    });
  }

  const starOutline = outline(10, .46, Math.PI / 2);
  const starEdges = starOutline.map((point, i) => [point, starOutline[(i + 1) % starOutline.length]]);
  const hexagon = outline(6, 1, 0).map(([x, y]) => [x * .64, 0, y * .64]);
  const crystalEdges = hexagon.flatMap((point, i) => [[point, hexagon[(i + 1) % 6]],
    [point, [0, 1.13, 0]], [point, [0, -1.38, 0]]]);
  const flakeEdges = outline(6, 1, Math.PI / 6).flatMap(([x, y]) => [
    [[0, 0, 0], [x, y, 0]], [[x * .53, y * .53, 0], [x * .85 - y * .28, y * .85 + x * .28, .08]],
    [[x * .53, y * .53, 0], [x * .85 + y * .28, y * .85 - x * .28, -.08]],
  ]);

  const decorationCount = touch.matches ? 23 : 35;
  const decorations = [[crystals, crystalEdges], [stars, starEdges], [snowflakes, flakeEdges]];
  for (let i = 0; i < decorationCount; i += 1) {
    const level = .075 + .81 * (i + .45) / decorationCount;
    const rotation = i * 2.399963 + .55;
    const reach = radius(level) * (1.03 + random() * .065);
    const centerY = GROUND + .32 + (TOP - GROUND - .32) * level;
    const cluster = [Math.cos(rotation) * reach, centerY, Math.sin(rotation) * reach, i + 1];
    const size = (.18 + random() * .11) * (1 - level * .36);
    const [buffer, edges] = decorations[i % decorations.length];
    const detail = touch.matches ? 5 : 8;
    for (const [a, b] of edges) {
      for (let j = 0; j <= detail; j += 1) {
        const t = j / detail;
        const horizontal = mix(a[0], b[0], t) * size;
        const vertical = mix(a[1], b[1], t) * size;
        const depth = mix(a[2], b[2], t) * size + (random() - .5) * .031;
        const x = Math.cos(rotation) * (reach + depth) - Math.sin(rotation) * horizontal;
        const z = Math.sin(rotation) * (reach + depth) + Math.cos(rotation) * horizontal;
        addParticle(buffer, Math.atan2(z, x), Math.hypot(x, z), centerY + vertical,
          .41 + random() * .45, 1.52 + random() ** 2 * 1.85, level, cluster);
      }
    }
  }

  const giftCount = touch.matches ? 18 : 27;
  for (let i = 0; i < giftCount; i += 1) {
    const onSilver = i % 3 === 1;
    const level = .035 + .79 * (i + .4) / giftCount;
    const ribbonAngle = level * TWO_PI * 5.15 + 1.45;
    const angle = onSilver ? 2.3 - level * TWO_PI * 3.13 : ribbonAngle;
    const span = 2.76 * Math.pow(1 - level, .86) + .09;
    const reach = (onSilver ? span * .98 + Math.sin(ribbonAngle * 1.9) * .08 : span) + .10;
    const y = GROUND + .63 + (TOP - GROUND - .54) * level + (onSilver ? .08 : 0);
    const forwardX = Math.cos(angle);
    const forwardZ = Math.sin(angle);
    const cluster = [forwardX * reach, y, forwardZ * reach, decorationCount + i + 1];
    const size = (.23 + random() * .095) * (1 - level * .31);
    const box = ribbonGifts[(i + Math.floor(i / 3)) % 3];
    const bow = ribbonGifts[2];
    function trace(from, to, buffer, samples) {
      for (let j = 0; j <= samples; j += 1) {
        const t = j / samples;
        const horizontal = mix(from[0], to[0], t) * size;
        const vertical = mix(from[1], to[1], t) * size;
        const depth = mix(from[2], to[2], t) * size;
        const x = cluster[0] + forwardX * depth - forwardZ * horizontal;
        const z = cluster[2] + forwardZ * depth + forwardX * horizontal;
        addParticle(buffer, Math.atan2(z, x), Math.hypot(x, z), y + vertical,
          .34 + random() * .51, 1.15 + random() * 1.45, level, cluster);
      }
    }
    const corners = [[-1, -.83], [1, -.83], [1, .66], [-1, .66]];
    for (let j = 0; j < corners.length; j += 1) {
      const [x, y] = corners[j];
      const [nx, ny] = corners[(j + 1) % corners.length];
      trace([x, y, -.73], [x, y, .73], box, 8);
      for (const face of [-.73, .73]) trace([x, y, face], [nx, ny, face], box, 10);
    }
    for (const face of [-.74, .74]) {
      trace([0, -.83, face], [0, .69, face], bow, 10);
      trace([-.98, .40, face], [.98, .40, face], bow, 10);
    }
    for (const side of [-1, 1]) {
      const bowCurve = [[0,.73,0], [side*.32,1.22,-.17], [side*.69,1.31,-.04],
        [side*.74,1.08,.13], [side*.45,.87,.19], [0,.73,0]];
      for (let j = 0; j < bowCurve.length - 1; j += 1) trace(bowCurve[j], bowCurve[j + 1], bow, 5);
    }
  }

  const ribbonPoints = 2300 * quality;
  for (let i = 0; i < ribbonPoints; i += 1) {
    const level = i / ribbonPoints;
    const angle = level * TWO_PI * 5.15 + 1.45;
    const y = GROUND + 0.63 + (TOP - GROUND - 0.54) * level;
    const distance = 2.76 * Math.pow(1 - level, 0.86) + 0.09;
    const spark = random() > 0.88;
    const jitter = spark ? 0.2 : 0.023;
    addParticle(lights, angle + (random() - 0.5) * jitter, distance + (random() - 0.5) * jitter * 2,
      y + (random() - 0.5) * jitter, spark ? 0.98 : 0.43 + random() * 0.31,
      spark ? 2.9 + random() * 2.45 : 1.15 + random() * 1.63, level);
    if (i % 4 === 0) {
      filament.push(new THREE.Vector3(Math.cos(angle) * distance, y, Math.sin(angle) * distance));
      const cross = 2.3 - level * TWO_PI * 3.13;
      const span = distance * .98 + Math.sin(angle * 1.9) * .08;
      icyThread.push(new THREE.Vector3(Math.cos(cross) * span, y + .08, Math.sin(cross) * span));
    }
  }

  for (let i = 0; i < 320 * quality; i += 1) {
    const level = random();
    const angle = random() * TWO_PI;
    const distance = radius(level) * (0.56 + random() * 0.45);
    addParticle(lights, angle, distance, GROUND + 0.43 + (TOP - GROUND - 0.43) * level,
      0.22 + random() * 0.36, 1 + random() * 2.45, level);
  }

  for (let i = 0; i < 910 * quality; i += 1) {
    addParticle(snow, random() * TWO_PI, 1 + 14.1 * Math.sqrt(random()), random() * 13 - 6.5,
      0.16 + random() * 0.45, 0.75 + random() * 2.8, random());
  }

  const particleVertex = `
    ${paths}
    attribute vec4 aData;
    #ifdef CLUSTERS
    attribute vec4 aCluster;
    #endif
    uniform float uTime, uOpening, uBeat, uPlaying, uChorus, uAccent, uScale, uSnow, uReveal, uGrowth, uEntrance, uTheme, uSpread;
    uniform vec2 uSpan;
    varying float vLight, vPulse, vShade, vReveal;

    void main() {
      vec3 point = position;
      if (uSnow > 0.5) {
        point.y = mod(point.y + 6.5 - uTime * (0.16 + aData.z * 0.31), 13.0) - 6.5;
        point.x += 0.22 * sin(uTime * 0.51 + aData.y);
      }
      float appearance = 1.0;
      if (uGrowth > .5 && uEntrance < 1.0) {
        float seed = fract(aData.y * 1.746);
        float lane = floor(fract(aData.y * 2.038) * 6.);
        float t = smoothstep(.02 + seed * .29, .64 + seed * .35, uEntrance);
        vec3 start = entrancePath(uTheme, lane, fract(aData.y * 3.48 + aData.z * .82), uTime) * .72;
        vec3 tangent = vec3(start.z - point.z, cos(lane * 1.71) * 1.7, point.x - start.x);
        if (uTheme > 4.5) {
          float level = clamp(aData.z, 0., 1.);
          float lift = smoothstep(1.72, 3.96, uOpening);
          float revealFront = smoothstep(-.05, .25, lift - level);
          float settle = smoothstep(-.16, .18 + seed * .16, lift - level);
          start = overtureSpiral(level, lane, uOpening, smoothstep(1.85, 3.85, uOpening));
          vec3 arc = vec3(-start.z, .26 - seed * .5, start.x);
          point = mix(start, point, settle) + arc * sin(settle * 3.14159) * (.14 + .22 * seed);
          appearance = max(revealFront, smoothstep(3.87, 4.64, uOpening));
        } else {
          if (uTheme > 1.5 && uTheme < 2.5) tangent = vec3(-start.z * .85, 1.8 - point.y * .28, start.x * 1.24);
          point = mix(start, point, t) + tangent * sin(t * 3.14159) * mix(.28, .58, seed);
          appearance = smoothstep(0., .22 + seed * .2, uEntrance);
        }
      }
      vec4 view = modelViewMatrix * vec4(point, 1.0);
      if (uGrowth > .5 && uSpread > .001) {
        #ifdef CLUSTERS
        float id = aCluster.w;
        float angle = id * 2.399963 + uTime * (.075 + fract(id * .148) * .09);
        float extent = mix(.31, .88, fract(id * .724));
        vec3 center = vec3(cos(angle) * extent * uSpan.x,
          (sin(id * 1.835) * .76 + sin(angle * 1.4) * .19) * extent * uSpan.y,
          -18. + sin(angle + id * .611) * extent * 6.9);
        vec3 relative = view.xyz - (modelViewMatrix * vec4(aCluster.xyz, 1.)).xyz;
        float twist = (sin(uTime * .51 + id) * .65 + .84) * uSpread;
        relative.xy = mat2(cos(twist), sin(twist), -sin(twist), cos(twist)) * relative.xy;
        view.xyz = mix(view.xyz, center + relative * (1.19 + (center.z + 18.) * .04), uSpread);
        #else
        float a = aData.y * 4.07 + uTime * .12;
        float r = sqrt(fract(aData.y * 1.803 + aData.z * 7.12));
        float lane = sin(a * 1.4 + aData.z * 24.0);
        vec3 drift = vec3(cos(a) * r * uSpan.x, (sin(a) * r * .70 + lane * .245) * uSpan.y,
          -18. + sin(a * .72 + aData.z * 17.0) * 6.0);
        drift.xy += vec2(sin(uTime * .32 + aData.y * 21.0), cos(uTime * .29 + aData.y * 19.0)) * .20;
        view.xyz = mix(view.xyz, drift, uSpread * .87);
        #endif
      }
      float height = mix(fract(uTime * 0.105), fract(uBeat * 0.25), uPlaying);
      float band = abs(aData.z - height);
      float pulse = exp(-48.0 * band * band) * (0.18 + uPlaying * 0.53);
      float shimmer = 0.81 + 0.19 * sin(uTime * (0.9 + aData.z) + aData.y * 4.0);
      vLight = aData.w * shimmer;
      float crestDistance = aData.z - (1.15 - (uOpening - 4.08) * 1.16);
      float openingWave = exp(-130. * crestDistance * crestDistance);
      vPulse = (pulse * (1.0 + uChorus * 0.42) + uAccent * 0.38 +
        openingWave * step(4.08,uOpening) * uGrowth * .86) * (1.0 - uSnow);
      vReveal = appearance * mix(1.0, uReveal, uGrowth);
      vShade = mix(0.69, 1.0, smoothstep(-22.0, -15.0, view.z));
      gl_PointSize = max(1.0, aData.x * uScale * (0.88 + 0.42 * vPulse + .20 * uGrowth) *
        mix(1., clamp(1. + (view.z + 18.) * .076, .6, 1.5), uSpread * uGrowth));
      gl_Position = projectionMatrix * view;
    }
  `;

  function makePoints(buffer, parent, base, tip, shine, snowfall = 0, growth = 0) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(buffer.positions, 3));
    geometry.setAttribute('aData', new THREE.Float32BufferAttribute(buffer.data, 4));
    if (buffer.clusters) geometry.setAttribute('aCluster', new THREE.Float32BufferAttribute(buffer.clusters, 4));
    const material = new THREE.ShaderMaterial({
      defines: buffer.clusters ? { CLUSTERS: 1 } : {},
      uniforms: { ...uniforms, uSnow: { value: snowfall }, base: { value: new THREE.Vector3(...base) },
        tip: { value: new THREE.Vector3(...tip) }, glow: { value: shine }, uGrowth: { value: growth } },
      vertexShader: particleVertex,
      fragmentShader: `
        uniform vec3 base, tip;
        uniform float glow, uGrowth;
        varying float vLight, vPulse, vShade, vReveal;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          if (r > 1.0) discard;
          float shape = exp(-3.65 * r * r) * (1.0 - smoothstep(0.52, 1.0, r));
          vec3 tint = mix(base, tip, clamp(vLight + 0.34 * vPulse + .12 * uGrowth, 0.0, 1.0));
          gl_FragColor = vec4(tint, vReveal * shape * vShade * (0.22 + vLight * 0.83 + vPulse * glow) * (1. + .28 * uGrowth));
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    parent.add(points);
    return material.uniforms;
  }

  makePoints(snow, scene, [0.34, 0.54, 0.72], [0.82, 0.91, 1], 0, 1);
  const needleColors = makePoints(needles, evergreen, [0.025, 0.40, 0.25], [0.58, 1.00, 0.79], 0.52, 0, 1);
  const frostColors = makePoints(frost, evergreen, [0.12, 0.60, 0.40], [0.81, 1.00, 0.86], 0.74, 0, 1);
  makePoints(crystals, evergreen, [.20, .58, .98], [.76, .96, 1], .35, 0, 1);
  makePoints(snowflakes, evergreen, [.36, .65, .97], [.90, .98, 1], .37, 0, 1);
  makePoints(stars, evergreen, [.62, .26, .35], [1, .81, .68], .38, 0, 1);
  makePoints(ribbonGifts[0], evergreen, [.70, .06, .21], [1, .40, .53], .20, 0, 1);
  makePoints(ribbonGifts[1], evergreen, [.65, .26, .52], [1, .75, .91], .18, 0, 1);
  makePoints(ribbonGifts[2], evergreen, [.56, .42, .25], [1, .96, .78], .16, 0, 1);
  const ribbonColors = makePoints(lights, evergreen, [0.88, 0.46, 0.12], [1.00, 0.88, 0.60], 0.78, 0, 1);
  function thread(points, color, opacity) {
    const material = new THREE.LineBasicMaterial({ color, opacity, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material);
    evergreen.add(line);
    return line;
  }
  const ribbon = thread(filament, 0xffc678, .43);
  const lace = thread(icyThread, 0x9ddae7, .23);

  const floor = new THREE.Group();
  floor.position.y = GROUND;
  scene.add(floor);
  function ring(distance, opacity, color) {
    const vertices = Array.from({ length: 180 }, (_, i) => {
      const angle = TWO_PI * i / 180;
      return new THREE.Vector3(Math.cos(angle) * distance, 0, Math.sin(angle) * distance);
    });
    floor.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(vertices),
      new THREE.LineBasicMaterial({ color, opacity, transparent: true, depthWrite: false })));
  }
  ring(3.28, 0.29, 0x86b9c5);
  ring(3.63, 0.17, 0x8bbacf);
  ring(4.04, 0.10, 0x91abc2);
  const pool = glow(glowMap, 0x61a6dd, .29);
  pool.position.y = .06;
  pool.scale.set(10, .47, 1);
  floor.add(pool);

  const orbitDust = { positions: [], data: [] };
  for (let i = 0; i < 230 * quality; i += 1) {
    addParticle(orbitDust, random() * TWO_PI, 2.85 + random() * 1.32, random() * 0.15,
      0.35 + random() * 0.4, 0.8 + random() * 1.32, 0.05);
  }
  makePoints(orbitDust, floor, [0.28, 0.54, 0.69], [0.64, 0.88, 0.96], 0.17);
  const snowbank = { positions: [], data: [] };
  for (let i = 0; i < (touch.matches ? 1100 : 2050); i += 1) {
    const a = random() * TWO_PI;
    const branch = 1.38 + 2.63 * random() ** .69;
    const crest = .16 + Math.cos(a * 3.0 + branch * 2.7) * .13;
    addParticle(snowbank, a, branch, crest + random() ** 2.5 * .31,
      .23 + random() * .48, .86 + random() ** 3 * 1.92, .12 + random() * .12);
  }
  makePoints(snowbank, floor, [.13, .37, .62], [.59, .88, 1], .37);

  const palettes = {
    pine: { base: [.035, .47, .36], tip: [.62, 1, .87], ribbon: [.88, .51, .18], edge: [1, .91, .65], thread: 0xfac57e, lace: 0xb5e9fb },
    rose: { base: [.57, .093, .29], tip: [1, .72, .87], ribbon: [.84, .26, .46], edge: [1, .89, .88], thread: 0xffa7c8, lace: 0xf9d6fb },
    ice: { base: [.032, .35, .68], tip: [.61, .89, 1], ribbon: [.17, .52, .91], edge: [.91, .99, 1], thread: 0x99deff, lace: 0xd5ecff },
    gold: { base: [.62, .26, .039], tip: [1, .84, .47], ribbon: [.94, .49, .085], edge: [1, .94, .77], thread: 0xffd383, lace: 0xffedca },
    violet: { base: [.31, .13, .64], tip: [.86, .72, 1], ribbon: [.60, .28, .88], edge: [.99, .92, 1], thread: 0xc6a2ff, lace: 0xdcc9ff },
  };
  let activeTheme = palettes.pine;
  const themeEffects = makeThemeMotes(scene, random, touch.matches);
  const themeNames = Object.keys(palettes);
  const themeDuration = [3.46, 3.66, 4.40, 3.64, 3.85];
  let themeIndex = 0;
  let themeStarted = -Infinity;
  let bloomStep = 0;
  const targetBase = new THREE.Vector3();
  const targetTip = new THREE.Vector3();
  const whiteRgb = new THREE.Vector3(1, 1, 1);
  const targetColor = new THREE.Color();

  function tintTree(palette, step) {
    needleColors.base.value.lerp(targetBase.set(...palette.base), step);
    needleColors.tip.value.lerp(targetTip.set(...palette.tip), step);
    frostColors.base.value.lerp(targetBase.set(...palette.base).multiplyScalar(1.24), step);
    frostColors.tip.value.lerp(targetTip.set(...palette.tip).lerp(whiteRgb, .42), step);
    ribbonColors.base.value.lerp(targetBase.set(...palette.ribbon), step);
    ribbonColors.tip.value.lerp(targetTip.set(...palette.edge), step);
    ribbon.material.color.lerp(targetColor.setHex(palette.thread), step);
    lace.material.color.lerp(targetColor.setHex(palette.lace), step);
  }
  tintTree(activeTheme, 1);
  for (const button of swatches) button.addEventListener('click', () => {
    activeTheme = palettes[button.dataset.theme];
    themeIndex = themeNames.indexOf(button.dataset.theme);
    themeStarted = performance.now();
    bloomStep = 0;
    roses.clear();
    document.body.dataset.treeTheme = button.dataset.theme;
    document.body.dataset.themeEntry = 'playing';
    document.dispatchEvent(new CustomEvent('winter:theme-entry', { detail: button.dataset.theme }));
    for (const item of swatches) item.setAttribute('aria-pressed', String(item === button));
  });

  const star = new THREE.Group();
  star.position.y = TOP + 0.36;
  scene.add(star);
  const starDust = { positions: [], data: [] };
  populateStar(starDust, addParticle, random, touch.matches);
  makePoints(starDust, star, [.20, .48, .82], [.90, .98, 1], .35);
  const halo = glow(glowMap, 0xa5ccff, .29);
  star.add(halo);
  const lens = glow(glowMap, 0xc3e6ff, .25);
  lens.scale.set(2.7, .13, 1);
  star.add(lens);

  const photos = [];
  const world = new THREE.Vector3();
  const floating = new THREE.Vector3();
  let spreadTarget = 0;
  let spread = 0;
  let backdrop = 'trails';
  const skyTrails = winterChoreography.makeSkyTrails(scene);
  const planet = winterChoreography.makePlanet(scene, random, touch.matches);

  function setPhotos(images) {
    for (const { sprite } of photos) {
      sprite.removeFromParent();
      sprite.material.map.dispose();
      sprite.material.dispose();
    }
    photos.length = 0;
    images.forEach((image, index) => {
      const map = new THREE.CanvasTexture(image);
      map.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
      sprite.renderOrder = 6;
      const level = .14 + .64 * (index + .42) / images.length;
      const branchAngle = index * 2.399963 - Math.PI / 4;
      const reach = radius(level) * 1.04;
      const anchor = new THREE.Vector3(Math.cos(branchAngle) * reach,
        GROUND + .30 + (TOP - GROUND) * level, Math.sin(branchAngle) * reach);
      photos.push({ sprite, anchor, level, angle: (index % 2 ? .11 : -.13) });
      scene.add(sprite);
    });
  }

  let targetYaw = 0.38;
  let targetPitch = 0.153;
  let targetZoom = 1;
  let yaw = targetYaw;
  let pitch = targetPitch;
  let zoom = targetZoom;
  let aspect = 1;
  let viewHeight = 10.6;
  let narrow = false;
  let last = 0;
  let ambient = 0;
  let autoYaw = 0;
  let auto = !reduce.matches;
  let layout = 'code';
  let framing = 0;
  let layoutZoom = 1;
  let layoutRise = 0;
  let stage = 'ready';
  let openedAt = 0;
  let lastBurst = -Infinity;
  let beat = 0;
  let isPlaying = false;
  const pointers = new Map();
  const masthead = document.querySelector('.masthead');
  const narrowScreen = matchMedia('(max-width: 620px)');
  new ResizeObserver(([entry]) => {
    document.body.style.setProperty('--toolbar-height', `${Math.ceil(entry.target.getBoundingClientRect().bottom)}px`);
  }).observe(masthead);

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    aspect = width / height;
    narrow = narrowScreen.matches;
    viewHeight = Math.max(10.6, 8.35 / aspect);
    const pixelRatio = Math.min(devicePixelRatio || 1, touch.matches ? 1.25 : 1.5,
      Math.sqrt(2300000 / (width * height)));
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    fireworks.resize(width, height, Math.min(pixelRatio, 1.55));
    uniforms.uScale.value = pixelRatio * clamp(height / 510, 0.72, 1.42);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function rotate(dx, dy) {
    targetYaw += dx * 0.009;
    targetPitch = clamp(targetPitch + dy * 0.004, -0.18, 0.55);
    if (!reduce.matches && Math.hypot(dx, dy) > 2 && ambient - lastBurst > .12) {
      const amount = clamp(Math.ceil(Math.hypot(dx, dy) * .15) + 4, 6, 12);
      roses.burst(yaw + autoYaw, amount, TOP, GROUND);
      lastBurst = ambient;
    }
  }

  function zoomBy(multiplier) {
    targetZoom = clamp(targetZoom * multiplier, .70, 1.45);
  }

  function pinchDistance() {
    const [one, two] = pointers.values();
    return Math.hypot(one.x - two.x, one.y - two.y);
  }

  const photoRay = new THREE.Raycaster();
  const photoCursor = new THREE.Vector2();
  let photoTap;
  canvas.addEventListener('pointerdown', event => {
    if (stage !== 'tree' || event.button !== 0 || pointers.size >= 2) return;
    photoTap = pointers.size ? undefined : {id: event.pointerId, x: event.clientX, y: event.clientY};
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', event => {
    const old = pointers.get(event.pointerId);
    if (!old) return;
    if (photoTap && Math.hypot(event.clientX - photoTap.x, event.clientY - photoTap.y) > 7) photoTap = undefined;
    const before = pointers.size === 2 ? pinchDistance() : 0;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (before > 0) zoomBy(pinchDistance() / before);
    else if (pointers.size === 1) rotate(event.clientX - old.x, event.clientY - old.y);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, ({ pointerId, clientX, clientY }) => {
      if (photoTap?.id === pointerId) {
        if (event === 'pointerup' && photos.length && Math.hypot(clientX - photoTap.x, clientY - photoTap.y) <= 7) {
          const bounds = canvas.getBoundingClientRect();
          photoCursor.set((clientX - bounds.left) * 2 / bounds.width - 1, 1 - (clientY - bounds.top) * 2 / bounds.height);
          photoRay.setFromCamera(photoCursor, camera);
          const candidates = photos.map(photo => photo.sprite).filter(sprite => sprite.visible);
          const hit = photoRay.intersectObjects(candidates, false)[0];
          if (hit) document.dispatchEvent(new CustomEvent('winter:photo-selected',
            {detail: photos.findIndex(photo => photo.sprite === hit.object)}));
        }
        photoTap = undefined;
      }
      pointers.delete(pointerId);
      canvas.classList.toggle('dragging', pointers.size > 0);
    });
  }
  canvas.addEventListener('wheel', event => {
    if (stage !== 'tree') return;
    event.preventDefault();
    const units = event.deltaMode === 1 ? 16 : 1;
    zoomBy(Math.exp(-clamp(event.deltaY * units, -180, 180) * 0.0018));
  }, { passive: false });
  canvas.addEventListener('keydown', event => {
    if (stage !== 'tree') return;
    switch (event.key) {
      case 'ArrowLeft': rotate(-24, 0); break;
      case 'ArrowRight': rotate(24, 0); break;
      case 'ArrowUp': rotate(0, -12); break;
      case 'ArrowDown': rotate(0, 12); break;
      case '+': case '=': zoomBy(1.1); break;
      case '-': zoomBy(1 / 1.1); break;
      default: return;
    }
    event.preventDefault();
  });
  function resetCamera() {
    targetYaw = 0.38;
    targetPitch = 0.153;
    targetZoom = 1;
    yaw += autoYaw;
    autoYaw = 0;
  }
  reset.addEventListener('click', resetCamera);
  autoView.setAttribute('aria-pressed', String(auto));
  autoView.addEventListener('click', () => {
    auto = !auto;
    autoView.setAttribute('aria-pressed', String(auto));
  });

  function setStage(name) {
    stage = name;
    document.body.dataset.scene = stage;
    controls.hidden = stage !== 'tree';
    sceneHint.hidden = stage !== 'tree';
    if (stage !== 'opening') {
      heading.hidden = true;
      fireworksCanvas.hidden = true;
    }
    replayOpening.hidden = stage !== 'tree';
    if (stage === 'tree') document.dispatchEvent(new Event('winter:opening-end'));
  }

  function beginOpening() {
    if (stage !== 'ready') return;
    openedAt = performance.now();
    setStage('opening');
    document.dispatchEvent(new Event('winter:opening-start'));
  }

  replayOpening.addEventListener('click', () => {
    document.dispatchEvent(new Event('winter:opening-reset'));
    resetCamera();
    roses.clear();
    themeStarted = -Infinity;
    document.body.dataset.themeEntry = 'idle';
    setStage('ready');
    document.dispatchEvent(new Event('winter:show-opening'));
  });

  window.winterTree = {
    beginOpening,
    updateMusic(playback) {
      beat = playback.beat;
      isPlaying = playback.playing;
    },
    setLayout(value) {
      layout = value;
      if (value === 'tree') targetZoom = 1;
    },
    setSpread(active) { spreadTarget = active ? 1 : 0; },
    setBackdrop(value) { backdrop = value; },
    setPhotos,
  };

  function animate(now) {
    const delta = clamp((now - (last || now)) / 1000, 0, 0.042);
    last = now;
    if (!reduce.matches) ambient += delta;
    const ease = reduce.matches ? 1 : 1 - Math.exp(-delta * (pointers.size ? 24 : 14));
    spread += (spreadTarget - spread) * (reduce.matches ? 1 : 1 - Math.exp(-delta * 3.0));
    if (Math.abs(spread - spreadTarget) < .001) spread = spreadTarget;
    uniforms.uSpread.value = spread;
    const introTime = stage === 'opening' ? (now - openedAt) / 1000 : 0;
    const openingDuration = reduce.matches ? 2.35 : treeEntranceAt + 6.15;
    if (stage === 'ready' || (stage === 'opening' && introTime < (reduce.matches ? 1.10 : treeEntranceAt))) {
      snowmenIntro(renderer, aspect, reduce.matches ? 2.96 : introTime);
      requestAnimationFrame(animate);
      return;
    }
    const treeTime = Math.max(0, introTime - treeEntranceAt);
    if (stage === 'opening') {
      if (introTime >= openingDuration) setStage('tree');
      else if (heading.hidden && (reduce.matches || treeTime >= 2.18)) {
        heading.hidden = false;
        fireworksCanvas.hidden = reduce.matches;
      }
    }
    const elapsed = stage === 'opening' ? treeTime : 0;
    const complete = stage === 'tree' || (reduce.matches && stage === 'opening');
    const themeAge = (now - themeStarted) / 1000;
    const entering = stage === 'tree' && !reduce.matches && themeAge < themeDuration[themeIndex];
    const openingMotion = !complete && stage === 'opening';
    const kind = openingMotion ? 5 : themeIndex;
    const foldAt = themeIndex === 2 ? .46 : .38;
    const entrance = openingMotion ? clamp((elapsed - 1.71) / 3.06, 0, 1)
      : entering ? clamp((themeAge / themeDuration[themeIndex] - foldAt) / (1 - foldAt), 0, 1) : 1;
    const preludeProgress = entering ? themeAge / (themeDuration[themeIndex] * .80) : 1;
    prelude(themeIndex, preludeProgress, ambient);
    const reveal = openingMotion ? smooth(1.72, 2.51, elapsed) : entering ? smooth(0, .46, entrance) : complete ? 1 : 0;
    const ringsOn = openingMotion ? smooth(1.55, 2.44, elapsed) : entering ? smooth(.25, .8, entrance) : reveal;
    const crown = (openingMotion ? smooth(3.65, 4.16, elapsed) : smooth(.54, .96, entrance)) * reveal;
    const crownPulse = openingMotion ? smooth(3.86, 4.18, elapsed) * (1 - smooth(4.18, 4.89, elapsed)) : 0;
    if (document.body.dataset.themeEntry === 'playing' && !entering) document.body.dataset.themeEntry = 'idle';
    const treeVisible = stage === 'tree' && !reduce.matches && entrance > .64;
    themeEffects.update(themeIndex, ambient, entrance, treeVisible, activeTheme.thread);
    if (themeIndex === 1 && entering && bloomStep < 2 && entrance > [.13, .39][bloomStep]) {
      roses.burst(0, touch.matches ? 13 : 21, TOP, GROUND);
      bloomStep += 1;
    }
    evergreen.visible = reveal > 0;
    floor.visible = ringsOn > .001;
    star.visible = crown > .001;
    star.scale.setScalar(Math.max(.01, crown) * (1 + crownPulse * .12));
    uniforms.uOpening.value = openingMotion ? elapsed : 0;
    uniforms.uReveal.value = reveal;
    uniforms.uEntrance.value = entrance;
    uniforms.uTheme.value = kind;
    const ribbonIn = (openingMotion ? smooth(3.10, 4.55, elapsed) : smooth(.49, .96, entrance)) * reveal * (1 - spread * .45);
    ribbon.visible = lace.visible = ribbonIn > .001;
    ribbon.rotation.z = spread * (.79 + Math.sin(ambient * .26) * .31);
    lace.rotation.z = -spread * (.71 + Math.cos(ambient * .27) * .25);
    ribbon.position.set(spread * .89, spread * -.32, spread * 1.6);
    lace.position.set(spread * -.74, spread * .47, spread * -1.7);
    pool.material.opacity = (.27 + .075 * Math.sin(ambient * 1.4)) * ringsOn;
    pool.scale.set(9.3 + Math.sin(ambient * .9) * .85, .45, 1);
    tintTree(activeTheme, ease * .42 + (reduce.matches ? .58 : 0));
    yaw += (targetYaw - yaw) * ease;
    pitch += (targetPitch - pitch) * ease;
    zoom += (targetZoom - zoom) * ease;
    if (auto && !reduce.matches && stage === 'tree' && !pointers.size && !entering) autoYaw += delta * .207 * (1 - spread);
    const opening = stage !== 'tree';
    const targetFrame = !opening && layout === 'code' ? (narrow ? .06 : .145) : 0;
    const frameEase = reduce.matches || !delta && !ambient ? 1 : 1 - Math.exp(-delta * 6.5);
    framing += (targetFrame - framing) * frameEase;
    const titleSpace = openingMotion ? .068 * smooth(1.18, 2.55, elapsed) * (1 - smooth(4.93, 6.05, elapsed)) : 0;
    layoutRise += (-titleSpace - layoutRise) * frameEase;
    const availableHeight = openingMotion ? .96 : .985;
    const size = openingMotion ? mix(.71, 1.015, smooth(.39, 2.63, elapsed)) : 1;
    layoutZoom += (size - layoutZoom) * frameEase;
    const sine = Math.sin(pitch);
    const cosine = Math.cos(pitch);
    const topBound = (TOP + 1.04) * cosine + Math.abs(sine) * .5;
    const bottomBound = (GROUND - .12) * cosine - Math.abs(sine) * 3.1;
    const horizontalFit = viewHeight * aspect * (.487 - Math.abs(framing)) / (opening ? 3.33 : 4.10);
    const safeHeight = Math.min(availableHeight, .988 - Math.abs(layoutRise) * 2);
    const verticalFit = viewHeight * safeHeight / (topBound - bottomBound);
    const fit = Math.min(horizontalFit, verticalFit);
    const cameraZoom = fit * Math.min(layoutZoom * zoom, 1.015);
    const shift = viewHeight * aspect * framing / cameraZoom;
    camera.left = -viewHeight * aspect / 2 - shift;
    camera.right = viewHeight * aspect / 2 - shift;
    camera.top = viewHeight / 2;
    camera.bottom = -camera.top;
    camera.zoom = cameraZoom;
    const focusHeight = ((topBound + bottomBound) / 2 - viewHeight * layoutRise / cameraZoom) / cosine;
    const introOrbit = openingMotion ? -.32 * (1 - smooth(.42, 5.88, elapsed)) + .32 * Math.sin(Math.PI * smooth(1.57, 5.89, elapsed)) : 0;
    const cameraPitch = pitch + (openingMotion ? .29 * (1 - smooth(.30, 2.55, elapsed)) : 0);
    camera.position.set(18 * Math.cos(cameraPitch) * Math.sin(introOrbit), 18 * Math.sin(cameraPitch) + focusHeight, 18 * Math.cos(cameraPitch) * Math.cos(introOrbit));
    camera.lookAt(0, focusHeight, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const halfHeight = viewHeight / cameraZoom / 2;
    const halfWidth = halfHeight * aspect;
    uniforms.uSpan.value.set(halfWidth * .97, halfHeight * .97);
    skyTrails(backdrop, ambient, spread);
    overture(openingMotion ? elapsed : 0, halfWidth);
    const gatherLight = openingMotion ? smooth(1.21, 1.63, elapsed) * (1 - smooth(1.68, 2.16, elapsed)) : 0;
    seedLight.visible = gatherLight > .001;
    seedLight.material.opacity = gatherLight * .87;
    seedLight.scale.setScalar(.59 + 1.38 * gatherLight);
    evergreen.rotation.y = yaw + autoYaw;
    star.position.set(spread * Math.sin(ambient * .27) * halfWidth * .29, mix(TOP + .36, halfHeight * .53, spread), spread * .8);
    if (photos.length) {
      evergreen.updateMatrixWorld();
      const smallCard = Math.min(.81, .81 * Math.sqrt(6 / photos.length));
      for (const [index, { sprite, anchor, level, angle }] of photos.entries()) {
        const presence = reveal * smooth(.63 + level * .09, .94, entrance);
        sprite.visible = presence > .015;
        if (!sprite.visible) continue;
        world.copy(anchor).applyMatrix4(evergreen.matrixWorld);
        const phase = index * 2.399963 + ambient * (.10 + .018 * (index % 4));
        const layer = index % 5;
        const radius = [.84, .70, .38, .56, .78][layer];
        const latitude = Math.sin(index * 2.638 + .55);
        const depth = Math.sin(phase + .82) * radius * 5.5;
        const spreadWidth = Math.min(halfWidth * .88, halfHeight * 1.32);
        floating.set(Math.cos(phase) * radius * spreadWidth,
          latitude * radius * halfHeight * .82 + Math.sin(phase * 1.7 + index) * .44,
          depth);
        sprite.position.copy(world).lerp(floating, spread);
        const spreadCard = Math.min(2.13, halfWidth * 1.2 / Math.sqrt(photos.length), halfHeight * .77 / Math.sqrt(photos.length));
        const cardSize = mix(smallCard, spreadCard * (1 + depth * .065), spread) * presence;
        const {width, height} = sprite.material.map.image;
        const longest = Math.max(width, height);
        sprite.scale.set(cardSize * width / longest, cardSize * height / longest, 1);
        sprite.material.rotation = angle + .06 * Math.sin(ambient * 1.6 + index);
        sprite.material.opacity = presence * mix(1, .81 + Math.max(0, depth) * .037, spread);
        sprite.renderOrder = spread > .4 ? 5 + depth * .3 : 6;
      }
    }
    floor.rotation.y = ambient * 0.13;
    const planetVisibility = Math.max(spread * .88, backdrop === 'trails' && stage === 'tree' ? .30 : 0);
    planet(ambient, spread, planetVisibility, Math.min(halfWidth * .38, halfHeight * (.65 + spread * .54)), .31);
    uniforms.uTime.value = ambient;
    const playing = isPlaying && !reduce.matches;
    const chorus = beat >= 24 && beat < 48 ? 1 : 0;
    uniforms.uBeat.value = beat;
    uniforms.uPlaying.value = playing ? 1 : 0;
    uniforms.uChorus.value = chorus;
    const pulse = playing ? Math.exp(-4.4 * (beat % 1)) : 0;
    const accent = playing ? Math.exp(-1.8 * (beat % 4)) : 0;
    uniforms.uAccent.value = accent;
    ribbon.material.opacity = (.58 + .24 * accent) * ribbonIn;
    lace.material.opacity = (.36 + .10 * pulse) * ribbonIn;
    halo.scale.setScalar(1.75 + .48 * pulse + .36 * accent + .19 * Math.sin(ambient * 1.7) + 1.86 * crownPulse);
    lens.material.opacity = .22 + .19 * pulse + .11 * Math.sin(ambient * 1.4) + .38 * crownPulse;
    star.rotation.y = 0.24 * Math.sin(evergreen.rotation.y);
    star.rotation.x = -pitch * 0.6;
    roses.update(delta, ambient);
    renderer.render(scene, camera);
    if (openingMotion && introTime < snowmenEnd) {
      renderer.autoClear = false;
      renderer.clearDepth();
      snowmenIntro(renderer, aspect, introTime);
      renderer.autoClear = true;
    }
    if (stage === 'opening' && !reduce.matches) fireworks.paint(elapsed, framing);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
})();
