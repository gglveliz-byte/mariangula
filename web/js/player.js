/**
 * Mariangula · player.js
 * Controlador third-person de Mariangula: animaciones, colisiones, cámara y táctil.
 * Three.js r128 · API global.
 */
(function () {
  'use strict';

  const T = THREE;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerpAngle(a, b, t) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  function create(scene, gltf, options) {
    const opts = options || {};
    const world = opts.world || null;
    const camera = opts.camera;
    const domElement = opts.domElement;
    const ui = opts.ui || null;

    const model = gltf.scene;
    model.position.set(0, 0, 0);
    model.rotation.y = Math.PI;

    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.frustumCulled = true;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.map) m.map.encoding = T.sRGBEncoding;
          if (m.roughness !== undefined) m.roughness = Math.max(0.68, m.roughness);
          if (m.metalness !== undefined) m.metalness = Math.min(0.12, m.metalness);
          if (m.emissive) {
            m.emissive.setHex(0x1a0f12);
            m.emissiveIntensity = 0.32;
          }
        }
      }
    });

    // El GLB de Tripo viene a escala de miniatura (~1 m). Lo llevamos a estatura humana
    // para que la cámara, las puertas y los props guarden proporción.
    model.updateMatrixWorld(true);
    const rawBox = new T.Box3().setFromObject(model);
    const rawHeight = rawBox.max.y - rawBox.min.y;
    const targetHeight = 1.66;
    const modelScale = (rawHeight > 0.2 && rawHeight < 4) ? (targetHeight / rawHeight) : 1.7;
    model.scale.setScalar(modelScale);

    // Sombra de contacto suave, refuerza la lectura del cuerpo a contraluz
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = shadowCanvas.height = 128;
    const sctx = shadowCanvas.getContext('2d');
    const sg = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    sg.addColorStop(0, 'rgba(20,12,10,0.45)');
    sg.addColorStop(0.55, 'rgba(20,12,10,0.18)');
    sg.addColorStop(1, 'rgba(20,12,10,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 128, 128);
    const contact = new T.Mesh(
      new T.PlaneGeometry(1.5, 1.5),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false, opacity: 0.7 })
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.y = 0.025 / modelScale;
    contact.renderOrder = 2;
    contact.scale.setScalar(1 / modelScale);
    model.add(contact);

    scene.add(model);

    const mixer = new T.AnimationMixer(model);
    const actions = {};
    const clipByName = {};
    for (const clip of gltf.animations || []) {
      clip.tracks.forEach((track) => {
        if (track.name && track.name.toLowerCase().includes('hips.position')) {
          const firstX = track.values[0];
          const firstZ = track.values[2];
          for (let i = 0; i < track.values.length; i += 3) {
            track.values[i] = firstX;
            track.values[i + 2] = firstZ;
          }
        }
      });
      const action = mixer.clipAction(clip);
      action.loop = T.LoopRepeat;
      actions[clip.name] = action;
      clipByName[clip.name.toLowerCase()] = action;
    }

    function findAction(name) {
      return actions[name] || clipByName[name] || clipByName[name + 'ing'] || null;
    }

    let activeAction = findAction('idle');
    let currentAnim = 'idle';
    if (activeAction) activeAction.play();

    function switchAnimation(name, duration) {
      if (name === currentAnim) return;
      const next = findAction(name);
      if (!next) return;
      const prev = activeAction;
      next.reset();
      next.enabled = true;
      next.setEffectiveTimeScale(name === 'run' ? 1.05 : 1.0);
      next.setEffectiveWeight(1);
      next.fadeIn(duration === undefined ? 0.22 : duration).play();
      if (prev && prev !== next) prev.fadeOut(duration === undefined ? 0.22 : duration);
      activeAction = next;
      currentAnim = name;
    }

    // --- estado del jugador ---
    const player = {
      pos: new T.Vector3(opts.x || 0, 0, opts.z || 0),
      yaw: opts.yaw === undefined ? Math.PI : opts.yaw,
      targetYaw: opts.yaw === undefined ? Math.PI : opts.yaw,
      speed: 0,
      currentSpeed: 0,
      walkSpeed: 2.05,
      runSpeed: 4.35,
      radius: 0.34,
      enabled: true,
      model,
      mixer,
      actions,
      camera,
      onFootstep: null,
      isMoving: false,
      isRunning: false
    };
    model.position.copy(player.pos);
    model.rotation.y = player.yaw;

    // --- cámara orbital ---
    let camYaw = opts.camYaw === undefined ? 0 : opts.camYaw;
    let camPitch = 0.17;
    let camDist = 4.45;
    let camDistSmooth = camDist;
    const targetLook = new T.Vector3(player.pos.x, 1.32, player.pos.z);
    const desiredCamera = new T.Vector3();
    const tmpTarget = new T.Vector3();
    const rightVec = new T.Vector3();
    let cameraOverride = null;
    let lastOrbitInput = -100;
    let elapsed = 0;

    camera.position.set(player.pos.x, 2.6, player.pos.z + 4.4);
    camera.lookAt(targetLook);

    function pointBlocked(x, z, margin) {
      if (!world || !world.colliders) return false;
      const m = margin || 0;
      for (const c of world.colliders) {
        if (c.type === 'box') {
          if (Math.abs(x - c.x) < c.hw + m && Math.abs(z - c.z) < c.hd + m) return true;
        } else if (c.type === 'circle') {
          const dx = x - c.x, dz = z - c.z;
          if (dx * dx + dz * dz < (c.r + m) * (c.r + m)) return true;
        }
      }
      return false;
    }

    function resolveMovement(fromX, fromZ, toX, toZ) {
      let x = toX, z = toZ;
      const r = player.radius;
      if (world && world.bounds) {
        x = clamp(x, world.bounds.minX + r, world.bounds.maxX - r);
        z = clamp(z, world.bounds.minZ + r, world.bounds.maxZ - r);
      }
      if (!world || !world.colliders) return { x, z };
      for (let pass = 0; pass < 2; pass++) {
        for (const c of world.colliders) {
          if (c.type === 'box') {
            const dx = x - c.x;
            const dz = z - c.z;
            const overlapX = c.hw + r - Math.abs(dx);
            const overlapZ = c.hd + r - Math.abs(dz);
            if (overlapX > 0 && overlapZ > 0) {
              if (overlapX < overlapZ) {
                x += Math.sign(dx || 1) * overlapX;
              } else {
                z += Math.sign(dz || 1) * overlapZ;
              }
            }
          } else if (c.type === 'circle') {
            const dx = x - c.x;
            const dz = z - c.z;
            const rr = c.r + r;
            const d2 = dx * dx + dz * dz;
            if (d2 < rr * rr) {
              const d = Math.sqrt(d2) || 0.001;
              x = c.x + (dx / d) * rr;
              z = c.z + (dz / d) * rr;
            }
          }
        }
        if (world.bounds) {
          x = clamp(x, world.bounds.minX + r, world.bounds.maxX - r);
          z = clamp(z, world.bounds.minZ + r, world.bounds.maxZ - r);
        }
      }
      return { x, z };
    }

    // --- input teclado ---
    const keys = Object.create(null);
    window.addEventListener('keydown', (e) => {
      keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; touchMoveId = null; touchRun = false; });

    // --- input mouse / táctil ---
    let mouseDown = false;
    let mouseX = 0, mouseY = 0;
    let touchMoveId = null;
    let touchMoveOrigin = { x: 0, y: 0 };
    let touchVector = { x: 0, y: 0, mag: 0 };
    let touchLookId = null;
    let touchLookPrev = { x: 0, y: 0 };
    let touchRun = false;

    const joyBase = ui && ui.elements ? ui.elements.joystickBase : document.getElementById('mg-joy-base');
    const joyThumb = ui && ui.elements ? ui.elements.joystickThumb : document.getElementById('mg-joy-thumb');
    const runButton = ui && ui.elements ? ui.elements.runButton : document.getElementById('mg-run');

    if (joyBase) {
      joyBase.style.display = 'none';
      joyBase.style.position = 'fixed';
      joyBase.style.zIndex = '35';
      joyBase.style.pointerEvents = 'none';
      joyBase.style.bottom = 'auto';
      joyBase.style.right = 'auto';
    }
    if (joyThumb) joyThumb.style.transform = 'translate(0px, 0px)';

    window.addEventListener('mg:run', (e) => {
      touchRun = !!(e && e.detail && e.detail.active);
      if (runButton && runButton.classList) runButton.classList.toggle('is-active', touchRun);
    });

    function isUiTarget(target) {
      if (!target || !target.closest) return false;
      return !!target.closest('button, a, input, [data-ui], .mg-cine-skip, .mg-topgame');
    }

    function showJoystick(x, y) {
      if (!joyBase) return;
      joyBase.style.display = 'block';
      joyBase.style.left = (x - 62) + 'px';
      joyBase.style.top = (y - 62) + 'px';
    }
    function hideJoystick() {
      if (joyBase) joyBase.style.display = 'none';
      if (joyThumb) joyThumb.style.transform = 'translate(0px, 0px)';
    }

    window.addEventListener('touchstart', (e) => {
      if (!player.enabled) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (isUiTarget(e.target)) continue;
        if (t.clientX < window.innerWidth * 0.46 && touchMoveId === null) {
          touchMoveId = t.identifier;
          touchMoveOrigin = { x: t.clientX, y: t.clientY };
          touchVector = { x: 0, y: 0, mag: 0 };
          showJoystick(t.clientX, t.clientY);
        } else if (t.clientX >= window.innerWidth * 0.46 && touchLookId === null) {
          touchLookId = t.identifier;
          touchLookPrev = { x: t.clientX, y: t.clientY };
          lastOrbitInput = elapsed;
        }
      }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchMoveId) {
          const dx = t.clientX - touchMoveOrigin.x;
          const dy = t.clientY - touchMoveOrigin.y;
          const dist = Math.hypot(dx, dy);
          const maxR = 52;
          const cd = Math.min(dist, maxR);
          const a = Math.atan2(dy, dx);
          const tx = Math.cos(a) * cd;
          const ty = Math.sin(a) * cd;
          if (joyThumb) joyThumb.style.transform = `translate(${tx}px, ${ty}px)`;
          touchVector = { x: tx / maxR, y: ty / maxR, mag: cd / maxR };
        } else if (t.identifier === touchLookId) {
          const dx = t.clientX - touchLookPrev.x;
          const dy = t.clientY - touchLookPrev.y;
          camYaw -= dx * 0.0062;
          camPitch = clamp(camPitch + dy * 0.0055, 0.02, 0.78);
          touchLookPrev = { x: t.clientX, y: t.clientY };
          lastOrbitInput = elapsed;
        }
      }
    }, { passive: true });

    function endTouch(e) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchMoveId) {
          touchMoveId = null;
          touchVector = { x: 0, y: 0, mag: 0 };
          hideJoystick();
        }
        if (t.identifier === touchLookId) touchLookId = null;
      }
    }
    window.addEventListener('touchend', endTouch);
    window.addEventListener('touchcancel', endTouch);

    if (domElement) {
      domElement.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || isUiTarget(e.target)) return;
        mouseDown = true;
        mouseX = e.clientX;
        mouseY = e.clientY;
        lastOrbitInput = elapsed;
      });
      window.addEventListener('mousemove', (e) => {
        if (!mouseDown) return;
        const dx = e.clientX - mouseX;
        const dy = e.clientY - mouseY;
        camYaw -= dx * 0.0055;
        camPitch = clamp(camPitch + dy * 0.0045, 0.02, 0.78);
        mouseX = e.clientX;
        mouseY = e.clientY;
        lastOrbitInput = elapsed;
      });
      window.addEventListener('mouseup', () => { mouseDown = false; });
      domElement.addEventListener('wheel', (e) => {
        camDist = clamp(camDist + e.deltaY * 0.0028, 2.7, 7.0);
        e.preventDefault();
      }, { passive: false });
      domElement.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // --- cámara ---
    function updateCamera(dt) {
      if (cameraOverride) {
        camera.position.copy(cameraOverride.pos);
        camera.lookAt(cameraOverride.look);
        return;
      }
      const standY = 1.32;
      tmpTarget.set(player.pos.x, standY, player.pos.z);
      targetLook.lerp(tmpTarget, 1 - Math.exp(-9 * dt));
      camDistSmooth += (camDist - camDistSmooth) * (1 - Math.exp(-8 * dt));

      // auto-encuadre suave detrás del personaje al avanzar (solo si no se orbita)
      // Conserva la dirección del gesto hasta levantar el dedo.
      if (player.isMoving && touchMoveId === null && elapsed - lastOrbitInput > 1.2) {
        const desired = player.yaw - Math.PI;
        camYaw = lerpAngle(camYaw, desired, Math.min(1, dt * 0.9));
      }

      const cosP = Math.cos(camPitch);
      const dx = Math.sin(camYaw) * cosP;
      const dz = Math.cos(camYaw) * cosP;
      const dy = Math.sin(camPitch);
      let dist = camDistSmooth;

      // colisión de cámara contra el mundo
      if (world && world.colliders) {
        let safe = dist;
        for (let i = 1; i <= 10; i++) {
          const t = (i / 10) * dist;
          const px = targetLook.x + dx * t;
          const pz = targetLook.z + dz * t;
          const py = targetLook.y + dy * t;
          if (py < 0.45 || pointBlocked(px, pz, 0.28)) {
            safe = Math.max(1.4, ((i - 1) / 10) * dist - 0.15);
            break;
          }
        }
        dist = safe;
      }

      desiredCamera.set(
        targetLook.x + dx * dist,
        Math.max(0.55, targetLook.y + dy * dist),
        targetLook.z + dz * dist
      );
      camera.position.lerp(desiredCamera, 1 - Math.exp(-11 * dt));

      // un pequeño offset lateral para que el personaje no tape el centro
      rightVec.set(Math.cos(camYaw), 0, -Math.sin(camYaw));
      const look = targetLook.clone ? targetLook.clone() : targetLook;
      camera.lookAt(targetLook.x, targetLook.y + 0.01, targetLook.z);
    }

    // --- pasos ---
    let stepAccum = 0;
    function surfaceAt(x, z) {
      if (!world) return 'dirt';
      const p = world.plazaCenter;
      if (p) {
        const dx = x - p.x, dz = z - p.z;
        if (dx * dx + dz * dz < 16 * 16) return 'stone';
      }
      return 'dirt';
    }

    // --- loop ---
    player.update = function (dt) {
      elapsed += dt;
      if (mixer) mixer.update(dt);

      let inputX = 0;
      let inputY = 0;
      if (player.enabled) {
        if (keys['KeyW'] || keys['ArrowUp']) inputY -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) inputY += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) inputX -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) inputX += 1;
        if (touchMoveId !== null && touchVector.mag > 0.12) {
          inputX += touchVector.x;
          inputY += touchVector.y;
        }
      }
      const inputLen = Math.hypot(inputX, inputY);
      const running = player.enabled && ((keys['ShiftLeft'] || keys['ShiftRight']) || touchRun || (touchMoveId !== null && touchVector.mag > 0.84));
      const moving = inputLen > 0.06;
      player.isMoving = moving;
      player.isRunning = !!(moving && running);

      if (moving) {
        const nx = inputX / inputLen;
        const ny = inputY / inputLen;
        const forwardX = -Math.sin(camYaw);
        const forwardZ = -Math.cos(camYaw);
        const rightX = Math.cos(camYaw);
        const rightZ = -Math.sin(camYaw);
        const dirX = forwardX * (-ny) + rightX * nx;
        const dirZ = forwardZ * (-ny) + rightZ * nx;
        const dirLen = Math.hypot(dirX, dirZ) || 1;
        const ux = dirX / dirLen;
        const uz = dirZ / dirLen;
        const targetSpeed = running ? player.runSpeed : player.walkSpeed;
        player.currentSpeed += (targetSpeed - player.currentSpeed) * (1 - Math.exp(-14 * dt));
        const nxPos = player.pos.x + ux * player.currentSpeed * dt;
        const nzPos = player.pos.z + uz * player.currentSpeed * dt;
        const res = resolveMovement(player.pos.x, player.pos.z, nxPos, nzPos);
        player.pos.x = res.x;
        player.pos.z = res.z;
        player.targetYaw = Math.atan2(ux, uz);
        let diff = player.targetYaw - player.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        player.yaw += diff * (1 - Math.exp(-13 * dt));
        switchAnimation(running ? 'run' : 'walk', 0.18);

        stepAccum += player.currentSpeed * dt;
        const stepInterval = running ? 0.36 : 0.56;
        if (stepAccum >= stepInterval) {
          stepAccum = 0;
          if (player.onFootstep) player.onFootstep(surfaceAt(player.pos.x, player.pos.z));
        }
      } else {
        player.currentSpeed += (0 - player.currentSpeed) * (1 - Math.exp(-16 * dt));
        switchAnimation('idle', 0.28);
        stepAccum = 0;
      }

      model.position.x = player.pos.x;
      model.position.z = player.pos.z;
      model.position.y = 0;
      model.rotation.y = player.yaw;

      updateCamera(dt);
      if (world && world.update) world.update(dt, elapsed, { camera, playerPosition: player.enabled ? player.pos : null });
      return player;
    };

    player.setEnabled = function (v) {
      player.enabled = !!v;
      if (!v) {
        touchVector = { x: 0, y: 0, mag: 0 };
        touchMoveId = null;
        hideJoystick();
        player.isMoving = false;
        switchAnimation('idle', 0.25);
      }
    };

    player.setCameraOverride = function (pos, look) {
      if (!cameraOverride) cameraOverride = { pos: new T.Vector3(), look: new T.Vector3() };
      cameraOverride.pos.copy(pos);
      cameraOverride.look.copy(look);
    };

    player.clearCameraOverride = function () {
      cameraOverride = null;
      targetLook.set(player.pos.x, 1.32, player.pos.z);
      camera.position.set(
        player.pos.x + Math.sin(camYaw) * camDistSmooth,
        1.32 + Math.sin(camPitch) * camDistSmooth,
        player.pos.z + Math.cos(camYaw) * camDistSmooth
      );
      camera.lookAt(targetLook);
    };

    player.teleport = function (x, z, yaw) {
      player.pos.set(x, 0, z);
      if (yaw !== undefined) {
        player.yaw = yaw;
        player.targetYaw = yaw;
      }
      model.position.copy(player.pos);
      model.rotation.y = player.yaw;
      targetLook.set(x, 1.32, z);
    };

    player.lookAtPoint = function (x, z) {
      player.targetYaw = Math.atan2(x - player.pos.x, z - player.pos.z);
    };

    player.getCameraYaw = function () { return camYaw; };
    player.setCameraYaw = function (v) { camYaw = v; };
    player.getCameraPitch = function () { return camPitch; };
    player.setCameraPitch = function (v) { camPitch = clamp(v, 0.02, 0.78); };
    player.setCameraDistance = function (v) { camDist = clamp(v, 2.7, 7.0); };
    player.getCameraDistance = function () { return camDist; };
    player.getCamera = function () { return camera; };
    player.getModel = function () { return model; };
    player.getActionName = function () { return currentAnim; };

    return player;
  }

  window.MariangulaPlayer = { create };
})();