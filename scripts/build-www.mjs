// Copy the GitHub Pages web app into www/ and inject the Capacitor plugin scripts used by the native shells.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const www = join(root, 'www');
const copies = ['index.html', 'styles.css', 'manifest.webmanifest', 'sw.js', 'js', 'data', 'icons', 'vendor'];

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });
for (const name of copies) cpSync(join(root, name), join(www, name), { recursive: true });

const plugins = [
  ['@capacitor/core', 'dist/capacitor.js', 'capacitor.js'],
  // Filesystem and Geolocation IIFEs expect a global `synapse` from @capacitor/synapse.
  ['@capacitor/synapse', 'dist/synapse.js', 'synapse.js'],
  ['@capacitor/app', 'dist/plugin.js', 'app.js'],
  ['@capacitor/camera', 'dist/plugin.js', 'camera.js'],
  ['@capacitor/filesystem', 'dist/plugin.js', 'filesystem.js'],
  ['@capacitor/geolocation', 'dist/plugin.js', 'geolocation.js'],
  ['@capacitor/keyboard', 'dist/plugin.js', 'keyboard.js'],
  ['@capacitor/share', 'dist/plugin.js', 'share.js'],
  ['@capacitor/splash-screen', 'dist/plugin.js', 'splash-screen.js'],
  ['@capacitor/status-bar', 'dist/plugin.js', 'status-bar.js'],
  ['@capawesome/capacitor-google-sign-in', 'dist/plugin.js', 'google-sign-in.js'],
];

const capDir = join(www, 'vendor', 'cap');
mkdirSync(capDir, { recursive: true });
const tags = [];
for (const [pkg, rel, dest] of plugins) {
  const src = join(root, 'node_modules', pkg, rel);
  if (!existsSync(src)) throw new Error(`Missing ${pkg}/${rel}. Run npm install first.`);
  cpSync(src, join(capDir, dest));
  tags.push(`<script src="vendor/cap/${dest}"></script>`);
  if (dest === 'synapse.js') tags.push('<script>window.synapse = window.outsystemsSynapse;</script>');
}

const indexPath = join(www, 'index.html');
let html = readFileSync(indexPath, 'utf8');
if (!html.includes('vendor/cap/capacitor.js')) {
  html = html.replace('<script type="module" src="js/app.js"></script>', `${tags.join('\n')}\n<script type="module" src="js/app.js"></script>`);
}
writeFileSync(indexPath, html);
console.log('Wrote native web assets to www/');
