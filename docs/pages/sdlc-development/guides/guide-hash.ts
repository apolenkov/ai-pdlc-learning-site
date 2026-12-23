/** The course map opens a page on a step anchor (#step-05, #step-06); the hash arrives percent-encoded. */
export const hashAnchorId = (hash: string): string => {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw) return '';
  try {
    return decodeURIComponent(raw);
  } catch {
    // A malformed escape must not stop the guide from rendering.
    return raw;
  }
};

/** Open every fold around the link target, and the folded preparation card when it is the target. */
const openFolds = (target: Element): void => {
  target.querySelector(':scope > .prep-panel')?.setAttribute('open', '');
  let fold = target.closest('details');
  while (fold) {
    fold.open = true;
    fold = fold.parentElement?.closest('details') ?? null;
  }
};

/**
 * The course map opens a lesson straight on a step (#step-05), the landing opens the map on a fold
 * (#maturity-levels): the target may be closed, so the scroll happens after its folds are open.
 */
export const mountLinkedFolds = (doc: Document): void => {
  const hashId = hashAnchorId(location.hash);
  const target = hashId ? doc.getElementById(hashId) : null;
  if (target) openFolds(target);
  // A click on the same link again changes no hash, so the fold opens on the click itself.
  doc.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
    const linked = link && doc.getElementById(hashAnchorId(link.hash));
    if (linked) openFolds(linked);
  });
  target?.scrollIntoView({ block: 'start' });
};
