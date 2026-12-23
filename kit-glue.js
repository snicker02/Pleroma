/* Pleroma on snicker-kit, the shared snicker02 desktop controls (its own copy in kit/, with the Simple / My setup / Full setups). Each panel section
   becomes a kit section (a floating palette on desktop, a tab on phones); the kit turns its sliders, toggles and
   lists into compact fields that drive the original inputs, so main.js keeps working as it is.
   MIT License, Copyright (c) 2026 Brad Stefanov (snicker02) */
const $ = (id) => document.getElementById(id);
// shared by the kit glue files: fit a rendered canvas to the size picked in the kit's Export panel and save it
function skFit(src, w, h, smooth) {
  if (src.width === w && src.height === h) return src;
  let cur = src, cw = src.width, ch = src.height;
  if (smooth !== false) {
    while (cw / 2 >= w && ch / 2 >= h) {
      const t = document.createElement('canvas'); t.width = Math.round(cw / 2); t.height = Math.round(ch / 2);
      const g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, t.width, t.height);
      cur = t; cw = t.width; ch = t.height;
    }
  }
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const g = out.getContext('2d'); g.imageSmoothingEnabled = smooth !== false; g.imageSmoothingQuality = 'high';
  g.drawImage(cur, 0, 0, w, h);
  return out;
}
function skSave(canvas, o, base) {
  return new Promise((res, rej) => canvas.toBlob((b) => {
    if (!b) { rej(new Error('encode failed')); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = base + '.' + o.ext;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); res();
  }, o.mime, o.quality));
}

function start() {
  if (!window.SnickerKit) {
    document.body.insertAdjacentHTML('afterbegin', '<p style="position:relative;z-index:999;padding:30px;font:15px system-ui;color:#ddd;background:#111;margin:0">The shared controls (snicker-kit.js) did not load from snicker02.github.io.</p>');
    return;
  }
  const P = window.pleromaKit;
  const secs = [...document.querySelectorAll('#panel > .psec')];
  // SAVE: the kit's top bar and Export menu take over seed, reset, save size / shape, Save PNG and Shelf
  const save = secs.find((s) => s.dataset.name === 'Save');
  const park = document.createElement('div'); park.hidden = true; document.body.append(park);
  if (save) { park.append(save); secs.splice(secs.indexOf(save), 1); }
  secs[secs.length - 1].append($('credit'));
  $('stage').append($('stat'));
  // labels are written in capitals ("ORNAMENT SCALE"); fields read better in sentence case
  document.querySelectorAll('#panel .ctrl label').forEach((l) => {
    const ctrl = l.parentElement.querySelector('input, select') || l.querySelector('input'); if (!ctrl || ctrl.dataset.label) return;
    const c = l.cloneNode(true); c.querySelectorAll('span, input').forEach((x) => x.remove());
    const t = c.textContent.replace(/\s+/g, ' ').trim(); if (!t) return;
    ctrl.dataset.label = t.charAt(0) + t.slice(1).toLowerCase().replace(/\bfov\b/g, 'FOV').replace(/\bpng\b/g, 'PNG').replace(/\bmp4\b/g, 'MP4');
  });
  // what Simple and My setup show: every control keeps its own id as its name, and the buttons and notes get one too
  document.querySelectorAll('#panel input[id], #panel select[id]').forEach((n) => { n.dataset.lv = n.id; });
  const G = P.pic, B = G.btn, on = 'On the picture';
  const row = document.createElement('div'); row.className = 'r2'; for (const [t, fn] of [['Looks as pictures…', () => G.openLooks()], ['Mutation grid…', () => G.openGrid(false)]]) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = t; b.addEventListener('click', fn); row.append(b); }
  secs[0].prepend(row);
  const item = (n, id, label) => { if (n) { n.dataset.item = id; n.dataset.itemLabel = label; } };
  item(row, 'looks.buttons', 'Looks as pictures, Mutation grid'); item($('presetCopy').parentElement, 'preset.json', 'Copy and paste settings'); item($('irisRow'), 'pal.iris', 'Iris gradients');
  item($('propAddForm').parentElement, 'prop.buttons', 'Add and delete objects'); item($('copyFanBtn'), 'copy.fan', 'Fan out'); item($('copyResetBtn'), 'copy.reset', 'Reset this copy'); item($('levelBtn'), 'rot.level', 'Level'); item($('vidBtn'), 'vid.go', 'Record video'); item($('vidStat'), 'vid.stat', 'Recording progress');
  document.querySelectorAll('#panel .psec').forEach((s) => { const ids = [...s.querySelectorAll('input[id], select[id]')].map((n) => n.id); if (ids.length) s.querySelectorAll('.hint:not([id])').forEach((n) => { n.dataset.with = ids.join(' '); }); });
  const levels = {
    simple: ['top.undo', 'top.export', 'bar.looks', 'bar.more', 'bar.evolve', 'bar.surprise', 'bar.play', 'bar.view'],
    labels: { export: 'Save' },
    save: async () => {
      const [w, h] = (() => { const z = P.size(), q = Math.min(3840, P.maxSize()) / Math.max(z[0], z[1]); return z.map((v) => Math.max(2, Math.round(v * q / 2) * 2)); })(); kit.toast('Saving…'); await new Promise((r) => setTimeout(r, 40));
      try { await skSave(P.snapCanvas(w, h), { ext: 'png', mime: 'image/png' }, 'pleroma'); kit.toast('Saved ' + w + ' × ' + h); } catch (e) { kit.toast('Saving did not work: ' + e.message); }
    },
    items: [
      { id: 'bar.looks', label: 'Looks', group: on, tip: 'Every look as a picture', els: [B.looks] },
      { id: 'bar.more', label: 'More like this', group: on, tip: 'Eight variations to pick from', els: [B.more] },
      { id: 'bar.evolve', label: 'Evolve', group: on, tip: 'Change it a little', els: [B.evolve] },
      { id: 'bar.surprise', label: 'Surprise me', group: on, tip: 'A brand-new look', els: [B.surprise] },
      { id: 'bar.play', label: 'Pause', group: on, tip: 'Stop or start the movement', els: [B.play] },
      { id: 'bar.view', label: 'Reset view', group: on, tip: 'Shows once you have moved', els: [B.view] },
      { id: 'stat', label: 'Speed and number of solids', group: on, tip: 'In the corner', els: [$('stat')] }
    ],
    note: false,   // every look sets dozens of values: "hidden in use" would always be on
    onChange: () => P.shown()
  };
  const ICONS = [[/tunnel/i, 'warp'], [/ornament|solid|shape/i, 'shape'], [/fractal/i, 'sparkle'], [/cage|ribbon/i, 'curve'], [/colou?r|palette|material/i, 'color'],
    [/light/i, 'light'], [/camera|motion|view/i, 'camera'], [/video|record/i, 'anim'], [/quality/i, 'detail']];
  const sections = secs.map((s, i) => {
    const t = s.dataset.name.charAt(0) + s.dataset.name.slice(1).toLowerCase();
    return { id: 'ps' + i, title: t, icon: (ICONS.find(([re]) => re.test(t)) || [0, 'dot'])[1], el: s };
  });
  const kit = window.SnickerKit.create({
    app: 'Pleroma', version: '2.12.0', levels, state: P.state,
    viewer: $('stage'),
    sections,
    presets: false,
    actions: {
      random: () => $('randBtn').click(),
      reset: () => $('resetBtn').click(),
      shelf: window.SnickerShelf ? () => $('shelfBtn').click() : null
    },
    export: {
      formats: ['png', 'jpg', 'webp'], maxSize: 7680,
      source: () => P.size(),
      run: async (o) => {
        try { await skSave(skFit(P.snapCanvas(o.w, o.h), o.w, o.h), o, 'pleroma'); kit.toast('Saved ' + o.w + ' × ' + o.h); }
        catch (e) { kit.toast('Export failed: ' + e.message); }
      }
    },
    keys: [['Drag', 'Orbit'], ['Enter', 'Apply structure changes']],
    about: 'Solid ornament engine: a tunnel of rings and spokes, each node carrying a solid ornament, with fractal recursion, cages and ribbons, lit and shaded in real time. Structure changes wait for Apply when Confirm structure changes is on (Quality). Created with help from Claude AI.'
  });
  window.__kit = kit; P.shown();
  kit.addTop($('applyBtn')).classList.add('primary');
  $('panel').hidden = true;
}
(function wait(n) { if (window.pleromaKit || n > 400) start(); else setTimeout(() => wait(n + 1), 25); })(0);
