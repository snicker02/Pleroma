/* Every control that buildLattice reads must be in STRUCT.
   ───────────────────────────────────────────────────────────────────────────
   WHY THIS EXISTS. STRUCT is the list of controls whose change rebuilds the
   instance buffers. A control that feeds buildLattice but is missing from it
   is silently dead: the slider moves, the value changes, and nothing ever
   rebuilds to read it. The only way the setting takes effect is a PASTE or a
   Reset, because those call rebuildLattice() themselves — which makes it look
   like the feature works and only the sliders are broken.

   That happened to SHELL in 2.3.0 and to the whole SURFACE section in 2.4.0.
   Both shipped. This check would have caught them before release.

   The converse is NOT an error: plenty of STRUCT entries are legitimately
   there for other reasons, and uniform-only controls (shellDome, tpmsCell,
   ink, flat, …) must stay OUT of STRUCT, since they are live and rebuilding
   for them would only waste time. So this checks one direction only. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const main = fs.readFileSync(path.join(ROOT, 'main.js'), 'utf8');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

/* the STRUCT array literal */
const mS = main.match(/const STRUCT = \[([\s\S]*?)\];/);
if (!mS) { console.error('FAIL - STRUCT not found in main.js'); process.exit(1); }
/* Comments are stripped first. They are full of quoted ids — this file's own
   notes mention gi('props') — and counting those as members made the check
   pass for a control that was not actually listed, which is worse than not
   checking at all: a green check that cannot fail. */
const structBody = mS[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const struct = new Set([...structBody.matchAll(/'([A-Za-z0-9_]+)'/g)].map(m => m[1]));

/* the object literal handed to buildLattice: `key: gi('id')` / `gf('id')` */
const mB = main.match(/buildLattice\(\{([\s\S]*?)\n\s*\}\)/);
if (!mB) { console.error('FAIL - buildLattice call not found in main.js'); process.exit(1); }
const read = [...mB[1].matchAll(/\bg[ifs]?\('([A-Za-z0-9_]+)'\)/g)].map(m => m[1]);

const ids = new Set([...html.matchAll(/id="([A-Za-z0-9_]+)"/g)].map(m => m[1]));

/* Hidden fields exist only to carry data the lattice consumes — there is no
   other reason for one in this panel. They reach buildLattice through a
   helper rather than a g*() call at the call site, so the scan above cannot
   see them, which is exactly how the placed-object list shipped missing from
   STRUCT: adding an object updated the JSON and the dropdown, nothing
   rebuilt, and the object only appeared once some other control forced a
   rebuild for its own reasons. */
const hidden = [...html.matchAll(/<input[^>]*type="hidden"[^>]*>/g)]
  .map(m => (m[0].match(/id="([A-Za-z0-9_]+)"/) || [])[1])
  .filter(Boolean);

const missing = [...new Set([...read, ...hidden])]
  .filter(id => ids.has(id) && !struct.has(id));
if (missing.length) {
  console.error('FAIL - these controls feed buildLattice but are not in STRUCT,');
  console.error('       so moving their slider rebuilds nothing and does nothing:');
  for (const m of missing) console.error('  ' + m);
  process.exit(1);
}
console.log(`PASS - all ${new Set(read).size} lattice controls are in STRUCT`);
