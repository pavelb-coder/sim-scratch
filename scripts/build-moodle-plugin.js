'use strict';
/* Build bundled editor assets for the Moodle mod_scratch plugin.
 * Copies vendored Scratch GUI + React from public/vendor into moodle/scratch/assets/vendor
 * and patches webpack publicPath so chunks resolve under /mod/scratch/assets/.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'public', 'vendor');
const DEST = path.join(ROOT, 'moodle', 'scratch', 'assets', 'vendor');
const PLUGIN = path.join(ROOT, 'moodle', 'scratch');

// Tutorial images are shipped once per language (~55 MB of PNGs) and are only used by the
// tutorial library, which this plugin hides. Dropping them keeps the install ZIP small enough
// for default PHP upload limits. Set SCRATCH_KEEP_TUTORIAL_IMAGES=1 to build the full package.
const KEEP_TUTORIAL_IMAGES = process.env.SCRATCH_KEEP_TUTORIAL_IMAGES === '1';
// Names look like "add-effects.es.9c26bc01562608a60630.png": locale, then content hash.
const LOCALE_TUTORIAL_IMAGE = /\.[a-z]{2}(?:_[A-Z]{2})?\.[0-9a-f]{8,}\.(?:png|jpe?g|gif)$/;
let skippedImages = 0;
let skippedBytes = 0;

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name.endsWith('.gz')) continue;
    if (!KEEP_TUTORIAL_IMAGES && entry.isFile() && LOCALE_TUTORIAL_IMAGE.test(entry.name)) {
      skippedImages++;
      skippedBytes += fs.statSync(path.join(src, entry.name)).size;
      continue;
    }
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

fs.rmSync(DEST, { recursive: true, force: true });
fs.mkdirSync(DEST, { recursive: true });

// React UMD builds.
for (const f of ['react.production.min.js', 'react-dom.production.min.js']) {
  fs.copyFileSync(path.join(SRC, f), path.join(DEST, f));
}

// Scratch GUI dist only (no npm package source).
copyDir(path.join(SRC, 'scratch-gui', 'dist'), path.join(DEST, 'scratch-gui', 'dist'));
const license = path.join(SRC, 'scratch-gui', 'LICENSE');
if (fs.existsSync(license)) {
  fs.mkdirSync(path.join(DEST, 'scratch-gui'), { recursive: true });
  fs.copyFileSync(license, path.join(DEST, 'scratch-gui', 'LICENSE'));
}

// Patch webpack publicPath for Moodle subdirectory hosting.
const guiPath = path.join(DEST, 'scratch-gui', 'dist', 'scratch-gui.js');
let gui = fs.readFileSync(guiPath, 'utf8');
let patched = 0;
const needle = '__webpack_require__.p=e';
const replacement = '__webpack_require__.p=(self.__scratchGuiPublicPath||e)';
if (gui.includes(needle)) {
  gui = gui.replace(needle, replacement);
  patched++;
}
gui = gui.replace(/(__nested_webpack_require_\d+__\.p)="\/"/g, (m, req) => {
  patched++;
  return req + '=(self.__scratchGuiPublicPath||"/")';
});
if (patched) {
  fs.writeFileSync(guiPath, gui);
  console.log('patched scratch-gui publicPath: ' + patched);
} else {
  console.warn('publicPath needle not found');
}

// Bundle patches shared with the GitHub Pages build (scripts/scratch-bundle-patches.js):
// the hosted Scratch Link relay is pointed at the local port and the Russian translation pack
// is applied to the ru locale, so the debug window and the menu match the rest of the UI.
const patches = require('./scratch-bundle-patches');
{
  const relay = patches.applyRelayPatch(gui);
  gui = relay.code;
  console.log('patched hosted Scratch Link relay -> local: ' + relay.count);
  const ru = patches.applyShippedTranslations(gui);
  gui = ru.code;
  console.log('applied Russian UI translations: ' + ru.replaced +
    (ru.missing.length ? ' (missing: ' + ru.missing.join(', ') + ')' : ''));
  fs.writeFileSync(guiPath, gui);
}

// scratch-vm creates extension workers from ./extension-worker.js relative to editor.php.
const extWorker = path.join(DEST, 'scratch-gui', 'dist', 'extension-worker.js');
if (fs.existsSync(extWorker)) {
  fs.copyFileSync(extWorker, path.join(PLUGIN, 'extension-worker.js'));
}

if (skippedImages) {
  console.log('skipped ' + skippedImages + ' localised tutorial images (' +
    (skippedBytes / 1048576).toFixed(1) + ' MB); set SCRATCH_KEEP_TUTORIAL_IMAGES=1 to keep them');
}
console.log('Moodle plugin assets built at ' + DEST);
