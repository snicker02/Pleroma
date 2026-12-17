/* ═══════════════════════════════════════════════════════════════════════════
   tpms.js — triply periodic minimal surfaces
   ───────────────────────────────────────────────────────────────────────────
   A gyroid is ONE surface. Not a set of objects, not a wall with things on
   it: a single connected sheet with saddle curvature at every point, winding
   through space and dividing it into two interpenetrating channels. Looking
   through one gives nested arched openings, each framing the next chamber —
   which is exactly what the reference artwork is built from.

   That is why this belongs here rather than in a raymarcher. The predecessor
   drew these surfaces and had nothing to put ON them; this engine has the
   ornament print, the ink outlines, the flat material and the occlusion, and
   had no surface worth printing. The two halves meet here.

   POLYGONISATION: surface nets, not marching cubes. Marching cubes needs a
   256-entry case table that is tedious to get right and produces slivers;
   surface nets places ONE vertex per sign-changing cell at the average of
   its edge crossings, then joins the four cells around every sign-changing
   edge into a quad. It is a fraction of the code, it is manifold by
   construction, and the quads land square on a minimal surface, which is
   what the print needs — stretched triangles would smear the motif.

   TILING: the field is periodic with period 2π, and the grid is sampled with
   wrap-around indices over exactly one period. Copies placed on a 2π lattice
   therefore meet exactly, and the result reads as one unbroken membrane
   rather than a stack of blocks.

   NORMALS are the analytic gradient of the field, not an average of face
   normals: exact, free, and smooth across the whole surface.

   No thickness. A minimal surface is a zero-thickness sheet, the renderer
   never enables CULL_FACE, and the fragment shader flips the normal on back
   faces — so one layer is correctly lit from both sides, as it should be.
   ═════════════════════════════════════════════════════════════════════════ */

const TAU = Math.PI * 2;

/* Each entry: the field, and its analytic gradient.
   f = 0 is the surface; a non-zero LEVEL offsets it, which thickens one
   channel and thins the other — still periodic, no longer minimal. */
/* Wrap a coordinate into one period, centred on zero. The smooth families are
   sums of sines and are periodic for free; the angular ones below are built
   from abs() and max() of the raw coordinate, so they have to be folded by
   hand or they would not repeat. */
const wrap = t => t - TAU * Math.round(t / TAU);

export const TPMS_DEFS = [
  {
    name: 'GYROID',
    f: (x, y, z) => Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x),
    g: (x, y, z) => [
      Math.cos(x) * Math.cos(y) - Math.sin(z) * Math.sin(x),
      Math.cos(y) * Math.cos(z) - Math.sin(x) * Math.sin(y),
      Math.cos(z) * Math.cos(x) - Math.sin(y) * Math.sin(z)
    ]
  },
  {
    name: 'SCHWARZ P',
    f: (x, y, z) => Math.cos(x) + Math.cos(y) + Math.cos(z),
    g: (x, y, z) => [-Math.sin(x), -Math.sin(y), -Math.sin(z)]
  },
  {
    name: 'DIAMOND',
    f: (x, y, z) => Math.sin(x) * Math.sin(y) * Math.sin(z)
                  + Math.sin(x) * Math.cos(y) * Math.cos(z)
                  + Math.cos(x) * Math.sin(y) * Math.cos(z)
                  + Math.cos(x) * Math.cos(y) * Math.sin(z),
    g: (x, y, z) => [
      Math.cos(x) * Math.sin(y) * Math.sin(z) + Math.cos(x) * Math.cos(y) * Math.cos(z)
        - Math.sin(x) * Math.sin(y) * Math.cos(z) - Math.sin(x) * Math.cos(y) * Math.sin(z),
      Math.sin(x) * Math.cos(y) * Math.sin(z) - Math.sin(x) * Math.sin(y) * Math.cos(z)
        + Math.cos(x) * Math.cos(y) * Math.cos(z) - Math.cos(x) * Math.sin(y) * Math.sin(z),
      Math.sin(x) * Math.sin(y) * Math.cos(z) - Math.sin(x) * Math.cos(y) * Math.sin(z)
        - Math.cos(x) * Math.sin(y) * Math.sin(z) + Math.cos(x) * Math.cos(y) * Math.cos(z)
    ]
  },
  {
    name: 'NEOVIUS',
    f: (x, y, z) => 3 * (Math.cos(x) + Math.cos(y) + Math.cos(z))
                  + 4 * Math.cos(x) * Math.cos(y) * Math.cos(z),
    g: (x, y, z) => [
      -3 * Math.sin(x) - 4 * Math.sin(x) * Math.cos(y) * Math.cos(z),
      -3 * Math.sin(y) - 4 * Math.cos(x) * Math.sin(y) * Math.cos(z),
      -3 * Math.sin(z) - 4 * Math.cos(x) * Math.cos(y) * Math.sin(z)
    ]
  },
  {
    /* Schoen I-WP. The gradients below are left to finite differences: these
       forms are long, a hand-derived gradient is easy to get subtly wrong,
       and it is evaluated once at build time where the cost is irrelevant.
       An exact normal that is quietly wrong is worse than a differenced one
       that is right. */
    name: 'I-WP',
    f: (x, y, z) => 2 * (Math.cos(x) * Math.cos(y) + Math.cos(y) * Math.cos(z) + Math.cos(z) * Math.cos(x))
                  - (Math.cos(2*x) + Math.cos(2*y) + Math.cos(2*z)),
    g: null
  },
  {
    name: 'F-RD',
    f: (x, y, z) => 4 * Math.cos(x) * Math.cos(y) * Math.cos(z)
                  - (Math.cos(2*x) * Math.cos(2*y) + Math.cos(2*y) * Math.cos(2*z)
                   + Math.cos(2*z) * Math.cos(2*x)),
    g: null
  },
  {
    name: 'FISCHER-KOCH S',
    f: (x, y, z) => Math.cos(2*x) * Math.sin(y) * Math.cos(z)
                  + Math.cos(2*y) * Math.sin(z) * Math.cos(x)
                  + Math.cos(2*z) * Math.sin(x) * Math.cos(y),
    g: null
  },
  {
    name: 'SPLIT P',
    f: (x, y, z) => 1.1 * (Math.sin(2*x) * Math.sin(z) * Math.cos(y)
                         + Math.sin(2*y) * Math.sin(x) * Math.cos(z)
                         + Math.sin(2*z) * Math.sin(y) * Math.cos(x))
                  - 0.2 * (Math.cos(2*x) * Math.cos(2*y) + Math.cos(2*y) * Math.cos(2*z)
                         + Math.cos(2*z) * Math.cos(2*x))
                  - 0.4 * (Math.cos(2*x) + Math.cos(2*y) + Math.cos(2*z)),
    g: null
  },
  {
    name: 'DOUBLE GYROID',
    f: (x, y, z) => 2.75 * (Math.sin(2*x) * Math.sin(z) * Math.cos(y)
                          + Math.sin(2*y) * Math.sin(x) * Math.cos(z)
                          + Math.sin(2*z) * Math.sin(y) * Math.cos(x))
                  - (Math.cos(2*x) * Math.cos(2*y) + Math.cos(2*y) * Math.cos(2*z)
                   + Math.cos(2*z) * Math.cos(2*x)),
    g: null
  },
  {
    /* ── angular families ───────────────────────────────────────────────
       Everything above is a sum of sines, so it is smooth everywhere by
       construction — there is no setting that makes a gyroid crystalline.
       These are built from abs() and max() instead, so their level sets are
       flat faces meeting at hard edges.

       Each is sized so neighbouring cells MERGE rather than sit apart: an
       octahedron of half-period radius gives a box of separate shells, and
       the whole point here is one connected structure. The constants below
       are past that threshold.

       Gradients are differenced, not derived: these fields are not smooth,
       so an "exact" gradient is undefined on the creases anyway. Turn on
       FACET to shade them from true face normals. */
    name: 'OCTAHEDRA',
    f: (x, y, z) => Math.abs(wrap(x)) + Math.abs(wrap(y)) + Math.abs(wrap(z)) - 3.3,
    g: null
  },
  {
    name: 'CUBES',
    f: (x, y, z) => Math.max(Math.abs(wrap(x)), Math.abs(wrap(y)), Math.abs(wrap(z))) - 2.3,
    g: null
  },
  {
    name: 'CUBIC FRAME',
    f: (x, y, z) => {
      const a = Math.abs(wrap(x)), b = Math.abs(wrap(y)), c = Math.abs(wrap(z));
      return Math.min(Math.max(b, c), Math.max(c, a), Math.max(a, b)) - 1.0;
    },
    g: null
  },
  {
    name: 'KELVIN CELL',
    f: (x, y, z) => {
      const a = Math.abs(wrap(x)), b = Math.abs(wrap(y)), c = Math.abs(wrap(z));
      return Math.max(a + b + c - 3.9, a - 2.5, b - 2.5, c - 2.5);
    },
    g: null
  },
  {
    name: 'FACETED GYROID',
    f: (x, y, z) => Math.max(Math.sin(x) * Math.cos(y),
                             Math.sin(y) * Math.cos(z),
                             Math.sin(z) * Math.cos(x)) - 0.2,
    g: null
  },
  {
    name: 'LIDINOID',
    f: (x, y, z) => 0.5 * (Math.sin(2*x) * Math.cos(y) * Math.sin(z)
                         + Math.sin(2*y) * Math.cos(z) * Math.sin(x)
                         + Math.sin(2*z) * Math.cos(x) * Math.sin(y))
                  - 0.5 * (Math.cos(2*x) * Math.cos(2*y)
                         + Math.cos(2*y) * Math.cos(2*z)
                         + Math.cos(2*z) * Math.cos(2*x)) + 0.15,
    g: null          /* no closed form kept: fall back to finite differences */
  }
];

export const TPMS_NAMES = TPMS_DEFS.map(d => d.name);

/** Gradient, analytic where we have one and differenced where we do not. */
function grad(def, x, y, z) {
  if (def.g) return def.g(x, y, z);
  const h = 1e-3;
  return [
    (def.f(x + h, y, z) - def.f(x - h, y, z)) / (2 * h),
    (def.f(x, y + h, z) - def.f(x, y - h, z)) / (2 * h),
    (def.f(x, y, z + h) - def.f(x, y, z - h)) / (2 * h)
  ];
}

/**
 * One periodic cell of a TPMS, as a surface-nets mesh.
 *
 * `res` is the grid resolution across the 2π period. Cost and triangle count
 * both go as res^3, and the surface only gets smoother — 24 is already clean,
 * 32 is generous. The mesh is emitted in a unit cube centred on the origin,
 * so the renderer can place copies on a lattice of whatever spacing it likes.
 */
export function buildTPMS({ kind = 0, res = 24, level = 0 } = {}) {
  const def = TPMS_DEFS[Math.max(0, Math.min(TPMS_DEFS.length - 1, kind | 0))];
  const N = Math.max(8, res | 0);
  const step = TAU / N;

  /* Field samples on an (N+2)^3 lattice — ONE LAYER WIDER than the period.
     Cells 0..N are then all buildable, where cell N is the periodic image of
     cell 0 belonging to the next copy along. Without that extra layer the
     quad pass cannot close the boundary (it needs all four cells around an
     edge), so every copy came out missing its outer shell of faces and
     neighbours met across a one-quad gap — a visible seam between every pair
     of cells, which is not what a continuous membrane does.
     The extra layer coincides exactly with the neighbour's first layer, so
     the surfaces meet instead of overlapping into a crack. */
  const M = N + 2;
  const fld = new Float32Array(M * M * M);
  const at = (i, j, k) => fld[(i * M + j) * M + k];
  for (let i = 0; i < M; i++)
    for (let j = 0; j < M; j++)
      for (let k = 0; k < M; k++)
        fld[(i * M + j) * M + k] = def.f(i * step, j * step, k * step) - level;

  /* one vertex per sign-changing cell, at the mean of its edge crossings */
  const G = N + 1;                       /* cells 0..N inclusive */
  const cellV = new Int32Array(G * G * G).fill(-1);
  const pos = [], nrm = [], uv = [], zon = [];
  const CORNER = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const EDGE = [[0,1],[0,2],[0,4],[1,3],[1,5],[2,3],[2,6],[3,7],[4,5],[4,6],[5,7],[6,7]];

  for (let i = 0; i < G; i++)
    for (let j = 0; j < G; j++)
      for (let k = 0; k < G; k++) {
        const s = CORNER.map(([a, b, c]) => at(i + a, j + b, k + c));
        let neg = false, posi = false;
        for (const v of s) { if (v < 0) neg = true; else posi = true; }
        if (!(neg && posi)) continue;

        let sx = 0, sy = 0, sz = 0, n = 0;
        for (const [a, b] of EDGE) {
          const va = s[a], vb = s[b];
          if ((va < 0) === (vb < 0)) continue;
          const t = va / (va - vb);                 /* crossing along the edge */
          const A = CORNER[a], B = CORNER[b];
          sx += A[0] + (B[0] - A[0]) * t;
          sy += A[1] + (B[1] - A[1]) * t;
          sz += A[2] + (B[2] - A[2]) * t;
          n++;
        }
        if (!n) continue;

        /* cell-local 0..1 -> world angle -> unit cube centred on the origin */
        const gx = (i + sx / n) * step, gy = (j + sy / n) * step, gz = (k + sz / n) * step;
        cellV[(i * G + j) * G + k] = pos.length / 3;
        pos.push(gx / TAU - 0.5, gy / TAU - 0.5, gz / TAU - 0.5);

        /* The angular fields are built from min/max, so they have plateaus
           where a central difference cancels to exactly zero and the vertex
           would get a (0,0,0) normal — a black facet, and a NaN once
           anything normalises it downstream. Widen the step first, since a
           plateau at one scale usually has a slope at a larger one, and only
           then fall back to the outward direction from the cell centre,
           which for a closed cell is always a reasonable guess. */
        let [nx, ny, nz] = grad(def, gx, gy, gz);
        let L = Math.hypot(nx, ny, nz);
        if (L < 1e-8) {
          const h = 0.08;
          nx = def.f(gx + h, gy, gz) - def.f(gx - h, gy, gz);
          ny = def.f(gx, gy + h, gz) - def.f(gx, gy - h, gz);
          nz = def.f(gx, gy, gz + h) - def.f(gx, gy, gz - h);
          L = Math.hypot(nx, ny, nz);
        }
        if (L < 1e-8) {
          nx = gx - Math.PI; ny = gy - Math.PI; nz = gz - Math.PI;
          L = Math.hypot(nx, ny, nz) || 1;
        }
        nrm.push(nx / L, ny / L, nz / L);

        /* planar UVs on the cell: the print tiles with the lattice, so a
           motif never meets a seam that the surface itself does not have */
        uv.push(gx / TAU, gz / TAU);
        /* zone from how steeply the surface runs through the cell: the flat
           sheets take the body colour, the tight saddle necks take the
           accent, which rims every opening the way the references do */
        zon.push(Math.min(1, Math.abs(nz / L)));
      }

  /* join the four cells around every sign-changing edge into a quad */
  const idx = [];
  const vAt = (i, j, k) =>
    (i < 0 || j < 0 || k < 0 || i >= G || j >= G || k >= G)
      ? -1 : cellV[(i * G + j) * G + k];

  /* runs to N inclusive: the boundary edges are the ones that close the
     surface against the neighbouring copy */
  for (let i = 1; i <= N; i++)
    for (let j = 1; j <= N; j++)
      for (let k = 1; k <= N; k++) {
        const c = at(i, j, k) < 0;
        /* +x edge -> quad in the (y,z) cells behind it, and so on */
        if ((at(i + 1, j, k) < 0) !== c) quad(vAt(i,j-1,k-1), vAt(i,j,k-1), vAt(i,j,k), vAt(i,j-1,k), c);
        if ((at(i, j + 1, k) < 0) !== c) quad(vAt(i-1,j,k-1), vAt(i-1,j,k), vAt(i,j,k), vAt(i,j,k-1), c);
        if ((at(i, j, k + 1) < 0) !== c) quad(vAt(i-1,j-1,k), vAt(i,j-1,k), vAt(i,j,k), vAt(i-1,j,k), c);
      }

  function quad(a, b, c2, d, flip) {
    if (a < 0 || b < 0 || c2 < 0 || d < 0) return;
    if (flip) idx.push(a, b, c2, a, c2, d);
    else      idx.push(a, c2, b, a, d, c2);
  }

  return {
    pos: new Float32Array(pos),
    nrm: new Float32Array(nrm),
    zon: new Float32Array(zon),
    uv:  new Float32Array(uv),
    idx: new Uint32Array(idx)
  };
}
