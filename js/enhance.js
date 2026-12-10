/**
 * Progressive-enhancement layer: scroll reveal, scrollspy, floating actions,
 * reading time + TOC spy (case pages), copy-to-clipboard.
 * Runs after components.js has injected the header/footer.
 * Everything here is additive — if a piece fails, the page still works.
 */
(function () {
  const page = document.body.dataset.page;
  const lang = document.documentElement.lang === "en" ? "en" : "es";
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const strings =
    lang === "en"
      ? {
          backToTop: "Back to top",
          contact: "Contact",
          talk: "Let's talk",
          book: "Book 15 min",
          about: "About me",
          cv: "View CV",
          reading: "Reading",
          copied: "Copied",
        }
      : {
          backToTop: "Volver arriba",
          contact: "Contactar",
          talk: "Hablemos",
          book: "Agendar 15 min",
          about: "Sobre mí",
          cv: "Ver CV",
          reading: "Lectura",
          copied: "Copiado",
        };

  const homePage = lang === "es" ? "index-es.html" : "index.html";
  const contactHref = page === "home" ? "#contacto" : `${homePage}#contacto`;

  /* ---------------------------------------------------------------------
   * Scroll reveal — global motion system.
   * HTML carries the intent (.reveal / .reveal-title / .reveal-visual /
   * .reveal-group > .stagger-item); this only wires up the mask-title
   * line split and the IntersectionObserver activation. Content is never
   * permanently hidden: if JS or IO is unavailable, everything is shown.
   * ------------------------------------------------------------------- */
  function splitTitleLines(el) {
    if (el.dataset.split === "1") return;
    const text = el.textContent.trim().replace(/\s+/g, " ");
    const words = text.split(" ").filter(Boolean);
    if (words.length < 2) return; // nothing meaningful to split

    // Measure line breaks on the actual continuous text run (not separate
    // word spans): splitting words into sibling <span> + text-node pairs can
    // shape/wrap a hair differently than the final single text node once
    // reassembled, which occasionally let a word "fit" during measurement
    // and then wrap inside its own locked-in line. Range() over the real
    // text node sidesteps that mismatch entirely.
    el.textContent = text;
    const textNode = el.firstChild;
    const range = document.createRange();
    const lines = [];
    let lineStart = 0;
    let lastTop = null;
    let pos = 0;
    words.forEach((word) => {
      const start = pos;
      const end = start + word.length;
      pos = end + 1; // skip the following space
      range.setStart(textNode, start);
      range.setEnd(textNode, end);
      const top = range.getBoundingClientRect().top;
      if (lastTop === null) lastTop = top;
      if (top !== lastTop) {
        lines.push(text.slice(lineStart, start).trim());
        lineStart = start;
        lastTop = top;
      }
    });
    lines.push(text.slice(lineStart).trim());

    el.textContent = "";
    lines.forEach((lineText, i) => {
      const mask = document.createElement("span");
      mask.className = "reveal-line-mask";
      const inner = document.createElement("span");
      inner.className = "reveal-line-inner";
      inner.style.transitionDelay = `${i * 70}ms`;
      inner.textContent = lineText;
      mask.appendChild(inner);
      el.appendChild(mask);
    });

    el.dataset.split = "1";
    el.classList.add("is-split");
    applyGlow(el);
    // once the lines have slid in, drop the clipping so nothing (descenders, glow) gets cut
    const unclipAll = () => setTimeout(() => el.classList.add("is-revealed"), 1300);
    if (el.classList.contains("is-visible") || prefersReducedMotion) unclipAll();
    else new MutationObserver((list, obs) => {
      if (el.classList.contains("is-visible")) { obs.disconnect(); unclipAll(); }
    }).observe(el, { attributes: true, attributeFilter: ["class"] });
  }

  // One glowing word per screen (data-glow on the title), like the banner's "builder"
  function applyGlow(el) {
    const word = el.dataset.glow;
    if (!word) return;
    const re = new RegExp("(^|\\s)(" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?=[\\s.,;:!?]|$)", "i");
    const inners = el.querySelectorAll(".reveal-line-inner");
    for (const inner of inners) {
      const m = inner.textContent.match(re);
      if (!m) continue;
      const i = m.index + m[1].length;
      const txt = inner.textContent;
      inner.textContent = "";
      inner.append(txt.slice(0, i));
      const s = document.createElement("span");
      s.className = "glow-word";
      s.textContent = txt.slice(i, i + m[2].length);
      inner.append(s, txt.slice(i + m[2].length));
      break;
    }
    // the line masks clip the glow during the reveal; let it breathe afterwards
    const unclip = () => setTimeout(() => el.classList.add("is-revealed"), 1300);
    if (el.classList.contains("is-visible") || prefersReducedMotion) unclip();
    else new MutationObserver((list, obs) => {
      if (el.classList.contains("is-visible")) { obs.disconnect(); unclip(); }
    }).observe(el, { attributes: true, attributeFilter: ["class"] });
  }

  /* Structural groups: rather than hand-tagging every paragraph, card and
   * figure across every page with .stagger-item, we recognize the site's
   * existing containers and reveal their direct children in sequence.
   * Adding a new case study or section automatically inherits the same
   * rhythm — nothing to remember to tag by hand. */
  const AUTO_GROUPS = [
    { container: ".case-section", items: "h2, h3, p, ul, ol, figure, blockquote, table, .callout", step: 90 },
    { container: ".evidence-flow", items: ".evidence-flow__step, .evidence-flow__arrow", step: 100 },
    { container: ".card-grid", items: ".project-card", step: 90 },
    { container: ".capability-grid", items: ".capability-card", step: 70 },
    { container: ".cv-section", items: ".cv-item, .tag-list", step: 70 },
  ];

  function directChildren(el, selector) {
    return Array.from(el.children).filter((child) => child.matches(selector));
  }

  function revealFamilyFor(el) {
    if (el.tagName === "FIGURE" || el.classList.contains("case-figure")) return "reveal-visual";
    return "reveal";
  }

  function prepareAutoGroups() {
    const groups = [];
    AUTO_GROUPS.forEach(({ container, items, step }) => {
      document.querySelectorAll(container).forEach((group) => {
        const children = directChildren(group, items);
        if (!children.length) return;
        children.forEach((child) => {
          if (!child.classList.contains("reveal") && !child.classList.contains("reveal-visual")) {
            child.classList.add(revealFamilyFor(child));
          }
        });
        group.classList.add("reveal-group");
        groups.push({ el: group, children, step });
      });
    });
    return groups;
  }

  function showAllRevealTargets() {
    document
      .querySelectorAll(".reveal, .reveal-title, .reveal-visual")
      .forEach((el) => el.classList.add("is-visible"));
  }

  /* ---------------------------------------------------------------------
   * Media frames: wraps every case figure and card image in one fixed 16:9
   * frame; the image fills it (object-fit: cover), so every image has the
   * same size, radius and border. Without JS images render as before.
   * ------------------------------------------------------------------- */
  function initMediaFrames() {
    document.querySelectorAll(".case-figure img, .project-card__image").forEach((img) => {
      if (img.closest(".media-frame")) return;
      const frame = document.createElement("span");
      frame.className = "media-frame";
      img.parentNode.insertBefore(frame, img);
      frame.appendChild(img);
    });
  }

  /* ---------------------------------------------------------------------
   * Hero mesh — "research becomes product".
   * A subtle 3D wireframe surface (the research). Signals appear across it
   * and travel along the grid lines node by node toward one point, lighting
   * the vertices they pass. Each arrival brightens the point, lifts the
   * surface a little more and strengthens the vertical line rising from it:
   * evidence accumulating into a decision. Runs only while visible; a calm
   * static frame is drawn under prefers-reduced-motion.
   * ------------------------------------------------------------------- */
  // 01 · 02 · 03 — marks each step in turn, the connector filling toward the next
  function initSteps() {
    const list = document.querySelector(".hero__steps");
    if (!list) return;
    const items = Array.from(list.children);
    if (!items.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      items.forEach((el) => el.classList.add("is-done"));
      return;
    }
    const STEP = 2400;
    let i = -1, timer = 0, visible = false;
    list.classList.add("is-animated");
    list.style.setProperty("--step-ms", STEP + "ms");
    function tick() {
      i = (i + 1) % (items.length + 1);           // extra beat: all done, then restart
      if (i === 0) {                               // reset fills so step 1 animates again
        items.forEach((el) => el.classList.remove("is-active", "is-done"));
        void list.offsetWidth;
      }
      items.forEach((el, k) => {
        el.classList.toggle("is-active", k === i);
        el.classList.toggle("is-done", k < i);
      });
      timer = setTimeout(tick, i === items.length ? STEP * 0.8 : STEP);
    }
    function start() { if (!timer) { tick(); } }
    function stop() { clearTimeout(timer); timer = 0; }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        visible && !document.hidden ? start() : stop();
      }, { threshold: 0.4 }).observe(list);
      document.addEventListener("visibilitychange", () => { document.hidden ? stop() : visible && start(); });
    } else start();
  }

  // Hero — isometric "blueprint city": research draws the plot, then a block is built and lights up
  function initHeroCity() {
    const hero = document.querySelector(".hero");
    if (!hero || hero.querySelector(".hero__mesh")) return;
    const canvas = document.createElement("canvas");
    canvas.className = "hero__mesh hero__city";
    canvas.setAttribute("aria-hidden", "true");
    hero.prepend(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const LINE = "rgba(242, 240, 232, 0.085)";
    const GROUND = "rgba(242, 240, 232, 0.025)";
    const F_TOP = "#16140f", F_L = "#12100c", F_R = "#0f0d0a";
    let w = 0, h = 0, TW = 46, ox = 0, oy = 0, UH = 15;
    let items = [], plots = [], raf = 0, running = false, last = 0;
    let cycle = { plot: 0, t0: 0 };

    // seeded random so the city doesn't reshuffle on every resize
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const iso = (i, j) => [ox + (i - j) * TW / 2, oy + (i + j) * TW / 4];

    // Buildings that get "built" at the focal plot: [di, dj, height] per block.
    // A stepped footprint with different heights, not a single box.
    const SHAPES_L = [
      [[0, 0, 6], [1, 0, 4], [0, 1, 4], [2, 0, 2], [1, 1, 2], [0, 2, 2], [2, 1, 1], [1, 2, 1]],
      [[0, 0, 2], [1, 0, 2], [2, 0, 5], [0, 1, 3], [1, 1, 1], [0, 2, 4], [2, 1, 2]],
    ];
    const SHAPES_S = [
      [[0, 0, 3], [1, 0, 2], [0, 1, 2], [1, 1, 1]],
      [[0, 0, 1], [1, 0, 3], [0, 1, 2], [1, 1, 1]],
    ];
    let shapes = SHAPES_L, anchor = null;

    function build() {
      seed = 7;
      items = []; plots = [];
      shapes = w < 720 ? SHAPES_S : SHAPES_L;
      const span = Math.ceil((w + h * 2) / TW) + 4;
      // focal point on screen (where the product "appears")
      // building in the middle of the panorama, always above the text block
      const copy = hero.querySelector(".hero__copy");
      const room = copy ? copy.getBoundingClientRect().top - canvas.getBoundingClientRect().top : h * 0.5;
      const fx = w * 0.5;
      const hdr = document.getElementById("site-header");
      const top = hdr ? Math.max(0, hdr.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top) : 0;
      // centre the building in the free band between the navbar and the text
      const fy = w < 720
        ? top + Math.min((h - top) * 0.17, 170)
        : Math.max(top + 6 * UH + 24, Math.min(top + (room - top) * 0.62, room - TW * 1.6));
      const cells = [];
      for (let j = -span; j < span; j++) for (let i = -span; i < span; i++) {
        const [x, y] = iso(i + 0.5, j + 0.5);
        if (x < -TW || x > w + TW || y < -TW * 2 || y > h + TW * 2) continue;
        cells.push({ i, j, x, y, d: Math.hypot(x - fx, (y - fy) * 1.6) });
      }
      cells.sort((a, b) => a.d - b.d);
      anchor = cells.length ? { i: cells[0].i, j: cells[0].j } : { i: 0, j: 0 };
      // keep the footprint (of every shape) and the cells in front of it clear
      const reserved = new Set();
      shapes.forEach((shape) => shape.forEach(([a, b]) => {
        [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2]].forEach(([x, y]) => reserved.add((anchor.i + a + x) + "," + (anchor.j + b + y)));
      }));
      // cells where small cubes can surface from the mesh: away from the building and the text
      const copyTop = room;
      spots = cells.filter((c) => !reserved.has(c.i + "," + c.j) && c.d > TW * 4.2 && c.y > top + TW * 0.6 && c.y < copyTop - TW * 0.4);
      focus = [fx, fy];
      buildMesh();
    }

    // The mesh: the isometric grid drawn once to an offscreen canvas, with nodes at the
    // crossings and a radial fade, so it reads strongest around the building.
    let meshCv = null, spots = [], focus = [0, 0], ghosts = [], nextGhost = 0;
    function buildMesh() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      meshCv = meshCv || document.createElement("canvas");
      meshCv.width = Math.round(w * dpr); meshCv.height = Math.round(h * dpr);
      const m = meshCv.getContext("2d");
      m.setTransform(dpr, 0, 0, dpr, 0, 0);
      m.clearRect(0, 0, w, h);
      const span = Math.ceil((w + h * 2) / TW) + 4;
      m.lineWidth = 1; m.strokeStyle = "rgba(242, 240, 232, 0.16)"; m.beginPath();
      for (let k = -span; k <= span; k++) {
        const a = iso(k, -span), b = iso(k, span); m.moveTo(a[0], a[1]); m.lineTo(b[0], b[1]);
        const c = iso(-span, k), d = iso(span, k); m.moveTo(c[0], c[1]); m.lineTo(d[0], d[1]);
      }
      m.stroke();
      m.fillStyle = "rgba(242, 240, 232, 0.42)";
      for (let j = -span; j <= span; j++) for (let i = -span; i <= span; i++) {
        const [x, y] = iso(i, j);
        if (x < -2 || x > w + 2 || y < -2 || y > h + 2) continue;
        m.fillRect(x - 1, y - 1, 2, 2);
      }
      // radial fade: full around the building, never below ~30% so the panorama stays wide
      m.globalCompositeOperation = "destination-in";
      const R = Math.hypot(Math.max(focus[0], w - focus[0]), Math.max(focus[1], h - focus[1]));
      const g = m.createRadialGradient(focus[0], focus[1], TW * 1.5, focus[0], focus[1], R);
      g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.45, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0.28)");
      m.fillStyle = g; m.fillRect(0, 0, w, h);
      // a faint warm glow on the plot where the building rises
      m.globalCompositeOperation = "source-over";
      const g2 = m.createRadialGradient(focus[0], focus[1], 0, focus[0], focus[1], TW * 4);
      g2.addColorStop(0, "rgba(240, 210, 122, 0.06)"); g2.addColorStop(1, "rgba(240, 210, 122, 0)");
      m.fillStyle = g2; m.fillRect(0, 0, w, h);
    }

    // small cubes that surface from the mesh and sink back, here and there
    const G_UP = 900, G_HOLD = 1600, G_DOWN = 900, G_LIFE = G_UP + G_HOLD + G_DOWN;
    function updateGhosts(now) {
      ghosts = ghosts.filter((g) => now - g.t0 < G_LIFE);
      const maxG = w < 720 ? 3 : 7;
      if (now >= nextGhost && ghosts.length < maxG && spots.length) {
        const s = spots[Math.floor(Math.random() * spots.length)];
        if (!ghosts.some((g) => Math.abs(g.i - s.i) + Math.abs(g.j - s.j) < 3)) {
          ghosts.push({ i: s.i, j: s.j, hgt: 1 + Math.floor(Math.random() * 3), t0: now });
        }
        nextGhost = now + 350 + Math.random() * 500;
      }
    }
    function drawGhost(g, now) {
      const t = now - g.t0;
      const r = t < G_UP ? ease(t / G_UP) : t < G_UP + G_HOLD ? 1 : 1 - ease((t - G_UP - G_HOLD) / G_DOWN);
      if (r <= 0.01) return;
      const a = 0.1 + 0.22 * r;
      const { N, E, S, W } = corners(g.i, g.j, 0.04);
      poly([N, E, S, W], `rgba(240, 210, 122, ${0.05 * r})`, `rgba(240, 210, 122, ${0.3 * r})`);   // the cell lights up on the mesh
      drawBox({ i: g.i, j: g.j, win: false }, g.hgt * UH * r, `rgba(242, 240, 232, ${a})`, [`rgba(30, 27, 21, ${0.9 * r})`, `rgba(22, 20, 15, ${0.9 * r})`, `rgba(18, 16, 12, ${0.9 * r})`], null, 0.04);
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      TW = w < 600 ? 44 : 62; UH = TW * 0.34;
      ox = w * 0.5; oy = -h * 0.35;
      build();
    }

    function poly(pts, fill, stroke) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
    }
    const up = (p, z) => [p[0], p[1] - z];

    function corners(i, j, m) {
      return { N: iso(i + m, j + m), E: iso(i + 1 - m, j + m), S: iso(i + 1 - m, j + 1 - m), W: iso(i + m, j + 1 - m) };
    }

    function drawBox(it, z, stroke, faces, glow, inset) {
      const { N, E, S, W } = corners(it.i, it.j, inset == null ? 0.1 : inset);
      const Nz = up(N, z), Ez = up(E, z), Sz = up(S, z), Wz = up(W, z);
      if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 18; }
      poly([W, S, Sz, Wz], faces[1], stroke);
      poly([S, E, Ez, Sz], faces[2], stroke);
      poly([Nz, Ez, Sz, Wz], faces[0], stroke);
      ctx.shadowBlur = 0;
      if (it.win && z > UH * 1.5) {             // a few buildings with windows, like the banner
        ctx.strokeStyle = stroke;
        for (let a = 0; a < 3; a++) for (let b = 0; b < Math.floor(z / UH) - 1; b++) {
          const t0 = 0.2 + a * 0.22, zz = UH * (b + 0.6);
          const p = [S[0] + (E[0] - S[0]) * t0, S[1] + (E[1] - S[1]) * t0 - zz];
          const q = [S[0] + (E[0] - S[0]) * (t0 + 0.14), S[1] + (E[1] - S[1]) * (t0 + 0.14) - zz];
          poly([p, q, up(q, UH * 0.45), up(p, UH * 0.45)], null, stroke);
        }
      }
    }

    function drawHouse(it) {
      const { N, E, S, W } = corners(it.i, it.j, 0.16);
      const z = UH * 1.1, rz = UH * 0.9;
      const Ez = up(E, z), Sz = up(S, z), Wz = up(W, z), Nz = up(N, z);
      const A = up([(Nz[0] + Wz[0]) / 2, (Nz[1] + Wz[1]) / 2], rz);
      const B = up([(Ez[0] + Sz[0]) / 2, (Ez[1] + Sz[1]) / 2], rz);
      poly([W, S, Sz, Wz], F_L, LINE);
      poly([S, E, Ez, Sz], F_R, LINE);
      poly([Nz, Ez, B, A], F_TOP, LINE);
      poly([Wz, Sz, B, A], F_TOP, LINE);
      poly([Sz, Ez, B], F_R, LINE);
    }

    function drawTree(it) {
      const [x, y] = iso(it.i + 0.5, it.j + 0.5);
      const th = TW * 0.5, tw = TW * 0.11;
      poly([[x - tw, y], [x + tw, y], [x, y - th]], F_L, LINE);
    }

    function drawGround() {
      ctx.strokeStyle = GROUND; ctx.beginPath();
      const span = Math.ceil((w + h * 2) / TW) + 4;
      for (let k = -span; k <= span; k++) {
        const a = iso(k, -span), b = iso(k, span); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        const c = iso(-span, k), d = iso(span, k); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
      }
      ctx.stroke();
    }

    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const PLAN = 1800, STAG = 260, RISE = 900, HOLD = 2600, FADE = 900;
    const cycleLen = (n) => PLAN + STAG * (n - 1) + RISE + HOLD + FADE;

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (now - last < 33) return;                  // ~30fps is plenty for this
      last = now;
      render(now);
    }

    // outline of the footprint: the grid edges not shared by two cells of the building
    function perimeter(shape) {
      const set = new Set(shape.map(([a, b]) => a + "," + b));
      const has = (a, b) => set.has(a + "," + b);
      const edges = [];
      shape.forEach(([a, b]) => {
        if (!has(a, b - 1)) edges.push([[a, b], [a + 1, b]]);
        if (!has(a + 1, b)) edges.push([[a + 1, b], [a + 1, b + 1]]);
        if (!has(a, b + 1)) edges.push([[a + 1, b + 1], [a, b + 1]]);
        if (!has(a - 1, b)) edges.push([[a, b + 1], [a, b]]);
      });
      const cx = shape.reduce((s, [a]) => s + a + 0.5, 0) / shape.length;
      const cy = shape.reduce((s, [, b]) => s + b + 0.5, 0) / shape.length;
      const ang = ([[x1, y1], [x2, y2]]) => Math.atan2((y1 + y2) / 2 - cy, (x1 + x2) / 2 - cx);
      edges.sort((p, q) => ang(p) - ang(q));       // sweep around the plot
      const corners = new Map();
      edges.forEach((ed) => ed.forEach(([x, y]) => corners.set(x + "," + y, [x, y])));
      return { edges, corners: [...corners.values()] };
    }

    function render(now) {
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      if (meshCv) ctx.drawImage(meshCv, 0, 0, w, h);
      if (!reduce) { updateGhosts(now); ghosts.sort((p, q) => (p.i + p.j) - (q.i + q.j)).forEach((g) => drawGhost(g, now)); }
      const shape = shapes[cycle.plot % shapes.length];
      let t = reduce ? cycleLen(shape.length) - HOLD - FADE + 200 : now - cycle.t0;
      if (!reduce && t > cycleLen(shape.length)) { cycle.plot = (cycle.plot + 1) % shapes.length; cycle.t0 = now; t = 0; }
      const cur = shapes[cycle.plot % shapes.length];
      const total = cycleLen(cur.length);
      const plan = clamp01(t / PLAN);
      const fade = clamp01((t - (total - FADE)) / FADE);
      const lit = 1 - fade;
      const { edges, corners } = perimeter(cur);
      const P = (x, y) => iso(anchor.i + x, anchor.j + y);

      // 1 · research = the plan: the perimeter is traced on the ground, then the inner grid
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = `rgba(240, 210, 122, ${(0.15 + 0.6 * plan) * lit})`;
      const shown = edges.length * plan;
      edges.forEach(([[x1, y1], [x2, y2]], k) => {
        const f = clamp01(shown - k);
        if (f <= 0) return;
        const a = P(x1, y1), b = P(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      });
      if (plan > 0.6) {
        ctx.setLineDash([2, 5]);
        ctx.strokeStyle = `rgba(240, 210, 122, ${0.22 * clamp01((plan - 0.6) / 0.4) * lit})`;
        cur.forEach(([a, b]) => poly([P(a, b), P(a + 1, b), P(a + 1, b + 1), P(a, b + 1)], null, ctx.strokeStyle));
      }
      ctx.restore();

      const scene = [];
      cur.forEach(([a, b, hh], k) => scene.push({ t: "active", i: anchor.i + a, j: anchor.j + b, hgt: hh, k }));
      scene.sort((p, q) => (p.i + p.j) - (q.i + q.j) || p.i - q.i);
      for (const it of scene) {
        if (it.t === "box") drawBox(it, it.hgt * UH, LINE, [F_TOP, F_L, F_R]);
        else if (it.t === "house") drawHouse(it);
        else if (it.t === "tree") drawTree(it);
        else drawBlock(it, t, lit);
      }

      // vertical construction guides at the outer corners, until the blocks are up
      const riseEnd = PLAN + STAG * (cur.length - 1) + RISE;
      const gA = clamp01(plan * 1.4) * (1 - clamp01((t - PLAN) / (riseEnd - PLAN)));
      if (gA > 0) {
        const maxH = Math.max(...cur.map((c) => c[2])) * UH * 1.25;
        ctx.save(); ctx.setLineDash([3, 5]);
        ctx.strokeStyle = `rgba(240, 210, 122, ${0.4 * gA})`;
        corners.forEach(([x, y]) => {
          const p = P(x, y);
          ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - maxH * clamp01(plan * 1.2)); ctx.stroke();
        });
        ctx.restore();
      }

      // 3 · dashed ring over the tallest block once the building stands
      if (t > riseEnd && lit > 0) {
        const top = cur.reduce((m, c) => (c[2] > m[2] ? c : m), cur[0]);
        const c = up(P(top[0] + 0.5, top[1] + 0.5), top[2] * UH);
        ctx.save(); ctx.setLineDash([2, 4]);
        ctx.strokeStyle = `rgba(240, 210, 122, ${0.45 * lit * clamp01((t - riseEnd) / 400)})`;
        ctx.beginPath(); ctx.arc(c[0], c[1], TW * 0.6, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // 2 · build = each block rises in turn, lit, to its own height
    function drawBlock(it, t, lit) {
      const r = ease(clamp01((t - PLAN - it.k * STAG) / RISE));
      if (r <= 0) return;
      const H = it.hgt * UH * r;
      const a = 0.25 + 0.75 * lit;
      const edge = `rgba(255, 226, 150, ${0.12 + 0.7 * lit})`;
      const faces = lit > 0.05 ? [`rgba(70, 58, 28, ${a})`, `rgba(48, 40, 20, ${a})`, `rgba(38, 32, 16, ${a})`] : [F_TOP, F_L, F_R];
      drawBox({ i: it.i, j: it.j, win: false }, H, edge, faces, lit > 0.2 ? `rgba(255, 205, 100, ${0.45 * lit})` : null, 0.04);
    }

    function start() { if (running || reduce) return; running = true; cycle.t0 = performance.now(); raf = requestAnimationFrame(frame); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    resize();
    render(performance.now());
    window.addEventListener("resize", () => { resize(); render(performance.now()); });
    if (reduce) return;
    if ("IntersectionObserver" in window) {
      let vis = false;
      new IntersectionObserver((e) => { vis = e[0].isIntersecting; vis && !document.hidden ? start() : stop(); }).observe(hero);
      document.addEventListener("visibilitychange", () => (document.hidden ? stop() : vis && start()));
    } else start();
  }

  /* ---------------------------------------------------------------------
   * "How I work": a sticky panel that narrates the 3 phases as you scroll.
   * The drawing is scrubbed by scroll: signals appear on the mesh (understand),
   * the noise drops and a footprint is marked (prioritize), blocks rise (build).
   * ------------------------------------------------------------------- */
  function initHow() {
    const sec = document.querySelector(".how");
    if (!sec) return;
    const track = sec.querySelector(".how__track");
    const steps = Array.from(sec.querySelectorAll(".how__step"));
    const caps = Array.from(sec.querySelectorAll(".how__cap > span"));
    const bar = sec.querySelector(".how__rail i");
    const count = sec.querySelector(".how__count b");
    const canvas = sec.querySelector(".how__canvas");
    const ctx = canvas && canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const short = window.matchMedia("(max-height: 600px)");      // landscape phones: no sticky panel
    const isStatic = () => reduce || short.matches;

    // footprint [di, dj, height], from the hero building
    const SHAPE = [[0, 0, 6], [1, 0, 4], [0, 1, 4], [2, 0, 2], [1, 1, 2], [0, 2, 2], [2, 1, 1], [1, 2, 1]];
    const NOISE = [[-3, -1], [4, -2], [-2, 4], [5, 3], [-4, 2], [3, 5], [1, -3], [-1, -4], [6, 0], [-3, 6]];
    const sig = SHAPE.map(([a, b], k) => ({ a, b, at: 0.12 + k * 0.1, keep: true }))
      .concat(NOISE.map(([a, b], k) => ({ a, b, at: 0.06 + k * 0.085, keep: false })))
      .sort((p, q) => p.at - q.at);
    let w = 0, h = 0, TW = 50, UH = 17, ox = 0, oy = 0, prog = reduce ? 1 : 0, phase = -1;
    const iso = (i, j) => [ox + (i - j) * TW / 2, oy + (i + j) * TW / 4];
    const up = (p, z) => [p[0], p[1] - z];
    const c01 = (v) => Math.max(0, Math.min(1, v));
    const ease = (v) => 1 - Math.pow(1 - v, 3);
    function poly(pts, fill, stroke) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
    }
    function resize() {
      if (!ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      TW = Math.max(30, Math.min(w / 9, h / 5.2)); UH = TW * 0.34;
      ox = w / 2 - TW * 0; oy = h * 0.62 - TW * 0.75;     // footprint centred, room above for the blocks
      draw();
    }
    function draw() {
      if (!ctx || !w) return;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      const p1 = c01(prog * 4), pD = c01(prog * 4 - 1), p2 = c01(prog * 4 - 2), p3 = c01(prog * 4 - 3);
      // mesh with a radial fade
      const R = Math.max(w, h) * 0.62, [cx, cy] = iso(1.5, 1.5);
      const span = Math.ceil(Math.max(w, h) / TW) + 3;
      for (let k = -span; k <= span; k++) {
        [[iso(k, -span), iso(k, span)], [iso(-span, k), iso(span, k)]].forEach(([a, b]) => {
          ctx.strokeStyle = "rgba(242, 240, 232, 0.09)"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        });
      }
      const vg = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R);
      vg.addColorStop(0, "rgba(19, 17, 13, 0)"); vg.addColorStop(1, "rgba(19, 17, 13, 1)");
      ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);

      // 1 · understand: signals light up across the mesh
      sig.forEach((s) => {
        const a = c01((p1 - s.at) / 0.12);
        if (a <= 0) return;
        const drop = s.keep ? c01((p2 - 0.15) / 0.4) : c01(pD / 0.45);   // 2 · define: the noise drops out; 3 · the kept signals become cells
        const alpha = a * (1 - drop);
        if (alpha <= 0.01) return;
        const [x, y] = iso(s.a + 0.5, s.b + 0.5);
        const fresh = 1 - c01((p1 - s.at - 0.12) / 0.25);
        if (fresh > 0) { ctx.strokeStyle = `rgba(240, 210, 122, ${0.5 * fresh * alpha})`; ctx.beginPath(); ctx.arc(x, y, 4 + (1 - fresh) * TW * 0.35, 0, Math.PI * 2); ctx.stroke(); }
        ctx.fillStyle = s.keep ? `rgba(240, 210, 122, ${0.95 * alpha})` : `rgba(242, 240, 232, ${0.75 * alpha})`;
        ctx.beginPath(); ctx.arc(x, y, s.keep ? 3.2 : 2.6, 0, Math.PI * 2); ctx.fill();
      });

      // 2 · define: the problem is framed — a dashed outline closes around the signals that matter
      if (pD > 0) {
        const set = new Set(SHAPE.map(([a, b]) => a + "," + b)), has = (a, b) => set.has(a + "," + b);
        const edges = [];
        SHAPE.forEach(([a, b]) => {
          if (!has(a, b - 1)) edges.push([[a, b], [a + 1, b]]);
          if (!has(a + 1, b)) edges.push([[a + 1, b], [a + 1, b + 1]]);
          if (!has(a, b + 1)) edges.push([[a + 1, b + 1], [a, b + 1]]);
          if (!has(a - 1, b)) edges.push([[a, b + 1], [a, b]]);
        });
        const shown = edges.length * c01((pD - 0.25) / 0.6);
        const fadeOut = 1 - c01(p3 * 1.5);
        ctx.save(); ctx.setLineDash([5, 5]); ctx.lineWidth = 1.2;
        ctx.strokeStyle = `rgba(240, 210, 122, ${0.75 * fadeOut})`;
        edges.forEach(([[x1, y1], [x2, y2]], k) => {
          const f = c01(shown - k); if (f <= 0) return;
          const A = iso(x1, y1), B = iso(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f);
          ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
        });
        ctx.restore();
      }

      // 3 · prioritize: the cells inside the outline are numbered in order
      SHAPE.forEach(([a, b], k) => {
        const f = c01((p2 - 0.2 - k * 0.07) / 0.2);
        if (f <= 0) return;
        const fade = 1 - c01(p3 * 1.4);
        poly([iso(a, b), iso(a + 1, b), iso(a + 1, b + 1), iso(a, b + 1)], `rgba(240, 210, 122, ${0.1 * f})`, `rgba(240, 210, 122, ${(0.15 + 0.35 * f) * (0.4 + 0.6 * fade)})`);
        if (fade > 0.05) {
          const [x, y] = iso(a + 0.5, b + 0.5);
          ctx.fillStyle = `rgba(240, 210, 122, ${0.85 * f * fade})`;
          ctx.font = `600 ${Math.round(TW * 0.2)}px "JetBrains Mono", monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(k + 1), x, y + TW * 0.02);
        }
      });

      // 4 · build: blocks rise in priority order, back to front for drawing
      const order = SHAPE.map((s, k) => ({ s, k })).sort((p, q) => (p.s[0] + p.s[1]) - (q.s[0] + q.s[1]) || p.s[0] - q.s[0]);
      order.forEach(({ s: [a, b, hh], k }) => {
        const r = ease(c01((p3 - k * 0.07) / 0.35));
        if (r <= 0) return;
        const z = hh * UH * r, m = 0.04;
        const N = iso(a + m, b + m), E = iso(a + 1 - m, b + m), S = iso(a + 1 - m, b + 1 - m), W = iso(a + m, b + 1 - m);
        const edge = "rgba(255, 226, 150, 0.85)";
        ctx.shadowColor = "rgba(255, 205, 100, 0.4)"; ctx.shadowBlur = 16;
        poly([W, S, up(S, z), up(W, z)], "rgba(48, 40, 20, 0.97)", edge);
        poly([S, E, up(E, z), up(S, z)], "rgba(38, 32, 16, 0.97)", edge);
        poly([up(N, z), up(E, z), up(S, z), up(W, z)], "rgba(70, 58, 28, 0.97)", edge);
        ctx.shadowBlur = 0;
      });
    }
    function update() {
      const r = track.getBoundingClientRect();
      const total = track.offsetHeight - window.innerHeight;
      sec.classList.toggle("is-static", isStatic());
      prog = isStatic() ? 1 : c01(-r.top / Math.max(1, total));
      const ph = Math.min(3, Math.floor(prog * 4 + 0.0001));
      if (ph !== phase) {
        phase = ph;
        steps.forEach((s, k) => { s.classList.toggle("is-active", k === ph); s.classList.toggle("is-done", k < ph); });
        if (isStatic()) steps.forEach((s) => s.classList.add("is-active"));
        caps.forEach((c, k) => c.classList.toggle("is-on", k === ph));
        if (count) count.textContent = "0" + (ph + 1);
      }
      if (bar) bar.style.transform = `scaleX(${prog})`;
      draw();
    }
    let tick = false;
    const onScroll = () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; update(); }); } };
    if (!reduce) window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => { phase = -1; update(); resize(); });
    resize(); update();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  }

  /* Research cases: the chain (starting point → finding → decision) plays in when the case is on screen */
  function initCases() {
    const sec = document.querySelector(".cases");
    if (!sec || !("IntersectionObserver" in window)) return;
    sec.classList.add("is-ready");
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }), { threshold: 0.25 });
    sec.querySelectorAll(".case").forEach((c) => io.observe(c));
  }

  /* Recognition: a sticky panel where the laurels light up one after the other as you scroll */
  function initAwards() {
    const sec = document.querySelector(".awards");
    if (!sec) return;
    const track = sec.querySelector(".awards__track");
    const items = Array.from(sec.querySelectorAll(".laur"));
    const bar = sec.querySelector(".how__rail i");
    const count = sec.querySelector(".how__count b");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const short = window.matchMedia("(max-height: 600px)");
    let tick = false;
    function update() {
      tick = false;
      if (reduce || short.matches) {
        sec.classList.add("is-static"); items.forEach((it) => it.classList.add("is-lit")); return;
      }
      sec.classList.remove("is-static");
      const total = Math.max(1, track.offsetHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, -track.getBoundingClientRect().top / total));
      // first laurel lights at 15% of the way, the second at 55%; both stay lit
      const lit = p >= 0.55 ? 2 : p >= 0.15 ? 1 : 0;
      items.forEach((it, k) => it.classList.toggle("is-lit", k < lit));
      items.forEach((it, k) => it.classList.toggle("is-current", k === lit - 1));
      if (bar) bar.style.transform = `scaleX(${p})`;
      if (count) count.textContent = "0" + Math.max(1, lit);
    }
    window.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* Touch screens have no hover: the gallery shot nearest the centre shows its real colour */
  function initWallTouch() {
    const wall = document.querySelector(".parallax-wall");
    if (!wall || !window.matchMedia("(hover: none)").matches) return;
    const imgs = Array.from(wall.querySelectorAll(".parallax-wall__col img"));
    let on = null, tick = false, visible = false;
    function update() {
      tick = false;
      const cx = innerWidth / 2, cy = innerHeight / 2;
      let best = null, bd = Infinity;
      imgs.forEach((im) => { const r = im.getBoundingClientRect(); const d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy); if (d < bd) { bd = d; best = im; } });
      if (best !== on) { on && on.classList.remove("is-lit"); best && best.classList.add("is-lit"); on = best; }
    }
    if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) update(); }).observe(wall);
    window.addEventListener("scroll", () => { if (visible && !tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
  }

  /* Inner pages: a "back" link at the top. Goes back in history when the visitor came from this site,
     otherwise to the matching section of the home. */
  function initBackLink() {
    const page = document.body.dataset.page;
    if (!page || page === "home" || page === "ds") return;
    const box = document.querySelector("main .container");
    if (!box) return;
    const es = lang === "es";
    const home = es ? "index-es.html" : "index.html";
    const target = { case: "#investigaciones", product: "#productos" }[page] || "";
    const a = document.createElement("a");
    a.className = "backlink";
    a.href = home + target;
    a.innerHTML = `<span aria-hidden="true">←</span>${es ? "Volver" : "Back"}`;
    a.addEventListener("click", (e) => {
      let sameSite = false;
      try { sameSite = document.referrer && new URL(document.referrer).origin === location.origin; } catch (_) {}
      if (sameSite && history.length > 1) { e.preventDefault(); history.back(); }
    });
    box.prepend(a);
  }

  function initHeroMesh() {
    const hero = document.querySelector(".hero");
    if (!hero || hero.querySelector(".hero__mesh")) return;
    const canvas = document.createElement("canvas");
    canvas.className = "hero__mesh";
    canvas.setAttribute("aria-hidden", "true");
    hero.prepend(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const N = 30;                                   // grid is N x N
    const FR = 9, FC = 18;                          // focal node (row, col)
    const toX = (c) => (c / (N - 1)) * 2.4 - 1.2;
    const toZ = (r) => (r / (N - 1)) * 2.4 - 1.2;
    const FX = toX(FC), FZ = toZ(FR);

    let w = 0, h = 0, raf = 0, running = false;
    let lift = 0.05, liftTarget = 0.05, flash = 0, arrivals = 0, lastSpawn = 0;
    const lit = new Map();                          // "r,c" -> time lit
    const signals = [];

    const clamp01 = (v) => Math.max(0, Math.min(1, v));

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      measureLaurels();
    }

    // keep the rising line from crossing the award laurels
    let laurelBox = null;
    function measureLaurels() {
      const el = hero.querySelector(".hero__laurels");
      if (!el || !el.offsetParent) { laurelBox = null; return; }
      const cr = canvas.getBoundingClientRect(), lr = el.getBoundingClientRect();
      laurelBox = { l: lr.left - cr.left - 14, r: lr.right - cr.left + 14, b: lr.bottom - cr.top + 18 };
    }

    function spawn(now) {
      let r, c;
      do {
        r = Math.floor(Math.random() * N);
        c = Math.floor(Math.random() * N);
      } while (Math.abs(r - FR) + Math.abs(c - FC) < 8);
      signals.push({ r, c, nr: r, nc: c, p: 1, speed: 0.0028 + Math.random() * 0.0022, born: now });
    }

    function step(s, now) {
      s.r = s.nr; s.c = s.nc;
      lit.set(s.r + "," + s.c, now);
      if (s.r === FR && s.c === FC) return true;
      const dr = Math.sign(FR - s.r), dc = Math.sign(FC - s.c);
      // mostly head toward the focus, sometimes wander sideways
      const options = [];
      if (dr) options.push([dr, 0], [dr, 0]);
      if (dc) options.push([0, dc], [0, dc]);
      if (Math.random() < 0.25) options.push(dr ? [0, Math.random() < 0.5 ? -1 : 1] : [Math.random() < 0.5 ? -1 : 1, 0]);
      const [a, b] = options[Math.floor(Math.random() * options.length)];
      s.nr = Math.max(0, Math.min(N - 1, s.r + a));
      s.nc = Math.max(0, Math.min(N - 1, s.c + b));
      s.p = 0;
      return false;
    }

    function update(now, dt) {
      if (now - lastSpawn > 420 && signals.length < 12) { spawn(now); lastSpawn = now; }
      for (let i = signals.length - 1; i >= 0; i--) {
        const s = signals[i];
        s.p += s.speed * dt;
        if (s.p >= 1) {
          if (step(s, now)) {
            signals.splice(i, 1);
            arrivals++;
            flash = 1;
            liftTarget = Math.min(0.34, 0.05 + arrivals * 0.012);
          }
        }
      }
      // occasional ambient sparks: research never fully stops
      if (Math.random() < dt * 0.004) {
        lit.set(Math.floor(Math.random() * N) + "," + Math.floor(Math.random() * N), now - 300);
      }
      lift += (liftTarget - lift) * Math.min(1, dt * 0.002);
      flash = Math.max(0, flash - dt * 0.0016);
      for (const [k, tl] of lit) if (now - tl > 1800) lit.delete(k);
    }

    function draw(now) {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.62, cy = h * 0.3;
      const scale = Math.max(w, h) * 0.7;
      const cam = 2.4, pitch = 0.62;
      const yaw = 0.62 + Math.sin(now * 0.00004) * 0.06;
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const cyw = Math.cos(yaw), syw = Math.sin(yaw);
      const project = (x, y, z) => {
        const X = x * cyw - z * syw;
        const Z = x * syw + z * cyw;
        const Y2 = y * cp + Z * sp;
        const Z2 = -y * sp + Z * cp;
        const s = scale / (cam + Z2);
        return [cx + X * s, cy - Y2 * s, Z2];
      };
      const surface = (x, z) => {
        const d2 = (x - FX) * (x - FX) + (z - FZ) * (z - FZ);
        return 0.11 * Math.sin(x * 2.6 + now * 0.00035) +
               0.08 * Math.cos(z * 3.1 - now * 0.00027) +
               0.05 * Math.sin((x + z) * 4.2 + now * 0.0002) +
               lift * Math.exp(-d2 / 0.07);
      };

      const pts = [];
      for (let r = 0; r < N; r++) {
        const row = [];
        for (let c = 0; c < N; c++) {
          const x = toX(c), z = toZ(r), y = surface(x, z);
          const p = project(x, y, z);
          p.push(y);
          row.push(p);
        }
        pts.push(row);
      }
      const fade = (p) => clamp01(1 - (p[2] + 1.4) / 2.8);

      // grid
      ctx.lineWidth = 1;
      const seg = (a, b) => {
        const up = (a[3] + b[3]) / 2;
        const alpha = Math.min(0.42, 0.16 * (fade(a) + fade(b)) / 2 + Math.max(0, up - 0.12) * 0.35);
        if (alpha <= 0.004) return;
        const g = Math.min(245, Math.round(225 + Math.max(0, up) * 120));
        ctx.strokeStyle = `rgba(190, ${g}, 215, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      };
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (c < N - 1) seg(pts[r][c], pts[r][c + 1]);
          if (r < N - 1) seg(pts[r][c], pts[r + 1][c]);
        }
      }

      // lit vertices (fading)
      ctx.shadowColor = "rgba(240, 210, 122, 0.9)";
      for (const [k, tl] of lit) {
        const [r, c] = k.split(",").map(Number);
        const age = (now - tl) / 1800;
        const p = pts[r][c];
        const a = (1 - age) * (1 - age) * fade(p) * 0.9;
        if (a <= 0.01) continue;
        ctx.shadowBlur = 10;
        ctx.fillStyle = `rgba(160, 230, 196, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p[0], p[1], 1.4 + 1.2 * (1 - age), 0, Math.PI * 2);
        ctx.fill();
      }

      // travelling signals: a bright head and a short glowing edge
      for (const s of signals) {
        const a = pts[s.r][s.c], b = pts[s.nr][s.nc];
        const k = clamp01(s.p);
        const x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
        const f = fade(a);
        const grad = ctx.createLinearGradient(a[0], a[1], x, y);
        grad.addColorStop(0, "rgba(240, 210, 122, 0)");
        grad.addColorStop(1, `rgba(170, 238, 205, ${(0.7 * f).toFixed(3)})`);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.shadowBlur = 12;
        ctx.fillStyle = `rgba(252, 238, 196, ${(0.95 * f).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.lineWidth = 1;

      // the focal point and its rising line
      const fp = pts[FR][FC];
      const energy = clamp01(lift / 0.34);
      const lineH = (60 + 110 * energy) * Math.max(0.7, Math.min(1.2, w / 820));
      let top = fp[1] - lineH;
      if (laurelBox && fp[0] > laurelBox.l && fp[0] < laurelBox.r) top = Math.max(top, Math.min(fp[1] - 24, laurelBox.b));
      const beam = ctx.createLinearGradient(0, fp[1], 0, top);
      beam.addColorStop(0, `rgba(246, 222, 150, ${(0.45 + 0.4 * flash).toFixed(3)})`);
      beam.addColorStop(1, "rgba(246, 222, 150, 0)");
      ctx.shadowBlur = 0;
      ctx.strokeStyle = beam;
      ctx.beginPath();
      ctx.moveTo(fp[0], fp[1]);
      ctx.lineTo(fp[0], top);
      ctx.stroke();
      // halo + core
      const halo = ctx.createRadialGradient(fp[0], fp[1], 0, fp[0], fp[1], 26 + 18 * flash);
      halo.addColorStop(0, `rgba(240, 210, 122, ${(0.22 + 0.35 * flash).toFixed(3)})`);
      halo.addColorStop(1, "rgba(240, 210, 122, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(fp[0], fp[1], 26 + 18 * flash, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 14;
      ctx.fillStyle = "rgba(250, 240, 208, 0.95)";
      ctx.beginPath();
      ctx.arc(fp[0], fp[1], 2.6 + 1.4 * flash, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    let last = 0;
    function loop(now) {
      const dt = last ? Math.min(now - last, 64) : 16;
      last = now;
      update(now, dt);
      draw(now);
      if (running) raf = requestAnimationFrame(loop);
    }

    function start() {
      if (reduce) return;
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    resize();
    if (reduce) {
      // calm still: a raised point, a few lit vertices along a path, the line
      lift = 0.26;
      const now = 0;
      [[16, 10], [15, 11], [14, 12], [13, 13], [12, 14], [11, 15], [10, 16], [9, 17], [4, 22], [5, 21], [6, 20], [7, 19]]
        .forEach(([r, c], i) => lit.set(r + "," + c, now - 120 * i));
      draw(now);
    } else {
      draw(performance.now());
    }
    if ("ResizeObserver" in window) {
      new ResizeObserver(() => { resize(); if (!running) draw(reduce ? 0 : performance.now()); }).observe(canvas);
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        entries.forEach((en) => (en.isIntersecting ? start() : stop()));
      }).observe(hero);
    } else {
      start();
    }
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  }

  /* ---------------------------------------------------------------------
   * Product galleries: prev/next buttons scroll the strip by one shot;
   * .js-zoom opens the image in a lightbox (click or Esc closes it).
   * ------------------------------------------------------------------- */
  function initGalleries() {
    document.querySelectorAll(".gallery").forEach((g) => {
      const strip = g.querySelector(".gallery__strip");
      const btns = g.querySelectorAll(".gallery__btn");
      if (!strip) return;
      const update = () => {
        const max = strip.scrollWidth - strip.clientWidth - 2;
        btns.forEach((b) => {
          b.disabled = b.dataset.dir === "-1" ? strip.scrollLeft <= 2 : strip.scrollLeft >= max;
        });
      };
      btns.forEach((b) => b.addEventListener("click", () => {
        const shot = strip.querySelector(".shot");
        const step = shot ? shot.getBoundingClientRect().width + 16 : strip.clientWidth * 0.8;
        strip.scrollBy({ left: step * Number(b.dataset.dir), behavior: "smooth" });
      }));
      strip.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update);
      update();
    });

    let box = null, opener = null;
    const close = () => {
      if (!box) return;
      box.remove();
      box = null;
      document.removeEventListener("keydown", onKey);
      if (opener) opener.focus({ preventScroll: true });
    };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.querySelectorAll(".js-zoom").forEach((btn) => btn.addEventListener("click", () => {
      const img = btn.querySelector("img");
      if (!img || box) return;
      opener = btn;
      box = document.createElement("div");
      box.className = "lightbox";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", img.alt);
      const label = document.documentElement.lang === "es" ? "Cerrar imagen" : "Close image";
      box.innerHTML = `<img src="${img.currentSrc || img.src}" alt=""><button type="button" aria-label="${label}">✕</button>`;
      box.querySelector("img").alt = img.alt;
      box.addEventListener("click", close);
      document.body.appendChild(box);
      document.addEventListener("keydown", onKey);
      box.querySelector("button").focus({ preventScroll: true });
    }));
  }

  /* ---------------------------------------------------------------------
   * Parallax wall: a tilted wall of product screens; its three columns
   * drift upward at different speeds while the section crosses the
   * viewport. Static under prefers-reduced-motion.
   * ------------------------------------------------------------------- */
  function initParallaxWall() {
    const wall = document.querySelector(".parallax-wall");
    if (!wall) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cols = Array.from(wall.querySelectorAll(".parallax-wall__col"));
    const RANGE = 420;
    let ticking = false, visible = false;
    const update = () => {
      ticking = false;
      const r = wall.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
      cols.forEach((c) => {
        const s = parseFloat(c.dataset.speed || "1");
        c.style.transform = `translate3d(0, ${((0.5 - p) * RANGE * s * 2).toFixed(1)}px, 0)`;
      });
    };
    const onScroll = () => {
      if (!visible || ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) update(); }, { rootMargin: "200px 0px" }).observe(wall);
    } else { visible = true; }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
  }

  function initReveal() {
    function run() {
      const titles = document.querySelectorAll(".reveal-title");
      titles.forEach(splitTitleLines);

      if (prefersReducedMotion || !("IntersectionObserver" in window)) {
        // Still group + split for correct static layout; the reduced-motion
        // CSS block neutralizes the transitions themselves.
        prepareAutoGroups();
        showAllRevealTargets();
        return;
      }

      const groups = prepareAutoGroups();

      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          });
        },
        { threshold: 0, rootMargin: "0px 0px -20% 0px" }
      );
      // Individually-marked elements outside any auto-group (hero, page intros).
      document
        .querySelectorAll(".reveal, .reveal-title, .reveal-visual")
        .forEach((el) => {
          if (!el.closest(".reveal-group") || el.classList.contains("reveal-title")) io.observe(el);
        });

      const maxSpread = 560;
      const groupIo = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const match = groups.find((g) => g.el === entry.target);
            if (match) {
              match.children.forEach((item, i) => {
                item.style.transitionDelay = `${Math.min(i * match.step, maxSpread)}ms`;
                item.classList.add("is-visible");
              });
            }
            groupIo.unobserve(entry.target);
          });
        },
        { threshold: 0, rootMargin: "0px 0px -20% 0px" }
      );
      document.querySelectorAll(".reveal-group").forEach((el) => groupIo.observe(el));
    }

    // Line-splitting measures real text width, so it must run after web fonts
    // are loaded — otherwise it locks in line breaks based on the fallback
    // font's metrics (visible as an awkward wrap/gap once Inter swaps in).
    // Race against a short timeout so a slow or unsupported fonts API never
    // blocks the reveal system. A resolved fonts.ready promise doesn't
    // guarantee the browser has already repainted with the new font at that
    // exact tick, so wait two animation frames before measuring.
    function runAfterLayout() {
      requestAnimationFrame(() => requestAnimationFrame(run));
    }
    if (document.fonts && document.fonts.status !== "loaded") {
      Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 500))]).then(
        runAfterLayout
      );
    } else {
      runAfterLayout();
    }
  }

  /* ---------------------------------------------------------------------
   * Scrollspy (home page nav)
   * ------------------------------------------------------------------- */
  function initScrollspy() {
    if (page !== "home" || !("IntersectionObserver" in window)) return;

    const sections = ["inicio", "investigaciones", "productos", "contacto"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!sections.length) return;

    const links = Array.from(document.querySelectorAll(".nav__link"));

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          links.forEach((link) => {
            const isMatch = link.getAttribute("href") === `#${id}`;
            if (isMatch) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
          });
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );

    sections.forEach((section) => io.observe(section));
  }

  /* ---------------------------------------------------------------------
   * Floating actions: persistent contact CTA + back-to-top
   * ------------------------------------------------------------------- */
  function initFloatingActions() {
    const wrap = document.createElement("div");
    wrap.className = "floating-actions no-print";

    const backToTop = document.createElement("button");
    backToTop.type = "button";
    backToTop.className = "back-to-top";
    backToTop.setAttribute("aria-label", strings.backToTop);
    backToTop.innerHTML = "&uarr;";
    backToTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
    });

    // Bottom capsule, as on davidchia.es: About (photo) + book a 15-min call
    const cta = document.createElement("div");
    cta.className = "fab no-print";
    const aboutHref = lang === "es" ? "about-es.html" : "about.html";
    const cvHref = lang === "es" ? "cv-es.html" : "cv.html";
    const onAbout = document.body.dataset.page === "about";
    cta.innerHTML = (onAbout ? `<a class="fab__sec fab__cv" href="${cvHref}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4M9.5 12.5h5M9.5 16h5"/></svg>${strings.cv}</a>` : "") +
      `<a class="fab__main" href="https://calendly.com/dcbediciones/new-meeting?background_color=fafaf7&amp;text_color=111111&amp;primary_color=7a5f00" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>${strings.book}</a>`;

    wrap.appendChild(backToTop);
    document.body.appendChild(wrap);
    document.body.appendChild(cta);

    let ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        backToTop.classList.toggle("is-visible", window.scrollY > 500);
        ticking = false;
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // Hide the CTA while a contact block is already on screen (avoid redundancy)
    const contactBlocks = document.querySelectorAll("#contacto, .case-cta");
    if (contactBlocks.length && "IntersectionObserver" in window) {
      const io = new IntersectionObserver(
        (entries) => {
          const anyVisible = entries.some((e) => e.isIntersecting);
          cta.classList.toggle("is-hidden", anyVisible);
        },
        { threshold: 0.3 }
      );
      contactBlocks.forEach((el) => io.observe(el));
    }

    // Hide the whole floating cluster once the footer is in view, so it never
    // overlaps and covers the footer's own links (email, nav, copyright).
    const footer = document.getElementById("site-footer");
    if (footer && "IntersectionObserver" in window) {
      const footerIo = new IntersectionObserver(
        (entries) => {
          wrap.classList.toggle("is-hidden", entries[0].isIntersecting);
          cta.classList.toggle("is-hidden-foot", entries[0].isIntersecting);
        },
        { threshold: 0.01 }
      );
      footerIo.observe(footer);
    }

    // On the panoramic home hero the capsule waits until you scroll past it,
    // so it never sits on top of the hero's bottom band (text, card, 01·02·03).
    const pano = document.querySelector(".hero--pano");
    if (pano && "IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => cta.classList.toggle("is-hidden-hero", entries[0].intersectionRatio > 0.55),
        { threshold: [0, 0.55, 1] }
      ).observe(pano);
    }
  }

  /* ---------------------------------------------------------------------
   * Reading time badge (case study pages)
   * ------------------------------------------------------------------- */
  function initReadingTime() {
    if (page !== "case" && page !== "product") return;
    const content = document.querySelector(".case-content");
    const meta = document.querySelector(".case-meta");
    if (!content || !meta) return;

    const words = content.textContent.trim().split(/\s+/).length;
    const minutes = Math.max(1, Math.round(words / 200));
    const item = document.createElement("div");
    item.innerHTML = `<dt>${strings.reading}</dt><dd class="reading-time">${minutes} min</dd>`;
    meta.appendChild(item);
  }

  /* ---------------------------------------------------------------------
   * Case table-of-contents spy: highlights the section currently in view
   * instead of a fixed progress bar, so nothing overlaps the content.
   * ------------------------------------------------------------------- */
  function initCaseTocSpy() {
    if (page !== "case" || !("IntersectionObserver" in window)) return;

    const sections = Array.from(document.querySelectorAll(".case-section[id]"));
    const tocLinks = Array.from(document.querySelectorAll(".case-toc a"));
    if (!sections.length || !tocLinks.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          tocLinks.forEach((link) => {
            link.classList.toggle("is-active", link.getAttribute("href") === `#${id}`);
          });
        });
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
    );

    sections.forEach((section) => io.observe(section));
  }

  /* ---------------------------------------------------------------------
   * Copy to clipboard
   * ------------------------------------------------------------------- */
  function initCopyButtons() {
    document.querySelectorAll(".copy-btn[data-copy]").forEach((btn) => {
      const original = btn.textContent;
      btn.addEventListener("click", async () => {
        const value = btn.getAttribute("data-copy");
        try {
          await navigator.clipboard.writeText(value);
          btn.innerHTML = `<span class="copy-btn__check" aria-hidden="true">&#10003;</span> ${strings.copied}`;
        } catch (err) {
          btn.textContent = value;
        }
        setTimeout(() => {
          btn.textContent = original;
        }, 1800);
      });
    });
  }

  /* ---------------------------------------------------------------------
   * Header scroll state — the navbar itself is always present (CSS
   * handles its entrance animation on load); this only toggles a
   * lighter, shrunk state once the page has scrolled past the top.
   * ------------------------------------------------------------------- */
  function initHeaderScrollState() {
    const header = document.getElementById("site-header");
    if (!header) return;

    // the panoramic hero slides under the header: expose its height to CSS
    const setHdr = () => document.documentElement.style.setProperty("--hdr-h", header.offsetHeight + "px");
    setHdr();
    window.addEventListener("resize", setHdr, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(setHdr);

    let ticking = false;
    function update() {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
      ticking = false;
    }
    window.addEventListener(
      "scroll",
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
      },
      { passive: true }
    );
    update();
  }

  initMediaFrames();
  initHeroCity();
  initSteps();
  initHow();
  initBackLink();
  initWallTouch();
  initAwards();
  initGalleries();
  initParallaxWall();
  initReveal();
  initScrollspy();
  initFloatingActions();
  initReadingTime();
  initCaseTocSpy();
  initCopyButtons();
  initHeaderScrollState();
})();
