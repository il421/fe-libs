import { FetchApiError } from "../FetchApiError";

describe("FetchApiError", () => {
  describe("detail", () => {
    it.each([
      ["a nested object", { code: 0, errors: { email: ["Required"] } }],
      ["an array", [{ field: "email" }]],
      ["a string", "Not allowed"],
      ["a falsy value", 0],
      ["undefined", undefined]
    ])("keeps %s as is", (_name, body) => {
      const error = new FetchApiError<unknown>(422, "Unprocessable", body);

      expect(error.detail).toBe(body);
    });

    it("leaves details as a joined string", () => {
      const error = new FetchApiError(400, "Bad Request", { a: "1", b: "2" });

      expect(error.detail).toEqual({ a: "1", b: "2" });
      expect(error.details).toBe("1, 2");
    });
  });

  describe("getErrorDetails", () => {
    it("returns undefined when details is falsy", () => {
      expect(FetchApiError.getErrorDetails(undefined)).toBeUndefined();
      expect(FetchApiError.getErrorDetails(null)).toBeUndefined();
      expect(FetchApiError.getErrorDetails("")).toBeUndefined();
    });

    it("returns joined values when details is a plain object", () => {
      const input = { a: "err1", b: "err2" };
      const result = FetchApiError.getErrorDetails(input);
      expect(result).toBe("err1, err2");
    });

    it("works with non-string values inside the object", () => {
      const input = { a: 1, b: 2, c: 3 };
      const result = FetchApiError.getErrorDetails(input);
      expect(result).toBe("1, 2, 3");
    });

    it("returns stringified value when details is a Date", () => {
      const d = new Date("2020-01-01");
      expect(FetchApiError.getErrorDetails(d)).toBe(d.toString());
    });

    it("returns stringified value when details is a primitive", () => {
      expect(FetchApiError.getErrorDetails(123)).toBe("123");
      expect(FetchApiError.getErrorDetails(true)).toBe("true");
    });
  });

  it("sets every field", () => {
    const error = new FetchApiError(
      404,
      "Not Found",
      "No such user",
      "https://api.example.com/users/1",
      "trace-1"
    );

    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({
      httpStatusCode: 404,
      message: "Not Found",
      detail: "No such user",
      details: "No such user",
      url: "https://api.example.com/users/1",
      traceId: "trace-1"
    });
  });

  describe("isFetchApError", () => {
    it("returns true for FetchApiError and its subclasses", () => {
      class NotFoundError extends FetchApiError {}

      expect(FetchApiError.isFetchApError(new FetchApiError(500, ""))).toBe(
        true
      );
      expect(FetchApiError.isFetchApError(new NotFoundError(404, ""))).toBe(
        true
      );
    });

    it("returns false for anything else", () => {
      expect(FetchApiError.isFetchApError(new Error("failed"))).toBe(false);
      expect(FetchApiError.isFetchApError({ httpStatusCode: 500 })).toBe(false);
      expect(FetchApiError.isFetchApError(undefined)).toBe(false);
    });
  });
});
