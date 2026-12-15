/** Home "How I work": four phases narrated while the panel is pinned. */
import { onScroll, HOW_STACKED } from "../core.js";
import { createHowArt } from "./how-art.js";

/* ---------------------------------------------------------------------
 * The scroll through the section (prog, 0–1) drives everything:
 *  - the active phase (text, index, aria),
 *  - the desktop title wheel (DS .is-wheel), which rests on each phase and turns around the change,
 *  - the illustration (how-art.js), synced to the same wheel position.
 * ------------------------------------------------------------------- */

const c01 = (v) => Math.max(0, Math.min(1, v));
// wheel position 0–3 for a scroll 0–1: still on each phase, a smooth turn around each change
function wheelPos(prog) {
  const v = Math.min(3, Math.max(0, prog * 4 - 0.5)), k = Math.min(2, Math.floor(v)), f = c01((v - k - 0.2) / 0.6);
  return k + f * f * (3 - 2 * f);
}

export function initHow() {
  const sec = document.querySelector(".how");
  if (!sec) return;
  const track = sec.querySelector(".how__track");
  const list = sec.querySelector(".how__steps");
  const steps = Array.from(sec.querySelectorAll(".how__step"));
  const segs = Array.from(sec.querySelectorAll(".how__idx button"));
  const text = sec.querySelector(".how__text");
  const art = sec.querySelector(".how__art");
  const render = art ? createHowArt(art) : () => {};
  // background lightening: native scroll-timeline in CSS; this is only the fallback
  const veil = !(window.CSS && CSS.supports("animation-timeline: view()")) && sec.querySelector(".how__sticky");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const short = window.matchMedia("(max-height: 600px)");      // landscape phones: no sticky panel
  const stacked = window.matchMedia(HOW_STACKED);              // drawing on top, phase below
  const isStatic = () => reduce || short.matches;
  let phase = -1;

  function update() {
    const r = track.getBoundingClientRect();
    const total = track.offsetHeight - window.innerHeight;
    sec.classList.toggle("is-static", isStatic());
    const prog = isStatic() ? 1 : c01(-r.top / Math.max(1, total));
    const ph = Math.min(3, Math.floor(prog * 4 + 0.0001));
    if (ph !== phase) {
      phase = ph;
      steps.forEach((s, k) => s.classList.toggle("is-active", k === ph));
      if (isStatic()) steps.forEach((s) => s.classList.add("is-active"));
      segs.forEach((s, k) => { if (k === ph) s.setAttribute("aria-current", "step"); else s.removeAttribute("aria-current"); });
    }
    segs.forEach((s, k) => s.style.setProperty("--f", c01(prog * 4 - k).toFixed(3)));
    const p = wheelPos(prog);
    const wheel = !isStatic() && !stacked.matches;
    list.classList.toggle("is-wheel", wheel);
    if (wheel) {
      list.style.setProperty("--p", p.toFixed(3));
      steps.forEach((s, i) => s.classList.toggle("is-far", Math.abs(i - p) > 1.5));   // out of sight: not clickable either
    } else list.style.removeProperty("--p");
    if (veil) veil.style.setProperty("--how-p", prog.toFixed(3));
    render(prog * 4, p);
  }
  // stacked screens: the illustration takes the room the (tallest) phase text leaves
  function measure() {
    if (text) sec.style.setProperty("--how-tx", text.offsetHeight + "px");
    phase = -1; update();
  }
  if (!reduce) onScroll(update, sec);
  // phase index (segments on stacked screens, closed phase titles on desktop): each takes you to the middle of its phase
  const goTo = (k) => {
    const top = track.getBoundingClientRect().top + window.scrollY, total = track.offsetHeight - window.innerHeight;
    const y = top + total * (k + 0.5) / 4;
    if (window.__lenis) window.__lenis.scrollTo(y); else window.scrollTo({ top: y, behavior: "smooth" });
  };
  segs.forEach((s, k) => s.addEventListener("click", () => goTo(k)));
  sec.querySelectorAll(".how__go").forEach((b, k) => b.addEventListener("click", () => { if (!isStatic() && k !== phase) goTo(k); }));
  window.addEventListener("resize", measure);
  measure();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
}
