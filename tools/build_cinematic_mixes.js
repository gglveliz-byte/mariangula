// Mezcla las voces de cada cinemática en una sola pista, con las pausas y
// timecodes listos para montar el video. No usa la API ni gasta créditos.
//
// Uso: node tools/build_cinematic_mixes.js
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const voicesDir = path.join(root, 'web', 'assets', 'audio', 'voices');
const outDir = path.join(root, 'web', 'assets', 'audio', 'cinematics');
const manifest = JSON.parse(fs.readFileSync(path.join(voicesDir, 'manifest.json'), 'utf8'));
const FFMPEG = 'C:\\Users\\HP\\ffmpeg.exe';

const MIXES = [
  {
    id: 'acto1_plaza_voces',
    title: 'Acto I · La plaza y los muchachos (20 s)',
    total: 20.0,
    cues: [
      { id: 'nino_trompo_01', at: 2.0 },
      { id: 'nina_juegas_01', at: 5.2 },
      { id: 'mariangula_jueguito_01', at: 10.2 },
      { id: 'narracion_sol_bajaba_01', at: 15.2 }
    ]
  },
  {
    id: 'acto1_plaza_parte1_voces',
    title: 'Plaza · Parte 1 (0–10 s)',
    total: 10.0,
    cues: [
      { id: 'nino_trompo_01', at: 2.0 },
      { id: 'nina_juegas_01', at: 5.2 }
    ]
  },
  {
    id: 'acto1_plaza_parte2_voces',
    title: 'Plaza · Parte 2 (10–20 s)',
    total: 10.0,
    cues: [
      { id: 'mariangula_jueguito_01', at: 0.2 },
      { id: 'narracion_sol_bajaba_01', at: 5.2 }
    ]
  },
  {
    id: 'acto1_panico_voces',
    title: 'Acto I · Dulces, campanas y pánico',
    total: 33.4,
    cues: [
      { id: 'rosa_dos_reales_01', at: 0.8 },
      { id: 'mariangula_gracias_01', at: 6.3 },
      { id: 'narracion_sol_hundio_01', at: 9.0 },
      { id: 'narracion_campanadas_01', at: 14.4 },
      { id: 'mariangula_monedas_01', at: 19.5 },
      { id: 'mariangula_gaste_01', at: 23.7 },
      { id: 'mariangula_mama_01', at: 27.3 }
    ]
  }
];

function run(cmd, args) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 60 * 1024 * 1024 });
  if (res.error) throw res.error;
  return res;
}

function mmss(seconds) {
  const m = Math.floor(seconds / 60);
  const s = (seconds % 60).toFixed(1).padStart(4, '0');
  return `${m}:${s}`;
}

function buildMix(mix) {
  const inputs = [];
  const filters = [];
  const labels = [];
  const timeline = [];

  mix.cues.forEach(function (cue, index) {
    const line = manifest.lines[cue.id];
    if (!line) throw new Error('Falta la línea ' + cue.id);
    const file = path.join(voicesDir, cue.id + '.mp3');
    if (!fs.existsSync(file)) throw new Error('Falta el audio ' + file);
    const gain = Number(line.gain) || 1;
    const delay = Math.round(cue.at * 1000);
    inputs.push('-i', file);
    filters.push(
      `[${index}:a]aformat=channel_layouts=stereo,volume=${gain},adelay=${delay}|${delay}[a${index}]`
    );
    labels.push(`[a${index}]`);
    timeline.push({
      id: cue.id,
      character: line.character,
      voice: line.voice,
      at: cue.at,
      duration: line.duration,
      text: line.text.replace(/^(\[[^\]]+\]\s*)+/, '')
    });
  });

  filters.push(
    `${labels.join('')}amix=inputs=${labels.length}:duration=longest:normalize=0[mixtmp]`
  );
  filters.push(
    `[mixtmp]alimiter=limit=0.95,apad=whole_dur=${mix.total},aresample=48000[out]`
  );

  const wav = path.join(outDir, mix.id + '.wav');
  const mp3 = path.join(outDir, mix.id + '.mp3');

  const args = ['-y', '-hide_banner', '-loglevel', 'error', ...inputs,
    '-filter_complex', filters.join(';'),
    '-map', '[out]', '-t', String(mix.total), '-ac', '2',
    '-c:a', 'pcm_s16le', wav];
  let res = run(FFMPEG, args);
  if (res.status !== 0) throw new Error((res.stderr || '').slice(0, 800));

  res = run(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-i', wav,
    '-c:a', 'libmp3lame', '-b:a', '192k', mp3]);
  if (res.status !== 0) throw new Error((res.stderr || '').slice(0, 800));

  return { mix, timeline, wav, mp3 };
}

fs.mkdirSync(outDir, { recursive: true });
const results = MIXES.map(buildMix);

for (const result of results) {
  console.log('\n### ' + result.mix.title);
  console.log('WAV:', result.wav);
  console.log('MP3:', result.mp3);
  console.log('Duración:', result.mix.total.toFixed(1) + 's');
  for (const cue of result.timeline) {
    console.log(
      `  ${mmss(cue.at)}  ${cue.character.padEnd(12)} ${cue.voice.padEnd(8)} ${cue.duration.toFixed(2)}s  ${cue.text}`
    );
  }
}

console.log('\nListo. Pistas de voces para las cinemáticas.');