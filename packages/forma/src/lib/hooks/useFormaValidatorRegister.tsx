import { useEffect } from "react";

import { FormaState, ProviderProps } from "../forma-api.types";
import { useFormaContext } from "./useFormaContext";

const PRODUCTION = "production";
const ONE_VALIDATOR_WARNING =
  "[forma] Use only one validator in a form: either the `validate` prop of Forma.Provider or one FormaValidator, not both. Each one sets the errors of all fields, so they overwrite each other.";

// Used by FormaValidator to register itself in the form state
export const useFormaValidatorRegister = <
  FormValues extends object = object,
  TError extends Error = Error
>(
  validate: ProviderProps<FormValues, TError>["validate"]
): void => {
  const {
    actions: { registerValidator, unRegisterValidator }
  } = useFormaContext<FormValues>();
  const hasValidate = !!validate;

  useEffect(() => {
    if (!hasValidate) return undefined;
    registerValidator();
    return () => {
      unRegisterValidator();
    };
  }, [hasValidate]);
};

// Used by Forma.Provider to warn if the form has more than one validator
export const useFormaValidatorWarning = <
  FormValues extends object = object,
  TError extends Error = Error
>(
  { inlineValidators = 0 }: FormaState<FormValues, TError>,
  validate: ProviderProps<FormValues, TError>["validate"]
): void => {
  const hasManyValidators = inlineValidators > (validate ? 0 : 1);

  useEffect(() => {
    if (hasManyValidators && process.env.NODE_ENV !== PRODUCTION) {
      console.warn(ONE_VALIDATOR_WARNING);
    }
  }, [hasManyValidators]);
};
