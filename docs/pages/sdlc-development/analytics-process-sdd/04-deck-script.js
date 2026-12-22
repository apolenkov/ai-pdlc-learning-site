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
        { title: "Three process maturity levels", thesis: "A shared template, human approval, and managed change form three cumulative maturity levels.", copy: "The scale does not change with the number of learning exercises. The learning path has preparation and seven steps: Steps 1–3, “How the Product Team Works” (Step 4), Step 5, the Step 6 branches (6a/6b), and the practicum (Step 7). The manual change in Step 3 is required; its “With a model” section is optional. In Step 5, the learner receives a verified baseline with an exact SHA; no code is implemented during analysis.", boundary: "Completing the course does not establish the maturity of a real product. That requires evidence verified for that product.", transition: "Next are the optional “With a model” sections in Steps 1–3 and the model-only route in Step 5." },
        { title: "“With a model” sections and human approval", thesis: "A pilot checks whether a model can reduce manual preparation; people give approval.", copy: "Steps 1–3 include collapsed “With a model” sections: the model prepares a draft and comments, and people review them against the acceptance rule. Step 5 is a required route through the OpenSpec repository with a model.", boundary: "This does not grant automatic permission to implement code or access a production environment; those require a separate decision. The external route is for the learning context only. A model does not approve work on behalf of people.", transition: "The next slide shows how the OpenSpec repository links the product and its services in the required Step 5 route." },
