import { act, render } from "@testing-library/react";

import { Forma } from "../../Forma";
import { UseFormaMethods } from "../../forma-api.types";

class Money {
  constructor(public amount: number) {}
}

describe("useFormaValuesWarning", () => {
  const setUp = (initialValues: object): (() => UseFormaMethods) => {
    let actions: UseFormaMethods;
    render(
      <Forma.Provider
        initialValues={initialValues}
        onSubmit={async () => undefined}
      >
        {(_state, _actions) => {
          actions = _actions as UseFormaMethods;
          return null;
        }}
      </Forma.Provider>
    );
    return () => actions;
  };

  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each([
    ["price", "class instance", { price: new Money(5) }],
    ["format", "function", { format: (): string => "" }],
    ["label", "React element", { label: <b /> }],
    ["id", "symbol", { id: Symbol("id") }],
    ["rows[1].price", "class instance", { rows: [{}, { price: new Money(5) }] }]
  ])("should warn that %s is a %s", (name, kind, initialValues) => {
    setUp(initialValues);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(
      `[forma] The value of \`${name}\` is a ${kind}. Use only primitives, plain objects, lists and dates in form values.`
    );
  });

  it("should not warn about supported values", () => {
    setUp({
      text: "a",
      number: 1,
      flag: true,
      empty: null,
      missing: undefined,
      date: new Date(),
      list: [1, { nested: ["a"] }],
      object: { nested: { text: "a" } },
      withoutPrototype: Object.create(null)
    });
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("should not fail if an object contains itself", () => {
    const values: Record<string, unknown> = {};
    values["self"] = values;
    setUp(values);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("should warn once per field when it is set later", () => {
    const getActions = setUp({ name: "" });
    expect(console.warn).not.toHaveBeenCalled();

    act(() => {
      getActions().setValue("price", new Money(5));
    });
    act(() => {
      getActions().setValue("price", new Money(6));
    });
    expect(console.warn).toHaveBeenCalledTimes(1);
  });

  it("should not warn in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    setUp({ price: new Money(5) });
    expect(console.warn).not.toHaveBeenCalled();
  });
});
