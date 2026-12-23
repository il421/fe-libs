import { FetchApiError } from "@fe-libs/fetch-api-client";
import { type Form, NO_AUTH_HEADER, type Result } from "./send";

export type User = { id: number; name?: string; email?: string; role?: string };

export interface Example {
  name: string;
  expected: string;
  /** Where the expected behaviour is written down. */
  source: string;
  form: (users: User[]) => Partial<Form>;
  /** Left out when nothing says what should happen, so it needs a decision. */
  check?: (result: Result) => boolean;
}

const json = (value: unknown) => JSON.stringify(value, null, 2);
const firstId = (users: User[]) => users[0]?.id ?? 1;
const lastId = (users: User[]) => users.at(-1)?.id ?? 1;
const nextId = (users: User[]) => Math.max(0, ...users.map(u => u.id)) + 1;

const data = ({ returned }: Result) =>
  returned.ok ? (returned.value as { data: any }).data : undefined;

const status = ({ returned }: Result) =>
  returned.ok ? (returned.value as { status: number }).status : undefined;

const sentHeader = ({ sent }: Result, name: string) =>
  sent?.headers.find(([key]) => key === name)?.[1];

const failedWith = ({ returned }: Result, code: number) =>
  returned.value instanceof FetchApiError &&
  returned.value.httpStatusCode === code &&
  returned.value.traceId === "playground" &&
  !!returned.value.url;

const detail = ({ returned }: Result) =>
  (returned.value as FetchApiError).detail as any;

const OWN_AUTH = "Basic from-request";
const MIDDLEWARE_AUTH = "Custom from-middleware";

const SHAPE = "README, Response shape";
const FILTER =
  "README: the default filter throws a FetchApiError for every non-2xx response, with httpStatusCode, detail, url and traceId";
const NOT_JSON =
  "Your test: should return undefined when response body is not valid JSON";
const AUTH_RULES = "README: Which Authorization is sent";
const UNDOCUMENTED = "Not in the README or your tests";

export const groups: { name: string; examples: Example[] }[] = [
  {
    name: "Users",
    examples: [
      {
        name: "List users",
        expected: "Returns 200 and an array of users.",
        source: SHAPE,
        form: () => ({ method: "GET", path: "/users" }),
        check: r => status(r) === 200 && Array.isArray(data(r))
      },
      {
        name: "Filter and sort users",
        expected:
          "An array param is repeated in the URL: role=admin&role=editor.",
        source: "Your test: should handle array params as repeated keys",
        form: () => ({
          method: "GET",
          path: "/users",
          params: [
            { key: "role", value: "admin" },
            { key: "role", value: "editor" },
            { key: "_sort", value: "name" }
          ]
        }),
        check: r =>
          !!r.sent?.title.endsWith("?role=admin&role=editor&_sort=name") &&
          data(r).every((user: User) => user.role !== "viewer")
      },
      {
        name: "Get one user",
        expected: "Returns 200 and one user.",
        source: SHAPE,
        form: users => ({ method: "GET", path: `/users/${firstId(users)}` }),
        check: r => status(r) === 200 && !!data(r).id
      },
      {
        name: "Create a user",
        expected: "Sends JSON. Returns 201 and the new user with an id.",
        source:
          "Your test: should make a POST request with JSON stringified body",
        form: users => ({
          method: "POST",
          path: "/users",
          body: json({
            name: "New User",
            email: `new${nextId(users)}@example.com`,
            role: "viewer"
          })
        }),
        check: r => status(r) === 201 && !!data(r).id
      },
      {
        name: "Replace a user",
        expected:
          "Sends JSON. The role disappears, because PUT replaces the whole user.",
        source:
          "Your test: should make a PUT request with JSON stringified body",
        form: users => ({
          method: "PUT",
          path: `/users/${firstId(users)}`,
          body: json({ name: "Replaced User", email: "replaced@example.com" })
        }),
        check: r =>
          status(r) === 200 &&
          data(r).name === "Replaced User" &&
          !("role" in data(r))
      },
      {
        name: "Update a user",
        expected: "Sends JSON. Only the role changes, the rest stays.",
        source:
          "Your test: should make a PATCH request with JSON stringified body",
        form: users => ({
          method: "PATCH",
          path: `/users/${firstId(users)}`,
          body: json({ role: "editor" })
        }),
        check: r =>
          status(r) === 200 && data(r).role === "editor" && !!data(r).name
      },
      {
        name: "Delete a user",
        expected: "Returns 204. There is no body, so data is undefined.",
        source: NOT_JSON,
        form: users => ({ method: "DELETE", path: `/users/${lastId(users)}` }),
        check: r => status(r) === 204 && data(r) === undefined
      }
    ]
  },
  {
    name: "Auth and headers",
    examples: [
      {
        name: "With a token",
        expected: "The library adds Authorization: Bearer demo-token.",
        source:
          "README: calls getAccessToken() on every request and injects the header",
        form: () => ({ method: "GET", path: "/me" }),
        check: r =>
          status(r) === 200 && data(r).authorization === "Bearer demo-token"
      },
      {
        name: "Without a token",
        expected: "No Authorization header is sent, so the server answers 401.",
        source: "README: return undefined to skip the auth header",
        form: () => ({ method: "GET", path: "/me", token: "" }),
        check: r =>
          failedWith(r, 401) && sentHeader(r, "authorization") === undefined
      },
      {
        name: "Custom headers",
        expected: "Accept replaces the default, and X-Custom is added.",
        source: "Test added in #28",
        form: () => ({
          method: "GET",
          path: "/users",
          headers: [
            { key: "Accept", value: "application/vnd.api+json" },
            { key: "X-Custom", value: "hello" }
          ]
        }),
        check: r =>
          sentHeader(r, "accept") === "application/vnd.api+json" &&
          sentHeader(r, "x-custom") === "hello"
      },
      {
        name: "Authorization from overrideMiddlewares",
        expected: "The middleware's value replaces the default token.",
        source: AUTH_RULES,
        form: () => ({
          method: "GET",
          path: "/me",
          middlewareAuth: MIDDLEWARE_AUTH
        }),
        check: r => sentHeader(r, "authorization") === MIDDLEWARE_AUTH
      },
      {
        name: "Authorization from the request",
        expected:
          "The request's own header replaces the default token and the middleware's value.",
        source: AUTH_RULES,
        form: () => ({
          method: "GET",
          path: "/me",
          headers: [{ key: "Authorization", value: OWN_AUTH }],
          middlewareAuth: MIDDLEWARE_AUTH
        }),
        check: r => sentHeader(r, "authorization") === OWN_AUTH
      },
      {
        name: "Public endpoint with noAuthHeader",
        expected:
          "No Authorization is sent: not the token, the middleware's value or the request's own header.",
        source: AUTH_RULES,
        form: () => ({
          method: "GET",
          path: "/users",
          headers: [
            { key: NO_AUTH_HEADER, value: "1" },
            { key: "Authorization", value: OWN_AUTH }
          ],
          middlewareAuth: MIDDLEWARE_AUTH
        }),
        check: r =>
          status(r) === 200 &&
          sentHeader(r, "authorization") === undefined &&
          sentHeader(r, NO_AUTH_HEADER.toLowerCase()) === undefined
      }
    ]
  },
  {
    name: "Other bodies and responses",
    examples: [
      {
        name: "Upload a file",
        expected: "Sent as multipart/form-data with a boundary, not as JSON.",
        source: "README, added in #29",
        form: () => ({
          method: "POST",
          path: "/upload",
          bodyType: "file",
          body: "Contents of the file"
        }),
        check: r =>
          /^multipart\/form-data; ?boundary=/.test(data(r)?.receivedType)
      },
      {
        name: "Send plain text",
        expected: "The text is sent as is, without JSON quotes.",
        source: "README, added in #29",
        form: () => ({
          method: "POST",
          path: "/notes",
          headers: [{ key: "Content-Type", value: "text/plain" }],
          bodyType: "text",
          body: "Just a note"
        }),
        check: r => status(r) === 200 && r.sent?.body === "Just a note"
      },
      {
        name: "Receive plain text",
        expected: "data is undefined, because the library only reads JSON.",
        source: NOT_JSON,
        form: () => ({ method: "GET", path: "/text" }),
        check: r => status(r) === 200 && data(r) === undefined
      }
    ]
  },
  {
    name: "Errors",
    examples: [
      {
        name: "Not found",
        expected:
          "Throws a FetchApiError 404 with the server's body in detail.",
        source: FILTER,
        form: () => ({ method: "GET", path: "/users/999" }),
        check: r => failedWith(r, 404) && !!detail(r).message
      },
      {
        name: "Invalid data",
        expected: "Throws a FetchApiError 422. detail keeps the nested errors.",
        source: FILTER,
        form: () => ({
          method: "POST",
          path: "/users",
          body: json({ name: "", email: "taken@example.com" })
        }),
        check: r =>
          failedWith(r, 422) && detail(r).errors.email === "Already taken"
      },
      {
        name: "Server error and custom onRejected",
        expected:
          "Throws a FetchApiError 500. The custom onRejected is not called, because the default filter throws first.",
        source:
          "README: onRejected handlers you pass to FetchApiClient are not called",
        form: () => ({ method: "GET", path: "/error" }),
        check: r =>
          failedWith(r, 500) && !r.middlewares.includes("response onRejected")
      },
      {
        name: "Network failure",
        expected: "Throws a FetchApiError 502. The server never replies.",
        source:
          "Your test: should throw FetchApiError with BadGateway status on fetch failure",
        // Browsers block this port
        form: () => ({
          baseURL: "http://localhost:1",
          method: "GET",
          path: "/users"
        }),
        check: r => failedWith(r, 502) && !r.replied
      },
      {
        name: "Slow response, or cancel it",
        expected:
          "Returns 200 after 2 seconds. If you press Cancel, it throws a FetchApiError 502.",
        source: "Your original code, restored in #36",
        form: () => ({ method: "GET", path: "/slow" }),
        check: r =>
          r.returned.ok ? status(r) === 200 && r.ms >= 2000 : failedWith(r, 502)
      },
      {
        name: "Connection lost halfway",
        expected:
          "Today this counts as a success with data undefined. Should it be an error?",
        source: UNDOCUMENTED,
        form: () => ({ method: "GET", path: "/drop" })
      }
    ]
  }
];
