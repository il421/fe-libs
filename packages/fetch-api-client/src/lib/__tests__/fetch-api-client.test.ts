import { FetchApiClient } from "../fetch-api-client";
import { FetchApiClientBase } from "../fetch-api-client.base";
import { FetchApiError } from "../errors";
import {
  FetchApiClientHelperOptions,
  FetchApiClientRequest
} from "../fetch-api-helper.types";
import { ILogger } from "../logger";
import { IMiddleware } from "../middleware";

const USERS_URL = "https://api.example.com/users";
const COMPANIES_URL = "https://api.example.com/companies";

const stubFetch = (body: unknown = {}, init?: ResponseInit) => {
  const fetchMock = vi.fn(async (url: string, _init: RequestInit) =>
    Object.defineProperty(new Response(JSON.stringify(body), init), "url", {
      value: url
    })
  );
  vi.stubGlobal("fetch", fetchMock);
  return {
    fetchMock,
    sentHeaders: (call = 0) =>
      new Headers(fetchMock.mock.calls[call][1].headers)
  };
};

const getAccessToken = () => Promise.resolve("token");

describe("Fetch Api Client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("should include traceId and the full URL when no response arrives", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch")))
    );
    const api = new FetchApiClient(
      { users: { baseURL: "https://api.example.com/users" } },
      undefined,
      { getAccessToken: () => Promise.resolve(undefined), traceId: "trace-1" }
    ).initialize();

    await expect(api.users.get("/1")).rejects.toMatchObject({
      httpStatusCode: 502,
      message: "Failed to fetch",
      traceId: "trace-1",
      url: "https://api.example.com/users/1"
    });
  });

  test("should send the access token and the default headers", async () => {
    const { fetchMock, sentHeaders } = stubFetch({ id: 1 });
    const api = new FetchApiClient(
      { users: { baseURL: USERS_URL } },
      undefined,
      { getAccessToken }
    ).initialize();

    const { data } = await api.users.get("/1");

    expect(data).toEqual({ id: 1 });
    expect(fetchMock.mock.calls[0][0]).toBe(`${USERS_URL}/1`);
    expect(sentHeaders().get("Authorization")).toBe("Bearer token");
    expect(sentHeaders().get("Accept")).toBe("application/json");
  });

  test("should not send the token or the sentinel header for a public request", async () => {
    const { sentHeaders } = stubFetch();
    const api = new FetchApiClient(
      { users: { baseURL: USERS_URL } },
      undefined,
      { getAccessToken, noAuthHeader: "X-No-Auth" }
    ).initialize();

    await api.users.get("/public", { headers: { "X-No-Auth": "1" } });

    expect(sentHeaders().has("Authorization")).toBe(false);
    expect(sentHeaders().has("X-No-Auth")).toBe(false);
  });

  test("should work without middlewares and options", async () => {
    const { sentHeaders } = stubFetch({ id: 1 });
    const api = new FetchApiClient({
      users: { baseURL: USERS_URL }
    }).initialize();

    await expect(api.users.get("/1")).resolves.toMatchObject({
      data: { id: 1 }
    });
    expect(sentHeaders().has("Authorization")).toBe(false);
  });

  test("should run authorization, then global, then endpoint request middlewares", async () => {
    stubFetch();
    const calls: string[] = [];
    const track = (name: string) => ({
      onFulfilled: <T>(config: T) => {
        calls.push(name);
        return config;
      }
    });
    const api = new FetchApiClient(
      {
        users: {
          baseURL: USERS_URL,
          overrideMiddlewares: { request: [track("endpoint")] }
        },
        companies: { baseURL: COMPANIES_URL }
      },
      { request: [track("global")] },
      {
        getAccessToken: async () => {
          calls.push("authorization");
          return "token";
        }
      }
    ).initialize();

    await api.users.get("/");
    expect(calls).toEqual(["authorization", "global", "endpoint"]);

    calls.length = 0;
    await api.companies.get("/");
    expect(calls).toEqual(["authorization", "global"]);
  });

  test("should run custom response middlewares for 2xx responses", async () => {
    stubFetch({ id: 1 });
    const api = new FetchApiClient(
      { users: { baseURL: USERS_URL } },
      { respond: [{ onFulfilled: res => ({ ...res, data: "changed" }) }] },
      { getAccessToken }
    ).initialize();

    await expect(api.users.get("/1")).resolves.toMatchObject({
      data: "changed"
    });
  });

  test("should throw from the default filter before custom onRejected handlers", async () => {
    const body = { errors: { email: ["Required"] } };
    stubFetch(body, { status: 422, statusText: "Unprocessable" });
    const globalOnRejected = vi.fn(res => res);
    const endpointOnRejected = vi.fn(res => res);
    const api = new FetchApiClient(
      {
        users: {
          baseURL: USERS_URL,
          overrideMiddlewares: { respond: [{ onRejected: endpointOnRejected }] }
        }
      },
      { respond: [{ onRejected: globalOnRejected }] },
      { getAccessToken, traceId: "trace-1" }
    ).initialize();

    const request = api.users.post("/", {});

    await expect(request).rejects.toBeInstanceOf(FetchApiError);
    await expect(request).rejects.toMatchObject({
      httpStatusCode: 422,
      message: "Unprocessable",
      detail: body,
      url: `${USERS_URL}/`,
      traceId: "trace-1"
    });
    expect(globalOnRejected).not.toHaveBeenCalled();
    expect(endpointOnRejected).not.toHaveBeenCalled();
  });

  test("should throw a FetchApiError and not call fetch when getAccessToken fails", async () => {
    const { fetchMock } = stubFetch();
    const api = new FetchApiClient(
      { users: { baseURL: USERS_URL } },
      undefined,
      { getAccessToken: () => Promise.reject(new Error("No session")) }
    ).initialize();

    const request = api.users.get("/1");

    await expect(request).rejects.toBeInstanceOf(FetchApiError);
    await expect(request).rejects.toMatchObject({
      httpStatusCode: 502,
      message: "No session"
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  describe("authorization rules", () => {
    const AUTH_HEADER = "Authorization";
    const CUSTOM_AUTH_HEADER = "X-Auth";
    const NO_AUTH_HEADER = "X-No-Auth";
    const OWN_AUTH = "Basic own";
    const GLOBAL_AUTH = "Custom global";
    const ENDPOINT_AUTH = "Custom endpoint";

    const setAuth = (
      value: string,
      header = AUTH_HEADER
    ): IMiddleware<FetchApiClientRequest> => ({
      onFulfilled: (config): FetchApiClientRequest => {
        const headers = new Headers(config.headers);
        headers.set(header, value);
        return { ...config, headers };
      }
    });

    const sendRequest = async (
      requestHeaders: Record<string, string>,
      middlewares: {
        global?: IMiddleware<FetchApiClientRequest>[];
        endpoint?: IMiddleware<FetchApiClientRequest>[];
      } = {},
      options: Partial<FetchApiClientHelperOptions> = {}
    ): Promise<Headers> => {
      const { sentHeaders } = stubFetch();
      const api = new FetchApiClient(
        {
          users: {
            baseURL: USERS_URL,
            overrideMiddlewares: { request: middlewares.endpoint }
          }
        },
        { request: middlewares.global },
        { getAccessToken, noAuthHeader: NO_AUTH_HEADER, ...options }
      ).initialize();

      await api.users.get("/1", { headers: requestHeaders });
      return sentHeaders();
    };

    test("should let overrideMiddlewares replace the default and global authorization", async (): Promise<void> => {
      const headers = await sendRequest(
        {},
        { global: [setAuth(GLOBAL_AUTH)], endpoint: [setAuth(ENDPOINT_AUTH)] }
      );

      expect(headers.get(AUTH_HEADER)).toBe(ENDPOINT_AUTH);
    });

    test("should let the request header replace the default authorization", async (): Promise<void> => {
      const headers = await sendRequest({ [AUTH_HEADER]: OWN_AUTH });

      expect(headers.get(AUTH_HEADER)).toBe(OWN_AUTH);
    });

    test("should let the request header replace the authorization of all middlewares", async (): Promise<void> => {
      const headers = await sendRequest(
        { [AUTH_HEADER]: OWN_AUTH },
        { global: [setAuth(GLOBAL_AUTH)], endpoint: [setAuth(ENDPOINT_AUTH)] }
      );

      expect(headers.get(AUTH_HEADER)).toBe(OWN_AUTH);
    });

    test("should let the request header replace a custom authHeader", async (): Promise<void> => {
      const headers = await sendRequest(
        { [CUSTOM_AUTH_HEADER]: OWN_AUTH },
        {},
        { authHeader: CUSTOM_AUTH_HEADER }
      );

      expect(headers.get(CUSTOM_AUTH_HEADER)).toBe(OWN_AUTH);
    });

    test("should wipe out the authorization of all middlewares with noAuthHeader", async (): Promise<void> => {
      const headers = await sendRequest(
        { [NO_AUTH_HEADER]: "1" },
        { global: [setAuth(GLOBAL_AUTH)], endpoint: [setAuth(ENDPOINT_AUTH)] }
      );

      expect(headers.has(AUTH_HEADER)).toBe(false);
      expect(headers.has(NO_AUTH_HEADER)).toBe(false);
    });

    test("should wipe out the request header with noAuthHeader", async (): Promise<void> => {
      const headers = await sendRequest({
        [NO_AUTH_HEADER]: "1",
        [AUTH_HEADER]: OWN_AUTH
      });

      expect(headers.has(AUTH_HEADER)).toBe(false);
    });

    test("should wipe out a custom authHeader with noAuthHeader", async (): Promise<void> => {
      const headers = await sendRequest(
        { [NO_AUTH_HEADER]: "1", [CUSTOM_AUTH_HEADER]: OWN_AUTH },
        { endpoint: [setAuth(ENDPOINT_AUTH, CUSTOM_AUTH_HEADER)] },
        { authHeader: CUSTOM_AUTH_HEADER }
      );

      expect(headers.has(CUSTOM_AUTH_HEADER)).toBe(false);
    });

    test("should leave the authorization to the middlewares in FetchApiClientBase", async (): Promise<void> => {
      const { sentHeaders } = stubFetch();
      const api = new FetchApiClientBase(
        { users: { baseURL: USERS_URL } },
        { request: [setAuth(GLOBAL_AUTH)] }
      ).initialize();

      await api.users.get("/1", { headers: { [AUTH_HEADER]: OWN_AUTH } });

      expect(sentHeaders().get(AUTH_HEADER)).toBe(GLOBAL_AUTH);
    });
  });

  describe("logger", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    test("should pass the logger to the client and its middlewares", () => {
      const logger: ILogger = {
        info: vi.fn(),
        warn: vi.fn(),
        debug: vi.fn(),
        error: vi.fn()
      };

      new FetchApiClient({ users: { baseURL: USERS_URL } }, undefined, {
        getAccessToken,
        logger
      });

      expect(logger.info).toHaveBeenCalledWith("FetchApiClient initialized.");
      expect(logger.info).toHaveBeenCalledWith(
        "AuthorizationMiddleware initialized."
      );
      expect(logger.info).toHaveBeenCalledWith(
        "DefaultExceptionFilterMiddleware initialized."
      );
    });

    test("should log nothing when no logger is given", () => {
      const spy = vi.spyOn(console, "info").mockImplementation(() => undefined);

      new FetchApiClient({ users: { baseURL: USERS_URL } }, undefined, {
        getAccessToken
      }).initialize();

      expect(spy).not.toHaveBeenCalled();
    });
  });
});
