/** External file operations stubbed by the delivery manifest tests. */
export interface VideoDeliveryDeps {
  root: string;
  dry: boolean;
  sha: (path: string) => string;
  size: (path: string) => number;
  duration: (path: string) => number;
  write: (path: string, text: string) => void;
}
