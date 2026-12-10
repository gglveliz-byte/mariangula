# Mariangula — Acto I jugable

**La venta y la desobediencia** ya está montada como una escena web completa con Three.js:
cinemáticas de apertura, pueblo andino al atardecer, misión, minijuego del trompo,
pánico de las 8, camino al cementerio y cierre de acto con gancho al Acto II.

## Cómo abrirla

Desde la carpeta del proyecto:

```powershell
cd web
python -m http.server 8000
```

Abrir en el navegador:

```
http://127.0.0.1:8000
```

No conviene abrir `index.html` con doble clic: los modelos, videos y texturas necesitan un
servidor local.

## Recorrido de la escena

1. **Portada** con el frame de la cocina.
2. **Cinemática de la cocina** (20 s): Doña Carmen entrega los sucres y da la orden.
   La escena trae su propio audio y **no muestra subtítulos**.
3. **Pantalla de Mariangula**: su figura sobre el valle, fundido y entrada al juego.
4. **Juego — patio de la casa**: seguir el camino empedrado hasta la plazoleta.
5. **Los muchachos**: al entrar a la plaza se dispara la cinemática en video
   `acto1_plaza.mp4` (si está configurada en `cinematics.json`). Si no, el juego sigue
   directo al minijuego.
6. **Minijuego del trompo**: dos rondas, cada una cuesta un sucre.
7. **El carrito de dulces**: comprar con los dos sucres restantes.
8. **Las ocho de la noche**: al comprar se dispara la cinemática en video
   `acto1_panico.mp4`; si no está, el juego pasa directo al pánico y a la huida.
9. **El hito del camino**: al acercarse al letrero del cementerio se guarda el progreso
   y aparece el cierre del acto. El personaje queda exactamente en el punto donde debe
   entrar la próxima cinemática.

Las cinemáticas y las escenas 3D no muestran subtítulos; la voz y la música guían la
escena. Los textos de misión del HUD siguen visibles.

## Controles

- **PC:** `WASD` o flechas para caminar, `Shift` para correr, `E` para interactuar,
  arrastrar el mouse para orbitar, rueda para acercar/alejar.
- **Móvil:** joystick flotante en la mitad izquierda, arrastre en la derecha para cámara,
  botón **ACCIÓN** para interactuar, **CORRER** para alternar carrera y botón de cámara
  para cambiar la distancia.

## La siguiente cinemática (Acto II)

El disparador ya existe junto al hito de **CEMENTERIO / San Diego**. Cuando esté lista la
cinemática, agregar su ruta en `web/assets/cinematics/cinematics.json`:

```json
{
  "acto2": "assets/cinematics/acto2_cementerio.mp4"
}
```

Al llegar al hito, el juego lee el manifiesto y reproduce el video automáticamente. Si
`acto2` está vacío, muestra una pantalla de **PRÓXIMAMENTE** y permite volver a jugar el
Acto I.

Los disparadores están en `web/js/main.js` (`loadCinematicManifest` y
`triggerActEnding`).

## Recursos

- Videos y posters de la apertura: `web/assets/cinematics/` (copiados de `cinematicas/`).
- Vestuario y personaje: `mariangula_player.glb` optimizado a
  `web/assets/models/mariangula_player_opt.glb` (animaciones `idle`, `walk`, `run`).
- Carro clásico: `web/assets/models/carro_clasico.glb` (versión de escritorio) y
  `carro_clasico_low.glb` (móvil). Se coloca **una sola vez**, en el rincón de la plaza
  junto al cartel restaurado “EL ABUELO”, con luces, flores y un perro.
- Suelos: se usan las dos carpetas entregadas:
  - `suelo` → textura de tierra agrietada, aplicada al terreno, al barro bajo el carro y
    a los detalles del camino.
  - `seuelo medio raro` → textura rocosa, usada en la ladera del cementerio; el
    empedrado de la calle y la plaza se genera proceduralmente para poder repetirlo sin
    costuras.
- **Árboles:** no aparecieron las cuatro carpetas de árboles en las rutas revisadas; para
  no detener la escena se generaron cuatro especies andinas procedurales y optimizadas en
  `web/js/nature.js`: **eucalipto, capulí, sauce y pino**. Si se agregan las carpetas con
  los modelos originales, se pueden sustituir sin cambiar el resto del escenario.
- Naturaleza, props, HUD, audio y escenario están separados en módulos para poder seguir
  ampliando el Acto II sin rehacer el Acto I.

## Archivos principales

```
web/
  index.html
  css/ (base, interfaz, tipografías, ajustes)
  js/
    world.js       — valle, calle, plaza, capilla, carro, cementerio
    player.js      — personaje, cámara, colisiones, móvil
    main.js        — cinemáticas, misión, trompo, pánico y cierre
    nature.js      — eucalipto, capulí, sauce, pino y vegetación
    props.js       — carrito, fuente, niños, letreros, animales
    audio.js       — ambiente y SFX procedurales
    ui.js          — portada, HUD, diálogos, reproductor de cine
  assets/
    models/ textures/ cinematics/ fonts/
```

## Notas técnicas

- Unidades en metros; Mariangula fue normalizada a **1,66 m** de estatura.
- Calidad automática: en móviles se usan modelos y vegetación reducidos, se pausa el
  render 3D durante la portada y las cinemáticas, y los videos se sirven en una versión
  540p más liviana. En equipos ajustados la resolución interna arranca en 0.85 y solo
  baja si hace falta; no vuelve a subir en caliente para evitar parpadeos. La sombra
  direccional se desactiva como último recurso.
- Al terminar la carga se precalientan shaders y texturas con el canvas oculto para que
  la entrada al valle no tenga un tirón.
- En PC se puede forzar el modo fluido con `http://127.0.0.1:8000/?quality=low`
  o pedir la máxima calidad con `http://127.0.0.1:8000/?quality=high`.
- La escena estática se fusiona por material para bajar draw calls; los árboles cercanos,
  el agua, las telas, los animales y el personaje conservan su animación.
- El progreso se guarda en `localStorage` con las claves `mariangula.acto1.completed`
  y `mariangula.acto1.panic`.

## Voces (ElevenLabs v4)

El Acto I ya tiene **13 líneas jugables** grabadas con ElevenLabs v4 y cacheadas en
`web/assets/audio/voices/`. El juego usa esos MP3: **no necesita la API key para
jugar**, solo para regenerar voces. Se pueden escuchar todas en:

`http://127.0.0.1:8000/voice_preview.html`

Reparto fijo:

- **Mariangula:** Jessica
- **Niña:** Laura
- **Niño:** Liam
- **Doña Rosa:** Matilda
- **Narración:** Bill

Las líneas usan *audio tags* de v4 (`[wistful]`, `[panicked]`, `[ominous]`…) y solo
`stability` y `similarity_boost`, que son los ajustes que admite el modelo. El audio
pasa por el bus del juego, así que respeta el botón de silencio y el volumen general.
Cada línea lleva un `gain` calculado desde su loudness para que las voces íntimas del
carro no queden por debajo de la música.

### Regenerar una línea

1. Crear el archivo `.env` en la raíz del proyecto con:
   `ELEVENLABS_API_KEY=...`
   No compartir la clave en el chat ni subirla a un repositorio; `.env` está ignorado.
2. Verificar la cuenta sin gastar créditos:
   `node tools/elevenlabs_check.js`
3. Editar el texto, la voz o la estabilidad en
   `tools/generate_voices_elevenlabs.js` y ejecutar:
   `node tools/generate_voices_elevenlabs.js`
   El script cachea por hash: **solo regenera las líneas que cambiaron**, las demás no
   vuelven a gastar créditos.
4. Revisar el resultado en `voice_preview.html`.

### Límite del plan gratuito

La API en plan free solo permite voces **premade**. Las voces españolas del catálogo
(Camila, Daniela, César Augusto) requieren un plan de pago. Por eso el reparto usa
Jessica, Laura, Liam, Matilda y Bill: hablan español con acento inglés, pero v4 les da
la expresión y la intención. Si más adelante se sube a Starter, se pueden cambiar las
voces y regenerar solo las líneas afectadas.

### Edge TTS (respaldo)

`tools/generate_voices_edge.js` queda como alternativa gratuita con acento latino
(Perú/Ecuador/Bolivia). Escribe en `web/assets/audio/voices_edge/` y **no toca** las
voces finales de ElevenLabs que usa el juego.

## Créditos

Historia y videos: proyecto Mariangula. Modelo de la protagonista, carro y suelos:
Tripo. Código, escenario procedural, UI, audio y dirección de escena: implementación del
Acto I para este repositorio.