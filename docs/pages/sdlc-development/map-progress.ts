// Both course maps: the progress panel (passed steps, film minutes, file, reset) and links into folded blocks.
import { mountLinkedFolds } from './guides/guide-hash.ts';
import { mountProgressPanel } from './route-strip/progress-panel.ts';

mountProgressPanel(document);
mountLinkedFolds(document);
