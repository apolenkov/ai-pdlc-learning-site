## Why

This change applies the agreed repository rules to the public course. Python tools still power repository hooks and film workflows, while the course demo GIF is stored in Git even though GitHub Releases already hold the published media.

## What Changes

- Replace supported Python command-line tools with TypeScript while preserving their inputs, outputs, and media workflows.
- Remove only tools that have no documented or active consumer.
- Move the README demo GIF to the public `media-v1` release and link it by its verified release asset URL.
- Keep images over 100 KiB of the site and the film render pages in the `course-images-v1` release: the build downloads them by `scripts/video/release/media-images.json` and checks size and sha256 (#82, #83). Fonts, film texts, the sound library, and smaller files stay in the source tree.

## Capabilities

### Added Capabilities

- `course-tooling`: TypeScript-based repository and film tools with compatible command-line behavior.

## Impact

Repository hooks, local film workflows, and the public README use the TypeScript tools or release asset. Site build inputs remain available at their current paths.
