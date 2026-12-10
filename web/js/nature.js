/**
 * @file web/js/nature.js
 * @description Vegetación andina procedural, estilizada-realista y optimizada para móvil.
 *              Cuatro especies de árbol (eucalipto, capulí, sauce, pino), arbustos, agaves,
 *              matas de pasto, flores silvestres y rocas facetadas. El follaje usa texturas
 *              procedurales generadas en canvas y vertex colors; no hay archivos externos.
 *              Requiere Three.js r128 cargado globalmente (window.THREE), sin módulos ES.
 *
 *              window.MariangulaNature = {
 *                TREE_TYPES,
 *                createTree(type, options),   // { scale, seed, castShadow, autumn }
 *                createBush(options),         // { type: 'retama' | 'mixto', scale, seed, castShadow, autumn }
 *                createAgave(options),        // { scale, seed, castShadow }
 *                createGrassClump(options),   // { scale, seed, castShadow, autumn }
 *                createFlowerPatch(options),  // { scale, seed, castShadow }
 *                createRock(options),         // { scale, seed, castShadow }
 *                update(elapsed, dt)
 *              }
 *
 *              Por defecto castShadow = true en árboles, arbustos, agave y rocas;
 *              false en pasto y flores para aligerar móvil. scale = 1 y seed aleatoria.
 */

(function () {
  'use strict';

  if (typeof window === 'undefined' || !window.THREE) {
    if (typeof console !== 'undefined') {
      console.error('[MariangulaNature] Necesita Three.js r128 como global (window.THREE).');
    }
    return;
  }

  var THREE = window.THREE;

  // =========================================================================
  // 1. CONSTANTES, PALETAS Y CACHÉS
  // =========================================================================

  var TAU = Math.PI * 2;
  var UP = new THREE.Vector3(0, 1, 0);

  var TREE_TYPES = ['eucalipto', 'capuli', 'sauce', 'pino'];
  var TREE_HEIGHTS = {
    eucalipto: [11, 15],
    capuli: [5, 7],
    sauce: [6, 8],
    pino: [9, 13]
  };
  var TREE_VARIANTS = 3;
  var DETAIL_VARIANTS = 3;

  // Tonos de follaje: del interior oscuro al borde seco/cálido (5 tonos por especie).
  var SPECIES_COLORS = {
    eucalipto: {
      leaf: [0x2b4437, 0x35513e, 0x415c43, 0x526a4c, 0x6b7d5b],
      autumn: [0x4a4828, 0x5f4d2b, 0x745b32, 0x896c3d, 0x9f804f],
      bark: [0x998a75, 0xb0a087, 0x7c6e5c, 0xbfae93]
    },
    capuli: {
      leaf: [0x1c3322, 0x263f2a, 0x304b31, 0x3e5a39, 0x546b44],
      autumn: [0x48291a, 0x5f341c, 0x754221, 0x8a5229, 0x9f6a3d],
      bark: [0x40342b, 0x534238, 0x312821, 0x655040]
    },
    sauce: {
      leaf: [0x314a33, 0x3f5b3c, 0x4e6c46, 0x5f7d51, 0x758f61],
      autumn: [0x6a5027, 0x80602e, 0x977237, 0xad8744, 0xc19f5b],
      bark: [0x493628, 0x5a4332, 0x3a2b21, 0x6b513d]
    },
    pino: {
      leaf: [0x102018, 0x172c1e, 0x1f3826, 0x29452e, 0x3e5837],
      autumn: [0x1b271a, 0x28301d, 0x373722, 0x464228, 0x5b5433],
      bark: [0x452e22, 0x583c2b, 0x37251d, 0x674a35]
    },
    retama: {
      leaf: [0x2f462b, 0x3b5432, 0x48633a, 0x567342, 0x6b854f],
      autumn: [0x5b582f, 0x6e6836, 0x80773e, 0x938c4a, 0xa59a59],
      bark: [0x4e3f31, 0x5f4c3b, 0x3e3127, 0x705c47]
    },
    mixto: {
      leaf: [0x293f27, 0x354c2c, 0x415b34, 0x4f6b3d, 0x637d49],
      autumn: [0x533823, 0x69452a, 0x7c532e, 0x906637, 0xa67b46],
      bark: [0x4f4033, 0x604c3d, 0x403329, 0x725e4b]
    }
  };

  var GRASS_COLORS = {
    green: [0x3f4a2d, 0x4c5831, 0x5b6738, 0x6c7540, 0x85864d],
    autumn: [0x6a542e, 0x7d6437, 0x907540, 0xa3894e, 0xb8a061]
  };
  var AGAVE_COLORS = [0x4b8275, 0x578f80, 0x649b8a, 0x76ab97, 0xb6b18b];
  var AGAVE_DRY = [0x5c4c34, 0x6a573c, 0x7a6445];
  var FLOWER_PETALS = [0xdcd5c1, 0xcf9720, 0x8f1742, 0xe8dfc9, 0xbca98e];
  var FLOWER_CENTER = [0xb57f1c, 0xc7982d, 0x8f6515];
  var FLOWER_GREEN = [0x4b5e3b, 0x596c44, 0x687a4e];
  var FRUIT_COLORS = [0x4b0d17, 0x64121f, 0x7d1c29, 0x942b37];
  var ROCK_COLORS = [0x544e44, 0x63584b, 0x706456, 0x47423a, 0x5e5c3c, 0x7a6e5c];

  var geometryCache = Object.create(null);
  var materialCache = Object.create(null);
  var templateCache = Object.create(null);
  var colorCache = Object.create(null);
  var textureCache = Object.create(null);
  var hasCanvas = typeof document !== 'undefined' && typeof document.createElement === 'function';
  var warned = Object.create(null);
  var windTargets = [];
  var windClock = 0;

  var scratchPos = new THREE.Vector3();
  var scratchScale = new THREE.Vector3();
  var scratchEuler = new THREE.Euler();
  var scratchQuat = new THREE.Quaternion();
  var alignDir = new THREE.Vector3();
  var alignQuat = new THREE.Quaternion();
  var alignPos = new THREE.Vector3();
  var alignScale = new THREE.Vector3();
  var normalScratch = new THREE.Matrix3();

  function warnOnce(key, message) {
    if (!warned[key]) {
      warned[key] = true;
      console.warn('[MariangulaNature] ' + message);
    }
  }

  function hashString(text) {
    var h = 2166136261 >>> 0;
    var str = String(text);
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // PRNG determinista (mulberry32): mismo seed => misma planta.
  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randRange(rng, min, max) {
    return min + rng() * (max - min);
  }

  function getColors(key, hexes) {
    var colors = colorCache[key];
    if (!colors) {
      colors = [];
      for (var i = 0; i < hexes.length; i++) {
        // r128 no gestiona el color de vertex colors: los pasamos a lineal
        // para que, con outputEncoding = sRGBEncoding, conserven su riqueza.
        colors.push(new THREE.Color(hexes[i]).convertSRGBToLinear());
      }
      colorCache[key] = colors;
    }
    return colors;
  }

  function getPalette(type, autumn) {
    var spec = SPECIES_COLORS[type];
    return {
      leaf: getColors(type + (autumn ? '_autumn' : '_leaf'), autumn ? spec.autumn : spec.leaf),
      bark: getColors(type + '_bark', spec.bark)
    };
  }

  function getMaterial(key, factory) {
    if (!materialCache[key]) materialCache[key] = factory();
    return materialCache[key];
  }

  function getFoliageMaterial(type, autumn) {
    return getMaterial('foliage_' + type + (autumn ? '_autumn' : ''), function () {
      var emission = {
        eucalipto: 0x131b10,
        capuli: 0x1a120c,
        sauce: 0x1e190b,
        pino: 0x0b120d,
        retama: 0x131b0e,
        mixto: 0x14180c
      }[type] || 0x14120c;
      var roughness = type === 'pino' ? 0.94 : (type === 'eucalipto' ? 0.78 : 0.87);
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: roughness,
        metalness: 0.0,
        side: THREE.DoubleSide,
        flatShading: type === 'pino',
        emissive: new THREE.Color(emission).convertSRGBToLinear(),
        emissiveIntensity: autumn ? 0.04 : 0.028,
        dithering: true
      });
    });
  }

  function getBarkMaterial(type) {
    return getMaterial('bark_' + type, function () {
      var barkTexture = getBarkTexture();
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: barkTexture || null,
        vertexColors: true,
        roughness: type === 'eucalipto' ? 0.74 : (type === 'pino' ? 0.94 : 0.88),
        metalness: 0.0,
        dithering: true
      });
    });
  }

  function getDetailLeafMaterial() {
    return getMaterial('detail_leaf', function () {
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.0,
        side: THREE.DoubleSide,
        emissive: new THREE.Color(0x111006).convertSRGBToLinear(),
        emissiveIntensity: 0.035,
        dithering: true
      });
    });
  }

  function getAgaveMaterial() {
    return getMaterial('agave', function () {
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.56,
        metalness: 0.02,
        side: THREE.DoubleSide,
        emissive: new THREE.Color(0x17352c).convertSRGBToLinear(),
        emissiveIntensity: 0.10,
        dithering: true
      });
    });
  }

  function getFlowerMaterial() {
    return getMaterial('flower', function () {
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.58,
        metalness: 0.0,
        side: THREE.DoubleSide,
        emissive: new THREE.Color(0x2a1210).convertSRGBToLinear(),
        emissiveIntensity: 0.16,
        dithering: true
      });
    });
  }

  function getFruitMaterial() {
    return getMaterial('fruit', function () {
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.58,
        metalness: 0.0,
        emissive: new THREE.Color(0x160407).convertSRGBToLinear(),
        emissiveIntensity: 0.04
      });
    });
  }

  function getRockMaterial() {
    return getMaterial('rock', function () {
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.96,
        metalness: 0.02,
        flatShading: true
      });
    });
  }

  function readOptions(options, defaultCastShadow) {
    if (!options || typeof options !== 'object') options = {};
    var numericScale = Number(options.scale);
    var scale = isFinite(numericScale) && numericScale > 0 ? numericScale : 1;
    scale = Math.max(0.05, Math.min(scale, 20));

    var numericSeed = Number(options.seed);
    var seed = (options.seed !== undefined && options.seed !== null && isFinite(numericSeed))
      ? (numericSeed >>> 0)
      : ((Math.random() * 4294967296) >>> 0);

    return {
      scale: scale,
      seed: seed,
      castShadow: options.castShadow === undefined ? defaultCastShadow !== false : !!options.castShadow,
      autumn: options.autumn === true
    };
  }

  function cachedGeometry(key, factory) {
    var geo = geometryCache[key];
    if (!geo) {
      geo = factory();
      geometryCache[key] = geo;
    }
    return geo;
  }

  // =========================================================================
  // 2. GEOMETRÍA COMPARTIDA (todo se cachea; no hay texturas)
  // =========================================================================

  function getLeafGeometry() {
    return cachedGeometry('leaf', function () {
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
        0, 0, 0,
        -0.5, -0.42, 0.03,
        0, -0.52, -0.13,
        0.5, -0.42, 0.03,
        0, -1.0, -0.02
      ]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]);
      g.computeVertexNormals();
      return g;
    });
  }

  function getWillowLeafGeometry() {
    return cachedGeometry('willow_leaf', function () {
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
        0, 0, 0,
        0.5, -0.4, 0.03,
        0, -1.0, -0.02,
        -0.5, -0.4, 0.03
      ]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      g.computeVertexNormals();
      return g;
    });
  }

  function getAgaveLeafGeometry() {
    return cachedGeometry('agave_leaf', function () {
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
        -0.18, 0.0, 0.03, 0.0, 0.0, -0.06, 0.18, 0.0, 0.03,
        -0.32, 0.55, 0.05, 0.0, 0.64, -0.24, 0.32, 0.55, 0.05,
        -0.13, 0.86, 0.03, 0.0, 0.94, -0.09, 0.13, 0.86, 0.03,
        0.0, 1.0, 0.0
      ]), 3));
      g.setIndex([
        0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4,
        3, 4, 7, 3, 7, 6, 4, 5, 8, 4, 8, 7,
        6, 7, 9, 7, 8, 9
      ]);
      g.computeVertexNormals();
      return g;
    });
  }

  function getGrassBladeGeometry() {
    return cachedGeometry('grass_blade', function () {
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
        -0.5, 0.0, 0.0, 0.5, 0.0, 0.0,
        -0.38, 0.34, 0.02, 0.38, 0.34, 0.02,
        -0.24, 0.68, 0.07, 0.24, 0.68, 0.07,
        -0.10, 0.88, 0.14, 0.10, 0.88, 0.14,
        0.0, 1.0, 0.20
      ]), 3));
      g.setIndex([
        0, 1, 3, 0, 3, 2,
        2, 3, 5, 2, 5, 4,
        4, 5, 7, 4, 7, 6,
        6, 7, 8
      ]);
      g.computeVertexNormals();
      return g;
    });
  }

  function getFlowerHeadGeometry() {
    return cachedGeometry('flower_head', function () {
      var g = new THREE.BufferGeometry();
      var vertices = [0, 0.02, 0];
      var indices = [];
      var i, a, radius, y;
      for (i = 0; i < 10; i++) {
        a = (i / 10) * TAU;
        radius = (i % 2 === 0) ? 1.0 : 0.8;
        y = (i % 2 === 0) ? 0.045 : 0.02;
        vertices.push(Math.cos(a) * radius, y, Math.sin(a) * radius);
      }
      for (i = 0; i < 10; i++) {
        indices.push(0, 1 + ((i + 1) % 10), 1 + i);
      }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices), 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    });
  }

  function getOctahedronGeometry() {
    return cachedGeometry('octa', function () {
      return new THREE.OctahedronGeometry(1, 0);
    });
  }

  function getConeGeometry() {
    return cachedGeometry('cone4', function () {
      return new THREE.ConeGeometry(1, 1, 4, 1, true);
    });
  }

  function getTrunkGeometry() {
    return cachedGeometry('trunk8', function () {
      return new THREE.CylinderGeometry(0.62, 1, 1, 8, 1, true);
    });
  }

  // Tronco esbelto de una sola pieza para eucalipto (sin anillos de unión).
  function getSlenderTrunkGeometry() {
    return cachedGeometry('trunk_slender', function () {
      return new THREE.CylinderGeometry(0.19, 1, 1, 9, 1, true);
    });
  }

  // Tronco corto y grueso de capulí, también de una sola pieza.
  function getShortTrunkGeometry() {
    return cachedGeometry('trunk_short', function () {
      return new THREE.CylinderGeometry(0.34, 1, 1, 8, 1, true);
    });
  }

  function getBranchGeometry() {
    return cachedGeometry('branch5', function () {
      return new THREE.CylinderGeometry(0.45, 1, 1, 5, 1, true);
    });
  }

  function getTwigGeometry() {
    return cachedGeometry('twig4', function () {
      return new THREE.CylinderGeometry(0.15, 1, 1, 4, 1, true);
    });
  }

  function getPineTierGeometry(pattern) {
    return cachedGeometry('pine_tier_' + pattern, function () {
      var segments = 10;
      var vertices = [];
      var uvs = [];
      var indices = [];
      var i, angle, j;
      var rings = [
        { y: 1.0, r: 0.16, v: 1.0 },
        { y: 0.46, r: 0.58, v: 0.55 },
        { y: 0.0, r: 0.92, v: 0.0 }
      ];
      for (j = 0; j < rings.length; j++) {
        for (i = 0; i < segments; i++) {
          angle = (i / segments) * TAU + (j === 2 ? pattern * 0.18 : 0);
          var r = rings[j].r;
          if (j === 2) r *= (i % 2 === 0 ? 1.04 : 0.86);
          var y = rings[j].y - (j === 2 && i % 2 === 0 ? 0.06 : 0.0);
          vertices.push(Math.cos(angle) * r, y, Math.sin(angle) * r);
          uvs.push((i / segments) * 2, rings[j].v);
        }
      }
      for (i = 0; i < segments; i++) {
        var next = (i + 1) % segments;
        indices.push(i, next, segments + i);
        indices.push(next, segments + next, segments + i);
        indices.push(segments + i, segments + next, segments * 2 + i);
        indices.push(segments + next, segments * 2 + next, segments * 2 + i);
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    });
  }

  function pseudo3(x, y, z, k) {
    var v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k * 19.19) * 43758.5453;
    return v - Math.floor(v);
  }

  function getBlobGeometry(detail, variant) {
    return cachedGeometry('blob_' + detail + '_' + variant, function () {
      var g = new THREE.IcosahedronGeometry(1, detail);
      var pos = g.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i);
        var y = pos.getY(i);
        var z = pos.getZ(i);
        var s = 0.82 + pseudo3(x, y, z, variant) * 0.36;
        pos.setXYZ(i, x * s, y * s, z * s);
      }
      pos.needsUpdate = true;
      g.computeBoundingSphere();
      // Se conservan normales suaves del icosaedro: volumen blando, no caricatura.
      return g;
    });
  }

  function getRockGeometry(variant) {
    return cachedGeometry('rock_' + variant, function () {
      var g = new THREE.DodecahedronGeometry(1, 0);
      var pos = g.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i);
        var y = pos.getY(i);
        var z = pos.getZ(i);
        var s = 0.78 + pseudo3(x, y, z, variant + 5) * 0.34;
        pos.setXYZ(i, x * s, y * s * 0.82, z * s * 0.94);
      }
      pos.needsUpdate = true;
      g.computeVertexNormals(); // facetas planas de roca andina
      g.computeBoundingSphere();
      return g;
    });
  }

  // =========================================================================
  // 2.b TEXTURAS PROCEDURALES DE FOLLAJE (Canvas, sin archivos externos)
  // =========================================================================

  function cssRgba(hex, alpha) {
    var r = (hex >> 16) & 255;
    var g = (hex >> 8) & 255;
    var b = hex & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + (alpha === undefined ? 1 : alpha) + ')';
  }

  function paintSoftClump(ctx, cx, cy, rx, ry, hex, alpha) {
    var gradient = ctx.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.08, cx, cy, Math.max(rx, ry));
    gradient.addColorStop(0, cssRgba(hex, alpha));
    gradient.addColorStop(0.55, cssRgba(hex, alpha * 0.72));
    gradient.addColorStop(1, cssRgba(hex, 0));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.fill();
  }

  function drawCanvasLeaf(ctx, x, y, len, wid, rot, fill, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.5);
    ctx.bezierCurveTo(wid, -len * 0.22, wid * 0.72, len * 0.25, 0, len * 0.5);
    ctx.bezierCurveTo(-wid * 0.72, len * 0.25, -wid, -len * 0.22, 0, -len * 0.5);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.globalAlpha *= 0.24;
    ctx.strokeStyle = '#0b170f';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.4);
    ctx.quadraticCurveTo(wid * 0.12, 0, 0, len * 0.4);
    ctx.stroke();
    ctx.restore();
  }

  function drawCanvasTwig(ctx, x0, y0, cx, cy, x1, y1, fill, width, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 0.75 : alpha;
    ctx.strokeStyle = fill;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
    ctx.restore();
  }

  function finishCanvasTexture(key, canvas, repeatX) {
    var texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.wrapS = repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    textureCache[key] = texture;
    return texture;
  }

  function paintEucalyptusTexture(ctx, autumn, rng) {
    var pal = autumn ? SPECIES_COLORS.eucalipto.autumn : SPECIES_COLORS.eucalipto.leaf;
    var dry = autumn ? [0x957b49, 0xac905a] : [0x7b7a51, 0x91885b, 0xa39764];
    var clusters = [
      [150, 168, 80, 104],
      [352, 196, 92, 118],
      [255, 332, 102, 128],
      [158, 394, 72, 98],
      [392, 392, 82, 110]
    ];

    for (var c = 0; c < clusters.length; c++) {
      var cx = clusters[c][0] + randRange(rng, -10, 10);
      var cy = clusters[c][1] + randRange(rng, -10, 10);
      var rx = clusters[c][2];
      var ry = clusters[c][3];
      paintSoftClump(ctx, cx, cy + ry * 0.12, rx, ry, pal[0], 0.42);
      paintSoftClump(ctx, cx - rx * 0.22, cy - ry * 0.15, rx * 0.7, ry * 0.68, pal[1], 0.32);
      drawCanvasTwig(
        ctx, cx, cy - ry * 0.8, cx + randRange(rng, -20, 20), cy - ry * 0.2,
        cx + randRange(rng, -15, 15), cy + ry * 0.65,
        '#5e4d3a', 2.2, 0.75
      );

      var leaves = 34 + Math.floor(rng() * 10);
      for (var i = 0; i < leaves; i++) {
        var ay = randRange(rng, -ry * 0.55, ry * 0.95);
        var narrow = 1 - Math.max(0, ay / ry) * 0.25;
        var ax = cx + randRange(rng, -rx * 0.82, rx * 0.82) * narrow;
        var len = randRange(rng, 20, 54);
        var wid = randRange(rng, 3.5, 8.5);
        var rot = randRange(rng, -0.58, 0.58);
        var colorHex = rng() < 0.11 ? dry[Math.floor(rng() * dry.length)] : pal[Math.floor(rng() * pal.length)];
        drawCanvasLeaf(ctx, ax, cy + ay, len, wid, rot, cssRgba(colorHex, 0.96), randRange(rng, 0.8, 1));
      }
    }

    // Hojas colgantes largas entre los racimos.
    for (var k = 0; k < 38; k++) {
      var hx = randRange(rng, 45, 467);
      var hy = randRange(rng, 200, 430);
      var hc = rng() < 0.18 ? dry[Math.floor(rng() * dry.length)] : pal[2 + Math.floor(rng() * 3)];
      drawCanvasLeaf(
        ctx, hx, hy, randRange(rng, 35, 74), randRange(rng, 3.5, 7.5),
        randRange(rng, -0.4, 0.4), cssRgba(hc, 0.94), randRange(rng, 0.72, 0.98)
      );
    }
  }

  function paintRoundClumpTexture(ctx, type, autumn, rng) {
    var pal = autumn ? SPECIES_COLORS[type].autumn : SPECIES_COLORS[type].leaf;
    var cx = 256;
    var cy = 256;
    var maxR = 220;

    // Sombra interior muy tenue; las hojas son las que construyen la masa.
    paintSoftClump(ctx, cx, cy, 198, 184, pal[0], 0.30);
    paintSoftClump(ctx, cx - 48, cy - 26, 152, 136, pal[1], 0.22);
    paintSoftClump(ctx, cx + 66, cy + 28, 150, 138, pal[2], 0.18);

    // Primera capa: hojas grandes y oscuras, ordenadas en toda la copa.
    var firstCount = type === 'capuli' ? 180 : 155;
    for (var i = 0; i < firstCount; i++) {
      var angle = rng() * TAU;
      var radius = Math.pow(rng(), 0.52) * maxR;
      var x = cx + Math.cos(angle) * radius;
      var y = cy + Math.sin(angle) * radius * randRange(rng, 0.84, 1.0);
      var ci = Math.floor(rng() * 3);
      drawCanvasLeaf(
        ctx, x, y,
        randRange(rng, 22, 40), randRange(rng, 9, 16),
        rng() * TAU, cssRgba(pal[ci], 0.9), randRange(rng, 0.7, 1)
      );
    }

    // Segunda capa: hojas medianas y luminosas encima.
    var secondCount = type === 'capuli' ? 280 : 245;
    for (var s = 0; s < secondCount; s++) {
      var sa = rng() * TAU;
      var sr = Math.pow(rng(), 0.58) * maxR;
      var sx = cx + Math.cos(sa) * sr;
      var sy = cy + Math.sin(sa) * sr * randRange(rng, 0.84, 1.0);
      var sci = 1 + Math.floor(rng() * 4);
      drawCanvasLeaf(
        ctx, sx, sy,
        randRange(rng, 13, 29), randRange(rng, 5.5, 12),
        rng() * TAU, cssRgba(pal[sci], 0.97), randRange(rng, 0.75, 1)
      );
    }

    // Hojas del borde exterior para romper el círculo.
    for (var e = 0; e < 90; e++) {
      var a2 = rng() * TAU;
      var r2 = randRange(rng, 178, 246);
      var ci2 = Math.floor(rng() * pal.length);
      drawCanvasLeaf(
        ctx,
        cx + Math.cos(a2) * r2,
        cy + Math.sin(a2) * r2 * 0.92,
        randRange(rng, 14, 30),
        randRange(rng, 5, 12),
        rng() * TAU,
        cssRgba(pal[ci2], 0.94),
        randRange(rng, 0.7, 1)
      );
    }

    drawCanvasTwig(ctx, cx - 16, cy + 170, cx - 24, cy + 110, cx - 4, cy + 45, '#45372b', 4, 0.38);
    drawCanvasTwig(ctx, cx + 18, cy + 176, cx + 28, cy + 112, cx + 6, cy + 40, '#45372b', 3.2, 0.32);

    if (type === 'capuli') {
      var fruit = getColors('capuli_fruit', FRUIT_COLORS);
      for (var f = 0; f < 13; f++) {
        var fa = rng() * TAU;
        var fr = randRange(rng, 140, 218);
        var fx = cx + Math.cos(fa) * fr;
        var fy = cy + Math.sin(fa) * fr * 0.9;
        var frad = randRange(rng, 4.2, 6.4);
        ctx.beginPath();
        ctx.fillStyle = cssRgba(FRUIT_COLORS[Math.floor(rng() * FRUIT_COLORS.length)], 0.98);
        ctx.arc(fx, fy, frad, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = cssRgba(0xc76566, 0.55);
        ctx.arc(fx - frad * 0.28, fy - frad * 0.3, frad * 0.3, 0, TAU);
        ctx.fill();
      }
    } else {
      var flowerPal = [0xd9bc78, 0xe7d5a1, 0xc8a35c, 0xe9e2c8];
      for (var fl = 0; fl < 22; fl++) {
        var fla = rng() * TAU;
        var flr = randRange(rng, 120, 225);
        var flx = cx + Math.cos(fla) * flr;
        var fly = cy + Math.sin(fla) * flr * 0.9;
        var fls = randRange(rng, 2.6, 4.4);
        ctx.beginPath();
        ctx.fillStyle = cssRgba(flowerPal[Math.floor(rng() * flowerPal.length)], 0.95);
        ctx.arc(flx, fly, fls, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = cssRgba(0x9e7222, 0.8);
        ctx.arc(flx, fly, fls * 0.38, 0, TAU);
        ctx.fill();
      }
    }
  }

  function paintSauceTexture(ctx, autumn, rng) {
    var pal = autumn ? SPECIES_COLORS.sauce.autumn : SPECIES_COLORS.sauce.leaf;
    var topX = 256;
    var topY = 176;

    paintSoftClump(ctx, topX, topY, 204, 122, pal[0], 0.4);
    paintSoftClump(ctx, topX - 68, topY + 25, 138, 100, pal[1], 0.32);
    paintSoftClump(ctx, topX + 72, topY + 18, 130, 96, pal[2], 0.3);

    for (var i = 0; i < 165; i++) {
      var a = rng() * TAU;
      var r = Math.pow(rng(), 0.6) * 200;
      var x = topX + Math.cos(a) * r;
      var y = topY + Math.sin(a) * r * 0.6;
      var ci = Math.floor(rng() * pal.length);
      drawCanvasLeaf(
        ctx, x, y, randRange(rng, 17, 38), randRange(rng, 4.5, 10),
        rng() * TAU, cssRgba(pal[ci], 0.96), randRange(rng, 0.72, 1)
      );
    }

    var strands = 14;
    for (var s = 0; s < strands; s++) {
      var baseX = 34 + s * 33 + randRange(rng, -14, 14);
      var startY = randRange(rng, 185, 265);
      var endY = randRange(rng, 925, 985);
      var sway = randRange(rng, -34, 34);
      drawCanvasTwig(
        ctx, baseX, startY, baseX + sway, (startY + endY) * 0.5,
        baseX + sway * 0.4, endY, '#4d3d2b', 1.5, 0.42
      );

      for (var k = 0; k < 22; k++) {
        var t = k / 21;
        var yy = startY + (endY - startY) * t;
        var xx = baseX + Math.sin(t * 2.4 + s * 0.8) * sway * 0.32 + randRange(rng, -7, 7);
        var ci2 = Math.floor(rng() * pal.length);
        drawCanvasLeaf(
          ctx, xx, yy,
          randRange(rng, 16, 30),
          randRange(rng, 3.6, 7),
          randRange(rng, -0.24, 0.24),
          cssRgba(pal[ci2], 0.95),
          randRange(rng, 0.72, 1)
        );
        if (rng() < 0.58) {
          drawCanvasLeaf(
            ctx, xx + randRange(rng, -11, 11), yy + randRange(rng, -6, 6),
            randRange(rng, 12, 22), randRange(rng, 2.8, 5.4),
            randRange(rng, -0.3, 0.3),
            cssRgba(pal[Math.floor(rng() * pal.length)], 0.88),
            randRange(rng, 0.66, 0.94)
          );
        }
      }
    }
  }

  function paintPineNeedleTexture(ctx, autumn, rng) {
    var pal = autumn ? SPECIES_COLORS.pino.autumn : SPECIES_COLORS.pino.leaf;
    var warm = autumn ? [0x7b7041, 0x8f8350, 0xa0915b] : [0x515f38, 0x637044, 0x737c4b];
    var W = 512;

    // Masa interior oscura, más densa en la parte alta del cono.
    for (var b = 0; b < 9; b++) {
      paintSoftClump(
        ctx,
        randRange(rng, 20, W - 20), randRange(rng, 40, 245),
        randRange(rng, 100, 180), randRange(rng, 70, 120),
        pal[Math.floor(rng() * 2)], 0.34
      );
    }
    for (var b2 = 0; b2 < 45; b2++) {
      paintSoftClump(
        ctx,
        randRange(rng, 0, W), randRange(rng, 0, 310),
        randRange(rng, 22, 65), randRange(rng, 18, 52),
        pal[1 + Math.floor(rng() * 2)], 0.22
      );
    }

    function needle(x, y, len, angle, colorHex, alpha, width) {
      var dx = Math.cos(angle) * len;
      var dy = Math.sin(angle) * len;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = cssRgba(colorHex, 1);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
      ctx.restore();
    }

    // Agujas densas superiores (se repiten sin costura horizontal).
    for (var i = 0; i < 2300; i++) {
      var x = rng() * W;
      var y = Math.pow(rng(), 1.32) * 345;
      var len = randRange(rng, 8, 34) + (y / 345) * 12;
      var angle = randRange(rng, Math.PI * 0.28, Math.PI * 0.72);
      var ci = Math.floor(rng() * pal.length);
      var colorHex = rng() < 0.08 ? warm[Math.floor(rng() * warm.length)] : pal[ci];
      var width = randRange(rng, 0.7, 1.45);
      var alpha = randRange(rng, 0.62, 0.98);
      needle(x, y, len, angle, colorHex, alpha, width);
      if (x < 36) needle(x + W, y, len, angle, colorHex, alpha, width);
      if (x > W - 36) needle(x - W, y, len, angle, colorHex, alpha, width);
    }

    // Flecos del borde inferior del cono.
    for (var f = 0; f < 560; f++) {
      var fx = rng() * W;
      var fy = randRange(rng, 320, 495);
      var flen = randRange(rng, 12, 55);
      var fangle = randRange(rng, Math.PI * 0.25, Math.PI * 0.75);
      var fci = Math.floor(rng() * pal.length);
      var fcol = rng() < 0.22 ? warm[Math.floor(rng() * warm.length)] : pal[fci];
      var falpha = randRange(rng, 0.45, 0.95);
      var fwidth = randRange(rng, 0.7, 1.4);
      needle(fx, fy, flen, fangle, fcol, falpha, fwidth);
      if (fx < 36) needle(fx + W, fy, flen, fangle, fcol, falpha, fwidth);
      if (fx > W - 36) needle(fx - W, fy, flen, fangle, fcol, falpha, fwidth);
    }
  }

  function paintPineBranchTexture(ctx, autumn, rng) {
    var pal = autumn ? SPECIES_COLORS.pino.autumn : SPECIES_COLORS.pino.leaf;
    var warm = autumn ? [0x7b7041, 0x8f8350, 0xa0915b] : [0x4f6036, 0x687944, 0x7f884f];

    // Rama principal: el extremo derecho de la textura apunta hacia afuera.
    var branchY = 270;
    for (var sb = 0; sb < 5; sb++) {
      paintSoftClump(
        ctx,
        60 + sb * 100,
        branchY + randRange(rng, -10, 10),
        randRange(rng, 85, 135),
        randRange(rng, 48, 76),
        pal[1 + (sb % 2)],
        0.23
      );
    }
    drawCanvasTwig(ctx, 6, branchY + 18, 255, branchY - 16, 506, branchY - 8, '#4a3526', 4.2, 0.55);

    // Acículas agrupadas a lo largo de la rama, con más densidad en la punta.
    var clusters = 68;
    for (var c = 0; c < clusters; c++) {
      var t = c / (clusters - 1);
      var bx = 18 + t * 482;
      var by = branchY + 14 - t * 20;
      var needleCount = 12 + Math.floor(rng() * 8);
      var density = 0.62 + t * 0.62;

      // Pequeñas ramillas laterales.
      if (c % 5 === 0) {
        drawCanvasTwig(ctx, bx, by, bx + randRange(rng, -20, 20), by + randRange(rng, -24, 24), bx + randRange(rng, -40, 40), by + randRange(rng, -38, 38), '#4a3526', 1.4, 0.35);
      }

      for (var n = 0; n < needleCount; n++) {
        var side = n % 2 === 0 ? -1 : 1;
        var angle = side * randRange(rng, 0.4, 1.5) + randRange(rng, -0.18, 0.18);
        var len = randRange(rng, 18, 82) * density;
        var x1 = bx + Math.cos(angle) * len;
        var y1 = by + Math.sin(angle) * len;
        var ci = Math.floor(rng() * pal.length);
        var col = rng() < 0.16 ? warm[Math.floor(rng() * warm.length)] : pal[ci];
        ctx.save();
        ctx.globalAlpha = randRange(rng, 0.55, 0.96);
        ctx.strokeStyle = cssRgba(col, 1);
        ctx.lineWidth = randRange(rng, 0.65, 1.35);
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Mechones extra en la punta para que la silueta no termine en punta seca.
    for (var e = 0; e < 90; e++) {
      var ex = randRange(rng, 400, 508);
      var ey = branchY - 8 + randRange(rng, -16, 16);
      var ea = rng() * TAU;
      var el = randRange(rng, 12, 42);
      var ec = pal[2 + Math.floor(rng() * 3)];
      ctx.save();
      ctx.globalAlpha = randRange(rng, 0.45, 0.9);
      ctx.strokeStyle = cssRgba(ec, 1);
      ctx.lineWidth = randRange(rng, 0.6, 1.2);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + Math.cos(ea) * el, ey + Math.sin(ea) * el);
      ctx.stroke();
      ctx.restore();
    }
  }

  function paintRetamaTexture(ctx, autumn, rng) {
    var pal = autumn ? SPECIES_COLORS.retama.autumn : SPECIES_COLORS.retama.leaf;
    var stemCols = [0x3d502e, 0x4b6136, 0x586e3e, 0x6a7b46];
    var flowerCols = [0xcc9829, 0xd9ad3b, 0xe4c15a, 0xb07d23];

    for (var s = 0; s < 38; s++) {
      var x0 = 256 + randRange(rng, -44, 44);
      var y0 = 508;
      var x1 = randRange(rng, 28, 484);
      var y1 = randRange(rng, 35, 255);
      var cx = (x0 + x1) * 0.5 + randRange(rng, -72, 72);
      var cy = randRange(rng, 235, 445);
      var stemColor = stemCols[Math.floor(rng() * stemCols.length)];
      drawCanvasTwig(ctx, x0, y0, cx, cy, x1, y1, cssRgba(stemColor, 0.96), randRange(rng, 1.1, 2.4), randRange(rng, 0.7, 0.95));

      for (var k = 2; k <= 10; k++) {
        var t = k / 10;
        var mt = 1 - t;
        var px = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
        var py = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
        if (rng() < 0.78) {
          drawCanvasLeaf(
            ctx, px + randRange(rng, -6, 6), py + randRange(rng, -4, 4),
            randRange(rng, 6, 13), randRange(rng, 1.6, 3.6),
            randRange(rng, -0.9, 0.9),
            cssRgba(pal[Math.floor(rng() * pal.length)], 0.92),
            randRange(rng, 0.7, 1)
          );
        }
        if (rng() < 0.34) {
          var fcol = flowerCols[Math.floor(rng() * flowerCols.length)];
          var fr = randRange(rng, 1.8, 3.4);
          ctx.beginPath();
          ctx.fillStyle = cssRgba(fcol, 0.96);
          ctx.arc(px + randRange(rng, -5, 5), py + randRange(rng, -5, 5), fr, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.fillStyle = cssRgba(0xf0d273, 0.8);
          ctx.arc(px + randRange(rng, -3, 3), py + randRange(rng, -3, 3), fr * 0.35, 0, TAU);
          ctx.fill();
        }
      }
    }
  }

  function getBarkTexture() {
    var key = 'bark';
    if (key in textureCache) return textureCache[key];
    if (!hasCanvas) {
      textureCache[key] = null;
      return null;
    }

    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    var ctx = canvas.getContext('2d');
    var rng = makeRng(hashString('bark:v1'));
    ctx.fillStyle = '#cfc7b7';
    ctx.fillRect(0, 0, 256, 512);

    // Vetas verticales de corteza, repetibles horizontalmente.
    for (var i = 0; i < 150; i++) {
      var x = rng() * 256;
      var amp = randRange(rng, 2, 11);
      var phase = rng() * TAU;
      var width = randRange(rng, 0.8, 4.5);
      var shade = rng() < 0.35 ? 0x786e60 : (rng() < 0.5 ? 0x9b8f7d : 0xb4a996);
      var alpha = randRange(rng, 0.12, 0.42);
      for (var wrap = -1; wrap <= 1; wrap++) {
        ctx.save();
        ctx.strokeStyle = cssRgba(shade, alpha);
        ctx.lineWidth = width;
        ctx.beginPath();
        for (var y = -12; y <= 524; y += 22) {
          var xx = x + Math.sin(phase + y * 0.012) * amp + wrap * 256;
          if (y === -12) ctx.moveTo(xx, y);
          else ctx.lineTo(xx, y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // Nudos y pequeñas grietas.
    for (var k = 0; k < 9; k++) {
      var kx = rng() * 256;
      var ky = randRange(rng, 40, 470);
      var kr = randRange(rng, 3, 9);
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#4d4235';
      ctx.beginPath();
      ctx.ellipse(kx, ky, kr, kr * 1.8, randRange(rng, -0.15, 0.15), 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = '#e0d4bf';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(kx, ky, kr * 1.8, kr * 2.7, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    for (var c = 0; c < 28; c++) {
      var cx = rng() * 256;
      var cy = rng() * 512;
      ctx.save();
      ctx.globalAlpha = randRange(rng, 0.12, 0.28);
      ctx.strokeStyle = '#5d5346';
      ctx.lineWidth = randRange(rng, 0.8, 2);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx + randRange(rng, -28, 28), cy + randRange(rng, -14, 14), cx + randRange(rng, -48, 48), cy + randRange(rng, -34, 34));
      ctx.stroke();
      ctx.restore();
    }

    var texture = finishCanvasTexture(key, canvas, true);
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }

  function getCardTexture(type, autumn) {
    var key = 'cardtex_' + type + (autumn ? '_a' : '');
    if (key in textureCache) return textureCache[key];
    if (!hasCanvas) {
      textureCache[key] = null;
      return null;
    }

    var height = type === 'sauce' ? 1024 : 512;
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = height;
    var ctx = canvas.getContext('2d');
    var rng = makeRng(hashString('cardtex:' + type + (autumn ? ':a' : ':v')));

    if (type === 'eucalipto') {
      paintEucalyptusTexture(ctx, autumn, rng);
    } else if (type === 'capuli') {
      paintRoundClumpTexture(ctx, 'capuli', autumn, rng);
    } else if (type === 'sauce') {
      paintSauceTexture(ctx, autumn, rng);
    } else if (type === 'sauce_top') {
      paintRoundClumpTexture(ctx, 'sauce', autumn, rng);
    } else if (type === 'retama') {
      paintRetamaTexture(ctx, autumn, rng);
    } else {
      paintRoundClumpTexture(ctx, 'mixto', autumn, rng);
    }

    return finishCanvasTexture(key, canvas, false);
  }

  function getPineNeedleTexture(autumn) {
    var key = 'cardtex_pino' + (autumn ? '_a' : '');
    if (key in textureCache) return textureCache[key];
    if (!hasCanvas) {
      textureCache[key] = null;
      return null;
    }
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    var ctx = canvas.getContext('2d');
    paintPineNeedleTexture(ctx, autumn, makeRng(hashString('cardtex:pino' + (autumn ? ':a' : ':v'))));
    return finishCanvasTexture(key, canvas, true);
  }

  function getPineBranchTexture(autumn) {
    var key = 'cardtex_pino_branch' + (autumn ? '_a' : '');
    if (key in textureCache) return textureCache[key];
    if (!hasCanvas) {
      textureCache[key] = null;
      return null;
    }
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    var ctx = canvas.getContext('2d');
    paintPineBranchTexture(ctx, autumn, makeRng(hashString('cardtex:pino_branch' + (autumn ? ':a' : ':v'))));
    return finishCanvasTexture(key, canvas, false);
  }

  function getFoliageCardMaterial(type, autumn) {
    var key = 'cardmat_' + type + (autumn ? '_a' : '');
    if (materialCache[key]) return materialCache[key];
    var texture = getCardTexture(type, autumn);
    if (!texture) return null;
    var material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texture,
      vertexColors: true,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: type === 'eucalipto' ? 0.8 : 0.88,
      metalness: 0.0,
      emissive: new THREE.Color(0x0c120b).convertSRGBToLinear(),
      emissiveIntensity: 0.022,
      dithering: true
    });
    materialCache[key] = material;
    return material;
  }

  function getPineTierMaterial(autumn) {
    var key = 'pinetier_mat' + (autumn ? '_a' : '');
    if (materialCache[key]) return materialCache[key];
    var texture = getPineNeedleTexture(autumn);
    if (!texture) return null;
    var material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texture,
      vertexColors: true,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      roughness: 0.93,
      metalness: 0.0,
      emissive: new THREE.Color(0x080e09).convertSRGBToLinear(),
      emissiveIntensity: 0.018,
      dithering: true
    });
    materialCache[key] = material;
    return material;
  }

  function getPineBranchMaterial(autumn) {
    var key = 'pinebranch_mat' + (autumn ? '_a' : '');
    if (materialCache[key]) return materialCache[key];
    var texture = getPineBranchTexture(autumn);
    if (!texture) return null;
    var material = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texture,
      vertexColors: true,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.93,
      metalness: 0.0,
      emissive: new THREE.Color(0x080e09).convertSRGBToLinear(),
      emissiveIntensity: 0.018,
      dithering: true
    });
    materialCache[key] = material;
    return material;
  }

  function getCardTints(autumn) {
    return getColors(
      autumn ? 'card_tints_a' : 'card_tints_v',
      autumn
        ? [0xfff0d7, 0xf1d9b4, 0xe4c89f, 0xfff7e8, 0xd7bd95]
        : [0xffffff, 0xedf3e7, 0xdbe5d1, 0xf2ecd9, 0xccd9c0]
    );
  }

  function getFoliageCardGeometry() {
    return cachedGeometry('foliage_card', function () {
      return new THREE.PlaneGeometry(1, 1);
    });
  }

  // =========================================================================
  // 3. CONSTRUCCIÓN Y UNIÓN DE PIEZAS
  // =========================================================================

  function composeMatrix(x, y, z, rx, ry, rz, sx, sy, sz) {
    scratchPos.set(x, y, z);
    scratchScale.set(sx, sy, sz);
    scratchEuler.set(rx, ry, rz, 'YXZ');
    scratchQuat.setFromEuler(scratchEuler);
    return new THREE.Matrix4().compose(scratchPos, scratchQuat, scratchScale);
  }

  function addPart(parts, geometry, matrix, color, colorTop, jitter, flipGradient) {
    parts.push({
      geo: geometry,
      matrix: matrix,
      color: color,
      colorTop: colorTop || null,
      jitter: jitter === undefined ? 0.07 : jitter,
      flipGradient: flipGradient === true
    });
  }

  function addAlignedPart(parts, geometry, x0, y0, z0, x1, y1, z1, radius, color, colorTop, jitter) {
    var dx = x1 - x0;
    var dy = y1 - y0;
    var dz = z1 - z0;
    var length = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (length < 0.0001) return;
    alignDir.set(dx / length, dy / length, dz / length);
    alignQuat.setFromUnitVectors(UP, alignDir);
    alignPos.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    alignScale.set(radius, length, radius);
    addPart(
      parts,
      geometry,
      new THREE.Matrix4().compose(alignPos, alignQuat, alignScale),
      color,
      colorTop,
      jitter === undefined ? 0.06 : jitter
    );
  }

  function addLimb(parts, x0, y0, z0, x1, y1, z1, radius, color) {
    // Sin degradado por segmento: evita anillos claros en las uniones del tronco.
    addAlignedPart(parts, getTwigGeometry(), x0, y0, z0, x1, y1, z1, radius, color, color, 0.06);
  }

  function addBranch(parts, x0, y0, z0, x1, y1, z1, radius, color) {
    addAlignedPart(parts, getBranchGeometry(), x0, y0, z0, x1, y1, z1, radius, color, color, 0.06);
  }

  function addThickBranch(parts, x0, y0, z0, x1, y1, z1, radius, color) {
    addAlignedPart(parts, getTrunkGeometry(), x0, y0, z0, x1, y1, z1, radius, color, color, 0.06);
  }

  function addLeaf(parts, x, y, z, width, length, rx, ry, rz, color, colorTop) {
    addPart(
      parts,
      getLeafGeometry(),
      composeMatrix(x, y, z, rx, ry, rz, width, length, width),
      color,
      colorTop,
      0.11,
      true
    );
  }

  // Hoja de sauce de 2 triángulos: barata y perfecta para cortinas densas.
  function addWillowLeaf(parts, x, y, z, width, length, rx, ry, rz, color, colorTop) {
    addPart(
      parts,
      getWillowLeafGeometry(),
      composeMatrix(x, y, z, rx, ry, rz, width, length, width),
      color,
      colorTop,
      0.1,
      true
    );
  }

  function addBlob(parts, x, y, z, sx, sy, sz, rx, ry, rz, color, colorTop, detail, variant) {
    addPart(
      parts,
      getBlobGeometry(detail, variant),
      composeMatrix(x, y, z, rx, ry, rz, sx, sy, sz),
      color,
      colorTop,
      0.09
    );
  }

  // Tarjeta de follaje con alphaTest: mucha densidad visual en 2 triángulos.
  function addFoliageCard(parts, x, y, z, width, height, rx, ry, rz, tint, tintTop) {
    addPart(
      parts,
      getFoliageCardGeometry(),
      composeMatrix(x, y, z, rx, ry, rz, width, height, 1),
      tint,
      tintTop || tint,
      0.02
    );
  }

  // Reparte tarjetas de follaje alrededor de un pivote de copa.
  function addCanopyCards(parts, rng, autumn, count, rMin, rMax, wMin, wMax, hMin, hMax, yJitter, tiltMax, faceOutward, baseY) {
    var tints = getCardTints(autumn);
    var y0 = baseY === undefined ? 0 : baseY;
    for (var i = 0; i < count; i++) {
      var angle = rng() * TAU;
      var radius = randRange(rng, rMin, rMax);
      var x = Math.cos(angle) * radius;
      var z = Math.sin(angle) * radius;
      var y = y0 + randRange(rng, -yJitter, yJitter);
      var yaw = faceOutward
        ? (Math.PI * 0.5 - angle + randRange(rng, -0.55, 0.55))
        : (rng() * TAU);
      var tint = tints[Math.floor(rng() * tints.length)];
      var tintTop = tints[Math.floor(rng() * tints.length)];
      addFoliageCard(
        parts, x, y, z,
        randRange(rng, wMin, wMax),
        randRange(rng, hMin, hMax),
        randRange(rng, -tiltMax, tiltMax),
        yaw,
        randRange(rng, -tiltMax, tiltMax),
        tint,
        tintTop
      );
    }
  }

  // Une muchas piezas en una sola geometría con vertex colors.
  // Mantiene el número de draw calls bajo y no toca memoria por frame.
  function mergeParts(parts, seed) {
    if (!parts || !parts.length) return null;

    var i, j, part, geo, count, total = 0;
    for (i = 0; i < parts.length; i++) {
      part = parts[i];
      total += part.geo.index ? part.geo.index.count : part.geo.attributes.position.count;
    }
    if (!total) return null;

    var positions = new Float32Array(total * 3);
    var normals = new Float32Array(total * 3);
    var colors = new Float32Array(total * 3);
    var uvs = new Float32Array(total * 2);
    var offset = 0;

    for (i = 0; i < parts.length; i++) {
      part = parts[i];
      geo = part.geo;
      var owned = false;
      if (geo.index) {
        geo = geo.toNonIndexed();
        owned = true;
      }
      var posAttr = geo.attributes.position;
      var nrmAttr = geo.attributes.normal;
      if (!nrmAttr) {
        geo.computeVertexNormals();
        nrmAttr = geo.attributes.normal;
      }
      if (!geo.boundingBox) geo.computeBoundingBox();
      var bb = geo.boundingBox;
      var minY = bb.min.y;
      var spanY = Math.max(0.0001, bb.max.y - minY);
      var m = part.matrix.elements;
      normalScratch.getNormalMatrix(part.matrix);
      var n = normalScratch.elements;
      var baseR = part.color.r, baseG = part.color.g, baseB = part.color.b;
      var topR = part.colorTop ? part.colorTop.r : baseR;
      var topG = part.colorTop ? part.colorTop.g : baseG;
      var topB = part.colorTop ? part.colorTop.b : baseB;
      var uvAttr = geo.attributes.uv;
      var uvBase = (offset / 3) * 2;
      count = posAttr.count;

      for (j = 0; j < count; j++) {
        var ix = j * 3;
        var out = offset + ix;
        var uvOut = uvBase + j * 2;
        if (uvAttr) {
          uvs[uvOut] = uvAttr.array[j * 2];
          uvs[uvOut + 1] = uvAttr.array[j * 2 + 1];
        } else {
          uvs[uvOut] = 0;
          uvs[uvOut + 1] = 0;
        }
        var px = posAttr.array[ix];
        var py = posAttr.array[ix + 1];
        var pz = posAttr.array[ix + 2];

        positions[out] = px * m[0] + py * m[4] + pz * m[8] + m[12];
        positions[out + 1] = px * m[1] + py * m[5] + pz * m[9] + m[13];
        positions[out + 2] = px * m[2] + py * m[6] + pz * m[10] + m[14];

        var nx = nrmAttr.array[ix];
        var ny = nrmAttr.array[ix + 1];
        var nz = nrmAttr.array[ix + 2];
        var tnx = nx * n[0] + ny * n[3] + nz * n[6];
        var tny = nx * n[1] + ny * n[4] + nz * n[7];
        var tnz = nx * n[2] + ny * n[5] + nz * n[8];
        var nl = Math.sqrt(tnx * tnx + tny * tny + tnz * tnz) || 1;
        normals[out] = tnx / nl;
        normals[out + 1] = tny / nl;
        normals[out + 2] = tnz / nl;

        var t = (py - minY) / spanY;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        if (part.flipGradient) t = 1 - t;
        var noise = Math.sin((j + 1) * 12.9898 + i * 78.233 + seed * 0.001) * 43758.5453;
        var shade = 1 + (noise - Math.floor(noise) - 0.5) * part.jitter;

        var cr = (baseR + (topR - baseR) * t) * shade;
        var cg = (baseG + (topG - baseG) * t) * shade;
        var cb = (baseB + (topB - baseB) * t) * shade;
        colors[out] = cr < 0 ? 0 : (cr > 1 ? 1 : cr);
        colors[out + 1] = cg < 0 ? 0 : (cg > 1 ? 1 : cg);
        colors[out + 2] = cb < 0 ? 0 : (cb > 1 ? 1 : cb);
      }

      if (owned) geo.dispose();
      offset += count * 3;
    }

    var merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    merged.userData.triangles = total / 3;
    return merged;
  }

  function meshSpec(geo, mat, castShadow, receiveShadow) {
    return {
      geo: geo,
      mat: mat,
      castShadow: castShadow !== false,
      receiveShadow: receiveShadow === true
    };
  }

  function triangleCount(geo) {
    return geo.attributes.position.count / 3;
  }

  // Empaqueta la geometría de un tipo/variante para reutilizarla entre instancias.
  function packTemplate(seed, staticMeshes, pivotDefs) {
    var triangles = 0;
    var maxY = 0;
    var i, j, spec, geo;

    for (i = 0; i < staticMeshes.length; i++) {
      spec = staticMeshes[i];
      geo = spec.geo;
      geo.computeBoundingBox();
      if (geo.boundingBox.max.y > maxY) maxY = geo.boundingBox.max.y;
      triangles += triangleCount(geo);
    }

    var pivots = [];
    for (i = 0; i < pivotDefs.length; i++) {
      var p = pivotDefs[i];
      var meshes = [];
      var layers = p.layers || (p.parts ? [{ parts: p.parts, material: p.material, castShadow: p.castShadow }] : []);

      for (j = 0; j < layers.length; j++) {
        var layer = layers[j];
        if (!layer.parts || !layer.parts.length) continue;
        var merged = mergeParts(layer.parts, seed + i * 977 + j * 131);
        if (merged) {
          meshes.push(meshSpec(merged, layer.material, layer.castShadow !== false, false));
          triangles += triangleCount(merged);
          if (p.y + merged.boundingBox.max.y > maxY) maxY = p.y + merged.boundingBox.max.y;
        }
      }

      if (p.extraMeshes) {
        for (j = 0; j < p.extraMeshes.length; j++) {
          spec = p.extraMeshes[j];
          meshes.push(spec);
          triangles += triangleCount(spec.geo);
          if (p.y + spec.geo.boundingBox.max.y > maxY) maxY = p.y + spec.geo.boundingBox.max.y;
        }
      }

      if (meshes.length) {
        pivots.push({
          x: p.x || 0,
          y: p.y || 0,
          z: p.z || 0,
          amp: p.amp || 0,
          speed: p.speed || 1,
          phase: p.phase || 0,
          meshes: meshes
        });
      }
    }

    return {
      height: Math.max(0.2, maxY),
      triangles: triangles,
      staticMeshes: staticMeshes,
      pivots: pivots
    };
  }

  // Crea una instancia a partir de una plantilla cacheada: reutiliza geometría y materiales.
  function instantiateTemplate(template, options, targetHeight, widthJitter, yaw, windScale) {
    var root = new THREE.Group();
    var i, j, spec, mesh;

    for (i = 0; i < template.staticMeshes.length; i++) {
      spec = template.staticMeshes[i];
      mesh = new THREE.Mesh(spec.geo, spec.mat);
      mesh.castShadow = options.castShadow && spec.castShadow;
      mesh.receiveShadow = spec.receiveShadow;
      root.add(mesh);
    }

    for (i = 0; i < template.pivots.length; i++) {
      var pivotDef = template.pivots[i];
      var pivot = new THREE.Group();
      pivot.position.set(pivotDef.x, pivotDef.y, pivotDef.z);

      for (j = 0; j < pivotDef.meshes.length; j++) {
        spec = pivotDef.meshes[j];
        mesh = new THREE.Mesh(spec.geo, spec.mat);
        mesh.castShadow = options.castShadow && spec.castShadow;
        mesh.receiveShadow = spec.receiveShadow;
        pivot.add(mesh);
      }

      root.add(pivot);
      windTargets.push({
        object: pivot,
        baseX: 0,
        baseZ: 0,
        phase: ((options.seed % 6283) * 0.001) + i * 1.713 + pivotDef.phase,
        amp: pivotDef.amp * windScale,
        speed: pivotDef.speed
      });
    }

    var uniformScale = targetHeight / template.height;
    root.scale.set(uniformScale * widthJitter, uniformScale, uniformScale * widthJitter);
    root.rotation.y = yaw;
    root.userData = {
      heightMeters: targetHeight,
      triangles: template.triangles,
      seed: options.seed,
      autumn: options.autumn,
      castShadow: options.castShadow
    };
    return root;
  }

  // =========================================================================
  // 4. ÁRBOLES
  // =========================================================================

  function addEucaliptoLeafTuft(parts, leaf, bark, rng, cx, cy, cz) {
    var tx = cx * 0.55;
    var ty = cy + randRange(rng, 0.28, 0.55);
    var tz = cz * 0.55;
    addLimb(parts, tx, ty, tz, cx, cy, cz, randRange(rng, 0.011, 0.020), bark[2], bark[3]);

    var count = 11 + Math.floor(rng() * 4);
    for (var i = 0; i < count; i++) {
      var angle = rng() * TAU;
      var radius = randRange(rng, 0.06, 0.38);
      var px = cx + Math.cos(angle) * radius;
      var pz = cz + Math.sin(angle) * radius;
      var py = cy - randRange(rng, 0.0, 0.30);
      var ci = 1 + Math.floor(rng() * 4);
      if (rng() < 0.18) ci = 0;
      addLeaf(
        parts, px, py, pz,
        randRange(rng, 0.10, 0.18),
        randRange(rng, 0.48, 0.84),
        randRange(rng, -0.38, 0.38),
        rng() * TAU,
        randRange(rng, -0.38, 0.38),
        leaf[ci],
        leaf[Math.min(4, ci + 1)]
      );
    }

    // Ramilletes extra en el centro del racimo.
    for (var k = 0; k < 3; k++) {
      addLeaf(
        parts,
        cx + randRange(rng, -0.17, 0.17),
        cy - randRange(rng, 0.02, 0.26),
        cz + randRange(rng, -0.17, 0.17),
        randRange(rng, 0.09, 0.15),
        randRange(rng, 0.56, 0.92),
        randRange(rng, -0.24, 0.24),
        rng() * TAU,
        randRange(rng, -0.24, 0.24),
        leaf[2 + Math.floor(rng() * 3)],
        leaf[4]
      );
    }
  }

  function buildEucalipto(autumn, variant) {
    var rng = makeRng(hashString('eucalipto|' + variant + '|' + (autumn ? 'a' : 'v')));
    var pal = getPalette('eucalipto', autumn);
    var leaf = pal.leaf;
    var bark = pal.bark;
    var leafMat = getFoliageMaterial('eucalipto', autumn);
    var trunkParts = [];

    var p1 = {
      x: randRange(rng, -0.10, 0.16),
      y: randRange(rng, 3.2, 3.8),
      z: randRange(rng, -0.12, 0.12)
    };
    var p2 = {
      x: p1.x + randRange(rng, 0.06, 0.22),
      y: randRange(rng, 6.4, 7.1),
      z: p1.z + randRange(rng, -0.14, 0.14)
    };
    var p3 = {
      x: p2.x + randRange(rng, 0.02, 0.16),
      y: randRange(rng, 8.9, 9.7),
      z: p2.z + randRange(rng, -0.10, 0.10)
    };

    var trunkR = randRange(rng, 0.29, 0.35);
    // Un solo tronco cónico continuo: evita anillos visibles en las uniones.
    addAlignedPart(
      trunkParts,
      getSlenderTrunkGeometry(),
      0, 0, 0,
      p3.x, p3.y, p3.z,
      trunkR,
      bark[2],
      bark[2],
      0.06
    );

    // Ramas reales, cortas y cubiertas por la copa (evitan "antenas" desnudas).
    addBranch(trunkParts, p2.x, p2.y - 0.55, p2.z, 0.95, 7.55, 0.65, 0.072, bark[2], bark[1]);
    addBranch(trunkParts, p2.x, p2.y - 0.15, p2.z, -0.85, 7.80, 0.15, 0.066, bark[2], bark[1]);
    addBranch(trunkParts, p3.x, p3.y - 0.55, p3.z, 0.80, 9.15, -0.70, 0.052, bark[1], bark[3]);
    addBranch(trunkParts, p3.x, p3.y - 0.35, p3.z, -0.70, 9.35, -0.35, 0.048, bark[1], bark[3]);
    addBranch(trunkParts, p3.x, p3.y - 0.15, p3.z, 0.50, 10.00, 0.15, 0.042, bark[0], bark[3]);
    addBranch(trunkParts, p3.x, p3.y - 0.1, p3.z, 0.72, 10.82, 0.18, 0.034, bark[0], bark[3]);

    var lower = {
      x: p3.x + 0.08,
      y: p3.y - 1.15,
      z: p3.z + 0.04,
      amp: 0.019,
      speed: 0.88,
      phase: 0.6,
      parts: [],
      material: leafMat
    };
    var middle = {
      x: p3.x + 0.24,
      y: p3.y + 0.30,
      z: p3.z + 0.05,
      amp: 0.023,
      speed: 1.02,
      phase: 2.1,
      parts: [],
      material: leafMat
    };
    var upper = {
      x: p3.x + 0.38,
      y: p3.y + 1.72,
      z: p3.z + 0.08,
      amp: 0.027,
      speed: 1.18,
      phase: 3.5,
      parts: [],
      material: leafMat
    };

    var cardMat = getFoliageCardMaterial('eucalipto', autumn);
    lower.cardParts = [];
    middle.cardParts = [];
    upper.cardParts = [];

    // Núcleos pequeños y oscuros: dan sombra interior sin parecer piedras.
    addBlob(lower.parts, -0.30, 0.12, 0.15, 0.62, 0.42, 0.60, 0.1, rng() * TAU, 0.1, leaf[0], leaf[2], 0, Math.floor(rng() * 3));
    addBlob(lower.parts, 0.55, 0.30, -0.25, 0.55, 0.38, 0.54, 0.0, rng() * TAU, 0.0, leaf[0], leaf[2], 0, Math.floor(rng() * 3));
    addBlob(middle.parts, 0.0, 0.12, 0.0, 0.48, 0.34, 0.42, 0.0, rng() * TAU, 0.0, leaf[1], leaf[3], 0, Math.floor(rng() * 3));
    addBlob(upper.parts, 0.0, 0.10, 0.0, 0.38, 0.28, 0.38, 0.0, rng() * TAU, 0.0, leaf[1], leaf[3], 0, Math.floor(rng() * 3));

    for (var i = 0; i < 6; i++) {
      var angle = (i / 6) * TAU + randRange(rng, -0.25, 0.25);
      var radius = randRange(rng, 0.9, 1.85);
      addEucaliptoLeafTuft(
        lower.parts, leaf, bark, rng,
        Math.cos(angle) * radius,
        randRange(rng, -0.35, 0.65),
        Math.sin(angle) * radius
      );
    }
    addCanopyCards(lower.cardParts, rng, autumn, 9, 0.3, 1.15, 2.4, 3.5, 2.5, 3.5, 0.3, 0.24, true);
    // Un par de racimos extra hacia los extremos, cubriendo las ramas.
    for (var v = 0; v < 3; v++) {
      var va = (v / 3) * TAU + randRange(rng, -0.4, 0.4);
      var vr = randRange(rng, 1.35, 1.85);
      addEucaliptoLeafTuft(
        lower.parts, leaf, bark, rng,
        Math.cos(va) * vr,
        randRange(rng, -0.25, 0.2),
        Math.sin(va) * vr
      );
    }

    for (var j = 0; j < 5; j++) {
      var a = (j / 5) * TAU + randRange(rng, -0.3, 0.3);
      var rad = randRange(rng, 0.55, 1.35);
      addEucaliptoLeafTuft(
        middle.parts, leaf, bark, rng,
        Math.cos(a) * rad,
        randRange(rng, -0.25, 0.55),
        Math.sin(a) * rad
      );
    }
    addCanopyCards(middle.cardParts, rng, autumn, 5, 0.25, 0.9, 2.1, 2.9, 2.2, 2.9, 0.22, 0.26, true);

    for (var k = 0; k < 6; k++) {
      var a2 = (k / 6) * TAU + randRange(rng, -0.3, 0.3);
      var rad2 = randRange(rng, 0.35, 1.05);
      addEucaliptoLeafTuft(
        upper.parts, leaf, bark, rng,
        Math.cos(a2) * rad2,
        randRange(rng, -0.1, 0.72),
        Math.sin(a2) * rad2
      );
    }
    addCanopyCards(upper.cardParts, rng, autumn, 5, 0.2, 0.8, 1.9, 2.7, 1.9, 2.7, 0.26, 0.3, true);
    addFoliageCard(
      upper.cardParts, 0.05, 0.78, 0.0, 2.2, 2.7,
      randRange(rng, -0.2, 0.2), rng() * TAU, randRange(rng, -0.2, 0.2),
      getCardTints(autumn)[Math.floor(rng() * 4)],
      getCardTints(autumn)[Math.floor(rng() * 4)]
    );

    if (cardMat) {
      lower.layers = [
        { parts: lower.parts, material: leafMat, castShadow: true },
        { parts: lower.cardParts, material: cardMat, castShadow: false }
      ];
      middle.layers = [
        { parts: middle.parts, material: leafMat, castShadow: true },
        { parts: middle.cardParts, material: cardMat, castShadow: false }
      ];
      upper.layers = [
        { parts: upper.parts, material: leafMat, castShadow: true },
        { parts: upper.cardParts, material: cardMat, castShadow: false }
      ];
    }

    var trunkGeo = mergeParts(trunkParts, hashString('eucalipto_trunk_' + variant + (autumn ? 'a' : 'v')));
    var staticMeshes = [];
    if (trunkGeo) {
      staticMeshes.push(meshSpec(trunkGeo, getBarkMaterial('eucalipto'), true, true));
    }

    return packTemplate(
      hashString('eucalipto_pack_' + variant + (autumn ? 'a' : 'v')),
      staticMeshes,
      [lower, middle, upper]
    );
  }

  function buildCapuli(autumn, variant) {
    var rng = makeRng(hashString('capuli|' + variant + '|' + (autumn ? 'a' : 'v')));
    var pal = getPalette('capuli', autumn);
    var leaf = pal.leaf;
    var bark = pal.bark;
    var leafMat = getFoliageMaterial('capuli', autumn);
    var trunkParts = [];

    var baseR = randRange(rng, 0.24, 0.31);
    addAlignedPart(
      trunkParts,
      getShortTrunkGeometry(),
      0, 0, 0,
      0.15, 2.95, 0.0,
      baseR,
      bark[2],
      bark[2],
      0.06
    );

    // Cuatro ramas maestras y ramificaciones secundarias visibles bajo la copa.
    addBranch(trunkParts, 0.10, 2.15, 0.0, 1.05, 3.45, 0.24, 0.086, bark[2], bark[1]);
    addBranch(trunkParts, 1.05, 3.45, 0.24, 1.25, 3.95, 0.30, 0.048, bark[0], bark[3]);
    addBranch(trunkParts, 0.10, 2.25, 0.0, -0.95, 3.40, -0.16, 0.082, bark[2], bark[1]);
    addBranch(trunkParts, -0.95, 3.40, -0.16, -1.18, 3.90, -0.26, 0.046, bark[0], bark[3]);
    addBranch(trunkParts, 0.12, 2.35, 0.0, 0.15, 3.45, 0.82, 0.076, bark[1], bark[3]);
    addBranch(trunkParts, 0.15, 3.45, 0.82, 0.18, 3.78, 1.10, 0.043, bark[0], bark[3]);
    addBranch(trunkParts, 0.12, 2.45, 0.0, 0.18, 3.55, -0.82, 0.070, bark[1], bark[3]);
    addBranch(trunkParts, 0.18, 3.55, -0.82, 0.12, 3.78, -1.08, 0.040, bark[0], bark[3]);
    addBranch(trunkParts, 0.12, 2.35, 0.0, 0.10, 4.15, 0.05, 0.058, bark[0], bark[3]);

    var p0 = {
      x: 0.16, y: 4.22, z: 0.0,
      amp: 0.017, speed: 0.72, phase: 0.2,
      parts: [], material: leafMat
    };
    var p1 = {
      x: -0.98, y: 3.98, z: -0.24,
      amp: 0.014, speed: 0.65, phase: 1.4,
      parts: [], material: leafMat
    };
    var p2 = {
      x: 0.92, y: 3.98, z: 0.30,
      amp: 0.015, speed: 0.80, phase: 2.6,
      parts: [], material: leafMat
    };
    var pivots = [p0, p1, p2];

    var cardMat = getFoliageCardMaterial('capuli', autumn);
    var cardTints = getCardTints(autumn);

    for (var i = 0; i < pivots.length; i++) {
      var p = pivots[i];
      p.cardParts = [];

      // Hojas 3D en el borde para dar parallax a corta distancia.
      for (var l = 0; l < 22; l++) {
        var angle = rng() * TAU;
        var radius = randRange(rng, 0.82, 1.42);
        var ci2 = Math.floor(rng() * 5);
        addLeaf(
          p.parts,
          Math.cos(angle) * radius,
          randRange(rng, -1.0, 1.0),
          Math.sin(angle) * radius,
          randRange(rng, 0.12, 0.20),
          randRange(rng, 0.18, 0.32),
          randRange(rng, -1.05, 1.05),
          rng() * TAU,
          randRange(rng, -1.05, 1.05),
          leaf[ci2],
          leaf[Math.min(4, ci2 + 1)]
        );
      }

      // Tarjetas redondas de follaje: copa irregular, densa y barata.
      addCanopyCards(p.cardParts, rng, autumn, 9, 0.20, 1.0, 2.35, 3.3, 2.15, 3.0, 0.34, 0.48, false);
      if (i === 0) {
        addFoliageCard(
          p.cardParts, 0.05, 0.92, 0.0, 2.5, 2.3,
          randRange(rng, -0.28, 0.28), rng() * TAU, randRange(rng, -0.20, 0.20),
          cardTints[Math.floor(rng() * cardTints.length)],
          cardTints[Math.floor(rng() * cardTints.length)]
        );
      }

      if (cardMat) {
        p.layers = [
          { parts: p.parts, material: leafMat, castShadow: true },
          { parts: p.cardParts, material: cardMat, castShadow: false }
        ];
      }
    }

    // Frutos rojo oscuro diminutos, repartidos por la copa.
    var fruitParts = [];
    var fruitColors = getColors('capuli_fruit', FRUIT_COLORS);
    for (var f = 0; f < pivots.length; f++) {
      var fp = pivots[f];
      for (var n = 0; n < 11; n++) {
        var fa = rng() * TAU;
        var fr = randRange(rng, 0.78, 1.34);
        var fs = randRange(rng, 0.048, 0.066);
        var fci = Math.floor(rng() * 3);
        addPart(
          fruitParts,
          getOctahedronGeometry(),
          composeMatrix(
            fp.x + Math.cos(fa) * fr,
            fp.y + randRange(rng, -0.92, 0.35),
            fp.z + Math.sin(fa) * fr,
            0, rng() * TAU, 0,
            fs, fs * 1.15, fs
          ),
          fruitColors[fci],
          fruitColors[Math.min(3, fci + 1)],
          0.1
        );
      }
    }

    var fruitGeo = mergeParts(fruitParts, hashString('capuli_fruit_' + variant));
    if (fruitGeo) {
      fruitGeo.translate(-p0.x, -p0.y, -p0.z);
      fruitGeo.computeBoundingBox();
      fruitGeo.computeBoundingSphere();
    }

    var trunkGeo = mergeParts(trunkParts, hashString('capuli_trunk_' + variant + (autumn ? 'a' : 'v')));
    var staticMeshes = [];
    if (trunkGeo) {
      staticMeshes.push(meshSpec(trunkGeo, getBarkMaterial('capuli'), true, true));
    }
    if (fruitGeo) {
      p0.extraMeshes = [meshSpec(fruitGeo, getFruitMaterial(), false, false)];
    }

    return packTemplate(
      hashString('capuli_pack_' + variant + (autumn ? 'a' : 'v')),
      staticMeshes,
      pivots
    );
  }

  function buildSauce(autumn, variant) {
    var rng = makeRng(hashString('sauce|' + variant + '|' + (autumn ? 'a' : 'v')));
    var pal = getPalette('sauce', autumn);
    var leaf = pal.leaf;
    var bark = pal.bark;
    var leafMat = getFoliageMaterial('sauce', autumn);
    var trunkParts = [];

    var baseR = randRange(rng, 0.24, 0.29);
    var p1 = { x: randRange(rng, 0.05, 0.22), y: randRange(rng, 1.25, 1.55), z: randRange(rng, -0.10, 0.12) };
    var p2 = { x: p1.x + randRange(rng, 0.04, 0.16), y: randRange(rng, 2.5, 2.85), z: p1.z + randRange(rng, -0.12, 0.12) };

    addThickBranch(trunkParts, 0, 0, 0, p1.x, p1.y, p1.z, baseR, bark[2], bark[0]);
    var r = baseR * 0.62;
    addThickBranch(trunkParts, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, r, bark[1], bark[0]);
    r *= 0.62;
    addThickBranch(trunkParts, p2.x, p2.y, p2.z, p2.x + 0.08, p2.y + 0.65, p2.z, r, bark[0], bark[3]);

    // Ramas arqueadas: el sauce abre una copa ancha y luego cuelga.
    var anchors = [];
    for (var i = 0; i < 5; i++) {
      var a = (i / 5) * TAU + randRange(rng, -0.22, 0.22);
      var spread = randRange(rng, 1.02, 1.58);
      var end = {
        x: p2.x + Math.cos(a) * spread,
        y: p2.y + randRange(rng, 1.25, 1.9),
        z: p2.z + Math.sin(a) * spread
      };
      var mid = {
        x: p2.x + Math.cos(a) * spread * 0.44,
        y: p2.y + randRange(rng, 0.62, 0.9),
        z: p2.z + Math.sin(a) * spread * 0.44
      };
      addBranch(trunkParts, p2.x, p2.y, p2.z, mid.x, mid.y, mid.z, randRange(rng, 0.072, 0.092), bark[2], bark[1]);
      addBranch(trunkParts, mid.x, mid.y, mid.z, end.x, end.y, end.z, randRange(rng, 0.036, 0.052), bark[0], bark[3]);
      anchors.push(end);
    }
    for (var s = 0; s < 5; s++) {
      var an = anchors[s];
      addBranch(
        trunkParts,
        an.x, an.y, an.z,
        an.x * 0.34 + p2.x * 0.66,
        an.y + randRange(rng, 0.15, 0.45),
        an.z * 0.34 + p2.z * 0.66,
        randRange(rng, 0.024, 0.036),
        bark[1],
        bark[3]
      );
    }

    var top = {
      x: p2.x + 0.04, y: 5.05, z: p2.z,
      amp: 0.018, speed: 0.82, phase: 0.4,
      parts: [], material: leafMat
    };
    var curtain = {
      x: p2.x + 0.04, y: 4.15, z: p2.z,
      amp: 0.031, speed: 0.72, phase: 2.2,
      parts: [], material: leafMat
    };

    var cardMat = getFoliageCardMaterial('sauce', autumn);
    var crownMat = getFoliageCardMaterial('sauce_top', autumn);
    top.cardParts = [];
    top.crownParts = [];

    // Núcleos oscuros y hojas 3D sobre la copa; las cortinas llevan tarjetas alfa.
    addBlob(top.parts, 0.0, 0.10, 0.0, 0.55, 0.36, 0.52, 0.0, rng() * TAU, 0.0, leaf[0], leaf[2], 0, Math.floor(rng() * 3));
    addBlob(top.parts, -0.62, 0.22, 0.28, 0.45, 0.32, 0.44, 0.0, rng() * TAU, 0.0, leaf[1], leaf[3], 0, Math.floor(rng() * 3));
    addBlob(top.parts, 0.62, 0.28, -0.22, 0.46, 0.33, 0.44, 0.0, rng() * TAU, 0.0, leaf[1], leaf[3], 0, Math.floor(rng() * 3));

    for (var t = 0; t < 70; t++) {
      var ta = rng() * TAU;
      var tr = randRange(rng, 0.45, 1.8);
      var tci = 1 + Math.floor(rng() * 4);
      addWillowLeaf(
        top.parts,
        Math.cos(ta) * tr,
        randRange(rng, -0.9, 1.0),
        Math.sin(ta) * tr,
        randRange(rng, 0.09, 0.16),
        randRange(rng, 0.28, 0.5),
        randRange(rng, -0.85, 0.4),
        rng() * TAU,
        randRange(rng, -0.85, 0.4),
        leaf[tci],
        leaf[Math.min(4, tci + 1)]
      );
    }

    // Tarjetas grandes de sauce: incluyen copa y hebras colgantes en una sola imagen.
    addCanopyCards(top.cardParts, rng, autumn, 12, 0.3, 1.0, 2.5, 3.6, 4.4, 5.5, 0.20, 0.16, true, -1.5);

    // Copa redondeada extra: cierra la parte alta y tapa las ramas más visibles.
    if (crownMat) {
      addCanopyCards(top.crownParts, rng, autumn, 6, 0.2, 0.9, 2.1, 2.9, 1.9, 2.5, 0.25, 0.42, false, 0.36);
    }

    // Cortina llorona 3D: 18 hebras para dar parallax a corta distancia.
    var strands = 18;
    for (var i2 = 0; i2 < strands; i2++) {
      var a2 = (i2 / strands) * TAU + randRange(rng, -0.12, 0.12);
      var rad2 = randRange(rng, 0.45, 2.0);
      var startY = randRange(rng, 0.22, 1.18);
      var length = randRange(rng, 2.35, 3.82);
      var sx = Math.cos(a2) * rad2;
      var sz = Math.sin(a2) * rad2;
      addLimb(
        curtain.parts,
        sx * 0.52, startY + randRange(rng, 0.45, 0.9), sz * 0.52,
        sx, startY, sz,
        randRange(rng, 0.008, 0.016),
        bark[2],
        bark[3]
      );

      for (var k = 0; k < 9; k++) {
        var t2 = k / 8;
        var ly = startY - t2 * length;
        var spread2 = 1 + t2 * 0.13;
        var offAngle = a2 + 1.35;
        var lx = sx * spread2;
        var lz = sz * spread2;
        var ci3 = 1 + Math.floor(rng() * 4);
        var lw = randRange(rng, 0.070, 0.115);
        var ll = randRange(rng, 0.28, 0.44);

        addWillowLeaf(
          curtain.parts,
          lx + Math.cos(offAngle) * randRange(rng, -0.14, 0.14),
          ly,
          lz + Math.sin(offAngle) * randRange(rng, -0.14, 0.14),
          lw, ll,
          randRange(rng, -0.22, 0.22),
          rng() * TAU,
          randRange(rng, -0.22, 0.22),
          leaf[ci3],
          leaf[Math.min(4, ci3 + 1)]
        );
        addWillowLeaf(
          curtain.parts,
          lx + Math.cos(offAngle + 1.9) * randRange(rng, 0.08, 0.18),
          ly - randRange(rng, 0.03, 0.12),
          lz + Math.sin(offAngle + 1.9) * randRange(rng, 0.08, 0.18),
          lw * randRange(rng, 0.82, 1.08),
          ll * randRange(rng, 0.86, 1.06),
          randRange(rng, -0.24, 0.24),
          rng() * TAU,
          randRange(rng, -0.24, 0.24),
          leaf[ci3],
          leaf[Math.min(4, ci3 + 1)]
        );
        if (k % 2 === 0) {
          addWillowLeaf(
            curtain.parts,
            lx + Math.cos(offAngle + 3.5) * randRange(rng, 0.06, 0.16),
            ly - randRange(rng, 0.08, 0.2),
            lz + Math.sin(offAngle + 3.5) * randRange(rng, 0.06, 0.16),
            lw * randRange(rng, 0.75, 0.95),
            ll * randRange(rng, 0.75, 0.95),
            randRange(rng, -0.28, 0.28),
            rng() * TAU,
            randRange(rng, -0.28, 0.28),
            leaf[ci3],
            leaf[Math.min(4, ci3 + 1)]
          );
        }
      }
    }

    var trunkGeo = mergeParts(trunkParts, hashString('sauce_trunk_' + variant + (autumn ? 'a' : 'v')));
    var staticMeshes = [];
    if (trunkGeo) {
      staticMeshes.push(meshSpec(trunkGeo, getBarkMaterial('sauce'), true, true));
    }

    if (cardMat) {
      top.layers = [
        { parts: top.parts, material: leafMat, castShadow: true },
        { parts: top.cardParts, material: cardMat, castShadow: false }
      ];
      if (crownMat) {
        top.layers.push({ parts: top.crownParts, material: crownMat, castShadow: false });
      }
      curtain.layers = [
        { parts: curtain.parts, material: leafMat, castShadow: true }
      ];
    }

    return packTemplate(
      hashString('sauce_pack_' + variant + (autumn ? 'a' : 'v')),
      staticMeshes,
      [top, curtain]
    );
  }

  function addPineTier(tierParts, detailParts, cardParts, bark, rng, tier, index, tints) {
    var ox = randRange(rng, -0.08, 0.08);
    var oz = randRange(rng, -0.08, 0.08);
    var tint = tints[Math.floor(rng() * tints.length)];
    var tintTop = tints[Math.floor(rng() * tints.length)];

    // Núcleo cónico texturizado, doble, cubierto por las ramas exteriores.
    addPart(
      tierParts,
      getPineTierGeometry((index + (rng() > 0.5 ? 1 : 0)) % 2),
      composeMatrix(
        ox, tier.y, oz,
        randRange(rng, -0.035, 0.035), rng() * TAU, randRange(rng, -0.035, 0.035),
        tier.r * 0.79, tier.h * 0.95, tier.r * 0.79
      ),
      tint,
      tintTop,
      0.05
    );
    addPart(
      tierParts,
      getPineTierGeometry((index + 1) % 2),
      composeMatrix(
        ox + randRange(rng, -0.06, 0.06),
        tier.y + tier.h * 0.16,
        oz + randRange(rng, -0.06, 0.06),
        randRange(rng, -0.025, 0.025), rng() * TAU, randRange(rng, -0.025, 0.025),
        tier.r * 0.68, tier.h * 0.72, tier.r * 0.68
      ),
      tint,
      tintTop,
      0.05
    );

    // Nueve ramas radiales con dos tarjetas de agujas en V por rama.
    var branches = 9;
    for (var k = 0; k < branches; k++) {
      var angle = (k / branches) * TAU + randRange(rng, -0.16, 0.16);
      var endR = tier.r * randRange(rng, 0.9, 1.12);
      var endX = Math.cos(angle) * endR;
      var endZ = Math.sin(angle) * endR;
      var endY = tier.y + tier.h * randRange(rng, 0.04, 0.22);
      addLimb(
        detailParts,
        0, tier.y + tier.h * randRange(rng, 0.28, 0.42), 0,
        endX, endY, endZ,
        randRange(rng, 0.017, 0.03),
        bark[1]
      );

      var cardW = tier.r * randRange(rng, 0.98, 1.16);
      var cardH = tier.h * randRange(rng, 0.72, 0.95);
      var midR = tier.r * randRange(rng, 0.46, 0.6);
      var cx = Math.cos(angle) * midR;
      var cz = Math.sin(angle) * midR;
      var cy = tier.y + tier.h * randRange(rng, 0.22, 0.38);
      var yaw = -angle + randRange(rng, -0.06, 0.06);
      var tilt = randRange(rng, 0.4, 0.6);
      var droop = -randRange(rng, 0.06, 0.16);
      var tintA = tints[Math.floor(rng() * tints.length)];
      var tintB = tints[Math.floor(rng() * tints.length)];

      addFoliageCard(
        cardParts, cx, cy, cz, cardW, cardH,
        tilt, yaw, droop,
        tintA, tints[Math.floor(rng() * tints.length)]
      );
      addFoliageCard(
        cardParts,
        cx + randRange(rng, -0.06, 0.06),
        cy + randRange(rng, -0.05, 0.05),
        cz + randRange(rng, -0.06, 0.06),
        cardW * randRange(rng, 0.9, 1.05),
        cardH * randRange(rng, 0.88, 1.08),
        -tilt, yaw + randRange(rng, -0.06, 0.06), droop + randRange(rng, -0.05, 0.05),
        tintB, tints[Math.floor(rng() * tints.length)]
      );
    }
  }

  function buildPino(autumn, variant) {
    var rng = makeRng(hashString('pino|' + variant + '|' + (autumn ? 'a' : 'v')));
    var pal = getPalette('pino', autumn);
    var leaf = pal.leaf;
    var bark = pal.bark;
    var leafMat = getFoliageMaterial('pino', autumn);
    var pineMat = getPineTierMaterial(autumn);
    var pineBranchMat = getPineBranchMaterial(autumn);
    // Sin canvas, los conos usan los tonos verdes directos en vez de tintes de textura.
    var pineTints = pineMat ? getCardTints(autumn) : leaf;
    var trunkParts = [];

    var p1 = { x: randRange(rng, -0.05, 0.08), y: randRange(rng, 3.4, 3.8), z: randRange(rng, -0.06, 0.06) };
    var p2 = { x: randRange(rng, -0.08, 0.04), y: randRange(rng, 6.9, 7.3), z: randRange(rng, -0.07, 0.07) };
    var p3 = { x: randRange(rng, -0.04, 0.08), y: randRange(rng, 10.2, 10.7), z: randRange(rng, -0.05, 0.06) };
    var baseR = randRange(rng, 0.28, 0.34);
    addThickBranch(trunkParts, 0, 0, 0, p1.x, p1.y, p1.z, baseR, bark[2], bark[0]);
    var r = baseR * 0.62;
    addThickBranch(trunkParts, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, r, bark[1], bark[0]);
    r *= 0.62;
    addThickBranch(trunkParts, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z, r, bark[0], bark[3]);

    var lower = {
      x: 0.0, y: 2.2, z: 0.0,
      amp: 0.010, speed: 0.58, phase: 0.3,
      tierParts: [], detailParts: [], cardParts: [], material: leafMat
    };
    var upper = {
      x: 0.0, y: 6.4, z: 0.0,
      amp: 0.016, speed: 0.72, phase: 1.7,
      tierParts: [], detailParts: [], cardParts: [], material: leafMat
    };

    var lowerTiers = [
      { y: 0.20, r: 2.85, h: 1.65 },
      { y: 1.35, r: 2.45, h: 1.50 },
      { y: 2.50, r: 2.05, h: 1.35 },
      { y: 3.55, r: 1.65, h: 1.20 }
    ];
    var upperTiers = [
      { y: 0.30, r: 1.45, h: 1.10 },
      { y: 1.15, r: 1.22, h: 1.00 },
      { y: 1.95, r: 1.02, h: 0.90 },
      { y: 2.70, r: 0.84, h: 0.82 },
      { y: 3.35, r: 0.66, h: 0.74 },
      { y: 3.95, r: 0.50, h: 0.66 }
    ];

    for (var i = 0; i < lowerTiers.length; i++) {
      addPineTier(lower.tierParts, lower.detailParts, lower.cardParts, bark, rng, lowerTiers[i], i, pineTints);
    }
    for (var j = 0; j < upperTiers.length; j++) {
      addPineTier(upper.tierParts, upper.detailParts, upper.cardParts, bark, rng, upperTiers[j], j + 4, pineTints);
    }

    // Remate superior y pequeñas agujas doradas.
    addAlignedPart(
      upper.detailParts,
      getConeGeometry(),
      0, 4.68, 0,
      0, 5.58, 0,
      0.34,
      leaf[2],
      leaf[4],
      0.1
    );
    for (var k = 0; k < 5; k++) {
      var a = (k / 5) * TAU + rng() * 0.4;
      addAlignedPart(
        upper.detailParts,
        getConeGeometry(),
        Math.cos(a) * 0.10, 4.55, Math.sin(a) * 0.10,
        Math.cos(a) * 0.70, 4.80, Math.sin(a) * 0.70,
        0.085,
        leaf[2],
        leaf[4],
        0.1
      );
    }

    if (pineMat) {
      lower.layers = [
        { parts: lower.tierParts, material: pineMat, castShadow: true },
        { parts: lower.detailParts, material: leafMat, castShadow: false }
      ];
      upper.layers = [
        { parts: upper.tierParts, material: pineMat, castShadow: true },
        { parts: upper.detailParts, material: leafMat, castShadow: false }
      ];
      if (pineBranchMat) {
        lower.layers.push({ parts: lower.cardParts, material: pineBranchMat, castShadow: false });
        upper.layers.push({ parts: upper.cardParts, material: pineBranchMat, castShadow: false });
      }
    } else {
      lower.parts = lower.tierParts.concat(lower.detailParts);
      upper.parts = upper.tierParts.concat(upper.detailParts);
    }

    var trunkGeo = mergeParts(trunkParts, hashString('pino_trunk_' + variant + (autumn ? 'a' : 'v')));
    var staticMeshes = [];
    if (trunkGeo) {
      staticMeshes.push(meshSpec(trunkGeo, getBarkMaterial('pino'), true, true));
    }

    return packTemplate(
      hashString('pino_pack_' + variant + (autumn ? 'a' : 'v')),
      staticMeshes,
      [lower, upper]
    );
  }

  // =========================================================================
  // 5. ARBUSTOS Y DETALLE DE SUELO
  // =========================================================================

  function buildRetama(autumn, variant) {
    var rng = makeRng(hashString('retama|' + variant + '|' + (autumn ? 'a' : 'v')));
    var pal = getPalette('retama', autumn);
    var leaf = pal.leaf;
    var stemColors = getColors('retama_stem', [0x3d5230, 0x4a6138, 0x587040, 0x687e4b]);
    var flowerColors = getColors('retama_flower', [0xcc9829, 0xd6a936, 0xb88224, 0xe0bd55, 0xa8731c]);
    var greenParts = [];
    var flowerParts = [];
    var cardParts = [];
    var cardMat = getFoliageCardMaterial('retama', autumn);
    var cardTints = getCardTints(autumn);
    var pivot = {
      x: 0, y: 0.04, z: 0,
      amp: 0.032, speed: 1.2, phase: 0.8,
      material: getDetailLeafMaterial()
    };

    var stemCount = 12;
    for (var i = 0; i < stemCount; i++) {
      var angle = (i / stemCount) * TAU + randRange(rng, -0.35, 0.35);
      var height = randRange(rng, 1.15, 1.9);
      var spread = randRange(rng, 0.38, 0.9);
      var midX = Math.cos(angle) * spread * 0.42;
      var midZ = Math.sin(angle) * spread * 0.42;
      var endX = Math.cos(angle) * spread;
      var endZ = Math.sin(angle) * spread;
      var color = stemColors[Math.floor(rng() * stemColors.length)];
      addBranch(greenParts, 0, 0.02, 0, midX, height * 0.58, midZ, randRange(rng, 0.012, 0.022), color, leaf[4]);
      addBranch(greenParts, midX, height * 0.58, midZ, endX, height * 0.88, endZ, randRange(rng, 0.007, 0.013), color, leaf[4]);
    }

    // Sólo unas pocas hojas 3D; el detalle fino vive en la tarjeta alpha.
    for (var l = 0; l < 18; l++) {
      var la = rng() * TAU;
      var lr = randRange(rng, 0.15, 0.86);
      var lci = Math.floor(rng() * 5);
      addLeaf(
        greenParts,
        Math.cos(la) * lr,
        randRange(rng, 0.25, 1.45),
        Math.sin(la) * lr,
        randRange(rng, 0.022, 0.045),
        randRange(rng, 0.04, 0.08),
        randRange(rng, -1.0, 0.4),
        rng() * TAU,
        randRange(rng, -1.0, 0.4),
        leaf[lci],
        leaf[Math.min(4, lci + 1)]
      );
    }

    var flowerLayerParts = [];
    for (var f = 0; f < 22; f++) {
      var fa = rng() * TAU;
      var fr = randRange(rng, 0.22, 0.94);
      var fy = randRange(rng, 0.42, 1.62);
      var fci = Math.floor(rng() * flowerColors.length);
      var fs = randRange(rng, 0.026, 0.042);
      addPart(
        flowerLayerParts,
        getFlowerHeadGeometry(),
        composeMatrix(
          Math.cos(fa) * fr, fy, Math.sin(fa) * fr,
          randRange(rng, -0.5, 0.5), rng() * TAU, randRange(rng, -0.5, 0.5),
          fs, fs, fs
        ),
        flowerColors[fci],
        flowerColors[Math.min(4, fci + 1)],
        0.09
      );
    }

    if (cardMat) {
      for (var c = 0; c < 6; c++) {
        addFoliageCard(
          cardParts,
          randRange(rng, -0.16, 0.16),
          randRange(rng, 0.84, 1.0),
          randRange(rng, -0.16, 0.16),
          randRange(rng, 1.9, 2.4),
          randRange(rng, 1.65, 2.1),
          randRange(rng, -0.10, 0.10),
          c * (Math.PI / 6) + randRange(rng, -0.18, 0.18),
          randRange(rng, -0.10, 0.10),
          cardTints[Math.floor(rng() * cardTints.length)],
          cardTints[Math.floor(rng() * cardTints.length)]
        );
      }
    }

    pivot.layers = [
      { parts: greenParts, material: getDetailLeafMaterial(), castShadow: true },
      { parts: flowerLayerParts, material: getFlowerMaterial(), castShadow: false }
    ];
    if (cardMat) {
      pivot.layers.push({ parts: cardParts, material: cardMat, castShadow: false });
    }

    return packTemplate(
      hashString('retama_pack_' + variant + (autumn ? 'a' : 'v')),
      [],
      [pivot]
    );
  }

  function buildMixto(autumn, variant) {
    var rng = makeRng(hashString('mixto|' + variant + '|' + (autumn ? 'a' : 'v')));
    var pal = getPalette('mixto', autumn);
    var leaf = pal.leaf;
    var bark = pal.bark;
    var flowerColors = getColors('mixto_flower', [0xd9a437, 0xe5c064, 0xb9852c, 0xe8d7a1]);
    var greenParts = [];
    var flowerParts = [];
    var cardParts = [];
    var cardMat = getFoliageCardMaterial('mixto', autumn);
    var cardTints = getCardTints(autumn);
    var pivot = {
      x: 0, y: 0.10, z: 0,
      amp: 0.025, speed: 0.95, phase: 1.1,
      material: getDetailLeafMaterial()
    };

    for (var i = 0; i < 6; i++) {
      var a = (i / 6) * TAU + randRange(rng, -0.3, 0.3);
      var r = randRange(rng, 0.20, 0.55);
      addBranch(
        greenParts,
        0, 0, 0,
        Math.cos(a) * r, randRange(rng, 0.35, 0.75), Math.sin(a) * r,
        randRange(rng, 0.014, 0.025),
        bark[2],
        leaf[4]
      );
    }

    for (var l = 0; l < 48; l++) {
      var la = rng() * TAU;
      var lr = randRange(rng, 0.22, 0.72);
      var lci = Math.floor(rng() * 5);
      addLeaf(
        greenParts,
        Math.cos(la) * lr,
        randRange(rng, 0.22, 1.08),
        Math.sin(la) * lr,
        randRange(rng, 0.08, 0.15),
        randRange(rng, 0.15, 0.28),
        randRange(rng, -0.9, 0.6),
        rng() * TAU,
        randRange(rng, -0.9, 0.6),
        leaf[lci],
        leaf[Math.min(4, lci + 1)]
      );
    }

    for (var f = 0; f < 18; f++) {
      var fa = rng() * TAU;
      var fr = randRange(rng, 0.3, 0.72);
      var fs = randRange(rng, 0.030, 0.048);
      var fci = Math.floor(rng() * flowerColors.length);
      addPart(
        flowerParts,
        getFlowerHeadGeometry(),
        composeMatrix(
          Math.cos(fa) * fr, randRange(rng, 0.5, 1.1), Math.sin(fa) * fr,
          randRange(rng, -0.5, 0.5), rng() * TAU, randRange(rng, -0.5, 0.5),
          fs, fs, fs
        ),
        flowerColors[fci],
        flowerColors[Math.min(3, fci + 1)],
        0.09
      );
    }

    if (cardMat) {
      for (var c = 0; c < 6; c++) {
        addFoliageCard(
          cardParts,
          randRange(rng, -0.14, 0.14),
          randRange(rng, 0.5, 0.65),
          randRange(rng, -0.14, 0.14),
          randRange(rng, 1.3, 1.75),
          randRange(rng, 1.15, 1.55),
          randRange(rng, -0.16, 0.16),
          c * (Math.PI / 6) + randRange(rng, -0.2, 0.2),
          randRange(rng, -0.16, 0.16),
          cardTints[Math.floor(rng() * cardTints.length)],
          cardTints[Math.floor(rng() * cardTints.length)]
        );
      }
    }

    pivot.layers = [
      { parts: greenParts, material: getDetailLeafMaterial(), castShadow: true },
      { parts: flowerParts, material: getFlowerMaterial(), castShadow: false }
    ];
    if (cardMat) {
      pivot.layers.push({ parts: cardParts, material: cardMat, castShadow: false });
    }

    return packTemplate(
      hashString('mixto_pack_' + variant + (autumn ? 'a' : 'v')),
      [],
      [pivot]
    );
  }

  function buildAgave(variant) {
    var rng = makeRng(hashString('agave|' + variant));
    var colors = getColors('agave_leaf', AGAVE_COLORS);
    var dry = getColors('agave_dry', AGAVE_DRY);
    var parts = [];
    var pivot = {
      x: 0, y: 0, z: 0,
      amp: 0.006, speed: 0.52, phase: 0.5,
      material: getAgaveMaterial()
    };

    function addRosetteLeaf(azimuth, tilt, length, width, ci, topIdx) {
      addPart(
        parts,
        getAgaveLeafGeometry(),
        composeMatrix(
          0, 0.03, 0,
          tilt, azimuth, randRange(rng, -0.08, 0.08),
          width, length, width
        ),
        colors[ci],
        colors[topIdx],
        0.08
      );
    }

    var outer = 13;
    for (var i = 0; i < outer; i++) {
      var a = (i / outer) * TAU + randRange(rng, -0.14, 0.14);
      addRosetteLeaf(a, randRange(rng, 0.66, 0.88), randRange(rng, 0.95, 1.25), randRange(rng, 0.31, 0.4), Math.floor(rng() * 3), 4);
    }
    var middle = 10;
    for (var j = 0; j < middle; j++) {
      var a2 = (j / middle) * TAU + 0.4 + randRange(rng, -0.14, 0.14);
      addRosetteLeaf(a2, randRange(rng, 0.46, 0.66), randRange(rng, 0.72, 0.96), randRange(rng, 0.28, 0.36), 1 + Math.floor(rng() * 3), 4);
    }
    var inner = 7;
    for (var k = 0; k < inner; k++) {
      var a3 = (k / inner) * TAU + 0.9 + randRange(rng, -0.18, 0.18);
      addRosetteLeaf(a3, randRange(rng, 0.14, 0.36), randRange(rng, 0.5, 0.74), randRange(rng, 0.23, 0.31), 2 + Math.floor(rng() * 3), 4);
    }

    // Hojas secas caídas en la base.
    for (var d = 0; d < 3; d++) {
      var ad = (d / 3) * TAU + 0.2;
      addPart(
        parts,
        getAgaveLeafGeometry(),
        composeMatrix(
          0, 0.02, 0,
          randRange(rng, 1.28, 1.45), ad, randRange(rng, -0.12, 0.12),
          randRange(rng, 0.14, 0.19), randRange(rng, 0.32, 0.46), randRange(rng, 0.14, 0.19)
        ),
        dry[d],
        dry[d],
        0.09
      );
    }

    pivot.parts = parts;
    return packTemplate(hashString('agave_pack_' + variant), [], [pivot]);
  }

  function buildGrass(autumn, variant) {
    var rng = makeRng(hashString('grass|' + variant + '|' + (autumn ? 'a' : 'v')));
    var colors = getColors(autumn ? 'grass_autumn' : 'grass_green', autumn ? GRASS_COLORS.autumn : GRASS_COLORS.green);
    var parts = [];
    var pivot = {
      x: 0, y: 0, z: 0,
      amp: 0.055, speed: 1.45, phase: 1.2,
      material: getDetailLeafMaterial()
    };

    var blades = 38;
    for (var i = 0; i < blades; i++) {
      var a = rng() * TAU;
      var baseR = Math.sqrt(rng()) * 0.15;
      var ci = Math.floor(rng() * 5);
      addPart(
        parts,
        getGrassBladeGeometry(),
        composeMatrix(
          Math.cos(a) * baseR, 0, Math.sin(a) * baseR,
          randRange(rng, -0.46, 0.46),
          rng() * TAU,
          randRange(rng, -0.46, 0.46),
          randRange(rng, 0.010, 0.032),
          randRange(rng, 0.42, 1.0),
          randRange(rng, 0.42, 1.0)
        ),
        colors[ci],
        colors[Math.min(4, ci + 1 + Math.floor(rng() * 2))],
        0.1
      );
    }

    // Algunas hojas anchas y secas para variar la silueta.
    var dry = getColors('grass_dry', [0x8b7747, 0xa38b56, 0xb19c66]);
    for (var d = 0; d < 5; d++) {
      var da = rng() * TAU;
      addPart(
        parts,
        getGrassBladeGeometry(),
        composeMatrix(
          Math.cos(da) * randRange(rng, 0.02, 0.12), 0, Math.sin(da) * randRange(rng, 0.02, 0.12),
          randRange(rng, -0.28, 0.28), rng() * TAU, randRange(rng, -0.28, 0.28),
          randRange(rng, 0.03, 0.052),
          randRange(rng, 0.5, 0.9),
          randRange(rng, 0.5, 0.9)
        ),
        dry[Math.floor(rng() * dry.length)],
        colors[4],
        0.1
      );
    }

    // Cinco espigas doradas.
    for (var s = 0; s < 5; s++) {
      var sa = rng() * TAU;
      var sr = Math.sqrt(rng()) * 0.1;
      var sx = Math.cos(sa) * sr;
      var sz = Math.sin(sa) * sr;
      var sh = randRange(rng, 0.72, 0.98);
      addLimb(parts, sx, 0, sz, sx + randRange(rng, -0.02, 0.02), sh, sz + randRange(rng, -0.02, 0.02), 0.011, colors[3], colors[4]);
      addPart(
        parts,
        getConeGeometry(),
        composeMatrix(sx, sh, sz, 0, rng() * TAU, 0, 0.035, randRange(rng, 0.12, 0.18), 0.035),
        colors[3],
        colors[4],
        0.1
      );
    }

    pivot.parts = parts;
    return packTemplate(hashString('grass_pack_' + variant + (autumn ? 'a' : 'v')), [], [pivot]);
  }

  function buildFlowers(variant) {
    var rng = makeRng(hashString('flowers|' + variant));
    var petals = getColors('flower_petals', FLOWER_PETALS);
    var centers = getColors('flower_centers', FLOWER_CENTER);
    var greens = getColors('flower_greens', FLOWER_GREEN);
    var greenParts = [];
    var petalParts = [];
    var pivot = {
      x: 0, y: 0, z: 0,
      amp: 0.060, speed: 1.35, phase: 2.0
    };

    var count = 28 + Math.floor(rng() * 7);
    for (var i = 0; i < count; i++) {
      var angle = rng() * TAU;
      var radius = Math.sqrt(rng()) * 0.52;
      var x = Math.cos(angle) * radius;
      var z = Math.sin(angle) * radius;
      var height = randRange(rng, 0.15, 0.36);
      var stemColor = greens[Math.floor(rng() * greens.length)];

      addAlignedPart(
        greenParts,
        getTwigGeometry(),
        x, 0, z,
        x + randRange(rng, -0.02, 0.02), height, z + randRange(rng, -0.02, 0.02),
        randRange(rng, 0.004, 0.007),
        stemColor,
        greens[greens.length - 1],
        0.08
      );

      // Tres colores protagonistas: blanco, amarillo y magenta.
      var colorIdx = i % 3 === 0 ? 0 : (i % 3 === 1 ? 1 : 2);
      if (rng() < 0.18) colorIdx = i % 2 === 0 ? 3 : 4;
      var petalColor = petals[colorIdx];
      var petalTop = petalColor;
      var headSize = randRange(rng, 0.030, 0.046);
      var tiltX = randRange(rng, 0.04, 0.28);
      var tiltZ = randRange(rng, -0.20, 0.20);
      addPart(
        petalParts,
        getFlowerHeadGeometry(),
        composeMatrix(x, height, z, tiltX, rng() * TAU, tiltZ, headSize, headSize, headSize),
        petalColor,
        petalTop,
        0.1
      );
      addPart(
        petalParts,
        getOctahedronGeometry(),
        composeMatrix(x, height + 0.008, z, 0, 0, 0, headSize * 0.16, headSize * 0.11, headSize * 0.16),
        centers[Math.floor(rng() * centers.length)],
        centers[centers.length - 1],
        0.1
      );

      // Hoja basal.
      addPart(
        greenParts,
        getGrassBladeGeometry(),
        composeMatrix(
          x + randRange(rng, -0.03, 0.03), 0, z + randRange(rng, -0.03, 0.03),
          randRange(rng, 0.9, 1.35), rng() * TAU, randRange(rng, -0.35, 0.35),
          randRange(rng, 0.006, 0.016), randRange(rng, 0.05, 0.11), randRange(rng, 0.05, 0.11)
        ),
        greens[Math.floor(rng() * greens.length)],
        greens[greens.length - 1],
        0.1
      );
    }

    // Matita basal que integra el parche con el suelo.
    for (var g = 0; g < 10; g++) {
      var ga = rng() * TAU;
      var gr = Math.sqrt(rng()) * 0.54;
      addPart(
        greenParts,
        getGrassBladeGeometry(),
        composeMatrix(
          Math.cos(ga) * gr, 0, Math.sin(ga) * gr,
          randRange(rng, -0.6, 0.6), rng() * TAU, randRange(rng, -0.6, 0.6),
          randRange(rng, 0.012, 0.025), randRange(rng, 0.08, 0.18), randRange(rng, 0.08, 0.18)
        ),
        greens[Math.floor(rng() * greens.length)],
        greens[greens.length - 1],
        0.1
      );
    }

    pivot.layers = [
      { parts: greenParts, material: getDetailLeafMaterial(), castShadow: false },
      { parts: petalParts, material: getFlowerMaterial(), castShadow: false }
    ];

    return packTemplate(hashString('flowers_pack_' + variant), [], [pivot]);
  }

  function buildRock(variant) {
    var rng = makeRng(hashString('rock|' + variant));
    var colors = getColors('rock_colors', ROCK_COLORS);
    var parts = [];

    // Bloque principal ancho y bajo.
    var sy = randRange(rng, 0.34, 0.60);
    var sx = randRange(rng, 0.55, 0.92);
    var sz = randRange(rng, 0.50, 0.85);
    addPart(
      parts,
      getRockGeometry(variant % 3),
      composeMatrix(
        randRange(rng, -0.12, 0.12), sy * 0.55 - 0.08, randRange(rng, -0.12, 0.12),
        randRange(rng, -0.12, 0.12), rng() * TAU, randRange(rng, -0.12, 0.12),
        sx, sy, sz
      ),
      colors[Math.floor(rng() * 3)],
      colors[2 + Math.floor(rng() * 2)],
      0.07
    );

    // Piedra acompañante y pebbles.
    for (var i = 0; i < 3; i++) {
      var a = rng() * TAU;
      var d = randRange(rng, 0.38, 0.72);
      var ss = randRange(rng, 0.13, 0.32);
      var ci = 1 + Math.floor(rng() * (colors.length - 1));
      addPart(
        parts,
        getRockGeometry((variant + i + 1) % 3),
        composeMatrix(
          Math.cos(a) * d, ss * 0.5 - 0.06, Math.sin(a) * d,
          randRange(rng, -0.2, 0.2), rng() * TAU, randRange(rng, -0.2, 0.2),
          ss * randRange(rng, 0.8, 1.5), ss * randRange(rng, 0.65, 1.1), ss * randRange(rng, 0.8, 1.4)
        ),
        colors[ci],
        colors[Math.min(colors.length - 1, ci + 1)],
        0.08
      );
    }

    var geo = mergeParts(parts, hashString('rock_merge_' + variant));
    var staticMeshes = [];
    if (geo) staticMeshes.push(meshSpec(geo, getRockMaterial(), true, true));
    return packTemplate(hashString('rock_pack_' + variant), staticMeshes, []);
  }

  // =========================================================================
  // 6. FÁBRICAS DE PLANTILLAS
  // =========================================================================

  function getTreeTemplate(type, autumn, variant) {
    var key = 'tree|' + type + '|' + (autumn ? 1 : 0) + '|' + variant;
    if (!templateCache[key]) {
      templateCache[key] = type === 'eucalipto' ? buildEucalipto(autumn, variant)
        : type === 'capuli' ? buildCapuli(autumn, variant)
        : type === 'sauce' ? buildSauce(autumn, variant)
        : buildPino(autumn, variant);
    }
    return templateCache[key];
  }

  function getBushTemplate(kind, autumn, variant) {
    var key = 'bush|' + kind + '|' + (autumn ? 1 : 0) + '|' + variant;
    if (!templateCache[key]) {
      templateCache[key] = kind === 'retama' ? buildRetama(autumn, variant) : buildMixto(autumn, variant);
    }
    return templateCache[key];
  }

  function getAgaveTemplate(variant) {
    var key = 'agave|' + variant;
    if (!templateCache[key]) templateCache[key] = buildAgave(variant);
    return templateCache[key];
  }

  function getGrassTemplate(autumn, variant) {
    var key = 'grass|' + (autumn ? 1 : 0) + '|' + variant;
    if (!templateCache[key]) templateCache[key] = buildGrass(autumn, variant);
    return templateCache[key];
  }

  function getFlowerTemplate(variant) {
    var key = 'flowers|' + variant;
    if (!templateCache[key]) templateCache[key] = buildFlowers(variant);
    return templateCache[key];
  }

  function getRockTemplate(variant) {
    var key = 'rock|' + variant;
    if (!templateCache[key]) templateCache[key] = buildRock(variant);
    return templateCache[key];
  }

  // =========================================================================
  // 7. API PÚBLICA
  // =========================================================================

  function normalizeTreeType(type) {
    var t = String(type === undefined || type === null ? '' : type).toLowerCase().replace(/í/g, 'i');
    if (TREE_TYPES.indexOf(t) !== -1) return t;
    warnOnce('tree_' + t, 'Tipo de árbol desconocido "' + type + '". Uso eucalipto.');
    return 'eucalipto';
  }

  function createTree(type, options) {
    var treeType = normalizeTreeType(type);
    var opts = readOptions(options, true);
    var rng = makeRng((opts.seed ^ hashString('tree:' + treeType)) >>> 0);
    var variant = Math.floor(rng() * TREE_VARIANTS) % TREE_VARIANTS;
    var template = getTreeTemplate(treeType, opts.autumn, variant);
    var range = TREE_HEIGHTS[treeType];
    var targetHeight = randRange(rng, range[0], range[1]) * opts.scale;
    var tree = instantiateTemplate(
      template, opts, targetHeight,
      randRange(rng, 0.92, 1.08),
      rng() * TAU,
      randRange(rng, 0.88, 1.12)
    );
    tree.name = 'arbol_' + treeType;
    tree.userData.treeType = treeType;
    tree.userData.variant = variant;
    return tree;
  }

  function createBush(options) {
    var raw = options;
    if (typeof raw === 'string') raw = { type: raw };
    if (!raw || typeof raw !== 'object') raw = {};

    var typeRaw = raw.type !== undefined ? raw.type : raw.kind;
    var kind = typeRaw === undefined || typeRaw === null ? 'mixto' : String(typeRaw).toLowerCase();
    if (kind === 'mixed' || kind === 'mixta' || kind === '') kind = 'mixto';
    if (kind !== 'retama' && kind !== 'mixto') {
      warnOnce('bush_' + kind, 'Tipo de arbusto desconocido "' + kind + '". Uso mixto.');
      kind = 'mixto';
    }

    var opts = readOptions(raw, true);
    var rng = makeRng((opts.seed ^ hashString('bush:' + kind)) >>> 0);
    var variant = Math.floor(rng() * DETAIL_VARIANTS) % DETAIL_VARIANTS;
    var template = getBushTemplate(kind, opts.autumn, variant);
    var range = kind === 'retama' ? [1.3, 2.2] : [0.75, 1.35];
    var targetHeight = randRange(rng, range[0], range[1]) * opts.scale;
    var bush = instantiateTemplate(
      template, opts, targetHeight,
      randRange(rng, 0.9, 1.1),
      rng() * TAU,
      randRange(rng, 0.9, 1.12)
    );
    bush.name = 'arbusto_' + kind;
    bush.userData.bushType = kind;
    bush.userData.variant = variant;
    return bush;
  }

  function createAgave(options) {
    var opts = readOptions(options, true);
    var rng = makeRng((opts.seed ^ hashString('agave')) >>> 0);
    var variant = Math.floor(rng() * DETAIL_VARIANTS) % DETAIL_VARIANTS;
    var template = getAgaveTemplate(variant);
    var targetHeight = randRange(rng, 0.8, 1.3) * opts.scale;
    var agave = instantiateTemplate(
      template, opts, targetHeight,
      randRange(rng, 0.9, 1.1),
      rng() * TAU,
      randRange(rng, 0.9, 1.1)
    );
    agave.name = 'agave';
    agave.userData.variant = variant;
    return agave;
  }

  function createGrassClump(options) {
    var opts = readOptions(options, false);
    var rng = makeRng((opts.seed ^ hashString('grass')) >>> 0);
    var variant = Math.floor(rng() * DETAIL_VARIANTS) % DETAIL_VARIANTS;
    var template = getGrassTemplate(opts.autumn, variant);
    var targetHeight = randRange(rng, 0.55, 1.05) * opts.scale;
    var grass = instantiateTemplate(
      template, opts, targetHeight,
      randRange(rng, 0.8, 1.2),
      rng() * TAU,
      randRange(rng, 0.9, 1.15)
    );
    grass.name = 'pasto';
    grass.userData.variant = variant;
    return grass;
  }

  function createFlowerPatch(options) {
    var opts = readOptions(options, false);
    var rng = makeRng((opts.seed ^ hashString('flowers')) >>> 0);
    var variant = Math.floor(rng() * DETAIL_VARIANTS) % DETAIL_VARIANTS;
    var template = getFlowerTemplate(variant);
    var patchScale = opts.scale * randRange(rng, 0.85, 1.18);
    var targetHeight = template.height * patchScale;
    var flowers = instantiateTemplate(
      template, opts, targetHeight,
      randRange(rng, 0.9, 1.12),
      rng() * TAU,
      randRange(rng, 0.9, 1.15)
    );
    flowers.name = 'flores_silvestres';
    flowers.userData.variant = variant;
    return flowers;
  }

  function createRock(options) {
    var opts = readOptions(options, true);
    var rng = makeRng((opts.seed ^ hashString('rock')) >>> 0);
    var variant = Math.floor(rng() * DETAIL_VARIANTS) % DETAIL_VARIANTS;
    var template = getRockTemplate(variant);
    var targetHeight = randRange(rng, 0.5, 1.2) * opts.scale;
    var rock = instantiateTemplate(
      template, opts, targetHeight,
      randRange(rng, 0.9, 1.12),
      rng() * TAU,
      1
    );
    rock.name = 'roca_andina';
    rock.userData.variant = variant;
    return rock;
  }

  // =========================================================================
  // 8. VIENTO (sin allocations por frame)
  // =========================================================================

  function update(elapsed, dt) {
    var t;
    if (typeof elapsed === 'number' && isFinite(elapsed)) {
      t = elapsed;
      windClock = elapsed;
    } else {
      var step = (typeof dt === 'number' && isFinite(dt) && dt > 0) ? dt : 0.016;
      windClock += step;
      t = windClock;
    }

    for (var i = 0; i < windTargets.length; i++) {
      var w = windTargets[i];
      var gust = 0.7 + 0.3 * Math.sin(t * 0.29 + w.phase * 0.63);
      var sway = Math.sin(t * w.speed + w.phase);
      var cross = Math.cos(t * w.speed * 0.73 + w.phase * 1.37);
      w.object.rotation.z = w.baseZ + sway * w.amp * gust;
      w.object.rotation.x = w.baseX + cross * w.amp * 0.52 * gust;
    }
  }

  window.MariangulaNature = {
    TREE_TYPES: TREE_TYPES.slice(),
    createTree: createTree,
    createBush: createBush,
    createAgave: createAgave,
    createGrassClump: createGrassClump,
    createFlowerPatch: createFlowerPatch,
    createRock: createRock,
    update: update
  };
})();