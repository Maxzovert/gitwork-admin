/** Auth0/GitHub ids may contain `|` and other reserved path characters. */
export function userPath(userId: string, suffix = "") {
  return `/users/${encodeURIComponent(userId)}${suffix}`;
}

export function resolveUserIdParam(raw: string) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}
