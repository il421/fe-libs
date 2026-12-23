import { act, render, screen, waitFor } from "@testing-library/react";

import { FieldController } from "../components";
import { Forma } from "../Forma";
import {
  FormaMeta,
  FormaMethods,
  FormaState,
  ProviderProps,
  UseFormaMethods
} from "../forma-api.types";
import { createFormaContext } from "../forma-context";
import { formaReducer } from "../reducers";

interface TestFormValues {
  field1?: string;
  field2?: boolean;
  field3?: number[];
}
describe("Form.Provider", () => {
  it("should register all basic context actions/methods", async () => {
    let methods: FormaMethods<TestFormValues>;
    render(
      <Forma.Provider<TestFormValues>
        onSubmit={async () => undefined}
        initialValues={{ field1: "" }}
        children={(_state, actions) => {
          if (!methods) {
            methods = actions;
          }
          return null;
        }}
      />
    );

    await waitFor(() => {
      expect(methods.registerField).toBeDefined();
      expect(methods.unRegisterField).toBeDefined();
      expect(methods.arrayMutators.remove).toBeDefined();
      expect(methods.arrayMutators.update).toBeDefined();
      expect(methods.arrayMutators.unshift).toBeDefined();
      expect(methods.arrayMutators.push).toBeDefined();
      expect(methods.arrayMutators.insert).toBeDefined();
      expect(methods.setValue).toBeDefined();
      expect(methods.reset).toBeDefined();
      expect(methods.blur).toBeDefined();
      expect(methods.focus).toBeDefined();
    });
  });

  it("should fire validation on form initialize", async () => {
    const validate = vi.fn().mockReturnValue({});
    render(
      <Forma.Provider
        onSubmit={async () => undefined}
        initialValues={{ field1: "" }}
        notify={() => undefined}
        validate={validate}
        children={(_state, actions) => {
          if (!_state.fields["field1"]) {
            actions.registerField("field1");
          }
          return null;
        }}
      />
    );

    expect(validate).toHaveBeenCalledTimes(1);
  });

  it("should fire validation on form initialize and a field change", async () => {
    const validate = vi.fn().mockReturnValue({});
    let methods: FormaMethods<TestFormValues>;
    render(
      <Forma.Provider<TestFormValues>
        onSubmit={async () => undefined}
        initialValues={{ field1: "" }}
        notify={() => undefined}
        validate={validate}
        children={(_state, actions) => {
          if (!methods) {
            methods = actions;
          }
          return null;
        }}
      />
    );

    act(() => {
      methods.setValue("field1", "test");
    });

    await waitFor(() => {
      expect(validate).toHaveBeenCalledTimes(2);
    });
  });

  it("should fire validate a field on change", async () => {
    let actions: FormaMethods<TestFormValues>;
    let state: FormaState<TestFormValues> | undefined;
    render(
      <Forma.Provider<TestFormValues>
        onSubmit={async () => undefined}
        initialValues={{ field1: "" }}
        notify={() => undefined}
        validate={values => {
          if (values["field1"]) {
            return { field1: "error" };
          }
          return {};
        }}
        children={(_state, _actions) => {
          if (!actions) {
            actions = _actions;
          }
          state = _state;

          return null;
        }}
      />
    );
    await waitFor(() => {
      expect(actions).toBeDefined();
      actions?.setValue("field1", "test");
    });

    await waitFor(() => {
      expect(state).toBeDefined();
      expect(state?.invalid).toBeTruthy();
      expect(state?.fields["field1"].error).toBe("error");
    });
  });

  it("should fire validate a fields on change of setValues", async () => {
    let actions: FormaMethods<TestFormValues>;
    let state: FormaState<TestFormValues>;
    render(
      <Forma.Provider<TestFormValues>
        onSubmit={async () => undefined}
        initialValues={{ field1: "", field2: true }}
        notify={() => undefined}
        validate={values => {
          return {
            ...(values["field1"] && { field1: "error" }),
            ...(values["field2"] && { field2: "error" })
          };
        }}
        children={(_state, _actions) => {
          if (!actions) {
            actions = _actions;
          }
          state = _state;

          return null;
        }}
      />
    );

    await waitFor(() => {
      expect(actions).toBeDefined();
      actions?.setValues({
        field1: "updatedValuesField1",
        field2: false
      });
    });

    await waitFor(() => {
      expect(state).toBeDefined();
      expect(state?.invalid).toBeTruthy();
      expect(state?.fields["field1"].error).toBe("error");
    });
  });

  it("should initialize values and initialValues as empty object if the latter is undefined ", async () => {
    let state: FormaState<TestFormValues>;

    render(
      <Forma.Provider<TestFormValues>
        onSubmit={async () => undefined}
        children={_state => {
          state = _state;
          return null;
        }}
      />
    );

    await waitFor(() => {
      expect(state).toBeDefined();
      expect(state.values).toBeDefined();
      expect(state.initialValues).toBeDefined();
    });
  });

  it("should perform multiple array action async", async () => {
    let perActions: UseFormaMethods<Pick<TestFormValues, "field3">>;
    let perState: FormaState<Pick<TestFormValues, "field3">>;

    render(
      <Forma.Provider<Pick<TestFormValues, "field3">>
        initialValues={{ field3: [1] }}
        onSubmit={async () => undefined}
      >
        {(state, actions) => {
          perState = state;
          perActions = actions;
          return null;
        }}
      </Forma.Provider>
    );

    act(() => {
      if (!perState?.fields?.field3) {
        perActions.registerField("field3");
      }
      perActions.arrayMutators.push("field3", 0);
      perActions.arrayMutators.push("field3", 2);
      perActions.arrayMutators.remove("field3", 1);
      perActions.arrayMutators.insert("field3", 1, 6);
    });

    await waitFor(() => {
      expect(perState.values["field3"]).toEqual([1, 6, 2]);
    });
  });

  it("should set value and submit form synchronously with correct form state if onSubmit promise RESOLVED", async () => {
    let actions: UseFormaMethods<Pick<TestFormValues, "field1">>;
    let state: FormaState<TestFormValues> | undefined;

    const onSubmit = (values: Pick<TestFormValues, "field1">) =>
      new Promise(resolve => resolve(values));

    const mockSubmit = vi.fn((values: Pick<TestFormValues, "field1">) =>
      onSubmit(values)
    ) as ProviderProps["onSubmit"];

    render(
      <Forma.Provider<Pick<TestFormValues, "field1">>
        initialValues={{ field1: "" }}
        onSubmit={mockSubmit}
      >
        {(_state, _actions) => {
          state = _state;
          actions = _actions;
          return null;
        }}
      </Forma.Provider>
    );

    await act(async () => {
      if (!state?.fields?.field1) {
        actions.registerField("field1");
      }
      actions.setValue("field1", "test");
      actions.submit();
    });

    await waitFor(() => {
      expect(state?.triedToSubmit).toBeTruthy();
      expect(state?.isSubmitting).toBeFalsy();
      expect(state?.submitSucceeded).toBeTruthy();
      expect(mockSubmit).toHaveBeenLastCalledWith(
        { field1: "test" },
        expect.anything()
      );
    });
  });

  it("should set value and submit form synchronously with correct form state if onSubmit promise REJECTED", async () => {
    let actions: UseFormaMethods<Pick<TestFormValues, "field1">>;
    let state: FormaState<TestFormValues> | undefined;

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const onSubmit = (_values: Pick<TestFormValues, "field1">) =>
      new Promise((_, reject) => reject("Error"));

    const mockSubmit = vi.fn((values: Pick<TestFormValues, "field1">) =>
      onSubmit(values)
    ) as ProviderProps["onSubmit"];

    render(
      <Forma.Provider<Pick<TestFormValues, "field1">>
        initialValues={{ field1: "" }}
        onSubmit={mockSubmit}
      >
        {(_state, _actions) => {
          state = _state;
          actions = _actions;
          return null;
        }}
      </Forma.Provider>
    );

    await act(async () => {
      if (!state?.fields?.field1) {
        actions.registerField("field1");
      }
      actions.setValue("field1", "test");
      actions.submit();
    });

    await waitFor(() => {
      expect(state?.triedToSubmit).toBeTruthy();
      expect(state?.isSubmitting).toBeFalsy();
      expect(state?.submitSucceeded).toBeFalsy();
      expect(state?.submitFailed).toBeTruthy();
      expect(state?.submitError).toBe("Error");
    });
  });

  it("should read disabled and readonly props", async () => {
    let state: FormaState<TestFormValues> | undefined;
    render(
      <Forma.Provider
        onSubmit={async () => undefined}
        initialValues={{ field1: "" }}
        notify={() => undefined}
        disabled
        readonly
        children={_state => {
          state = _state;
          return null;
        }}
      />
    );

    await waitFor(() => {
      expect(state?.disabled).toBeTruthy();
      expect(state?.readonly).toBeTruthy();
    });
  });

  describe("validate", () => {
    const ERROR = "Required";

    const CASES: [string, object, object][] = [
      ["tags[0]", { tags: [""] }, { tags: [ERROR] }],
      ["tags[1]", { tags: ["a", ""] }, { tags: [undefined, ERROR] }],
      ["tags[0]", { tags: [""] }, { tags: { 0: ERROR } }],
      ["tags[0]", { tags: [""] }, { "tags[0]": ERROR }],
      ["tags", { tags: [] }, { tags: ERROR }],
      ["rows[0][0]", { rows: [[""]] }, { rows: [[ERROR]] }],
      [
        "people[0].name",
        { people: [{ name: "" }] },
        { people: [{ name: ERROR }] }
      ],
      ["byYear.2024", { byYear: { 2024: "" } }, { byYear: { 2024: ERROR } }],
      [
        "byYear.2024.sum",
        { byYear: { 2024: { sum: "" } } },
        { byYear: { 2024: { sum: ERROR } } }
      ]
    ];

    const submit = async (
      name: string,
      initialValues: object,
      validate: () => object
    ): Promise<{
      getState: () => FormaState<object>;
      onSubmit: () => Promise<void>;
    }> => {
      const onSubmit = vi.fn(async () => undefined);
      let state: FormaState<object>;
      let actions: UseFormaMethods;

      render(
        <Forma.Provider
          initialValues={initialValues}
          validate={validate}
          onSubmit={onSubmit}
        >
          {(_state, _actions) => {
            state = _state;
            actions = _actions;
            return (
              <FieldController name={name}>{() => <input />}</FieldController>
            );
          }}
        </Forma.Provider>
      );
      await act(async () => {
        actions.submit();
      });

      return { getState: () => state, onSubmit };
    };

    it.each(CASES)(
      "should set the error of %s and stop the submit (%j, %j)",
      async (name, initialValues, errors) => {
        const { getState, onSubmit } = await submit(
          name,
          initialValues,
          () => errors
        );
        expect(getState().fields[name].error).toBe(ERROR);
        expect(onSubmit).not.toHaveBeenCalled();
      }
    );
  });

  describe("disabled and readonly", () => {
    type FormValues = { name: string };

    const INITIAL_VALUES: FormValues = { name: "Ann" };
    const LOADED_VALUES: FormValues = { name: "Bob" };
    const LOCKED: FormaMeta = { disabled: true, readonly: true };
    const UNLOCKED: FormaMeta = { disabled: false, readonly: false };

    const setUp = (
      meta: FormaMeta
    ): {
      // What the form and its field get on each render
      renders: { form: FormaMeta; field: FormaMeta }[];
      changeProps: (nextMeta: FormaMeta) => void;
      reset: (values?: FormValues) => void;
    } => {
      const renders: { form: FormaMeta; field: FormaMeta }[] = [];
      let actions: UseFormaMethods<FormValues>;

      const getForm = (props: FormaMeta): JSX.Element => (
        <Forma.Provider<FormValues>
          {...props}
          initialValues={INITIAL_VALUES}
          onSubmit={async () => undefined}
        >
          {({ disabled, readonly }, _actions) => {
            actions = _actions;
            return (
              <FieldController name="name">
                {({ disabledForm, readonlyForm }) => {
                  renders.push({
                    form: { disabled, readonly },
                    field: { disabled: disabledForm, readonly: readonlyForm }
                  });
                  return <input />;
                }}
              </FieldController>
            );
          }}
        </Forma.Provider>
      );

      const { rerender } = render(getForm(meta));
      renders.length = 0;

      return {
        renders,
        changeProps: nextMeta => rerender(getForm(nextMeta)),
        reset: values =>
          act(() => {
            actions.reset(values);
          })
      };
    };

    it.each([
      ["reset()", undefined],
      ["reset(values)", LOADED_VALUES]
    ])("should keep the form locked after %s", (_case, values) => {
      const { renders, reset } = setUp(LOCKED);
      reset(values);
      expect(renders.length).toBeGreaterThan(0);
      renders.forEach(({ form, field }) => {
        expect(form).toEqual(LOCKED);
        expect(field).toEqual(LOCKED);
      });
    });

    it("should use new props from the first render", () => {
      const { renders, changeProps } = setUp(LOCKED);
      changeProps(UNLOCKED);
      expect(renders[0]).toEqual({ form: UNLOCKED, field: UNLOCKED });
    });
  });

  it("should render children that are not a function", () => {
    render(
      <Forma.Provider onSubmit={async () => undefined}>
        {"Content" as unknown as ProviderProps["children"]}
      </Forma.Provider>
    );
    expect(screen.getByText("Content")).toBeDefined();
  });

  it("should not add setError if the context is created without it", () => {
    const method = (): (() => void) => vi.fn();
    const { Provider } = createFormaContext(formaReducer, {
      setValue: method,
      setValues: method,
      reset: method,
      focus: method,
      blur: method,
      registerField: method,
      unRegisterField: method,
      registerValidator: method,
      unRegisterValidator: method,
      submit: method,
      arrayMutators: () => ({
        push: vi.fn(),
        unshift: vi.fn(),
        remove: vi.fn(),
        update: vi.fn(),
        insert: vi.fn(),
        replace: vi.fn()
      })
    });
    const children = vi.fn(() => null);
    render(<Provider onSubmit={async () => undefined}>{children}</Provider>);
    expect(children).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.not.objectContaining({ setError: expect.anything() })
    );
  });
});
