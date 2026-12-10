// Genera los diálogos del Acto I con Edge TTS (voces latinas, gratis) y deja
// un manifiesto con duraciones para sincronizar las cinemáticas.
//
// Uso:
//   node tools/generate_voices_edge.js
//   node tools/generate_voices_edge.js --force
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const web = path.join(root, 'web');
// Carpeta separada a propósito: este generador es solo un respaldo y no debe
// sobrescribir las voces finales de ElevenLabs que usa el juego.
const outDir = path.join(web, 'assets', 'audio', 'voices_edge');
const rawDir = path.join(outDir, '_raw');
const manifestPath = path.join(outDir, 'manifest.json');
const dataPath = path.join(web, 'js', 'voice_data_edge.js');
const FFMPEG = 'C:\\Users\\HP\\ffmpeg.exe';
const FORCE = process.argv.includes('--force');

const LINES = [
  {
    id: 'mariangula_car_01',
    character: 'Mariangula',
    text: 'Dicen que el abuelo cruzaba el valle en este azul, antes de que la gasolina fuera un lujo.',
    voice: 'es-PE-CamilaNeural',
    rate: '-4%',
    pitch: '+5Hz'
  },
  {
    id: 'mariangula_car_02',
    character: 'Mariangula',
    text: 'Ahora solo quedan las flores que le deja la lluvia... y el polvo del camino.',
    voice: 'es-PE-CamilaNeural',
    rate: '-6%',
    pitch: '+5Hz'
  },
  {
    id: 'nino_trompo_01',
    character: 'Niño',
    text: '¡Mi trompo da más vueltas que el tuyo!',
    voice: 'es-EC-LuisNeural',
    rate: '+8%',
    pitch: '+18Hz'
  },
  {
    id: 'nina_juegas_01',
    character: 'Niña',
    text: '¡Mariangula! ¿Juegas? Un real por ronda.',
    voice: 'es-BO-SofiaNeural',
    rate: '+4%',
    pitch: '+15Hz'
  },
  {
    id: 'mariangula_jueguito_01',
    character: 'Mariangula',
    text: 'Solo un jueguito... alcanzo a comprar la tripa después.',
    voice: 'es-PE-CamilaNeural',
    rate: '-2%',
    pitch: '+7Hz'
  },
  {
    id: 'narracion_sol_bajaba_01',
    character: 'Narración',
    text: 'El sol bajaba. Las monedas empezaban a pesar menos.',
    voice: 'es-PE-AlexNeural',
    rate: '-6%',
    pitch: '-8Hz'
  },
  {
    id: 'rosa_dos_reales_01',
    character: 'Doña Rosa',
    text: 'Dos reales, mi niña. Panela y cayambre para endulzar la tarde.',
    voice: 'es-EC-AndreaNeural',
    rate: '-8%',
    pitch: '-8Hz'
  },
  {
    id: 'mariangula_gracias_01',
    character: 'Mariangula',
    text: 'Gracias, doña Rosa.',
    voice: 'es-PE-CamilaNeural',
    rate: '-4%',
    pitch: '+5Hz'
  },
  {
    id: 'narracion_sol_hundio_01',
    character: 'Narración',
    text: 'El sol se hundió de golpe. La plaza se quedó sin sombra.',
    voice: 'es-PE-AlexNeural',
    rate: '-10%',
    pitch: '-12Hz'
  },
  {
    id: 'narracion_campanadas_01',
    character: 'Narración',
    text: 'Las ocho campanadas cayeron como piedras sobre el empedrado.',
    voice: 'es-PE-AlexNeural',
    rate: '-8%',
    pitch: '-12Hz'
  },
  {
    id: 'mariangula_monedas_01',
    character: 'Mariangula',
    text: '¿Mis monedas...? ¿Dónde están mis monedas?',
    voice: 'es-PE-CamilaNeural',
    rate: '+8%',
    pitch: '+10Hz'
  },
  {
    id: 'mariangula_gaste_01',
    character: 'Mariangula',
    text: '¡No, no, no! ¡Me lo gasté todo!',
    voice: 'es-PE-CamilaNeural',
    rate: '+12%',
    pitch: '+12Hz'
  },
  {
    id: 'mariangula_mama_01',
    character: 'Mariangula',
    text: '¡Mi mamá me va a quemar las manos si llego sin la tripa! ¡Dios mío, ayúdame!',
    voice: 'es-PE-CamilaNeural',
    rate: '+14%',
    pitch: '+14Hz'
  }
];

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

function readExisting() {
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch {
    return { generated: null, lines: {} };
  }
}

function sameSettings(entry, line) {
  return entry && entry.text === line.text && entry.voice === line.voice &&
    entry.rate === line.rate && entry.pitch === line.pitch;
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(rawDir, { recursive: true });

  const existing = readExisting();
  const manifest = { generated: new Date().toISOString(), engine: 'edge-tts', lines: {} };

  for (const line of LINES) {
    const raw = path.join(rawDir, line.id + '.mp3');
    const final = path.join(outDir, line.id + '.mp3');
    const prev = existing.lines && existing.lines[line.id];

    if (!FORCE && sameSettings(prev, line) && fs.existsSync(final)) {
      manifest.lines[line.id] = prev;
      console.log('cache ', line.id, prev.duration.toFixed(2) + 's');
      continue;
    }

    console.log('gen   ', line.id, '...');
    if (FORCE || !fs.existsSync(raw)) {
      const res = run('python', [
        '-m', 'edge_tts',
        '--voice', line.voice,
        '--rate=' + line.rate,
        '--pitch=' + line.pitch,
        '--text', line.text,
        '--write-media', raw,
        '--no-progress'
      ]);
      if (res.status !== 0) {
        throw new Error('edge-tts falló para ' + line.id + ': ' + ((res.stderr || res.stdout || '').slice(0, 500)));
      }
    }

    const filter = [
      'silenceremove=start_periods=1:start_duration=0.10:start_threshold=-42dB:detection=peak',
      'areverse',
      'silenceremove=start_periods=1:start_duration=0.10:start_threshold=-42dB:detection=peak',
      'areverse',
      'loudnorm=I=-17:TP=-1.5:LRA=11'
    ].join(',');

    const ff = run(FFMPEG, [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-i', raw,
      '-af', filter,
      '-ar', '24000', '-ac', '1', '-b:a', '96k',
      final
    ]);
    if (ff.status !== 0) {
      throw new Error('ffmpeg falló para ' + line.id + ': ' + ((ff.stderr || ff.stdout || '').slice(0, 500)));
    }

    const duration = probeDuration(final);
    const bytes = fs.statSync(final).size;
    manifest.lines[line.id] = {
      character: line.character,
      text: line.text,
      file: 'assets/audio/voices/' + line.id + '.mp3',
      duration: Number(duration.toFixed(3)),
      voice: line.voice,
      rate: line.rate,
      pitch: line.pitch,
      bytes
    };
    console.log('  ok  ', line.id, duration.toFixed(2) + 's', Math.round(bytes / 1024) + 'KB');
  }

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  const data = {
    generated: manifest.generated,
    engine: manifest.engine,
    lines: manifest.lines
  };
  fs.writeFileSync(dataPath, 'window.MARIANGULA_VOICE_DATA = ' + JSON.stringify(data, null, 2) + ';\n', 'utf8');

  console.log('\nManifiesto:', manifestPath);
  console.log('Datos JS:  ', dataPath);
  console.log('\nDuraciones:');
  for (const line of LINES) {
    const d = manifest.lines[line.id];
    console.log(`- ${line.id.padEnd(28)} ${d.duration.toFixed(2)}s  ${line.character}`);
  }
  const total = LINES.reduce((sum, l) => sum + manifest.lines[l.id].duration, 0);
  console.log('\nTotal de voz:', total.toFixed(2) + 's');
  const totalBytes = LINES.reduce((sum, l) => sum + manifest.lines[l.id].bytes, 0);
  console.log('Peso total:  ', (totalBytes / 1024 / 1024).toFixed(2) + ' MB');
})().catch(err => { console.error('\nError:', err.message); process.exit(1); });