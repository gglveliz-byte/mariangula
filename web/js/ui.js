/**
 * @file web/js/ui.js
 * @description Interfaz cinematográfica de "Mariangula: La Pesadilla - Acto I".
 *              Construye todo el DOM desde JavaScript y expone window.MariangulaUI.
 *              Sin dependencias, sin frameworks y sin emojis.
 * @module Web / GameUI
 * @dependencies []
 */

(function (window, document) {
  'use strict';

  if (!window || !document) return;

  // Evita duplicar la interfaz si el archivo se carga dos veces.
  if (window.MariangulaUI && typeof window.MariangulaUI.init === 'function' && window.MariangulaUI.elements) {
    return;
  }

  var STATE = {
    initialized: false,
    bootQueued: false,
    chapter: 'Acto I',
    muted: false,
    startOnStart: null,
    startFocusTimer: 0,
    startPointerTimer: 0,
    loadingPct: 0,
    loadingMsg: 'Preparando la función',
    prompt: null,
    actionPressed: false,
    runActive: false,
    pauseTimer: 0,
    flashTimer: 0,
    blackoutTimer: 0,
    blackoutHideTimer: 0,
    dialogue: null,
    dialogueToken: 0,
    titleCard: null,
    titleCardToken: 0,
    chapterEnd: null,
    cinematic: null,
    cinematicToken: 0,
    splash: null,
    splashToken: 0
  };

  var E = {};
  var muteCallbacks = new Set();
  var api = null;

  /* ==========================================================================
     Construccion del DOM
     ========================================================================== */

  function buildRoot() {
    var root = document.createElement('div');
    root.id = 'mg-ui';
    root.className = 'mg-ui';
    root.innerHTML = [
      '<div class="mg-loading" id="mg-loading" role="dialog" aria-modal="true" aria-label="Cargando" aria-hidden="true" hidden>',
      '  <div class="mg-loading__inner">',
      '    <p class="mg-loading__brand">Mariangula</p>',
      '    <h2 class="mg-loading__msg" id="mg-loading-msg">Preparando la función</h2>',
      '    <div class="mg-loading__track" id="mg-loading-track" role="progressbar" aria-label="Progreso de carga" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">',
      '      <span class="mg-loading__fill" id="mg-loading-fill"></span>',
      '    </div>',
      '    <div class="mg-loading__meta">',
      '      <span class="mg-loading__pct" id="mg-loading-pct">0%</span>',
      '      <span class="mg-loading__chapter" id="mg-loading-chapter">Acto I</span>',
      '    </div>',
      '  </div>',
      '</div>',

      '<section class="mg-start" id="mg-start" role="dialog" aria-modal="true" aria-labelledby="mg-start-title" aria-hidden="true" hidden>',
      '  <div class="mg-start__art" aria-hidden="true">',
      '    <div class="mg-start__stars"></div>',
      '    <div class="mg-start__sun"></div>',
      '    <div class="mg-start__ridge mg-start__ridge--far"></div>',
      '    <div class="mg-start__ridge mg-start__ridge--mid"></div>',
      '    <div class="mg-start__ridge mg-start__ridge--near"></div>',
      '    <div class="mg-start__grain"></div>',
      '    <div class="mg-start__shade"></div>',
      '  </div>',
      '  <div class="mg-start__frame">',
      '    <header class="mg-start__header">',
      '      <span class="mg-start__wordmark">Mariangula</span>',
      '      <span class="mg-start__header-line" aria-hidden="true"></span>',
      '      <span class="mg-start__header-mark" aria-hidden="true"></span>',
      '    </header>',
      '    <div class="mg-start__content">',
      '      <p class="mg-start__chapter" id="mg-start-chapter">Acto I</p>',
      '      <h1 class="mg-start__title" id="mg-start-title"></h1>',
      '      <span class="mg-start__rule" aria-hidden="true"></span>',
      '      <p class="mg-start__subtitle" id="mg-start-subtitle"></p>',
      '      <button class="mg-start__button" id="mg-start-button" type="button" aria-label="Comenzar la historia">',
      '        <span>Comenzar</span>',
      '        <span class="mg-start__button-line" aria-hidden="true"></span>',
      '      </button>',
      '    </div>',
      '    <footer class="mg-start__footer">',
      '      <span class="mg-start__note">',
      '        <span class="mg-start__note-icon" aria-hidden="true"></span>',
      '        Se recomienda usar audífonos',
      '      </span>',
      '      <span class="mg-start__footer-rule" aria-hidden="true"></span>',
      '    </footer>',
      '  </div>',
      '</section>',

      '<button class="mg-mute" id="mg-mute" type="button" aria-label="Silenciar audio" aria-pressed="false" title="Silenciar audio">',
      '  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">',
      '    <path d="M4 9h3l4-4v14l-4-4H4z" fill="currentColor" fill-opacity="0.12"></path>',
      '    <path class="mg-mute__waves" d="M15.5 9.4c.8.9 1.2 1.7 1.2 2.6s-.4 1.7-1.2 2.6"></path>',
      '    <path class="mg-mute__waves" d="M18.2 7.2c1.4 1.5 2.1 3.1 2.1 4.8s-.7 3.3-2.1 4.8"></path>',
      '    <path class="mg-mute__slash" d="M4 20L20 4"></path>',
      '  </svg>',
      '</button>',

      '<section class="mg-hud" id="mg-hud" aria-label="Información de la partida" aria-hidden="true" hidden>',
      '  <div class="mg-hud__left">',
      '    <p class="mg-hud__chapter" id="mg-hud-chapter">Acto I</p>',
      '    <div class="mg-hud__objective" aria-live="polite">',
      '      <p class="mg-hud__kicker">Objetivo</p>',
      '      <h2 class="mg-hud__title" id="mg-hud-objective">La noche comienza</h2>',
      '      <p class="mg-hud__hint" id="mg-hud-hint" hidden></p>',
      '    </div>',
      '    <div class="mg-hud__progress" id="mg-hud-progress" role="progressbar" aria-label="Progreso de la misión" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden>',
      '      <span class="mg-hud__progress-fill" id="mg-hud-progress-fill"></span>',
      '    </div>',
      '  </div>',
      '  <div class="mg-hud__right">',
      '    <div class="mg-hud__stats">',
      '      <span class="mg-chip mg-chip--coins" id="mg-coins" role="img" aria-label="Sucres: 0">',
      '        <span class="mg-coin" aria-hidden="true"><span class="mg-coin__mark">S</span></span>',
      '        <span class="mg-chip__value" id="mg-coins-value">0</span>',
      '      </span>',
      '      <span class="mg-chip mg-chip--clock" id="mg-clock" role="img" aria-label="Hora: sin definir">',
      '        <span class="mg-clock" id="mg-clock-icon" aria-hidden="true">',
      '          <i class="mg-clock__hand mg-clock__hand--hour"></i>',
      '          <i class="mg-clock__hand mg-clock__hand--minute"></i>',
      '          <i class="mg-clock__pin"></i>',
      '        </span>',
      '        <span class="mg-chip__value" id="mg-clock-value">--:--</span>',
      '      </span>',
      '    </div>',
      '    <div class="mg-compass" id="mg-compass" role="img" aria-label="Brújula: 0 grados" hidden>',
      '      <span class="mg-compass__ticks" aria-hidden="true"></span>',
      '      <span class="mg-compass__needle" id="mg-compass-needle" aria-hidden="true">',
      '        <i class="mg-compass__north"></i>',
      '        <i class="mg-compass__south"></i>',
      '      </span>',
      '      <span class="mg-compass__north-label" aria-hidden="true">N</span>',
      '      <span class="mg-compass__distance" id="mg-compass-distance" aria-hidden="true" hidden></span>',
      '    </div>',
      '  </div>',
      '</section>',

      '<div class="mg-controls" id="mg-controls" role="group" aria-label="Controles táctiles">',
      '  <div class="mg-joy" id="mg-joy-base" aria-hidden="true">',
      '    <div class="mg-joy__thumb" id="mg-joy-thumb"></div>',
      '  </div>',
      '  <div class="mg-controls__right">',
      '    <button class="mg-ctl mg-ctl--camera" id="mg-camera" type="button" aria-label="Cambiar cámara">',
      '      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">',
      '        <path d="M4 8h3l1.4-2h7.2L17 8h3v10H4z"></path>',
      '        <circle cx="12" cy="13" r="3.2"></circle>',
      '      </svg>',
      '    </button>',
      '    <button class="mg-ctl mg-ctl--run" id="mg-run" type="button" aria-label="Alternar carrera" aria-pressed="false">',
      '      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">',
      '        <path d="M4 7l5 5-5 5"></path>',
      '        <path d="M11 7l5 5-5 5"></path>',
      '      </svg>',
      '      <span class="mg-ctl__label">Correr</span>',
      '    </button>',
      '    <button class="mg-ctl mg-ctl--action" id="mg-action" type="button" aria-label="Acción">',
      '      <span class="mg-ctl__diamond" aria-hidden="true"></span>',
      '      <span class="mg-ctl__label">Acción</span>',
      '    </button>',
      '  </div>',
      '</div>',

      '<div class="mg-prompt" id="mg-prompt" aria-hidden="true" hidden>',
      '  <button class="mg-prompt__button" id="mg-prompt-btn" type="button">',
      '    <span class="mg-prompt__mark" aria-hidden="true"></span>',
      '    <span class="mg-prompt__label" id="mg-prompt-label">Interactuar</span>',
      '    <kbd class="mg-prompt__key" id="mg-prompt-key">E</kbd>',
      '  </button>',
      '</div>',

      '<section class="mg-dialogue" id="mg-dialogue" role="dialog" aria-modal="true" aria-label="Diálogo" aria-live="polite" aria-hidden="true" hidden>',
      '  <div class="mg-dialogue__panel" id="mg-dialogue-panel" tabindex="-1">',
      '    <div class="mg-dialogue__meta">',
      '      <p class="mg-dialogue__speaker" id="mg-dialogue-speaker"></p>',
      '      <span class="mg-dialogue__count" id="mg-dialogue-count" aria-hidden="true"></span>',
      '    </div>',
      '    <p class="mg-dialogue__text" id="mg-dialogue-text"></p>',
      '    <div class="mg-dialogue__footer">',
      '      <span class="mg-dialogue__hint">',
      '        <span class="mg-dialogue__caret" aria-hidden="true"></span>',
      '        Toca para continuar',
      '        <kbd class="mg-dialogue__key">Enter</kbd>',
      '      </span>',
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="mg-titlecard" id="mg-titlecard" role="dialog" aria-modal="true" aria-label="Capítulo" tabindex="-1" aria-hidden="true" hidden>',
      '  <div class="mg-titlecard__content">',
      '    <p class="mg-titlecard__kicker" id="mg-titlecard-kicker"></p>',
      '    <span class="mg-titlecard__rule" aria-hidden="true"></span>',
      '    <h2 class="mg-titlecard__title" id="mg-titlecard-title"></h2>',
      '    <p class="mg-titlecard__subtitle" id="mg-titlecard-subtitle"></p>',
      '    <span class="mg-titlecard__timer" aria-hidden="true"><span id="mg-titlecard-timer"></span></span>',
      '  </div>',
      '</section>',

      '<div class="mg-pause" id="mg-pause" role="status" aria-live="polite" aria-hidden="true" hidden>',
      '  <div class="mg-pause__content">',
      '    <span class="mg-pause__bars" aria-hidden="true"><i></i><i></i></span>',
      '    <p class="mg-pause__label">Pausa</p>',
      '  </div>',
      '</div>',

      '<section class="mg-end" id="mg-end" role="dialog" aria-modal="true" aria-labelledby="mg-end-title" aria-hidden="true" hidden>',
      '  <div class="mg-end__content">',
      '    <p class="mg-end__kicker" id="mg-end-kicker"></p>',
      '    <span class="mg-end__rule" aria-hidden="true"></span>',
      '    <h2 class="mg-end__title" id="mg-end-title"></h2>',
      '    <p class="mg-end__quote" id="mg-end-quote"></p>',
      '    <div class="mg-end__actions">',
      '      <button class="mg-btn mg-btn--primary" id="mg-end-continue" type="button">Continuar</button>',
      '      <button class="mg-btn mg-btn--ghost" id="mg-end-restart" type="button">Volver a comenzar</button>',
      '    </div>',
      '  </div>',
      '</section>',

      '<div class="mg-toasts" id="mg-toasts" role="region" aria-label="Avisos" aria-live="polite"></div>',
      '<div class="mg-flash" id="mg-flash" aria-hidden="true"></div>',
      '<div class="mg-blackout" id="mg-blackout" aria-hidden="true" hidden></div>'
    ].join('\n');

    document.body.appendChild(root);
    return root;
  }

  function cacheElements() {
    E.root = document.getElementById('mg-ui');
    E.loading = document.getElementById('mg-loading');
    E.loadingMsg = document.getElementById('mg-loading-msg');
    E.loadingTrack = document.getElementById('mg-loading-track');
    E.loadingFill = document.getElementById('mg-loading-fill');
    E.loadingPct = document.getElementById('mg-loading-pct');
    E.loadingChapter = document.getElementById('mg-loading-chapter');
    E.start = document.getElementById('mg-start');
    E.startChapter = document.getElementById('mg-start-chapter');
    E.startTitle = document.getElementById('mg-start-title');
    E.startSubtitle = document.getElementById('mg-start-subtitle');
    E.startButton = document.getElementById('mg-start-button');
    E.mute = document.getElementById('mg-mute');
    E.hud = document.getElementById('mg-hud');
    E.hudChapter = document.getElementById('mg-hud-chapter');
    E.hudObjective = document.getElementById('mg-hud-objective');
    E.hudHint = document.getElementById('mg-hud-hint');
    E.hudProgress = document.getElementById('mg-hud-progress');
    E.hudProgressFill = document.getElementById('mg-hud-progress-fill');
    E.coins = document.getElementById('mg-coins');
    E.coinsValue = document.getElementById('mg-coins-value');
    E.clock = document.getElementById('mg-clock');
    E.clockIcon = document.getElementById('mg-clock-icon');
    E.clockValue = document.getElementById('mg-clock-value');
    E.compass = document.getElementById('mg-compass');
    E.compassNeedle = document.getElementById('mg-compass-needle');
    E.compassDistance = document.getElementById('mg-compass-distance');
    E.controls = document.getElementById('mg-controls');
    E.joyBase = document.getElementById('mg-joy-base');
    E.joyThumb = document.getElementById('mg-joy-thumb');
    E.actionButton = document.getElementById('mg-action');
    E.runButton = document.getElementById('mg-run');
    E.cameraButton = document.getElementById('mg-camera');
    E.prompt = document.getElementById('mg-prompt');
    E.promptButton = document.getElementById('mg-prompt-btn');
    E.promptLabel = document.getElementById('mg-prompt-label');
    E.promptKey = document.getElementById('mg-prompt-key');
    E.dialogue = document.getElementById('mg-dialogue');
    E.dialoguePanel = document.getElementById('mg-dialogue-panel');
    E.dialogueSpeaker = document.getElementById('mg-dialogue-speaker');
    E.dialogueCount = document.getElementById('mg-dialogue-count');
    E.dialogueText = document.getElementById('mg-dialogue-text');
    E.titleCard = document.getElementById('mg-titlecard');
    E.titleCardKicker = document.getElementById('mg-titlecard-kicker');
    E.titleCardTitle = document.getElementById('mg-titlecard-title');
    E.titleCardSubtitle = document.getElementById('mg-titlecard-subtitle');
    E.titleCardTimer = document.getElementById('mg-titlecard-timer');
    E.pause = document.getElementById('mg-pause');
    E.end = document.getElementById('mg-end');
    E.endKicker = document.getElementById('mg-end-kicker');
    E.endTitle = document.getElementById('mg-end-title');
    E.endQuote = document.getElementById('mg-end-quote');
    E.endContinue = document.getElementById('mg-end-continue');
    E.endRestart = document.getElementById('mg-end-restart');
    E.toasts = document.getElementById('mg-toasts');
    E.flash = document.getElementById('mg-flash');
    E.blackout = document.getElementById('mg-blackout');
  }

  function bindEvents() {
    E.startButton.addEventListener('click', handleStartClick);
    E.mute.addEventListener('click', handleMuteClick);
    E.promptButton.addEventListener('click', handlePromptClick);
    E.runButton.addEventListener('click', handleRunClick);
    E.cameraButton.addEventListener('click', handleCameraClick);
    E.endContinue.addEventListener('click', function () {
      handleChapterEndChoice('continue');
    });
    E.endRestart.addEventListener('click', function () {
      handleChapterEndChoice('restart');
    });
    E.dialogue.addEventListener('click', handleDialogueClick);
    E.titleCard.addEventListener('click', function () {
      if (STATE.titleCard && STATE.titleCard.active) {
        finishTitleCard(STATE.titleCard.token);
      }
    });

    bindActionPress();

    [E.actionButton, E.runButton, E.cameraButton, E.promptButton].forEach(function (button) {
      button.addEventListener('contextmenu', function (event) {
        event.preventDefault();
      });
    });
  }

  function applyInitialState() {
    E.loadingFill.style.width = '0%';
    E.loadingPct.textContent = '0%';
    E.loadingMsg.textContent = STATE.loadingMsg;
    E.loadingTrack.setAttribute('aria-valuenow', '0');
    E.loadingTrack.setAttribute('aria-valuetext', '0%');
    applyChapterToUI();
    E.hudHint.hidden = true;
    E.hudProgress.hidden = true;
    E.compass.hidden = true;
    setCoins(0);
    setClock('--:--');
    setMuted(STATE.muted);
  }

  /* ==========================================================================
     Utilidades
     ========================================================================== */

  function init() {
    if (!document.body) {
      if (!STATE.bootQueued) {
        STATE.bootQueued = true;
        document.addEventListener('DOMContentLoaded', function onReady() {
          STATE.bootQueued = false;
          init();
        }, { once: true });
      }
      return api;
    }

    if (STATE.initialized && E.root && E.root.isConnected) {
      return api;
    }

    var existing = document.getElementById('mg-ui');
    if (existing) existing.remove();

    E.root = buildRoot();
    cacheElements();
    bindEvents();

    document.documentElement.classList.add('mg-ui-open');
    document.body.classList.add('mg-ui-open');

    STATE.initialized = true;
    applyInitialState();
    return api;
  }

  function ensureInit() {
    if (!STATE.initialized || !E.root || !E.root.isConnected) {
      init();
    }
    return !!(STATE.initialized && E.root && E.root.isConnected);
  }

  function safeCall(fn, arg) {
    if (typeof fn !== 'function') return undefined;
    try {
      return fn(arg);
    } catch (error) {
      if (window.console && typeof window.console.error === 'function') {
        window.console.error('[MariangulaUI]', error);
      }
      return undefined;
    }
  }

  function focusElement(element) {
    if (!element || typeof element.focus !== 'function') return;
    try {
      element.focus({ preventScroll: true });
    } catch (error) {
      try {
        element.focus();
      } catch (ignored) {
        // Sin foco disponible.
      }
    }
  }

  function clampNumber(value, min, max) {
    if (value < min) return min;
    if (value > max) return max;
    return value;
  }

  function prefersReducedMotion() {
    return !!(
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function motionDuration(ms, fallback) {
    var numeric = Number(ms);
    var base = isFinite(numeric) && numeric >= 0 ? numeric : fallback;
    return prefersReducedMotion() ? Math.min(base, 120) : base;
  }

  function emit(name, detail) {
    var event;
    try {
      event = new CustomEvent(name, {
        detail: detail || {},
        bubbles: false,
        cancelable: false
      });
      window.dispatchEvent(event);
    } catch (error) {
      if (document.createEvent) {
        try {
          event = document.createEvent('CustomEvent');
          event.initCustomEvent(name, false, false, detail || {});
          window.dispatchEvent(event);
        } catch (ignored) {
          // Navegador sin CustomEvent.
        }
      }
    }
  }

  function showLayer(layer, forceEntrance) {
    if (!layer) return;
    if (layer._mgHideTimer) {
      window.clearTimeout(layer._mgHideTimer);
      layer._mgHideTimer = 0;
    }
    var wasVisible = !layer.hidden && layer.classList.contains('is-visible');
    layer.hidden = false;
    layer.setAttribute('aria-hidden', 'false');
    if (wasVisible && !forceEntrance) return;
    layer.classList.remove('is-visible');
    // Fuerza un reflow para reiniciar animaciones y transiciones.
    void layer.offsetWidth;
    layer.classList.add('is-visible');
  }

  function hideLayer(layer, delay) {
    if (!layer) return;
    if (layer._mgHideTimer) {
      window.clearTimeout(layer._mgHideTimer);
      layer._mgHideTimer = 0;
    }
    layer.classList.remove('is-visible');
    layer.setAttribute('aria-hidden', 'true');
    layer._mgHideTimer = window.setTimeout(function () {
      layer.hidden = true;
      layer._mgHideTimer = 0;
    }, typeof delay === 'number' ? delay : 420);
  }

  function toCssImage(value) {
    if (typeof value !== 'string') return '';
    var trimmed = value.trim();
    if (!trimmed) return '';
    if (
      trimmed === 'none' ||
      /^(url|image-set|linear-gradient|radial-gradient|conic-gradient|repeating-linear-gradient|repeating-radial-gradient)\(/i.test(trimmed)
    ) {
      return trimmed;
    }
    return 'url("' + trimmed.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '")';
  }

  function isInteractiveTarget(target) {
    if (!target || !target.tagName) return false;
    var tag = String(target.tagName).toUpperCase();
    return (
      tag === 'BUTTON' ||
      tag === 'A' ||
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target.isContentEditable === true
    );
  }

  function padNumber(value) {
    return value < 10 ? '0' + value : String(value);
  }

  function normalizeDialogueDuration(value) {
    var duration = Number(value);
    if (!isFinite(duration) || duration <= 0) return 0;
    // Comodidad de integración: 4 = cuatro segundos, 4000 = cuatro segundos.
    return duration < 50 ? duration * 1000 : duration;
  }

  function formatCoins(value) {
    var number = Math.max(0, Math.round(Number(value) || 0));
    try {
      return number.toLocaleString('es-PE');
    } catch (error) {
      return String(number);
    }
  }

  /* ==========================================================================
     Pantalla de inicio y carga
     ========================================================================== */

  function renderStartTitle(rawTitle) {
    var title = String(rawTitle || 'Mariangula: La Pesadilla').trim();
    var separator = title.indexOf(':');
    var mainText = separator > 0 ? title.slice(0, separator).trim() : title;
    var secondText = separator > 0 ? title.slice(separator + 1).trim() : '';

    E.startTitle.textContent = '';
    E.startTitle.setAttribute('aria-label', title);

    var main = document.createElement('span');
    main.className = 'mg-start__title-main';
    main.textContent = mainText || title;
    E.startTitle.appendChild(main);

    if (secondText) {
      var second = document.createElement('span');
      second.className = 'mg-start__title-sub';
      second.textContent = secondText;
      E.startTitle.appendChild(second);
    }
  }

  function applyStartPoster(poster) {
    if (typeof poster === 'string') {
      var cssImage = toCssImage(poster);
      if (cssImage) {
        E.start.style.setProperty('--mg-poster', cssImage);
      } else {
        E.start.style.removeProperty('--mg-poster');
      }
    }

    var posterValue = '';
    try {
      var computed = window.getComputedStyle(E.start);
      posterValue =
        computed.getPropertyValue('--mg-poster').trim() ||
        computed.getPropertyValue('--poster-url').trim();
    } catch (error) {
      posterValue = '';
    }

    var hasPoster = !!posterValue && posterValue !== 'none' && posterValue !== 'initial';
    E.start.classList.toggle('has-poster', hasPoster);
  }

  function hudChapterLabel(chapter) {
    if (!chapter) return '';
    if (chapter.length > 32) {
      var pieces = chapter.split(/\s*[·—–]\s*/);
      if (pieces.length > 1 && pieces[0].trim()) {
        return pieces[0].trim();
      }
    }
    return chapter;
  }

  function applyChapterToUI() {
    var chapter = STATE.chapter || '';
    var hudChapter = hudChapterLabel(chapter);
    if (E.hudChapter) {
      E.hudChapter.textContent = hudChapter;
      E.hudChapter.hidden = !hudChapter;
    }
    if (E.loadingChapter) {
      E.loadingChapter.textContent = chapter;
      E.loadingChapter.hidden = !chapter;
    }
    if (E.startChapter) {
      E.startChapter.textContent = chapter;
      E.startChapter.hidden = !chapter;
    }
  }

  function setChapter(chapter) {
    if (!ensureInit()) return;
    STATE.chapter = chapter === null || chapter === undefined ? '' : String(chapter).trim();
    applyChapterToUI();
  }

  function showStart(options) {
    if (!ensureInit()) return;
    var opts = options || {};
    var title = typeof opts.title === 'string' && opts.title.trim()
      ? opts.title.trim()
      : 'Mariangula: La Pesadilla';
    var subtitle = typeof opts.subtitle === 'string'
      ? opts.subtitle.trim()
      : 'La Venta y la Desobediencia';

    if (typeof opts.chapter === 'string' && opts.chapter.trim()) {
      STATE.chapter = opts.chapter.trim();
    }
    applyChapterToUI();

    STATE.startOnStart = typeof opts.onStart === 'function' ? opts.onStart : null;
    if (STATE.startFocusTimer) {
      window.clearTimeout(STATE.startFocusTimer);
      STATE.startFocusTimer = 0;
    }
    if (STATE.startPointerTimer) {
      window.clearTimeout(STATE.startPointerTimer);
      STATE.startPointerTimer = 0;
    }
    E.start.style.pointerEvents = '';

    renderStartTitle(title);
    E.startSubtitle.textContent = subtitle;
    E.startSubtitle.hidden = !subtitle;
    E.startButton.disabled = false;
    applyStartPoster(opts.poster);

    showLayer(E.start, true);
    STATE.startFocusTimer = window.setTimeout(function () {
      STATE.startFocusTimer = 0;
      if (!E.start.hidden && E.start.classList.contains('is-visible')) {
        focusElement(E.startButton);
      }
    }, 120);
  }

  function hideStart() {
    if (!ensureInit()) return;
    if (E.start.hidden) return;
    if (STATE.startFocusTimer) {
      window.clearTimeout(STATE.startFocusTimer);
      STATE.startFocusTimer = 0;
    }
    if (STATE.startPointerTimer) {
      window.clearTimeout(STATE.startPointerTimer);
      STATE.startPointerTimer = 0;
    }
    STATE.startOnStart = null;
    E.startButton.disabled = false;
    if (document.activeElement === E.startButton) {
      E.startButton.blur();
    }
    // Mantiene la portada absorbiendo clics durante el fundido para evitar
    // que un doble toque alcance la escena que acaba de comenzar.
    E.start.style.pointerEvents = 'auto';
    STATE.startPointerTimer = window.setTimeout(function () {
      STATE.startPointerTimer = 0;
      E.start.style.pointerEvents = '';
    }, prefersReducedMotion() ? 80 : 660);
    hideLayer(E.start, 640);
  }

  function handleStartClick() {
    if (E.startButton.disabled) return;
    var callback = STATE.startOnStart;
    if (typeof callback !== 'function') return;
    E.startButton.disabled = true;
    // La portada se retira sola para que el juego no dependa de una llamada
    // extra a hideStart(); el metodo sigue disponible para cortes manuales.
    hideStart();
    safeCall(callback);
  }

  function showLoading() {
    if (!ensureInit()) return;
    showLayer(E.loading);
  }

  function setLoading(pct, msg) {
    if (!ensureInit()) return;

    var message = STATE.loadingMsg;
    if (typeof msg === 'string' && msg.length) {
      message = msg;
      E.loadingMsg.textContent = msg;
    }

    var numeric = Number(pct);
    if (pct !== null && pct !== undefined && pct !== '' && isFinite(numeric)) {
      var value = clampNumber(Math.round(numeric), 0, 100);
      STATE.loadingPct = value;
      E.loadingFill.style.width = value + '%';
      E.loadingPct.textContent = value + '%';
      E.loadingTrack.setAttribute('aria-valuenow', String(value));
    }

    STATE.loadingMsg = message;
    E.loadingTrack.setAttribute(
      'aria-valuetext',
      STATE.loadingPct + '%' + (message ? ', ' + message : '')
    );
  }

  function hideLoading() {
    if (!ensureInit()) return;
    hideLayer(E.loading, 520);
  }

  /* ==========================================================================
     HUD
     ========================================================================== */

  function showHUD() {
    if (!ensureInit()) return;
    E.root.classList.add('mg-hud-on');
    showLayer(E.hud);
  }

  function hideHUD() {
    if (!ensureInit()) return;
    E.root.classList.remove('mg-hud-on');
    hidePrompt();
    hideLayer(E.hud, 440);
  }

  function setObjective(title, hint) {
    if (!ensureInit()) return;
    if (title !== null && title !== undefined) {
      E.hudObjective.textContent = String(title);
    }
    if (hint !== null && hint !== undefined) {
      var hintText = String(hint);
      E.hudHint.textContent = hintText;
      E.hudHint.hidden = !hintText;
    }
  }

  function setCoins(value) {
    if (!ensureInit()) return;
    var text = formatCoins(value);
    E.coinsValue.textContent = text;
    E.coins.setAttribute('aria-label', 'Sucres: ' + text);
    E.coins.classList.remove('is-updated');
    void E.coins.offsetWidth;
    E.coins.classList.add('is-updated');
  }

  function setClock(text) {
    if (!ensureInit()) return;
    var clockText = text === null || text === undefined ? '' : String(text).trim();
    E.clockValue.textContent = clockText || '--:--';
    E.clock.setAttribute('aria-label', 'Hora: ' + (clockText || 'sin definir'));

    var match = clockText.match(/(\d{1,2})[:.](\d{1,2})\s*(a\.?\s*m\.?|p\.?\s*m\.?|am|pm)?/i);
    if (!match) {
      E.clockIcon.style.setProperty('--mg-clock-hour', '0deg');
      E.clockIcon.style.setProperty('--mg-clock-minute', '0deg');
      return;
    }

    var hours = parseInt(match[1], 10) % 12;
    var minutes = clampNumber(parseInt(match[2], 10) || 0, 0, 59);
    var suffix = (match[3] || '').toLowerCase().replace(/\./g, '');
    if (suffix.charAt(0) === 'p') {
      hours += 12;
    }

    var hourDegrees = (hours % 12) * 30 + minutes * 0.5;
    var minuteDegrees = minutes * 6;
    E.clockIcon.style.setProperty('--mg-clock-hour', hourDegrees + 'deg');
    E.clockIcon.style.setProperty('--mg-clock-minute', minuteDegrees + 'deg');
  }

  function setCompass(angleDeg, visible, distanceMetres) {
    if (!ensureInit()) return;
    var angle = Number(angleDeg);
    if (!isFinite(angle)) angle = 0;
    angle = ((angle % 360) + 360) % 360;

    E.compass.style.setProperty('--mg-compass-angle', angle + 'deg');
    E.compassNeedle.style.transform = 'rotate(' + angle + 'deg)';

    var directions = [
      'norte', 'noreste', 'este', 'sureste',
      'sur', 'suroeste', 'oeste', 'noroeste'
    ];
    var direction = directions[Math.round(angle / 45) % 8];
    var hasDistance = typeof distanceMetres === 'number' && isFinite(distanceMetres) && distanceMetres >= 0;
    var metres = hasDistance ? Math.round(distanceMetres) : 0;
    E.compassDistance.hidden = !hasDistance;
    E.compassDistance.textContent = hasDistance ? metres + ' m' : '';
    E.compass.setAttribute(
      'aria-label',
      'Brújula: ' + Math.round(angle) + ' grados, ' + direction +
        (hasDistance ? '. Objetivo a ' + metres + ' metros' : '')
    );

    if (visible === true) {
      E.compass.hidden = false;
    } else if (visible === false) {
      E.compass.hidden = true;
    }
  }

  function setProgress(value) {
    if (!ensureInit()) return;

    if (value === null || value === undefined || value === '') {
      E.hudProgress.hidden = true;
      return;
    }

    var numeric = Number(value);
    if (!isFinite(numeric)) {
      E.hudProgress.hidden = true;
      return;
    }

    var progress = clampNumber(numeric, 0, 1);
    E.hudProgress.hidden = false;
    E.hudProgressFill.style.transform = 'scaleX(' + progress + ')';
    E.hudProgress.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
  }

  /* ==========================================================================
     Prompt y controles
     ========================================================================== */

  function showPrompt(label, keyLabel) {
    if (!ensureInit()) return;
    var promptLabel = label === null || label === undefined ? 'Interactuar' : String(label);
    var promptKey = keyLabel === null || keyLabel === undefined ? 'E' : String(keyLabel);
    promptKey = promptKey.slice(0, 8) || 'E';

    STATE.prompt = { label: promptLabel, key: promptKey };
    E.promptLabel.textContent = promptLabel;
    E.promptKey.textContent = promptKey;
    E.promptButton.setAttribute(
      'aria-label',
      promptLabel + (promptKey ? ', tecla ' + promptKey : '')
    );
    E.actionButton.setAttribute(
      'aria-label',
      promptLabel + (promptKey ? ', tecla ' + promptKey : '')
    );
    E.root.classList.add('mg-has-prompt');
    showLayer(E.prompt);
  }

  function hidePrompt() {
    if (!ensureInit()) return;
    STATE.prompt = null;
    E.root.classList.remove('mg-has-prompt');
    E.actionButton.setAttribute('aria-label', 'Acción');
    hideLayer(E.prompt, 260);
  }

  function pulseActionButton() {
    if (!E.actionButton) return;
    E.actionButton.classList.remove('is-tapped');
    void E.actionButton.offsetWidth;
    E.actionButton.classList.add('is-tapped');
    window.setTimeout(function () {
      E.actionButton.classList.remove('is-tapped');
    }, 240);
  }

  function handlePromptClick(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    pulseActionButton();
    // El boton principal conserva el contrato de click y el evento mg:action.
    E.actionButton.click();
  }

  function actionDetail() {
    return {
      label: STATE.prompt ? STATE.prompt.label : 'Acción',
      key: STATE.prompt ? STATE.prompt.key : null
    };
  }

  function bindActionPress() {
    E.actionButton.addEventListener('pointerdown', function (event) {
      if (typeof event.button === 'number' && event.button !== 0) return;
      if (STATE.actionPressed) return;
      STATE.actionPressed = true;
      E.actionButton.classList.add('is-pressed');
      try {
        E.actionButton.setPointerCapture(event.pointerId);
      } catch (error) {
        // Captura de puntero opcional.
      }
      emit('mg:actiondown', actionDetail());
    });

    function releaseAction() {
      if (!STATE.actionPressed) return;
      STATE.actionPressed = false;
      E.actionButton.classList.remove('is-pressed');
      emit('mg:actionup', actionDetail());
    }

    E.actionButton.addEventListener('pointerup', releaseAction);
    E.actionButton.addEventListener('pointercancel', releaseAction);
    E.actionButton.addEventListener('lostpointercapture', releaseAction);
    E.actionButton.addEventListener('click', function () {
      emit('mg:action', actionDetail());
    });
  }

  function handleRunClick() {
    STATE.runActive = !STATE.runActive;
    E.runButton.classList.toggle('is-active', STATE.runActive);
    E.runButton.setAttribute('aria-pressed', STATE.runActive ? 'true' : 'false');
    emit('mg:run', { active: STATE.runActive });
  }

  function handleCameraClick() {
    emit('mg:camera', {});
  }

  /* ==========================================================================
     Diálogo
     ========================================================================== */

  function stopDialogueVoice() {
    var engine = window.MariangulaAudio;
    if (engine && typeof engine.stopVoice === 'function') engine.stopVoice();
  }

  function playDialogueVoice(line) {
    if (!line || !line.voice) return;
    var engine = window.MariangulaAudio;
    if (engine && typeof engine.playVoice === 'function') {
      engine.playVoice(line.voice, { volume: line.gain || 1 });
    }
  }

  function stopDialogueRuntime(dialogue) {
    if (!dialogue) return;
    stopDialogueVoice();
    if (dialogue.timer) {
      window.clearTimeout(dialogue.timer);
      dialogue.timer = 0;
    }
    if (dialogue.focusTimer) {
      window.clearTimeout(dialogue.focusTimer);
      dialogue.focusTimer = 0;
    }
    if (dialogue.keyHandler) {
      window.removeEventListener('keydown', dialogue.keyHandler);
      dialogue.keyHandler = null;
    }
    dialogue.active = false;
  }

  function showDialogue(lines, onDone) {
    if (!ensureInit()) return;

    if (STATE.dialogue) {
      stopDialogueRuntime(STATE.dialogue);
    }

    var source = Array.isArray(lines) ? lines : [];
    var items = [];
    for (var i = 0; i < source.length; i += 1) {
      var raw = source[i];
      if (raw === null || raw === undefined) continue;

      if (typeof raw === 'string') {
        items.push({ speaker: '', text: raw, duration: 0 });
        continue;
      }

      if (typeof raw === 'object') {
        items.push({
          speaker: raw.speaker === null || raw.speaker === undefined ? '' : String(raw.speaker),
          text: raw.text === null || raw.text === undefined ? '' : String(raw.text),
          voice: raw.voice === null || raw.voice === undefined ? '' : String(raw.voice),
          gain: raw.gain === null || raw.gain === undefined ? 1 : Math.max(0.2, Number(raw.gain) || 1),
          duration: normalizeDialogueDuration(raw.duration)
        });
      }
    }

    var dialogue = {
      active: true,
      token: STATE.dialogueToken += 1,
      index: 0,
      lines: items,
      onDone: typeof onDone === 'function' ? onDone : null,
      timer: 0,
      focusTimer: 0,
      keyHandler: null,
      lastAdvance: 0,
      finished: false
    };
    STATE.dialogue = dialogue;

    hidePrompt();

    if (!items.length) {
      dialogue.active = false;
      dialogue.finished = true;
      E.root.classList.remove('mg-dialogue-on');
      hideLayer(E.dialogue, 0);
      window.setTimeout(function () {
        safeCall(dialogue.onDone);
        dialogue.onDone = null;
      }, 0);
      return;
    }

    E.root.classList.add('mg-dialogue-on');
    showLayer(E.dialogue);
    renderDialogueLine(dialogue);

    dialogue.focusTimer = window.setTimeout(function () {
      dialogue.focusTimer = 0;
      if (STATE.dialogue === dialogue && dialogue.active) {
        focusElement(E.dialoguePanel);
      }
    }, 80);

    dialogue.keyHandler = function (event) {
      if (event.defaultPrevented || event.repeat) return;
      var isAdvanceKey =
        event.key === 'Enter' ||
        event.key === ' ' ||
        event.key === 'Spacebar' ||
        event.code === 'Space';
      if (!isAdvanceKey) return;
      if (isInteractiveTarget(event.target)) return;
      event.preventDefault();
      advanceDialogue(dialogue.token);
    };
    window.addEventListener('keydown', dialogue.keyHandler);
  }

  function renderDialogueLine(dialogue) {
    var line = dialogue.lines[dialogue.index];
    if (!line) return;

    E.dialogueSpeaker.textContent = line.speaker;
    E.dialogueSpeaker.hidden = !line.speaker;
    E.dialogueText.textContent = line.text;
    E.dialogueCount.textContent =
      padNumber(dialogue.index + 1) + ' / ' + padNumber(dialogue.lines.length);
    E.dialogue.setAttribute(
      'aria-label',
      line.speaker ? 'Diálogo con ' + line.speaker : 'Diálogo'
    );

    stopDialogueVoice();
    playDialogueVoice(line);

    if (dialogue.timer) {
      window.clearTimeout(dialogue.timer);
      dialogue.timer = 0;
    }

    if (line.duration > 0) {
      dialogue.timer = window.setTimeout(function () {
        advanceDialogue(dialogue.token);
      }, line.duration);
    }
  }

  function advanceDialogue(token) {
    var dialogue = STATE.dialogue;
    if (!dialogue || !dialogue.active || dialogue.token !== token || dialogue.finished) {
      return;
    }

    var now = Date.now();
    if (now - dialogue.lastAdvance < 100) return;
    dialogue.lastAdvance = now;

    if (dialogue.timer) {
      window.clearTimeout(dialogue.timer);
      dialogue.timer = 0;
    }

    if (dialogue.index < dialogue.lines.length - 1) {
      dialogue.index += 1;
      renderDialogueLine(dialogue);
      return;
    }

    finishDialogue(token);
  }

  function finishDialogue(token) {
    var dialogue = STATE.dialogue;
    if (!dialogue || dialogue.token !== token || dialogue.finished) return;

    dialogue.finished = true;
    stopDialogueRuntime(dialogue);

    E.root.classList.remove('mg-dialogue-on');
    hideLayer(E.dialogue, 340);
    E.dialoguePanel.blur();

    var callback = dialogue.onDone;
    dialogue.onDone = null;
    safeCall(callback);
  }

  function handleDialogueClick(event) {
    var dialogue = STATE.dialogue;
    if (!dialogue || !dialogue.active) return;
    if (isInteractiveTarget(event.target)) return;
    advanceDialogue(dialogue.token);
  }

  /* ==========================================================================
     Tarjeta de capitulo
     ========================================================================== */

  function showTitleCard(options) {
    if (!ensureInit()) return;
    var opts = options || {};

    if (STATE.titleCard) {
      stopTitleCardRuntime(STATE.titleCard);
    }

    var duration = Number(opts.duration);
    if (!isFinite(duration) || duration < 0) duration = 3200;

    var title = typeof opts.title === 'string' ? opts.title.trim() : '';
    var kicker = typeof opts.kicker === 'string' ? opts.kicker.trim() : '';
    var subtitle = typeof opts.subtitle === 'string' ? opts.subtitle.trim() : '';

    E.titleCardKicker.textContent = kicker;
    E.titleCardKicker.hidden = !kicker;
    E.titleCardTitle.textContent = title;
    E.titleCardTitle.hidden = !title;
    E.titleCardSubtitle.textContent = subtitle;
    E.titleCardSubtitle.hidden = !subtitle;
    E.titleCard.setAttribute('aria-label', title ? 'Capítulo: ' + title : 'Capítulo');
    E.titleCard.style.setProperty('--mg-title-card-duration', duration + 'ms');

    var titleCard = {
      active: true,
      token: STATE.titleCardToken += 1,
      onDone: typeof opts.onDone === 'function' ? opts.onDone : null,
      timer: 0,
      focusTimer: 0,
      keyHandler: null,
      finished: false
    };
    STATE.titleCard = titleCard;

    showLayer(E.titleCard, true);

    titleCard.focusTimer = window.setTimeout(function () {
      titleCard.focusTimer = 0;
      if (STATE.titleCard === titleCard && titleCard.active) {
        focusElement(E.titleCard);
      }
    }, 80);

    titleCard.keyHandler = function (event) {
      if (event.defaultPrevented || event.repeat) return;
      var isContinueKey =
        event.key === 'Enter' ||
        event.key === ' ' ||
        event.key === 'Spacebar' ||
        event.key === 'Escape' ||
        event.code === 'Space';
      if (!isContinueKey) return;
      if (isInteractiveTarget(event.target)) return;
      event.preventDefault();
      finishTitleCard(titleCard.token);
    };
    window.addEventListener('keydown', titleCard.keyHandler);

    titleCard.timer = window.setTimeout(function () {
      finishTitleCard(titleCard.token);
    }, duration);
  }

  function stopTitleCardRuntime(titleCard) {
    if (!titleCard) return;
    if (titleCard.timer) {
      window.clearTimeout(titleCard.timer);
      titleCard.timer = 0;
    }
    if (titleCard.focusTimer) {
      window.clearTimeout(titleCard.focusTimer);
      titleCard.focusTimer = 0;
    }
    if (titleCard.keyHandler) {
      window.removeEventListener('keydown', titleCard.keyHandler);
      titleCard.keyHandler = null;
    }
    titleCard.active = false;
  }

  function finishTitleCard(token) {
    var titleCard = STATE.titleCard;
    if (!titleCard || titleCard.token !== token || titleCard.finished) return;

    titleCard.finished = true;
    stopTitleCardRuntime(titleCard);
    hideLayer(E.titleCard, 560);
    E.titleCard.blur();

    var callback = titleCard.onDone;
    titleCard.onDone = null;
    safeCall(callback);
  }

  /* ==========================================================================
     Pantalla de personaje entre la cinemática y el juego
     ========================================================================== */

  function showCharacterSplash(options) {
    if (!ensureInit()) return null;
    var opts = options || {};

    var duration = Number(opts.duration);
    if (!isFinite(duration) || duration < 1200) duration = 3200;

    var image = typeof opts.image === 'string' ? opts.image.trim() : '';
    var kicker = typeof opts.kicker === 'string' ? opts.kicker.trim() : '';
    var title = typeof opts.title === 'string' ? opts.title.trim() : '';
    var subtitle = typeof opts.subtitle === 'string' ? opts.subtitle.trim() : '';
    var note = typeof opts.note === 'string' ? opts.note.trim() : '';
    var onDone = typeof opts.onDone === 'function' ? opts.onDone : null;

    if (STATE.splash && typeof STATE.splash.finish === 'function') {
      STATE.splash.finish(true, true);
    }

    var token = STATE.splashToken += 1;
    var overlay = document.createElement('section');
    overlay.className = 'mg-splash';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', title || 'Mariangula');
    overlay.setAttribute('tabindex', '-1');
    overlay.innerHTML = [
      '<div class="mg-splash__image" aria-hidden="true"></div>',
      '<div class="mg-splash__shade" aria-hidden="true"></div>',
      '<div class="mg-splash__content">',
      '  <p class="mg-splash__kicker"></p>',
      '  <h1 class="mg-splash__title"></h1>',
      '  <p class="mg-splash__subtitle"></p>',
      '  <p class="mg-splash__note"></p>',
      '</div>'
    ].join('\n');

    E.root.appendChild(overlay);

    var imageElement = overlay.querySelector('.mg-splash__image');
    var kickerElement = overlay.querySelector('.mg-splash__kicker');
    var titleElement = overlay.querySelector('.mg-splash__title');
    var subtitleElement = overlay.querySelector('.mg-splash__subtitle');
    var noteElement = overlay.querySelector('.mg-splash__note');

    if (image) imageElement.style.backgroundImage = 'url("' + image.replace(/"/g, '%22') + '")';
    kickerElement.textContent = kicker;
    kickerElement.hidden = !kicker;
    titleElement.textContent = title;
    titleElement.hidden = !title;
    subtitleElement.textContent = subtitle;
    subtitleElement.hidden = !subtitle;
    noteElement.textContent = note;
    noteElement.hidden = !note;

    var splash = {
      token: token,
      overlay: overlay,
      timer: 0,
      removeTimer: 0,
      finished: false,
      finish: null
    };
    STATE.splash = splash;

    function finish(immediate, silent) {
      if (splash.finished) return;
      splash.finished = true;
      if (splash.timer) {
        window.clearTimeout(splash.timer);
        splash.timer = 0;
      }

      overlay.classList.remove('is-visible');
      overlay.classList.add('is-leaving');

      var delay = immediate ? 0 : 520;
      splash.removeTimer = window.setTimeout(function () {
        splash.removeTimer = 0;
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        if (STATE.splash === splash) STATE.splash = null;
        if (!silent && token === STATE.splashToken) safeCall(onDone);
      }, delay);
    }
    splash.finish = finish;

    overlay.addEventListener('click', function () {
      finish(false, false);
    });

    overlay.addEventListener('keydown', function (event) {
      if (event.defaultPrevented || event.repeat) return;
      var isContinueKey =
        event.key === 'Enter' ||
        event.key === ' ' ||
        event.key === 'Spacebar' ||
        event.key === 'Escape' ||
        event.code === 'Space';
      if (!isContinueKey) return;
      event.preventDefault();
      finish(false, false);
    });

    splash.timer = window.setTimeout(function () {
      finish(false, false);
    }, duration);

    window.requestAnimationFrame(function () {
      if (STATE.splash === splash && !splash.finished) {
        overlay.classList.add('is-visible');
      }
    });

    focusElement(overlay);
    return { finish: finish };
  }

  /* ==========================================================================
     Cinematica
     ========================================================================== */

  function guessVideoType(src) {
    var path = String(src).split('#')[0].split('?')[0].toLowerCase();
    if (/\.webm$/.test(path)) return 'video/webm';
    if (/\.mp4$/.test(path)) return 'video/mp4';
    if (/\.ogv$/.test(path) || /\.ogg$/.test(path)) return 'video/ogg';
    if (/\.mov$/.test(path)) return 'video/quicktime';
    return '';
  }

  function normalizeSubtitles(subtitles) {
    var cues = [];
    if (!Array.isArray(subtitles)) return cues;

    for (var i = 0; i < subtitles.length; i += 1) {
      var raw = subtitles[i];
      if (!raw || typeof raw !== 'object') continue;

      var text = raw.text !== null && raw.text !== undefined
        ? raw.text
        : (raw.caption !== null && raw.caption !== undefined ? raw.caption : raw.line);
      if (text === null || text === undefined || !String(text).trim()) continue;

      var start = Number(raw.start);
      var end = Number(raw.end);
      if (!isFinite(start)) start = 0;
      if (!isFinite(end) || end <= start) end = start + 4.5;

      var speaker = raw.speaker !== null && raw.speaker !== undefined ? raw.speaker : raw.name;

      cues.push({
        start: Math.max(0, start),
        end: end,
        speaker: speaker === null || speaker === undefined ? '' : String(speaker),
        text: String(text)
      });
    }

    cues.sort(function (a, b) {
      return a.start - b.start;
    });
    return cues;
  }

  function showCinematic(options) {
    var noopController = {
      destroy: function () {},
      skip: function () {}
    };

    if (!ensureInit()) return noopController;

    var opts = options || {};
    var onEnd = typeof opts.onEnd === 'function' ? opts.onEnd : null;
    var src = typeof opts.src === 'string' ? opts.src.trim() : '';

    if (STATE.cinematic && STATE.cinematic.controller) {
      try {
        STATE.cinematic.controller.destroy();
      } catch (error) {
        // La escena anterior ya no está disponible.
      }
    }

    if (!src) {
      window.setTimeout(function () {
        safeCall(onEnd);
      }, 0);
      return noopController;
    }

    var token = STATE.cinematicToken += 1;
    var titleText = typeof opts.title === 'string' ? opts.title.trim() : '';
    var cues = normalizeSubtitles(opts.subtitles);
    var skippable = !!opts.skippable;

    var overlay = document.createElement('section');
    overlay.className = 'mg-cinema';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', titleText ? 'Escena: ' + titleText : 'Escena cinematográfica');
    overlay.setAttribute('tabindex', '-1');
    overlay.innerHTML = [
      '<video class="mg-cinema__video" playsinline webkit-playsinline preload="auto" aria-label="Escena cinematográfica"></video>',
      '<div class="mg-cinema__bar mg-cinema__bar--top" aria-hidden="true"></div>',
      '<div class="mg-cinema__bar mg-cinema__bar--bottom" aria-hidden="true"></div>',
      '<div class="mg-cinema__heading">',
      '  <p class="mg-cinema__title"></p>',
      '</div>',
      '<div class="mg-cinema__cues" aria-live="polite" aria-label="Subtítulos">',
      '  <p class="mg-cinema__cue">',
      '    <span class="mg-cinema__cue-speaker"></span>',
      '    <span class="mg-cinema__cue-text"></span>',
      '  </p>',
      '</div>',
      '<div class="mg-cinema__controls">',
      '  <span class="mg-cinema__audio" role="status" aria-live="polite" aria-label="Audio activado">',
      '    <span class="mg-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>',
      '    <span class="mg-cinema__audio-label">Audio</span>',
      '  </span>',
      '  <button class="mg-cinema__skip" type="button" aria-label="Saltar escena">Saltar</button>',
      '</div>',
      '<button class="mg-cinema__play" type="button" aria-label="Reproducir escena">',
      '  <span class="mg-cinema__play-icon" aria-hidden="true"></span>',
      '  <span class="mg-cinema__play-label">Reproducir</span>',
      '</button>'
    ].join('\n');

    E.root.appendChild(overlay);

    var video = overlay.querySelector('.mg-cinema__video');
    var titleElement = overlay.querySelector('.mg-cinema__title');
    var cuesBox = overlay.querySelector('.mg-cinema__cues');
    var cueElement = overlay.querySelector('.mg-cinema__cue');
    var cueSpeakerElement = overlay.querySelector('.mg-cinema__cue-speaker');
    var cueTextElement = overlay.querySelector('.mg-cinema__cue-text');
    var audioElement = overlay.querySelector('.mg-cinema__audio');
    var audioLabel = overlay.querySelector('.mg-cinema__audio-label');
    var skipButton = overlay.querySelector('.mg-cinema__skip');
    var playButton = overlay.querySelector('.mg-cinema__play');
    var source = document.createElement('source');

    var currentCue = null;
    var ticker = 0;
    var focusTimer = 0;
    var disposed = false;

    source.src = src;
    var videoType = guessVideoType(src);
    if (videoType) source.type = videoType;
    video.appendChild(source);

    video.controls = false;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('controlslist', 'nodownload nofullscreen noremoteplayback');
    video.muted = STATE.muted;

    if (typeof opts.poster === 'string' && opts.poster.trim()) {
      video.poster = opts.poster.trim();
    }

    titleElement.textContent = titleText;
    titleElement.hidden = !titleText;
    cuesBox.hidden = !cues.length;
    skipButton.hidden = !skippable;

    function updateCue() {
      if (disposed) return;
      if (!cues.length) {
        if (currentCue !== null) {
          currentCue = null;
          cueSpeakerElement.textContent = '';
          cueSpeakerElement.hidden = true;
          cueTextElement.textContent = '';
          cueElement.classList.remove('is-active');
        }
        return;
      }

      var time = Number(video.currentTime) || 0;
      var found = null;
      for (var i = 0; i < cues.length; i += 1) {
        if (time >= cues[i].start && time < cues[i].end) {
          found = cues[i];
          break;
        }
      }

      if (found === currentCue) return;
      currentCue = found;
      if (found) {
        cueSpeakerElement.textContent = found.speaker || '';
        cueSpeakerElement.hidden = !found.speaker;
        cueTextElement.textContent = found.text;
        cueElement.classList.add('is-active');
      } else {
        cueSpeakerElement.textContent = '';
        cueSpeakerElement.hidden = true;
        cueTextElement.textContent = '';
        cueElement.classList.remove('is-active');
      }
    }

    function tick() {
      if (disposed) return;
      updateCue();
      ticker = window.requestAnimationFrame(tick);
    }

    function startTicker() {
      stopTicker();
      if (!disposed) ticker = window.requestAnimationFrame(tick);
    }

    function stopTicker() {
      if (ticker) {
        window.cancelAnimationFrame(ticker);
        ticker = 0;
      }
    }

    function syncAudio() {
      var muted = STATE.muted;
      audioElement.classList.toggle('is-muted', muted);
      audioLabel.textContent = muted ? 'Silencio' : 'Audio';
      audioElement.setAttribute('aria-label', muted ? 'Audio silenciado' : 'Audio activado');
      video.muted = muted;
    }

    function hidePlayButton() {
      playButton.classList.remove('is-visible');
    }

    function showPlayButton() {
      if (disposed) return;
      playButton.classList.add('is-visible');
      focusElement(playButton);
    }

    function tryPlay() {
      if (disposed) return;
      var result;
      try {
        result = video.play();
      } catch (error) {
        showPlayButton();
        return;
      }

      if (result && typeof result.then === 'function') {
        result.then(function () {
          if (!disposed) {
            hidePlayButton();
            startTicker();
            updateCue();
          }
        }).catch(function () {
          if (!disposed) showPlayButton();
        });
      } else {
        hidePlayButton();
      }
    }

    function onEnded() {
      if (disposed) return;
      updateCue();
      dispose(true);
    }

    function onError() {
      if (disposed) return;
      dispose(true);
    }

    function onPlaying() {
      if (disposed) return;
      hidePlayButton();
      startTicker();
      updateCue();
    }

    function onPause() {
      stopTicker();
      updateCue();
      if (!disposed && !video.ended && video.currentTime > 0.1) {
        showPlayButton();
      }
    }

    function onSeeked() {
      updateCue();
    }

    function onLoadedMetadata() {
      updateCue();
    }

    function onKeydown(event) {
      if (disposed) return;
      if (event.key === 'Escape' && skippable) {
        event.preventDefault();
        dispose(true);
      }
    }

    function dispose(notify) {
      if (disposed) return;
      disposed = true;
      stopTicker();

      if (focusTimer) {
        window.clearTimeout(focusTimer);
        focusTimer = 0;
      }

      window.removeEventListener('keydown', onKeydown);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('error', onError);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('loadedmetadata', onLoadedMetadata);
      video.removeEventListener('timeupdate', updateCue);
      source.removeEventListener('error', onError);
      skipButton.removeEventListener('click', onSkipClick);
      playButton.removeEventListener('click', onPlayClick);

      try {
        video.pause();
      } catch (error) {
        // El video pudo no haber comenzado.
      }

      while (video.firstChild) {
        video.removeChild(video.firstChild);
      }
      video.removeAttribute('src');

      if (STATE.cinematic && STATE.cinematic.overlay === overlay) {
        STATE.cinematic = null;
      }
      if (overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
      }

      if (notify) safeCall(onEnd);
    }

    function onSkipClick() {
      dispose(true);
    }

    function onPlayClick() {
      hidePlayButton();
      tryPlay();
    }

    var controller = {
      destroy: function () {
        dispose(false);
      },
      skip: function () {
        dispose(true);
      }
    };

    STATE.cinematic = {
      token: token,
      overlay: overlay,
      video: video,
      syncAudio: syncAudio,
      controller: controller
    };

    video.addEventListener('ended', onEnded);
    video.addEventListener('error', onError);
    video.addEventListener('playing', onPlaying);
    video.addEventListener('pause', onPause);
    video.addEventListener('seeked', onSeeked);
    video.addEventListener('loadedmetadata', onLoadedMetadata);
    video.addEventListener('timeupdate', updateCue);
    source.addEventListener('error', onError);
    skipButton.addEventListener('click', onSkipClick);
    playButton.addEventListener('click', onPlayClick);

    if (skippable) {
      window.addEventListener('keydown', onKeydown);
    }

    syncAudio();
    updateCue();

    // Inserta y revela la escena.
    void overlay.offsetWidth;
    overlay.classList.add('is-visible');

    focusTimer = window.setTimeout(function () {
      focusTimer = 0;
      if (disposed) return;
      if (playButton.classList.contains('is-visible')) {
        focusElement(playButton);
      } else {
        focusElement(overlay);
      }
    }, 80);

    try {
      video.load();
    } catch (error) {
      // Algunos navegadores cargan automáticamente el source.
    }

    // Se intenta reproducir en el mismo gesto del usuario para maximizar
    // las posibilidades de autoplay. Si el navegador lo bloquea, aparece
    // el botón central "Reproducir".
    tryPlay();

    return controller;
  }

  /* ==========================================================================
     Cierre de acto
     ========================================================================== */

  function showChapterEnd(options) {
    if (!ensureInit()) return;
    var opts = options || {};

    if (STATE.chapterEnd && STATE.chapterEnd.active) {
      STATE.chapterEnd.active = false;
    }

    var title = typeof opts.title === 'string' && opts.title.trim()
      ? opts.title.trim()
      : 'Fin del acto';
    var kicker = typeof opts.kicker === 'string' ? opts.kicker.trim() : '';
    var quote = typeof opts.quote === 'string' ? opts.quote.trim() : '';
    var buttonLabel = typeof opts.buttonLabel === 'string' && opts.buttonLabel.trim()
      ? opts.buttonLabel.trim()
      : '';
    var onContinue = typeof opts.onContinue === 'function' ? opts.onContinue : null;
    var onRestart = typeof opts.onRestart === 'function' ? opts.onRestart : null;

    E.endKicker.textContent = kicker;
    E.endKicker.hidden = !kicker;
    E.endTitle.textContent = title;
    E.endQuote.textContent = quote;
    E.endQuote.hidden = !quote;

    E.endContinue.className = 'mg-btn mg-btn--primary';
    E.endRestart.className = 'mg-btn mg-btn--ghost';
    E.endContinue.disabled = false;
    E.endRestart.disabled = false;

    if (onContinue) {
      E.endContinue.hidden = false;
      E.endContinue.textContent =
        typeof opts.continueLabel === 'string' && opts.continueLabel.trim()
          ? opts.continueLabel.trim()
          : (buttonLabel || 'Continuar');
      E.endRestart.hidden = !onRestart;
      E.endRestart.textContent = 'Volver a comenzar';
    } else if (onRestart) {
      E.endContinue.hidden = true;
      E.endRestart.hidden = false;
      E.endRestart.className = 'mg-btn mg-btn--primary';
      E.endRestart.textContent = buttonLabel || 'Volver a comenzar';
    } else {
      E.endContinue.hidden = false;
      E.endContinue.textContent =
        typeof opts.continueLabel === 'string' && opts.continueLabel.trim()
          ? opts.continueLabel.trim()
          : (buttonLabel || 'Continuar');
      E.endRestart.hidden = true;
    }

    var chapterEnd = {
      active: true,
      onContinue: onContinue,
      onRestart: onRestart
    };
    STATE.chapterEnd = chapterEnd;

    showLayer(E.end, true);
    window.setTimeout(function () {
      if (STATE.chapterEnd === chapterEnd && chapterEnd.active) {
        focusElement(onContinue ? E.endContinue : (onRestart ? E.endRestart : E.endContinue));
      }
    }, 120);
  }

  function handleChapterEndChoice(choice) {
    var chapterEnd = STATE.chapterEnd;
    if (!chapterEnd || !chapterEnd.active) return;
    chapterEnd.active = false;

    E.endContinue.disabled = true;
    E.endRestart.disabled = true;
    hideLayer(E.end, 720);

    var callback = choice === 'restart' ? chapterEnd.onRestart : chapterEnd.onContinue;
    window.setTimeout(function () {
      safeCall(callback);
    }, 40);
  }

  /* ==========================================================================
     Pausa, sonido y transiciones
     ========================================================================== */

  function setPaused(isPaused) {
    if (!ensureInit()) return;
    if (STATE.pauseTimer) {
      window.clearTimeout(STATE.pauseTimer);
      STATE.pauseTimer = 0;
    }

    if (isPaused) {
      showLayer(E.pause);
      STATE.pauseTimer = window.setTimeout(function () {
        STATE.pauseTimer = 0;
        hideLayer(E.pause, 320);
      }, 1500);
    } else {
      hideLayer(E.pause, 240);
    }
  }

  function setMuted(value) {
    if (!ensureInit()) return;
    STATE.muted = !!value;

    E.mute.classList.toggle('is-muted', STATE.muted);
    E.mute.setAttribute('aria-pressed', STATE.muted ? 'true' : 'false');
    var label = STATE.muted ? 'Activar audio' : 'Silenciar audio';
    E.mute.setAttribute('aria-label', label);
    E.mute.setAttribute('title', label);

    if (STATE.cinematic) {
      if (STATE.cinematic.video) {
        STATE.cinematic.video.muted = STATE.muted;
      }
      if (typeof STATE.cinematic.syncAudio === 'function') {
        STATE.cinematic.syncAudio();
      }
    }
  }

  function handleMuteClick() {
    var next = !STATE.muted;
    setMuted(next);
    muteCallbacks.forEach(function (callback) {
      safeCall(callback, next);
    });
  }

  function onMuteToggle(callback) {
    if (!ensureInit()) {
      return function () {};
    }
    if (typeof callback !== 'function') {
      return function () {};
    }
    muteCallbacks.add(callback);
    return function () {
      muteCallbacks.delete(callback);
    };
  }

  function flashVignette(color, intensity) {
    if (!ensureInit()) return;
    if (STATE.flashTimer) {
      window.clearTimeout(STATE.flashTimer);
      STATE.flashTimer = 0;
    }

    var colorValue = typeof color === 'string' && color.trim() ? color.trim() : '#a9442d';
    var numeric = Number(intensity);
    if (!isFinite(numeric)) numeric = 0.85;
    var value = clampNumber(numeric, 0, 1);

    E.flash.style.setProperty('--mg-flash-color', colorValue);
    E.flash.style.setProperty('--mg-flash-intensity', String(value));
    E.flash.classList.remove('is-active');
    void E.flash.offsetWidth;

    if (value > 0) {
      E.flash.classList.add('is-active');
      STATE.flashTimer = window.setTimeout(function () {
        STATE.flashTimer = 0;
        E.flash.classList.remove('is-active');
      }, prefersReducedMotion() ? 180 : 820);
    }
  }

  function fadeToBlack(ms, callback) {
    if (!ensureInit()) return;

    var duration = motionDuration(ms, 650);
    if (STATE.blackoutTimer) {
      window.clearTimeout(STATE.blackoutTimer);
      STATE.blackoutTimer = 0;
    }
    if (STATE.blackoutHideTimer) {
      window.clearTimeout(STATE.blackoutHideTimer);
      STATE.blackoutHideTimer = 0;
    }

    var element = E.blackout;
    var wasHidden = element.hidden;
    element.hidden = false;
    element.style.pointerEvents = 'auto';

    var current = parseFloat(window.getComputedStyle(element).opacity);
    if (!isFinite(current)) current = 0;

    if (current > 0.98) {
      element.style.opacity = '1';
      STATE.blackoutTimer = window.setTimeout(function () {
        STATE.blackoutTimer = 0;
        safeCall(callback);
      }, Math.min(duration, 80));
      return;
    }

    if (wasHidden) {
      element.style.transitionDuration = '0ms';
      element.style.opacity = '0';
      void element.offsetWidth;
    }

    element.style.transitionDuration = duration + 'ms';
    element.style.opacity = '1';
    STATE.blackoutTimer = window.setTimeout(function () {
      STATE.blackoutTimer = 0;
      safeCall(callback);
    }, duration);
  }

  function fadeFromBlack(ms) {
    if (!ensureInit()) return;

    var duration = motionDuration(ms, 650);
    if (STATE.blackoutTimer) {
      window.clearTimeout(STATE.blackoutTimer);
      STATE.blackoutTimer = 0;
    }
    if (STATE.blackoutHideTimer) {
      window.clearTimeout(STATE.blackoutHideTimer);
      STATE.blackoutHideTimer = 0;
    }

    var element = E.blackout;
    if (element.hidden) return;

    var current = parseFloat(window.getComputedStyle(element).opacity);
    if (!isFinite(current) || current <= 0.01) {
      element.style.opacity = '0';
      element.style.pointerEvents = 'none';
      element.hidden = true;
      return;
    }

    element.style.transitionDuration = duration + 'ms';
    element.style.pointerEvents = 'none';
    void element.offsetWidth;
    element.style.opacity = '0';

    STATE.blackoutHideTimer = window.setTimeout(function () {
      STATE.blackoutHideTimer = 0;
      element.hidden = true;
    }, duration + 60);
  }

  /* ==========================================================================
     Avisos
     ========================================================================== */

  function toast(message, kind) {
    if (!ensureInit()) return;
    var text = message === null || message === undefined ? '' : String(message);
    if (!text) return;

    var safeKind = kind === 'success' || kind === 'warning' ? kind : 'info';
    var element = document.createElement('div');
    var mark = document.createElement('span');
    var body = document.createElement('span');

    element.className = 'mg-toast mg-toast--' + safeKind;
    element.setAttribute('role', 'status');
    mark.className = 'mg-toast__mark';
    mark.setAttribute('aria-hidden', 'true');
    body.className = 'mg-toast__text';
    body.textContent = text;

    element.appendChild(mark);
    element.appendChild(body);
    E.toasts.appendChild(element);

    while (E.toasts.children.length > 3) {
      E.toasts.removeChild(E.toasts.firstChild);
    }

    window.setTimeout(function () {
      element.classList.add('is-leaving');
      window.setTimeout(function () {
        if (element.parentNode) element.parentNode.removeChild(element);
      }, 300);
    }, 2800);
  }

  /* ==========================================================================
     API publica
     ========================================================================== */

  var elements = {};
  Object.defineProperties(elements, {
    joystickBase: {
      enumerable: true,
      get: function () { return E.joyBase || null; }
    },
    joystickThumb: {
      enumerable: true,
      get: function () { return E.joyThumb || null; }
    },
    actionButton: {
      enumerable: true,
      get: function () { return E.actionButton || null; }
    },
    runButton: {
      enumerable: true,
      get: function () { return E.runButton || null; }
    },
    cameraButton: {
      enumerable: true,
      get: function () { return E.cameraButton || null; }
    },
    muteButton: {
      enumerable: true,
      get: function () { return E.mute || null; }
    }
  });

  api = {
    init: init,
    showStart: showStart,
    hideStart: hideStart,
    showLoading: showLoading,
    setLoading: setLoading,
    hideLoading: hideLoading,
    showHUD: showHUD,
    hideHUD: hideHUD,
    setObjective: setObjective,
    setCoins: setCoins,
    setClock: setClock,
    setCompass: setCompass,
    setProgress: setProgress,
    showPrompt: showPrompt,
    hidePrompt: hidePrompt,
    showDialogue: showDialogue,
    showCinematic: showCinematic,
    showTitleCard: showTitleCard,
    showCharacterSplash: showCharacterSplash,
    toast: toast,
    showChapterEnd: showChapterEnd,
    setPaused: setPaused,
    setMuted: setMuted,
    onMuteToggle: onMuteToggle,
    flashVignette: flashVignette,
    fadeToBlack: fadeToBlack,
    fadeFromBlack: fadeFromBlack,
    setChapter: setChapter,
    elements: elements
  };

  Object.defineProperty(api, '__mgVersion', {
    value: '1.0.0',
    enumerable: false
  });

  window.MariangulaUI = api;
}(window, document));