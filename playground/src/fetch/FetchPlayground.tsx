import { type JSX, useEffect, useRef, useState } from "react";
import {
  API_BASE_URL,
  BODY_TYPE,
  CLASS_NAME,
  DEFAULT_TOKEN,
  DEFAULT_TRACE_ID,
  MARK,
  METHOD,
  PATH
} from "./constants";
import { type Example, type User, groups } from "./examples";
import { type Mark, MarkLabel, Operation } from "./Operation";
import { type Form, type Result, direct, send } from "./send";
import { UsersTable } from "./UsersTable";

const defaults: Form = {
  baseURL: API_BASE_URL,
  method: METHOD.get,
  path: PATH.users,
  params: [],
  headers: [],
  bodyType: BODY_TYPE.json,
  body: "",
  token: DEFAULT_TOKEN,
  traceId: DEFAULT_TRACE_ID,
  middlewareAuth: ""
};

interface OperationState {
  open?: boolean;
  // Set once the user edits the example
  form?: Form;
  result?: Result;
  mark?: Mark;
}

const getMark = ({ check }: Example, result: Result): Mark => {
  if (!check) return MARK.decide;
  try {
    return check(result) ? MARK.matches : MARK.differs;
  } catch {
    return MARK.differs;
  }
};

export const FetchPlayground = (): JSX.Element => {
  const [operations, setOperations] = useState<Record<string, OperationState>>(
    {}
  );
  const [users, setUsers] = useState<User[]>([]);
  const [changed, setChanged] = useState<number[]>([]);
  const [sending, setSending] = useState<string>();
  const controller = useRef<AbortController>(undefined);

  const update = (name: string, change: OperationState): void =>
    setOperations(all => ({ ...all, [name]: { ...all[name], ...change } }));

  // Read without the library, so the table shows what the server really has
  const loadUsers = async (previous: User[]): Promise<User[]> => {
    const next = (await direct<User[]>(PATH.users)) ?? [];
    const before = new Set(previous.map(user => JSON.stringify(user)));
    setChanged(
      previous.length
        ? next.filter(u => !before.has(JSON.stringify(u))).map(u => u.id)
        : []
    );
    setUsers(next);
    return next;
  };

  useEffect(() => {
    loadUsers([]);
  }, []);

  const reset = async (): Promise<User[]> => {
    await direct(PATH.reset);
    return loadUsers([]);
  };

  const run = async (
    example: Example,
    current: User[],
    edited?: Form
  ): Promise<User[]> => {
    const form = edited ?? { ...defaults, ...example.form(current) };
    controller.current = new AbortController();
    setSending(example.name);
    try {
      const result = await send(form, controller.current.signal);
      const mark = edited ? undefined : getMark(example, result);
      update(example.name, { result, mark });
      return await loadUsers(current);
    } finally {
      setSending(undefined);
    }
  };

  const runAll = async (): Promise<void> => {
    // Keeps what is open, drops edits and old results
    setOperations(all =>
      Object.fromEntries(
        Object.entries(all).map(([name, { open }]) => [name, { open }])
      )
    );
    let current = await reset();
    for (const example of groups.flatMap(group => group.examples)) {
      current = await run(example, current);
    }
  };

  const found = Object.values(operations).flatMap(({ mark }) => mark ?? []);

  return (
    <div className="playground">
      <div className="operations">
        <div className="toolbar">
          <button
            className={CLASS_NAME.primary}
            disabled={!!sending}
            onClick={runAll}
          >
            Run all
          </button>
          <span role="status">
            {Object.values(MARK).map(mark => {
              const count = found.filter(item => item === mark).length;
              return (
                count > 0 && (
                  <span key={mark} className="count">
                    {count} <MarkLabel mark={mark} />
                  </span>
                )
              );
            })}
          </span>
        </div>

        {groups.map(group => (
          <section key={group.name}>
            <h2>{group.name}</h2>
            <ul>
              {group.examples.map(example => {
                const { name } = example;
                const { open, form, result, mark } = operations[name] ?? {};
                const shown = form ?? { ...defaults, ...example.form(users) };
                return (
                  <Operation
                    key={name}
                    example={example}
                    form={shown}
                    edited={!!form}
                    open={!!open}
                    sending={sending === name}
                    disabled={!!sending}
                    result={result}
                    mark={mark}
                    onToggle={() => update(name, { open: !open })}
                    onChange={change =>
                      update(name, {
                        form: { ...shown, ...change },
                        mark: undefined
                      })
                    }
                    onRestore={() =>
                      update(name, { form: undefined, result: undefined })
                    }
                    onSend={() => run(example, users, form)}
                    onCancel={() => controller.current?.abort()}
                  />
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <UsersTable
        users={users}
        changed={changed}
        disabled={!!sending}
        onReset={reset}
      />
    </div>
  );
};
