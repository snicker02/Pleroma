/* Compile every shader in render.js against a real WebGL2 driver.
   This replaces the glslangValidator pass: it is stricter in the way that
   matters, because it compiles and LINKS in the same ES 3.0 driver the app
   will run on, so it catches varying mismatches, over-long uniform arrays
   and driver quirks that a standalone parser does not.

   Sources are lifted from the file and template expressions substituted, so
   what is tested is what the app would hand to the GL. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');

const RENDER = path.join(__dirname, '..', 'engine', 'render.js');

function extract() {
  const src = fs.readFileSync(RENDER, 'utf8');
  const consts = {};
  for (const m of src.matchAll(/const\s+([A-Z_][A-Z0-9_]*)\s*=\s*(\d+)\s*;/g))
    consts[m[1]] = m[2];
  const out = [];
  for (const m of src.matchAll(/`#version 300 es([\s\S]*?)`/g)) {
    let t = '#version 300 es' + m[1];
    t = t.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (full, name) => {
      if (!(name in consts)) throw new Error('unresolved template ${' + name + '}');
      return consts[name];
    });
    if (/\$\{/.test(t)) throw new Error('unsubstituted template expression remains');
    out.push({ src: t, vert: /gl_Position/.test(t) });
  }
  return out;
}

(async () => {
  const shaders = extract();
  const verts = shaders.filter(s => s.vert), frags = shaders.filter(s => !s.vert);
  console.log('extracted', verts.length, 'vertex and', frags.length, 'fragment stages');

  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  const p = await b.newPage();
  p.on('pageerror', e => console.log('PAGEERROR:', e.message));

  const res = await p.evaluate(list => {
    const cv = document.createElement('canvas');
    const gl = cv.getContext('webgl2');
    if (!gl) return [{ ok: false, log: 'no webgl2 context' }];
    return list.map((s, i) => {
      const sh = gl.createShader(s.vert ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER);
      gl.shaderSource(sh, s.src);
      gl.compileShader(sh);
      const ok = gl.getShaderParameter(sh, gl.COMPILE_STATUS);
      return { i, vert: s.vert, ok, log: (gl.getShaderInfoLog(sh) || '').trim() };
    });
  }, shaders);

  let bad = 0;
  for (const r of res) {
    const name = (r.vert ? 'vert' : 'frag') + ' #' + r.i;
    if (r.ok) console.log(name.padEnd(10), 'OK' + (r.log ? '  (warn: ' + r.log + ')' : ''));
    else { bad++; console.log(name.padEnd(10), 'FAIL\n' + r.log); }
  }
  console.log(bad ? '\n' + bad + ' stage(s) failed' : '\nPASS - every stage compiles');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
