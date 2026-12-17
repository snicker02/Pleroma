/* Verify the app version is consistent, and that every local module is
   cache-busted with it.
   ───────────────────────────────────────────────────────────────────────────
   WHY THIS EXISTS. The ?v= query on a module URL is not decoration: it is the
   only thing that makes a browser fetch new code. For several releases main.js
   carried ?v=2.0.1 while the engine/*.js imports carried no version at all —
   so every change shipped in engine/ (the renderer, the meshes, the palettes,
   the presets: in other words, nearly all of the work) was invisible to anyone
   whose browser had already cached those modules. Features were merged, the
   site was redeployed, and the app kept running the old code.

   So: one version, on every local module URL, checked here. Run it before a
   release. Bump the version whenever anything in main.js, kit-glue.js or
   engine/ changes, or the change does not reach anybody. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const glue = read('kit-glue.js');
const m = glue.match(/version:\s*'([^']+)'/);
if (!m) { console.error('FAIL - no version in kit-glue.js'); process.exit(1); }
const V = m[1];

const problems = [];

/* every local module import must carry exactly this version */
const files = ['main.js', ...fs.readdirSync(path.join(ROOT, 'engine'))
  .filter(f => f.endsWith('.js')).map(f => 'engine/' + f)];
for (const f of files) {
  const src = read(f);
  const re = /from\s+'(\.\/[^']+\.js)(\?v=([^']*))?'/g;
  let hit;
  while ((hit = re.exec(src))) {
    if (!hit[2])        problems.push(`${f}: '${hit[1]}' has no ?v= (will be served from cache)`);
    else if (hit[3] !== V) problems.push(`${f}: '${hit[1]}' is ?v=${hit[3]}, expected ${V}`);
  }
}

/* and the entry points in the page */
const html = read('index.html');
for (const name of ['main', 'kit-glue']) {
  const h = html.match(new RegExp(`src="\\./${name}\\.js(\\?v=([0-9.]+))?"`));
  if (!h)               problems.push(`index.html: ./${name}.js not found`);
  else if (!h[1])       problems.push(`index.html: ./${name}.js has no ?v=`);
  else if (h[2] !== V)  problems.push(`index.html: ./${name}.js is ?v=${h[2]}, expected ${V}`);
}

/* the changelog should mention the version being shipped */
if (!/^##+\s*\[?v?2?\.?/m.test(read('README.md')) || !read('README.md').includes(V))
  problems.push(`README.md: no changelog entry mentioning ${V}`);

if (problems.length) {
  console.error('FAIL - version ' + V);
  for (const p of problems) console.error('  ' + p);
  process.exit(1);
}
console.log(`PASS - version ${V} on all ${files.length} modules and both entry points`);
