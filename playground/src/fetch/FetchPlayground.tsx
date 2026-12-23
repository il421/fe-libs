import { useEffect, useRef, useState } from "react";
import { type Example, type User, groups } from "./examples";
import { type Mark, MarkLabel, Operation } from "./Operation";
import { type Form, type Result, direct, send } from "./send";
import { UsersTable } from "./UsersTable";

const defaults: Form = {
  baseURL: "/api",
  method: "GET",
  path: "/users",
  params: [],
  headers: [],
  bodyType: "json",
  body: "",
  token: "demo-token",
  traceId: "playground",
  middlewareAuth: ""
};

interface OperationState {
  open?: boolean;
  /** Set once the user edits the example. */
  form?: Form;
  result?: Result;
  mark?: Mark;
}

const getMark = ({ check }: Example, result: Result): Mark => {
  if (!check) return "decide";
  try {
    return check(result) ? "matches" : "differs";
  } catch {
    return "differs";
  }
};

export const FetchPlayground = () => {
  const [operations, setOperations] = useState<Record<string, OperationState>>(
    {}
  );
  const [users, setUsers] = useState<User[]>([]);
  const [changed, setChanged] = useState<number[]>([]);
  const [sending, setSending] = useState<string>();
  const controller = useRef<AbortController>(undefined);

  const update = (name: string, change: OperationState) =>
    setOperations(all => ({ ...all, [name]: { ...all[name], ...change } }));

  // Read without the library, so the table shows what the server really has
  const loadUsers = async (previous: User[]) => {
    const next = (await direct<User[]>("/users")) ?? [];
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

  const reset = async () => {
    await direct("/reset");
    return loadUsers([]);
  };

  const run = async (example: Example, current: User[], edited?: Form) => {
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

  const runAll = async () => {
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
          <button className="primary" disabled={!!sending} onClick={runAll}>
            Run all
          </button>
          <span role="status">
            {(["matches", "differs", "decide"] as const).map(mark => {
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
