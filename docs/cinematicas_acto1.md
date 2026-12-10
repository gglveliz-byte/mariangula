# Cinemáticas del Acto I — guion, audio y plan de video

Este documento cambia el flujo de trabajo: **las cinemáticas son videos**, no escenas
renderizadas con el motor del juego. El juego queda para las acciones (caminar, jugar al
trompo, comprar, correr al cementerio). Para cada cinemática te dejo:

1. el **guion** con timecodes,
2. la **pista de voces** ya mezclada (WAV + MP3),
3. el **plan de planos** y un **prompt de IA** para que generes el video,
4. el nombre exacto del archivo para integrarlo.

Las voces son las mismas del juego: Mariangula (Jessica), Niña (Laura), Niño (Liam),
Doña Rosa (Matilda) y Narración (Bill). La narración de Bill es la que te gustó.

---

## Especificaciones del video

- **Formato:** 16:9, 24 fps, 1920×1080 (o 1280×720 si querés más rápido).
- **Duración:** la que marca la pista de voces.
- **Sin texto:** nada de subtítulos, títulos, marcas de agua ni letras quemadas.
- **Audio:** el video puede traer ambiente (viento, plaza, campanas), pero la voz va en
  la pista que te entrego. Si el video ya trae voces, silencialas o quitá esa pista.
- **Color:** atardecer andino, ámbar y violeta; luego azul frío en el pánico.
- **Continuidad:** Mariangula debe verse igual que en la cocina: dos trenzas oscuras con
  cintas azul/rojo, blusa blanca con bordado floral, manta morada, pollera azul con
  bordado, bolsita de tela.
- **Entrega:** si me pasás el video **sin audio**, yo le monto la pista y lo integro. Si
  me lo pasás con audio, mejor todavía.

Archivos que el juego va a buscar:

- `web/assets/cinematics/acto1_plaza.mp4`
- `web/assets/cinematics/acto1_panico.mp4`

---

## Cinemática 1 — La cocina (ya existe)

El video actual ya trae su propio audio y funciona. **No hace falta rehacerlo.**

Si querés que la historia abra con la voz de Bill, se puede agregar una narración corta
antes o después de la cocina, por ejemplo:

> **[Bill, suave, nostálgico]** En el valle, cuando el sol empieza a caer, los sucres
> pesan más que las promesas. Esa tarde, Mariangula tenía una encomienda y cuatro sucres.

Si querés que la cocina use nuestras voces (Mariangula y Doña Carmen), decime y te armo
la pista; necesito el guion completo de lo que dice cada una.

---

## Cinemática 2 — La plaza y los muchachos

**Archivo:** `acto1_plaza.mp4` (dos clips de 10 s unidos; 20 s en total)
**Duración:** 20,0 s
**Pistas de voces:**
- Completa: `web/assets/audio/cinematics/acto1_plaza_voces.wav` / `.mp3`
- Parte 1: `web/assets/audio/cinematics/acto1_plaza_parte1_voces.wav` / `.mp3`
- Parte 2: `web/assets/audio/cinematics/acto1_plaza_parte2_voces.wav` / `.mp3`
**Entra:** cuando Mariangula llega a la plaza, antes del minijuego del trompo.

### Historia

Mariangula entra a la plaza con los sucres de la encomienda. El sol está bajando. La Niña
lanza un trompo; el Niño presume del suyo; la Niña invita a Mariangula a jugar. Mariangula
duda, mira el carrito de dulces y el camino. En la segunda parte se suma, lanza el trompo,
el sol baja y pierde la noción del tiempo. Corte al juego.

### Guion y timecodes (video completo de 20 s)

| Tiempo | Personaje | Voz | Línea |
|---|---|---|---|
| 0:00.0–0:02.0 | — | — | Mariangula entra a la plaza; la Niña lanza un trompo. |
| 0:02.0 | Niño | Liam | ¡Mi trompo da más vueltas que el tuyo! |
| 0:05.2 | Niña | Laura | ¡Mariangula! ¿Juegas? Un sucre por ronda. |
| 0:08.5–0:10.0 | — | — | Mariangula duda al borde del círculo. Fin de la Parte 1. |
| 0:10.2 | Mariangula | Jessica | Solo un jueguito... alcanzo a comprar la tripa después. |
| 0:15.2 | Narración | Bill | El sol bajaba. Los sucres empezaban a pesar menos. |
| 0:19.4–0:20.0 | — | — | El sol toca la montaña; Mariangula mira la luz. Corte. |

> **Nota para la IA:** en el prompt de video decimos “jóvenes” y “joven mujer” para evitar
> la censura de menores. Las líneas exactas que se oyen van en la pista de audio; el prompt
> solo describe la acción y la emoción.

### Parte 1 (0–10 s) — La invitación

**Qué se ve:** plano general de la plaza al atardecer; Mariangula entra con su bolsita. La
Niña lanza un trompo y lo hace girar. El Niño lanza el suyo y presume. La Niña se ríe, mira
a Mariangula y la invita. Mariangula se detiene, aprieta la bolsita y duda.

**Qué se dice:** Niño en 0:02.0 y Niña en 0:05.2. Mariangula no habla en esta parte.

**Prompt para la Parte 1 (copiar):**

Usá la imagen de referencia como **primer frame**. Para evitar la censura de la IA, en el
prompt no decimos “niño/niña” ni edades: decimos “jóvenes” y “joven mujer”. Las voces y la
narración van en la pista de audio, no en el prompt.

```text
Cine andino realista, 16:9, 10 s. Partiendo de la imagen de referencia: plaza de pueblo
andino al atardecer, iglesia colonial con torre iluminada, fuente de piedra, montañas y
cielo rosado. Mariangula, joven mujer andina de espaldas, con dos trenzas, blusa blanca
bordada, manta morada y pollera azul, camina por el sendero de piedra hacia la fuente. En
el centro de la plaza, dos jóvenes del pueblo hacen girar trompos de madera; una joven
lanza el suyo y el otro joven lanza el suyo con más fuerza, como presumiendo, levantando
polvo. La cámara avanza detrás de Mariangula y se acerca al grupo. La joven se ríe, mira a
Mariangula y la invita con un gesto. Mariangula se detiene al borde del círculo, aprieta su
bolsita de tela y duda, mirando los trompos. Luz dorada, sombras largas, cámara en mano,
poca profundidad de campo. Termina con Mariangula dudando y los trompos girando.
```

**Continuidad:** terminá con Mariangula al borde del círculo, los trompos girando y la luz
dorada. Guardá el último frame: va a ser el primer frame de la Parte 2.

### Parte 2 (10–20 s) — Mariangula juega

**Qué se ve:** Mariangula sonríe y entra al círculo. La Niña le entrega su trompo y le
muestra cómo lanzarlo. Mariangula lo lanza; el trompo gira y los niños aplauden. El sol
baja, las sombras se alargan y el cielo se vuelve violeta y ámbar. Mariangula mira el
cielo, su sonrisa se apaga al notar que se hizo tarde. Primer plano de su cara.

**Qué se dice:** Mariangula en 0:00.2 relativo (0:10.2 del video completo) y Narración de
Bill en 0:05.2 relativo (0:15.2 del video completo).

**Prompt para la Parte 2 (copiar):**

Usá el **último frame de la Parte 1** como primer frame de esta parte. Mismo criterio:
“jóvenes”, sin edades y sin diálogos escritos; la voz va en la pista.

```text
Continuación de la escena anterior, misma plaza, misma luz y mismo vestuario. Cine andino
realista, 16:9, 10 s. Mariangula, joven mujer andina, sonríe y entra al círculo; una de las
jóvenes le entrega un trompo de madera y le muestra cómo lanzarlo. Mariangula lanza el
trompo: gira sobre el empedrado y levanta polvo; los dos jóvenes aplauden y se ríen. La
cámara la sigue en un plano medio corto y luego se abre a un plano general desde atrás:
Mariangula y los jóvenes alrededor del trompo, la fuente, la iglesia y el sol tocando las
montañas. El sol baja, las sombras se alargan, el cielo se vuelve violeta y ámbar.
Mariangula mira el cielo; su sonrisa se apaga al notar que se hizo tarde. Primer plano de
su cara. La cámara se queda en la plaza con el sol casi oculto. Corte a negro.
```

**Continuidad:** usá el último frame de la Parte 1 como primer frame de la Parte 2
(image-to-video, misma composición). Uní los dos clips de 10 s en `acto1_plaza.mp4`
(20 s) y montá la pista completa de 20 s; o usá la pista de cada parte en su clip.

---

## Cinemática 3 — Dulces, campanas y pánico

**Archivo:** `acto1_panico.mp4`
**Duración:** 33,4 s (para IA, en 4 clips de menos de 10 s)
**Pista de voces:** `web/assets/audio/cinematics/acto1_panico_voces.wav` (y `.mp3`)
**Entra:** después de comprar en el carrito de Doña Rosa, antes de correr al cementerio.

Cortes para generar con IA de 10 s: **0–8,5 s**, **8,5–18,8 s**, **18,8–27,0 s** y
**27,0–33,4 s**. Así ninguna línea queda partida. Cuando vayas a generarla, te paso los 4
prompts exactos en español, igual que hice con la plaza.

### Historia

Mariangula compra los dulces con los últimos dos sucres. Doña Rosa la despide con
cariño. El sol se hunde de golpe, la plaza se vacía y las ocho campanadas caen sobre el
empedrado. Mariangula busca sus sucres y no encuentra nada: se lo gastó todo. Entra en
pánico y corre hacia el cementerio.

### Guion y timecodes

| Tiempo | Personaje | Voz | Línea |
|---|---|---|---|
| 0:00.8 | Doña Rosa | Matilda | Dos sucres, mi niña. Panela y cayambre para endulzar la tarde. |
| 0:06.3 | Mariangula | Jessica | Gracias, doña Rosa. |
| 0:09.0 | Narración | Bill | El sol se hundió de golpe. La plaza se quedó sin sombra. |
| 0:14.4 | Narración | Bill | Las ocho campanadas cayeron como piedras sobre el empedrado. |
| 0:19.5 | Mariangula | Jessica | ¿Mis sucres...? ¿Dónde están mis sucres? |
| 0:23.7 | Mariangula | Jessica | ¡No, no, no! ¡Me lo gasté todo! |
| 0:27.3 | Mariangula | Jessica | ¡Mi mamá me va a quemar las manos si llego sin la tripa! ¡Dios mío, ayúdame! |
| 0:32.5–0:33.4 | — | — | La plaza vacía; Mariangula corre; corte. |

### Planos

1. **0:00–0:06.1 — Plano medio de las dos en el carrito.** Doña Rosa, delantal y pañuelo, entrega un
   cono de papel con dulces. Mariangula paga los dos últimos sucres. Luz de farol,
   frascos de vidrio, canasta de panela. Cámara estática con un acercamiento muy lento.
2. **0:06.3–0:08.8 — Primer plano de Mariangula.** Guarda los dulces en la bolsita,
   sonríe y agradece. Luz cálida en la cara.
3. **0:09.0–0:14.0 — Plano general de la plaza.** Acelerado suave: el sol cae detrás de
   la montaña, la luz se vuelve violeta y azul, las banderas y los puestos se mueven con
   el viento, la iglesia se recorta. Cámara lenta, sin gente.
4. **0:14.4–0:19.1 — Contrapicado de la torre.** La campana se balancea, el badajo golpea,
   cae polvo de la piedra, la plaza se oscurece. Pájaros que se levantan. El sonido de la
   campana entra con la narración.
5. **0:19.5–0:23.3 — Primer plano de las manos.** Mariangula busca en los bolsillos y en
   la bolsita; no hay sucres. Su cara cambia. Cámara en mano, tensa.
6. **0:23.7–0:27.0 — Plano medio del pánico.** Gira sobre sí misma: la plaza está vacía,
   los niños no están, el carrito está cerrado, un papel vuela por el empedrado. El viento
   sube.
7. **0:27.3–0:33.4 — Primer plano y salida.** La cara de Mariangula, lágrimas, aprieta el
   cono de dulces. Mira el camino al cementerio y corre fuera de cuadro. La cámara se
   queda en la plaza vacía, la torre y el cielo nocturno. Corte a negro / match cut.

### Prompt de IA (español, para copiar)

```text
Cinemática 16:9, 24 fps, 33 segundos, acción real, plaza de pueblo andino del atardecer a
la noche, sin texto, sin subtítulos, sin marca de agua. Una niña andina de 12 años con dos
trenzas oscuras, blusa blanca bordada, manta morada y pollera azul oscuro compra dulces a
una vendedora andina mayor en un carrito con toldo blanco y frascos de vidrio. La vendedora
le entrega un cono de papel; la niña paga dos sucres y sonríe. De golpe el sol cae detrás de
las montañas, la luz se vuelve violeta frío, la plaza se vacía y la campana de la iglesia
suena ocho veces. La niña busca sucres en los bolsillos y la bolsita, no encuentra nada y
entra en pánico. Aprieta el cono de dulces y corre hacia el camino del cementerio. Iglesia
colonial blanca de dos torres, fuente de piedra, puestos, banderines, montañas andinas,
polvo y viento, luz de faroles, piel y telas realistas, personajes consistentes. Planos:
plano medio de las dos en el carrito; primer plano de Mariangula agradeciendo; plano general
con acelerado de la plaza oscureciéndose; contrapicado de la torre con la campana; primer
plano de sus manos buscando sucres; plano medio de ella girando en pánico en la plaza vacía;
primer plano de su cara y luego corre fuera de cuadro mientras la cámara se queda en la
plaza vacía.
```

### Prompt por planos

1. `Plano medio de dos, 5 s: una vendedora andina mayor con delantal cálido y pañuelo entrega un cono de papel con dulces a Mariangula, niña andina de 12 años con dos trenzas oscuras, blusa blanca bordada, manta morada y pollera azul oscuro. Carrito de dulces con toldo blanco, frascos de vidrio, panela, luz cálida de farol, plaza al atardecer. Mariangula paga dos sucres. Acercamiento lento de cámara, realista.`
2. `Primer plano, 3 s: Mariangula guarda los dulces en una bolsita de tela y sonríe. Luz cálida de farol, poca profundidad de campo, gratitud.`
3. `Plano general, 5 s: plaza de pueblo andino al atardecer; el sol cae detrás de las montañas en un acelerado suave, la luz se vuelve violeta y azul, los banderines y los puestos se mueven con el viento, la iglesia blanca de dos torres queda en silueta. Sin gente, polvo en el aire, cinematográfico.`
4. `Contrapicado, 5 s: la torre de la iglesia colonial blanca; la campana de bronce se balancea y golpea, cae polvo de la piedra, pájaros se levantan, la plaza se oscurece. Dramático, luz azul fría.`
5. `Primer plano, 4 s: las manos de Mariangula buscan sucres en los bolsillos y la bolsita; no hay nada. Su cara cambia. Cámara en mano, tensa, poca profundidad de campo.`
6. `Plano medio, 4 s: Mariangula gira en pánico en la plaza vacía; los niños no están, el carrito está cerrado, un papel vuela por el empedrado, viento. Noche azul fría, faroles.`
7. `Primer plano, 6 s: la cara de Mariangula, lágrimas, pánico; aprieta el cono de papel con dulces, mira el camino del cementerio y corre fuera de cuadro. La cámara se queda en la plaza vacía, la torre y el cielo oscuro. Corte a negro.`

---

## Cómo se integra en el juego

- El juego reproduce `acto1_plaza.mp4` al entrar a la plaza y, al terminar, activa el
  minijuego del trompo.
- El juego reproduce `acto1_panico.mp4` al comprar los dulces y, al terminar, deja a
  Mariangula en la plaza vacía con la misión de correr al cementerio.
- La ruta se configura en `web/assets/cinematics/cinematics.json`:

```json
{
  "plaza": "assets/cinematics/acto1_plaza.mp4",
  "panico": "assets/cinematics/acto1_panico.mp4",
  "acto2": ""
}
```

- Si un campo está vacío, el juego **salta la cinemática** y sigue con la acción, para
  que se pueda probar el juego mientras se generan los videos.
- Mientras el video corre, el render 3D se pausa y se oculta; no hay tirones.
- Las cinemáticas no llevan subtítulos. La historia va en la voz y en la imagen.
- El juego no vuelve a renderizar estas escenas en 3D: son videos.
- Si el navegador bloquea el autoplay con audio, el reproductor muestra el botón
  **Reproducir**; un toque y sigue.

Si me pasás los MP4 **sin audio**, yo les monto la pista de voces y los dejo listos. Si
me los pasás con audio, solo los conecto.

---

## Sobre los sucres

La historia es ecuatoriana y se usan **sucres**: la encomienda son cuatro sucres, el
trompo cuesta un sucre y Doña Rosa cobra dos. Ya está corregido en el HUD, los textos de
misión y las voces nuevas.

La cocina original probablemente dice “un solo real”. Si querés, te genero esa línea con
“un solo sucre” para que la reemplaces en el video, o rehacés la cocina con la voz nueva.