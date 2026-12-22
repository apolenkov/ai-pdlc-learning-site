export const LANGUAGE_SWITCH_CSS = `
.language-switch {
  position: relative;
  z-index: 50;
  display: inline-block;
  flex: 0 0 auto;
  margin-inline-start: .25rem;
  align-self: center;
  color: #17231f;
  font: 600 .875rem/1.2 system-ui, sans-serif;
}
.language-switch summary {
  cursor: pointer;
  list-style: none;
  border: 1px solid #62736c;
  border-radius: 999px;
  background: #fff;
  padding: .5rem .75rem;
  box-shadow: 0 2px 8px #17231f22;
}
.language-switch summary::-webkit-details-marker { display: none; }
.language-switch [role="group"] {
  position: absolute;
  z-index: 1100;
  inset-block-start: calc(100% + .25rem);
  inset-inline-end: 0;
  display: grid;
  gap: .2rem;
  min-inline-size: max-content;
  padding: .3rem;
  border: 1px solid #62736c;
  border-radius: .65rem;
  background: #fff;
  box-shadow: 0 5px 18px #17231f33;
}
.site-topbar:has(.language-switch[open]) {
  contain: none;
  overflow: visible;
  z-index: 2147483647 !important;
}
.site-topbar:has(.language-switch[open]) .site-topbar__identity { overflow: visible; }
.site-page-actions:has(.language-switch[open]) {
  contain: none !important;
  overflow: visible !important;
}
.catalog-frame:has(.language-switch[open]),
.shell:has(.language-switch[open]),
.site-frame:has(.language-switch[open]) { z-index: 2147483647 !important; }
.language-switch a {
  padding: .45rem .6rem;
  border-radius: .4rem;
  color: inherit;
  text-decoration: none;
}
.language-switch a:hover,
.language-switch a:focus-visible {
  background: #e5f1ec;
  outline: 2px solid #216650;
}
.language-switch a[aria-current="page"] { font-weight: 750; }

/* A phone row has no room for the whole word at an enlarged text size: the code of the page language stands
   in for it, and the word stays in the accessible name. */
@media (max-width: 480px) {
  .language-switch { margin-inline-start: 0; }
  .language-switch summary {
    display: inline-flex;
    min-block-size: 36px;
    align-items: center;
    padding: .25rem .5rem;
    font-size: 0 !important;
  }
  .language-switch summary::after { font-size: .875rem; }
  html:lang(en) .language-switch summary::after { content: "EN▾" / "EN"; }
  html:lang(ru) .language-switch summary::after { content: "RU▾" / "RU"; }
  html:lang(he) .language-switch summary::after { content: "HE▾" / "HE"; }
  .language-switch [role="group"] { max-inline-size: calc(100vw - 2rem); }
}

@media (min-width: 481px) and (max-width: 40rem) {
  html:not(:has(body[data-stage])):has(.site-topbar .site-page-actions .site-catalog-return) {
    --site-nav-reserve: 132px !important;
  }
  .site-topbar[data-expanded="false"]:has(.site-page-actions .site-catalog-return) {
    height: 112px !important;
    min-height: 112px !important;
    flex-wrap: wrap;
    align-content: flex-start;
    padding-block-start: 8px;
    gap: 2px 8px;
  }
  .site-topbar:has(.site-page-actions .site-catalog-return) .site-topbar__identity,
  .site-topbar:has(.site-page-actions .site-catalog-return) .site-page-actions {
    width: 100%;
    flex: 1 1 100%;
  }
  .site-topbar:has(.site-page-actions .site-catalog-return) .site-page-actions {
    overflow: visible;
    padding-bottom: 0;
  }
  .site-topbar:has(.site-page-actions .site-catalog-return) .language-switch {
    margin-inline-start: auto;
  }
  body:has(.site-topbar .site-page-actions .site-catalog-return) main.reference-shell {
    margin-block-start: var(--site-nav-reserve);
    padding-block-start: 0;
  }
}
`;

export const languageSwitchScript = `
const syncLanguageLinks = () => {
  document.querySelectorAll('.language-switch a').forEach((link) => {
    const destination = new URL(link.href, location.href);
    destination.search = location.search;
    destination.hash = location.hash;
    link.href = destination.href;
  });
};

// Enlarged text can take the phone menu to a second row; the page then starts below the real height.
// A lesson measures the menu together with its course strip, so the strip keeps that value itself.
const keepNavigationReserve = () => {
  const nav = document.querySelector('[data-global-nav]');
  const root = document.documentElement;
  if (!nav || root.classList.contains('has-course-route')) return;
  const phone = matchMedia('(max-width: 480px)');
  const fit = () => {
    const height = nav.offsetHeight;
    if (phone.matches && height > 58) {
      root.style.setProperty('--site-nav-reserve', height + 2 * nav.offsetTop + 'px', 'important');
    } else if (nav.getAttribute('data-expanded') !== 'true') {
      root.style.removeProperty('--site-nav-reserve');
    }
  };
  new ResizeObserver(fit).observe(nav);
};

const installLanguageSwitch = () => {
  syncLanguageLinks();
  keepNavigationReserve();
  document.querySelectorAll('.language-switch').forEach((menu) => {
    menu.addEventListener('toggle', syncLanguageLinks);
  });
  addEventListener('hashchange', syncLanguageLinks);
  addEventListener('popstate', syncLanguageLinks);
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !(event.target instanceof Element)) return;
    const menu = event.target.closest('.language-switch[open]');
    if (!menu) return;
    menu.open = false;
    menu.querySelector('summary')?.focus();
  });
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', installLanguageSwitch, { once: true });
} else {
  installLanguageSwitch();
}
`;
