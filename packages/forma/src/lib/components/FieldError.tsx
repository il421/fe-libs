import { FieldItemBaseState } from "../forma-api.types";
import { getFieldErrorMessage } from "../forma-api.utils";
import { useFormaSubscription } from "../hooks";
import { FieldSpy } from "./FieldSpy";
import * as React from "react";

interface FieldErrorProps {
  validateOnInitialize: boolean;
  name: string;
  children: (error: string | undefined) => React.ReactNode;
  hideError?: boolean;
}

interface FieldErrorMessageProps extends Pick<
  FieldErrorProps,
  "validateOnInitialize" | "children"
> {
  meta?: FieldItemBaseState;
}

// Everything that decides if the error is shown, see getFieldErrorMessage
const subscriptions = { error: true, active: true, modified: true };

// Subscribes to triedToSubmit inside FieldSpy, because FieldSpy follows only the field
const FieldErrorMessage = (
  props: FieldErrorMessageProps
): React.ReactElement => {
  const { meta, validateOnInitialize, children } = props;
  const {
    state: { triedToSubmit }
  } = useFormaSubscription({ subscriptions: { triedToSubmit: true } });

  const error = meta
    ? getFieldErrorMessage(meta, { triedToSubmit, validateOnInitialize })
    : undefined;

  return <>{children(error)}</>;
};

/**
 * @component FieldError
 * @description
 * A render-prop React component that observes a specific form field and provides its
 * validation error (if any) to its child function. It integrates with the form state
 * to control when errors are displayed — for example, only after submission or during
 * initialization.
 *
 * @template Value
 *
 * @param {Object} props - Component properties.
 * @param {string} props.name - The name of the form field to observe.
 * @param {boolean} props.validateOnInitialize - Whether to validate the field on form initialization.
 * @param {(error: string | undefined) => React.ReactNode} props.children - A render function that
 * receives the current error (if any) and returns JSX to display it.
 * @param {boolean} [props.hideError] - If true, skips rendering and subscriptions entirely.
 *
 * @returns {React.ReactElement | null} The rendered error element or null if `hideError` is true.
 *
 * @example
 * <FieldError name="email" validateOnInitialize>
 *   {error => error && <span className="text-red-500">{error}</span>}
 * </FieldError>
 */

export const FieldError = <Value = unknown,>(
  props: FieldErrorProps
): React.ReactElement | null => {
  const { name, children, validateOnInitialize, hideError } = props;

  if (hideError) return null;
  return (
    <FieldSpy<Value> name={name} subscriptions={subscriptions}>
      {(_value, meta) => (
        <FieldErrorMessage
          meta={meta}
          validateOnInitialize={validateOnInitialize}
        >
          {children}
        </FieldErrorMessage>
      )}
    </FieldSpy>
  );
};
