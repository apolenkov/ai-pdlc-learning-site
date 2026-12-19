function parseUrl(value: string): URL | undefined {
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
}

/** True for an https:// URL with a host and no user info, query, fragment or whitespace. */
export function isCredentialFreeHttpsUrl(value: string): boolean {
  if (/\s/u.test(value)) return false;
  const parsed = parseUrl(value);
  return (
    parsed?.protocol === "https:" &&
    parsed.hostname !== "" &&
    parsed.username === "" &&
    parsed.password === "" &&
    parsed.search === "" &&
    parsed.hash === ""
  );
}
