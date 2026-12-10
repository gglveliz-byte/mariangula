/*!
 * MariangulaAudio
 * ---------------------------------------------------------------------------
 * Motor de audio 100 % procedural para "Mariangula" (Acto I: cocina, salida,
 * pueblo, plazoleta y campanas de las 8 PM). No descarga archivos, no usa
 * librerías ni AudioWorklet: solo Web Audio API y buffers sintetizados.
 *
 * Uso mínimo tras un gesto del usuario:
 *   MariangulaAudio.init();
 *   MariangulaAudio.resume();
 *   MariangulaAudio.startAmbience('cocina');
 *   MariangulaAudio.startMusic('intro');
 *
 * La API es segura antes de init(): no lanza errores y simplemente no suena.
 * ---------------------------------------------------------------------------
 */
(function (global) {
  'use strict';

  /* =========================================================================
   * CONSTANTES DE MEZCLA
   * ======================================================================= */

  var MASTER_VOLUME = 0.55;          // Ganancia maestra solicitada (~0.55)
  var AMBIENCE_BUS_VOLUME = 0.72;    // Nivel base del bus de ambiente
  var MUSIC_BUS_VOLUME = 0.56;       // Nivel base del bus de música
  var SFX_BUS_VOLUME = 0.9;          // Nivel base del bus de efectos
  var MAX_VOICES = 36;               // Limitador simple de voces simultáneas
  var REVERB_SECONDS = 2.6;          // Cola de reverb procedural (corta)
  var AMBIENCE_FADE = 2.0;           // Crossfade de ambientes (2 s exactos)
  var MUSIC_FADE = 1.5;              // Crossfade musical
  var LOOKAHEAD = 0.35;              // Ventana del scheduler musical
  var SCHED_INTERVAL = 90;           // Cada cuánto revisa el scheduler (ms)

  // Escala pentatónica andina D, E, G, A, B (D4 a B5).
  var PENTATONIC = [
    293.66, 329.63, 392.00, 440.00, 493.88,
    587.33, 659.25, 783.99, 880.00, 987.77
  ];

  var AMBIENCE_MODES = ['cocina', 'dusk', 'plaza', 'panic'];

  /* =========================================================================
   * ESTADO INTERNO
   * ======================================================================= */

  var S = {
    ctx: null,
    initialized: false,
    muted: false,
    intensity: 1,

    master: null,
    muteGain: null,
    compressor: null,
    softClip: null,
    atmosDuck: null,

    sfxBus: null,
    musicBus: null,
    ambienceBus: null,
    ambienceDrift: null,

    reverbInput: null,
    convolver: null,
    reverbWet: null,
    reverbDuck: null,

    buffers: {},
    ambience: null,
    music: null,
    voiceCount: 0,

    // Canal de voces grabadas (diálogos del Acto I).
    voiceBus: null,
    voiceBuffers: {},
    voiceLoads: {},
    voiceCurrent: null,
    voiceToken: 0,

    footLeft: false,
    envTime: 0,
    driftAccum: 0,
    unlockBound: false
  };

  /* =========================================================================
   * UTILIDADES BÁSICAS
   * ======================================================================= */

  /** Limita un número a un rango. */
  function clamp(value, min, max) {
    return value < min ? min : (value > max ? max : value);
  }

  /** Número aleatorio dentro de un rango. */
  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  /** Elige un elemento al azar de un array. */
  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  /** Hora actual del AudioContext (0 si aún no existe). */
  function audioNow() {
    return S.ctx ? S.ctx.currentTime : 0;
  }

  /** Indica si el contexto existe y puede construir sonido. */
  function canBuild() {
    return !!(S.initialized && S.ctx && S.ctx.state !== 'closed' &&
      S.sfxBus && S.master);
  }

  /** Indica si se puede reproducir un one-shot ahora mismo. */
  function canPlay() {
    return !!(canBuild() && S.ctx.state === 'running' && !S.muted);
  }

  /** Crea una ganancia con valor inicial. */
  function makeGain(value) {
    var g = S.ctx.createGain();
    g.gain.value = value;
    return g;
  }

  /** Crea un filtro biquad con tipo, frecuencia y Q. */
  function makeFilter(type, frequency, q) {
    var f = S.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q == null ? 0.7 : q;
    return f;
  }

  /** Añade un paneo estático a una voz y devuelve el nodo (o null). */
  function addPanner(v, pan) {
    if (typeof S.ctx.createStereoPanner !== 'function' ||
      !pan || Math.abs(pan) < 0.001) {
      return null;
    }
    var p = S.ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    v.nodes.push(p);
    return p;
  }

  /** Envía una señal a la reverb procedural con un nivel de mezcla. */
  function addReverbSend(v, node, amount) {
    if (!S.reverbInput || !amount || amount <= 0) return;
    var send = makeGain(amount);
    node.connect(send);
    send.connect(S.reverbInput);
    v.nodes.push(send);
  }

  /** Enruta una señal al bus de SFX y, opcionalmente, a la reverb. */
  function routeToSfx(v, node, wet, pan) {
    var tail = node;
    var p = addPanner(v, pan);
    if (p) {
      tail.connect(p);
      tail = p;
    }
    tail.connect(S.sfxBus);
    if (wet && wet > 0) addReverbSend(v, tail, wet);
  }

  /* =========================================================================
   * CONTROL DE VOCES (LIMITADOR)
   * ======================================================================= */

  /** Libera una voz y desconecta todos sus nodos. */
  function releaseVoice(v) {
    if (!v || v.released) return;
    v.released = true;
    S.voiceCount = Math.max(0, S.voiceCount - 1);

    var i;
    for (i = 0; i < v.sources.length; i++) {
      try { v.sources[i].stop(); } catch (e) { /* ya detenida */ }
      try { v.sources[i].onended = null; } catch (e) { /* ignorar */ }
    }
    for (i = 0; i < v.nodes.length; i++) {
      try { v.nodes[i].disconnect(); } catch (e) { /* ya desconectado */ }
    }
    v.sources.length = 0;
    v.nodes.length = 0;
  }

  /**
   * Crea una voz one-shot con límite global y limpieza garantizada.
   * `build(v)` debe encadenar sus nodos usando v.sources / v.nodes.
   */
  function spawnVoice(duration, build) {
    if (!canPlay()) return false;
    if (S.voiceCount >= MAX_VOICES) return false;

    S.voiceCount++;
    var v = { nodes: [], sources: [], released: false };

    try {
      build(v);
    } catch (err) {
      releaseVoice(v);
      return false;
    }

    // Red de seguridad: aunque una fuente no dispare "ended", se libera.
    var timer = setTimeout(function () { releaseVoice(v); },
      Math.max(120, Math.ceil((duration + 0.35) * 1000)));

    // Solo se libera cuando termina la ÚLTIMA fuente (campanas, arpegios, etc.).
    var pending = v.sources.length;
    var onEnded = function () {
      pending--;
      if (pending <= 0) {
        clearTimeout(timer);
        releaseVoice(v);
      }
    };

    for (var i = 0; i < v.sources.length; i++) {
      try { v.sources[i].onended = onEnded; } catch (e) { /* ignorar */ }
    }

    return true;
  }

  /* =========================================================================
   * SINCRONIZACIÓN DE GRUPOS (AMBIENTE / MÚSICA)
   * ======================================================================= */

  /** Crea un grupo con salida, fundido de entrada y envío a reverb. */
  function createGroup(bus, mode, level, wet, fadeIn) {
    var now = audioNow();
    var out = S.ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.linearRampToValueAtTime(Math.max(0.0001, level), now + fadeIn);
    out.connect(bus);

    var group = {
      mode: mode,
      out: out,
      nodes: [out],
      sources: [],
      intervals: [],
      timeouts: [],
      alive: true,
      stopping: false,
      pad: null
    };

    if (wet > 0 && S.reverbInput) {
      var send = makeGain(wet);
      out.connect(send);
      send.connect(S.reverbInput);
      group.nodes.push(send);
    }

    return group;
  }

  /** Detiene todos los temporizadores de un grupo. */
  function clearGroupTimers(group) {
    if (!group) return;
    var i;
    for (i = 0; i < group.intervals.length; i++) {
      clearInterval(group.intervals[i]);
    }
    for (i = 0; i < group.timeouts.length; i++) {
      clearTimeout(group.timeouts[i]);
    }
    group.intervals.length = 0;
    group.timeouts.length = 0;
  }

  /** Desconecta y detiene definitivamente un grupo. */
  function cleanupGroup(group) {
    if (!group || group.cleaned) return;
    group.cleaned = true;
    group.alive = false;
    clearGroupTimers(group);

    var i;
    for (i = 0; i < group.sources.length; i++) {
      try { group.sources[i].stop(); } catch (e) { /* ya detenida */ }
    }
    for (i = 0; i < group.nodes.length; i++) {
      try { group.nodes[i].disconnect(); } catch (e) { /* ignorar */ }
    }
    group.sources.length = 0;
    group.nodes.length = 0;
    group.pad = null;
  }

  /** Funde un grupo hacia el silencio y lo limpia al terminar. */
  function fadeGroupOut(group, seconds) {
    if (!group || group.stopping) return;
    group.stopping = true;
    group.alive = false;      // corta schedulers y eventos aleatorios
    clearGroupTimers(group);

    var now = audioNow();
    try {
      group.out.gain.cancelScheduledValues(now);
      group.out.gain.setValueAtTime(Math.max(0.0001, group.out.gain.value), now);
      group.out.gain.linearRampToValueAtTime(0.0001, now + seconds);
    } catch (e) { /* automatización ya terminada */ }

    setTimeout(function () { cleanupGroup(group); }, Math.ceil((seconds + 0.15) * 1000));
  }

  /** Programa un evento único dentro de la vida de un grupo. */
  function scheduleOnce(group, delayMs, fn) {
    if (!group || !group.alive) return;
    var id = setTimeout(function () {
      var idx = group.timeouts.indexOf(id);
      if (idx !== -1) group.timeouts.splice(idx, 1);
      if (!group.alive) return;
      try { fn(); } catch (e) { /* nunca romper el ambiente */ }
    }, Math.max(0, delayMs));
    group.timeouts.push(id);
  }

  /** Repite un evento con intervalo aleatorio, atado a la vida del grupo. */
  function repeatRandom(group, minMs, maxMs, fn) {
    if (!group || !group.alive) return;

    var id = setTimeout(function () {
      var idx = group.timeouts.indexOf(id);
      if (idx !== -1) group.timeouts.splice(idx, 1);
      if (!group.alive) return;
      try { fn(); } catch (e) { /* nunca romper el ambiente */ }
      repeatRandom(group, minMs, maxMs, fn);
    }, rand(minMs, maxMs));

    group.timeouts.push(id);
  }

  /** Añade un LFO suave a un AudioParam (ganancia o frecuencia). */
  function addLfo(group, targetParam, rate, depth) {
    var now = audioNow();
    var lfo = S.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = Math.max(0.01, rate);
    var amp = makeGain(depth);
    lfo.connect(amp);
    amp.connect(targetParam);
    lfo.start(now + 0.02);
    group.sources.push(lfo);
    group.nodes.push(amp);
  }

  /* =========================================================================
   * GENERACIÓN DE BUFFERS PROCEDURALES
   * ======================================================================= */

  /** Genera ruido rosa o marrón en un buffer mono con un pequeño fade. */
  function makeNoiseBuffer(color, seconds) {
    var sr = S.ctx.sampleRate;
    var length = Math.max(1, Math.floor(sr * seconds));
    var buffer = S.ctx.createBuffer(1, length, sr);
    var data = buffer.getChannelData(0);

    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    var brown = 0;
    var i, white;

    for (i = 0; i < length; i++) {
      white = Math.random() * 2 - 1;
      if (color === 'brown') {
        brown = (brown + 0.02 * white) / 1.02;
        data[i] = clamp(brown * 3.2, -1, 1);
      } else {
        // Filtro Paul Kellet para ruido rosa.
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    }

    var fade = Math.floor(sr * 0.025);
    for (i = 0; i < fade; i++) {
      var k = i / fade;
      data[i] *= k;
      data[length - 1 - i] *= k;
    }

    return buffer;
  }

  /** Genera una reverb corta y oscura con ruido, sin descargar ningún IR. */
  function makeImpulse(duration) {
    var sr = S.ctx.sampleRate;
    var length = Math.max(1, Math.floor(sr * duration));
    var preDelay = Math.floor(sr * 0.012);
    var buffer = S.ctx.createBuffer(2, length, sr);

    for (var ch = 0; ch < 2; ch++) {
      var data = buffer.getChannelData(ch);
      var lp = 0;
      for (var i = 0; i < length; i++) {
        if (i < preDelay) {
          data[i] = 0;
          continue;
        }
        var t = (i - preDelay) / (length - preDelay);
        var env = Math.pow(1 - t, 2.6) * Math.exp(-t * 1.6);
        var white = Math.random() * 2 - 1;
        lp += 0.22 * (white - lp);
        data[i] = lp * env * (ch === 0 ? 0.9 : 0.85);
      }

      // Primeras reflexiones dispersas para dar anchura.
      var reflections = [0.031, 0.047, 0.067, 0.093, 0.131, 0.181];
      for (var r = 0; r < reflections.length; r++) {
        var pos = preDelay + Math.floor(reflections[r] * sr) + (ch * 37);
        if (pos < length) data[pos] += (0.22 - r * 0.025) * (ch === 0 ? 1 : -1);
      }
    }

    return buffer;
  }

  /** Genera crepitación de fuego y un lecho cálido, en estéreo y en loop. */
  function makeFireBuffer(seconds) {
    var sr = S.ctx.sampleRate;
    var length = Math.max(1, Math.floor(sr * seconds));
    var buffer = S.ctx.createBuffer(2, length, sr);
    var left = buffer.getChannelData(0);
    var right = buffer.getChannelData(1);

    // Lecho marrón muy suave.
    var lb = 0, rb = 0;
    for (var i = 0; i < length; i++) {
      var lw = Math.random() * 2 - 1;
      var rw = Math.random() * 2 - 1;
      lb = (lb + 0.018 * lw) / 1.02;
      rb = (rb + 0.018 * rw) / 1.02;
      left[i] = lb * 0.34;
      right[i] = rb * 0.34;
    }

    // Crepitaciones: bursts de ruido con cuerpo resonante y paneo aleatorio.
    var events = Math.floor(seconds * 6.5);
    for (var e = 0; e < events; e++) {
      var start = Math.floor(rand(0.06, seconds - 0.1) * sr);
      var dur = Math.floor(sr * rand(0.004, 0.024));
      var pan = rand(-0.85, 0.85);
      var amp = rand(0.14, 0.5) * (Math.random() < 0.12 ? 1.6 : 1);
      var toneFreq = rand(420, 1900);
      var lg = Math.cos((pan + 1) * Math.PI / 4);
      var rg = Math.sin((pan + 1) * Math.PI / 4);

      for (var j = 0; j < dur && start + j < length; j++) {
        var env = Math.exp(-j / (dur * 0.28));
        var body = Math.sin(2 * Math.PI * toneFreq * (j / sr)) * 0.28;
        var crackle = (Math.random() * 2 - 1) * env * amp;
        crackle += body * env * amp * 0.55;
        left[start + j] += crackle * lg;
        right[start + j] += crackle * rg;
      }
    }

    // Pequeños "pops" graves de madera.
    for (var p = 0; p < Math.floor(seconds * 1.4); p++) {
      var ps = Math.floor(rand(0.05, seconds - 0.1) * sr);
      var pd = Math.floor(sr * rand(0.02, 0.055));
      var pf = rand(90, 180);
      var pa = rand(0.08, 0.18);
      for (var q = 0; q < pd && ps + q < length; q++) {
        var pe = Math.exp(-q / (pd * 0.22));
        var pop = Math.sin(2 * Math.PI * pf * (q / sr)) * pe * pa;
        left[ps + q] += pop;
        right[ps + q] += pop * 0.82;
      }
    }

    var fade = Math.floor(sr * 0.03);
    for (i = 0; i < fade; i++) {
      var k = i / fade;
      left[i] *= k; right[i] *= k;
      left[length - 1 - i] *= k; right[length - 1 - i] *= k;
    }
    for (i = 0; i < length; i++) {
      left[i] = clamp(left[i], -0.92, 0.92);
      right[i] = clamp(right[i], -0.92, 0.92);
    }

    return buffer;
  }

  /** Genera grillos nocturnos en estéreo con pulsos y paneo aleatorio. */
  function makeCricketBuffer(seconds) {
    var sr = S.ctx.sampleRate;
    var length = Math.max(1, Math.floor(sr * seconds));
    var buffer = S.ctx.createBuffer(2, length, sr);
    var left = buffer.getChannelData(0);
    var right = buffer.getChannelData(1);

    function addChirp(startSec, freq, durSec, amp, pan) {
      var start = Math.floor(startSec * sr);
      var dur = Math.max(1, Math.floor(durSec * sr));
      if (start < 0 || start + dur >= length) return;
      var lg = Math.cos((pan + 1) * Math.PI / 4);
      var rg = Math.sin((pan + 1) * Math.PI / 4);
      for (var j = 0; j < dur; j++) {
        var progress = j / dur;
        var env = Math.sin(Math.PI * progress);
        env *= env;
        var f = freq * (1 - progress * 0.035);
        var s = Math.sin(2 * Math.PI * f * (j / sr));
        s += Math.sin(4 * Math.PI * f * (j / sr)) * 0.18;
        s *= env * amp;
        left[start + j] += s * lg;
        right[start + j] += s * rg;
      }
    }

    // Una docena de grillos con patrones independientes.
    for (var c = 0; c < 12; c++) {
      var time = rand(0.12, 1.1);
      var interval = rand(0.5, 1.5);
      var baseFreq = rand(3950, 4750);
      var pan = rand(-0.85, 0.85);
      var amp = rand(0.05, 0.12) * (Math.random() < 0.2 ? 0.55 : 1);
      while (time < seconds - 0.35) {
        var pulses = 3 + (Math.random() < 0.35 ? 1 : 0);
        for (var p = 0; p < pulses; p++) {
          addChirp(
            time + p * 0.029,
            baseFreq * rand(0.985, 1.015),
            rand(0.012, 0.021),
            amp * rand(0.8, 1.1),
            pan
          );
        }
        time += interval * rand(0.82, 1.22);
      }
    }

    // Normaliza si algún cruce de pulsos subió demasiado.
    var peak = 0;
    for (var i = 0; i < length; i++) {
      peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
    }
    if (peak > 0.62) {
      var scale = 0.62 / peak;
      for (i = 0; i < length; i++) {
        left[i] *= scale;
        right[i] *= scale;
      }
    }

    var fade = Math.floor(sr * 0.02);
    for (i = 0; i < fade; i++) {
      var k = i / fade;
      left[i] *= k; right[i] *= k;
      left[length - 1 - i] *= k; right[length - 1 - i] *= k;
    }

    return buffer;
  }

  /** Prepara todos los buffers internos una sola vez. */
  function buildBuffers() {
    S.buffers.pink = makeNoiseBuffer('pink', 4.3);
    S.buffers.brown = makeNoiseBuffer('brown', 4.7);
    S.buffers.fire = makeFireBuffer(6.6);
    S.buffers.crickets = makeCricketBuffer(8.4);
  }

  /* =========================================================================
   * GRAFO MAESTRO / INIT / MUTE
   * ======================================================================= */

  /** Curva de saturación muy suave para el limitador final. */
  function makeSoftClipCurve() {
    var n = 2048;
    var curve = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(x * 1.35) * 0.94;
    }
    return curve;
  }

  /** Construye buses, reverb, compresor y limitador. */
  function buildGraph() {
    var ctx = S.ctx;

    S.master = ctx.createGain();
    S.master.gain.value = MASTER_VOLUME;

    S.muteGain = ctx.createGain();
    S.muteGain.gain.value = S.muted ? 0 : 1;

    S.compressor = ctx.createDynamicsCompressor();
    S.compressor.threshold.value = -22;
    S.compressor.knee.value = 26;
    S.compressor.ratio.value = 4;
    S.compressor.attack.value = 0.005;
    S.compressor.release.value = 0.28;

    S.softClip = ctx.createWaveShaper();
    S.softClip.curve = makeSoftClipCurve();
    S.softClip.oversample = '2x';

    S.master.connect(S.muteGain);
    S.muteGain.connect(S.compressor);
    S.compressor.connect(S.softClip);
    S.softClip.connect(ctx.destination);

    // Bus que baja de nivel durante la campana de las 8 PM.
    S.atmosDuck = ctx.createGain();
    S.atmosDuck.gain.value = 1;
    S.atmosDuck.connect(S.master);

    S.sfxBus = ctx.createGain();
    S.sfxBus.gain.value = SFX_BUS_VOLUME;
    S.sfxBus.connect(S.master);

    // Las voces grabadas pasan por el master: respetan el mute y el limitador.
    S.voiceBus = ctx.createGain();
    S.voiceBus.gain.value = 0.96;
    S.voiceBus.connect(S.master);

    S.musicBus = ctx.createGain();
    S.musicBus.gain.value = MUSIC_BUS_VOLUME;
    S.musicBus.connect(S.atmosDuck);

    S.ambienceBus = ctx.createGain();
    S.ambienceBus.gain.value = AMBIENCE_BUS_VOLUME * S.intensity;

    S.ambienceDrift = ctx.createGain();
    S.ambienceDrift.gain.value = 1;
    S.ambienceBus.connect(S.ambienceDrift);
    S.ambienceDrift.connect(S.atmosDuck);

    // Reverb procedural compartida: una sola convolución corta.
    S.reverbInput = ctx.createGain();
    S.reverbInput.gain.value = 0.8;

    S.convolver = ctx.createConvolver();
    S.convolver.buffer = makeImpulse(REVERB_SECONDS);
    S.convolver.normalize = true;

    S.reverbWet = ctx.createGain();
    S.reverbWet.gain.value = 0.72;

    // La cola también respira (y se reduce un poco) durante la campana.
    S.reverbDuck = ctx.createGain();
    S.reverbDuck.gain.value = 1;

    S.reverbInput.connect(S.convolver);
    S.convolver.connect(S.reverbWet);
    S.reverbWet.connect(S.reverbDuck);
    S.reverbDuck.connect(S.master);
  }

  /** Reanuda el contexto si el navegador lo tiene suspendido. */
  function resume() {
    if (!S.ctx || S.ctx.state === 'closed') return false;
    if (S.ctx.state === 'running') return true;
    try {
      var p = S.ctx.resume();
      if (p && typeof p.catch === 'function') {
        p.catch(function () { /* el gesto aún no es válido */ });
      }
    } catch (e) {
      return false;
    }
    return true;
  }

  /** Instala un desbloqueo por gesto para iOS/Android. */
  function bindUnlockGesture() {
    if (S.unlockBound || typeof global.addEventListener !== 'function') return;
    S.unlockBound = true;

    var unlock = function () {
      if (!S.ctx) return;
      if (S.ctx.state === 'suspended') {
        try {
          var p = S.ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        } catch (e) { /* ignorar */ }
      }
    };

    var events = ['pointerdown', 'touchstart', 'keydown'];
    for (var i = 0; i < events.length; i++) {
      try {
        global.addEventListener(events[i], unlock, { passive: true });
      } catch (e) {
        try { global.addEventListener(events[i], unlock); } catch (e2) { /* ignorar */ }
      }
    }
  }

  /** Crea el AudioContext y todos los buffers; es idempotente y seguro. */
  function init() {
    if (S.initialized) {
      if (S.ctx && S.ctx.state === 'suspended') resume();
      return true;
    }

    var Ctor = global.AudioContext || global.webkitAudioContext;
    if (!Ctor) return false;

    try {
      try {
        S.ctx = new Ctor({ latencyHint: 'interactive' });
      } catch (e) {
        S.ctx = new Ctor();
      }
      if (!S.ctx) return false;

      buildGraph();
      buildBuffers();
      S.initialized = true;
      bindUnlockGesture();

      if (S.ctx.state === 'suspended') resume();
      return true;
    } catch (err) {
      // Si algo falla, se deja el motor en un estado seguro y reintentable.
      try { if (S.ctx && S.ctx.state !== 'closed') S.ctx.close(); } catch (e) { /* ignorar */ }
      S.ctx = null;
      S.initialized = false;
      S.master = null;
      S.muteGain = null;
      S.compressor = null;
      S.softClip = null;
      S.atmosDuck = null;
      S.sfxBus = null;
      S.voiceBus = null;
      S.musicBus = null;
      S.ambienceBus = null;
      S.ambienceDrift = null;
      S.reverbInput = null;
      S.convolver = null;
      S.reverbWet = null;
      S.reverbDuck = null;
      S.buffers = {};
      return false;
    }
  }

  /* =========================================================================
   * HERRAMIENTAS DE SÍNTESIS PARA SFX
   * ======================================================================= */

  /**
   * Oscilador con envolvente exponencial y ruteo flexible.
   * opts: {when,dur,freq,freqEnd,type,gain,attack,pan,wet,dest,detune,bendTime}
   */
  function toneBurst(v, opts) {
    var when = opts.when;
    var dur = Math.max(0.015, opts.dur);
    var freq = Math.max(8, opts.freq);

    var osc = S.ctx.createOscillator();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(freq, when);

    if (opts.freqEnd && opts.freqEnd > 0) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(8, opts.freqEnd),
        when + (opts.bendTime || dur)
      );
    }
    if (opts.detune) osc.detune.value = opts.detune;

    var peak = Math.max(0.0001, opts.gain);
    var attack = Math.min(opts.attack || 0.006, dur * 0.5);

    var g = S.ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak, when + Math.max(0.002, attack));
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    osc.connect(g);

    if (opts.dest) {
      var p = addPanner(v, opts.pan || 0);
      if (p) {
        g.connect(p);
        p.connect(opts.dest);
      } else {
        g.connect(opts.dest);
      }
    } else {
      routeToSfx(v, g, opts.wet || 0, opts.pan || 0);
    }

    osc.start(when);
    osc.stop(when + dur + 0.03);
    v.sources.push(osc);
    v.nodes.push(osc, g);
    return g;
  }

  /**
   * Ruido filtrado con envolvente, barridos de filtro y paneo.
   * opts: {when,dur,buffer,type,freq,freqMid,freqEnd,q,gain,attack,pan,wet,dest}
   */
  function noiseBurst(v, opts) {
    var when = opts.when;
    var dur = Math.max(0.015, opts.dur);
    var buffer = S.buffers[opts.buffer || 'pink'] || S.buffers.pink;
    if (!buffer) return null;

    var src = S.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.value = opts.rate || rand(0.9, 1.1);

    var offset = Math.max(0, buffer.duration - 0.5);
    src.start(when, rand(0, offset));

    var filter = makeFilter(
      opts.type || 'lowpass',
      Math.max(20, opts.freq || 900),
      opts.q == null ? 0.7 : opts.q
    );

    if (opts.freqMid) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.freqMid),
        when + (opts.midTime || dur * 0.5)
      );
    }
    if (opts.freqEnd) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(20, opts.freqEnd),
        when + (opts.endTime || dur)
      );
    }

    var peak = Math.max(0.0001, opts.gain);
    var attack = Math.min(opts.attack || 0.008, dur * 0.7);
    var g = S.ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak, when + Math.max(0.002, attack));
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    src.connect(filter);
    filter.connect(g);

    if (opts.dest) {
      var p = addPanner(v, opts.pan || 0);
      if (p) {
        g.connect(p);
        p.connect(opts.dest);
      } else {
        g.connect(opts.dest);
      }
    } else {
      routeToSfx(v, g, opts.wet || 0, opts.pan || 0);
    }

    src.stop(when + dur + 0.03);
    v.sources.push(src);
    v.nodes.push(src, filter, g);
    return g;
  }

  /** Normaliza las opciones públicas de un SFX. */
  function normalizeOptions(options) {
    var o = options && typeof options === 'object' ? options : {};
    return {
      volume: Number.isFinite(o.volume) ? clamp(o.volume, 0, 2) : 1,
      rate: Number.isFinite(o.rate) ? clamp(o.rate, 0.55, 1.8) : 1,
      pan: Number.isFinite(o.pan) ? clamp(o.pan, -1, 1) : 0
    };
  }

  /* =========================================================================
   * SFX: INTERFAZ Y DISEÑO SONORO
   * ======================================================================= */

  /** Click de interfaz: madera suave y muy breve. */
  function sfxClick(o) {
    return spawnVoice(0.15, function (v) {
      var t = audioNow() + 0.005;
      toneBurst(v, {
        when: t, dur: 0.055, freq: 1150 * o.rate, freqEnd: 520 * o.rate,
        type: 'triangle', gain: 0.075 * o.volume, attack: 0.002,
        wet: 0.05, pan: o.pan
      });
      noiseBurst(v, {
        when: t, dur: 0.02, type: 'highpass', freq: 2500, q: 0.6,
        gain: 0.016 * o.volume, attack: 0.002, wet: 0.03, pan: o.pan
      });
    });
  }

  /** Hover de interfaz: un soplo cristalino apenas audible. */
  function sfxHover(o) {
    return spawnVoice(0.12, function (v) {
      var t = audioNow() + 0.005;
      toneBurst(v, {
        when: t, dur: 0.045, freq: 1480 * o.rate, freqEnd: 1180 * o.rate,
        type: 'sine', gain: 0.026 * o.volume, attack: 0.004,
        wet: 0.04, pan: o.pan
      });
    });
  }

  /** Paso en tierra: sordo, corto y orgánico. */
  function sfxFootstepDirt(o) {
    return spawnVoice(0.32, function (v) {
      var t = audioNow() + 0.005;
      S.footLeft = !S.footLeft;
      var side = S.footLeft ? 0.055 : -0.055;
      var pan = clamp(o.pan + side, -1, 1);

      noiseBurst(v, {
        when: t, dur: 0.12, type: 'lowpass',
        freq: 820 * rand(0.9, 1.1), freqEnd: 300,
        gain: 0.11 * o.volume, attack: 0.004,
        wet: 0.06, pan: pan, buffer: 'brown'
      });
      toneBurst(v, {
        when: t, dur: 0.13, freq: 68 * o.rate, freqEnd: 44,
        type: 'sine', gain: 0.085 * o.volume, attack: 0.004,
        wet: 0.02, pan: pan
      });
      noiseBurst(v, {
        when: t + 0.02, dur: 0.05, type: 'bandpass',
        freq: 1500, q: 0.8, gain: 0.022 * o.volume,
        attack: 0.003, wet: 0.02, pan: pan
      });
    });
  }

  /** Paso en piedra: más brillante y seco que la tierra. */
  function sfxFootstepStone(o) {
    return spawnVoice(0.26, function (v) {
      var t = audioNow() + 0.005;
      S.footLeft = !S.footLeft;
      var side = S.footLeft ? 0.045 : -0.045;
      var pan = clamp(o.pan + side, -1, 1);

      noiseBurst(v, {
        when: t, dur: 0.075, type: 'bandpass',
        freq: 1850 * rand(0.92, 1.08), q: 1.1,
        gain: 0.12 * o.volume, attack: 0.002,
        wet: 0.05, pan: pan
      });
      toneBurst(v, {
        when: t, dur: 0.09, freq: 112 * o.rate, freqEnd: 72,
        type: 'sine', gain: 0.085 * o.volume, attack: 0.002,
        wet: 0.02, pan: pan
      });
      noiseBurst(v, {
        when: t, dur: 0.025, type: 'highpass',
        freq: 2600, q: 0.7, gain: 0.03 * o.volume,
        attack: 0.001, wet: 0.02, pan: pan
      });
    });
  }

  /** Moneda recogida: dos parciales brillantes y suaves. */
  function sfxCoin(o) {
    return spawnVoice(0.65, function (v) {
      var t = audioNow() + 0.005;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.3, o.pan);
      v.nodes.push(bus);

      var partials = [1568, 2349, 3136];
      for (var i = 0; i < partials.length; i++) {
        toneBurst(v, {
          when: t, dur: 0.42 / (i * 0.55 + 1),
          freq: partials[i] * o.rate, type: 'sine',
          gain: (i === 0 ? 0.052 : 0.024) * o.volume,
          attack: 0.003, dest: bus
        });
      }
      noiseBurst(v, {
        when: t, dur: 0.018, type: 'highpass', freq: 3500,
        q: 0.7, gain: 0.012 * o.volume, attack: 0.001, dest: bus
      });
    });
  }

  /** Moneda gastada: pequeño descenso apagado y táctil. */
  function sfxCoinSpend(o) {
    return spawnVoice(0.5, function (v) {
      var t = audioNow() + 0.005;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.14, o.pan);
      v.nodes.push(bus);

      var notes = [880, 659.25, 523.25];
      for (var i = 0; i < notes.length; i++) {
        toneBurst(v, {
          when: t + i * 0.085, dur: 0.24,
          freq: notes[i] * o.rate, freqEnd: notes[i] * 0.94 * o.rate,
          type: 'triangle', gain: 0.04 * o.volume,
          attack: 0.004, dest: bus
        });
      }
      toneBurst(v, {
        when: t + 0.02, dur: 0.13, freq: 190 * o.rate, freqEnd: 110,
        type: 'sine', gain: 0.03 * o.volume, attack: 0.003, dest: bus
      });
    });
  }

  /** Tela: roce opaco, con dos capas de ruido filtrado. */
  function sfxCloth(o) {
    return spawnVoice(0.6, function (v) {
      var t = audioNow() + 0.005;
      noiseBurst(v, {
        when: t, dur: 0.3, type: 'bandpass', freq: 1050, q: 0.65,
        freqEnd: 760, gain: 0.05 * o.volume, attack: 0.055,
        wet: 0.08, pan: o.pan
      });
      noiseBurst(v, {
        when: t + 0.11, dur: 0.27, type: 'bandpass', freq: 1700, q: 0.8,
        freqEnd: 1050, gain: 0.028 * o.volume, attack: 0.04,
        wet: 0.06, pan: clamp(o.pan + 0.12, -1, 1)
      });
    });
  }

  /** Whoosh de transición: viento filtrado con barrido suave. */
  function sfxWhoosh(o) {
    return spawnVoice(1.15, function (v) {
      var t = audioNow() + 0.005;
      noiseBurst(v, {
        when: t, dur: 0.92, type: 'bandpass',
        freq: 320, freqMid: 1650, midTime: 0.38, freqEnd: 460, endTime: 0.9,
        q: 0.55, gain: 0.15 * o.volume, attack: 0.22,
        wet: 0.3, pan: o.pan, buffer: 'pink'
      });
      noiseBurst(v, {
        when: t + 0.04, dur: 0.8, type: 'lowpass',
        freq: 240, freqEnd: 130, q: 0.4,
        gain: 0.055 * o.volume, attack: 0.3,
        wet: 0.08, pan: o.pan, buffer: 'brown'
      });
    });
  }

  /** Campana pequeña: parciales inarmónicos con cola media. */
  function sfxBell(o) {
    return spawnVoice(3.1, function (v) {
      var t = audioNow() + 0.006;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.52, o.pan);
      v.nodes.push(bus);

      var base = 587.33 * o.rate;
      var partials = [1, 2.01, 2.76, 4.1, 5.43, 7.1];
      for (var i = 0; i < partials.length; i++) {
        var dur = 2.55 / (1 + i * 0.42);
        toneBurst(v, {
          when: t, dur: dur,
          freq: base * partials[i] * rand(0.9985, 1.0015),
          type: 'sine',
          gain: (i === 0 ? 0.062 : 0.028 * Math.pow(0.86, i)) * o.volume,
          attack: i === 0 ? 0.004 : 0.002,
          dest: bus
        });
      }
      noiseBurst(v, {
        when: t, dur: 0.03, type: 'bandpass', freq: 2800,
        q: 1.3, gain: 0.02 * o.volume, attack: 0.001, dest: bus
      });
    });
  }

  /**
   * Campanada de las 8 PM: grave, inarmónica, con cola larga y un silencio
   * ominoso logrado bajando temporalmente ambiente y música.
   */
  function sfxBell8pm(o) {
    var ok = spawnVoice(10.6, function (v) {
      var t = audioNow() + 0.008;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.72, o.pan);
      v.nodes.push(bus);

      var base = 220 * o.rate;
      var ratios = [0.5, 1, 1.19, 1.5, 2, 2.52, 3.01, 4.07, 5.43, 6.8];
      for (var i = 0; i < ratios.length; i++) {
        var freq = base * ratios[i] * rand(0.9975, 1.0025);
        var dur = i === 0 ? 9.2 : Math.max(2.2, 8.0 / (1 + i * 0.4));
        var peak = (i === 0 ? 0.085 :
          (i === 1 ? 0.07 : 0.045 * Math.pow(0.84, i))) * o.volume;

        var osc = S.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        var g = S.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g);
        g.connect(bus);
        osc.start(t);
        osc.stop(t + dur + 0.05);
        v.sources.push(osc);
        v.nodes.push(osc, g);
      }

      // Latido de la fundamental, ligeramente desafinada.
      var beat = S.ctx.createOscillator();
      beat.type = 'sine';
      beat.frequency.setValueAtTime(base * 0.5 + 0.7, t);
      var beatGain = S.ctx.createGain();
      beatGain.gain.setValueAtTime(0.0001, t);
      beatGain.gain.exponentialRampToValueAtTime(0.038 * o.volume, t + 0.02);
      beatGain.gain.exponentialRampToValueAtTime(0.0001, t + 7.8);
      beat.connect(beatGain);
      beatGain.connect(bus);
      beat.start(t);
      beat.stop(t + 7.9);
      v.sources.push(beat);
      v.nodes.push(beat, beatGain);

      noiseBurst(v, {
        when: t, dur: 0.14, type: 'lowpass', freq: 1200,
        q: 0.6, gain: 0.05 * o.volume, attack: 0.002, dest: bus
      });
      toneBurst(v, {
        when: t, dur: 2.0, freq: 55 * o.rate, freqEnd: 40,
        type: 'sine', gain: 0.07 * o.volume, attack: 0.03, dest: bus
      });
    });

    if (ok) duckAtmosphere(9.0);
    return ok;
  }

  /** Risa lejana de niños: pequeños impulsos vocales con aire. */
  function sfxKidsLaugh(o) {
    return spawnVoice(1.8, function (v) {
      var start = audioNow() + 0.008;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.4, o.pan);
      v.nodes.push(bus);

      var time = start;
      for (var i = 0; i < 6; i++) {
        var base = rand(480, 780) * o.rate;
        var rise = rand(1.08, 1.3);
        toneBurst(v, {
          when: time, dur: rand(0.07, 0.12),
          freq: base, freqEnd: base * rise,
          type: 'triangle', gain: 0.022 * o.volume,
          attack: 0.008, dest: bus
        });
        toneBurst(v, {
          when: time, dur: 0.08,
          freq: base * 2, freqEnd: base * 2 * 0.92,
          type: 'sine', gain: 0.008 * o.volume,
          attack: 0.008, dest: bus
        });
        noiseBurst(v, {
          when: time, dur: 0.055, type: 'bandpass',
          freq: 1500, q: 0.9, gain: 0.009 * o.volume,
          attack: 0.004, dest: bus
        });
        time += rand(0.1, 0.18);
      }
    });
  }

  /** Murmullo de multitud: oleaje de ruido con dos formantes. */
  function sfxCrowd(o) {
    return spawnVoice(2.7, function (v) {
      var t = audioNow() + 0.006;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.38, o.pan);
      v.nodes.push(bus);

      noiseBurst(v, {
        when: t, dur: 2.0, type: 'bandpass', freq: 520, q: 0.7,
        gain: 0.05 * o.volume, attack: 0.5,
        dest: bus, buffer: 'pink'
      });
      noiseBurst(v, {
        when: t + 0.1, dur: 1.8, type: 'bandpass', freq: 1150, q: 0.95,
        gain: 0.024 * o.volume, attack: 0.55,
        dest: bus, buffer: 'pink'
      });
      noiseBurst(v, {
        when: t, dur: 2.25, type: 'lowpass', freq: 340, q: 0.5,
        gain: 0.03 * o.volume, attack: 0.35,
        dest: bus, buffer: 'brown'
      });

      // Destellos muy suaves de voces humanas.
      for (var i = 0; i < 4; i++) {
        var when = t + rand(0.2, 1.5);
        var freq = rand(190, 300);
        toneBurst(v, {
          when: when, dur: rand(0.12, 0.25),
          freq: freq, freqEnd: freq * rand(0.9, 1.08),
          type: 'triangle', gain: 0.009 * o.volume,
          attack: 0.03, dest: bus
        });
      }
    });
  }

  /** Trompo girando: zumbido con trémolo mecánico. */
  function sfxTopSpin(o) {
    return spawnVoice(1.05, function (v) {
      var t = audioNow() + 0.005;
      var env = toneBurst(v, {
        when: t, dur: 0.85,
        freq: 255 * o.rate, freqEnd: 335 * o.rate,
        type: 'triangle', gain: 0.04 * o.volume, attack: 0.02,
        wet: 0.06, pan: o.pan
      });

      var lfo = S.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 12.5;
      var lg = makeGain(0.016 * o.volume);
      lfo.connect(lg);
      lg.connect(env.gain);
      lfo.start(t);
      lfo.stop(t + 0.9);
      v.sources.push(lfo);
      v.nodes.push(lfo, lg);

      noiseBurst(v, {
        when: t, dur: 0.8, type: 'bandpass', freq: 1200, q: 1.2,
        gain: 0.016 * o.volume, attack: 0.05, wet: 0.05, pan: o.pan
      });
    });
  }

  /** Victoria del trompo: arpegio pentatónico cálido y breve. */
  function sfxTopWin(o) {
    return spawnVoice(1.6, function (v) {
      var t = audioNow() + 0.005;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.36, o.pan);
      v.nodes.push(bus);

      var notes = [587.33, 659.25, 783.99, 880];
      for (var i = 0; i < notes.length; i++) {
        var f = notes[i] * o.rate;
        var dur = i === notes.length - 1 ? 0.9 : 0.48;
        toneBurst(v, {
          when: t + i * 0.085, dur: dur, freq: f,
          type: 'triangle', gain: 0.038 * o.volume,
          attack: 0.004, dest: bus
        });
        toneBurst(v, {
          when: t + i * 0.085, dur: dur * 0.7, freq: f * 2,
          type: 'sine', gain: 0.013 * o.volume,
          attack: 0.004, dest: bus
        });
      }
    });
  }

  /** Derrota del trompo: descenso apagado con leve desafinación. */
  function sfxTopLose(o) {
    return spawnVoice(1.2, function (v) {
      var t = audioNow() + 0.005;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.18, o.pan);
      v.nodes.push(bus);

      var notes = [440, 329.63, 293.66];
      for (var i = 0; i < notes.length; i++) {
        toneBurst(v, {
          when: t + i * 0.13, dur: 0.35,
          freq: notes[i] * o.rate, freqEnd: notes[i] * 0.93 * o.rate,
          type: 'triangle', gain: 0.04 * o.volume,
          attack: 0.006, dest: bus
        });
      }
      toneBurst(v, {
        when: t + 0.36, dur: 0.28, freq: 150 * o.rate, freqEnd: 90,
        type: 'sine', gain: 0.035 * o.volume, attack: 0.005, dest: bus
      });
      toneBurst(v, {
        when: t + 0.36, dur: 0.3, freq: 296 * o.rate, detune: -14,
        type: 'sine', gain: 0.012 * o.volume, attack: 0.005, dest: bus
      });
    });
  }

  /** Mordida de caramelo: crujidos cortos y brillantes, nunca estridentes. */
  function sfxCandyBite(o) {
    return spawnVoice(0.4, function (v) {
      var t = audioNow() + 0.004;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.08, o.pan);
      v.nodes.push(bus);

      var times = [0, 0.055, 0.12];
      var freqs = [2400, 3300, 2800];
      var gains = [0.055, 0.038, 0.026];
      for (var i = 0; i < times.length; i++) {
        noiseBurst(v, {
          when: t + times[i], dur: 0.045, type: 'bandpass',
          freq: freqs[i] * o.rate, q: 1.1,
          gain: gains[i] * o.volume, attack: 0.001, dest: bus
        });
      }
      noiseBurst(v, {
        when: t + 0.02, dur: 0.12, type: 'lowpass', freq: 800,
        q: 0.5, gain: 0.02 * o.volume, attack: 0.004, dest: bus
      });
      toneBurst(v, {
        when: t + 0.08, dur: 0.09, freq: 1450 * o.rate, freqEnd: 1150,
        type: 'sine', gain: 0.012 * o.volume, attack: 0.002, dest: bus
      });
    });
  }

  /** Sorpresa / jadeo: inhalación de aire con un leve tono de voz. */
  function sfxGasp(o) {
    return spawnVoice(0.65, function (v) {
      var t = audioNow() + 0.006;
      noiseBurst(v, {
        when: t, dur: 0.38, type: 'bandpass',
        freq: 520, freqMid: 900, midTime: 0.18, freqEnd: 1350, endTime: 0.36,
        q: 1.1, gain: 0.07 * o.volume, attack: 0.1,
        wet: 0.2, pan: o.pan
      });
      toneBurst(v, {
        when: t + 0.02, dur: 0.3, freq: 265 * o.rate, freqEnd: 355 * o.rate,
        type: 'sine', gain: 0.014 * o.volume, attack: 0.08,
        wet: 0.12, pan: o.pan
      });
    });
  }

  /**
   * Corazón: dos golpes graves con caída de tono. Se usa también dentro de
   * la música de tensión, por eso acepta un destino y un tiempo explícitos.
   */
  function playHeartbeat(when, level, dest, wet, rate) {
    var delay = Math.max(0, when - audioNow());
    return spawnVoice(delay + 1.1, function (v) {
      var bus = makeGain(1);
      v.nodes.push(bus);

      if (dest) {
        bus.connect(dest);
      } else {
        routeToSfx(v, bus, wet || 0, 0);
      }

      var thumps = [0, 0.25];
      for (var i = 0; i < thumps.length; i++) {
        var g = i === 0 ? 0.3 : 0.19;
        toneBurst(v, {
          when: when + thumps[i], dur: i === 0 ? 0.26 : 0.21,
          freq: 64 * rate, freqEnd: 38 * rate,
          type: 'sine', gain: g * level, attack: 0.012, dest: bus
        });
        noiseBurst(v, {
          when: when + thumps[i], dur: 0.14, type: 'lowpass',
          freq: 150, q: 0.5, gain: (i === 0 ? 0.045 : 0.028) * level,
          attack: 0.008, dest: bus, buffer: 'brown'
        });
      }
    });
  }

  /** Latido de corazón como efecto puntual. */
  function sfxHeartbeat(o) {
    return playHeartbeat(audioNow() + 0.01, 0.52 * o.volume, null, 0.12, o.rate);
  }

  /** Ráfaga de viento: subida y caída lenta de ruido filtrado. */
  function sfxWindGust(o) {
    return spawnVoice(2.2, function (v) {
      var t = audioNow() + 0.005;
      noiseBurst(v, {
        when: t, dur: 1.8, type: 'bandpass',
        freq: 240, freqMid: 850, midTime: 0.62, freqEnd: 300, endTime: 1.75,
        q: 0.6, gain: 0.15 * o.volume, attack: 0.42,
        wet: 0.28, pan: o.pan, buffer: 'pink'
      });
      noiseBurst(v, {
        when: t + 0.05, dur: 1.6, type: 'lowpass',
        freq: 180, freqEnd: 110, q: 0.4,
        gain: 0.06 * o.volume, attack: 0.5,
        wet: 0.1, pan: o.pan, buffer: 'brown'
      });
    });
  }

  /** Gallina: cloqueos sintéticos con formante nasal. */
  function sfxChicken(o) {
    return spawnVoice(1.3, function (v) {
      var t = audioNow() + 0.005;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.16, o.pan);
      v.nodes.push(bus);

      var when = t;
      for (var i = 0; i < 4; i++) {
        var f = rand(430, 620) * o.rate;
        toneBurst(v, {
          when: when, dur: 0.075,
          freq: f, freqEnd: f * rand(0.6, 0.75),
          type: 'triangle', gain: 0.026 * o.volume,
          attack: 0.006, dest: bus
        });
        noiseBurst(v, {
          when: when, dur: 0.055, type: 'bandpass',
          freq: 1300, q: 1.1, gain: 0.01 * o.volume,
          attack: 0.004, dest: bus
        });
        when += rand(0.09, 0.17);
      }

      // Un cloqueo más largo para dar carácter.
      toneBurst(v, {
        when: t + 0.46, dur: 0.18,
        freq: 360 * o.rate, freqEnd: 280 * o.rate,
        type: 'sawtooth', gain: 0.018 * o.volume,
        attack: 0.02, dest: bus
      });
    });
  }

  /** Perro lejano: ladridos apagados por distancia y reverb. */
  function sfxDogFar(o) {
    return spawnVoice(1.5, function (v) {
      var t = audioNow() + 0.008;
      var pan = o.pan || rand(-0.65, 0.65);
      var bus = makeGain(1);
      var lp = makeFilter('lowpass', 720, 0.5);
      bus.connect(lp);
      routeToSfx(v, lp, 0.58, pan);
      v.nodes.push(bus, lp);

      var barks = [0, 0.19, 0.43];
      for (var i = 0; i < barks.length; i++) {
        var f = rand(185, 230) * o.rate;
        toneBurst(v, {
          when: t + barks[i], dur: 0.16,
          freq: f, freqEnd: f * 0.58,
          type: 'sawtooth', gain: 0.035 * o.volume,
          attack: 0.008, dest: bus
        });
        toneBurst(v, {
          when: t + barks[i], dur: 0.14,
          freq: f * 1.9, freqEnd: f * 1.2,
          type: 'triangle', gain: 0.012 * o.volume,
          attack: 0.008, dest: bus
        });
        noiseBurst(v, {
          when: t + barks[i], dur: 0.06, type: 'bandpass',
          freq: 620, q: 0.8, gain: 0.012 * o.volume,
          attack: 0.003, dest: bus
        });
      }
    });
  }

  /** Puerta de madera: chirrido resonante y golpe final. */
  function sfxDoorCreak(o) {
    return spawnVoice(1.9, function (v) {
      var t = audioNow() + 0.005;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.34, o.pan);
      v.nodes.push(bus);

      noiseBurst(v, {
        when: t, dur: 1.25, type: 'bandpass',
        freq: 620, freqMid: 1050, midTime: 0.6, freqEnd: 730, endTime: 1.2,
        q: 6.5, gain: 0.032 * o.volume, attack: 0.22,
        dest: bus
      });
      toneBurst(v, {
        when: t + 0.03, dur: 0.95, freq: 92 * o.rate,
        freqEnd: 123 * o.rate, type: 'sawtooth',
        gain: 0.012 * o.volume, attack: 0.2, dest: bus
      });
      toneBurst(v, {
        when: t + 1.12, dur: 0.16, freq: 135 * o.rate, freqEnd: 70,
        type: 'sine', gain: 0.045 * o.volume, attack: 0.003, dest: bus
      });
      noiseBurst(v, {
        when: t + 1.12, dur: 0.09, type: 'lowpass',
        freq: 420, q: 0.6, gain: 0.025 * o.volume,
        attack: 0.002, dest: bus, buffer: 'brown'
      });
    });
  }

  /** Papel: crujidos breves y secos. */
  function sfxPaper(o) {
    return spawnVoice(0.62, function (v) {
      var t = audioNow() + 0.004;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.06, o.pan);
      v.nodes.push(bus);

      for (var i = 0; i < 5; i++) {
        noiseBurst(v, {
          when: t + rand(0, 0.32), dur: rand(0.025, 0.05),
          type: 'highpass', freq: rand(1800, 2800), q: 0.6,
          gain: rand(0.025, 0.045) * o.volume,
          attack: 0.001, dest: bus
        });
      }
      noiseBurst(v, {
        when: t + 0.08, dur: 0.16, type: 'bandpass',
        freq: 950, q: 0.7, gain: 0.018 * o.volume,
        attack: 0.01, dest: bus
      });
    });
  }

  /** Éxito: arpegio cálido de la pentatonía andina. */
  function sfxSuccess(o) {
    return spawnVoice(2.2, function (v) {
      var t = audioNow() + 0.006;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.42, o.pan);
      v.nodes.push(bus);

      var notes = [293.66, 440, 659.25, 880];
      for (var i = 0; i < notes.length; i++) {
        var f = notes[i] * o.rate;
        toneBurst(v, {
          when: t + i * 0.1, dur: i === 3 ? 1.5 : 0.95,
          freq: f, type: 'triangle',
          gain: (i === 3 ? 0.034 : 0.042) * o.volume,
          attack: 0.008, dest: bus
        });
        toneBurst(v, {
          when: t + i * 0.1, dur: 0.7,
          freq: f * 2, type: 'sine',
          gain: 0.01 * o.volume, attack: 0.006, dest: bus
        });
      }
      toneBurst(v, {
        when: t, dur: 1.6, freq: 146.83 * o.rate,
        type: 'sine', gain: 0.024 * o.volume,
        attack: 0.3, dest: bus
      });
    });
  }

  /** Fin de capítulo: gong cálido, amplio y melancólico (sin resultar fúnebre). */
  function sfxChapterEnd(o) {
    return spawnVoice(5.2, function (v) {
      var t = audioNow() + 0.008;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.58, o.pan);
      v.nodes.push(bus);

      var partials = [
        [73.42, 4.6, 0.048],
        [110.00, 4.2, 0.036],
        [146.83, 3.5, 0.026],
        [220.00, 2.8, 0.017],
        [293.66, 2.3, 0.012]
      ];
      for (var i = 0; i < partials.length; i++) {
        toneBurst(v, {
          when: t, dur: partials[i][1],
          freq: partials[i][0] * o.rate,
          type: i < 2 ? 'sine' : 'triangle',
          gain: partials[i][2] * o.volume,
          attack: 0.08, dest: bus
        });
      }
      toneBurst(v, {
        when: t + 1.15, dur: 2.6,
        freq: 587.33 * o.rate, type: 'sine',
        gain: 0.013 * o.volume, attack: 0.18, dest: bus
      });
      noiseBurst(v, {
        when: t, dur: 2.6, type: 'lowpass', freq: 700, q: 0.4,
        gain: 0.018 * o.volume, attack: 0.7,
        dest: bus, buffer: 'brown'
      });
    });
  }

  /** Guardado: dos notas suaves de confirmación. */
  function sfxSave(o) {
    return spawnVoice(1.5, function (v) {
      var t = audioNow() + 0.005;
      var bus = makeGain(1);
      routeToSfx(v, bus, 0.34, o.pan);
      v.nodes.push(bus);

      toneBurst(v, {
        when: t, dur: 0.9, freq: 587.33 * o.rate,
        type: 'sine', gain: 0.03 * o.volume, attack: 0.006, dest: bus
      });
      toneBurst(v, {
        when: t + 0.12, dur: 1.05, freq: 880 * o.rate,
        type: 'sine', gain: 0.026 * o.volume, attack: 0.006, dest: bus
      });
      toneBurst(v, {
        when: t, dur: 0.7, freq: 146.83 * o.rate,
        type: 'triangle', gain: 0.012 * o.volume, attack: 0.03, dest: bus
      });
    });
  }

  /** Tabla de efectos disponibles. */
  var SFX_FUNCTIONS = {
    click: sfxClick,
    hover: sfxHover,
    footstep_dirt: sfxFootstepDirt,
    footstep_stone: sfxFootstepStone,
    coin: sfxCoin,
    coin_spend: sfxCoinSpend,
    cloth: sfxCloth,
    whoosh: sfxWhoosh,
    bell: sfxBell,
    bell_8pm: sfxBell8pm,
    kids_laugh: sfxKidsLaugh,
    crowd: sfxCrowd,
    top_spin: sfxTopSpin,
    top_win: sfxTopWin,
    top_lose: sfxTopLose,
    candy_bite: sfxCandyBite,
    gasp: sfxGasp,
    heartbeat: sfxHeartbeat,
    wind_gust: sfxWindGust,
    chicken: sfxChicken,
    dog_far: sfxDogFar,
    door_creak: sfxDoorCreak,
    paper: sfxPaper,
    success: sfxSuccess,
    chapter_end: sfxChapterEnd,
    save: sfxSave
  };

  /* =========================================================================
   * AMBIENTES
   * ======================================================================= */

  /** Crea una fuente de buffer en loop, con offset aleatorio o fijo. */
  function addLoopSource(group, bufferName, offset, rate) {
    var buffer = S.buffers[bufferName];
    if (!buffer) return null;
    var src = S.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.value = rate || 1;

    var maxOffset = Math.max(0, buffer.duration - 0.05);
    var startOffset = offset != null ? offset % Math.max(0.001, buffer.duration) : rand(0, maxOffset);
    src.start(audioNow() + 0.02, Math.max(0, startOffset));
    group.sources.push(src);
    return src;
  }

  /** Lecho de ruido filtrado con LFO opcional sobre ganancia o filtro. */
  function addNoiseBed(group, o) {
    var src = addLoopSource(
      group,
      o.buffer || 'pink',
      o.offset != null ? o.offset : null,
      o.rate || 1
    );
    if (!src) return null;

    var filter = makeFilter(
      o.type || 'lowpass',
      Math.max(20, o.freq || 800),
      o.q == null ? 0.6 : o.q
    );
    var gain = makeGain(o.gain == null ? 0.05 : o.gain);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(group.out);
    group.nodes.push(filter, gain);

    if (o.lfoRate) {
      var target = o.mod === 'filter' ? filter.frequency : gain.gain;
      var depth = o.lfoDepth != null ? o.lfoDepth : (o.mod === 'filter' ? 180 : 0.01);
      addLfo(group, target, o.lfoRate, depth);
    }

    return { src: src, filter: filter, gain: gain };
  }

  /** Capa de viento andino: ruido marrón/rosa con filtro en movimiento. */
  function addWindLayer(group, o) {
    return addNoiseBed(group, {
      buffer: o.buffer || 'brown',
      type: 'lowpass',
      freq: o.cutoff || 450,
      q: 0.4,
      gain: o.gain || 0.12,
      offset: o.offset,
      lfoRate: o.lfoRate || 0.06,
      lfoDepth: o.lfoDepth || 180,
      mod: 'filter'
    });
  }

  /** Pequeña burbuja de la olla; va directo a la salida del ambiente. */
  function playBubble(group) {
    spawnVoice(0.35, function (v) {
      var t = audioNow() + 0.01;
      var freq = rand(320, 620);
      var osc = S.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.08);

      var g = makeGain(0.0001);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(rand(0.008, 0.014), t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);

      osc.connect(g);
      g.connect(group.out);
      osc.start(t);
      osc.stop(t + 0.11);
      v.sources.push(osc);
      v.nodes.push(osc, g);
    });
  }

  /** Ambiente de cocina: fuego, olla al fuego y calor interior. */
  function buildCocina(group) {
    var fire = addLoopSource(group, 'fire', 0, 1);
    var fireLp = makeFilter('lowpass', 3200, 0.4);
    var fireGain = makeGain(0.4);
    if (fire) {
      fire.connect(fireLp);
      fireLp.connect(fireGain);
      fireGain.connect(group.out);
      group.nodes.push(fireLp, fireGain);
      addLfo(group, fireGain.gain, 0.17, 0.045);
    }

    // Olla: ruido rosa en banda estrecha con respiración lenta.
    addNoiseBed(group, {
      buffer: 'pink', offset: 1.2,
      type: 'bandpass', freq: 760, q: 0.75,
      gain: 0.032, lfoRate: 0.24, lfoDepth: 0.013, mod: 'gain'
    });
    addNoiseBed(group, {
      buffer: 'pink', offset: 3.1,
      type: 'lowpass', freq: 1800, q: 0.4,
      gain: 0.012, lfoRate: 0.11, lfoDepth: 0.004, mod: 'gain'
    });

    // Calidez grave, casi más sentida que escuchada.
    var drone = S.ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 73.42;
    var droneGain = makeGain(0.014);
    var droneLp = makeFilter('lowpass', 240, 0.4);
    drone.connect(droneLp);
    droneLp.connect(droneGain);
    droneGain.connect(group.out);
    drone.start(audioNow() + 0.02);
    group.sources.push(drone);
    group.nodes.push(drone, droneGain, droneLp);

    repeatRandom(group, 800, 2300, function () { playBubble(group); });
  }

  /** Ambiente del atardecer: viento, grillos, perros y pad de cuerdas. */
  function buildDusk(group) {
    addWindLayer(group, {
      buffer: 'brown', gain: 0.22, cutoff: 420,
      lfoRate: 0.061, lfoDepth: 230, offset: 0.4
    });
    addWindLayer(group, {
      buffer: 'pink', gain: 0.042, cutoff: 1650,
      lfoRate: 0.11, lfoDepth: 520, offset: 2.1
    });

    // Grillos en loop estéreo, muy discretos.
    var crickets = addLoopSource(group, 'crickets', 0, 1);
    if (crickets) {
      var hp = makeFilter('highpass', 2100, 0.7);
      var cg = makeGain(0.2);
      crickets.connect(hp);
      hp.connect(cg);
      cg.connect(group.out);
      group.nodes.push(hp, cg);
      addLfo(group, cg.gain, 0.07, 0.035);
    }

    // Pad cálido de cuerdas que sostiene la escena.
    createPad(group, [146.83, 220, 329.63], 0.11, {
      wave: 'triangle', cutoff: 720, attack: 4,
      oscGain: 0.045, lfoRate: 0.048, lfoDepth: 150, width: 0.42
    });

    // Un primer perro lejano pronto, para que el pueblo exista desde el inicio.
    scheduleOnce(group, rand(3500, 7000), function () {
      sfx('dog_far', { volume: 0.3 * S.intensity, pan: rand(-0.8, 0.8) });
    });
    repeatRandom(group, 23000, 42000, function () {
      sfx('dog_far', { volume: 0.34 * S.intensity, pan: rand(-0.8, 0.8) });
    });
    repeatRandom(group, 18000, 36000, function () {
      sfx('wind_gust', { volume: 0.17 * S.intensity, pan: rand(-0.5, 0.5) });
    });
  }

  /** Ambiente de plazoleta: murmullo, viento y niños a lo lejos. */
  function buildPlaza(group) {
    addNoiseBed(group, {
      buffer: 'pink', offset: 0.7,
      type: 'bandpass', freq: 430, q: 0.8,
      gain: 0.055, lfoRate: 0.13, lfoDepth: 0.016, mod: 'gain'
    });
    addNoiseBed(group, {
      buffer: 'pink', offset: 2.3,
      type: 'bandpass', freq: 1120, q: 1.1,
      gain: 0.028, lfoRate: 0.085, lfoDepth: 0.009, mod: 'gain'
    });
    addNoiseBed(group, {
      buffer: 'brown', offset: 0.2,
      type: 'lowpass', freq: 330, q: 0.5,
      gain: 0.052, lfoRate: 0.055, lfoDepth: 0.012, mod: 'gain'
    });
    addWindLayer(group, {
      buffer: 'pink', gain: 0.038, cutoff: 900,
      lfoRate: 0.09, lfoDepth: 300, offset: 1.7
    });

    // Vida temprana en la plaza: niños y un oleaje de gente.
    scheduleOnce(group, rand(4500, 9000), function () {
      sfx('kids_laugh', { volume: 0.24 * S.intensity, pan: rand(-0.9, 0.9) });
    });
    scheduleOnce(group, rand(11000, 17000), function () {
      sfx('crowd', { volume: 0.18 * S.intensity, pan: rand(-0.4, 0.4) });
    });
    repeatRandom(group, 24000, 46000, function () {
      sfx('kids_laugh', { volume: 0.26 * S.intensity, pan: rand(-0.9, 0.9) });
    });
    repeatRandom(group, 33000, 58000, function () {
      sfx('crowd', { volume: 0.2 * S.intensity, pan: rand(-0.4, 0.4) });
    });
  }

  /** Ambiente de pánico: viento frío, drone, corazón y campanas. */
  function buildPanic(group) {
    addWindLayer(group, {
      buffer: 'pink', gain: 0.15, cutoff: 780,
      lfoRate: 0.19, lfoDepth: 450, offset: 0.6
    });
    addWindLayer(group, {
      buffer: 'brown', gain: 0.14, cutoff: 260,
      lfoRate: 0.085, lfoDepth: 110, offset: 2.4
    });

    // Drone grave y frío.
    var lp = makeFilter('lowpass', 170, 0.45);
    var dg = makeGain(0.085);
    lp.connect(dg);
    dg.connect(group.out);
    group.nodes.push(lp, dg);

    var droneFreqs = [73.42, 110];
    for (var i = 0; i < droneFreqs.length; i++) {
      var osc = S.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = droneFreqs[i];
      osc.detune.value = i === 0 ? -5 : 6;
      var og = makeGain(i === 0 ? 0.07 : 0.045);
      osc.connect(og);
      og.connect(lp);
      osc.start(audioNow() + 0.02);
      group.sources.push(osc);
      group.nodes.push(og);
    }
    addLfo(group, dg.gain, 0.09, 0.022);

    // Latido irregular y campanas cada vez más presentes.
    repeatRandom(group, 1100, 1450, function () {
      sfx('heartbeat', { volume: 0.42 * S.intensity });
    });
    repeatRandom(group, 9500, 17000, function () {
      sfx('bell', { volume: 0.17 * S.intensity, pan: rand(-0.8, 0.8) });
    });
    repeatRandom(group, 12000, 22000, function () {
      sfx('wind_gust', { volume: 0.18 * S.intensity, pan: rand(-0.6, 0.6) });
    });
  }

  /** Construye un ambiente completo según el modo pedido. */
  function buildAmbience(mode) {
    var specs = {
      cocina: { level: 0.9, wet: 0.24 },
      dusk: { level: 0.82, wet: 0.34 },
      plaza: { level: 0.8, wet: 0.36 },
      panic: { level: 0.86, wet: 0.4 }
    };
    var spec = specs[mode];
    if (!spec) return null;

    var group = createGroup(S.ambienceBus, mode, spec.level, spec.wet, AMBIENCE_FADE);
    try {
      if (mode === 'cocina') buildCocina(group);
      else if (mode === 'dusk') buildDusk(group);
      else if (mode === 'plaza') buildPlaza(group);
      else if (mode === 'panic') buildPanic(group);
    } catch (e) {
      cleanupGroup(group);
      return null;
    }
    return group;
  }

  /** Inicia (o cambia con crossfade de 2 s) el ambiente indicado. */
  function startAmbience(mode) {
    if (!canBuild()) return false;
    if (!mode || AMBIENCE_MODES.indexOf(mode) === -1) return false;
    if (S.ambience && S.ambience.mode === mode && S.ambience.alive) return true;

    var old = S.ambience;
    S.ambience = null;
    if (old) fadeGroupOut(old, AMBIENCE_FADE);

    var next = buildAmbience(mode);
    if (!next) return false;
    S.ambience = next;
    return true;
  }

  /** Detiene el ambiente actual con un fundido de 2 s. */
  function stopAmbience() {
    if (!S.ambience) return false;
    var old = S.ambience;
    S.ambience = null;
    fadeGroupOut(old, AMBIENCE_FADE);
    return true;
  }

  /** Ajusta la intensidad global del ambiente (0 a 1) con suavidad. */
  function setAmbienceIntensity(value) {
    var v = Number(value);
    if (!Number.isFinite(v)) return false;
    S.intensity = clamp(v, 0, 1);

    if (S.ambienceBus && S.ctx) {
      var now = audioNow();
      var target = AMBIENCE_BUS_VOLUME * S.intensity;
      try {
        S.ambienceBus.gain.cancelScheduledValues(now);
        S.ambienceBus.gain.setTargetAtTime(target, now, 0.35);
      } catch (e) { /* ignorar */ }
    }
    return S.intensity;
  }

  /* =========================================================================
   * MÚSICA PENTATÓNICA / PADS / DRONES
   * ======================================================================= */

  /** Crea un pad cálido de varios osciladores con filtro y paneo. */
  function createPad(group, notes, level, options) {
    var o = options || {};
    var now = audioNow();

    var padGain = makeGain(0.0001);
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(level, now + (o.attack || 3));

    var lp = makeFilter('lowpass', o.cutoff || 900, 0.45);
    var lfo = S.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = o.lfoRate || 0.045;
    var lfoGain = makeGain(o.lfoDepth || 180);
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);
    lfo.start(now + 0.02);

    lp.connect(padGain);
    padGain.connect(group.out);
    group.sources.push(lfo);
    group.nodes.push(padGain, lp, lfoGain);

    var oscs = [];
    for (var i = 0; i < notes.length; i++) {
      for (var j = 0; j < 2; j++) {
        var cents = j === 0 ? -5 : 5;
        var osc = S.ctx.createOscillator();
        osc.type = o.wave || 'triangle';
        osc.frequency.value = notes[i] * Math.pow(2, cents / 1200);

        var g = makeGain(o.oscGain || 0.07);
        osc.connect(g);

        if (typeof S.ctx.createStereoPanner === 'function') {
          var p = S.ctx.createStereoPanner();
          p.pan.value = (j === 0 ? -1 : 1) * (o.width == null ? 0.4 : o.width);
          g.connect(p);
          p.connect(lp);
          group.nodes.push(p);
        } else {
          g.connect(lp);
        }

        osc.start(now + 0.02);
        group.sources.push(osc);
        group.nodes.push(g);
        oscs.push({
          osc: osc,
          noteIndex: i,
          ratio: Math.pow(2, cents / 1200)
        });
      }
    }

    var pad = {
      gain: padGain,
      filter: lp,
      oscs: oscs,
      notes: notes.slice()
    };

    // Desliza el acorde sin cortes para cambios armónicos lentos.
    pad.setChord = function (newNotes, glide) {
      if (!newNotes || !newNotes.length) return;
      var t = audioNow();
      var glideTime = Math.max(0.4, glide || 2.2);
      for (var k = 0; k < oscs.length; k++) {
        var entry = oscs[k];
        var note = newNotes[entry.noteIndex % newNotes.length];
        var target = Math.max(20, note * entry.ratio);
        try {
          entry.osc.frequency.cancelScheduledValues(t);
          entry.osc.frequency.setValueAtTime(entry.osc.frequency.value, t);
          entry.osc.frequency.exponentialRampToValueAtTime(target, t + glideTime);
        } catch (e) { /* ignorar */ }
      }
      pad.notes = newNotes.slice();
    };

    group.pad = pad;
    return pad;
  }

  /** Crea el drone grave de tensión (sierras filtradas y sub-seno). */
  function createDrone(group) {
    var now = audioNow();
    var lp = makeFilter('lowpass', 160, 0.5);
    var g = makeGain(0.14);
    lp.connect(g);
    g.connect(group.out);
    group.nodes.push(lp, g);

    var osc1 = S.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 73.42;
    osc1.detune.value = -4;
    var g1 = makeGain(0.09);

    var osc2 = S.ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = 110;
    osc2.detune.value = 6;
    var g2 = makeGain(0.055);

    var sub = S.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = 36.71;
    var g3 = makeGain(0.09);

    osc1.connect(g1); g1.connect(lp);
    osc2.connect(g2); g2.connect(lp);
    sub.connect(g3); g3.connect(lp);

    osc1.start(now + 0.02);
    osc2.start(now + 0.02);
    sub.start(now + 0.02);
    group.sources.push(osc1, osc2, sub);
    group.nodes.push(g1, g2, g3);
    addLfo(group, g.gain, 0.075, 0.035);
  }

  /** Púa de charango sintética: triángulo + armónico + ataque de uña. */
  function pluckNote(group, freq, when, dur, level, pan) {
    if (!group || !group.alive) return false;
    var delay = Math.max(0, when - audioNow());

    return spawnVoice(delay + dur + 0.25, function (v) {
      var lp = makeFilter('lowpass', 3600, 0.55);
      var hp = makeFilter('highpass', 170, 0.5);
      var bus = makeGain(1);

      lp.connect(hp);
      hp.connect(bus);

      var p = addPanner(v, pan == null ? 0 : pan);
      if (p) {
        bus.connect(p);
        p.connect(group.out);
      } else {
        bus.connect(group.out);
      }
      v.nodes.push(lp, hp, bus);

      toneBurst(v, {
        when: when, dur: dur,
        freq: freq, type: 'triangle',
        gain: level * 0.72, attack: 0.003, dest: lp
      });
      toneBurst(v, {
        when: when, dur: dur * 0.82,
        freq: freq * 1.0004, type: 'triangle',
        gain: level * 0.42, attack: 0.003, dest: lp
      });
      toneBurst(v, {
        when: when, dur: dur * 0.5,
        freq: freq * 2, type: 'sine',
        gain: level * 0.16, attack: 0.002, dest: lp
      });
      noiseBurst(v, {
        when: when, dur: 0.018, type: 'highpass',
        freq: 3200, q: 0.6, gain: level * 0.08,
        attack: 0.001, dest: bus
      });
    });
  }

  /** Configuraciones musicales de cada modo. */
  var MUSIC_CONFIGS = {
    intro: {
      mode: 'intro',
      level: 0.62,
      padLevel: 0.3,
      wet: 0.34,
      chords: [
        [146.83, 220, 329.63],
        [123.47, 146.83, 220],
        [98.00, 146.83, 246.94],
        [110.00, 164.81, 246.94]
      ],
      chordEvery: 17,
      pattern: [0, 2, 4, 3, 2, 4, 7, 5, 4, 2, 1, 2, 0, 4],
      restChance: 0.22,
      stepMin: 2.6,
      stepMax: 4.2,
      noteDurMin: 1.8,
      noteDurMax: 3.0,
      noteGain: 0.105,
      octaveChance: 0.18,
      fifthChance: 0.14,
      bassEvery: 7,
      bassFreq: 146.83
    },
    village: {
      mode: 'village',
      level: 0.7,
      padLevel: 0.26,
      wet: 0.3,
      chords: [
        [146.83, 220, 329.63],
        [98.00, 146.83, 246.94],
        [110.00, 164.81, 246.94],
        [146.83, 220, 329.63]
      ],
      chordEvery: 14,
      pattern: [0, 2, 1, 4, 3, 2, 0, 1, 2, 3, 4, 2, 0, 3, 5, 4],
      restChance: 0.24,
      stepMin: 1.5,
      stepMax: 2.2,
      noteDurMin: 0.9,
      noteDurMax: 1.8,
      noteGain: 0.082,
      octaveChance: 0.15,
      fifthChance: 0.1,
      bassEvery: 8,
      bassFreq: 146.83
    },
    tension: {
      mode: 'tension',
      level: 0.58,
      padLevel: 0.2,
      wet: 0.38,
      chords: [
        [146.83, 207.65, 293.66],
        [146.83, 207.65, 311.13]
      ],
      chordEvery: 11,
      pattern: [0],
      restChance: 0,
      stepMin: 1.15,
      stepMax: 1.45,
      noteDurMin: 2.2,
      noteDurMax: 3.4,
      noteGain: 0.055,
      octaveChance: 0,
      fifthChance: 0,
      bassEvery: 0,
      bassFreq: 110
    },
    ending: {
      mode: 'ending',
      level: 0.66,
      padLevel: 0.32,
      wet: 0.42,
      chords: [
        [146.83, 220, 329.63],
        [123.47, 146.83, 220],
        [98.00, 146.83, 246.94],
        [110.00, 164.81, 246.94]
      ],
      chordEvery: 19,
      pattern: [7, 6, 5, 4, 3, 2, 1, 0, 2, 1, 0, 4, 3, 2, 1, 0],
      restChance: 0.15,
      stepMin: 2.6,
      stepMax: 3.8,
      noteDurMin: 2.2,
      noteDurMax: 4.0,
      noteGain: 0.09,
      octaveChance: 0.06,
      fifthChance: 0.1,
      bassEvery: 6,
      bassFreq: 146.83
    }
  };

  /** Emite un paso musical: melodía, silencio o pulso de tensión. */
  function emitMusicStep(group, when, index) {
    var c = group.config;

    if (c.mode === 'tension') {
      // Corazón que empuja la escena.
      if (index % 1 === 0 && Math.random() < 0.88) {
        playHeartbeat(when, 0.4, group.out, 0, 1);
      }
      // Púa grave ocasional, sin melodía clara.
      if (index % 3 === 0) {
        pluckNote(group, index % 6 === 0 ? 73.42 : 110, when, 2.8, 0.045, rand(-0.2, 0.2));
      }
      return;
    }

    if (Math.random() < c.restChance) return;

    var degree = c.pattern[index % c.pattern.length];
    var freq = PENTATONIC[degree % PENTATONIC.length];
    if (Math.random() < c.octaveChance) freq *= 2;

    var velocity = c.noteGain * rand(0.78, 1.12);
    pluckNote(group, freq, when, rand(c.noteDurMin, c.noteDurMax), velocity, rand(-0.25, 0.25));

    if (Math.random() < c.fifthChance) {
      pluckNote(group, freq * 1.5, when + rand(0.02, 0.06),
        rand(c.noteDurMin, c.noteDurMax) * 0.8, velocity * 0.42,
        rand(-0.3, 0.3));
    }

    if (c.bassEvery && index % c.bassEvery === 0) {
      pluckNote(group, c.bassFreq, when + 0.01, 3.0, c.noteGain * 0.45, 0);
    }
  }

  /** Scheduler de música: lookahead con setInterval y protección de saltos. */
  function musicTick(group) {
    if (!group || !group.alive || !S.ctx) return;
    var now = S.ctx.currentTime;

    // Si el navegador estuvo en segundo plano, no dispares una ráfaga.
    if (group.nextTime < now - 0.5) group.nextTime = now + 0.15;

    var guard = 0;
    while (group.nextTime < now + LOOKAHEAD && guard < 6) {
      emitMusicStep(group, group.nextTime, group.step);
      group.step++;
      group.nextTime += rand(group.config.stepMin, group.config.stepMax);
      guard++;
    }

    // Cambios de acorde lentos, también con protección.
    var chordGuard = 0;
    while (group.pad && group.chordAt < now + 0.25 && chordGuard < 2) {
      group.chordIndex++;
      var chord = group.config.chords[group.chordIndex % group.config.chords.length];
      group.pad.setChord(chord, 2.4);
      group.chordAt += group.config.chordEvery;
      if (group.chordAt < now) group.chordAt = now + group.config.chordEvery;
      chordGuard++;
    }
  }

  /** Construye la música del modo indicado y arranca su scheduler. */
  function buildMusic(mode) {
    var config = MUSIC_CONFIGS[mode];
    if (!config) return null;

    var group = createGroup(S.musicBus, mode, config.level, config.wet, MUSIC_FADE);
    group.config = config;
    group.step = 0;
    group.chordIndex = 0;

    try {
      var initial = config.chords[0];
      var padOptions = {
        wave: mode === 'tension' ? 'sawtooth' : 'triangle',
        cutoff: mode === 'tension' ? 480 : 900,
        attack: 3.5,
        oscGain: mode === 'tension' ? 0.055 : 0.065,
        lfoRate: mode === 'tension' ? 0.075 : 0.042,
        lfoDepth: mode === 'tension' ? 120 : 200,
        width: 0.38
      };
      createPad(group, initial, config.padLevel, padOptions);

      if (mode === 'tension') createDrone(group);

      var now = audioNow();
      group.nextTime = now + 0.55;
      group.chordAt = now + config.chordEvery;

      var interval = setInterval(function () {
        try { musicTick(group); } catch (e) { /* nunca cortar el juego */ }
      }, SCHED_INTERVAL);
      group.intervals.push(interval);
    } catch (e) {
      cleanupGroup(group);
      return null;
    }

    return group;
  }

  /** Inicia (o cambia con crossfade) la música del modo indicado. */
  function startMusic(mode) {
    if (!canBuild()) return false;
    if (!mode || !MUSIC_CONFIGS[mode] || !MUSIC_CONFIGS.hasOwnProperty(mode)) return false;
    if (S.music && S.music.mode === mode && S.music.alive) return true;

    var old = S.music;
    S.music = null;
    if (old) fadeGroupOut(old, MUSIC_FADE);

    var next = buildMusic(mode);
    if (!next) return false;
    S.music = next;
    return true;
  }

  /** Detiene la música actual con un fundido corto. */
  function stopMusic() {
    if (!S.music) return false;
    var old = S.music;
    S.music = null;
    fadeGroupOut(old, MUSIC_FADE);
    return true;
  }

  /** Baja ambiente y música durante la campanada y deja un silencio ominoso. */
  function duckAtmosphere(seconds) {
    if (!S.atmosDuck || !S.ctx) return;
    var g = S.atmosDuck.gain;
    var now = audioNow();
    try {
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.0001, g.value), now);
      g.linearRampToValueAtTime(0.28, now + 1.8);
      g.setValueAtTime(0.28, now + 4.4);
      g.linearRampToValueAtTime(1, now + (seconds || 9));

      // La reverb seca solo un poco para conservar la cola de la campana.
      if (S.reverbDuck) {
        var r = S.reverbDuck.gain;
        r.cancelScheduledValues(now);
        r.setValueAtTime(Math.max(0.0001, r.value), now);
        r.linearRampToValueAtTime(0.78, now + 1.8);
        r.setValueAtTime(0.78, now + 4.4);
        r.linearRampToValueAtTime(1, now + (seconds || 9));
      }
    } catch (e) { /* ignorar */ }
  }

  /* =========================================================================
   * UPDATE
   * ======================================================================= */

  /** Actualización opcional: respirar el ambiente y mantenerlo estable. */
  function update(dt) {
    if (!S.initialized || !S.ctx || !S.ambienceDrift) return;
    var step = Number.isFinite(dt) ? clamp(dt, 0, 0.2) : 1 / 60;

    S.envTime += step;
    S.driftAccum += step;
    if (S.driftAccum < 0.25) return;
    S.driftAccum = 0;

    // Respiración lenta, casi imperceptible, que evita un lecho estático.
    var drift = 1 +
      Math.sin(S.envTime * 0.23) * 0.018 +
      Math.sin(S.envTime * 0.071 + 1.3) * 0.012;

    try {
      S.ambienceDrift.gain.setTargetAtTime(drift, S.ctx.currentTime, 0.8);
    } catch (e) { /* ignorar */ }
  }

  /* =========================================================================
   * API PÚBLICA
   * ======================================================================= */

  /** Devuelve si el motor ya fue inicializado. */
  function isReady() {
    return !!(S.initialized && S.ctx && S.ctx.state !== 'closed');
  }

  /** Devuelve el estado de silencio. */
  function getMuted() {
    return !!S.muted;
  }

  /** Silencia o reactiva todo el motor con un pequeño fundido. */
  function setMuted(value) {
    S.muted = !!value;
    if (S.muteGain && S.ctx) {
      var now = audioNow();
      try {
        S.muteGain.gain.cancelScheduledValues(now);
        S.muteGain.gain.setTargetAtTime(S.muted ? 0 : 1, now, 0.045);
      } catch (e) { /* ignorar */ }
    }
    return S.muted;
  }

  /** Alterna silencio y devuelve el estado resultante. */
  function toggleMuted() {
    return setMuted(!S.muted);
  }

  /* =========================================================================
   * VOCES GRABADAS
   * ======================================================================= */

  /** Normaliza una URL de voz para usarla como clave de caché. */
  function voiceKey(url) {
    if (!url) return '';
    try {
      var base = global.document && global.document.baseURI
        ? global.document.baseURI
        : (global.location && global.location.href);
      return new URL(String(url), base).href;
    } catch (e) {
      return String(url);
    }
  }

  /** Descarga y decodifica una voz una sola vez. */
  function preloadVoice(url) {
    var key = voiceKey(url);
    if (!key) return Promise.resolve(null);
    if (S.voiceBuffers[key]) return Promise.resolve(S.voiceBuffers[key]);
    if (S.voiceLoads[key]) return S.voiceLoads[key];
    if (!S.initialized || !S.ctx || S.ctx.state === 'closed') return Promise.resolve(null);
    if (typeof global.fetch !== 'function') return Promise.resolve(null);

    var load = global.fetch(key)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.arrayBuffer();
      })
      .then(function (buffer) {
        return new Promise(function (resolve, reject) {
          S.ctx.decodeAudioData(buffer, resolve, reject);
        });
      })
      .then(function (audioBuffer) {
        S.voiceBuffers[key] = audioBuffer;
        return audioBuffer;
      })
      .catch(function (err) {
        if (global.console && global.console.warn) {
          global.console.warn('No se pudo cargar la voz:', key, err && err.message ? err.message : err);
        }
        return null;
      })
      .then(function (result) {
        delete S.voiceLoads[key];
        return result;
      });

    S.voiceLoads[key] = load;
    return load;
  }

  /**
   * Precarga una lista de voces en tiempo libre, de una en una, para no
   * provocar tirones durante el juego.
   */
  function preloadVoices(urls) {
    var list = [];
    var i;
    for (i = 0; i < (urls || []).length; i++) {
      var key = voiceKey(urls[i]);
      if (key && list.indexOf(key) < 0) list.push(key);
    }
    if (!list.length || !S.initialized || !S.ctx || S.ctx.state === 'closed' ||
      typeof global.fetch !== 'function') {
      return Promise.resolve([]);
    }

    return new Promise(function (resolve) {
      var index = 0;
      var results = [];
      function next() {
        if (index >= list.length) {
          resolve(results);
          return;
        }
        preloadVoice(list[index]).then(function (buffer) {
          results.push(buffer);
          index += 1;
          if (typeof global.requestIdleCallback === 'function') {
            global.requestIdleCallback(next, { timeout: 1200 });
          } else {
            global.setTimeout(next, 40);
          }
        });
      }
      next();
    });
  }

  /** Corta la voz actual sin tocar el token público. */
  function stopVoiceInternal() {
    var current = S.voiceCurrent;
    if (!current) return;
    S.voiceCurrent = null;
    try { current.source.stop(); } catch (e) { /* ya terminó */ }
    try { current.source.disconnect(); } catch (e) { /* ya desconectada */ }
    try { current.gain.disconnect(); } catch (e) { /* ya desconectada */ }
  }

  /** Detiene cualquier voz grabada en curso. */
  function stopVoice() {
    S.voiceToken += 1;
    stopVoiceInternal();
  }

  /**
   * Reproduce una voz grabada por el canal de diálogos.
   * Devuelve un handle con stop(), promise y duration.
   */
  function playVoice(url, options) {
    var o = options || {};
    var token = S.voiceToken + 1;
    S.voiceToken = token;
    stopVoiceInternal();

    var handle = {
      duration: 0,
      stopped: false,
      promise: null,
      stop: function () {
        handle.stopped = true;
        if (S.voiceToken === token) {
          S.voiceToken += 1;
          stopVoiceInternal();
        }
      }
    };

    if (!url || !canBuild()) {
      handle.promise = Promise.resolve(false);
      return handle;
    }

    if (S.ctx.state === 'suspended' && typeof S.ctx.resume === 'function') {
      try { S.ctx.resume(); } catch (e) { /* el gesto del usuario lo reanudará */ }
    }

    handle.promise = preloadVoice(url).then(function (buffer) {
      if (!buffer || S.voiceToken !== token || handle.stopped) return false;

      var source = S.ctx.createBufferSource();
      var gain = S.ctx.createGain();
      source.buffer = buffer;
      gain.gain.value = o.volume == null
        ? 1
        : clamp(Number(o.volume) || 0, 0, 4.0);
      source.connect(gain);
      gain.connect(S.voiceBus);
      S.voiceCurrent = { source: source, gain: gain };
      handle.duration = buffer.duration;

      return new Promise(function (resolve) {
        source.onended = function () {
          if (S.voiceCurrent && S.voiceCurrent.source === source) {
            S.voiceCurrent = null;
            try { gain.disconnect(); } catch (e) { /* ya desconectada */ }
          }
          if (S.voiceToken === token && !handle.stopped) {
            if (typeof o.onEnded === 'function') {
              try { o.onEnded(); } catch (e) { /* ignorar */ }
            }
            resolve(true);
          } else {
            resolve(false);
          }
        };
        try {
          source.start(0);
        } catch (e) {
          handle.stopped = true;
          resolve(false);
        }
      });
    });

    return handle;
  }

  /** Reproduce un efecto de sonido por nombre. */
  function sfx(name, options) {
    if (!canPlay()) return false;
    var fn = SFX_FUNCTIONS[name];
    if (!fn) return false;
    var o = normalizeOptions(options);
    try {
      return fn(o) !== false;
    } catch (e) {
      return false;
    }
  }

  global.MariangulaAudio = {
    init: init,
    resume: resume,
    isReady: isReady,
    getMuted: getMuted,
    setMuted: setMuted,
    toggleMuted: toggleMuted,
    startAmbience: startAmbience,
    stopAmbience: stopAmbience,
    setAmbienceIntensity: setAmbienceIntensity,
    startMusic: startMusic,
    stopMusic: stopMusic,
    sfx: sfx,
    preloadVoice: preloadVoice,
    preloadVoices: preloadVoices,
    playVoice: playVoice,
    stopVoice: stopVoice,
    update: update
  };

})(typeof window !== 'undefined' ? window : this);