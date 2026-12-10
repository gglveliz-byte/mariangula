/**
 * @file web/js/props.js
 * @description Kit modular de props 3D para la aldea andina colonial de Mariangula (Acto I).
 *              Estilo estilizado-realista: adobe, terracota, madera oscura, piedra andina y
 *              acentos dorados de faroles. Pensado para leerse bien entre 2 y 20 m.
 *
 *              Requiere Three.js r128 global (window.THREE). No usa imports ni módulos.
 *              Sin texturas externas: sólo CanvasTexture para los letreros.
 *
 *              Uso:
 *                const poste = MariangulaProps.createLanternPost({ light: true });
 *                poste.position.set(3, 0, -2);
 *                scene.add(poste);
 *                // En el bucle:
 *                MariangulaProps.update(clock.getElapsedTime(), delta);
 *
 *              Nota de rendimiento: las luces de farol se limitan a MAX_POINT_LIGHTS
 *              (4) por escena y sólo una puede proyectar sombra, con mapa 512 px.
 * @global window.MariangulaProps
 */
(function (global) {
  'use strict';

  const T = global.THREE;
  if (!T) {
    console.error('[MariangulaProps] Falta window.THREE (Three.js r128).');
    return;
  }

  const PI = Math.PI;
  const TAU = PI * 2;
  const HALF_PI = PI * 0.5;

  // ==================================================================
  // 1. CACHÉS DE MATERIALES Y GEOMETRÍAS
  //    Todo lo que se repite en la aldea comparte material/geometría.
  // ==================================================================
  const matCache = new Map();
  const geoCache = new Map();

  /** Crea o recupera un MeshStandardMaterial opaco. */
  function standard(color, roughness, metalness, flatShading) {
    const rough = roughness === undefined ? 0.85 : roughness;
    const metal = metalness === undefined ? 0.02 : metalness;
    const key = 's|' + color + '|' + rough + '|' + metal + '|' + (flatShading ? 1 : 0);
    let m = matCache.get(key);
    if (!m) {
      m = new T.MeshStandardMaterial({
        color: color,
        roughness: rough,
        metalness: metal,
        flatShading: !!flatShading
      });
      matCache.set(key, m);
    }
    return m;
  }

  /** Caché genérica para materiales especiales (vidrio, tela, emisivos). */
  function special(key, build) {
    let m = matCache.get(key);
    if (!m) {
      m = build();
      matCache.set(key, m);
    }
    return m;
  }

  /** Tela con doble cara: toldos, ropa, banderines. */
  function cloth(color, roughness) {
    return special('cloth|' + color + '|' + (roughness || 0.94), function () {
      return new T.MeshStandardMaterial({
        color: color,
        roughness: roughness === undefined ? 0.94 : roughness,
        metalness: 0.0,
        side: T.DoubleSide
      });
    });
  }

  // Paleta base de la aldea al atardecer.
  const C = {
    wood: 0x4a3020,
    woodDark: 0x2e1f16,
    woodDeep: 0x20150e,
    woodLight: 0x6b4a2e,
    woodWarm: 0x7b552f,
    iron: 0x2a2724,
    ironLight: 0x4b453f,
    stone: 0x7b7467,
    stoneMid: 0x696256,
    stoneDark: 0x514c43,
    stoneLight: 0x918878,
    stoneWarm: 0x847668,
    adobe: 0xaa7a56,
    adobeDark: 0x8a5f41,
    terracotta: 0x9c4b2d,
    terracottaDark: 0x71351f,
    cream: 0xd8c39d,
    creamDark: 0xbaa37e,
    gold: 0xbe8d3c,
    goldDark: 0x88611f,
    leaf: 0x4e6b3f,
    leafDark: 0x384f2d,
    leafOlive: 0x5c6540,
    jute: 0x9a7f52,
    juteDark: 0x755e3c,
    skin: 0xc38a60,
    skinWarm: 0xcf986c,
    skinShade: 0xaa734c,
    hair: 0x2a1c15,
    hairBrown: 0x4a2f20,
    blush: 0xd9907b,
    corn: 0xd19a32,
    cornDark: 0xb37a27,
    water: 0x3f6c70
  };

  const M = {
    wood: standard(C.wood, 0.86),
    woodDark: standard(C.woodDark, 0.9),
    woodDeep: standard(C.woodDeep, 0.92),
    woodLight: standard(C.woodLight, 0.82),
    woodWarm: standard(C.woodWarm, 0.8),
    iron: standard(C.iron, 0.48, 0.62),
    ironLight: standard(C.ironLight, 0.42, 0.58),
    stone: standard(C.stone, 0.96, 0.02, true),
    stoneMid: standard(C.stoneMid, 0.98, 0.02, true),
    stoneDark: standard(C.stoneDark, 0.98, 0.02, true),
    stoneLight: standard(C.stoneLight, 0.95, 0.02, true),
    stoneWarm: standard(C.stoneWarm, 0.97, 0.02, true),
    adobe: standard(C.adobe, 0.95),
    adobeDark: standard(C.adobeDark, 0.96),
    terracotta: standard(C.terracotta, 0.88),
    terracottaDark: standard(C.terracottaDark, 0.9),
    cream: standard(C.cream, 0.9),
    creamDark: standard(C.creamDark, 0.92),
    gold: standard(C.gold, 0.32, 0.55),
    goldDark: standard(C.goldDark, 0.4, 0.45),
    leaf: standard(C.leaf, 0.92),
    leafDark: standard(C.leafDark, 0.94),
    leafOlive: standard(C.leafOlive, 0.93),
    jute: standard(C.jute, 0.98),
    juteDark: standard(C.juteDark, 0.98),
    corn: standard(C.corn, 0.78),
    cornDark: standard(C.cornDark, 0.85),
    rope: standard(0x7a6247, 0.98),
    candle: standard(0xe7d6b0, 0.85),
    shine: standard(0xffffff, 0.3),
    skin: standard(C.skin, 0.82),
    skinWarm: standard(C.skinWarm, 0.8),
    skinShade: standard(C.skinShade, 0.84),
    hair: standard(C.hair, 0.72),
    hairBrown: standard(C.hairBrown, 0.74),

    // Vidrio de farol: ámbar cálido, con un leve emisivo para lucir de noche.
    glass: special('glass-lantern', function () {
      return new T.MeshStandardMaterial({
        color: 0xffc37a,
        roughness: 0.22,
        metalness: 0.05,
        transparent: true,
        opacity: 0.32,
        emissive: 0xff8a2a,
        emissiveIntensity: 0.45,
        side: T.DoubleSide,
        depthWrite: false
      });
    }),

    // Vitrina de carrito de dulces: vidrio neutro algo sucio.
    showcaseGlass: special('glass-showcase', function () {
      return new T.MeshStandardMaterial({
        color: 0xd9e6e2,
        roughness: 0.12,
        metalness: 0.08,
        transparent: true,
        opacity: 0.17,
        side: T.DoubleSide,
        depthWrite: false
      });
    }),

    // Llama / núcleo luminoso del farol.
    flame: special('flame', function () {
      return new T.MeshStandardMaterial({
        color: 0xffc066,
        emissive: 0xff8a1e,
        emissiveIntensity: 1.5,
        roughness: 0.4,
        metalness: 0.0
      });
    }),

    // Halo aditivo barato alrededor de la llama (sin textura).
    lanternHalo: special('lantern-halo', function () {
      return new T.MeshBasicMaterial({
        color: 0xff9a3a,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: T.AdditiveBlending
      });
    }),

    // Oro de acentos y marcadores de misión.
    missionGold: special('mission-gold', function () {
      return new T.MeshStandardMaterial({
        color: 0xd9a341,
        emissive: 0xa9670c,
        emissiveIntensity: 0.65,
        roughness: 0.3,
        metalness: 0.6
      });
    })
  };

  // ------------------------------------------------------------------
  // Geometrías compartidas (claves con decimales fijos para no duplicar).
  // ------------------------------------------------------------------
  function cachedGeo(key, build) {
    let g = geoCache.get(key);
    if (!g) {
      g = build();
      geoCache.set(key, g);
    }
    return g;
  }

  function GBox(w, h, d) {
    return cachedGeo('b|' + w + '|' + h + '|' + d, function () {
      return new T.BoxGeometry(w, h, d);
    });
  }

  function GCyl(rTop, rBottom, h, seg, open) {
    const s = Math.max(3, Math.round(seg || 8));
    return cachedGeo('c|' + rTop + '|' + rBottom + '|' + h + '|' + s + '|' + (open ? 1 : 0), function () {
      return new T.CylinderGeometry(rTop, rBottom, h, s, 1, !!open);
    });
  }

  function GSph(r, ws, hs) {
    const w = Math.max(3, Math.round(ws || 8));
    const h = Math.max(2, Math.round(hs || 6));
    return cachedGeo('s|' + r + '|' + w + '|' + h, function () {
      return new T.SphereGeometry(r, w, h);
    });
  }

  function GIco(r, detail) {
    const d = detail || 0;
    return cachedGeo('i|' + r + '|' + d, function () {
      return new T.IcosahedronGeometry(r, d);
    });
  }

  function GCone(r, h, seg) {
    const s = Math.max(3, Math.round(seg || 8));
    return cachedGeo('k|' + r + '|' + h + '|' + s, function () {
      return new T.ConeGeometry(r, h, s);
    });
  }

  function GTorus(radius, tube, radialSeg, tubularSeg, arc) {
    const rs = Math.max(3, Math.round(radialSeg || 4));
    const ts = Math.max(3, Math.round(tubularSeg || 10));
    const a = arc || TAU;
    return cachedGeo('t|' + radius + '|' + tube + '|' + rs + '|' + ts + '|' + a, function () {
      return new T.TorusGeometry(radius, tube, rs, ts, a);
    });
  }

  function GPlane(w, h, ws, hs) {
    const x = ws || 1;
    const y = hs || 1;
    return cachedGeo('p|' + w + '|' + h + '|' + x + '|' + y, function () {
      return new T.PlaneGeometry(w, h, x, y);
    });
  }

  function GCircle(r, seg) {
    const s = seg || 16;
    return cachedGeo('g|' + r + '|' + s, function () {
      return new T.CircleGeometry(r, s);
    });
  }

  // ------------------------------------------------------------------
  // Helpers de construcción.
  // ------------------------------------------------------------------
  function makeGroup(name) {
    const g = new T.Group();
    if (name) g.name = name;
    return g;
  }

  /** Añade una malla posicionada. `cast` y `receive` son opcionales. */
  function put(parent, geo, material, x, y, z, cast, receive) {
    const mesh = new T.Mesh(geo, material);
    mesh.position.set(x || 0, y || 0, z || 0);
    if (cast) mesh.castShadow = true;
    if (receive) mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const _up = new T.Vector3(0, 1, 0);

  /** Viga cilíndrica entre dos puntos. Se usa para refuerzos y cuerdas tensas. */
  function beamBetween(parent, material, ax, ay, az, bx, by, bz, radius, seg, cast) {
    const a = new T.Vector3(ax, ay, az);
    const b = new T.Vector3(bx, by, bz);
    const dir = new T.Vector3().subVectors(b, a);
    const len = dir.length();
    const mesh = new T.Mesh(GCyl(radius, radius, Math.max(len, 0.001), seg || 6), material);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(_up, dir.normalize());
    if (cast) mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  /** Cuerda con comba (catenaria aproximada) mediante un tubo de pocos lados. */
  function ropeMesh(parent, ax, ay, az, bx, by, bz, sag, radius) {
    const a = new T.Vector3(ax, ay, az);
    const b = new T.Vector3(bx, by, bz);
    const mid = new T.Vector3().addVectors(a, b).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new T.QuadraticBezierCurve3(a, mid, b);
    const geo = new T.TubeGeometry(curve, 10, radius || 0.009, 3, false);
    const mesh = new T.Mesh(geo, M.rope);
    parent.add(mesh);
    return { mesh: mesh, curve: curve };
  }

  /** Banderín triangular colgante; el borde superior queda en y=0. */
  function GPennant(w, h) {
    return cachedGeo('pennant|' + w + '|' + h, function () {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([
        -w * 0.5, 0, 0,
        w * 0.5, 0, 0,
        0, -h, 0
      ], 3));
      g.setIndex([0, 1, 2]);
      g.computeVertexNormals();
      return g;
    });
  }

  /** Placa de piedra facetada: icosaedro aplastado y girado. */
  function addRock(parent, x, y, z, sx, sy, sz, ry, material, cast) {
    const rock = put(parent, GIco(1, 0), material || M.stone, x, y, z, cast, false);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(ry * 0.4, ry, ry * 0.7);
    return rock;
  }

  /**
   * Fábrica de luz de farol con presupuesto global.
   * Sólo la primera luz que lo pida puede proyectar sombra.
   */
  const MAX_POINT_LIGHTS = 4;
  let pointLightCount = 0;
  let shadowedPointLightCount = 0;

  function addLanternLight(parent, intensity, distance, wantShadow) {
    if (pointLightCount >= MAX_POINT_LIGHTS) return null;
    const light = new T.PointLight(0xffa24a, intensity, distance, 2);
    light.position.set(0, -0.21, 0);

    if (wantShadow && shadowedPointLightCount < 1) {
      light.castShadow = true;
      light.shadow.mapSize.width = 512;
      light.shadow.mapSize.height = 512;
      light.shadow.camera.near = 0.08;
      light.shadow.camera.far = distance;
      light.shadow.bias = -0.0025;
      shadowedPointLightCount++;
    }

    parent.add(light);
    pointLightCount++;
    animated.lights.push({
      light: light,
      base: intensity,
      phase: Math.random() * TAU
    });
    return light;
  }

  // ------------------------------------------------------------------
  // Registros animables. `update` recorre estos arrays sin crear objetos.
  // ------------------------------------------------------------------
  const animated = {
    lights: [],
    waters: [],
    cloths: [],
    banners: [],
    chickens: [],
    dogs: [],
    tops: [],
    lanterns: [],
    glows: []
  };

  // ==================================================================
  // 2. FAROLES
  // ==================================================================

  /**
   * Cuerpo del farol de hierro (sin poste). El origen es la argolla superior;
   * el cuerpo cuelga hacia -Y. Devuelve { group, glass, flame }.
   */
  function buildLanternBody(scale) {
    const g = makeGroup('lanternBody');
    g.scale.setScalar(scale === undefined ? 0.82 : scale);

    // Argolla y cuello de unión a la cadena.
    put(g, GTorus(0.024, 0.005, 4, 8), M.iron, 0, 0.115, 0, false).rotation.x = HALF_PI;
    put(g, GCyl(0.028, 0.04, 0.035, 6), M.iron, 0, 0.085, 0, false);

    // Sombrero cónico con remate y aleta inferior.
    put(g, GCone(0.165, 0.105, 8), M.iron, 0, 0.035, 0, true);
    put(g, GCyl(0.135, 0.145, 0.03, 8), M.iron, 0, -0.025, 0, false);
    const goldBand = put(g, GTorus(0.145, 0.006, 4, 12), M.gold, 0, -0.005, 0, false);
    goldBand.rotation.x = HALF_PI;

    // 8 barillas verticales del marco.
    const barGeo = GBox(0.012, 0.295, 0.014);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const bar = put(g, barGeo, M.iron, Math.cos(a) * 0.112, -0.2, Math.sin(a) * 0.112, false);
      bar.rotation.y = -a;
    }

    // Aros superior e inferior.
    put(g, GCyl(0.126, 0.126, 0.032, 8), M.iron, 0, -0.052, 0, false);
    put(g, GCyl(0.132, 0.132, 0.036, 8), M.iron, 0, -0.352, 0, false);
    put(g, GCyl(0.145, 0.145, 0.022, 8), M.iron, 0, -0.376, 0, false);

    // Vitrina de vidrio ámbar (cilindro abierto, sin tapas).
    const glass = new T.Mesh(GCyl(0.106, 0.11, 0.285, 8, true), M.glass);
    glass.position.y = -0.205;
    glass.name = 'lanternGlass';
    g.add(glass);

    // Vela, llama y su reflejo interior.
    put(g, GCyl(0.033, 0.036, 0.065, 6), M.candle, 0, -0.322, 0, false);
    const flame = put(g, GSph(0.039, 6, 5), M.flame, 0, -0.263, 0, false);
    flame.scale.set(0.9, 1.45, 0.9);
    flame.name = 'lanternFlame';
    // Halo cálido que hace legible el farol de noche.
    put(g, GSph(0.09, 6, 5), M.lanternHalo, 0, -0.26, 0, false);

    // Pináculo inferior.
    const spike = put(g, GCone(0.032, 0.07, 6), M.iron, 0, -0.423, 0, false);
    spike.rotation.x = PI;
    put(g, GSph(0.018, 6, 4), M.gold, 0, -0.463, 0, false);

    // Asas decorativas laterales (pequeños arcos de hierro).
    for (let s = -1; s <= 1; s += 2) {
      const handle = put(g, GTorus(0.028, 0.004, 4, 7, PI * 0.8), M.iron, s * 0.148, -0.06, 0, false);
      handle.rotation.z = s > 0 ? -0.5 : 0.5;
    }

    // El marco de hierro es estático: se fusiona; vidrio y llama se conservan.
    keepDynamic(glass);
    keepDynamic(flame);
    mergeStatic(g);

    return { group: g, glass: glass, flame: flame };
  }

  /**
   * Poste de madera con farol de hierro colgante y luz puntual opcional.
   * Origen en el suelo; el farol sobresale hacia +X.
   * @param {{height?:number, light?:boolean, intensity?:number, distance?:number,
   *          castShadow?:boolean, arm?:number}} [options]
   * @returns {THREE.Group} userData.light, userData.glass
   */
  function createLanternPost(options) {
    const o = options || {};
    const height = Math.min(3.3, Math.max(2.0, o.height === undefined ? 2.5 : o.height));
    const root = makeGroup('prop_lanternPost');

    // Base de piedra irregular.
    put(root, GCyl(0.24, 0.28, 0.08, 8), M.stoneDark, 0, 0.04, 0, true, true);
    addRock(root, 0.16, 0.055, 0.13, 0.14, 0.06, 0.12, 0.7, M.stone);
    addRock(root, -0.16, 0.05, -0.08, 0.12, 0.055, 0.11, 2.1, M.stoneMid);
    addRock(root, 0.02, 0.06, -0.19, 0.1, 0.05, 0.09, 3.3, M.stoneLight);

    // Poste octogonal con leve conicidad y vetas superpuestas.
    const post = put(root, GCyl(0.052, 0.075, height - 0.06, 8), M.wood, 0, (height + 0.06) * 0.5, 0, true, true);
    const grainGeo = GBox(0.011, 0.42, 0.018);
    const grainYs = [0.36, 0.82, 1.35, 1.9];
    for (let i = 0; i < grainYs.length; i++) {
      if (grainYs[i] > height - 0.25) continue;
      const grain = put(root, grainGeo, i % 2 ? M.woodDark : M.woodLight, 0.058, grainYs[i], 0.012, false);
      grain.rotation.y = i * 1.3;
    }
    // Zunchos de hierro.
    for (let i = 0; i < 2; i++) {
      const ring = put(root, GTorus(0.063 - i * 0.004, 0.007, 4, 8), M.iron, 0, 0.5 + i * 0.85, 0, false);
      ring.rotation.x = HALF_PI;
    }

    // Remate del poste.
    put(root, GCyl(0.06, 0.06, 0.05, 8), M.woodDark, 0, height + 0.015, 0, false);
    const tip = put(root, GCone(0.045, 0.1, 8), M.woodDark, 0, height + 0.09, 0, false);
    tip.rotation.y = PI / 8;

    // Brazo de hierro en L con tornapunta y voluta.
    put(root, GBox(0.48, 0.032, 0.042), M.iron, 0.26, height - 0.11, 0, true);
    beamBetween(root, M.iron, 0.02, height - 0.4, 0, 0.46, height - 0.14, 0, 0.011, 6, false);
    const scroll = put(root, GTorus(0.075, 0.008, 4, 10, PI * 1.55), M.iron, 0.105, height - 0.265, 0.002, false);
    scroll.rotation.z = 0.35;
    put(root, GTorus(0.02, 0.005, 4, 8), M.iron, 0.5, height - 0.09, 0, false).rotation.x = HALF_PI;

    // Cadena corta y cuerpo del farol.
    const pivot = makeGroup('lanternSwing');
    pivot.position.set(0.5, height - 0.135, 0);
    for (let i = 0; i < 3; i++) {
      const link = put(pivot, GTorus(0.026, 0.005, 4, 8), M.iron, 0, -0.005 - i * 0.03, 0, false);
      link.rotation.y = i % 2 ? HALF_PI : 0;
    }
    const body = buildLanternBody(0.82);
    body.group.position.y = -0.115;
    pivot.add(body.group);
    keepDynamic(pivot);
    root.add(pivot);
    animated.lanterns.push({ pivot: pivot, phase: Math.random() * TAU });

    // Luz cálida opcional (presupuesto global).
    let light = null;
    if (o.light !== false) {
      const intensity = o.intensity === undefined ? 2.0 : o.intensity;
      const distance = Math.min(6, Math.max(3, o.distance === undefined ? 5 : o.distance));
      light = addLanternLight(body.group, intensity, distance, !!o.castShadow);
    }

    root.userData.light = light;
    root.userData.glass = body.glass;
    root.userData.flame = body.flame;
    root.userData.socket = new T.Object3D(); // punto de anclaje para efectos externos
    root.userData.socket.position.set(0.5, height - 0.55, 0);
    root.add(root.userData.socket);
    mergeStatic(root);
    return root;
  }

  /**
   * Farol de pared sobre placa y brazo de hierro. Origen en la placa (muro);
   * el farol sobresale hacia +Z. Rotar el grupo en Y para orientarlo.
   * @param {{light?:boolean, intensity?:number, distance?:number, castShadow?:boolean,
   *          scale?:number}} [options]
   * @returns {THREE.Group} userData.light, userData.glass
   */
  function createWallLantern(options) {
    const o = options || {};
    const root = makeGroup('prop_wallLantern');

    // Placa de madera + palometa de hierro.
    put(root, GBox(0.15, 0.25, 0.032), M.woodDark, 0, 0, 0.016, true, false);
    put(root, GBox(0.11, 0.2, 0.012), M.iron, 0, 0, 0.038, false);
    put(root, GBox(0.035, 0.035, 0.42), M.iron, 0, 0.07, 0.225, true);
    beamBetween(root, M.iron, 0, -0.14, 0.035, 0, 0.055, 0.3, 0.009, 6, false);
    const scroll = put(root, GTorus(0.055, 0.007, 4, 10, PI * 1.5), M.iron, 0, -0.02, 0.18, false);
    scroll.rotation.z = 0.4;
    for (let i = 0; i < 2; i++) {
      put(root, GSph(0.016, 6, 4), M.iron, -0.035 + i * 0.07, -0.095, 0.018, false);
    }

    // Gancho y farol.
    put(root, GTorus(0.024, 0.005, 4, 8), M.iron, 0, 0.055, 0.43, false).rotation.x = HALF_PI;
    const pivot = makeGroup('lanternSwing');
    pivot.position.set(0, 0.04, 0.43);
    for (let i = 0; i < 2; i++) {
      const link = put(pivot, GTorus(0.022, 0.0045, 4, 8), M.iron, 0, -0.005 - i * 0.026, 0, false);
      link.rotation.y = i % 2 ? HALF_PI : 0;
    }
    const body = buildLanternBody(o.scale === undefined ? 0.7 : o.scale);
    body.group.position.y = -0.105;
    pivot.add(body.group);
    keepDynamic(pivot);
    root.add(pivot);
    animated.lanterns.push({ pivot: pivot, phase: Math.random() * TAU });

    let light = null;
    if (o.light !== false) {
      const intensity = o.intensity === undefined ? 1.3 : o.intensity;
      const distance = Math.min(6, Math.max(3, o.distance === undefined ? 4.5 : o.distance));
      light = addLanternLight(body.group, intensity, distance, !!o.castShadow);
    }

    root.userData.light = light;
    root.userData.glass = body.glass;
    root.userData.flame = body.flame;
    mergeStatic(root);
    return root;
  }

  // ==================================================================
  // 3. PUESTO DE MERCADO
  // ==================================================================

  /** Cajón de madera abierto con frutas. `baseY` es la base del cajón. */
  function addCrate(parent, cx, baseY, cz, w, h, d, ry, fruitColors) {
    const crate = makeGroup('crate');
    crate.position.set(cx, baseY, cz);
    crate.rotation.y = ry || 0;

    // Fondo y esquineros.
    put(crate, GBox(w, 0.018, d), M.woodLight, 0, 0.009, 0, false, true);
    const corner = GBox(0.026, h, 0.026);
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        put(crate, corner, M.wood, sx * (w * 0.5 - 0.013), h * 0.5, sz * (d * 0.5 - 0.013), false);
      }
    }

    // Tablillas horizontales (frente, fondo y laterales).
    for (let level = 0; level < 2; level++) {
      const y = 0.055 + level * (h * 0.52);
      put(crate, GBox(w, 0.04, 0.014), level ? M.woodLight : M.wood, 0, y, d * 0.5 - 0.007, false);
      put(crate, GBox(w, 0.04, 0.014), level ? M.wood : M.woodLight, 0, y, -d * 0.5 + 0.007, false);
      put(crate, GBox(0.014, 0.04, d), level ? M.wood : M.woodLight, w * 0.5 - 0.007, y, 0, false);
      put(crate, GBox(0.014, 0.04, d), level ? M.woodLight : M.wood, -w * 0.5 + 0.007, y, 0, false);
    }

    // Frutas: dos capas de icosaedros de bajo coste.
    const colors = fruitColors || [0xd47c2c, 0xb4432e, 0x77853d];
    const fruitGeo = GIco(0.043, 0);
    const positions = [
      [-0.26, -0.22], [0.24, -0.2], [-0.01, -0.04],
      [0.25, 0.19], [-0.24, 0.18], [0.0, 0.27],
      [-0.02, -0.28], [0.27, -0.02]
    ];
    for (let i = 0; i < positions.length; i++) {
      const mat = standard(colors[i % colors.length], 0.68, 0.02);
      const f = put(crate, fruitGeo, mat, positions[i][0] * w, h * 0.72 + (i % 2) * 0.035, positions[i][1] * d, false);
      f.scale.set(1, 0.95, 1);
      f.rotation.set(i, i * 1.7, i * 0.3);
      if (i % 3 === 0) {
        const leaf = put(crate, GCone(0.014, 0.05, 4), M.leaf, positions[i][0] * w + 0.01, h * 0.72 + 0.075, positions[i][1] * d, false);
        leaf.rotation.z = -0.6;
      }
    }
    parent.add(crate);
    return crate;
  }

  /**
   * Puesto de mercado con toldo a rayas terracota/crema, cajas, frutas y sacos.
   * Origen en el suelo, frente hacia +Z. Aprox. 2.6 x 1.6 m, alto 2.4 m.
   * @param {{colorA?:number, colorB?:number, variant?:number}} [options]
   * @returns {THREE.Group}
   */
  function createMarketStall(options) {
    const o = options || {};
    const root = makeGroup('prop_marketStall');
    const colA = o.colorA === undefined ? C.terracotta : o.colorA;
    const colB = o.colorB === undefined ? C.cream : o.colorB;
    const clothA = cloth(colA, 0.93);
    const clothB = cloth(colB, 0.93);
    const boxW = 2.6;
    const boxD = 1.6;
    const postX = 1.14;
    const postZ = 0.68;
    const postH = 2.3;

    // Postes con basa de piedra, zunchos y capiteles.
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        const x = sx * postX;
        const z = sz * postZ;
        addRock(root, x, 0.035, z, 0.11, 0.04, 0.11, sx * sz * 1.2, M.stoneDark);
        put(root, GCyl(0.05, 0.062, postH, 8), M.wood, x, postH * 0.5, z, true, true);
        const collar = put(root, GTorus(0.055, 0.006, 4, 8), M.iron, x, 1.62, z, false);
        collar.rotation.x = HALF_PI;
        put(root, GCyl(0.068, 0.068, 0.045, 8), M.woodDark, x, postH - 0.03, z, false);
        put(root, GSph(0.038, 6, 4), M.woodDark, x, postH + 0.01, z, false);
      }
    }

    // Vigas superiores y tornapuntas.
    put(root, GBox(boxW - 0.08, 0.075, 0.075), M.woodDark, 0, postH - 0.06, postZ, true);
    put(root, GBox(boxW - 0.08, 0.075, 0.075), M.woodDark, 0, postH - 0.06, -postZ, true);
    put(root, GBox(0.07, 0.07, boxD - 0.1), M.woodDark, -postX, postH - 0.17, 0, false);
    put(root, GBox(0.07, 0.07, boxD - 0.1), M.woodDark, postX, postH - 0.17, 0, false);
    for (let sx = -1; sx <= 1; sx += 2) {
      beamBetween(root, M.wood, sx * postX, 1.72, postZ + 0.01, sx * postX, postH - 0.1, postZ + 0.01, 0.018, 4, false);
    }

    // Toldo a rayas, ligeramente inclinado hacia el frente.
    const awning = makeGroup('awning');
    awning.position.y = postH + 0.02;
    awning.rotation.x = 0.11;
    const stripeW = (boxW + 0.12) / 8;
    for (let i = 0; i < 8; i++) {
      const x = -(boxW + 0.12) * 0.5 + stripeW * (i + 0.5);
      put(awning, GBox(stripeW + 0.006, 0.018, boxD + 0.2), i % 2 ? standard(colB, 0.94) : standard(colA, 0.93), x, 0, 0, true, false);
      // Pliegue sutil: varilla fina bajo cada unión.
      if (i > 0) put(awning, GBox(0.014, 0.012, boxD + 0.2), M.woodLight, x - stripeW * 0.5, -0.014, 0, false);
    }
    // Vuelo redondeado en los bordes laterales.
    for (let sx = -1; sx <= 1; sx += 2) {
      const flap = put(awning, GBox(0.02, 0.14, boxD + 0.16), standard(sx < 0 ? colA : colB, 0.94), sx * (boxW * 0.5 + 0.06), -0.06, 0, false);
      flap.rotation.z = sx * 0.06;
    }
    root.add(awning);

    // Faldón frontal a rayas, colgando vertical.
    const valance = makeGroup('awningValance');
    valance.position.set(0, postH - 0.055, postZ + 0.115);
    for (let i = 0; i < 8; i++) {
      const x = -(boxW + 0.12) * 0.5 + stripeW * (i + 0.5);
      const strip = put(valance, GPlane(stripeW, 0.18), i % 2 ? clothB : clothA, x, -0.09, 0, false);
      strip.rotation.x = 0.03;
    }
    put(valance, GBox(boxW + 0.12, 0.025, 0.03), M.woodDark, 0, 0, 0, false);
    root.add(valance);

    // Mostrador de tablones.
    const counterY = 0.9;
    for (let i = 0; i < 3; i++) {
      put(root, GBox(2.22, 0.045, 0.18), i === 1 ? M.woodWarm : M.woodLight, 0, counterY, 0.11 + i * 0.19, true, true);
    }
    put(root, GBox(2.16, 0.1, 0.06), M.woodDark, 0, counterY - 0.1, 0.6, false);
    for (let sx = -1; sx <= 1; sx += 2) {
      put(root, GCyl(0.035, 0.045, counterY, 6), M.wood, sx * 1.0, counterY * 0.5, 0.12, true);
      put(root, GCyl(0.035, 0.045, counterY, 6), M.wood, sx * 1.0, counterY * 0.5, 0.55, true);
    }
    put(root, GBox(2.1, 0.06, 0.06), M.wood, 0, 0.64, 0.55, false);

    // Paño frontal del mostrador, con pliegues geométricos.
    const skirt = put(root, GPlane(2.06, 0.57), clothB, 0, 0.585, 0.612, false);
    skirt.rotation.x = 0.015;
    const foldMat = standard(colA, 0.95);
    for (let i = 0; i < 5; i++) {
      const fx = -0.82 + i * 0.41;
      const fold = put(root, GBox(0.07, 0.54, 0.012), foldMat, fx, 0.585, 0.62, false);
      fold.rotation.z = (i % 2 ? -1 : 1) * 0.015;
    }
    put(root, GBox(2.08, 0.025, 0.016), M.goldDark, 0, 0.855, 0.62, false);

    // Cajones con fruta sobre el mostrador.
    addCrate(root, -0.62, counterY + 0.025, 0.28, 0.5, 0.22, 0.38, 0.02, [0xd57a2b, 0xc2522f, 0xd8a23d]);
    addCrate(root, 0.4, counterY + 0.025, 0.3, 0.42, 0.19, 0.34, -0.05, [0x9a3a2b, 0xcf8f2e, 0x7b8a3d]);
    addCrate(root, -1.47, 0.0, 0.12, 0.46, 0.23, 0.36, 0.38, [0xd8a23d, 0xc2522f, 0x77853d]);

    // Canasto con papas y mazorcas.
    const basket = makeGroup('basket');
    basket.position.set(0.92, 0.02, 0.6);
    put(basket, GCyl(0.21, 0.16, 0.2, 10, true), M.jute, 0, 0.1, 0, true);
    put(basket, GCyl(0.21, 0.21, 0.025, 10), M.juteDark, 0, 0.2, 0, false);
    const potatoGeo = GSph(0.055, 6, 4);
    for (let i = 0; i < 5; i++) {
      const p = put(basket, potatoGeo, M.juteDark, Math.cos(i * 2.4) * 0.1, 0.21 + (i % 2) * 0.04, Math.sin(i * 2.4) * 0.08, false);
      p.scale.set(1.15, 0.85, 1);
    }
    root.add(basket);

    // Sacos de yute y vasijas de barro para completar el puesto.
    const sack1 = buildSack(0.82, false);
    sack1.position.set(-1.42, 0, -0.24);
    sack1.rotation.y = 0.5;
    root.add(sack1);
    const sack2 = buildSack(0.62, true);
    sack2.position.set(1.38, 0, -0.36);
    sack2.rotation.y = -0.8;
    root.add(sack2);

    for (let i = 0; i < 3; i++) {
      const px = 0.82 + i * 0.16;
      const pz = -0.5 + (i % 2) * 0.08;
      const pot = put(root, GCyl(0.08, 0.055, 0.14 + i * 0.02, 8), i % 2 ? M.terracotta : M.terracottaDark, px, 0.07 + i * 0.015, pz, true);
      pot.rotation.y = i;
      put(root, GTorus(0.08, 0.012, 4, 8), M.terracottaDark, px, 0.145 + i * 0.02, pz, false).rotation.x = HALF_PI;
    }

    // Pequeñas cuerdas y un cuchillo de campo olvidado sobre el mostrador.
    put(root, GBox(0.28, 0.012, 0.045), M.ironLight, -0.03, counterY + 0.06, 0.52, false).rotation.y = 0.3;
    put(root, GBox(0.12, 0.028, 0.035), M.woodDark, 0.15, counterY + 0.06, 0.57, false).rotation.y = 0.3;

    mergeStatic(root);
    return root;
  }

  // ==================================================================
  // 4. CARRITO DE DULCES
  // ==================================================================

  /** Marca un nodo (y su subárbol) como animable: no se fusionará. */
  function keepDynamic(obj) {
    if (obj) obj.userData.noMerge = true;
    return obj;
  }

  /**
   * Fusiona mallas estáticas por material dentro de un prop.
   * Reduce drásticamente los draw calls en móvil sin alterar triángulos.
   * Los subárboles marcados con userData.noMerge (agua, tela, faroles,
   * banderines, etc.) quedan intactos y conservan sus referencias.
   */
  function mergeStatic(root) {
    root.updateMatrixWorld(true);
    const invRoot = new T.Matrix4().copy(root.matrixWorld).invert();
    const buckets = new Map();
    const stack = [];
    for (let i = 0; i < root.children.length; i++) stack.push(root.children[i]);

    while (stack.length) {
      const node = stack.pop();
      if (node.userData && node.userData.noMerge) continue;
      if (node.isMesh && node.geometry && node.material && !Array.isArray(node.material)) {
        const material = node.material;
        // Materiales con textura se dejan intactos (letreros).
        if (material.map || material.skinning) continue;
        if (!node.geometry.attributes || !node.geometry.attributes.position) continue;
        const key = material.uuid + '|' + (node.castShadow ? 1 : 0) + '|' + (node.receiveShadow ? 1 : 0);
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            material: material,
            cast: node.castShadow,
            receive: node.receiveShadow,
            entries: []
          };
          buckets.set(key, bucket);
        }
        node.updateWorldMatrix(true, false);
        bucket.entries.push({
          mesh: node,
          geo: node.geometry,
          matrix: new T.Matrix4().multiplyMatrices(invRoot, node.matrixWorld)
        });
      } else {
        for (let i = 0; i < node.children.length; i++) stack.push(node.children[i]);
      }
    }

    buckets.forEach(function (bucket) {
      if (bucket.entries.length < 2) return;
      const positions = [];
      const normals = [];
      const indices = [];
      let base = 0;
      for (let e = 0; e < bucket.entries.length; e++) {
        const entry = bucket.entries[e];
        const g = entry.geo.clone();
        g.applyMatrix4(entry.matrix);
        if (!g.attributes.normal) g.computeVertexNormals();
        const pos = g.attributes.position;
        const nor = g.attributes.normal;
        for (let i = 0; i < pos.count; i++) {
          positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
          normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
        }
        if (g.index) {
          const arr = g.index.array;
          for (let i = 0; i < arr.length; i++) indices.push(arr[i] + base);
        } else {
          for (let i = 0; i < pos.count; i++) indices.push(base + i);
        }
        base += pos.count;
      }
      const mergedGeo = new T.BufferGeometry();
      mergedGeo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      mergedGeo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      mergedGeo.setIndex(indices);
      const merged = new T.Mesh(mergedGeo, bucket.material);
      merged.castShadow = bucket.cast;
      merged.receiveShadow = bucket.receive;
      merged.name = 'mergedStatic';
      for (let e = 0; e < bucket.entries.length; e++) {
        const original = bucket.entries[e].mesh;
        if (original.parent) original.parent.remove(original);
      }
      root.add(merged);
    });
  }

  /** Crea un tramo de banderines (cuerda con comba + triángulos de tela). */
  function addBunting(parent, ax, ay, az, bx, by, bz, sag, count, colors, flagW, flagH, seed) {
    const ropeInfo = ropeMesh(parent, ax, ay, az, bx, by, bz, sag, 0.007);
    const curve = ropeInfo.curve;
    const flags = [];
    const w = flagW || 0.17;
    const h = flagH || 0.24;
    const s = seed || 0;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const p = curve.getPoint(t);
      const tangent = curve.getTangent(t);
      const flag = new T.Mesh(GPennant(w, h), cloth(colors[i % colors.length]));
      flag.position.copy(p);
      flag.rotation.y = Math.atan2(-tangent.z, tangent.x);
      flag.rotation.z = (i % 2 ? -1 : 1) * 0.045;
      flag.name = 'buntingFlag';
      keepDynamic(flag);
      parent.add(flag);
      const rec = {
        mesh: flag,
        phase: s + i * 0.73,
        baseZ: flag.rotation.z,
        baseX: flag.rotation.x,
        amp: 0.06 + (i % 3) * 0.012
      };
      animated.banners.push(rec);
      flags.push(rec);
    }
    return { curve: curve, flags: flags };
  }

  /** Vidrio de frasco de dulces, tintado y con poco coste. */
  function jarGlass(color) {
    return special('jarglass|' + color, function () {
      return new T.MeshStandardMaterial({
        color: color,
        roughness: 0.1,
        metalness: 0.05,
        transparent: true,
        opacity: 0.32,
        emissive: color,
        emissiveIntensity: 0.08,
        side: T.DoubleSide,
        depthWrite: false
      });
    });
  }

  /**
   * Carrito de dulces con vitrina, frascos de colores y banderines.
   * Origen al suelo, eje largo en X, vitrina visible desde +Z; manija hacia +X.
   * @param {{colorA?:number, colorB?:number}} [options]
   * @returns {THREE.Group}
   */
  function createCandyCart(options) {
    const o = options || {};
    const root = makeGroup('prop_candyCart');
    const colA = o.colorA === undefined ? 0xb65e48 : o.colorA;
    const colB = o.colorB === undefined ? C.cream : o.colorB;
    const canopyA = standard(colA, 0.94);
    const canopyB = standard(colB, 0.94);

    // Chasis y caja del carrito.
    put(root, GBox(1.7, 0.08, 0.74), M.woodDark, 0, 0.58, 0, true, true);
    put(root, GBox(1.56, 0.26, 0.7), M.wood, 0, 0.72, 0, true);
    put(root, GBox(1.6, 0.05, 0.76), M.woodLight, 0, 0.86, 0, false);
    for (let sx = -1; sx <= 1; sx += 2) {
      put(root, GBox(1.48, 0.2, 0.03), standard(colA, 0.92), 0, 0.71, sx * 0.365, false);
      put(root, GBox(1.44, 0.025, 0.03), M.goldDark, 0, 0.79, sx * 0.368, false);
    }
    // Vetas y herrajes del faldón (dos suficientes para leer la madera).
    for (let i = 0; i < 2; i++) {
      put(root, GBox(0.03, 0.54, 0.012), M.iron, -0.55 + i * 0.85, 0.32, 0.375, false);
    }

    // Ruedas grandes con radios de madera y llanta metálica.
    for (let sa = -1; sa <= 1; sa += 2) {
      const wheel = makeGroup('wheel');
      wheel.position.set(-0.48, 0.32, sa * 0.43);
      const tire = put(wheel, GTorus(0.3, 0.032, 3, 8), M.iron, 0, 0, 0, true);
      for (let i = 0; i < 6; i++) {
        const spoke = put(wheel, GBox(0.025, 0.5, 0.025), M.woodLight, 0, 0, 0, false);
        spoke.rotation.z = (i / 6) * TAU;
      }
      const hub = put(wheel, GCyl(0.055, 0.055, 0.11, 6), M.goldDark, 0, 0, 0, false);
      hub.rotation.x = HALF_PI;
      root.add(wheel);
    }
    // Pata de apoyo delantera.
    for (let sz = -1; sz <= 1; sz += 2) {
      put(root, GCyl(0.028, 0.035, 0.46, 5), M.woodDark, 0.57, 0.25, sz * 0.24, false);
    }

    // Manija de empuje.
    beamBetween(root, M.woodLight, 0.82, 0.76, 0.3, 1.18, 0.96, 0.3, 0.022, 6, true);
    beamBetween(root, M.woodLight, 0.82, 0.76, -0.3, 1.18, 0.96, -0.3, 0.022, 6, true);
    put(root, GCyl(0.025, 0.025, 0.68, 6), M.woodDark, 1.18, 0.96, 0, false).rotation.x = HALF_PI;

    // Vitrina de vidrio con marco de madera.
    const caseX = -0.12;
    const caseBaseY = 0.9;
    const caseH = 0.43;
    const caseW = 0.98;
    const caseD = 0.54;
    put(root, GBox(caseW, 0.045, caseD), M.woodDark, caseX, caseBaseY, 0, true, true);
    const frame = GBox(0.028, caseH, 0.028);
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        put(root, frame, M.woodDark, caseX + sx * caseW * 0.5, caseBaseY + caseH * 0.5, sz * caseD * 0.5, false);
      }
    }
    put(root, GBox(caseW + 0.05, 0.035, caseD + 0.05), M.wood, caseX, caseBaseY + caseH, 0, false);
    // Vidrios (frente, fondo, laterales y techo).
    put(root, GPlane(caseW - 0.06, caseH - 0.05), M.showcaseGlass, caseX, caseBaseY + caseH * 0.5, caseD * 0.5, false);
    put(root, GPlane(caseW - 0.06, caseH - 0.05), M.showcaseGlass, caseX, caseBaseY + caseH * 0.5, -caseD * 0.5, false);
    const sideGlassGeo = GPlane(caseD - 0.06, caseH - 0.05);
    const gL = put(root, sideGlassGeo, M.showcaseGlass, caseX - caseW * 0.5, caseBaseY + caseH * 0.5, 0, false);
    gL.rotation.y = HALF_PI;
    const gR = put(root, sideGlassGeo, M.showcaseGlass, caseX + caseW * 0.5, caseBaseY + caseH * 0.5, 0, false);
    gR.rotation.y = HALF_PI;
    const topGlass = put(root, GPlane(caseW - 0.05, caseD - 0.05), M.showcaseGlass, caseX, caseBaseY + caseH - 0.01, 0, false);
    topGlass.rotation.x = -HALF_PI;

    // Frascos de colores dentro de la vitrina (geometría mínima, vidrio aparte).
    const jarColors = [0xd76a8a, 0xd9a441, 0x5fa39b, 0x8a5f8f];
    const jarXs = [-0.49, -0.25, -0.01, 0.23];
    for (let i = 0; i < 4; i++) {
      const jx = caseX + jarXs[i];
      const jz = i % 2 ? 0.08 : -0.07;
      const jar = put(root, GCyl(0.072, 0.065, 0.19, 6, true), jarGlass(jarColors[i]), jx, caseBaseY + 0.14, jz, false);
      jar.name = 'candyJar';
      put(root, GCyl(0.06, 0.062, 0.13, 6), standard(jarColors[i], 0.58), jx, caseBaseY + 0.105, jz, false);
      put(root, GCyl(0.074, 0.074, 0.02, 6), M.gold, jx, caseBaseY + 0.245, jz, false);
      // Un dulce asomando por frasco.
      const candy = put(root, GSph(0.02, 4, 3), standard(jarColors[(i + 1) % 4], 0.5), jx + 0.02, caseBaseY + 0.19, jz + 0.02, false);
      candy.scale.y = 0.8;
    }

    // Bandeja de piruletas sobre la repisa frontal.
    put(root, GBox(0.3, 0.025, 0.2), M.woodLight, 0.5, 0.91, 0.15, false, true);
    const stickColors = [0xd76a8a, 0xd9a441, 0x5fa39b, 0xc2522f, 0xdec9a5];
    for (let i = 0; i < 3; i++) {
      const lx = 0.39 + (i % 3) * 0.08;
      const lz = 0.09 + (i % 2) * 0.06;
      const stick = put(root, GCyl(0.005, 0.005, 0.16, 4), M.candle, lx, 0.99, lz, false);
      stick.rotation.z = (i % 2 ? 1 : -1) * 0.1;
      const candy = put(root, GSph(0.035, 5, 4), standard(stickColors[i], 0.4), lx + (i % 2 ? 0.015 : -0.015), 1.08, lz, false);
      candy.scale.y = 0.9;
    }

    // Postes y toldo a rayas.
    const canopyY = 2.02;
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        put(root, GCyl(0.022, 0.026, canopyY - 0.86, 5), M.woodDark, sx * 0.77, (canopyY + 0.86) * 0.5, sz * 0.4, true);
        put(root, GSph(0.028, 4, 3), M.goldDark, sx * 0.77, canopyY - 0.02, sz * 0.4, false);
      }
    }
    const canopy = makeGroup('candyCanopy');
    canopy.position.y = canopyY;
    canopy.rotation.x = 0.06;
    const stripeW = 1.95 / 8;
    for (let i = 0; i < 8; i++) {
      const x = -1.95 * 0.5 + stripeW * (i + 0.5);
      put(canopy, GBox(stripeW + 0.005, 0.016, 1.06), i % 2 ? canopyB : canopyA, x, 0, 0, true, false);
    }
    for (let sx = -1; sx <= 1; sx += 2) {
      const flap = put(canopy, GBox(0.025, 0.16, 1.02), standard(sx < 0 ? colA : colB, 0.94), sx * (1.95 * 0.5 + 0.03), -0.07, 0, false);
      flap.rotation.z = sx * 0.08;
    }
    root.add(canopy);
    // Faldón corto del toldo.
    for (let i = 0; i < 8; i++) {
      const x = -1.95 * 0.5 + stripeW * (i + 0.5);
      const strip = put(root, GPlane(stripeW, 0.14), i % 2 ? cloth(colB) : cloth(colA), x, canopyY - 0.075, 0.53, false);
      strip.rotation.x = 0.04;
    }

    // Banderines cruzando la vitrina.
    addBunting(root, -0.85, 1.9, 0.52, 0.55, 1.88, 0.52, 0.13, 6,
      [C.terracotta, C.cream, C.gold, 0xd76a8a], 0.16, 0.23, 0.4);

    mergeStatic(root);
    return root;
  }

  // ==================================================================
  // 5. PILETA DE PIEDRA
  // ==================================================================

  /**
   * Pileta octogonal de piedra con agua animable. Origen en el suelo.
   * @param {{waterColor?:number, radius?:number, scale?:number}} [options]
   * @returns {THREE.Group} userData.water (malla del agua)
   */
  function createStoneFountain(options) {
    const o = options || {};
    const root = makeGroup('prop_stoneFountain');
    const stoneTones = [M.stone, M.stoneMid, M.stoneWarm, M.stoneLight];
    const waterColor = o.waterColor === undefined ? C.water : o.waterColor;

    // Plataforma y primer escalón.
    put(root, GCyl(0.98, 1.04, 0.1, 8), M.stoneDark, 0, 0.05, 0, true, true);
    put(root, GCyl(0.9, 0.94, 0.08, 8), M.stoneMid, 0, 0.13, 0, true, true);

    // Muro octogonal: 8 dovelas con caras facetadas.
    const wallR = 0.77;
    const wallH = 0.4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + PI / 8;
      const w = 2 * Math.sin(PI / 8) * wallR + 0.06;
      const block = put(root, GBox(w, wallH, 0.2), stoneTones[i % 4], Math.cos(a) * wallR, 0.32, Math.sin(a) * wallR, true, true);
      block.rotation.y = -a + HALF_PI;
      // Pequeña cuña inferior para dar facetas.
      const wedge = put(root, GBox(w * 0.92, 0.08, 0.16), stoneTones[(i + 2) % 4], Math.cos(a) * wallR, 0.14, Math.sin(a) * wallR, false);
      wedge.rotation.y = -a + HALF_PI;
    }

    // Borde: 8 sillares más claros, ligeramente volados.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + PI / 8;
      const w = 2 * Math.sin(PI / 8) * (wallR + 0.02) + 0.12;
      const rim = put(root, GBox(w, 0.1, 0.3), i % 2 ? M.stoneLight : M.stone, Math.cos(a) * (wallR + 0.02), 0.575, Math.sin(a) * (wallR + 0.02), true, true);
      rim.rotation.y = -a + HALF_PI;
      rim.rotation.z = (i % 2 ? 1 : -1) * 0.008;
      // Musgo en algunas juntas.
      if (i % 3 === 0) {
        const moss = put(root, GIco(0.06, 0), M.leafOlive, Math.cos(a + 0.12) * (wallR + 0.02), 0.52, Math.sin(a + 0.12) * (wallR + 0.02), false);
        moss.scale.set(1, 0.25, 0.7);
      }
    }

    // Fondo oscuro sumergido: da profundidad y hace legible el agua clara.
    const basinBottom = put(root, GCircle(0.625, 24), standard(0x263f42, 0.72, 0.06), 0, 0.448, 0, false);
    basinBottom.rotation.x = -HALF_PI;

    // Agua interior con onda de vértices (geometría propia de esta pileta).
    const waterRadius = 0.61;
    const waterGeo = new T.CircleGeometry(waterRadius, 28);
    waterGeo.rotateX(-HALF_PI);
    const wpos = waterGeo.attributes.position;
    const base = new Float32Array(wpos.array);
    const weights = new Float32Array(wpos.count);
    for (let i = 0; i < wpos.count; i++) {
      const x = wpos.getX(i);
      const z = wpos.getZ(i);
      weights[i] = Math.max(0, 1 - Math.sqrt(x * x + z * z) / waterRadius);
    }
    const waterMat = new T.MeshStandardMaterial({
      color: waterColor,
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      side: T.DoubleSide
    });
    const water = new T.Mesh(waterGeo, waterMat);
    water.position.y = 0.46;
    water.name = 'fountainWater';
    water.receiveShadow = false;
    keepDynamic(water);
    root.add(water);

    // Anillos de ondulación (se escalan y desvanecen en update).
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const ringMat = new T.MeshBasicMaterial({
        color: 0xa5dbd4,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        side: T.DoubleSide
      });
      const ring = new T.Mesh(GTorus(0.2, 0.007, 4, 16), ringMat);
      ring.rotation.x = HALF_PI;
      ring.position.y = 0.468;
      keepDynamic(ring);
      root.add(ring);
      rings.push(ring);
    }

    // Pedestal central con taza superior.
    put(root, GCyl(0.16, 0.22, 0.16, 8), M.stoneMid, 0, 0.55, 0, true);
    put(root, GCyl(0.09, 0.135, 0.56, 8), M.stone, 0, 0.9, 0, true);
    put(root, GCyl(0.15, 0.12, 0.07, 8), M.stoneLight, 0, 1.2, 0, false);
    put(root, GCyl(0.34, 0.22, 0.17, 8), M.stoneWarm, 0, 1.32, 0, true);
    put(root, GCyl(0.37, 0.37, 0.035, 8), M.stoneLight, 0, 1.413, 0, false);
    put(root, GCyl(0.06, 0.08, 0.26, 8), M.stone, 0, 1.52, 0, false);
    put(root, GSph(0.055, 6, 4), M.stoneLight, 0, 1.66, 0, false);

    // Agua de la taza superior.
    const upperGeo = GCircle(0.28, 16);
    const upperMat = new T.MeshStandardMaterial({
      color: waterColor,
      roughness: 0.1,
      metalness: 0.2,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      side: T.DoubleSide
    });
    const upperWater = put(root, upperGeo, upperMat, 0, 1.398, 0, false);
    upperWater.rotation.x = -HALF_PI;

    // Cuatro chorros de agua tenues desde la taza al estanque.
    const jetMat = special('fountain-jet', function () {
      return new T.MeshStandardMaterial({
        color: 0x8fcbc8,
        roughness: 0.08,
        metalness: 0.1,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        side: T.DoubleSide
      });
    });
    const jets = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + PI / 4;
      const jx = Math.cos(a) * 0.3;
      const jz = Math.sin(a) * 0.3;
      const jet = new T.Mesh(GCyl(0.009, 0.015, 0.92, 5), jetMat);
      jet.position.set(jx * 0.72, 0.95, jz * 0.72);
      jet.rotation.z = Math.cos(a) * 0.15;
      jet.rotation.x = -Math.sin(a) * 0.15;
      keepDynamic(jet);
      root.add(jet);
      jets.push(jet);
    }

    // Nenúfares y una pequeña flor andina.
    for (let i = 0; i < 2; i++) {
      const pad = put(root, GCircle(0.11, 8), M.leaf, 0.24 - i * 0.4, 0.472, 0.17 + i * 0.12, false);
      pad.rotation.x = -HALF_PI;
      pad.scale.set(1, 0.82, 1);
      const flower = put(root, GSph(0.035, 6, 4), i ? M.cream : M.terracotta, 0.24 - i * 0.4 + 0.03, 0.51, 0.17 + i * 0.12, false);
      flower.scale.y = 0.6;
    }

    animated.waters.push({
      mesh: water,
      geo: waterGeo,
      base: base,
      weights: weights,
      count: wpos.count,
      rings: rings,
      jets: jets,
      phase: Math.random() * TAU
    });

    root.userData.water = water;
    root.userData.rings = rings;
    // `radius` opcional: ensancha la pileta para plazas grandes sin volverla
    // una torre (el alto se limita). `scale` multiplica el resultado.
    if (o.radius) {
      const sxz = Math.max(0.4, o.radius / 1.04);
      root.scale.set(sxz, Math.min(sxz, 1.45), sxz);
    }
    if (o.scale) root.scale.multiplyScalar(o.scale);
    mergeStatic(root);
    return root;
  }

  // ==================================================================
  // 6. BANCO, MACETAS Y CERÁMICA
  // ==================================================================

  /**
   * Banco colonial de madera con tablones, patas octogonales y respaldo opcional.
   * @param {{width?:number, back?:boolean}} [options]
   * @returns {THREE.Group}
   */
  function createBench(options) {
    const o = options || {};
    const width = Math.min(2.6, Math.max(1.0, o.width === undefined ? 1.8 : o.width));
    const withBack = o.back !== false;
    const root = makeGroup('prop_bench');
    const seatY = 0.45;
    const legX = width * 0.5 - 0.18;

    // Asiento de tres tablones con junta visible.
    for (let i = 0; i < 3; i++) {
      put(root, GBox(width, 0.045, 0.14), i === 1 ? M.woodWarm : M.woodLight, 0, seatY, -0.16 + i * 0.16, true, true);
      // Veta fina sobre el tablón central.
      if (i === 1) {
        put(root, GBox(width * 0.82, 0.006, 0.016), M.woodDark, 0, seatY + 0.025, -0.02, false);
      }
    }
    put(root, GBox(width - 0.02, 0.04, 0.04), M.woodDark, 0, seatY - 0.04, -0.22, false);
    put(root, GBox(width - 0.02, 0.04, 0.04), M.woodDark, 0, seatY - 0.04, 0.22, false);

    // Patas con basa y refuerzos.
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        put(root, GCyl(0.034, 0.048, seatY, 8), M.wood, sx * legX, seatY * 0.5, sz * 0.15, true, true);
        put(root, GBox(0.11, 0.025, 0.11), M.woodDark, sx * legX, 0.012, sz * 0.15, false);
      }
      put(root, GBox(0.045, 0.055, 0.36), M.wood, sx * legX, seatY - 0.075, 0, false);
    }
    put(root, GBox(width - 0.3, 0.05, 0.04), M.wood, 0, 0.2, 0, false);

    // Respaldo inclinado con tres travesaños y remate superior redondeado.
    if (withBack) {
      const back = makeGroup('benchBack');
      back.position.set(0, seatY, -0.22);
      back.rotation.x = -0.09;
      for (let sx = -1; sx <= 1; sx += 2) {
        put(back, GCyl(0.032, 0.042, 0.62, 8), M.wood, sx * legX, 0.29, 0, true);
        put(back, GSph(0.038, 6, 4), M.woodDark, sx * legX, 0.6, 0, false);
      }
      for (let i = 0; i < 3; i++) {
        put(back, GBox(width - 0.24, 0.085, 0.035), i === 2 ? M.woodDark : M.woodLight, 0, 0.18 + i * 0.18, 0.018, false);
      }
      const cap = put(back, GCyl(0.038, 0.038, width - 0.12, 8), M.woodWarm, 0, 0.615, 0.018, false);
      cap.rotation.z = HALF_PI;
      // Pequeños tapones de hierro.
      for (let sx = -1; sx <= 1; sx += 2) {
        put(back, GSph(0.015, 5, 4), M.iron, sx * (legX - 0.03), 0.2, 0.04, false);
      }
      root.add(back);
    }

    // Clavos visibles que evitan el aspecto de caja desnuda.
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let i = 0; i < 2; i++) {
        put(root, GCyl(0.008, 0.008, 0.006, 6), M.iron, sx * legX, seatY + 0.03, -0.11 + i * 0.22, false);
      }
    }
    mergeStatic(root);
    return root;
  }

  /**
   * Maceta de terracota con flores andinas. Origen al suelo.
   * @param {{color?:number, flowers?:number, scale?:number}} [options]
   * @returns {THREE.Group}
   */
  function createFlowerPot(options) {
    const o = options || {};
    const root = makeGroup('prop_flowerPot');
    const flowerColor = o.color === undefined ? 0xc5524d : o.color;
    const count = Math.min(7, Math.max(3, o.flowers === undefined ? 5 : o.flowers));
    const scale = o.scale === undefined ? 1 : o.scale;

    // Maceta troncocónica con labio y bandas.
    put(root, GCyl(0.2, 0.14, 0.3, 10), M.terracotta, 0, 0.15, 0, true, true);
    put(root, GCyl(0.225, 0.225, 0.05, 10), M.terracottaDark, 0, 0.305, 0, false);
    put(root, GCyl(0.208, 0.208, 0.035, 10), M.terracottaDark, 0, 0.06, 0, false);
    put(root, GTorus(0.207, 0.012, 4, 10), M.terracottaDark, 0, 0.2, 0, false).rotation.x = HALF_PI;
    put(root, GCyl(0.18, 0.18, 0.025, 10), M.woodDeep, 0, 0.33, 0, false, true);

    // Hojas en roseta.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      const leaf = put(root, GCone(0.055, 0.22, 5), M.leaf, Math.cos(a) * 0.1, 0.4, Math.sin(a) * 0.1, false);
      leaf.rotation.z = Math.cos(a) * 0.6;
      leaf.rotation.x = Math.sin(a) * 0.6;
      leaf.scale.set(1, 1, 0.45);
    }

    // Tallos y flores (pétalos facetados).
    const petalGeo = GIco(0.032, 0);
    const centerGeo = GSph(0.022, 6, 4);
    const flowerMat = standard(flowerColor, 0.7);
    const centerMat = standard(0xd9a441, 0.6, 0.05);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + 0.5;
      const lean = 0.055 + (i % 3) * 0.03;
      const fx = Math.cos(a) * lean;
      const fz = Math.sin(a) * lean;
      const fy = 0.52 + (i % 2) * 0.1 + (i % 3) * 0.035;
      const stem = beamBetween(root, M.leafDark, Math.cos(a) * 0.04, 0.34, Math.sin(a) * 0.04, fx, fy, fz, 0.009, 4, false);
      stem.name = 'flowerStem';
      const blossom = makeGroup('blossom');
      blossom.position.set(fx, fy + 0.03, fz);
      blossom.rotation.y = a;
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * TAU;
        const petal = put(blossom, petalGeo, flowerMat, Math.cos(pa) * 0.035, 0, Math.sin(pa) * 0.03, false);
        petal.scale.set(1, 0.42, 1.05);
        petal.rotation.y = -pa;
      }
      put(blossom, centerGeo, centerMat, 0, 0.008, 0, false);
      root.add(blossom);
      // Hoja junto a la flor.
      if (i % 2 === 0) {
        const fl = put(root, GCone(0.03, 0.1, 4), M.leafOlive, fx * 1.2, fy - 0.06, fz * 1.2, false);
        fl.rotation.z = 1.0;
      }
    }

    if (scale !== 1) root.scale.setScalar(scale);
    mergeStatic(root);
    return root;
  }

  /** Genera la geometría de perfil de una vasija andina (una sola vez). */
  function clayPotGeometry() {
    return cachedGeo('clay-vase', function () {
      const pts = [
        new T.Vector2(0.045, 0.0),
        new T.Vector2(0.105, 0.0),
        new T.Vector2(0.145, 0.035),
        new T.Vector2(0.17, 0.13),
        new T.Vector2(0.168, 0.21),
        new T.Vector2(0.145, 0.29),
        new T.Vector2(0.108, 0.35),
        new T.Vector2(0.105, 0.395),
        new T.Vector2(0.13, 0.405),
        new T.Vector2(0.132, 0.43)
      ];
      return new T.LatheGeometry(pts, 14);
    });
  }

  /**
   * Vasija de cerámica andina con bandas pintadas y motivos geométricos.
   * @param {{height?:number, colorA?:number, colorB?:number,
   *          handles?:boolean, scale?:number}} [options]
   * @returns {THREE.Group}
   */
  function createClayPot(options) {
    const o = options || {};
    const root = makeGroup('prop_clayPot');
    const colorA = o.colorA === undefined ? C.terracotta : o.colorA;
    const colorB = o.colorB === undefined ? C.cream : o.colorB;
    const height = o.height === undefined ? 0.36 : o.height;
    const s = height / 0.43;

    const vaseMat = standard(colorA, 0.82, 0.02);
    const paintMat = standard(colorB, 0.86, 0.02);
    const paintMat2 = standard(C.terracottaDark, 0.86, 0.02);

    const vase = put(root, clayPotGeometry(), vaseMat, 0, 0, 0, true, true);
    vase.scale.setScalar(s);

    // Bandas pintadas: aros abiertos apenas separados del barro.
    const band1 = put(root, GCyl(0.174, 0.169, 0.05, 14, true), paintMat, 0, 0.15 * s, 0, false);
    band1.scale.setScalar(s);
    const band2 = put(root, GCyl(0.118, 0.124, 0.034, 14, true), paintMat, 0, 0.355 * s, 0, false);
    band2.scale.setScalar(s);
    put(root, GCyl(0.108, 0.112, 0.018, 14, true), paintMat2, 0, 0.39 * s, 0, false).scale.setScalar(s);

    // Motivos: rombos y peces geométricos muy simples en la cara frontal.
    for (let i = 0; i < 5; i++) {
      const a = -0.7 + i * 0.35;
      const diamond = put(root, GBox(0.035 * s, 0.035 * s, 0.008), paintMat, Math.sin(a) * 0.172 * s, 0.225 * s, Math.cos(a) * 0.172 * s, false);
      diamond.rotation.z = PI / 4;
      diamond.rotation.y = -a;
    }
    for (let i = 0; i < 3; i++) {
      const a = -0.5 + i * 0.5;
      const dot = put(root, GBox(0.018 * s, 0.018 * s, 0.006), paintMat, Math.sin(a) * 0.121 * s, 0.355 * s, Math.cos(a) * 0.121 * s, false);
      dot.rotation.z = PI / 4;
      dot.rotation.y = -a;
    }

    // Asas laterales de cinta, si se piden.
    if (o.handles !== false) {
      for (let sx = -1; sx <= 1; sx += 2) {
        const handle = put(root, GTorus(0.065 * s, 0.018 * s, 4, 8, PI * 0.95), vaseMat, sx * 0.17 * s, 0.3 * s, 0, false);
        handle.rotation.z = sx > 0 ? -1.3 : 1.3;
        handle.rotation.y = HALF_PI;
      }
    }

    if (o.scale !== undefined && o.scale !== 1) root.scale.multiplyScalar(o.scale);
    mergeStatic(root);
    return root;
  }

  // ==================================================================
  // 7. TENDAL DE ROPA
  // ==================================================================

  /**
   * Añade una prenda colgante con onda de vértices.
   * La geometría es propia (no cacheada) porque se deforma cada frame.
   */
  function addHangingCloth(parent, x, y, z, w, h, color, phase, kind) {
    const pivot = makeGroup('cloth');
    pivot.position.set(x, y - 0.005, z);

    const geo = new T.PlaneGeometry(w, h, 4, 5);
    geo.translate(0, -h * 0.5, 0);
    const mesh = new T.Mesh(geo, cloth(color));
    mesh.castShadow = true;
    pivot.add(mesh);

    const base = new Float32Array(geo.attributes.position.array);
    animated.cloths.push({
      mesh: mesh,
      geo: geo,
      base: base,
      count: geo.attributes.position.count,
      w: w,
      h: h,
      phase: phase,
      kind: kind || 0
    });

    // Detalles de prenda: mangas, dobladillo o cintura.
    if (kind === 1) {
      // Camisa: mangas cortas y cuello.
      const sleeveGeo = GPlane(0.12, 0.24);
      for (let s = -1; s <= 1; s += 2) {
        const sleeve = new T.Mesh(sleeveGeo, cloth(color));
        sleeve.position.set(s * (w * 0.5 + 0.045), -0.1, -0.002);
        sleeve.rotation.z = s * 0.55;
        sleeve.rotation.y = s * 0.12;
        sleeve.castShadow = true;
        pivot.add(sleeve);
      }
      const collar = put(pivot, GPlane(0.11, 0.04), M.creamDark, 0, -0.02, 0.005, false);
      collar.rotation.x = 0.15;
    } else if (kind === 2) {
      // Toalla / manta con dobladillo y dos franjas.
      put(pivot, GPlane(w, 0.06), M.creamDark, 0, -h + 0.035, 0.004, false);
      put(pivot, GPlane(w, 0.025), standard(color, 0.94), 0, -h * 0.58, 0.002, false);
    } else if (kind === 3) {
      // Pantalón: dos perneras y cintura (cada pernera ondea por separado).
      const legW = w * 0.43;
      for (let s = -1; s <= 1; s += 2) {
        // Geometría propia por pernera: cada una se deforma por separado.
        const legGeo = new T.PlaneGeometry(legW, h * 0.83, 3, 4);
        legGeo.translate(0, -h * 0.415, 0);
        const leg = new T.Mesh(legGeo, cloth(color));
        leg.position.set(s * w * 0.23, -h * 0.12, 0);
        leg.castShadow = true;
        pivot.add(leg);
        animated.cloths.push({
          mesh: leg,
          geo: legGeo,
          base: new Float32Array(legGeo.attributes.position.array),
          count: legGeo.attributes.position.count,
          w: legW,
          h: h * 0.83,
          phase: phase + s * 0.8,
          kind: 0
        });
      }
      put(pivot, GPlane(w * 0.92, 0.08), standard(color, 0.92), 0, -0.02, 0.003, false);
    } else {
      // Vestido / delantal con banda inferior dorada.
      put(pivot, GPlane(w * 0.96, 0.035), kind === 4 ? M.goldDark : M.creamDark, 0, -h + 0.025, 0.003, false);
    }

    // Pinzas de madera en el borde superior.
    const pinGeo = GBox(0.018, 0.052, 0.012);
    const pinCount = kind === 3 ? 3 : 2;
    for (let i = 0; i < pinCount; i++) {
      const px = pinCount === 2 ? (i === 0 ? -w * 0.32 : w * 0.32) : (i - 1) * w * 0.3;
      const pin = put(pivot, pinGeo, M.woodLight, px, 0.004, 0.012, false);
      pin.rotation.z = i % 2 ? 0.08 : -0.08;
    }

    parent.add(pivot);
    return pivot;
  }

  /**
   * Cuerda de ropa entre dos postes con prendas suaves que ondean.
   * Origen centrado en el suelo; la cuerda va en el eje X.
   * @param {{length?:number, height?:number, colors?:number[], count?:number}} [options]
   * @returns {THREE.Group} userData.cloths (pivotes de cada prenda)
   */
  function createLaundryLine(options) {
    const o = options || {};
    const length = Math.min(5.5, Math.max(2.0, o.length === undefined ? 3.2 : o.length));
    const height = o.height === undefined ? 2.05 : o.height;
    const root = makeGroup('prop_laundryLine');
    const colors = o.colors && o.colors.length ? o.colors : [
      0xc98f89, 0x93a888, 0xd6c39e, 0x94aebb, 0xcaa268
    ];

    // Postes con basa de piedra y remate.
    for (let sx = -1; sx <= 1; sx += 2) {
      const x = sx * length * 0.5;
      put(root, GCyl(0.17, 0.21, 0.07, 8), M.stoneDark, x, 0.035, 0, true, true);
      put(root, GCyl(0.04, 0.058, height, 8), M.wood, x, height * 0.5, 0, true, true);
      put(root, GCyl(0.055, 0.055, 0.04, 8), M.woodDark, x, height + 0.01, 0, false);
      const tip = put(root, GCone(0.04, 0.08, 6), M.woodDark, x, height + 0.06, 0, false);
      tip.rotation.y = PI / 6;
      const ring = put(root, GTorus(0.052, 0.007, 4, 8), M.iron, x, height - 0.36, 0, false);
      ring.rotation.x = HALF_PI;
      // Veta vertical.
      put(root, GBox(0.01, height * 0.45, 0.014), M.woodDark, x + 0.045, height * 0.55, 0.008, false);
    }

    const ropeInfo = ropeMesh(root, -length * 0.5, height, 0, length * 0.5, height, 0, 0.22, 0.011);
    const curve = ropeInfo.curve;
    const count = o.count === undefined ? 5 : Math.max(2, Math.min(7, o.count));
    const cloths = [];
    const kinds = [1, 2, 3, 4, 1, 2, 3];

    for (let i = 0; i < count; i++) {
      const t = (i + 0.8) / (count + 0.6);
      const p = curve.getPoint(t);
      const w = 0.36 + (i % 3) * 0.06;
      const h = 0.5 + (i % 2) * 0.13;
      const pivot = addHangingCloth(
        root,
        p.x,
        p.y,
        p.z + 0.002,
        w, h,
        colors[i % colors.length],
        i * 1.37,
        kinds[i % kinds.length]
      );
      keepDynamic(pivot);
      pivot.rotation.y = (i % 2 ? -1 : 1) * 0.07;
      cloths.push(pivot);
    }

    root.userData.cloths = cloths;
    root.userData.rope = curve;
    mergeStatic(root);
    return root;
  }

  // ==================================================================
  // 8. FAUNA DE ALDEA: GALLINA Y PERRO
  // ==================================================================

  const CHICKEN_PALETTES = [
    { body: 0x9c5c30, wing: 0x6d3f22, tail: 0x4c2d1b, comb: 0xb23a2d, foot: 0xb28a4f },
    { body: 0xd9c6a2, wing: 0xb5a486, tail: 0x938168, comb: 0xb84032, foot: 0xa77f4c },
    { body: 0x74695a, wing: 0x554b3f, tail: 0x3e372f, comb: 0xa8382c, foot: 0xa07848 }
  ];

  /** Anima una gallina con t (segundos). Sin asignaciones. */
  function animateChicken(rec, t) {
    const p = rec.phase;
    rec.body.position.y = rec.baseY + Math.sin(t * 2.2 + p) * 0.006;
    rec.body.rotation.z = Math.sin(t * 1.55 + p) * 0.03;
    // Picotazos esporádicos.
    let peck = Math.sin(t * 0.95 + p);
    peck = peck > 0.72 ? (peck - 0.72) / 0.28 : 0;
    peck = peck * peck * (3 - 2 * peck);
    rec.head.rotation.x = rec.headBaseX + peck * 0.85;
    rec.head.rotation.y = Math.sin(t * 0.72 + p * 1.7) * 0.28;
    rec.tail.rotation.z = Math.sin(t * 1.5 + p) * 0.1;
    rec.tail.rotation.x = rec.tailBaseX + Math.sin(t * 2.0 + p) * 0.07;
    if (rec.wingL) {
      rec.wingL.rotation.z = rec.wingBase + Math.sin(t * 1.5 + p) * 0.015;
      rec.wingR.rotation.z = -rec.wingBase - Math.sin(t * 1.5 + p) * 0.015;
    }
  }

  /**
   * Gallina low-poly creíble: cuerpo, cresta, cola y patas.
   * Origen en el suelo, mira hacia +Z. ~55 cm de alto.
   * @param {{variant?:0|1|2, scale?:number}} [options]
   * @returns {THREE.Group} userData.update(t)
   */
  function createChicken(options) {
    const o = options || {};
    const pal = CHICKEN_PALETTES[Math.abs(Math.round(o.variant === undefined ? 0 : o.variant)) % 3];
    const root = makeGroup('prop_chicken');
    const bodyMat = standard(pal.body, 0.9);
    const wingMat = standard(pal.wing, 0.92);
    const tailMat = standard(pal.tail, 0.9);
    const combMat = standard(pal.comb, 0.7);
    const footMat = standard(pal.foot, 0.85);

    // Patas y dedos, estáticos.
    for (let s = -1; s <= 1; s += 2) {
      put(root, GCyl(0.009, 0.012, 0.16, 5), footMat, s * 0.062, 0.09, 0.01, false);
      put(root, GSph(0.02, 5, 4), footMat, s * 0.062, 0.015, 0.01, false);
      for (let f = -1; f <= 1; f++) {
        const toe = put(root, GCyl(0.005, 0.008, 0.075, 4), footMat, s * 0.062 + f * 0.018, 0.008, 0.05, false);
        toe.rotation.x = HALF_PI;
        toe.rotation.z = f * 0.2;
      }
      const backToe = put(root, GCyl(0.004, 0.007, 0.04, 4), footMat, s * 0.062, 0.008, -0.01, false);
      backToe.rotation.x = -HALF_PI * 0.9;
    }

    // Cuerpo animable (las patas quedan plantadas).
    const body = makeGroup('chickenBody');
    const baseY = 0.3;
    body.position.y = baseY;
    root.add(body);

    const torso = put(body, GSph(0.16, 10, 7), bodyMat, 0, 0.02, 0, true);
    torso.scale.set(1.2, 1.0, 1.55);
    // Pecho más claro.
    put(body, GSph(0.12, 8, 6), standard(pal.body, 0.88), 0, -0.02, 0.13, false).scale.set(1, 0.95, 0.95);

    // Alas plegadas con tres plumas escalonadas.
    const wingL = put(body, GSph(0.1, 7, 5), wingMat, -0.175, 0.01, -0.015, false);
    wingL.scale.set(0.42, 0.85, 1.35);
    wingL.rotation.z = 0.25;
    const wingR = put(body, GSph(0.1, 7, 5), wingMat, 0.175, 0.01, -0.015, false);
    wingR.scale.set(0.42, 0.85, 1.35);
    wingR.rotation.z = -0.25;
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < 3; i++) {
        const feather = put(body, GBox(0.012, 0.07, 0.1), tailMat, s * 0.19, 0.0 - i * 0.025, -0.07 - i * 0.045, false);
        feather.rotation.z = s * 0.2;
      }
    }

    // Cuello y cabeza.
    const neck = put(body, GCyl(0.055, 0.075, 0.16, 8), bodyMat, 0, 0.16, 0.1, false);
    neck.rotation.x = 0.35;
    const head = makeGroup('chickenHead');
    head.position.set(0, 0.255, 0.155);
    head.rotation.x = 0.15;
    body.add(head);
    const headBaseX = head.rotation.x;
    const skull = put(head, GSph(0.082, 9, 7), bodyMat, 0, 0, 0, true);
    skull.scale.set(0.92, 1, 1.08);
    // Cresta de tres lóbulos.
    for (let i = 0; i < 3; i++) {
      const crest = put(head, GSph(0.028 + (i === 1 ? 0.008 : 0), 5, 4), combMat, 0, 0.072, -0.025 + i * 0.028, false);
      crest.scale.set(0.55, 1.2, 1);
    }
    // Pico y barbillas.
    const beak = put(head, GCone(0.028, 0.075, 5), M.goldDark, 0, -0.01, 0.09, false);
    beak.rotation.x = HALF_PI;
    put(head, GSph(0.023, 5, 4), combMat, 0, -0.055, 0.075, false).scale.set(0.8, 1.2, 0.6);
    put(head, GSph(0.014, 5, 4), combMat, 0, -0.04, 0.1, false).scale.set(0.6, 1, 0.6);
    // Ojos brillantes.
    for (let s = -1; s <= 1; s += 2) {
      put(head, GSph(0.011, 6, 4), M.hair, s * 0.058, 0.02, 0.048, false);
      put(head, GSph(0.004, 4, 3), M.shine, s * 0.061, 0.025, 0.055, false);
    }

    // Cola: abanico de plumas oscuras.
    const tail = makeGroup('chickenTail');
    tail.position.set(0, 0.04, -0.22);
    const tailBaseX = -0.35;
    tail.rotation.x = tailBaseX;
    body.add(tail);
    for (let i = 0; i < 4; i++) {
      const feather = put(tail, GCyl(0.006, 0.034, 0.25, 5), tailMat, (i - 1.5) * 0.022, 0.05 + (i % 2) * 0.025, -0.08, false);
      feather.rotation.x = -0.45 - i * 0.12;
      feather.rotation.z = (i - 1.5) * 0.16;
    }

    // Fusiones internas: cabeza, cola y alas siguen siendo animables.
    keepDynamic(head);
    keepDynamic(tail);
    keepDynamic(wingL);
    keepDynamic(wingR);
    mergeStatic(body);
    mergeStatic(head);
    mergeStatic(tail);
    keepDynamic(body);
    mergeStatic(root);

    const rec = {
      body: body,
      baseY: baseY,
      head: head,
      headBaseX: headBaseX,
      tail: tail,
      tailBaseX: tailBaseX,
      wingL: wingL,
      wingR: wingR,
      wingBase: 0.25,
      phase: Math.random() * TAU
    };
    animated.chickens.push(rec);
    root.userData.update = function (t) { animateChicken(rec, t); };
    root.userData.head = head;
    // Una gallina real ronda los 45-50 cm hasta la cresta.
    root.scale.setScalar(o.scale === undefined ? 0.8 : o.scale);
    return root;
  }

  const DOG_PALETTES = [
    { body: 0x7d5b3c, ear: 0x513a27, nose: 0x1e1611 },
    { body: 0xa67f53, ear: 0x755731, nose: 0x2a211b },
    { body: 0x40342b, ear: 0x2c241d, nose: 0x17110e }
  ];

  /** Anima el perro echado: respiración, orejas, cola y parpadeo. */
  function animateDog(rec, t) {
    const p = rec.phase;
    const breath = 1 + Math.sin(t * 1.15 + p) * 0.012;
    rec.torso.scale.y = rec.torsoBaseY * breath;
    rec.body.position.y = rec.bodyBasePos + Math.sin(t * 1.15 + p) * 0.003;
    rec.head.rotation.z = rec.headBaseZ + Math.sin(t * 0.45 + p) * 0.02;
    rec.head.rotation.y = rec.headBaseY + Math.sin(t * 0.33 + p * 1.4) * 0.05;
    rec.tail.rotation.y = rec.tailBaseY + Math.sin(t * 2.4 + p) * 0.22;
    rec.tail.rotation.x = rec.tailBaseX + Math.sin(t * 1.7 + p) * 0.05;
    rec.earL.rotation.z = rec.earLBase + Math.sin(t * 0.6 + p) * 0.035;
    rec.earR.rotation.z = rec.earRBase + Math.sin(t * 0.6 + p * 0.8) * 0.03;
    // Parpadeo ocasional y suave.
    const cycle = (t * 0.28 + p / TAU) % 1;
    let blink = 0;
    if (cycle > 0.965) blink = Math.sin(((cycle - 0.965) / 0.035) * PI);
    rec.eyeL.scale.y = 1 - blink * 0.88;
    rec.eyeR.scale.y = 1 - blink * 0.88;
  }

  /**
   * Perro andino echado, orejas caídas y cola enroscada.
   * Origen en el suelo, mira hacia +Z. ~0.45 m de alto.
   * @param {{variant?:0|1|2, scale?:number}} [options]
   * @returns {THREE.Group} userData.update(t)
   */
  function createDog(options) {
    const o = options || {};
    const pal = DOG_PALETTES[Math.abs(Math.round(o.variant === undefined ? 0 : o.variant)) % 3];
    const root = makeGroup('prop_dog');
    const bodyMat = standard(pal.body, 0.92);
    const earMat = standard(pal.ear, 0.94);
    const noseMat = standard(pal.nose, 0.55);

    const body = makeGroup('dogBody');
    const bodyBasePos = 0.255;
    const torsoBaseY = 0.62;
    body.position.y = bodyBasePos;
    root.add(body);

    // Torso compacto, pecho y grupa; sólo el torso respira.
    const torso = put(body, GSph(0.24, 8, 6), bodyMat, 0, 0.03, -0.05, true, false);
    torso.scale.set(0.85, torsoBaseY, 1.25);
    const chest = put(body, GSph(0.16, 7, 5), bodyMat, 0, 0.01, 0.18, false);
    chest.scale.set(0.85, 0.75, 0.86);
    const haunch = put(body, GSph(0.155, 7, 5), bodyMat, 0.16, 0, -0.23, false);
    haunch.scale.set(0.85, 0.72, 0.98);
    const haunch2 = put(body, GSph(0.155, 7, 5), bodyMat, -0.16, 0, -0.23, false);
    haunch2.scale.set(0.85, 0.72, 0.98);
    // Cuello que eleva la cabeza (silueta inequívoca de perro).
    const neck = put(body, GCyl(0.07, 0.095, 0.23, 6), bodyMat, 0, 0.15, 0.25, false);
    neck.rotation.x = 0.65;

    // Patas delanteras extendidas (postura de esfinge), en dos tramos.
    for (let s = -1; s <= 1; s += 2) {
      const shoulder = put(root, GSph(0.06, 5, 4), bodyMat, s * 0.13, 0.18, 0.26, false);
      shoulder.scale.set(0.9, 0.9, 0.9);
      beamBetween(root, bodyMat, s * 0.13, 0.18, 0.26, s * 0.145, 0.095, 0.37, 0.04, 5, false);
      beamBetween(root, bodyMat, s * 0.145, 0.095, 0.37, s * 0.15, 0.06, 0.53, 0.037, 5, false);
      const paw = put(root, GSph(0.066, 5, 4), bodyMat, s * 0.15, 0.048, 0.56, false);
      paw.scale.set(0.95, 0.55, 1.4);
      // Dedos marcados sobre la pata.
      put(root, GBox(0.022, 0.008, 0.03), earMat, s * 0.13, 0.058, 0.615, false);
      put(root, GBox(0.022, 0.008, 0.03), earMat, s * 0.17, 0.058, 0.615, false);
      const hindPaw = put(body, GSph(0.075, 5, 4), bodyMat, s * 0.2, -0.085, -0.16, false);
      hindPaw.scale.set(0.7, 0.45, 1.35);
      put(body, GBox(0.04, 0.008, 0.02), earMat, s * 0.2, -0.075, -0.05, false);
    }

    // Cabeza elevada, con hocico y orejas caídas.
    const head = makeGroup('dogHead');
    head.position.set(0, 0.27, 0.33);
    const headBaseY = 0;
    const headBaseZ = 0;
    body.add(head);
    put(head, GSph(0.155, 8, 6), bodyMat, 0, 0.01, 0, true).scale.set(1.0, 0.95, 1.06);
    const muzzle = put(head, GSph(0.1, 7, 5), bodyMat, 0, -0.045, 0.145, false);
    muzzle.scale.set(0.82, 0.66, 1.28);
    put(head, GSph(0.075, 6, 4), earMat, 0, -0.045, 0.19, false).scale.set(0.82, 0.6, 1.1);
    put(head, GSph(0.041, 5, 4), noseMat, 0, -0.032, 0.265, false).scale.set(1.1, 0.72, 0.75);
    // Boca en arco suave, no un palito colgante.
    const mouth = new T.Mesh(GTorus(0.026, 0.004, 4, 6, PI), standard(0x5e4033, 0.9));
    mouth.position.set(0, -0.078, 0.268);
    mouth.rotation.z = PI;
    head.add(mouth);

    // Orejas caídas y largas, en grupos animables.
    const earL = makeGroup('earL');
    earL.position.set(-0.14, 0.07, -0.01);
    earL.rotation.z = 0.52;
    earL.rotation.x = 0.18;
    const earLMesh = put(earL, GSph(0.085, 6, 5), earMat, 0, -0.095, 0, false);
    earLMesh.scale.set(0.46, 1.55, 0.72);
    head.add(earL);
    const earR = makeGroup('earR');
    earR.position.set(0.14, 0.07, -0.01);
    earR.rotation.z = -0.52;
    earR.rotation.x = 0.18;
    const earRMesh = put(earR, GSph(0.085, 6, 5), earMat, 0, -0.095, 0, false);
    earRMesh.scale.set(0.46, 1.55, 0.72);
    head.add(earR);

    // Ojos y brillo.
    const eyeL = put(head, GSph(0.021, 5, 4), M.hair, -0.066, 0.055, 0.14, false);
    const eyeR = put(head, GSph(0.021, 5, 4), M.hair, 0.066, 0.055, 0.14, false);
    put(head, GSph(0.006, 4, 3), M.shine, -0.072, 0.062, 0.152, false);
    put(head, GSph(0.006, 4, 3), M.shine, 0.06, 0.062, 0.152, false);

    // Collar tejido con placa dorada.
    const collar = put(head, GTorus(0.135, 0.012, 4, 10), standard(o.collar === undefined ? 0x9d3a2b : o.collar, 0.85), 0, -0.1, 0.015, false);
    collar.rotation.x = HALF_PI - 0.32;
    const tag = put(head, GCyl(0.018, 0.018, 0.008, 6), M.gold, 0, -0.155, 0.13, false);
    tag.rotation.x = HALF_PI;

    // Cola enroscada sobre la grupa: un solo arco y una punta oscura.
    const tail = makeGroup('dogTail');
    const tailBaseY = 0.65;
    const tailBaseX = -0.2;
    tail.position.set(0.16, 0.02, -0.28);
    tail.rotation.y = tailBaseY;
    tail.rotation.x = tailBaseX;
    body.add(tail);
    put(tail, GSph(0.045, 5, 4), bodyMat, 0.01, 0.04, 0, false);
    const curl = put(tail, GTorus(0.07, 0.025, 4, 10, PI * 1.5), bodyMat, 0.03, 0.08, 0, false);
    curl.rotation.z = 0.7;
    put(tail, GSph(0.03, 5, 4), standard(pal.ear, 0.94), 0.105, 0.145, 0, false);

    // Un pequeño plato de barro junto al perro.
    put(root, GCyl(0.11, 0.075, 0.055, 6), M.terracotta, -0.42, 0.028, 0.2, false, true);
    put(root, GCyl(0.085, 0.085, 0.012, 6), standard(0x4f7b78, 0.25, 0.1), -0.42, 0.054, 0.2, false);

    // Fusiones internas respetando torso, cabeza, cola y orejas animables.
    keepDynamic(torso);
    keepDynamic(head);
    keepDynamic(tail);
    keepDynamic(earL);
    keepDynamic(earR);
    keepDynamic(eyeL);
    keepDynamic(eyeR);
    mergeStatic(body);
    mergeStatic(head);
    mergeStatic(tail);
    keepDynamic(body);
    mergeStatic(root);

    const rec = {
      body: body,
      torso: torso,
      torsoBaseY: torsoBaseY,
      bodyBasePos: bodyBasePos,
      head: head,
      headBaseY: headBaseY,
      headBaseZ: headBaseZ,
      earL: earL,
      earLBase: earL.rotation.z,
      earR: earR,
      earRBase: earR.rotation.z,
      tail: tail,
      tailBaseY: tailBaseY,
      tailBaseX: tailBaseX,
      eyeL: eyeL,
      eyeR: eyeR,
      phase: Math.random() * TAU
    };
    animated.dogs.push(rec);
    root.userData.update = function (t) { animateDog(rec, t); };
    // Perro andino mediano, no un oso: ~0.55 m de alto echado.
    root.scale.setScalar(o.scale === undefined ? 0.88 : o.scale);
    return root;
  }

  // ==================================================================
  // 9. NIÑOS DE LA ALDEA
  // ==================================================================

  const KID_PALETTES = [
    {
      sweater: 0xd8c39d, accent: 0xa95734, bottoms: 0x7c3b24,
      hat: 0x4b3a2f, trim: 0xc79a4b, skin: C.skin, hair: C.hair,
      shoes: 0x3b2a1f
    },
    {
      sweater: 0xb98334, accent: 0x8f3b2e, bottoms: 0x3d3b34,
      hat: 0x3f5b48, trim: 0xd9c9a6, skin: 0xb87f58, hair: C.hair,
      shoes: 0x30251c
    },
    {
      sweater: 0x427777, accent: 0xa94f63, bottoms: 0x5a3b4a,
      hat: 0xd9c9a6, trim: 0xb65e48, skin: 0xd5a077, hair: C.hairBrown,
      shoes: 0x3a2c21
    }
  ];

  const kidHairCapGeo = cachedGeo('kid-haircap', function () {
    return new T.SphereGeometry(0.122, 8, 5, 0, TAU, 0, 1.38);
  });

  const kidMouthGeo = GTorus(0.026, 0.0045, 4, 6, PI);
  const kidBlushMat = special('kid-blush', function () {
    return new T.MeshStandardMaterial({
      color: 0xe29a83,
      roughness: 0.85,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
  });

  /**
   * Niño o niña andina de ~1.2 m, con chompa, trenzas y montera/chullo.
   * Se reutiliza el mismo creador para 3 variantes y 2 poses.
   * `colors` admite {sweater, accent, bottoms, hat, trim, skin, hair, shoes}.
   * @param {{variant?:0|1|2, pose?:'stand'|'play', colors?:Object, scale?:number}} [options]
   * @returns {THREE.Group}
   */
  function createKid(options) {
    const o = options || {};
    const variant = Math.max(0, Math.min(2, Math.round(o.variant === undefined ? 0 : o.variant)));
    const pal = KID_PALETTES[variant];
    const custom = o.colors || {};
    const col = {
      sweater: custom.sweater === undefined ? pal.sweater : custom.sweater,
      accent: custom.accent === undefined ? pal.accent : custom.accent,
      bottoms: custom.bottoms === undefined ? pal.bottoms : custom.bottoms,
      hat: custom.hat === undefined ? pal.hat : custom.hat,
      trim: custom.trim === undefined ? pal.trim : custom.trim,
      skin: custom.skin === undefined ? pal.skin : custom.skin,
      hair: custom.hair === undefined ? pal.hair : custom.hair,
      shoes: custom.shoes === undefined ? pal.shoes : custom.shoes
    };
    const isGirl = variant !== 1;
    const pose = o.pose === 'play' ? 'play' : 'stand';
    const root = makeGroup('prop_kid');
    const sweaterMat = standard(col.sweater, 0.94);
    const accentMat = standard(col.accent, 0.93);
    const bottomsMat = standard(col.bottoms, 0.94);
    const hatMat = standard(col.hat, 0.92);
    const trimMat = standard(col.trim, 0.62, 0.08);
    const skinMat = standard(col.skin, 0.8);
    const hairMat = standard(col.hair, 0.76);
    const shoeMat = standard(col.shoes, 0.86);
    const pupilMat = standard(0x201612, 0.5);

    // Piernas y zapatos (con puntera en dos piezas).
    const legs = [];
    for (let s = -1; s <= 1; s += 2) {
      const leg = makeGroup('kidLeg');
      leg.position.set(s * 0.066, 0.44, 0);
      leg.rotation.z = s * 0.035;
      put(leg, GCyl(0.04, 0.046, 0.36, 6), bottomsMat, 0, -0.18, 0, true);
      put(leg, GCyl(0.047, 0.047, 0.025, 6), accentMat, 0, -0.355, 0, false);
      const shoe = put(leg, GBox(0.085, 0.06, 0.145), shoeMat, 0, -0.4, 0.025, true);
      shoe.rotation.x = 0.02;
      put(leg, GBox(0.07, 0.028, 0.05), shoeMat, 0, -0.41, 0.092, false);
      put(leg, GBox(0.03, 0.014, 0.02), trimMat, 0, -0.375, 0.1, false);
      root.add(leg);
      legs.push(leg);
    }

    // Falda o pollera para las niñas.
    if (isGirl) {
      const skirt = put(root, GCyl(0.13, 0.215, 0.2, 8), bottomsMat, 0, 0.49, 0, true);
      skirt.name = 'kidSkirt';
      put(root, GCyl(0.205, 0.218, 0.035, 8), accentMat, 0, 0.398, 0, false);
      put(root, GCyl(0.214, 0.214, 0.014, 8), trimMat, 0, 0.384, 0, false);
    }

    // Torso: chompa troncocónica con hombros redondeados y franjas tejidas.
    put(root, GCyl(0.125, 0.158, 0.38, 8), sweaterMat, 0, 0.63, 0, true, true);
    const shoulders = put(root, GSph(0.15, 6, 4), sweaterMat, 0, 0.805, 0, false);
    shoulders.scale.set(1, 0.38, 0.72);
    const band1 = put(root, GCyl(0.153, 0.153, 0.035, 8, true), accentMat, 0, 0.545, 0, false);
    band1.scale.y = 1.02;
    put(root, GCyl(0.138, 0.138, 0.024, 8, true), trimMat, 0, 0.745, 0, false);
    // Motivos textiles andinos: tres rombos sobre el pecho.
    for (let i = 0; i < 3; i++) {
      const diamond = put(root, GBox(0.028, 0.028, 0.008), trimMat, (i - 1) * 0.062, 0.675, 0.139, false);
      diamond.rotation.z = PI / 4;
    }
    // Cuello tejido.
    put(root, GTorus(0.068, 0.014, 4, 6), accentMat, 0, 0.836, 0, false).rotation.x = HALF_PI;
    put(root, GCyl(0.04, 0.046, 0.075, 6), skinMat, 0, 0.855, 0, false);

    // Cabeza.
    const head = makeGroup('kidHead');
    head.position.set(0, 0.995, 0);
    head.rotation.z = pose === 'play' ? 0.07 : 0.015;
    head.rotation.y = pose === 'play' ? -0.12 : 0.03;
    root.add(head);
    const skull = put(head, GSph(0.115, 8, 5), skinMat, 0, 0, 0, true);
    skull.scale.set(1, 1.05, 0.95);
    // Pelo: casquete superior y nuca.
    put(head, kidHairCapGeo, hairMat, 0, 0.003, 0, false);
    const nape = put(head, GSph(0.1, 6, 4), hairMat, 0, -0.005, -0.045, false);
    nape.scale.set(0.95, 0.9, 0.75);

    // Orejas sencillas.
    for (let s = -1; s <= 1; s += 2) {
      const ear = put(head, GBox(0.018, 0.03, 0.012), skinMat, s * 0.11, 0, -0.004, false);
      ear.rotation.y = s * 0.2;
    }

    // Ojos almendrados, brillos, cejas, nariz, boca y mejillas.
    for (let s = -1; s <= 1; s += 2) {
      const eye = put(head, GSph(0.0165, 5, 4), pupilMat, s * 0.041, 0.02, 0.098, false);
      eye.scale.set(1, 1.05, 0.7);
      put(head, GSph(0.0055, 4, 3), M.shine, s * 0.045, 0.026, 0.109, false);
      const brow = put(head, GBox(0.03, 0.006, 0.007), hairMat, s * 0.042, 0.057, 0.1, false);
      brow.rotation.z = s * 0.1;
      const blush = put(head, GSph(0.024, 5, 4), kidBlushMat, s * 0.066, -0.024, 0.089, false);
      blush.scale.set(1, 0.62, 0.35);
    }
    put(head, GSph(0.012, 5, 4), M.skinShade, 0, -0.004, 0.111, false).scale.set(1, 0.78, 0.8);
    const mouth = new T.Mesh(kidMouthGeo, standard(0x7b4036, 0.8));
    mouth.position.set(0, -0.047, 0.103);
    mouth.rotation.z = PI;
    head.add(mouth);

    // Trenzas con cintas (sólo niñas).
    if (isGirl) {
      for (let s = -1; s <= 1; s += 2) {
        const braid = makeGroup('kidBraid');
        braid.position.set(s * 0.102, -0.018, -0.004);
        braid.rotation.z = s * 0.18;
        braid.rotation.x = 0.12;
        head.add(braid);
        for (let i = 0; i < 2; i++) {
          const seg = put(braid, GCyl(0.022, 0.028, 0.095, 5), hairMat, s * (i % 2 ? 0.006 : -0.006), -0.05 - i * 0.082, 0, false);
          seg.rotation.z = (i % 2 ? -1 : 1) * 0.17;
        }
        put(braid, GCyl(0.031, 0.031, 0.018, 5), accentMat, 0, -0.225, 0, false);
        const tassel = put(braid, GCone(0.02, 0.055, 4), hairMat, 0, -0.262, 0, false);
        tassel.rotation.x = PI;
        put(braid, GSph(0.012, 4, 3), trimMat, 0, -0.24, 0.027, false);
      }
      }

    // Montera o chullo.
    if (variant === 1) {
      const hat = makeGroup('kidChullo');
      hat.position.set(0, 0.098, 0);
      hat.rotation.z = 0.04;
      head.add(hat);
      const cap = put(hat, GSph(0.118, 8, 5), hatMat, 0, 0.02, 0, false);
      cap.scale.set(1, 0.82, 1);
      put(hat, GCyl(0.12, 0.13, 0.045, 8), hatMat, 0, -0.002, 0, false);
      put(hat, GCyl(0.124, 0.132, 0.018, 8), accentMat, 0, -0.024, 0, false);
      put(hat, GSph(0.033, 5, 4), accentMat, 0, 0.115, 0, false);
      for (let s = -1; s <= 1; s += 2) {
        const flap = put(hat, GBox(0.042, 0.1, 0.02), hatMat, s * 0.105, -0.065, -0.008, false);
        flap.rotation.z = s * 0.12;
        put(hat, GSph(0.013, 4, 3), trimMat, s * 0.11, -0.13, 0.0, false);
      }
      put(hat, GTorus(0.122, 0.009, 4, 6), trimMat, 0, -0.012, 0, false).rotation.x = HALF_PI;
    } else {
      const hat = makeGroup('kidMontera');
      hat.position.set(0, 0.092, 0);
      hat.rotation.z = 0.035;
      head.add(hat);
      put(hat, GCyl(0.17, 0.17, 0.017, 8), hatMat, 0, 0, 0, false);
      put(hat, GCyl(0.092, 0.105, 0.078, 8), hatMat, 0, 0.044, 0, false);
      put(hat, GCyl(0.094, 0.094, 0.014, 8), trimMat, 0, 0.086, 0, false);
      put(hat, GTorus(0.1, 0.009, 4, 6), trimMat, 0, 0.018, 0, false).rotation.x = HALF_PI;
      const hatTip = put(hat, GSph(0.022, 5, 4), accentMat, 0, 0.098, 0, false);
      hatTip.scale.y = 0.7;
    }

    // Brazos con manga, puño y mano. Se posan según la pose.
    for (let s = -1; s <= 1; s += 2) {
      const arm = makeGroup('kidArm');
      arm.position.set(s * 0.149, 0.79, 0);
      put(arm, GCyl(0.032, 0.042, 0.26, 5), sweaterMat, 0, -0.13, 0, true);
      put(arm, GCyl(0.043, 0.043, 0.028, 5), accentMat, 0, -0.263, 0, false);
      const hand = put(arm, GSph(0.035, 5, 4), skinMat, 0, -0.292, 0, false);
      hand.scale.set(0.85, 1.12, 0.8);
      if (pose === 'play' && s > 0) {
        // Brazo derecho en alto, saludando.
        arm.rotation.z = 2.2;
        arm.rotation.x = -0.16;
      } else if (pose === 'play') {
        // Brazo izquierdo hacia delante, acompañando el juego.
        arm.rotation.x = -1.05;
        arm.rotation.z = -0.22;
      } else {
        arm.rotation.z = -s * 0.09;
        arm.rotation.x = 0.03;
      }
      root.add(arm);
    }

    // Pelota de trapo para la pose de juego.
    if (pose === 'play') {
      const ball = makeGroup('kidBall');
      ball.position.set(0.27, 0.075, 0.19);
      put(ball, GSph(0.075, 6, 4), M.cream, 0, 0, 0, true);
      const b1 = put(ball, GTorus(0.074, 0.008, 4, 6), M.terracotta, 0, 0, 0, false);
      b1.rotation.x = 0.3;
      root.add(ball);
    }

    // Inclinación de juego.
    if (pose === 'play') {
      legs[0].rotation.x = -0.07;
      legs[1].rotation.x = 0.1;
    }

    root.userData.variant = variant;
    root.userData.pose = pose;
    root.userData.colors = col;
    if (o.scale && o.scale !== 1) root.scale.setScalar(o.scale);
    mergeStatic(root);
    return root;
  }

  // ==================================================================
  // 10. TROMPO, MOJÓN, LETRERO Y CRUZ
  // ==================================================================

  /**
   * Trompo de madera pintado. Origen en la punta; userData.spin(speed) fija
   * la velocidad angular en rad/s.
   * @param {{scale?:number, colors?:number[]}} [options]
   * @returns {THREE.Group} userData.spin(speed)
   */
  function createTop(options) {
    const o = options || {};
    const root = makeGroup('prop_top');
    const spin = makeGroup('topSpin');
    root.add(spin);
    const colors = o.colors && o.colors.length >= 2 ? o.colors : [C.terracotta, C.cream, C.gold];

    const tip = put(spin, GCone(0.026, 0.05, 10), M.woodDark, 0, 0.025, 0, true);
    tip.rotation.x = PI;
    put(spin, GCyl(0.088, 0.026, 0.16, 12), M.woodLight, 0, 0.13, 0, true);
    put(spin, GCyl(0.095, 0.09, 0.022, 12), standard(colors[0], 0.55), 0, 0.221, 0, false);
    put(spin, GCyl(0.02, 0.014, 0.06, 8), M.wood, 0, 0.262, 0, false);
    put(spin, GSph(0.028, 6, 5), M.woodDark, 0, 0.297, 0, false);
    // Aros pintados.
    const r1 = put(spin, GTorus(0.063, 0.006, 4, 12), standard(colors[1], 0.6), 0, 0.105, 0, false);
    r1.rotation.x = HALF_PI;
    const r2 = put(spin, GTorus(0.079, 0.006, 4, 12), standard(colors[2], 0.55, 0.1), 0, 0.165, 0, false);
    r2.rotation.x = HALF_PI;
    const r3 = put(spin, GTorus(0.046, 0.005, 4, 10), standard(colors[1], 0.55), 0, 0.061, 0, false);
    r3.rotation.x = HALF_PI;
    // Gallo pintado: pequeños rombos en el frente.
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * TAU;
      const mark = put(spin, GBox(0.02, 0.02, 0.005), standard(colors[i % 3], 0.55), Math.cos(ang) * 0.083, 0.18, Math.sin(ang) * 0.083, false);
      mark.rotation.z = PI / 4;
      mark.rotation.y = -ang;
    }

    const rec = {
      group: spin,
      speed: 0,
      target: 0,
      phase: Math.random() * TAU
    };
    // Todas las piezas del trompo giran juntas: se pueden fusionar en el eje.
    mergeStatic(spin);
    animated.tops.push(rec);
    root.userData.spin = function (speed) {
      const v = Number(speed) || 0;
      rec.speed = v;
      rec.target = v;
    };
    root.userData.top = spin;
    root.userData.spinSpeed = function () { return rec.speed; };
    // Escala física: un trompo de ~20 cm, no de 30 cm.
    root.scale.setScalar(o.scale === undefined ? 0.62 : o.scale);
    return root;
  }

  /**
   * Mojón/hito de piedra con tallado dorado, pensado como marcador de misión.
   * Origen al suelo. userData.active permite atenuar el brillo.
   * @param {{active?:boolean, scale?:number}} [options]
   * @returns {THREE.Group}
   */
  function createWaystone(options) {
    const o = options || {};
    const root = makeGroup('prop_waystone');
    const active = o.active !== false;

    // Base de piedras y monolito facetado.
    addRock(root, 0.16, 0.06, 0.1, 0.24, 0.06, 0.2, 0.6, M.stoneDark, true);
    addRock(root, -0.17, 0.05, -0.06, 0.19, 0.05, 0.17, 2.2, M.stoneMid);
    addRock(root, 0.04, 0.055, -0.2, 0.16, 0.045, 0.14, 3.8, M.stoneWarm);
    const stone = put(root, GIco(0.34, 1), M.stone, 0, 0.56, 0, true, true);
    stone.scale.set(0.72, 1.62, 0.58);
    stone.rotation.set(0.04, 0.35, -0.02);
    const cap = put(root, GIco(0.16, 0), M.stoneLight, -0.03, 1.05, 0.01, false);
    cap.scale.set(1.1, 0.55, 1);
    // Cuña de soporte.
    addRock(root, 0.27, 0.2, 0.02, 0.13, 0.2, 0.12, 1.2, M.stoneDark, false);

    // Cara tallada: disco, anillo y espiral dorada (brújula andina).
    const face = new T.Mesh(GCyl(0.145, 0.145, 0.025, 14), M.stoneLight);
    face.position.set(0, 0.63, 0.19);
    face.rotation.x = HALF_PI;
    face.rotation.z = 0.08;
    root.add(face);
    const ring = put(root, GTorus(0.105, 0.009, 4, 16), M.stoneDark, 0, 0.63, 0.205, false);
    const glowMat = active ? M.missionGold.clone() : M.goldDark;
    if (active) {
      glowMat.emissiveIntensity = 0.7;
      animated.glows.push({ mat: glowMat, phase: Math.random() * TAU, base: 0.55 });
    }
    const spiral = new T.Mesh(GTorus(0.058, 0.011, 4, 16, PI * 1.6), glowMat);
    spiral.position.set(0, 0.63, 0.211);
    spiral.rotation.z = 0.4;
    root.add(spiral);
    put(root, GBox(0.038, 0.038, 0.012), glowMat, 0, 0.63, 0.216, false).rotation.z = PI / 4;
    put(root, GBox(0.16, 0.025, 0.012), M.stoneDark, 0, 0.49, 0.207, false);
    put(root, GBox(0.012, 0.075, 0.012), M.stoneDark, 0.055, 0.735, 0.203, false).rotation.z = 0.5;
    put(root, GBox(0.012, 0.06, 0.012), M.stoneDark, -0.05, 0.73, 0.203, false).rotation.z = -0.4;

    // Pequeña ofrenda textil: dos banderines al pie.
    const stick = put(root, GCyl(0.006, 0.008, 0.7, 4), M.woodDark, 0.24, 0.35, 0.16, false);
    stick.rotation.z = -0.16;
    for (let i = 0; i < 2; i++) {
      const flag = new T.Mesh(GPennant(0.13, 0.2), cloth(i ? C.cream : C.terracotta));
      flag.position.set(0.29 + i * 0.02, 0.58 - i * 0.16, 0.16);
      flag.rotation.y = 0.4;
      keepDynamic(flag);
      root.add(flag);
      animated.banners.push({ mesh: flag, phase: 2.4 + i, baseZ: 0, baseX: 0, amp: 0.035 });
    }

    root.userData.active = active;
    root.userData.glowMaterial = glowMat;
    if (o.scale && o.scale !== 1) root.scale.setScalar(o.scale);
    mergeStatic(root);
    return root;
  }

  /** Pinta la textura del letrero (madera, vetas, marco y texto). */
  function makeSignTexture(text, subtitle, textColor) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 384;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Fondo de tablones verticales.
    ctx.fillStyle = '#4a3120';
    ctx.fillRect(0, 0, 768, 384);
    const planks = 4;
    for (let i = 0; i < planks; i++) {
      const x = i * (768 / planks);
      ctx.fillStyle = i % 2 ? 'rgba(255,220,170,0.035)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, 0, 768 / planks, 384);
      ctx.fillStyle = 'rgba(24,14,8,0.55)';
      ctx.fillRect(x, 0, 3, 384);
      // Vetas.
      for (let g = 0; g < 7; g++) {
        ctx.strokeStyle = g % 2 ? 'rgba(30,18,10,0.22)' : 'rgba(230,190,140,0.07)';
        ctx.lineWidth = 1.5 + (g % 3);
        ctx.beginPath();
        const gx = x + 18 + Math.random() * 150;
        ctx.moveTo(gx, 0);
        ctx.bezierCurveTo(gx + 26, 90, gx - 22, 250, gx + 12, 384);
        ctx.stroke();
      }
    }

    // Desgaste y manchas.
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = 'rgba(20,12,7,' + (0.03 + Math.random() * 0.08) + ')';
      const w = 2 + Math.random() * 22;
      ctx.fillRect(Math.random() * 768, Math.random() * 384, w, 1 + Math.random() * 4);
    }
    const vig = ctx.createRadialGradient(384, 192, 90, 384, 192, 430);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(12,7,4,0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 768, 384);

    // Marco pintado a mano, ligeramente irregular.
    ctx.strokeStyle = 'rgba(222,201,165,0.78)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(28, 30);
    ctx.lineTo(738, 24);
    ctx.lineTo(733, 354);
    ctx.lineTo(32, 360);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(169,87,52,0.75)';
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 43, 684, 298);
    // Rombos de esquina.
    ctx.fillStyle = 'rgba(199,154,75,0.85)';
    for (let sx = 0; sx < 2; sx++) {
      for (let sy = 0; sy < 2; sy++) {
        ctx.save();
        ctx.translate(sx ? 712 : 56, sy ? 323 : 78);
        ctx.rotate(PI / 4);
        ctx.fillRect(-7, -7, 14, 14);
        ctx.restore();
      }
    }

    // Texto ajustado al ancho disponible.
    const css = typeof textColor === 'string'
      ? textColor
      : '#' + ('000000' + ((textColor === undefined ? 0xe8d5b0 : textColor) >>> 0).toString(16)).slice(-6);
    const main = String(text === undefined || text === null ? 'Mercado' : text).toUpperCase();
    let size = 92;
    const maxWidth = 630;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    do {
      ctx.font = '700 ' + size + 'px Georgia, "Times New Roman", serif';
      if (ctx.measureText(main).width <= maxWidth) break;
      size -= 4;
    } while (size > 34);

    const hasSub = subtitle !== undefined && subtitle !== null && String(subtitle).length > 0;
    const textY = hasSub ? 174 : 196;
    ctx.save();
    ctx.shadowColor = 'rgba(15,8,4,0.75)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = css;
    ctx.font = '700 ' + size + 'px Georgia, "Times New Roman", serif';
    ctx.fillText(main, 384, textY, maxWidth);
    ctx.restore();
    if (hasSub) {
      ctx.fillStyle = 'rgba(222,201,165,0.85)';
      ctx.font = 'italic 32px Georgia, "Times New Roman", serif';
      ctx.fillText(String(subtitle), 384, 252, 600);
    }
    // Pequeño subrayado pintado.
    ctx.strokeStyle = 'rgba(169,87,52,0.8)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(250, textY + size * 0.58);
    ctx.lineTo(518, textY + size * 0.58);
    ctx.stroke();

    // Cabezas de clavo pintadas.
    ctx.fillStyle = 'rgba(25,17,12,0.9)';
    for (let sx = 0; sx < 2; sx++) {
      for (let sy = 0; sy < 2; sy++) {
        ctx.beginPath();
        ctx.arc(sx ? 706 : 62, sy ? 316 : 68, 5, 0, TAU);
        ctx.fill();
      }
    }

    const tex = new T.CanvasTexture(canvas);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Letrero rústico de madera con texto pintado mediante CanvasTexture.
   * Origen al suelo; la cara escrita mira hacia +Z.
   * @param {{text?:string, subtitle?:string, textColor?:number,
   *          postHeight?:number, rotation?:number}} [options]
   * @returns {THREE.Group}
   */
  function createWoodenSign(options) {
    const o = options || {};
    const root = makeGroup('prop_woodenSign');
    const boardW = 1.16;
    const boardH = 0.54;
    const postHeight = o.postHeight === undefined ? 1.45 : o.postHeight;
    const boardY = postHeight - 0.32;

    // Postes con basa de piedra, fuera de la tabla para no tapar el texto.
    for (let s = -1; s <= 1; s += 2) {
      const x = s * 0.66;
      addRock(root, x, 0.045, 0, 0.15, 0.05, 0.13, s * 1.1, M.stoneDark);
      put(root, GCyl(0.042, 0.055, postHeight, 8), M.wood, x, postHeight * 0.5, 0, true, true);
      put(root, GBox(0.009, postHeight * 0.52, 0.012), M.woodDark, x + 0.048, postHeight * 0.53, 0.008, false);
      put(root, GCyl(0.058, 0.058, 0.035, 8), M.woodDark, x, postHeight + 0.015, 0, false);
      const tip = put(root, GCone(0.038, 0.07, 6), M.woodDark, x, postHeight + 0.06, 0, false);
      tip.rotation.y = PI / 6;
      // Tornillo/herraje y pequeño calzo que une poste y tabla.
      put(root, GSph(0.014, 5, 4), M.iron, x, boardY + 0.02, 0.035, false);
      put(root, GBox(0.12, 0.05, 0.05), M.woodDark, s * 0.59, boardY + 0.2, 0, false);
      put(root, GBox(0.12, 0.05, 0.05), M.woodDark, s * 0.59, boardY - 0.2, 0, false);
    }

    // Tabla principal y marco.
    put(root, GBox(boardW, boardH, 0.055), M.woodDark, 0, boardY, 0, true, true);
    put(root, GBox(boardW + 0.08, 0.05, 0.075), M.woodLight, 0, boardY + boardH * 0.5 + 0.02, 0, false);
    put(root, GBox(boardW + 0.08, 0.05, 0.075), M.woodLight, 0, boardY - boardH * 0.5 - 0.02, 0, false);
    put(root, GBox(0.05, boardH + 0.04, 0.075), M.woodLight, -boardW * 0.5 - 0.015, boardY, 0, false);
    put(root, GBox(0.05, boardH + 0.04, 0.075), M.woodLight, boardW * 0.5 + 0.015, boardY, 0, false);
    // Tejadillo inclinado para la lluvia.
    const ledge = put(root, GBox(boardW + 0.18, 0.04, 0.12), M.woodDark, 0, boardY + boardH * 0.5 + 0.085, 0.012, true);
    ledge.rotation.x = 0.2;

    // Cara con textura pintada.
    const tex = makeSignTexture(
      o.text === undefined ? 'Mercado' : o.text,
      o.subtitle,
      o.textColor
    );
    if (tex) {
      const boardMat = new T.MeshStandardMaterial({ map: tex, roughness: 0.86, metalness: 0.0 });
      const face = put(root, GPlane(boardW - 0.06, boardH - 0.06), boardMat, 0, boardY, 0.0295, false);
      face.name = 'signFace';
      // Tachuelas reales en las esquinas.
      for (let sx = -1; sx <= 1; sx += 2) {
        for (let sy = -1; sy <= 1; sy += 2) {
          put(root, GSph(0.012, 5, 4), M.iron, sx * (boardW * 0.5 - 0.055), boardY + sy * (boardH * 0.5 - 0.05), 0.038, false);
        }
      }
    } else {
      put(root, GPlane(boardW - 0.06, boardH - 0.06), M.woodLight, 0, boardY, 0.0295, false);
    }

    if (o.rotation) root.rotation.y = o.rotation;
    mergeStatic(root);
    return root;
  }

  /**
   * Cruz de piedra para el cementerio lejano: basa escalonada, fuste y brazos.
   * Origen al suelo.
   * @param {{height?:number, moss?:boolean, lean?:number}} [options]
   * @returns {THREE.Group}
   */
  function createCross(options) {
    const o = options || {};
    const root = makeGroup('prop_cross');
    const h = Math.min(3.0, Math.max(1.4, o.height === undefined ? 2.15 : o.height));
    const scale = h / 2.15;

    // Basa escalonada.
    put(root, GBox(1.0, 0.13, 0.76), M.stoneDark, 0, 0.065, 0, true, true);
    put(root, GBox(0.78, 0.12, 0.6), M.stoneMid, 0, 0.18, 0, true, true);
    put(root, GBox(0.56, 0.24, 0.44), M.stone, 0, 0.36, 0, true, true);
    put(root, GBox(0.64, 0.05, 0.5), M.stoneLight, 0, 0.48, 0, false);
    // Grava y musgo al pie.
    addRock(root, 0.46, 0.055, 0.26, 0.14, 0.05, 0.1, 1.4, M.stoneDark, false);
    addRock(root, -0.44, 0.045, -0.2, 0.11, 0.04, 0.09, 2.8, M.stoneMid, false);
    if (o.moss !== false) {
      for (let i = 0; i < 3; i++) {
        const moss = put(root, GIco(0.06, 0), M.leafOlive, Math.cos(i * 2.2) * 0.26, 0.13 + i * 0.06, Math.sin(i * 2.2) * 0.2, false);
        moss.scale.set(1.3, 0.3, 0.9);
      }
    }

    // Fuste cuadrado con leve conicidad (4 lados).
    const shaft = put(root, GCyl(0.075, 0.1, h - 0.5, 4), M.stone, 0, 0.49 + (h - 0.5) * 0.5, 0, true);
    shaft.rotation.y = PI / 4;
    // Brazos.
    const armY = 0.5 + (h - 0.5) * 0.72;
    put(root, GBox(h * 0.43, h * 0.075, h * 0.07), M.stoneLight, 0, armY, 0, true);
    put(root, GBox(h * 0.39, 0.035, 0.03), M.stoneMid, 0, armY + h * 0.025, 0.038, false);
    // Remate y cruz central.
    const top = put(root, GCone(h * 0.05, h * 0.08, 4), M.stoneLight, 0, 0.5 + (h - 0.5) + 0.02, 0, false);
    top.rotation.y = PI / 4;
    put(root, GBox(h * 0.1, h * 0.1, h * 0.035), M.stoneDark, 0, armY, 0.045, false).rotation.z = PI / 4;
    const boss = new T.Mesh(GCyl(h * 0.045, h * 0.045, 0.02, 8), M.stoneMid);
    boss.position.set(0, armY, 0.06);
    boss.rotation.x = HALF_PI;
    root.add(boss);
    // Grietas finas.
    put(root, GBox(0.012, h * 0.24, 0.012), M.stoneDark, 0.04, 1.1 * scale, 0.055, false).rotation.z = 0.06;
    put(root, GBox(0.01, h * 0.1, 0.012), M.stoneDark, -0.075, armY - 0.03, 0.04, false).rotation.z = -0.2;
    // Placa con tres muescas (sin texto, para no competir con el letrero).
    for (let i = 0; i < 3; i++) {
      put(root, GBox(0.09, 0.012, 0.01), M.stoneDark, 0, 0.7 + i * 0.055, 0.072, false);
    }

    if (o.lean) root.rotation.z = o.lean;
    mergeStatic(root);
    return root;
  }

  // ==================================================================
  // 11. BANDERINES ENTRE POSTES
  // ==================================================================

  /** Aplica la onda de viento a una lista de banderines (sin asignaciones). */
  function animateBannerFlags(flags, t) {
    for (let i = 0; i < flags.length; i++) {
      const f = flags[i];
      f.mesh.rotation.z = f.baseZ + Math.sin(t * 1.55 + f.phase) * f.amp;
      f.mesh.rotation.x = f.baseX + Math.sin(t * 1.05 + f.phase * 1.9) * f.amp * 0.45;
    }
  }

  /**
   * Banderines de tela entre dos postes de madera.
   * Origen centrado en el suelo; la línea va en el eje X.
   * @param {{length?:number, height?:number, count?:number, colors?:number[],
   *          posts?:boolean, sag?:number}} [options]
   * @returns {THREE.Group} userData.update(t), userData.flags
   */
  function createBannerLine(options) {
    const o = options || {};
    const length = Math.min(8, Math.max(2, o.length === undefined ? 4.5 : o.length));
    const height = Math.min(4, Math.max(1.8, o.height === undefined ? 2.8 : o.height));
    const count = Math.min(15, Math.max(3, o.count === undefined ? 8 : o.count));
    const colors = o.colors && o.colors.length ? o.colors : [
      C.terracotta, C.cream, C.gold, 0x5d7a5e
    ];
    const root = makeGroup('prop_bannerLine');
    const withPosts = o.posts !== false;

    if (withPosts) {
      for (let s = -1; s <= 1; s += 2) {
        const x = s * length * 0.5;
        addRock(root, x, 0.055, 0, 0.19, 0.06, 0.16, s * 0.7, M.stoneDark, true);
        put(root, GCyl(0.048, 0.068, height, 8), M.wood, x, height * 0.5, 0, true, true);
        put(root, GCyl(0.07, 0.07, 0.045, 8), M.woodDark, x, height + 0.02, 0, false);
        const tip = put(root, GCone(0.045, 0.1, 6), M.woodDark, x, height + 0.09, 0, false);
        tip.rotation.y = PI / 6;
        const ring = put(root, GTorus(0.058, 0.008, 4, 9), M.iron, x, height - 0.25, 0, false);
        ring.rotation.x = HALF_PI;
        // Veta y zuncho.
        put(root, GBox(0.012, height * 0.45, 0.016), M.woodDark, x + 0.052, height * 0.5, 0.006, false);
        const band = put(root, GTorus(0.062, 0.007, 4, 8), M.iron, x, height - 0.55, 0, false);
        band.rotation.x = HALF_PI;
      }
    }

    const bunting = addBunting(
      root,
      -length * 0.5, height, 0,
      length * 0.5, height, 0,
      o.sag === undefined ? 0.34 : o.sag,
      count, colors, 0.22, 0.32, 0.7
    );
    // Pequeños remates de cuerda en los extremos.
    for (let s = -1; s <= 1; s += 2) {
      const knot = put(root, GTorus(0.02, 0.008, 4, 7), M.rope, s * (length * 0.5 - 0.01), height - 0.01, 0, false);
      knot.rotation.x = HALF_PI;
    }

    root.userData.flags = bunting.flags;
    root.userData.update = function (t) {
      animateBannerFlags(bunting.flags, t);
    };
    mergeStatic(root);
    return root;
  }

  // ==================================================================
  // 12. PROPS SECUNDARIOS: LEÑA, MAÍZ, SACO Y ATADERO
  // ==================================================================

  /**
   * Pila de leña apilada, con troncos de corte claro y vetas.
   * Origen al suelo; los troncos van en el eje Z.
   * @param {{logs?:number, scale?:number, seed?:number}} [options]
   * @returns {THREE.Group}
   */
  function createFirewoodStack(options) {
    const o = options || {};
    const root = makeGroup('prop_firewoodStack');
    const scale = o.scale === undefined ? 1 : o.scale;
    const maxLogs = o.logs === undefined ? 8 : Math.max(3, Math.min(14, o.logs));
    const logLen = 0.86;
    const logR = 0.075;
    const rows = [
      { y: 0.085, xs: [-0.18, 0, 0.18] },
      { y: 0.255, xs: [-0.09, 0.09] },
      { y: 0.425, xs: [-0.175, 0, 0.175] },
      { y: 0.595, xs: [-0.085, 0.085] }
    ];

    // Dos piedras de apoyo.
    addRock(root, -0.3, 0.035, 0.42, 0.13, 0.035, 0.09, 0.8, M.stoneDark);
    addRock(root, 0.3, 0.035, -0.42, 0.12, 0.03, 0.1, 2.2, M.stoneMid);

    const endGeo = GCyl(0.058, 0.058, 0.008, 7);
    let made = 0;
    for (let r = 0; r < rows.length && made < maxLogs; r++) {
      const row = rows[r];
      for (let i = 0; i < row.xs.length && made < maxLogs; i++) {
        const x = row.xs[i] + (Math.random() - 0.5) * 0.025;
        const z = (Math.random() - 0.5) * 0.1;
        const log = put(root, GCyl(logR, logR * 1.05, logLen, 7), made % 3 ? M.wood : M.woodDark, x, row.y, z, made < 5, false);
        log.rotation.x = HALF_PI;
        log.rotation.z = (Math.random() - 0.5) * 0.03;
        log.rotation.y = (Math.random() - 0.5) * 0.06;
        const capMat = made % 2 ? M.woodWarm : M.woodLight;
        const capA = put(root, endGeo, capMat, x, row.y, z + logLen * 0.5, false);
        capA.rotation.x = HALF_PI;
        const capB = put(root, endGeo, capMat, x, row.y, z - logLen * 0.5, false);
        capB.rotation.x = HALF_PI;
        made++;
      }
    }
    // Astillas apoyadas y una pequeña hachuela.
    for (let i = 0; i < 3; i++) {
      const chip = put(root, GCyl(0.012, 0.02, 0.3, 4), M.woodLight, 0.3 + i * 0.025, 0.14, 0.3 - i * 0.03, false);
      chip.rotation.z = 0.5 + i * 0.12;
      chip.rotation.x = 0.3;
    }
    const handle = put(root, GCyl(0.009, 0.012, 0.34, 5), M.woodDark, -0.32, 0.09, 0.26, false);
    handle.rotation.z = 1.1;
    put(root, GBox(0.09, 0.05, 0.015), M.iron, -0.17, 0.16, 0.26, false).rotation.z = 0.25;

    if (scale !== 1) root.scale.setScalar(scale);
    mergeStatic(root);
    return root;
  }

  /**
   * Mazorca de maíz / atado de cobs secos con paja y cuerda.
   * Origen al suelo; ~1.1 m de alto.
   * @param {{cobs?:number, scale?:number}} [options]
   * @returns {THREE.Group}
   */
  function createCornBundle(options) {
    const o = options || {};
    const root = makeGroup('prop_cornBundle');
    const cobs = o.cobs === undefined ? 5 : Math.max(2, Math.min(8, o.cobs));
    const stalkMat = standard(0x9a7d48, 0.95);
    const huskMat = standard(0x8f8448, 0.95);
    const cobMat = M.corn;
    const silkMat = standard(0x8f5f35, 0.9);

    // Cañas secas del atado.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.4;
      const bx = Math.cos(a) * 0.11;
      const bz = Math.sin(a) * 0.1;
      const tx = Math.cos(a) * 0.055;
      const tz = Math.sin(a) * 0.05;
      const stalk = beamBetween(root, stalkMat, bx, 0.02, bz, tx, 0.86 + (i % 3) * 0.08, tz, 0.011, 4, false);
      stalk.name = 'cornStalk';
      const leaf = put(root, GCone(0.06, 0.3, 4), huskMat, tx * 1.4, 0.78 + (i % 2) * 0.09, tz * 1.4, false);
      leaf.rotation.z = Math.cos(a) * 0.55;
      leaf.rotation.x = Math.sin(a) * 0.55;
      leaf.scale.set(0.55, 1, 0.22);
    }

    // Cuerda de atado.
    const tie = put(root, GTorus(0.135, 0.018, 4, 12), M.rope, 0, 0.58, 0, false);
    tie.rotation.x = HALF_PI;
    const tie2 = put(root, GTorus(0.12, 0.011, 4, 10), M.rope, 0, 0.63, 0, false);
    tie2.rotation.x = HALF_PI;

    // Mazorcas colgando alrededor, con tusas y seda.
    for (let i = 0; i < cobs; i++) {
      const a = (i / cobs) * TAU + 0.7;
      const r = 0.13 + (i % 2) * 0.025;
      const cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      const cy = 0.74 - (i % 2) * 0.08;
      const cobGroup = makeGroup('cornCob');
      cobGroup.position.set(cx, cy, cz);
      cobGroup.rotation.z = Math.cos(a) * 0.32;
      cobGroup.rotation.x = Math.sin(a) * 0.32;
      cobGroup.rotation.y = a;
      put(cobGroup, GCyl(0.035, 0.027, 0.19, 7), cobMat, 0, 0, 0, false);
      // Tusas que envuelven la base.
      for (let h = 0; h < 3; h++) {
        const husk = put(cobGroup, GCone(0.055, 0.15, 4), huskMat, 0, 0.075, 0, false);
        husk.rotation.y = (h / 3) * TAU;
        husk.rotation.z = 0.28;
        husk.scale.set(1, 1, 0.35);
      }
      put(cobGroup, GCone(0.012, 0.09, 4), silkMat, 0, 0.12, 0, false);
      root.add(cobGroup);
    }

    // Un par de hojas secas al pie.
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7;
      const leaf = put(root, GCone(0.06, 0.36, 4), huskMat, Math.cos(a) * 0.14, 0.1, Math.sin(a) * 0.14, false);
      leaf.rotation.z = 1.25;
      leaf.rotation.y = a;
      leaf.scale.set(0.7, 1, 0.2);
    }

    if (o.scale && o.scale !== 1) root.scale.setScalar(o.scale);
    mergeStatic(root);
    return root;
  }

  /**
   * Saco de yute: cuerpo abombado, pliegues, cuello y parche.
   * Origen al suelo. ~0.6 m por defecto.
   * @param {{scale?:number, open?:boolean}} [options]
   * @returns {THREE.Group}
   */
  function buildSack(scale, open) {
    const g = makeGroup('prop_sack');
    const s = scale === undefined ? 1 : scale;

    // Cuerpo abombado, ligeramente asimétrico.
    const body = put(g, GSph(0.25, 8, 6), M.jute, 0, 0.33, 0, true, true);
    body.scale.set(0.92, 1.05, 0.8);
    body.rotation.y = 0.4;
    // Pliegues con dos aros aplastados.
    for (let i = 0; i < 2; i++) {
      const fold = put(g, GTorus(0.21 - i * 0.015, 0.014, 4, 8), M.juteDark, 0, 0.19 + i * 0.2, 0, false);
      fold.rotation.x = HALF_PI;
      fold.scale.set(1, 1, 0.82);
      fold.rotation.z = i * 0.3;
    }
    // Costura vertical y parche.
    put(g, GBox(0.012, 0.36, 0.012), M.juteDark, 0.04, 0.36, 0.2, false).rotation.z = 0.12;
    put(g, GBox(0.09, 0.08, 0.01), standard(0x8b6d45, 0.98), -0.1, 0.4, 0.195, false).rotation.z = 0.08;
    for (let i = 0; i < 4; i++) {
      put(g, GBox(0.025, 0.006, 0.006), M.rope, -0.13 + (i % 2) * 0.06, 0.43 - Math.floor(i / 2) * 0.06, 0.204, false);
    }

    // Cuello: abierto o atado con cuerda.
    put(g, GCyl(0.09, 0.135, 0.13, 7), M.jute, 0, 0.58, 0, false);
    if (open) {
      put(g, GCyl(0.095, 0.095, 0.016, 7), M.woodDeep, 0, 0.62, 0, false);
      const rim = put(g, GTorus(0.1, 0.018, 4, 8), M.juteDark, 0, 0.622, 0, false);
      rim.rotation.x = HALF_PI;
    } else {
      const rolle = put(g, GTorus(0.115, 0.025, 4, 8), M.juteDark, 0, 0.625, 0, false);
      rolle.rotation.x = HALF_PI;
      put(g, GTorus(0.1, 0.012, 4, 6), M.rope, 0, 0.655, 0, false).rotation.x = HALF_PI;
      const top = put(g, GCone(0.08, 0.08, 6), M.jute, 0, 0.7, 0, false);
      top.rotation.y = 0.3;
    }

    // Base reforzada con tiras.
    put(g, GCyl(0.19, 0.2, 0.04, 6), M.juteDark, 0, 0.05, 0, false);
    put(g, GBox(0.3, 0.012, 0.012), M.juteDark, 0, 0.08, 0.16, false).rotation.z = 0.05;

    if (s !== 1) g.scale.setScalar(s);
    g.userData.open = !!open;
    return g;
  }

  /**
   * Saco de yute suelto, para colocar junto a muros o puestos.
   * @param {{scale?:number, open?:boolean}} [options]
   * @returns {THREE.Group}
   */
  function createSack(options) {
    const o = options || {};
    const sack = buildSack(o.scale === undefined ? 1 : o.scale, !!o.open);
    mergeStatic(sack);
    return sack;
  }

  /**
   * Atadero de caballos: poste grueso, travesaño y anillas de hierro.
   * Origen al suelo; el travesaño sobresale hacia +X.
   * @param {{side?:number, scale?:number}} [options]
   * @returns {THREE.Group}
   */
  function createHitchingPost(options) {
    const o = options || {};
    const root = makeGroup('prop_hitchingPost');
    const side = o.side === -1 ? -1 : 1;

    // Basa de piedra.
    put(root, GCyl(0.24, 0.29, 0.08, 8), M.stoneDark, 0, 0.04, 0, true, true);
    addRock(root, 0.19, 0.055, 0.1, 0.13, 0.055, 0.11, 1.1, M.stoneMid);
    addRock(root, -0.2, 0.05, -0.1, 0.12, 0.05, 0.1, 2.7, M.stone);

    // Poste con zunchos y remate.
    put(root, GCyl(0.065, 0.095, 1.18, 8), M.wood, 0, 0.67, 0, true, true);
    for (let i = 0; i < 2; i++) {
      const ring = put(root, GTorus(0.081 - i * 0.005, 0.008, 4, 8), M.iron, 0, 0.42 + i * 0.41, 0, false);
      ring.rotation.x = HALF_PI;
    }
    put(root, GCyl(0.095, 0.095, 0.045, 8), M.woodDark, 0, 1.28, 0, false);
    put(root, GSph(0.055, 6, 5), M.woodDark, 0, 1.34, 0, false);
    // Vetas.
    put(root, GBox(0.012, 0.45, 0.018), M.woodDark, 0.08, 0.82, 0.01, false).rotation.z = 0.02;

    // Travesaño y tornapunta.
    put(root, GBox(0.64, 0.085, 0.1), M.woodDark, side * 0.31, 1.09, 0, true);
    beamBetween(root, M.wood, 0.02, 0.78, 0.0, side * 0.55, 1.04, 0, 0.018, 5, false);
    put(root, GSph(0.048, 6, 4), M.woodDark, side * 0.63, 1.09, 0, false);

    // Dos anillas de hierro colgando y grapas.
    for (let i = 0; i < 2; i++) {
      const rx = side * (0.22 + i * 0.26);
      put(root, GTorus(0.03, 0.007, 4, 8), M.iron, rx, 1.04, 0.053, false).rotation.y = 0.15;
      const ring = put(root, GTorus(0.055, 0.008, 4, 10), M.iron, rx, 0.985, 0.053, false);
      ring.rotation.y = 0.2;
      const staple = put(root, GTorus(0.024, 0.006, 4, 7, PI), M.iron, rx, 1.075, 0.055, false);
      staple.rotation.x = HALF_PI;
    }

    // Rollo de cuerda en el poste.
    for (let i = 0; i < 3; i++) {
      const coil = put(root, GTorus(0.105, 0.012, 4, 10), M.rope, 0, 0.25 + i * 0.028, 0, false);
      coil.rotation.x = HALF_PI;
      coil.rotation.z = i * 0.2;
    }

    if (o.scale && o.scale !== 1) root.scale.setScalar(o.scale);
    mergeStatic(root);
    return root;
  }

  // ==================================================================
  // 13. ANIMACIÓN GLOBAL
  // ==================================================================

  /**
   * Actualiza todos los props registrados. No crea objetos por frame.
   * Seguro si se llama sin argumentos.
   * @param {number} elapsed segundos desde el inicio
   * @param {number} dt delta del frame en segundos
   */
  function update(elapsed, dt) {
    const t = (typeof elapsed === 'number' && isFinite(elapsed)) ? elapsed : 0;
    let step = (typeof dt === 'number' && isFinite(dt)) ? dt : 0.016;
    if (step < 0) step = 0;
    if (step > 0.066) step = 0.066;

    let i;
    let n;

    // Faroles: parpadeo cálido y balanceo pendular muy leve.
    for (i = 0, n = animated.lights.length; i < n; i++) {
      const l = animated.lights[i];
      const f = 1 + Math.sin(t * 9.7 + l.phase) * 0.055 + Math.sin(t * 23.3 + l.phase * 1.7) * 0.028;
      l.light.intensity = l.base * f;
    }
    for (i = 0, n = animated.lanterns.length; i < n; i++) {
      const l = animated.lanterns[i];
      l.pivot.rotation.z = Math.sin(t * 0.72 + l.phase) * 0.018;
      l.pivot.rotation.x = Math.cos(t * 0.54 + l.phase) * 0.012;
    }

    // Agua: ondas de vértice y anillos expansivos.
    for (i = 0, n = animated.waters.length; i < n; i++) {
      const w = animated.waters[i];
      const pos = w.geo.attributes.position;
      const arr = pos.array;
      const base = w.base;
      const weights = w.weights;
      const phase = w.phase;
      for (let v = 0; v < w.count; v++) {
        const j = v * 3;
        const wx = base[j];
        const wz = base[j + 2];
        arr[j + 1] = base[j + 1] + weights[v] * (
          Math.sin(wx * 8.5 + t * 1.6 + phase) * 0.007 +
          Math.sin(wz * 7.2 - t * 1.28 + phase * 0.7) * 0.005
        );
      }
      pos.needsUpdate = true;

      for (let r = 0; r < w.rings.length; r++) {
        const ring = w.rings[r];
        let cycle = (t * 0.17 + r * 0.33 + phase * 0.1) % 1;
        if (cycle < 0) cycle += 1;
        ring.scale.setScalar(0.35 + cycle * 1.25);
        ring.material.opacity = 0.32 * (1 - cycle);
      }
      for (let j = 0; j < w.jets.length; j++) {
        w.jets[j].scale.y = 1 + Math.sin(t * 2.6 + i + j * 0.7) * 0.012;
      }
    }

    // Ropa: onda suave anclada en la cuerda (los vértices superiores no se mueven).
    for (i = 0, n = animated.cloths.length; i < n; i++) {
      const c = animated.cloths[i];
      const pos = c.geo.attributes.position;
      const arr = pos.array;
      const base = c.base;
      const phase = c.phase;
      const h = c.h;
      for (let v = 0; v < c.count; v++) {
        const j = v * 3;
        const bx = base[j];
        const by = base[j + 1];
        const fall = -by / h;
        if (fall <= 0) continue;
        const wave = Math.sin(t * 1.7 + bx * 7 + phase) * 0.024 +
          Math.sin(t * 2.65 + by * 8.4 + phase * 1.7) * 0.011;
        arr[j] = bx + Math.sin(t * 1.15 + by * 4.2 + phase) * 0.012 * fall;
        arr[j + 2] = base[j + 2] + wave * fall;
      }
      pos.needsUpdate = true;
    }

    // Banderines.
    animateBannerFlags(animated.banners, t);

    // Gallinas.
    for (i = 0, n = animated.chickens.length; i < n; i++) {
      animateChicken(animated.chickens[i], t);
    }

    // Perros.
    for (i = 0, n = animated.dogs.length; i < n; i++) {
      animateDog(animated.dogs[i], t);
    }

    // Trompos: integración de giro con leve cabeceo.
    for (i = 0, n = animated.tops.length; i < n; i++) {
      const top = animated.tops[i];
      top.speed += (top.target - top.speed) * Math.min(1, step * 2.5);
      top.group.rotation.y += top.speed * step;
      const wobble = Math.min(0.04, Math.abs(top.speed) * 0.0025);
      top.group.rotation.z = Math.sin(t * 3.1 + top.phase) * wobble;
    }

    // Brillos de hitos de misión.
    for (i = 0, n = animated.glows.length; i < n; i++) {
      const g = animated.glows[i];
      g.mat.emissiveIntensity = g.base * (1 + Math.sin(t * 1.6 + g.phase) * 0.3);
    }
  }

  // ==================================================================
  // 14. API PÚBLICA
  // ==================================================================
  global.MariangulaProps = {
    createLanternPost: createLanternPost,
    createWallLantern: createWallLantern,
    createMarketStall: createMarketStall,
    createCandyCart: createCandyCart,
    createStoneFountain: createStoneFountain,
    createBench: createBench,
    createFlowerPot: createFlowerPot,
    createClayPot: createClayPot,
    createLaundryLine: createLaundryLine,
    createChicken: createChicken,
    createDog: createDog,
    createKid: createKid,
    createTop: createTop,
    createWaystone: createWaystone,
    createWoodenSign: createWoodenSign,
    createCross: createCross,
    createBannerLine: createBannerLine,
    createFirewoodStack: createFirewoodStack,
    createCornBundle: createCornBundle,
    createSack: createSack,
    createHitchingPost: createHitchingPost,
    update: update
  };
})(window);