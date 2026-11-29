// Копирует ffmpeg.wasm из node_modules в public/ffmpeg (для конвертации аудио в браузере)
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, '..', 'public', 'ffmpeg');
fs.mkdirSync(out, { recursive: true });
for (const dir of ['@ffmpeg/ffmpeg/dist/umd', '@ffmpeg/core/dist/umd']) {
  const src = path.join(__dirname, '..', 'node_modules', dir);
  if (!fs.existsSync(src)) { console.warn('ffmpeg: нет ' + src); continue; }
  for (const f of fs.readdirSync(src)) if (!f.endsWith('.map')) fs.copyFileSync(path.join(src, f), path.join(out, f));
}
