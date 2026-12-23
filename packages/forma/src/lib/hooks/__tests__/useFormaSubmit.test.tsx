import { act, render } from "@testing-library/react";

import { Forma } from "../../Forma";
import { FormaState, UseFormaMethods } from "../../forma-api.types";

describe("useFormaSubmit with an error thrown before onSubmit returns a promise", () => {
  const ERROR = new Error("You are not signed in");

  const throwError = (): Promise<void> => {
    throw ERROR;
  };

  const setUp = (
    onSubmit: () => Promise<void>
  ): { getState: () => FormaState<object>; submit: () => Promise<void> } => {
    let state: FormaState<object>;
    let actions: UseFormaMethods;

    render(
      <Forma.Provider onSubmit={onSubmit}>
        {(_state, _actions) => {
          state = _state;
          actions = _actions;
          return null;
        }}
      </Forma.Provider>
    );

    return {
      getState: () => state,
      submit: () =>
        act(async () => {
          actions.submit();
        })
    };
  };

  it("should set submitFailed and submitError", async () => {
    const { getState, submit } = setUp(throwError);
    await submit();

    expect(getState()).toMatchObject({
      isSubmitting: false,
      submitFailed: true,
      submitSucceeded: false,
      submitError: ERROR
    });
  });

  it("should submit again after the error", async () => {
    const onSubmit = vi
      .fn<() => Promise<void>>()
      .mockImplementationOnce(throwError)
      .mockResolvedValueOnce(undefined);
    const { getState, submit } = setUp(onSubmit);
    await submit();
    await submit();

    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(getState()).toMatchObject({
      isSubmitting: false,
      submitFailed: false,
      submitSucceeded: true
    });
  });
});
