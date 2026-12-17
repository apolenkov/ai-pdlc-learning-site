import type { RouteStep } from './model.ts';
import { routeNumber } from './locale.ts';

export const renderSymbol = (step: RouteStep, checked: boolean): string => {
  const flag = checked ? ' data-selfchecked' : '';
  if (step.number)
    return `<span class="course-route__number" aria-hidden="true"${flag}>${routeNumber(step.number).replace(/([aаб])$/u, '<span class="course-route__suffix">$1</span>')}</span>`;
  const drawing =
    step.id === '0'
      ? '<path d="M9 18h6m-5 4h4m-5-8a6 6 0 1 1 6 0c-1 1-1 2-1 4h-4c0-2 0-3-1-4Z"/>'
      : step.id === '0a'
        ? '<path d="M6 3v12m12-6a9 9 0 0 1-9 9"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/>'
        : step.id === 'metarepo'
          ? '<rect x="8" y="2" width="8" height="6" rx="1"/><path d="M12 8v5M5 16v-3h14v3"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/>'
          : step.id === 'architecture'
            ? '<path d="M4 4h16v16H4zM4 9h16M9 9v11"/>'
            : step.id === 'testing'
              ? '<path d="M9 3h6M10 3v6l-5 8a2 2 0 0 0 2 4h10a2 2 0 0 0 2-4l-5-8V3"/><path d="m9 15 2 2 4-4"/>'
              : step.id === 'release'
                ? '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>'
                : step.id === 'observation'
                  ? '<path d="M3 12h4l2-7 4 14 2-7h6"/>'
                  : '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 13h8m-8 4h8"/>';
  return `<span class="course-route__prep" aria-hidden="true"${flag}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" focusable="false">${drawing}</svg></span>`;
};
