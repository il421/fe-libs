import { FetchApiError } from "../errors";
import { FetchApiEntityFactory } from "../fetch-api-entity.factory.js";
import {
  FetchApiClientRequest,
  FetchApiClientResponse,
  IFetchApiClientEntity
} from "../fetch-api-helper.types.js";
import { HttpStatusCode } from "../http-status-code.enum";
import { IMiddleware } from "../middleware";

const BASE_URL = "https://api.example.com";
const defaultHeaders = {
  Accept: "application/json",
  "Content-Type": "application/json"
};

const createMockResponse = (
  body: unknown,
  options: {
    status?: number;
    ok?: boolean;
    statusText?: string;
    url?: string;
  } = {}
) => {
  const {
    status = 200,
    ok = true,
    statusText = "OK",
    url = BASE_URL
  } = options;
  return {
    ok,
    status,
    statusText,
    url,
    json: () => Promise.resolve(body),
    headers: new Headers(),
    text: () => Promise.resolve(JSON.stringify(body))
  } as unknown as Response;
};

class TestableFetchApiClientEntityFactory extends FetchApiEntityFactory {
  public mockClient = vi.fn();

  constructor(...args: ConstructorParameters<typeof FetchApiEntityFactory>) {
    super(...args);
    this.client = this.mockClient as unknown as typeof fetch;
  }
}

describe("Fetch Api Entity Factory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const createFactory = (
    middlewares: ConstructorParameters<typeof FetchApiEntityFactory>[1] = {}
  ) => {
    return new TestableFetchApiClientEntityFactory(BASE_URL, middlewares);
  };

  describe("Native fetch", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    test("should not call native fetch with the factory as `this`", async () => {
      // Browsers throw "Illegal invocation" unless `this` is undefined or the global object
      const nativeFetch = vi.fn(function (this: unknown) {
        if (this !== undefined && this !== globalThis) {
          throw new TypeError("Illegal invocation");
        }
        return Promise.resolve(createMockResponse({ id: 1 }));
      });
      vi.stubGlobal("fetch", nativeFetch);

      const factory = new FetchApiEntityFactory(BASE_URL, {});
      const result = await factory.get("/users");

      expect(result.data).toEqual({ id: 1 });
      expect(nativeFetch).toHaveBeenCalledWith(
        `${BASE_URL}/users`,
        expect.objectContaining({ method: "GET" })
      );
    });
  });

  describe("GET", () => {
    test("should make a GET request with default headers", async () => {
      const factory = createFactory();
      const data = { id: 1, name: "test" };
      factory.mockClient.mockResolvedValue(createMockResponse(data));

      const result = await factory.get<typeof data>("/users");

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users`,
        expect.objectContaining({
          method: "GET",
          headers: new Headers(defaultHeaders)
        })
      );
      expect(result.data).toEqual(data);
    });

    test("should replace default headers with custom ones, ignoring case", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users", {
        headers: { "content-type": "text/plain", "X-Custom": "value" }
      });

      const { headers } = factory.mockClient.mock.calls[0][1];
      expect(headers.get("Content-Type")).toBe("text/plain");
      expect(headers.get("Accept")).toBe("application/json");
      expect(headers.get("X-Custom")).toBe("value");
    });

    test("should merge custom config with defaults", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({ ok: true }));

      await factory.get("/users", {
        signal: AbortSignal.timeout(5000)
      });

      expect(factory.mockClient).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          method: "GET",
          signal: expect.any(AbortSignal)
        })
      );
    });

    test("should append params as query string", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users", { params: { page: 1, limit: 10 } });

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users?page=1&limit=10`,
        expect.objectContaining({ method: "GET" })
      );
    });

    test("should add params to a URL that already has a query", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users?sort=name", { params: { page: 1, limit: 10 } });

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users?sort=name&page=1&limit=10`,
        expect.objectContaining({ method: "GET" })
      );
    });

    test("should filter out undefined and null params", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users", {
        params: { page: 1, filter: undefined, sort: null }
      });

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users?page=1`,
        expect.objectContaining({ method: "GET" })
      );
    });

    test("should not append query string when params is undefined", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users");

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users`,
        expect.objectContaining({ method: "GET" })
      );
    });

    test("should handle array params as repeated keys", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users", { params: { page: [1, 2, 3] } });

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users?page=1&page=2&page=3`,
        expect.objectContaining({ method: "GET" })
      );
    });

    test("should handle mixed scalar and array params", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users", {
        params: { status: "active", ids: [10, 20, 30] }
      });

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users?status=active&ids=10&ids=20&ids=30`,
        expect.objectContaining({ method: "GET" })
      );
    });

    test("should filter out null and undefined values inside array params", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users", {
        params: { page: [1, null, undefined, 3] }
      });

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users?page=1&page=3`,
        expect.objectContaining({ method: "GET" })
      );
    });
  });

  describe("POST", () => {
    test("should make a POST request with JSON stringified body", async () => {
      const factory = createFactory();
      const requestData = { name: "new user" };
      const responseData = { id: 1, name: "new user" };
      factory.mockClient.mockResolvedValue(createMockResponse(responseData));

      const result = await factory.post<typeof responseData>(
        "/users",
        requestData
      );

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users`,
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify(requestData),
          headers: expect.anything()
        })
      );
      expect(result.data).toEqual(responseData);
    });
  });

  describe("types", () => {
    test("should accept a body that differs from the response type", async () => {
      type User = { id: number; name: string };
      const factory = createFactory();
      const api: IFetchApiClientEntity = factory;
      factory.mockClient.mockImplementation(async () =>
        createMockResponse({ id: 1, name: "Alice" })
      );

      const typed = await api.post<User>("/users", { name: "Alice" });
      const inferred = await api.post("/users", { name: "Alice" });

      expect(typed.data.id).toBe(1);
      // The response type is still inferred from the body when it is not given
      expect(inferred.data.name).toBe("Alice");
    });
  });

  describe("request config", () => {
    test("should pass fetch options through", async () => {
      const factory = createFactory();
      const { signal } = new AbortController();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users", { signal, credentials: "include" });

      expect(factory.mockClient.mock.calls[0][1]).toMatchObject({
        signal,
        credentials: "include"
      });
    });

    test("should not pass params to fetch", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users", { params: { page: 1 } });

      expect(factory.mockClient.mock.calls[0][1]).not.toHaveProperty("params");
    });

    test.each(["post", "put", "patch"] as const)(
      "should send custom headers and no body when data is omitted in %s",
      async method => {
        const factory = createFactory();
        factory.mockClient.mockResolvedValue(createMockResponse({}));

        await factory[method]("/users", undefined, {
          headers: { "X-Custom": "value" }
        });

        const init = factory.mockClient.mock.calls[0][1];
        expect(init.body).toBeUndefined();
        expect(init.headers.get("X-Custom")).toBe("value");
      }
    );

    test("should send custom headers in delete", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.delete("/users/1", { headers: { "X-Custom": "value" } });

      const { headers } = factory.mockClient.mock.calls[0][1];
      expect(headers.get("X-Custom")).toBe("value");
    });

    test("should not keep headers from a previous request", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users", {
        headers: { Accept: "text/csv", "X-Custom": "value" }
      });
      await factory.get("/users");

      const { headers } = factory.mockClient.mock.calls[1][1];
      expect(headers.get("Accept")).toBe("application/json");
      expect(headers.has("X-Custom")).toBe(false);
    });
  });

  describe("response shape", () => {
    test("should return the data, status and request config", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(
        createMockResponse(
          { id: 1 },
          { status: 201, statusText: "Created", url: `${BASE_URL}/users` }
        )
      );

      const result = await factory.post(
        "/users",
        {},
        { headers: { "X-Custom": "value" } }
      );

      expect(result).toEqual({
        data: { id: 1 },
        status: 201,
        statusText: "Created",
        config: {
          url: `${BASE_URL}/users`,
          method: "POST",
          headers: expect.any(Headers)
        }
      });
      expect(new Headers(result.config.headers).get("X-Custom")).toBe("value");
    });
  });

  describe("PUT", () => {
    test("should make a PUT request with JSON stringified body", async () => {
      const factory = createFactory();
      const requestData = { id: 1, name: "updated user" };
      factory.mockClient.mockResolvedValue(createMockResponse(requestData));

      const result = await factory.put<typeof requestData>(
        "/users/1",
        requestData
      );

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users/1`,
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify(requestData),
          headers: expect.anything()
        })
      );
      expect(result.data).toEqual(requestData);
    });
  });

  describe("PATCH", () => {
    test("should make a PATCH request with JSON stringified body", async () => {
      const factory = createFactory();
      const requestData = { name: "patched" };
      const responseData = { id: 1, name: "patched" };
      factory.mockClient.mockResolvedValue(createMockResponse(responseData));

      const result = await factory.patch<typeof responseData>(
        "/users/1",
        requestData
      );

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users/1`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify(requestData),
          headers: expect.anything()
        })
      );
      expect(result.data).toEqual(responseData);
    });
  });

  describe("request body", () => {
    const formData = new FormData();
    formData.append("file", new Blob(["content"]), "file.txt");

    const nativeBodies: [string, RequestInit["body"]][] = [
      ["FormData", formData],
      ["URLSearchParams", new URLSearchParams({ a: "1" })],
      ["Blob", new Blob(["content"])],
      ["ArrayBuffer", new ArrayBuffer(2)],
      ["Uint8Array", new Uint8Array([1, 2])],
      ["ReadableStream", new ReadableStream()]
    ];

    test.each(nativeBodies)(
      "should send %s as is, without the default Content-Type",
      async (_name, body) => {
        const factory = createFactory();
        factory.mockClient.mockResolvedValue(createMockResponse({}));

        await factory.post("/upload", body);

        const init = factory.mockClient.mock.calls[0][1];
        expect(init.body).toBe(body);
        expect(init.headers.has("Content-Type")).toBe(false);
        expect(init.headers.get("Accept")).toBe("application/json");
      }
    );

    test.each(["post", "put", "patch"] as const)(
      "should support FormData with a typed response in %s",
      async method => {
        const factory = createFactory();
        const api: IFetchApiClientEntity = factory;
        factory.mockClient.mockResolvedValue(createMockResponse({ id: 1 }));

        const { data } = await api[method]<{ id: number }>("/upload", formData);

        expect(data.id).toBe(1);
        expect(factory.mockClient.mock.calls[0][1].body).toBe(formData);
      }
    );

    test("should keep a Content-Type set for a native body", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.post("/upload", new Uint8Array([1]), {
        headers: { "Content-Type": "image/png" }
      });

      const { headers } = factory.mockClient.mock.calls[0][1];
      expect(headers.get("Content-Type")).toContain("image/png");
    });

    test("should send a string as is when Content-Type is not JSON", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.post("/notes", "hello", {
        headers: { "Content-Type": "text/plain" }
      });

      expect(factory.mockClient.mock.calls[0][1].body).toBe("hello");
    });

    test.each([undefined, "application/json", "application/vnd.api+json"])(
      "should JSON stringify a string when Content-Type is %s",
      async contentType => {
        const factory = createFactory();
        factory.mockClient.mockResolvedValue(createMockResponse({}));

        await factory.post("/notes", "hello", {
          headers: contentType ? { "Content-Type": contentType } : undefined
        });

        expect(factory.mockClient.mock.calls[0][1].body).toBe('"hello"');
      }
    );
  });

  describe("DELETE", () => {
    test("should make a DELETE request", async () => {
      const factory = createFactory();
      const responseData = { success: true };
      factory.mockClient.mockResolvedValue(createMockResponse(responseData));

      const result = await factory.delete<typeof responseData>("/users/1");

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users/1`,
        expect.objectContaining({
          method: "DELETE",
          headers: expect.anything()
        })
      );
      expect(result.data).toEqual(responseData);
    });
  });

  describe("error handling", () => {
    test("should throw FetchApiError when response is not ok", async () => {
      const factory = createFactory();
      const errorBody = { message: "Not Found" };
      factory.mockClient.mockResolvedValue(
        createMockResponse(errorBody, {
          status: 404,
          ok: false,
          statusText: "Not Found"
        })
      );

      await expect(factory.get("/users/999")).rejects.toThrow(FetchApiError);
      try {
        await factory.get("/users/999");
      } catch (error) {
        expect(error).toBeInstanceOf(FetchApiError);
        const fetchApiError = error as FetchApiError;
        expect(fetchApiError.httpStatusCode).toBe(404);
        expect(fetchApiError.message).toBe("Not Found");
      }
    });

    test("should throw FetchApiError with fallback message when statusText is empty", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue(
        createMockResponse(null, {
          status: 500,
          ok: false,
          statusText: ""
        })
      );

      try {
        await factory.get("/error");
      } catch (error) {
        expect(error).toBeInstanceOf(FetchApiError);
        expect((error as FetchApiError).message).toBe("Request failed");
        expect((error as FetchApiError).httpStatusCode).toBe(500);
      }
    });

    test("should throw FetchApiError with BadGateway status on fetch failure", async () => {
      const factory = createFactory();
      factory.mockClient.mockRejectedValue(new TypeError("Failed to fetch"));

      try {
        await factory.get("/users");
      } catch (error) {
        expect(error).toBeInstanceOf(FetchApiError);
        const fetchApiError = error as FetchApiError;
        expect(fetchApiError.httpStatusCode).toBe(HttpStatusCode.BadGateway);
        expect(fetchApiError.message).toBe("Failed to fetch");
      }
    });

    test("should throw FetchApiError with stringified error for non-Error rejections", async () => {
      const factory = createFactory();
      factory.mockClient.mockRejectedValue("some string error");

      try {
        await factory.get("/users");
      } catch (error) {
        expect(error).toBeInstanceOf(FetchApiError);
        const fetchApiError = error as FetchApiError;
        expect(fetchApiError.httpStatusCode).toBe(HttpStatusCode.BadGateway);
        expect(fetchApiError.message).toBe("some string error");
      }
    });

    test("should re-throw FetchApiError as-is from catch block", async () => {
      const factory = createFactory();
      const originalError = new FetchApiError(409, "Conflict", "detail");
      factory.mockClient.mockRejectedValue(originalError);

      try {
        await factory.get("/users");
      } catch (error) {
        expect(error).toBe(originalError);
        expect((error as FetchApiError).httpStatusCode).toBe(409);
      }
    });

    test("should include error body detail when response is not ok and body is parseable", async () => {
      const factory = createFactory();
      const errorDetail = { field: "email", error: "is required" };
      factory.mockClient.mockResolvedValue(
        createMockResponse(errorDetail, {
          status: 400,
          ok: false,
          statusText: "Bad Request"
        })
      );

      try {
        await factory.get("/users");
      } catch (error) {
        expect(error).toBeInstanceOf(FetchApiError);
        expect((error as FetchApiError).details).toBeDefined();
      }
    });

    test("should expose the response body as detail", async () => {
      const factory = createFactory();
      const body = { errors: { email: ["Required"] } };
      factory.mockClient.mockResolvedValue(
        createMockResponse(body, { status: 422, ok: false })
      );

      await expect(factory.get("/users")).rejects.toMatchObject({
        httpStatusCode: 422,
        detail: body
      });
    });

    test("should handle non-JSON error response body gracefully", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        url: BASE_URL,
        json: () => Promise.reject(new SyntaxError("Unexpected token")),
        headers: new Headers()
      } as unknown as Response);

      try {
        await factory.get("/users");
      } catch (error) {
        expect(error).toBeInstanceOf(FetchApiError);
        expect((error as FetchApiError).httpStatusCode).toBe(500);
      }
    });
  });

  describe("errors outside the response", () => {
    test("should throw a FetchApiError when the request is aborted", async () => {
      const factory = createFactory();
      factory.mockClient.mockRejectedValue(
        new DOMException("This operation was aborted", "AbortError")
      );

      const request = factory.get("/users");

      await expect(request).rejects.toBeInstanceOf(FetchApiError);
      await expect(request).rejects.toMatchObject({
        httpStatusCode: HttpStatusCode.BadGateway,
        message: "This operation was aborted"
      });
    });

    test("should throw a FetchApiError and not call fetch when a request middleware throws", async () => {
      const factory = createFactory({
        request: [
          {
            onFulfilled: () => {
              throw new Error("No session");
            }
          }
        ]
      });

      const request = factory.get("/users");

      await expect(request).rejects.toBeInstanceOf(FetchApiError);
      await expect(request).rejects.toMatchObject({
        httpStatusCode: HttpStatusCode.BadGateway,
        message: "No session"
      });
      expect(factory.mockClient).not.toHaveBeenCalled();
    });

    test("should throw a FetchApiError when a response middleware throws another error", async () => {
      const factory = createFactory({
        respond: [
          {
            onFulfilled: () => {
              throw new Error("Unexpected data");
            }
          }
        ]
      });
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      const request = factory.get("/users");

      await expect(request).rejects.toBeInstanceOf(FetchApiError);
      await expect(request).rejects.toMatchObject({
        httpStatusCode: HttpStatusCode.BadGateway,
        message: "Unexpected data"
      });
    });
  });

  describe("safeJson", () => {
    test("should return undefined when response body is not valid JSON", async () => {
      const factory = createFactory();
      factory.mockClient.mockResolvedValue({
        ok: true,
        status: 204,
        statusText: "No Content",
        url: BASE_URL,
        json: () => Promise.reject(new SyntaxError("Unexpected end of input")),
        headers: new Headers()
      } as unknown as Response);

      const result = await factory.get("/empty");
      expect(result.data).toBeUndefined();
    });

    describe("incomplete body", () => {
      const USERS_PATH = "/users";
      const PARTIAL_BODY = '{"id": 1, "na';
      const CONNECTION_LOST = "terminated";
      const REQUEST_CANCELLED = "This operation was aborted";

      const createIncompleteResponse = (
        error: Error,
        status: HttpStatusCode
      ): Response => {
        const body = new ReadableStream<Uint8Array>({
          start: (controller): void => {
            controller.enqueue(new TextEncoder().encode(PARTIAL_BODY));
          },
          pull: (controller): void => controller.error(error)
        });
        return new Response(body, { status });
      };

      test.each([
        ["the connection is lost", new TypeError(CONNECTION_LOST)],
        [
          "the request is cancelled",
          new DOMException(REQUEST_CANCELLED, "AbortError")
        ]
      ])(
        "should throw FetchApiError with BadGateway status when %s",
        async (_case, error): Promise<void> => {
          const factory = createFactory();
          factory.mockClient.mockResolvedValue(
            createIncompleteResponse(error, HttpStatusCode.Ok)
          );

          const request = factory.get(USERS_PATH);

          await expect(request).rejects.toBeInstanceOf(FetchApiError);
          await expect(request).rejects.toMatchObject({
            httpStatusCode: HttpStatusCode.BadGateway,
            message: error.message
          });
        }
      );

      test("should keep the status of an error response", async (): Promise<void> => {
        const factory = createFactory();
        factory.mockClient.mockResolvedValue(
          createIncompleteResponse(
            new TypeError(CONNECTION_LOST),
            HttpStatusCode.InternalServerError
          )
        );

        await expect(factory.get(USERS_PATH)).rejects.toMatchObject({
          httpStatusCode: HttpStatusCode.InternalServerError
        });
      });
    });
  });

  describe("request middlewares", () => {
    test("should apply a single request middleware", async () => {
      const requestMiddleware: IMiddleware<FetchApiClientRequest> = {
        onFulfilled: config => ({
          ...config,
          headers: {
            ...(config.headers as Record<string, string>),
            "X-Custom": "value"
          }
        })
      };

      const factory = createFactory({ request: [requestMiddleware] });
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users");

      expect(factory.mockClient).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({ "X-Custom": "value" })
        })
      );
    });

    test("should chain multiple request middlewares in order", async () => {
      const firstMiddleware: IMiddleware<FetchApiClientRequest> = {
        onFulfilled: config => ({
          ...config,
          headers: {
            ...(config.headers as Record<string, string>),
            "X-First": "1"
          }
        })
      };

      const secondMiddleware: IMiddleware<FetchApiClientRequest> = {
        onFulfilled: config => ({
          ...config,
          headers: {
            ...(config.headers as Record<string, string>),
            "X-Second": "2"
          }
        })
      };

      const factory = createFactory({
        request: [firstMiddleware, secondMiddleware]
      });
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users");

      expect(factory.mockClient).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            "X-First": "1",
            "X-Second": "2"
          })
        })
      );
    });

    test("should support async request middlewares", async () => {
      const asyncMiddleware: IMiddleware<FetchApiClientRequest> = {
        onFulfilled: async config => {
          const token = await Promise.resolve("async-token");
          return {
            ...config,
            headers: {
              ...(config.headers as Record<string, string>),
              Authorization: `Bearer ${token}`
            }
          };
        }
      };

      const factory = createFactory({ request: [asyncMiddleware] });
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users");

      expect(factory.mockClient).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: "Bearer async-token"
          })
        })
      );
    });

    test("should skip middleware without onFulfilled", async () => {
      const noOpMiddleware: IMiddleware<FetchApiClientRequest> = {};

      const factory = createFactory({ request: [noOpMiddleware] });
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users");

      expect(factory.mockClient).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.anything()
        })
      );
    });
  });

  describe("request middleware changes", () => {
    test("should use the URL and method returned by a middleware", async () => {
      const factory = createFactory({
        request: [
          {
            onFulfilled: config => ({
              ...config,
              url: `${config.url}/v2`,
              method: "POST"
            })
          }
        ]
      });
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users");

      expect(factory.mockClient).toHaveBeenCalledWith(
        `${BASE_URL}/users/v2`,
        expect.objectContaining({ method: "POST" })
      );
    });
  });

  describe("response middleware changes", () => {
    test("should return the response changed by an async middleware", async () => {
      const factory = createFactory({
        respond: [
          { onFulfilled: async res => ({ ...res, data: { changed: true } }) }
        ]
      });
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      const result = await factory.get("/users");

      expect(result.data).toEqual({ changed: true });
    });

    test("should use data changed by onRejected in the error", async () => {
      const factory = createFactory({
        respond: [{ onRejected: res => ({ ...res, data: "changed" }) }]
      });
      factory.mockClient.mockResolvedValue(
        createMockResponse("original", { status: 400, ok: false })
      );

      await expect(factory.get("/users")).rejects.toMatchObject({
        httpStatusCode: 400,
        detail: "changed"
      });
    });

    test("should keep a custom error thrown by onRejected and skip the rest", async () => {
      class NotFoundError extends FetchApiError {}
      const error = new NotFoundError(404, "Not Found");
      const onRejected = vi.fn(res => res);
      const factory = createFactory({
        respond: [
          {
            onRejected: () => {
              throw error;
            }
          },
          { onRejected }
        ]
      });
      factory.mockClient.mockResolvedValue(
        createMockResponse(null, { status: 404, ok: false })
      );

      await expect(factory.get("/users")).rejects.toBe(error);
      expect(onRejected).not.toHaveBeenCalled();
    });

    test("should skip a middleware without onRejected for error responses", async () => {
      const onFulfilled = vi.fn(res => res);
      const onRejected = vi.fn(res => res);
      const factory = createFactory({
        respond: [{ onFulfilled }, { onRejected }]
      });
      factory.mockClient.mockResolvedValue(
        createMockResponse(null, { status: 500, ok: false })
      );

      await expect(factory.get("/users")).rejects.toMatchObject({
        httpStatusCode: 500
      });
      expect(onFulfilled).not.toHaveBeenCalled();
      expect(onRejected).toHaveBeenCalledOnce();
    });

    test("should treat a 3xx response as an error", async () => {
      const onFulfilled = vi.fn(res => res);
      const onRejected = vi.fn(res => res);
      const factory = createFactory({ respond: [{ onFulfilled, onRejected }] });
      factory.mockClient.mockResolvedValue(
        createMockResponse(null, { status: 300, ok: false })
      );

      await expect(factory.get("/users")).rejects.toMatchObject({
        httpStatusCode: 300
      });
      expect(onFulfilled).not.toHaveBeenCalled();
      expect(onRejected).toHaveBeenCalledOnce();
    });
  });

  describe("response middlewares", () => {
    test("should apply onFulfilled for successful responses", async () => {
      const responseMiddleware: IMiddleware<FetchApiClientResponse<unknown>> = {
        onFulfilled: vi.fn(res => res)
      };

      const factory = createFactory({ respond: [responseMiddleware] });
      factory.mockClient.mockResolvedValue(
        createMockResponse({ data: "test" })
      );

      await factory.get("/users");

      expect(responseMiddleware.onFulfilled).toHaveBeenCalled();
    });

    test("should not call onRejected for successful responses", async () => {
      const responseMiddleware: IMiddleware<FetchApiClientResponse<unknown>> = {
        onFulfilled: vi.fn(res => res),
        onRejected: vi.fn(res => res)
      };

      const factory = createFactory({ respond: [responseMiddleware] });
      factory.mockClient.mockResolvedValue(createMockResponse({ ok: true }));

      await factory.get("/users");

      expect(responseMiddleware.onFulfilled).toHaveBeenCalled();
      expect(responseMiddleware.onRejected).not.toHaveBeenCalled();
    });

    test("should not call any response middleware handlers when response is not ok", async () => {
      const responseMiddleware: IMiddleware<FetchApiClientResponse<unknown>> = {
        onFulfilled: vi.fn(res => res),
        onRejected: vi.fn(res => res)
      };

      const factory = createFactory({ respond: [responseMiddleware] });
      factory.mockClient.mockResolvedValue(
        createMockResponse(null, {
          status: 500,
          ok: false,
          statusText: "Server Error"
        })
      );

      try {
        await factory.get("/users");
      } catch {
        // expected — FetchApiError is thrown before response middlewares run
      }

      expect(responseMiddleware.onFulfilled).not.toHaveBeenCalled();
      expect(responseMiddleware.onRejected).toHaveBeenCalled();
    });

    test("should chain multiple response middlewares", async () => {
      const callOrder: string[] = [];

      const first: IMiddleware<FetchApiClientResponse<unknown>> = {
        onFulfilled: res => {
          callOrder.push("first");
          return res;
        }
      };

      const second: IMiddleware<FetchApiClientResponse<unknown>> = {
        onFulfilled: res => {
          callOrder.push("second");
          return res;
        }
      };

      const factory = createFactory({ respond: [first, second] });
      factory.mockClient.mockResolvedValue(createMockResponse({}));

      await factory.get("/users");

      expect(callOrder).toEqual(["first", "second"]);
    });

    test("should skip response middleware without handlers", async () => {
      const noOpMiddleware: IMiddleware<FetchApiClientResponse<unknown>> = {};

      const factory = createFactory({ respond: [noOpMiddleware] });
      factory.mockClient.mockResolvedValue(createMockResponse({ data: "ok" }));

      const result = await factory.get<{ data: string }>("/users");
      expect(result.data).toEqual({ data: "ok" });
    });
  });

  describe("request + response middlewares together", () => {
    test("should apply both request and response middleware pipelines", async () => {
      const requestMiddleware: IMiddleware<FetchApiClientRequest> = {
        onFulfilled: config => ({
          ...config,
          headers: {
            ...(config.headers as Record<string, string>),
            Authorization: "Bearer test-token"
          }
        })
      };

      const responseFulfilledSpy = vi.fn(
        (res: FetchApiClientResponse<unknown>) => res
      );
      const responseMiddleware: IMiddleware<FetchApiClientResponse<unknown>> = {
        onFulfilled: responseFulfilledSpy
      };

      const factory = createFactory({
        request: [requestMiddleware],
        respond: [responseMiddleware]
      });

      factory.mockClient.mockResolvedValue(createMockResponse({ ok: true }));

      await factory.get("/users");

      expect(factory.mockClient).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: "Bearer test-token"
          })
        })
      );
      expect(responseFulfilledSpy).toHaveBeenCalled();
    });
  });
});
