## Where the source of truth lives {#sources}

| Details | Primary location | What the metarepository stores |
| --- | --- | --- |
| Request, priority, status | Jira or the current tracker | Link, identifier, and clarified context |
| Accepted requirements | Store <code class="meta-token">product-specs</code>: `openspec/specs` in the commit | Link to the Store and requirements commit; do not duplicate the text |
| Source code, tests, CI, and MR | Code repositories <code class="meta-token">web</code> and <code class="meta-token">api</code>, each with its own | Links, branches, and SHA values for each service |
| Significant decision | ADR owned by the decision maker | Shared ADR or link to the product ADR |
| Verification and release outcome | CI, MR, and release system for each service | Concise conclusion, revision for each repository, and links |

If the product already has a metarepository or Store, keep requirements and decision history there. A new repository needs only a pointer to the source and its owner. The active specification remains in the Store.

If the metarepository already has `openspec/`, you can make the metarepository itself a Store with `openspec store register <path> --yes`, where `<path>` is the metarepository root. The command creates the file `.openspec-store/store.yaml`, which must be committed. This short extract points to the source, revision, and purpose. It does not become a second canonical version.

## Minimal structure {#structure}

```text
meta-repo/                     # context, rules and links
├── README.md                  # where to go and how to start a task
├── AGENTS.md                  # working rules and context boundaries
├── CONTEXT.md                 # product boundaries and glossary
├── skills/                    # shared verified instructions
├── product.yaml               # product owners and links
├── services.lock.yaml         # web and api repositories, verified SHAs
├── intents/                   # task intents
├── decisions/                 # shared decisions only
└── evidence/                  # task conclusions and links

product-specs/                 # store: a separate Git repository
├── .openspec-store/store.yaml
└── openspec/
    ├── specs/                 # current requirements
    └── changes/               # proposals and archived changes

web/                           # code repository
├── openspec/config.yaml       # store: product-specs
└── …                          # sources, tests, CI, own rules

api/                           # code repository
├── openspec/config.yaml       # store: product-specs
└── …
```

This is a flat layout for one product. Each code repository has its own address, branches, tests, CI, and SHA. `products/<p>/` holds context and links only. Do not create a Store there: `openspec store setup` does not work inside another Git repository. The product Store is a separate repository, `<product>-specs`. `product.yaml` and `services.lock.yaml` are a course convention: document their fields and update rules explicitly.

Repositories are linked through pointers, references, and standard Git operations. OpenSpec does not move or copy directories between repositories.

## README.md, AGENTS.md, and CONTEXT.md {#readme-agents}

- **`README.md` — where to go and how to start a task.** Product, context owner, links to the tracker, Store, and code repositories, and the first step.
- **`AGENTS.md` — working order and context boundaries.** Available directories, check commands, network access, write permissions, and which instructions to read in code repositories.
- **`CONTEXT.md` — product boundaries and vocabulary.** What the product includes and how to interpret its terminology. Read this in step 1.

`AGENTS.md` describes working rules but is not a security boundary. Restrictions come from filesystem permissions, executor settings, network access, and token permissions. Access to a code repository directory does not grant permission to `push`, merge, or release.

## Who prepares the entry point {#setup}

1. **Boundaries belong in the README and task record.** The context owner and links to the tracker, Store, and code repositories. The task ID identifies the product and services involved.
2. **Connect Store to the code repositories and workstations.** Create or connect <code class="meta-token">product-specs</code> using the steps in [“Store setup and connection”](#store), point to it in `openspec/config.yaml` and register it on each machine.
3. **Record the starting state in the task.** Addresses <code class="meta-token">web</code> and <code class="meta-token">api</code> and the full SHA of the verified commit for each repository: `main` is a moving pointer. Record a specific commit. Each repository has its own.
4. **Keep rules in AGENTS and settings.** Agree on directories, checks, network access, and write permissions. A rules file does not replace environment permissions.
5. **One task at a time with the product team.** The path from request to MR and acceptance evidence for each repository; no need to expand the structure in advance.
