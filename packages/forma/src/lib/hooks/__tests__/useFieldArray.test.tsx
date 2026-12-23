import { FunctionComponent, PropsWithChildren } from "react";
import { expect } from "vitest";

import { act, renderHook } from "@testing-library/react";

import { Forma } from "../../Forma";
import { UseFormaMethods } from "../../forma-api.types";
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
