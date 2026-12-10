/**
 * @file web/patio_scene.js
 * @description Constructor 3D y sistema de animación ambiental del Patio Exterior para Mariangula.
 *              Recrea con fidelidad los elementos de fando, 360.mp4: Casa de Adobe con vigas y puerta,
 *              muro de pirca curvo, cobertizo de troncos con banco, árboles andinos volumétricos realistas
 *              (extraídos directamente del video original), rosetas de agaves 3D, suelo seamless y
 *              paisaje vivo animado con viento dinámico, farol oscilante y partículas de polvo/polen andino.
 * @module Web / PatioScene
 * @dependencies [three.min.js]
 */

function setupPatioScene(scene, textureLoader) {
  // Objeto con referencias animables para el bucle principal
  const animatedWorld = {
    trees: [],
    agaves: [],
    lanternLight: null,
    skyMesh: null,
    particles: null,
    particlePositions: null
  };

  // --- 1. ILUMINACIÓN CREPUSCULAR ANDINA VIVA ---
  const sunLight = new THREE.DirectionalLight(0xffdfb8, 1.35);
  sunLight.position.set(16, 26, 14);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 70;
  sunLight.shadow.camera.left = -22;
  sunLight.shadow.camera.right = 22;
  sunLight.shadow.camera.top = 22;
  sunLight.shadow.camera.bottom = -22;
  sunLight.shadow.bias = -0.0004;
  scene.add(sunLight);

  const ambientLight = new THREE.AmbientLight(0x9d90b8, 0.85);
  scene.add(ambientLight);

  // Farol parpadeante vivo en el porche de adobe
  const lanternLight = new THREE.PointLight(0xff9e3d, 1.8, 14, 1.1);
  lanternLight.position.set(-4.5, 3.2, -3.2);
  lanternLight.castShadow = true;
  scene.add(lanternLight);
  animatedWorld.lanternLight = lanternLight;

  // --- 2. SKYBOX 360° REAL VIVO ---
  const skyGeo = new THREE.SphereGeometry(140, 60, 40);
  skyGeo.scale(-1, 1, 1);
  const skyMat = new THREE.MeshBasicMaterial({
    map: textureLoader.load('../assets/textures/skybox_patio_hd.jpg')
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);
  animatedWorld.skyMesh = skyMesh;

  // --- 3. MATERIALES COMPARTIDOS PBR ---
  const texAdobe = textureLoader.load('../assets/textures/adobe_wall_hd.jpg');
  texAdobe.wrapS = texAdobe.wrapT = THREE.RepeatWrapping;
  texAdobe.repeat.set(3, 1.5);

  const texPirca = textureLoader.load('../assets/textures/pirca_wall_hd.jpg');
  texPirca.wrapS = texPirca.wrapT = THREE.RepeatWrapping;
  texPirca.repeat.set(3, 1);

  const texWood = textureLoader.load('../assets/textures/wood_bark_hd.jpg');
  texWood.wrapS = texWood.wrapT = THREE.RepeatWrapping;
  texWood.repeat.set(1, 4);

  const texDoor = textureLoader.load('../assets/textures/wood_door_hd.jpg');

  const matAdobe = new THREE.MeshStandardMaterial({ map: texAdobe, roughness: 0.92, metalness: 0.05 });
  const matPirca = new THREE.MeshStandardMaterial({ map: texPirca, roughness: 0.95, metalness: 0.05 });
  const matWood = new THREE.MeshStandardMaterial({ map: texWood, roughness: 0.85, metalness: 0.05 });
  const matDoor = new THREE.MeshStandardMaterial({ map: texDoor, roughness: 0.88 });
  const matTeja = new THREE.MeshStandardMaterial({ color: 0x984928, roughness: 0.9 });
  const matAgave = new THREE.MeshStandardMaterial({ color: 0x3d664c, roughness: 0.88 });

  // Texturas de árboles reales extraídas de fando, 360.mp4
  const texRealTree1 = textureLoader.load('../assets/textures/arbol_andino_real.png');
  const texRealTree2 = textureLoader.load('../assets/textures/arbol_andino_real_2.png');
  const matRealTree1 = new THREE.MeshStandardMaterial({
    map: texRealTree1,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.9,
    side: THREE.DoubleSide
  });
  const matRealTree2 = new THREE.MeshStandardMaterial({
    map: texRealTree2,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.9,
    side: THREE.DoubleSide
  });

  // --- 4. SUELO FÍSICO SEAMLESS CON FADE AL HORIZONTE ---
  const groundTex = textureLoader.load('../assets/textures/patio_ground_hd.jpg');
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(8, 8);

  const groundNormal = textureLoader.load('../assets/textures/patio_ground_normal.png');
  groundNormal.wrapS = groundNormal.wrapT = THREE.RepeatWrapping;
  groundNormal.repeat.set(8, 8);

  const groundShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      albedoTex: { value: groundTex },
      normalTex: { value: groundNormal },
      fadeStart: { value: 20.0 },
      fadeEnd: { value: 38.0 },
      sunDir: { value: sunLight.position.clone().normalize() },
      sunColor: { value: new THREE.Color(0xffdfb8) },
      ambientColor: { value: new THREE.Color(0x9d90b8) }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vUv = uv * 8.0;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D albedoTex;
      uniform sampler2D normalTex;
      uniform float fadeStart;
      uniform float fadeEnd;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform vec3 ambientColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec4 alb = texture2D(albedoTex, vUv);
        vec3 norm = normalize(vNormal);
        float diff = max(dot(norm, sunDir), 0.0);
        vec3 light = ambientColor * 0.75 + sunColor * diff * 0.9;
        float dist = length(vWorldPos.xz);
        float alpha = 1.0 - smoothstep(fadeStart, fadeEnd, dist);
        gl_FragColor = vec4(alb.rgb * light, alpha);
      }
    `,
    transparent: true,
    depthWrite: true
  });

  const groundGeo = new THREE.PlaneGeometry(80, 80, 32, 32);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMesh = new THREE.Mesh(groundGeo, groundShaderMat);
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // --- 5. CASA DE ADOBE COLONIAL (Noroeste) ---
  const houseGroup = new THREE.Group();
  const wallGeo = new THREE.BoxGeometry(12, 4.4, 7);
  const wallMesh = new THREE.Mesh(wallGeo, matAdobe);
  wallMesh.position.set(-8, 2.2, -8.5);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  houseGroup.add(wallMesh);

  const socleGeo = new THREE.BoxGeometry(12.2, 0.7, 7.2);
  const socleMesh = new THREE.Mesh(socleGeo, matPirca);
  socleMesh.position.set(-8, 0.35, -8.5);
  socleMesh.castShadow = true;
  socleMesh.receiveShadow = true;
  houseGroup.add(socleMesh);

  const roofGeo = new THREE.BoxGeometry(12.6, 0.3, 7.8);
  const roofMesh = new THREE.Mesh(roofGeo, matTeja);
  roofMesh.position.set(-8, 4.45, -8.5);
  roofMesh.rotation.x = 0.08;
  roofMesh.castShadow = true;
  houseGroup.add(roofMesh);

  // 6 Vigas salientes de madera
  for (let x = -13.2; x <= -2.8; x += 2.08) {
    const vigaGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.4, 10);
    const vigaMesh = new THREE.Mesh(vigaGeo, matWood);
    vigaMesh.rotation.x = Math.PI / 2;
    vigaMesh.position.set(x, 4.15, -4.6);
    vigaMesh.castShadow = true;
    houseGroup.add(vigaMesh);
  }

  const doorGeo = new THREE.PlaneGeometry(1.6, 2.6);
  const doorMesh = new THREE.Mesh(doorGeo, matDoor);
  doorMesh.position.set(-4.5, 1.3, -4.95);
  doorMesh.castShadow = true;
  houseGroup.add(doorMesh);

  // Pérgola de troncos en la entrada
  const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 3.2, 10), matWood);
  post1.position.set(-6.2, 1.6, -2.8);
  post1.castShadow = true;
  houseGroup.add(post1);

  const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 3.2, 10), matWood);
  post2.position.set(-2.8, 1.6, -2.8);
  post2.castShadow = true;
  houseGroup.add(post2);

  const beamTop = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.22, 0.22), matWood);
  beamTop.position.set(-4.5, 3.2, -2.8);
  beamTop.castShadow = true;
  houseGroup.add(beamTop);
  scene.add(houseGroup);

  // --- 6. MURO DE PIRCA CURVO DE PIEDRA ANDINA ---
  const pircaGroup = new THREE.Group();
  const pircaPoints = [
    { x: 2.2, z: -4.0, rot: -0.8, len: 4.0 },
    { x: 4.8, z: -7.5, rot: -0.7, len: 4.2 },
    { x: 7.6, z: -11.4, rot: -0.65, len: 4.5 },
    { x: 10.8, z: -15.8, rot: -0.55, len: 5.0 },
    { x: 14.2, z: -20.5, rot: -0.45, len: 5.2 }
  ];
  pircaPoints.forEach(p => {
    const segMesh = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.05, p.len), matPirca);
    segMesh.position.set(p.x, 0.52, p.z);
    segMesh.rotation.y = p.rot;
    segMesh.castShadow = true;
    segMesh.receiveShadow = true;
    pircaGroup.add(segMesh);
  });
  scene.add(pircaGroup);

  // --- 7. COBERTIZO / RAMADA DE MADERA ---
  const shedGroup = new THREE.Group();
  const shedPosts = [[6.2, 4.8], [9.8, 4.8], [6.2, 8.8], [9.8, 8.8]];
  shedPosts.forEach(pos => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 3.4, 10), matWood);
    p.position.set(pos[0], 1.7, pos[1]);
    p.castShadow = true;
    shedGroup.add(p);
  });
  const sBeam1 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.22, 0.22), matWood);
  sBeam1.position.set(8.0, 3.35, 4.8);
  shedGroup.add(sBeam1);
  const sBeam2 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.22, 0.22), matWood);
  sBeam2.position.set(8.0, 3.35, 8.8);
  shedGroup.add(sBeam2);
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.6), matWood);
  bench.position.set(8.0, 0.23, 6.8);
  bench.castShadow = true;
  shedGroup.add(bench);
  scene.add(shedGroup);

  // --- 8. ÁRBOLES ANDINOS FOTORREALISTAS VOLUMÉTRICOS CON OSCILACIÓN DE VIENTO ---
  function createRealTree(x, z, scale, mat) {
    const treeGroup = new THREE.Group();
    // Tronco 3D cónico con textura de corteza y base ensanchada
    const trunkGeo = new THREE.CylinderGeometry(0.22 * scale, 0.38 * scale, 3.2 * scale, 10);
    const trunk = new THREE.Mesh(trunkGeo, matWood);
    trunk.position.y = 1.6 * scale;
    trunk.castShadow = true;
    treeGroup.add(trunk);

    // Grupo de follaje con 4 planos cruzados radiales volumétricos (0°, 45°, 90°, 135°)
    const foliageGroup = new THREE.Group();
    foliageGroup.position.y = 3.0 * scale;

    const planeW = 5.2 * scale;
    const planeH = 4.8 * scale;
    const angles = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4];
    angles.forEach(ang => {
      const pGeo = new THREE.PlaneGeometry(planeW, planeH);
      pGeo.translate(0, planeH * 0.45, 0);
      const pMesh = new THREE.Mesh(pGeo, mat);
      pMesh.rotation.y = ang;
      pMesh.castShadow = true;
      foliageGroup.add(pMesh);
    });

    treeGroup.add(foliageGroup);
    treeGroup.position.set(x, 0, z);
    scene.add(treeGroup);

    animatedWorld.trees.push({
      group: treeGroup,
      foliage: foliageGroup,
      scale: scale,
      phase: Math.random() * Math.PI * 2
    });
    return treeGroup;
  }

  // Posicionar árboles andinos auténticos
  createRealTree(5.2, 4.2, 1.1, matRealTree1);     // Junto al cobertizo
  createRealTree(12.8, -9.8, 1.25, matRealTree2);   // Junto a la pirca
  createRealTree(-15.0, -7.8, 1.3, matRealTree1);   // Detrás de la casa de adobe
  createRealTree(14.5, -17.5, 1.05, matRealTree2);  // Sendero al horizonte

  // --- 9. PLANTAS DE AGAVE / PENCO ANDINO 3D CON FLEXIBILIDAD ---
  function createAgave(x, z, scale) {
    const agave = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const leafGeo = new THREE.ConeGeometry(0.14 * scale, 1.1 * scale, 4);
      leafGeo.rotateX(Math.PI / 3);
      const leaf = new THREE.Mesh(leafGeo, matAgave);
      leaf.rotation.y = ang;
      leaf.position.y = 0.25 * scale;
      leaf.castShadow = true;
      agave.add(leaf);
    }
    agave.position.set(x, 0, z);
    scene.add(agave);
    animatedWorld.agaves.push({ group: agave, phase: Math.random() * Math.PI * 2 });
    return agave;
  }

  const agaveCoords = [
    [1.5, -3.2], [3.2, -6.5], [6.2, -10.5], [9.8, -15.0],
    [-2.2, -2.5], [-7.2, -3.5], [5.2, 3.2]
  ];
  agaveCoords.forEach(c => createAgave(c[0], c[1], 0.95));

  // --- 10. SISTEMA DE PARTÍCULAS AMBIENTALES (POLVO, BRISA Y CHISPAS ANDINAS) ---
  const particleCount = 280;
  const particleGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * 44;
    positions[i * 3 + 1] = 0.2 + Math.random() * 6.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
  }
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const particleMat = new THREE.PointsMaterial({
    color: 0xf4c28a,
    size: 0.14,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending
  });
  const particleSystem = new THREE.Points(particleGeo, particleMat);
  scene.add(particleSystem);
  animatedWorld.particles = particleSystem;
  animatedWorld.particlePositions = positions;

  return animatedWorld;
}

/**
 * Actualiza la animación de todo el entorno en cada frame
 */
function updatePatioAnimation(animatedWorld, now, delta) {
  if (!animatedWorld) return;

  const t = now * 0.0016;

  // 1. Oscilación orgánica de las copas de los árboles con el viento
  if (animatedWorld.trees) {
    for (let i = 0; i < animatedWorld.trees.length; i++) {
      const tr = animatedWorld.trees[i];
      const windSway = Math.sin(t * 1.6 + tr.phase) * 0.05;
      const windCross = Math.cos(t * 1.1 + tr.phase) * 0.035;
      tr.foliage.rotation.z = windSway;
      tr.foliage.rotation.x = windCross;
      tr.foliage.position.x = Math.sin(t * 2.8 + tr.phase) * 0.02;
    }
  }

  // 2. Parpadeo realista del farol rústico
  if (animatedWorld.lanternLight) {
    const flicker = Math.sin(now * 0.011) * 0.22 + Math.sin(now * 0.028) * 0.12 + (Math.random() - 0.5) * 0.08;
    animatedWorld.lanternLight.intensity = 1.7 + flicker;
    animatedWorld.lanternLight.position.x = -4.5 + Math.sin(now * 0.006) * 0.025;
  }

  // 3. Rotación lenta y viva del cielo 360°
  if (animatedWorld.skyMesh) {
    animatedWorld.skyMesh.rotation.y += delta * 0.0012;
  }

  // 4. Deriva continua de las partículas de polvo/polen con la brisa
  if (animatedWorld.particles && animatedWorld.particlePositions) {
    const pos = animatedWorld.particlePositions;
    for (let i = 0; i < pos.length / 3; i++) {
      // Brisa hacia el noroeste (-X, -Z)
      pos[i * 3 + 0] -= delta * 0.9;
      pos[i * 3 + 1] += Math.sin(t + i) * delta * 0.15;
      pos[i * 3 + 2] -= delta * 0.7;

      // Reciclar partículas que salen del área
      if (pos[i * 3 + 0] < -22) pos[i * 3 + 0] = 22;
      if (pos[i * 3 + 2] < -22) pos[i * 3 + 2] = 22;
      if (pos[i * 3 + 1] > 7.0) pos[i * 3 + 1] = 0.2;
    }
    animatedWorld.particles.geometry.attributes.position.needsUpdate = true;
  }
}
