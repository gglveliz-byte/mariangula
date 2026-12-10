# Mariángula: La Pesadilla · continuación jugable

Sirve la carpeta web con python -m http.server 8000. Entra al recorrido
original por index.html. Al terminar junto al letrero de San Diego se abre
el Acto II. Para probar II–IV directamente, abre noche.html; una ventana
privada empieza en el II y el navegador guarda el último acto alcanzado.

## Qué incluye este corte

- II · San Diego: evita el haz del sepulturero, llega a la tumba y vuelve a la reja.
- III · La cocina: deja el bulto en la paila y limpia los tres rastros.
- IV · La alcoba: apaga la luz, elige cama o armario y aguanta el aire al
  acercarse el visitante. Si no lo consigues puedes reintentar.
- Se conserva el GLB original de Mariángula y sus animaciones; los decorados
  nuevos y el sepulturero son geometría provisional.
- PC: WASD o flechas, E para interactuar, F para la luz y Espacio mantenido
  para contener el aliento. Móvil: botones táctiles equivalentes.

## Producción de las cinemáticas

1. Conserva el mismo referente frontal y de perfil de Mariángula que en la
   cocina original. Reutiliza ese personaje o los mismos ingredientes en
   todos los planos de Flow. No uses la silueta provisional del sepulturero
   como referencia para su cara final.
2. Los planos y líneas están en media/night/cues.json. Mantén una toma por
   plano y la última cámara orientada hacia la misión que comienza. Exporta
   un MP4 mudo por escena a media/night/flow. Si se ve una boca, revisa la
   sincronía; si no calza, usa reacción, contraplano u hombro.
3. python tools/night_media.py plan enumera las tomas sin llamar al API.
   Con GEMINI_API_KEY habilitada y autorizada, python tools/night_media.py
   voice --scene act2 --execute graba una toma por línea con Gemini 3.8
   Flash TTS. Guarda caché por texto, voz e intención y no pide la clave en chat.
4. Coloca efectos autorizados en media/night/fx/<escena>.wav, desde el
   primer fotograma. Ajusta at y until al montaje real. Ejecuta python
   tools/night_media.py mix --scene act2. El mezclador descarta el audio
   de Flow, alinea las tomas en milisegundos, las mezcla con efectos y
   exporta H.264/AAC con una sola línea de tiempo. No acelera ni corta
   voces que no caben: falla para que el montaje se corrija.
5. Revisa en PC y móvil. Sin MP4 final el jugador lee una transición breve
   y puede seguir: esa tarjeta no es una cinemática de Flow.

Secuencia: act2 → misión II → act3 → misión III → act4 → misión IV → encuentro → fin.

## Tripo pendiente

No regenerar a Mariángula desde una descripción. Para el sepulturero, crear
una sola prueba optimizada para WebGL desde un referente aprobado. Confirmar
primero instalación, cuenta y créditos; la silueta funcional no es arte final.

Reglas: node --test tools/night_rules.test.cjs.

## Vista con escenas dentro del motor
Si Flow todavía no tiene un MP4 aprobado, el Acto II–IV usa la misma escena
3D, modelos y cámara dirigida que el juego. Son cortos sin voces nuevas,
con subtítulos, ambiente y efectos sincronizados. No son material de Flow.
El sepulturero usa la malla de prueba de Tripo, vestida y animada localmente.
El modelo original de Mariángula y las escenas originales se conservan.

Para el preview en Render: python tools/serve_web.py. El servidor solo
publica web/ y soporta peticiones por rango para las cinemáticas en Safari.
