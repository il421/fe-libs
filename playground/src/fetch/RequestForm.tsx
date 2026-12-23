import {
  type BodyType,
  type Form,
  type Pair,
  METHODS,
  hasBody,
  toData,
  toHeaders,
  toParams
} from "./send";

interface PairsProps {
  legend: string;
  pairs: Pair[];
  onChange: (pairs: Pair[]) => void;
}

const Pairs = ({ legend, pairs, onChange }: PairsProps) => {
  const update = (index: number, change: Partial<Pair>) =>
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
            type="button"
            className="quiet"
            aria-label={`Remove ${legend} ${index + 1}`}
            onClick={() => onChange(pairs.filter((_, i) => i !== index))}
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        className="quiet"
        onClick={() => onChange([...pairs, { key: "", value: "" }])}
      >
        Add
      </button>
    </fieldset>
  );
};

const bodyTypes: Record<BodyType, string> = {
  json: "JSON",
  text: "Text",
  file: "File (FormData)"
};

const getBodyError = (form: Form) => {
  if (!hasBody(form)) return undefined;
  try {
    toData(form);
    return undefined;
  } catch (error) {
    return (error as Error).message;
  }
};

/** The library call this form makes, as you would write it in your code. */
const toCode = (form: Form) => {
  const args = [JSON.stringify(form.path)];
  const config: Record<string, unknown> = {};
  const params = toParams(form.params);
  const headers = toHeaders(form.headers);
  if (form.method === "GET" && Object.keys(params).length) {
    config.params = params;
  }
  if (Object.keys(headers).length) config.headers = headers;
  const hasConfig = Object.keys(config).length > 0;

  if (hasBody(form)) {
    if (form.bodyType === "file") args.push("formData");
    else if (form.bodyType === "text") args.push(JSON.stringify(form.body));
    else if (form.body) args.push(form.body);
    else if (hasConfig) args.push("undefined");
  }
  if (hasConfig) args.push(JSON.stringify(config, null, 2));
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

export const RequestForm = (props: Props) => {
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
        {METHODS.map(method => (
          <button
            key={method}
            type="button"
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
          <button type="button" className="primary" onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <button className="primary" disabled={disabled || !!bodyError}>
            Send
          </button>
        )}
      </div>

      <div className="fields">
        {form.method === "GET" && (
          <Pairs
            legend="Params"
            pairs={form.params}
            onChange={params => onChange({ params })}
          />
        )}
        {hasBody(form) && (
          <fieldset>
            <legend>Body</legend>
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
              aria-label="Body"
              rows={6}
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
              placeholder="none"
              onChange={e => onChange({ token: e.target.value })}
            />
          </label>
          <label>
            traceId
            <input
              value={form.traceId}
              placeholder="none"
              onChange={e => onChange({ traceId: e.target.value })}
            />
          </label>
          <label>
            Middleware Authorization
            <input
              value={form.middlewareAuth}
              placeholder="none"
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
