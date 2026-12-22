import { FetchApiClient } from "../fetch-api-client";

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
});
