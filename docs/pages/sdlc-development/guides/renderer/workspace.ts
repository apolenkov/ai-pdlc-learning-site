export const workspaceMap = (id: string): string =>
  id === '3-star'
    ? `<section class="card card--wide workspace-map" id="workspace-map" aria-labelledby="workspace-map-title">
  <h2 id="workspace-map-title">Where the requirements are and where the code is</h2>
  <p>In step 5 “Product context”, you prepare the requirements. In the working model, the metarepository <code>product-meta</code> stores the context, links and <code>services.lock.yaml</code>, while the separate Store <code>product-specs</code> — requirements and OpenSpec changes. Service repositories store the code.</p>
  <p>A combined training Store example is provided here: <code>ai-pdlc-learning-stage-4-requirements</code> contains the requirements and the course context. The historical name Store <code>sdd-credit-calculator-product-meta</code> is kept for the issued kit; it does not merge meta-repo and Store in the working model.</p>
  <p>The verified baseline and the kit's links are prepared by the organizer — an architect, tech lead or developer. The training kit is two working copies of repositories side by side. You clone your personal copy of the requirements repository through VS Code from the issued branch, and the skill prepares the code copy. You do not need to create a third folder for this kit.</p>
  <p>You edit only the planning in the requirements repository and read the code in the pinned service snapshot as context, without changing it. The line <code>store:</code> in <code>openspec/config.yaml</code> of the code specifies the name of the registered Store; its root is the assigned working copy of the requirements with the folder <code>openspec/</code>.</p>
  <p>Implementation tasks stay unchecked; the handoff to the developer happens later and separately, in the collapsed <a href="#implementation">handoff block</a> below.</p>
  <figure class="workspace-map__figure">
    <div class="workspace-map__folders">
      <section class="workspace-map__folder" aria-labelledby="planning-folder-title">
        <h3 id="planning-folder-title"><code>ai-pdlc-learning-stage-4-requirements</code></h3>
        <code class="workspace-map__path">ai-pdlc-learning-stage-4-requirements/</code>
        <ul><li><code>openspec/</code> — the editable requirements root: Changes, specs and tasks.</li><li>Implementation tasks remain unchecked: the developer closes them after code review.</li><li><code>.workspace/</code> — read-only snapshots, not a place for development.</li></ul>
      </section>
      <div class="workspace-map__connection"><span class="workspace-map__arrow" aria-hidden="true"></span><strong>Pointer to the Store</strong><span>Commands run from the code folder use the pointer to find the active requirements and tasks in the requirements folder.</span></div>
      <section class="workspace-map__folder" aria-labelledby="code-folder-title">
        <h3 id="code-folder-title"><code>ai-pdlc-learning-stage-4-code</code></h3>
        <code class="workspace-map__path">ai-pdlc-learning-stage-4-code/</code>
        <ul><li><code>src/</code> — the calculator code on the issued service snapshot.</li><li><code>test/</code> — application tests.</li><li><code>openspec/config.yaml</code> — a pointer, not a second copy of the requirements.</li></ul>
      </section>
    </div>
  </figure>
</section>`
    : '';
