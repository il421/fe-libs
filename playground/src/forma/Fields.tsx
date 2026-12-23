import {
  FieldArray,
  FieldCondition,
  FieldController,
  FieldError
} from "@fe-libs/forma";
import type { JSX, ReactNode } from "react";
import type { Settings } from "./settings";
import { NAME, type Person, PLAN } from "./values";

type FieldProps = Pick<Settings, "errorsAtOnce"> & {
  name: string;
  label: string;
};

const ErrorText = ({
  name,
  errorsAtOnce
}: Omit<FieldProps, "label">): JSX.Element => (
  <FieldError name={name} validateOnInitialize={errorsAtOnce}>
    {error => error && <span className="problem">{error}</span>}
  </FieldError>
);

const INPUT = { text: "text", number: "number", date: "date" } as const;
const DATE_LENGTH = 2;
// Without a time, the date would be read as UTC and could move by a day
const MIDNIGHT = "T00:00";

const toDateText = (date: Date): string =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(DATE_LENGTH, "0"))
    .join("-");

interface Convert {
  show: (value: unknown) => string | number;
  save: (input: HTMLInputElement) => unknown;
}

type InputType = (typeof INPUT)[keyof typeof INPUT];

// How each input shows its value, and what it saves in the form
const CONVERT: Record<InputType, Convert> = {
  [INPUT.text]: {
    show: (value: unknown) => (value as string) ?? "",
    save: ({ value }: HTMLInputElement) => value
  },
  [INPUT.number]: {
    show: (value: unknown) => (value as number) ?? "",
    save: ({ value }: HTMLInputElement) =>
      value === "" ? undefined : Number(value)
  },
  [INPUT.date]: {
    show: (value: unknown) => (value instanceof Date ? toDateText(value) : ""),
    save: ({ value }: HTMLInputElement) =>
      value ? new Date(`${value}${MIDNIGHT}`) : undefined
  }
};

const InputField = ({
  type = INPUT.text,
  name,
  label,
  errorsAtOnce
}: FieldProps & { type?: InputType }): JSX.Element => (
  <div className="field">
    <label>
      {label}
      <FieldController name={name}>
        {field => (
          <input
            type={type}
            name={name}
            value={CONVERT[type].show(field.value)}
            disabled={field.disabledForm}
            readOnly={field.readonlyForm}
            onChange={({ target }) =>
              field.setFieldValue(CONVERT[type].save(target))
            }
            onFocus={field.focusField}
            onBlur={field.blurField}
          />
        )}
      </FieldController>
    </label>
    <ErrorText name={name} errorsAtOnce={errorsAtOnce} />
  </div>
);

const SelectField = ({
  name,
  label,
  options,
  errorsAtOnce
}: FieldProps & { options: string[] }): JSX.Element => (
  <div className="field">
    <label>
      {label}
      <FieldController<string> name={name}>
        {field => (
          <select
            name={name}
            value={field.value ?? ""}
            disabled={field.disabledForm || field.readonlyForm}
            onChange={({ target }) => field.setFieldValue(target.value)}
            onFocus={field.focusField}
            onBlur={field.blurField}
          >
            <option value="">Choose</option>
            {options.map(option => (
              <option key={option}>{option}</option>
            ))}
          </select>
        )}
      </FieldController>
    </label>
    <ErrorText name={name} errorsAtOnce={errorsAtOnce} />
  </div>
);

const CheckboxField = ({
  name,
  label
}: Omit<FieldProps, "errorsAtOnce">): JSX.Element => (
  <FieldController<boolean> name={name}>
    {field => (
      <label className="toggle">
        <input
          type="checkbox"
          name={name}
          checked={!!field.value}
          disabled={field.disabledForm || field.readonlyForm}
          onChange={({ target }) => field.setFieldValue(target.checked)}
          onFocus={field.focusField}
          onBlur={field.blurField}
        />
        {label}
      </label>
    )}
  </FieldController>
);

const SECOND = 1;

const List = <Item,>({
  name,
  label,
  newItem,
  renderItem
}: {
  name: string;
  label: string;
  newItem: Item;
  renderItem: (itemName: string) => ReactNode;
}): JSX.Element => (
  <fieldset className="list">
    <legend>{label}</legend>
    <FieldArray<Item> name={name}>
      {(names, { push, unshift, insert, remove, replace }) => (
        <>
          {names.map((itemName, index) => (
            <div key={itemName} className="item">
              {renderItem(itemName)}
              <button
                type="button"
                aria-label={`Remove ${itemName}`}
                onClick={() => remove(index)}
              >
                Remove
              </button>
            </div>
          ))}
          <div className="toolbar">
            <button type="button" onClick={() => push(newItem)}>
              Add last
            </button>
            <button type="button" onClick={() => unshift(newItem)}>
              Add first
            </button>
            <button
              type="button"
              disabled={!names.length}
              onClick={() => insert(SECOND, newItem)}
            >
              Add second
            </button>
            <button type="button" onClick={() => replace([])}>
              Remove all
            </button>
          </div>
        </>
      )}
    </FieldArray>
  </fieldset>
);

const COUNTRIES = ["New Zealand", "Australia"];
const NEW_PERSON: Person = { name: "", email: "" };

export const Fields = ({
  hidden,
  errorsAtOnce
}: Pick<Settings, "hidden" | "errorsAtOnce">): JSX.Element => {
  const shared = { errorsAtOnce };

  const fields: Record<string, ReactNode> = {
    [NAME.name]: <InputField {...shared} name={NAME.name} label="Name" />,
    [NAME.email]: <InputField {...shared} name={NAME.email} label="Email" />,
    [NAME.age]: (
      <InputField {...shared} type={INPUT.number} name={NAME.age} label="Age" />
    ),
    [NAME.birthday]: (
      <InputField
        {...shared}
        type={INPUT.date}
        name={NAME.birthday}
        label="Birthday"
      />
    ),
    [NAME.country]: (
      <SelectField
        {...shared}
        name={NAME.country}
        label="Country"
        options={COUNTRIES}
      />
    ),
    [NAME.city]: <InputField {...shared} name={NAME.city} label="City" />,
    [NAME.plan]: (
      <SelectField
        {...shared}
        name={NAME.plan}
        label="Plan"
        options={Object.values(PLAN)}
      />
    ),
    [NAME.company]: (
      <FieldCondition when={NAME.plan} is={PLAN.business}>
        <InputField
          {...shared}
          name={NAME.company}
          label="Company (business plan only)"
        />
      </FieldCondition>
    ),
    [NAME.newsletter]: (
      <CheckboxField name={NAME.newsletter} label="Newsletter" />
    ),
    [NAME.tags]: (
      <List<string>
        name={NAME.tags}
        label="Tags, a list of texts"
        newItem=""
        renderItem={name => <InputField {...shared} name={name} label={name} />}
      />
    ),
    [NAME.people]: (
      <List<Person>
        name={NAME.people}
        label="People, a list of objects"
        newItem={NEW_PERSON}
        renderItem={name => (
          <>
            <InputField {...shared} name={`${name}.name`} label="Name" />
            <InputField {...shared} name={`${name}.email`} label="Email" />
          </>
        )}
      />
    )
  };

  return (
    <div className="form-fields">
      {Object.entries(fields)
        .filter(([name]) => !hidden.includes(name))
        .map(([name, field]) => (
          <div key={name} className={`slot-${name.replace(".", "-")}`}>
            {field}
          </div>
        ))}
    </div>
  );
};
