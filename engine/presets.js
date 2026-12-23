/* ═══════════════════════════════════════════════════════════════════════════
   presets.js — named parameter bundles
   ───────────────────────────────────────────────────────────────────────────
   The panel has 116 controls, so reaching a particular look by hand means
   finding a point in a 116-dimensional space. These bundles are the points
   that were measured to land closest to the Charlie Lakel reference set.

   WHAT ACTUALLY CLOSES THE GAP, measured rather than guessed. Renders were
   scored for fine detail (fraction of pixels with high local contrast),
   saturation, and hue spread, against the 50 references (detail 96.5%,
   saturation 0.365, hue spread 0.700). A default render scores about 15%
   detail, saturation 0.175, hue spread 0.43. Three levers moved it to 77%
   detail at reference saturation; two plausible-sounding ones did nothing.

   WHAT WORKED
   1. COLOUR, the biggest single lever and the one that looks least like
      "density". The heraldic palettes pair a dark body with one accent, so
      an ornament can only ever be two-tone and the references' effect of
      every small element owning its own hue is unreachable. A polychrome
      palette plus a high HUE SPREAD took saturation 0.167 -> 0.309 and hue
      spread 0.43 -> 0.92. Geometry was not touched.
   2. MOTIF TILING. Raising TILES AROUND/ALONG from 1 to 3 nearly tripled
      fine detail (7.5% -> 21.3%) at zero geometry cost, and 1 -> 6 reached
      39%. Tiling is free detail wherever a form is large on screen.
   3. ELEMENT COUNT: high SPOKES, RINGS and SHELLS. This is the expensive
      lever and it is third, not first.

   WHAT DID NOT WORK, and why the presets look the way they do
   -  Lowering ORNAMENT SCALE. An earlier note here claimed density comes
      from "many small elements - a low S0". That was drawn from a run whose
      scale tweak had been silently dropped by a harness bug: S0 sat at its
      default 0.10 throughout the render that scored 77%. The claim was never
      tested, so it is gone. S0 stays near default here.
   -  Raising TUNNEL RADIUS. Every preset in the first draft pushed R0 to
      0.95-1.35, which puts the camera inside the wall. Instead of a dense
      tunnel that reads to a vanishing point, the frame fills with two or
      three enormous drapes and a blown-out centre - frame coverage goes up
      while detail collapses. R0 stays near its 0.62 default.
   -  A large GLOW RADIUS washes the vanishing point out; small values keep
      the receding rings legible.

   Each preset is a partial map. Anything it does not name is reset to the
   control's default first, so a preset always lands on the same image
   whatever was set before it.
   ═════════════════════════════════════════════════════════════════════════ */

export const PRESETS = {

  /* ── the measured best match to the references: detail 77%, saturation
        0.305, hue spread 0.92 against the set's 96.5% / 0.365 / 0.700 ── */
  'ENCRUSTED TUNNEL': {
    R0:'0.62', S0:'0.10', spokes:'26', shells:'3', shellStep:'0.62', rings:'42',
    funnel:'0.22', twist:'0.18', variety:'1',
    depth:'3', branches:'3', orbit:'1.40',
    ribbons:'3', ribTurn:'2.2', ribRadius:'0.26',
    discs:'16', discScale:'0.70', discR:'2.6', discSpread:'1.60',
    pal:'8', hueSpread:'0.75', texMix:'0.95', tileU:'2', tileV:'2',
    fov:'82', rotX:'9', rotY:'13',
    fog:'0.08', glowR:'0.04', vig:'0.22',
    aoStr:'1.05', aoRad:'0.42'
  },

  /* ── tangled straps, the largest family in the reference set.
        Built on the ENCRUSTED spine with bands as an accent, because the
        band tier cannot carry a composition on its own: a few wide straps
        at close radius fill the frame as giant drapes, and pushing them out
        to bandR 2.8 only emptied the image (detail 18.5%, hue spread 0.35).
        Thin straps over a dense tunnel measured best of the three:
        detail 47.6%, saturation 0.310, hue spread 0.716 against the
        reference set's 0.700. ── */
  'WOVEN TANGLE': {
    R0:'0.62', S0:'0.10', spokes:'22', shells:'3', shellStep:'0.62', rings:'42',
    funnel:'0.22', twist:'0.18', variety:'1',
    depth:'3', branches:'3', orbit:'1.40',
    bands:'5', bandR:'1.60', bandP:'3', bandQ:'4', bandTube:'0.35',
    bandWidth:'0.10', bandThick:'0.03', bandStep:'3',
    ribbons:'3', ribTurn:'2.6', ribRadius:'0.26',
    discs:'16', discScale:'0.70', discR:'2.6', discSpread:'1.60',
    pal:'8', hueSpread:'0.75', texMix:'0.95', tileU:'2', tileV:'2',
    fov:'82', rotX:'11', rotY:'17',
    fog:'0.08', glowR:'0.04', vig:'0.22',
    aoStr:'1.05', aoRad:'0.45'
  },

  /* ── the packed field of discs and sunbursts behind everything. Field
        radius stays inside the camera, or the plates swallow the frame. ── */
  'MEDALLION FIELD': {
    R0:'0.66', S0:'0.10', spokes:'18', shells:'2', rings:'42',
    funnel:'0.40', depth:'2', branches:'2', orbit:'1.30',
    discs:'22', discScale:'0.55', discR:'2.4', discSpread:'1.70', discForm:'1',
    ribbons:'2', ribRadius:'0.24',
    pal:'9', hueSpread:'0.72', texMix:'1', tileU:'3', tileV:'3',
    fov:'88', rotX:'7', rotY:'11',
    fog:'0.06', glowR:'0.05', vig:'0.20',
    aoStr:'0.95', aoRad:'0.40'
  },

  /* ── flattened toward the picture plane: the scroll/spiral family ── */
  'FLAT SPIRAL': {
    R0:'0.68', S0:'0.095', spokes:'30', shells:'3', rings:'44',
    funnel:'0.70', twist:'0.42',
    depth:'3', branches:'3', orbit:'1.25',
    ribbons:'4', ribTurn:'3.0', ribRadius:'0.24',
    discs:'18', discScale:'0.60', discR:'2.5', discSpread:'1.70',
    pal:'11', hueSpread:'0.68', texMix:'0.95', tileU:'2', tileV:'2',
    fov:'86', rotX:'4', rotY:'6',
    fog:'0.05', glowR:'0.04', vig:'0.20',
    aoStr:'1.0', aoRad:'0.40'
  },

  /* ── crystalline: the angular forms and the cage ── */
  'CRYSTAL CAGE': {
    R0:'0.72', S0:'0.10', spokes:'24', shells:'3', rings:'38', mset:'1',
    funnel:'0.26', depth:'3', branches:'3', orbit:'1.35',
    cageType:'4', cageR:'1.6', cageStep:'4', cageVertScale:'0.8',
    cageStrutR:'0.28', cageTwist:'0.28',
    ribSides:'6', ribSteps:'5', ribbons:'4', ribRadius:'0.26',
    discs:'14', discScale:'0.55', discR:'2.4', discSpread:'1.60', discForm:'2',
    pal:'12', hueSpread:'0.62', texMix:'0.85', tileU:'2', tileV:'2',
    fov:'86', rotX:'10', rotY:'15',
    fog:'0.07', glowR:'0.05', vig:'0.22',
    aoStr:'1.1', aoRad:'0.40'
  },

  /* ── writhing tubes: the serpentine family ── */
  'SNAKE NEST': {
    R0:'0.66', S0:'0.10', spokes:'20', shells:'2', rings:'40',
    funnel:'0.20', depth:'2', branches:'2', orbit:'1.45',
    ribbons:'10', ribTurn:'3.2', ribRadius:'0.34',
    ribHarm:'3', ribBeads:'3', ribCross:'5', ribCrossR:'0.72', ribCrossTurn:'1.6',
    bands:'3', bandR:'0.80', bandWidth:'0.14', bandStep:'4',
    discs:'14', discScale:'0.60', discR:'2.4', discSpread:'1.60',
    pal:'10', hueSpread:'0.70', texMix:'0.95', tileU:'2', tileV:'2',
    fov:'86', rotX:'12', rotY:'18',
    fog:'0.08', glowR:'0.05', vig:'0.22',
    aoStr:'1.05', aoRad:'0.45'
  },

  /* ── everything at once; the heaviest preset, expect a low frame rate ── */
  'GILDED SWARM': {
    R0:'0.70', S0:'0.095', spokes:'40', shells:'4', shellStep:'0.66', rings:'44',
    funnel:'0.30', twist:'0.24',
    depth:'3', branches:'3', orbit:'1.28',
    ribbons:'5', ribTurn:'2.4', ribRadius:'0.26',
    bands:'5', bandR:'0.82', bandWidth:'0.13', bandThick:'0.03', bandStep:'3',
    discs:'20', discScale:'0.55', discR:'2.6', discSpread:'1.70',
    cageType:'4', cageR:'1.8', cageStep:'6', cageVertScale:'0.7', cageStrutR:'0.24',
    pal:'8', hueSpread:'0.80', texMix:'0.97', tileU:'2', tileV:'2',
    fov:'90', rotX:'8', rotY:'12',
    fog:'0.05', glowR:'0.04', vig:'0.20',
    aoStr:'1.1', aoRad:'0.38'
  },

  /* ── the periodic surface alone ────────────────────────────────────────
     Every other tier off. The surface is one membrane filling space, and
     anything else in the frame reads as debris floating inside it — the
     reference artwork has the membrane and the things printed ON it, and
     nothing loose in between.

     ORNAMENT SCALE is pinned to its minimum rather than SPOKES to zero
     because SPOKES has a floor of 3: the wall tier always emits something,
     so the way to silence it is to make what it emits invisible. */
  'GYROID CHAMBER': {
    tpms:'1', tpmsKind:'0', tpmsCell:'2.15', tpmsGrid:'7.5', tpmsDepth:'40',
    tpmsMotif:'-1',
    shell:'0', spokes:'3', S0:'0.01', shells:'1', discs:'0', bands:'0',
    depth:'0', branches:'1', ribbons:'0', cageType:'0', rings:'20',
    texMix:'1', tileU:'1', tileV:'1',
    ink:'0.45', edge:'0.12', flat:'0.80',
    pal:'8', hueSpread:'0.30', zoneSharp:'3.2',
    fov:'82', rotX:'4', rotY:'6', pivot:'0',
    fog:'0.05', glowR:'0.06', vig:'0.10', stars:'0.5'
  },

  /* ── the same chamber, finer and colder ── */
  'DIAMOND LATTICE': {
    tpms:'1', tpmsKind:'2', tpmsCell:'1.40', tpmsGrid:'6', tpmsDepth:'30',
    tpmsMotif:'-1',
    shell:'0', spokes:'3', S0:'0.01', shells:'1', discs:'0', bands:'0',
    depth:'0', branches:'1', ribbons:'0', cageType:'0', rings:'20',
    texMix:'1', tileU:'1', tileV:'1',
    ink:'0.55', edge:'0.14', flat:'0.88',
    pal:'10', hueSpread:'0.22', zoneSharp:'3.6',
    fov:'86', rotX:'6', rotY:'10', pivot:'0',
    fog:'0.06', glowR:'0.05', vig:'0.12', stars:'0.6'
  },

  /* ── domes and finials, cool and quiet ── */
  'PEARL NAVE': {
    fov:'48', rotX:'2', rotY:'3', fog:'0.05', glowR:'0.05', vig:'0.2', aoStr:'0.95', aoRad:'0.42', texMix:'1', key:'1.3', amb:'0.36', fill:'0.6', mset:'3', spokes:'8', shells:'1', rings:'34', S0:'0.15', R0:'0.66', funnel:'0.1', twist:'0.14', depth:'2', branches:'3', orbit:'1.35', ribbons:'0', ribCross:'0', pal:'1', hueSpread:'0.08'
  },

  /* ── blooms, twisted hard ── */
  'CORAL THROAT': {
    fov:'48', rotX:'2', rotY:'3', fog:'0.05', glowR:'0.05', vig:'0.2', aoStr:'0.95', aoRad:'0.42', texMix:'1', key:'1.3', amb:'0.36', fill:'0.6', mset:'7', spokes:'9', shells:'1', rings:'40', S0:'0.14', funnel:'0.3', twist:'0.62', depth:'2', branches:'3', orbit:'1.3', ribbons:'3', ribRadius:'0.16', ribTurn:'3', pal:'2', hueSpread:'0.12'
  },

  /* ── towers and vessels in dark brass ── */
  'BRASS ORGAN': {
    fov:'56', rotX:'2', rotY:'3', fog:'0.05', glowR:'0.05', vig:'0.2', aoStr:'0.95', aoRad:'0.42', texMix:'1', key:'1.3', amb:'0.36', fill:'0.6', mset:'5', spokes:'6', shells:'1', rings:'30', S0:'0.2', R0:'0.7', funnel:'0.08', twist:'0.05', depth:'1', branches:'4', orbit:'1.5', ribbons:'6', ribSides:'6', ribSteps:'3', ribRadius:'0.16', ribTurn:'0.6', pal:'5', hueSpread:'0.04', goldBias:'0.25', spec:'0.8', shine:'40'
  },

  /* ── gears and machined parts, crisp checkers ── */
  'CLOCKWORK': {
    fov:'48', rotX:'2', rotY:'3', fog:'0.05', glowR:'0.05', vig:'0.2', aoStr:'0.95', aoRad:'0.42', texMix:'1', key:'1.3', amb:'0.36', fill:'0.6', mset:'16', spokes:'7', shells:'1', rings:'32', S0:'0.17', funnel:'0.16', twist:'0.45', depth:'2', branches:'2', orbit:'1.5', ribbons:'2', ribSides:'4', ribSteps:'6', ribRadius:'0.2', pal:'3', hueSpread:'0.1', bandType:'4', bandDepth:'0.55', bandFreq:'4'
  },

  /* ── rosettes and stars, almost flat to the view ── */
  'STAR CARPET': {
    fov:'52', rotX:'0', rotY:'0', fog:'0.05', glowR:'0.05', vig:'0.2', aoStr:'0.95', aoRad:'0.42', texMix:'1', key:'1.3', amb:'0.36', fill:'0.6', mset:'6', spokes:'12', shells:'2', shellStep:'0.7', rings:'40', S0:'0.13', funnel:'0.8', twist:'0.26', depth:'1', branches:'5', orbit:'1.4', ribbons:'0', ribCross:'0', pal:'9', hueSpread:'0.5'
  },

  /* ── broad printed sheets at every depth ── */
  'PAPER THEATER': {
    fov:'48', rotX:'2', rotY:'3', fog:'0.05', glowR:'0.05', vig:'0.2', aoStr:'0.95', aoRad:'0.42', texMix:'1', key:'1.3', amb:'0.36', fill:'0.6', mset:'20', spokes:'5', shells:'1', rings:'28', S0:'0.26', R0:'0.75', funnel:'0.1', twist:'0.36', depth:'1', branches:'2', orbit:'1.5', ribbons:'0', ribCross:'0', pal:'12', hueSpread:'0.45', ink:'0.45', flat:'0.7', edge:'0.15'
  },

  /* ── one polyhedron after another, with beads ── */
  'JEWEL CAGE': {
    fov:'62', rotX:'2', rotY:'3', fog:'0.05', glowR:'0.05', vig:'0.2', aoStr:'0.95', aoRad:'0.42', texMix:'1', key:'1.3', amb:'0.36', fill:'0.6', mset:'9', spokes:'6', shells:'1', rings:'30', S0:'0.12', funnel:'0.14', depth:'1', branches:'3', orbit:'1.4', cageType:'7', cageR:'1.35', cageStep:'2', cageTwist:'0.35', cageStrutR:'0.3', cageVertScale:'0.9', ribbons:'0', ribCross:'0', pal:'7', hueSpread:'0.12', spec:'0.6', shine:'50'
  },

  /* ── little but ribbons, crossing ── */
  'RIBBON STORM': {
    fov:'56', rotX:'2', rotY:'3', fog:'0.05', glowR:'0.05', vig:'0.2', aoStr:'0.95', aoRad:'0.42', texMix:'1', key:'1.3', amb:'0.36', fill:'0.6', mset:'4', spokes:'3', shells:'1', rings:'32', S0:'0.06', depth:'1', branches:'2', orbit:'1.5', ribbons:'11', ribCross:'9', ribTurn:'1.9', ribCrossTurn:'1.3', ribRadius:'0.62', ribWobble:'0.3', ribHarm:'3', ribBeads:'0', ribCrossR:'0.8', pal:'11', hueSpread:'0.75'
  },

  /* ── petals of drapery round a bright core ── */
  'MALACHITE WELL': {
    fov:'48', rotX:'2', rotY:'3', fog:'0.05', glowR:'0.05', vig:'0.2', aoStr:'0.95', aoRad:'0.42', texMix:'1', key:'1.3', amb:'0.36', fill:'0.6', mset:'19', spokes:'7', shells:'1', rings:'36', S0:'0.22', R0:'0.7', funnel:'0.34', twist:'0.5', depth:'1', branches:'3', orbit:'1.3', ribbons:'2', ribRadius:'0.14', ribTurn:'2', pal:'6', hueSpread:'0.06', ink:'0.25'
  },

  /* ── crystals only, hard and shiny ── */
  'GLASS SHARDS': {
    fov:'54', rotX:'2', rotY:'3', fog:'0.05', glowR:'0.05', vig:'0.2', aoStr:'0.95', aoRad:'0.42', texMix:'1', key:'1.3', amb:'0.36', fill:'0.6', mset:'15', spokes:'9', shells:'1', rings:'34', S0:'0.18', funnel:'0.2', twist:'0.3', depth:'2', branches:'3', orbit:'1.3', tilt:'1', ribbons:'0', ribCross:'0', pal:'4', hueSpread:'0.2', spec:'1.4', shine:'70'
  },

  /* ── the Schwarz P surface: rooms opening into rooms ── */
  'CATHEDRAL OF ROOMS': {
    tpms:'1', shell:'0', spokes:'3', S0:'0.01', shells:'1', discs:'0', bands:'0',
    depth:'0', branches:'1', ribbons:'0', ribCross:'0', cageType:'0', rings:'20',
    texMix:'1', pivot:'0',
    tpmsKind:'1', tpmsCell:'1.7', tpmsMotif:'6', tpmsGrid:'6.5', tpmsDepth:'34', fov:'84', rotX:'6', rotY:'9', fog:'0.06', glowR:'0.06', vig:'0.15', stars:'0.5', ink:'0.4', edge:'0.12', flat:'0.7', pal:'9', hueSpread:'0.3', tileU:'2', tileV:'2'
  },

  /* ── the Neovius surface ── */
  'NEOVIUS HALL': {
    tpms:'1', shell:'0', spokes:'3', S0:'0.01', shells:'1', discs:'0', bands:'0',
    depth:'0', branches:'1', ribbons:'0', ribCross:'0', cageType:'0', rings:'20',
    texMix:'1', pivot:'0',
    tpmsKind:'3', tpmsCell:'2.6', tpmsMotif:'17', tpmsGrid:'6.5', tpmsDepth:'34', fov:'84', rotX:'6', rotY:'9', fog:'0.06', glowR:'0.06', vig:'0.15', stars:'0.5', ink:'0.35', edge:'0.2', flat:'0.6', pal:'12', hueSpread:'0.25', zoneSharp:'3'
  },

  /* ── cells that fill space with the least wall ── */
  'KELVIN FOAM': {
    tpms:'1', shell:'0', spokes:'3', S0:'0.01', shells:'1', discs:'0', bands:'0',
    depth:'0', branches:'1', ribbons:'0', ribCross:'0', cageType:'0', rings:'20',
    texMix:'1', pivot:'0',
    tpmsKind:'12', tpmsCell:'2.2', tpmsShift:'0.35', tpmsShiftY:'0.3', tpmsMotif:'18', tpmsGrid:'6.5', tpmsDepth:'34', fov:'84', rotX:'6', rotY:'9', fog:'0.06', glowR:'0.06', vig:'0.15', stars:'0.5', ink:'0.5', edge:'0.25', flat:'0.55', pal:'11', hueSpread:'0.4'
  },

  /* ── square bars crossing in every direction ── */
  'SCAFFOLD': {
    tpms:'1', shell:'0', spokes:'3', S0:'0.01', shells:'1', discs:'0', bands:'0',
    depth:'0', branches:'1', ribbons:'0', ribCross:'0', cageType:'0', rings:'20',
    texMix:'1', pivot:'0',
    tpmsKind:'11', tpmsCell:'2.0', tpmsMotif:'16', tpmsGrid:'6.5', tpmsDepth:'34', fov:'84', rotX:'12', rotY:'20', fog:'0.06', glowR:'0.06', vig:'0.15', stars:'0.5', ink:'0.4', edge:'0.2', flat:'0.55', pal:'8', hueSpread:'0.4'
  },

  /* ── the gyroid cut with flat faces ── */
  'FACETED MAZE': {
    tpms:'1', shell:'0', spokes:'3', S0:'0.01', shells:'1', discs:'0', bands:'0',
    depth:'0', branches:'1', ribbons:'0', ribCross:'0', cageType:'0', rings:'20',
    texMix:'1', pivot:'0',
    tpmsKind:'13', tpmsCell:'2.2', tpmsMotif:'22', tpmsGrid:'6.5', tpmsDepth:'34', fov:'84', rotX:'6', rotY:'9', fog:'0.06', glowR:'0.06', vig:'0.15', stars:'0.5', ink:'0.45', edge:'0.15', flat:'0.65', pal:'10', hueSpread:'0.35'
  },

  /* ── the lidinoid, close and busy ── */
  'LIDINOID REEF': {
    tpms:'1', shell:'0', spokes:'3', S0:'0.01', shells:'1', discs:'0', bands:'0',
    depth:'0', branches:'1', ribbons:'0', ribCross:'0', cageType:'0', rings:'20',
    texMix:'1', pivot:'0',
    tpmsKind:'14', tpmsCell:'3.0', tpmsMotif:'27', tpmsGrid:'6.5', tpmsDepth:'34', fov:'84', rotX:'6', rotY:'9', fog:'0.06', glowR:'0.06', vig:'0.15', stars:'0.5', ink:'0.35', edge:'0.15', flat:'0.65', pal:'2', hueSpread:'0.4'
  },

  /* ── two gyroids that never touch ── */
  'TWIN CHANNELS': {
    tpms:'1', shell:'0', spokes:'3', S0:'0.01', shells:'1', discs:'0', bands:'0',
    depth:'0', branches:'1', ribbons:'0', ribCross:'0', cageType:'0', rings:'20',
    texMix:'1', pivot:'0',
    tpmsKind:'8', tpmsCell:'1.5', tpmsShift:'0.05', tpmsShiftY:'0.2', tpmsMotif:'20', tpmsGrid:'6.5', tpmsDepth:'34', fov:'84', rotX:'6', rotY:'9', fog:'0.06', glowR:'0.06', vig:'0.15', stars:'0.5', ink:'0.4', edge:'0.2', flat:'0.6', pal:'1', hueSpread:'0.45', tileU:'2', tileV:'2'
  },

  /* ── the original two-tone look, kept so it is one click away ── */
  'DEEP VORTEX': {
    R0:'0.62', S0:'0.10', spokes:'7', shells:'1', rings:'30',
    funnel:'0.12', depth:'3', branches:'2', orbit:'1.55',
    ribbons:'2', pal:'0', hueSpread:'0.05',
    fov:'62', rotX:'0', rotY:'0',
    fog:'0.22', glowR:'0.10', texMix:'0.92'
  }
};

export const PRESET_NAMES = Object.keys(PRESETS);
