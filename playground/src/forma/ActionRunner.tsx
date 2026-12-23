import { type UseFormaMethods, useFormaContext } from "@fe-libs/forma";
import { type JSX, useId, useState } from "react";
import type { Log } from "./log";
import { type FormValues, NAME } from "./values";

type Actions = UseFormaMethods<FormValues>;

interface Input {
  name: string;
  index: number;
  value: unknown;
}

type Need = keyof Input;

interface Action {
  needs: Need[];
  example?: unknown;
  run: (actions: Actions, input: Input) => void;
}

// Every method of forma that can change the form
const ACTIONS: Record<string, Action> = {
  setValue: {
    needs: ["name", "value"],
    example: "Wellington",
    run: ({ setValue }, { name, value }) => setValue(name, value)
  },
  setValues: {
    needs: ["value"],
    example: { address: { country: "Australia", city: "Sydney" } },
    run: ({ setValues }, { value }) => setValues(value as FormValues)
  },
  setError: {
    needs: ["name", "value"],
    example: "Already taken",
    run: ({ setError }, { name, value }) =>
      setError(name, value as string | undefined)
  },
  reset: { needs: [], run: ({ reset }) => reset() },
  "reset with values": {
    needs: ["value"],
    example: { name: "Loaded", tags: ["new"] },
    run: ({ reset }, { value }) => reset(value as FormValues)
  },
  focus: { needs: ["name"], run: ({ focus }, { name }) => focus(name) },
  blur: { needs: ["name"], run: ({ blur }, { name }) => blur(name) },
  submit: { needs: [], run: ({ submit }) => submit() },
  push: {
    needs: ["name", "value"],
    example: "green",
    run: ({ arrayMutators }, { name, value }) => arrayMutators.push(name, value)
  },
  unshift: {
    needs: ["name", "value"],
    example: "green",
    run: ({ arrayMutators }, { name, value }) =>
      arrayMutators.unshift(name, value)
  },
  insert: {
    needs: ["name", "index", "value"],
    example: "green",
    run: ({ arrayMutators }, { name, index, value }) =>
      arrayMutators.insert(name, index, value)
  },
  update: {
    needs: ["name", "index", "value"],
    example: "green",
    run: ({ arrayMutators }, { name, index, value }) =>
      arrayMutators.update(name, index, value)
  },
  remove: {
    needs: ["name", "index"],
    run: ({ arrayMutators }, { name, index }) =>
      arrayMutators.remove(name, index)
  },
  replace: {
    needs: ["name", "value"],
    example: ["green"],
    run: ({ arrayMutators }, { name, value }) =>
      arrayMutators.replace(name, value as unknown[])
  }
};

const LIST_ACTIONS = [
  "push",
  "unshift",
  "insert",
  "update",
  "remove",
  "replace"
];
const FIRST_ACTION = "setValue";

const toJson = (value: unknown): string =>
  value === undefined ? "" : JSON.stringify(value);

const parseValue = (text: string): unknown =>
  text.trim() ? JSON.parse(text) : undefined;

export const ActionRunner = ({ log }: { log: Log }): JSX.Element => {
  const { state, actions } = useFormaContext<FormValues>();
  const [selected, setSelected] = useState(FIRST_ACTION);
  const [name, setName] = useState<string>(NAME.city);
  const [index, setIndex] = useState(0);
  const [text, setText] = useState(toJson(ACTIONS[FIRST_ACTION].example));
  const [problem, setProblem] = useState<string>();
  const namesId = useId();

  const { needs, example, run } = ACTIONS[selected];

  const select = (next: string): void => {
    setSelected(next);
    setText(toJson(ACTIONS[next].example));
    setName(LIST_ACTIONS.includes(next) ? NAME.tags : NAME.city);
    setProblem(undefined);
  };

  const runAction = (): void => {
    let value: unknown;
    try {
      value = parseValue(text);
    } catch {
      setProblem('Write the value as JSON, for example "text" or ["a", "b"].');
      return;
    }
    setProblem(undefined);
    const input: Input = { name, index, value };
    log.add(selected, needs.map(need => toJson(input[need])).join(", "));
    run(actions, input);
  };

  return (
    <section className="runner">
      <h2>Call an action</h2>
      <div className="toolbar">
        <label className="control">
          Action
          <select
            value={selected}
            onChange={({ target }) => select(target.value)}
          >
            {Object.keys(ACTIONS).map(key => (
              <option key={key}>{key}</option>
            ))}
          </select>
        </label>
        {needs.includes("name") && (
          <label className="control">
            Field name
            <input
              value={name}
              list={namesId}
              onChange={({ target }) => setName(target.value)}
            />
          </label>
        )}
        {needs.includes("index") && (
          <label className="control">
            Index
            <input
              type="number"
              className="index"
              value={index}
              onChange={({ target }) => setIndex(Number(target.value))}
            />
          </label>
        )}
        {needs.includes("value") && (
          <label className="control wide">
            Value as JSON, empty for undefined
            <input
              value={text}
              placeholder={toJson(example)}
              onChange={({ target }) => setText(target.value)}
            />
          </label>
        )}
        <button type="button" onClick={runAction}>
          Run {selected}
        </button>
      </div>
      {problem && <p className="problem">{problem}</p>}
      <datalist id={namesId}>
        {Object.keys(state.fields).map(key => (
          <option key={key} value={key} />
        ))}
      </datalist>
    </section>
  );
};
