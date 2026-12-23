import type { JSX } from "react";
import {
  type ChangeSettings,
  IS_EQUAL,
  NOTIFY,
  type Settings,
  START,
  SUBMIT,
  VALIDATOR
} from "./settings";
import { NAME } from "./values";

const VALIDATOR_LABELS = {
  [VALIDATOR.none]: "None",
  [VALIDATOR.prop]: "validate on Forma.Provider",
  [VALIDATOR.inline]: "FormaValidator, inline",
  [VALIDATOR.stable]: "FormaValidator, not inline",
  [VALIDATOR.both]: "Both (warns)",
  [VALIDATOR.disagree]: "Two that disagree (loops)"
};

const SUBMIT_LABELS = {
  [SUBMIT.succeeds]: "Succeeds",
  [SUBMIT.rejects]: "Rejects with a new error",
  [SUBMIT.throws]: "Throws before a promise"
};

const START_LABELS = {
  [START.filled]: "Valid values",
  [START.empty]: "No values"
};

const NOTIFY_LABELS = {
  [NOTIFY.log]: "Writes to the log",
  [NOTIFY.clear]: "A new country clears the city",
  [NOTIFY.off]: "Not passed"
};

const IS_EQUAL_LABELS = {
  [IS_EQUAL.default]: "Built-in",
  [IS_EQUAL.strict]: "Custom, compares with ==="
};

const FORM_KEYS = [
  "values",
  "dirty",
  "invalid",
  "isSubmitting",
  "submitFailed",
  "submitSucceeded",
  "submitError",
  "triedToSubmit"
];

const FIELD_KEYS = ["error", "dirty", "touched", "modified", "active"];

interface ControlProps {
  settings: Settings;
  change: ChangeSettings;
}

type KeyOf<Value> = {
  [Key in keyof Settings]: Settings[Key] extends Value ? Key : never;
}[keyof Settings];

const Choice = ({
  label,
  setting,
  labels,
  settings,
  change
}: ControlProps & {
  label: string;
  setting: KeyOf<string>;
  labels: Record<string, string>;
}): JSX.Element => (
  <label className="control">
    {label}
    <select
      value={settings[setting]}
      onChange={({ target }) => change({ [setting]: target.value })}
    >
      {Object.entries(labels).map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  </label>
);

const Toggle = ({
  label,
  checked,
  onChange
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}): JSX.Element => (
  <label className="toggle">
    <input
      type="checkbox"
      checked={checked}
      onChange={({ target }) => onChange(target.checked)}
    />
    {label}
  </label>
);

const toggleItem = (list: string[], item: string): string[] =>
  list.includes(item) ? list.filter(other => other !== item) : [...list, item];

const Subscriptions = ({
  setting,
  keys,
  settings,
  change
}: ControlProps & {
  setting: "formSpy" | "fieldSpy";
  keys: string[];
}): JSX.Element => (
  <div className="toggles">
    {keys.map(key => (
      <Toggle
        key={key}
        label={key}
        checked={settings[setting].includes(key)}
        onChange={() =>
          change({ [setting]: toggleItem(settings[setting], key) })
        }
      />
    ))}
  </div>
);

export const Controls = (props: ControlProps): JSX.Element => {
  const { settings, change } = props;
  const names = Object.values(NAME);

  return (
    <div className="controls">
      <fieldset>
        <legend>Validation</legend>
        <Choice
          {...props}
          label="Validator"
          setting="validator"
          labels={VALIDATOR_LABELS}
        />
        <Toggle
          label="Show errors at once (validateOnInitialize)"
          checked={settings.errorsAtOnce}
          onChange={errorsAtOnce => change({ errorsAtOnce })}
        />
      </fieldset>

      <fieldset>
        <legend>Submit</legend>
        <Choice
          {...props}
          label="onSubmit"
          setting="submit"
          labels={SUBMIT_LABELS}
        />
        <Toggle
          label="Takes 2 seconds"
          checked={settings.slowSubmit}
          onChange={slowSubmit => change({ slowSubmit })}
        />
      </fieldset>

      <fieldset>
        <legend>Form</legend>
        <Choice
          {...props}
          label="initialValues (starts again)"
          setting="start"
          labels={START_LABELS}
        />
        <Choice
          {...props}
          label="notify"
          setting="notify"
          labels={NOTIFY_LABELS}
        />
        <Choice
          {...props}
          label="isEqual"
          setting="isEqual"
          labels={IS_EQUAL_LABELS}
        />
        <Toggle
          label="disabled"
          checked={settings.disabled}
          onChange={disabled => change({ disabled })}
        />
        <Toggle
          label="readonly"
          checked={settings.readonly}
          onChange={readonly => change({ readonly })}
        />
      </fieldset>

      <fieldset>
        <legend>Fields on the page</legend>
        <div className="toggles">
          {names.map(name => (
            <Toggle
              key={name}
              label={name}
              checked={!settings.hidden.includes(name)}
              onChange={() =>
                change({ hidden: toggleItem(settings.hidden, name) })
              }
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>FormaSpy subscriptions</legend>
        <Subscriptions {...props} setting="formSpy" keys={FORM_KEYS} />
      </fieldset>

      <fieldset>
        <legend>FieldSpy subscriptions</legend>
        <Choice
          {...props}
          label="Field"
          setting="fieldSpyName"
          labels={Object.fromEntries(names.map(name => [name, name]))}
        />
        <Subscriptions {...props} setting="fieldSpy" keys={FIELD_KEYS} />
      </fieldset>
    </div>
  );
};
