/**
 * Reusable header/footer injected on every page.
 * Each page sets `document.body.dataset.page` to one of:
 * "home" | "cv" | "case" | "product", and `document.documentElement.lang` to "es" or "en".
 * English (default) pages: index.html, caso-*.html, cv.html
 * Spanish pages: index-es.html, caso-*-es.html, cv-es.html
 */
(function () {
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
    investigaciones: '<svg class="nav__ico" viewBox="0 0 24 24" aria-hidden="true"><g class="ico-lens"><circle cx="10.5" cy="10.5" r="6"/><path class="ico-glint" d="M8 8.4a3.4 3.4 0 0 1 2.4-1.1"/><path d="m15 15 5 5"/></g></svg>',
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

  function renderHeader() {
    const mount = document.getElementById("site-header");
    if (!mount) return;
    const currentPage = document.body.dataset.page;

    const links = NAV_ITEMS.map((item) => {
      const isActive = item.match.includes(currentPage);
      const href = buildHref(item);
      const pic = item.avatar ? '<img class="nav__avatar" src="assets/avatar.jpg" alt="" width="20" height="20">' : (NAV_ICONS[item.key] || "");
      return `<li><a class="nav__link nav__link--${item.key}${item.avatar ? " nav__link--about" : ""}" href="${href}"${isActive ? ' aria-current="page"' : ""}>${pic}<span class="nav__txt">${t.nav[item.key]}</span></a></li>`;
    }).join("");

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
    `;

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
})();
