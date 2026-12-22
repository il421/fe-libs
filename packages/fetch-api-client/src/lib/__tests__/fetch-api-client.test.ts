import { FetchApiError } from "../errors";
import { FetchApiClient } from "../fetch-api-client";
import { FetchApiClientResponse } from "../fetch-api-helper.types";
import { IMiddleware } from "../middleware";

const BASE_URL = "https://api.example.com";
const options = {
  getAccessToken: () => Promise.resolve(undefined),
  traceId: "trace-1"
};

type ResponseMiddleware = IMiddleware<FetchApiClientResponse<unknown>>;

describe("Fetch Api Client", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify("Missing"), {
            status: 404,
            statusText: "Not Found"
          })
        )
      )
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("should run global and endpoint onRejected before the default filter throws", async () => {
    const callOrder: string[] = [];
    const track = (name: string): ResponseMiddleware => ({
      onRejected: res => {
        callOrder.push(name);
        return res;
      }
    });

    const api = new FetchApiClient(
      {
        users: {
          baseURL: BASE_URL,
          overrideMiddlewares: { respond: [track("endpoint")] }
        }
      },
      { respond: [track("global")] },
      options
    ).initialize();

    const error = await api.users.get("/1").catch((e: unknown) => e);

    expect(callOrder).toEqual(["global", "endpoint"]);
    // traceId is only set by the default filter
    expect(error).toMatchObject({
      httpStatusCode: 404,
      message: "Not Found",
      details: "Missing",
      traceId: "trace-1"
    });
  });

  test("should let onRejected throw its own FetchApiError", async () => {
    class NotFoundError extends FetchApiError {}

    const api = new FetchApiClient(
      { users: { baseURL: BASE_URL } },
      {
        respond: [
          {
            onRejected: res => {
              throw new NotFoundError(res.status, "Custom");
            }
          }
        ]
      },
      options
    ).initialize();

    await expect(api.users.get("/1")).rejects.toBeInstanceOf(NotFoundError);
  });

  test("should apply the default filter without custom middlewares", async () => {
    const client = new FetchApiClient(
      { users: { baseURL: BASE_URL } },
      undefined,
      options
    );

    const instances = [
      client.initialize().users,
      client.createInstance("other", { baseURL: BASE_URL })
    ];

    for (const instance of instances) {
      await expect(instance.get("/1")).rejects.toMatchObject({
        httpStatusCode: 404,
        traceId: "trace-1"
      });
    }
  });
});
