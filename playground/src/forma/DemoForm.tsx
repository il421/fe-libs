import {
  Forma,
  FormaValidator,
  type NotifyArgs,
  type ProviderProps
} from "@fe-libs/forma";
import { type FormEvent, type JSX, useRef } from "react";
import { ActionRunner } from "./ActionRunner";
import { Fields } from "./Fields";
import { Stopped, useRenderLimit } from "./guards";
import type { Log } from "./log";
import {
  IS_EQUAL,
  NOTIFY,
  type Settings,
  START,
  SUBMIT,
  VALIDATOR
} from "./settings";
import { Spies } from "./Spies";
import { FlagsView, LogView, StateView } from "./StateView";
import { EMPTY, FILLED, type FormValues, NAME, validate } from "./values";

type Props = ProviderProps<FormValues>;

const SLOW_SUBMIT = 2000;

const isStrictEqual: Props["isEqual"] = (previous, value) => previous === value;

const Validators = ({
  type
}: {
  type: Settings["validator"];
}): JSX.Element | null => {
  if (type === VALIDATOR.stable) return <FormaValidator validate={validate} />;
  if (type === VALIDATOR.inline || type === VALIDATOR.both) {
    return <FormaValidator<FormValues> validate={values => validate(values)} />;
  }
  if (type === VALIDATOR.disagree) {
    return (
      <>
        <FormaValidator<FormValues>
          validate={() => ({ [NAME.name]: "From the first validator" })}
        />
        <FormaValidator<FormValues> validate={() => ({})} />
      </>
    );
  }
  return null;
};

export const DemoForm = ({
  settings,
  log
}: {
  settings: Settings;
  log: Log;
}): JSX.Element => {
  const { validator, notify, submit, isEqual, start } = settings;
  const { isOver, restart } = useRenderLimit();
  const submits = useRef(0);

  const onSubmit: Props["onSubmit"] = values => {
    submits.current += 1;
    const error = new Error(`Server error ${submits.current}`);
    log.add("onSubmit", values);
    if (submit === SUBMIT.throws) throw error;

    return new Promise((resolve, reject) => {
      setTimeout(
        () => (submit === SUBMIT.rejects ? reject(error) : resolve()),
        settings.slowSubmit ? SLOW_SUBMIT : 0
      );
    });
  };

  const onNotify = ({
    field,
    value,
    actions
  }: NotifyArgs<FormValues>): void => {
    log.add(`notify ${field}`, value);
    if (notify === NOTIFY.clear && field === NAME.country) {
      actions.setValue(NAME.city, "");
    }
  };

  const hasProviderValidate =
    validator === VALIDATOR.prop || validator === VALIDATOR.both;

  return (
    <div
      className="demo"
      onClickCapture={restart}
      onInputCapture={restart}
      onFocusCapture={restart}
    >
      <Forma.Provider<FormValues>
        initialValues={start === START.filled ? FILLED : EMPTY}
        validate={hasProviderValidate ? validate : undefined}
        notify={notify === NOTIFY.off ? undefined : onNotify}
        isEqual={isEqual === IS_EQUAL.strict ? isStrictEqual : undefined}
        disabled={settings.disabled}
        readonly={settings.readonly}
        onSubmit={onSubmit}
      >
        {(state, actions) => {
          if (isOver()) return <Stopped />;
          return (
            <>
              <FlagsView />
              <div className="demo-main">
                <form
                  aria-label="Demo form"
                  onSubmit={(event: FormEvent) => {
                    event.preventDefault();
                    actions.submit();
                  }}
                >
                  <Validators type={validator} />
                  <Fields {...settings} />
                  <div className="toolbar">
                    <button className="primary" disabled={state.isSubmitting}>
                      {state.isSubmitting ? "Submitting" : "Submit"}
                    </button>
                    <button type="button" onClick={() => actions.reset()}>
                      Reset
                    </button>
                  </div>
                </form>
                <ActionRunner log={log} />
                <Spies settings={settings} log={log} />
              </div>
              <div className="demo-state">
                <StateView />
                <LogView log={log} />
              </div>
            </>
          );
        }}
      </Forma.Provider>
    </div>
  );
};
