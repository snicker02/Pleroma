/* ═══════════════════════════════════════════════════════════════════════════
   palette.js — material palettes
   ───────────────────────────────────────────────────────────────────────────
   Each palette supplies six colours. body/accent are the two ornament
   materials mixed by the per-vertex zone value; void/mid light the background;
   glow is the colour of the light at the vanishing point.

   TWO FAMILIES, and the difference matters for density:

   The HERALDIC palettes (the first eight) pair a dark, desaturated body with
   a single metallic accent. They read as one material catching light — but
   measured against the Charlie Lakel references they are the reason renders
   came out two-tone: references average saturation 0.365, these produce
   0.167-0.278. A dark body dominates the screen area, so the accent cannot
   lift the mean however bright it is.

   The POLYCHROME palettes below were added to close that gap. Their bodies
   are saturated mid-tones rather than near-black, and body/accent/rim sit far
   apart on the wheel, so a single ornament already carries three hues and
   HUE SPREAD rotates each instance to a different one. Raising HUE SPREAD on
   a heraldic palette only rotates a dark pair and changes little; on these it
   is what gives the reference look of every small element owning its own
   colour. Keep the void dark either way — the references read as dense
   because bright elements are separated by dark gaps, not because the gaps
   are filled.
   ═════════════════════════════════════════════════════════════════════════ */

export const PALETTES = [
  { name:'GOLD / NAVY / IVORY', void:'#070d22', mid:'#152a5e', body:'#1b2f63',
    accent:'#d3a233', glow:'#ffe6a8', rim:'#6f9ad6' },
  { name:'LAPIS & PEARL',       void:'#04122c', mid:'#0f3a74', body:'#123f82',
    accent:'#e3eaf6', glow:'#cfe4ff', rim:'#7fb2ec' },
  { name:'CORAL REEF',          void:'#200712', mid:'#6a1f30', body:'#8a2d3c',
    accent:'#f0a24a', glow:'#ffd9a6', rim:'#f07a5a' },
  { name:'VERDIGRIS',           void:'#041a17', mid:'#0f423c', body:'#17524a',
    accent:'#cdae3c', glow:'#dff3dc', rim:'#5fc2a4' },
  { name:'ROSE QUARTZ',         void:'#200d1e', mid:'#5d2a4b', body:'#75355c',
    accent:'#edc87a', glow:'#ffe3ef', rim:'#d98fb6' },
  { name:'OBSIDIAN & BRASS',    void:'#060608', mid:'#1b1b1f', body:'#232329',
    accent:'#bd8a37', glow:'#ffd9a0', rim:'#8e7a5c' },
  { name:'MALACHITE & BONE',    void:'#05140f', mid:'#123a2b', body:'#174733',
    accent:'#e8e0cc', glow:'#f2ffe8', rim:'#6fcf9f' },
  { name:'IMPERIAL VIOLET',     void:'#120725', mid:'#331a5e', body:'#3a2070',
    accent:'#e0b64a', glow:'#f0dcff', rim:'#9a74e0' },

  /* ── polychrome: saturated bodies, hues far apart. Pair with HUE SPREAD. ── */
  { name:'PRISM (polychrome)',  void:'#07061a', mid:'#1b3f8a', body:'#0f8f96',
    accent:'#ff7a1a', glow:'#ffe066', rim:'#e0407f' },
  { name:'FIESTA (polychrome)', void:'#1a0414', mid:'#7a1348', body:'#c42a6b',
    accent:'#ffc21a', glow:'#fff0a0', rim:'#2fb8c4' },
  { name:'PEACOCK (polychrome)',void:'#03121c', mid:'#0b5566', body:'#0d9ba8',
    accent:'#f2b63c', glow:'#c8ffe8', rim:'#9b4fd8' },
  { name:'SPECTRUM (polychrome)',void:'#0a0618', mid:'#3a1f7a', body:'#6a3fd0',
    accent:'#a8e02a', glow:'#ffd6f0', rim:'#ff6a3d' },
  { name:'BAZAAR (polychrome)', void:'#140a04', mid:'#8a3a10', body:'#d4621a',
    accent:'#1fb5a8', glow:'#ffe2b0', rim:'#d82f6b' }
];

/** The six colours the ornament atlas paints with, in tile order. */
export function palArray(p) {
  return [p.void, p.mid, p.accent, p.glow, p.rim, p.body];
}

export function hex2rgb(h) {
  return [parseInt(h.slice(1,3),16)/255,
          parseInt(h.slice(3,5),16)/255,
          parseInt(h.slice(5,7),16)/255];
}
