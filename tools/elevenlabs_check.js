// Verifica la clave de ElevenLabs sin gastar créditos.
// Uso: node tools/elevenlabs_check.js
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const envPath = path.join(root, '.env');

function readEnv(file) {
  const out = {};
  const text = fs.readFileSync(file, 'utf8');
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

async function getJson(url, apiKey) {
  const res = await fetch(url, {
    headers: { 'xi-api-key': apiKey, Accept: 'application/json' },
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`${res.status} ${res.statusText}${detail ? ' :: ' + detail.slice(0, 300) : ''}`);
  }
  return res.json();
}

(async () => {
  if (!fs.existsSync(envPath)) {
    console.error('Falta el archivo .env en la raíz del proyecto.');
    console.error('Crea C:\\Users\\HP\\OneDrive\\Desktop\\mariangula\\.env con esta línea:');
    console.error('ELEVENLABS_API_KEY=tu_clave_aqui');
    process.exit(1);
  }

  const env = readEnv(envPath);
  const apiKey = env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    console.error('El .env existe, pero no contiene ELEVENLABS_API_KEY.');
    process.exit(1);
  }

  console.log('Clave encontrada. Consultando cuenta (esto no consume créditos)...');

  const [sub, voices, models] = await Promise.all([
    getJson('https://api.elevenlabs.io/v1/user/subscription', apiKey),
    getJson('https://api.elevenlabs.io/v1/voices', apiKey),
    getJson('https://api.elevenlabs.io/v1/models', apiKey)
  ]);

  const used = Number(sub.character_count || 0);
  const limit = Number(sub.character_limit || 0);
  console.log('\nPLAN:', sub.tier || sub.plan || 'desconocido');
  console.log('CARACTERES:', used, '/', limit, '| restantes:', Math.max(0, limit - used));
  if (sub.next_character_count_reset_unix) {
    console.log('REINICIO:', new Date(sub.next_character_count_reset_unix * 1000).toISOString());
  }

  console.log('\nMODELOS DISPONIBLES:');
  for (const m of models) {
    const languages = Array.isArray(m.languages) ? m.languages.length : 0;
    console.log(`- ${m.model_id}  (${m.name || 'sin nombre'}${languages ? ', ' + languages + ' idiomas' : ''})`);
  }

  console.log('\nVOCES DISPONIBLES (' + voices.voices.length + '):');
  for (const v of voices.voices.slice(0, 60)) {
    const labels = v.labels || {};
    const bits = [labels.accent, labels.gender, labels.age, labels.use_case].filter(Boolean).join(' · ');
    console.log(`- ${v.voice_id}  ${v.name}${bits ? '  [' + bits + ']' : ''}`);
  }
  if (voices.voices.length > 60) console.log(`... y ${voices.voices.length - 60} más.`);

  console.log('\nListo. No se generó audio ni se gastaron créditos.');
})().catch((err) => {
  console.error('\nNo se pudo verificar la cuenta:', err.message);
  process.exit(1);
});