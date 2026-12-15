/** Shared page context, read once. */
export const page = document.body.dataset.page;
export const lang = document.documentElement.lang === "en" ? "en" : "es";
/** Canvas text in the label role (same family and weight as the CSS labels): labelFont(14) → "300 14px Mona Sans, …". */
let labelCss;
export function labelFont(px) {
  if (!labelCss) { const cs = getComputedStyle(document.documentElement); labelCss = [cs.getPropertyValue("--fw-label").trim() || "300", cs.getPropertyValue("--font-label").trim() || "sans-serif"]; }
  return `${labelCss[0]} ${px}px ${labelCss[1]}`;
}
/** "How I work" stacks (drawing on top, phase below) on phones and portrait tablets — same query as how.css. */
export const HOW_STACKED = "(max-width: 720px), (max-width: 1024px) and (orientation: portrait)";
export const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const strings =
  lang === "en"
    ? {
        backToTop: "Back to top",
        contact: "Contact",
        talk: "Let's talk",
        book: "Book 15 min",
        cv: "View CV",
        reading: "Reading",
        copied: "Copied",
      }
    : {
        backToTop: "Volver arriba",
        contact: "Contactar",
        talk: "Hablemos",
        book: "Agendar 15 min",
        cv: "Ver CV",
        reading: "Lectura",
        copied: "Copiado",
      };

/** Data saver or a very slow connection: lighter experience (no slideshows, no autoplay, no smooth scroll). */
export function detectLiteMode() {
  const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))) document.documentElement.classList.add("is-lite");
}

/* ---------------------------------------------------------------------
 * One scroll loop for the whole site.
 * A single passive listener schedules one animation frame; every feature
 * that reacts to the scroll registers here instead of adding its own
 * listener. With `near`, the callback only runs while that element is on
 * screen or close to it (and once more when it leaves, to settle its final
 * state), so off-screen sections cost nothing while you scroll elsewhere.
 * ------------------------------------------------------------------- */
const scrollSubs = new Set();
let frameQueued = false;
const runFrame = () => { frameQueued = false; scrollSubs.forEach((fn) => fn()); };
const queueFrame = () => { if (!frameQueued) { frameQueued = true; requestAnimationFrame(runFrame); } };
window.addEventListener("scroll", queueFrame, { passive: true });
window.addEventListener("resize", queueFrame);

export function onScroll(fn, near) {
  if (!near || !("IntersectionObserver" in window)) { scrollSubs.add(fn); fn(); return; }
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) scrollSubs.add(fn); else scrollSubs.delete(fn);
    fn();
  }, { rootMargin: "25% 0px" }).observe(near);
}
