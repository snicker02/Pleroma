# Pleroma

A solid-geometry ornament engine. Thousands of procedurally generated 3D forms
are instanced into a self-similar tunnel and rendered as real, z-buffered,
lit solids — producing dense recursive ornamental scenes that recede into a
light source.

WebGL2. No dependencies. No build step.

---

## The name

*Pleroma* (Greek πλήρωμα, "fullness") is the term Gnostic cosmology uses for
the totality of the divine — the realm of light, as against the *kenoma*, the
emptiness outside it. The Pleroma is not a single thing but a structured one:
it is filled by aeons that emanate from one source in ordered pairs and
levels, each a diminished reflection of the one before, the whole receding
away from its origin without ever becoming something other than itself.

Which is a fair description of what the engine does. A single form recurs at
every scale down a tunnel that contracts geometrically into a light source,
every ring a scaled copy of the last, filled until there is no gap left —
and surrounded by a void colour the shader literally calls `uVoid`.

The reference imagery that started this project has the same quality:
ornament packed to the edges, detail inside detail, everything organised
around a single point of light. Those images are works by **Charlie Lakel**,
and the look this engine reaches for is inspired by them.

---

## Simple, My setup and Full

Three buttons in the top bar decide how much you see. They only hide and show things; your picture stays as it is.

- **Simple** (opens first): **Looks** (all 27 as pictures), **More like this** (eight variations to pick from), **Evolve** (a small change) and **Surprise me**, plus **Pause**, with **Reset view** once you've moved. Save, Undo / Redo, Theme, Shelf, Fullscreen and Help are above it.
- **My setup**: your own list. It starts as a copy of Simple; **Add or remove** ticks what you want to see.
- **Full**: everything. Presets also has **Looks as pictures** and the **Mutation grid** (3 × 3 or 4 × 4, with a strength).

## Running it

Pleroma is split into ES modules, so it needs to be served over HTTP —
opening `index.html` straight off disk will fail on CORS.

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Or push to GitHub Pages, where it just works.

---

## The idea

The look this engine targets — recursive ornamental tunnels, nested detail at
several scales, everything receding into a glow — comes from nine mechanisms.

1. **A procedural form library.** Every ornament is a lathe: a 2D profile
   revolved around an axis, with optional angular lobing. One generator yields
   domes, beads, finials, torii, rosettes, gears, starbursts and spires —
   fifty-two wall forms, built at load.

   Seven of them are POLYHEDRA, from the same generator. `flat: true`
   un-indexes the mesh and gives every triangle its own facet normal; with a
   low segment count and a `raw` (un-smoothed) profile that turns the lathe
   into a cube, gem, obelisk, ziggurat or hex nut. The geometry of a
   4-segment lathe is already a box — only the averaged normals were making
   it read as a soft barrel. They are also the cheapest forms in the set: a
   cube is 40 triangles against a dome's ~400.

2. **An ornament print.** The richness in the reference imagery lives on the
   SURFACES, not in the object count: every form is printed with flat ornament
   — mandalas, dot rings, eyes, scales, filigree. `atlas.js` draws 16 seamless
   tiles at load (each motif stamped nine times and clipped, so it wraps) and
   they are UV-mapped onto the solids.

   One array layer per motif, not a 4x4 sheet: a single atlas cannot be
   mipmapped, because at coarse levels the cells bleed together and a form
   small on screen samples the average of all sixteen tiles.

   Thirty-two motifs. The first sixteen are centred medallions; the second
   sixteen lean to ALL-OVER fields — chevron, honeycomb, harlequin, meander,
   seigaiha — because a tile that is a badge in the middle of a square reads
   as a grid of badges once repeated, while a field reads as fabric or inlay.
   The all-over tiles are not nine-stamped: they are drawn on a lattice whose
   period divides the cell exactly, so they are seamless by construction.

   Anisotropic filtering is requested where available. The tunnel wall is
   almost entirely grazing-angle surface, which is exactly where trilinear
   mips collapse — the hardware picks a mip for the short axis of the
   footprint and blurs the long one away. Without it the print goes soft over
   most of the frame.

   Keep `TILES AROUND`/`ALONG` at 1 unless forms are large on screen. Repeating
   a motif across a small form puts each copy on a few pixels, the mip chain
   averages it to the tile's ground colour, and it turns to mud.

3. **A branch IFS at every wall position.** Each wall position is the root of
   a contraction IFS. Every node spawns `branches` children through the *same*
   rotate-tilt-offset-shrink map, so the depth-3 cloud is a scaled copy of the
   depth-2 cloud.

   `SELF-SIMILARITY` is what makes that read as fractal rather than as a heap
   of assorted objects: a child inherits its parent's FORM and ornament tile,
   so the same shape recurs at every scale. Give every node an independent
   random mesh and the recursion is still mathematically present and
   completely invisible — which is the mistake an earlier version made.

   Two things have to be true for the cascade to be seen at all:

   - **It must be big enough.** `contraction^depth` sets the smallest node.
     0.58 at depth 3 gives 1.00 / 0.58 / 0.34 / 0.20; push contraction down
     and the deep levels land on a few pixels and disappear.
   - **It must have gaps.** A fractal reads through its holes. `ORBIT` well
     above 1 separates children from the parent so the branching is legible;
     near 1 they merge into an undifferentiated crust.

   Node count per wall position is `(b^(d+1) - 1)/(b - 1)` — watch the solids
   counter, it climbs fast.

4. **A ribbon tier.** Each ribbon is ONE continuous swept surface, not a
   chain of cylinders. Mesh 16 is a parametric grid carrying
   `(cos(theta), t, sin(theta))`; the vertex shader maps `t` onto the ring
   coordinate and evaluates the helix there, so every vertex sits exactly on
   the curve and the tube bends smoothly — no joints, no caps.

   The cross-section frame is the radial direction projected off the tangent.
   That never flips along a helix; a Frenet frame would spin at inflections
   and twist the tube.

   Samples run uniformly in **screen-space arc**, not uniformly in `e`. On-screen
   radius goes as `q^e`, so equal steps in `e` give long visible facets on the
   near tube and sub-pixel ones deep in the tunnel. Inverting the cumulative
   arc gives `q^e = A + t(B - A)`, which spends every vertex where it shows —
   measured arc-per-sample is even to four decimal places.

   `RIBBON SHAPE` swaps the round cross-section for a prism bar with 3, 4, 6
   or 8 flat faces. Each facet carries its own pair of corner vertices with
   that facet's normal — sharing a corner ring between neighbouring faces
   would smooth-shade them straight back into a lumpy tube. `aNrm` carries
   the cross-section normal, which for the round tube equals the corner
   direction, so one shader path serves both.

   `HARD ANGLES` bends the path instead of the section. The helix becomes a
   polygon: every template sample snaps onto a corner of a lattice uniform in
   `e`, and the frame comes from the FORWARD chord rather than the analytic
   tangent, so both ends of a segment share one frame and each run is a
   dead-straight bar meeting the next at a hard mitre.

   Two details that look optional and are not. Samples SNAP to corners rather
   than interpolating between them: any sample landing mid-chord chamfers the
   corner it straddles, and the hard angle rounds straight back off. Surplus
   samples collapse into degenerate quads that draw nothing. And the corner
   count is a whole number PER RING, like the wobble harmonic and the bead
   lattice, because one ring of phase slide must map the corner set onto
   itself. The prism templates carry enough samples for the worst case
   (44 rings + 3) x 16 corners; `checkCornerBudget` warns rather than quietly
   dropping corners if that is ever exceeded.

   There are two families. The main set all wind the same way at the same
   radius, which makes them parallel helices that can never meet however many
   you add. `CROSSING RIBBONS` is a counter-wound set: at the same radius the
   two families genuinely intersect rather than merely appearing to.
   `CROSS RADIUS` offsets them to weave past instead, and `CROSS TURN RATIO`
   sets how steeply they cut across.

   Wobble runs on integer harmonics and beads on an integer-per-ring lattice,
   both so each sub-tier's period divides one ring.

5. **Copies.** A copy is the WHOLE structure again — every ring, ribbon and
   fractal cluster — rigidly placed with its own offset, turn and scale.

   The structure is solved in its own LOCAL frame first and the finished
   point is placed into the world at the end of the vertex shader:

   ```glsl
   world = uModelR * (world * uModelS) + uModelT;
   nrm   = normalize(uModelR * nrm);
   ```

   Local-first is the whole trick. Every depth-dependent mechanism — the
   fade guards at both ends of the loop, the ring recursion, the depth fog —
   keeps measuring along *its own* tunnel, so a copy turned on its side is
   still internally self-similar rather than fogged by its distance from
   someone else's vanishing point. The key light is transformed by the same
   matrix and passed in as `uLightPos`, so each tunnel is backlit down its
   own axis.

   The instance set is replayed per copy against one shared depth buffer,
   which is what makes intersections real: where two vortexes cross, each
   occludes the other face by face instead of one being painted over the
   top. Uniform scale leaves the normal alone and the rotation is
   orthonormal, so no inverse-transpose is needed.

   The lattice is built once, so a copy costs draw calls and triangles but
   no CPU rebuild and no extra memory. Cost is linear: four copies is four
   times the triangles.

6. **Ambient occlusion.** Thousands of forms overlap and, until this existed,
   nothing darkened where they met — every one of them floated in the same
   evenly lit soup. That was the single biggest reason the output read as CG
   rather than as painted ornament, and no amount of material tuning fixes
   it, because the missing cue is contact, not surface.

   The scene is therefore rendered OFF SCREEN into a G-buffer (HDR colour,
   view-space normal, depth) and SSAO is computed from it: for each pixel the
   view position is rebuilt from the depth buffer, a hemisphere kernel is
   oriented to the surface normal, and each sample is projected back to the
   screen to ask whether real geometry sits in front of it.

   The kernel is rotated per pixel by a hash of the pixel COORDINATE, not of
   anything time-varying. That trades banding for noise, which the blur
   removes — and it keeps every frame identical to the last, which the
   seamless-loop test demands.

   Going offscreen costs the default framebuffer's MSAA, so the G-buffer is
   itself multisampled and resolved with a blit. Dropping to one sample and
   leaning on a post-process AA instead would have cost edge quality on
   exactly what this engine makes: thousands of small, high-contrast
   silhouettes.

7. **A polyhedral cage.** A frame centred on the tunnel AXIS rather than on
   the wall: ornaments at the vertices of a Platonic or Archimedean solid,
   tapered struts along its edges. Nine solids, from the tetrahedron up to a
   3V geodesic sphere.

   Edges are DERIVED, not typed. For a uniform polyhedron the edge set is
   exactly the pairs of vertices at the minimum pairwise distance, so there
   is no connectivity table to mistype — and a mistyped index gives a strut
   to nowhere that is easy to miss. Geodesics are the exception: reprojecting
   a subdivided triangle onto the sphere leaves two distinct edge lengths, so
   the min-distance rule finds only the shorter class (a 2V sphere came out
   with 60 of its 120 struts). Those build their edges from the faces they
   were subdivided into, and the result satisfies V - E + F = 2.

   The cage rides the same recursion as every other tier — radius
   `R0·cageR·λ^e`, depth `D0·μ^e` — so cages NEST and shrink into the light
   rather than sitting in front of the scene as one static object. That is
   the reason it is a tier of the lattice and not a separate pass.

   `RINGS BETWEEN` thins them, and it is applied in the shader as a function
   of the continuous `e`, never by skipping rings on the CPU. Skipping would
   key placement to an integer ring index — the exact bug that marched every
   bead one slot on each wrap. `CAGE TWIST` turns each successive cage by a
   multiple of `e` so they interleave instead of stacking, loop-safe for the
   same reason.

   A strut is modelled from 0 to 1 along +Y instead of centred on the origin,
   so the instance sits at vertex A with a quaternion turning +Y onto B − A
   and a length scale reaching B. Its length is measured on the cage radius
   and its thickness on the ornament scale, so struts stay slender as the
   cage grows.

8. **Woven bands.** Broad flat straps following a (p,q) TORUS KNOT — a
   closed curve that winds p times around the axis while passing q times
   through the hole, so it crosses over and under itself.

   A knot rather than another helix, and that is the whole point of the
   tier. Helices at one radius are parallel curves: they can never meet,
   however many you add, so no number of ribbons ever weaves. The reference
   imagery is full of straps that loop back through each other, and that
   needs a curve that self-intersects in projection.

   The strap is laid flat ON the implied torus surface — its face normal is
   the surface normal — so it reads as something wrapped around a form
   rather than a tube that happens to be squashed, and the printed ornament
   faces outward along its length. Coprime p and q give one band through the
   whole knot; sharing a factor splits it into separate loops.

   It uses its own section template, not the prism: a 4-sided prism puts its
   corners on the axes and its facets at 45 degrees, so its "broad face" is
   an edge.

9. **The disc field.** Flat medallions standing face-on behind and around
   the structure. Every reference image has this — a packed field of discs,
   gears and sunbursts filling the space the main form leaves — and the
   engine had only a star gradient there, which is why its backgrounds read
   as empty by comparison.

   The plates are their own forms rather than an index into the FORM SET:
   the set's flattest member is still a turned solid and reads as a stack of
   coins at this scale, where a medallion has to be nearly two-dimensional
   for the printed motif to be the whole of it. They are about 30:1.

   Their angle may depend only on the disc index, never on the ring, or the
   phase wrap would move every one of them. The spread therefore comes from
   radius and scale, which are per-disc and loop-safe.

Shading is two-sided: once forms are large enough they overlap into a shell
around the camera, and with backface culling every face would point away.

### Contraction and funnel

`q` is what you see — the on-screen shrink per ring. `FUNNEL` decides how
that shrink is physically achieved:

```
μ = (1/q)^(1−f)      λ = q^f
```

- `f = 0` — straight cylinder. All apparent shrink comes from distance.
  Maximum depth.
- `f = 1` — the tunnel physically narrows to nothing and the scene flattens
  into a spiral with no depth at all.
- `0.1 – 0.3` — real depth with a vortex read. This is the useful band.

### Seamlessness, and the three rules it actually took

Every per-instance property must be a function of the spoke index, the
shell/ribbon index, and the **continuous** ring coordinate `e` — never of an
integer index. That rule is necessary but nowhere near sufficient, and each
of the others below was found by a test rather than by inspection.

**1 — Both ends must be invisible when the set shifts.** On each wrap the
whole lattice slides one ring, gaining a band at the near end and losing one
at the far end. The vertex shader scales both bands to zero.

**2 — Every tier's period must divide one ring.** Ribbon wobble uses integer
harmonics of `e`; ribbon beads ride an integer-per-ring lattice. An earlier
version spaced beads "every Nth segment", which keyed placement to the
integer segment index — the one-ring slide then moved every bead by
`segments-per-ring mod N` slots.

**3 — Every tier's minimum `ringE` must be ≤ −2** (the guard invariant), and
its generated range must extend a full ring past that. The near guard is zero
below −1, so a tier whose minimum sits higher has part of its appearing band
inside the fading region and pops in at partial scale. This bit twice: the
ribbon tier started at −2 with 0.1-ring spacing, so ten segments appeared
across [−2, −1.1], the last at 41% scale; and the brick and shell offsets
were *added*, lifting those tiers' minima to −1.75 and higher. Offsets are
now subtracted, and `buildLattice` checks the invariant and warns.

Being off-screen is not a substitute for any of this — inner shells have a
smaller radius, so their appearing ring is inside the frustum regardless.

`window.__pleroma.copyState()` returns the resolved per-copy transforms, so
the render harness can assert what reached the GPU rather than inferring it
from the picture.

`seamtest.js` checks every atlas tile by measuring the step across the wrap
join against the tile's OWN detail. The first version compared it to the mean
interior step, which is useless for a sparse pattern: most rows of a meander
are flat ground, the mean is near zero, and a legitimate hard edge landing on
the join divides to a huge number. Comparing against the 95th percentile asks
the right question — is this join a sharper edge than anything else in the
tile? It found a genuine vertical seam in `scales` that had been there since
the tile was written (row pitch 0.38C, which divides the cell 2.63 times) and
a bare top band in `seigaiha`.

`looptest.js` checks the only thing that actually matters: `frame(p)` must be
byte-identical to `frame(p+1)`. It currently reports a mean difference of
0.0000 with a worst channel of 0, at four separate phases.

An earlier version of the test instead compared the wrap step against its
neighbouring steps, and kept reporting a 1.35x jump. That was a false alarm:
step size genuinely varies around the cycle, and measuring the same
`0.99 -> 1.00` step *without* wrapping gives the identical number (20.031
either way). Don't reintroduce that formulation.

### Lighting

The key light sits at the vanishing point, so the scene is backlit and every
form picks up a rim. Haze fades toward the *void* colour rather than toward
the light — fading toward the light turns the whole mid-field the same pale
cream and destroys the depth read. Brightness deep in the tunnel instead comes
from genuine proximity to the light source, which is what actually happens
down there.

### Surface banding

Each form's pattern is evaluated in its own **object space**, so the banding
wraps the solid instead of sliding across it. Latitude rings, concentric
rings, petals or a checker, with a per-instance frequency jitter so
neighbours don't march in lockstep, and a duty-cycle bias so the accent reads
as thin inlay rather than a half-and-half stripe.

---

## Layout

```
index.html           markup and the control panel
main.js              UI binding, camera, frame loop
engine/
  meshes.js          lathe generator, 52 wall forms, swept tube + prism bars
  video.js           offline clip recording (WebCodecs / MediaRecorder)
  mp4.js             minimal ISO-BMFF muxer for H.264

tools/               headless validation (needs Playwright)
  looptest.js        phase periodicity — frame(p) must equal frame(p+1)
  seamtest.js        atlas tile wrap check
  atlastest.js       contact sheet of every motif
  shot.js            render harness
  vidtest.js         video export check (format, duration, cleanup)
  lattice.js         the recursive placement (the one idea)
  render.js          GL resources, the six-pass deferred-ish draw path
  palette.js         material palettes
  polyhedra.js       cage vertex/edge sets, derived not typed
  mat4.js            minimal matrix helpers
```

Only structural controls rebuild the instance buffers. Everything else is a
uniform, so dragging a light or material slider never touches the CPU.

---

## Controls

Drag to look around. `☰ CTRL` toggles the panel.

Dragging writes back into the `ROTATE X` and `ROTATE Y` sliders rather than
keeping a separate hidden angle, so the mouse and the sliders can never
disagree, and `LEVEL` and `RESET` always reflect the real orientation. The
auto-tumble rates advance the same sliders, wrapping to [-180, 180].

`PIVOT DISTANCE` decides what the angles mean. At 0 the camera sits on the
tunnel axis and the angles rotate the view in place — Z rolls the scene, and
past about 30° X and Y swing the tunnel out of frame so you see the void
behind it. Raise `PIVOT` and the camera orbits a point that far down the
tunnel instead, so the structure tumbles while staying framed.

The two agree exactly at zero rotation (the eye lands on the origin for every
pivot value), so moving `PIVOT` on its own changes nothing — it only changes
what the angles do.

| Group | What matters |
|---|---|
| Tunnel | `CONTRACTION` and `FUNNEL` set the recursion; `SPOKES` × `SHELLS` set density |
| Ornaments | `FORM SET` picks the vocabulary; 18 sets over 52 forms |
| Woven Bands | `WIND P` / `THROUGH Q` set the braid; `BAND WIDTH` and `KNOT DEPTH` its shape |
| Disc Field | `DISCS PER RING` and `FIELD SPREAD` fill the background |
| Cage | `POLYHEDRON` picks the solid; `CAGE RADIUS` and `RINGS BETWEEN` set how it sits around the tunnel |
| Occlusion | `AO STRENGTH` and `AO RADIUS` do the work; raise `AO BIAS` if flats self-shadow |
| Branch Fractal | `DEPTH` and `BRANCHES` set recursion; `CONTRACTION` and `ORBIT` set the attractor's shape |
| Ribbons | `TURN RATE` winds them; `TUBE RADIUS` 0.4–0.6 slims them; `WOBBLE HARMONIC` must stay an integer; `RIBBON SHAPE` and `HARD ANGLES` make them angular |
| Material | `BAND BIAS` controls how much accent shows; `INLAY SHARPNESS` how crisply |
| Light | `KEY` comes from the vanishing point, `FILL` from the camera |
| Video | `SECONDS PER LOOP` sets the clip; `PERFECT LOOP` snaps the motion so it repeats exactly |
| Copies | `COPIES` duplicates the whole structure; `EDIT COPY` picks which one the OFFSET/TURN/SCALE sliders address |
| Orientation | `ROTATE X/Y/Z` tilt, turn and roll; `SPIN X/Y/Z` tumble it; `PIVOT` decides whether it turns in place or orbits |
| Camera & Motion | `FLY SPEED` is loop-safe at any value |

### Video

`● RECORD VIDEO` writes an MP4 (H.264) where the browser has a WebCodecs
encoder, and a WebM otherwise.

Frames are NOT captured in real time: each is drawn to completion and then
encoded, so the export is decoupled from how fast the machine renders.

**MediaRecorder cannot do this, and finding that out took three tries.** It
stamps every frame with its ARRIVAL time. `captureStream(0)` +
`requestFrame()` controls WHICH frames are recorded but not WHEN they are
said to occur, so a scene rendering at 0.3 fps yields a file that PLAYS at
0.3 fps — a 48-frame two-second clip came out a perfectly valid 649 KB MP4
lasting 131 seconds. Feeding explicitly timestamped `VideoFrame`s through a
`MediaStreamTrackGenerator` does not help either: the same clip, with correct
presentation timestamps on every frame, still came out 139 seconds long.
MediaRecorder has no offline mode.

Each of those bad files passed a "does the clip have content" check without
trouble, which is why the test asserts DURATION against ffprobe and not just
byte count.

So MP4 goes through WebCodecs instead. `VideoEncoder` honours each frame's
timestamp exactly and returns encoded chunks; `mp4.js` wraps them in a
container — ftyp / mdat / moov, one H.264 track, constant frame duration,
moov last so every sample offset is known without patching. Render speed then
has no bearing on the result: a 4K clip that takes an hour still plays at the
rate you asked for.

WebM keeps the MediaRecorder path, because hand-muxing WebM is a far bigger
job than MP4. That path is still timed by arrival, so it paces itself to the
wall clock and counts frames that came out late, reporting a stretched clip
instead of quietly handing one back.

It also lets the phase be driven by frame INDEX. The scene is 1-periodic in
phase, so stepping 0 -> (N-1)/N over N frames lands exactly back on frame
zero: the loop is seamless by construction, not by tuning.

`PERFECT LOOP` extends that to the camera, which is otherwise what gives a
"seamless" loop away — a tumble completing 2.3 turns jumps on repeat.
`loopSnap` rounds `TUNNEL SPIN` and each `SPIN` axis to a whole number of
turns per loop (rates under one turn per loop snap to zero), and the
fly-through comes from the frame index instead of `FLY SPEED`. Turn it off to
record exactly what is on screen.

Both exporters share `framing()`, so the video inherits the PNG's no-crop
rule; it additionally rounds both dimensions to even numbers, since H.264
rejects odd ones.

`↓ SAVE PNG` renders at full quality regardless of the preview resolution.
`SAVE SHAPE` picks the aspect; because the projection is built from VERTICAL
field of view, saving at a shape narrower than the window would silently crop
the sides, so the vertical fov is widened to compensate. The saved frame
always contains what was on screen — it can add area, never remove it.

---

## Performance

Cost is `instances × triangles-per-form × copies`. The defaults are roughly
8,000 solids at ~400 triangles — about 3M triangles per frame in 17 instanced
draw calls, comfortable on any discrete GPU. `COPIES` multiplies both figures
directly: 4 copies is 68 draw calls and 12M triangles.

Branch clusters span roughly `2 × (1 + orbit × (1 + contraction))` times the
base scale. If that exceeds the spoke spacing `2πR₀/spokes` the clusters merge
into mush — which is exactly what the first tuning pass did. Raise `SPOKES`
and lower `ORNAMENT SCALE` together, or the reverse.

`DEPTH` is the dangerous knob: each step multiplies the node count by
`branches`. Depth 4 at 4 branches is 341 solids per wall position, which at
26 spokes × 32 rings is 283,000 instances. If it crawls, drop `DEPTH` first,
then `SHELLS`, then `SPOKES`. Resolution scaling is in the Quality group.

---

## Known gaps

- **Ribbons are helices only.** They wind, wobble and carry beads, and they
  can be angular, but they cannot branch or cross between shells. Weaving
  is what the band tier is for.
- **Bands are torus knots only.** One closed curve family; they cannot be
  drawn freehand or made to follow another band.
- **One ribbon shape at a time.** All ribbons share a cross-section; there is
  no mixing round and square in one scene.
- **No audio.** The muxer writes one video track and nothing else.
- **WebM clips are only as accurate as the render keeps up.** MP4 is exact at
  any render speed; WebM is paced in real time and says when it slipped.
- **The muxer is deliberately minimal.** No fragmentation, no edit lists, no
  B-frame reordering, and the 32-bit box size caps a clip at 4 GB.
- **Copies are rigid and identical.** Each one is the same lattice placed
  differently — same seed, same forms. A per-copy seed would need a separate
  lattice build per copy.
- **One background glow.** The bloom pass is anchored to copy one's
  projected axis; further copies get the in-shader proximity glow but not a
  screen-space halo of their own.
- **No LOD.** Distant forms carry the same triangle count as near ones.
- **Uniform density.** Real compositions in this genre breathe — they have
  gaps and quiet passages. The lattice is relentless.
- **AO only, no self-shadowing.** Contact darkens, but nothing casts a real
  shadow — a form between the light and another does not darken it.
- **AO is screen-space.** Occlusion from geometry off the edge of frame, or
  hidden behind something nearer, is not accounted for, so the term can
  shift slightly as the camera moves.
- **Two forms are expensive.** `thistleRib` and `cushionStar` carry ~1000
  triangles each against a typical 350; `LOBED` uses both.

## License

MIT — see [LICENSE](LICENSE).

---

## Changelog

- **2.12.0** — **Simple, My setup and Full**: a plain view with a handful of buttons, one you put together yourself, and everything. New: 17 more looks, all of them shown as pictures; **More like this** and **Evolve** change the look you have, **Surprise me** makes a new one, and **Undo** and **Redo** now work. Fix: a preset now also puts copies and cage struts back to normal.

### 2.11.1
- Fixed: adding a placed object did nothing. The object was created and
  listed, but the field holding the list was missing from `STRUCT`, so
  nothing rebuilt and it only appeared once some *other* control forced a
  rebuild for its own reasons.
- `tools/structcheck.js` now also requires every hidden field to be in
  `STRUCT` — those exist only to carry data the lattice consumes, and they
  reach it through a helper rather than a `g*()` call at the call site, so
  the original scan could not see them.
- Fixed in the checker itself: it extracted quoted ids from *comments* as
  well as code, so a control named in a nearby comment counted as listed.
  That made the check pass for a control that was not there — a green check
  that could not fail.

### 2.11.0
- **Placed Objects.** Every tier until now was generative — it emitted a cage
  at every ring, a band on every spoke, by rule. That is right for a
  structure you fly through and wrong for "put a cage exactly here". Placed
  objects exist once, where you put them.
  - **ADD FORM** places any of the 79 forms: orbs, stars, rings, plates,
    drapery sheets, even a single surface cell.
  - **ADD CAGE** places a whole polyhedral cage — struts plus a form at every
    vertex — as one object.
  - Each has its own position, turn, size and pattern. With PLACE MODE on,
    click to drop the selected object where the cursor points, drag to move
    it, shift-drag to turn it.
  - The list is serialised with everything else, so COPY, PASTE and presets
    carry placed objects.
  - Placed objects do not depend on phase, so they sit still while the
    structure streams past and the seamless loop is unaffected.

### 2.10.0
- **One camera.** Movement used to live in three places that did not agree:
  POSITION slid the lattice, CHANNEL OFFSET moved only the surface, and PIVOT
  moved the eye — so a gesture moved whichever system it happened to be wired
  to, and none of them was "move towards what I am looking at". There is now
  a single world-space camera and every gesture drives it. Every tier is
  already in world coordinates, so they all move together.

  | input | action |
  |---|---|
  | left-drag | look around |
  | right-drag | slide (pan) |
  | wheel | move toward / away |
  | shift + wheel | field of view |
  | W / S, A / D, R / F | forward/back, left/right, up/down |
  | Z | return to the origin |
  | [ / ] | field of view |

  Step size scales with field of view, so a telephoto view creeps and a wide
  one strides.
- CHANNEL OFFSET and POSITION remain as sliders but no longer answer to the
  mouse. They are not navigation: CHANNEL OFFSET picks where in a repeating
  cell the structure sits, and POSITION is the animation's own phase.
  Driving them from the mouse was the mistake.

### 2.9.0
- **Fixed: recorded video ran backwards.** The live loop flies into the
  tunnel by *decreasing* phase, but the perfect-loop recording path counted
  the frame index upward, so exports played against the motion on screen.
  The seam was still perfect, which is why the loop tests never caught it —
  only watching the file showed it. The non-perfect path was already right.
- **TURN X / Y / Z** — a rigid rotation of the whole surface lattice. Safe by
  construction: every copy moves the same way, so nothing that met before
  comes apart. Worth having because a gyroid seen down a cube diagonal looks
  nothing like one seen down an axis.
- **TWIST (turns per cell)** — rotates the surface about the view axis by an
  angle that grows with depth. A warp that is a pure function of world
  position cannot tear the membrane: two cells sharing a boundary point map
  it to the same place. It *can* break the seamless loop, so the control is
  quantised to whole turns per cell, where sliding one cell adds a whole
  number of turns and the picture repeats.
- **PLACE MODE** — click the viewport to drop the selected copy where the
  cursor points; drag to slide it, shift-drag to turn it. PLACE DEPTH sets
  how far down the ray it lands, because a click is two numbers and a
  position is three.

### 2.8.0
- **Five angular surface families**: OCTAHEDRA, CUBES, CUBIC FRAME, KELVIN
  CELL, FACETED GYROID. Everything before was a sum of sines and therefore
  smooth everywhere — no setting made a gyroid crystalline. These are built
  from abs() and max() instead, so their level sets are flat faces meeting at
  hard edges. Each is sized past the point where neighbouring cells merge, so
  the result is one connected structure rather than a box of separate shells.
- **FACET** — shade from each triangle's own plane rather than the
  interpolated vertex normal. Works on every form, including the smooth
  families, so a gyroid can be made to read as cut crystal.
- Fixed: a vertex whose field gradient cancelled to exactly zero got a
  (0,0,0) normal and shaded black. Harmless for the smooth families, which
  have no plateaus, but the angular ones are full of them. The gradient is
  now retried at a wider step, then falls back to the outward direction.

### 2.7.0
- **Zoom, fly and pan.** Dragging only ever turned the view: there was no
  mouse wheel at all on desktop, no way to move sideways, and FLY SPEED could
  only animate — with it at 0 the view was stuck wherever the animation
  happened to stop, because nothing exposed the phase itself.
  - **wheel** — zoom (field of view)
  - **shift + wheel** — fly forward and back
  - **right-drag** — pan across the cell
  - **W / S** fly, **A / D** and **R / F** pan, **[ / ]** zoom
- **POSITION** — park anywhere along the flight path instead of only watching
  it go past. A static offset on the animated phase, so it cannot break the
  seamless loop.
- **CHANNEL OFFSET Y and Z** join X, so the camera can move in all three axes
  within the cell.
  Panning moves the camera *within the periodic cell* rather than through the
  world: the surface fills space, so there is no outside to travel to and a
  cell offset is the only movement that means anything. The tunnel tiers put
  the camera on the axis by construction, so panning does not apply to them.

### 2.6.0
- **Ten surface families**, up from five: gyroid, Schwarz P, diamond,
  Neovius, I-WP, F-RD, Fischer-Koch S, split P, double gyroid, lidinoid.
- **SURFACE LEVEL** — offsets the isosurface. Zero is the minimal surface;
  away from zero one channel thickens and the other closes, which changes
  the topology, not just the thickness. The single biggest shape control.
- **CHANNEL OFFSET** — where in the cell the camera sits. At 0 the gyroid
  field is zero, which is *on* the membrane and buries the view inside the
  sheet; a quarter cell is the middle of a channel. Wide chamber, narrow
  throat or pressed against a wall is all this one number.
- **CELL STRETCH** — elongates the cell down the view axis. Scales the mesh
  and the spacing together, so copies still meet.
- **SURFACE DETAIL** — polygonisation resolution, 14 to 40.
- The surface type list and the mesh table are both generated from the
  family list now. Five families were added in one change while the
  hardcoded dropdown and mesh table kept their original five, so the new
  surfaces were unreachable and kinds 5-9 all rendered as a lidinoid.

### 2.5.0
- **SURFACE PATTERN** — pick which of the 32 atlas motifs the periodic
  surface is printed with. The surface is one structure so it carries one
  motif, and until now that motif came only from the seed: the only way to
  change the pattern was to reroll SEED until something good appeared.
  AUTO keeps the old seed-driven behaviour.
- **GYROID CHAMBER** and **DIAMOND LATTICE** presets — the periodic surface
  with every other tier off. Anything else in the frame reads as debris
  floating inside the membrane; the references have the surface and what is
  printed on it, and nothing loose in between.
  (ORNAMENT SCALE is pinned to its minimum rather than SPOKES to zero,
  because SPOKES has a floor of 3 — the wall tier always emits something, so
  the way to silence it is to make what it emits invisible.)

### 2.4.2
- Fixed the seam between surface cells. The quad pass needs all four cells
  around an edge, and the field was only sampled over one period, so the
  boundary edges could not be closed: every copy was missing its outer shell
  of faces and neighbours met across a one-quad gap. The field is now sampled
  one layer wider than the period, and that extra layer coincides exactly
  with the neighbour's first layer, so the surfaces meet.
- **CELL SIZE now changes the cell, not the structure.** The lattice spacing
  has to equal the cell's own size or copies stop meeting, so with a fixed
  grid count the whole structure grew and shrank with the cell and the
  control read as a zoom. The counts are now derived from a fixed world
  volume — FILL RADIUS across and FILL DEPTH down the view — so a smaller
  cell puts more, finer cells in the same space.
  Note that an infinite periodic lattice seen from inside is *scale
  invariant*: the camera has to sit a quarter cell off-centre to stay in a
  channel, and that offset scales with the cell too, so the nearest cells
  look much the same at any size. The difference shows in the mid and far
  field. To make the structure read as finer, lower CELL SIZE **and** raise
  FILL RADIUS and FILL DEPTH.
- The surface instance count is capped; sides are trimmed before depth,
  since depth carries the recession.

### 2.4.1
- Fixed: the SHELL and SURFACE sliders did nothing. Both sections fed
  `buildLattice` but were missing from `STRUCT`, the list of controls whose
  change rebuilds the instance buffers — so the value changed and nothing
  ever rebuilt to read it. The settings only took effect via PASTE or Reset,
  which call `rebuildLattice()` themselves, which is exactly why the pasted
  preset worked and the sliders appeared dead. SHELL shipped this way in
  2.3.0 and the whole SURFACE section in 2.4.0.
- Fixed the same omission for RIBBON WOBBLE and HARMONIC. These are uniforms
  as well as lattice parameters, so the shader half updated live while the
  bead placement along the wobble did not — which is why it went unnoticed.
- `tools/structcheck.js` fails the build on any control that feeds
  `buildLattice` and is not in `STRUCT`. Uniform-only controls must stay out
  of `STRUCT`; a rebuild for those would only cost time.

### 2.4.0
- **PERIODIC SURFACE** — gyroid, Schwarz P, diamond, Neovius and lidinoid.
  A triply periodic minimal surface is ONE membrane: saddle-curved
  everywhere, winding through space, with an arched opening wherever you
  look through it. That is what the reference artwork is built from, and no
  arrangement of separate objects reproduces it.
  Polygonised with surface nets rather than marching cubes - a fraction of
  the code, manifold by construction, and square quads that the print can
  sit on without smearing. Normals are the field's analytic gradient.
  The cell is periodic and is placed on a lattice of its own size, so copies
  meet exactly and read as one unbroken surface.
  SURFACE TYPE, CELL SIZE and GRID ACROSS drive it.
- The lattice is shifted a quarter cell: the gyroid field is zero at the
  origin, so an unshifted lattice puts the camera exactly ON the membrane
  and every view is buried inside it. A quarter cell lands in the middle of
  a channel, which is where the reference viewpoint sits - in an open
  chamber, looking out through the openings.

### 2.3.0
- **CONTINUOUS SHELL** — the reference artwork is ONE structure: a membrane
  spiralling into the tunnel, divided into cells that share their edges. The
  cells are the ornament; they are not objects sitting on a wall. Every other
  tier here places discrete solids at lattice points, and no arrangement of
  separate objects reads as a single surface, which is why tuning the other
  tiers kept producing a pile.
  Emitted as one band per ring: ring k covers the ring coordinate e in
  [k, k+1] and ring k+1 starts exactly where it ends, so the surface is
  continuous across instances while the vertex count stays per-ring.
  CELL DEPTH sets how far the cells bulge inward. TWIST spirals them.
- Cell colour varies per CELL, not per instance — a hue hashed per ring would
  break the membrane back into a stack of separately tinted rings. The
  along-index is taken modulo the cells per ring so the cell sliding into a
  given place carries the same colour, which is what keeps the phase loop a
  no-op.

### 2.2.0
- **One glow per copy.** Each copy is its own tunnel with its own vanishing
  point, but the bright core is a screen-space effect and only ever followed
  the first — so every other copy receded into an unlit hole. The reference
  imagery leans on exactly this: two or more focal areas in one frame. Raise
  COPIES to 2 and turn the copy (TURN X/Y) to place the second core.
  A copy whose vanishing point falls behind the camera is dropped rather than
  smeared across the frame.
  Note that separation comes from TURN, not OFFSET: the vanishing point sits
  60 units away, so even a large offset moves it only a fraction of a degree,
  while about 16 degrees of turn puts the second core halfway to the frame edge.

### 2.1.0
- **Drapery sheets** — `DRAPERY`, `DRAPERY & BEADS`, `DRAPERY & PLATES` form
  sets. Open curved surfaces (arc, curl, saddle, fold) rather than solids of
  revolution, carrying one unbroken print across their whole extent and an
  accent hem at the border.
- **SHEETS form sets** — the wall tier pointed at the flat plates.
- **TILES AROUND/ALONG reach 64** instead of 10. At 10 a single motif cell
  stretched across a large form, so wide forms rendered as flat untextured
  colour however high PRINT STRENGTH went.
- **Band print is physical** — the along-count derives from the strap's real
  aspect, so equal tiles give square motif cells on any band.
- **INK OUTLINE / EDGE DARKEN / FLATNESS** — the print-forward material.
- **FIELD OF VIEW reaches 6°.**
- Fixed: `?v=` cache-busting was on `main.js` only, never on the `engine/*.js`
  imports, so changes to the renderer, meshes, palettes and presets were
  served from browser cache and never appeared. Every local module URL now
  carries the app version, and `tools/versioncheck.js` fails the build if any
  of them drift apart. **Bump the version whenever `main.js`, `kit-glue.js` or
  anything in `engine/` changes, or the change reaches nobody.**

- **2.0.1** — Survives GPU context loss: a fresh renderer gets the meshes, palette atlas and lattice back when the browser restores the context (common on phones after switching apps).
- **2.0.0** — Desktop runs on snicker-kit, the shared snicker02 control system loaded from snicker02.github.io: a section rail on the left, each panel section is a floating palette beside the view (compact fields, starred settings, search), and a standard top bar (Theme, Open, Export at any width × height as PNG, JPG or WebP, Undo/Redo, Random, Reset, app buttons, Shelf, Fullscreen, Help). Phones use the kit's docked view with tabs, which replaces the app's own phone tabs. Apply (Confirm structure changes) sits in the top bar; ⟳ Seed is Random; Export renders the view at any size and shape (the field of view widens to suit, as Save shape did).

### 0.14.0
- **FIELD OF VIEW reaches 6°** instead of stopping at 25°. There is no dolly
  in this engine — the camera sits on the tunnel axis and `PIVOT`/rotation
  only aim it — so field of view is the only magnification, and 25° was not
  enough to get close to anything. To zoom into an off-centre detail: leave
  `PIVOT` at 0, aim with `ORIENTATION`'s X/Y rotation, then wind the field of
  view down. 8° is roughly three times the reach of the old minimum.
- **Presets** — eight named bundles in a Presets panel, with COPY/PASTE of all
  settings as JSON. Each preset resets to defaults first, so it always lands
  on the same image whatever was set before it.
- **Polychrome palettes** — five palettes with saturated bodies and widely
  separated hues. The existing eight pair a dark body with one accent, so an
  ornament could only ever be two-tone; these let each element carry its own
  hue, which measured as the single biggest step toward the reference look
  (saturation 0.167 → 0.309 with no change to geometry).
- **HUE SPREAD** now reaches 1.0 instead of 0.5, so a full colour wheel is
  available.
- Found while measuring: motif tiling is free detail. Raising TILES
  AROUND/ALONG from 1 to 3 nearly tripled fine detail at no geometry cost.
  Worth turning up whenever forms are large on screen.
- Fixed: `tools/shot.js` applied `_preset` after explicit tweaks, and
  `applySettings()` resets to defaults, so every tweak alongside a preset was
  silently discarded. Unknown control ids and invalid `<select>` values are
  now reported loudly instead of logged quietly into the page console.

### 0.13.0
- **Woven bands** — broad straps on a (p,q) torus knot, the first tier that
  genuinely crosses over and under itself.
- **Disc field** — flat medallions filling the background, with three plate
  forms of their own.
- Fixed: `orn()` and the ribbon tier still picked from 16 motifs after the
  atlas grew to 32, so half the patterns added in 0.11 were unreachable for
  every tier except the walls and the branch fractal.
- Export filenames now follow `Pleroma YYMMDDHHmm.<ext>`.
- Shader validation moved to a real WebGL2 driver (`tools/shadertest.js`).

### 0.12.0
- **Polyhedral cage** — nine solids, derived edges, struts and vertex
  ornaments, riding the tunnel recursion.
- Fixed: non-uniform scale was applied after the rotation, so a cage strut
  was stretched along world Y instead of its own axis.

### 0.11.0
- **SSAO** via an offscreen G-buffer, with multisample resolve.
- Anisotropic filtering on the ornament atlas.
- 16 → 52 wall forms; 16 → 32 print motifs.
- Fixed: a vertical seam in the `scales` tile present since it was written.

### 0.10.0
- **MP4 video export** through WebCodecs and a hand-written ISO-BMFF muxer,
  after MediaRecorder proved unable to time frames offline.
- Angular ribbons: prism bars and a stepped polygonal path.
- Faceted polyhedral ornaments.

### 0.9.0
- **Copies** — the whole structure duplicated with independent position,
  rotation and scale.

Created with help from Claude AI

## Mobile & confirm mode

* **Confirm structure changes** (Quality section, on by default): structural sliders — tunnel, ornaments, branch fractal, cage, ribbons — only update their readout and light the **⏎ APPLY CHANGES** button; press it or Enter to rebuild once. Light, material and camera sliders stay live. SEED and RESET still rebuild immediately.
* **Phones:** the view is docked at the top and every panel section is a tab directly under it (in landscape the panel sits on the right). Controls are larger, and pinch zooms (field of view) as well as one-finger drag rotating the view.

## Shared image shelf

The **⇄ Shelf** button opens the image shelf shared by all apps on [snicker02.github.io](https://snicker02.github.io/#shelf). It stores images in this browser only (IndexedDB), and every app on the site can read the same shelf.

- **Save current** puts the current view on the shelf.
- **Send to ↗** opens another app in a new tab with the image already loaded.

The shelf code lives in [`snicker02.github.io/shared/bridge.js`](https://github.com/snicker02/snicker02.github.io/blob/main/shared/bridge.js). If it can't load (for example when you're offline), the app works as before and the button is hidden.

## Iris gradients

Under the palette select, **Iris…** opens the shared
[Iris](https://snicker02.github.io/Iris/) gradient library and **🎲 Iris** rolls a
random one. A gradient becomes a material palette by sampling it at six even
points and handing those out from darkest to brightest as void, mid, body, rim,
accent and glow. It appears in the palette select as `IRIS · name`. **Save to
Iris** writes the current palette into the library as a void → glow gradient.

## UI themes & export file names

- **Theme picker** (the ◐ button, bottom-left; a tab on the view edge on phones): Default, Dark, Grey, Midnight, Light, Sepia, Contrast. The choice is shared by every snicker02 app, so you only pick it once.
- **Image and video exports** are named `Pleroma YYMMDDHHmm.<ext>` (png, jpg, webm, mp4…); a second export in the same minute gets ` 2` added.
- Both come from the shared `snicker-ui.js`.
