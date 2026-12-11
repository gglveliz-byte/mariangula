/**
 * Mariangula · world.js
 * Construye el valle andino del Acto I: patio de Doña Carmen, calle empedrada,
 * plazoleta, capilla, puesto de dulces, el viejo carro azul y el camino al cementerio.
 * Three.js r128 · sin módulos ES · texturas y modelos locales.
 */
(function () {
  'use strict';

  const T = THREE;
  const gltfLoader = new T.GLTFLoader();
  const imageCache = new Map();

  // -------------------------------------------------------------------------
  // Utilidades
  // -------------------------------------------------------------------------
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function seeded(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function loadGLTF(url) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(url, resolve, undefined, reject);
    });
  }

  function loadImage(url) {
    if (imageCache.has(url)) return imageCache.get(url);
    const p = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
    imageCache.set(url, p);
    return p;
  }

  function canvasTexture(canvas, repeatX, repeatY) {
    const tex = new T.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(repeatX || 1, repeatY || 1);
    tex.anisotropy = 4;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function addNoise(ctx, w, h, count, palette, rmin, rmax, alpha) {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = rmin + Math.random() * (rmax - rmin);
      ctx.globalAlpha = alpha * (0.35 + Math.random() * 0.65);
      ctx.fillStyle = palette[(Math.random() * palette.length) | 0];
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function makeCobbleTexture() {
    const size = 1024;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const rand = seeded(9127);

    ctx.fillStyle = '#5f554a';
    ctx.fillRect(0, 0, size, size);
    addNoise(ctx, size, size, 4200, ['#584e44', '#6b6053', '#75695c'], 1, 3, 0.25);

    const palette = ['#8a7f71', '#918577', '#82776a', '#998d7e', '#7b7165', '#8f8273', '#857a6d'];
    let y = -34;
    while (y < size) {
      const rowH = 38 + rand() * 16;
      let x = -40 - rand() * 55;
      while (x < size) {
        const w = 38 + rand() * 54;
        const x0 = x + 1.8, x1 = x + w - 1.8;
        const y0 = y + 1.8, y1 = y + rowH - 1.8;
        const bevel = 3 + rand() * 3;
        const jx = (rand() - 0.5) * 3;
        const jy = (rand() - 0.5) * 2;
        ctx.beginPath();
        ctx.moveTo(x0 + bevel, y0 + jy);
        ctx.lineTo(x1 - bevel, y0 + jy);
        ctx.lineTo(x1 + jx, y0 + bevel);
        ctx.lineTo(x1 + jx, y1 - bevel);
        ctx.lineTo(x1 - bevel, y1);
        ctx.lineTo(x0 + bevel, y1);
        ctx.lineTo(x0, y1 - bevel);
        ctx.lineTo(x0, y0 + bevel);
        ctx.closePath();
        ctx.fillStyle = palette[(rand() * palette.length) | 0];
        ctx.fill();

        // cara y textura interna
        ctx.save();
        ctx.clip();
        ctx.globalAlpha = 0.14;
        for (let s = 0; s < 8; s++) {
          ctx.fillStyle = rand() > 0.5 ? '#d7c6ac' : '#4f463c';
          ctx.beginPath();
          ctx.arc(x0 + rand() * (x1 - x0), y0 + rand() * rowH, 0.6 + rand() * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        const grd = ctx.createLinearGradient(x0, y0, x1, y1);
        grd.addColorStop(0, 'rgba(240,224,200,0.035)');
        grd.addColorStop(0.55, 'rgba(240,224,200,0)');
        grd.addColorStop(1, 'rgba(32,27,23,0.08)');
        ctx.fillStyle = grd;
        ctx.fillRect(x0, y0, x1 - x0, rowH);
        ctx.restore();

        // borde apenas marcado: la junta es fina
        ctx.strokeStyle = 'rgba(48,42,36,0.26)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        x += w;
      }
      y += rowH;
    }

    // grietas capilares y desgaste
    for (let i = 0; i < 26; i++) {
      const x = rand() * size, yy = rand() * size;
      ctx.strokeStyle = 'rgba(36,30,26,0.18)';
      ctx.lineWidth = 0.7 + rand() * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      let px = x, py = yy;
      for (let k = 0; k < 3; k++) {
        px += (rand() - 0.5) * 30;
        py += (rand() - 0.5) * 30;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    // manchas de tierra y musgo
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = i % 4 === 0 ? 'rgba(75,82,54,0.08)' : 'rgba(83,68,52,' + (0.03 + rand() * 0.08) + ')';
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 30 + rand() * 110, 18 + rand() * 60, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    addNoise(ctx, size, size, 1100, ['#6f6656', '#7c715d', '#5f574c'], 0.8, 2, 0.12);
    ctx.fillStyle = 'rgba(93, 76, 58, 0.10)';
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  function makeDirtTexture(soilImg) {
    const size = 1024;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const rand = seeded(4411);

    ctx.fillStyle = '#6c5a4c';
    ctx.fillRect(0, 0, size, size);
    if (soilImg) {
      ctx.globalAlpha = 0.34;
      ctx.globalCompositeOperation = 'overlay';
      ctx.drawImage(soilImg, 0, 0, size, size);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    addNoise(ctx, size, size, 7500, ['#5b4a3f', '#7b6756', '#806f5e', '#51443b', '#93816c'], 1, 4.5, 0.28);

    // huellas / surcos suaves
    const gradL = ctx.createLinearGradient(0, 0, size, 0);
    gradL.addColorStop(0.18, 'rgba(55,43,36,0)');
    gradL.addColorStop(0.30, 'rgba(55,43,36,0.20)');
    gradL.addColorStop(0.42, 'rgba(55,43,36,0)');
    gradL.addColorStop(0.62, 'rgba(55,43,36,0)');
    gradL.addColorStop(0.72, 'rgba(55,43,36,0.18)');
    gradL.addColorStop(0.82, 'rgba(55,43,36,0)');
    ctx.fillStyle = gradL;
    ctx.fillRect(0, 0, size, size);

    // piedritas discretas
    for (let i = 0; i < 680; i++) {
      const x = rand() * size, y = rand() * size;
      const r = 0.8 + rand() * 3.2;
      ctx.fillStyle = ['#8a7a68', '#736456', '#968571', '#5f5347'][(rand() * 4) | 0];
      ctx.globalAlpha = 0.18 + rand() * 0.23;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.45 + rand() * 0.35), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(34,28,24,0.18)';
      ctx.beginPath();
      ctx.ellipse(x + r * 0.2, y + r * 0.35, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // briznas secas
    for (let i = 0; i < 520; i++) {
      const x = rand() * size, y = rand() * size;
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(116,108,72,0.24)' : 'rgba(82,80,51,0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 7, y - 3 - rand() * 8);
      ctx.stroke();
    }
    return c;
  }

  function makeGrassTexture(soilImg) {
    const size = 1024;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const rand = seeded(8821);
    ctx.fillStyle = '#4b4a37';
    ctx.fillRect(0, 0, size, size);
    if (soilImg) {
      ctx.globalAlpha = 0.13;
      ctx.globalCompositeOperation = 'overlay';
      ctx.drawImage(soilImg, 0, 0, size, size);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    for (let i = 0; i < 2600; i++) {
      const x = rand() * size, y = rand() * size;
      const r = 8 + rand() * 44;
      ctx.fillStyle = ['#54543e', '#5e5b42', '#464733', '#686045', '#3d4030', '#70654a'][(rand() * 6) | 0];
      ctx.globalAlpha = 0.10 + rand() * 0.18;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    addNoise(ctx, size, size, 11000, ['#5c5840', '#45452f', '#6f674c', '#79704e'], 0.6, 2.2, 0.24);
    for (let i = 0; i < 2000; i++) {
      const x = rand() * size, y = rand() * size;
      ctx.strokeStyle = ['rgba(112,108,72,0.40)', 'rgba(76,80,52,0.35)', 'rgba(132,120,80,0.28)'][(rand() * 3) | 0];
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 5, y - 4 - rand() * 9);
      ctx.stroke();
    }
    return c;
  }

  function makeStoneTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const rand = seeded(3319);
    ctx.fillStyle = '#5a5148';
    ctx.fillRect(0, 0, size, size);
    addNoise(ctx, size, size, 3400, ['#4d453d', '#6e6356', '#7d7162', '#5d554b'], 1, 6, 0.3);

    // piedras irregulares, no ladrillos
    const rowH = 47;
    for (let row = 0; row < 12; row++) {
      let x = -14 + (row % 2) * 18;
      const y = row * rowH;
      while (x < size + 10) {
        const w = 38 + rand() * 52;
        const h = rowH * (0.72 + rand() * 0.2);
        const cy = y + rowH * 0.5 + (rand() - 0.5) * 7;
        ctx.save();
        ctx.translate(x + w * 0.5, cy);
        ctx.rotate((rand() - 0.5) * 0.10);
        ctx.beginPath();
        const sides = 7;
        const rx = w * 0.5, ry = h * 0.5;
        for (let k = 0; k < sides; k++) {
          const a = (k / sides) * Math.PI * 2;
          const j = 0.78 + rand() * 0.30;
          const px = Math.cos(a) * rx * j;
          const py = Math.sin(a) * ry * j;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = ['#7f766a', '#8d8274', '#726a5f', '#988a78', '#696156', '#83786a'][(rand() * 6) | 0];
        ctx.fill();
        ctx.strokeStyle = 'rgba(33,29,25,0.35)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(-rx * 0.15, -ry * 0.28, rx * 0.46, ry * 0.25, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(231,212,181,0.10)';
        ctx.fill();
        ctx.restore();
        x += w + 3 + rand() * 4;
      }
    }
    // musgo y polvo en las juntas
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(79,86,55,0.12)' : 'rgba(44,38,32,0.14)';
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 2 + rand() * 11, 1 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  function makeAdobeTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const rand = seeded(7761);

    // Textura clara, pensada para teñirse con el color de cada muro.
    ctx.fillStyle = '#d8c8b5';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = ['rgba(197,174,148,0.22)', 'rgba(232,219,201,0.24)', 'rgba(163,132,104,0.12)'][(rand() * 3) | 0];
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 5 + rand() * 40, 3 + rand() * 18, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // paja y grano
    for (let i = 0; i < 950; i++) {
      const x = rand() * size, y = rand() * size;
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(134,105,73,0.25)' : 'rgba(245,232,210,0.22)';
      ctx.lineWidth = 0.7 + rand() * 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 13, y + (rand() - 0.5) * 4);
      ctx.stroke();
    }
    // grietas finas
    for (let i = 0; i < 14; i++) {
      let x = rand() * size, y = rand() * size;
      ctx.strokeStyle = 'rgba(81,62,46,0.20)';
      ctx.lineWidth = 0.8 + rand() * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rand() - 0.5) * 22;
        y += rand() * 22;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // manchas de humedad
    for (let i = 0; i < 18; i++) {
      const cx = rand() * size, cy = rand() * size, r = 20 + rand() * 70;
      const gr = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      gr.addColorStop(0, 'rgba(99,77,58,0.09)');
      gr.addColorStop(1, 'rgba(99,77,58,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    return c;
  }

  function makeRoofTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const rand = seeded(4487);
    ctx.fillStyle = '#cfb4a4';
    ctx.fillRect(0, 0, size, size);
    addNoise(ctx, size, size, 3200, ['#c4a795', '#dcc4b3', '#b99a88'], 1, 2.5, 0.26);

    const rowH = 44;
    const tileW = 62;
    for (let row = -1; row < size / rowH + 2; row++) {
      for (let col = -1; col < size / tileW + 2; col++) {
        const x = col * tileW + (row % 2) * tileW * 0.5;
        const y = row * rowH;
        ctx.save();
        ctx.translate(x, y);
        // canal de teja
        const grd = ctx.createLinearGradient(0, 0, tileW, 0);
        grd.addColorStop(0, 'rgba(157,111,91,0.42)');
        grd.addColorStop(0.28, 'rgba(221,183,161,0.55)');
        grd.addColorStop(0.55, 'rgba(197,150,128,0.34)');
        grd.addColorStop(0.82, 'rgba(130,88,71,0.28)');
        grd.addColorStop(1, 'rgba(110,75,61,0.44)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(tileW - 2, 0);
        ctx.lineTo(tileW - 7, rowH - 3);
        ctx.quadraticCurveTo(tileW * 0.5, rowH + 4, 7, rowH - 3);
        ctx.closePath();
        ctx.fill();
        // borde inferior redondeado
        ctx.strokeStyle = 'rgba(91,58,45,0.33)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(3, 1);
        ctx.lineTo(tileW - 3, 1);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(tileW * 0.5, rowH - 2, tileW * 0.46, 0.12, Math.PI - 0.12);
        ctx.strokeStyle = 'rgba(96,62,48,0.22)';
        ctx.stroke();
        ctx.restore();
      }
    }
    // liquen y vejez
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(79,83,61,0.10)' : 'rgba(68,48,38,0.12)';
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 1 + rand() * 8, 1 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  function makeDustOverlayTexture() {
    const size = 1024;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const rand = seeded(6651);
    ctx.clearRect(0, 0, size, size);
    for (let i = 0; i < 95; i++) {
      const x = rand() * size, y = rand() * size;
      const rx = 18 + rand() * 140, ry = 10 + rand() * 90;
      const g = ctx.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
      g.addColorStop(0, 'rgba(61,48,36,' + (0.12 + rand() * 0.20) + ')');
      g.addColorStop(0.65, 'rgba(70,55,40,' + (0.05 + rand() * 0.10) + ')');
      g.addColorStop(1, 'rgba(70,55,40,0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI);
      ctx.scale(1, ry / Math.max(rx, ry));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // pequeños rastros de paja seca
    for (let i = 0; i < 160; i++) {
      ctx.strokeStyle = 'rgba(116,94,64,' + (0.05 + rand() * 0.12) + ')';
      ctx.lineWidth = 1;
      const x = rand() * size, y = rand() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 8 + rand() * 26, y - 2 - rand() * 9);
      ctx.stroke();
    }
    const tex = new T.CanvasTexture(c);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    tex.encoding = T.sRGBEncoding;
    return tex;
  }

  function makeWoodTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const ctx = c.getContext('2d');
    const rand = seeded(1123);
    ctx.fillStyle = '#4b3524';
    ctx.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 80; i++) {
      const x = rand() * 256;
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(30,20,13,0.35)' : 'rgba(120,85,53,0.22)';
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      for (let y = 0; y <= 512; y += 32) {
        ctx.lineTo(x + Math.sin(y * 0.03 + i) * 3, y);
      }
      ctx.stroke();
    }
    return c;
  }

  function ribbonGeometry(points, width, y, vScale) {
    const positions = [];
    const uvs = [];
    const indices = [];
    let dist = 0;
    const count = points.length;
    for (let i = 0; i < count; i++) {
      const p = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(count - 1, i + 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      const hw = width * 0.5;
      positions.push(p.x + nx * hw, y, p.z + nz * hw);
      positions.push(p.x - nx * hw, y, p.z - nz * hw);
      uvs.push(0, dist / vScale, 1, dist / vScale);
      if (i > 0) {
        const a = (i - 1) * 2;
        const b = i * 2;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
      if (i < count - 1) dist += Math.hypot(next.x - p.x, next.z - p.z);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // -------------------------------------------------------------------------
  // Cielo
  // -------------------------------------------------------------------------
  function createSky(scene) {
    const uniforms = {
      uZenith: { value: new T.Color(0x3f4669) },
      uMid: { value: new T.Color(0x7d819e) },
      uHorizon: { value: new T.Color(0xd8b7b3) },
      uWarm: { value: new T.Color(0xf3c4ae) },
      uSunColor: { value: new T.Color(0xffc79f) },
      uSunDir: { value: new T.Vector3(-0.62, 0.025, -0.78).normalize() },
      uNight: { value: 0.0 },
      uTime: { value: 0.0 }
    };

    const vertexShader = `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;
    const fragmentShader = `
      precision highp float;
      varying vec3 vDir;
      uniform vec3 uZenith, uMid, uHorizon, uWarm, uSunColor, uSunDir;
      uniform float uNight, uTime;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i), b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.55;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.07;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float y = clamp(d.y, -0.2, 1.0);

        vec3 day = mix(uHorizon, uMid, smoothstep(0.0, 0.34, y));
        day = mix(day, uZenith, smoothstep(0.24, 0.86, y));
        float band = exp(-pow((y - 0.035) / 0.085, 2.0));
        day = mix(day, uWarm, band * 0.62);
        day *= mix(0.92, 1.04, smoothstep(0.0, 0.35, y));

        float sd = max(dot(d, normalize(uSunDir)), 0.0);
        day += uSunColor * pow(sd, 12.0) * 0.18;
        day += uSunColor * pow(sd, 120.0) * 0.38;
        float horizonGlow = exp(-pow((y - 0.02) / 0.055, 2.0));
        day += uSunColor * horizonGlow * 0.08;

        vec2 cuv = d.xz / (max(y, 0.02) + 0.36);
        vec2 drift = vec2(uTime * 0.0025, uTime * 0.0010);
        float cl = fbm(cuv * 2.4 + drift);
        cl += 0.52 * fbm(cuv * 6.4 - drift * 1.8);
        cl = smoothstep(0.53, 0.80, cl);
        cl *= smoothstep(0.01, 0.14, y) * (1.0 - smoothstep(0.38, 0.70, y));
        vec3 cloudCol = mix(vec3(0.40, 0.38, 0.50), vec3(0.98, 0.73, 0.65), smoothstep(0.0, 0.25, y));
        day = mix(day, cloudCol, cl * (0.66 - uNight * 0.44));

        // cirros altos, una pincelada lavanda cruzando el cielo
        float high = fbm(cuv * 1.15 - drift * 0.65 + vec2(4.0, 2.0));
        high = smoothstep(0.52, 0.76, high) * smoothstep(0.18, 0.40, y) * (1.0 - smoothstep(0.72, 0.94, y));
        day = mix(day, mix(vec3(0.60, 0.55, 0.68), vec3(0.94, 0.76, 0.74), y), high * 0.30);
        float bands = fbm(vec2(cuv.x * 1.8, cuv.y * 7.0 + drift.y * 0.6));
        bands = smoothstep(0.60, 0.82, bands) * smoothstep(0.08, 0.20, y) * (1.0 - smoothstep(0.44, 0.66, y));
        day = mix(day, vec3(0.88, 0.70, 0.70), bands * 0.16);

        vec3 nightCol = mix(vec3(0.045, 0.05, 0.095), vec3(0.13, 0.12, 0.21), smoothstep(0.0, 0.7, y));
        vec3 col = mix(day, nightCol, uNight);

        // El cielo nocturno queda limpio; las estrellas puntuales del shader
        // producían cuadrados visibles en pantallas de baja densidad.

        // dithering fino para evitar bandas en el degradado
        col += (hash(d.xy * 731.7 + d.z * 391.1) - 0.5) * 0.004;

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    const mat = new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      side: T.BackSide,
      depthWrite: false,
      fog: false
    });
    const mesh = new T.Mesh(new T.SphereGeometry(460, 48, 28), mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1000;
    scene.add(mesh);
    return { mesh, uniforms };
  }

  // -------------------------------------------------------------------------
  // Montañas atmosféricas de tres capas
  // -------------------------------------------------------------------------
  function createRidge(radius, baseY, height, color, hazeColor, seed, segments) {
    const rand = seeded(seed);
    const heights = [];
    let v = 0.45;
    for (let i = 0; i <= segments; i++) {
      v += (rand() - 0.5) * 0.34;
      v = clamp(v, 0.10, 1.0);
      heights.push(v);
    }
    for (let pass = 0; pass < 2; pass++) {
      const copy = heights.slice();
      for (let i = 1; i < segments; i++) {
        heights[i] = (copy[i - 1] + copy[i] * 2 + copy[i + 1]) / 4;
      }
    }

    const positions = [];
    const colors = [];
    const indices = [];
    const topColor = new T.Color(color).convertSRGBToLinear();
    const baseColor = new T.Color(color).lerp(new T.Color(hazeColor), 0.44).convertSRGBToLinear();

    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const sin = Math.sin(a), cos = Math.cos(a);
      const jag = Math.abs(Math.sin(a * 11.0 + seed * 0.7)) * 0.16 +
        Math.abs(Math.sin(a * 23.0 + seed * 1.3)) * 0.07;
      const peak = baseY + 2.0 + (heights[i] * 0.86 + jag) * height +
        Math.sin(a * 7.0 + seed) * height * 0.05;
      positions.push(cos * radius, peak, sin * radius);
      positions.push(cos * radius, baseY - 12, sin * radius);
      colors.push(topColor.r, topColor.g, topColor.b);
      colors.push(baseColor.r, baseColor.g, baseColor.b);
      if (i > 0) {
        const a0 = (i - 1) * 2;
        const b0 = i * 2;
        indices.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0);
      }
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    const mat = new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      fog: false
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = -900;
    return mesh;
  }

  function createClouds(scene) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    const rand = seeded(9923);
    ctx.clearRect(0, 0, 512, 256);
    for (let i = 0; i < 26; i++) {
      const x = 90 + rand() * 330;
      const y = 100 + rand() * 80;
      const rx = 38 + rand() * 95;
      const ry = 8 + rand() * 26;
      const gr = ctx.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
      gr.addColorStop(0, 'rgba(255,244,235,' + (0.10 + rand() * 0.14) + ')');
      gr.addColorStop(0.55, 'rgba(238,214,212,' + (0.04 + rand() * 0.08) + ')');
      gr.addColorStop(1, 'rgba(220,196,208,0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / Math.max(rx, ry));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const tex = new T.CanvasTexture(c);
    tex.encoding = T.sRGBEncoding;
    const group = new T.Group();
    const clouds = [];
    for (let i = 0; i < 6; i++) {
      const mat = new T.SpriteMaterial({
        map: tex,
        color: i % 2 ? 0xe5c5c4 : 0xc9bbd0,
        transparent: true,
        opacity: 0.2 + (i % 3) * 0.05,
        depthWrite: false,
        fog: false
      });
      const sprite = new T.Sprite(mat);
      const a = (i / 6) * Math.PI * 2 + 0.35;
      const rad = 300 + (i % 2) * 35;
      sprite.position.set(Math.cos(a) * rad, 92 + (i % 3) * 22, Math.sin(a) * rad);
      sprite.scale.set(185 + i * 12, 54 + (i % 2) * 16, 1);
      group.add(sprite);
      clouds.push(sprite);
    }
    scene.add(group);
    return { group, clouds };
  }

  function createMountains(scene) {
    const group = new T.Group();
    const far = createRidge(245, -6, 54, 0x686f87, 0xd3bcbe, 91, 190);
    const mid = createRidge(195, -5, 39, 0x424c61, 0xbfabb2, 47, 170);
    const near = createRidge(150, -4, 27, 0x28323f, 0x988b99, 21, 150);
    group.add(far, mid, near);
    scene.add(group);
    return { group, layers: [far, mid, near], day: [0x686f87, 0x424c61, 0x28323f], night: [0x242938, 0x191e2b, 0x10131c] };
  }

  // -------------------------------------------------------------------------
  // Casas procedurales (aldea y capilla)
  // -------------------------------------------------------------------------
  let sharedAdobeTexture = null;
  let sharedRoofTexture = null;
  let sharedStoneTexture = null;

  function getAdobeTexture() {
    if (!sharedAdobeTexture) {
      sharedAdobeTexture = canvasTexture(makeAdobeTexture(), 2.3, 1.35);
    }
    return sharedAdobeTexture;
  }
  function getRoofTexture() {
    if (!sharedRoofTexture) {
      sharedRoofTexture = canvasTexture(makeRoofTexture(), 3.2, 2.4);
    }
    return sharedRoofTexture;
  }
  function getStoneTexture() {
    if (!sharedStoneTexture) {
      sharedStoneTexture = canvasTexture(makeStoneTexture(), 2.4, 1.2);
    }
    return sharedStoneTexture;
  }

  const HOUSE_DETAIL = {};

  function getHouseDetailMats() {
    if (HOUSE_DETAIL.frame) return HOUSE_DETAIL;
    HOUSE_DETAIL.frame = new T.MeshStandardMaterial({ color: 0x3c291b, roughness: 0.9 });
    HOUSE_DETAIL.slat = new T.MeshStandardMaterial({ color: 0x5f4028, roughness: 0.9 });
    HOUSE_DETAIL.glow = new T.MeshStandardMaterial({
      color: 0x2a1a12,
      emissive: 0xff9d5a,
      emissiveIntensity: 1.45,
      roughness: 0.7
    });
    HOUSE_DETAIL.leaf = new T.MeshStandardMaterial({ color: 0x4c5d3c, roughness: 0.95 });
    HOUSE_DETAIL.flower = new T.MeshStandardMaterial({ color: 0xc06a55, roughness: 0.85 });
    HOUSE_DETAIL.pot = new T.MeshStandardMaterial({ color: 0xa5553a, roughness: 0.9 });
    HOUSE_DETAIL.plant = new T.MeshStandardMaterial({ color: 0x556c43, roughness: 1 });
    return HOUSE_DETAIL;
  }

  // Une mallas estáticas por material: menos draw calls, misma silueta.
  function mergeGroupByMaterial(group, options) {
    const opts = options || {};
    group.updateMatrixWorld(true);
    const buckets = new Map();
    const meshes = [];
    group.traverse((obj) => {
      if (obj.isMesh && !Array.isArray(obj.material) && obj.geometry) meshes.push(obj);
    });
    for (const mesh of meshes) {
      const mat = mesh.material;
      if (!mat) continue;
      const key = mat.uuid;
      if (!buckets.has(key)) buckets.set(key, { material: mat, geos: [] });
      let geo;
      try {
        geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        geo.applyMatrix4(mesh.matrixWorld);
      } catch (e) {
        continue;
      }
      buckets.get(key).geos.push(geo);
    }
    if (!buckets.size) return group;

    const newGroup = new T.Group();
    buckets.forEach((bucket) => {
      let vertexCount = 0;
      for (const g of bucket.geos) vertexCount += g.attributes.position.count;
      if (!vertexCount) return;
      const hasColor = bucket.geos.some((g) => !!g.attributes.color);
      const pos = new Float32Array(vertexCount * 3);
      const nor = new Float32Array(vertexCount * 3);
      const uv = new Float32Array(vertexCount * 2);
      const col = hasColor ? new Float32Array(vertexCount * 3) : null;
      let o3 = 0, o2 = 0;
      for (const g of bucket.geos) {
        const p = g.attributes.position;
        const n = g.attributes.normal;
        const u = g.attributes.uv;
        const c = g.attributes.color;
        pos.set(p.array, o3);
        if (n) nor.set(n.array, o3);
        if (u) uv.set(u.array, o2);
        if (col) {
          if (c) col.set(c.array, o3);
          else {
            for (let k = 0; k < p.count; k++) {
              col[o3 + k * 3] = 1;
              col[o3 + k * 3 + 1] = 1;
              col[o3 + k * 3 + 2] = 1;
            }
          }
        }
        o3 += p.count * 3;
        o2 += p.count * 2;
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
      if (col) geo.setAttribute('color', new T.BufferAttribute(col, 3));
      if (!bucket.geos[0].attributes.normal) geo.computeVertexNormals();
      const mesh = new T.Mesh(geo, bucket.material);
      mesh.castShadow = opts.castShadow !== undefined ? !!opts.castShadow : true;
      mesh.receiveShadow = opts.receiveShadow !== undefined ? !!opts.receiveShadow : true;
      newGroup.add(mesh);
      // liberar clones intermedios
      for (const g of bucket.geos) g.dispose();
    });

    for (const mesh of meshes) {
      if (mesh.parent) mesh.parent.remove(mesh);
    }
    group.add(newGroup);
    return group;
  }

  const HOUSE_MATS = {
    wall: {}, roof: {}, wood: null, stone: null, iron: null,
    wallTones: [0x9c6a4e, 0xab7956, 0xb98a66, 0x8d6048],
    roofTones: [0x864a38, 0x96553f, 0x733f31]
  };
  function nearestTone(hex, tones) {
    const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
    let best = tones[0];
    let bestD = Infinity;
    for (const tone of tones) {
      const tr = (tone >> 16) & 255, tg = (tone >> 8) & 255, tb = tone & 255;
      const d = (r - tr) * (r - tr) + (g - tg) * (g - tg) + (b - tb) * (b - tb);
      if (d < bestD) { bestD = d; best = tone; }
    }
    return best;
  }

  function makeTileMaterial(tint) {
    const tone = nearestTone(tint === undefined ? 0x96553f : tint, HOUSE_MATS.roofTones);
    if (!HOUSE_MATS.roof[tone]) {
      HOUSE_MATS.roof[tone] = new T.MeshStandardMaterial({
        map: getRoofTexture(),
        color: tone,
        roughness: 0.92,
        metalness: 0.0
      });
    }
    return HOUSE_MATS.roof[tone];
  }

  function makeWallMaterial(color) {
    const tone = nearestTone(color || 0xb07953, HOUSE_MATS.wallTones);
    if (!HOUSE_MATS.wall[tone]) {
      HOUSE_MATS.wall[tone] = new T.MeshStandardMaterial({
        map: getAdobeTexture(),
        color: tone,
        roughness: 0.98,
        metalness: 0.0
      });
    }
    return HOUSE_MATS.wall[tone];
  }

  function getHouseWoodMat() {
    if (!HOUSE_MATS.wood) HOUSE_MATS.wood = new T.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.9 });
    return HOUSE_MATS.wood;
  }
  function getHouseStoneMat() {
    if (!HOUSE_MATS.stone) HOUSE_MATS.stone = new T.MeshStandardMaterial({
      map: getStoneTexture(), color: 0x9a9184, roughness: 0.98
    });
    return HOUSE_MATS.stone;
  }
  function getHouseIronMat() {
    if (!HOUSE_MATS.iron) HOUSE_MATS.iron = new T.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.58, metalness: 0.55 });
    return HOUSE_MATS.iron;
  }

  function houseWindow(w, h, withFlowerBox) {
    const mats = getHouseDetailMats();
    const g = new T.Group();
    const recess = new T.Mesh(new T.BoxGeometry(w + 0.18, h + 0.18, 0.06), mats.frame);
    recess.position.z = 0.01;
    g.add(recess);
    const glow = new T.Mesh(new T.PlaneGeometry(w, h), mats.glow);
    glow.position.z = 0.045;
    g.add(glow);
    const barV = new T.Mesh(new T.BoxGeometry(0.045, h, 0.035), mats.frame);
    const barH = new T.Mesh(new T.BoxGeometry(w, 0.045, 0.035), mats.frame);
    barV.position.z = 0.065;
    barH.position.z = 0.065;
    g.add(barV, barH);
    const sill = new T.Mesh(new T.BoxGeometry(w + 0.28, 0.07, 0.18), mats.frame);
    sill.position.set(0, -h * 0.5 - 0.08, 0.08);
    g.add(sill);
    const head = new T.Mesh(new T.BoxGeometry(w + 0.24, 0.08, 0.12), mats.frame);
    head.position.set(0, h * 0.5 + 0.075, 0.04);
    g.add(head);
    for (const side of [-1, 1]) {
      const shutter = new T.Mesh(new T.BoxGeometry(w * 0.26, h * 0.96, 0.035), mats.frame);
      shutter.position.set(side * (w * 0.5 + w * 0.14), 0, 0.055);
      g.add(shutter);
      const slat = new T.Mesh(new T.BoxGeometry(w * 0.20, 0.018, 0.012), mats.slat);
      slat.position.set(side * (w * 0.5 + w * 0.14), 0, 0.078);
      g.add(slat);
    }
    if (withFlowerBox) {
      const box = new T.Mesh(new T.BoxGeometry(w + 0.2, 0.18, 0.24), mats.frame);
      box.position.set(0, -h * 0.5 - 0.20, 0.12);
      g.add(box);
      for (let i = 0; i < 5; i++) {
        const leaf = new T.Mesh(new T.SphereGeometry(0.07, 5, 4), mats.leaf);
        leaf.position.set(-w * 0.38 + i * w * 0.19, -h * 0.5 - 0.12 + (i % 2) * 0.03, 0.16);
        leaf.scale.y = 1.4;
        g.add(leaf);
        if (i % 2 === 0) {
          const flower = new T.Mesh(new T.SphereGeometry(0.035, 5, 4), mats.flower);
          flower.position.set(-w * 0.38 + i * w * 0.19, -h * 0.5 - 0.04, 0.19);
          g.add(flower);
        }
      }
    }
    return g;
  }

  function createColonialHouse(opts) {
    const o = Object.assign({
      w: 7, d: 6, h: 3.2, wall: 0xa8754f, roof: 0x9a5b45,
      balcony: false, chimney: false, windows: 2, door: true,
      sideWindows: true, lantern: true, sideBalcony: false, vines: false
    }, opts || {});
    const g = new T.Group();
    g.name = 'static_house';
    const wallMat = makeWallMaterial(o.wall);
    const tileMat = makeTileMaterial(o.roof);
    const woodMat = getHouseWoodMat();
    const ironMat = getHouseIronMat();
    const stoneMat = getHouseStoneMat();

    const base = new T.Mesh(new T.BoxGeometry(o.w + 0.35, 0.55, o.d + 0.35), stoneMat);
    base.position.y = 0.27;
    base.castShadow = true; base.receiveShadow = true;
    g.add(base);

    const body = new T.Mesh(new T.BoxGeometry(o.w, o.h, o.d), wallMat);
    body.position.y = 0.55 + o.h * 0.5;
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);

    // esquinas de piedra y refuerzos de madera
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const quoin = new T.Mesh(new T.BoxGeometry(0.26, 0.34, 0.22), stoneMat);
        quoin.position.set(sx * (o.w * 0.5 - 0.08), 0.78 + i * 0.55, o.d * 0.5 - 0.07);
        quoin.castShadow = true;
        g.add(quoin);
      }
      const brace = new T.Mesh(new T.BoxGeometry(0.11, o.h - 0.2, 0.14), woodMat);
      brace.position.set(sx * (o.w * 0.5 - 0.18), 0.55 + o.h * 0.5, o.d * 0.5 + 0.04);
      g.add(brace);
    }

    const rise = Math.min(1.75, o.w * 0.24);
    const slopeLen = Math.sqrt((o.w * 0.5 + 0.55) * (o.w * 0.5 + 0.55) + rise * rise);
    const angle = Math.atan2(rise, o.w * 0.5 + 0.55);
    for (const side of [-1, 1]) {
      const slab = new T.Mesh(new T.BoxGeometry(slopeLen, 0.13, o.d + 1.0), tileMat);
      slab.position.set(side * (o.w * 0.25 + 0.12), 0.55 + o.h + rise * 0.5, 0);
      slab.rotation.z = -side * angle;
      slab.castShadow = true;
      slab.receiveShadow = true;
      g.add(slab);
    }
    // cumbrera de tejas
    const ridge = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, o.d + 1.0, 7), tileMat);
    ridge.rotation.x = Math.PI / 2;
    ridge.position.set(0, 0.55 + o.h + rise - 0.02, 0);
    ridge.castShadow = true;
    g.add(ridge);

    // frontón triangular
    const shape = new T.Shape();
    shape.moveTo(-o.w * 0.5, 0);
    shape.lineTo(o.w * 0.5, 0);
    shape.lineTo(0, rise);
    shape.closePath();
    const gableGeo = new T.ShapeGeometry(shape);
    for (const side of [-1, 1]) {
      const gable = new T.Mesh(gableGeo, wallMat);
      gable.position.set(0, 0.55 + o.h, side * (o.d * 0.5 - 0.01));
      gable.rotation.y = side > 0 ? 0 : Math.PI;
      g.add(gable);
    }

    if (o.door) {
      const doorY = 0.55 + 1.08;
      const doorX = -o.w * 0.22;
      const door = new T.Mesh(new T.BoxGeometry(1.18, 2.16, 0.10), woodMat);
      door.position.set(doorX, doorY, o.d * 0.5 + 0.04);
      door.castShadow = true;
      g.add(door);
      for (let i = 0; i < 4; i++) {
        const plank = new T.Mesh(new T.BoxGeometry(0.025, 2.05, 0.012), new T.MeshStandardMaterial({ color: 0x2f2014, roughness: 0.9 }));
        plank.position.set(doorX - 0.42 + i * 0.28, doorY, o.d * 0.5 + 0.10);
        g.add(plank);
      }
      const lintel = new T.Mesh(new T.BoxGeometry(1.55, 0.18, 0.22), woodMat);
      lintel.position.set(doorX, 0.55 + 2.26, o.d * 0.5 + 0.06);
      g.add(lintel);
      const threshold = new T.Mesh(new T.BoxGeometry(1.45, 0.12, 0.6), stoneMat);
      threshold.position.set(doorX, 0.06, o.d * 0.5 + 0.25);
      g.add(threshold);
      const handle = new T.Mesh(new T.SphereGeometry(0.055, 8, 6), ironMat);
      handle.position.set(doorX + 0.42, doorY, o.d * 0.5 + 0.14);
      g.add(handle);
    }

    const count = Math.max(0, o.windows);
    for (let i = 0; i < count; i++) {
      const win = houseWindow(0.72, 0.86, i === 0);
      win.position.set((i - (count - 1) / 2) * (o.w / (count + 0.4)), 0.55 + o.h * 0.58, o.d * 0.5 + 0.06);
      g.add(win);
    }
    if (o.sideWindows) {
      for (const side of [-1, 1]) {
        const zPositions = o.d >= 5.5 ? [-o.d * 0.26, o.d * 0.18] : [-o.d * 0.12];
        for (let wi = 0; wi < zPositions.length; wi++) {
          const win = houseWindow(0.64, 0.8, side < 0 && wi === 0);
          win.position.set(side * (o.w * 0.5 + 0.03), 0.55 + o.h * 0.56, zPositions[wi]);
          win.rotation.y = side * Math.PI / 2;
          g.add(win);
        }
      }
    }

    // viga de madera, alero y canecillos
    const beam = new T.Mesh(new T.BoxGeometry(o.w + 0.45, 0.14, 0.2), woodMat);
    beam.position.set(0, 0.55 + o.h - 0.15, o.d * 0.5 + 0.12);
    beam.castShadow = true;
    g.add(beam);
    for (let i = 0; i < 5; i++) {
      const corbel = new T.Mesh(new T.BoxGeometry(0.11, 0.23, 0.34), woodMat);
      corbel.position.set(-o.w * 0.4 + i * o.w * 0.2, 0.55 + o.h - 0.33, o.d * 0.5 + 0.12);
      g.add(corbel);
    }

    if (o.balcony) {
      const platform = new T.Mesh(new T.BoxGeometry(o.w * 0.72, 0.12, 1.05), woodMat);
      platform.position.set(0, 0.55 + o.h * 0.62, o.d * 0.5 + 0.55);
      platform.castShadow = true;
      g.add(platform);
      const railTop = new T.Mesh(new T.BoxGeometry(o.w * 0.72, 0.07, 0.07), woodMat);
      railTop.position.set(0, 0.55 + o.h * 0.62 + 0.62, o.d * 0.5 + 1.03);
      g.add(railTop);
      for (let i = 0; i < 10; i++) {
        const post = new T.Mesh(new T.BoxGeometry(0.045, 0.62, 0.045), woodMat);
        post.position.set(-o.w * 0.34 + (i / 9) * o.w * 0.68, 0.55 + o.h * 0.62 + 0.31, o.d * 0.5 + 1.0);
        g.add(post);
      }
      const detailMats = getHouseDetailMats();
      for (let i = 0; i < 3; i++) {
        const pot = new T.Mesh(new T.CylinderGeometry(0.12, 0.09, 0.18, 7), detailMats.pot);
        pot.position.set(-o.w * 0.25 + i * o.w * 0.25, 0.55 + o.h * 0.62 + 0.68, o.d * 0.5 + 1.0);
        g.add(pot);
        const plant = new T.Mesh(new T.SphereGeometry(0.14, 6, 5), detailMats.plant);
        plant.position.set(pot.position.x, pot.position.y + 0.12, pot.position.z);
        g.add(plant);
      }
    }

    if (o.chimney) {
      const chimney = new T.Mesh(new T.BoxGeometry(0.72, 1.6, 0.72), wallMat);
      chimney.position.set(o.w * 0.23, 0.55 + o.h + rise + 0.35, -o.d * 0.18);
      chimney.castShadow = true;
      g.add(chimney);
      const cap = new T.Mesh(new T.BoxGeometry(0.9, 0.10, 0.9), stoneMat);
      cap.position.set(chimney.position.x, chimney.position.y + 0.85, chimney.position.z);
      g.add(cap);
    }

    // balcones laterales de madera, con macetas
    if (o.sideBalcony) {
      const detail = getHouseDetailMats();
      for (const side of [-1, 1]) {
        const sideX = side * (o.w * 0.5 + 0.58);
        const balY = 0.55 + o.h * 0.58;
        const platform = new T.Mesh(new T.BoxGeometry(1.05, 0.12, o.d * 0.55), woodMat);
        platform.position.set(sideX, balY, -o.d * 0.05);
        platform.castShadow = true;
        g.add(platform);
        const rail = new T.Mesh(new T.BoxGeometry(0.07, 0.62, o.d * 0.55), woodMat);
        rail.position.set(sideX + side * 0.52, balY + 0.34, -o.d * 0.05);
        g.add(rail);
        for (let i = 0; i < 7; i++) {
          const post = new T.Mesh(new T.BoxGeometry(0.045, 0.62, 0.045), woodMat);
          post.position.set(sideX + side * 0.52, balY + 0.34, -o.d * 0.05 - o.d * 0.25 + i * (o.d * 0.5 / 6));
          g.add(post);
        }
        for (let i = 0; i < 2; i++) {
          const pot = new T.Mesh(new T.CylinderGeometry(0.12, 0.09, 0.18, 7), detail.pot);
          pot.position.set(sideX + side * 0.35, balY + 0.75, -o.d * 0.05 - o.d * 0.18 + i * o.d * 0.33);
          g.add(pot);
          const plant = new T.Mesh(new T.SphereGeometry(0.14, 6, 5), detail.plant);
          plant.position.set(pot.position.x, pot.position.y + 0.12, pot.position.z);
          g.add(plant);
        }
      }
    }

    // enredaderas de buganvilla en los muros laterales
    if (o.vines) {
      const detail = getHouseDetailMats();
      for (const side of [-1, 1]) {
        const vx = side * (o.w * 0.5 + 0.035);
        for (let v = 0; v < 4; v++) {
          const vz = -o.d * 0.32 + v * o.d * 0.21;
          const top = 0.55 + o.h * (0.42 + (v % 2) * 0.22);
          for (let k = 0; k < 11; k++) {
            const yy = 0.65 + (k / 10) * (top - 0.5);
            const leafScale = 0.55 + (k % 3) * 0.18;
            const leaf = new T.Mesh(new T.SphereGeometry(0.15, 5, 4), k % 5 === 0 ? detail.flower : detail.leaf);
            leaf.position.set(vx + side * (0.03 + (k % 2) * 0.05), yy, vz + Math.sin(k * 1.7 + v) * 0.22);
            leaf.scale.set(leafScale, leafScale * 1.7, leafScale);
            g.add(leaf);
          }
        }
        // guías que caen desde el alero
        for (let h = 0; h < 2; h++) {
          const hz = -o.d * 0.2 + h * o.d * 0.36;
          for (let k = 0; k < 4; k++) {
            const leaf = new T.Mesh(new T.SphereGeometry(0.13, 5, 4), k === 2 ? detail.flower : detail.leaf);
            leaf.position.set(side * (o.w * 0.5 + 0.12), 0.55 + o.h + 0.6 - k * 0.28, hz + Math.sin(k + h) * 0.09);
            leaf.scale.set(0.6, 1.5, 0.6);
            g.add(leaf);
          }
        }
        // farolillo de pared
        const bracketV = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.3), ironMat);
        bracketV.position.set(side * (o.w * 0.5 + 0.14), 0.55 + o.h * 0.72, o.d * 0.34);
        g.add(bracketV);
        const amber = new T.Mesh(new T.BoxGeometry(0.16, 0.22, 0.16), detail.glow);
        amber.position.set(side * (o.w * 0.5 + 0.16), 0.55 + o.h * 0.68, o.d * 0.34 + 0.28);
        g.add(amber);
      }
    }

    if (o.lantern) {
      const bracket = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.35), ironMat);
      bracket.position.set(o.w * 0.28, 0.55 + 2.55, o.d * 0.5 + 0.16);
      g.add(bracket);
      const lanternGlass = new T.Mesh(new T.BoxGeometry(0.16, 0.24, 0.16), new T.MeshStandardMaterial({
        color: 0xffb066,
        emissive: 0xffa14e,
        emissiveIntensity: 1.5,
        roughness: 0.35
      }));
      lanternGlass.position.set(o.w * 0.28, 0.55 + 2.4, o.d * 0.5 + 0.32);
      g.add(lanternGlass);
    }

    g.userData.footprint = { w: o.w + 0.5, d: o.d + 0.8 };
    mergeGroupByMaterial(g);
    return g;
  }

  function archedWindow(w, h) {
    const shape = new T.Shape();
    shape.moveTo(-w * 0.5, 0);
    shape.lineTo(w * 0.5, 0);
    shape.lineTo(w * 0.5, h - w * 0.5);
    shape.absarc(0, h - w * 0.5, w * 0.5, 0, Math.PI, false);
    shape.closePath();
    const geo = new T.ShapeGeometry(shape);
    const mat = new T.MeshStandardMaterial({
      color: 0x251914,
      emissive: 0xff9b55,
      emissiveIntensity: 0.8,
      roughness: 0.75
    });
    const mesh = new T.Mesh(geo, mat);
    return mesh;
  }

  function createChapel() {
    const group = new T.Group();
    group.name = 'static_chapel';
    const wallMat = makeWallMaterial(0x9c6a50);
    const tileMat = makeTileMaterial(0x74402f);
    const stoneMat = new T.MeshStandardMaterial({
      map: getStoneTexture(),
      color: 0x968b7d,
      roughness: 0.98
    });
    const woodMat = new T.MeshStandardMaterial({ color: 0x38261a, roughness: 0.88 });
    const ironMat = new T.MeshStandardMaterial({ color: 0x2b2521, roughness: 0.5, metalness: 0.6 });

    const nave = createColonialHouse({
      w: 8.0, d: 11.5, h: 5.0, wall: 0x9c6a50, roof: 0x74402f,
      windows: 0, balcony: false, door: true, sideWindows: false, lantern: false,
      vines: true
    });
    nave.position.z = -1.6;
    group.add(nave);

    // ventanales altos en los muros laterales
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const win = archedWindow(0.7, 1.9);
        win.position.set(side * 4.04, 2.0, -4.4 + i * 3.2);
        win.rotation.y = side * Math.PI / 2;
        group.add(win);
        const sill = new T.Mesh(new T.BoxGeometry(0.22, 0.1, 0.95), stoneMat);
        sill.position.set(side * 4.02, 1.94, -4.4 + i * 3.2);
        group.add(sill);
      }
    }
    // rosetón sobre la puerta
    const rose = new T.Mesh(new T.CircleGeometry(0.55, 20), new T.MeshStandardMaterial({
      color: 0x2a1a12,
      emissive: 0xffa45e,
      emissiveIntensity: 1.0,
      roughness: 0.6
    }));
    rose.position.set(-1.7, 4.2, 4.19);
    group.add(rose);
    const roseFrame = new T.Mesh(new T.TorusGeometry(0.6, 0.07, 5, 24), stoneMat);
    roseFrame.position.copy(rose.position);
    group.add(roseFrame);

    // torre campanario
    const tower = new T.Group();
    const towerBase = new T.Mesh(new T.BoxGeometry(3.5, 1.0, 3.5), stoneMat);
    towerBase.position.y = 0.5;
    towerBase.castShadow = true; towerBase.receiveShadow = true;
    tower.add(towerBase);
    const towerBody = new T.Mesh(new T.BoxGeometry(3.15, 8.8, 3.15), wallMat);
    towerBody.position.y = 5.4;
    towerBody.castShadow = true; towerBody.receiveShadow = true;
    tower.add(towerBody);
    for (const yy of [2.0, 9.3]) {
      const band = new T.Mesh(new T.BoxGeometry(3.5, 0.2, 3.5), stoneMat);
      band.position.y = yy;
      band.castShadow = true;
      tower.add(band);
    }
    const towerCap = new T.Mesh(new T.ConeGeometry(2.8, 2.3, 4), tileMat);
    towerCap.position.y = 10.95;
    towerCap.rotation.y = Math.PI / 4;
    towerCap.castShadow = true;
    tower.add(towerCap);
    // arcos del campanario en las cuatro caras
    for (let side = 0; side < 4; side++) {
      const a = side * Math.PI / 2;
      const opening = archedWindow(1.1, 2.2);
      opening.position.set(Math.sin(a) * 1.59, 7.45, Math.cos(a) * 1.59);
      opening.rotation.y = a;
      tower.add(opening);
      const sill = new T.Mesh(new T.BoxGeometry(1.4, 0.12, 0.22), stoneMat);
      sill.position.set(Math.sin(a) * 1.58, 7.38, Math.cos(a) * 1.58);
      sill.rotation.y = a;
      tower.add(sill);
    }
    const bell = new T.Mesh(new T.CylinderGeometry(0.26, 0.37, 0.6, 10, 1, true), new T.MeshStandardMaterial({ color: 0xb88045, metalness: 0.75, roughness: 0.38, side: T.DoubleSide }));
    bell.position.set(0, 7.55, 1.05);
    tower.add(bell);
    const bellClapper = new T.Mesh(new T.SphereGeometry(0.08, 6, 5), ironMat);
    bellClapper.position.set(0, 7.2, 1.05);
    tower.add(bellClapper);
    tower.position.set(-3.15, 0, 4.5);
    group.add(tower);

    // buganvilla trepando la torre
    const chapelVines = getHouseDetailMats();
    for (let i = 0; i < 18; i++) {
      const a = i * 1.3;
      const leaf = new T.Mesh(new T.SphereGeometry(0.13 + (i % 3) * 0.03, 5, 4), i % 5 === 0 ? chapelVines.flower : chapelVines.leaf);
      leaf.position.set(
        -3.15 + Math.cos(a) * 1.62,
        1.3 + (i / 18) * 5.5,
        4.5 + Math.sin(a) * 1.62
      );
      leaf.scale.set(0.7, 1.5, 0.7);
      group.add(leaf);
    }

    const crossMat = new T.MeshStandardMaterial({ color: 0x4f4034, roughness: 0.85 });
    const crossV = new T.Mesh(new T.BoxGeometry(0.13, 1.35, 0.13), crossMat);
    crossV.position.set(-3.15, 12.75, 4.5);
    const crossH = new T.Mesh(new T.BoxGeometry(0.72, 0.13, 0.13), crossMat);
    crossH.position.set(-3.15, 12.9, 4.5);
    group.add(crossV, crossH);

    // puerta principal con arco de piedra
    const door = new T.Mesh(new T.BoxGeometry(1.5, 2.7, 0.15), woodMat);
    door.position.set(-1.7, 1.38, 4.18);
    group.add(door);
    const arch = new T.Mesh(new T.TorusGeometry(1.0, 0.12, 5, 18, Math.PI), stoneMat);
    arch.position.set(-1.7, 2.75, 4.23);
    group.add(arch);
    const steps = [];
    for (let i = 0; i < 3; i++) {
      const step = new T.Mesh(new T.BoxGeometry(2.6 - i * 0.35, 0.14, 0.45), stoneMat);
      step.position.set(-1.7, 0.07 + i * 0.12, 4.9 + i * 0.35);
      step.receiveShadow = true;
      steps.push(step);
      group.add(step);
    }

    // atrio empedrado y murete
    const atrium = new T.Mesh(new T.CircleGeometry(5.8, 30), new T.MeshStandardMaterial({
      map: getStoneTexture(),
      color: 0x9e9588,
      roughness: 0.98
    }));
    atrium.rotation.x = -Math.PI / 2;
    atrium.position.set(0, 0.018, 7.4);
    atrium.receiveShadow = true;
    group.add(atrium);
    for (let i = 0; i < 10; i++) {
      if (i === 4 || i === 5) continue;
      const a = (i / 10) * Math.PI * 2;
      const wall = new T.Mesh(new T.BoxGeometry(2.0, 0.52, 0.35), stoneMat);
      wall.position.set(Math.cos(a) * 8.2, 0.26, 7.4 + Math.sin(a) * 8.2);
      wall.rotation.y = a + Math.PI / 2;
      wall.castShadow = true;
      wall.receiveShadow = true;
      group.add(wall);
    }

    group.userData.footprint = { w: 11.0, d: 14.5 };
    mergeGroupByMaterial(group);
    return group;
  }

  // -------------------------------------------------------------------------
  // Props de respaldo (si props.js no está disponible, el mundo sigue vivo)
  // -------------------------------------------------------------------------
  const LANTERN_CACHE = {};
  function getLanternMats() {
    if (LANTERN_CACHE.wood) return LANTERN_CACHE;
    LANTERN_CACHE.wood = new T.MeshStandardMaterial({ color: 0x3c2b20, roughness: 0.9 });
    LANTERN_CACHE.iron = new T.MeshStandardMaterial({ color: 0x25211f, roughness: 0.55, metalness: 0.7 });
    LANTERN_CACHE.glass = new T.MeshStandardMaterial({ color: 0xffa45e, emissive: 0xff9540, emissiveIntensity: 1.15, roughness: 0.4 });
    return LANTERN_CACHE;
  }
  function fallbackLantern(options) {
    const o = (typeof options === 'object' && options) ? options : { height: (options || 3.2) };
    const s = o.scale || 1;
    const h = (o.height || 3.2);
    const mats = getLanternMats();
    const g = new T.Group();
    g.name = 'static_lantern';
    const base = new T.Mesh(new T.CylinderGeometry(0.24 * s, 0.28 * s, 0.1 * s, 8), mats.iron);
    base.position.y = 0.05 * s;
    base.castShadow = true;
    g.add(base);
    const post = new T.Mesh(new T.CylinderGeometry(0.06 * s, 0.10 * s, h, 8), mats.wood);
    post.position.y = h * 0.5;
    post.castShadow = true;
    g.add(post);
    const arm = new T.Mesh(new T.BoxGeometry(0.68 * s, 0.07 * s, 0.07 * s), mats.iron);
    arm.position.set(0.3 * s, h - 0.03, 0);
    g.add(arm);
    const chain = new T.Mesh(new T.CylinderGeometry(0.012 * s, 0.012 * s, 0.16 * s, 5), mats.iron);
    chain.position.set(0.62 * s, h - 0.12, 0);
    g.add(chain);
    const glow = new T.Mesh(new T.SphereGeometry(0.13 * s, 8, 6), mats.glass);
    glow.position.set(0.62 * s, h - 0.34, 0);
    glow.scale.y = 1.35;
    g.add(glow);
    const cap = new T.Mesh(new T.ConeGeometry(0.2 * s, 0.16 * s, 4), mats.iron);
    cap.position.set(0.62 * s, h - 0.16, 0);
    cap.rotation.y = Math.PI / 4;
    g.add(cap);
    const ring = new T.Mesh(new T.TorusGeometry(0.12 * s, 0.016 * s, 4, 8), mats.iron);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0.62 * s, h - 0.5, 0);
    g.add(ring);
    mergeGroupByMaterial(g);
    if (o.light === true) {
      const light = new T.PointLight(0xffae62, 1.0, 8 * s, 2.0);
      light.position.set(0.62 * s, h - 0.34, 0);
      g.add(light);
      g.userData.light = light;
    }
    return g;
  }

  function createSimpleLaundry(length, height, colors) {
    const g = new T.Group();
    g.name = 'static_laundry';
    const wood = new T.MeshStandardMaterial({ color: 0x5a402b, roughness: 0.9 });
    const stone = new T.MeshStandardMaterial({ color: 0x7d7366, roughness: 0.98 });
    const postGeo = new T.CylinderGeometry(0.045, 0.065, height, 6);
    const baseGeo = new T.CylinderGeometry(0.16, 0.2, 0.08, 7);
    for (const side of [-1, 1]) {
      const x = side * length * 0.5;
      const base = new T.Mesh(baseGeo, stone);
      base.position.set(x, 0.04, 0);
      g.add(base);
      const post = new T.Mesh(postGeo, wood);
      post.position.set(x, height * 0.5, 0);
      g.add(post);
    }
    const ropeMat = new T.LineBasicMaterial({ color: 0x6c5842 });
    const ropeGeo = new T.BufferGeometry().setFromPoints([
      new T.Vector3(-length * 0.5, height - 0.02, 0),
      new T.Vector3(0, height - 0.2, 0),
      new T.Vector3(length * 0.5, height - 0.02, 0)
    ]);
    g.add(new T.Line(ropeGeo, ropeMat));
    const clothCols = colors || [0xc98f89, 0xd6c39e, 0x94aebb, 0xcaa268];
    for (let i = 0; i < 4; i++) {
      const mat = new T.MeshStandardMaterial({ color: clothCols[i % clothCols.length], roughness: 0.98, side: T.DoubleSide });
      const w = 0.38 + (i % 2) * 0.08;
      const h = 0.48 + (i % 3) * 0.1;
      const cloth = new T.Mesh(new T.PlaneGeometry(w, h), mat);
      const t = (i + 0.6) / 4.6;
      cloth.position.set(-length * 0.5 + t * length, height - 0.15 - h * 0.5, 0.01);
      cloth.rotation.x = 0.04;
      g.add(cloth);
    }
    return g;
  }

  function createMarketTable(clothColor) {
    const g = new T.Group();
    g.name = 'static_marketTable';
    const wood = new T.MeshStandardMaterial({ color: 0x5b4029, roughness: 0.9 });
    const woodLight = new T.MeshStandardMaterial({ color: 0x7a5737, roughness: 0.9 });
    const clothMat = new T.MeshStandardMaterial({ color: clothColor || 0xb76242, roughness: 0.96, side: T.DoubleSide });
    const crateMat = new T.MeshStandardMaterial({ color: 0x8a6037, roughness: 0.94 });
    const fruitA = new T.MeshStandardMaterial({ color: 0xc25a33, roughness: 0.8 });
    const fruitB = new T.MeshStandardMaterial({ color: 0xc79a3d, roughness: 0.8 });
    const fruitC = new T.MeshStandardMaterial({ color: 0x72803d, roughness: 0.8 });
    const top = new T.Mesh(new T.BoxGeometry(2.35, 0.10, 0.9), woodLight);
    top.position.y = 0.82;
    g.add(top);
    for (const sx of [-1, 1]) {
      const leg = new T.Mesh(new T.BoxGeometry(0.1, 0.8, 0.7), wood);
      leg.position.set(sx * 0.92, 0.4, 0);
      g.add(leg);
    }
    const cloth = new T.Mesh(new T.PlaneGeometry(2.25, 0.62), clothMat);
    cloth.position.set(0, 0.49, 0.46);
    g.add(cloth);
    const crate = new T.Mesh(new T.BoxGeometry(0.66, 0.24, 0.46), crateMat);
    crate.position.set(-0.55, 0.99, 0.0);
    g.add(crate);
    const crate2 = new T.Mesh(new T.BoxGeometry(0.5, 0.2, 0.42), crateMat);
    crate2.position.set(0.5, 0.97, 0.02);
    g.add(crate2);
    const fruitMats = [fruitA, fruitB, fruitC];
    for (let i = 0; i < 7; i++) {
      const fruit = new T.Mesh(new T.SphereGeometry(0.07 + (i % 2) * 0.02, 6, 5), fruitMats[i % 3]);
      fruit.position.set(-0.75 + (i % 4) * 0.2, 1.14 + (i % 2) * 0.03, -0.05 + (i % 3) * 0.12);
      g.add(fruit);
    }
    mergeGroupByMaterial(g);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
    return g;
  }

  function fallbackKid(variant) {
    const g = new T.Group();
    const isGirl = variant !== 1;
    const skin = new T.MeshStandardMaterial({ color: 0x9b6846, roughness: 0.82 });
    const shirt = new T.MeshStandardMaterial({ color: isGirl ? 0xb95a4c : 0x4e6b55, roughness: 0.9 });
    const skirt = new T.MeshStandardMaterial({ color: isGirl ? 0x283b56 : 0x3b3028, roughness: 0.94 });
    const hair = new T.MeshStandardMaterial({ color: 0x1b1310, roughness: 0.82 });
    const body = new T.Mesh(new T.CylinderGeometry(0.16, 0.22, 0.58, 7), shirt);
    body.position.y = 0.66;
    body.castShadow = true;
    g.add(body);
    const lower = new T.Mesh(new T.CylinderGeometry(0.22, 0.25, 0.42, 7), skirt);
    lower.position.y = 0.28;
    g.add(lower);
    const head = new T.Mesh(new T.SphereGeometry(0.15, 10, 8), skin);
    head.position.y = 1.08;
    head.castShadow = true;
    g.add(head);
    const cap = new T.Mesh(new T.SphereGeometry(0.158, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), hair);
    cap.position.y = 1.12;
    g.add(cap);
    if (isGirl) {
      for (const side of [-1, 1]) {
        const braid = new T.Mesh(new T.CylinderGeometry(0.032, 0.045, 0.45, 5), hair);
        braid.position.set(side * 0.13, 0.94, -0.04);
        g.add(braid);
      }
    }
    return g;
  }

  function fallbackTop(color) {
    const g = new T.Group();
    const mat = new T.MeshStandardMaterial({ color: color || 0xd98b3f, roughness: 0.55, metalness: 0.05 });
    const wood = new T.MeshStandardMaterial({ color: 0x5a3f28, roughness: 0.8 });
    const cone = new T.Mesh(new T.ConeGeometry(0.14, 0.26, 10), mat);
    cone.position.y = 0.15;
    g.add(cone);
    const stem = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, 0.18, 6), wood);
    stem.position.y = 0.37;
    g.add(stem);
    g.userData.spinSpeed = 0;
    g.userData.isFallback = true;
    return g;
  }

  function fallbackCandyCart() {
    const g = new T.Group();
    const wood = new T.MeshStandardMaterial({ color: 0x593a26, roughness: 0.9 });
    const body = new T.Mesh(new T.BoxGeometry(1.9, 0.8, 0.95), wood);
    body.position.y = 0.62;
    body.castShadow = true;
    g.add(body);
    const glass = new T.Mesh(new T.BoxGeometry(1.7, 0.55, 0.65), new T.MeshStandardMaterial({ color: 0xd8e5df, transparent: true, opacity: 0.24, roughness: 0.1 }));
    glass.position.y = 1.32;
    g.add(glass);
    const canopy = new T.Mesh(new T.BoxGeometry(2.3, 0.1, 1.5), new T.MeshStandardMaterial({ color: 0xc56443, roughness: 0.95 }));
    canopy.position.y = 2.35;
    canopy.rotation.z = 0.06;
    g.add(canopy);
    for (const x of [-0.95, 0.95]) {
      for (const z of [-0.55, 0.55]) {
        const post = new T.Mesh(new T.CylinderGeometry(0.035, 0.04, 2.1, 6), wood);
        post.position.set(x, 1.4, z);
        g.add(post);
      }
    }
    for (let i = 0; i < 3; i++) {
      const jar = new T.Mesh(new T.CylinderGeometry(0.13, 0.15, 0.34, 8), new T.MeshStandardMaterial({ color: [0xd77e38, 0xc35e6c, 0xc5a44b][i], roughness: 0.5 }));
      jar.position.set(-0.5 + i * 0.5, 1.5, 0.2);
      g.add(jar);
    }
    return g;
  }

  function fallbackFountain() {
    const g = new T.Group();
    const stone = new T.MeshStandardMaterial({ color: 0x786d60, roughness: 0.96 });
    const basin = new T.Mesh(new T.CylinderGeometry(2.1, 2.25, 0.62, 20), stone);
    basin.position.y = 0.31;
    basin.castShadow = true; basin.receiveShadow = true;
    g.add(basin);
    const water = new T.Mesh(new T.CircleGeometry(1.85, 24), new T.MeshStandardMaterial({ color: 0x405b63, roughness: 0.18, metalness: 0.25 }));
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.58;
    g.add(water);
    const column = new T.Mesh(new T.CylinderGeometry(0.22, 0.32, 1.2, 10), stone);
    column.position.y = 1.0;
    g.add(column);
    const bowl = new T.Mesh(new T.CylinderGeometry(0.65, 0.35, 0.28, 14), stone);
    bowl.position.y = 1.66;
    g.add(bowl);
    g.userData.water = water;
    return g;
  }

  // -------------------------------------------------------------------------
  // Constructor principal
  // -------------------------------------------------------------------------
  async function build(scene, options) {
    const opts = options || {};
    const quality = opts.quality || 'high';
    const lowDetail = quality === 'low';
    const onProgress = opts.onProgress || function () {};
    const rand = seeded(20261);

    const world = {
      scene,
      colliders: [],
      spots: {},
      trigger: {},
      lights: { pointLights: [], lanterns: [] },
      mood: 0,
      targetMood: 0,
      beaconActive: false,
      tops: [],
      kids: [],
      topSpin: 0,
      kidsPlaying: false,
      started: false
    };

    // --- objetivo de progreso ---
    const totalSteps = 7;
    let step = 0;
    function tick(label) {
      step++;
      onProgress(Math.min(1, step / totalSteps), label);
    }

    onProgress(0.02, 'Preparando la luz del valle');

    const P = window.MariangulaProps;
    function prop(name, fallback, opts3) {
      let obj = null;
      if (P && typeof P[name] === 'function') {
        try { obj = P[name](opts3 || {}); } catch (e) { obj = null; }
      }
      if (!obj) obj = fallback ? fallback(opts3 || {}) : null;
      if (!obj) return null;
      scene.add(obj);
      return obj;
    }

    // --- luces ---
    const hemi = new T.HemisphereLight(0x9aa6c9, 0x564435, 0.52);
    scene.add(hemi);
    world.lights.hemi = hemi;

    const sun = new T.DirectionalLight(0xffc08d, 2.25);
    sun.position.set(-42, 16, -12);
    sun.target.position.set(0, 0, 0);
    scene.add(sun.target);
    sun.castShadow = !lowDetail;
    sun.shadow.mapSize.width = quality === 'low' ? 1024 : 2048;
    sun.shadow.mapSize.height = quality === 'low' ? 1024 : 2048;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 160;
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 46;
    sun.shadow.camera.bottom = -46;
    sun.target.position.set(0, 0, 5);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);
    world.lights.sun = sun;

    const fill = new T.DirectionalLight(0x8ea8dd, 0.34);
    fill.position.set(34, 12, -26);
    scene.add(fill);
    world.lights.fill = fill;

    const rim = new T.DirectionalLight(0xb9c8ef, 0.40);
    rim.position.set(16, 9, 34);
    scene.add(rim);

    scene.fog = new T.FogExp2(0x9b8d99, 0.0118);
    world.fogDay = new T.Color(0x9b8d99);
    world.fogNight = new T.Color(0x1e2030);

    // --- texturas del suelo (se usan los dos assets entregados) ---
    const [soilImg, rockImg] = await Promise.all([
      loadImage('assets/textures/suelo_tierra_basecolor.jpg'),
      loadImage('assets/textures/suelo_roca_basecolor.jpg')
    ]);
    tick('Amasando la tierra del camino');

    const grassCanvas = makeGrassTexture(soilImg);
    const dirtCanvas = makeDirtTexture(soilImg);
    const cobbleCanvas = makeCobbleTexture();
    const stoneCanvas = makeStoneTexture();
    const woodCanvas = makeWoodTexture();

    const matGrass = new T.MeshStandardMaterial({
      map: canvasTexture(grassCanvas, 22, 22),
      roughness: 1.0,
      metalness: 0.0,
      color: 0xa8a58e
    });
    const matDirt = new T.MeshStandardMaterial({
      map: canvasTexture(dirtCanvas, 1.6, 1),
      roughness: 1.0,
      metalness: 0.0,
      color: 0xb5a794
    });
    const matDirtShoulder = new T.MeshStandardMaterial({
      map: canvasTexture(dirtCanvas, 1.2, 1),
      roughness: 1.0,
      metalness: 0.0,
      color: 0x9d8d7c
    });
    const matPlazaEarth = new T.MeshStandardMaterial({
      map: canvasTexture(dirtCanvas, 4.2, 4.2),
      roughness: 1.0,
      metalness: 0.0,
      color: 0xb8a58f
    });
    const matCobble = new T.MeshStandardMaterial({
      map: canvasTexture(cobbleCanvas, 5.6, 5.6),
      roughness: 0.94,
      metalness: 0.02,
      color: 0xa79e93
    });
    const streetCobbleMap = matCobble.map.clone();
    streetCobbleMap.needsUpdate = true;
    streetCobbleMap.repeat.set(1, 1);
    const matStreetCobble = matCobble.clone();
    matStreetCobble.map = streetCobbleMap;
    matStreetCobble.color = new T.Color(0xa79e93);
    const matStone = new T.MeshStandardMaterial({
      map: canvasTexture(stoneCanvas, 2, 1),
      roughness: 0.97,
      metalness: 0.0,
      color: 0xc4b9a9
    });
    const matWood = new T.MeshStandardMaterial({
      map: canvasTexture(woodCanvas, 1, 3),
      roughness: 0.88,
      metalness: 0.0,
      color: 0xcdb79e
    });
    world.materials = { matGrass, matDirt, matCobble, matStone, matWood };
    const dustTex = makeDustOverlayTexture();

    // --- cielo y montañas ---
    const sky = createSky(scene);
    world.sky = sky;
    const mountains = createMountains(scene);
    world.mountains = mountains;
    world.clouds = createClouds(scene);
    tick('Encendiendo el cielo de la cordillera');

    // --- terreno abierto ---
    const terrain = new T.Mesh(new T.CircleGeometry(120, 110), matGrass);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.045;
    terrain.receiveShadow = true;
    terrain.userData.noMerge = true;
    scene.add(terrain);
    world.terrain = terrain;

    // colinas lejanas para romper el horizonte plano
    // La silueta del valle la forman las montañas; el terreno queda libre para los cultivos.

    // --- camino serpenteante ---
    const pathPoints = [
      new T.Vector3(0, 0, 33), new T.Vector3(1.0, 0, 27), new T.Vector3(-0.9, 0, 20),
      new T.Vector3(0.4, 0, 13), new T.Vector3(0, 0, 4), new T.Vector3(-0.3, 0, -8),
      new T.Vector3(-1.1, 0, -20), new T.Vector3(0.2, 0, -31), new T.Vector3(0, 0, -47)
    ];
    const curve = new T.CatmullRomCurve3(pathPoints);
    const roadPts = curve.getPoints(150);
    const shoulder = new T.Mesh(ribbonGeometry(roadPts, 8.0, 0.006, 4.5), matDirtShoulder);
    shoulder.receiveShadow = true;
    shoulder.userData.noMerge = true;
    scene.add(shoulder);
    const road = new T.Mesh(ribbonGeometry(roadPts, 5.7, 0.016, 4.2), matDirt);
    road.receiveShadow = true;
    road.userData.noMerge = true;
    scene.add(road);

    // calle empedrada: desde la casa hasta la plaza
    const streetPts = roadPts.filter((p) => p.z >= 13.6);
    if (streetPts.length > 1) {
      const stoneStreet = new T.Mesh(ribbonGeometry(streetPts, 5.15, 0.028, 5.2), matStreetCobble);
      stoneStreet.receiveShadow = true;
      stoneStreet.userData.noMerge = true;
      scene.add(stoneStreet);

      const streetDustTex = dustTex.clone();
      streetDustTex.needsUpdate = true;
      streetDustTex.repeat.set(1, 2.4);
      const streetDustMat = new T.MeshBasicMaterial({
        map: streetDustTex,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        color: 0x8a7762
      });
      const streetDust = new T.Mesh(ribbonGeometry(streetPts, 5.0, 0.033, 6.0), streetDustMat);
      streetDust.renderOrder = 1;
      scene.add(streetDust);

      // bordillos de piedra que dibujan la calle
      for (let i = 4; i < streetPts.length - 2; i += 7) {
        const p = streetPts[i];
        const pn = streetPts[i + 1];
        const ang = Math.atan2(pn.x - p.x, pn.z - p.z);
        for (const side of [-1, 1]) {
          const curb = new T.Mesh(new T.BoxGeometry(0.24, 0.14, 1.45), matStone);
          curb.position.set(
            p.x + Math.cos(ang) * side * 2.72,
            0.07,
            p.z - Math.sin(ang) * side * 2.72
          );
          curb.rotation.y = ang;
          curb.castShadow = false;
          curb.receiveShadow = true;
          scene.add(curb);
        }
      }
    }

    // patio de la casa de Doña Carmen
    const courtyard = new T.Mesh(new T.CircleGeometry(8.2, 36), matDirt);
    courtyard.rotation.x = -Math.PI / 2;
    courtyard.position.set(0, 0.02, 30);
    courtyard.receiveShadow = true;
    courtyard.userData.noMerge = true;
    scene.add(courtyard);

    

    // plazoleta de tierra apisonada, con caminos de piedra
    const plaza = new T.Mesh(new T.CircleGeometry(15.6, 72), matPlazaEarth);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.026, 1);
    plaza.receiveShadow = true;
    plaza.userData.noMerge = true;
    scene.add(plaza);

    // sendero de piedra desde el portal hasta la fuente
    const pathMap = matCobble.map.clone();
    pathMap.needsUpdate = true;
    pathMap.repeat.set(0.82, 2.3);
    const matPathStone = matCobble.clone();
    matPathStone.map = pathMap;
    matPathStone.color = new T.Color(0x998f83);
    const stonePath = new T.Mesh(new T.PlaneGeometry(4.4, 13.2), matPathStone);
    stonePath.rotation.x = -Math.PI / 2;
    stonePath.position.set(0, 0.029, 11.4);
    stonePath.receiveShadow = true;
    stonePath.userData.noMerge = true;
    scene.add(stonePath);
    for (let zz = 16.8; zz >= 5.6; zz -= 1.32) {
      for (const side of [-1, 1]) {
        const edge = new T.Mesh(new T.BoxGeometry(0.18, 0.11, 1.12), matStone);
        edge.position.set(side * 2.32, 0.055, zz);
        edge.castShadow = false;
        edge.receiveShadow = true;
        scene.add(edge);
      }
    }

    // anillo de piedra alrededor de la fuente
    const ringMap = matCobble.map.clone();
    ringMap.needsUpdate = true;
    ringMap.repeat.set(2.6, 2.6);
    const matRingStone = matCobble.clone();
    matRingStone.map = ringMap;
    matRingStone.color = new T.Color(0x9c9286);
    const fountainRing = new T.Mesh(new T.RingGeometry(4.55, 6.45, 64), matRingStone);
    fountainRing.rotation.x = -Math.PI / 2;
    fountainRing.position.set(0, 0.03, 1);
    fountainRing.receiveShadow = true;
    fountainRing.userData.noMerge = true;
    scene.add(fountainRing);

    // prado perimetral: devuelve el verde y suaviza el borde de la plaza
    const edgeGrassMap = canvasTexture(grassCanvas, 6.5, 6.5);
    const matEdgeGrass = new T.MeshStandardMaterial({ map: edgeGrassMap, color: 0xa4ab90, roughness: 1 });
    const edgeGrass = new T.Mesh(new T.RingGeometry(13.85, 15.55, 72), matEdgeGrass);
    edgeGrass.rotation.x = -Math.PI / 2;
    edgeGrass.position.set(0, 0.028, 1);
    edgeGrass.receiveShadow = true;
    edgeGrass.userData.noMerge = true;
    scene.add(edgeGrass);

    const plazaRim = new T.Mesh(new T.RingGeometry(15.5, 16.4, 72), matStone);
    plazaRim.rotation.x = -Math.PI / 2;
    plazaRim.position.set(0, 0.03, 1);
    plazaRim.receiveShadow = true;
    plazaRim.userData.noMerge = true;
    scene.add(plazaRim);

    // veladura de tierra sobre el empedrado: quita el aire de baldosa perfecta
    const dustMat = new T.MeshBasicMaterial({
      map: dustTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      color: 0x8a7762
    });
    const dustOverlay = new T.Mesh(new T.CircleGeometry(15.55, 64), dustMat);
    dustOverlay.rotation.x = -Math.PI / 2;
    dustOverlay.position.set(0, 0.033, 1);
    dustOverlay.renderOrder = 1;
    dustOverlay.userData.noMerge = true;
    scene.add(dustOverlay);

    // borde de piedra bajo alrededor de la fuente
    const ringMat = new T.MeshStandardMaterial({ color: 0x7e7466, roughness: 1 });
    for (const r of [6.4, 6.53]) {
      const ring = new T.Mesh(new T.RingGeometry(r, r + 0.07, 64), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.034, 1);
      ring.receiveShadow = true;
      ring.userData.noMerge = true;
      scene.add(ring);
    }

    // --- cargando edificios y carro ---
    let cottageGltf = null, casaGltf = null, carGltf = null;
    const modelJobs = [];
    const cottageUrl = quality === 'low' ? 'assets/models/rustic_cottage_low.glb' : 'assets/models/rustic_cottage_opt.glb';
    const casaUrl = quality === 'low' ? 'assets/models/casa_adobe_low.glb' : 'assets/models/casa_adobe_opt.glb';
    const carUrl = quality === 'low' ? 'assets/models/carro_clasico_low.glb' : 'assets/models/carro_clasico.glb';
    modelJobs.push(loadGLTF(cottageUrl).then(g => { cottageGltf = g; }).catch(() => {}));
    modelJobs.push(loadGLTF(casaUrl).then(g => { casaGltf = g; }).catch(() => {}));
    modelJobs.push(loadGLTF(carUrl).then(g => { carGltf = g; }).catch(() => {}));
    await Promise.all(modelJobs);
    tick('Levantando los muros de adobe');

    function prepareModel(root, scale, opts2) {
      const o = opts2 || {};
      root.scale.setScalar(scale);
      root.position.set(o.x || 0, o.y || 0, o.z || 0);
      root.rotation.y = o.ry || 0;
      root.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = o.shadows !== false;
          child.receiveShadow = true;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.map) m.map.encoding = T.sRGBEncoding;
            if (m.normalMap) m.normalScale.set(0.65, 0.65);
            if (m.roughness !== undefined) m.roughness = Math.max(0.68, m.roughness);
            if (m.metalness !== undefined) m.metalness = Math.min(0.18, m.metalness);
          }
        }
      });
      return root;
    }

    function addAABB(x, z, hw, hd, label) {
      world.colliders.push({ type: 'box', x, z, hw, hd, label: label || 'edificio' });
    }

    // casa principal de Doña Carmen
    if (cottageGltf) {
      const mainHouse = prepareModel(cottageGltf.scene, 12.2, { x: 0, y: -0.35, z: 41, ry: Math.PI });
      scene.add(mainHouse);
      addAABB(0, 41, 5.2, 6.0, 'casa de Doña Carmen');
      // luz de puerta
      if (!lowDetail) {
        const doorLight = new T.PointLight(0xffa75e, 1.5, 9, 2.0);
        doorLight.position.set(0, 2.4, 35.1);
        scene.add(doorLight);
        world.lights.pointLights.push({ light: doorLight, base: 1.5, phase: 1.7 });
        world.lights.lanterns.push(doorLight);
      }
      // humo de la cocina
      world.smoke = createChimneySmoke(scene, new T.Vector3(-0.9, 4.6, 40.2));

      // casa lateral oeste (réplica)
      const west = prepareModel(cottageGltf.scene.clone(true), 9.2, { x: -12.5, y: -0.3, z: 23.5, ry: Math.PI / 2 });
      scene.add(west);
      addAABB(-12.5, 23.5, 5.6, 4.4, 'casa oeste');
    } else {
      const h = createColonialHouse({ w: 8, d: 7, h: 3.5, chimney: true });
      h.position.set(0, 0, 41);
      h.rotation.y = Math.PI;
      scene.add(h);
      addAABB(0, 41, 4.5, 4.2, 'casa de Doña Carmen');
    }

    // casa adobe del este, frente a la calle
    if (casaGltf) {
      const east = prepareModel(casaGltf.scene, 9.4, { x: 12.8, y: -0.28, z: 18.5, ry: -Math.PI / 2 });
      scene.add(east);
      addAABB(12.8, 18.5, 4.7, 4.1, 'casa este');
    }

    // casa este junto al patio (cottage reutilizada, más pequeña)
    if (cottageGltf) {
      const east2 = prepareModel(cottageGltf.scene.clone(true), 8.3, { x: 13.0, y: -0.3, z: 29.0, ry: -Math.PI / 2 });
      scene.add(east2);
      addAABB(13.0, 29.0, 4.1, 4.6, 'casa del este');
    }

    // capilla de la plazoleta
    const chapel = createChapel();
    chapel.position.set(-17.5, 0, -6.5);
    chapel.rotation.y = Math.PI / 2;
    scene.add(chapel);
    addAABB(-17.5, -6.5, 7.0, 5.3, 'capilla');
    if (!lowDetail) {
      const chapelLight = new T.PointLight(0xffb574, 0.9, 11, 2.0);
      chapelLight.position.set(-12.2, 3.5, -5.8);
      scene.add(chapelLight);
      world.lights.pointLights.push({ light: chapelLight, base: 0.9, phase: 3.1 });
      world.lights.lanterns.push(chapelLight);
    }

    // casa señorial del este de la plaza
    const casona = createColonialHouse({ w: 8.4, d: 7.2, h: 3.5, wall: 0xa56f4e, roof: 0x793d2e, balcony: true, windows: 3, sideBalcony: true, vines: true });
    casona.position.set(18.3, 0, -3.5);
    casona.rotation.y = -Math.PI / 2;
    scene.add(casona);
    addAABB(18.3, -3.5, 5.1, 5.0, 'casona');

    // casas menores de fondo
    const bgHouses = [
      { x: -20, z: 17, ry: 0.3, w: 6.5, d: 6, h: 2.9, wall: 0xa87352, roof: 0x773a2c, balcony: false, vines: false },
      { x: 22, z: 12.5, ry: -0.4, w: 6, d: 5.5, h: 3.0, wall: 0xae7a58, roof: 0x6f382b, balcony: false, vines: true, sideBalcony: true },
      { x: -22, z: -18, ry: 0.5, w: 6.8, d: 6.2, h: 3.0, wall: 0x9d6b4e, roof: 0x70382c, balcony: true, vines: true },
      { x: 24, z: -15, ry: -0.5, w: 6.2, d: 5.8, h: 3.1, wall: 0xa57451, roof: 0x753b2d, balcony: false, vines: true },
      { x: -27, z: 4, ry: Math.PI / 2, w: 6, d: 7.5, h: 2.9, wall: 0xb3825e, roof: 0x6b372c, balcony: false, vines: false }
    ];
    for (const b of bgHouses) {
      const h = createColonialHouse({
        w: b.w, d: b.d, h: b.h, wall: b.wall, roof: b.roof,
        balcony: b.balcony, windows: 2, vines: !!b.vines, sideBalcony: !!b.sideBalcony
      });
      h.position.set(b.x, 0, b.z);
      h.rotation.y = b.ry;
      scene.add(h);
      addAABB(b.x, b.z, b.w * 0.5 + 0.3, b.d * 0.5 + 0.3, 'casa del pueblo');
    }

    // casitas de labranza en el borde de los cultivos
    for (const f of [
      { x: -23, z: -32, ry: 0.35, w: 5.2, d: 4.2, h: 2.5, wall: 0xaf7a56, roof: 0x763d2e },
      { x: 24, z: -35, ry: -0.3, w: 4.8, d: 4.0, h: 2.4, wall: 0xa87552, roof: 0x6e392b }
    ]) {
      const farm = createColonialHouse({
        w: f.w, d: f.d, h: f.h, wall: f.wall, roof: f.roof,
        windows: 1, balcony: false, chimney: true, sideWindows: false,
        lantern: false, vines: false
      });
      farm.position.set(f.x, 0, f.z);
      farm.rotation.y = f.ry;
      scene.add(farm);
      addAABB(f.x, f.z, f.w * 0.5 + 0.2, f.d * 0.5 + 0.2, 'casa de labranza');
    }

    // pirca baja perimetral de la plaza (con aberturas al norte, sur, este, oeste)
    const wallSegments = [];
    const wallRadius = 16.6;
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      // aberturas
      if (Math.abs(Math.sin(a)) < 0.16 || Math.abs(Math.cos(a)) < 0.16) continue;
      const x = Math.cos(a) * wallRadius;
      const z = 1 + Math.sin(a) * wallRadius;
      const seg = new T.Mesh(new T.BoxGeometry(2.3, 0.72 + (i % 3) * 0.05, 0.48), matStone);
      seg.position.set(x, 0.36, z);
      seg.rotation.y = a + Math.PI / 2;
      seg.castShadow = false;
      seg.receiveShadow = true;
      scene.add(seg);
      wallSegments.push(seg);
      addAABB(x, z, 1.15, 0.42, 'pirca');
    }

    // muros del patio inicial (bajos, de pirca, con apertura al camino)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const wall = new T.Mesh(new T.BoxGeometry(0.5, 0.72, 1.6), matStone);
        wall.position.set(side * 5.7, 0.36, 25.4 + i * 2.1);
        wall.castShadow = false;
        wall.receiveShadow = true;
        scene.add(wall);
      }
      addAABB(side * 5.7, 28.5, 0.35, 4.5, 'muro del patio');
    }

    // portal de bienvenida: dos pilares de piedra y un arco de hierro discreto
    const gateStone = new T.MeshStandardMaterial({
      map: getStoneTexture(),
      color: 0xcfc3b1,
      roughness: 0.97
    });
    for (const x of [-3.5, 3.5]) {
      const base = new T.Mesh(new T.BoxGeometry(0.92, 0.22, 0.92), gateStone);
      base.position.set(x, 0.11, 18.8);
      base.castShadow = true;
      base.receiveShadow = true;
      scene.add(base);
      const post = new T.Mesh(new T.BoxGeometry(0.62, 2.15, 0.62), gateStone);
      post.position.set(x, 1.29, 18.8);
      post.castShadow = true;
      post.receiveShadow = true;
      scene.add(post);
      const cap = new T.Mesh(new T.BoxGeometry(0.86, 0.14, 0.86), matStone);
      cap.position.set(x, 2.43, 18.8);
      cap.castShadow = true;
      scene.add(cap);
    }
    // farol central colgado de la guirnalda
    const entryLantern = new T.Group();
    entryLantern.name = 'static_entryLantern';
    const entryIron = new T.MeshStandardMaterial({ color: 0x28231f, roughness: 0.55, metalness: 0.6 });
    const entryGlass = new T.MeshStandardMaterial({
      color: 0xffb066,
      emissive: 0xffa14e,
      emissiveIntensity: 1.7,
      roughness: 0.35
    });
    const chain = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.65, 5), entryIron);
    chain.position.y = -0.42;
    entryLantern.add(chain);
    const flame = new T.Mesh(new T.BoxGeometry(0.20, 0.30, 0.20), entryGlass);
    flame.position.y = -0.92;
    entryLantern.add(flame);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bar = new T.Mesh(new T.BoxGeometry(0.018, 0.38, 0.018), entryIron);
        bar.position.set(sx * 0.125, -0.92, sz * 0.125);
        entryLantern.add(bar);
      }
    }
    const topRim = new T.Mesh(new T.BoxGeometry(0.28, 0.03, 0.28), entryIron);
    topRim.position.y = -0.75;
    entryLantern.add(topRim);
    const bottomRim = new T.Mesh(new T.BoxGeometry(0.28, 0.03, 0.28), entryIron);
    bottomRim.position.y = -1.09;
    entryLantern.add(bottomRim);
    const entryCap = new T.Mesh(new T.ConeGeometry(0.28, 0.2, 4), entryIron);
    entryCap.position.y = -0.69;
    entryCap.rotation.y = Math.PI / 4;
    entryLantern.add(entryCap);
    entryLantern.position.set(0, 3.05, 18.8);
    scene.add(entryLantern);
    const entryLight = new T.PointLight(0xffb066, 1.65, 8, 2.0);
    entryLight.position.set(0, 2.2, 18.8);
    scene.add(entryLight);
    world.lights.pointLights.push({ light: entryLight, base: 1.65, phase: 4.1 });

    // macetas a los pies de los pilares
    for (const side of [-1, 1]) {
      const gatePot = prop('createFlowerPot', null, { color: 0xa5553a });
      if (gatePot) {
        gatePot.position.set(side * 4.35, 0, 19.55);
        gatePot.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      }
    }
    // la entrada queda enmarcada por los pilares y los banderines del pueblo

    // barda de piedra que separa la plaza de los cultivos
    for (let i = 0; i < 22; i++) {
      const x = -27 + i * 2.55;
      if (Math.abs(x) < 3.5) continue;
      const wall = new T.Mesh(new T.BoxGeometry(2.3, 0.48, 0.42), matStone);
      wall.position.set(x, 0.24, -21.5);
      wall.rotation.y = (i % 3 - 1) * 0.03;
      wall.castShadow = false;
      wall.receiveShadow = true;
      scene.add(wall);
    }

    // campos de cultivo al fondo
    const fieldTex = (() => {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#303d2a'; ctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 22) {
        ctx.fillStyle = y % 44 === 0 ? 'rgba(83,105,61,0.70)' : 'rgba(29,42,27,0.62)';
        ctx.fillRect(0, y, 512, 11);
      }
      addNoise(ctx, 512, 512, 1600, ['#7b7b48', '#5f7048', '#3c4b32', '#8b8150'], 1, 3, 0.32);
      return canvasTexture(c, 1, 1);
    })();
    const fieldMat = new T.MeshStandardMaterial({ map: fieldTex, roughness: 1 });
    for (const f of [
      { x: -39, z: 12, w: 20, d: 14, ry: 0.15 },
      { x: 39, z: -23, w: 22, d: 16, ry: -0.35 },
      { x: -36, z: -28, w: 18, d: 12, ry: 0.6 },
      { x: -19, z: -29, w: 15, d: 11, ry: 0.08 },
      { x: 19, z: -31, w: 15, d: 12, ry: -0.1 },
      { x: -9.5, z: -28, w: 12.5, d: 9.5, ry: 0.04 },
      { x: 9.5, z: -28, w: 12.5, d: 9.5, ry: -0.04 }
    ]) {
      const field = new T.Mesh(new T.PlaneGeometry(f.w, f.d), fieldMat);
      field.rotation.x = -Math.PI / 2;
      field.rotation.z = f.ry;
      field.position.set(f.x, 0.012, f.z);
      field.receiveShadow = true;
      field.userData.noMerge = true;
      scene.add(field);
    }

    // --- suelo especial entregado: barro seco bajo el carro ---
    const mudGltf = await loadGLTF('assets/models/suelo_barro.glb').catch(() => null);
    if (mudGltf) {
      const mud = mudGltf.scene;
      mud.scale.setScalar(0.52);
      mud.position.set(10.9, -0.22, 7.2);
      mud.rotation.y = -0.4;
      mud.traverse((c) => {
        if (c.isMesh) {
          c.receiveShadow = true;
          if (c.material) {
            if (c.material.map) c.material.map.encoding = T.sRGBEncoding;
            if (c.material.color) c.material.color.multiplyScalar(0.45);
            if (c.material.roughness !== undefined) c.material.roughness = 1;
          }
        }
      });
      scene.add(mud);
      world.mudPatch = mud;
    }
    tick('Colocando el empedrado y los suelos');

    // --- roca andina del suelo entregado: laderas texturizadas, integradas al valle ---
    const matRock = new T.MeshStandardMaterial({
      map: canvasTexture(rockImg, 4, 3),
      color: 0x8a7a6a,
      roughness: 1.0,
      metalness: 0.0
    });
    const hillGeo = new T.SphereGeometry(24, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
    // La roca se reserva para el borde del camino al cementerio, lejos de la plaza.
    matRock.color.setHex(0x6a6156);
    const cemeteryRock = new T.Mesh(hillGeo, matRock);
    cemeteryRock.scale.set(1.4, 0.16, 1.0);
    cemeteryRock.position.set(-13, -1.8, -59);
    cemeteryRock.rotation.y = 0.45;
    cemeteryRock.receiveShadow = true;
    cemeteryRock.userData.noMerge = true;
    scene.add(cemeteryRock);
    tick('Sembrando eucaliptos y capulíes');

    // --- naturaleza ---
    const nature = window.MariangulaNature;
    function addTree(type, x, z, scale, seed) {
      let tree;
      if (nature && nature.createTree) {
        tree = nature.createTree(type, { scale, seed, castShadow: true });
      } else {
        tree = new T.Group();
        const trunk = new T.Mesh(new T.CylinderGeometry(0.22, 0.35, 3.2, 7), new T.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 }));
        trunk.position.y = 1.6; trunk.castShadow = true; tree.add(trunk);
        const foliage = new T.Mesh(new T.SphereGeometry(2.4, 10, 8), new T.MeshStandardMaterial({ color: type === 'eucalipto' ? 0x45564c : 0x3f5038, roughness: 1, flatShading: true }));
        foliage.position.y = 4.1; foliage.scale.y = type === 'pino' ? 1.5 : 1;
        foliage.castShadow = true; tree.add(foliage);
      }
      tree.position.set(x, 0, z);
      scene.add(tree);
      const radius = type === 'eucalipto' ? 0.5 : 0.65;
      if (x * x + (z - 1) * (z - 1) < 19 * 19) {
        world.colliders.push({ type: 'circle', x, z, r: radius * Math.max(0.85, scale), label: 'árbol' });
      }
      return tree;
    }

    const treeSpots = [
      ['eucalipto', -6.5, 32.5, 1.05, 1],
      ['capuli', 13.6, 10.4, 1.0, 2],
      ['eucalipto', 22.5, 6.0, 0.92, 3],
      ['capuli', -11.8, 8.7, 0.98, 4],
      ['capuli', 10.0, -8.6, 0.9, 5],
      ['sauce', -14.2, -11.5, 1.0, 6],
      ['sauce', 15.5, -16.5, 0.92, 7],
      ['pino', -26, -22, 1.25, 8],
      ['pino', 29, -28, 1.1, 9],
      ['pino', -30, 28, 1.0, 10],
      ['capuli', 24, 23, 0.95, 11],
      ['eucalipto', -21, -3, 0.9, 12],
      ['pino', -20, -41, 1.05, 13],
      ['pino', -12, -47, 1.12, 14],
      ['pino', 11, -45, 1.0, 15],
      ['pino', 21, -39, 1.1, 16],
      ['pino', -32, -35, 0.95, 17],
      ['pino', 35, -41, 1.0, 18],
      ['capuli', -16, -30, 0.85, 19],
      ['capuli', 26, -31, 0.82, 20],
      ['capuli', 9.8, -4.8, 1.02, 21],
      ['capuli', -9.5, -5.8, 0.92, 22]
    ];
    for (const t of treeSpots) addTree(t[0], t[1], t[2], t[3], t[4]);

    // alcorques de piedra y flores alrededor de los árboles de la plaza
    for (const tp of [[13.6, 10.4], [9.8, -4.8], [-9.5, -5.8]]) {
      const alcorque = new T.Mesh(new T.RingGeometry(0.82, 1.12, 28), matStone);
      alcorque.rotation.x = -Math.PI / 2;
      alcorque.position.set(tp[0], 0.035, tp[1]);
      alcorque.receiveShadow = true;
      scene.add(alcorque);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const stone = new T.Mesh(new T.BoxGeometry(0.34, 0.18, 0.22), matStone);
        stone.position.set(tp[0] + Math.cos(a) * 0.97, 0.09, tp[1] + Math.sin(a) * 0.97);
        stone.rotation.y = -a;
        stone.castShadow = true;
        scene.add(stone);
      }
    }

    // vegetación baja
    function addGroundPlant(fn, name, x, z, scale, seed) {
      if (!nature || !nature[fn]) return null;
      const p = nature[fn]({ scale, seed });
      p.position.set(x, 0, z);
      scene.add(p);
      return p;
    }

    const grassSpots = [
      [-4.8, 30.2], [4.3, 27.2], [-2.9, 22.5], [3.8, 20.7], [-8.2, 16.4], [7.1, 15.8],
      [-13.0, 5.3], [12.2, 1.7], [-9.8, -3.8], [8.7, -6.5], [-4.0, -12.0], [5.4, -13.2],
      [-1.8, -17.2], [1.7, -24.5], [-4.3, -29.2], [4.1, -33.5], [-7.5, 3.2], [10.4, 7.4],
      [-15.4, 15.5], [17.0, 18.5], [-22.0, 10.2], [25.0, 3.6], [-19.5, -11.0], [20.5, -8.0],
      [-4.9, 8.8], [5.2, 8.0], [-7.2, -8.0], [7.4, -9.8], [-13.2, -7.0], [13.0, -10.5],
      [-2.2, 13.5], [2.4, 16.0], [10.2, 13.2], [-10.7, 13.0], [15.0, 3.0], [-15.2, -14.5]
    ];
    const grassList = lowDetail ? grassSpots.filter((s, i) => i % 2 === 0) : grassSpots;
    grassList.forEach((s, i) => addGroundPlant('createGrassClump', 'grass', s[0], s[1], 0.8 + (i % 4) * 0.12, 20 + i));
    const flowerSpots = [
      [-3.6, 29.6], [3.7, 28.0], [-9.1, 6.0], [11.0, 5.2], [-12.3, 3.1], [8.8, -4.8], [-4.0, -15.8], [4.7, 10.8],
      [-3.5, 3.9], [3.6, 4.1], [-3.2, -1.7], [3.4, -1.4], [-6.4, 1.2], [6.4, 1.8], [-1.9, 6.7], [1.6, 5.7],
      [13.7, 11.3], [9.0, 10.0], [-8.2, 9.2], [-10.8, -4.8], [12.4, -4.2], [-6.3, -13.2],
      [-12.8, -4.2], [-11.9, -9.5], [-20.8, -12.0], [14.0, 8.2], [8.0, 6.5], [-6.0, 7.5]
    ];
    const flowerList = lowDetail ? flowerSpots.filter((s, i) => i % 2 === 0) : flowerSpots;
    flowerList.forEach((s, i) => addGroundPlant('createFlowerPatch', 'flowers', s[0], s[1], 0.8 + (i % 3) * 0.2, 40 + i));
    const agaveSpots = [
      [-5.3, 31.0], [5.2, 26.0], [-10.4, 4.0], [13.6, 4.5], [-8.0, -9.0], [6.7, -14.0], [-14.0, 17.0],
      [7.3, 17.4], [-14.8, -3.0], [15.5, -6.2], [-3.4, -20.8], [4.2, -21.5],
      [-13.0, -11.2], [12.4, 16.0], [15.1, 1.5]
    ];
    const agaveList = lowDetail ? agaveSpots.filter((s, i) => i % 2 === 0) : agaveSpots;
    agaveList.forEach((s, i) => addGroundPlant('createAgave', 'agave', s[0], s[1], 0.9 + (i % 3) * 0.15, 60 + i));
    const rockSpots = [[-6.0, 19.0], [8.2, 16.2], [-15.4, -9.0], [15.7, -12.0], [-2.8, -26.0], [3.6, -31.0], [18.0, 4.2], [-18.5, 15.0]];
    const rockList = lowDetail ? rockSpots.filter((s, i) => i % 2 === 0) : rockSpots;
    rockList.forEach((s, i) => addGroundPlant('createRock', 'rock', s[0], s[1], 0.7 + (i % 3) * 0.2, 80 + i));
    const bushCount = lowDetail ? 8 : 14;
    for (let i = 0; i < bushCount; i++) {
      const angle = rand() * Math.PI * 2;
      const rad = 19 + rand() * 8;
      const bx = Math.cos(angle) * rad;
      const bz = 1 + Math.sin(angle) * rad;
      // despejar el eje del camino y la entrada de la plaza
      if (Math.abs(bx) < 6.5 && bz > -22 && bz < 25) continue;
      addGroundPlant('createBush', 'bush', bx, bz, 0.6 + rand() * 0.45, 90 + i);
    }
    tick('Puliendo la plazoleta');

    // --- props / amoblamiento ---
    // fuente central
    const fountain = prop('createStoneFountain', fallbackFountain, { radius: 2.1 });
    if (fountain) {
      fountain.position.set(0, 0, 1);
      fountain.scale.setScalar(1.6);
      const fountainMats = new Map();
      fountain.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        if (Array.isArray(child.material)) return;
        let clone = fountainMats.get(child.material);
        if (!clone) {
          clone = child.material.clone();
          if (clone.color) clone.color.multiplyScalar(0.72);
          clone.roughness = 1;
          fountainMats.set(child.material, clone);
        }
        child.material = clone;
      });
      world.fountain = fountain;
      world.colliders.push({ type: 'circle', x: 0, z: 1, r: 2.1, label: 'fuente' });
      if (fountain.userData && fountain.userData.water) world.fountainWater = fountain.userData.water;
    }

    // borde bajo de piedra alrededor de la fuente
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const curb = new T.Mesh(new T.BoxGeometry(1.28, 0.16, 0.26), matStone);
      curb.position.set(Math.cos(a) * 2.95, 0.09, 1 + Math.sin(a) * 2.95);
      curb.rotation.y = -a + Math.PI / 2;
      curb.castShadow = false;
      curb.receiveShadow = true;
      scene.add(curb);
    }
    // macetas en el anillo de piedra
    for (const a of [0.6, 3.8]) {
      const pot = prop('createFlowerPot', null, { color: 0xa5553a });
      if (pot) {
        pot.position.set(Math.cos(a) * 5.4, 0, 1 + Math.sin(a) * 5.4);
        pot.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      }
    }

    // faroles de la calle y la plaza
    const lanternSpots = [
      { x: -5.9, z: 30.1, s: 1.0 }, { x: 5.9, z: 23.2, s: 0.95 },
      { x: -5.6, z: 16.6, s: 0.95 }, { x: 5.1, z: 17.2, s: 0.95 },
      { x: -11.2, z: 2.2, s: 1.0 }, { x: 12.0, z: -1.0, s: 0.95 },
      { x: -3.3, z: -15.1, s: 0.9 }
    ];
    for (const l of lanternSpots) {
      const lan = fallbackLantern({ height: 3.2 * l.s, light: false });
      lan.position.set(l.x, 0, l.z);
      lan.rotation.y = Math.atan2(-l.x, -(l.z - 1));
      lan.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      scene.add(lan);
      world.colliders.push({ type: 'circle', x: l.x, z: l.z, r: 0.24, label: 'farol' });
    }

    

    // banco y macetas frente a la casa
    const bench = prop('createBench', null, { width: 2.0 });
    if (bench) {
      bench.position.set(-4.3, 0, 33.5);
      bench.rotation.y = 0.2;
      bench.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }
    const homePot = prop('createFlowerPot', null, { color: 0xa55337 });
    if (homePot) {
      homePot.position.set(3.8, 0, 32.2);
      homePot.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }

    // pequeño calvario y banco junto a la capilla
    const chapelCross = prop('createCross', null, { height: 2.1, moss: true, lean: -0.04 });
    if (chapelCross) {
      chapelCross.position.set(-12.9, 0, -4.6);
      chapelCross.rotation.y = 0.5;
    }
    const chapelBench = prop('createBench', null, { width: 1.8 });
    if (chapelBench) {
      chapelBench.position.set(-12.2, 0, -9.6);
      chapelBench.rotation.y = 1.2;
      chapelBench.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }
    const chapelPot = prop('createFlowerPot', null, { color: 0x8c4b35 });
    if (chapelPot) {
      chapelPot.position.set(-12.0, 0, -2.1);
      chapelPot.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }

    // banco frente a la fuente
    const plazaBench = prop('createBench', null, { width: 1.8 });
    if (plazaBench) {
      plazaBench.position.set(4.6, 0, -3.2);
      plazaBench.rotation.y = -0.9;
      plazaBench.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }
    const potSpots = [[11.2, 8.2], [-12.4, -3.2]];
    for (let i = 0; i < potSpots.length; i++) {
      const pot = prop('createFlowerPot', null, { color: i % 2 ? 0xa55337 : 0x8c4b35 });
      if (pot) {
        pot.position.set(potSpots[i][0], 0, potSpots[i][1]);
        pot.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      }
    }
    const hitching = prop('createHitchingPost', null, {});
    if (hitching) {
      hitching.position.set(-5.6, 0, 19.8);
      hitching.rotation.y = 1.0;
    }

    // mesas de mercado, sin toldos que tapen la plaza
    const stall1 = createMarketTable(0xb76242);
    stall1.position.set(-8.8, 0, -2.2);
    stall1.rotation.y = 0.55;
    scene.add(stall1);
    const stall2 = createMarketTable(0x55705d);
    stall2.position.set(11.3, 0, -10.2);
    stall2.rotation.y = -1.35;
    scene.add(stall2);
    world.colliders.push({ type: 'box', x: -8.8, z: -2.2, hw: 1.3, hd: 0.8, label: 'puesto' });
    world.colliders.push({ type: 'box', x: 11.3, z: -10.2, hw: 1.3, hd: 0.8, label: 'puesto' });

    // carrito de dulces (punto de misión)
    const candyCart = prop('createCandyCart', fallbackCandyCart, {});
    if (candyCart) {
      candyCart.position.set(7.2, 0, 4.1);
      candyCart.rotation.y = -0.85;
      world.candyCart = candyCart;
      world.colliders.push({ type: 'box', x: 7.2, z: 4.1, hw: 1.4, hd: 1.0, label: 'carrito de dulces' });
    }

    // niños y trompos en la plazoleta
    const kidsGroup = new T.Group();
    kidsGroup.position.set(-7.1, 0, 5.2);
    scene.add(kidsGroup);
    const cast = window.PlazaCast;
    const sources = ['boy', 'girl', 'rosa'];
    const [boy, girl, rosa] = await Promise.all(sources.map(id =>
      window.ProductionCast
        ? window.ProductionCast.load(id).catch(() => cast.actor(id))
        : Promise.resolve(cast.actor(id))
    ));
    boy.position.set(-.82, 0, -.38);
    girl.position.set(.75, 0, -.42);
    boy.rotation.y=.36;
    girl.rotation.y=-.35;
    kidsGroup.add(boy, girl);
    world.kids.push(boy, girl);
    rosa.position.set(7.9, 0, 2.79);
    rosa.rotation.y=-.27;
    scene.add(rosa);
    world.cast = { 'Niño': boy, 'Niña': girl, 'Doña Rosa': rosa };
    const castStations = [boy,girl,rosa].map(actor => ({
      actor, facing:actor.rotation.y, point:actor.getWorldPosition(new T.Vector3())
    }));
    let greetingAt = -Infinity;
    let greetedNearCart = false;
    const shortAngle = a => Math.atan2(Math.sin(a),Math.cos(a));
    function reactToPlayer(station, position, dt) {
      if (!position || !station.actor.visible) return;
      const a = station.actor, q = station.point;
      const dx = position.x-q.x, dz = position.z-q.z;
      const distance = Math.hypot(dx,dz);
      const focus = distance < 4.8 && distance > .42
        ? clamp(shortAngle(Math.atan2(dx,dz)-station.facing),-1.18,1.18) : 0;
      const turn = shortAngle(station.facing + focus - a.rotation.y);
      a.rotation.y += turn * (1-Math.exp(-3.1*dt));
      return distance;
    }
    world.actorPoint = function (name, height) {
      return world.cast[name].getWorldPosition(new T.Vector3()).setY(height);
    };
    world.castDirection = function (name, x, z) {
      const actor=world.cast[name], at=world.actorPoint(name,0);
      actor.rotation.y=Math.atan2(x-at.x,z-at.z);
    };
    world.cineSpeaker = '';
    world.rosaOffering = false;
    const parcel = new T.Mesh(
      new T.DodecahedronGeometry(.122, 0),
      new T.MeshStandardMaterial({color:0xc9a578, roughness:.94})
    );
    parcel.scale.set(1.18,.84,.81);
    parcel.visible=false;
    parcel.userData.noMerge=true;
    scene.add(parcel);
    world.candyParcel = function (u) {
      parcel.visible=u>=0 && u<1;
      if (!parcel.visible) return;
      parcel.position.set(7.53-1.13*u,.998+.27*Math.sin(Math.PI*u),3.60+1.52*u);
      parcel.rotation.set(.12,u*.72,-u*.29);
    };
    world.kidsGone = false;
    const topColors = [0xc65b41, 0xd5a13e, 0x7b8f57];
    for (let i = 0; i < 3; i++) {
      let top = null;
      if (P && P.createTop) {
        try { top = P.createTop({ colors: [topColors[i], 0xf2dfbd, 0x8f4a35], scale: 0.62 }); } catch (e) { top = null; }
      }
      if (!top) top = fallbackTop(topColors[i]);
      top.position.set(-0.55 + i * 0.65, 0.02, -0.9 + (i % 2) * 0.45);
      kidsGroup.add(top);
      world.tops.push(top);
    }
    // aro de tiza del juego
    const chalkRing = new T.Mesh(new T.RingGeometry(1.3, 1.37, 36), new T.MeshBasicMaterial({ color: 0xd9c8a2, transparent: true, opacity: 0.55, side: T.DoubleSide }));
    chalkRing.rotation.x = -Math.PI / 2;
    chalkRing.position.y = 0.045;
    kidsGroup.add(chalkRing);

    // posición de la interacción del trompo
    world.spots.kids = { x: -7.1, z: 5.2, r: 4.3, name: 'muchachos' };
    world.spots.candy = { x: 7.2, z: 4.1, r: 3.3, name: 'dulces' };
    world.spots.afterPurchase = { x: 2.8, z: -2.6, r: 1.85, name: 'paso de la plaza' };
    world.spots.car = { x: 10.9, z: 7.2, r: 4.0, name: 'carro viejo' };

    // perro y gallinas
    const dog = prop('createDog', null, {});
    if (dog) {
      dog.position.set(10.2, 0, 7.3);
      dog.rotation.y = -1.2;
      dog.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }
    const chicken = prop('createChicken', null, {});
    if (chicken) {
      chicken.position.set(5.8, 0, -0.8);
      chicken.rotation.y = 0.8;
      chicken.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }

    // ropa tendida y banderines
    const laundry = createSimpleLaundry(3.2, 2.35, [0xc98f89, 0xd6c39e, 0x94aebb, 0xcaa268]);
    laundry.position.set(-9.8, 0, 25.2);
    laundry.rotation.y = 0.34;
    scene.add(laundry);
    
    const banners = prop('createBannerLine', null, { length: 9.2, height: 3.25, count: 12, posts: true });
    if (banners) {
      banners.position.set(0, 0, 18.9);
    }

    // sacos y leña cerca de la casa
    const woodStack = prop('createFirewoodStack', null, {});
    if (woodStack) {
      woodStack.position.set(-3.8, 0, 36.3);
      woodStack.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }
    const corn = prop('createCornBundle', null, {});
    if (corn) {
      corn.position.set(4.4, 0, 35.8);
      corn.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    }
    for (const s of [[-5.0, 0, 38.2], [5.0, 0, 39.0]]) {
      const sack = prop('createSack', null, {});
      if (sack) {
        sack.position.set(s[0], 0, s[2]);
        sack.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      }
    }

    // --- el carro viejo, una sola vez y en su rincón de luz ---
    if (carGltf) {
      const car = carGltf.scene;
      car.scale.setScalar(1.0);
      car.position.set(10.9, 0.02, 7.2);
      car.rotation.y = 1.02;
      car.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.map) m.map.encoding = T.sRGBEncoding;
            if (m.color) m.color.multiplyScalar(0.94);
            if (m.roughness !== undefined) m.roughness = Math.min(0.88, Math.max(0.62, m.roughness));
            if (m.metalness !== undefined) m.metalness = Math.min(0.22, Math.max(0.06, m.metalness));
          }
        }
      });
      scene.add(car);
      world.car = car;

      // En modo fluido no hay sombras dinámicas: una mancha de contacto ancla el carro.
      if (lowDetail) {
        const sc = document.createElement('canvas');
        sc.width = sc.height = 128;
        const sctx = sc.getContext('2d');
        const sg = sctx.createRadialGradient(64, 64, 2, 64, 64, 62);
        sg.addColorStop(0, 'rgba(8,5,4,0.48)');
        sg.addColorStop(0.55, 'rgba(8,5,4,0.25)');
        sg.addColorStop(1, 'rgba(8,5,4,0)');
        sctx.fillStyle = sg;
        sctx.fillRect(0, 0, 128, 128);
        const carShadow = new T.Mesh(
          new T.PlaneGeometry(6.2, 3.9),
          new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false, opacity: 0.75 })
        );
        carShadow.rotation.x = -Math.PI / 2;
        carShadow.position.set(10.9, 0.035, 7.2);
        carShadow.renderOrder = 1;
        scene.add(carShadow);
      }
      world.colliders.push({ type: 'box', x: 10.9, z: 7.2, hw: 2.6, hd: 2.8, label: 'carro viejo' });

      // luz cálida y guirnalda: el carro como pequeño altar del pasado
      const carLight = new T.PointLight(0xffb06a, 2.6, 8.5, 2.0);
      carLight.position.set(12.9, 2.15, 4.8);
      carLight.castShadow = false;
      scene.add(carLight);
      world.lights.pointLights.push({ light: carLight, base: 2.6, phase: 2.2 });
      world.lights.lanterns.push(carLight);

      const carLantern = fallbackLantern({ height: 2.2, light: false });
      carLantern.position.set(13.9, 0, 9.3);
      carLantern.rotation.y = 2.3;
      carLantern.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      scene.add(carLantern);
      world.colliders.push({ type: 'circle', x: 13.9, z: 9.3, r: 0.28, label: 'farol' });
      const carSign = prop('createWoodenSign', null, { text: 'EL ABUELO', subtitle: 'aún recuerda el camino', postHeight: 1.45 });
      if (carSign) { carSign.position.set(7.7, 0.06, 7.9); carSign.rotation.y = -0.72; carSign.scale.setScalar(0.9); }
      addStringLights(scene, [
        new T.Vector3(8.6, 2.1, 8.9),
        new T.Vector3(9.7, 2.65, 7.9),
        new T.Vector3(11.0, 2.75, 7.2),
        new T.Vector3(12.4, 2.55, 6.6),
        new T.Vector3(13.5, 3.15, 10.3)
      ], world);
      // flores silvestres alrededor de las ruedas
      addGroundPlant('createFlowerPatch', 'flowers', 12.9, 8.6, 0.9, 71);
      addGroundPlant('createBush', 'bush', 13.2, 5.2, 0.8, 72);
      addGroundPlant('createAgave', 'agave', 14.2, 3.8, 0.85, 73);
    }

    // --- camino al cementerio: hito de misión y telón lejano ---
    const waystone = prop('createWaystone', null, {});
    if (waystone) {
      waystone.position.set(-1.5, 0, -36.7);
      scene.add(waystone);
    } else {
      const stone = new T.Mesh(new T.BoxGeometry(0.8, 1.35, 0.45), matStone);
      stone.position.set(-1.5, 0.67, -36.7);
      stone.rotation.y = 0.2;
      stone.castShadow = true;
      scene.add(stone);
    }
    // farol del hito
    const exitLantern = fallbackLantern({ height: 2.8, light: false });
    exitLantern.position.set(1.7, 0, -36.2);
    exitLantern.rotation.y = Math.PI;
    exitLantern.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    scene.add(exitLantern);
    const exitSign = prop('createWoodenSign', null, { text: 'CEMENTERIO', subtitle: 'San Diego', postHeight: 1.55 });
    if (exitSign) {
      exitSign.position.set(-2.3, 0.06, -35.9);
      exitSign.rotation.y = 0.12;
      exitSign.scale.setScalar(1.25);
    }

    // puerta lejana del cementerio (solo silueta)
    const cemeteryGroup = new T.Group();
    const cMat = new T.MeshStandardMaterial({ color: 0x4b4641, roughness: 0.98 });
    for (const x of [-2.2, 2.2]) {
      const pillar = new T.Mesh(new T.BoxGeometry(0.8, 3.3, 0.8), cMat);
      pillar.position.set(x, 1.65, 0);
      cemeteryGroup.add(pillar);
    }
    const lintel = new T.Mesh(new T.BoxGeometry(5.2, 0.6, 0.8), cMat);
    lintel.position.set(0, 3.4, 0);
    cemeteryGroup.add(lintel);
    const farCrossV = new T.Mesh(new T.BoxGeometry(0.18, 2.2, 0.18), cMat);
    farCrossV.position.set(0, 4.3, 0);
    const farCrossH = new T.Mesh(new T.BoxGeometry(1.2, 0.18, 0.18), cMat);
    farCrossH.position.set(0, 4.7, 0);
    cemeteryGroup.add(farCrossV, farCrossH);
    // Dos hojas de hierro: el encuadre de llegada usa la misma entrada que el juego.
    const steel = new T.MeshStandardMaterial({ color: 0x252a2e, roughness: .72, metalness: .34 });
    const bars = new T.BoxGeometry(.055, 2.85, .058);
    const rails = new T.BoxGeometry(1.79, .079, .085);
    const gates = [-1,1].map((side) => {
      const hinge = new T.Group();
      hinge.position.x = side*1.79;
      for (let i=0;i<8;i++) {
        const bar = new T.Mesh(bars, steel);
        bar.position.set(-side*(.095+i*.231),1.41,0);
        hinge.add(bar);
      }
      for (const y of [.51,1.49,2.58]) {
        const rail = new T.Mesh(rails, steel);
        rail.position.set(-side*.88,y,0);
        hinge.add(rail);
      }
      cemeteryGroup.add(hinge);
      return hinge;
    });
    // Al abrirse la reja se revela el campo santo, no el terreno vacío.
    const court = new T.Group();
    const plinth = new T.BoxGeometry(.96,.19,1.62);
    const longCross = new T.BoxGeometry(.12,1.14,.14);
    const shortCross = new T.BoxGeometry(.57,.12,.14);
    const stoneWall = new T.BoxGeometry(1.13,.39,.47);
    function cemeteryStone(geo,x,y,z) {
      const item = new T.Mesh(geo,cMat);
      item.position.set(x,y,z);
      court.add(item);
    }
    for (const [x,z] of [[-2.72,-3.8],[2.35,-5.1],[-2.14,-7.65],[2.82,-8.8]]) {
      cemeteryStone(plinth,x,.13,z);
      cemeteryStone(longCross,x,.65,z-.68);
      cemeteryStone(shortCross,x,.94,z-.68);
    }
    for (const side of [-1,1]) {
      for(let i=0;i<6;i++) {
        const block = new T.Mesh(stoneWall,cMat);
        block.rotation.y=Math.PI/2;
        block.position.set(side*4.5,.29,-3.1-i*1.03);
        court.add(block);
      }
    }
    const wick = new T.Mesh(new T.SphereGeometry(.034,8,6),
      new T.MeshBasicMaterial({color:0xffcc87}));
    wick.position.set(1.95,.285,-4.78);
    const graveLight = new T.PointLight(0xffa558,.48,2.3);
    graveLight.position.copy(wick.position);
    court.add(wick,graveLight);
    cemeteryGroup.add(court);
    const gateLight = new T.PointLight(0xffa259, 1.8, 6.3);
    gateLight.position.set(-2.08,2.36,.72);
    cemeteryGroup.add(gateLight);
    world.cemeteryGate = function (openness) {
      gates[0].rotation.y=openness*1.17;
      gates[1].rotation.y=-openness*.74;
    };
    cemeteryGroup.position.set(-0.4, -0.05, -46);
    cemeteryGroup.rotation.y = 0.05;
    cemeteryGroup.userData.noMerge = true;
    cemeteryGroup.traverse((o) => { o.userData.noMerge = true; });
    scene.add(cemeteryGroup);
    for (const x of [-7, -5.1, 4.8, 7.2]) {
      addTree('pino', x, -53 - Math.random() * 4, 0.9 + Math.random() * 0.25, 120 + x);
    }

    // baliza de misión (oculta hasta el pánico)
    const beacon = createBeacon(scene, new T.Vector3(-1.2, 0, -36.4));
    world.beacon = beacon;
    world.spots.exit = { x: -1.2, z: -36.4, r: 4.2, name: 'camino al cementerio' };
    world.trigger.plaza = { x: 0, z: 15.5, r: 5.5, once: true };
    world.start = { x: 0, z: 29.2, yaw: Math.PI };
    world.plazaCenter = new T.Vector3(0, 0, 1);
    world.kidsCenter = new T.Vector3(-7.1, 0, 5.2);
    world.candyCenter = new T.Vector3(7.2, 0, 4.1);
    world.carCenter = new T.Vector3(10.9, 0, 7.2);
    world.exitCenter = new T.Vector3(-1.2, 0, -36.4);
    world.bounds = { minX: -27, maxX: 27, minZ: -43, maxZ: 34.5 };

    // Dorso de los letreros: que ninguna cámara encuentre una tabla en blanco.
    scene.traverse((obj) => {
      if (obj.name === 'signFace' && obj.parent && obj.isMesh) {
        const back = obj.clone();
        back.position.z = -Math.abs(obj.position.z) - 0.002;
        back.rotation.y = Math.PI;
        obj.parent.add(back);
      }
    });

    // Compresión de la escena: mallas estáticas por material.
    // Reduce cientos de draw calls sin tocar árboles con viento, agua, telas ni personajes.
    const STATIC_GROUP_NAMES = new Set([
      'static_house', 'static_chapel', 'static_lantern', 'static_entryLantern',
      'static_laundry', 'static_marketTable', 'prop_candyCart',
      'prop_bench', 'prop_flowerPot', 'prop_clayPot', 'prop_woodenSign',
      'prop_cross', 'prop_hitchingPost', 'prop_firewoodStack', 'prop_cornBundle', 'prop_sack'
    ]);
    const PLANT_GROUP_NAMES = new Set([
      'pasto', 'flores_silvestres', 'agave', 'arbusto_retama', 'arbusto_mixto', 'roca_andina'
    ]);
    const staticWrapper = new T.Group();
    const plantWrapper = new T.Group();
    const toStatic = [];
    const toPlants = [];
    for (const child of [...scene.children]) {
      if (child === sky.mesh) continue;
      if (child.isMesh) {
        if (child.userData.noMerge) continue;
        if (child.material && child.material.transparent) continue;
        toStatic.push(child);
        continue;
      }
      if (child.isGroup && STATIC_GROUP_NAMES.has(child.name)) {
        toStatic.push(child);
        continue;
      }
      if (child.isGroup && PLANT_GROUP_NAMES.has(child.name)) {
        toPlants.push(child);
        continue;
      }
      // Los árboles lejanos dejan de mecerse, pero ganamos cientos de draw calls.
      if (child.isGroup && typeof child.name === 'string' && child.name.indexOf('arbol_') === 0) {
        const far = Math.hypot(child.position.x, child.position.z - 1) > 22;
        const heroStart = child.name === 'arbol_eucalipto' && child.position.z > 30;
        if (!heroStart && (child.name === 'arbol_pino' || far)) {
          toPlants.push(child);
        }
      }
    }
    for (const obj of toStatic) staticWrapper.add(obj);
    for (const obj of toPlants) plantWrapper.add(obj);
    scene.add(staticWrapper);
    scene.add(plantWrapper);
    mergeGroupByMaterial(staticWrapper, { castShadow: true, receiveShadow: true });
    mergeGroupByMaterial(plantWrapper, { castShadow: false, receiveShadow: true });
    world.staticWrapper = staticWrapper;
    world.plantWrapper = plantWrapper;

    // partículas ambientales
    world.dust = createDust(scene);
    world.fireflies = createFireflies(scene);
    world.stars = null; // el shader del cielo ya tiene estrellas
    world.birds = createBirds(scene);

    // viento / banderines y actualizaciones
    const sunDay = new T.Color(0xffc08d);
    const sunNight = new T.Color(0x8099ce);
    const hemiDaySky = new T.Color(0x9aa6c9);
    const hemiNightSky = new T.Color(0x333b59);
    const hemiDayGround = new T.Color(0x564435);
    const hemiNightGround = new T.Color(0x181620);

    world.update = function (dt, elapsed, ctx) {
      const cam = ctx && ctx.camera ? ctx.camera : null;
      if (sky.mesh && cam) sky.mesh.position.copy(cam.position);

      // transición orgánica atardecer -> noche de las 8
      world.mood += (world.targetMood - world.mood) * Math.min(1, dt * 0.55);
      const m = clamp(world.mood, 0, 1);
      sky.uniforms.uTime.value = elapsed;
      sky.uniforms.uNight.value = m;

      sun.intensity = lerp(2.25, 0.12, m);
      sun.color.copy(sunDay).lerp(sunNight, m);
      hemi.intensity = lerp(0.52, 0.24, m);
      hemi.color.copy(hemiDaySky).lerp(hemiNightSky, m);
      hemi.groundColor.copy(hemiDayGround).lerp(hemiNightGround, m);
      fill.intensity = lerp(0.34, 0.52, m);
      rim.intensity = lerp(0.40, 0.46, m);
      scene.fog.color.copy(world.fogDay).lerp(world.fogNight, m);
      scene.fog.density = lerp(0.0118, 0.0175, m);
      matGrass.color.setRGB(lerp(0.66, 0.34, m), lerp(0.65, 0.35, m), lerp(0.57, 0.42, m));
      matDirt.color.setRGB(lerp(0.72, 0.40, m), lerp(0.67, 0.37, m), lerp(0.60, 0.40, m));
      matCobble.color.setRGB(lerp(0.72, 0.41, m), lerp(0.69, 0.40, m), lerp(0.64, 0.43, m));
      for (const layer of mountains.layers) {
        if (layer.material) layer.material.color.setRGB(1 - m * 0.70, 1 - m * 0.68, 1 - m * 0.56);
      }
      if (world.beacon) beacon.update(dt, elapsed, world.beaconActive);

      // luces
      const flicker = 0.88 + Math.sin(elapsed * 8.7) * 0.06 + Math.sin(elapsed * 19.3 + 1.2) * 0.03;
      for (const l of world.lights.pointLights) {
        l.light.intensity = l.base * flicker * (0.75 + m * 0.75);
      }

      if (world.fountainWater && world.fountainWater.material) {
        world.fountainWater.material.opacity = 0.85 + Math.sin(elapsed * 2) * 0.05;
      }
      if (nature && nature.update) nature.update(elapsed, dt);
      if (P && P.update) P.update(elapsed, dt);
      if (world.smoke) updateSmoke(world.smoke, dt, elapsed);
      if (world.clouds) world.clouds.group.rotation.y += dt * 0.0016;
      updateDust(world.dust, dt, elapsed);
      updateFireflies(world.fireflies, dt, elapsed, m);
      updateBirds(world.birds, dt, elapsed);
      if (world.topSpin > 0) {
        world.topSpin = Math.max(0, world.topSpin - dt * 0.28);
        for (const top of world.tops) {
          if (!top) continue;
          if (top.userData && typeof top.userData.spin === 'function') {
            top.userData.spin(world.topSpin * 22);
          } else if (top.rotation) {
            top.rotation.y += dt * (8 + world.topSpin * 28);
          }
        }
      }
      kidsGroup.visible = !world.kidsGone;
      const observer=ctx?.playerPosition;
      if (!world.kidsGone && observer) {
        reactToPlayer(castStations[0],observer,dt);
        reactToPlayer(castStations[1],observer,dt);
      }
      const vendorDistance = reactToPlayer(castStations[2],observer,dt);
      if (vendorDistance !== undefined && vendorDistance < 3.35 && !greetedNearCart) {
        greetingAt=elapsed;
        greetedNearCart=true;
      } else if (vendorDistance > 4.25) {
        greetedNearCart=false;
      }
      const vendorGesture = world.rosaOffering ||
        (observer && greetedNearCart && elapsed-greetingAt<1.75);
      if (!world.kidsGone) {
        boy.userData.acting(elapsed, world.cineSpeaker==='Niño', world.kidsPlaying?'play':'idle', .14);
        girl.userData.acting(elapsed+.6, world.cineSpeaker==='Niña', world.kidsPlaying?'play':'idle', -.2);
      }
      rosa.userData.acting(elapsed+.3, world.cineSpeaker==='Doña Rosa', vendorGesture?'offer':'idle', -.18);

    };

    world.setMood = function (value, instant) {
      world.targetMood = clamp(value, 0, 1);
      if (instant) world.mood = world.targetMood;
    };

    world.setMissionBeacon = function (target) {
      world.beaconActive = !!target;
      beacon.group.visible = !!target;
      if (target) beacon.group.position.set(target.x, 0, target.z);
    };
    world.setBeacon = function (on) {
      world.setMissionBeacon(on ? world.spots.exit : null);
    };

    world.spinTop = function (speed) {
      world.topSpin = Math.max(world.topSpin, speed || 1);
      for (const top of world.tops) {
        if (!top || !top.userData) continue;
        top.userData.spinSpeed = speed || 1;
        if (typeof top.userData.spin === 'function') {
          top.userData.spin((speed || 1) * 22);
        }
      }
    };

    world.stopTops = function () {
      world.topSpin = 0;
      for (const top of world.tops) {
        if (!top || !top.userData) continue;
        top.userData.spinSpeed = 0;
        if (typeof top.userData.spin === 'function') top.userData.spin(0);
      }
    };

    world.setKidsPlaying = function (playing) {
      world.kidsPlaying = !!playing;
    };

    world.setMood(0, true);
    world.setBeacon(false);
    world.ready = true;
    tick('Abriendo las puertas del valle');
    return world;
  }

  // -------------------------------------------------------------------------
  // Efectos: humo, polvo, luciérnagas, aves, guirnalda, baliza
  // -------------------------------------------------------------------------
  function createChimneySmoke(scene, origin) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, 'rgba(196,180,168,0.55)');
    g.addColorStop(0.45, 'rgba(156,140,134,0.22)');
    g.addColorStop(1, 'rgba(125,112,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new T.CanvasTexture(c);
    const sprites = [];
    for (let i = 0; i < 7; i++) {
      const mat = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.15, color: 0xc2b2a6 });
      const s = new T.Sprite(mat);
      s.position.set(origin.x + (Math.random() - 0.5) * 0.5, origin.y + Math.random() * 2.4, origin.z + (Math.random() - 0.5) * 0.5);
      s.scale.setScalar(1.6 + Math.random() * 1.5);
      scene.add(s);
      sprites.push({ sprite: s, baseX: s.position.x, baseZ: s.position.z, phase: Math.random() * 10, speed: 0.25 + Math.random() * 0.2 });
    }
    return { sprites, origin };
  }

  function updateSmoke(smoke, dt, elapsed) {
    for (const s of smoke.sprites) {
      const p = s.sprite.position;
      p.y += dt * s.speed;
      p.x = s.baseX + Math.sin(elapsed * 0.3 + s.phase) * 0.65 + (p.y - smoke.origin.y) * 0.05;
      p.z = s.baseZ + Math.cos(elapsed * 0.25 + s.phase) * 0.4;
      const height = p.y - smoke.origin.y;
      s.sprite.material.opacity = Math.max(0, 0.16 * (1 - height / 7));
      s.sprite.scale.setScalar(1.4 + height * 0.28);
      if (height > 6.5) {
        p.y = smoke.origin.y + 0.1;
        p.x = s.baseX;
        p.z = s.baseZ;
      }
    }
  }

  function createDust(scene) {
    const count = 150;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 48;
      positions[i * 3 + 1] = 0.2 + Math.random() * 5.5;
      positions[i * 3 + 2] = 15 + (Math.random() - 0.5) * 52;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(positions, 3));
    const mat = new T.PointsMaterial({ color: 0xe8c49b, size: 0.045, transparent: true, opacity: 0.22, depthWrite: false, blending: T.AdditiveBlending });
    const points = new T.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);
    return { points, positions, phases };
  }

  function updateDust(dust, dt, elapsed) {
    const p = dust.positions;
    for (let i = 0; i < p.length / 3; i++) {
      p[i * 3] += dt * 0.11;
      p[i * 3 + 1] += Math.sin(elapsed * 0.7 + dust.phases[i]) * dt * 0.05;
      p[i * 3 + 2] -= dt * 0.06;
      if (p[i * 3] > 24) p[i * 3] = -24;
      if (p[i * 3 + 2] < -12) p[i * 3 + 2] = 42;
    }
    dust.points.geometry.attributes.position.needsUpdate = true;
    dust.points.material.opacity = 0.16 + Math.sin(elapsed * 0.4) * 0.04;
  }

  function createFireflies(scene) {
    const count = 90;
    const positions = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = 0.2 + Math.random() * 2.2;
      positions[i * 3 + 2] = 1 + (Math.random() - 0.5) * 30;
      phase[i] = Math.random() * 10;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(positions, 3));
    const mat = new T.PointsMaterial({ color: 0xffd27f, size: 0.09, transparent: true, opacity: 0.0, depthWrite: false, blending: T.AdditiveBlending });
    const points = new T.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);
    return { points, positions, phase };
  }

  function updateFireflies(fireflies, dt, elapsed, mood) {
    const p = fireflies.positions;
    for (let i = 0; i < p.length / 3; i++) {
      p[i * 3] += Math.sin(elapsed * 0.5 + fireflies.phase[i]) * dt * 0.06;
      p[i * 3 + 1] += Math.sin(elapsed * 0.9 + fireflies.phase[i] * 1.7) * dt * 0.04;
    }
    fireflies.points.geometry.attributes.position.needsUpdate = true;
    fireflies.points.material.opacity = mood * (0.32 + Math.sin(elapsed * 2.1) * 0.09);
  }

  function createBirds(scene) {
    const group = new T.Group();
    const mat = new T.LineBasicMaterial({ color: 0x2e2c33, transparent: true, opacity: 0.55 });
    const birds = [];
    for (let i = 0; i < 7; i++) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute([-0.28, 0, 0, 0, 0.08, 0, 0.28, 0, 0], 3));
      const bird = new T.Line(geo, mat);
      bird.position.set(-30 + Math.random() * 60, 16 + Math.random() * 12, -50 - Math.random() * 45);
      bird.userData = { phase: Math.random() * 10, speed: 4 + Math.random() * 3 };
      group.add(bird);
      birds.push(bird);
    }
    scene.add(group);
    return { group, birds };
  }

  function updateBirds(birds, dt, elapsed) {
    for (const b of birds.birds) {
      b.position.x += dt * b.userData.speed;
      if (b.position.x > 40) b.position.x = -40;
      b.position.y += Math.sin(elapsed * 0.7 + b.userData.phase) * dt * 0.08;
      b.rotation.z = Math.sin(elapsed * 3 + b.userData.phase) * 0.12;
    }
  }

  function addStringLights(scene, points, world) {
    const bulbs = [];
    const mat = new T.MeshBasicMaterial({ color: 0xffcf92 });
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const segments = 7;
      for (let s = 0; s <= segments; s++) {
        const t = s / segments;
        const x = lerp(a.x, b.x, t);
        const z = lerp(a.z, b.z, t);
        const sag = Math.sin(t * Math.PI) * 0.25;
        const y = lerp(a.y, b.y, t) - sag;
        const bulb = new T.Mesh(new T.SphereGeometry(0.035, 6, 4), mat);
        bulb.position.set(x, y, z);
        scene.add(bulb);
        bulbs.push(bulb);
      }
    }
    world.stringLights = bulbs;
  }

  function createBeacon(scene, position) {
    const group = new T.Group();
    group.position.copy(position);
    group.visible = false;
    const ringMat = new T.MeshBasicMaterial({ color: 0xffca86, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false });
    const ring = new T.Mesh(new T.RingGeometry(1.0, 1.24, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    const beamMat = new T.MeshBasicMaterial({ color: 0xffc27d, transparent: true, opacity: 0.075, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
    const beam = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 5, 12, 1, true), beamMat);
    beam.position.y = 2.5;
    beam.visible = false;
    group.add(beam);

    const wisp = new T.Sprite(new T.SpriteMaterial({
      map: makeGlowTexture(),
      color: 0xffd8a0,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: T.AdditiveBlending
    }));
    wisp.scale.setScalar(1.35);
    wisp.position.y = 1.6;
    group.add(wisp);

    const beaconLight = new T.PointLight(0xffb066, 0, 12, 2.0);
    beaconLight.position.set(0, 2.2, 0);
    group.add(beaconLight);

    scene.add(group);
    return {
      group, ring, beam, wisp, light: beaconLight,
      update: function (dt, elapsed, active) {
        beaconLight.intensity = active ? 1.8 + Math.sin(elapsed * 7.1) * 0.18 + Math.sin(elapsed * 17.3) * 0.08 : 0;
        if (!active) return;
        ring.scale.setScalar(1 + Math.sin(elapsed * 2.4) * 0.08);
        ring.material.opacity = 0.38 + Math.sin(elapsed * 3.1) * 0.14;
        wisp.position.y = 1.55 + Math.sin(elapsed * 1.5) * 0.16;
        wisp.material.opacity = 0.55 + Math.sin(elapsed * 2.7) * 0.2;
      }
    };
  }

  function makeGlowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,240,210,1)');
    g.addColorStop(0.22, 'rgba(255,205,145,0.75)');
    g.addColorStop(0.55, 'rgba(255,170,95,0.18)');
    g.addColorStop(1, 'rgba(255,150,70,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  window.MariangulaWorld = { build };
})();