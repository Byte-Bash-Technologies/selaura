const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function walk(directory, root = directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(file, root) : [path.relative(root, file).split(path.sep).join('/')];
  });
}

function buildPwa(directory) {
  const index = path.join(directory, 'index.html');
  if (!fs.existsSync(index)) throw new Error('Export the web app before building the PWA. Run npm run build:web.');
  const html = fs.readFileSync(index, 'utf8');
  if (!html.includes('href="/manifest.webmanifest"')) {
    fs.writeFileSync(index, html.replace('</head>', [
      '<link rel="manifest" href="/manifest.webmanifest" />',
      '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />',
      '<meta name="theme-color" content="#0F766E" />',
      '</head>',
    ].join('\n')));
  }
  const files = walk(directory).filter(file =>
    /^(assets\/|_expo\/static\/|icons\/|fonts\/)/.test(file) && !file.endsWith('.map') ||
    ['index.html', 'manifest.webmanifest', 'favicon.ico'].includes(file)).sort();
  // Exclude Metro's /assets/node_modules/* fonts from the app shell: web
  // loads Outfit from /fonts/*, and the hashed files have been missing from
  // the Pages deployment (SPA fallback returns HTML) — precaching them would
  // cache HTML as fonts on install.
  const shell = files.filter(file =>
    !file.startsWith('assets/node_modules/') &&
    (!file.startsWith('assets/') || /\.(woff2?|ttf|otf|css|js)$/.test(file)));
  const source = fs.readFileSync(path.join(__dirname, 'pwa-service-worker.js'), 'utf8');
  const hash = crypto.createHash('sha256').update(source);
  for (const file of files) hash.update(file).update(fs.readFileSync(path.join(directory, file)));
  const version = hash.digest('hex').slice(0, 16);
  const output = source
    .replace("'__BUILD_VERSION__'", JSON.stringify(version))
    .replace('/* SHELL_FILES */ []', JSON.stringify(shell.map(file => '/' + file)))
    .replace('/* STATIC_FILES */ []', JSON.stringify(files.map(file => '/' + file)));
  fs.writeFileSync(path.join(directory, 'sw.js'), output);
  return { version, shellFiles: shell.length, staticFiles: files.length };
}

if (require.main === module) console.log('PWA built:', buildPwa(path.resolve(__dirname, '../dist')));
module.exports = { buildPwa };
