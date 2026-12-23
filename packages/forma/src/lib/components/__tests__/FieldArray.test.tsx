import { act, render, screen } from "@testing-library/react";

import { Forma } from "../../Forma";
import { FieldArray } from "../FieldArray";

describe("FieldArray", () => {
  const LIST = "tags";

  const renderList = (initialValues: object): void => {
    render(
      <Forma.Provider
        initialValues={initialValues}
        onSubmit={async () => undefined}
      >
        {() => (
          <FieldArray<string> name={LIST}>
            {(names, actions, value) => (
              <>
                <ul>
                  {names.map((name, index) => (
                    <li key={name}>{`${name}: ${value[index]}`}</li>
                  ))}
                </ul>
                <button onClick={() => actions.push("new")}>Add</button>
              </>
            )}
          </FieldArray>
        )}
      </Forma.Provider>
    );
  };

  const getItems = (): (string | null)[] =>
    screen.queryAllByRole("listitem").map(item => item.textContent);

  it("should pass names, actions and values to its children", () => {
    renderList({ [LIST]: ["a", "b"] });
    expect(getItems()).toEqual(["tags[0]: a", "tags[1]: b"]);

    act(() => screen.getByRole("button").click());
    expect(getItems()).toEqual(["tags[0]: a", "tags[1]: b", "tags[2]: new"]);
  });

  it("should start with an empty list if there is no value", () => {
    renderList({});
    expect(getItems()).toEqual([]);

    act(() => screen.getByRole("button").click());
    expect(getItems()).toEqual(["tags[0]: new"]);
  });
});
