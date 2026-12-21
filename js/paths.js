/** Resolve a game asset against the current page so /hopeforth-vision/ keeps working. */
export function assetUrl(relativePath) {
  const path = String(relativePath || "").replace(/^\.\//, "");
  try {
    return new URL(path, document.baseURI).href;
  } catch {
    return path;
  }
}
