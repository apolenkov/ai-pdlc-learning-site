// Enhance only complete figures; all panes remain visible until this point.
const figureSelector = '[data-figure-pick], [data-figure-stepper]';
const owned = <T extends Element>(figure: HTMLElement, selector: string): T[] =>
  [...figure.querySelectorAll<T>(selector)].filter(
    (node) => node.closest(figureSelector) === figure,
  );
/** What a sighted reader sees on a pick; the lines of a drawn card are separate words, not one glued string. */
const visibleText = (pick: HTMLElement): string => {
  const lines = [...pick.querySelectorAll('text')].map((line) => line.textContent);
  return (lines.length ? lines.join(' ') : (pick.textContent ?? '')).trim().replace(/\s+/gu, ' ');
};
const show = (panes: HTMLElement[], key: string): void => {
  panes.forEach((pane) => {
    pane.hidden = pane.dataset.pane !== key;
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

const enhancePicker = (figure: HTMLElement, panes: HTMLElement[]): void => {
  const picks = owned<HTMLElement>(figure, '[data-pick]');
  if (
    !picks.length ||
    picks.some((pick) => !panes.some((pane) => pane.dataset.pane === pick.dataset.pick))
  )
    return;
  const select = (pick: HTMLElement) => {
    show(panes, pick.dataset.pick!);
    // A card is drawn twice: in the picture and in its phone view.
    picks.forEach((item) => {
      item.setAttribute('aria-pressed', String(item.dataset.pick === pick.dataset.pick));
    });
  };
  picks.forEach((pick) => {
    const visibleLabel = visibleText(pick);
    const description = pick.getAttribute('aria-label');
    if (visibleLabel && description && !description.includes(visibleLabel)) {
      pick.setAttribute('aria-label', `${visibleLabel} · ${description}`);
    }
    if (!(pick instanceof HTMLButtonElement)) {
      pick.setAttribute('role', 'button');
      pick.setAttribute('tabindex', '0');
      pick.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          select(pick);
        }
      });
    }
    pick.addEventListener('click', () => {
      select(pick);
      reveal(pick, panes);
    });
  });
  figure.classList.add('is-enhanced');
  select(picks.find((pick) => pick.getAttribute('aria-pressed') === 'true') ?? picks[0]!);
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

const enhanceStepper = (figure: HTMLElement, panes: HTMLElement[]): void => {
  const prev = owned<HTMLButtonElement>(figure, 'button[data-step-prev]')[0];
  const next = owned<HTMLButtonElement>(figure, 'button[data-step-next]')[0];
  const count = owned<HTMLElement>(figure, '[data-step-count]')[0];
  const ordered = [...panes].sort((a, b) => Number(a.dataset.pane) - Number(b.dataset.pane));
  if (
    !prev ||
    !next ||
    !count ||
    ordered.some((pane, index) => pane.dataset.pane !== String(index + 1))
  )
    return;
  let index = 0;
  const update = () => {
    show(panes, ordered[index]!.dataset.pane!);
    count.textContent = `${index + 1} of ${ordered.length}`;
    prev.disabled = index === 0;
    next.disabled = index === ordered.length - 1;
  };
  count.setAttribute('aria-live', 'polite');
  count.setAttribute('aria-atomic', 'true');
  prev.addEventListener('click', () => {
    index = Math.max(0, index - 1);
    keepInPlace(prev, update);
  });
  next.addEventListener('click', () => {
    index = Math.min(ordered.length - 1, index + 1);
    keepInPlace(next, update);
  });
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
