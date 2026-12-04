#!/usr/bin/env node
/**
 * Packages the Expo web export so it runs from any address (for example a
 * hosted preview link), not only from the root of a web server.
 *
 *   npx expo export --platform web --output-dir dist-web
 *   node scripts/build-web-preview.mjs dist-web web-preview
 *
 * - Inlines the few images the bundle loads from absolute /assets/... paths.
 * - Loads the bundle relative to the page instead of from /_expo/...
 * - Starts the router at "/" whatever path the page is served from.
 */
import fs from 'node:fs';
import path from 'node:path';

const [src, out] = process.argv.slice(2);
if (!src || !out) {
  console.error('usage: node scripts/build-web-preview.mjs <expo-web-export-dir> <out-dir>');
  process.exit(1);
}

const jsDir = path.join(src, '_expo/static/js/web');
const all = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js'));
// The app is one entry bundle. Libraries may split off chunks they load only on demand
// (expo-camera's barcode scanner, which Intention never turns on): those are left out.
const bundles = all.filter((f) => f.startsWith('entry-'));
if (bundles.length !== 1) {
  console.error(`expected one entry bundle, found ${bundles.length}: set "asyncRoutes": false for expo-router in app.json`);
  process.exit(1);
}
const skipped = all.filter((f) => !bundles.includes(f));
if (skipped.length) console.log(`left out on-demand chunks: ${skipped.join(', ')}`);

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ttf': 'font/ttf', '.otf': 'font/otf' };
let js = fs.readFileSync(path.join(jsDir, bundles[0]), 'utf8');
let inlined = 0;
js = js.replace(/uri:"\/(assets\/[^"]+)"/g, (whole, rel) => {
  const file = path.join(src, rel);
  const mime = MIME[path.extname(file).toLowerCase()];
  if (!mime || !fs.existsSync(file)) return whole;
  inlined++;
  return `uri:"data:${mime};base64,${fs.readFileSync(file).toString('base64')}"`;
});

// Fonts are exported as `<module>.exports="/assets/....ttf"`. Inline only the faces the theme uses.
const usedFonts = new Set([
  ...[...fs.readFileSync(new URL('../src/theme/index.ts', import.meta.url), 'utf8').matchAll(/'((?:Cinzel|CormorantGaramond|DMSans)_[A-Za-z0-9_]+)'/g)].map((m) => m[1]),
  'Ionicons', // tab bar icons
]);
let fontsInlined = 0;
js = js.replace(/\b(\w+)\.exports="\/(assets\/[^"]+\.(?:ttf|otf))"/g, (whole, mod, rel) => {
  const file = path.join(src, rel);
  const face = path.basename(file).split('.')[0];
  if (!usedFonts.has(face) || !fs.existsSync(file)) return whole;
  fontsInlined++;
  return `${mod}.exports="data:${MIME[path.extname(file)]};base64,${fs.readFileSync(file).toString('base64')}"`;
});
console.log(`inlined ${fontsInlined} of ${usedFonts.size} theme fonts`);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Intention</title>
<style>
html,body{height:100%;margin:0;background:#0C0B09}
body{overflow:hidden}
#root{display:flex;height:100%;flex:1}
/* On wide screens, show the app at phone size. */
@media (min-width:600px){
  body{background:#050403}
  #root{max-width:430px;margin:0 auto;box-shadow:0 0 0 1px #E2D8CF,0 24px 60px rgba(31,26,36,.12)}
}
</style>
</head>
<body>
<div id="root"></div>
<script>
{
  // Resolve the bundle next to this page, then show the app's start screen at "/".
  const bundle = new URL('app.js', location.href).href;
  try { history.replaceState(null, '', '/'); } catch (e) { /* keep the current address */ }
  const s = document.createElement('script');
  s.src = bundle;
  document.body.appendChild(s);
}
</script>
</body>
</html>
`;

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'app.js'), js);
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log(`wrote ${out}/index.html and app.js (${(js.length / 1024).toFixed(0)} KB, ${inlined} images inlined)`);
