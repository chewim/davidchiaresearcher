/**
 * Site chrome: header (navigation, mega menu, language switch, status) and footer,
 * rendered into the <header id="site-header"> and <footer id="site-footer"> slots of every page.
 * Each page sets `document.body.dataset.page` to one of:
 * "home" | "cv" | "case" | "product", and `document.documentElement.lang` to "es" or "en".
 * English (default) pages: index.html, caso-*.html, cv.html
 * Spanish pages: index-es.html, caso-*-es.html, cv-es.html
 */
export function renderChrome() {
  const SITE_NAME = "David Chia";
  const LANG = document.documentElement.lang === "es" ? "es" : "en";

  const HOME_PAGE = LANG === "es" ? "index-es.html" : "index.html";
  const ABOUT_PAGE = LANG === "es" ? "about-es.html" : "about.html";

  const STRINGS = {
    es: {
      nav: {
        investigaciones: "Investigaciones",
        productos: "Productos",
        sobreMi: "Sobre mí",
        contacto: "Contacto",
      },
      openMenu: "Abrir menú de navegación",
      mainNav: "Navegación principal",
      status: ["Disponible", "Remoto / híbrido", "Madrid–Barcelona"],
      footerNav: "Navegación del pie de página",
      langLabel: "Idioma",
      role: "AI Product Builder & Owner · XR, Spatial UX",
    },
    en: {
      nav: {
        investigaciones: "Research",
        productos: "Products",
        sobreMi: "About",
        contacto: "Contact",
      },
      openMenu: "Open navigation menu",
      mainNav: "Main navigation",
      status: ["Available", "Remote / hybrid", "Madrid–Barcelona"],
      footerNav: "Footer navigation",
      langLabel: "Language",
      role: "AI Product Builder & Owner · XR, Spatial UX",
    },
  };
  const t = STRINGS[LANG];

  const NAV_ITEMS = [
    { key: "investigaciones", hash: "investigaciones", match: ["home", "case"] },
    { key: "productos", hash: "productos", match: ["product"] },
    { key: "sobreMi", page: ABOUT_PAGE, match: ["about"], avatar: true },
    { key: "contacto", hash: "contacto", match: ["home"] },
  ];
  // Navbar icons (stroke = currentColor); each has its own hover motion in CSS
  const NAV_ICONS = {
    investigaciones: '<svg class="nav__ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><g class="ico-needle"><path d="M15.6 8.4 13.8 13.8 8.4 15.6 10.2 10.2z"/></g></svg>',
    productos: '<svg class="nav__ico" viewBox="0 0 24 24" aria-hidden="true"><path class="ico-base" d="M4 10.2v6.3L12 21l8-4.5v-6.3M12 21v-6.3"/><path class="ico-top" d="M12 5.5 20 10l-8 4.5L4 10z"/></svg>',
    contacto: '<svg class="nav__ico" viewBox="0 0 24 24" aria-hidden="true"><g class="ico-plane"><path d="M20.5 3.5 3.8 10.2l6.6 2.9 2.9 6.6z"/><path d="m20.5 3.5-10.1 9.6"/></g></svg>',
  };
  // same order in the footer: Research, Products, About, Contact
  const FOOTER_ITEMS = NAV_ITEMS;

  function buildHref(item) {
    if (item.page) return item.page;
    const currentPage = document.body.dataset.page;
    return currentPage === "home" ? `#${item.hash}` : `${HOME_PAGE}#${item.hash}`;
  }

  // Maps the current file to its counterpart in the other language.
  // en (default): name.html <-> es: name-es.html (index.html <-> index-es.html, etc.)
  function counterpartFile() {
    const file = location.pathname.split("/").pop() || HOME_PAGE;
    return LANG === "es" ? file.replace(/-es\.html$/, ".html") : file.replace(/\.html$/, "-es.html");
  }

  function renderLangSwitch() {
    const hash = location.hash || "";
    const currentFile = location.pathname.split("/").pop() || HOME_PAGE;
    const counterpart = counterpartFile();
    const esHref = (LANG === "es" ? currentFile : counterpart) + hash;
    const enHref = (LANG === "en" ? currentFile : counterpart) + hash;

    return `
      <div class="lang-switch" aria-label="${t.langLabel}">
        <a href="${esHref}"${LANG === "es" ? ' aria-current="page"' : ""}>ES</a>
        <span aria-hidden="true">·</span>
        <a href="${enHref}"${LANG === "en" ? ' aria-current="page"' : ""}>EN</a>
      </div>
    `;
  }


  // Mega menu: research cases and products with a photo (desktop: hover panel · mobile: accordion)
  const MEGA_ICONS = {
    vr: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.5A2.5 2.5 0 0 1 6 7h12a2.5 2.5 0 0 1 2.5 2.5v4.5A2.5 2.5 0 0 1 18 16.5h-3l-1.7-2.1a1.6 1.6 0 0 0-2.6 0L9 16.5H6A2.5 2.5 0 0 1 3.5 14z"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 5.5h15v10H10l-4 3.5v-3.5H4.5z"/><path d="M8.5 9.5h7M8.5 12h4.5"/></svg>',
    receipt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5h11v17l-1.85-1.3-1.85 1.3-1.8-1.3-1.8 1.3-1.85-1.3-1.85 1.3z"/><path d="M9.5 8h5M9.5 11.5h5M9.5 15h3"/></svg>',
    key: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="15.5" r="3.5"/><path d="m10.6 13 8.4-8.5M16 7.5l2.2 2.2M13.8 9.7l1.6 1.6"/></svg>',
    car: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 15.5v-3l1.8-4.6A1.5 1.5 0 0 1 7.7 7h8.6a1.5 1.5 0 0 1 1.4.9l1.8 4.6v3z"/><path d="M4.5 12.5h15M6.5 15.5v2M17.5 15.5v2"/></svg>',
  };
  const MEGA = {
    es: {
      feat: "Destacado",
      investigaciones: { all: "Ver todas las investigaciones", items: [
        { href: "caso-triportation-es.html", title: "La barrera no era la edad", meta: "The Wise Dreams · VR", desc: "Tests con usuarios reales: una narrativa familiar como ancla en un mundo nuevo.", img: "assets/triportation-portada.jpg", thumb: "assets/triportation-portada-836.jpg", icon: "vr" },
        { href: "caso-pujobaixo-es.html", title: "De WhatsApp a una red local", meta: "Pujobaixo · Movilidad", desc: "Un grupo de WhatsApp como experimento de campo para medir la demanda real.", img: "assets/pujobaixo-portada.jpg", thumb: "assets/pujobaixo-portada.jpg", icon: "chat" },
      ] },
      productos: { all: "Ver todos los productos", items: [
        { href: "producto-pagopero-es.html", title: "Pagopero", meta: "En vivo · Branding", desc: "Listas de pagos compartidas para quien paga por adelantado.", img: "assets/dc/img/pagopero/uso-real.webp", pos: "50% 62%", icon: "receipt" },
        { href: "producto-k-rooms-es.html", title: "K Rooms", meta: "En uso · Firebase", desc: "Gestor de ocupación para un centro cultural de 40 habitaciones.", img: "assets/dc/img/krooms/uso-real.webp", icon: "key" },
        { href: "producto-pujobaixo-es.html", title: "Pujobaixo", meta: "En vivo · Supabase", desc: "Coche compartido entre el Berguedà y Barcelona.", img: "assets/dc/img/cards/pujobaixo-wide.webp", thumb: "assets/dc/img/cards/pujobaixo-0.webp", icon: "car" },
      ] },
      more: "Ver opciones de",
    },
    en: {
      feat: "Featured",
      investigaciones: { all: "See all research", items: [
        { href: "caso-triportation.html", title: "The barrier wasn't age", meta: "The Wise Dreams · VR", desc: "Testing with real users: a familiar narrative as an anchor in a new world.", img: "assets/triportation-portada.jpg", thumb: "assets/triportation-portada-836.jpg", icon: "vr" },
        { href: "caso-pujobaixo.html", title: "From WhatsApp to a local network", meta: "Pujobaixo · Mobility", desc: "A WhatsApp group as a field experiment to measure real demand.", img: "assets/pujobaixo-portada.jpg", thumb: "assets/pujobaixo-portada.jpg", icon: "chat" },
      ] },
      productos: { all: "See all products", items: [
        { href: "producto-pagopero.html", title: "Pagopero", meta: "Live · Branding", desc: "Shared payment lists for whoever pays upfront.", img: "assets/dc/img/pagopero/uso-real.webp", pos: "50% 62%", icon: "receipt" },
        { href: "producto-k-rooms.html", title: "K Rooms", meta: "In use · Firebase", desc: "Room occupancy manager for a 40-room cultural centre.", img: "assets/dc/img/krooms/uso-real.webp", icon: "key" },
        { href: "producto-pujobaixo.html", title: "Pujobaixo", meta: "Live · Supabase", desc: "Carpooling between the Berguedà and Barcelona.", img: "assets/dc/img/cards/pujobaixo-wide.webp", thumb: "assets/dc/img/cards/pujobaixo-0.webp", icon: "car" },
      ] },
      more: "Show options for",
    },
  };
  const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  function megaPanel(key, allHref, label) {
    const m = MEGA[LANG][key]; if (!m) return "";
    const items = m.items.map((it, i) => `<li><a class="mega__item${i ? "" : " is-on"}" href="${it.href}" data-i="${i}"><span class="mega__ico">${MEGA_ICONS[it.icon]}</span><span class="mega__txt"><b>${it.title}</b><small>${it.meta}</small></span><span class="mega__arr">${ARROW}</span></a></li>`).join("");
    const pics = m.items.map((it, i) => `<img data-src="${it.img}" alt="" decoding="async"${it.pos ? ` style="object-position:${it.pos}"` : ""}${i ? "" : ' class="is-on"'}>`).join("");
    return `<div class="mega" data-mega="${key}" aria-label="${label}">
      <div class="mega__list"><p class="mega__lab">${label}</p><ul>${items}</ul><a class="mega__all" href="${allHref}">${m.all}${ARROW}</a></div>
      <a class="mega__feat" href="${m.items[0].href}" tabindex="-1" aria-hidden="true"><span class="mega__pic">${pics}</span><span class="mega__cap"><small>${MEGA[LANG].feat}</small><b>${m.items[0].title}</b><span>${m.items[0].desc}</span></span></a>
    </div>`;
  }
  function megaSub(key) {
    const m = MEGA[LANG][key]; if (!m) return "";
    return `<ul class="nav__sub" id="sub-${key}">${m.items.map((it) => `<li><a class="nav__subitem" href="${it.href}"><span class="nav__thumb"><img data-src="${it.thumb || it.img}" alt="" decoding="async"${it.pos ? ` style="object-position:${it.pos}"` : ""}></span><span class="mega__txt"><b>${it.title}</b><small>${it.meta}</small></span></a></li>`).join("")}</ul>`;
  }

  function initMega(mount) {
    const desk = window.matchMedia("(hover: hover) and (min-width: 721px)");
    const load = (root) => root.querySelectorAll("img[data-src]").forEach((im) => { im.src = im.dataset.src; im.removeAttribute("data-src"); });
    // desktop: hover / focus panels
    let openKey = null, tOpen = 0, tClose = 0;
    const panels = {};
    mount.querySelectorAll(".mega").forEach((p) => (panels[p.dataset.mega] = p));
    const setOpen = (key) => {
      clearTimeout(tClose); clearTimeout(tOpen);
      if (openKey === key) return;
      Object.entries(panels).forEach(([k, p]) => p.classList.toggle("is-open", k === key));
      mount.querySelectorAll(".nav__link[data-mega]").forEach((l) => l.classList.toggle("is-mega", l.dataset.mega === key));
      mount.classList.toggle("has-mega", !!key);
      if (key) load(panels[key]);
      openKey = key;
    };
    const later = () => { clearTimeout(tClose); tClose = setTimeout(() => setOpen(null), 180); };
    mount.querySelectorAll(".nav__link[data-mega]").forEach((l) => {
      l.addEventListener("mouseenter", () => { if (!desk.matches) return; clearTimeout(tClose); clearTimeout(tOpen); tOpen = setTimeout(() => setOpen(l.dataset.mega), openKey ? 0 : 70); });
      l.addEventListener("mouseleave", () => { clearTimeout(tOpen); if (desk.matches) later(); });
      l.addEventListener("focus", () => { if (desk.matches) setOpen(l.dataset.mega); });
    });
    mount.querySelectorAll(".nav__link:not([data-mega])").forEach((l) => {
      l.addEventListener("mouseenter", () => { if (desk.matches && openKey) setOpen(null); });
      l.addEventListener("focus", () => openKey && setOpen(null));
    });
    Object.values(panels).forEach((p) => {
      const m = MEGA[LANG][p.dataset.mega];
      const imgs = p.querySelectorAll(".mega__pic img"), feat = p.querySelector(".mega__feat");
      p.addEventListener("mouseenter", () => clearTimeout(tClose));
      p.addEventListener("mouseleave", later);
      p.addEventListener("focusout", (e) => { if (!mount.contains(e.relatedTarget)) setOpen(null); });
      p.querySelectorAll(".mega__item").forEach((a) => {
        const on = () => {
          const i = +a.dataset.i, it = m.items[i];
          p.querySelectorAll(".mega__item").forEach((x) => x.classList.toggle("is-on", x === a));
          imgs.forEach((im, k) => im.classList.toggle("is-on", k === i));
          feat.href = it.href;
          feat.querySelector("b").textContent = it.title;
          feat.querySelector(".mega__cap > span").textContent = it.desc;
        };
        a.addEventListener("mouseenter", on); a.addEventListener("focus", on);
      });
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && openKey) { const k = openKey; setOpen(null); const l = mount.querySelector(`.nav__link[data-mega="${k}"]`); l && l.focus(); } });
    window.addEventListener("scroll", () => { if (openKey && window.scrollY > 40 && !mount.matches(":hover")) setOpen(null); }, { passive: true });
    // mobile: accordion with photos
    mount.querySelectorAll(".nav__more").forEach((b) => {
      b.addEventListener("click", () => {
        const li = b.closest("li"), open = !li.classList.contains("is-expanded");
        mount.querySelectorAll(".nav__list > li.is-expanded").forEach((x) => { if (x !== li) { x.classList.remove("is-expanded"); x.querySelector(".nav__more").setAttribute("aria-expanded", "false"); } });
        li.classList.toggle("is-expanded", open); b.setAttribute("aria-expanded", String(open));
        if (open) load(li);
      });
    });
  }

  function renderHeader() {
    const mount = document.getElementById("site-header");
    if (!mount) return;
    const currentPage = document.body.dataset.page;

    const links = NAV_ITEMS.map((item) => {
      const isActive = item.match.includes(currentPage);
      const href = buildHref(item);
      const pic = item.avatar ? '<img class="nav__avatar" src="assets/avatar.jpg" alt="" width="20" height="20">' : (NAV_ICONS[item.key] || "");
      const mega = MEGA[LANG][item.key];
      const more = mega ? `<button class="nav__more" type="button" aria-expanded="false" aria-controls="sub-${item.key}" aria-label="${MEGA[LANG].more} ${t.nav[item.key]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>${megaSub(item.key)}` : "";
      return `<li${mega ? ' class="has-sub"' : ""}><a class="nav__link nav__link--${item.key}${item.avatar ? " nav__link--about" : ""}" href="${href}"${isActive ? ' aria-current="page"' : ""}${mega ? ` data-mega="${item.key}"` : ""}>${pic}<span class="nav__txt">${t.nav[item.key]}</span></a>${more}</li>`;
    }).join("");
    const megas = NAV_ITEMS.filter((item) => MEGA[LANG][item.key]).map((item) => megaPanel(item.key, buildHref(item), t.nav[item.key])).join("");

    mount.innerHTML = `
      <div class="site-header__inner">
        <a class="logo brand" href="${HOME_PAGE}"><span class="brand__t"><b class="logo__name">${SITE_NAME}</b><span class="brand__st"><i aria-hidden="true"></i><span class="rot">${t.status.map((s, i) => `<span${i === 0 ? ' class="on"' : ""}>${s}</span>`).join("")}</span></span></span></a>
        <button class="nav__toggle" type="button" aria-expanded="false" aria-controls="primary-nav" aria-label="${t.openMenu}">
          <span class="nav__toggle-icon"></span>
        </button>
        <nav class="nav" id="primary-nav" aria-label="${t.mainNav}">
          <ul class="nav__list">${links}</ul>
          ${renderLangSwitch()}
        </nav>
      </div>
      ${megas}
    `;
    initMega(mount);

    const toggle = mount.querySelector(".nav__toggle");
    const nav = mount.querySelector(".nav");
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!expanded));
      nav.classList.toggle("is-open");
      document.body.classList.toggle("nav-open", !expanded);
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        toggle.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
        document.body.classList.remove("nav-open");
      });
    });
  }

  function renderFooter() {
    const mount = document.getElementById("site-footer");
    if (!mount) return;
    const currentPage = document.body.dataset.page;
    const prefix = currentPage === "home" ? "" : HOME_PAGE;

    const navLinks = FOOTER_ITEMS.map((item) => {
      const href = item.page ? item.page : `${prefix}#${item.hash}`;
      return `<a href="${href}">${t.nav[item.key]}</a>`;
    }).join("");

    mount.innerHTML = `
      <div class="site-footer__inner">
        <div class="site-footer__row">
          <a class="site-footer__logo" href="${HOME_PAGE}">${SITE_NAME}<span>.</span></a>
          <nav class="footer-nav" aria-label="${t.footerNav}">${navLinks}</nav>
        </div>
        <div class="site-footer__bottom">
          <p>&copy; ${new Date().getFullYear()} ${SITE_NAME}. ${t.role}.</p>
        </div>
      </div>
    `;
  }

  // Rotating availability status under the name: one phrase at a time
  function initStatus() {
    const rot = document.querySelector("#site-header .rot");
    if (!rot) return;
    const items = [...rot.children];
    let i = 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setInterval(() => {
      const a = items[i];
      a.classList.remove("on"); a.classList.add("out");
      i = (i + 1) % items.length;
      const b = items[i];
      b.classList.remove("out"); b.classList.add("on");
      setTimeout(() => a.classList.remove("out"), 400);
    }, 3000);
  }

  renderHeader();
  renderFooter();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(initStatus); else initStatus();
}
