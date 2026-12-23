import { act, render } from "@testing-library/react";

import { FieldController } from "../../components";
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
});
