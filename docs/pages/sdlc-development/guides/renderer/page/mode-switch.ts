// Entry-mode A/B switchers: one remembered choice per guide; without JS both
// variants stay visible as two sections, like figure panes before enhancement.

/** The remembered choice; a private window without storage just keeps the default. */
const remember = (key: string, mode: string): void => {
  try {
    localStorage.setItem(key, mode);
  } catch {
    /* private mode: memory is optional */
  }
};

const wireSwitch = (key: string, sw: HTMLElement, apply: (mode: string) => void): void => {
  sw.addEventListener('click', (event) => {
    const btn =
      event.target instanceof HTMLElement
        ? event.target.closest<HTMLButtonElement>('button[data-mode]')
        : null;
    const mode = btn?.dataset.mode;
    if (!mode) return;
    remember(key, mode);
    apply(mode);
  });
};

export const mountModeSwitches = (main: HTMLElement, stageId: string): void => {
  const switches = [...main.querySelectorAll<HTMLElement>('[data-mode-switch]')];
  if (!switches.length) return;
  const key = `guide-mode:${stageId}`;
  const apply = (mode: string): void => {
    Object.assign(main.dataset, { mode });
    switches.forEach((sw) => {
      sw.querySelectorAll<HTMLButtonElement>('button[data-mode]').forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
      });
    });
  };
  switches.forEach((sw) => {
    wireSwitch(key, sw, apply);
  });
  main.classList.add('mode-enhanced');
  let stored = 'a';
  try {
    stored = localStorage.getItem(key) === 'b' ? 'b' : 'a';
  } catch {
    /* ignore */
  }
  apply(stored);
};
