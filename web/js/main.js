/**
 * Mariangula · main.js
 * Boot, cinemáticas de apertura, misión del Acto I, minijuego del trompo,
 * pánico de las 8 y cierre del acto. Three.js r128.
 */
(function () {
  'use strict';

  const T = THREE;
  const sceneRoot = document.getElementById('scene-root');
  const fadeEl = document.getElementById('mg-fade');
  const barsEl = document.getElementById('mg-cine-bars');
  const captionEl = document.getElementById('mg-cine-caption');
  const captionSpeaker = document.getElementById('mg-cine-speaker');
  const captionText = document.getElementById('mg-cine-text');
  const skipBtn = document.getElementById('mg-cine-skip');

  const IS_MOBILE = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || Math.min(window.innerWidth, window.innerHeight) < 620;
  const QUALITY_PARAM = new URLSearchParams(window.location.search).get('quality');
  const FORCE_LOW = QUALITY_PARAM === 'low';
  const FORCE_HIGH = QUALITY_PARAM === 'high';
  const WEAK_DEVICE = !FORCE_HIGH && (
    (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4) ||
    (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4)
  );
  const LOW_POWER = !FORCE_HIGH && (IS_MOBILE || FORCE_LOW || WEAK_DEVICE);
  
  

  // La primera cinemática ya trae su propio audio y no lleva subtítulos.

  // Las voces grabadas se generan aparte (tools/generate_voices_elevenlabs.js).
  // Si el manifiesto no está, el juego sigue funcionando sin voz.
  const VOICE_LINES = (window.MARIANGULA_VOICE_DATA && window.MARIANGULA_VOICE_DATA.lines) || {};

  function voiceFile(id) {
    const line = VOICE_LINES[id];
    return line && line.file ? line.file : '';
  }

  function voiceDuration(id) {
    const line = VOICE_LINES[id];
    return line ? Math.max(0, Number(line.duration) || 0) : 0;
  }

  function voiceGain(id) {
    const line = VOICE_LINES[id];
    return line && line.gain ? Math.max(0.2, Number(line.gain)) : 1;
  }

  function voiceGainForFile(file) {
    if (!file) return 1;
    const ids = Object.keys(VOICE_LINES);
    for (let i = 0; i < ids.length; i++) {
      if (VOICE_LINES[ids[i]] && VOICE_LINES[ids[i]].file === file) {
        return voiceGain(ids[i]);
      }
    }
    return 1;
  }

  function dialogueVoice(id, speaker, text) {
    const line = VOICE_LINES[id];
    return {
      speaker: speaker,
      text: text,
      voice: line && line.file ? line.file : '',
      gain: voiceGain(id),
      duration: line ? Math.max(1.4, voiceDuration(id) + 1.0) : 0
    };
  }

  let scene, camera, renderer, clock, world, player, UI;
  let audio = window.MariangulaAudio || null;
  let uiMuted = false;
  let topGame = null;
  let cutscene = null;
  let currentPrompt = null;
  let currentCaption = null;
  let lastCompassAngle = -999;
  let compassVisible = false;
  let lastTime = 0;
  let startShown = false;
  let savedProgress = false;
  let cineFill = null;
  // Rutas de los videos que produce el usuario. Se leen de cinematics.json.
  let cinematicManifest = { plaza: '', panico: '', acto2: '' };
  let pixelRatioCurrent = 0;
  let pixelRatioMax = 1;
  let pixelRatioMin = 0.7;
  let shadowsDisabled = false;
  let perfStart = 0;
  let perfFrames = 0;
  let perfLowWindows = 0;

  const state = {
    phase: 'boot',
    storyStarted: false,
    busy: false,
    introCamera: null,
    introDone: false,
    titleDone: false,
    missionReady: false,
    ending: false,
    elapsed: 0,
    renderReady: false,
    renderPaused: true,
    topGame: null
  };

  const mission = {
    active: false,
    stage: 'idle',
    coins: 4,
    topRounds: 0,
    topWins: 0,
    clock: '5:40 p. m.'
  };

  // ---------------------------------------------------------------------------
  // Arranque
  // ---------------------------------------------------------------------------
  function boot() {
    try {
      setupRenderer();
    } catch (error) {
      showFatal('No pudimos abrir el valle. Tu navegador necesita WebGL para jugar.', error);
      return;
    }

    UI = window.MariangulaUI;
    if (!UI) {
      showFatal('Falta el módulo de interfaz del juego.', null);
      return;
    }

    UI.init();
    loadCinematicManifest();
    const bootEl = document.getElementById('mg-boot');
    if (bootEl) bootEl.style.display = 'none';

    UI.setChapter('ACTO I · LA VENTA Y LA DESOBEDIENCIA');
    UI.setMuted(false);
    UI.onMuteToggle((muted) => {
      uiMuted = !!muted;
      if (audio) audio.setMuted(uiMuted);
    });

    if (audio) audio.setMuted(uiMuted);
    bindGlobalInput();
    UI.showLoading();
    UI.setLoading(2, 'Abriendo la puerta de la cocina');

    startAssetLoad();
    animate();
  }

  function setupRenderer() {
    scene = new T.Scene();
    scene.background = new T.Color(0x0b0810);

    // Relleno suave exclusivo de las cinemáticas dentro del motor.
    cineFill = new T.PointLight(0xffd1ad, 0, 8, 2.0);
    cineFill.castShadow = false;
    scene.add(cineFill);

    camera = new T.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.08, 520);
    camera.position.set(0, 2.4, 34);
    camera.lookAt(0, 1.3, 10);

    renderer = new T.WebGLRenderer({
      antialias: !LOW_POWER,
      powerPreference: 'high-performance',
      alpha: false,
      stencil: false,
      depth: true
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    pixelRatioMax = Math.min(window.devicePixelRatio || 1, LOW_POWER ? 1.0 : 1.5);
    pixelRatioMin = LOW_POWER ? 0.68 : 0.82;
    // En equipos ajustados arrancamos un poco más abajo para no tener que bajar
    // la resolución en pleno juego (ese cambio brusco se ve como un parpadeo).
    pixelRatioCurrent = LOW_POWER ? Math.min(pixelRatioMax, 0.85) : pixelRatioMax;
    renderer.setPixelRatio(pixelRatioCurrent);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.97;
    // En móvil/fluido no pagamos una pasada completa de sombras: usamos contacto y luz.
    renderer.shadowMap.enabled = !LOW_POWER;
    shadowsDisabled = LOW_POWER;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.setClearColor(0x0b0810, 1);
    renderer.domElement.style.visibility = 'hidden';
    sceneRoot.appendChild(renderer.domElement);

    clock = new T.Clock();
    window.addEventListener('resize', onResize);
  }

  async function startAssetLoad() {
    let playerProgress = 0;
    let worldProgress = 0;
    let loadMessage = 'Encendiendo el fogón';
    let shownPct = 0;
    let lastPush = 0;

    const worldPromise = window.MariangulaWorld.build(scene, {
      quality: LOW_POWER ? 'low' : 'high',
      onProgress: function (p, label) {
        worldProgress = Math.max(worldProgress, Math.min(1, p || 0));
        if (label) loadMessage = label;
        pushProgress();
      }
    });

    const playerPromise = new Promise((resolve, reject) => {
      const loader = new T.GLTFLoader();
      loader.load(
        'assets/models/mariangula_player_opt.glb',
        resolve,
        (xhr) => {
          if (xhr && xhr.total) playerProgress = Math.min(1, xhr.loaded / xhr.total);
          else if (xhr && xhr.loaded) playerProgress = Math.min(0.92, xhr.loaded / 3300000);
          pushProgress();
        },
        reject
      );
    });

    function pushProgress() {
      // No actualizar la UI en cada evento: el hilo principal está construyendo
      // el valle y el progreso puede verse a tirones.
      const now = (window.performance && performance.now) ? performance.now() : Date.now();
      if (now - lastPush < 120) return;
      lastPush = now;
      const weighted = worldProgress * 0.64 + playerProgress * 0.36;
      const pct = Math.max(shownPct, Math.round(8 + weighted * 88));
      shownPct = pct;
      UI.setLoading(pct, loadMessage);
    }

    try {
      const results = await Promise.all([worldPromise, playerPromise]);
      world = results[0];
      const gltf = results[1];

      player = window.MariangulaPlayer.create(scene, gltf, {
        world: world,
        camera: camera,
        domElement: renderer.domElement,
        ui: UI,
        x: world.start.x,
        z: world.start.z,
        yaw: world.start.yaw,
        camYaw: 0.06
      });
      player.setCameraPitch(0.16);
      player.setCameraDistance(4.6);
      player.setEnabled(false);
      player.onFootstep = function (surface) {
        if (!audio) return;
        audio.sfx(surface === 'stone' ? 'footstep_stone' : 'footstep_dirt', {
          volume: player.isRunning ? 0.55 : 0.4,
          pan: (Math.random() - 0.5) * 0.15
        });
      };

      // posición de encuadre inicial, mirando hacia el valle
      player.teleport(world.start.x, world.start.z, world.start.yaw);
      player.setCameraYaw(0.06);
      state.renderReady = true;

      // Precalienta shaders y texturas con el canvas oculto. Evita el tirón del
      // primer frame cuando la cámara entra al valle.
      try {
        camera.updateMatrixWorld();
        renderer.compile(scene, camera);
        renderer.render(scene, camera);
      } catch (error) {
        // El primer frame normal volverá a intentarlo.
      }

      UI.setLoading(100, 'El valle está listo');
      window.setTimeout(() => {
        UI.hideLoading();
        window.setTimeout(showOpeningScreen, 520);
      }, 240);
    } catch (error) {
      console.error(error);
      showFatal('No se pudieron cargar los modelos del Acto I. Revisa que los archivos estén completos y vuelve a intentarlo.', error);
    }
  }

  function showOpeningScreen() {
    if (startShown) return;
    startShown = true;
    state.phase = 'start';
    setSceneActive(false);
    UI.setChapter('ACTO I · LA VENTA Y LA DESOBEDIENCIA');
    UI.showStart({
      title: 'Mariangula',
      subtitle: 'La Pesadilla',
      chapter: 'ACTO I · LA VENTA Y LA DESOBEDIENCIA',
      poster: new URL('assets/cinematics/poster_cocina.jpg', document.baseURI).href,
      onStart: beginStory
    });
  }

  // ---------------------------------------------------------------------------
  // Cinemáticas de apertura
  // ---------------------------------------------------------------------------
  function beginStory() {
    if (state.storyStarted) return;
    state.storyStarted = true;
    setSceneActive(false);
    UI.hideStart();
    if (audio) {
      audio.init();
      audio.resume();
      audio.setMuted(uiMuted);
    }
    // Se llama dentro del gesto del usuario para habilitar el audio del video.
    // Sin títulos ni subtítulos: la escena habla por sí sola.
    UI.showCinematic({
      src: LOW_POWER ? 'assets/cinematics/acto1_cocina_mobile.mp4' : 'assets/cinematics/acto1_cocina.mp4',
      poster: 'assets/cinematics/poster_cocina.jpg',
      skippable: true,
      onEnd: showMariangulaSplash
    });
  }

  function showMariangulaSplash() {
    UI.showCharacterSplash({
      image: 'assets/cinematics/splash_mariangula.jpg',
      kicker: 'ACTO I',
      title: 'Mariangula',
      subtitle: 'La Pesadilla',
      duration: 3000,
      onDone: startGameplay
    });
  }

  function startGameplay() {
    if (state.phase === 'game' || state.phase === 'intro') return;
    state.phase = 'intro';
    state.storyStarted = true;
    UI.hideHUD();
    player.teleport(world.start.x, world.start.z, world.start.yaw);
    player.setCameraYaw(0.06);
    player.setCameraPitch(0.16);
    player.setCameraDistance(4.6);
    player.setEnabled(false);
    UI.setCoins(mission.coins);
    UI.setClock(mission.clock);

    UI.fadeToBlack(620, function () {
      state.introDone = false;
      state.titleDone = true;
      setSceneActive(true);
      beginIntroCamera();
      if (audio) {
        audio.startAmbience('dusk');
        audio.setAmbienceIntensity(0.75);
        audio.startMusic('village');
      }
      UI.fadeFromBlack(1400);
      window.setTimeout(preloadStoryVoices, 700);
    });
  }

  function beginIntroCamera() {
    const p = player.pos;
    const c = Math.cos(0.16);
    const normalPos = new T.Vector3(
      p.x + Math.sin(0.06) * c * 4.6,
      1.32 + Math.sin(0.16) * 4.6,
      p.z + Math.cos(0.06) * c * 4.6
    );
    state.introCamera = {
      active: true,
      t: 0,
      duration: 4.7,
      fromPos: new T.Vector3(p.x + 0.55, 2.68, p.z + 5.05),
      fromLook: new T.Vector3(p.x - 0.2, 1.48, p.z - 9.5),
      toPos: normalPos,
      toLook: new T.Vector3(p.x, 1.33, p.z),
      pos: new T.Vector3(),
      look: new T.Vector3()
    };
  }

  function updateIntroCamera(dt) {
    const cam = state.introCamera;
    if (!cam || !cam.active) return;
    cam.t += dt;
    const raw = Math.min(1, cam.t / cam.duration);
    const e = raw * raw * (3 - 2 * raw);
    cam.pos.lerpVectors(cam.fromPos, cam.toPos, e);
    cam.look.lerpVectors(cam.fromLook, cam.toLook, e);
    player.setCameraOverride(cam.pos, cam.look);
    camera.position.copy(cam.pos);
    camera.lookAt(cam.look);
    if (raw >= 1) {
      cam.active = false;
      player.clearCameraOverride();
      state.introDone = true;
      maybeStartMission();
    }
  }

  function maybeStartMission() {
    if (state.phase !== 'intro' || !state.introDone || !state.titleDone || state.missionReady) return;
    state.missionReady = true;
    state.phase = 'game';
    mission.active = true;
    player.setEnabled(true);
    UI.showHUD();
    UI.setCoins(mission.coins);
    UI.setClock(mission.clock);
    UI.setProgress(0.14);
    UI.fadeFromBlack(300);
    setStage('toPlaza');
    UI.toast('Sigue el sendero hasta la plazoleta.', 'info');
    if (!IS_MOBILE) {
      window.setTimeout(function () {
        if (state.phase === 'game' && !state.busy && mission.stage === 'toPlaza') {
          UI.toast('WASD o flechas para caminar · Shift para correr · E para interactuar', 'info');
        }
      }, 3600);
    }
  }

  // ---------------------------------------------------------------------------
  // Misión y prompts
  // ---------------------------------------------------------------------------
  function setStage(stage) {
    mission.stage = stage;
    clearPrompt();
    let title = '';
    let hint = '';
    let progress = 0.14;
    if (stage === 'toPlaza') {
      title = 'La encomienda';
      hint = 'Llega a la plazoleta y compra la tripa mishqui.';
      progress = 0.2;
    } else if (stage === 'top') {
      title = 'Solo un jueguito';
      hint = 'Juega al trompo con los muchachos de la plaza.';
      progress = 0.45;
    } else if (stage === 'candy') {
      title = 'Dulces de la tarde';
      hint = 'Compra en el carrito de Doña Rosa. Quedan 2 sucres.';
      progress = 0.68;
    } else if (stage === 'exit') {
      title = 'Sin un solo sucre';
      hint = 'Corre al camino del cementerio, al sur de la plaza.';
      progress = 0.9;
    }
    UI.setObjective(title, hint);
    UI.setProgress(progress);
  }

  function setPrompt(id, label, handler) {
    if (currentPrompt && currentPrompt.id === id) {
      currentPrompt.handler = handler;
      return;
    }
    currentPrompt = { id: id, label: label, handler: handler };
    UI.showPrompt(label, IS_MOBILE ? 'TOCA' : 'E');
  }

  function clearPrompt() {
    if (!currentPrompt) return;
    currentPrompt = null;
    UI.hidePrompt();
  }

  function doAction() {
    if (!currentPrompt || state.busy || !mission.active) return;
    const handler = currentPrompt.handler;
    if (typeof handler === 'function') handler();
  }

  function dist2D(x, z, spot) {
    const dx = x - spot.x;
    const dz = z - spot.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  function facePoint(x, z) {
    if (!player) return;
    const yaw = Math.atan2(x - player.pos.x, z - player.pos.z);
    player.yaw = yaw;
    player.targetYaw = yaw;
    if (player.model) player.model.rotation.y = yaw;
  }

  function updateMission() {
    if (!mission.active || state.busy || state.phase !== 'game' || !player.enabled) {
      if (!state.busy && mission.active) hideCompass();
      return;
    }

    const p = player.pos;
    let target = null;

    if (mission.stage === 'toPlaza') {
      target = world.trigger.plaza;
      if (dist2D(p.x, p.z, world.trigger.plaza) <= world.trigger.plaza.r) {
        beginKidsCutscene();
        return;
      }
      clearPrompt();
    } else if (mission.stage === 'top') {
      target = world.spots.kids;
      if (dist2D(p.x, p.z, world.spots.kids) <= world.spots.kids.r) {
        setPrompt('top', 'Jugar al trompo', startTopGame);
      } else {
        clearPrompt();
      }
    } else if (mission.stage === 'candy') {
      target = world.spots.candy;
      if (dist2D(p.x, p.z, world.spots.candy) <= world.spots.candy.r) {
        setPrompt('candy', 'Comprar dulces · 2 sucres', startCandyCutscene);
      } else {
        clearPrompt();
      }
    } else if (mission.stage === 'exit') {
      target = world.spots.exit;
      if (dist2D(p.x, p.z, world.spots.exit) <= 3.9) {
        clearPrompt();
        triggerActEnding();
        return;
      }
      clearPrompt();
    }

    if (!currentPrompt && mission.stage !== 'exit' && dist2D(p.x, p.z, world.spots.car) <= world.spots.car.r) {
      setPrompt('car', 'Mirar el viejo carro', inspectCar);
    } else if (currentPrompt && currentPrompt.id === 'car' && mission.stage !== 'exit' && dist2D(p.x, p.z, world.spots.car) > world.spots.car.r + 0.6) {
      clearPrompt();
    }

    if (target) {
      updateCompass(target.x, target.z);
    } else {
      hideCompass();
    }
  }

  function updateCompass(x, z) {
    if (!UI) return;
    const dx = x - player.pos.x;
    const dz = z - player.pos.z;
    const bearing = Math.atan2(dx, dz);
    const cameraYaw = player.getCameraYaw();
    const forward = cameraYaw + Math.PI;
    let rel = forward - bearing;
    while (rel < 0) rel += Math.PI * 2;
    while (rel >= Math.PI * 2) rel -= Math.PI * 2;
    const angle = rel * 180 / Math.PI;
    if (Math.abs(angle - lastCompassAngle) > 1.5 || !compassVisible) {
      UI.setCompass(angle, true);
      lastCompassAngle = angle;
      compassVisible = true;
    }
  }

  function hideCompass() {
    if (!compassVisible) return;
    UI.setCompass(0, false);
    compassVisible = false;
    lastCompassAngle = -999;
  }

  function inspectCar() {
    if (state.busy) return;
    state.busy = true;
    player.setEnabled(false);
    clearPrompt();
    if (audio) audio.sfx('cloth', { volume: 0.45 });
    UI.showDialogue([
      dialogueVoice(
        'mariangula_car_01',
        'Mariangula',
        'Dicen que el abuelo cruzaba el valle en este azul, antes de que la gasolina fuera un lujo.'
      ),
      dialogueVoice(
        'mariangula_car_02',
        'Mariangula',
        'Ahora solo quedan las flores que le deja la lluvia... y el polvo del camino.'
      )
    ], function () {
      state.busy = false;
      player.setEnabled(true);
      UI.showHUD();
      if (audio) audio.sfx('click', { volume: 0.35 });
    });
  }

  // ---------------------------------------------------------------------------
  // Cinemática del juego: los muchachos y el trompo
  // ---------------------------------------------------------------------------
  function beginKidsCutscene() {
    if (state.busy) return;
    state.busy = true;
    player.setEnabled(false);
    clearPrompt();
    UI.hideHUD();
    hideCompass();
    mission.stage = 'cutscene-kids';
    setSceneActive(false);

    UI.fadeToBlack(240, function () {
      const src = cinematicManifest.plaza;
      if (src) {
        UI.showCinematic({
          src: src,
          skippable: true,
          onEnd: finishPlazaCinematic
        });
        UI.fadeFromBlack(300);
      } else {
        // Sin video todavía: el juego sigue con la acción, sin cinemática 3D.
        console.warn('Cinemática de la plaza pendiente. Configurala en assets/cinematics/cinematics.json.');
        finishPlazaCinematic();
      }
    });
  }

  function finishPlazaCinematic() {
    setSceneActive(true);
    state.busy = false;
    player.clearCameraOverride();
    player.setEnabled(true);
    world.setKidsPlaying(true);
    mission.topRounds = 0;
    mission.topWins = 0;
    mission.clock = '6:10 p. m.';
    UI.setClock(mission.clock);
    world.setMood(Math.max(world.mood, 0.12));
    facePoint(world.spots.kids.x, world.spots.kids.z);
    player.setCameraYaw(0.28);
    player.setCameraPitch(0.14);
    player.setCameraDistance(4.6);
    setStage('top');
    UI.showHUD();
    UI.setCoins(mission.coins);
    if (audio) {
      audio.startAmbience('plaza');
      audio.startMusic('village');
    }
    UI.toast('Los muchachos te esperan junto a la fuente.', 'info');
    UI.fadeFromBlack(480);
  }

  function buildKidsCutscene() {
    const pp = player.pos.clone();
    const kids = world.kidsCenter;
    const kidLook = new T.Vector3(kids.x, 0.75, kids.z);
    const events = [
      {
        t: 0.2,
        fn: function () {
          world.setKidsPlaying(true);
          world.spinTop(1.1);
          if (audio) {
            audio.sfx('kids_laugh', { volume: 0.36, pan: -0.25 });
            audio.sfx('top_spin', { volume: 0.35 });
          }
        }
      },
      {
        t: 4.4,
        fn: function () {
          if (audio) audio.sfx('kids_laugh', { volume: 0.3, pan: 0.1 });
        }
      },
      {
        t: 6.2,
        fn: function () {
          facePoint(kids.x, kids.z);
        }
      },
      {
        t: 13.2,
        fn: function () {
          UI.setClock('6:10 p. m.');
          mission.clock = '6:10 p. m.';
          world.setMood(0.12);
          if (audio) audio.sfx('wind_gust', { volume: 0.25 });
        }
      }
    ];
    return {
      duration: 18.2,
      events: events,
      captions: [
        {
          t0: 1.0, t1: 4.0, speaker: 'Niño',
          text: '¡Mi trompo da más vueltas que el tuyo!',
          voice: voiceFile('nino_trompo_01')
        },
        {
          t0: 4.3, t1: 8.0, speaker: 'Niña',
          text: '¡Mariangula! ¿Juegas? Un sucre por ronda.',
          voice: voiceFile('nina_juegas_01')
        },
        {
          t0: 8.3, t1: 12.9, speaker: 'Mariangula',
          text: 'Solo un jueguito... alcanzo a comprar la tripa después.',
          voice: voiceFile('mariangula_jueguito_01')
        },
        {
          t0: 13.2, t1: 18.0, speaker: 'Narración',
          text: 'El sol bajaba. Los sucres empezaban a pesar menos.',
          voice: voiceFile('narracion_sol_bajaba_01')
        }
      ],
      shots: [
        makeShot(0, 4.4,
          new T.Vector3(-7.3, 2.45, 0.2), new T.Vector3(-7.7, 1.70, 2.0),
          new T.Vector3(-7.1, 1.0, 5.4), new T.Vector3(-7.1, 0.85, 5.0)),
        makeShot(4.4, 8.4,
          new T.Vector3(-7.35, 0.88, 8.1), new T.Vector3(-7.25, 0.64, 6.7),
          new T.Vector3(-7.15, 0.28, 4.8), new T.Vector3(-7.1, 0.22, 4.6)),
        makeShot(8.4, 11.5,
          new T.Vector3(-5.3, 1.62, 9.3), new T.Vector3(-4.7, 1.54, 9.8),
          new T.Vector3(pp.x, 1.22, pp.z), new T.Vector3(pp.x, 1.16, pp.z)),
        makeShot(11.5, 18.2,
          new T.Vector3(1.4, 3.5, 16.6), new T.Vector3(0.2, 3.1, 14.9),
          new T.Vector3(-3.6, 1.0, 5.3), new T.Vector3(-5.2, 0.9, 4.8))
      ],
      onEnd: function () {
        world.setKidsPlaying(true);
        mission.topRounds = 0;
        mission.topWins = 0;
        mission.clock = '6:10 p. m.';
        UI.setClock(mission.clock);
        world.setMood(Math.max(world.mood, 0.12));
        facePoint(world.spots.kids.x, world.spots.kids.z);
        player.setCameraYaw(0.28);
        player.setCameraPitch(0.14);
        player.setCameraDistance(4.6);
        setStage('top');
        UI.showHUD();
        UI.setCoins(mission.coins);
        if (audio) {
          audio.startAmbience('plaza');
          audio.startMusic('village');
        }
        UI.toast('Los muchachos te esperan junto a la fuente.', 'info');
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Minijuego del trompo
  // ---------------------------------------------------------------------------
  function ensureTopGameDom() {
    if (topGame) return topGame;
    const root = document.getElementById('mg-topgame');
    const meter = document.getElementById('mg-topgame-meter');
    const needle = document.getElementById('mg-topgame-needle');
    const result = document.getElementById('mg-topgame-result');
    const round = document.getElementById('mg-topgame-round');
    const hint = document.getElementById('mg-topgame-hint');
    const title = document.getElementById('mg-topgame-title');
    if (!root || !meter || !needle) return null;
    topGame = {
      root: root,
      meter: meter,
      needle: needle,
      result: result,
      round: round,
      hint: hint,
      title: title,
      active: false,
      resolving: false,
      roundActive: false,
      t: 0,
      val: 50,
      timeout: 0
    };
    const resolve = function () { resolveTopRound(); };
    meter.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      e.stopPropagation();
      resolve();
    });
    meter.addEventListener('click', function (e) {
      e.preventDefault();
      resolve();
    });
    return topGame;
  }

  function startTopGame() {
    if (state.busy || mission.stage !== 'top') return;
    const tg = ensureTopGameDom();
    if (!tg) return;
    state.busy = true;
    player.setEnabled(false);
    clearPrompt();
    UI.hideHUD();
    hideCompass();

    const k = world.kidsCenter;
    const camPos = new T.Vector3(k.x + 2.7, 1.55, k.z + 3.35);
    const camLook = new T.Vector3(k.x, 0.48, k.z);
    player.setCameraOverride(camPos, camLook);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    mission.topRounds = 0;
    mission.topWins = 0;
    tg.active = true;
    tg.resolving = false;
    tg.roundActive = false;
    tg.t = 0;
    tg.val = 50;
    tg.root.classList.add('is-on');
    tg.root.setAttribute('aria-hidden', 'false');
    tg.result.textContent = '';
    if (audio) audio.sfx('kids_laugh', { volume: 0.3, pan: -0.3 });
    startTopRound();
    if (tg.meter && tg.meter.focus) {
      window.setTimeout(function () { try { tg.meter.focus(); } catch (e) {} }, 80);
    }
  }

  function startTopRound() {
    const tg = topGame;
    if (!tg || !tg.active) return;
    if (mission.topRounds >= 2) {
      finishTopGame();
      return;
    }
    mission.topRounds += 1;
    mission.coins = Math.max(0, mission.coins - 1);
    UI.setCoins(mission.coins);
    if (audio) {
      audio.sfx('coin_spend', { volume: 0.55 });
      audio.sfx('top_spin', { volume: 0.4 });
    }
    tg.t = 0;
    tg.startMs = (window.performance && performance.now) ? performance.now() : Date.now();
    tg.resolving = false;
    tg.roundActive = true;
    tg.val = 50;
    tg.needle.style.left = '50%';
    tg.result.textContent = '';
    tg.round.textContent = 'Ronda ' + mission.topRounds + ' de 2 · ' + mission.coins + ' sucres en el delantal';
    tg.hint.textContent = 'Toca la barra cuando la aguja cruce la zona dorada.';
    tg.title.textContent = 'El juego del trompo';
    world.setKidsPlaying(true);
    world.spinTop(0.9);
    if (tg.timeout) window.clearTimeout(tg.timeout);
    tg.timeout = window.setTimeout(function () {
      if (topGame && topGame.active && topGame.roundActive && !topGame.resolving) {
        resolveTopRound(true);
      }
    }, 6500);
  }

  function updateTopGame(dt) {
    const tg = topGame;
    if (!tg || !tg.active || !tg.roundActive || tg.resolving) return;
    const now = (window.performance && performance.now) ? performance.now() : Date.now();
    tg.t = (now - tg.startMs) / 1000;
    const v = 50 + 47 * Math.sin(tg.t * 4.15);
    tg.val = Math.max(3, Math.min(97, v));
    tg.needle.style.left = tg.val.toFixed(2) + '%';
    tg.meter.setAttribute('aria-valuenow', String(Math.round(tg.val)));
  }

  function resolveTopRound(auto) {
    const tg = topGame;
    if (!tg || !tg.active || !tg.roundActive || tg.resolving) return;
    tg.resolving = true;
    tg.roundActive = false;
    if (tg.timeout) {
      window.clearTimeout(tg.timeout);
      tg.timeout = 0;
    }
    const success = !auto && tg.val >= 43 && tg.val <= 57;
    if (success) {
      mission.topWins += 1;
      tg.result.textContent = '¡Buena tirada! El trompo sigue de pie.';
      if (audio) audio.sfx('top_win', { volume: 0.6 });
      world.spinTop(2.2);
    } else {
      tg.result.textContent = auto ? 'La aguja se detuvo sola. El trompo rodó por el empedrado.' : 'El trompo se cayó. Los muchachos se ríen sin maldad.';
      if (audio) audio.sfx('top_lose', { volume: 0.5 });
      world.spinTop(0.35);
    }
    tg.hint.textContent = success ? 'Los muchachos aplauden.' : 'Otra ronda, otro sucre.';
    world.setKidsPlaying(true);
    window.setTimeout(function () {
      if (!topGame || !topGame.active) return;
      if (mission.topRounds < 2) {
        startTopRound();
      } else {
        finishTopGame();
      }
    }, 1650);
  }

  function finishTopGame() {
    const tg = topGame;
    if (!tg || !tg.active) return;
    tg.active = false;
    tg.roundActive = false;
    tg.resolving = true;
    if (tg.timeout) { window.clearTimeout(tg.timeout); tg.timeout = 0; }
    tg.root.classList.remove('is-on');
    tg.root.setAttribute('aria-hidden', 'true');
    mission.coins = 2;
    UI.setCoins(mission.coins);
    UI.fadeToBlack(200, function () {
      state.busy = false;
      player.clearCameraOverride();
      player.setEnabled(true);
      UI.showHUD();
      mission.clock = '7:10 p. m.';
      UI.setClock(mission.clock);
      world.setMood(0.27);
      if (audio) {
        audio.startAmbience('plaza');
        audio.startMusic('village');
        audio.sfx('coin', { volume: 0.35 });
      }
      facePoint(world.spots.candy.x, world.spots.candy.z);
      setStage('candy');
      UI.fadeFromBlack(420);
      UI.toast('Solo quedan dos sucres. El carrito de dulces huele a panela.', 'info');
    });
  }

  // ---------------------------------------------------------------------------
  // La tarde se vuelve noche: dulces, campanas y pánico
  // ---------------------------------------------------------------------------
  function startCandyCutscene() {
    if (state.busy || mission.stage !== 'candy') return;
    state.busy = true;
    player.setEnabled(false);
    clearPrompt();
    UI.hideHUD();
    hideCompass();
    mission.stage = 'cutscene-candy';
    facePoint(world.spots.candy.x, world.spots.candy.z);
    setSceneActive(false);

    UI.fadeToBlack(460, function () {
      const src = cinematicManifest.panico;
      if (src) {
        UI.showCinematic({
          src: src,
          skippable: true,
          onEnd: function () { finishPanicCinematic(true); }
        });
        UI.fadeFromBlack(300);
      } else {
        // Sin video todavía: el juego sigue con la acción, sin cinemática 3D.
        console.warn('Cinemática del pánico pendiente. Configurala en assets/cinematics/cinematics.json.');
        finishPanicCinematic(false);
      }
    });
  }

  function finishPanicCinematic(hadVideo) {
    setSceneActive(true);
    state.busy = false;
    player.clearCameraOverride();
    player.setEnabled(true);
    mission.coins = 0;
    mission.clock = '8:00 p. m.';
    UI.showHUD();
    UI.setCoins(0);
    UI.setClock('8:00 p. m.');
    world.setMood(1, false);
    world.setBeacon(true);
    world.setKidsPlaying(false);
    world.stopTops();
    setStage('exit');
    if (audio) {
      // Si el video ya trae la campana, no la duplicamos.
      if (!hadVideo) audio.sfx('bell_8pm', { volume: 0.9 });
      audio.startAmbience('panic');
      audio.startMusic('tension');
    }
    localStorageSet('mariangula.acto1.panic', '1');
    UI.toast('El camino al cementerio está al sur, más allá de la plaza.', 'warning');
    UI.fadeFromBlack(480);
  }

  function buildCandyPanicCutscene() {
    const pp = player.pos.clone();
    const yaw = player.yaw;
    const fwd = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const cart = world.candyCenter;
    const stage = new T.Vector3(4.0, 0, 2.0);

    function aroundPlayer(front, side, height) {
      return new T.Vector3(
        pp.x + fwd.x * front + right.x * side,
        height,
        pp.z + fwd.z * front + right.z * side
      );
    }

    const events = [
      {
        t: 0.35,
        fn: function () {
          mission.coins = 0;
          UI.setCoins(0);
          mission.clock = '7:45 p. m.';
          UI.setClock(mission.clock);
          world.setMood(0.35);
          if (audio) {
            audio.sfx('coin_spend', { volume: 0.7 });
            audio.sfx('paper', { volume: 0.45 });
          }
        }
      },
      {
        t: 8.9,
        fn: function () {
          mission.clock = '7:55 p. m.';
          UI.setClock(mission.clock);
          world.setMood(0.62);
          if (audio) audio.sfx('wind_gust', { volume: 0.6 });
          UI.flashVignette('#6f778f', 0.28);
        }
      },
      {
        t: 9.6,
        fn: function () {
          // El sol cae mientras la narración lo describe.
          world.setMood(1);
          UI.flashVignette('#2c3148', 0.45);
        }
      },
      {
        t: 14.3,
        fn: function () {
          // La cámara corta a un rincón limpio de la plaza, lejos del carro y el letrero.
          player.teleport(stage.x, stage.z, 0);
          player.setCameraYaw(0);
        }
      },
      {
        t: 14.4,
        fn: function () {
          mission.clock = '8:00 p. m.';
          UI.setClock(mission.clock);
          world.setMood(1);
          if (audio) {
            audio.sfx('bell_8pm', { volume: 0.9 });
          }
          UI.flashVignette('#2c3148', 0.45);
        }
      },
      {
        t: 14.8,
        fn: function () {
          if (audio) {
            audio.startAmbience('panic');
            audio.startMusic('tension');
            audio.sfx('heartbeat', { volume: 0.5 });
          }
        }
      },
      {
        t: 23.4,
        fn: function () {
          if (audio) audio.sfx('gasp', { volume: 0.55 });
          UI.flashVignette('#6e2d28', 0.35);
        }
      },
      {
        t: 32.4,
        fn: function () {
          world.setKidsPlaying(false);
          world.stopTops();
          if (audio) audio.sfx('wind_gust', { volume: 0.7 });
        }
      }
    ];

    return {
      duration: 33.4,
      shake: { t0: 14.6, t1: 33.0, amp: 0.018 },
      events: events,
      captions: [
        {
          t0: 0.8, t1: 6.1, speaker: 'Doña Rosa',
          text: 'Dos sucres, mi niña. Panela y cayambre para endulzar la tarde.',
          voice: voiceFile('rosa_dos_reales_01')
        },
        {
          t0: 6.3, t1: 8.8, speaker: 'Mariangula',
          text: 'Gracias, doña Rosa.',
          voice: voiceFile('mariangula_gracias_01')
        },
        {
          t0: 9.0, t1: 14.0, speaker: 'Narración',
          text: 'El sol se hundió de golpe. La plaza se quedó sin sombra.',
          voice: voiceFile('narracion_sol_hundio_01')
        },
        {
          t0: 14.4, t1: 19.1, speaker: 'Narración',
          text: 'Las ocho campanadas cayeron como piedras sobre el empedrado.',
          voice: voiceFile('narracion_campanadas_01')
        },
        {
          t0: 19.5, t1: 23.3, speaker: 'Mariangula',
          text: '¿Mis sucres...? ¿Dónde están mis sucres?',
          voice: voiceFile('mariangula_monedas_01')
        },
        {
          t0: 23.7, t1: 26.9, speaker: 'Mariangula',
          text: '¡No, no, no! ¡Me lo gasté todo!',
          voice: voiceFile('mariangula_gaste_01')
        },
        {
          t0: 27.3, t1: 32.9, speaker: 'Mariangula',
          text: '¡Mi mamá me va a quemar las manos si llego sin la tripa! ¡Dios mío, ayúdame!',
          voice: voiceFile('mariangula_mama_01')
        }
      ],
      shots: [
        makeShot(0, 6.2,
          new T.Vector3(cart.x - 2.6, 1.56, cart.z + 2.1), new T.Vector3(cart.x - 1.7, 1.42, cart.z + 1.0),
          new T.Vector3(cart.x, 1.05, cart.z), new T.Vector3(cart.x, 1.18, cart.z + 0.15)),
        makeShot(6.2, 9.0,
          new T.Vector3(3.2, 1.55, 5.2), new T.Vector3(4.0, 1.46, 5.6),
          new T.Vector3(7.6, 1.12, 5.0), new T.Vector3(7.8, 1.08, 5.1)),
        makeShot(9.0, 14.4,
          new T.Vector3(-1.5, 4.9, -11.5), new T.Vector3(-2.8, 4.3, -8.2),
          new T.Vector3(0.8, 1.3, 7.0), new T.Vector3(0.4, 1.1, 10.0)),
        makeShot(14.4, 19.5,
          new T.Vector3(stage.x + 0.35, 1.44, stage.z + 2.0), new T.Vector3(stage.x + 0.26, 1.4, stage.z + 1.75),
          new T.Vector3(stage.x, 1.36, stage.z), new T.Vector3(stage.x, 1.33, stage.z)),
        makeShot(19.5, 27.3,
          new T.Vector3(stage.x + 1.4, 1.4, stage.z + 1.4), new T.Vector3(stage.x + 1.18, 1.35, stage.z + 1.18),
          new T.Vector3(stage.x, 1.32, stage.z), new T.Vector3(stage.x, 1.29, stage.z)),
        makeShot(27.3, 33.4,
          new T.Vector3(2.5, 3.9, 12.0), new T.Vector3(1.0, 3.2, 10.0),
          new T.Vector3(-2.0, 0.9, -4.0), new T.Vector3(-1.2, 0.75, -8.5))
      ],
      onEnd: function () {
        const bellPlayed = mission.clock === '8:00 p. m.';
        mission.coins = 0;
        mission.clock = '8:00 p. m.';
        UI.showHUD();
        UI.setCoins(0);
        UI.setClock('8:00 p. m.');
        world.setMood(1, false);
        world.setBeacon(true);
        world.setKidsPlaying(false);
        world.stopTops();
        setStage('exit');
        if (audio) {
          if (!bellPlayed) audio.sfx('bell_8pm', { volume: 0.9 });
          audio.startAmbience('panic');
          audio.startMusic('tension');
        }
        localStorageSet('mariangula.acto1.panic', '1');
        UI.toast('El camino al cementerio está al sur, más allá de la plaza.', 'warning');
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Motor de cinemáticas dentro del juego
  // ---------------------------------------------------------------------------
  function makeShot(t0, t1, p0, p1, l0, l1) {
    return { t0: t0, t1: t1, p0: p0, p1: p1, l0: l0, l1: l1 };
  }

  function stopCutsceneVoice() {
    if (audio && typeof audio.stopVoice === 'function') audio.stopVoice();
  }

  function playCutsceneVoice(caption) {
    if (!audio || !caption || !caption.voice) return;
    audio.playVoice(caption.voice, { volume: voiceGainForFile(caption.voice) });
  }

  function preloadStoryVoices() {
    if (!audio || typeof audio.preloadVoices !== 'function') return;
    // En el juego solo suena la voz del carro; las cinemáticas llevan su audio en el video.
    const urls = ['mariangula_car_01', 'mariangula_car_02'].map(function (id) {
      return VOICE_LINES[id] && VOICE_LINES[id].file;
    }).filter(Boolean);
    if (!urls.length) return;
    const start = function () { audio.preloadVoices(urls); };
    if (window.requestIdleCallback) {
      window.requestIdleCallback(start, { timeout: 2500 });
    } else {
      window.setTimeout(start, 1200);
    }
  }

  function startCutscene(def) {
    if (!def) return;
    state.busy = true;
    cutscene = {
      def: def,
      t: 0,
      startMs: (window.performance && performance.now) ? performance.now() : Date.now(),
      eventIndex: 0,
      finished: false,
      finishing: false,
      caption: null,
      pos: new T.Vector3(),
      look: new T.Vector3()
    };
    currentCaption = null;
    stopCutsceneVoice();
    captionEl.classList.remove('is-on');
    barsEl.classList.add('is-on');
    skipBtn.classList.add('is-on');
    if (cineFill) cineFill.intensity = 0.82;
    skipBtn.textContent = 'Saltar escena';
    if (def.duration) {
      const first = def.shots && def.shots[0];
      if (first) {
        player.setCameraOverride(first.p0, first.l0);
        camera.position.copy(first.p0);
        camera.lookAt(first.l0);
      }
    }
  }

  function updateCutscene(dt) {
    if (!cutscene || cutscene.finishing) return;
    const def = cutscene.def;
    const now = (window.performance && performance.now) ? performance.now() : Date.now();
    cutscene.t = Math.max(cutscene.t, (now - cutscene.startMs) / 1000);
    const t = cutscene.t;

    // eventos de guion
    if (def.events) {
      while (cutscene.eventIndex < def.events.length && t >= def.events[cutscene.eventIndex].t) {
        const ev = def.events[cutscene.eventIndex];
        cutscene.eventIndex += 1;
        try { ev.fn(); } catch (e) { console.warn(e); }
      }
    }

    // cámara
    let shot = null;
    if (def.shots) {
      for (let i = 0; i < def.shots.length; i++) {
        if (t >= def.shots[i].t0 && t < def.shots[i].t1) { shot = def.shots[i]; break; }
      }
      if (!shot) shot = def.shots[def.shots.length - 1];
    }
    if (shot) {
      const span = Math.max(0.0001, shot.t1 - shot.t0);
      const raw = Math.max(0, Math.min(1, (t - shot.t0) / span));
      const e = raw * raw * (3 - 2 * raw);
      cutscene.pos.lerpVectors(shot.p0, shot.p1, e);
      cutscene.look.lerpVectors(shot.l0, shot.l1, e);
      // respiración de cámara
      const breath = Math.sin(t * 0.65) * 0.006;
      cutscene.pos.y += breath;
      if (def.shake && t >= def.shake.t0 && t <= def.shake.t1) {
        cutscene.pos.x += Math.sin(t * 17.3) * def.shake.amp;
        cutscene.pos.y += Math.sin(t * 23.1 + 1.2) * def.shake.amp * 0.7;
      }
      // En vertical, retrocede la cámara para conservar el encuadre horizontal.
      if (window.innerHeight > window.innerWidth) {
        cutscene.pos.sub(cutscene.look).multiplyScalar(1.52).add(cutscene.look);
      }
      if (cineFill) {
        cineFill.position.copy(cutscene.pos);
        cineFill.position.y += 0.25;
      }
      player.setCameraOverride(cutscene.pos, cutscene.look);
      camera.position.copy(cutscene.pos);
      camera.lookAt(cutscene.look);
    }

    // subtítulos
    let cap = null;
    if (def.captions) {
      for (let i = 0; i < def.captions.length; i++) {
        const c = def.captions[i];
        if (t >= c.t0 && t < c.t1) { cap = c; break; }
      }
    }
    if (cap !== cutscene.caption) {
      cutscene.caption = cap;
      if (cap) {
        // Solo se usa como pista de voz; no se muestra texto en pantalla.
        playCutsceneVoice(cap);
      } else {
        stopCutsceneVoice();
      }
    }

    if (t >= def.duration) finishCutscene(false);
  }

  function finishCutscene(skipped) {
    if (!cutscene || cutscene.finishing) return;
    const def = cutscene.def;
    cutscene.finishing = true;
    cutscene.finished = true;
    stopCutsceneVoice();
    barsEl.classList.remove('is-on');
    skipBtn.classList.remove('is-on');
    captionEl.classList.remove('is-on');
    if (cineFill) cineFill.intensity = 0;
    UI.fadeToBlack(280, function () {
      cutscene = null;
      currentCaption = null;
      player.clearCameraOverride();
      state.busy = false;
      player.setEnabled(true);
      UI.showHUD();
      if (typeof def.onEnd === 'function') {
        try { def.onEnd(!!skipped); } catch (e) { console.error(e); }
      }
      UI.fadeFromBlack(480);
    });
  }

  // ---------------------------------------------------------------------------
  // Cierre del acto
  // ---------------------------------------------------------------------------
  function triggerActEnding() {
    if (state.ending || state.busy) return;
    state.ending = true;
    state.busy = true;
    player.setEnabled(false);
    clearPrompt();
    UI.hideHUD();
    hideCompass();
    world.setBeacon(false);
    world.stopTops();
    if (audio) {
      audio.sfx('wind_gust', { volume: 0.7 });
      audio.stopMusic();
    }
    saveProgress();
    UI.fadeToBlack(1300, function () {
      window.setTimeout(async function () {
        const next = await findNextCinematic();
        if (next) {
          playNextChapter(next);
        } else {
          showActEnd();
        }
      }, 350);
    });
  }

  function showActEnd() {
    setSceneActive(false);
    if (audio) {
      audio.startAmbience('dusk');
      audio.startMusic('ending');
      audio.sfx('chapter_end', { volume: 0.8 });
    }
    UI.showChapterEnd({
      kicker: 'ACTO I · FIN',
      title: 'La venta y la desobediencia',
      quote: '«La noche apenas comienza. Al otro lado del camino, el Cementerio de San Diego espera.»',
      buttonLabel: 'Continuar al Acto II',
      onContinue: handleContinueNext,
      onRestart: function () { window.location.reload(); }
    });
    UI.fadeFromBlack(1000);
  }

  async function handleContinueNext() {
    const next = await findNextCinematic();
    if (next) {
      playNextChapter(next);
      return;
    }
    UI.toast('La cinemática del Acto II se desbloqueará cuando esté en el proyecto.', 'info');
    window.setTimeout(showComingSoon, 700);
  }

  function showComingSoon() {
    setSceneActive(false);
    UI.showChapterEnd({
      kicker: 'PRÓXIMAMENTE',
      title: 'Acto II · La profanación de San Diego',
      quote: 'Mariangula corre hacia el cementerio con las manos vacías. La noche está abierta.',
      buttonLabel: 'Volver a jugar el Acto I',
      onContinue: function () { window.location.reload(); },
      onRestart: null
    });
    UI.fadeFromBlack(600);
  }

  function playNextChapter(src) {
    setSceneActive(false);
    // La pantalla de cine debe quedar por encima del fundido a negro del cierre.
    UI.fadeFromBlack(500);
    UI.showCinematic({
      src: src,
      title: 'Acto II · La profanación de San Diego',
      skippable: true,
      onEnd: showComingSoon
    });
  }

  async function loadCinematicManifest() {
    try {
      const res = await fetch('assets/cinematics/cinematics.json', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (!data || typeof data !== 'object') return;
      cinematicManifest = {
        plaza: typeof data.plaza === 'string' ? data.plaza.trim() : '',
        panico: typeof data.panico === 'string' ? data.panico.trim() : '',
        acto2: typeof data.acto2 === 'string' ? data.acto2.trim() : ''
      };
    } catch (error) {
      // Si falta el manifiesto, el juego sigue sin cinemáticas.
    }
  }

  async function findNextCinematic() {
    return cinematicManifest.acto2 || null;
  }

  function saveProgress() {
    if (savedProgress) return;
    savedProgress = true;
    localStorageSet('mariangula.acto1.completed', '1');
    localStorageSet('mariangula.acto1.completedAt', String(Date.now()));
    if (audio) window.setTimeout(function () { audio.sfx('save', { volume: 0.5 }); }, 500);
  }

  function localStorageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* modo privado */ }
  }

  // ---------------------------------------------------------------------------
  // Bucle principal
  // ---------------------------------------------------------------------------
  function animate() {
    window.requestAnimationFrame(animate);
    if (!state.renderReady || state.renderPaused) return;
    let dt = 0;
    try { dt = clock.getDelta(); } catch (e) { dt = 0.016; }
    dt = Math.min(Math.max(dt, 0.0001), 0.1);
    state.elapsed += dt;

    if (state.introCamera && state.introCamera.active) {
      updateIntroCamera(dt);
    }

    if (player) {
      player.update(dt);
    } else if (world) {
      world.update(dt, state.elapsed, { camera: camera });
    }

    if (cutscene) updateCutscene(dt);
    if (topGame && topGame.active) updateTopGame(dt);
    if (!state.busy) updateMission();
    if (audio && typeof audio.update === 'function') audio.update(dt);

    renderer.render(scene, camera);
    trackPerformance(window.performance && performance.now ? performance.now() : Date.now());
  }

  function setSceneActive(active) {
    if (!renderer) return;
    state.renderPaused = !active;
    renderer.domElement.style.visibility = active ? 'visible' : 'hidden';
    if (active && clock) {
      // Descarta el tiempo acumulado durante videos/portada.
      clock.getDelta();
      perfStart = 0;
      perfFrames = 0;
      perfLowWindows = 0;
    }
  }

  function trackPerformance(now) {
    if (!state.renderReady || state.renderPaused || !renderer) return;
    if (!perfStart) {
      perfStart = now;
      perfFrames = 0;
      return;
    }
    perfFrames++;
    const span = now - perfStart;
    if (span < 2200) return;
    const fps = perfFrames * 1000 / span;
    perfStart = now;
    perfFrames = 0;

    if (fps < 26) {
      perfLowWindows++;
      if (pixelRatioCurrent > pixelRatioMin + 0.01) {
        pixelRatioCurrent = Math.max(pixelRatioMin, pixelRatioCurrent - 0.12);
        renderer.setPixelRatio(pixelRatioCurrent);
      } else if (!shadowsDisabled && perfLowWindows >= 2) {
        // En equipos muy ajustados, la sombra direccional es lo primero que se apaga.
        shadowsDisabled = true;
        renderer.shadowMap.enabled = false;
        if (world && world.lights && world.lights.sun) world.lights.sun.castShadow = false;
      }
    } else {
      perfLowWindows = 0;
      // No volvemos a subir la resolución en caliente: el cambio de ida y vuelta
      // se percibe como un parpadeo. Si el equipo aguanta, se queda estable.
    }
  }

  function hideCompassIfBusy() {
    if (state.busy) hideCompass();
  }

  // ---------------------------------------------------------------------------
  // Input global
  // ---------------------------------------------------------------------------
  function bindGlobalInput() {
    skipBtn.addEventListener('click', function (e) {
      e.preventDefault();
      if (cutscene) finishCutscene(true);
    });

    window.addEventListener('keydown', function (e) {
      if (e.repeat) return;
      if (e.code === 'KeyE') {
        if (topGame && topGame.active) return;
        if (!state.busy) doAction();
      } else if (e.code === 'Space' || e.code === 'Enter') {
        if (topGame && topGame.active) {
          e.preventDefault();
          resolveTopRound(false);
        }
      } else if (e.code === 'Escape') {
        if (topGame && topGame.active) {
          e.preventDefault();
          finishTopGame();
        } else if (cutscene) {
          e.preventDefault();
          finishCutscene(true);
        }
      }
    });

    window.addEventListener('mg:action', function (e) {
      if (state.busy) return;
      if (topGame && topGame.active) {
        resolveTopRound(false);
        return;
      }
      doAction();
    });

    window.addEventListener('mg:run', function () {
      if (audio) audio.sfx('click', { volume: 0.18 });
    });

    window.addEventListener('mg:camera', function () {
      if (!player || state.busy) return;
      const current = player.getCameraDistance ? player.getCameraDistance() : 4.6;
      const next = current < 4.1 ? 4.6 : (current < 5.6 ? 6.1 : 3.5);
      player.setCameraDistance(next);
      if (audio) audio.sfx('click', { volume: 0.3 });
    });
  }

  function onResize() {
    if (!camera || !renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    pixelRatioMax = Math.min(window.devicePixelRatio || 1, LOW_POWER ? 1.0 : 1.5);
    pixelRatioCurrent = Math.min(pixelRatioCurrent || pixelRatioMax, pixelRatioMax);
    renderer.setPixelRatio(pixelRatioCurrent);
  }

  function showFatal(message, error) {
    if (error) console.error(error);
    if (UI) {
      try { UI.hideLoading(); } catch (e) {}
    }
    const overlay = document.createElement('div');
    overlay.setAttribute('role', 'alert');
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:30000',
      'display:flex', 'flex-direction:column', 'align-items:center', 'justify-content:center',
      'gap:1.2rem', 'padding:2rem', 'text-align:center',
      'background:radial-gradient(ellipse at 50% 35%, #271826 0%, #08060b 72%)',
      'color:#f6e7cc', 'font-family:Georgia,serif'
    ].join(';');
    const title = document.createElement('h1');
    title.textContent = 'Mariangula';
    title.style.cssText = 'margin:0;font-size:clamp(2rem,6vw,3.4rem);letter-spacing:0.08em;font-weight:600;color:#e7b06c';
    const text = document.createElement('p');
    text.textContent = message;
    text.style.cssText = 'margin:0;max-width:38rem;font-family:Inter,system-ui,sans-serif;font-size:0.95rem;line-height:1.6;color:#d8c7ae';
    const button = document.createElement('button');
    button.textContent = 'Reintentar';
    button.style.cssText = 'margin-top:0.6rem;padding:0.8rem 1.6rem;border-radius:999px;border:1px solid rgba(231,176,108,0.5);background:rgba(231,176,108,0.1);color:#f6e7cc;font-family:Inter,system-ui,sans-serif;letter-spacing:0.12em;text-transform:uppercase;cursor:pointer';
    button.addEventListener('click', function () { window.location.reload(); });
    overlay.appendChild(title);
    overlay.appendChild(text);
    overlay.appendChild(button);
    document.body.appendChild(overlay);
  }

  // API para futuras expansiones del Acto II.
  window.MariangulaGame = {
    get world() { return world; },
    get player() { return player; },
    get mission() { return mission; },
    get state() { return state; },
    get renderer() { return renderer; },
    get scene() { return scene; },
    get camera() { return camera; },
    playNextChapter: playNextChapter
  };

  boot();
})();