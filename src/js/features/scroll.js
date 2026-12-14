/** Scroll-driven behaviour: smooth wheel scrolling, image wall, recognition pause, header state, scrollspy. */
import { page, prefersReducedMotion } from "../core.js";

// Offline / slow-network support: cache the site after the first visit

// Desktop con ratón o trackpad: scroll suave con Lenis (lerp 0.08, mismo "peso" en toda la web).
// Táctil, ahorro de datos y movimiento reducido se quedan con el scroll nativo; la librería solo
// se descarga cuando se va a usar.

export function initSmoothScroll() {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || prefersReducedMotion) return;
  if (document.documentElement.classList.contains("is-lite")) return;
  const start = () => {
    if (!window.Lenis || window.__lenis) return;
    const hdr = document.getElementById("site-header");
    window.__lenis = new Lenis({ lerp: 0.08, smoothWheel: true, autoRaf: true, allowNestedScroll: true,
      anchors: { offset: -((hdr && hdr.offsetHeight) || 64) } });
  };
  if (window.Lenis) return start();
  const sc = document.createElement("script");
  sc.src = "js/vendor/lenis.min.js?v=1.3.30";
  sc.async = true;
  sc.onload = start;
  document.head.appendChild(sc);
}

/* ---------------------------------------------------------------------
 * Parallax wall: a tilted wall of product screens; its three columns
 * drift upward at different speeds while the section crosses the
 * viewport. Static under prefers-reduced-motion.
 * ------------------------------------------------------------------- */

export function initParallaxWall() {
  const wall = document.querySelector(".parallax-wall");
  if (!wall) return;
  // decode the images ahead of time (once the page is idle), so reaching the wall
  // from either direction never stalls the scroll
  const warm = () => wall.querySelectorAll("img").forEach((im) => { im.loading = "eager"; if (im.decode) im.decode().catch(() => {}); });
  window.addEventListener("load", () => ("requestIdleCallback" in window ? requestIdleCallback(warm, { timeout: 3000 }) : setTimeout(warm, 1500)));
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // the browser moves the columns itself (CSS scroll-timeline): nothing to do here
  if (window.CSS && CSS.supports("animation-timeline: view()")) return;
  const cols = Array.from(wall.querySelectorAll(".parallax-wall__col"));
  const RANGE = 420, LAG = 210;
  // Touch screens: scroll runs on its own thread and a JS-driven parallax lags behind it
  // (that's the judder). Keep the staggered columns, but fixed.
  if (window.matchMedia("(hover: none) and (pointer: coarse)").matches) {
    cols.forEach((c) => {
      const s = parseFloat(c.dataset.speed || "1");
      c.style.transform = `translate3d(0, ${(0.15 * RANGE * s * 2).toFixed(1)}px, 0)`;
    });
    return;
  }
  let ticking = false, visible = false;
  const update = () => {
    ticking = false;
    const r = wall.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
    cols.forEach((c) => {
      const s = parseFloat(c.dataset.speed || "1");
      // the columns lag behind the scroll (≈0.75–0.9×), so the wall adds weight instead of rushing past
      c.style.transform = `translate3d(0, ${((p - 0.5) * LAG * s * 2).toFixed(1)}px, 0)`;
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

/* Touch screens have no hover: the gallery shot nearest the centre shows its real colour */

export function initWallTouch() {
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

/* ---------------------------------------------------------------------
 * Recognition: vertical 3D carousel driven by the scroll. While the panel
 * is pinned, writes the progress (--p, 0 … n-1) on the section; CSS turns it
 * into the rotation. The award in front gets .is-lit. Without the pin
 * (reduced motion, short screens) each award lights up as it comes into view.
 * ------------------------------------------------------------------- */
export function initAwards() {
  const sec = document.querySelector(".awards");
  const items = sec ? Array.from(sec.querySelectorAll(".laur")) : [];
  if (!items.length) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { items.forEach((it) => it.classList.add("is-lit")); return; }
  const inner = sec.querySelector(".awards__inner");
  const HOLD = 0.12;   // share of the pinned scroll spent still, at the start and at the end
  let tick = false;
  const update = () => {
    tick = false;
    if (getComputedStyle(inner).position === "sticky") {
      const r = sec.getBoundingClientRect();
      const span = Math.max(1, r.height - inner.offsetHeight);
      const t = ((parseFloat(getComputedStyle(inner).top) || 0) - r.top) / span;
      const p = Math.min(1, Math.max(0, (t - HOLD) / (1 - 2 * HOLD))) * (items.length - 1);
      sec.style.setProperty("--p", p.toFixed(3));
      items.forEach((it, k) => it.classList.toggle("is-lit", Math.round(p) === k));
    } else {
      sec.style.removeProperty("--p");
      items.forEach((it, k) => { const b = it.getBoundingClientRect(); it.classList.toggle("is-lit", b.top + b.height / 2 < innerHeight * (k === 0 ? 0.82 : 0.48)); });
    }
  };
  window.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener("resize", update); update();
}

/* ---------------------------------------------------------------------
 * Header scroll state — the navbar itself is always present (CSS
 * handles its entrance animation on load); this only toggles a
 * lighter, shrunk state once the page has scrolled past the top.
 * ------------------------------------------------------------------- */

export function initHeaderScrollState() {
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

/* ---------------------------------------------------------------------
 * Scrollspy (home page nav)
 * ------------------------------------------------------------------- */

export function initScrollspy() {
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
