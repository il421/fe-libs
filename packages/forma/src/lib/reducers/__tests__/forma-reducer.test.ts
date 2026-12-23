import {
  defaultFieldState,
  defaultState,
  FormaState
} from "../../forma-api.types";
import {
  ArraysMutatorsActions,
  BaseActions,
  FormActions,
  formaReducer
} from "../index";

const initialValues = { field1: "test", field2: true };
const state: FormaState<{ field1: string; field2: boolean }> = Object.freeze({
  ...defaultState,
  initialValues,
  values: initialValues
});

describe("form-reducer", () => {
  it("should set value correctly including field and form state", () => {
    const result = formaReducer()(state, {
      type: BaseActions.set_value,
      payload: { value: "test1", name: "field1" }
    });

    expect(result.fields.field1).toEqual({
      dirty: true,
      modified: true
    });

    expect(result.dirty).toBeFalsy(); // since the field is still unregistered
    expect(result.invalid).toBeFalsy();
    expect(result.initialValues).toEqual(initialValues);
    expect(result.values).toEqual({ field1: "test1", field2: true });
  });

  it("should set value correctly if value is nested object", () => {
    const initialValues = {
      field1: { arr1: [{ field2: { arr2: [{ value: "" }] } }] }
    };

    const state = Object.freeze({
      ...defaultState,
      initialValues,
      values: initialValues
    });

    const result = formaReducer<typeof initialValues>()(state, {
      type: BaseActions.set_value,
      payload: {
        value: "test1",
        name: "field1.arr1[0].field2.arr2[0].value"
      }
    });

    expect(result.values.field1.arr1[0].field2.arr2[0].value).toBe("test1");
  });

  it("should keep submitError as it is when values are set", () => {
    class ApiError extends Error {
      code = 422;
    }
    const submitError = new ApiError("Invalid");

    const result = formaReducer<typeof initialValues, ApiError>()(
      { ...state, submitError },
      { type: BaseActions.set_values, payload: { field1: "a" } }
    );

    expect(result.submitError).toBe(submitError);
    expect(result.values.field1).toBe("a");
  });

  it("should not change the previous state when values are set", () => {
    const prevState = {
      ...defaultState,
      values: { address: { city: "a" } },
      initialValues: { address: { city: "a" } }
    };
    formaReducer()(prevState, {
      type: BaseActions.set_values,
      payload: { "address.city": "b" }
    });
    expect(prevState.values).toEqual({ address: { city: "a" } });
    expect(prevState.fields).toEqual({});
  });

  it("should create a list for its first item, so more items can be added", () => {
    const withFirstItem = formaReducer()(defaultState, {
      type: BaseActions.set_value,
      payload: { name: "tags[0]", value: "first" }
    });
    const result = formaReducer()(withFirstItem, {
      type: BaseActions.set_array_mutator,
      payload: {
        type: ArraysMutatorsActions.push_item,
        name: "tags",
        value: "second"
      }
    });

    expect(result.values).toEqual({ tags: ["first", "second"] });
  });

  it("should set values correctly including field and form state", () => {
    const result = formaReducer()(state, {
      type: BaseActions.set_values,
      payload: { field1: "updatedValuesField1", field2: false }
    });

    expect(result.fields.field1).toEqual({
      dirty: true,
      modified: true
    });

    expect(result.fields.field2).toEqual({
      dirty: true,
      modified: true
    });

    expect(result.dirty).toBeFalsy();
    expect(result.invalid).toBeFalsy();
    expect(result.initialValues).toEqual(initialValues);
    expect(result.values).toEqual({
      field1: "updatedValuesField1",
      field2: false
    });
  });

  it("should register field with defaults state", () => {
    const result = formaReducer()(state, {
      type: BaseActions.register_field,
      payload: { name: "field1" }
    });

    expect(result.fields.field1).toEqual(defaultFieldState);
  });

  it("should register field if one has been un-register previously", () => {
    const resultFromRegister = formaReducer()(state, {
      type: BaseActions.register_field,
      payload: { name: "field1" }
    });

    expect(resultFromRegister.fields.field1).toEqual(defaultFieldState);

    const resultFromUnRegister = formaReducer()(resultFromRegister, {
      type: BaseActions.register_field,
      payload: { name: "field1", shouldUnregister: true }
    });

    expect(resultFromUnRegister.fields.field1).toEqual({
      ...defaultFieldState,
      registered: false
    });

    const resultFromAfterRegister = formaReducer()(resultFromUnRegister, {
      type: BaseActions.register_field,
      payload: { name: "field1" }
    });

    expect(resultFromAfterRegister.fields.field1).toEqual(defaultFieldState);
  });

  it("should register a nested field again under its full name", () => {
    const NESTED_FIELD = "address.city";
    const fields = {
      field1: defaultFieldState,
      [NESTED_FIELD]: { ...defaultFieldState, dirty: true, registered: false }
    };

    const result = formaReducer()(
      { ...state, fields },
      { type: BaseActions.register_field, payload: { name: NESTED_FIELD } }
    );

    expect(result.fields).toEqual({
      field1: defaultFieldState,
      [NESTED_FIELD]: { ...defaultFieldState, dirty: true }
    });
    expect(result.dirty).toBe(true);
  });

  it("should unregister a nested field under its full name", () => {
    const NESTED_FIELD = "address.city";
    const fields = {
      field1: defaultFieldState,
      [NESTED_FIELD]: { ...defaultFieldState, dirty: true }
    };

    const result = formaReducer()(
      { ...state, fields, dirty: true },
      {
        type: BaseActions.register_field,
        payload: { name: NESTED_FIELD, shouldUnregister: true }
      }
    );

    expect(result.fields).toEqual({
      field1: defaultFieldState,
      [NESTED_FIELD]: { ...defaultFieldState, dirty: true, registered: false }
    });
    expect(result.dirty).toBe(false);
  });

  it("should unregister field with correct state", () => {
    const resultFromRegister = formaReducer()(state, {
      type: BaseActions.register_field,
      payload: { name: "field1" }
    });

    // check for default state after field register
    expect(resultFromRegister.fields.field1).toEqual(defaultFieldState);

    const resultFromSet = formaReducer()(resultFromRegister, {
      type: BaseActions.set_value,
      payload: { name: "field1", value: "1" }
    });

    // check for dirty and modified states
    expect(resultFromSet.fields.field1).toEqual({
      ...defaultFieldState,
      dirty: true,
      modified: true
    });

    const resultFromError = formaReducer()(resultFromSet, {
      type: BaseActions.set_error,
      payload: { name: "field1", error: "1" }
    });

    // check for error
    expect(resultFromError.fields.field1).toEqual({
      ...defaultFieldState,
      dirty: true,
      modified: true,
      error: "1"
    });

    const resultFromUnregister = formaReducer()(resultFromError, {
      type: BaseActions.register_field,
      payload: { name: "field1", shouldUnregister: true }
    });

    // check for registered, all other states and value are kept
    expect(resultFromUnregister.fields.field1).toEqual({
      ...defaultFieldState,
      dirty: true,
      modified: true,
      error: "1",
      registered: false
    });
    expect(resultFromUnregister.values["field1"]).toBe("1");
  });

  it("should name field to be active", () => {
    const result = formaReducer()(state, {
      type: BaseActions.set_active,
      payload: { name: "field1", active: true }
    });

    expect(result.fields.field1.active).toBeTruthy();
  });

  it("should set a field error and make form to be invalid", () => {
    const result = formaReducer()(state, {
      type: BaseActions.set_error,
      payload: { name: "field1", error: "error" }
    });

    expect(result.fields.field1.error).toBe("error");
    expect(result.invalid).toBeTruthy();
  });

  it.each(["Required", undefined])(
    "should not change the state if the field error stays the same: %s",
    error => {
      const withField = {
        ...state,
        fields: { field1: { ...defaultFieldState, error } }
      };
      const result = formaReducer()(withField, {
        type: BaseActions.set_error,
        payload: { name: "field1", error }
      });
      expect(result).toBe(withField);
    }
  );

  it("should count the registered validators and keep them on reset", () => {
    const register = (
      prevState: typeof state,
      shouldUnregister?: boolean
    ): typeof state =>
      formaReducer<typeof initialValues>()(prevState, {
        type: BaseActions.register_validator,
        payload: { shouldUnregister }
      });

    const withTwo = register(register(state));
    expect(withTwo).toEqual({ ...state, inlineValidators: 2 });
    expect(register(withTwo, true).inlineValidators).toBe(1);

    const afterReset = formaReducer<typeof initialValues>()(withTwo, {
      type: BaseActions.reset_values,
      payload: undefined
    });
    expect(afterReset.inlineValidators).toBe(2);
  });

  it("should reset form state", () => {
    const result = formaReducer()(state, {
      type: BaseActions.reset_values,
      payload: undefined
    });

    expect(result).toEqual(state);
  });

  it("should set submit succeeded as true", () => {
    const preState = { ...state, isSubmitting: true, submitFailed: true };
    const result = formaReducer()(preState, {
      type: BaseActions.set_submit_succeeded,
      payload: true
    });

    expect(result).toEqual({
      ...preState,
      submitSucceeded: true,
      submitFailed: false,
      isSubmitting: false
    });
  });

  it("should set submit tried as true", () => {
    const preState = {
      ...state,
      triedToSubmit: false
    };

    const result = formaReducer()(preState, {
      type: BaseActions.set_tried_to_submit,
      payload: true
    });

    expect(result).toEqual({
      ...preState,
      triedToSubmit: true
    });
  });

  it("should set isSubmitting as true", () => {
    const preState = {
      ...state,
      isSubmitting: false
    };

    const result = formaReducer()(preState, {
      type: BaseActions.set_submitting,
      payload: true
    });

    expect(result).toEqual({
      ...preState,
      isSubmitting: true
    });
  });

  it("should set submitError, isSubmitting and submitFailed correctly", () => {
    const preState = {
      ...state,
      submitFailed: false,
      isSubmitting: true,
      submitError: undefined
    };

    const result = formaReducer()(preState, {
      type: BaseActions.set_submit_failed,
      payload: Error("Error")
    });

    expect(result).toEqual({
      ...preState,
      submitFailed: true,
      isSubmitting: false,
      submitError: Error("Error")
    });
  });

  it("should override the default shallow values comparison", () => {
    const preState = {
      ...state,
      submitFailed: false,
      isSubmitting: true,
      submitError: undefined
    };

    const resultFromRegister = formaReducer(() => false)(preState, {
      type: BaseActions.register_field,
      payload: { name: "field1" }
    });

    const result = formaReducer(() => false)(resultFromRegister, {
      type: BaseActions.set_value,
      payload: { name: "field1", value: "test" }
    });

    expect(result.dirty).toBeTruthy(); // not it is dirty even the value we set is executable the same
  });

  it.each([
    ["a registered field is registered again", "field1", false],
    ["an unknown field is unregistered", "field2", true]
  ])("should not change the state when %s", (_case, name, shouldUnregister) => {
    const registered = { ...state, fields: { field1: defaultFieldState } };
    const result = formaReducer()(registered, {
      type: BaseActions.register_field,
      payload: { name, shouldUnregister }
    });
    expect(result).toBe(registered);
  });

  it("should not change the state for an unknown action", () => {
    const action = { type: "unknown" } as unknown as FormActions<Error>;
    expect(formaReducer()(state, action)).toBe(state);
  });

  it("should use isEqual when values are set", () => {
    const result = formaReducer(() => true)(state, {
      type: BaseActions.set_values,
      payload: { field1: "changed" }
    });
    expect(result.values).toEqual({ ...initialValues, field1: "changed" });
    expect(result.fields.field1.dirty).toBe(false);
  });

  describe("dirty of the fields inside a set value", () => {
    type FormValues = {
      name: string;
      address: { city: string; zip: string };
      people: { email: string }[];
    };

    const CITY = "address.city";
    const EMAIL = "people[0].email";
    const FIELD_NAMES = ["name", CITY, "address.zip", EMAIL];
    const INITIAL_VALUES: FormValues = {
      name: "Ann",
      address: { city: "Auckland", zip: "1010" },
      people: [{ email: "ann" }]
    };
    const SAVED_ADDRESS = { city: "Wellington", zip: "1010" };
    const nestedState: FormaState<FormValues> = {
      ...defaultState,
      values: INITIAL_VALUES,
      initialValues: INITIAL_VALUES,
      fields: Object.fromEntries(
        FIELD_NAMES.map(name => [name, defaultFieldState])
      )
    };

    const getDirtyFields = ({ fields }: FormaState<FormValues>): string[] =>
      FIELD_NAMES.filter(name => fields[name].dirty);

    it.each<[string, FormActions<Error>, string[]]>([
      [
        "set_values with an object",
        {
          type: BaseActions.set_values,
          payload: { ...INITIAL_VALUES, address: SAVED_ADDRESS }
        },
        [CITY]
      ],
      [
        "set_value with an object",
        {
          type: BaseActions.set_value,
          payload: { name: "address", value: SAVED_ADDRESS }
        },
        [CITY]
      ],
      [
        "set_values with a list",
        {
          type: BaseActions.set_values,
          payload: { ...INITIAL_VALUES, people: [{ email: "bob" }] }
        },
        [EMAIL]
      ],
      [
        "set_values with the same values",
        { type: BaseActions.set_values, payload: INITIAL_VALUES },
        []
      ]
    ])(
      "should mark only the changed fields after %s",
      (_case, action, dirtyFields) => {
        const result = formaReducer<FormValues>()(nestedState, action);
        expect(getDirtyFields(result)).toEqual(dirtyFields);
        expect(result.dirty).toBe(dirtyFields.length > 0);
      }
    );

    it("should not be dirty after the initial object is set back", () => {
      const withNewCity = formaReducer<FormValues>()(nestedState, {
        type: BaseActions.set_value,
        payload: { name: CITY, value: "Wellington" }
      });
      expect(withNewCity.dirty).toBe(true);

      const result = formaReducer<FormValues>()(withNewCity, {
        type: BaseActions.set_values,
        payload: INITIAL_VALUES
      });
      expect(getDirtyFields(result)).toEqual([]);
      expect(result.dirty).toBe(false);
    });

    it("should use isEqual", () => {
      const isEqual = (prevValue: unknown, value: unknown): boolean =>
        JSON.stringify(prevValue).toLowerCase() ===
        JSON.stringify(value).toLowerCase();

      const result = formaReducer<FormValues>(isEqual)(nestedState, {
        type: BaseActions.set_value,
        payload: { name: "address", value: { city: "AUCKLAND", zip: "1010" } }
      });
      expect(result.values.address.city).toBe("AUCKLAND");
      expect(result.dirty).toBe(false);
    });
  });
});
