// node build-preview.js: the listening page (preview.html with the engine inlined) as one file, out/zone-music.html
const fs = require('fs'), path = require('path'), { source } = require('./engine');
const page = fs.readFileSync(path.join(__dirname, 'preview.html'), 'utf8');
if (!page.includes('/*__BGM__*/')) throw new Error('preview.html: the /*__BGM__*/ slot is missing');
fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
const html = page.replace('/*__BGM__*/', () => source());
fs.writeFileSync(path.join(__dirname, 'out', 'zone-music.html'), html);
console.log('out/zone-music.html', html.length, 'bytes');
