import { act, render, screen } from "@testing-library/react";

import { Forma } from "../../Forma";
import { UseFormaMethods } from "../../forma-api.types";
import { FormaSpy } from "../FormaSpy";

describe("FormaSpy", () => {
  const NAME = "name";
  const CITY = "city";
  const NEW_NAME = "Bob";
  const INITIAL_VALUES = { [NAME]: "Ann", [CITY]: "Auckland" };

  const setUp = (
    renderSpy: () => React.ReactNode
  ): { run: (step: (actions: UseFormaMethods) => void) => void } => {
    let actions: UseFormaMethods;
    render(
      <Forma.Provider<object>
        initialValues={INITIAL_VALUES}
        onSubmit={async () => undefined}
      >
        {(_state, _actions) => {
          actions = _actions;
          return renderSpy();
        }}
      </Forma.Provider>
    );
    return {
      run: step =>
        act(() => {
          step(actions);
        })
    };
  };

  it("should render its content again only when the subscribed state changes", () => {
    const content = vi.fn(({ invalid }) => (invalid ? "Has errors" : "Valid"));
    const { run } = setUp(() => (
      <FormaSpy subscriptions={{ invalid: true }}>
        {state => content(state)}
      </FormaSpy>
    ));
    expect(screen.getByText("Valid")).toBeDefined();
    content.mockClear();

    run(actions => actions.setValue(NAME, NEW_NAME));
    expect(content).not.toHaveBeenCalled();

    run(actions => actions.setError(NAME, "Taken"));
    expect(content).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Has errors")).toBeDefined();
  });

  it("should subscribe to the whole form state by default", () => {
    const { run } = setUp(() => (
      <FormaSpy<typeof INITIAL_VALUES>>
        {({ values, invalid }) => `${values[NAME]} ${invalid}`}
      </FormaSpy>
    ));
    run(actions => actions.setValue(NAME, NEW_NAME));
    expect(screen.getByText(`${NEW_NAME} false`)).toBeDefined();

    run(actions => actions.setError(NAME, "Taken"));
    expect(screen.getByText(`${NEW_NAME} true`)).toBeDefined();
  });

  it("should pass actions to its content", () => {
    setUp(() => (
      <FormaSpy<typeof INITIAL_VALUES> subscriptions={{ values: true }}>
        {({ values }, actions) => (
          <button onClick={() => actions.setValue(NAME, NEW_NAME)}>
            {values[NAME]}
          </button>
        )}
      </FormaSpy>
    ));
    act(() => screen.getByRole("button").click());
    expect(screen.getByRole("button").textContent).toBe(NEW_NAME);
  });

  it("should call onChange only when the subscribed state changes", () => {
    const onChange = vi.fn();
    const { run } = setUp(() => (
      <FormaSpy subscriptions={{ values: true }} onChange={onChange} />
    ));
    expect(onChange).not.toHaveBeenCalled();

    run(actions => actions.focus(NAME));
    run(actions => actions.setError(NAME, "Taken"));
    expect(onChange).not.toHaveBeenCalled();

    run(actions => actions.setValue(NAME, NEW_NAME));
    expect(onChange).toHaveBeenCalledTimes(1);
    const [state, actions] = onChange.mock.calls[0];
    expect(state.values).toEqual({ ...INITIAL_VALUES, [NAME]: NEW_NAME });
    expect(actions.setValue).toBeDefined();
  });
});
