import { act, render } from "@testing-library/react";

import { FieldArray, FieldController } from "../../components";
import { Forma } from "../../Forma";
import { NotifyArgs, UseFormaMethods } from "../../forma-api.types";

describe("useFieldNotifier", () => {
  const COUNTRY = "address.country";
  const CITY = "address.city";
  const TAGS = "tags";
  const FIRST_TAG = "tags[0]";
  type FormValues = typeof INITIAL_VALUES;

  const INITIAL_VALUES = {
    address: { country: "New Zealand", city: "Auckland" },
    tags: ["a", "b"]
  };

  const setUp = (
    onNotify?: (args: NotifyArgs<FormValues>) => void
  ): {
    getNotified: () => [string, unknown][];
    getValues: () => object;
    run: (
      step: (actions: UseFormaMethods<FormValues>) => void
    ) => Promise<void>;
  } => {
    const notified: [string, unknown][] = [];
    let values: object;
    let actions: UseFormaMethods<FormValues>;

    render(
      <Forma.Provider<FormValues>
        initialValues={INITIAL_VALUES}
        notify={args => {
          notified.push([args.field, args.value]);
          onNotify?.(args);
        }}
        onSubmit={async () => undefined}
      >
        {(state, _actions) => {
          values = state.values;
          actions = _actions;
          return (
            <>
              <FieldController name={COUNTRY}>
                {() => <input />}
              </FieldController>
              <FieldController name={CITY}>{() => <input />}</FieldController>
              <FieldArray name={TAGS}>
                {names => (
                  <>
                    {names.map(name => (
                      <FieldController key={name} name={name}>
                        {() => <input />}
                      </FieldController>
                    ))}
                  </>
                )}
              </FieldArray>
            </>
          );
        }}
      </Forma.Provider>
    );

    return {
      getNotified: () => notified,
      getValues: () => values,
      run: step =>
        act(async () => {
          step(actions);
        })
    };
  };

  it("should notify about a nested field", async () => {
    const { getNotified, run } = setUp();
    await run(actions => actions.setValue(CITY, "Wellington"));
    expect(getNotified()).toEqual([[CITY, "Wellington"]]);
  });

  it("should notify about a list item and its list", async () => {
    const { getNotified, run } = setUp();
    await run(actions => actions.setValue(FIRST_TAG, "c"));
    expect(getNotified()).toEqual([
      [FIRST_TAG, "c"],
      [TAGS, ["c", "b"]]
    ]);
  });

  it("should let notify change another nested field", async () => {
    const { getValues, run } = setUp(({ field, actions }) => {
      if (field === COUNTRY) actions.setValue(CITY, "");
    });
    await run(actions => actions.setValue(COUNTRY, "Australia"));
    expect(getValues()).toEqual({
      ...INITIAL_VALUES,
      address: { country: "Australia", city: "" }
    });
  });

  it("should not notify when a nested value stays the same", async () => {
    const { getNotified, run } = setUp();
    await run(actions => actions.setValue(CITY, INITIAL_VALUES.address.city));
    expect(getNotified()).toEqual([]);
  });
});
