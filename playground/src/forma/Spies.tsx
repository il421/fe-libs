import { FieldSpy, FormaSpy } from "@fe-libs/forma";
import { type JSX, useRef } from "react";
import { type Log, toText } from "./log";
import type { Settings } from "./settings";
import type { FormValues } from "./values";

const toSubscriptions = (keys: string[]): Record<string, boolean> =>
  Object.fromEntries(keys.map(key => [key, true]));

const Result = ({
  title,
  renders,
  shown
}: {
  title: string;
  renders: number;
  shown: Record<string, unknown>;
}): JSX.Element => (
  <div className="spy">
    <strong>{title}</strong>, renders: {renders}
    <pre>
      {Object.entries(shown)
        .map(([key, value]) => `${key}: ${toText(value)}`)
        .join("\n")}
    </pre>
  </div>
);

const toShown = (value: unknown): unknown =>
  value instanceof Error ? value.message : value;

const FormSpyView = ({
  keys,
  log
}: {
  keys: string[];
  log: Log;
}): JSX.Element => {
  const renders = useRef(0);
  const subscriptions = toSubscriptions(keys);
  const pick = (state: object): Record<string, unknown> =>
    Object.fromEntries(
      keys.map(key => [key, toShown(state[key as keyof typeof state])])
    );

  return (
    <>
      <FormaSpy<FormValues> subscriptions={subscriptions}>
        {state => {
          renders.current += 1;
          return (
            <Result
              title="FormaSpy"
              renders={renders.current}
              shown={pick(state)}
            />
          );
        }}
      </FormaSpy>
      <FormaSpy<FormValues>
        subscriptions={subscriptions}
        onChange={state => log.add("FormaSpy onChange", pick(state))}
      />
    </>
  );
};

const FieldSpyView = ({
  name,
  keys,
  log
}: {
  name: string;
  keys: string[];
  log: Log;
}): JSX.Element => {
  const renders = useRef(0);

  return (
    <>
      <FieldSpy name={name} subscriptions={toSubscriptions(keys)}>
        {(value, meta) => {
          renders.current += 1;
          return (
            <Result
              title={`FieldSpy of ${name}`}
              renders={renders.current}
              shown={{
                value,
                ...Object.fromEntries(
                  keys.map(key => [key, meta?.[key as keyof typeof meta]])
                )
              }}
            />
          );
        }}
      </FieldSpy>
      <FieldSpy
        name={name}
        onChange={value => log.add(`FieldSpy onChange ${name}`, value)}
      />
    </>
  );
};

// A new key for new subscriptions, because a spy keeps the ones it started with
export const Spies = ({
  settings: { formSpy, fieldSpy, fieldSpyName },
  log
}: {
  settings: Settings;
  log: Log;
}): JSX.Element => (
  <section aria-label="Spies">
    <h2>Spies</h2>
    <div className="spies">
      <FormSpyView key={`form-${formSpy}`} keys={formSpy} log={log} />
      <FieldSpyView
        key={`${fieldSpyName}-${fieldSpy}`}
        name={fieldSpyName}
        keys={fieldSpy}
        log={log}
      />
    </div>
  </section>
);
