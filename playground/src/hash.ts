// The page keeps its tab and the forma settings in the URL, so a case can be reopened or shared
export const readHash = (): URLSearchParams =>
  new URLSearchParams(window.location.hash.slice(1));

export const writeHash = (change: Record<string, string | undefined>): void => {
  const params = readHash();
  Object.entries(change).forEach(([key, value]) =>
    value === undefined ? params.delete(key) : params.set(key, value)
  );
  window.history.replaceState(null, "", `#${params}`);
};
