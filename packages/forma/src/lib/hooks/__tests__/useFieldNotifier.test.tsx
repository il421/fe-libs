import { act, render } from "@testing-library/react";

import { FieldArray, FieldController } from "../../components";
import { Forma } from "../../Forma";
import { NotifyArgs, UseFormaMethods } from "../../forma-api.types";

describe("useFieldNotifier", () => {
  type FormValues = { country: string; city: string };

  const NEW_COUNTRY = "au";

  it("should pass the current state and actions to notify", () => {
    const notify = vi.fn(
      ({ field, actions }: NotifyArgs<FormValues>) =>
        field === "country" && actions.setValue("city", "")
    );
    let actions: UseFormaMethods<FormValues>;
    render(
      <Forma.Provider<FormValues>
        initialValues={{ country: "nz", city: "Auckland" }}
        notify={notify}
        onSubmit={async () => undefined}
      >
        {(_state, _actions) => {
          actions = _actions;
          return (
            <>
              <FieldController name="country">
                {() => <input />}
              </FieldController>
              <FieldController name="city">{() => <input />}</FieldController>
            </>
          );
        }}
      </Forma.Provider>
    );
    expect(notify).not.toHaveBeenCalled();

    act(() => {
      actions.setValue("country", NEW_COUNTRY);
    });

    const [country, city] = notify.mock.calls.map(([args]) => args);
    expect(notify).toHaveBeenCalledTimes(2);
    expect(country).toMatchObject({ field: "country", value: NEW_COUNTRY });
    expect(country.getState().values).toEqual({
      country: NEW_COUNTRY,
      city: "Auckland"
    });
    expect(city).toMatchObject({ field: "city", value: "" });
    expect(city.getState().values).toEqual({ country: NEW_COUNTRY, city: "" });
  });

  describe("nested fields and lists", () => {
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
});
