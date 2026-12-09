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
          reading: "Reading",
          copied: "Copied",
        }
      : {
          backToTop: "Volver arriba",
          contact: "Contactar",
          talk: "Hablemos",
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
   * A subtle 3D wireframe surface (the research). Points of light (the
   * observations) wander over it, converge on one spot, the surface swells
   * there and a glass interface panel (the product) rises from the peak and
   * stays floating. Plays once (~7 s) when the hero is first visible; runs
   * only while visible; final state drawn statically under reduced motion.
   * ------------------------------------------------------------------- */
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
    const COLS = 30, ROWS = 30;
    const FX = 0.22, FZ = -0.62;            // where the product emerges (grid space)
    const T_FINAL = 7600;                    // ms to settle
    let w = 0, h = 0, raf = 0, running = false, last = 0, elapsed = reduce ? T_FINAL + 1 : 0;

    // Seeded points so the composition is the same on every visit
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const DOTS = Array.from({ length: 16 }, () => ({
      x: rand() * 2 - 1, z: rand() * 2 - 1,
      a: rand() * Math.PI * 2, sp: 0.00012 + rand() * 0.00014, r: 0.12 + rand() * 0.18,
    }));

    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const ease = (v) => { v = clamp01(v); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; };
    const phase = (t, a, b) => ease((t - a) / (b - a));

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(now, t) {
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
        return [cx + X * s, cy - Y2 * s, Z2, s];
      };

      const lift = 0.36 * phase(t, 3200, 5600);
      const surface = (x, z) => {
        const d2 = (x - FX) * (x - FX) + (z - FZ) * (z - FZ);
        return 0.11 * Math.sin(x * 2.6 + now * 0.00035) +
               0.08 * Math.cos(z * 3.1 - now * 0.00027) +
               0.05 * Math.sin((x + z) * 4.2 + now * 0.0002) +
               lift * Math.exp(-d2 / 0.07);
      };

      // Mesh
      const pts = [];
      for (let r = 0; r < ROWS; r++) {
        const row = [];
        const z = (r / (ROWS - 1)) * 2.4 - 1.2;
        for (let c = 0; c < COLS; c++) {
          const x = (c / (COLS - 1)) * 2.4 - 1.2;
          const y = surface(x, z);
          const p = project(x, y, z);
          p.push(y);
          row.push(p);
        }
        pts.push(row);
      }
      ctx.lineWidth = 1;
      const seg = (a, b) => {
        const depth = (a[2] + b[2]) / 2;
        const up = (a[4] + b[4]) / 2;
        let alpha = 0.16 * (1 - (depth + 1.4) / 2.8) + Math.max(0, up - 0.12) * 0.35;
        if (alpha <= 0.004) return;
        const g = Math.min(245, Math.round(225 + Math.max(0, up) * 120));
        ctx.strokeStyle = `rgba(190, ${g}, 215, ${Math.min(alpha, 0.42).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      };
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (c < COLS - 1) seg(pts[r][c], pts[r][c + 1]);
          if (r < ROWS - 1) seg(pts[r][c], pts[r + 1][c]);
        }
      }

      // Observations: wander, then converge on the focal point and settle into an orbit
      const conv = phase(t, 1600, 4800);
      const peak = project(FX, surface(FX, FZ), FZ);
      DOTS.forEach((d, i) => {
        const wx = d.x + Math.cos(now * d.sp + d.a) * 0.12;
        const wz = d.z + Math.sin(now * d.sp * 1.3 + d.a) * 0.12;
        const ang = d.a + now * 0.0004;
        const ox = FX + Math.cos(ang) * d.r * 0.35;
        const oz = FZ + Math.sin(ang) * d.r * 0.35;
        const x = wx + (ox - wx) * conv;
        const z = wz + (oz - wz) * conv;
        const p = project(x, surface(x, z) + 0.02, z);
        const a = (0.55 + 0.35 * Math.sin(now * 0.002 + i)) * (1 - (p[2] + 1.4) / 3.2);
        const rad = 1.6 + 1.2 * conv;
        ctx.beginPath();
        ctx.fillStyle = `rgba(143, 217, 182, ${clamp01(a).toFixed(3)})`;
        ctx.shadowColor = "rgba(143, 217, 182, 0.8)";
        ctx.shadowBlur = 8;
        ctx.arc(p[0], p[1], rad, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.shadowBlur = 0;

      // Product: a glass interface panel rising from the peak
      const rise = phase(t, 4800, 6800);
      if (rise <= 0) return;
      const k = Math.max(0.7, Math.min(1.25, w / 820));
      const pw = 190 * k, ph = 124 * k;
      const bob = Math.sin(now * 0.0012) * 3 * clamp01((t - 6800) / 800);
      const gap = 26 * k + 64 * k * rise;
      const px = peak[0] - pw / 2;
      const py = peak[1] - gap - ph + bob;

      // beam from the peak to the panel
      const beam = ctx.createLinearGradient(0, peak[1], 0, py + ph);
      beam.addColorStop(0, `rgba(143, 217, 182, ${0.55 * rise})`);
      beam.addColorStop(1, "rgba(143, 217, 182, 0)");
      ctx.strokeStyle = beam;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(peak[0], peak[1]);
      ctx.lineTo(peak[0], py + ph);
      ctx.stroke();

      const rr = 14 * k;
      const rect = () => {
        ctx.beginPath();
        ctx.moveTo(px + rr, py);
        ctx.arcTo(px + pw, py, px + pw, py + ph, rr);
        ctx.arcTo(px + pw, py + ph, px, py + ph, rr);
        ctx.arcTo(px, py + ph, px, py, rr);
        ctx.arcTo(px, py, px + pw, py, rr);
        ctx.closePath();
      };
      const fill = phase(t, 5900, 7200);
      ctx.save();
      ctx.globalAlpha = clamp01(rise * 1.4);
      ctx.shadowColor = "rgba(110, 200, 160, 0.45)";
      ctx.shadowBlur = 40 * fill;
      rect();
      ctx.fillStyle = `rgba(24, 33, 29, ${0.55 + 0.3 * fill})`;
      ctx.fill();
      ctx.shadowBlur = 0;
      // outline draws itself
      const perim = 2 * (pw + ph);
      ctx.setLineDash([perim * rise, perim]);
      ctx.strokeStyle = "rgba(200, 240, 220, 0.55)";
      ctx.lineWidth = 1;
      rect();
      ctx.stroke();
      ctx.setLineDash([]);
      // interface content
      const ui = phase(t, 6300, 7600);
      if (ui > 0) {
        const pad = 16 * k;
        ctx.globalAlpha = ui;
        ctx.fillStyle = "rgba(232, 246, 239, 0.12)";
        ctx.fillRect(px + pad, py + pad, pw - pad * 2, 34 * k);              // image block
        ctx.fillStyle = "rgba(232, 246, 239, 0.55)";
        ctx.fillRect(px + pad, py + pad + 46 * k, (pw - pad * 2) * 0.62, 6 * k); // title
        ctx.fillStyle = "rgba(232, 246, 239, 0.22)";
        ctx.fillRect(px + pad, py + pad + 58 * k, (pw - pad * 2) * 0.82, 4 * k); // text
        // primary button
        const bw = 58 * k, bh = 16 * k, bx = px + pw - pad - bw, by = py + ph - pad - bh;
        ctx.beginPath();
        ctx.fillStyle = "rgba(143, 217, 182, 0.85)";
        ctx.arc(bx + bh / 2, by + bh / 2, bh / 2, Math.PI / 2, Math.PI * 1.5);
        ctx.arc(bx + bw - bh / 2, by + bh / 2, bh / 2, Math.PI * 1.5, Math.PI / 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    function loop(now) {
      const dt = last ? Math.min(now - last, 64) : 16;
      last = now;
      elapsed += dt;
      draw(now, elapsed);
      if (running) raf = requestAnimationFrame(loop);
    }

    function start() {
      if (reduce) { draw(0, T_FINAL + 1); return; }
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
    draw(performance.now(), elapsed);
    if ("ResizeObserver" in window) {
      new ResizeObserver(() => { resize(); if (!running) draw(performance.now(), elapsed); }).observe(canvas);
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

    const sections = ["inicio", "investigaciones", "sobre-mi", "contacto"]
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

    const cta = document.createElement("a");
    cta.className = "floating-cta";
    cta.href = contactHref;
    cta.setAttribute("aria-label", strings.contact);
    cta.innerHTML = `
      <svg class="floating-cta__icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
      <span class="floating-cta__label" aria-hidden="true">${strings.talk}</span>
    `;

    wrap.appendChild(backToTop);
    wrap.appendChild(cta);
    document.body.appendChild(wrap);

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
          cta.style.display = anyVisible ? "none" : "";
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
        },
        { threshold: 0.01 }
      );
      footerIo.observe(footer);
    }
  }

  /* ---------------------------------------------------------------------
   * Reading time badge (case study pages)
   * ------------------------------------------------------------------- */
  function initReadingTime() {
    if (page !== "case") return;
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
  initHeroMesh();
  initReveal();
  initScrollspy();
  initFloatingActions();
  initReadingTime();
  initCaseTocSpy();
  initCopyButtons();
  initHeaderScrollState();
})();
