import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { countOf } from '../../docs/pages/sdlc-development/guides/renderer/common.ts';
import { SIZE_LIMIT } from '../site/build/pages/page-parts.ts';
import { escapeHtml } from '../site/navigation/site-navigation-contract.ts';
import { helpReferenceCatalog, termAnchor, validateHelpReferenceCatalog } from './catalog.ts';
import { readingPages } from './reading/reading-page.ts';
import { referenceDocument } from './reference-document.ts';
import { roleSchemaPanels, roleTeamPanels } from './role-panels.ts';
import type {
  HelpReferenceCatalog,
  ReferenceGlossaryEntry,
  ReferenceGlossaryGroup,
  ReferenceRole,
  ReferenceSource,
} from './types.ts';

const pages = resolve(import.meta.dirname, '../../docs/pages/sdlc-development');

const termCount = (count: number): string => countOf(count, '# term|# terms');

const roleGroups = (
  roles: readonly ReferenceRole[],
): readonly Readonly<{ label: string; roles: readonly ReferenceRole[] }>[] => {
  const groups = new Map<string, ReferenceRole[]>();
  for (const role of roles) groups.set(role.group, [...(groups.get(role.group) ?? []), role]);
  return [...groups.entries()].map(([label, groupedRoles]) => ({ label, roles: groupedRoles }));
};

const roleGroupPresentation = (label: string): Readonly<{ key: string; description: string }> =>
  label === 'Process'
    ? { key: 'process', description: 'Define, implement, and confirm the outcome of a change.' }
    : {
        key: 'environment',
        description: 'Provide the platform, data, security, and operations.',
      };

const renderRoleCards = (roles: readonly ReferenceRole[]): string =>
  roles
    .map(
      (role) =>
        `<article class="reference-role-row reference-role-card"><header><h4>${escapeHtml(role.name)}</h4><p>${escapeHtml(role.responsibility)}</p></header><dl><div><dt>Involved in</dt><dd>${escapeHtml(role.where)}</dd></div><div><dt>Environment profile</dt><dd>${escapeHtml(role.environmentProfile)}</dd></div><div><dt>Allowed actions</dt><dd>${escapeHtml(role.allowedActions)}</dd></div><div><dt>Approves</dt><dd>${escapeHtml(role.confirms)}</dd></div><div class="reference-role-card__evidence"><dt>Recorded as</dt><dd>${escapeHtml(role.evidence)}</dd></div></dl></article>`,
    )
    .join('');

const renderReferenceSources = (sources: readonly ReferenceSource[]): string =>
  `<aside class="reference-links" aria-label="Selected terminology sources"><strong>Selected sources</strong><div>${sources.map((source) => `<a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.label)}&nbsp;↗</a>`).join('')}</div></aside>`;

type RoleGroups = ReturnType<typeof roleGroups>;

const renderRoleGroups = (groups: RoleGroups): string =>
  groups
    .map((group) => {
      const presentation = roleGroupPresentation(group.label);
      return `<section id="role-group-${presentation.key}" class="reference-role-group" aria-labelledby="role-group-${presentation.key}-title"><header><div><h3 id="role-group-${presentation.key}-title">${escapeHtml(group.label)}</h3><p>${escapeHtml(presentation.description)}</p></div><span>${group.roles.length} roles</span></header><div class="reference-role-grid">${renderRoleCards(group.roles)}</div></section>`;
    })
    .join('');

const rolesDocument = (roles: readonly ReferenceRole[], groups: RoleGroups): string => {
  return referenceDocument(
    'Roles and responsibilities',
    'A complete reference to roles and areas of responsibility in the AI PDLC Learning course.',
    `<header class="reference-intro">
      <p class="reference-kicker">Reference · responsibilities</p>
      <h1>Roles and responsibilities</h1>
      <p>Who takes part, what they approve, and which artifact records the result.</p>
    </header>
    ${roleSchemaPanels()}
    <section class="reference-section reference-section--roles" aria-labelledby="roles-table-title">
      <div class="reference-section__heading"><div><p class="reference-section__eyebrow">Responsibility map</p><h2 id="roles-table-title">${roles.length} roles across two areas</h2></div><p>Find the area first, then the role and the evidence it provides.</p></div>
      <nav class="reference-role-index" aria-label="Role areas">${groups
        .map((group) => {
          const presentation = roleGroupPresentation(group.label);
          return `<a href="#role-group-${presentation.key}"><span>${escapeHtml(group.label)}</span><small>${group.roles.length} roles · ${escapeHtml(presentation.description)}</small></a>`;
        })
        .join('')}</nav>
      <div class="reference-role-list" role="group" aria-label="Roles and responsibilities">
        <!-- page-part: role-groups.html -->
      </div>
    </section>
    ${roleTeamPanels()}`,
  );
};

/** The term is the permanent link to its own row. */
const renderGlossaryRow = ({ term, definition }: ReferenceGlossaryEntry): string => {
  const anchor = escapeHtml(termAnchor(term));
  return `<div class="reference-glossary-row" id="${anchor}"><dt><a href="#${anchor}">${escapeHtml(term)}</a></dt><dd>${escapeHtml(definition)}</dd></div>`;
};

/** Hidden until its script runs: without scripts the page is the whole list. */
const glossaryFilter = `<div class="glossary-filter" role="search" data-glossary-filter hidden>
        <label for="glossary-query">Find a term</label>
        <input id="glossary-query" type="search" autocomplete="off" spellcheck="false" aria-controls="glossary-list">
        <p role="status"><span data-glossary-empty hidden>Nothing found. Type only the beginning of the word or clear the field.</span></p>
      </div>`;

const renderGlossaryGroup = (group: ReferenceGlossaryGroup): string =>
  `<section id="glossary-group-${escapeHtml(group.key)}" class="reference-glossary-group" aria-labelledby="glossary-group-${escapeHtml(group.key)}-title"><header><div><h3 id="glossary-group-${escapeHtml(group.key)}-title">${escapeHtml(group.label)}</h3><p>${escapeHtml(group.description)}</p></div><span>${termCount(group.entries.length)}</span></header><dl>${group.entries.map((entry) => renderGlossaryRow(entry)).join('')}</dl></section>`;

/** The head tags that only the glossary needs. */
const glossaryAssets = `  <link rel="stylesheet" href="./glossary.css">
  <script defer src="./glossary-filter.js"></script>`;

const glossaryDocument = (
  glossaryGroups: readonly ReferenceGlossaryGroup[],
  sources: readonly ReferenceSource[],
): string =>
  referenceDocument(
    'Glossary',
    'A complete glossary of terms and abbreviations used in the AI PDLC Learning course.',
    `<header class="reference-intro">
      <p class="reference-kicker">Reference · terminology</p>
      <h1>Glossary</h1>
      <p>Shared definitions for terms and abbreviations used in the maps, process materials, and learning path.</p>
    </header>
    <section class="reference-section reference-section--glossary" aria-labelledby="glossary-table-title">
      <div class="reference-section__heading"><div><p class="reference-section__eyebrow">Reference</p><h2 id="glossary-table-title">${termCount(glossaryGroups.reduce((total, group) => total + group.entries.length, 0))} in ${sectionCount(glossaryGroups.length)}</h2></div><p>Type a word or choose a section.</p></div>
      ${glossaryFilter}
      <nav class="reference-group-index" aria-label="Glossary sections">${glossaryGroups.map((group) => `<a href="#glossary-group-${escapeHtml(group.key)}"><span>${escapeHtml(group.label)}</span><small>${termCount(group.entries.length)}</small></a>`).join('')}</nav>
      ${renderReferenceSources(sources)}
      <div class="reference-glossary-list" id="glossary-list" role="group" aria-label="Terms and definitions">
        <!-- page-part: sections-1.html --><!-- page-part: sections-2.html -->
      </div>
    </section>`,
  ).replace('</head>', () => `${glossaryAssets}\n</head>`);

/** "in five sections": the section count of the glossary heading. */
const sectionCount = (count: number): string => {
  const words = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  const word = words[count - 1];
  if (!word) throw new Error(`The glossary heading names 1-9 sections, not ${count}`);
  return `${word} ${count === 1 ? 'section' : 'sections'}`;
};

export const buildHelpReferencePages = async (
  directory = pages,
  catalog: HelpReferenceCatalog = helpReferenceCatalog,
): Promise<void> => {
  validateHelpReferenceCatalog(catalog);
  const groups = roleGroups(catalog.roles);
  const sections = catalog.glossaryGroups.map(renderGlossaryGroup);
  const middle = Math.ceil(sections.length / 2);
  // Fixed part names keep regeneration deterministic when the catalog grows or shrinks.
  const files = new Map([
    ['roles.html', rolesDocument(catalog.roles, groups)],
    ['roles/role-groups.html', renderRoleGroups(groups) + '\n'],
    ['glossary.html', glossaryDocument(catalog.glossaryGroups, catalog.sources)],
    ['glossary/sections-1.html', sections.slice(0, middle).join('') + '\n'],
    ['glossary/sections-2.html', sections.slice(middle).join('') + '\n'],
    ...readingPages(),
  ]);
  for (const [name, content] of files) {
    const bytes = Buffer.byteLength(content);
    if (bytes > SIZE_LIMIT)
      throw new Error(`${name}: ${bytes} bytes exceeds the 20,000-byte limit`);
  }
  await Promise.all(
    [...files].map(async ([name, content]) => {
      const path = resolve(directory, name);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, content);
    }),
  );
};

if (import.meta.main) await buildHelpReferencePages();
