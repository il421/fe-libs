import { act, render, screen } from "@testing-library/react";

import { Forma } from "../../Forma";
import { UseFormaMethods } from "../../forma-api.types";
import { FieldController } from "../FieldController";
import { FieldError } from "../FieldError";

interface FormValues {
  name: string;
}

describe("FieldError", () => {
  const NAME = "name";
  const TEST_ID = "error";
  const REQUIRED = "Required";
  const TOO_SHORT = "Too short";
  const TAKEN = "Taken";
  const MIN_LENGTH = 3;
  const SHORT_NAME = "a";
  const VALID_NAME = "abc";

  const validate = ({ name }: FormValues): object => {
    if (!name) return { name: REQUIRED };
    return { name: name.length < MIN_LENGTH ? TOO_SHORT : undefined };
  };

  const setUp = (
    props: { validateOnInitialize?: boolean; hideError?: boolean } = {}
  ): {
    getError: () => string | null | undefined;
    run: (action: (actions: UseFormaMethods<FormValues>) => void) => void;
  } => {
    let actions: UseFormaMethods<FormValues>;

    render(
      <Forma.Provider<FormValues>
        initialValues={{ name: "" }}
        validate={validate}
        onSubmit={async () => undefined}
      >
        {(_state, _actions) => {
          actions = _actions;
          return (
            <>
              <FieldController name={NAME}>{() => <input />}</FieldController>
              <FieldError name={NAME} validateOnInitialize={false} {...props}>
                {error => <span data-testid={TEST_ID}>{error}</span>}
              </FieldError>
            </>
          );
        }}
      </Forma.Provider>
    );

    return {
      getError: () => screen.queryByTestId(TEST_ID)?.textContent,
      run: action =>
        act(() => {
          action(actions);
        })
    };
  };

  it("should show the current error after submit and on every change", () => {
    const { getError, run } = setUp();
    expect(getError()).toBe("");

    run(actions => actions.submit());
    expect(getError()).toBe(REQUIRED);

    run(actions => actions.setValue(NAME, SHORT_NAME));
    expect(getError()).toBe(TOO_SHORT);

    run(actions => actions.setValue(NAME, VALID_NAME));
    expect(getError()).toBe("");
  });

  it("should show the error only after the field has been modified and blurred", () => {
    const { getError, run } = setUp();

    run(actions => actions.focus(NAME));
    run(actions => actions.setValue(NAME, SHORT_NAME));
    expect(getError()).toBe("");

    run(actions => actions.blur(NAME));
    expect(getError()).toBe(TOO_SHORT);
  });

  it("should not show the error if the field has been left without changes", () => {
    const { getError, run } = setUp();
    run(actions => actions.focus(NAME));
    run(actions => actions.blur(NAME));
    expect(getError()).toBe("");
  });

  it("should show the error immediately if validateOnInitialize is set", () => {
    const { getError } = setUp({ validateOnInitialize: true });
    expect(getError()).toBe(REQUIRED);
  });

  it("should show an error set by setError", () => {
    const { getError, run } = setUp({ validateOnInitialize: true });
    run(actions => actions.setValue(NAME, VALID_NAME));
    run(actions => actions.setError(NAME, TAKEN));
    expect(getError()).toBe(TAKEN);
  });

  it("should render nothing if hideError is set", () => {
    const { getError } = setUp({ validateOnInitialize: true, hideError: true });
    expect(getError()).toBeUndefined();
  });
});
