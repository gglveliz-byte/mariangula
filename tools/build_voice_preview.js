// Genera una página local para escuchar todas las voces finales del Acto I.
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'web', 'assets', 'audio', 'voices', 'manifest.json'), 'utf8'));
const out = path.join(root, 'web', 'voice_preview.html');

const SECTIONS = [
  {
    title: 'El carro del abuelo',
    note: 'Dos líneas íntimas, junto al azul viejo.',
    ids: ['mariangula_car_01', 'mariangula_car_02']
  },
  {
    title: 'Los muchachos y el trompo',
    note: 'La plaza antes de que el sol empiece a caer.',
    ids: ['nino_trompo_01', 'nina_juegas_01', 'mariangula_jueguito_01', 'narracion_sol_bajaba_01']
  },
  {
    title: 'Dulces, campanas y pánico',
    note: 'Doña Rosa, las ocho y el dinero que ya no está.',
    ids: ['rosa_dos_reales_01', 'mariangula_gracias_01', 'narracion_sol_hundio_01', 'narracion_campanadas_01', 'mariangula_monedas_01', 'mariangula_gaste_01', 'mariangula_mama_01']
  }
];

function cleanText(text) {
  return String(text || '').replace(/^\[[^\]]+\]\s*/, '');
}

function card(id, index) {
  const line = manifest.lines[id];
  if (!line) return '';
  const tags = (line.text.match(/\[[^\]]+\]/g) || []).join(' ');
  return `
      <article class="card">
        <div class="num">${String(index).padStart(2, '0')}</div>
        <div class="body">
          <div class="who">${line.character} <span class="voice">${line.voice} · ${line.duration.toFixed(2)}s</span></div>
          <p class="line">“${cleanText(line.text)}”</p>
          <p class="tags">${tags ? 'Dirección: ' + tags : ''}</p>
          <audio controls preload="metadata" src="${line.file}"></audio>
        </div>
      </article>`;
}

let index = 1;
const sections = SECTIONS.map(function (section) {
  const cards = section.ids.map(function (id) {
    const html = card(id, index);
    if (html) index += 1;
    return html;
  }).join('');
  return `
    <section>
      <h2>${section.title}</h2>
      <p class="note">${section.note}</p>
      <div class="cards">${cards}
      </div>
    </section>`;
}).join('');

const total = Object.keys(manifest.lines).reduce(function (sum, id) {
  return sum + (manifest.lines[id].duration || 0);
}, 0);

const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<title>Mariangula · Voces finales</title>
<style>
  :root { color-scheme: dark; --bg:#120d12; --panel:#1c141b; --panel2:#241a22; --gold:#d9b36c; --gold2:#f0d9a8; --ink:#f5eee2; --muted:#b9aa9a; --line:rgba(217,179,108,.28); }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: radial-gradient(circle at 18% 0%, rgba(120,62,74,.28), transparent 45%), radial-gradient(circle at 92% 18%, rgba(64,74,116,.22), transparent 42%), var(--bg);
    color: var(--ink);
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    line-height: 1.5;
  }
  .wrap { max-width: 920px; margin: 0 auto; padding: 36px 20px 64px; }
  .kicker { color: var(--gold); letter-spacing: .28em; text-transform: uppercase; font-size: 11px; }
  h1 { font-family: Georgia, "Times New Roman", serif; font-size: clamp(30px, 6vw, 52px); font-weight: 400; margin: 8px 0 8px; }
  .lead { color: var(--muted); max-width: 740px; margin: 0 0 18px; }
  .status { border: 1px solid var(--line); background: rgba(28,20,27,.78); border-radius: 14px; padding: 14px 16px; color: var(--muted); font-size: 14px; margin: 0 0 28px; }
  .status strong { color: var(--gold2); font-weight: 600; }
  h2 { font-family: Georgia, "Times New Roman", serif; font-weight: 400; font-size: 26px; margin: 34px 0 4px; }
  .note { color: var(--muted); font-size: 14px; margin: 0 0 14px; }
  .cards { display: grid; gap: 12px; }
  .card { display: grid; grid-template-columns: 48px 1fr; gap: 14px; background: linear-gradient(135deg, var(--panel), var(--panel2)); border: 1px solid var(--line); border-radius: 14px; padding: 14px; }
  .num { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; border: 1px solid var(--line); color: var(--gold2); font-family: Georgia, serif; font-size: 16px; background: rgba(217,179,108,.08); }
  .who { font-size: 12px; color: var(--gold); letter-spacing: .1em; text-transform: uppercase; }
  .voice { color: var(--muted); letter-spacing: 0; text-transform: none; margin-left: 8px; }
  .line { font-family: Georgia, "Times New Roman", serif; font-size: 18px; margin: 4px 0 6px; }
  .tags { color: var(--muted); font-size: 12px; margin: 0 0 10px; min-height: 18px; }
  audio { width: 100%; height: 36px; filter: sepia(.18) saturate(.85); }
  .actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 32px; }
  .btn { display: inline-block; padding: 11px 16px; border-radius: 999px; border: 1px solid var(--line); color: var(--gold2); text-decoration: none; font-size: 14px; }
  .btn:hover { background: rgba(217,179,108,.08); }
  .footer { margin-top: 30px; color: var(--muted); font-size: 12px; }
  @media (max-width: 560px) { .card { grid-template-columns: 1fr; } .num { width: 40px; height: 40px; } }
</style>
</head>
<body>
<div class="wrap">
  <div class="kicker">Mariangula · La Pesadilla · Acto I</div>
  <h1>Voces finales</h1>
  <p class="lead">Todas las líneas jugables, generadas una sola vez con ElevenLabs v4. Escúchalas aquí antes de probarlas en el juego.</p>
  <div class="status">
    <strong>${Object.keys(manifest.lines).length} líneas</strong> · ${total.toFixed(1)} s de voz · modelo <strong>eleven_v4</strong> ·
    voces premade Jessica, Laura, Liam, Matilda y Bill. Los archivos están en <code>web/assets/audio/voices/</code>.
    En el juego, cada línea se nivela automáticamente sobre la música.
  </div>
  ${sections}
  <div class="actions">
    <a class="btn" href="index.html">Volver al juego</a>
    <a class="btn" href="cinematic_preview.html">Pistas para las cinemáticas</a>
  </div>
  <p class="footer">Página local de revisión. Si una línea no te convence, se puede regenerar sola sin tocar las demás.</p>
</div>
</body>
</html>
`;

fs.writeFileSync(out, html, 'utf8');
console.log('Escrito:', out);
console.log('Líneas:', Object.keys(manifest.lines).length, '| Duración total:', total.toFixed(2) + 's');