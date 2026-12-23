export const METHOD = {
  get: "GET",
  post: "POST",
  put: "PUT",
  patch: "PATCH",
  delete: "DELETE"
} as const;

export const BODY_TYPE = {
  json: "json",
  text: "text",
  file: "file"
} as const;

export const MARK = {
  matches: "matches",
  differs: "differs",
  decide: "decide"
} as const;

export const MIDDLEWARE_CALL = {
  request: "request onFulfilled",
  response: "response onFulfilled",
  responseError: "response onRejected"
} as const;

export const HEADER = {
  accept: "Accept",
  authorization: "Authorization",
  contentType: "Content-Type",
  custom: "X-Custom",
  noAuth: "X-No-Auth"
} as const;

export const API_BASE_URL = "/api";

export const PATH = {
  users: "/users",
  me: "/me",
  upload: "/upload",
  notes: "/notes",
  text: "/text",
  slow: "/slow",
  drop: "/drop",
  error: "/error",
  reset: "/reset"
} as const;

export const DEFAULT_TOKEN = "demo-token";
export const DEFAULT_TRACE_ID = "playground";
export const TEXT_MEDIA_TYPE = "text/plain";
export const JSON_INDENT = 2;

export const BUTTON_TYPE = "button";
export const NONE = "none";

export const CLASS_NAME = {
  bad: "bad",
  good: "good",
  line: "line",
  none: NONE,
  primary: "primary",
  quiet: "quiet"
} as const;
