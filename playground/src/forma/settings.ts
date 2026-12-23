import { useState } from "react";
import { readHash, writeHash } from "../hash";
import { NAME } from "./values";

export const VALIDATOR = {
  none: "none",
  prop: "prop",
  inline: "inline",
  stable: "stable",
  both: "both",
  disagree: "disagree"
} as const;

export const SUBMIT = {
  succeeds: "succeeds",
  rejects: "rejects",
  throws: "throws"
} as const;

export const NOTIFY = { log: "log", clear: "clear", off: "off" } as const;
export const IS_EQUAL = { default: "default", strict: "strict" } as const;
export const START = { filled: "filled", empty: "empty" } as const;

export const DEFAULTS = {
  validator: VALIDATOR.prop as string,
  errorsAtOnce: false,
  submit: SUBMIT.succeeds as string,
  slowSubmit: false,
  start: START.filled as string,
  disabled: false,
  readonly: false,
  notify: NOTIFY.log as string,
  isEqual: IS_EQUAL.default as string,
  hidden: [] as string[],
  formSpy: ["submitError"] as string[],
  fieldSpyName: NAME.name as string,
  fieldSpy: ["error"] as string[]
};

export type Settings = typeof DEFAULTS;
export type ChangeSettings = (change: Partial<Settings>) => void;

const LIST_SEPARATOR = ",";

const parse = <Value extends Settings[keyof Settings]>(
  text: string,
  example: Value
): Value => {
  if (typeof example === "boolean") return (text === "true") as Value;
  if (Array.isArray(example)) {
    return text.split(LIST_SEPARATOR).filter(Boolean) as Value;
  }
  return text as Value;
};

const readSettings = (): Settings => {
  const params = readHash();
  return Object.fromEntries(
    Object.entries(DEFAULTS).map(([key, value]) => {
      const text = params.get(key);
      return [key, text === null ? value : parse(text, value)];
    })
  ) as Settings;
};

const saveSettings = (settings: Settings): void =>
  writeHash(
    Object.fromEntries(
      Object.entries(DEFAULTS).map(([key, value]) => {
        const text = String(settings[key as keyof Settings]);
        return [key, text === String(value) ? undefined : text];
      })
    )
  );

export const useSettings = (): [Settings, ChangeSettings] => {
  const [settings, setSettings] = useState(readSettings);

  const change: ChangeSettings = part => {
    const next = { ...settings, ...part };
    saveSettings(next);
    setSettings(next);
  };

  return [settings, change];
};
