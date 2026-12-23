import {
  FetchApiClient,
  type FetchApiClientRequest,
  type FetchApiClientResponse,
  HttpStatusCode,
  type IMiddleware
} from "@fe-libs/fetch-api-client";
import {
  API_BASE_URL,
  BODY_TYPE,
  HEADER,
  METHOD,
  MIDDLEWARE_CALL,
  TEXT_MEDIA_TYPE
} from "./constants";

export type Method = (typeof METHOD)[keyof typeof METHOD];
export type BodyType = (typeof BODY_TYPE)[keyof typeof BODY_TYPE];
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
  // Custom middlewares the library called, in order
  middlewares: string[];
  ms: number;
}

const FILE_FIELD = "file";
const FILE_NAME = "file.txt";
const CONNECTION_LOST = "The connection closed before the whole body arrived";

const METHODS_WITH_BODY: Method[] = [METHOD.post, METHOD.put, METHOD.patch];

type Params = Record<string, string | string[]>;

export const hasBody = ({ method }: Form): boolean =>
  METHODS_WITH_BODY.includes(method);

// Repeated keys become an array, which the library sends as repeated params
export const toParams = (pairs: Pair[]): Params => {
  const params: Params = {};
  for (const { key, value } of pairs.filter(pair => pair.key)) {
    params[key] = key in params ? [params[key], value].flat() : value;
  }
  return params;
};

export const toHeaders = (pairs: Pair[]): Record<string, string> =>
  Object.fromEntries(
    pairs.filter(({ key }) => key).map(({ key, value }) => [key, value])
  );

export const toData = ({ bodyType, body }: Form): unknown => {
  if (!body) return undefined;
  if (bodyType === BODY_TYPE.json) return JSON.parse(body);
  if (bodyType === BODY_TYPE.text) return body;
  const data = new FormData();
  data.append(
    FILE_FIELD,
    new Blob([body], { type: TEXT_MEDIA_TYPE }),
    FILE_NAME
  );
  return data;
};

const nativeFetch = window.fetch.bind(window);

// Requests the page makes for itself, without the library
export const direct = async <T>(path: string): Promise<T | undefined> => {
  const response = await nativeFetch(`${API_BASE_URL}${path}`);
  if (response.status === HttpStatusCode.NoContent) return undefined;
  return response.json();
};

const createAuthMiddleware = (
  value: string
): IMiddleware<FetchApiClientRequest> => ({
  onFulfilled: (config): FetchApiClientRequest => {
    const headers = new Headers(config.headers);
    headers.set(HEADER.authorization, value);
    return { ...config, headers };
  }
});

const call = (
  form: Form,
  signal: AbortSignal,
  middlewares: string[]
): Promise<FetchApiClientResponse<unknown>> => {
  const track =
    (name: string): (<T>(value: T) => T) =>
    <T>(value: T): T => {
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
      request: [{ onFulfilled: track(MIDDLEWARE_CALL.request) }],
      respond: [
        {
          onFulfilled: track(MIDDLEWARE_CALL.response),
          onRejected: track(MIDDLEWARE_CALL.responseError)
        }
      ]
    },
    {
      getAccessToken: async (): Promise<string | undefined> =>
        form.token || undefined,
      traceId: form.traceId || undefined,
      noAuthHeader: HEADER.noAuth
    }
  ).initialize();
  const config = { headers: toHeaders(form.headers), signal };

  switch (form.method) {
    case METHOD.get:
      return api.get(form.path, { ...config, params: toParams(form.params) });
    case METHOD.delete:
      return api.delete(form.path, config);
    case METHOD.post:
      return api.post(form.path, toData(form), config);
    case METHOD.put:
      return api.put(form.path, toData(form), config);
    case METHOD.patch:
      return api.patch(form.path, toData(form), config);
  }
};

// Sends the request with the library, and records what really goes over the network
export const send = async (
  form: Form,
  signal: AbortSignal
): Promise<Result> => {
  let sent: Result["sent"];
  let replied: Result["replied"];
  const middlewares: string[] = [];

  window.fetch = async (input, init): Promise<Response> => {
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
        .catch(() => CONNECTION_LOST)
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
