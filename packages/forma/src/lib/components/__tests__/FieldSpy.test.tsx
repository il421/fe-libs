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
});
