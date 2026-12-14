/** Navigation helpers: back link, floating actions (book a call / back to top), copy-to-clipboard. */
import { page, lang, prefersReducedMotion, strings } from "../core.js";

/* Inner pages: a "back" link at the top. Goes back in history when the visitor came from this site,
   otherwise to the matching section of the home. */

export function initBackLink() {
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

/* ---------------------------------------------------------------------
 * Floating actions: persistent contact CTA + back-to-top
 * ------------------------------------------------------------------- */

export function initFloatingActions() {
  const wrap = document.createElement("div");
  wrap.className = "floating-actions no-print";

  const backToTop = document.createElement("button");
  backToTop.type = "button";
  backToTop.className = "back-to-top";
  backToTop.setAttribute("aria-label", strings.backToTop);
  backToTop.innerHTML = "&uarr;";
  backToTop.addEventListener("click", () => {
    if (window.__lenis) window.__lenis.scrollTo(0); else window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
  });

  // Bottom capsule: book a 15-min call (+ View CV on the About page)
  const cta = document.createElement("div");
  cta.className = "fab no-print";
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
  const contactBlocks = document.querySelectorAll("#contacto, .case-cta, #site-footer");
  if (contactBlocks.length && "IntersectionObserver" in window) {
    const seen = new Set();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
        cta.classList.toggle("is-hidden", seen.size > 0);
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

  // On phones the "How I work" panel fills the screen: keep the capsule and back-to-top out of its way
  const how = document.querySelector(".how__track");
  if (how) {
    const mq = window.matchMedia("(max-width: 720px)");
    let tick = false;
    const check = () => {
      tick = false;
      const r = how.getBoundingClientRect();
      const inPanel = mq.matches && r.top <= 0 && r.bottom >= innerHeight;
      cta.classList.toggle("is-hidden-how", inPanel);
      wrap.classList.toggle("is-hidden-how", inPanel);
    };
    window.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(check); } }, { passive: true });
    window.addEventListener("resize", check);
    check();
  }
}

/* ---------------------------------------------------------------------
 * Copy to clipboard
 * ------------------------------------------------------------------- */

export function initCopyButtons() {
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
