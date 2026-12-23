import { Dispatch, useEffect } from "react";

import { reset, setValue } from "../actions";
import { FormaState, ProviderProps } from "../forma-api.types";
import { BaseActions, FormActions } from "../reducers";

export const useFormaSubmit = <
  FormValues extends object = object,
  TError extends Error = Error
>(
  state: FormaState<FormValues, TError>,
  dispatch: Dispatch<FormActions<TError>>,
  onSubmit: ProviderProps<FormValues, TError>["onSubmit"]
) => {
  useEffect(() => {
    if (state.triedToSubmit && state.isSubmitting) {
      if (state.invalid) {
        return dispatch({ type: BaseActions.set_submitting, payload: false });
      }

      // async, so an error thrown before onSubmit returns a promise is caught too
      const callOnSubmit = async (): Promise<void> =>
        onSubmit(state.values, {
          reset: reset<FormValues>(dispatch),
          setValue: setValue(dispatch)
        });

      callOnSubmit()
        .then(() => {
          dispatch({ type: BaseActions.set_submit_succeeded, payload: true });
        })
        .catch((e: TError) => {
          dispatch({
            type: BaseActions.set_submit_failed,
            payload: e
          });
        });
    }
  }, [state.triedToSubmit, state.isSubmitting]);
};
