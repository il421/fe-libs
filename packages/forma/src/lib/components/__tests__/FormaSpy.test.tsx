import { act, render, screen } from "@testing-library/react";

import { Forma } from "../../Forma";
import { UseFormaMethods } from "../../forma-api.types";
import { FormaSpy } from "../FormaSpy";

describe("FormaSpy with submitError", () => {
  const TEST_ID = "error";
  const FIRST_ERROR = new Error("First");
  const SECOND_ERROR = new Error("Second");

  const setUp = (): {
    onChange: ReturnType<typeof vi.fn>;
    getMessage: () => string | null;
    run: (action: (actions: UseFormaMethods) => void) => Promise<void>;
  } => {
    const onChange = vi.fn();
    const onSubmit = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(FIRST_ERROR)
      .mockRejectedValueOnce(SECOND_ERROR);
    let actions: UseFormaMethods;

    render(
      <Forma.Provider onSubmit={onSubmit}>
        {(_state, _actions) => {
          actions = _actions;
          return (
            <FormaSpy
              subscriptions={{ submitError: true }}
              onChange={({ submitError }) => onChange(submitError)}
            >
              {({ submitError }) => (
                <span data-testid={TEST_ID}>{submitError?.message}</span>
              )}
            </FormaSpy>
          );
        }}
      </Forma.Provider>
    );

    return {
      onChange,
      getMessage: () => screen.getByTestId(TEST_ID).textContent,
      run: action =>
        act(async () => {
          action(actions);
        })
    };
  };

  it("should show the new error and call onChange when one error replaces another", async () => {
    const { onChange, getMessage, run } = setUp();

    await run(actions => actions.submit());
    expect(getMessage()).toBe(FIRST_ERROR.message);

    await run(actions => actions.submit());
    expect(getMessage()).toBe(SECOND_ERROR.message);
    expect(onChange.mock.calls).toEqual([[FIRST_ERROR], [SECOND_ERROR]]);
  });

  it("should not call onChange again when only the values change", async () => {
    const { onChange, run } = setUp();
    await run(actions => actions.submit());
    await run(actions => actions.setValue("name", "a"));
    await run(actions => actions.setValues({ name: "b" }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
