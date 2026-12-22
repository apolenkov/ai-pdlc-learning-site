/**
 * Inline script right after the strip of a lesson page. It runs before the first paint and gives the
 * fixed strip its place under the menu and the page the room for both, so the text does not move when
 * course-motion.js starts. bindSticky (strip.ts) sets the same values and then keeps them up to date.
 */
export const ROUTE_RESERVE_SCRIPT =
  '(()=>{' +
  'const strip=document.currentScript.previousElementSibling;' +
  "const nav=document.querySelector('[data-global-nav]');" +
  'const root=document.documentElement;' +
  "root.classList.add('has-course-route');" +
  'const origin=nav.offsetTop+nav.offsetHeight;' +
  "root.style.setProperty('--route-origin-top',origin+'px');" +
  "root.style.setProperty('--route-top',origin+'px');" +
  'const height=strip.offsetHeight;' +
  "root.style.setProperty('--route-height',height+'px');" +
  "root.style.setProperty('--route-sticky-height',height+origin+'px');" +
  "root.style.setProperty('--site-nav-reserve',origin+height+24+'px');" +
  '})()';
