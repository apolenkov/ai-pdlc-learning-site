export const LANGUAGE_SWITCH_CSS = `
@layer shell {
.site-topbar:has(.language-switch[open]) {
  contain: none !important;
  overflow: visible !important;
  z-index: 2147483647 !important;
}
.site-topbar:not(.deck-topbar) .language-switch { margin-inline-start: auto; }
.site-topbar:has(.language-switch[open]) .site-topbar__identity { overflow: visible !important; }
.site-page-actions:has(.language-switch[open]) { contain: none !important; overflow: visible !important; }
}
@layer language-switch {
.language-switch {
  position: relative;
  z-index: 50;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  align-self: center;
  margin-inline-start: 0;
  color: var(--course-ink-muted);
  font-family: var(--course-font-body);
  font-size: var(--course-text-small);
  font-weight: 600;
  line-height: 1.4286;
}
.language-switch summary {
  display: inline-flex;
  align-items: center;
  gap: var(--course-space-2);
  min-height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--course-radius-sm);
  background: none;
  color: inherit;
  font: inherit;
  list-style: none;
  white-space: nowrap;
  cursor: pointer;
  transition: color 160ms ease-out;
}
.language-switch summary::-webkit-details-marker { display: none; }
.language-switch summary::after {
  content: "";
  width: 0;
  height: 0;
  border-inline: 4px solid transparent;
  border-block-start: 5px solid currentColor;
  transition: transform 160ms ease-out;
}
.language-switch[open] summary::after { transform: rotate(180deg); }
.language-switch summary:hover { color: var(--course-green-deep); }
.language-switch summary:focus-visible {
  outline: 3px solid var(--course-blue);
  outline-offset: -3px;
  border-radius: var(--course-radius-xs);
}
.language-switch [role="group"] {
  position: absolute;
  z-index: 60;
  inset-block-start: calc(100% + var(--course-space-1));
  inset-inline-end: 0;
  display: grid;
  gap: var(--course-space-1);
  min-inline-size: 160px;
  padding: var(--course-space-2);
  border: 0;
  border-radius: var(--course-radius-md);
  background: var(--course-paper-1);
  box-shadow: var(--course-shadow-pop);
}
.language-switch a {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: var(--course-space-2) var(--course-space-3);
  border-radius: var(--course-radius-sm);
  color: var(--course-ink-strong);
  font-size: var(--course-text-small);
  font-weight: 400;
  line-height: 1.4286;
  text-decoration: none;
}
.language-switch a:hover,
.language-switch a:focus-visible {
  background: var(--course-green-soft);
  color: var(--course-green-deep);
  outline: 3px solid var(--course-blue);
  outline-offset: -3px;
}
.language-switch a[aria-current="page"] { color: var(--course-green); font-weight: 600; }

/* Below 480 px the current language shows as a code; the word stays in the accessible name. */
@media (width < 480px) {
  .language-switch summary {
    justify-content: center;
    min-inline-size: 44px;
    padding-inline: var(--course-space-1);
    font-size: 0 !important;
    gap: 0;
  }
  .language-switch summary::before {
    content: "EN";
    font-size: var(--course-text-small);
    font-weight: 600;
    line-height: 1.4286;
  }
  html:lang(ru) .language-switch summary::before { content: "RU"; }
  html:lang(he) .language-switch summary::before { content: "HE"; }
  .language-switch summary::after { margin-inline-start: var(--course-space-1); }
  .language-switch [role="group"] { max-inline-size: calc(100vw - 2 * var(--course-page-gutter)); }
}
@media (prefers-reduced-motion: reduce) {
  .language-switch summary,
  .language-switch summary::after { transition: none; }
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

// A menu taller than the header height would cover half the screen while sticking:
// it then scrolls away with the page and only the route strip stays pinned.
const keepHeaderHeight = () => {
  const nav = document.querySelector('[data-global-nav]');
  if (!nav || nav.classList.contains('deck-topbar')) return;
  const root = document.documentElement;
  const strip = document.querySelector('.course-route');
  const fit = () => {
    const limit = Number.parseFloat(getComputedStyle(root).getPropertyValue('--course-header-height')) || 112;
    const height = nav.getBoundingClientRect().height + (strip ? strip.getBoundingClientRect().height : 0);
    root.classList.toggle('is-header-tall', height > limit);
  };
  const observer = new ResizeObserver(fit);
  observer.observe(nav);
  if (strip) observer.observe(strip);
  fit();
};

// Tab follows what the reader sees on a phone: the links the Menu button opens come after it. The
// button is hidden on wide screens and CSS sets the row of a phone, so the picture does not change.
const putMenuButtonFirst = () => {
  const nav = document.querySelector('[data-global-nav]:not(.deck-topbar)');
  const more = nav?.querySelector('.site-nav-more');
  if (more) nav.querySelector('.site-global-link')?.before(more);
};

const installLanguageSwitch = () => {
  syncLanguageLinks();
  putMenuButtonFirst();
  keepHeaderHeight();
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
