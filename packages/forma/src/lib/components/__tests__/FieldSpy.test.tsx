import { act, render, screen } from "@testing-library/react";

import { Forma } from "../../Forma";
import { UseFormaMethods } from "../../forma-api.types";
import { FieldSpy } from "../FieldSpy";

describe("FieldSpy", () => {
  it("should show the new error when one error replaces another", () => {
    const NAME = "name";
    const TEST_ID = "error";
    const ERRORS = ["Required", "Too short", undefined, "Taken"];
    let actions: UseFormaMethods;

    render(
      <Forma.Provider onSubmit={async () => undefined}>
        {(_state, _actions) => {
          actions = _actions;
          return (
            <FieldSpy name={NAME} subscriptions={{ error: true }}>
              {(_value, meta) => (
                <span data-testid={TEST_ID}>{meta?.error}</span>
              )}
            </FieldSpy>
          );
        }}
      </Forma.Provider>
    );

    ERRORS.forEach(error => {
      act(() => {
        actions.setError(NAME, error);
      });
      expect(screen.getByTestId(TEST_ID).textContent).toBe(error ?? "");
    });
  });

  it("should not render its content when another field changes", () => {
    const content = vi.fn(() => null);
    let actions: UseFormaMethods;

    render(
      <Forma.Provider onSubmit={async () => undefined}>
        {(_state, _actions) => {
          actions = _actions;
          return (
            <FieldSpy name="name" subscriptions={{ error: true }}>
              {() => content()}
            </FieldSpy>
          );
        }}
      </Forma.Provider>
    );
    content.mockClear();

    act(() => {
      actions.setValue("city", "Auckland");
    });
    expect(content).not.toHaveBeenCalled();
  });

  describe("onChange", () => {
    const NAME = "name";
    const INITIAL_NAME = "Ann";
    const NEW_NAME = "Bob";

    const setUp = (
      props: Pick<React.ComponentProps<typeof FieldSpy>, "equal"> = {}
    ): {
      onChange: ReturnType<typeof vi.fn>;
      container: HTMLElement;
      run: (step: (actions: UseFormaMethods) => void) => void;
    } => {
      const onChange = vi.fn();
      let actions: UseFormaMethods;
      const { container } = render(
        <Forma.Provider<object>
          initialValues={{ [NAME]: INITIAL_NAME }}
          onSubmit={async () => undefined}
        >
          {(_state, _actions) => {
            actions = _actions;
            return <FieldSpy name={NAME} onChange={onChange} {...props} />;
          }}
        </Forma.Provider>
      );
      return {
        onChange,
        container,
        run: step =>
          act(() => {
            step(actions);
          })
      };
    };

    it("should be called only when the value of the field changes", () => {
      const { onChange, container, run } = setUp();
      run(actions => actions.setValue("city", "Auckland"));
      run(actions => actions.focus(NAME));
      run(actions => actions.setValue(NAME, INITIAL_NAME));
      expect(onChange).not.toHaveBeenCalled();

      run(actions => actions.setValue(NAME, NEW_NAME));
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(
        NEW_NAME,
        expect.objectContaining({ dirty: true, modified: true })
      );
      expect(container.innerHTML).toBe("");
    });

    it("should use equal to decide if the value has changed", () => {
      const equal = vi.fn(
        (newValue?: unknown, oldValue?: unknown) =>
          String(newValue).toLowerCase() === String(oldValue).toLowerCase()
      );
      const { onChange, run } = setUp({ equal });
      run(actions => actions.setValue(NAME, INITIAL_NAME.toUpperCase()));
      expect(equal).toHaveBeenLastCalledWith(
        INITIAL_NAME.toUpperCase(),
        INITIAL_NAME
      );
      expect(onChange).not.toHaveBeenCalled();

      run(actions => actions.setValue(NAME, NEW_NAME));
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });
});
