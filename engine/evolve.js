/* Changed copies of a look (Evolve, More like this) and brand-new ones (Surprise me). A look is a map of the panel's
   controls, id → text, without the viewer's, the exports' and the editors' own settings.
   MIT License, Copyright (c) 2026 Brad Stefanov (snicker02) */
import { PRESETS } from './presets.js?v=2.12.0';
import { any, nudge } from '../ui/onpicture.js?v=2.12.0';

export const CAM = ['rotX', 'rotY', 'rotZ', 'camX', 'camY', 'camZ', 'fov', 'pivot', 'pos'];
/* not part of a look: names of settings that belong to the viewer, the exports or an editor */
export const NOT_LOOK = /^(theme|confirmStruct|preset|res|msaa|aoSamp|aoBlur|tpmsRes|save\w+|vid\w+|place\w+|c[pr][xyz]|csc|copySel|prop[A-Z]\w+|p[pr][xyz]|psc)$/;

export const nameOf = (k) => k.toLowerCase().replace(/(^|[ -])\w/g, (c) => c.toUpperCase());
export function lookGroups() {
  const g = { 'Tunnels': [], 'Straps, tubes and cages': [], 'Surfaces': [] };
  for (const [k, p] of Object.entries(PRESETS)) g[p.tpms === '1' ? 'Surfaces' : +p.bands || +p.cageType || +p.ribbons > 6 ? 'Straps, tubes and cages' : 'Tunnels'].push({ key: k, name: nameOf(k) });
  return Object.entries(g);
}
/* [id, lowest, highest, step] a change may take a control to: narrower than its slider, where pictures stay good */
const SHAPE = [['twist', -0.7, 0.7, 0.01], ['funnel', 0.05, 0.7, 0.01], ['orbit', 1, 2, 0.01], ['contraction', 0.42, 0.68, 0.01], ['branchTilt', 0.2, 1.5, 0.01], ['levelSpin', 0, 3, 0.01],
  ['spinSpread', 0, 1, 0.01], ['tilt', 0, 1, 0.01], ['selfSim', 0, 1, 0.01], ['variety', 0.3, 1, 0.01], ['brick', 0, 1, 0.01], ['S0', 0.07, 0.16, 0.005], ['q', 0.82, 0.9, 0.005]];
const TONE = [['hueSpread', 0.05, 0.9, 0.005], ['goldBias', -0.4, 0.4, 0.01], ['zoneSharp', 1.5, 5, 0.1], ['texMix', 0.7, 1, 0.01], ['key', 0.6, 1.5, 0.02], ['fill', 0.25, 0.7, 0.01], ['rimI', 0.1, 1, 0.02], ['glowI', 0.2, 1, 0.02]];
const PART = {   /* only while that part is on */
  ribbons: [['ribTurn', -3.5, 3.5, 0.02], ['ribRadius', 0.16, 0.5, 0.01], ['ribWobble', 0, 0.35, 0.005], ['ribCrossR', 0.6, 1.4, 0.01], ['ribCrossTurn', 0.4, 2.4, 0.01]],
  bands: [['bandR', 0.8, 2.2, 0.05], ['bandTube', 0.15, 0.7, 0.01], ['bandWidth', 0.06, 0.3, 0.01]],
  discs: [['discR', 1.8, 3.4, 0.05], ['discSpread', 0.8, 2, 0.05], ['discScale', 0.4, 0.95, 0.05]],
  cageType: [['cageR', 1, 2.4, 0.05], ['cageTwist', -0.8, 0.8, 0.01], ['cageStrutR', 0.15, 0.5, 0.01], ['cageVertScale', 0.5, 1.3, 0.05]],
  tpms: [['tpmsShift', 0, 1, 0.01], ['tpmsShiftY', 0, 1, 0.01], ['tpmsShiftZ', 0, 1, 0.01], ['tpmsStretch', 0.7, 1.6, 0.05], ['ink', 0.1, 0.8, 0.01], ['edge', 0, 0.35, 0.01], ['flat', 0.45, 0.95, 0.01]]
};
/** s: how far, 0.1 to 1. The view stays, and so does the number of solids, near enough. */
export function breedLook(l, s, size) {
  const o = { ...l }, num = (k) => parseFloat(l[k]), put = (k, v) => { o[k] = String(v); }, may = (p) => Math.random() < p, wide = l.tpms === '1' && num('S0') < 0.03;   /* wide: the surface alone, no solids to change */
  const go = (list, p, r) => { for (const [k, lo, hi, st] of list) if (may(p)) put(k, nudge(num(k), Math.min(lo, num(k)), Math.max(hi, num(k)), st, r)); };
  const near = (k, d, lo, hi) => put(k, Math.max(Math.min(lo, num(k)), Math.min(Math.max(hi, num(k)), num(k) + (may(0.5) ? d : -d))));
  go(TONE, 0.3 + 0.3 * s, 0.45 * s);
  if (l.pal !== 'iris' && may(0.25 + 0.45 * s)) put('pal', Math.floor(Math.random() * size.pal));
  if (l.tpms === '1') {
    go(PART.tpms, 0.35 + 0.3 * s, 0.6 * s);
    if (may(0.2 + 0.4 * s)) put('tpmsKind', Math.floor(Math.random() * size.tpms));
    if (may(0.35 + 0.3 * s)) put('tpmsMotif', Math.floor(Math.random() * size.motif));
    if (may(0.3 * s)) put('tpmsCell', nudge(num('tpmsCell'), Math.max(1.2, num('tpmsCell') - 0.5), num('tpmsCell') + 0.7, 0.05, 0.6 * s));
    if (may(0.3)) { const t = 1 + Math.floor(Math.random() * 2); put('tileU', t); put('tileV', t); }
  }
  if (!wide) {
    go(SHAPE, 0.35 + 0.3 * s, 0.35 * s);
    for (const k of ['ribbons', 'bands', 'discs', 'cageType']) if (num(k) > 0) go(PART[k], 0.3 + 0.4 * s, 0.4 * s);
    if (may(0.3 + 0.4 * s)) put('seed', 1 + Math.floor(Math.random() * 999));
    if (may(0.2 + 0.35 * s)) put('mset', Math.floor(Math.random() * size.mset));
    if (may(0.4)) near('spokes', Math.max(1, Math.round(num('spokes') * 0.15 * s)), 5, 30);
    if (num('ribbons') > 0 && may(0.3 * s)) { near('ribbons', 1, 1, 9); put('ribSides', any([0, 0, 3, 4, 6])); }
    if (num('bands') > 0 && may(0.4 * s)) { put('bandP', 2 + Math.floor(Math.random() * 4)); put('bandQ', 2 + Math.floor(Math.random() * 5)); }
    if (num('discs') > 0 && may(0.3 * s)) put('discForm', Math.floor(Math.random() * 3));
    if (num('cageType') > 0 && may(0.35 * s)) put('cageType', 1 + Math.floor(Math.random() * 8));
    if (may(0.2 * s)) { const t = 1 + Math.floor(Math.random() * 3); put('tileU', t); put('tileV', t); }
    if (may(0.25 * s)) { put('bandType', Math.floor(Math.random() * 5)); put('bandDepth', +(Math.random() * 0.7).toFixed(2)); }
  }
  return o;
}
/** base: every control of a look at its usual setting */
export function surpriseLook(base, size) {
  const l = { ...base, ...PRESETS[any(Object.keys(PRESETS))] }; l.pal = String(Math.floor(Math.random() * size.pal)); if (l.tpms === '1') l.tpmsKind = String(Math.floor(Math.random() * size.tpms));
  return breedLook(breedLook(l, 0.9, size), 0.7, size);
}
