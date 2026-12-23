import { type JSX, useState } from "react";
import { CrashView, groups, type Issue } from "./issues";
import source from "./issues.tsx?raw";

const FORM_START = "const ";
const FORM_END = /\n(\}|\));\n/;

// The code on the card is the code that runs
const getCode = (name: string): string => {
  const code = source.slice(source.indexOf(`${FORM_START}${name} = `));
  const end = code.match(FORM_END);
  return end ? code.slice(0, end.index! + end[0].length) : code;
};

const IssueCard = ({ issue }: { issue: Issue }): JSX.Element => {
  const { number, title, readme, steps, claim, forms, command } = issue;
  const [open, setOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);

  return (
    <li className="operation">
      <button
        className="summary"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="tag">#{number}</span>
        <span>{title}</span>
      </button>

      {open && (
        <div className="details">
          <div>
            <h3>README</h3>
            {readme ? <q>{readme}</q> : "Not documented."}
          </div>
          <div>
            <h3>Steps</h3>
            <ol>
              {steps.map(step => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
          <div>
            <h3>What I say happens</h3>
            {claim}
          </div>

          {command && <pre className="code">{command}</pre>}

          {forms.map(Form => (
            <div key={`${Form.name}-${attempt}`} className="demo">
              <CrashView>
                <Form />
              </CrashView>
            </div>
          ))}

          {forms.length > 0 && (
            <>
              <div>
                <button onClick={() => setAttempt(attempt + 1)}>
                  Start again
                </button>
              </div>
              <details>
                <summary>Code</summary>
                {forms.map(Form => (
                  <pre key={Form.name} className="code">
                    {getCode(Form.name)}
                  </pre>
                ))}
              </details>
            </>
          )}
        </div>
      )}
    </li>
  );
};

export const FormaPlayground = (): JSX.Element => (
  <div className="operations">
    {groups.map(group => (
      <section key={group.name}>
        <h2>{group.name}</h2>
        <ul>
          {group.issues.map(issue => (
            <IssueCard key={issue.title} issue={issue} />
          ))}
        </ul>
      </section>
    ))}
  </div>
);
