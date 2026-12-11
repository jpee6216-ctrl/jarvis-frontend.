import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const androidDir = path.join(root, 'android');
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
const stringsPath = path.join(androidDir, 'app', 'src', 'main', 'res', 'values', 'strings.xml');

if (!existsSync(manifestPath)) {
  if (existsSync(androidDir)) {
    throw new Error('An android/ directory exists but the Capacitor manifest is missing. Remove the incomplete generated directory and retry.');
  }
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const result = spawnSync(npx, ['cap', 'add', 'android'], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`npx cap add android exited with status ${result.status}.`);
}

let manifest = readFileSync(manifestPath, 'utf8');
const manifestTag = manifest.match(/<manifest\b[^>]*>/);
if (!manifestTag) throw new Error(`Could not find the <manifest> element in ${manifestPath}.`);

function ensurePermission(name) {
  if (!manifest.includes(`android:name="${name}"`)) {
    manifest = manifest.replace(manifestTag[0], `${manifestTag[0]}\n    <uses-permission android:name="${name}" />`);
  }
}

ensurePermission('android.permission.INTERNET');
ensurePermission('android.permission.RECORD_AUDIO');
ensurePermission('android.permission.MODIFY_AUDIO_SETTINGS');

if (!manifest.includes('android.hardware.microphone')) {
  manifest = manifest.replace(manifestTag[0], `${manifestTag[0]}\n    <uses-feature android:name="android.hardware.microphone" android:required="false" />`);
}

if (!manifest.includes('android.speech.RecognitionService')) {
  const queries = '\n    <queries>\n        <intent>\n            <action android:name="android.speech.RecognitionService" />\n        </intent>\n    </queries>';
  manifest = manifest.replace(manifestTag[0], `${manifestTag[0]}${queries}`);
}

const applicationTag = manifest.match(/<application\b[^>]*>/);
if (applicationTag && !applicationTag[0].includes('android:usesCleartextTraffic')) {
  manifest = manifest.replace(applicationTag[0], applicationTag[0].replace(/>$/, ' android:usesCleartextTraffic="false">'));
}
writeFileSync(manifestPath, manifest, 'utf8');

if (!existsSync(stringsPath)) throw new Error(`Could not find generated Android resources at ${stringsPath}.`);
let strings = readFileSync(stringsPath, 'utf8');
const appNamePattern = /<string\s+name="app_name"[^>]*>[\s\S]*?<\/string>/;
if (appNamePattern.test(strings)) {
  strings = strings.replace(appNamePattern, '<string name="app_name">JARVIS</string>');
} else {
  strings = strings.replace('</resources>', '    <string name="app_name">JARVIS</string>\n</resources>');
}
writeFileSync(stringsPath, strings, 'utf8');

console.log('Prepared the Android app label and INTERNET/microphone permissions.');
