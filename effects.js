window.winterEffects = (() => {
  const FULL_TURN = Math.PI * 2;

  function texture(size, paint) {
    const surface = document.createElement('canvas');
    surface.width = surface.height = size;
    paint(surface.getContext('2d'), size);
    return new THREE.CanvasTexture(surface);
  }

  function lightMap() {
    return texture(128, (ctx, size) => {
      const center = size / 2;
      const fade = ctx.createRadialGradient(center, center, 0, center, center, center);
      fade.addColorStop(0, 'rgba(255,255,255,1)');
      fade.addColorStop(.1, 'rgba(255,255,255,.69)');
      fade.addColorStop(.38, 'rgba(255,255,255,.16)');
      fade.addColorStop(.7, 'rgba(255,255,255,.035)');
      fade.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, size, size);
    });
  }

  function glow(map, color, opacity) {
    return new THREE.Sprite(new THREE.SpriteMaterial({ map, color, opacity, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false }));
  }

  function floralMap(petalOnly) {
    return texture(128, (ctx, size) => {
      ctx.translate(size / 2, size / 2);
      if (petalOnly) {
        const fill = ctx.createLinearGradient(0, -42, 0, 38);
        fill.addColorStop(0, '#ffdaee');
        fill.addColorStop(.33, '#f89ac1');
        fill.addColorStop(1, '#b92962');
        ctx.beginPath();
        ctx.moveTo(3, 41);
        ctx.bezierCurveTo(-59, 4, -41, -34, -13, -41);
        ctx.bezierCurveTo(12, -32, 22, -52, 36, -23);
        ctx.bezierCurveTo(47, 1, 26, 33, 3, 41);
        ctx.fillStyle = fill;
        ctx.fill();
        return;
      }
      ctx.shadowColor = '#f1488a';
      ctx.shadowBlur = 7;
      for (const [ring, count] of [[1, 7], [.74, 6], [.52, 5], [.31, 4]]) {
        for (let i = 0; i < count; i += 1) {
          ctx.save();
          ctx.rotate(FULL_TURN * (i / count + ring * .22));
          ctx.scale(ring, ring);
          const fill = ctx.createLinearGradient(0, -54, 4, 5);
          fill.addColorStop(0, '#ffd4e6');
          fill.addColorStop(.27, i % 2 ? '#f27fab' : '#f994b8');
          fill.addColorStop(.76, '#c44c7d');
          fill.addColorStop(1, '#8e214d');
          ctx.beginPath();
          ctx.moveTo(2, 9);
          ctx.bezierCurveTo(-34, -2, -36, -41, -12, -50);
          ctx.bezierCurveTo(5, -59, 21, -46, 32, -38);
          ctx.bezierCurveTo(36, -18, 26, 7, 2, 9);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.restore();
        }
      }
    });
  }

  function makeRoses(scene, random, smallScreen) {
    const roseMap = floralMap(false);
    const petalMap = floralMap(true);
    const particles = [];
    let cursor = 0;
    const capacity = smallScreen ? 33 : 57;
    for (let i = 0; i < capacity; i += 1) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: petalMap, depthTest: true, depthWrite: false,
        transparent: true, opacity: 0 }));
      sprite.visible = false;
      scene.add(sprite);
      particles.push({ sprite, life: 0, ttl: 1 });
    }

    function burst(rotation, amount, top, ground) {
      for (let i = 0; i < amount; i += 1) {
        const particle = particles[cursor];
        cursor = (cursor + 1) % capacity;
        const level = .12 + random() * .68;
        const phase = rotation + (i % 4) * FULL_TURN / 4 + .35 + (random() - .5) * .85;
        const radius = .57 + random() * (1.42 - level);
        const bloom = i < 4 || i % 5 === 0;
        const sprite = particle.sprite;
        sprite.position.set(Math.cos(phase) * radius, ground + (top - ground) * level, Math.sin(phase) * radius);
        sprite.material.map = bloom ? roseMap : petalMap;
        sprite.material.rotation = random() * FULL_TURN;
        sprite.material.opacity = .12;
        sprite.visible = true;
        particle.life = 0;
        particle.ttl = 2.1 + random() * 1.65;
        particle.angle = phase;
        particle.radius = radius;
        particle.speed = .68 + random() * .77;
        particle.orbit = .39 + random() * .86;
        particle.vy = .62 + random() * 1.94;
        particle.turn = (random() - .5) * 3.2;
        particle.size = bloom ? .38 + random() * .30 : .12 + random() * .19;
        particle.bloom = bloom;
      }
    }

    function update(delta, time) {
      for (const particle of particles) {
        const { sprite } = particle;
        if (!sprite.visible) continue;
        particle.life += delta;
        if (particle.life >= particle.ttl) {
          sprite.visible = false;
          continue;
        }
        const phase = particle.life / particle.ttl;
        particle.vy -= delta * 1.36;
        particle.radius += delta * particle.speed;
        particle.angle += delta * particle.orbit / Math.max(.55, particle.radius);
        sprite.position.x = Math.cos(particle.angle) * particle.radius;
        sprite.position.y += delta * particle.vy;
        sprite.position.z = Math.sin(particle.angle) * particle.radius;
        sprite.material.rotation += delta * particle.turn;
        const near = .70 + .30 * Math.max(0, Math.sin(particle.angle));
        sprite.material.opacity = near * Math.min(1, phase * 11) * Math.min(1, (1 - phase) * 2.65);
        const turn = particle.bloom ? .9 : .48 + .52 * Math.abs(Math.cos(time * 3 + particle.turn));
        sprite.scale.set(particle.size * turn, particle.size, 1);
      }
    }

    function clear() {
      for (const particle of particles) particle.sprite.visible = false;
    }

    return { burst, update, clear };
  }

  function makeFireworks(canvas) {
    const context = canvas.getContext('2d');
    const palettes = [['193,210,255', '247,249,255'], ['228,167,236', '252,229,255'], ['154,214,255', '237,248,255']];
    const layout = [
      { x: -.32, y: .35, at: 4.11, hue: 0, size: 1.12 }, { x: .31, y: .36, at: 4.32, hue: 1, size: 1.02 },
      { x: -.24, y: .22, at: 4.67, hue: 2, size: .72 }, { x: .35, y: .49, at: 4.90, hue: 0, size: .91 },
      { x: -.35, y: .53, at: 5.05, hue: 1, size: .73 }, { x: .25, y: .25, at: 5.19, hue: 2, size: .70 },
    ];
    const fireworks = layout.map(burst => ({ ...burst, sparks: Array.from({ length: 104 }, (_, i) => {
      const angle = i * 2.399963;
      const layer = i % 3;
      const speed = (.46 + .24 * layer + (i * .754877 % 1) * .15) * burst.size;
      return { dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, glint: i % 5 === 0, layer };
    }) }));
    let width = 0;
    let height = 0;

    function resize(w, h, ratio) {
      width = w;
      height = h;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    function paint(time, frame) {
      context.clearRect(0, 0, width, height);
      const span = Math.min(width * .42, height * .31);
      const middle = width * (.5 + frame * (width < 630 ? .53 : .66));
      const spread = width < 630 ? .80 : .94;
      context.globalCompositeOperation = 'lighter';
      for (const burst of fireworks) {
        const age = time - burst.at;
        if (age < 0 || age > 1.7) continue;
        const x = Math.max(span * .64, Math.min(width - span * .64, middle + burst.x * width * spread));
        const y = burst.y * height;
        const [color, light] = palettes[burst.hue];
        const distance = (1 - Math.exp(-2.8 * age)) * span;
        const tail = (1 - Math.exp(-2.8 * Math.max(0, age - .19))) * span;
        const sway = age * age * span * .115;
        const fade = Math.max(0, 1 - age / 1.7) ** 1.45 * (1 - Math.max(0, (time - 5.83) / .32));
        if (age < .37) {
          const glowRadius = span * (.32 + age * 1.5) + 1;
          const aura = context.createRadialGradient(x, y, 0, x, y, glowRadius);
          aura.addColorStop(0, `rgba(${light},${.78 * (1 - age / .37)})`);
          aura.addColorStop(.3, `rgba(${color},${.24 * (1 - age / .37)})`);
          aura.addColorStop(1, `rgba(${color},0)`);
          context.fillStyle = aura;
          context.fillRect(x - glowRadius, y - glowRadius, glowRadius * 2, glowRadius * 2);
        }
        for (const spark of burst.sparks) {
          const px = x + spark.dx * distance;
          const py = y + spark.dy * distance + sway;
          context.beginPath();
          context.moveTo(x + spark.dx * tail, y + spark.dy * tail + sway * .79);
          context.lineTo(px, py);
          context.strokeStyle = `rgba(${color},${fade * (.39 + spark.layer * .16)})`;
          context.lineWidth = spark.glint ? 2.24 : 1.34;
          context.stroke();
          const glint = spark.glint ? .55 + .45 * Math.cos(age * 31 + spark.dx * 19) : .65;
          context.fillStyle = `rgba(${light},${fade * glint})`;
          const size = spark.glint ? 3.25 : 1.85;
          context.beginPath();
          context.arc(px, py, size / 2, 0, FULL_TURN);
          context.fill();
        }
      }
      context.globalCompositeOperation = 'source-over';
    }

    return { paint, resize };
  }

  function makeThemeMotes(scene, random, smallScreen) {
    const count = smallScreen ? 94 : 166;
    const seeds = Array.from({ length: count }, () => [random(), random(), random(), random()]);
    const positions = new Float32Array(count * 3);
    const energy = new Float32Array(count * 2);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('aEnergy', new THREE.BufferAttribute(energy, 2).setUsage(THREE.DynamicDrawUsage));
    const tint = new THREE.Color();
    const material = new THREE.ShaderMaterial({
      uniforms: { tint: { value: tint }, ratio: { value: Math.min(devicePixelRatio || 1, smallScreen ? 1.55 : 1.8) } },
      vertexShader: `
        attribute vec2 aEnergy;
        uniform float ratio;
        varying float vLight;
        void main() {
          vLight = aEnergy.y;
          gl_PointSize = max(1.0, aEnergy.x * ratio);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 tint;
        varying float vLight;
        void main() {
          float r = length(gl_PointCoord - .5) * 2.0;
          float flare = exp(-4.6 * r * r) * (1.0 - smoothstep(.7, 1.0, r));
          gl_FragColor = vec4(mix(tint, vec3(1.0), flare * .58), flare * vLight);
        }
      `,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);
    let previousTint;
    const unit = value => value - Math.floor(value);

    function update(theme, time, entrance, visible, color) {
      points.visible = visible;
      if (!visible) return;
      if (color !== previousTint) {
        previousTint = color;
        tint.setHex(color);
      }
      for (let i = 0; i < count; i += 1) {
        const [a, b, c, d] = seeds[i];
        let spin = a * FULL_TURN;
        let radius, y, opacity;
        const wave = unit(time * (.11 + c * .07) + b);
        const incoming = (1 - entrance) ** 2;
        if (theme === 0) {
          const level = entrance < 1 ? Math.min(1, entrance * 1.24 + b * .22) : wave;
          radius = (.60 + c * .39) * (3.1 - 2.78 * level);
          y = -3.5 + level * 6.75;
          spin += time * .28;
          opacity = .18 + .56 * Math.sin(level * Math.PI) * d;
        } else if (theme === 1) {
          const petal = .63 + .37 * Math.cos(spin * 5);
          radius = (.73 + petal * 2.8 + c * .66) * (.44 + .82 * wave);
          y = -1.95 + Math.sin(wave * Math.PI) * (1.83 + d * 3.1) - .55 * wave;
          spin += .34 * wave + time * .075;
          opacity = Math.sin(wave * Math.PI) * (.22 + d * .55);
        } else if (theme === 2) {
          const level = entrance < 1 ? Math.min(1, entrance * 1.11 + b * .18) : wave;
          radius = .38 + c * (.82 + 2.3 * level);
          y = 3.76 - level * 7.25;
          opacity = Math.sin(level * Math.PI) * (.22 + .78 * d);
        } else if (theme === 3) {
          const strand = i % 2 ? 1 : -1;
          const level = entrance < 1 ? Math.min(1, b * .26 + entrance * 1.04) : b;
          spin = level * FULL_TURN * (strand > 0 ? 2.13 : -1.8) + time * strand * .83 + a * .34;
          radius = (3.28 - 2.78 * level + c * .20) * (1 + incoming * .35);
          y = -3.18 + level * 6.63;
          opacity = (.18 + b * .3) * (.62 + .38 * Math.sin(time * 1.9 + a * 12));
        } else {
          const tilt = .44 + .21 * Math.sin(time * .5 + c * 6);
          const phase = time * (.24 + d * .16) + b * FULL_TURN;
          radius = 2.48 + c * 1.22 + incoming * 2.34;
          spin += phase;
          y = -1.32 + (a - .5) * 4.28 + Math.sin(spin) * tilt * radius;
          opacity = .36 * (.55 + .45 * Math.cos(time * (1.5 + b * 2.7) + a * 39));
        }
        positions[i * 3] = Math.cos(spin) * radius;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = Math.sin(spin) * radius;
        energy[i * 2] = 1.45 + 4.5 * d ** 2 + incoming * 2;
        energy[i * 2 + 1] = opacity;
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.aEnergy.needsUpdate = true;
    }

    return { update };
  }

  return { lightMap, glow, makeRoses, makeFireworks, makeThemeMotes };
})();
