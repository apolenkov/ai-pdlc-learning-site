import { escapeHtml } from '../site/navigation/site-navigation-contract.ts';

const productRoleMapRows = [
  'Product owner',
  'Tech lead',
  'Developer',
  'Quality engineer',
  'Analyst',
  'Architect',
  'Coach or mentor',
  'AI PDLC Process Development Team',
  'DevOps team',
  'User support',
  'Feedback',
] as const;

export const roleSchemaPanels =
  (): string => `<section class="reference-panel" aria-labelledby="roles-rule-title">
      <header><div><h2 id="roles-rule-title">A role is not a person</h2><p>A role is a function in the process, not a job title. One person can hold several roles.</p></div></header>
      <ul class="reference-rule-list">
        <li><strong>Author ≠ approver.</strong> One participant authors a stage and another approves its result. A person does not approve their own decision.</li>
        <li><strong>Exception: stage 1.</strong> The product owner writes and approves the Intent; one person owns both the idea and its boundaries.</li>
        <li><strong>Stages 2–7 have no exceptions.</strong> Each stage has a separate author and approver.</li>
      </ul>
    </section>
    <section id="roles-c4" class="reference-panel" aria-labelledby="roles-c4-title">
      <header><div><h2 id="roles-c4-title">Architecture across the C4 levels</h2><p>Levels of <a href="https://c4model.com">Simon Brown's C4 model</a> and how work is assigned across the team.</p></div></header>
      <div class="reference-table-wrap">
        <p class="reference-table-hint">Scroll the table sideways to see all columns.</p>
        <div class="reference-table-scroll" role="region" aria-labelledby="roles-c4-title" tabindex="0">
          <table class="reference-table">
            <thead><tr><th scope="col">Level</th><th scope="col">Author</th><th scope="col">Artifact</th><th scope="col">Approver</th></tr></thead>
            <tbody>
              <tr><th scope="row">1. Context</th><td data-label="Author">Architect</td><td data-label="Artifact">ADR</td><td data-label="Approver">Architect (ADR)</td></tr>
              <tr><th scope="row">2. Containers</th><td data-label="Author">Architect</td><td data-label="Artifact">ADR</td><td data-label="Approver">Architect (ADR)</td></tr>
              <tr><th scope="row">3. Components</th><td data-label="Author">Architect</td><td data-label="Artifact"><code>design.md</code></td><td data-label="Approver">Product owner</td></tr>
              <tr><th scope="row">4. Code</th><td data-label="Author">Architect</td><td data-label="Artifact"><code>design.md</code></td><td data-label="Approver">Product owner</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <ul class="reference-rule-list">
        <li>The analyst and tech lead review <code>design.md</code>.</li>
        <li>For levels 3 and 4, an agent drafts the design based on the repository.</li>
        <li>Anyone on the team can propose an ADR after consulting the architect. The architect signs it.</li>
      </ul>
    </section>`;

export const roleTeamPanels =
  (): string => `<section class="reference-panel" aria-labelledby="roles-team-title">
      <header><div><h2 id="roles-team-title">Product team and shared roles</h2><p>The product team owns the product. Some roles come from the process development team or platform and serve multiple products.</p></div></header>
      <div class="reference-team-grid">
        <div><h3>Product team</h3><p>Owns the product from intent through monitoring.</p><ul><li>product owner</li><li>tech lead</li><li>developers</li><li>quality engineer</li><li>analyst</li></ul></div>
        <div><h3>Shared roles</h3><p>Come from the AI PDLC process development team or the platform team.</p><ul><li>architect — signs ADRs, and decisions may be shared across products</li><li>coach or mentor</li><li>AI PDLC Process Development Team</li></ul></div>
        <div><h3>Feedback</h3><p>A separate role, distinct from user support.</p><ul><li>collects operational and monitoring signals</li><li>feeds them into a new Intent</li></ul></div>
      </div>
    </section>
    <section class="reference-panel" aria-labelledby="roles-map-title">
      <header><div><h2 id="roles-map-title">Product role map</h2><p>Complete the “role → owner” template for each product. Use job titles, not personal names, in the learning example.</p></div></header>
      <dl class="reference-role-map">${productRoleMapRows
        .map(
          (role) =>
            `<div><dt>${escapeHtml(role)}</dt><dd><span class="reference-role-map__slot">owner</span></dd></div>`,
        )
        .join('')}</dl>
    </section>`;
