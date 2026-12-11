import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDir = path.join(root, 'www');
const sourceHtmlPath = path.join(root, 'index.html');
const stagedHtmlPath = path.join(webDir, 'index.html');
const adapterEntry = path.join(root, 'scripts', 'capacitor-speech-adapter.js');
const adapterOutput = path.join(webDir, 'capacitor-speech-adapter.js');
const appScriptMarker = '  <script>\n    // Groq chat and Fish Audio speech are accessed only through Render; no provider secret is included here.';

let html = await readFile(sourceHtmlPath, 'utf8');
const markerCount = html.split(appScriptMarker).length - 1;
if (markerCount !== 1) {
  throw new Error(`Expected exactly one JARVIS application script marker in ${sourceHtmlPath}; found ${markerCount}.`);
}

await rm(webDir, { recursive: true, force: true });
await mkdir(webDir, { recursive: true });
await build({
  entryPoints: [adapterEntry],
  outfile: adapterOutput,
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome80'],
  legalComments: 'none',
  logLevel: 'warning'
});

html = html.replace(
  appScriptMarker,
  `  <script src="./capacitor-speech-adapter.js"></script>\n${appScriptMarker}`
);
await writeFile(stagedHtmlPath, html, 'utf8');

console.log(`Prepared ${path.relative(root, stagedHtmlPath)} and bundled the native speech adapter.`);
