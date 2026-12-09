function mountBinarySkull(el) {
  'use strict';
  if (!el) return null;

  const W = 106;
  const H = 56;
  const ellipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

  function line(x, y, ax, ay, bx, by, r) {
    const vx = bx - ax;
    const vy = by - ay;
    const u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / Math.max(0.001, vx * vx + vy * vy)));
    return Math.hypot(x - (ax + u * vx), y - (ay + u * vy)) <= r;
  }

  const chain = (x, y, c, r) => c.slice(0, -1).some((a, i) => line(x, y, ...a, ...c[i + 1], r));

  function bone(x, y) {
    for (const [[ax, ay], [bx, by]] of [[[12, 36], [94, 17]], [[12, 17], [94, 36]]]) {
      if (line(x, y, ax, ay, bx, by, 2.85)) return true;
      for (const [ex, ey] of [[ax, ay], [bx, by]]) {
        if (ellipse(x, y, ex, ey - 2.1, 4.3, 3) || ellipse(x, y, ex, ey + 2.1, 4.3, 3)) return true;
      }
    }
    return false;
  }

  function head(x, y) {
    const dome = ellipse(x, y, 53, 15.8, 27, 16.4) && y <= 25.8;
    const brow = ellipse(x, y, 53, 21.8, 26.2, 7.3) && y >= 18;
    const cheeks = ellipse(x, y, 36.4, 28.1, 9.2, 7.4) || ellipse(x, y, 69.6, 28.1, 9.2, 7.4);
    const face = ellipse(x, y, 53, 29.6, 18.2, 8.0);
    const upper = ellipse(x, y, 53, 34, 14.2, 3.9) && y >= 30;
    if (!(dome || brow || cheeks || face || upper)) return false;
    if (ellipse(x, y, 43.1, 21.2, 8.35, 5.25) || ellipse(x, y, 62.9, 21.2, 8.35, 5.25)) return false;
    if ((ellipse(x, y, 39, 29.6, 4.8, 2.15) || ellipse(x, y, 67, 29.6, 4.8, 2.15)) && y >= 29) return false;
    if (y > 26 && y < 33 && Math.abs(x - 53) < (y - 25) * 0.59 + 0.25) return false;
    if (y > 33 && y < 39 && (x < 40.5 || x > 65.5)) return false;
    if (y >= 33 && y <= 36.5 && x >= 41 && x <= 65 && [43.4, 47.4, 51.3, 55.2, 59.1, 63.1].some((t) => Math.abs(x - t) < 0.48)) return false;
    return true;
  }

  function jaw(x, y, o) {
    const drop = 9.5 * o;
    const spread = 2.6 * o;
    const outline = [
      [33.3, 28.4], [34.3 - spread * 0.35, 32.1 + drop * 0.15],
      [37.6 - spread, 37.4 + drop * 0.46], [44.1 - spread * 0.24, 41.8 + drop],
      [53, 42.5 + drop], [61.9 + spread * 0.24, 41.8 + drop],
      [68.4 + spread, 37.4 + drop * 0.46], [71.7 + spread * 0.35, 32.1 + drop * 0.15], [72.7, 28.4]
    ];
    const lower = chain(x, y, outline, 2.3);
    const ridge = chain(x, y, [
      [39.8 - spread * 0.2, 38 + drop * 0.5], [45.8, 39.3 + drop], [53, 39.8 + drop],
      [60.2, 39.3 + drop], [66.2 + spread * 0.2, 38 + drop * 0.5]
    ], 1);
    const ty = 37.6 + drop;
    const teeth = x >= 42 && x <= 64 && y >= ty - 1.55 && y <= ty + 0.8 && ![44.6, 48.2, 51.8, 55.4, 59, 62.6].some((t) => Math.abs(x - t) < 0.5);
    return lower || ridge || teeth;
  }

  const crack = (x, y) => chain(x, y, [[45, 8], [48, 12], [46.5, 14], [49, 17]], 0.28) || chain(x, y, [[65, 9], [62, 13], [64, 15]], 0.28);
  const eye = (x, y) => (ellipse(x, y, 43.1, 21.2, 8.35, 5.25) && ellipse(x, y, 43.1, 21.9, 2.4, 1.25)) || (ellipse(x, y, 62.9, 21.2, 8.35, 5.25) && ellipse(x, y, 62.9, 21.9, 2.4, 1.25));
  const fixed = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => (eye(x, y) ? 'eye' : (head(x, y) && !crack(x, y)) ? 'face' : bone(x, y) ? 'bone' : '')));
  const ease = (x) => x * x * (3 - 2 * x);

  function openAmount(t) {
    const p = (t / 3.2) % 1;
    if (p < 0.24) return 0;
    if (p < 0.5) return ease((p - 0.24) / 0.26);
    if (p < 0.67) return 1;
    if (p < 0.95) return 1 - ease((p - 0.67) / 0.28);
    return 0;
  }

  // Every cell is a persistent, selectable text node. Never replace the DOM
  // during animation: an existing browser Selection/Range must retain its nodes.
  const cells = [];
  const fragment = document.createDocumentFragment();
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const span = document.createElement('span');
      const node = document.createTextNode(' ');
      span.appendChild(node);
      fragment.appendChild(span);
      row.push({ span, node, kind: '' });
    }
    // Keep a stable newline node after each row so copying preserves ASCII lines.
    fragment.appendChild(document.createTextNode('\n'));
    cells.push(row);
  }
  el.replaceChildren(fragment);

  let elapsed = 0;
  let last = 0;
  let lastRender = 0;
  let rafId = null;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function render(t) {
    const opening = openAmount(t) * 0.35;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const cell = cells[y][x];
        const base = fixed[y][x];
        const kind = (base === 'face' || base === 'eye') ? base : (jaw(x, y, opening) ? 'jaw' : base);
        if (cell.kind !== kind) {
          cell.span.className = kind;
          cell.kind = kind;
        }
        // Updating data on the SAME one-character text node keeps selection
        // endpoints anchored even when the displayed digit changes.
        const ch = kind ? (Math.random() > 0.5 ? '1' : '0') : ' ';
        if (cell.node.data !== ch) cell.node.data = ch;
      }
    }
  }

  function loop(ts) {
    if (!last) last = ts;
    const delta = Math.min(0.1, (ts - last) / 1000);
    last = ts;
    elapsed += delta * 0.20;
    if (ts - lastRender >= 55) {
      render(elapsed);
      lastRender = ts;
    }
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (rafId !== null || reducedMotion.matches) return;
    last = 0;
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    last = 0;
  }

  function unmount() {
    stop();
    el.replaceChildren();
  }

  render(0);
  start();

  return { start, stop, unmount };
}
