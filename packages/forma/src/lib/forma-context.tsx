import { createContext, Reducer, useMemo, useReducer } from "react";

import {
  defaultState,
  FormaContext,
  FormaMethods,
  FormaMethodsToPass,
  FormaState,
  ProviderProps,
  UseFormaMethods
} from "./forma-api.types";
import { useFormaSubmit } from "./hooks/useFormaSubmit";
import { useFormaValidate } from "./hooks/useFormaValidate";
import { useFormaValidatorWarning } from "./hooks/useFormaValidatorRegister";
import { useFormaValuesWarning } from "./hooks/useFormaValuesWarning";
import { FormActions } from "./reducers";

/**
 * createContext extends React.createContext. It binds reducer, action and default store value
 * and return actions and store objects in context.
 * @param reducer
 * @param methods
 */
export const createFormaContext = (
  reducer: <FormValues extends object = object, TError extends Error = Error>(
    isEqual?: <Value>(prevValue: Value, value: Value) => boolean
  ) => (
    state: FormaState<FormValues, TError>,
    actions: FormActions<TError>
  ) => FormaState<FormValues, TError>,
  methods: FormaMethodsToPass
) => {
  const Context = createContext<FormaContext | undefined>(undefined);

  const Provider = <
    FormValues extends object = object,
    TError extends Error = Error
  >({
    children,
    initialValues,
    notify,
    validate,
    onSubmit,
    isEqual,
    disabled,
    readonly
  }: ProviderProps<FormValues, TError>) => {
    const values: FormValues = initialValues ?? ({} as FormValues);

    const [formState, dispatch] = useReducer<
      Reducer<FormaState<FormValues, TError>, FormActions<TError>>
    >(reducer(isEqual), {
      ...defaultState,
      values,
      initialValues: values
    });

    const state = useMemo<FormaState<FormValues, TError>>(
      () => ({ ...formState, disabled, readonly }),
      [formState, disabled, readonly]
    );

    const actions = useMemo<Partial<FormaMethods<FormValues>>>(
      () => ({
        notify,
        setValue: methods.setValue(dispatch),
        setValues: methods.setValues(dispatch),
        reset: methods.reset(dispatch),
        focus: methods.focus(dispatch),
        blur: methods.blur(dispatch),
        registerField: methods.registerField(dispatch),
        unRegisterField: methods.unRegisterField(dispatch),
        registerValidator: methods.registerValidator(dispatch),
        unRegisterValidator: methods.unRegisterValidator(dispatch),
        submit: methods.submit(dispatch),
        arrayMutators: methods.arrayMutators(dispatch),
        ...(methods.setError ? { setError: methods.setError(dispatch) } : {})
      }),
      [state]
    );

    useFormaSubmit<FormValues, TError>(state, dispatch, onSubmit);
    useFormaValidate<FormValues, TError>(state, dispatch, validate);
    useFormaValidatorWarning<FormValues, TError>(state, validate);
    useFormaValuesWarning(state.values);

    return (
      <Context.Provider
        value={{
          state,
          actions: actions as unknown as UseFormaMethods
        }}
      >
        {typeof children === "function"
          ? children(state, actions as FormaMethods<FormValues>)
          : children}
      </Context.Provider>
    );
  };

  return { Provider, Context };
};
