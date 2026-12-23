import { type FormaState, useFormaContext } from "@fe-libs/forma";
import type { JSX } from "react";
import { type Log, toText, useLog } from "./log";
import type { FormValues } from "./values";

const FLAGS = [
  "dirty",
  "invalid",
  "isSubmitting",
  "submitSucceeded",
  "submitFailed",
  "triedToSubmit",
  "disabled",
  "readonly"
] as const;

const FIELD_FLAGS = [
  "registered",
  "dirty",
  "modified",
  "touched",
  "active"
] as const;

const YES = "✓";
const SPACES = 2;

const toJson = (state: FormaState<FormValues>): string =>
  JSON.stringify(
    { ...state, submitError: state.submitError?.message },
    null,
    SPACES
  );

// Stays visible while you scroll
export const FlagsView = (): JSX.Element => {
  const { state } = useFormaContext<FormValues>();
  const { submitError, inlineValidators } = state;

  return (
    <ul className="flags" aria-label="Form state">
      {FLAGS.map(flag => (
        <li key={flag} className={state[flag] ? "on" : undefined}>
          {flag}: {String(!!state[flag])}
        </li>
      ))}
      <li>submitError: {submitError?.message ?? "none"}</li>
      <li>inlineValidators: {inlineValidators ?? 0}</li>
    </ul>
  );
};

export const StateView = (): JSX.Element => {
  const { state } = useFormaContext<FormValues>();
  const { fields, values } = state;

  return (
    <section aria-label="Fields and values">
      <h2>Fields</h2>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>name</th>
              <th>error</th>
              {FIELD_FLAGS.map(flag => (
                <th key={flag}>{flag}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(fields).map(([name, field]) => (
              <tr
                key={name}
                className={field.registered ? undefined : "removed"}
              >
                <td>{name}</td>
                <td className="problem">{field.error}</td>
                {FIELD_FLAGS.map(flag => (
                  <td key={flag}>{field[flag] ? YES : ""}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>Values</h2>
      <pre>{JSON.stringify(values, null, SPACES)}</pre>

      <details>
        <summary>Full state as JSON</summary>
        <pre>{toJson(state)}</pre>
      </details>
    </section>
  );
};

export const LogView = ({ log }: { log: Log }): JSX.Element => {
  const entries = useLog(log);
  return (
    <section aria-label="Log">
      <h2>
        Log, newest first{" "}
        <button type="button" className="quiet" onClick={log.clear}>
          Clear
        </button>
      </h2>
      <ol className="log">
        {entries.map(({ id, event, detail }) => (
          <li key={id}>
            {id}. <strong>{event}</strong> {toText(detail)}
          </li>
        ))}
      </ol>
      {!entries.length && (
        <p className="none">
          Calls of notify, onSubmit, the spies and the actions appear here.
        </p>
      )}
    </section>
  );
};
