import type { JSX } from "react";
import { CLASS_NAME, MARK } from "./constants";
import type { Example } from "./examples";
import { RequestForm } from "./RequestForm";
import { ResultView } from "./ResultView";
import type { Form, Result } from "./send";

export type Mark = (typeof MARK)[keyof typeof MARK];

const marks: Record<Mark, { symbol: string; label: string }> = {
  [MARK.matches]: { symbol: "✓", label: "Matches" },
  [MARK.differs]: { symbol: "✗", label: "Differs" },
  [MARK.decide]: { symbol: "?", label: "Your decision" }
};

export const MarkLabel = ({ mark }: { mark: Mark }): JSX.Element => (
  <span className={`mark ${mark}`}>
    {marks[mark].symbol} {marks[mark].label}
  </span>
);

interface Props {
  example: Example;
  form: Form;
  edited: boolean;
  open: boolean;
  sending: boolean;
  disabled: boolean;
  result?: Result;
  mark?: Mark;
  onToggle: () => void;
  onChange: (change: Partial<Form>) => void;
  onRestore: () => void;
  onSend: () => void;
  onCancel: () => void;
}

export const Operation = (props: Props): JSX.Element => {
  const { example, form, edited, open, result, mark } = props;

  return (
    <li className={`operation ${form.method}`}>
      <button className="summary" aria-expanded={open} onClick={props.onToggle}>
        <span className="tag">{form.method}</span>
        <code>{form.path}</code>
        <span className="name">{example.name}</span>
        {mark && <MarkLabel mark={mark} />}
      </button>

      {open && (
        <div className="details">
          <p>
            <strong>Expected:</strong> {example.expected}
            <br />
            <small>Source: {example.source}</small>
          </p>
          <RequestForm
            form={form}
            sending={props.sending}
            disabled={props.disabled}
            onChange={props.onChange}
            onSend={props.onSend}
            onCancel={props.onCancel}
          />
          {edited && (
            <p className="edited">
              You changed this example, so it isn't checked.{" "}
              <button className={CLASS_NAME.quiet} onClick={props.onRestore}>
                Restore example
              </button>
            </p>
          )}
          {result && <ResultView result={result} />}
        </div>
      )}
    </li>
  );
};
