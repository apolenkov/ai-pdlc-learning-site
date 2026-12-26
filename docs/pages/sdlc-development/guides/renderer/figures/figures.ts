// Enhance only complete figures; all panes remain visible until this point.
const figureSelector = '[data-figure-pick], [data-figure-stepper]';
const owned = <T extends Element>(figure: HTMLElement, selector: string): T[] =>
  [...figure.querySelectorAll<T>(selector)].filter(
    (node) => node.closest(figureSelector) === figure,
  );
/** What a sighted reader sees on a pick; the lines of a drawn card are separate words, not one glued string. */
const visibleText = (pick: HTMLElement): string => {
  const lines = [...pick.querySelectorAll('text')].map((line) => line.textContent);
  return (lines.length ? lines.join(' ') : pick.textContent).trim().replace(/\s+/gu, ' ');
};
const show = (panes: HTMLElement[], key: string): void => {
  panes.forEach((pane) => {
    Object.assign(pane, { hidden: pane.dataset.pane !== key });
  });
};

/** In the phone view the panel opens under a long list, so the page goes to it. */
const reveal = (pick: HTMLElement, panes: HTMLElement[]): void => {
  if (!pick.closest('.course-figure__flow')) return;
  panes
    .find((pane) => !pane.hidden)
    ?.scrollIntoView({
      block: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
};

/** The label a sighted reader sees is folded into the screen-reader name, never replaces it. */
const mergeVisibleLabel = (pick: HTMLElement): void => {
  const visibleLabel = visibleText(pick);
  const description = pick.getAttribute('aria-label');
  if (visibleLabel && description && !description.includes(visibleLabel))
    pick.setAttribute('aria-label', `${visibleLabel} · ${description}`);
};

/** A drawn card that is not a button gets the button role, focus and keyboard activation. */
const asButton = (pick: HTMLElement, activate: () => void): void => {
  if (pick instanceof HTMLButtonElement) return;
  pick.setAttribute('role', 'button');
  pick.setAttribute('tabindex', '0');
  pick.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    activate();
  });
};

const enhancePicker = (figure: HTMLElement, panes: HTMLElement[]): void => {
  const picks = owned<HTMLElement>(figure, '[data-pick]');
  if (
    !picks.length ||
    picks.some((pick) => !panes.some((pane) => pane.dataset.pane === pick.dataset.pick))
  )
    return;
  const select = (pick: HTMLElement): void => {
    const key = pick.dataset.pick;
    if (key === undefined) return;
    show(panes, key);
    // A card is drawn twice: in the picture and in its phone view.
    picks.forEach((item) => {
      item.setAttribute('aria-pressed', String(item.dataset.pick === key));
    });
  };
  picks.forEach((pick) => {
    mergeVisibleLabel(pick);
    asButton(pick, () => {
      select(pick);
    });
    pick.addEventListener('click', () => {
      select(pick);
      reveal(pick, panes);
    });
  });
  figure.classList.add('is-enhanced');
  const first = picks.find((pick) => pick.getAttribute('aria-pressed') === 'true') ?? picks[0];
  if (first) select(first);
};

/**
 * Change what is above a control and scroll by as much as the control moved: on a phone the steps differ in height,
 * and the button stays under the finger.
 */
export const keepInPlace = (
  control: Readonly<{ getBoundingClientRect: () => Readonly<{ top: number }> }>,
  change: () => void,
  scroll: (top: number) => void = (top) => {
    scrollBy({ top, behavior: 'instant' });
  },
): void => {
  const before = control.getBoundingClientRect().top;
  change();
  const moved = control.getBoundingClientRect().top - before;
  if (moved !== 0) scroll(moved);
};

/** A step button moves the index and keeps the button under the finger when panes change height. */
const wireStep = (button: HTMLButtonElement, move: () => void, update: () => void): void => {
  button.addEventListener('click', () => {
    move();
    keepInPlace(button, update);
  });
};

/** The stepper works only when both buttons and the count exist on the figure. */
const stepperControls = (
  figure: HTMLElement,
): [HTMLButtonElement, HTMLButtonElement, HTMLElement] | null => {
  const prev = owned<HTMLButtonElement>(figure, 'button[data-step-prev]')[0];
  const next = owned<HTMLButtonElement>(figure, 'button[data-step-next]')[0];
  const count = owned<HTMLElement>(figure, '[data-step-count]')[0];
  return prev && next && count ? [prev, next, count] : null;
};

const enhanceStepper = (figure: HTMLElement, panes: HTMLElement[]): void => {
  const controls = stepperControls(figure);
  if (!controls) return;
  const [prev, next, count] = controls;
  const ordered = [...panes].sort((a, b) => Number(a.dataset.pane) - Number(b.dataset.pane));
  if (ordered.some((pane, index) => pane.dataset.pane !== String(index + 1))) return;
  let index = 0;
  const update = () => {
    const pane = ordered[index];
    if (pane?.dataset.pane === undefined) return;
    show(panes, pane.dataset.pane);
    count.textContent = `${index + 1} of ${ordered.length}`;
    prev.disabled = index === 0;
    next.disabled = index === ordered.length - 1;
  };
  count.setAttribute('aria-live', 'polite');
  count.setAttribute('aria-atomic', 'true');
  const back = (): void => {
    index = Math.max(0, index - 1);
  };
  const forward = (): void => {
    index = Math.min(ordered.length - 1, index + 1);
  };
  wireStep(prev, back, update);
  wireStep(next, forward, update);
  figure.classList.add('is-enhanced');
  update();
};

export const enhanceFigures = (main: HTMLElement): void => {
  main.querySelectorAll<HTMLElement>(figureSelector).forEach((figure) => {
    const panes = owned<HTMLElement>(figure, '[data-pane]');
    if (!panes.length) return;
    if (figure.hasAttribute('data-figure-pick')) enhancePicker(figure, panes);
    else enhanceStepper(figure, panes);
  });
};
