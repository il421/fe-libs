import { buildBody, isNativeBody } from "../body.utils";

describe("isNativeBody", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["a plain object", { a: 1 }],
    ["an array", [1, 2]],
    ["a string", "text"],
    ["null", null],
    ["undefined", undefined]
  ])("should return false for %s", (_name, data) => {
    expect(isNativeBody(data)).toBe(false);
  });

  it("should work in runtimes without ReadableStream", () => {
    vi.stubGlobal("ReadableStream", undefined);

    expect(isNativeBody({ a: 1 })).toBe(false);
    expect(isNativeBody(new FormData())).toBe(true);
  });
});

describe("buildBody", () => {
  it("should return undefined when there is no data", () => {
    expect(buildBody(undefined, null)).toBeUndefined();
  });

  it.each([
    ["null", null, "null"],
    ["zero", 0, "0"],
    ["false", false, "false"],
    ["an array", [1, 2], "[1,2]"]
  ])("should send %s as JSON", (_name, data, expected) => {
    expect(buildBody(data, null)).toBe(expected);
  });

  it("should send an object as JSON even when Content-Type is not JSON", () => {
    expect(buildBody({ a: 1 }, "text/plain")).toBe('{"a":1}');
  });

  it("should recognise a JSON Content-Type with a charset or in upper case", () => {
    expect(buildBody("hello", "application/json; charset=utf-8")).toBe(
      '"hello"'
    );
    expect(buildBody("hello", "APPLICATION/JSON")).toBe('"hello"');
  });
});
