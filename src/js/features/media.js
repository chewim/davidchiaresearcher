/** Images and video: media frames, lazy autoplay, product galleries and card slideshows. */
import { lang, onScroll } from "../core.js";

/* ---------------------------------------------------------------------
 * Media frames: wraps every case figure and card image in one fixed 16:9
 * frame; the image fills it (object-fit: cover), so every image has the
 * same size, radius and border. Without JS images render as before.
 * ------------------------------------------------------------------- */

export function initMediaFrames() {
  document.querySelectorAll(".case-figure img").forEach((img) => {
    if (img.closest(".media-frame")) return;
    const frame = document.createElement("span");
    frame.className = "media-frame";
    img.parentNode.insertBefore(frame, img);
    frame.appendChild(img);
  });
}

// Autoplay videos only download and play while on screen (saves data on slow networks)

export function initLazyVideos() {
  const vids = Array.from(document.querySelectorAll("video[data-autoplay]"));
  if (!vids.length) return;
  const lite = document.documentElement.classList.contains("is-lite");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  vids.forEach((v) => { v.muted = true; if (lite || reduce) v.setAttribute("controls", ""); });
  if (lite || reduce || !("IntersectionObserver" in window)) return;   // poster + controls: plays on demand
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) { if (v.preload !== "auto") v.preload = "auto"; const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    else v.pause();
  }), { rootMargin: "200px 0px", threshold: 0.15 });
  vids.forEach((v) => io.observe(v));
}

/* ---------------------------------------------------------------------
 * Product galleries: prev/next buttons scroll the strip by one shot;
 * .js-zoom opens the image in a lightbox (click or Esc closes it).
 * ------------------------------------------------------------------- */

export function initGalleries() {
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
    if (window.__lenis) window.__lenis.start();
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
    if (window.__lenis) window.__lenis.stop();
    document.addEventListener("keydown", onKey);
    box.querySelector("button").focus({ preventScroll: true });
  }));
}

/* Research cases: the chain (starting point → finding → decision) plays in when the case is on screen */

/* Recognition: a sticky panel where the laurels light up one after the other as you scroll */
// Product cards: quick crossfade through several product images

export function initPicSlides() {
  // Only on interest: the card the visitor is on (desktop → under the cursor; touch → centred on screen)
  // once the scroll has stopped. The cover's line fills slowly (INTENT): if they move on, nothing changed.
  // If they stay, the photos follow at a brisk pace (STEP each), one loop, then back to the cover.
  // Scrolling stops it; the line shows each photo and the time it has left.
  const pics = Array.from(document.querySelectorAll(".pic--slides[data-slides]"));
  if (!pics.length || document.documentElement.classList.contains("is-lite") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const INTENT = 2200, STEP = 1200, IDLE = 450;
  const hover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const cards = pics.map((pic) => {
    const srcs = pic.dataset.slides.split(",").filter(Boolean);
    const bar = pic.parentElement.querySelector(".pic-bar");
    const c = { pic, entry: pic.closest(".entry") || pic, built: false, done: false, idx: 0, timer: null, slides: [], dots: bar ? Array.from(bar.children) : [] };
    c.build = () => {
      if (c.built) return; c.built = true;
      c.slides = srcs.map((src) => {
        const im = new Image();
        im.className = "pic__slide"; im.alt = ""; im.decoding = "async"; im.src = src;
        im.setAttribute("aria-hidden", "true"); im.style.objectPosition = "50% 50%";
        pic.appendChild(im); return im;
      });
    };
    const dwell = () => (c.idx ? STEP : INTENT);
    const playing = (on) => {
      if (!bar) return;
      bar.classList.remove("is-playing");
      if (on) { bar.style.setProperty("--dwell", dwell() + "ms"); void bar.offsetWidth; bar.classList.add("is-playing"); }
    };
    c.show = (k) => {
      c.idx = k;
      pic.classList.toggle("is-moved", k > 0);
      c.slides.forEach((im, j) => im.classList.toggle("is-on", j === k - 1));
      c.dots.forEach((d, j) => { d.classList.toggle("is-on", j === k); d.classList.toggle("is-done", j < k); });
    };
    c.tick = () => {
      const k = (c.idx + 1) % (srcs.length + 1);
      const im = c.slides[k - 1];
      if (im && !im.complete) { c.timer = setTimeout(c.tick, 150); return; }
      c.show(k);
      if (k) { playing(true); c.timer = setTimeout(c.tick, STEP); } else { c.timer = null; c.done = true; playing(false); }
    };
    c.play = () => { c.build(); if (c.timer || c.done) return; playing(true); c.timer = setTimeout(c.tick, dwell()); };
    c.pause = () => { clearTimeout(c.timer); c.timer = null; playing(false); };
    c.reset = () => { c.pause(); c.done = false; if (c.idx) c.show(0); };
    return c;
  });

  // the card of interest: the hovered one (desktop) or the one centred on screen (touch)
  let hovered = null;
  const pick = () => {
    if (hover) return hovered;
    const mid = window.innerHeight / 2;
    let best = null, bd = Infinity;
    cards.forEach((c) => {
      const r = c.pic.getBoundingClientRect();
      // stacked cards: ignore the part hidden under the next card
      const nx = c.entry.nextElementSibling;
      const bot = nx ? Math.min(r.bottom, nx.getBoundingClientRect().top) : r.bottom;
      if (bot - r.top < r.height * 0.6) return;
      if (bot < window.innerHeight * 0.2 || r.top > window.innerHeight * 0.8) return;
      const d = Math.abs(r.top + (bot - r.top) / 2 - mid);
      if (d < bd) { bd = d; best = c; }
    });
    return best;
  };
  let active = null, idleT = 0, scrolling = false;
  const settle = () => {
    scrolling = false;
    const c = pick();
    if (c !== active) { if (active) active.reset(); active = c; }
    if (c) c.play();
  };
  onScroll(() => {
    scrolling = true;
    if (active) active.pause();
    clearTimeout(idleT); idleT = setTimeout(settle, IDLE);
    if (!hover) cards.forEach((c) => { if (!c.built) { const r = c.pic.getBoundingClientRect(); if (r.top < window.innerHeight * 1.5 && r.bottom > -200) c.build(); } });
  }, pics[0].closest("section") || pics[0]);

  if (hover) cards.forEach((c) => {
    c.entry.addEventListener("pointerenter", () => { hovered = c; if (!scrolling) settle(); });
    c.entry.addEventListener("pointerleave", () => { if (hovered === c) hovered = null; c.reset(); if (active === c) active = null; });
    // preload when it comes near, so the first photo is instant
    if ("IntersectionObserver" in window) new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { c.build(); io.disconnect(); } }), { rootMargin: "300px 0px" }).observe(c.pic);
  });
}

// Mobile: each project card enters in reading order (line, number, title, button, image, text)

export function initEntryCue() {
  const mq = window.matchMedia("(max-width: 720px)");
  if (!mq.matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  const items = Array.from(document.querySelectorAll(".split__list .entry"));
  if (!items.length) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -18% 0px" });
  items.forEach((it) => {
    // cards already on screen at load are shown straight away
    if (it.getBoundingClientRect().top < innerHeight * 0.82) return;
    it.classList.add("is-cue"); io.observe(it);
  });
}
