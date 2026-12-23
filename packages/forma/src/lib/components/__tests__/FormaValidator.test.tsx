import { act, render } from "@testing-library/react";

import { Forma } from "../../Forma";
import {
  FormaState,
  ProviderProps,
  UseFormaMethods
} from "../../forma-api.types";
import { FieldController } from "../FieldController";
import { FormaValidator } from "../FormaValidator";

describe("FormaValidator", () => {
  type FormValues = { email: string };

  const EMAIL = "email";
  const REQUIRED = "Required";
  const validate = ({ email }: FormValues): object => ({
    email: email ? undefined : REQUIRED
  });

  const setUp = (
    validate?: ProviderProps<FormValues>["validate"],
    getValidate = (): typeof validate => validate
  ): {
    getState: () => FormaState<FormValues>;
    run: (step: (actions: UseFormaMethods<FormValues>) => void) => void;
    onSubmit: () => Promise<void>;
  } => {
    const onSubmit = vi.fn(async () => undefined);
    let state: FormaState<FormValues>;
    let actions: UseFormaMethods<FormValues>;
    render(
      <Forma.Provider<FormValues>
        initialValues={{ [EMAIL]: "" }}
        onSubmit={onSubmit}
      >
        {(_state, _actions) => {
          state = _state;
          actions = _actions;
          return (
            <>
              <FormaValidator<FormValues> validate={getValidate()} />
              <FieldController name={EMAIL}>{() => <input />}</FieldController>
            </>
          );
        }}
      </Forma.Provider>
    );
    return {
      getState: () => state,
      run: step =>
        act(() => {
          step(actions);
        }),
      onSubmit
    };
  };

  it("should set and clear the errors, and stop an invalid submit", () => {
    const { getState, run, onSubmit } = setUp(validate);
    expect(getState().fields[EMAIL].error).toBe(REQUIRED);
    run(actions => actions.submit());
    expect(onSubmit).not.toHaveBeenCalled();

    run(actions => actions.setValue(EMAIL, "ann"));
    expect(getState().fields[EMAIL].error).toBeUndefined();
    expect(getState().invalid).toBe(false);
  });

  it("should do nothing without validate", () => {
    const { getState } = setUp();
    expect(getState().fields[EMAIL].error).toBeUndefined();
    expect(getState().invalid).toBe(false);
  });

  it("should stop rendering when validate is an inline function", () => {
    const MAX_CALLS = 50;
    const countedValidate = vi.fn((values: FormValues): object => {
      if (countedValidate.mock.calls.length > MAX_CALLS) {
        throw new Error("The form renders forever");
      }
      return validate(values);
    });
    const { getState, run } = setUp(
      undefined,
      () => values => countedValidate(values)
    );
    expect(getState().fields[EMAIL].error).toBe(REQUIRED);

    run(actions => actions.setValue(EMAIL, "ann"));
    expect(getState().fields[EMAIL].error).toBeUndefined();
  });
});
