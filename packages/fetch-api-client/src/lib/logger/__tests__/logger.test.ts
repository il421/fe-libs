import { Logger } from "../logger";

describe("Logger", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test.each(["info", "warn", "debug"] as const)(
    "should write %s messages to the console with the service name",
    level => {
      const spy = vi.spyOn(console, level).mockImplementation(() => undefined);

      new Logger("api")[level]("message", 1, { a: 2 });

      expect(spy).toHaveBeenCalledExactlyOnceWith("[api]", "message", 1, {
        a: 2
      });
    }
  );

  test("should write errors to the console with the service name", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = new Error("failed");

    new Logger("api").error("message", error, 1);

    expect(spy).toHaveBeenCalledExactlyOnceWith("[api]", "message", error, 1);
  });

  test("should use an empty service name when no key is given", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => undefined);

    new Logger().info("message");

    expect(spy).toHaveBeenCalledExactlyOnceWith("", "message");
  });
});
