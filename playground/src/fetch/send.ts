import {
  FetchApiClient,
  type FetchApiClientRequest,
  type IMiddleware
} from "@fe-libs/fetch-api-client";

export const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
export type Method = (typeof METHODS)[number];
export type BodyType = "json" | "text" | "file";
export type Pair = { key: string; value: string };

export interface Form {
  baseURL: string;
  method: Method;
  path: string;
  params: Pair[];
  headers: Pair[];
  bodyType: BodyType;
  body: string;
  token: string;
  traceId: string;
  middlewareAuth: string;
}

export interface Message {
  title: string;
  headers: [string, string][];
  body: string;
}

export interface Result {
  sent?: Message;
  replied?: Message & { status: number };
  returned: { ok: boolean; value: unknown };
  /** Custom middlewares the library called, in order. */
  middlewares: string[];
  ms: number;
}

export const hasBody = ({ method }: Form) =>
  method === "POST" || method === "PUT" || method === "PATCH";

/** Repeated keys become an array, which the library sends as repeated params. */
export const toParams = (pairs: Pair[]) => {
  const params: Record<string, string | string[]> = {};
  for (const { key, value } of pairs.filter(pair => pair.key)) {
    params[key] = key in params ? [params[key], value].flat() : value;
  }
  return params;
};

export const toHeaders = (pairs: Pair[]) =>
  Object.fromEntries(
    pairs.filter(({ key }) => key).map(({ key, value }) => [key, value])
  );

export const toData = ({ bodyType, body }: Form) => {
  if (!body) return undefined;
  if (bodyType === "json") return JSON.parse(body) as unknown;
  if (bodyType === "text") return body;
  const data = new FormData();
  data.append("file", new Blob([body], { type: "text/plain" }), "file.txt");
  return data;
};

export const NO_AUTH_HEADER = "X-No-Auth";
const AUTH_HEADER = "Authorization";

const nativeFetch = window.fetch.bind(window);

/** Requests the page makes for itself, without the library. */
export const direct = async <T>(path: string): Promise<T | undefined> => {
  const response = await nativeFetch(`/api${path}`);
  return response.status === 204 ? undefined : response.json();
};

const createAuthMiddleware = (
  value: string
): IMiddleware<FetchApiClientRequest> => ({
  onFulfilled: (config): FetchApiClientRequest => {
    const headers = new Headers(config.headers);
    headers.set(AUTH_HEADER, value);
    return { ...config, headers };
  }
});

const call = (form: Form, signal: AbortSignal, middlewares: string[]) => {
  const track =
    (name: string) =>
    <T>(value: T) => {
      middlewares.push(name);
      return value;
    };
  const { api } = new FetchApiClient(
    {
      api: {
        baseURL: form.baseURL,
        overrideMiddlewares: {
          request: form.middlewareAuth
            ? [createAuthMiddleware(form.middlewareAuth)]
            : []
        }
      }
    },
    {
      request: [{ onFulfilled: track("request onFulfilled") }],
      respond: [
        {
          onFulfilled: track("response onFulfilled"),
          onRejected: track("response onRejected")
        }
      ]
    },
    {
      getAccessToken: async () => form.token || undefined,
      traceId: form.traceId || undefined,
      noAuthHeader: NO_AUTH_HEADER
    }
  ).initialize();
  const config = { headers: toHeaders(form.headers), signal };

  switch (form.method) {
    case "GET":
      return api.get(form.path, { ...config, params: toParams(form.params) });
    case "DELETE":
      return api.delete(form.path, config);
    case "POST":
      return api.post(form.path, toData(form), config);
    case "PUT":
      return api.put(form.path, toData(form), config);
    case "PATCH":
      return api.patch(form.path, toData(form), config);
  }
};

/** Sends the request with the library, and records what really goes over the network. */
export const send = async (
  form: Form,
  signal: AbortSignal
): Promise<Result> => {
  let sent: Result["sent"];
  let replied: Result["replied"];
  const middlewares: string[] = [];

  window.fetch = async (input, init) => {
    const request = new Request(input, init);
    sent = {
      // The part after # never leaves the browser
      title: `${request.method} ${request.url.split("#")[0]}`,
      headers: [...request.headers],
      body: await request.clone().text()
    };
    const response = await nativeFetch(request);
    replied = {
      status: response.status,
      title: `${response.status} ${response.statusText}`,
      headers: [...response.headers],
      body: await response
        .clone()
        .text()
        .catch(() => "The connection closed before the whole body arrived")
    };
    return response;
  };

  const start = performance.now();
  try {
    const returned = await call(form, signal, middlewares).then(
      value => ({ ok: true, value: value as unknown }),
      (value: unknown) => ({ ok: false, value })
    );
    const ms = performance.now() - start;
    return { sent, replied, returned, middlewares, ms };
  } finally {
    window.fetch = nativeFetch;
  }
};
