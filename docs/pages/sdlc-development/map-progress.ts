// The pages of a stage: old links to sections that moved, the progress panel and links into folded blocks.
import { hashAnchorId, mountLinkedFolds } from './guides/guide-hash.ts';
import { movedAnchor } from './guides/moved-anchors.ts';
import { mountProgressPanel } from './route-strip/progress/progress-panel.ts';

const moved = movedAnchor(location.pathname, hashAnchorId(location.hash));
if (moved) location.replace(moved);
mountProgressPanel(document);
mountLinkedFolds(document);
