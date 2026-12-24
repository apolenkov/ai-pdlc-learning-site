    (() => {
      const slides = [...document.querySelectorAll(".slide")];
      const previous = document.getElementById("previous");
      const next = document.getElementById("next");
      const counter = document.getElementById("counter");
      const progress = document.getElementById("progress");
      const overview = document.getElementById("overview");
      const overviewScrim = document.getElementById("overview-scrim");
      const overviewToggle = document.getElementById("overview-toggle");
      const overviewClose = document.getElementById("overview-close");
      const speakerPanel = document.getElementById("speaker-panel");
      const speakerScrim = document.getElementById("speaker-scrim");
      const speakerToggle = document.getElementById("speaker-toggle");
      const speakerClose = document.getElementById("speaker-close");
      const speakerTitle = document.getElementById("speaker-title");
      const speakerContext = document.getElementById("speaker-context");
      const speakerThesis = document.getElementById("speaker-thesis");
      const speakerCopy = document.getElementById("speaker-copy");
      const speakerBoundary = document.getElementById("speaker-boundary");
      const speakerTransition = document.getElementById("speaker-transition");
      const overviewItems = [...document.querySelectorAll("[data-jump]")];
      const pageRegions = [...document.querySelectorAll(".deck-topbar, .deck-progress, .deck, .skip-link")];
      const total = slides.length;
      const speakerNotes = [
        { title: "Development has sped up. The full lifecycle matters", thesis: "Writing code faster does not, by itself, speed up delivery of a change.", copy: "We will follow the classic SDLC, from goals and specifications through design, development, and verification to release and observed outcomes. External industry signals help show the shift toward the full lifecycle, but they do not replace measuring our own process.", boundary: "This is a working map informed by external signals. It does not establish a bottleneck in our team or provide a local metric.", transition: "Next, I will show a practice that turns intent into a verifiable specification." },
        { title: "Specification-Driven Development", thesis: "Before implementation, the team records what is changing, its boundaries, and how the outcome will be checked.", copy: "The left side shows the parts of a specification: intent, boundaries, scenarios, and completion criteria. The right side shows a closed loop from description through implementation and verification to possible refinement. Here, the specification is not an extra report but a verifiable change plan that connects intent with code and evidence.", boundary: "This is not a return to a rigid waterfall model: the specification can be refined based on verification results. The approach does not promise a universal productivity gain.", transition: "The next slide breaks this lifecycle into four layers." },
        { title: "Four layers make the lifecycle verifiable", thesis: "Each layer adds an artifact and a clear review role, from intent through readiness.", copy: "The matrix contrasts an undocumented request with the target model. Jira stores the task; Confluence mirrors the version in Git. The product owner checks the result against the request, the analyst checks its content, and the tech lead checks feasibility, security, and testability. An architect joins when specific indicators appear or when there is a dispute. Review consists of product-owner approval and comments from the analyst and tech lead; in our example, the product owner, who also owns the decision, accepts the change as well.", boundary: "This is the target process model; it does not claim that every team already works the same way.", transition: "Now I will show the levels through which this model can be introduced gradually." },
        { title: "Three process maturity levels", thesis: "A shared template, human approval, and managed change form three cumulative maturity levels.", copy: "The scale does not change with the number of learning exercises. The learning path has preparation, six steps and the Implementation stage: Steps 1–3, “How a product team works” (Step 4), Step 5, the Step 6 branches (6a/6b), and the Implementation stage. The manual change in Step 3 is required; its “With a model” section is optional. In Step 5, the learner receives a verified baseline with an exact SHA; no code is implemented during analysis.", boundary: "Completing the course does not establish the maturity of a real product. That requires evidence verified for that product.", transition: "Next are the optional “With a model” sections in Steps 1–3 and the model-only route in Step 5." },
        { title: "“With a model” sections and human approval", thesis: "A pilot checks whether a model can reduce manual preparation; people give approval.", copy: "Steps 1–3 include collapsed “With a model” sections: the model prepares a draft and comments, and people review them against the acceptance rule. Step 5 is a required route through the OpenSpec repository with a model.", boundary: "This does not grant automatic permission to implement code or access a production environment; those require a separate decision. The external route is for the learning context only. A model does not approve work on behalf of people.", transition: "The next slide shows how the OpenSpec repository links the product and its services in the required Step 5 route." },
        { title: "The metarepository provides one entry point", thesis: "The OpenSpec repository stores requirements and changes, while service repositories retain code and tests.", copy: "The analyst receives a prepared product workspace, starts the setup skill, and manages the change with a model in VS Code. The accepted baseline’s actual active changes, with their dependencies, are transferred into the repository. The analyst then follows the Step 5 route within the amount limit. No code changes at this stage. The setup skill connects a copy of the service; a developer applies the change after it is accepted.", boundary: "The metarepository does not authorize changing all services as one package. The developer works in a separate service folder, not in the read-only .workspace. Guide and OpenSpec links are working entry points, not the final business outcome.", transition: "The final slide shows how expansion is checked across one product and then a portfolio." },
        { title: "From a learning example to a product portfolio", thesis: "Expand the standard only after observing a result at the previous scale.", copy: "First, the learner completes preparation, then Steps 1–3, “How a product team works” (Step 4), Step 5 with a model, and the Step 6 branches; the workshop follows. The manual OpenSpec change with a term measured in years in Step 3 is required. Step 5 needs either the verified issued baseline or your accepted Step 3 result. Different people provide Step 5 approval and comments. The “With a model” sections use the same files. Implementation is in a separate workshop. Next, one real product gets an OpenSpec repository and a measurable pilot. If the results are stable, the criteria move into the portfolio through managed merge requests.", boundary: "The learning example verifies the requirements route; it does not prove business impact or readiness of the whole environment.", transition: "The next step is a repeatable pilot with a saved requirements baseline and independent checks." },
      ];
      const initialSlideMatch = window.location.hash.match(/slide-(\d+)/);
      const initialSlide = Number.parseInt(initialSlideMatch?.[1] || "1", 10);
      let index = Number.isFinite(initialSlide) ? Math.max(0, Math.min(total - 1, initialSlide - 1)) : 0;
      const hasInitialSlideHash = Boolean(initialSlideMatch);
      // This page is a slide deck, so it always uses the focused canvas. The
      // former presentation/document switch was removed from the UI; keeping
      // one deterministic mode avoids a second navigation model and layout
      // jumps between the catalog and the deck.
      const presentation = true;

      const pad = value => String(value).padStart(2, "0");

      const updateUrl = () => {
        const url = new URL(window.location.href);
        url.hash = `slide-${index + 1}`;
        window.history.replaceState(null, "", url);
      };

      const render = ({ syncUrl = true } = {}) => {
        document.body.classList.toggle("is-presentation", presentation);
        slides.forEach((slide, slideIndex) => {
          const active = slideIndex === index;
          slide.classList.toggle("is-active", active);
          slide.setAttribute("aria-hidden", "false");
          if (active) slide.setAttribute("tabindex", "-1");
          else slide.removeAttribute("tabindex");
        });
        counter.textContent = `${pad(index + 1)} / ${pad(total)}`;
        progress.style.width = `${((index + 1) / total) * 100}%`;
        previous.disabled = index === 0;
        next.disabled = index === total - 1;
        overviewItems.forEach(item => { item.classList.toggle("is-current", Number(item.dataset.jump) === index + 1); });
        const note = speakerNotes[index];
        speakerTitle.textContent = `Talk: ${note.title}`;
        speakerContext.textContent = `Slide ${index + 1} · 35–60 seconds`;
        speakerThesis.textContent = note.thesis;
        speakerCopy.textContent = note.copy;
        speakerBoundary.textContent = note.boundary;
        speakerTransition.textContent = note.transition;
        if (syncUrl) updateUrl();
      };

      let navigationTarget = null;

      const go = target => {
        const nextIndex = Math.max(0, Math.min(total - 1, target));
        const alreadyAtTarget = nextIndex === index;
        index = nextIndex;
        const targetSlide = document.getElementById(`slide-${index + 1}`);
        navigationTarget = alreadyAtTarget ? null : index;
        render();
        targetSlide.scrollIntoView({ behavior: "auto", block: "start" });
        targetSlide.focus({ preventScroll: true });
      };

      let overviewOpener = overviewToggle;
      let speakerOpener = speakerToggle;
      let modalScrollLock = null;

      const syncModalScrollLock = () => {
        const modalOpen = overview.classList.contains("is-open") || speakerPanel.classList.contains("is-open");
        if (modalOpen && modalScrollLock === null) {
          modalScrollLock = {
            scrollY: window.scrollY,
            htmlOverflow: document.documentElement.style.overflow,
            bodyOverflow: document.body.style.overflow,
          };
          document.documentElement.style.overflow = "hidden";
          document.body.style.overflow = "hidden";
        } else if (!modalOpen && modalScrollLock !== null) {
          const previous = modalScrollLock;
          modalScrollLock = null;
          document.documentElement.style.overflow = previous.htmlOverflow;
          document.body.style.overflow = previous.bodyOverflow;
          window.scrollTo(0, previous.scrollY);
        }
      };

      const trapFocus = (event, container) => {
        const focusable = [...container.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex=\"-1\"])")].filter(element => !element.disabled && !element.hidden);
        const first = focusable[0];
        const last = focusable.at(-1);
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      };

      const setSpeaker = (open, restoreFocus = true) => {
        if (open && overview.classList.contains("is-open")) setOverview(false, false);
        if (open) {
          const activeElement = document.activeElement;
          speakerOpener = activeElement instanceof HTMLElement && !speakerPanel.contains(activeElement) ? activeElement : speakerToggle;
        }
        speakerPanel.classList.toggle("is-open", open);
        speakerScrim.classList.toggle("is-open", open);
        speakerPanel.setAttribute("aria-hidden", String(!open));
        speakerToggle.setAttribute("aria-expanded", String(open));
        pageRegions.forEach(region => { region.inert = open; });
        syncModalScrollLock();
        if (open) speakerClose.focus();
        else if (restoreFocus) (speakerOpener?.isConnected ? speakerOpener : speakerToggle).focus();
      };

      const setOverview = (open, restoreFocus = true) => {
        if (open && speakerPanel.classList.contains("is-open")) setSpeaker(false, false);
        if (open) {
          const activeElement = document.activeElement;
          overviewOpener = activeElement instanceof HTMLElement && !overview.contains(activeElement)
            ? activeElement
            : overviewToggle;
        }
        overview.classList.toggle("is-open", open);
        overviewScrim.classList.toggle("is-open", open);
        overview.setAttribute("aria-hidden", String(!open));
        overviewToggle.setAttribute("aria-expanded", String(open));
        pageRegions.forEach(region => { region.inert = open; });
        syncModalScrollLock();
        if (open) overviewClose.focus();
        if (!open && restoreFocus) {
          const returnFocus = overviewOpener?.isConnected ? overviewOpener : overviewToggle;
          returnFocus.focus();
          overviewOpener = overviewToggle;
        }
      };

      previous.addEventListener("click", () => go(index - 1));
      next.addEventListener("click", () => go(index + 1));
      overviewToggle.addEventListener("click", () => setOverview(!overview.classList.contains("is-open")));
      overviewClose.addEventListener("click", () => setOverview(false));
      overviewScrim.addEventListener("click", () => setOverview(false));
      speakerToggle.addEventListener("click", () => setSpeaker(!speakerPanel.classList.contains("is-open")));
      speakerClose.addEventListener("click", () => setSpeaker(false));
      speakerScrim.addEventListener("click", () => setSpeaker(false));
      overviewItems.forEach(item => { item.addEventListener("click", () => { setOverview(false); go(Number(item.dataset.jump) - 1); }); });

      let scrollFrame = 0;
      window.addEventListener("scroll", () => {
        if (scrollFrame) return;
        scrollFrame = window.requestAnimationFrame(() => {
          scrollFrame = 0;
          const rootStyles = getComputedStyle(document.documentElement);
          const reserve = Number.parseFloat(rootStyles.getPropertyValue("--site-nav-reserve")) || 112;
          const breathingRoom = Number.parseFloat(rootStyles.getPropertyValue("--space-4")) || 16;
          const anchor = reserve + breathingRoom;
          const nearest = slides.reduce((best, slide, slideIndex) => {
            const distance = Math.abs(slide.getBoundingClientRect().top - anchor);
            return distance < best.distance ? { slideIndex, distance } : best;
          }, { slideIndex: index, distance: Number.POSITIVE_INFINITY });
          if (navigationTarget !== null) {
            if (nearest.slideIndex !== navigationTarget) return;
            navigationTarget = null;
          }
          if (nearest.slideIndex !== index) {
            index = nearest.slideIndex;
            render();
          }
        });
      }, { passive: true });

      document.addEventListener("keydown", event => {
        if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
        // An open window, such as the search, keeps its keys: the slides behind it stay where they are.
        if (document.querySelector("dialog[open]")) return;
        if (speakerPanel.classList.contains("is-open")) {
          if (event.key === "Escape") { event.preventDefault(); setSpeaker(false); return; }
          if (event.key === "Tab") trapFocus(event, speakerPanel);
          return;
        }
        if (overview.classList.contains("is-open")) {
          if (event.key === "Escape" || event.key.toLowerCase() === "o") {
            event.preventDefault();
            setOverview(false);
            return;
          }
          if (event.key === "Tab") trapFocus(event, overview);
          return;
        }
        if (event.key === "ArrowRight" || event.key === "PageDown") { event.preventDefault(); go(index + 1); }
        if (event.key === "ArrowLeft" || event.key === "PageUp") { event.preventDefault(); go(index - 1); }
        if (event.key === "Home") { event.preventDefault(); go(0); }
        if (event.key === "End") { event.preventDefault(); go(total - 1); }
        if (event.key.toLowerCase() === "o") { event.preventDefault(); setOverview(!overview.classList.contains("is-open")); }
        if (event.key === "Escape" && overview.classList.contains("is-open")) { event.preventDefault(); setOverview(false); }
      });

      window.addEventListener("hashchange", () => {
        const match = window.location.hash.match(/slide-(\d+)/);
        if (match) {
          const requestedSlide = Number.parseInt(match[1], 10);
          index = Math.max(0, Math.min(total - 1, requestedSlide - 1));
          render();
          document.getElementById(`slide-${index + 1}`).scrollIntoView({ behavior: "auto", block: "start" });
        }
      });

      render({ syncUrl: hasInitialSlideHash });
      if (hasInitialSlideHash) {
        navigationTarget = index;
        window.requestAnimationFrame(() => {
          document.getElementById(`slide-${index + 1}`).scrollIntoView({ behavior: "auto", block: "start" });
        });
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    })();
