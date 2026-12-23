import { FetchApiError, HttpStatusCode } from "@fe-libs/fetch-api-client";
import {
  BODY_TYPE,
  DEFAULT_TOKEN,
  DEFAULT_TRACE_ID,
  HEADER,
  JSON_INDENT,
  METHOD,
  MIDDLEWARE_CALL,
  PATH,
  TEXT_MEDIA_TYPE
} from "./constants";
import type { Form, Result } from "./send";

export type User = { id: number; name?: string; email?: string; role?: string };

export interface Example {
  name: string;
  expected: string;
  // Where the expected behaviour is written down
  source: string;
  form: (users: User[]) => Partial<Form>;
  // Left out when nothing says what should happen, so it needs a decision
  check?: (result: Result) => boolean;
}

const FALLBACK_ID = 1;
const MISSING_ID = 999;
const SLOW_MS = 2000;
// Browsers block this port
const UNREACHABLE_URL = "http://localhost:1";

const ROLE = { admin: "admin", editor: "editor", viewer: "viewer" } as const;
const ROLE_PARAM = "role";
const REPLACED_NAME = "Replaced User";
const TAKEN_EMAIL = "taken@example.com";
const TAKEN_ERROR = "Already taken";
const CUSTOM_ACCEPT = "application/vnd.api+json";
const CUSTOM_VALUE = "hello";
const NOTE = "Just a note";
const MULTIPART = /^multipart\/form-data; ?boundary=/;

const json = (value: unknown): string =>
  JSON.stringify(value, null, JSON_INDENT);
const firstId = (users: User[]): number => users[0]?.id ?? FALLBACK_ID;
const lastId = (users: User[]): number => users.at(-1)?.id ?? FALLBACK_ID;
const nextId = (users: User[]): number =>
  Math.max(0, ...users.map(u => u.id)) + 1;
const userPath = (id: number): string => `${PATH.users}/${id}`;

const data = ({ returned }: Result): any =>
  returned.ok ? (returned.value as { data: any }).data : undefined;

const status = ({ returned }: Result): number | undefined =>
  returned.ok ? (returned.value as { status: number }).status : undefined;

const sentHeader = ({ sent }: Result, name: string): string | undefined =>
  sent?.headers.find(([key]) => key === name.toLowerCase())?.[1];

const failedWith = ({ returned }: Result, code: HttpStatusCode): boolean =>
  returned.value instanceof FetchApiError &&
  returned.value.httpStatusCode === code &&
  returned.value.traceId === DEFAULT_TRACE_ID &&
  !!returned.value.url;

const detail = ({ returned }: Result): any =>
  (returned.value as FetchApiError).detail;

const OWN_AUTH = "Basic from-request";
const MIDDLEWARE_AUTH = "Custom from-middleware";

const SHAPE = "README, Response shape";
const FILTER =
  "README: the default filter throws a FetchApiError for every non-2xx response, with httpStatusCode, detail, url and traceId";
const NOT_JSON =
  "Your test: should return undefined when response body is not valid JSON";
const AUTH_RULES = "README: Which Authorization is sent";
const BODY_RULES = "README, added in #29";

export const groups: { name: string; examples: Example[] }[] = [
  {
    name: "Users",
    examples: [
      {
        name: "List users",
        expected: "Returns 200 and an array of users.",
        source: SHAPE,
        form: () => ({ method: METHOD.get, path: PATH.users }),
        check: r => status(r) === HttpStatusCode.Ok && Array.isArray(data(r))
      },
      {
        name: "Filter and sort users",
        expected:
          "An array param is repeated in the URL: role=admin&role=editor.",
        source: "Your test: should handle array params as repeated keys",
        form: () => ({
          method: METHOD.get,
          path: PATH.users,
          params: [
            { key: ROLE_PARAM, value: ROLE.admin },
            { key: ROLE_PARAM, value: ROLE.editor },
            { key: "_sort", value: "name" }
          ]
        }),
        check: r =>
          !!r.sent?.title.endsWith("?role=admin&role=editor&_sort=name") &&
          data(r).every((user: User) => user.role !== ROLE.viewer)
      },
      {
        name: "Get one user",
        expected: "Returns 200 and one user.",
        source: SHAPE,
        form: users => ({ method: METHOD.get, path: userPath(firstId(users)) }),
        check: r => status(r) === HttpStatusCode.Ok && !!data(r).id
      },
      {
        name: "Create a user",
        expected: "Sends JSON. Returns 201 and the new user with an id.",
        source:
          "Your test: should make a POST request with JSON stringified body",
        form: users => ({
          method: METHOD.post,
          path: PATH.users,
          body: json({
            name: "New User",
            email: `new${nextId(users)}@example.com`,
            role: ROLE.viewer
          })
        }),
        check: r => status(r) === HttpStatusCode.Created && !!data(r).id
      },
      {
        name: "Replace a user",
        expected:
          "Sends JSON. The role disappears, because PUT replaces the whole user.",
        source:
          "Your test: should make a PUT request with JSON stringified body",
        form: users => ({
          method: METHOD.put,
          path: userPath(firstId(users)),
          body: json({ name: REPLACED_NAME, email: "replaced@example.com" })
        }),
        check: r =>
          status(r) === HttpStatusCode.Ok &&
          data(r).name === REPLACED_NAME &&
          !(ROLE_PARAM in data(r))
      },
      {
        name: "Update a user",
        expected: "Sends JSON. Only the role changes, the rest stays.",
        source:
          "Your test: should make a PATCH request with JSON stringified body",
        form: users => ({
          method: METHOD.patch,
          path: userPath(firstId(users)),
          body: json({ role: ROLE.editor })
        }),
        check: r =>
          status(r) === HttpStatusCode.Ok &&
          data(r).role === ROLE.editor &&
          !!data(r).name
      },
      {
        name: "Delete a user",
        expected: "Returns 204. There is no body, so data is undefined.",
        source: NOT_JSON,
        form: users => ({
          method: METHOD.delete,
          path: userPath(lastId(users))
        }),
        check: r =>
          status(r) === HttpStatusCode.NoContent && data(r) === undefined
      }
    ]
  },
  {
    name: "Auth and headers",
    examples: [
      {
        name: "With a token",
        expected: `The library adds Authorization: Bearer ${DEFAULT_TOKEN}.`,
        source:
          "README: calls getAccessToken() on every request and injects the header",
        form: () => ({ method: METHOD.get, path: PATH.me }),
        check: r =>
          status(r) === HttpStatusCode.Ok &&
          data(r).authorization === `Bearer ${DEFAULT_TOKEN}`
      },
      {
        name: "Without a token",
        expected: "No Authorization header is sent, so the server answers 401.",
        source: "README: return undefined to skip the auth header",
        form: () => ({ method: METHOD.get, path: PATH.me, token: "" }),
        check: r =>
          failedWith(r, HttpStatusCode.Unauthorized) &&
          sentHeader(r, HEADER.authorization) === undefined
      },
      {
        name: "Custom headers",
        expected: "Accept replaces the default, and X-Custom is added.",
        source: "Test added in #28",
        form: () => ({
          method: METHOD.get,
          path: PATH.users,
          headers: [
            { key: HEADER.accept, value: CUSTOM_ACCEPT },
            { key: HEADER.custom, value: CUSTOM_VALUE }
          ]
        }),
        check: r =>
          sentHeader(r, HEADER.accept) === CUSTOM_ACCEPT &&
          sentHeader(r, HEADER.custom) === CUSTOM_VALUE
      },
      {
        name: "Authorization from overrideMiddlewares",
        expected: "The middleware's value replaces the default token.",
        source: AUTH_RULES,
        form: () => ({
          method: METHOD.get,
          path: PATH.me,
          middlewareAuth: MIDDLEWARE_AUTH
        }),
        check: r => sentHeader(r, HEADER.authorization) === MIDDLEWARE_AUTH
      },
      {
        name: "Authorization from the request",
        expected:
          "The request's own header replaces the default token and the middleware's value.",
        source: AUTH_RULES,
        form: () => ({
          method: METHOD.get,
          path: PATH.me,
          headers: [{ key: HEADER.authorization, value: OWN_AUTH }],
          middlewareAuth: MIDDLEWARE_AUTH
        }),
        check: r => sentHeader(r, HEADER.authorization) === OWN_AUTH
      },
      {
        name: "Public endpoint with noAuthHeader",
        expected:
          "No Authorization is sent: not the token, the middleware's value or the request's own header.",
        source: AUTH_RULES,
        form: () => ({
          method: METHOD.get,
          path: PATH.users,
          headers: [
            { key: HEADER.noAuth, value: "1" },
            { key: HEADER.authorization, value: OWN_AUTH }
          ],
          middlewareAuth: MIDDLEWARE_AUTH
        }),
        check: r =>
          status(r) === HttpStatusCode.Ok &&
          sentHeader(r, HEADER.authorization) === undefined &&
          sentHeader(r, HEADER.noAuth) === undefined
      }
    ]
  },
  {
    name: "Other bodies and responses",
    examples: [
      {
        name: "Upload a file",
        expected: "Sent as multipart/form-data with a boundary, not as JSON.",
        source: BODY_RULES,
        form: () => ({
          method: METHOD.post,
          path: PATH.upload,
          bodyType: BODY_TYPE.file,
          body: "Contents of the file"
        }),
        check: r => MULTIPART.test(data(r)?.receivedType)
      },
      {
        name: "Send plain text",
        expected: "The text is sent as is, without JSON quotes.",
        source: BODY_RULES,
        form: () => ({
          method: METHOD.post,
          path: PATH.notes,
          headers: [{ key: HEADER.contentType, value: TEXT_MEDIA_TYPE }],
          bodyType: BODY_TYPE.text,
          body: NOTE
        }),
        check: r => status(r) === HttpStatusCode.Ok && r.sent?.body === NOTE
      },
      {
        name: "Receive plain text",
        expected: "data is undefined, because the library only reads JSON.",
        source: NOT_JSON,
        form: () => ({ method: METHOD.get, path: PATH.text }),
        check: r => status(r) === HttpStatusCode.Ok && data(r) === undefined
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
        form: () => ({ method: METHOD.get, path: userPath(MISSING_ID) }),
        check: r =>
          failedWith(r, HttpStatusCode.NotFound) && !!detail(r).message
      },
      {
        name: "Invalid data",
        expected: "Throws a FetchApiError 422. detail keeps the nested errors.",
        source: FILTER,
        form: () => ({
          method: METHOD.post,
          path: PATH.users,
          body: json({ name: "", email: TAKEN_EMAIL })
        }),
        check: r =>
          failedWith(r, HttpStatusCode.UnprocessableEntity) &&
          detail(r).errors.email === TAKEN_ERROR
      },
      {
        name: "Server error and custom onRejected",
        expected:
          "Throws a FetchApiError 500. The custom onRejected is not called, because the default filter throws first.",
        source:
          "README: onRejected handlers you pass to FetchApiClient are not called",
        form: () => ({ method: METHOD.get, path: PATH.error }),
        check: r =>
          failedWith(r, HttpStatusCode.InternalServerError) &&
          !r.middlewares.includes(MIDDLEWARE_CALL.responseError)
      },
      {
        name: "Network failure",
        expected: "Throws a FetchApiError 502. The server never replies.",
        source:
          "Your test: should throw FetchApiError with BadGateway status on fetch failure",
        form: () => ({
          baseURL: UNREACHABLE_URL,
          method: METHOD.get,
          path: PATH.users
        }),
        check: r => failedWith(r, HttpStatusCode.BadGateway) && !r.replied
      },
      {
        name: "Slow response, or cancel it",
        expected:
          "Returns 200 after 2 seconds. If you press Cancel, it throws a FetchApiError 502.",
        source: "Your original code, restored in #36",
        form: () => ({ method: METHOD.get, path: PATH.slow }),
        check: r =>
          r.returned.ok
            ? status(r) === HttpStatusCode.Ok && r.ms >= SLOW_MS
            : failedWith(r, HttpStatusCode.BadGateway)
      },
      {
        name: "Connection lost halfway",
        expected:
          "The server answers 200, but the body is incomplete. Throws a FetchApiError 502.",
        source: SHAPE,
        form: () => ({ method: METHOD.get, path: PATH.drop }),
        check: r =>
          r.replied?.status === HttpStatusCode.Ok &&
          failedWith(r, HttpStatusCode.BadGateway)
      }
    ]
  }
];
