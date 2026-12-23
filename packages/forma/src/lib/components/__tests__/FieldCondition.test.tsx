import { act, render, screen } from "@testing-library/react";

import { Forma } from "../../Forma";
import { UseFormaMethods } from "../../forma-api.types";
import { FieldCondition } from "../FieldCondition";

describe("FieldCondition", () => {
  const COUNTRY = "country";
  const AGE = "age";
  const MIN_AGE = 18;
  const CONTENT = "Content";

  const setUp = (
    condition: React.ReactNode
  ): { setValue: (name: string, value: unknown) => void } => {
    let actions: UseFormaMethods;
    render(
      <Forma.Provider<object>
        initialValues={{ [COUNTRY]: "nz", [AGE]: MIN_AGE - 1 }}
        onSubmit={async () => undefined}
      >
        {(_state, _actions) => {
          actions = _actions;
          return condition;
        }}
      </Forma.Provider>
    );
    return {
      setValue: (name, value) =>
        act(() => {
          actions.setValue(name, value);
        })
    };
  };

  it("should show its children only when the field has the value", () => {
    const { setValue } = setUp(
      <FieldCondition when={COUNTRY} is="nz">
        {CONTENT}
      </FieldCondition>
    );
    expect(screen.queryByText(CONTENT)).not.toBeNull();

    setValue(COUNTRY, "au");
    expect(screen.queryByText(CONTENT)).toBeNull();

    setValue(COUNTRY, "nz");
    expect(screen.queryByText(CONTENT)).not.toBeNull();
  });

  it("should show its children only when the predicate returns true", () => {
    const { setValue } = setUp(
      <FieldCondition<number> when={AGE} is={age => age >= MIN_AGE}>
        {CONTENT}
      </FieldCondition>
    );
    expect(screen.queryByText(CONTENT)).toBeNull();

    setValue(AGE, MIN_AGE);
    expect(screen.queryByText(CONTENT)).not.toBeNull();
  });

  it("should pass the current value to a render function", () => {
    const { setValue } = setUp(
      <FieldCondition<string> when={COUNTRY} is={country => !!country}>
        {country => `Country: ${country}`}
      </FieldCondition>
    );
    expect(screen.queryByText("Country: nz")).not.toBeNull();

    setValue(COUNTRY, "au");
    expect(screen.queryByText("Country: au")).not.toBeNull();
  });
});
