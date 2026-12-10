# Mariangula — Análisis cinematográfico del Acto I

Análisis visual de las dos cinemáticas de apertura y guía de dirección de arte para que el escenario 3D del juego continúe su paleta, su luz y su textura. Todos los colores son **aproximados**, muestreados sobre fotogramas de 1280×720; la compresión 8-bit y el grading introducen variaciones de ±2–4 por canal.

---

## 0. Ficha técnica de los masters

| Clip | Duración | Resolución | Cadencia | Códec de video | Audio | Bitrate video |
|---|---:|---|---:|---|---|---:|
| `cinematica1_cocina.mp4` | **20.03 s** (480 frames) | 1280×720 | 24 fps | H.264 High, yuv420p, progresivo | AAC-LC estéreo, 48 kHz, 128 kb/s | ≈ 3111 kb/s |
| `cinematica salida de casa .mp4` | **10.03 s** (240 frames) | 1280×720 | 24 fps | H.264 High, yuv420p, progresivo | AAC-LC estéreo, 48 kHz, 128 kb/s | ≈ 2227 kb/s |

**Nota de encuadre:** ambos masters traen barras negras horneadas (≈14 px arriba/abajo en la cocina y ≈11–13 px en la salida). El área activa es de aproximadamente **1280×692**. Los stills y posters generados conservan el fotograma completo de 1280×720, por lo que incluyen esas barras finas. No conviene recortarlas y volver a escalar: se perdería el encuadre original y se deformaría la imagen. Si el reproductor del juego necesita cubrir toda la pantalla, es preferible un leve `scale(1.02–1.04)` con `object-fit: cover` antes que estirar el video.

Los tiempos de subtítulos son una propuesta de montaje basada en el guion y en la acción visible. Deben validarse contra la pista de audio final antes de publicar.

---

## 1. Cinemática de la cocina

### 1.1 Sinopsis de puesta en escena

Interior colonial andino, cocina de adobe en penumbra. Doña Carmen revuelve una gran paila de cobre sobre el fogón de leña; Mariangula la escucha de pie, con las manos entrelazadas. La madre le entrega una bolsita de tela con sucres, le advierte que no juegue ni gaste el dinero y la niña sale hacia la puerta. Al abrirla, el interior ámbar se parte contra el azul del atardecer: primera aparición del valle.

La escena está construida sobre un **contraste de temperatura de color**: fuego y adobe en el interior (ámbar/marrón), noche azul afuera. Ese choque es el motor visual del Acto I y debe repetirse en el 3D.

### 1.2 Planos, duración y composición

Se distinguen cinco bloques de cámara, separados por cortes secos y reencuadres:

| Bloque | Timecode | Duración | Escala / cámara | Composición |
|---|---:|---:|---|---|
| **A. Establecimiento** | 00.0 – 04.9 | 4.9 s | Plano general/medio largo, 35 mm eq., cámara a ~1,15 m, leve contrapicado | Two-shot asimétrico. El fogón, el fuego y la paila ocupan el tercio izquierdo en primer término; Doña Carmen queda centro-izquierda y Mariangula a la derecha. Estantería de vasijas arriba a la izquierda, puerta de madera al fondo derecha. Mucho aire oscuro en el centro. |
| **B. Entrega y advertencia** | 04.9 – 13.3 | 8.4 s | Plano medio (cintura arriba), 50 mm eq., altura de ojos | Two-shot frontal, madre a la izquierda, hija a la derecha; las manos y el monedero quedan en el centro geométrico. Fondo de adobe y puerta muy desenfocados. La cámara se cierra lentamente sobre las manos en el momento de la entrega. |
| **C. Salida hacia la puerta** | 13.3 – 15.9 | 2.6 s | Plano medio-abierto/americano, 35 mm eq., tres cuartos desde el fondo de la cocina | La madre queda a la izquierda en segundo término, junto al fogón; Mariangula cruza el cuadro de izquierda a derecha hacia la puerta. Diagonal marcada por la mesa, la pared y el marco. Se ven más props: vasijas, tabla, panes. |
| **D. La mano en el picaporte** | 15.9 – 18.3 | 2.4 s | Plano medio por detrás que se cierra a inserto de mano, 50–85 mm eq. | Mariangula de espaldas, centrada, frente a la puerta de tablones verticales. El picaporte de hierro queda a la altura de su mano. Composición casi simétrica, con el marco de piedra a la derecha. |
| **E. Revelación del valle** | 18.3 – 20.03 | 1.73 s | Plano medio corto de perfil/tres cuartos por detrás, 50 mm eq., f/2 | La puerta se abre y la luz azul entra de golpe. El cuerpo de Mariangula ocupa el centro-izquierda; el valle y el cielo ocupan el tercio derecho. Fuerte separación cálido/frío, con humo atravesando el haz de luz. |

**Profundidad de campo:** en A y C es media (f/4–5.6): el fogón y la paila están nítidos, el fondo de la cocina se ablanda. En B, D y E es claramente baja (f/2–2.8): los rostros y las manos mandan; las vasijas y la pared son textura, no información. El desenfoque es suave, sin bokeh nervioso, típico de un 50 mm a distancia corta.

**Cámara:** movimientos lentos de dolly/push-in, sin cámara al hombro agresiva. Hay una deriva orgánica mínima (flotación de 1–2 px) que da vida sin distraer. Los cortes son secos, no hay fundidos entre bloques.

### 1.3 Paleta del interior (hex aproximados)

| Familia | Muestras | Dónde aparece |
|---|---|---|
| Hollín / negro cálido | `#0B0704` `#150F06` `#1E140B` | Esquinas, fondo de la pared, interior de la paila, sombras del pelo |
| Adobe en sombra | `#2B190A` `#3A2412` | Muro del fondo, jambas, bajo la estantería |
| Adobe medio | `#4D2E17` `#563D23` | Pared izquierda, ladrillo expuesto, fogón |
| Adobe iluminado | `#734729` `#8B5D3C` `#976743` | Zona de la pared bañada por el fuego; textura de paja y mortero |
| Madera | `#3A2412` `#5E3F20` `#7F5733` | Puerta, estantes, cuchara, mesa, silla |
| Fuego | `#C05A22` `#F2A24B` `#FFE9C9` | Brasas, llama media, núcleo casi blanco |
| Cobre / bronce | `#8C4E2C` `#B87445` `#E8B07A` | Paila, asas, reflejos del fuego |
| Hueso / blusas | `#D8C7AE` `#E7D8BF` `#8F7A63` | Blusas bordadas; el tono más frío aparece en los pliegues en sombra |
| Ciruela / rebozo | `#3A1F2C` `#22101C` | Rebozo de Mariangula; casi negro en las zonas sin luz |
| Azul falda | `#1E2A3A` `#2C3F55` | Falda plisada de Mariangula |
| Coral / collares | `#B5432F` `#C75B45` | Sarte de cuentas al cuello |
| Bordado | `#C97A86` `#A83B32` `#6E7B3E` `#D8B05A` | Rosas, capullos, hojas y detalles amarillos |
| Piel | `#B47B55` `#8D5731` | Rostros y manos; la madre algo más dorada, la hija más rosada |
| Humo | `#8A6A4F` (translúcido) | Vapor sobre la paila y haze en el haz de luz de la puerta |

**Lectura de paleta:** el interior no es “marrón plano”. Tiene una escala completa: negros de hollín, marrones de adobe, ámbar de fuego, cobre, marfil y pequeños acentos satélite (coral, rosa, verde oliva) en los bordados. La saturación general es media-baja; los acentos textiles son lo más saturado del cuadro.

### 1.4 Vestuario

**Doña Carmen (madre)**
- Pelo negro recogido en un moño bajo/trenza pegada, con raya al centro y algunas hebras sueltas.
- Blusa blanca de algodón, manga corta, escote cuadrado; bordado floral en mangas y pecho con rosas rosa/rojo, hojas verdes y detalles amarillos.
- Delantal-peto de cuadros pequeños en pardo/negro, con tirantes, bolsillo frontal y un motivo de enredadera bordado en el peto. Se ve usado, con arrugas y manchas de cocina.
- Falda oscura (casi no visible), cuerpo robusto, brazos descubiertos y manos de trabajo.
- Aretes dorados colgantes, pequeños. Sin anillos llamativos.
- Sostiene una cuchara de madera larga; el gesto es práctico, no teatral.

**Mariangula (hija)**
- Dos trenzas largas, gruesas, sobre el pecho, atadas con cintas de raso **rojo** y **azul**; el pelo es negro azabache, con brillo cálido.
- Blusa blanca de algodón con canesú y mangas bordadas: rosas rosa, capullos rojos, hojas verde oliva, puntilla calada en el borde. Las mangas son anchas y terminan en puño bordado.
- Rebozo de lana color ciruela/berenjena, doblado en bandas sobre los hombros y cruzado a la espalda; en la cocina se lee casi negro, en el exterior toma un tono vino apagado.
- Falda plisada azul marino con pretina ancha tejida en rosa/rojo y un faldón inferior con banda bordada en marfil, rojo, azul y motivos geométricos.
- Tres a cinco hileras de cuentas coral/rojo ladrillo, un pequeño dije/cruz dorada y aretes colgantes dorados con cuentas blancas.
- Calzado plano de cuero crudo (se ve en el exterior), pies descubiertos en parte.
- En el exterior lleva una bolsa de tela cruda colgada del brazo/cintura izquierda; probablemente el monedero o el mandado.

**Continuidad:** el vestuario es idéntico en las dos cinemáticas. La diferencia es de luz: en la cocina la blusa es marfil cálido; en el valle, a contraluz, se vuelve gris-crema y el rebozo casi negro. Esa pérdida de saturación es deliberada y hay que respetarla en el modelo 3D.

### 1.5 Arquitectura y props

- **Muros de adobe/bahareque expuestos:** ladrillos irregulares, mezcla con paja, zonas descascaradas, hollín cerca del fogón. El muro izquierdo recibe la luz cálida; el fondo se pierde en sombra.
- **Fogón bajo de adobe:** plataforma con hornilla, leña encendida, brasas y ceniza. Encima, una **paila grande de cobre/bronce** con dos asas, bruñida y abollada, con vapor constante.
- **Olla negra de barro** a la izquierda, sobre el fogón; tapa de cerámica; otras ollas y cuencos apilados.
- **Estantería rústica de madera** con vasijas de barro rojo, platos y una jarra; todo desalineado, polvoriento.
- **Mesa de madera** a la derecha con cuencos de barro, panes/arepas, papas y una tabla. Silla de madera con asiento de cuero o paja.
- **Puerta de tablones verticales**, madera oscura encerada, con **argolla/picaporte de hierro forjado** y cerradura simple; marco de piedra clara a la derecha.
- **Farol de aceite** colgado a la izquierda del umbral, con vidrio ámbar y base metálica. Es una práctica de luz importante en el plano de salida.
- **Calabazos secos y recipientes** colgados de la pared; cadenas, ganchos, trapos.
- **Humo y vapor** atraviesan la escena; son un elemento de composición, no solo de ambiente.
- Piso de tierra apisonada o madera muy oscura (apenas visible). Techo bajo, vigas de madera fuera de cuadro.

### 1.6 Luz, óptica, grano y grading

- **Fuente principal:** fuego sucre en el fogón, abajo a la izquierda, temperatura visual ≈ 2800–3200 K. Es key y practical a la vez: ilumina la paila, el rostro de la madre y la pared, y deja a Mariangula en una penumbra más fría.
- **Relleno:** luz suave y muy baja desde el frente/arriba, probablemente rebotada en paredes claras; mantiene detalle en las blusas sin borrar el contraste.
- **Negativo:** el lado derecho del cuadro cae a negro; no hay relleno duro. Las mejillas y el borde del rebozo reciben un rim cálido tenue.
- **Humo:** difunde la luz, crea halos alrededor de la paila y baja el contraste local. La imagen tiene una niebla interior leve, no limpia.
- **Lentes:** equivalentes a 35 mm para los planos abiertos y 50 mm para los medios; el inserto de manos se acerca a 85 mm. Diafragmas f/2–4. La distancia de cámara es humana, a la altura del pecho/ojos.
- **Grano:** fino, tipo 35 mm, visible sobre todo en las paredes oscuras y en el humo; no es ruido digital grueso. Hay una ligera halación cálida en las llamas y en el borde de la paila.
- **Grading:** base sepia-ámbar, negros aplastados pero no puros (`#0B0704`), altas luces marfil/crema, saturación moderada, viñeteado suave. No hay teal-orange agresivo; el frío aparece recién al final, cuando se abre la puerta.

### 1.7 Qué ocurre segundo a segundo

| Segundo | Acción visible |
|---:|---|
| 0–1 | Plano de establecimiento. El fuego arde bajo la paila; Doña Carmen revuelve con la cuchara de palo. Mariangula está a la derecha, quieta, con las manos entrelazadas. |
| 1–2 | La madre habla y sigue revolviendo; la hija escucha, mirada baja. El vapor sube y cruza el rostro de la madre. |
| 2–3 | La madre se lleva una mano al pelo/sien y se seca el sudor; continúa la conversación. La hija permanece inmóvil. |
| 3–4 | Doña Carmen vuelve a la paila, prueba el caldo o lo remueve; la cámara empieza a cerrarse. |
| 4–5 | La madre se gira hacia Mariangula y saca del delantal una **bolsita de tela oscura con sucres**. La hija extiende la mano. |
| 5–6 | La madre sostiene el monedero con las dos manos; la hija abre la palma. La cámara está en plano medio. |
| 6–7 | **Entrega de los sucres:** contacto de manos en el centro del cuadro. La madre dice la primera frase. |
| 7–8 | Mariangula recibe el monedero y lo mira en su palma; la madre la observa. |
| 8–9 | La hija cierra la mano; la madre empieza a dar la instrucción de la compra. |
| 9–10 | La madre habla; la hija escucha con la mirada baja y el puño cerrado contra el pecho. |
| 10–11 | La madre gesticula; la hija responde algo breve. El monedero sigue en su mano. |
| 11–12 | Mariangula se guarda los sucres en la cintura/delantal. La madre apoya la mano en el borde de la paila. |
| 12–13 | **Advertencia:** la madre extiende el brazo y señala hacia la puerta/calle. La hija levanta la vista y gira la cabeza. |
| 13–14 | Mariangula se da vuelta y camina hacia la puerta. La madre retoma la cuchara y vuelve a revolver. |
| 14–15 | La hija cruza el cuadro de espaldas; se ven la mesa, las vasijas y los panes. La madre queda en segundo término. |
| 15–16 | Mariangula llega a la puerta y se detiene frente a los tablones; busca el picaporte. |
| 16–17 | Plano más cerrado: la mano se posa en el **hierro forjado**. La puerta todavía está cerrada. |
| 17–18 | La puerta cede; entra una línea de luz azul por la rendija y se ilumina el perfil de la niña. |
| 18–19 | La puerta se entreabre. El humo atraviesa la luz fría. Se ve el valle azul y una silueta de árbol. |
| 19–20.03 | La puerta está abierta. Mariangula se recorta en el umbral, entre el interior ámbar y el exterior azul. Pausa; corte seco. |

**Momentos clave para subtítulos:** entrega de sucres → 5.4–8.0 s; instrucción de la compra → 8.2–12.4 s; advertencia → 12.6–16.6 s; última frase → 16.8–19.0 s; revelación del valle sin diálogo → 18.3–20.03 s.

### 1.8 Subtítulos sugeridos (cocina)

| # | Inicio | Fin | Hablante | Texto |
|---:|---:|---:|---|---|
| 1 | 5.4 | 8.0 | Doña Carmen | Mariangula, toma estas sucres. |
| 2 | 8.2 | 12.4 | Doña Carmen | Corre a comprar dos libras de tripa mishqui fresca para la venta de mañana. |
| 3 | 12.6 | 16.6 | Doña Carmen | ¡No te quedes jugando con los muchachos de la calle ni te gastes un solo sucre! |
| 4 | 16.8 | 19.0 | Doña Carmen | Que con esto comemos toda la semana. |

---

## 2. Cinemática de la salida

### 2.1 Sinopsis y plano único

Es un **plano secuencia de 10.03 s**, sin cortes. Mariangula sale de la casa al patio de tierra y camina hacia el valle. La cámara avanza detrás de ella, atraviesa el umbral y la deja cada vez más pequeña frente a las montañas. El atardecer es el verdadero protagonista: cielo lavanda, nubes rosadas, cordillera azul y campos verde salvia.

La toma se puede dividir en fases de composición, aunque no haya corte:

| Fase | Timecode | Descripción |
|---|---:|---|
| **Umbral** | 00.0 – 02.3 | Plano medio por detrás dentro de la casa. El marco de la puerta encuadra a Mariangula; el farol queda a la izquierda, el picaporte a la derecha. Afuera, azul profundo. |
| **Cruce** | 02.3 – 04.5 | La cámara atraviesa la puerta mientras ella camina. Se abren las jambas de adobe y aparece el valle; el cielo rosado entra en cuadro. |
| **Patio** | 04.5 – 07.5 | La figura se aleja por el patio de tierra. A la derecha, la casa de adobe con porche de madera; a la izquierda, eucaliptos y un poste. |
| **Permanencia** | 07.5 – 10.03 | Mariangula se detiene, centrada, de espaldas. El paisaje domina: campos, agaves, tres capas de montañas y el degradado rosa-lavanda. |

**Composición:** simetría axial con la figura en el centro. El horizonte está a ≈28 % de la altura (y ≈200 px en 720p), lo que deja dos tercios de cielo/valle y un tercio de tierra. La casa y el porche cierran el lado derecho; el eucalipto y el poste equilibran la izquierda. En los primeros segundos, el marco de la puerta funciona como “frame within a frame” y añade profundidad.

**Cámara:** dolly de avance suave, a velocidad de caminata (≈0.2 m/s), con flotación orgánica mínima. Altura ≈1.5 m, ligeramente por encima de la cintura de la niña. La distancia efectiva crece porque ella camina más rápido que la cámara: de plano medio a plano entero/figura pequeña en el paisaje.

### 2.2 Paleta del exterior (hex aproximados)

| Familia | Muestras | Dónde aparece |
|---|---|---|
| Cielo cenit | `#8F93A6` `#9EA3B5` | Parte alta del cielo, azul grisáceo |
| Nubes lavanda | `#B6B4C1` `#C7C0CA` | Nubes altas y difusas |
| Rosa / malva horizonte | `#CBB5BA` `#D8BFC2` `#E8CFC8` | Banda sobre la cordillera; el punto más cálido es `#F0D3CF` |
| Montaña lejana | `#6D7B8F` `#526378` | Primera capa de cordillera, muy atmosférica |
| Montaña media | `#465263` `#384552` | Segunda capa, más oscura y azul |
| Loma / bosque cercano | `#2D3538` `#26292B` | Siluetas de árboles y lomas |
| Valle / campos | `#2C352F` `#3E4A3B` `#59624A` | Praderas y cultivos, verde salvia desaturado |
| Tierra / camino | `#555252` `#615C5C` `#6D6258` | Patio de tierra, piedras, sendero |
| Adobe exterior | `#4A3B2F` `#5C4A3B` `#7E6650` | Casa y jambas en sombra; borde iluminado por el cielo |
| Piedra | `#6B6258` `#7C746A` | Muro bajo, umbral, piedras del patio |
| Eucalipto / follaje | `#303534` `#2C3131` `#3A4038` | Árboles, setos, matorral |
| Flores amarillas | `#D6B33C` `#C99A2E` | Pequeño acento saturado a la derecha |
| Blusa a contraluz | `#C2B8C3` `#8E857F` | El marfil se enfría; el bordado pierde saturación |
| Falda azul | `#0E1822` `#1B2A38` | Falda en silueta, casi negra en los pliegues |
| Rebozo / pelo | `#221E23` `#3A2230` `#141016` | Rebozo ciruela y cabello |
| Cintas | `#B23A32` `#2E5C8A` | Acentos rojo y azul de las trenzas |
| Cielo del umbral | `#7B92B0` `#94A7C2` | Transición interior/exterior; clave para el 3D |

**Lectura de paleta:** es un atardecer **pastel y frío**, no un naranja intenso. El sol ya se puso; la luz es indirecta y suave. El magenta está solo en una banda fina del horizonte. Los verdes están desaturados y tirados a gris-verde. Los negros están levantados (`#101418`), con bruma azul. La piel y el vestuario pierden saturación; el único acento cálido fuerte son las cintas y las flores amarillas.

### 2.3 Vestuario, arquitectura y props (continuidad)

- **Vestuario:** idéntico al de la cocina. En exterior se ven las sandalias planas de cuero, la bolsa de tela cruda al costado izquierdo y el vuelo de la falda azul con la banda bordada del ruedo. Las trenzas rebotan apenas; las cintas roja y azul son el detalle más legible a distancia.
- **Casa:** muro de adobe con revoque irregular, puerta de tablones, umbral de piedra, porche lateral con postes y vigas de madera, techo de teja oscura. La casa está en silueta, con el borde superior recortado contra el cielo.
- **Patio:** tierra apisonada, piedras sueltas, maleza baja, un muro de pirca a la derecha, macetas con flores amarillas.
- **Paisaje:** eucaliptos altos y delgados, agaves/pencas, setos, campos de cultivo, caminos rurales, tres capas de montañas. La escala es fundamental: Mariangula debe verse pequeña frente al valle.
- **Props:** bolsa de tela, sandalias, puerta, farol (visible al inicio dentro de la casa), flores, piedras. No hay vehículos ni objetos modernos.

### 2.4 Luz, óptica, grano y grading

- **Luz:** hora azul/dorada tardía, sol bajo el horizonte. No hay sombras duras ni disco solar. La iluminación es ambiental y direccional muy suave, con el cielo como gran softbox. La casa y la figura están a contraluz; el borde de la blusa y las trenzas recibe un rim frío.
- **Temperatura:** Sombras ≈6500–7500 K con tinte magenta; luces del cielo rosadas. El balance general es frío, con la banda cálida del horizonte como excepción.
- **Óptica:** 35 mm equivalente, f/5.6–8, foco profundo. La figura y el paisaje están nítidos; la cordillera lejana se suaviza por bruma atmosférica, no por desenfoque óptico. Hay una ligera respiración de foco al atravesar el umbral.
- **Grano:** fino, uniforme, más visible en el cielo y en las zonas oscuras de la falda. No hay ruido de color.
- **Grading:** contraste bajo, negros levantados, verdes desaturados 15–25 %, altas luces pastel, viñeteado suave. La imagen tiene un velo atmosférico azul-lavanda. Evitar cualquier LUT “teal-orange” fuerte: aquí el efecto es naturalista y melancólico.

### 2.5 Qué ocurre segundo a segundo

| Segundo | Acción visible |
|---:|---|
| 0–1 | Interior del umbral. Mariangula de espaldas, encuadrada por la puerta; farol a la izquierda; afuera, azul profundo y una montaña lejana. |
| 1–2 | Da un paso y cruza el umbral. La cámara avanza; la luz fría le da en el hombro y la blusa. |
| 2–3 | Sale al patio. Se ven las jambas de adobe y un eucalipto arriba a la derecha; el cielo empieza a teñirse. |
| 3–4 | Se revela el valle: banda rosada sobre la cordillera, campos verdes, camino de tierra. |
| 4–5 | Camina alejándose por el patio; a la derecha aparece la casa con el porche de madera. |
| 5–6 | Plano más amplio: Mariangula centrada, falda azul, bolsa al costado; agaves y árboles. |
| 6–7 | Sigue caminando; la figura se recorta sobre el valle. El cielo es rosa-lavanda. |
| 7–8 | Se detiene y queda de espaldas, centrada. Silencio visual: el paisaje toma el cuadro. |
| 8–9 | Se mantiene inmóvil; se aprecian las capas de montañas y las flores amarillas del primer término. |
| 9–10.03 | Último hold. El cielo se intensifica apenas; corte seco, sin fundido a negro. |

**Momentos clave para subtítulos:** la narración puede empezar en 0.6 s, cuando ya se ve el valle por la puerta; el cielo rosado se revela entre 3 y 5 s; la figura se detiene hacia 7–8 s, momento ideal para la frase de partida.

### 2.6 Subtítulos sugeridos (salida)

| # | Inicio | Fin | Hablante | Texto |
|---:|---:|---:|---|---|
| 1 | 0.6 | 4.0 | Narración | El sol caía sobre el valle y las montañas se teñían de violeta. |
| 2 | 4.2 | 7.0 | Narración | Sobre la cordillera, el cielo se encendía en rosa y malva. |
| 3 | 7.2 | 9.8 | Narración | Y Mariangula partió al pueblo con los sucres de su madre. |

---

## 3. Continuidad visual entre las dos cinemáticas

| Elemento | Cocina | Salida | Regla para el 3D |
|---|---|---|---|
| Temperatura | Ámbar 2800–3200 K | Azul-lavanda 6500–7500 K | El contraste cálido/frío es narrativo: no lo neutralices con un balance plano. |
| Negro | `#0B0704` (cálido) | `#101418` (azul) | Usa dos negros distintos según el espacio. |
| Piel | `#B47B55` | `#B98A68` / más fría | La piel pierde saturación al aire libre. |
| Blusa | `#D8C7AE` | `#C2B8C3` | El marfil se enfría a contraluz; no la dejes blanca pura. |
| Rebozo | `#22101C` | `#221E23` | Casi negro ciruela en ambos; en exterior con rim frío. |
| Falda | `#1E2A3A` | `#0E1822` | Azul marino profundo, nunca azul brillante. |
| Adobe | `#4D2E17`–`#976743` | `#4A3B2F`–`#7E6650` | Mismo material, distinta exposición. |
| Cielo | No visible | `#8F93A6` → `#E8CFC8` | Es la referencia maestra del exterior. |
| Acentos | Coral, rosa, verde oliva | Rojo/azul de cintas, amarillo de flores | Mantén los acentos textiles; son la firma del personaje. |

**El umbral de la puerta** es el punto de unión: interior `#4D2E17`/`#734729`, exterior `#7B92B0`/`#94A7C2`. En el juego, la transición de la cocina al patio debe sentirse como pasar de una cueva cálida a un valle frío.

---

## 4. Recomendaciones concretas para el escenario 3D

### 4.1 Cielo y atmósfera

- **Sky dome / gradient shader** de tres o cuatro paradas verticales:
  - cenit `#7E8499`
  - medio `#A9A6B8`
  - horizonte `#E4C9C4`
  - banda cálida fina `#F0D3CF` a 5–12° sobre el horizonte.
- Añadir nubes altas en pinceladas lavanda `#B6B4C1`/`#C7C0CA`, con opacidad baja y movimiento lentísimo. No nubes volumétricas densas: la referencia es limpia y pastel.
- **Niebla:** `THREE.FogExp2` color `#A99CA6`, densidad inicial **0.010–0.015** (ajustar según escala de la escena). Si usas `THREE.Fog` lineal: near ≈25, far ≈180–220. La niebla debe ser más densa cerca de las montañas; si es posible, combina una niebla global suave con un plano de bruma horizontal a media altura del valle.
- **Capas de montaña:** tres planos de silueta con `#6D7B8F` (lejana), `#526378` (media) y `#384552`/`#3A4757` (cercana). La lejana debe tener menor contraste y más mezcla con el cielo. Evita geometría con detalle: son masas.
- **Sol:** ya está bajo el horizonte; no pongas disco visible. Si necesitas un glow, un sprite muy tenue `#FFD9C8` detrás de la cordillera, con opacidad 0.1–0.2.
- **Tone mapping:** `ACESFilmicToneMapping`, `toneMappingExposure` ≈0.95–1.05, `outputColorSpace = SRGBColorSpace`. El atardecer debe quedar suave, no quemado.

### 4.2 Rig de luces

| Luz | Color | Intensidad sugerida | Notas |
|---|---|---:|---|
| Direccional “sol poniente” | `#FFC2A0` | 1.2–1.6 | Elevación 3–6°, azimut detrás de la casa; sombras suaves (`PCFSoftShadowMap`), radio amplio. |
| Hemisphere / ambiente | cielo `#8D96B5`, suelo `#5B4636` | 0.5–0.7 | Es la luz principal del valle; mantiene las sombras azules. |
| Rebote de tierra | `#C98A5A` | 0.2–0.3 | Rebote cálido muy bajo sobre la falda y la parte baja de los muros. |
| Portal de la puerta | `#84A6CC` | 2–4 | Area/spot desde el exterior hacia el interior; simula la entrada de luz fría. Añadir un plano aditivo de “god ray” con humo. |
| Fuego del fogón | `#FF9B4A` | 8–14 (point, distance 6–8, decay 2) | Flicker orgánico ±15 %, frecuencia irregular; segunda luz de brasas `#C24A1E` más baja y roja. |
| Relleno interior | `#8A5A3A` | 0.3–0.5 | Muy suave, para que las blusas no se pierdan en negro. |
| Rim de puerta | `#B7C6E0` | 1–2 | Rim frío sobre el pelo, el hombro y el borde de la blusa al salir. |

La cocina debe tener **exposición para las altas luces del fuego**: el fondo cae a negro, pero las blusas conservan textura. El exterior debe exponerse para el cielo, aceptando que la figura quede a contraluz.

### 4.3 Materiales (PBR)

| Material | Color base | Roughness / Metalness | Detalle |
|---|---|---:|---|
| Adobe | `#8A5A3C` con variantes `#A9744F` y `#5C3B26` | 0.92–0.98 / 0.0 | Normal map con paja, grietas y ladrillos irregulares; vertex colors para manchas; hollín `#2A1D15` cerca del fogón. |
| Adobe en sombra | `#5C4A3B` | 0.95 / 0.0 | Zonas húmedas o en penumbra; no usar gris puro. |
| Piedra | `#6B6258`, `#7C746A` | 0.92–0.98 / 0.0 | Cantos rodados, umbral, muro de pirca; biseles irregulares. |
| Madera | `#4A3120`, `#5E3F20` | 0.75–0.85 / 0.0 | Veta vertical en la puerta, nudos, desgaste en los bordes; sin brillo plástico. |
| Hierro forjado | `#2B2724` | 0.45–0.6 / 0.7–0.85 | Picaporte, argollas, bisagras; óxido sutil `#6B3E2A` en rincones. |
| Cobre / bronce | `#B87445` | 0.30–0.40 / 1.0 | Paila con envMap cálido; pátina `#6E4A33` en las asas y el borde; abolladuras. |
| Barro / terracota | `#8A4A32`, `#A85C3E` | 0.85–0.95 / 0.0 | Ollas, cuencos, jarra; variación de cocción. |
| Tela cruda | `#D8C7AE`, `#E7D8BF` | 0.95–1.0 / 0.0 | Blusas; micro normal map de tejido; bordado en textura de color (no geometría). |
| Rebozo | `#3A1F2C` | 0.85–0.9 / 0.0 | Lana con sheen suave; pliegues amplios; borde con flecos. |
| Falda | `#1E2A3A` | 0.9 / 0.0 | Plisado geométrico; banda del ruedo `#B8A08E` con motivos rojos/azules. |
| Tierra | `#6D6258` | 1.0 / 0.0 | Manchas `#7A6A5A` y `#4E463F`; piedras sueltas, hierba seca. |
| Vegetación | `#3E4A3B`, `#59624A` | 0.9 / 0.0 | Verde salvia desaturado; eucalipto `#303534`; agave `#5E6F5A`; troncos `#8A7E6E`. |
| Flores | `#D6B33C` | 0.8 / 0.0 | Acento puntual; no convertir el patio en un jardín saturado. |

**Textiles:** el bordado de la blusa es un rasgo de identidad. Usa una textura de color con rosas `#C97A86`, rojos `#A83B32`, hojas `#6E7B3E` y toques `#D8B05A`; reserva la geometría solo para el volumen de las mangas y el rebozo. El rebozo debe leerse casi negro en interiores y vino apagado con rim frío en exteriores.

### 4.4 Color grading y postproceso

- **Interior:** LUT cálida con negros `#0B0704`, blancos `#F4E3CC`, saturación media. Añadir bloom suave en el fuego y el cobre (threshold ≈0.85, strength ≈0.15, radius ≈0.6), halación mínima, viñeta 0.2–0.3 y grano 0.03–0.06.
- **Exterior:** negros `#101418`, blancos `#F0E3DC`, verdes −20 % de saturación, sombras ligeramente azuladas. Contraste bajo, viñeta 0.15–0.25, grano fino 0.02–0.04. Nada de teal-orange fuerte.
- **Transición:** al abrir la puerta, anima la exposición/adaptación (0.4–0.8 s) y sube el rim frío. El jugador debe “sentir” el cambio de temperatura.
- **Cámara:** FOV 45–55° para el equivalente 35 mm; 30–40° para retratos/insertos (50–85 mm). En la cocina, poca profundidad de campo (f/2.8–4); en el valle, foco profundo (f/5.6–8). Movimientos de dolly de 0.15–0.25 m/s, con flotación de cámara de 0.01–0.02 m a 0.3–0.5 Hz.

### 4.5 Integración de los videos en el juego

- Usa `poster_salida.jpg` como fondo de portada/título y `poster_cocina.jpg` como tarjeta del Acto I. Los posters ya tienen el grading final; no les apliques filtros CSS.
- Reproductor: `preload="metadata"`, `playsinline`, autoplay silenciado solo si la política del navegador lo permite; reproduce con gesto del usuario. Superpón los subtítulos del JSON y pausa la lógica del juego mientras el video está activo.
- **Subtítulos:** tercio inferior, máximo 2 líneas, 44–52 px a 1080p, color `#FFF8EE`, caja negra al 55 % o sombra suave, nombre del hablante en `#E8C9A6` y versalitas. No tapar rostros ni manos. Duración mínima 1.5 s; aquí todas las líneas superan ese umbral.
- **Aspect ratio:** el video es 16:9 con barras horneadas. Si el contenedor es 16:9, se verá exacto. Si es más alto, usa `object-fit: cover` con un zoom del 2–4 % o conserva las barras para el look cinemático; nunca estires.
- **Fallback:** si el video falla, muestra el poster y los subtítulos con temporizador. Si el usuario prefiere saltar, ofrece “Saltar cinemática” después de 2 s.
- **Audio:** la pista es estéreo 48 kHz. Si el juego añade música o ambientes, baja el audio del video o ecualiza para no competir con la narración; verifica la sincronía de los subtítulos contra la pista final.

### 4.6 Checklist de continuidad 3D

- [ ] El cielo del patio usa el mismo degradado que `poster_salida.jpg` (cenit lavanda → horizonte rosado).
- [ ] La niebla es `#A99CA6` y no gris neutro; las montañas lejanas se funden con el cielo.
- [ ] Los verdes están desaturados; ningún verde “césped” saturado.
- [ ] El adobe tiene grano, paja, grietas y variación de color; no es un plano marrón liso.
- [ ] La paila de cobre tiene reflejo cálido y pátina; no es plástico naranja.
- [ ] La puerta de la cocina tiene tablones verticales, hierro forjado y un rim azul al abrirse.
- [ ] El rebozo es ciruela casi negro; la blusa es marfil, no blanco puro.
- [ ] Las cintas roja y azul de las trenzas son legibles a distancia.
- [ ] La figura se ve pequeña frente al valle; la escala de las montañas es amplia.
- [ ] La cámara tiene poca DOF en la cocina y foco profundo en el valle.
- [ ] Los subtítulos respetan el tercio inferior y no tapan la acción de las manos.

---

## 5. Assets generados

### 5.1 Videos

| Archivo | Origen | Duración |
|---|---|---:|
| `web/assets/cinematics/acto1_cocina.mp4` | `cinematicas/cinematica1_cocina.mp4` | 20.03 s |
| `web/assets/cinematics/acto1_salida.mp4` | `cinematicas/cinematica salida de casa .mp4` | 10.03 s |

### 5.2 Posters

| Archivo | Frame fuente | Por qué |
|---|---:|---|
| `web/assets/cinematics/poster_salida.jpg` | 9.0 s | Composición centrada, figura completa, banda rosa sobre la cordillera, patio y flores amarillas; el encuadre más limpio y “de portada”. |
| `web/assets/cinematics/poster_cocina.jpg` | 7.0 s | El instante de la entrega de sucres: manos en el centro, rostros cálidos, paila y fuego en el borde; resume el conflicto del Acto I. |

### 5.3 Stills

| Archivo | Segundo | Contenido |
|---|---:|---|
| `stills/cocina_01.jpg` | 0.6 | Plano general: fuego, paila, madre revolviendo, hija escuchando. |
| `stills/cocina_02.jpg` | 2.5 | Two-shot medio: madre habla, hija con manos entrelazadas. |
| `stills/cocina_03.jpg` | 5.0 | La madre sostiene el monedero de tela; la hija extiende la mano. |
| `stills/cocina_04.jpg` | 7.0 | Entrega de los sucres, manos en el centro del cuadro. |
| `stills/cocina_05.jpg` | 8.4 | Mariangula con el monedero en la palma; mirada baja. |
| `stills/cocina_06.jpg` | 11.6 | La hija se guarda los sucres en la cintura; la madre habla. |
| `stills/cocina_07.jpg` | 12.8 | Advertencia: la madre señala hacia la puerta. |
| `stills/cocina_08.jpg` | 15.0 | Mariangula cruza hacia la puerta; madre al fondo junto al fogón. |
| `stills/cocina_09.jpg` | 17.2 | Detalle de la mano en el picaporte de hierro. |
| `stills/cocina_10.jpg` | 19.6 | La puerta abierta: interior ámbar contra valle azul. |
| `stills/salida_01.jpg` | 0.2 | Umbral desde dentro; farol, marco de puerta y valle azul. |
| `stills/salida_02.jpg` | 2.0 | Cruce del umbral; jambas de adobe y luz fría. |
| `stills/salida_03.jpg` | 4.0 | Valle revelado y enmarcado por la puerta; cielo rosado. |
| `stills/salida_04.jpg` | 6.0 | Mariangula camina por el patio; casa con porche a la derecha. |
| `stills/salida_05.jpg` | 8.0 | Figura centrada frente a las montañas; composición de portada. |
| `stills/salida_06.jpg` | 9.5 | Hold final: valle, flores amarillas, silencio visual. |

### 5.4 JSON de integración

`docs/cinematic_shots.json` contiene las rutas, duraciones, posters, stills y subtítulos listos para importar. Los `src` y `poster` son relativos a `web/`, tal como los consume el juego.

---

## 6. Notas finales de producción

- El material es visualmente consistente entre ambos clips: mismo vestuario, misma casa, misma hora. La continuidad de luz está resuelta por el paso del umbral.
- La cocina tiene una textura de **humo interior** que conviene replicar con sprites suaves y un `fog` volumétrico muy tenue; sin él, el 3D se verá demasiado limpio.
- El exterior debe sentirse **frío y amplio**, no naranja. Si el motor aplica un sol cálido intenso, el resultado traiciona la referencia.
- Los posters y stills ya están graduados. Úsalos como “ground truth” para comparar el render: cielo, niebla, adobe, cobre y textiles.
- No se modificó `index.html`, `style.css` ni `patio_scene.js`.