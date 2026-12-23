/* ═══════════════════════════════════════════════════════════════════════════
   Pleroma — main.js
   UI binding, camera, and the frame loop. All geometry lives in engine/.
   ═════════════════════════════════════════════════════════════════════════ */

import { buildMeshes, MESH_SETS, MESH_DEFS, RIB_MESH, SWEEP_SAMPLES } from './engine/meshes.js?v=2.12.0';
import { CAGE_NAMES } from './engine/polyhedra.js?v=2.12.0';
import { PALETTES, hex2rgb, palArray } from './engine/palette.js?v=2.12.0';
import { TPMS_NAMES } from './engine/tpms.js?v=2.12.0';
import { buildAtlasLayers, ATLAS_N, MOTIF_COUNT, MOTIF_NAMES } from './engine/atlas.js?v=2.12.0';
import { PRESETS, PRESET_NAMES } from './engine/presets.js?v=2.12.0';
import { buildLattice, solveTunnel } from './engine/lattice.js?v=2.12.0';
import { createRenderer }         from './engine/render.js?v=2.12.0';
import { pickFormat, record, saveBlob, loopSnap } from './engine/video.js?v=2.12.0';
import { perspective, multiply, viewEuler, projectPoint,
         mat3Euler, m3apply } from './engine/mat4.js?v=2.12.0';
import { OnPicture, pixels } from './ui/onpicture.js?v=2.12.0';
import { CAM, NOT_LOOK, breedLook, surpriseLook, lookGroups } from './engine/evolve.js?v=2.12.0';

const g  = id => document.getElementById(id);
const gf = id => parseFloat(g(id).value);
const gi = id => parseInt(g(id).value, 10);

function fatal(msg) {
  const e = g('err');
  e.style.display = 'block';
  e.textContent = msg;
  g('boot').classList.add('done');
}
window.addEventListener('error', ev => fatal('ERROR\n\n' + (ev.error ? ev.error.stack : ev.message)));

const cv = document.getElementById('c');
const gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: true, alpha: false });
if (!gl) fatal('WebGL 2 is required.\nChrome, Firefox or Safari 15+.');

/* ── populate the dropdowns from the engine data ── */
MESH_SETS.forEach((s, i) => {
  const o = document.createElement('option'); o.value = i; o.textContent = s.name;
  g('mset').appendChild(o);
});
PALETTES.forEach((p, i) => {
  const o = document.createElement('option'); o.value = i; o.textContent = p.name;
  g('pal').appendChild(o);
});
/* The surface is ONE structure, so it carries ONE motif, and until now that
   motif came only from the seed — there was no way to choose the pattern on
   it short of rerolling SEED until something good turned up. */
/* Built from the engine's own list: five families were added once and the
   hardcoded <option> list silently kept offering the old five, so the new
   surfaces were unreachable from the UI. */
TPMS_NAMES.forEach((n, i) => {
  const o = document.createElement('option'); o.value = i; o.textContent = n;
  g('tpmsKind').appendChild(o);
});
MOTIF_NAMES.forEach((n, i) => {
  const o = document.createElement('option'); o.value = i;
  o.textContent = n.toUpperCase();
  g('tpmsMotif').appendChild(o);
});

/* SURFACE LEVEL and SURFACE DETAIL change the TPMS geometry itself, so they
   need a mesh rebuild rather than a uniform. */
const meshOpts = () => ({ tpmsLevel: gf('tpmsLevel'), tpmsRes: gi('tpmsRes') });

let R = createRenderer(gl);
R.uploadMeshes(buildMeshes(meshOpts()));

/* GPU context loss (phones reclaim it when the tab is backgrounded): pause, then build a fresh
   renderer on restore and give it back the meshes, the palette atlas and the last lattice. */
let glLost = false, lastAtlas = null, lastBuckets = null;
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); glLost = true; });
cv.addEventListener('webglcontextrestored', () => {
  try {
    R = createRenderer(gl);
    R.uploadMeshes(buildMeshes(meshOpts())); meshKey = JSON.stringify(meshOpts()); small = null;
    if (lastAtlas) R.uploadAtlas(lastAtlas);
    if (lastBuckets) R.uploadInstances(lastBuckets);
    glLost = false;
  } catch (err) { console.error(err); fatal('Could not restore WebGL: ' + err.message); }
});

/* ── state ── */
let W = 0, H = 0, phase = 0, roll = 0, lastT = 0, fpsArr = [];
let S_last = null;   /* last scene, so the placement ray uses the live camera */
let drag = false, lx = 0, ly = 0;
const DEG = Math.PI / 180;
let total = 0, bucketsDrawn = 0, perSpoke = 0;
let recording = false;   /* the live loop stands down while a clip records */
let ribStart = -3, ribSpan = 33;
let cPal = null;
let applying = false;    /* a whole look is going in: its controls must not each set off a rebuild */
let still = false;       /* Pause: flying, spinning and tumbling stop */
let meshKey = '';        /* the surface level and detail the meshes were built with */
let pic = null;          /* the controls on the picture (ui/onpicture.js) */

/* An Iris gradient (shared snicker02 library) turned into a material palette:
   six samples along it, handed out darkest → brightest as
   void, mid, body, rim, accent, glow. */
let irisPal = null;
function paletteFromGradient(name, rgb) {
  const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const s = [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => rgb[Math.round(t * (rgb.length - 1))]).sort((a, b) => lum(a) - lum(b));
  return { name: 'IRIS · ' + name.toUpperCase(), void: hex(s[0]), mid: hex(s[1]), body: hex(s[2]),
           rim: hex(s[3]), accent: hex(s[4]), glow: hex(s[5]) };
}
function currentPalette() {
  return g('pal').value === 'iris' && irisPal ? irisPal : PALETTES[gi('pal')] || PALETTES[0];
}
(function wireIris() {
  const SG = window.SnickerGradients, box = g('irisRow');
  if (!SG || !SG.buttons) { box.hidden = true; return; }
  const [pick, rand] = SG.buttons({
    className: 'btn', title: 'Material palette',
    onPick: rec => {
      irisPal = paletteFromGradient(rec.name, SG.rgb(rec));
      let o = g('pal').querySelector('option[value=iris]');
      if (!o) { o = document.createElement('option'); o.value = 'iris'; g('pal').appendChild(o); }
      o.textContent = irisPal.name;
      g('pal').value = 'iris';
      g('pal').dispatchEvent(new Event('change'));
    },
    onError: e => console.warn(e.message)
  });
  const save = document.createElement('button');
  save.type = 'button'; save.className = 'btn'; save.textContent = 'Save to Iris';
  save.title = 'Put this palette, void → glow, in your shared Iris gradient library';
  save.addEventListener('click', () => {
    const p = currentPalette(), keys = [p.void, p.mid, p.body, p.rim, p.accent, p.glow].map(h => hex2rgb(h).map(v => v * 255));
    const cols = [];
    for (let i = 0; i < 256; i++) {
      const x = i / 255 * 5, k = Math.min(4, Math.floor(x)), f = x - k;
      cols.push(keys[k].map((v, c) => Math.round(v + (keys[k + 1][c] - v) * f)));
    }
    const nm = p.name.replace(/^IRIS · /, '').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    try { SG.saveLut('Pleroma · ' + nm, cols, ['pleroma']); save.textContent = 'Saved ✓'; } catch (_) { save.textContent = 'Save failed'; }
    setTimeout(() => { save.textContent = 'Save to Iris'; }, 1800);
  });
  box.append(pick, rand, save);
})();

function rebuildPalette() {
  const p = currentPalette();
  lastAtlas = buildAtlasLayers(palArray(p));
  R.uploadAtlas(lastAtlas);
  cPal = {
    cVoid: hex2rgb(p.void), cMid: hex2rgb(p.mid), cBody: hex2rgb(p.body),
    cAccent: hex2rgb(p.accent), cGlow: hex2rgb(p.glow), cRim: hex2rgb(p.rim)
  };
}

/* The stepped ribbon path snaps each template sample to a corner, so the
   template must carry at least as many samples as there are corners or the
   polygon quietly loses some. Same spirit as lattice.js's guard invariant:
   assert the thing that would otherwise fail in silence. */
function checkCornerBudget() {
  const steps = gi('ribSteps');
  if (steps <= 0) return 0;
  const corners = (gi('rings') + 3) * steps;
  const budget = gi('ribSides') === 0 ? SWEEP_SAMPLES.tube : SWEEP_SAMPLES.prism;
  if (corners > budget) {
    console.warn('[pleroma] ribbon corners ' + corners + ' exceed template samples '
      + budget + ' — corners will be dropped. Lower HARD ANGLES or RINGS.');
  }
  return corners;
}

function rebuildLattice() {
  structPending = false; updateApply();
  const res = buildLattice({
    rings: gi('rings'), spokes: gi('spokes'), shells: gi('shells'),
    shellStep: gf('shellStep'), seed: gi('seed'),
    meshSet: MESH_SETS[gi('mset')].idx,
    depth: gi('depth'), branches: gi('branches'),
    contraction: gf('contraction'), orbit: gf('orbit'),
    branchTilt: gf('branchTilt'), levelSpin: gf('levelSpin'),
    selfSim: gf('selfSim'),
    tileU: gi('tileU'), tileV: gi('tileV'),
    brick: gf('brick'), variety: gf('variety'), hueSpread: gf('hueSpread'),
    spinSpread: gf('spinSpread'), tilt: gf('tilt'),
    ribbons: gi('ribbons'), ribTurn: gf('ribTurn'),
    ribCross: gi('ribCross'), ribCrossR: gf('ribCrossR'),
    ribCrossTurn: gf('ribCrossTurn'),
    ribRadius: gf('ribRadius'), ribWobble: gf('ribWobble'),
    ribHarm: gi('ribHarm'), ribBeads: gi('ribBeads'),
    bands: gi('bands'), bandR: gf('bandR'),
    bandP: gi('bandP'), bandQ: gi('bandQ'), bandTube: gf('bandTube'),
    bandWidth: gf('bandWidth'), bandThick: gf('bandThick'),
    props: readProps(),
    shell: gi('shell'), tpms: gi('tpms'), tpmsKind: gi('tpmsKind'),
    tpmsGrid: gf('tpmsGrid'), tpmsCell: gf('tpmsCell'),
    tpmsDepth: gf('tpmsDepth'), tpmsMotif: gi('tpmsMotif'), discs: gi('discs'), discR: gf('discR'), discSpread: gf('discSpread'),
    discScale: gf('discScale'), discForm: gi('discForm'),
    cageType: gi('cageType'), cageR: gf('cageR'),
    cageVertForm: gi('cageVertForm'), cageVertScale: gf('cageVertScale'),
    cageStrut: gi('cageStrut'), cageStrutR: gf('cageStrutR'),
    cageStruts: g('cageStruts').checked, cageMid: g('cageMid').checked,
    ribMesh: RIB_MESH[gi('ribSides')] ?? 16,
    motifs: MOTIF_COUNT,
    ribCorners: checkCornerBudget()
  });
  lastBuckets = res.buckets;
  R.uploadInstances(res.buckets);
  total = res.total;
  perSpoke = res.perSpoke;
  ribStart = res.ribStart;
  ribSpan = res.ribSpan;
}

/* ── draw ── */
/* ═══ COPIES ═══════════════════════════════════════════════════════════
   Each entry is a rigid placement of the ENTIRE structure. The lattice is
   built once and replayed per copy, so adding a copy costs draw calls and
   triangles but no CPU rebuild and no extra memory. */
const copies = [
  { pos: [0, 0, 0], rot: [0, 0, 0], scale: 1 },
  { pos: [0, 0, 0], rot: [0, 90, 0], scale: 1 },
  { pos: [0, 0, 0], rot: [90, 0, 0], scale: 1 },
  { pos: [0, 0, 0], rot: [0, 0, 45], scale: 1 }
];
const COPIES0 = JSON.stringify(copies);
const setCopies = json => JSON.parse(json).forEach((c, i) => { copies[i] = c; });
let copyEdit = 0;

/** Resolve the active copies into GL-ready transforms. */
function copyTransforms(lightZ) {
  const n = gi('copies');
  const out = [];
  for (let i = 0; i < n; i++) {
    const c = copies[i];
    const R = mat3Euler(c.rot[0] * DEG, c.rot[1] * DEG, c.rot[2] * DEG);
    const T = new Float32Array(c.pos);
    /* the copy's own vanishing point, carried through the same transform,
       so each tunnel is backlit down its own axis */
    const Lw = m3apply(R, [0, 0, -lightZ * c.scale]);
    out.push({ R, T, S: c.scale,
               L: new Float32Array([Lw[0] + c.pos[0], Lw[1] + c.pos[1], Lw[2] + c.pos[2]]) });
  }
  return out;
}

/* Upper-left 3x3 of a column-major mat4 — the rotation part of the view,
   which turns a world normal into the view-space normal SSAO needs. */
/* Euler degrees -> mat3, column-major for uniformMatrix3fv(transpose=false).
   R = Rz·Ry·Rx. Distinct from mat3of below, which pulls the 3x3 out of an
   existing mat4 — passing Euler angles to that one silently yields garbage. */
function eulerMat3(xd, yd, zd) {
  const r = Math.PI / 180;
  const cx = Math.cos(xd*r), sx = Math.sin(xd*r);
  const cy = Math.cos(yd*r), sy = Math.sin(yd*r);
  const cz = Math.cos(zd*r), sz = Math.sin(zd*r);
  const m = [ cz*cy, cz*sy*sx - sz*cx, cz*sy*cx + sz*sx,
              sz*cy, sz*sy*sx + cz*cx, sz*sy*cx - cz*sx,
                -sy,            cy*sx,            cy*cx ];
  return new Float32Array([m[0],m[3],m[6], m[1],m[4],m[7], m[2],m[5],m[8]]);
}

function mat3of(m) {
  return new Float32Array([m[0],m[1],m[2], m[4],m[5],m[6], m[8],m[9],m[10]]);
}

/* Each copy is its own tunnel with its own vanishing point, and the bright
   core is a SCREEN-SPACE glow — so with one axis only the first tunnel was
   ever backlit and every other copy receded into an unlit hole. The
   reference imagery leans on exactly this: two or more focal areas in one
   frame. copyTransforms already carries each copy's vanishing point (c.L)
   through its own transform for the key light, so the glow just has to
   follow. A copy whose vanishing point falls behind the camera projects to
   nothing and is dropped rather than smeared across the frame. */
function glowAxes(vp, cps, aspect) {
  const out = [];
  for (const c of cps) {
    const n = projectPoint(vp, [c.L[0], c.L[1], c.L[2]]);
    if (n) out.push(n[0] * aspect * 0.5, n[1] * 0.5);
  }
  return { axes: new Float32Array(8).fill(0).map((_, i) => out[i] || 0), n: out.length >> 1 };
}

function scene(w, h) {
  const { lambda, mu } = solveTunnel(gf('q'), gf('funnel'));
  const aspect = w / h;
  const proj = perspective(gf('fov') * Math.PI / 180, aspect, 0.05, 4000);
  /* PIVOT = 0 rotates the view in place (camera stays on the axis).
     PIVOT > 0 orbits the camera around a point that far down the tunnel, so
     the structure tumbles in frame instead of swinging out of it. The two
     agree exactly at zero rotation, so moving the pivot alone changes
     nothing — it only changes what the angles do. */
  const rx = gf('rotX') * DEG, ry = gf('rotY') * DEG, rz = gf('rotZ') * DEG;
  const pz = gf('pivot');
  const cp = Math.cos(rx), sp = Math.sin(rx);
  const cyw = Math.cos(ry), syw = Math.sin(ry);
  /* camera-to-world "back" axis; eye = pivot + back * pz */
  /* the orbit position, plus wherever the camera has been flown to. Every
     tier is in world space, so one offset moves the whole scene together
     instead of each tier having its own idea of movement. */
  const eye = [ pz * syw * cp      + gf('camX'),
                -pz * sp           + gf('camY'),
                -pz + pz * cyw * cp + gf('camZ') ];
  const view = viewEuler(eye, rx, ry, rz);
  const vp = multiply(proj, view);

  /* the glow follows the real projected tunnel axis, so it stays anchored
     when you look around instead of sitting at screen centre */
  const ndc = projectPoint(vp, [0, 0, -gf('lightZ')]) || [0, 0];
  const axis = [ndc[0] * aspect * 0.5, ndc[1] * 0.5];
  const cps = copyTransforms(gf('lightZ'));
  const ga = glowAxes(vp, cps, aspect);

  return Object.assign({
    vp, view, proj, viewR: mat3of(view), axis, eye,
    /* POSITION is a static offset on the animated phase, so the view can
       be parked anywhere along the flight path instead of only being
       watched going past. It is an offset on a 1-periodic quantity, so
       it cannot break the loop. */
    phase: phase + gf('pos'), lambda, mu,
    R0: gf('R0'), D0: 1.0, S0: gf('S0'),
    twist: gf('twist'), spin: roll, rings: gi('rings'),
    ribStart: ribStart, ribSpan: ribSpan,
    ribWobble: gf('ribWobble'), ribHarm: gi('ribHarm'),
    ribSteps: gi('ribSteps'),
    cageStep: gi('cageStep'), cageTwist: gf('cageTwist'),
    bandStep: gi('bandStep'),
    lightZ: gf('lightZ'), key: gf('key'), fill: gf('fill'), amb: gf('amb'),
    spec: gf('spec'), shine: gf('shine'), rimI: gf('rimI'), fog: gf('fog'),
    zoneSharp: gf('zoneSharp'), goldBias: gf('goldBias'),
    bandFreq: gf('bandFreq'), bandDepth: gf('bandDepth'), bandType: gi('bandType'), bandBias: gf('bandBias'),
    atlasN: ATLAS_N, texMix: gf('texMix'), debug: (window.__dbgMode|0),
    ink: gf('ink'), edge: gf('edge'), flat: gf('flat'),
    shellDome: gf('shellDome'), tpmsCell: gf('tpmsCell'),
    tpmsShift: [gf('tpmsShift'), gf('tpmsShiftY'), gf('tpmsShiftZ')],
    tpmsStretch: gf('tpmsStretch'), facet: gi('facet'),
    tpmsRot: eulerMat3(gf('tpmsTurnX'), gf('tpmsTurnY'), gf('tpmsTurnZ')),
    tpmsTwist: gi('tpmsTwist'),
    glowI: gf('glowI'), glowR: gf('glowR'), stars: gf('stars'),
    vig: gf('vig'), seed: gi('seed'),
    copies: cps, axes: ga.axes, axisN: ga.n,
    aoStrength: gf('aoStr'), aoRadius: gf('aoRad'), aoBias: gf('aoBias'),
    aoSamples: gi('aoSamp'), aoBlur: gi('aoBlur'), msaa: gi('msaa')
  }, cPal);
}

function frame(now) {
  /* While recording, the canvas is resized to the export framing and the
     phase is driven by frame index. Letting the live loop also draw would
     resize it back every tick and race the encoder for frames. */
  if (recording || glLost || (pic && pic.open())) { lastT = now; requestAnimationFrame(frame); return; }
  const dt = Math.min((now - lastT) / 1000, 0.05) || 0.016;
  lastT = now;
  fpsArr.push(1 / dt); if (fpsArr.length > 40) fpsArr.shift();

  /* decreasing phase flies INTO the tunnel; wrap keeps the loop seamless */
  if (!still) phase -= dt * gf('fly');
  phase -= Math.floor(phase);
  if (!still) roll += dt * gf('roll') * 0.15;

  /* auto-tumble writes back into the sliders, wrapping to [-180,180], so the
     readouts stay live and LEVEL/RESET always reflect the real orientation */
  if (!still) for (const ax of ['X', 'Y', 'Z']) {
    const rate = gf('spin' + ax);
    if (rate === 0) continue;
    const el = g('rot' + ax);
    let v = parseFloat(el.value) + rate * dt;
    v = ((v + 180) % 360 + 360) % 360 - 180;
    el.value = v.toFixed(1);
    el.dispatchEvent(new Event('input'));
  }

  const q = gf('res');
  /* phone layout: the canvas is docked in a box set by CSS, so size to that box */
  const tabbed = document.body.classList.contains('tabbed') || document.body.classList.contains('sk');   /* snicker-kit: the view box */
  const vw = tabbed ? cv.clientWidth : innerWidth, vh = tabbed ? cv.clientHeight : innerHeight;
  const nW = Math.max(1, Math.floor(vw * q));
  const nH = Math.max(1, Math.floor(vh * q));
  if (nW !== W || nH !== H) {
    W = nW; H = nH; cv.width = W; cv.height = H;
    cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
  }

  /* keep the scene the frame was drawn with: the placement ray needs the
     live camera, and rebuilding one just to unproject a click would use a
     camera that may already have moved. */
  S_last = scene(W, H);
  bucketsDrawn = R.draw(W, H, S_last);

  const fps = Math.round(fpsArr.reduce((a, b) => a + b, 0) / fpsArr.length);
  g('stat').textContent =
    fps + ' fps · ' + total.toLocaleString() + ' solids · ' +
    perSpoke + '/node · ' + bucketsDrawn + ' draws · ' + W + '×' + H;
  requestAnimationFrame(frame);
}

/* ── camera drag ── */
cv.addEventListener('mousedown', e => { drag = true; lx = e.clientX; ly = e.clientY; e.preventDefault(); });
window.addEventListener('mouseup', () => drag = false);
function nudgeView(dx, dy) {
  const y = g('rotY'), x = g('rotX');
  let vy = parseFloat(y.value) - dx * 0.25;
  vy = ((vy + 180) % 360 + 360) % 360 - 180;
  y.value = vy.toFixed(1); y.dispatchEvent(new Event('input'));
  x.value = Math.max(-180, Math.min(180, parseFloat(x.value) - dy * 0.25)).toFixed(1);
  x.dispatchEvent(new Event('input'));
}
window.addEventListener('mousemove', e => {
  if (!drag) return;
  nudgeView(e.clientX - lx, e.clientY - ly);
  lx = e.clientX; ly = e.clientY;
});
cv.addEventListener('touchstart', e => {
  if (e.touches.length === 1) { drag = true; lx = e.touches[0].clientX; ly = e.touches[0].clientY; }
  e.preventDefault();
}, { passive: false });
cv.addEventListener('touchmove', e => {
  if (e.touches.length === 1 && drag) {
    nudgeView(e.touches[0].clientX - lx, e.touches[0].clientY - ly);
    lx = e.touches[0].clientX; ly = e.touches[0].clientY;
  }
  e.preventDefault();
}, { passive: false });
cv.addEventListener('touchend', () => drag = false);

/* ── one camera ────────────────────────────────────────────────────────────
   Movement used to live in three places that did not agree: POSITION slid
   the lattice, CHANNEL OFFSET moved only the surface, and PIVOT moved the
   eye. A gesture therefore moved whichever system it happened to be wired
   to, so some things moved and some did not depending on what was on — and
   none of them was "walk towards what I am looking at".

   There is now a single camera, in world space, and every gesture drives it.
   Every tier is already in world coordinates, so they all move together.

     left-drag      look around
     right-drag     slide (pan)
     wheel          move toward or away from what you are looking at
     shift + wheel  field of view
     W / S          forward / back        A / D  left / right
     R / F          up / down             [ / ] field of view
     Z              return to the origin

   CHANNEL OFFSET and POSITION stay as sliders. They are not navigation:
   CHANNEL OFFSET picks where in a repeating cell the structure sits, and
   POSITION is the animation's own phase. Driving them from the mouse was
   the mistake. */
const DEGR = Math.PI / 180;
function camBasis() {
  const rx = gf('rotX') * DEGR, ry = gf('rotY') * DEGR, rz = gf('rotZ') * DEGR;
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cp = Math.cos(rx), sp = Math.sin(rx);
  const cr = Math.cos(rz), sr = Math.sin(rz);
  return {
    right: [ cy*cr + sy*sp*sr,  cp*sr, -sy*cr + cy*sp*sr],
    up:    [-cy*sr + sy*sp*cr,  cp*cr,  sy*sr + cy*sp*cr],
    fwd:   [-sy*cp,             sp,    -cy*cp]          /* -back */
  };
}
function camMove(axis, dist) {
  if (!dist) return;
  const b = camBasis()[axis];
  for (let i = 0; i < 3; i++) {
    const id = ['camX', 'camY', 'camZ'][i], el = g(id);
    el.value = (parseFloat(el.value) + b[i] * dist).toFixed(3);
    el.dispatchEvent(new Event('input'));
  }
}
function camHome() {
  for (const id of ['camX', 'camY', 'camZ']) {
    const el = g(id); el.value = '0'; el.dispatchEvent(new Event('input'));
  }
}
/* Step scales with field of view, so a narrow telephoto view creeps and a
   wide one strides — otherwise zooming in makes every movement feel violent. */
const camStep = () => 0.12 + gf('fov') * 0.012;

cv.addEventListener('wheel', e => {
  e.preventDefault();
  const dir = -Math.sign(e.deltaY);
  if (e.shiftKey) {
    const el = g('fov');
    el.value = Math.max(6, Math.min(110, parseFloat(el.value) - dir * 2));
    el.dispatchEvent(new Event('input'));
  } else camMove('fwd', dir * camStep() * 2);
}, { passive: false });

cv.addEventListener('contextmenu', e => e.preventDefault());
let pan = false, px = 0, py = 0;
cv.addEventListener('mousedown', e => {
  if (e.button !== 2 && e.button !== 1) return;
  pan = true; drag = false; px = e.clientX; py = e.clientY; e.preventDefault();
});
window.addEventListener('mouseup', e => { if (e.button === 2 || e.button === 1) pan = false; });
window.addEventListener('mousemove', e => {
  if (!pan) return;
  const k = camStep() * 0.06;
  camMove('right', -(e.clientX - px) * k);
  camMove('up',     (e.clientY - py) * k);
  px = e.clientX; py = e.clientY;
});

window.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
  const d = camStep(), k = e.key.toLowerCase();
  const act = {
    w: () => camMove('fwd',    d),   s: () => camMove('fwd',   -d),
    a: () => camMove('right', -d),   d: () => camMove('right',  d),
    r: () => camMove('up',     d),   f: () => camMove('up',    -d),
    z: camHome,
    '[': () => { const el = g('fov'); el.value = Math.min(110, parseFloat(el.value) + 2); el.dispatchEvent(new Event('input')); },
    ']': () => { const el = g('fov'); el.value = Math.max(6,  parseFloat(el.value) - 2); el.dispatchEvent(new Event('input')); }
  };
  if (act[k]) { e.preventDefault(); act[k](); }
});

/* ── placed objects: the editor ────────────────────────────────────────────
   The list lives in a hidden field as JSON, so it is serialised by
   allSettings and restored by applySettings exactly like every slider —
   which means COPY, PASTE and presets carry placed objects with no extra
   plumbing. Rebuilds go through the usual STRUCT path.

   Each entry: t 'mesh'|'cage', m form or polyhedron index, p position,
   r turn in degrees, s size, mo pattern (-1 = from seed). */
function readProps() {
  try { const a = JSON.parse(g('props').value); return Array.isArray(a) ? a : []; }
  catch (e) { return []; }
}
function writeProps(arr, keepSel) {
  const el = g('props');
  el.value = JSON.stringify(arr);
  el.dispatchEvent(new Event('change'));      /* STRUCT -> rebuild */
  fillPropList(keepSel); commitSoon();
}
function fillPropList(sel) {
  const arr = readProps(), s = g('propSel'), had = sel == null ? +s.value : sel;
  s.innerHTML = '';
  arr.forEach((o, i) => {
    const label = o.t === 'cage' ? 'CAGE ' + (CAGE_NAMES[o.m] || o.m)
                                 : 'FORM ' + (MESH_DEFS[o.m] ? MESH_DEFS[o.m].name : o.m);
    const opt = document.createElement('option');
    opt.value = i; opt.textContent = (i + 1) + '. ' + label;
    s.appendChild(opt);
  });
  if (!arr.length) { const o = document.createElement('option');
    o.value = -1; o.textContent = '(none)'; s.appendChild(o); }
  s.value = Math.min(Math.max(had, 0), Math.max(arr.length - 1, 0));
  loadProp();
}
let propLoading = false;
function loadProp() {
  const arr = readProps(), i = +g('propSel').value, o = arr[i];
  if (!o) return;
  propLoading = true;                      /* writing the editor must not
                                              write straight back out again */
  g('ppx').value = o.p[0]; g('ppy').value = o.p[1]; g('ppz').value = o.p[2];
  g('prx').value = o.r[0]; g('pry').value = o.r[1]; g('prz').value = o.r[2];
  g('psc').value = o.s;    g('propMotif').value = o.mo;
  if (o.t === 'cage') g('propCage').value = o.m; else g('propForm').value = o.m;
  ['ppx','ppy','ppz','prx','pry','prz','psc'].forEach(id =>
    g(id).dispatchEvent(new Event('input')));
  propLoading = false;
}
function saveProp() {
  if (propLoading || applying) return;
  const arr = readProps(), i = +g('propSel').value, o = arr[i];
  if (!o) return;
  o.p = [gf('ppx'), gf('ppy'), gf('ppz')];
  o.r = [gf('prx'), gf('pry'), gf('prz')];
  o.s = gf('psc');
  o.mo = gi('propMotif');
  o.m = o.t === 'cage' ? gi('propCage') : gi('propForm');
  writeProps(arr, i);
}
['ppx','ppy','ppz','prx','pry','prz','psc','propMotif','propForm','propCage']
  .forEach(id => { g(id).addEventListener('input', saveProp);
                   g(id).addEventListener('change', saveProp); });
g('propSel').addEventListener('change', loadProp);

function addProp(kind) {
  const arr = readProps();
  arr.push({ t: kind, m: kind === 'cage' ? gi('propCage') : gi('propForm'),
             p: [0, 0, -6], r: [0, 0, 0], s: 1, mo: -1,
             seed: Math.random() * 97 });
  writeProps(arr, arr.length - 1);
}
g('propAddForm').addEventListener('click', () => addProp('mesh'));
g('propAddCage').addEventListener('click', () => addProp('cage'));
g('propDel').addEventListener('click', () => {
  const arr = readProps(), i = +g('propSel').value;
  if (i >= 0 && i < arr.length) { arr.splice(i, 1); writeProps(arr, Math.max(0, i - 1)); }
});

/* form and cage pickers, built from the engine's own tables */
MESH_DEFS.forEach((d, i) => {
  const o = document.createElement('option'); o.value = i; o.textContent = d.name;
  g('propForm').appendChild(o);
});
CAGE_NAMES.forEach((n, i) => {
  const o = document.createElement('option'); o.value = i; o.textContent = n;
  g('propCage').appendChild(o);
});
MOTIF_NAMES.forEach((n, i) => {
  const o = document.createElement('option'); o.value = i; o.textContent = n.toUpperCase();
  g('propMotif').appendChild(o);
});
fillPropList(0);

/* ── place a copy with the mouse ───────────────────────────────────────────
   COPIES could only be positioned by typing into OFFSET X/Y/Z, which means
   guessing where the number puts the object and correcting until it looks
   right. With PLACE MODE on, clicking the viewport drops the selected copy
   where the cursor points.

   The click is unprojected into a ray through the camera and the copy is put
   at PLACE DEPTH along it, because a click is two numbers and a position is
   three: no amount of cleverness recovers the depth, so it is a control
   rather than a guess. Dragging after the click slides the copy along the
   same ray plane; holding shift turns it instead of moving it.

   S.view is the world-to-camera matrix, so its 3x3 transposed takes a
   direction from camera space back into the world. */
function placeRay(px, py) {
  const r = cv.getBoundingClientRect();
  const ndcX = ((px - r.left) / r.width) * 2 - 1;
  const ndcY = 1 - ((py - r.top) / r.height) * 2;
  const tanV = Math.tan(gf('fov') * Math.PI / 360);
  const aspect = r.width / r.height;
  const d = [ndcX * aspect * tanV, ndcY * tanV, -1];
  const m = S_last && S_last.viewR;
  if (!m) return null;
  /* viewR is column-major; transpose maps camera -> world */
  const w = [
    m[0]*d[0] + m[1]*d[1] + m[2]*d[2],
    m[3]*d[0] + m[4]*d[1] + m[5]*d[2],
    m[6]*d[0] + m[7]*d[1] + m[8]*d[2]
  ];
  const L = Math.hypot(w[0], w[1], w[2]) || 1;
  return { o: S_last.eye, d: [w[0]/L, w[1]/L, w[2]/L] };
}

/* Places the selected OBJECT if there is one, and otherwise the selected
   copy — objects are what people actually want to position by hand, and
   copies stay reachable when the object list is empty. */
function placeAt(px, py) {
  const ray = placeRay(px, py);
  if (!ray) return;
  const t = gf('placeDepth');
  const P = [ray.o[0] + ray.d[0]*t, ray.o[1] + ray.d[1]*t, ray.o[2] + ray.d[2]*t];
  const set = (id, v) => { const el = g(id); el.value = v.toFixed(2);
    el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); };
  if (readProps().length && +g('propSel').value >= 0) {
    set('ppx', P[0]); set('ppy', P[1]); set('ppz', P[2]);
  } else {
    set('cpx', P[0]); set('cpy', P[1]); set('cpz', P[2]);
  }
}

let placing = false, turnFrom = null;
cv.addEventListener('mousedown', e => {
  if (e.button !== 0 || !gi('placeMode')) return;
  const onProp = readProps().length && +g('propSel').value >= 0;
  if (e.shiftKey) { turnFrom = { x: e.clientX, y: e.clientY,
                                 rx: gf(onProp ? 'prx' : 'crx'),
                                 ry: gf(onProp ? 'pry' : 'cry') }; }
  else { placing = true; placeAt(e.clientX, e.clientY); }
  drag = false;                       /* placing must not also orbit */
  e.preventDefault(); e.stopPropagation();
}, true);
window.addEventListener('mousemove', e => {
  if (placing) { placeAt(e.clientX, e.clientY); return; }
  if (turnFrom) {
    const onProp = readProps().length && +g('propSel').value >= 0;
    const set = (id, v) => { const el = g(id);
      el.value = (((v + 180) % 360 + 360) % 360 - 180).toFixed(1);
      el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); };
    set(onProp ? 'pry' : 'cry', turnFrom.ry + (e.clientX - turnFrom.x) * 0.5);
    set(onProp ? 'prx' : 'crx', turnFrom.rx + (e.clientY - turnFrom.y) * 0.5);
  }
});
window.addEventListener('mouseup', () => { if (placing || turnFrom) commitSoon(); placing = false; turnFrom = null; });

/* ── slider readouts ── */
function sl(id, dp) {
  const el = g(id), out = g(id + 'v');
  if (!el || !out) return;
  const d = dp === undefined
    ? (el.step && el.step.includes('.') ? el.step.split('.')[1].length : 0)
    : dp;
  const upd = () => out.textContent = parseFloat(el.value).toFixed(d);
  upd(); el.addEventListener('input', upd);
}
/* decimals per readout; anything unlisted infers from the input's step */
const DP = {
  rings:0, spokes:0, shells:0, shine:0, lightZ:0, fov:0, seed:0,
  depth:0, branches:0, ribbons:0, ribHarm:0, ribBeads:0, ribCross:0, saveSize:0,
  ribSteps:0, aoSamp:0, aoBlur:0, msaa:0,
  cageStep:0, cageVertForm:0,
  bands:0, bandP:0, bandQ:0, bandStep:0, discs:0, discForm:0, shell:0,
  tpms:0, tpmsKind:0, tpmsGrid:0,
  bandThick:3,
  aoBias:3,
  rotX:0, rotY:0, rotZ:0, spinX:1, spinY:1, spinZ:1, pivot:1, tileU:0, tileV:0,
  q:2, glowR:2, fly:2, shellStep:2, S0:3, ribWobble:3, pos:3,
  tpmsShift:2, tpmsShiftY:2, tpmsShiftZ:2
};
['rings','spokes','shells','shellStep','q','funnel','twist','R0','S0','brick',
 'variety','depth','branches','contraction','orbit','branchTilt','levelSpin','selfSim',
  'tileU','tileV',
 'spinSpread','tilt','hueSpread','zoneSharp','goldBias',
 'ribbons','ribTurn','ribRadius','ribWobble','ribHarm','ribBeads',
 'ribCross','ribCrossR','ribCrossTurn','ribSteps',
 'aoStr','aoRad','aoBias','aoSamp','aoBlur','msaa',
 'cageR','cageStep','cageTwist','cageStrutR','cageVertForm','cageVertScale',
 'bands','bandR','bandP','bandQ','bandTube','bandWidth','bandThick','bandStep',
 'discs','discR','discSpread','discScale','discForm',
 'shell','shellDome','tpms','tpmsKind','tpmsGrid','tpmsCell','tpmsDepth','tpmsMotif',
 'tpmsLevel','tpmsRes','tpmsShift','tpmsShiftY','tpmsShiftZ','tpmsStretch','pos','facet',
 'key','fill','amb','spec','shine','rimI','fog','lightZ','glowI','glowR',
 'stars','vig','fov','fly','roll','seed','bandFreq','bandDepth','bandBias',
 'rotX','rotY','rotZ','spinX','spinY','spinZ','pivot','texMix','tileU','tileV',
 'ink','edge','flat',
 'saveSize']
  .forEach(id => sl(id, DP[id]));

/* structural params rebuild the instance buffers; the rest are uniforms */
const STRUCT = ['rings','spokes','shells','shellStep','brick','mset','variety',
  'depth','branches','contraction','orbit','branchTilt','levelSpin','selfSim','selfSim',
  'tileU','tileV',
  'spinSpread','tilt','hueSpread','seed',
  'ribbons','ribTurn','ribRadius','ribBeads','ribCross','ribCrossR','ribCrossTurn',
  'ribSides',
  'cageType','cageR','cageStruts','cageStrut','cageStrutR','cageVertForm',
  'cageVertScale','cageMid',
  'bands','bandR','bandP','bandQ','bandTube','bandWidth','bandThick',
  'discs','discR','discSpread','discScale','discForm',
  /* Anything buildLattice reads belongs here or its slider does nothing: the
     value changes and no instance buffer is ever rebuilt to notice. SHELL
     shipped in 2.3.0 missing from this list, so the only way to turn it on
     was PASTE, which calls rebuildLattice() itself at the end. tools/
     structcheck.js now fails the build on any lattice parameter that is not
     listed here. Uniform-only controls (shellDome, tpmsCell, ink, flat …)
     must NOT be added: they are live and a rebuild would only cost time. */
  'shell', 'tpms', 'tpmsKind', 'tpmsGrid', 'tpmsCell', 'tpmsDepth', 'tpmsMotif',
  /* These two are uniforms as well as lattice parameters, which is why the
     omission hid: the shader half updated live while the bead placement
     along the wobble never did until some other control forced a rebuild. */
  'ribWobble', 'ribHarm',
  /* The placed-object list. It reaches buildLattice through readProps()
     rather than gi('props'), so structcheck's scan of the call site could
     not see it and it shipped missing from this list: adding an object
     updated the JSON and the dropdown, and then nothing rebuilt, so the
     object never appeared until some other control happened to force a
     rebuild. structcheck now also requires every hidden field to be here. */
  'props'];
STRUCT.forEach(id => {
  g(id).addEventListener('input',  rebuildLatticeQ);
  g(id).addEventListener('change', rebuildLatticeQ);
});

/* These two re-polygonise the surface, so they rebuild the meshes first and
   the lattice after. Queued through the same path as the structural sliders
   so a drag does not re-polygonise on every pixel of travel. */
let meshQ = 0;
function rebuildMeshes() {   /* only when the level or the detail has changed */
  const k = JSON.stringify(meshOpts()); if (k === meshKey) return;
  R.uploadMeshes(buildMeshes(meshOpts())); meshKey = k;
}
function rebuildMeshesQ() {
  if (applying) return;
  clearTimeout(meshQ);
  meshQ = setTimeout(() => {
    rebuildMeshes();
    rebuildLattice();
  }, 120);
}
['tpmsLevel', 'tpmsRes'].forEach(id => {
  g(id).addEventListener('input',  rebuildMeshesQ);
  g(id).addEventListener('change', rebuildMeshesQ);
});
g('pal').addEventListener('change', () => { if (!applying) { rebuildPalette(); commitSoon(); } });

/* ═══ copy panel ═══════════════════════════════════════════════════════
   The sliders are a VIEW onto copies[copyEdit]: switching the selector
   loads that copy's values in, moving a slider writes back. There is no
   second hidden copy of the numbers, so the panel and the scene can never
   disagree — the same discipline the orientation sliders use. */
const CP_POS = ['cpx', 'cpy', 'cpz'];
const CP_ROT = ['crx', 'cry', 'crz'];

function copyPanelLoad() {
  const c = copies[copyEdit];
  CP_POS.forEach((id, i) => { g(id).value = String(c.pos[i]); });
  CP_ROT.forEach((id, i) => { g(id).value = String(c.rot[i]); });
  g('csc').value = String(c.scale);
  readoutCopy();
}

function copyPanelStore() {
  const c = copies[copyEdit];
  CP_POS.forEach((id, i) => { c.pos[i] = gf(id); });
  CP_ROT.forEach((id, i) => { c.rot[i] = gf(id); });
  c.scale = gf('csc');
  readoutCopy();
}

function readoutCopy() {
  CP_POS.forEach(id => { g(id + 'v').textContent = gf(id).toFixed(1); });
  CP_ROT.forEach(id => { g(id + 'v').textContent = String(Math.round(gf(id))); });
  g('cscv').textContent = gf('csc').toFixed(2);
  g('copiesv').textContent = String(gi('copies'));
}

/** Keep the EDIT COPY options in step with the copy count. */
function copySelRefresh() {
  const n = gi('copies'), sel = g('copySel');
  if (sel.options.length !== n) {
    sel.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const o = document.createElement('option');
      o.value = String(i);
      o.textContent = (i + 1) + (i === 0 ? ' (base)' : '');
      sel.appendChild(o);
    }
  }
  if (copyEdit >= n) copyEdit = n - 1;
  sel.value = String(copyEdit);
  copyPanelLoad();
}

[...CP_POS, ...CP_ROT, 'csc'].forEach(id => {
  g(id).addEventListener('input', copyPanelStore);
});
g('copySel').addEventListener('change', () => {
  copyEdit = gi('copySel'); copyPanelLoad();
});
g('copies').addEventListener('input', copySelRefresh);

/* Spread the active copies into view.
   The camera sits in the MOUTH of copy one's tunnel, not outside the scene,
   so copies fanned sideways around the origin start at the eye and shoot
   straight out of frame. Each extra copy is therefore pushed DOWN-TUNNEL,
   far enough ahead that its own mouth is in front of the camera and it
   reads as a separate object crossing the first. */
g('copyFanBtn').addEventListener('click', () => {
  const n = gi('copies');
  for (let i = 0; i < n; i++) {
    if (i === 0) { copies[0] = { pos: [0, 0, 0], rot: [0, 0, 0], scale: 1 }; continue; }
    const a = (i / Math.max(n - 1, 1)) * Math.PI * 2;
    copies[i].pos = [ +(Math.cos(a) * 2.4).toFixed(1),
                      +(Math.sin(a) * 2.4).toFixed(1),
                      -(5 + i * 5) ];
    /* turned hard off-axis so the copy cuts ACROSS the view rather than
       lining up behind copy one and hiding inside it */
    copies[i].rot = [ i % 2 ? 24 : -18, i % 2 ? 90 : -90, i * 23 ];
    copies[i].scale = +(1 - i * 0.1).toFixed(2);
  }
  copyPanelLoad();
});

g('copyResetBtn').addEventListener('click', () => {
  copies[copyEdit] = { pos: [0, 0, 0], rot: [0, 0, 0], scale: 1 };
  copyPanelLoad();
});

/* Panel theme. Remembered per browser; a failure to reach localStorage
   (private windows, blocked site data) must not stop the app loading, so
   both sides are guarded and the default simply stands. */
function applyTheme(v) {
  document.documentElement.dataset.theme = v;
  try { localStorage.setItem('pleroma.theme', v); } catch (_) {}
}
g('theme').addEventListener('change', () => applyTheme(g('theme').value));
try {
  const saved = localStorage.getItem('pleroma.theme');
  if (saved) { g('theme').value = saved; applyTheme(saved); }
} catch (_) {}

/* ═══ presets ═══════════════════════════════════════════════════════════
   A preset names only the controls it cares about. Everything else is
   returned to its default FIRST, so applying one always lands on the same
   image regardless of what was set before — a preset that only layered on
   top of the current state would give a different result every time. */
PRESET_NAMES.forEach(n => {
  const o = document.createElement('option');
  o.value = n; o.textContent = n;
  g('preset').appendChild(o);
});

/** Every control the panel owns, with its current value as a string. */
function allSettings() {
  const out = {};
  document.querySelectorAll('#panel input, #panel select').forEach(el => {
    if (!el.id || el.id === 'preset') return;
    out[el.id] = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value;
  });
  return out;
}

/** Push a {id: value} map into the panel and rebuild once at the end. */
function applySettings(map, { reset = false } = {}) {
  if (reset) {
    for (const [id, v] of Object.entries(DEFAULTS)) {
      const el = document.getElementById(id);
      if (el) el.value = v;
    }
    g('cageStruts').checked = true; g('cageMid').checked = false;
    setCopies(COPIES0);
  }
  for (const [id, v] of Object.entries(map)) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.type === 'checkbox') el.checked = !!Number(v);
    else el.value = v;
  }
  /* fire input on everything so readouts, the copy panel and the uniform
     cache all catch up, then rebuild the lattice exactly once */
  applying = true;
  document.querySelectorAll('#panel input, #panel select').forEach(el => {
    if (el.id === 'preset') return;
    el.dispatchEvent(new Event('input'));
    el.dispatchEvent(new Event('change'));
  });
  applying = false;
  fillPropList(0);
  rebuildMeshes();
  rebuildPalette();
  rebuildLattice();
  home = camNow(); commitSoon();
}

g('preset').addEventListener('change', () => {
  const name = g('preset').value;
  if (!name || !PRESETS[name]) return;
  applySettings(PRESETS[name], { reset: true });
});

g('presetCopy').addEventListener('click', async () => {
  const json = JSON.stringify(allSettings(), null, 1);
  try { await navigator.clipboard.writeText(json); g('presetCopy').textContent = '⧉ COPIED'; }
  catch (_) {
    /* clipboard needs a secure context and permission; fall back to a
       selectable prompt rather than failing silently */
    window.prompt('Settings JSON:', json);
  }
  setTimeout(() => { g('presetCopy').textContent = '\u29c9 COPY'; }, 1200);
});

g('presetPaste').addEventListener('click', async () => {
  let txt = '';
  try { txt = await navigator.clipboard.readText(); } catch (_) {}
  if (!txt) txt = window.prompt('Paste settings JSON:') || '';
  if (!txt.trim()) return;
  try {
    const map = JSON.parse(txt);
    if (!map || typeof map !== 'object') throw new Error('not an object');
    applySettings(map, { reset: true });
    g('preset').value = '';
  } catch (e) {
    g('presetPaste').textContent = '⎘ BAD JSON';
    setTimeout(() => { g('presetPaste').textContent = '\u2398 PASTE'; }, 1400);
  }
});

g('levelBtn').addEventListener('click', () => {
  ['rotX','rotY','rotZ'].forEach(id => {
    g(id).value = '0'; g(id).dispatchEvent(new Event('input'));
  });
});
g('toggle').addEventListener('click', () => g('panel').classList.toggle('hidden'));
g('randBtn').addEventListener('click', () => {
  g('seed').value = Math.floor(Math.random() * 999) + 1;
  g('seed').dispatchEvent(new Event('input'));
});

const DEFAULTS = {
  rings:'30', spokes:'7', shells:'1', shellStep:'0.55', q:'0.86', funnel:'0.12',
  twist:'0.22', R0:'0.62', S0:'0.10', brick:'0.5',
  mset:'0', variety:'1.0',
  depth:'3', branches:'2', contraction:'0.58', orbit:'1.55', selfSim:'1.0',
  branchTilt:'0.70', levelSpin:'1.10', spinSpread:'0.25', tilt:'0.35',
  ribbons:'2', ribTurn:'1.1', ribRadius:'0.40',
  ribCross:'2', ribCrossR:'1.0', ribCrossTurn:'1.0',
  ribWobble:'0.12', ribHarm:'2', ribBeads:'2', ribSides:'0', ribSteps:'0',
  pal:'0', hueSpread:'0.05', zoneSharp:'2.5', goldBias:'0.0',
  texMix:'0.92', tileU:'1', tileV:'1', ink:'0', edge:'0', flat:'0',
  bandType:'0', bandFreq:'1.1', bandDepth:'0.0', bandBias:'0.35',
  key:'0.95', fill:'0.42', amb:'0.26', spec:'0.30', shine:'22', rimI:'0.45',
  fog:'0.22', lightZ:'60', glowI:'0.62', glowR:'0.10', stars:'0.5', vig:'0.5',
  fov:'62', fly:'0.12', roll:'0.15', res:'1.0', seed:'7',
  saveSize:'3840', saveShape:'window',
  rotX:'0', rotY:'0', rotZ:'0', spinX:'0', spinY:'0', spinZ:'0', pivot:'0.0',
  copies:'1', cpx:'0', cpy:'0', cpz:'0', crx:'0', cry:'0', crz:'0', csc:'1',
  aoStr:'0.85', aoRad:'0.55', aoBias:'0.03', aoSamp:'16', aoBlur:'2', msaa:'4',
  cageType:'0', cageR:'1.6', cageStep:'4', cageTwist:'0', cageStrut:'0',
  cageStrutR:'0.35', cageVertForm:'0', cageVertScale:'0.9',
  bands:'0', bandR:'1.3', bandP:'2', bandQ:'3', bandTube:'0.45',
  bandWidth:'0.3', bandThick:'0.04', bandStep:'5',
  discs:'0', discR:'2.4', discSpread:'1.4', discScale:'0.9', discForm:'0',
  shell:'0', shellDome:'0.35',
  tpms:'0', tpmsKind:'0', tpmsGrid:'3', tpmsCell:'2.2', tpmsDepth:'16', tpmsMotif:'-1',
  tpmsLevel:'0', tpmsRes:'24', tpmsShift:'0.25', tpmsShiftY:'0', tpmsShiftZ:'0',
  tpmsStretch:'1', pos:'0', facet:'0',
  tpmsTurnX:'0', tpmsTurnY:'0', tpmsTurnZ:'0', tpmsTwist:'0',
  placeMode:'0', placeDepth:'6',
  camX:'0', camY:'0', camZ:'0', props:'[]'
};
g('resetBtn').addEventListener('click', () => {
  applying = true;
  Object.entries(DEFAULTS).forEach(([k, v]) => {
    const el = g(k); if (!el) return;
    el.value = v;
    el.dispatchEvent(new Event('input'));
    el.dispatchEvent(new Event('change'));
  });
  for (const [k, v] of [['cageStruts', true], ['cageMid', false]]) { g(k).checked = v; g(k).dispatchEvent(new Event('change')); }
  applying = false;
  fillPropList(0);
  /* the sliders only ever show ONE copy, so clearing them cannot clear the
     others — reset the whole array explicitly */
  setCopies(COPIES0);
  copyEdit = 0; copySelRefresh();
  phase = 0; roll = 0;
  rebuildMeshes(); rebuildPalette(); rebuildLattice();
  home = camNow(); commitNow();
});

/* ── offscreen framing, shared by the PNG and the video exporters ──────────
   The projection is built from VERTICAL fov, so exporting at an aspect
   narrower than the window silently crops the sides — which is what the
   hardcoded 2160x3840 used to do to a landscape window. Widening the
   vertical fov makes the exported frame contain AT LEAST the window's field
   in both axes: it can only ever add area, never cut it. Both exporters go
   through this, so neither can drift from the other. */
function aspectOf(shape) {
  if (shape === 'window') return cv.width / cv.height;
  if (shape === 'port')   return 9 / 16;
  if (shape === 'land')   return 16 / 9;
  return 1;
}

/* "1080p" names the SHORT edge in landscape (1920x1080) and the short edge in
   portrait too (1080x1920) — it is the frame height for wide video and the
   width for tall video, i.e. always the smaller dimension. framing() works in
   long edges, so convert. Getting this wrong silently exports 720x406 for a
   "720p" landscape clip, which is what the first build did. */
function longEdgeFor(shape, shortEdge) {
  const a = aspectOf(shape);
  return Math.round(shortEdge * Math.max(a, 1 / a));
}

/* Export names follow the house pattern "<App> YYMMDDHHmm.<ext>", local
   time, no seconds — so files from every app sort together by when they
   were made rather than by a millisecond epoch nobody can read. */
function stamp() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return 'Pleroma ' + p(d.getFullYear() % 100) + p(d.getMonth() + 1) +
         p(d.getDate()) + p(d.getHours()) + p(d.getMinutes());
}

function framing(shape, longEdge) {
  const aspect = aspectOf(shape);
  const winA = cv.width / cv.height;   /* what the fov widening compares to */

  /* encoders want even dimensions — H.264 rejects odd ones outright */
  const even = n => Math.max(2, Math.round(n / 2) * 2);
  const sw = even(aspect >= 1 ? longEdge : longEdge * aspect);
  const sh = even(aspect >= 1 ? longEdge / aspect : longEdge);

  const tanV = Math.tan(gf('fov') * DEG / 2);
  const tanH = tanV * winA;
  const fov = 2 * Math.atan(Math.max(tanV, tanH / aspect)) / DEG;
  return { sw, sh, aspect, fov };
}

/** Draw one frame at an export framing, into the already-resized canvas. */
function drawFramed(f) {
  const S = scene(f.sw, f.sh);
  S.proj = perspective(f.fov * DEG, f.aspect, 0.05, 4000);
  S.vp = multiply(S.proj, S.view);
  const ndc = projectPoint(S.vp, [0, 0, -gf('lightZ')]) || [0, 0];
  S.axis = [ndc[0] * f.aspect * 0.5, ndc[1] * 0.5];
  const ga = glowAxes(S.vp, S.copies, f.aspect);
  S.axes = ga.axes; S.axisN = ga.n;
  R.draw(f.sw, f.sh, S);
}

/* the view at w × h (any shape: the field of view widens to suit, as SAVE SHAPE does), copied to a 2D canvas */
function snapCanvas(w, h) {
  const aspect = w / h, winA = cv.width / cv.height;
  const tanV = Math.tan(gf('fov') * DEG / 2), tanH = tanV * winA;
  const f = { sw: w, sh: h, aspect, fov: 2 * Math.atan(Math.max(tanV, tanH / aspect)) / DEG };
  const pw = cv.width, ph = cv.height;
  cv.width = f.sw; cv.height = f.sh;
  drawFramed(f);
  const out = document.createElement('canvas'); out.width = f.sw; out.height = f.sh;
  out.getContext('2d').drawImage(cv, 0, 0);
  cv.width = pw; cv.height = ph; W = pw; H = ph;
  return out;
}
/* ═══ looks ═════════════════════════════════════════════════════════════
   A look is every control that shapes the picture (engine/evolve.js says
   which ones don't), the copies' placements, and the Iris palette if one is
   in use. The pictures in Simple, the mutation grid and Undo all use it. */
const lookEls = [...document.querySelectorAll('#panel input, #panel select')].filter(el => el.id && !NOT_LOOK.test(el.id));
function lookNow() {
  const l = {};
  for (const el of lookEls) l[el.id] = el.type === 'checkbox' ? (el.checked ? '1' : '0') : el.value;
  l.placed = JSON.stringify(copies); if (l.pal === 'iris') l.iris = irisPal;
  return l;
}
/* the controls take a look's values, telling no one */
function setQuiet(l) {
  for (const el of lookEls) { if (!(el.id in l)) continue; if (el.type === 'checkbox') el.checked = l[el.id] === '1'; else el.value = l[el.id]; }
  setCopies(l.placed || COPIES0); if (l.iris) irisPal = l.iris;
}
const baseLook = (() => { const l = lookNow(); for (const k in l) if (k in DEFAULTS) l[k] = DEFAULTS[k]; l.cageStruts = '1'; l.cageMid = '0'; l.placed = COPIES0; delete l.iris; return l; })();
const LAT = [...new Set(STRUCT), 'rings', 'ribSteps'];
const latKey = l => LAT.map(k => l[k]).join('|'), palKey = l => l.pal + (l.iris ? JSON.stringify(l.iris) : '');
/* the parts that differ between two looks are built again */
function rebuildFor(a, b) {
  if (a.tpmsLevel !== b.tpmsLevel) rebuildMeshes();
  if (palKey(a) !== palKey(b)) rebuildPalette();
  if (latKey(a) !== latKey(b)) rebuildLattice();
}
/* seat: where it is seen from (the view it now has, if left out) goes in together with it, as one step for Undo */
function applyLook(l, seat) {
  const was = lookNow(), wait = structPending;
  setQuiet(l); home = seat || camNow(); applying = true;
  for (const el of lookEls) { el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); }
  applying = false;
  fillPropList(0); copyEdit = 0; copySelRefresh(); setCopies(l.placed || COPIES0); copyPanelLoad(); g('preset').value = '';
  if (wait) rebuildLattice();
  rebuildFor(was, lookNow());
}
/* a picture of any look, drawn off-screen; the view is left as it was */
let small = null;
function stillOf(l, w, h) {
  const now = lookNow(), wait = structPending, kept = { lastBuckets, total, perSpoke, ribStart, ribSpan }, full = { ...now, ...l }, lat = wait || latKey(full) !== latKey(now), pal = palKey(full) !== palKey(now), atlas = lastAtlas, col = cPal;
  if (!small) small = { fbo: gl.createFramebuffer(), tex: gl.createTexture() };
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, small.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, small.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, small.tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const px = new Uint8Array(w * h * 4);
  try {
    setQuiet(full); if (full.tpmsLevel !== now.tpmsLevel) rebuildMeshes(); if (pal) rebuildPalette(); if (lat) rebuildLattice();
    const S = scene(w, h); S.target = small.fbo; if (w * h < 40000) S.msaa = Math.min(S.msaa, 4);
    R.draw(w, h, S);
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.fbo); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  } finally {
    setQuiet(now); if (full.tpmsLevel !== now.tpmsLevel) rebuildMeshes();
    if (pal) { lastAtlas = atlas; cPal = col; R.uploadAtlas(atlas); }
    if (lat) { ({ lastBuckets, total, perSpoke, ribStart, ribSpan } = kept); R.uploadInstances(lastBuckets); structPending = wait; updateApply(); }
  }
  return pixels(px, w, h);
}
/* where a look is seen from, for Reset view. An axis that tumbles by itself doesn't count as moved. */
const camNow = () => Object.fromEntries(CAM.map(k => [k, g(k).value]));
let home = camNow(), commitT = 0;
function commitNow() { clearTimeout(commitT); if (window.__kit) window.__kit.commit(); }
function commitSoon() { if (applying) return; clearTimeout(commitT); commitT = setTimeout(commitNow, 350); }
/* on the controls themselves: the kit moves them out of #panel. Events the camera and the tumble send don't bubble: not a step for Undo */
for (const el of lookEls) for (const t of ['input', 'change']) el.addEventListener(t, e => { if (e.bubbles) commitSoon(); });
for (const id of ['copyFanBtn', 'copyResetBtn', 'levelBtn', 'randBtn']) g(id).addEventListener('click', commitSoon);
const SIZE = { pal: PALETTES.length, tpms: TPMS_NAMES.length, motif: MOTIF_NAMES.length, mset: MESH_SETS.length };
const cleanLook = k => ({ ...baseLook, ...Object.fromEntries(Object.entries(PRESETS[k]).filter(([id]) => !NOT_LOOK.test(id))) });
const picks = lookGroups();
if (window.SnickerKit) pic = new OnPicture({
  version: '2.12.0', stage: g('stage'), toast: m => window.__kit && window.__kit.toast(m), ready: () => !recording && !glLost,
  looks: () => picks,
  pick(k) { commitNow(); applyLook(cleanLook(k)); commitNow(); },
  state: lookNow,
  adopt({ fresh, ...l }) { commitNow(); applyLook(l, fresh ? null : home); commitNow(); },
  draw: stillOf,
  breed: (l, s) => breedLook(l, s, SIZE), surprise: () => ({ ...surpriseLook(baseLook, SIZE), fresh: true }),
  moved: () => CAM.some(k => (!/^rot/.test(k) || gf('spin' + k[3]) === 0) && Math.abs(gf(k) - home[k]) > 0.004),
  resetView() { commitNow(); applyLook({ ...lookNow(), ...home }, home); commitNow(); },
  playing: () => !still, toggle() { still = !still; }
});

window.pleromaKit = { pic, state: { get: () => ({ look: lookNow(), home }), set(o) { applyLook(o.look, o.home); } },
  /* the setups changed: nothing may wait for a switch or a button that isn't shown */
  shown() { if (structPending && !confirming()) rebuildLattice(); if (window.__kit && window.__kit.level === 'full') still = false; },
  size: () => [cv.width, cv.height], snapCanvas, maxSize: () => R.gl ? R.gl.getParameter(R.gl.MAX_RENDERBUFFER_SIZE) : 8192 };

g('snapBtn').addEventListener('click', () => {
  const f = framing(g('saveShape').value, gi('saveSize'));
  const pw = cv.width, ph = cv.height;
  cv.width = f.sw; cv.height = f.sh;
  drawFramed(f);

  const a = document.createElement('a');
  a.href = cv.toDataURL('image/png');
  a.download = stamp() + '.png';
  a.click();
  cv.width = pw; cv.height = ph; W = pw; H = ph;
});

/* ── video export ─────────────────────────────────────────────────────────
   The scene is 1-periodic in phase, so a clip of N frames stepping phase
   0 -> (N-1)/N is a perfect loop by construction. PERFECT LOOP extends that
   to the camera motion, which is otherwise the thing that gives a "seamless"
   loop away: a tumble that completes 2.3 turns in the clip jumps on repeat.
   loopSnap rounds each rate to a whole number of turns over the clip. */
const vidCancel = { stop: false };

g('vidBtn').addEventListener('click', async () => {
  if (recording) { vidCancel.stop = true; return; }

  const fmt = pickFormat(g('vidFmt').value);
  if (!fmt) {
    g('vidStat').textContent = g('vidFmt').value === 'mp4'
      ? 'This browser has no WebCodecs H.264 encoder — choose WEBM or AUTO.'
      : 'This browser cannot record video.';
    return;
  }

  const fps     = gi('vidFps');
  const secs    = gi('vidSec');
  const loops   = gi('vidLoops');
  const perLoop = Math.max(1, Math.round(fps * secs));
  const frames  = perLoop * loops;
  const vshape  = g('vidShape').value;
  const f       = framing(vshape, longEdgeFor(vshape, gi('vidSize')));
  const perfect = g('vidPerfect').checked;

  /* snapshot everything the clip mutates, so a cancel leaves no trace */
  const pw = cv.width, ph = cv.height;
  const phase0 = phase, roll0 = roll;
  const rot0 = { X: gf('rotX'), Y: gf('rotY'), Z: gf('rotZ') };
  const spin = { X: gf('spinX'), Y: gf('spinY'), Z: gf('spinZ') };
  const rollRate = gf('roll') * 0.15;

  /* snap the motion rates to whole turns over ONE loop, not over the whole
     clip — a clip of 3 loops must repeat every loop, not only at the end */
  const sp = perfect
    ? { X: loopSnap(spin.X, secs), Y: loopSnap(spin.Y, secs), Z: loopSnap(spin.Z, secs) }
    : spin;
  const rr = perfect ? loopSnap(rollRate, secs, Math.PI * 2) : rollRate;

  if (!fmt.exact) {
    /* the WebM path is timed by arrival, so it only holds the chosen rate
       while the renderer keeps up; say so before a long export, not after */
    g('vidStat').textContent =
      'WebM is paced in real time — drop SIZE or FPS if frames come out late.';
  }

  recording = true;
  vidCancel.stop = false;
  g('vidBtn').textContent = '■ STOP';
  cv.width = f.sw; cv.height = f.sh;

  const wrap = v => ((v + 180) % 360 + 360) % 360 - 180;
  const t0 = performance.now();

  try {
    const blob = await record({
      canvas: cv, fmt, fps, frames,
      bitrate: gi('vidRate') * 1e6,
      cancel: vidCancel,
      onFrame(i) {
        const t = i / fps;                      /* seconds into the clip   */
        /* Phase from the frame INDEX, so the wrap lands exactly on frame 0.
           NEGATED, because the live loop runs `phase -= dt * fly` and it is
           DECREASING phase that flies into the tunnel. Counting the frame
           index upward ran the exported clip backwards against everything
           on screen — the seam was still perfect, so the loop tests passed
           and only watching the file showed it. The other branch already
           subtracted; only the perfect-loop path was wrong. */
        phase = perfect ? -(i % perLoop) / perLoop
                        : phase0 - t * gf('fly');
        phase -= Math.floor(phase);
        roll = roll0 + rr * t;
        for (const ax of ['X', 'Y', 'Z']) {
          if (sp[ax] === 0) continue;
          g('rot' + ax).value = wrap(rot0[ax] + sp[ax] * t).toFixed(1);
        }
        drawFramed(f);
      },
      onProgress(i, n) {
        const el = performance.now() - t0;
        const eta = i ? Math.round((el / i) * (n - i) / 1000) : 0;
        g('vidStat').textContent =
          i + '/' + n + ' frames · ' + Math.round(100 * i / n) + '% · ~' + eta + 's left';
      }
    });

    if (vidCancel.stop) {
      g('vidStat').textContent = 'Cancelled.';
    } else {
      saveBlob(blob, stamp() + '.' + fmt.ext);
      const lateNote = blob.lateFrames
        ? ' · ' + blob.lateFrames + ' frames late (clip is stretched)' : '';
      g('vidStat').textContent =
        fmt.label + ' · ' + frames + ' frames · ' + (frames / fps).toFixed(1) + 's · ' +
        (blob.size / 1048576).toFixed(1) + ' MB' + lateNote;
    }
  } catch (err) {
    g('vidStat').textContent = 'Failed: ' + (err && err.message ? err.message : err);
  } finally {
    recording = false;
    g('vidBtn').textContent = '\u25cf RECORD VIDEO';
    cv.width = pw; cv.height = ph; W = pw; H = ph;
    phase = phase0; roll = roll0;
    for (const ax of ['X', 'Y', 'Z']) {
      g('rot' + ax).value = rot0[ax].toFixed(1);
      g('rot' + ax).dispatchEvent(new Event('input'));
    }
  }
});

/* Automation hook: lets a headless harness step the phase deterministically
   to verify the loop is seamless. Harmless in normal use. */
window.__pleroma = {
  setPhase(v){ phase = v - Math.floor(v); },
  /* unwrapped, for the periodicity test: frame(p) must equal frame(p+1) */
  setPhaseRaw(v){ phase = v; },
  redraw(){ R.draw(W, H, scene(W, H)); },
  get phase(){ return phase; },
  /* resolved copy transforms, for the render harness to assert against */
  copyState(){ return copyTransforms(gf('lightZ')).map(c => ({
    R: Array.from(c.R).map(v => +v.toFixed(3)),
    T: Array.from(c.T), S: c.S,
    L: Array.from(c.L).map(v => +v.toFixed(2)) })); }
};

/* ── confirm structure changes ─────────────────────────────────────────
   Structural sliders rebuild every instance buffer, which is slow on phones.
   With CONFIRM on (the default) they only update their readout and light the
   APPLY button; Enter or APPLY rebuilds once. Uniform sliders (light,
   material, camera…) stay live. Buttons (seed, reset) rebuild immediately. */
let structPending = false;
let confirmStruct = true;
try { const v = localStorage.getItem('pleroma.confirm'); if (v !== null) confirmStruct = v === '1'; } catch (_) {}
const confirming = () => confirmStruct && !!window.__kit && window.__kit.itemShown('confirmStruct');
function rebuildLatticeQ() {
  if (applying) return;
  if (confirming()) { structPending = true; updateApply(); } else rebuildLattice();
}
function updateApply() {
  const b = g('applyBtn'); if (b) b.hidden = !structPending;
}
g('applyBtn').addEventListener('click', () => rebuildLattice());
g('confirmStruct').checked = confirmStruct;
g('confirmStruct').addEventListener('change', e => {
  confirmStruct = e.target.checked;
  try { localStorage.setItem('pleroma.confirm', confirmStruct ? '1' : '0'); } catch (_) {}
  if (!confirmStruct && structPending) rebuildLattice();
});
g('randBtn').addEventListener('click', () => rebuildLattice());
window.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !structPending || e.repeat) return;
  const t = e.target;
  if (t && (t.tagName === 'BUTTON' || t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type === 'text'))) return;
  e.preventDefault(); rebuildLattice();
});

/* ── panel sections: each .ph heading starts one; the block after the <hr>
   (seed, reset, save) becomes SAVE. snicker-kit (kit-glue.js) shows each
   section as a floating palette on desktop and a tab on phones. ─────────── */
(function panelSections() {
  const panel = g('panel');
  let cur = null;
  for (const node of [...panel.children]) {
    if (node.classList.contains('logo') || node.classList.contains('sub')) continue;
    if (node.classList.contains('ph')) {
      cur = document.createElement('div'); cur.className = 'psec';
      cur.dataset.name = node.textContent.trim();
      node.before(cur);
    } else if (node.tagName === 'HR') {
      cur = document.createElement('div'); cur.className = 'psec';
      cur.dataset.name = 'Save';
      node.before(cur);
    }
    if (cur && node.id !== 'stat' && node.id !== 'credit') cur.appendChild(node);
  }
})();

/* ── pinch to zoom (field of view) on touch screens ──────────────────── */
{
  let pinch0 = 0, fov0 = 0;
  cv.addEventListener('touchstart', e => {
    if (e.touches.length === 2) {
      drag = false;
      pinch0 = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      fov0 = gf('fov');
    }
  }, { passive: false });
  cv.addEventListener('touchmove', e => {
    if (e.touches.length !== 2 || !pinch0) return;
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const f = g('fov');
    const v = Math.max(+f.min, Math.min(+f.max, fov0 * pinch0 / Math.max(1, d)));
    f.value = v.toFixed(0); f.dispatchEvent(new Event('input'));
  }, { passive: false });
  cv.addEventListener('touchend', e => { if (e.touches.length < 2) pinch0 = 0; });
}

/* ── boot ── */
meshKey = JSON.stringify(meshOpts());
rebuildPalette();
rebuildLattice();
copySelRefresh();
g('boot').classList.add('done');
requestAnimationFrame(frame);

/* ── shared image shelf (snicker02.github.io/shared/bridge.js) ────────────
   preserveDrawingBuffer is on, so the current view is read straight off the canvas. */
if (window.SnickerShelf) {
  window.SnickerShelf.mount({
    app: 'Pleroma',
    button: g('shelfBtn'),
    getImage: () => new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('encode failed')), 'image/png')),
    getMeta: () => ({ name: 'pleroma_' + cv.width + 'x' + cv.height + '_' + Date.now() + '.png' }),
  });
} else {
  g('shelfBtn').hidden = true;
}
