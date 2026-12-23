import type { JSX } from "react";
import {
  BODY_TYPE,
  BUTTON_TYPE,
  CLASS_NAME,
  JSON_INDENT,
  METHOD,
  NONE
} from "./constants";
import {
  type BodyType,
  type Form,
  type Pair,
  hasBody,
  toData,
  toHeaders,
  toParams
} from "./send";

const BODY_LABEL = "Body";
const BODY_ROWS = 6;

interface PairsProps {
  legend: string;
  pairs: Pair[];
  onChange: (pairs: Pair[]) => void;
}

const Pairs = ({ legend, pairs, onChange }: PairsProps): JSX.Element => {
  const update = (index: number, change: Partial<Pair>): void =>
    onChange(pairs.map((p, i) => (i === index ? { ...p, ...change } : p)));

  return (
    <fieldset>
      <legend>{legend}</legend>
      {pairs.map((pair, index) => (
        <div className="pair" key={index}>
          <input
            aria-label={`${legend} name ${index + 1}`}
            placeholder="name"
            value={pair.key}
            onChange={e => update(index, { key: e.target.value })}
          />
          <input
            aria-label={`${legend} value ${index + 1}`}
            placeholder="value"
            value={pair.value}
            onChange={e => update(index, { value: e.target.value })}
          />
          <button
            type={BUTTON_TYPE}
            className={CLASS_NAME.quiet}
            aria-label={`Remove ${legend} ${index + 1}`}
            onClick={() => onChange(pairs.filter((_, i) => i !== index))}
          >
            ×
          </button>
        </div>
      ))}
      <button
        type={BUTTON_TYPE}
        className={CLASS_NAME.quiet}
        onClick={() => onChange([...pairs, { key: "", value: "" }])}
      >
        Add
      </button>
    </fieldset>
  );
};

const bodyTypes: Record<BodyType, string> = {
  [BODY_TYPE.json]: "JSON",
  [BODY_TYPE.text]: "Text",
  [BODY_TYPE.file]: "File (FormData)"
};

const getBodyError = (form: Form): string | undefined => {
  if (!hasBody(form)) return undefined;
  try {
    toData(form);
    return undefined;
  } catch (error) {
    return (error as Error).message;
  }
};

const getBodyCode = (form: Form, hasConfig: boolean): string | undefined => {
  if (!hasBody(form)) return undefined;
  if (form.bodyType === BODY_TYPE.file) return "formData";
  if (form.bodyType === BODY_TYPE.text) return JSON.stringify(form.body);
  if (form.body) return form.body;
  return hasConfig ? "undefined" : undefined;
};

// The library call this form makes, as you would write it in your code
const toCode = (form: Form): string => {
  const config: Record<string, unknown> = {};
  const params = toParams(form.params);
  const headers = toHeaders(form.headers);
  if (form.method === METHOD.get && Object.keys(params).length) {
    config.params = params;
  }
  if (Object.keys(headers).length) config.headers = headers;
  const hasConfig = Object.keys(config).length > 0;

  const args = [
    JSON.stringify(form.path),
    getBodyCode(form, hasConfig),
    hasConfig ? JSON.stringify(config, null, JSON_INDENT) : undefined
  ].filter(arg => arg !== undefined);
  return `await api.${form.method.toLowerCase()}(${args.join(", ")})`;
};

interface Props {
  form: Form;
  sending: boolean;
  disabled: boolean;
  onChange: (change: Partial<Form>) => void;
  onSend: () => void;
  onCancel: () => void;
}

export const RequestForm = (props: Props): JSX.Element => {
  const { form, sending, disabled, onChange, onSend, onCancel } = props;
  const bodyError = getBodyError(form);

  return (
    <form
      className="request"
      onSubmit={e => {
        e.preventDefault();
        if (!disabled && !bodyError) onSend();
      }}
    >
      <div className="methods" role="group" aria-label="Method">
        {Object.values(METHOD).map(method => (
          <button
            key={method}
            type={BUTTON_TYPE}
            className={`method ${method}`}
            aria-pressed={form.method === method}
            onClick={() => onChange({ method })}
          >
            {method}
          </button>
        ))}
      </div>

      <div className="address">
        <input
          className="base"
          aria-label="Base URL"
          value={form.baseURL}
          onChange={e => onChange({ baseURL: e.target.value })}
        />
        <input
          aria-label="Path"
          value={form.path}
          onChange={e => onChange({ path: e.target.value })}
        />
        {sending ? (
          <button
            type={BUTTON_TYPE}
            className={CLASS_NAME.primary}
            onClick={onCancel}
          >
            Cancel
          </button>
        ) : (
          <button
            className={CLASS_NAME.primary}
            disabled={disabled || !!bodyError}
          >
            Send
          </button>
        )}
      </div>

      <div className="fields">
        {form.method === METHOD.get && (
          <Pairs
            legend="Params"
            pairs={form.params}
            onChange={params => onChange({ params })}
          />
        )}
        {hasBody(form) && (
          <fieldset>
            <legend>{BODY_LABEL}</legend>
            <select
              aria-label="Body type"
              value={form.bodyType}
              onChange={e => onChange({ bodyType: e.target.value as BodyType })}
            >
              {Object.entries(bodyTypes).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <textarea
              aria-label={BODY_LABEL}
              rows={BODY_ROWS}
              spellCheck={false}
              value={form.body}
              onChange={e => onChange({ body: e.target.value })}
            />
            {bodyError && <p className="problem">{bodyError}</p>}
          </fieldset>
        )}
        <Pairs
          legend="Headers"
          pairs={form.headers}
          onChange={headers => onChange({ headers })}
        />
        <fieldset>
          <legend>Client options</legend>
          <label>
            Access token
            <input
              value={form.token}
              placeholder={NONE}
              onChange={e => onChange({ token: e.target.value })}
            />
          </label>
          <label>
            traceId
            <input
              value={form.traceId}
              placeholder={NONE}
              onChange={e => onChange({ traceId: e.target.value })}
            />
          </label>
          <label>
            Middleware Authorization
            <input
              value={form.middlewareAuth}
              placeholder={NONE}
              onChange={e => onChange({ middlewareAuth: e.target.value })}
            />
          </label>
        </fieldset>
      </div>

      <pre className="code" aria-label="Library call">
        {toCode(form)}
      </pre>
    </form>
  );
};
