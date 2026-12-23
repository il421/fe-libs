import { FunctionComponent, JSX, PropsWithChildren } from "react";

import { act, render, renderHook, waitFor } from "@testing-library/react";

import { FieldController } from "../../components";
import { Forma } from "../../Forma";
import {
  defaultFieldState,
  FormaMethods,
  FormaState,
  UseFormaMethods
} from "../../forma-api.types";
import { useFieldRegister, useFormaContext } from "../index";

interface FormValues {
  field1: string;
  field2: boolean;
  field3?: string[];
  field4?: Date;
}

const setUp = (registerHooks: () => void) => {
  const notify = vi.fn();
  let persistedAction: FormaMethods<FormValues> | undefined;
  let state: FormaState<FormValues> | undefined;

  const Context: FunctionComponent<PropsWithChildren> = props => {
    return (
      <Forma.Provider<FormValues>
        initialValues={{
          field1: "1",
          field2: true,
          field3: [],
          field4: new Date("2025-01-23")
        }}
        notify={notify}
        onSubmit={async () => undefined}
      >
        {(_state, actions) => {
          if (!persistedAction) {
            persistedAction = actions;
          }

          state = _state;
          return props.children;
        }}
      </Forma.Provider>
    );
  };
  renderHook(() => registerHooks(), {
    wrapper: Context
  });
  return { notify, persistedAction, getState: () => state };
};

describe("useFieldRegister", () => {
  it("should register field", async () => {
    const { getState } = setUp(() => useFieldRegister("field1"));
    await waitFor(() => {
      expect(getState()?.fields["field1"].registered).toBeTruthy();
    });
  });

  it("should notify when value has been changed", async () => {
    const { notify, persistedAction } = setUp(() => useFieldRegister("field1"));
    act(() => {
      persistedAction?.setValue("field1", "2");
    });

    await waitFor(() => {
      expect(notify).toHaveBeenCalledTimes(1);
      expect(notify).toHaveBeenCalledWith({
        field: "field1",
        value: "2",
        getState: expect.anything(),
        actions: { reset: expect.anything(), setValue: expect.anything() }
      });
    });
  });

  it("should not notify  when value has been changed", async () => {
    const { notify, persistedAction } = setUp(() => useFieldRegister("field3"));
    act(() => {
      persistedAction?.setValue("field3", []); //field3 initial value is []
      persistedAction?.setValue("field4", new Date("2025-01-23")); //field4 initial value is new Date("2025-01-23")
    });

    expect(notify).toHaveBeenCalledTimes(0);
  });

  it("should notify when array value has been changed", async () => {
    const { notify, persistedAction } = setUp(() => useFieldRegister("field3"));
    act(() => {
      persistedAction?.setValue("field3", [1]);
    });

    await waitFor(() => {
      expect(notify).toHaveBeenCalledTimes(1);
    });
  });

  it("should notify when multiple values have been changed", async () => {
    const { notify, persistedAction } = setUp(() => {
      useFieldRegister("field1");
      useFieldRegister("field2");
    });

    act(() => {
      persistedAction?.setValues({
        field1: "updatedValuesField1",
        field2: false
      });
    });

    await waitFor(() => {
      expect(notify).toHaveBeenCalledTimes(2);
      expect(notify).toHaveBeenCalledWith({
        field: "field1",
        value: "updatedValuesField1",
        getState: expect.anything(),
        actions: { reset: expect.anything(), setValue: expect.anything() }
      });

      expect(notify).toHaveBeenCalledWith({
        field: "field2",
        value: false,
        getState: expect.anything(),
        actions: { reset: expect.anything(), setValue: expect.anything() }
      });
    });
  });

  it("should register fields again with default field state if form has been reset", async () => {
    const { persistedAction, getState } = setUp(() =>
      useFieldRegister("field1")
    );
    expect(getState()?.fields).toEqual({ field1: defaultFieldState });

    act(() => {
      persistedAction?.setValue("field1", "5");
    });

    await waitFor(() => {
      expect(getState()?.values["field1"]).toBe("5");
      expect(getState()?.fields["field1"].dirty).toBeTruthy();
    });

    act(() => {
      persistedAction?.reset();
    });

    expect(getState()?.fields).toEqual({ field1: defaultFieldState });
  });
});

describe("useFieldRegister with nested fields that are shown and hidden", () => {
  const NESTED_FIELD = "address.city";
  const LIST_ITEM = "tags[0]";
  const VALUE = "Auckland";
  const ERROR = "Required";
  const MAX_RENDERS = 50;

  interface NestedValues {
    address: { city: string };
    tags: string[];
  }

  const setUp = (
    name: string
  ): {
    getState: () => FormaState<NestedValues>;
    getActions: () => UseFormaMethods<NestedValues>;
    show: () => void;
    hide: () => void;
  } => {
    let state: FormaState<NestedValues>;
    let actions: UseFormaMethods<NestedValues>;
    let renders = 0;

    const Form = ({ isShown }: { isShown: boolean }): JSX.Element => (
      <Forma.Provider<NestedValues>
        initialValues={{ address: { city: "" }, tags: [""] }}
        onSubmit={async () => undefined}
      >
        {(_state, _actions) => {
          renders += 1;
          if (renders > MAX_RENDERS) throw new Error("Too many renders");
          state = _state;
          actions = _actions;
          return (
            isShown && (
              <FieldController name={name}>{() => <input />}</FieldController>
            )
          );
        }}
      </Forma.Provider>
    );

    const { rerender } = render(<Form isShown={false} />);
    return {
      getState: () => state,
      getActions: () => actions,
      show: () => rerender(<Form isShown />),
      hide: () => rerender(<Form isShown={false} />)
    };
  };

  it.each([NESTED_FIELD, LIST_ITEM])(
    "should register %s and keep its value",
    name => {
      const { getState, getActions, show } = setUp(name);
      act(() => {
        getActions().setValue(name, VALUE);
      });
      show();

      expect(getState().fields).toEqual({
        [name]: { dirty: true, modified: true, registered: true }
      });
      expect(getState().dirty).toBe(true);
      expect(getState().values).toEqual(
        name === LIST_ITEM
          ? { address: { city: "" }, tags: [VALUE] }
          : { address: { city: VALUE }, tags: [""] }
      );
    }
  );

  it("should register a nested field and keep its error", () => {
    const { getState, getActions, show } = setUp(NESTED_FIELD);
    act(() => {
      getActions().setError(NESTED_FIELD, ERROR);
    });
    show();

    expect(getState().fields).toEqual({
      [NESTED_FIELD]: { error: ERROR, registered: true }
    });
    expect(getState().invalid).toBe(true);
  });

  it.each([NESTED_FIELD, LIST_ITEM])(
    "should unregister %s when it is hidden and register it again",
    name => {
      const { getState, getActions, show, hide } = setUp(name);
      show();
      act(() => {
        getActions().setValue(name, VALUE);
      });
      expect(getState().dirty).toBe(true);

      hide();
      expect(Object.keys(getState().fields)).toEqual([name]);
      expect(getState().fields[name].registered).toBe(false);
      expect(getState().dirty).toBe(false);

      show();
      expect(Object.keys(getState().fields)).toEqual([name]);
      expect(getState().fields[name].registered).toBe(true);
      expect(getState().dirty).toBe(true);
    }
  );

  it("should register a nested field and keep its focus", () => {
    const { getState, getActions, show } = setUp(NESTED_FIELD);
    act(() => {
      getActions().focus(NESTED_FIELD);
    });
    show();

    expect(getState().fields).toEqual({
      [NESTED_FIELD]: { active: true, touched: true, registered: true }
    });
  });
});

describe("useFieldRegister with a changing name", () => {
  const PHONE = "phone";
  const EMAIL = "email";

  const setUp = (): {
    getContext: () => ReturnType<typeof useFormaContext>;
    rename: (name: string) => void;
    getRegistered: () => string[];
  } => {
    const { result, rerender } = renderHook(
      ({ name }) => {
        useFieldRegister(name);
        return useFormaContext();
      },
      {
        initialProps: { name: PHONE },
        wrapper: ({ children }: PropsWithChildren) => (
          <Forma.Provider onSubmit={async () => undefined}>
            {() => children}
          </Forma.Provider>
        )
      }
    );
    return {
      getContext: () => result.current,
      rename: name => rerender({ name }),
      getRegistered: () =>
        Object.entries(result.current.state.fields)
          .filter(([, { registered }]) => registered)
          .map(([name]) => name)
    };
  };

  it("should register only the current name", () => {
    const { getRegistered, rename } = setUp();
    expect(getRegistered()).toEqual([PHONE]);

    rename(EMAIL);
    expect(getRegistered()).toEqual([EMAIL]);

    rename(PHONE);
    expect(getRegistered()).toEqual([PHONE]);
  });

  it("should not keep the form dirty because of the old name", () => {
    const { getContext, rename } = setUp();
    act(() => {
      getContext().actions.setValue(PHONE, "123");
    });
    expect(getContext().state.dirty).toBe(true);

    rename(EMAIL);
    expect(getContext().state.dirty).toBe(false);
  });
});
