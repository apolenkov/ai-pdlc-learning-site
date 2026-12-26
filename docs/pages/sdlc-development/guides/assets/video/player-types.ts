// step: number in the film title ("Step N"); pageStep: the page step the chapter belongs to (null: the chapter has no step of its own, no button).
export interface Chapter {
  n: number;
  title: string;
  step: number | null;
  pageStep?: number | null;
  start: number;
  speechStart: number;
  end: number;
}

export interface PlayerElements {
  section: HTMLElement;
  disclosure: HTMLDetailsElement | null;
  video: HTMLVideoElement;
  buttons: HTMLButtonElement[];
}

export interface PlayerPlayback {
  current: () => number;
  play: (index: number, untilEnd: boolean) => void;
  refresh: () => void;
}
