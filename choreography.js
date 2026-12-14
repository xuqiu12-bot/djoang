window.winterChoreography = (() => {
  const paths = `
    const float TAU = 6.283185307;

    vec3 overtureSpiral(float h, float lane, float phase, float settle) {
      float twist = (lane < 3. ? 1. : -1.) * (1.42 + .16 * mod(lane, 3.));
      float angle = TAU * (h * twist + lane / 6.) - phase * (1.7 - settle * .92);
      float base = mix(3.76, 2.92, settle);
      float radius = base * pow(1. - h, .79) * (1. + .087 * sin(h * 17. - lane));
      float y = mix(-3.48, 3.72, h) + .16 * sin(3.14 * h) * sin(angle + lane);
      return vec3(cos(angle) * radius, y, sin(angle) * radius);
    }

    vec3 entrancePath(float kind, float lane, float u, float time) {
      float a = u * TAU;
      if (kind < .5) {
        float arm = lane * TAU / 6.0;
        float arc = a + arm + time * .9;
        float r = 1.93 + .85 * sin(a + time * 2.3);
        return vec3(cos(arc) * r, 2.58 * sin(a + arm) + lane * .15 - .38, sin(arc) * r * .68);
      }
      if (kind < 1.5) {
        float petal = lane * TAU / 6.0 + time * .31;
        float radius = 2.85 * pow(max(0., sin(u * 3.14159)), .68);
        float angle = petal + .43 * sin(a);
        return vec3(cos(angle) * radius, .28 + sin(angle) * radius, sin(a) * .83 + cos(petal) * radius * .31);
      }
      if (kind < 2.5) {
        float frame = mod(lane, 3.);
        float width = 2.55 - frame * .43;
        float h = clamp(u, 0., 1.);
        float x = width * (2. * h - 1.);
        float y = -2.26 + (4.92 - frame * .46) * pow(max(0., sin(h * 3.14159)), .70);
        float z = (1. - frame) * .73 + .28 * sin(h * TAU);
        if (lane > 2.5) {
          float segment = floor(h * 6.);
          float q = fract(h * 6.);
          float panel = segment - 2.5;
          float fork = (mod(segment, 2.) < .5 ? 1. : -1.);
          x = .65 * panel + fork * q * (.32 + frame * .05);
          y = -2.26 + q * (3.15 - abs(panel) * .53) + frame * .14;
        }
        float tilt = .17 * sin(time * 1.32) + (frame - 1.) * .11;
        return vec3(x * cos(tilt) - z * sin(tilt), y, x * sin(tilt) + z * cos(tilt));
      }
      if (kind < 3.5) {
        float turn = a + lane * TAU / 3.0 + time * .82;
        float ring = 2.88 - .54 * mod(lane, 3.0);
        float tilt = .64 + .23 * mod(lane, 3.0);
        return vec3(cos(turn) * ring, .24 + sin(turn) * ring * sin(tilt), sin(turn) * ring * cos(tilt) * (mod(lane, 2.0) * 2.0 - 1.0));
      }
      if (kind < 4.5) {
        float phase = a + lane * TAU / 6.0 - time * 1.38;
        float r = .17 + u * 3.68;
        return vec3(cos(phase) * r, .42 + sin(phase) * r * .54 + sin(a) * .67, sin(phase) * r * .84);
      }
      return overtureSpiral(u, lane, time, smoothstep(.9, 3.3, time));
    }
  `;

  function makePrelude(scene, random, smallScreen) {
    const count = smallScreen ? 2700 : 4700;
    const samples = [];
    const origin = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) samples.push(random(), i % 6, random(), random());
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(origin, 3));
    geometry.setAttribute('sampleData', new THREE.Float32BufferAttribute(samples, 4));
    const colors = [0xa9f8de, 0xffc1e3, 0xb6dfff, 0xe2dbff, 0xbda0ff];
    const uniforms = {
      uPhase: { value: 0 }, uKind: { value: 0 }, uWorldTime: { value: 0 },
      uColor: { value: new THREE.Color() }, uPixels: { value: Math.min(devicePixelRatio || 1, smallScreen ? 1.25 : 1.5) },
    };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `
        ${paths}
        attribute vec4 sampleData;
        uniform float uPhase, uKind, uWorldTime, uPixels;
        varying float vLight, vWhite;

        void main() {
          float kind = uKind;
          float phase = uPhase;
          float part = sampleData.x;
          float lane = sampleData.y;
          float seed = sampleData.z;
          float detail = sampleData.w;
          float tail = exp(-8.0 * part);
          float tracing = smoothstep(0., .21, phase) * (1. - smoothstep(.72, .99, phase));
          float stream = fract(phase * 1.35 + lane * .142);
          float param = part;
          float spread = .025 + detail * detail * .112;
          float transfer = smoothstep(.48 + seed * .11, .97, phase);
          if (kind > 1.5 && kind < 2.5) {
            float leftAndRight = 1. - 2. * abs(part - .5);
            float arrival = leftAndRight * .35 + mod(lane, 3.) * .047;
            float rim = exp(-14. * abs(leftAndRight - fract(phase * 2.35 - lane * .039)));
            tracing *= smoothstep(arrival, arrival + .12, phase) * (lane < 2.5 ? .85 + rim * .70 : .30 + .70 * rim);
            spread *= .54;
            transfer = smoothstep(.60 + mod(lane, 3.) * .017, .99, phase);
          } else {
            tracing *= .49 + .51 * pow(.5 + .5 * cos(TAU * (part - stream)), 5.);
            tracing *= smoothstep(part * .30, part * .30 + .17, phase);
          }
          if (kind > .5 && kind < 1.5) spread *= 1.8;
          vec3 point = entrancePath(kind, lane, param, uWorldTime);
          vec3 narrow = vec3(sin(seed * 91.), cos(seed * 172.), sin(seed * 233.));
          point += narrow * spread;
          if (kind > 1.5 && kind < 2.5) {
            float shift = (lane < 3. ? 1. : -1.) * transfer * .88;
            float pulse = sin(transfer * 3.14159);
            point.xz = mat2(cos(shift), -sin(shift), sin(shift), cos(shift)) * point.xz;
            point.y += pulse * (.65 + mod(lane, 3.) * .26);
          }
          float roll = transfer * .48 * (mod(lane, 2.) * 2. - 1.);
          point.xy = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * point.xy;
          point = mix(point, vec3(0., .10, 0.), transfer * .72);
          vWhite = max(tail * .85, pow(detail, 6.));
          vLight = tracing * (.38 + .85 * seed);
          gl_PointSize = uPixels * (1.65 + 2.5 * tail + 4.0 * pow(detail, 7.));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vLight, vWhite;
        void main() {
          float radius = length(gl_PointCoord - .5) * 2.;
          float intensity = exp(-4.4 * radius * radius) * (1. - smoothstep(.5, 1., radius));
          gl_FragColor = vec4(mix(uColor, vec3(.94, .99, 1.), vWhite), intensity * vLight);
        }
      `,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false,
    });
    const particles = new THREE.Points(geometry, material);
    particles.frustumCulled = false;
    particles.visible = false;
    scene.add(particles);
    let lastKind = -1;
    return (kind, phase, time) => {
      particles.visible = phase > 0 && phase < 1;
      if (!particles.visible) return;
      uniforms.uPhase.value = phase;
      uniforms.uWorldTime.value = time;
      if (lastKind !== kind) {
        lastKind = kind;
        uniforms.uKind.value = kind;
        uniforms.uColor.value.setHex(colors[kind]).convertLinearToSRGB();
      }
    };
  }

  function populateStar(buffer, add, random, smallScreen) {
    const count = smallScreen ? 780 : 1500;
    for (let i = 0; i < count; i += 1) {
      const arm = i % 12;
      const spin = arm < 8 ? (Math.floor(arm / 2) * Math.PI / 2 + (arm % 2) * Math.PI / 2) : (arm - 8) * Math.PI / 2 + Math.PI / 4;
      const diagonal = arm >= 8;
      const extent = diagonal ? .29 : .77;
      const along = Math.pow(random(), 1.38);
      const width = (.007 + .105 * Math.pow(1 - along, 1.75));
      const axisX = Math.cos(spin);
      const axisY = Math.sin(spin);
      const lateral = (random() - .5) * width * 2;
      const x = axisX * extent * along - axisY * lateral;
      const y = (axisY * extent * along + axisX * lateral) * 1.16;
      const z = (random() - .5) * width * (diagonal ? 1.3 : 2.1) + (arm % 2 ? .05 : -.05) * along;
      add(buffer, Math.atan2(z, x), Math.hypot(x, z), y, .22 + random() * .61,
        .74 + random() ** 3 * 1.7, along);
    }
    for (let i = 0; i < count * .23; i += 1) {
      const a = random() * Math.PI * 2;
      const r = .28 + random() ** .65 * .58;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * .61;
      const z = Math.sin(a * 2 + random() * .42) * r * .39;
      add(buffer, Math.atan2(z, x), Math.hypot(x, z), y, .07 + random() * .27, .71 + random() * 1.12, r);
    }
  }

  function makeSkyTrails(scene) {
    const geometry = new THREE.BufferGeometry();
    const count = 3800;
    const data = [];
    for (let i = 0; i < count; i += 1) {
      data.push((i * .6180339887) % 1, i % 19, (i * .4142135624) % 1, (i * .7548776662) % 1);
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('sampleData', new THREE.Float32BufferAttribute(data, 4));
    const uniforms = { time: {value: 0}, spread: {value: 0}, kind: {value: 0},
      color: {value: new THREE.Color()}, ratio: {value: Math.min(devicePixelRatio || 1, 1.5)} };
    const material = new THREE.ShaderMaterial({ uniforms, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec4 sampleData;
        uniform float time, spread, kind, ratio;
        varying float light, hue;
        void main() {
          float u = sampleData.x, row = sampleData.y, seed = sampleData.z, grain = sampleData.w;
          float r = .42 + row * .057;
          float spin = 6.2831853 * u;
          float winding = spin + row*.24 + time*.08;
          vec2 ellipse = vec2(cos(winding)*r, sin(winding)*r*.66);
          ellipse += vec2(.11*sin(winding*3.+row),.10*cos(winding*2.+row*.41));
          vec2 point = vec2(ellipse.x + .20*ellipse.y, ellipse.y + .09*ellipse.x);
          float trail = pow(.5+.5*cos(spin + row*.31 - time*.37), 9.);
          float luminous = (.064 + .35*trail)*(.32 + seed*.68);
          if (kind > .5 && kind < 1.5) {
            point = vec2((u-.5)*2.2, .46 + sin(u*5.+time*.16+row*.09)*.26 + (row-9.)*.034);
            luminous *= sin(u*3.14159)*(.64+.36*cos(row*.55));
          } else if (kind > 1.5 && kind < 2.5) {
            point = vec2(seed*2.-1., -.53+(row-9.)*.039 + sin(spin+time*.20)*.19);
            luminous *= .84;
          } else if (kind > 2.5 && kind < 3.5) {
            point = vec2((u-.5)*2.1, -.15 + cos(u*3.9+row*.19+time*.17)*.36 + (row-9.)*.032);
            luminous *= .60;
          } else if (kind > 3.5) {
            point = vec2(ellipse.x*.9 + .12, ellipse.y*.72+.27) + (seed-.5)*vec2(.3,.24);
            luminous *= 1.1;
          }
          float fan = spread * (.46 + .50 * grain);
          point = mix(point, ellipse * (1.0 + fan * .62), spread);
          light = luminous*(1. + spread*1.75);
          hue = grain*.60;
          gl_PointSize = ratio*(1.12 + grain*1.55);
          gl_Position = vec4(point, .92, 1.);
        }
      `,
      fragmentShader: `
        uniform vec3 color;
        varying float light, hue;
        void main() {
          float d = length(gl_PointCoord-.5)*2.;
          float a = exp(-4.7*d*d)*(1.-smoothstep(.7,1.,d));
          gl_FragColor = vec4(mix(color,vec3(.80,.91,1.),hue), a*light);
        }
      ` });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = -2;
    scene.add(points);
    const themes = { trails: [0, 0x649cf1], aurora: [1, 0x56d5b8], ember: [2, 0xf0a46b], moon: [3, 0x9bbcda], nebula: [4, 0xb299eb] };
    let current;
    return (name, time, spread) => {
      if (name !== current) {
        current = name;
        const [id, color] = themes[name];
        uniforms.kind.value = id;
        uniforms.color.value.setHex(color).convertLinearToSRGB();
      }
      uniforms.time.value = time;
      uniforms.spread.value = spread;
    };
  }

  function makeTreeOverture(scene, smallScreen) {
    const count = smallScreen ? 3600 : 7200;
    const samples = new Float32Array(count * 4);
    for (let i = 0; i < count; i += 1) {
      samples.set([i * .618034 % 1, i % 12, i * .414214 % 1, i * .754878 % 1], i * 4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('sampleData', new THREE.BufferAttribute(samples, 4));
    const uniforms = { phase: {value: 0}, fieldWidth: {value: 8}, pixelRatio: {value: Math.min(devicePixelRatio || 1, 1.5)} };
    const material = new THREE.ShaderMaterial({uniforms, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        ${paths}
        attribute vec4 sampleData;
        uniform float phase, pixelRatio, fieldWidth;
        varying float brightness, core;
        varying vec3 color;
        void main() {
          float u = sampleData.x, lane = sampleData.y, seed = sampleData.z, grain = sampleData.w;
          float accent = pow(grain, 9.);
          vec3 point;
          if (lane < 6.) {
            float lift = smoothstep(1.70 + lane * .047, 3.65 + lane * .055, phase);
            float settle = smoothstep(1.85, 3.85, phase);
            float front = exp(-24. * abs(u - lift));
            float wave = pow(.5 + .5 * cos(u * 37. - phase * 7. + lane), 6.);
            float filament = (seed - .5) * (.07 + .13 * grain);
            point = overtureSpiral(u, lane, phase, settle);
            point += vec3(cos(seed * 61.), sin(seed * 97.), cos(seed * 73.)) * filament;
            color = lane < 2. ? vec3(.27,.81,1.) : lane < 4. ? vec3(.70,.48,1.) : vec3(.44,1.,.83);
            core = max(front, accent);
            float unveiled = smoothstep(-.015, .065, lift - u) * smoothstep(1.68, 1.99, phase);
            brightness = unveiled * (1. - smoothstep(3.53, 5.28, phase)) * (.32 + .90 * front + .48 * wave) * (.29 + grain * 1.24);
            gl_PointSize = pixelRatio * (1.56 + 3.6 * front + 4.1 * accent);
          } else {
            float gather = smoothstep(.45 + .19 * seed, 1.54 + .21 * grain, phase);
            float wake = exp(-28. * abs(gather - .59));
            float depth = (lane - 8.5) * 1.55 + (seed - .5) * (.22 + grain * 1.25);
            float x = (u - .5) * fieldWidth * 2.36;
            float ridge = sin(u * 7.3 + lane * .79 - phase * 1.5);
            float y = -.28 + (lane - 8.5) * .94 + ridge * 1.48 + (seed - .5) * (.21 + grain * 1.02);
            float turn = gather * (1.25 + seed * .88);
            vec2 bend = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * vec2(x, depth);
            point = vec3(bend.x, -3.46 + y * (1. - gather) + 2.28 * (1. - gather), bend.y) * vec3(1. - gather, 1., 1. - gather);
            point += vec3(cos(seed * 81.), sin(seed * 73.), cos(seed * 57.)) * .12 * gather;
            color = mix(vec3(.27,.64,1.), vec3(.69,.49,1.), sin(lane * .91) * .5 + .5);
            core = max(accent, gather * .81);
            brightness = smoothstep(0., .25, phase) * (1. - smoothstep(1.56, 1.94, phase)) *
              (.19 + .94 * grain + .68 * wake) * (.80 + .21 * ridge);
            brightness *= 1. - smoothstep(.75, 1., gather) * .96;
            gl_PointSize = pixelRatio * (1.86 + grain * 1.79 + accent * 5.6);
          }
          gl_Position = projectionMatrix * modelViewMatrix * vec4(point,1.);
        }
      `,
      fragmentShader: `
        varying float brightness, core;
        varying vec3 color;
        void main() {
          float radius = length(gl_PointCoord - .5) * 2.;
          float shape = exp(-4.2 * radius * radius) * (1. - smoothstep(.65, 1., radius));
          gl_FragColor = vec4(mix(color, vec3(.92,.98,1.), core * .81), brightness * shape);
        }
      `,
    });
    const light = new THREE.Points(geometry, material);
    light.frustumCulled = false;
    light.visible = false;
    scene.add(light);
    return (elapsed, halfWidth) => {
      light.visible = elapsed > 0 && elapsed < 5.30;
      uniforms.phase.value = elapsed;
      uniforms.fieldWidth.value = halfWidth;
    };
  }

  function makePlanet(scene, random, handheld) {
    const samples = [];
    const count = handheld ? 4100 : 6500;
    for (let i = 0; i < count; i += 1) samples.push(random(), random(), random(), i < count * .48 ? -1 : i % 6);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('sampleData', new THREE.Float32BufferAttribute(samples, 4));
    const uniforms = { t: {value: 0}, expansion: {value: 0}, alpha: {value: 0}, pixel: {value: Math.min(devicePixelRatio || 1, 1.5)} };
    const material = new THREE.ShaderMaterial({ uniforms, transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec4 sampleData;
        uniform float t, expansion, alpha, pixel;
        varying float light, cold;
        void main() {
          float seed=sampleData.x, coord=sampleData.y, grain=sampleData.z, lane=sampleData.w;
          float speed=.22 + .034*max(lane,0.);
          float a=6.2831853*seed + t*speed;
          vec3 p;
          if(lane<0.) {
            float y=2.*coord-1.;
            float r=sqrt(max(0.,1.-y*y));
            p=vec3(cos(a)*r,y,sin(a)*r) * (.69 + .30*pow(grain,.26));
            float layers=.50 + .50*sin(seed*37. + y*14. + .7*sin(a*3.));
            light=(.088+grain*.31+layers*.23)*(.64+.36*p.z);
            cold=.47 + .52*layers;
          } else {
            float radius=(1.22+lane*.23)*(1.+expansion*.13)+(coord-.5)*(.027+lane*.016);
            float tilt=.35+lane*.28;
            vec3 band=vec3(cos(a)*radius,sin(a)*radius*cos(tilt),sin(a)*radius*sin(tilt));
            float yaw=lane*.74+t*.067;
            p=vec3(cos(yaw)*band.x-sin(yaw)*band.z,band.y,sin(yaw)*band.x+cos(yaw)*band.z);
            float head=pow(.5+.5*cos(a*2.+lane*.70-t*.90),7.);
            light=(.093+.35*head)*(.39+.61*grain);
            cold=.29+.54*head;
          }
          light*=alpha;
          gl_PointSize=pixel*(1.08+pow(grain,5.)*2.85+max(p.z,0.)*.22);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }
      `,
      fragmentShader: `
        varying float light, cold;
        void main() {
          float d=length(gl_PointCoord-.5)*2.;
          float glow=exp(-4.25*d*d)*(1.-smoothstep(.67,1.,d));
          gl_FragColor=vec4(mix(vec3(.24,.47,1.),vec3(.86,.97,1.),cold),glow*light);
        }
      ` });
    const planet = new THREE.Points(geometry, material);
    planet.frustumCulled = false;
    planet.renderOrder = -1;
    scene.add(planet);
    return (time, spread, visible, scale, lift) => {
      planet.visible = visible > .008;
      uniforms.t.value = time;
      uniforms.expansion.value = spread;
      uniforms.alpha.value = visible;
      planet.position.set(0, lift, -1.1);
      planet.scale.setScalar(scale);
    };
  }

  return { paths, makePrelude, populateStar, makeSkyTrails, makeTreeOverture, makePlanet };
})();
