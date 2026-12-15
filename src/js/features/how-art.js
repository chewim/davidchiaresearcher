/** "How I work" illustration: one persistent SVG whose same elements carry the story through the four phases.
 *
 *  Understand  scattered signals (user ● · business □ · technical ▬) and the links between them appear
 *  Define      the ones that matter converge into a frame (the problem); the rest drops out; a layout grid emerges
 *  Prioritize  they become bars ranked by value × impact (P1–P4): the first ones lead, the rest recede
 *  Build       the same bars assemble into a product screen, closed by a validate → iterate loop
 *
 *  render(u, p): u = scroll through the section, 0–4 (drives what happens inside a phase);
 *                p = position of the phase wheel, 0–3 (rests on each phase, turns around the change),
 *                so the drawing changes phase exactly when the titles do.
 */

const NS = "http://www.w3.org/2000/svg";
const GOLD = [240, 210, 122], IVORY = [242, 240, 232];
const c01 = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => v * v * (3 - 2 * v);
const mix = (a, b, t) => a + (b - a) * t;

// keyframe: [cx, cy, w, h, rx, fill opacity, stroke opacity, colour 0 gold → 1 ivory, opacity]
// K0 understand · K1 define · K2 prioritize · K3 build (centre coordinates on a 640 × 520 board)
const U = (x, y) => [x, y, 14, 14, 7, 1, 0, 0, 1];         // user need
const B = (x, y) => [x, y, 14, 14, 1.5, 0, 1, 0, 1];       // business goal
const T = (x, y) => [x, y, 22, 6, 1, 1, 0, 1, 1];          // technical constraint
const N = (x, y) => [x, y, 6, 6, 3, 0, 0.5, 1, 0.5];       // noise
const gone = (k) => [k[0], k[1], k[2] * 0.6, k[3] * 0.6, k[4] * 0.6, k[5], k[6], k[7], 0];
const ROWS = [176, 228, 280, 332], LEN = [250, 186, 128, 78], FILL = [1, 0.7, 0.32, 0.16], LINE = [0, 0, 0.9, 0.7];
const bar = (g) => [236 + LEN[g] / 2, ROWS[g], LEN[g], 34, 3, FILL[g], LINE[g], 0, 1];
const ui = (x, y, w, h, rx, fo, so, col) => [x + w / 2, y + h / 2, w, h, rx, fo, so, col, 1];

// the eight signals that matter: two per priority group, and the part of the screen each one becomes
const KEPT = [
  [U(150, 140), U(254, 240), bar(0), ui(192, 148, 256, 104, 8, 1, 0, 0)],          // P1 · main content
  [B(470, 120), B(298, 240), bar(0), ui(192, 264, 110, 26, 13, 1, 0, 0)],          // P1 · primary action
  [U(230, 330), U(342, 240), bar(1), ui(192, 120, 256, 14, 4, 0.55, 0, 0)],        // P2 · header
  [T(520, 300), T(386, 240), bar(1), ui(310, 264, 88, 26, 13, 0, 0.9, 0)],         // P2 · secondary action
  [B(360, 200), B(254, 284), bar(2), ui(192, 306, 256, 22, 5, 0.12, 0, 1)],        // P3 · list
  [U(110, 390), U(298, 284), bar(2), ui(192, 336, 256, 22, 5, 0.12, 0, 1)],        // P3 · list
  [T(300, 430), T(342, 284), bar(3), ui(192, 366, 180, 22, 5, 0.08, 0, 1)],        // P4 · list
  [B(560, 420), B(386, 284), bar(3), ui(398, 371, 12, 12, 6, 0.5, 0, 0)],          // P4 · status
];
// signals that do not survive the definition, and plain noise
const DROPPED = [U(420, 380), B(200, 210), T(90, 250), U(540, 200), N(330, 90), N(60, 140), N(600, 330), N(250, 470)];
const ITEMS = KEPT.concat(DROPPED.map((k) => [k, gone(k), gone(k), gone(k)]));
// patterns found while understanding (indices into ITEMS)
const LINKS = [[0, 1], [0, 4], [4, 3], [2, 4], [2, 5], [6, 7], [6, 2], [1, 3]];
// the frame: the problem (define) → the value axis (prioritize) → the screen (build)
const FRAME = [[320, 262, 208, 112, 0], [320, 262, 208, 112, 0], [224, 271, 1, 214, 0], [320, 260, 288, 312, 16]];

function el(name, attrs, parent) {
  const n = document.createElementNS(NS, name);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  parent.appendChild(n);
  return n;
}

export function createHowArt(svg) {
  const shapes = el("g", {}, svg), links = el("g", { class: "how__art-links" }, svg);
  svg.insertBefore(links, shapes);
  const grid = el("g", { class: "how__art-grid" }, svg);
  svg.insertBefore(grid, links);
  for (let i = 0; i < 8; i++) el("line", { x1: 40 + i * 80, x2: 40 + i * 80, y1: 40, y2: 480 }, grid);
  const lines = LINKS.map(() => el("line", { pathLength: 1, "stroke-dasharray": 1 }, links));
  const rects = ITEMS.map(() => el("rect", {}, shapes));
  const frame = el("rect", { class: "how__art-frame", pathLength: 1, "stroke-dasharray": 1 }, svg);
  const marks = el("path", { class: "how__art-marks" }, svg);
  const q = (s) => svg.querySelector(s);
  const legend = q(".how__art-legend"), problem = q(".how__art-problem"), ranks = q(".how__art-ranks");
  // the check goes on the finished screen, so it is drawn over it
  svg.appendChild(q(".how__art-check"));
  const loop = q(".how__art-loop"), arc = q(".how__art-arc"), arcLine = arc.firstElementChild, arrow = arc.lastElementChild, check = q(".how__art-check");

  // value of keyframe track `ks` at wheel position p
  const at = (ks, p) => {
    const k = Math.min(2, Math.floor(p)), f = ease(c01(p - k)), a = ks[k], b = ks[k + 1];
    return a.map((v, i) => mix(v, b[i], f));
  };

  return function render(u, p) {
    // the layout grid appears when order does (from define on)
    grid.style.opacity = (0.07 * c01(p)).toFixed(3);
    const pos = ITEMS.map((ks, i) => {
      const [cx, cy, w, h, rx, fo, so, col, op] = at(ks, p);
      const born = c01((u - 0.05 - i * 0.025) / 0.18);                 // signals appear one by one
      const c = GOLD.map((g, j) => Math.round(mix(g, IVORY[j], col))).join(",");
      const r = rects[i];
      r.setAttribute("x", (cx - w / 2).toFixed(1)); r.setAttribute("y", (cy - h / 2).toFixed(1));
      r.setAttribute("width", w.toFixed(1)); r.setAttribute("height", h.toFixed(1)); r.setAttribute("rx", rx.toFixed(1));
      r.setAttribute("fill", `rgba(${c},${fo.toFixed(2)})`); r.setAttribute("stroke", `rgba(${c},${so.toFixed(2)})`);
      r.style.opacity = (op * born).toFixed(3);
      return [cx, cy];
    });
    // patterns: links draw in while understanding, then dissolve as the signals converge
    const keep = 1 - c01((p - 0.15) / 0.45);
    lines.forEach((ln, j) => {
      const [a, b] = LINKS[j];
      ln.setAttribute("x1", pos[a][0].toFixed(1)); ln.setAttribute("y1", pos[a][1].toFixed(1));
      ln.setAttribute("x2", pos[b][0].toFixed(1)); ln.setAttribute("y2", pos[b][1].toFixed(1));
      ln.style.strokeDashoffset = (1 - c01((u - 0.25 - j * 0.04) / 0.2)).toFixed(3);
      ln.style.opacity = keep.toFixed(3);
    });
    // the frame draws itself around the problem, becomes the value axis, then the screen
    const [fx, fy, fw, fh, frx] = at(FRAME, p);
    frame.setAttribute("x", (fx - fw / 2).toFixed(1)); frame.setAttribute("y", (fy - fh / 2).toFixed(1));
    frame.setAttribute("width", fw.toFixed(1)); frame.setAttribute("height", fh.toFixed(1)); frame.setAttribute("rx", frx.toFixed(1));
    const fd = c01((p - 0.35) / 0.55);
    frame.style.strokeDashoffset = (1 - fd).toFixed(3);
    frame.style.opacity = c01(fd * 8).toFixed(3);
    // crop marks and label only while it is the problem being defined
    const def = c01(1 - Math.abs(p - 1) * 1.6);
    const x0 = fx - fw / 2 - 8, y0 = fy - fh / 2 - 8, x1 = fx + fw / 2 + 8, y1 = fy + fh / 2 + 8, m = 10;
    marks.setAttribute("d", `M${x0} ${y0 + m}V${y0}H${x0 + m}M${x1 - m} ${y0}H${x1}V${y0 + m}M${x1} ${y1 - m}V${y1}H${x1 - m}M${x0 + m} ${y1}H${x0}V${y1 - m}`);
    marks.style.opacity = def.toFixed(3);
    problem.style.opacity = def.toFixed(3);
    legend.style.opacity = (c01((u - 0.1) / 0.2) * (1 - c01((p - 0.3) / 0.3))).toFixed(3);
    ranks.style.opacity = (c01((p - 1.5) / 0.5) * (1 - c01((p - 2.5) / 0.4))).toFixed(3);
    // build: a validate → iterate loop closes the cycle, and the main content gets its check
    const lp = c01((u - 3.3) / 0.4);
    loop.style.opacity = lp.toFixed(3);
    arcLine.style.strokeDashoffset = (1 - lp).toFixed(3);
    arrow.style.opacity = c01((lp - 0.85) / 0.15).toFixed(3);
    arc.style.transform = `rotate(${(c01((u - 3.7) / 0.3) * 120).toFixed(1)}deg)`;
    const ck = c01((u - 3.6) / 0.25);
    check.style.strokeDashoffset = (1 - ck).toFixed(3);
    check.style.opacity = c01(ck * 8).toFixed(3);
  };
}
