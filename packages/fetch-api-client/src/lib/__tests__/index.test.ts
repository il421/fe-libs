import * as api from "../../index";

describe("Public API", () => {
  test.each([
    "FetchApiClient",
    "FetchApiClientBase",
    "FetchApiError",
    "AuthorizationMiddleware",
    "DefaultExceptionFilterMiddleware",
    "HttpStatusCode",
    "Logger"
  ])("should export %s", name => {
    expect(api).toHaveProperty(name);
  });
});
