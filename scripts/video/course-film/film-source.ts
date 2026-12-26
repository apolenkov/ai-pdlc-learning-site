// Gives a film player its source. An MP4 goes straight to the video element, and so does a playlist in
// Safari and on iOS. Other browsers load hls.js from the site, only for a film that needs it: the HLS player
// of Chrome 158 stopped with a demuxer error on separate voices after switching and seeking back.
// An ES module under a .js name: every static host serves that as JavaScript.
export const HLS_LIBRARY = 'hls.min.js';
const HLS_TYPE = 'application/vnd.apple.mpegurl';

/** What this file needs from a video element. */
export interface FilmElement {
  src: string;
  canPlayType(type: string): string;
  querySelector(selector: 'source'): { src: string } | null;
  removeAttribute(name: string): void;
  load(): void;
  dispatchEvent(event: Event): boolean;
}

interface Player {
  loadSource(url: string): void;
  attachMedia(video: FilmElement): void;
  on(event: string, listener: (event: string, data: { fatal: boolean }) => void): void;
  destroy(): void;
}
/** What this file needs from the HLS library, whatever shape the library ships in. */
export interface HlsLibrary {
  isSupported(): boolean;
  Events: { ERROR: string };
  create(config: { maxBufferLength: number }): Player;
}
/** hls.js itself ships as a class. */
interface HlsConstructor {
  new (config: { maxBufferLength: number }): Player;
  isSupported(): boolean;
  Events: { ERROR: string };
}

const asLibrary = (Hls: HlsConstructor): HlsLibrary => ({
  isSupported: () => Hls.isSupported(),
  Events: Hls.Events,
  create: (config) => new Hls(config),
});

const requested = new WeakMap<FilmElement, string>();
const players = new WeakMap<FilmElement, Player>();

const isModule = (value: unknown): value is { default: HlsConstructor } =>
  typeof value === 'object' && value !== null && 'default' in value;

const loadFromSite = async (): Promise<HlsLibrary> => {
  const url = new URL(`./${HLS_LIBRARY}`, import.meta.url).href;
  const library: unknown = await import(url);
  if (!isModule(library)) throw new Error('hls.js has no default export');
  return asLibrary(library.default);
};

/** The source this player was last asked to open; with hls.js the element itself holds a blob URL. */
export const filmSource = (video: FilmElement): string | undefined =>
  requested.get(video) ?? (video.src || video.querySelector('source')?.src);

/** Safari and iOS report a vendor starting with "Apple"; a runtime without a DOM reports no vendor at all. */
const appleBrowser = (): boolean => appleVendor(globalThis.navigator);

const appleVendor = (browser: Navigator | undefined): boolean =>
  typeof browser?.vendor === 'string' && browser.vendor.startsWith('Apple');

export type FileRequest = (
  url: string,
  init?: { method: string },
) => Promise<{ ok: boolean; text(): Promise<string> }>;

const listed = (playlist: string, base: string): string[] => [
  ...new Set(
    playlist
      .split('\n')
      .map((line) => /URI="([^"]+)"/u.exec(line)?.[1] ?? (line.startsWith('#') ? '' : line.trim()))
      .filter(Boolean)
      .map((name) => new URL(name, base).href),
  ),
];

/**
 * Safari reports nothing when a media file behind a playlist is missing: the player just stays still. So the
 * files are asked for before the playlist is opened, and a missing one is the same error as a missing MP4.
 */
async function filesAnswer(master: string, request: FileRequest): Promise<boolean> {
  const read = async (url: string): Promise<string[]> => {
    const response = await request(url);
    if (!response.ok) throw new Error(url);
    return listed(await response.text(), url);
  };
  try {
    const files = (await Promise.all((await read(master)).map(read))).flat();
    const answers = await Promise.all(files.map((url) => request(url, { method: 'HEAD' })));
    return files.length > 0 && answers.every((answer) => answer.ok);
  } catch {
    return false;
  }
}

/** Tell the page this film cannot play, the same way a media error does. */
const fail = (video: FilmElement): void => void video.dispatchEvent(new Event('error'));

interface PlayerOptions {
  native: boolean;
  load: () => Promise<HlsLibrary>;
  apple: () => boolean;
  request: FileRequest;
}

/** Safari opens the playlist itself, but only after every file behind it answered. */
async function openApple(video: FilmElement, url: string, request: FileRequest): Promise<void> {
  const complete = await filesAnswer(url, request);
  if (requested.get(video) !== url) return;
  if (complete) video.src = url;
  else fail(video);
}

/** Start hls.js on the element; from here the library owns the playlist. */
interface StartLibrary {
  video: FilmElement;
  url: string;
  Hls: HlsLibrary;
  native: boolean;
}

function startLibrary({ video, url, Hls, native }: StartLibrary): void {
  if (!Hls.isSupported()) {
    if (native) video.src = url;
    else fail(video);
    return;
  }
  const player = Hls.create({ maxBufferLength: 12 });
  players.set(video, player);
  player.on(Hls.Events.ERROR, (_event, data) => {
    if (data.fatal && players.get(video) === player) fail(video);
  });
  player.loadSource(url);
  player.attachMedia(video);
}

async function openLibrary(video: FilmElement, url: string, options: PlayerOptions): Promise<void> {
  try {
    const Hls = await options.load();
    if (requested.get(video) === url) startLibrary({ video, url, Hls, native: options.native });
  } catch {
    if (requested.get(video) === url) fail(video);
  }
}

async function playPlaylist(
  video: FilmElement,
  url: string,
  options: PlayerOptions,
): Promise<void> {
  if (options.native && options.apple()) await openApple(video, url, options.request);
  else await openLibrary(video, url, options);
}

export async function setFilmSource(
  video: FilmElement,
  url: string,
  load: () => Promise<HlsLibrary> = loadFromSite,
  apple: () => boolean = appleBrowser,
  request: FileRequest = (target, init) => fetch(target, init),
): Promise<void> {
  requested.set(video, url);
  const previous = players.get(video);
  if (previous) {
    players.delete(video);
    previous.destroy();
  }
  if (!new URL(url).pathname.endsWith('.m3u8')) {
    video.src = url;
    return;
  }
  // The element keeps no other film while the files are asked for or the library loads.
  video.removeAttribute('src');
  video.load();
  const native = video.canPlayType(HLS_TYPE) !== '';
  await playPlaylist(video, url, { native, load, apple, request });
}
