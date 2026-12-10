// Genera los diálogos del Acto I con ElevenLabs v4 (voces premade, plan free).
// No volver a gastar créditos: cada línea se cachea por hash de texto + voz + ajustes.
//
// Uso:
//   node tools/generate_voices_elevenlabs.js
//   node tools/generate_voices_elevenlabs.js --force
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const web = path.join(root, 'web');
const outDir = path.join(web, 'assets', 'audio', 'voices');
const manifestPath = path.join(outDir, 'manifest.json');
const dataPath = path.join(web, 'js', 'voice_data.js');
const FFMPEG = 'C:\\Users\\HP\\ffmpeg.exe';
const FORCE = process.argv.includes('--force');

const env = {};
for (const raw of fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)) {
  const line = raw.trim();
  if (!line || line.startsWith('#')) continue;
  const eq = line.indexOf('=');
  if (eq > 0) env[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
}
const API_KEY = env.ELEVENLABS_API_KEY;
if (!API_KEY) { console.error('Falta ELEVENLABS_API_KEY en .env'); process.exit(1); }

// Nivel objetivo para que todas las voces se escuchen parejas sobre la música.
const TARGET_LUFS = -18;

// Voces premade permitidas por la API en plan gratuito.
const VOICES = {
  mariangula: { id: 'cgSgspJ2msm6clMCkdW9', name: 'Jessica' },
  nina: { id: 'FGY2WhTYpPnrIDTdsKH5', name: 'Laura' },
  nino: { id: 'TX3LPaxmHKxFdv7VOQHJ', name: 'Liam' },
  rosa: { id: 'XrExE9yKIg1WjnnlVkGX', name: 'Matilda' },
  narracion: { id: 'pqHfZKP75CvOlQylNhV4', name: 'Bill' }
};

const LINES = [
  {
    id: 'mariangula_car_01',
    character: 'Mariangula',
    voice: 'mariangula',
    text: '[wistful] Dicen que el abuelo cruzaba el valle en este azul, antes de que la gasolina fuera un lujo.',
    stability: 0.40,
    similarity: 0.82
  },
  {
    id: 'mariangula_car_02',
    character: 'Mariangula',
    voice: 'mariangula',
    text: '[softly, nostalgic] Ahora solo quedan las flores que le deja la lluvia... y el polvo del camino.',
    stability: 0.38,
    similarity: 0.82
  },
  {
    id: 'nino_trompo_01',
    character: 'Niño',
    voice: 'nino',
    text: '[excited, laughing] ¡Mi trompo da más vueltas que el tuyo!',
    stability: 0.28,
    similarity: 0.80
  },
  {
    id: 'nina_juegas_01',
    character: 'Niña',
    voice: 'nina',
    text: '[playful] ¡Mariangula! ¿Juegas? Un sucre por ronda.',
    stability: 0.30,
    similarity: 0.80
  },
  {
    id: 'mariangula_jueguito_01',
    character: 'Mariangula',
    voice: 'mariangula',
    text: '[hesitant, playful] Solo un jueguito... alcanzo a comprar la tripa después.',
    stability: 0.38,
    similarity: 0.82
  },
  {
    id: 'narracion_sol_bajaba_01',
    character: 'Narración',
    voice: 'narracion',
    text: '[gentle, somber] El sol bajaba. Los sucres empezaban a pesar menos.',
    stability: 0.55,
    similarity: 0.80
  },
  {
    id: 'rosa_dos_reales_01',
    character: 'Doña Rosa',
    voice: 'rosa',
    text: '[warmly, smiling] Dos sucres, mi niña. Panela y cayambre para endulzar la tarde.',
    stability: 0.42,
    similarity: 0.80
  },
  {
    id: 'mariangula_gracias_01',
    character: 'Mariangula',
    voice: 'mariangula',
    text: '[grateful, warm] Gracias, doña Rosa.',
    stability: 0.40,
    similarity: 0.82
  },
  {
    id: 'narracion_sol_hundio_01',
    character: 'Narración',
    voice: 'narracion',
    text: '[somber] El sol se hundió de golpe. La plaza se quedó sin sombra.',
    stability: 0.50,
    similarity: 0.80
  },
  {
    id: 'narracion_campanadas_01',
    character: 'Narración',
    voice: 'narracion',
    text: '[ominous] Las ocho campanadas cayeron como piedras sobre el empedrado.',
    stability: 0.50,
    similarity: 0.80
  },
  {
    id: 'mariangula_monedas_01',
    character: 'Mariangula',
    voice: 'mariangula',
    text: '[worried] ¿Mis sucres...? ¿Dónde están mis sucres?',
    stability: 0.30,
    similarity: 0.82
  },
  {
    id: 'mariangula_gaste_01',
    character: 'Mariangula',
    voice: 'mariangula',
    text: '[panicked] ¡No, no, no! ¡Me lo gasté todo!',
    stability: 0.26,
    similarity: 0.82
  },
  {
    id: 'mariangula_mama_01',
    character: 'Mariangula',
    voice: 'mariangula',
    text: '[panicked, crying] ¡Mi mamá me va a quemar las manos si llego sin la tripa! ¡Dios mío, ayúdame!',
    stability: 0.28,
    similarity: 0.82
  }
];

function hashLine(line) {
  const v = VOICES[line.voice];
  return crypto.createHash('sha1').update(JSON.stringify({
    text: line.text,
    voice: v.id,
    model: 'eleven_v4',
    stability: line.stability,
    similarity: line.similarity
  })).digest('hex');
}

function run(cmd, args) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  if (res.error) throw res.error;
  return res;
}

function probeDuration(file) {
  const res = run(FFMPEG, ['-hide_banner', '-i', file]);
  const text = (res.stderr || '') + (res.stdout || '');
  const match = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!match) throw new Error('No pude leer la duración de ' + file);
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

function measureLoudness(file) {
  const res = run(FFMPEG, [
    '-hide_banner', '-i', file,
    '-af', 'loudnorm=print_format=json',
    '-f', 'null', '-'
  ]);
  const text = (res.stderr || '') + (res.stdout || '');
  const match = text.match(/"input_i"\s*:\s*"(-?\d+(?:\.\d+)?)"/);
  return match ? Number(match[1]) : -20;
}

function readExisting() {
  try { return JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch { return { lines: {} }; }
}

async function getCredits() {
  try {
    const res = await fetch('https://api.elevenlabs.io/v1/user/subscription', {
      headers: { 'xi-api-key': API_KEY }
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data.character_count === 'number' ? data : null;
  } catch {
    return null;
  }
}

async function api(url, options) {
  const res = await fetch(url, {
    ...options,
    headers: { 'xi-api-key': API_KEY, Accept: 'application/json', ...(options && options.headers) },
    signal: AbortSignal.timeout(120000)
  });
  const buf = Buffer.from(await res.arrayBuffer());
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText} :: ${buf.toString('utf8').slice(0, 400)}`);
  }
  return buf;
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const existing = readExisting();
  const manifest = { generated: new Date().toISOString(), engine: 'eleven_v4', lines: {} };
  const before = await getCredits();
  console.log('Créditos antes:', before ? before.character_count + ' / ' + before.character_limit : 'consulta no disponible');

  for (const line of LINES) {
    const voice = VOICES[line.voice];
    if (!voice) throw new Error('Voz desconocida: ' + line.voice);
    const file = path.join(outDir, line.id + '.mp3');
    const hash = hashLine(line);
    const fileUrl = 'assets/audio/voices/' + line.id + '.mp3?h=' + hash.slice(0, 8);
    const prev = existing.lines && existing.lines[line.id];

    if (!FORCE && prev && prev.hash === hash && fs.existsSync(file)) {
      let loudness = Number(prev.loudness);
      let gain = Number(prev.gain);
      if (!isFinite(loudness) || !isFinite(gain) || gain <= 0) {
        loudness = measureLoudness(file);
        gain = Math.pow(10, (TARGET_LUFS - loudness) / 20);
      }
      manifest.lines[line.id] = {
        ...prev,
        file: fileUrl,
        loudness: Number(loudness.toFixed(2)),
        gain: Number(gain.toFixed(3))
      };
      console.log('cache ', line.id, prev.duration.toFixed(2) + 's', (20 * Math.log10(gain)).toFixed(1) + 'dB');
      continue;
    }

    console.log('gen   ', line.id, '·', voice.name, '...');
    const buf = await api(
      `https://api.elevenlabs.io/v1/text-to-speech/${voice.id}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
        body: JSON.stringify({
          text: line.text,
          model_id: 'eleven_v4',
          language_code: 'es',
          voice_settings: {
            stability: line.stability,
            similarity_boost: line.similarity
          }
        })
      }
    );
    fs.writeFileSync(file, buf);
    const duration = probeDuration(file);
    const bytes = fs.statSync(file).size;
    const loudness = measureLoudness(file);
    const gain = Math.pow(10, (TARGET_LUFS - loudness) / 20);
    manifest.lines[line.id] = {
      character: line.character,
      text: line.text,
      file: fileUrl,
      duration: Number(duration.toFixed(3)),
      voice: voice.name,
      voiceId: voice.id,
      model: 'eleven_v4',
      stability: line.stability,
      similarity: line.similarity,
      loudness: Number(loudness.toFixed(2)),
      gain: Number(gain.toFixed(3)),
      bytes,
      hash
    };
    console.log('  ok  ', line.id, duration.toFixed(2) + 's', Math.round(bytes / 1024) + 'KB', (20 * Math.log10(gain)).toFixed(1) + 'dB');
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  fs.writeFileSync(dataPath, 'window.MARIANGULA_VOICE_DATA = ' + JSON.stringify({
    generated: manifest.generated,
    engine: manifest.engine,
    lines: manifest.lines
  }, null, 2) + ';\n', 'utf8');

  const after = await getCredits();
  console.log('\nCréditos después:', after ? after.character_count + ' / ' + after.character_limit : 'consulta no disponible');

  console.log('\nDuraciones:');
  let total = 0;
  let totalBytes = 0;
  for (const line of LINES) {
    const d = manifest.lines[line.id];
    total += d.duration;
    totalBytes += d.bytes;
    console.log(`- ${line.id.padEnd(28)} ${d.duration.toFixed(2)}s  ${line.character}`);
  }
  console.log('\nTotal de voz:', total.toFixed(2) + 's');
  console.log('Peso total:  ', (totalBytes / 1024 / 1024).toFixed(2) + ' MB');
  console.log('Manifiesto:  ', manifestPath);
  console.log('Datos JS:    ', dataPath);
})().catch(err => { console.error('\nError:', err.message); process.exit(1); });