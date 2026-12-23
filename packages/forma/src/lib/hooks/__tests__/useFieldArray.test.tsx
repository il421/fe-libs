import { FunctionComponent, PropsWithChildren } from "react";
import { expect } from "vitest";

import { act, render, renderHook } from "@testing-library/react";

import { FieldArray, FieldController } from "../../components";
import { Forma } from "../../Forma";
import { FormaState, UseFormaMethods } from "../../forma-api.types";
import { useFieldArray, UseFieldArrayReturn } from "../index";

type Actions = UseFieldArrayReturn<string>["actions"];

let actionsPersisted: UseFormaMethods<{ field1: string[] }> | undefined;

const Context: FunctionComponent<PropsWithChildren> = props => {
  return (
    <Forma.Provider
      initialValues={{
        field1: ["1", "2"]
      }}
      onSubmit={async () => undefined}
    >
      {(_state, actions) => {
        if (!actionsPersisted) {
          actionsPersisted = actions;
        }
        return props.children;
      }}
    </Forma.Provider>
  );
};

describe("useFieldArray", () => {
  it("should register array as a field and return: names, array methods and array values", async () => {
    const { result } = renderHook(() => useFieldArray("field1"), {
      wrapper: Context
    });

    // Contains all array methods
    expect(Object.keys(result.current.actions)).toEqual([
      "push",
      "unshift",
      "remove",
      "update",
      "insert",
      "replace"
    ]);
    // Return initial 2 names and values
    expect(result.current.names).toEqual(["field1[0]", "field1[1]"]);
    expect(result.current.value).toEqual(["1", "2"]);

    await act(async () => {
      result.current.actions.push("3");
    });
    // Return initial 2 names and values after adding a new item
    expect(result.current.names).toEqual([
      "field1[0]",
      "field1[1]",
      "field1[2]"
    ]);
    expect(result.current.value).toEqual(["1", "2", "3"]);

    await act(async () => {
      result.current.actions.remove(1);
    });

    // Return initial 2 names and values after removing an item
    expect(result.current.names).toEqual(["field1[0]", "field1[1]"]);
    expect(result.current.value).toEqual(["1", "3"]);
  });

  describe("fields of the items", () => {
    type FormValues = { people: { email: string }[] };

    const LIST = "people";
    const ERROR = "Already taken";
    const ANN = { email: "ann" };
    const BOB = { email: "bob" };
    const CAT = { email: "cat" };
    const DAN = { email: "dan" };
    const FIRST = "people[0].email";
    const SECOND = "people[1].email";
    const THIRD = "people[2].email";
    const FOURTH = "people[3].email";

    const setUp = (
      validate?: (values: FormValues) => object
    ): {
      getState: () => FormaState<FormValues>;
      onSubmit: ReturnType<typeof vi.fn>;
      run: (
        step: (actions: UseFormaMethods<FormValues>) => void
      ) => Promise<void>;
    } => {
      const onSubmit = vi.fn(async () => undefined);
      let state: FormaState<FormValues>;
      let actions: UseFormaMethods<FormValues>;

      render(
        <Forma.Provider<FormValues>
          initialValues={{ people: [ANN, BOB, CAT] }}
          validate={validate}
          onSubmit={onSubmit}
        >
          {(_state, _actions) => {
            state = _state;
            actions = _actions;
            return (
              <FieldArray name={LIST}>
                {names => (
                  <>
                    {names.map(name => (
                      <FieldController key={name} name={`${name}.email`}>
                        {() => <input />}
                      </FieldController>
                    ))}
                  </>
                )}
              </FieldArray>
            );
          }}
        </Forma.Provider>
      );

      return {
        getState: () => state,
        onSubmit,
        run: step =>
          act(async () => {
            step(actions);
          })
      };
    };

    type Mutators = UseFormaMethods<FormValues>["arrayMutators"];

    it.each<[string, (mutators: Mutators) => void, number]>([
      ["remove", m => m.remove(LIST, 1), 2],
      ["unshift", m => m.unshift(LIST, DAN), 4],
      ["insert", m => m.insert(LIST, 1, DAN), 4],
      ["replace", m => m.replace(LIST, [CAT, ANN]), 2],
      ["replace with an empty list", m => m.replace(LIST, []), 0]
    ])(
      "should register the items again after %s, without the old error",
      async (_case, change, length) => {
        const { getState, onSubmit, run } = setUp();
        await run(actions => actions.setError(SECOND, ERROR));
        await run(actions => change(actions.arrayMutators));

        const { fields, invalid } = getState();
        const itemNames = [FIRST, SECOND, THIRD, FOURTH].slice(0, length);
        expect(Object.keys(fields).sort()).toEqual([LIST, ...itemNames]);
        itemNames.forEach(name => {
          expect(fields[name].registered).toBe(true);
          expect(fields[name].error).toBeUndefined();
        });
        expect(invalid).toBe(false);

        await run(actions => actions.submit());
        expect(onSubmit).toHaveBeenCalledTimes(1);
      }
    );

    it.each<[string, (mutators: Mutators) => void]>([
      ["push", m => m.push(LIST, DAN)],
      ["update", m => m.update(LIST, 0, DAN)]
    ])("should keep the error after %s", async (_case, change) => {
      const { getState, run } = setUp();
      await run(actions => actions.setError(SECOND, ERROR));
      await run(actions => change(actions.arrayMutators));

      expect(getState().fields[SECOND].error).toBe(ERROR);
      expect(getState().invalid).toBe(true);
    });

    it("should validate the items again after remove", async () => {
      const { getState, run } = setUp(({ people }) => ({
        people: people.map(({ email }) => ({
          email: email === CAT.email ? ERROR : undefined
        }))
      }));
      expect(getState().fields[THIRD].error).toBe(ERROR);

      await run(actions => actions.arrayMutators.remove(LIST, 0));

      expect(getState().fields[FIRST].error).toBeUndefined();
      expect(getState().fields[SECOND].error).toBe(ERROR);
      expect(getState().invalid).toBe(true);
    });
  });

  it.each<[string, (actions: Actions) => void, string[]]>([
    ["unshift", actions => actions.unshift("0"), ["0", "1", "2"]],
    ["update", actions => actions.update(1, "b"), ["1", "b"]],
    ["insert", actions => actions.insert(1, "1.5"), ["1", "1.5", "2"]],
    ["replace", actions => actions.replace(["a"]), ["a"]]
  ])("should change the list with %s", async (_name, change, expected) => {
    const { result } = renderHook(() => useFieldArray<string>("field1"), {
      wrapper: Context
    });
    await act(async () => {
      change(result.current.actions);
    });
    expect(result.current.value).toEqual(expected);
    expect(result.current.names).toEqual(
      expected.map((_item, index) => `field1[${index}]`)
    );
  });

  it("should return an empty list if there is no value", () => {
    const { result } = renderHook(() => useFieldArray("field2"), {
      wrapper: Context
    });
    expect(result.current.value).toEqual([]);
    expect(result.current.names).toEqual([]);
  });
});
