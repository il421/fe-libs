type RequestBody = NonNullable<RequestInit["body"]>;

/**
 * Checks for body types that fetch encodes itself, including their Content-Type.
 * @param data
 */
export const isNativeBody = (data: unknown): data is RequestBody =>
  data instanceof FormData ||
  data instanceof URLSearchParams ||
  data instanceof Blob ||
  data instanceof ArrayBuffer ||
  ArrayBuffer.isView(data) ||
  // Not available in every runtime, e.g. React Native
  (typeof ReadableStream !== "undefined" && data instanceof ReadableStream);

/**
 * Builds a request body. Native bodies are sent as is, and so are strings with a
 * non-JSON Content-Type. Everything else is sent as JSON.
 * @param data
 * @param contentType - Content-Type set on the request, if any
 */
export const buildBody = (
  data: unknown,
  contentType: string | null
): RequestInit["body"] => {
  if (isNativeBody(data)) return data;

  const isJson = !contentType || /[/+]json\b/i.test(contentType);
  if (typeof data === "string" && !isJson) return data;

  return JSON.stringify(data);
};
