# Forma architecture

How forma is built inside: which part uses which, and how data moves. Read it before you change the library. For how to use forma, see the [README](./README.md).

- [The idea in one picture](#the-idea-in-one-picture)
- [Composition: what is built on what](#composition-what-is-built-on-what)
- [The form state](#the-form-state)
- [State flow: from an input back to the screen](#state-flow-from-an-input-back-to-the-screen)
- [The life of a field](#the-life-of-a-field)
- [Validation](#validation)
- [Submit](#submit)
- [Spies: who renders when](#spies-who-renders-when)
- [Rules for changing forma](#rules-for-changing-forma)
- [Where to look](#where-to-look)

## The idea in one picture

There is one state, in one reducer, inside `Forma.Provider`. Everything else reads it from the React context and changes it by calling an action.

```mermaid
flowchart LR
  subgraph ui [In your form]
    components[Components]
  end
  hooks[Hooks]
  subgraph provider [Forma.Provider]
    context[Context<br/>state + actions]
    reducer[Reducer<br/>formaReducer]
  end

  components -- use --> hooks
  hooks -- read state,<br/>call actions --> context
  context -- dispatch --> reducer
  reducer -- new state --> context
```

| Layer      | Folder or file                          | Its only job                                                         |
| ---------- | --------------------------------------- | -------------------------------------------------------------------- |
| Components | `src/lib/components`                    | Turn a hook into JSX. Almost no logic of their own.                  |
| Hooks      | `src/lib/hooks`                         | Read the context for one field or for the form, and register fields. |
| Context    | `forma-context.tsx`                     | Holds the state, builds the actions, runs `validate` and `onSubmit`. |
| Actions    | `src/lib/actions`                       | Turn a call such as `setValue(name, value)` into a dispatch.         |
| Reducers   | `src/lib/reducers`                      | The only place that makes a new state.                               |
| Utils      | `forma-api.utils.ts`, `native-utils.ts` | Compare values, read and write by path, flatten errors.              |

`Forma.tsx` connects them: `createFormaContext(formaReducer, methods)`.

## Composition: what is built on what

An arrow means "is built on". A change in a box reaches everything that points to it.

**Fields you can edit**

```mermaid
flowchart TD
  FieldController --> useFieldRegister
  FieldController --> useFieldContext
  FieldArray --> useFieldArray
  useFieldArray --> useFieldRegister
  useFieldArray --> useFieldContext
  useFieldRegister --> useFieldNotifier
  useFieldNotifier --> useFormaSubscription
  useFieldRegister --> useFormaContext
  useFieldContext --> useFormaContext
  useFormaSubscription --> useFormaContext
```

**Parts that only read, and the validator**

```mermaid
flowchart TD
  FieldCondition --> FieldSpy
  FieldError --> FieldSpy
  FieldError -- triedToSubmit --> useFormaSubscription
  FieldSpy --> useFieldMetaSubscription
  useFieldMetaSubscription --> useFieldContext
  FormaSpy --> useFormaSubscription
  FormaValidator --> useFormaInternalValidator
  useFormaInternalValidator --> useFormaSubscription
  useFormaInternalValidator --> useFormaValidatorRegister
  useFieldContext --> useFormaContext
  useFormaSubscription --> useFormaContext
  useFormaValidatorRegister --> useFormaContext
```

The shared parts, from the most used:

| Base part              | What it gives                                           | Who depends on it                                    |
| ---------------------- | ------------------------------------------------------- | ---------------------------------------------------- |
| `useFormaContext`      | `state` and `actions`                                   | Everything                                           |
| `useFieldContext`      | The value, the meta and the setters of one field        | `FieldController`, `FieldArray`, `FieldSpy`          |
| `useFormaSubscription` | The parts of the form state you subscribed to           | `FormaSpy`, `FieldError`, `FormaValidator`, `notify` |
| `useFieldRegister`     | Adds the field to the state, and calls `notify`         | `FieldController`, `FieldArray`                      |
| `FieldSpy`             | Renders only when its value or its subscriptions change | `FieldError`, `FieldCondition`                       |

`useFieldNotifier`, `useFormaValidatorRegister`, `useFormaSubmit` and `useFormaValidate` are internal. The package does not export them.

## The form state

| Part                                             | What it holds                                                                                        |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `values`                                         | The values, nested: `{ address: { city: "Auckland" } }`                                              |
| `initialValues`                                  | What the values are compared with for `dirty`. `reset(values)` replaces them.                        |
| `fields`                                         | The meta of each field, flat, by its full name: `fields["address.city"]`, `fields["people[0].name"]` |
| `dirty`, `invalid`                               | Calculated from `fields` on each change                                                              |
| `triedToSubmit`, `isSubmitting`                  | Start of a submit                                                                                    |
| `submitSucceeded`, `submitFailed`, `submitError` | Result of a submit. `submitError` stays until the next error or a reset.                             |
| `inlineValidators`                               | How many `FormaValidator`s are in the form                                                           |
| `disabled`, `readonly`                           | Not in the reducer. The Provider adds them from its props.                                           |

The meta of one field is `registered`, `dirty`, `modified` (its value was set), `touched` (it had the focus), `active` (it has the focus) and `error`.

Two things to know:

- **`values` is nested, `fields` is flat.** Code that changes a value by path must also think about the fields inside it and around it. That is what `updateInnerFields` and `removeItemFields` are for.
- **A field that is no longer on the page stays in `fields`** with `registered: false`, and keeps its value and its error. It does not count for `dirty`, but its error still counts for `invalid`.

## State flow: from an input back to the screen

What happens when a user types in a field that has a `validate`:

```mermaid
sequenceDiagram
  actor User
  participant Field as FieldController
  participant Reducer as formaReducer
  participant Provider as Forma.Provider
  participant Others as Spies and validator

  User->>Field: types "Ann"
  Field->>Reducer: setFieldValue, then set_value
  Reducer->>Provider: new values, dirty, modified
  Provider->>Field: render with the new value
  Provider->>Others: render if they subscribed to it
  Note over Field,Others: After the render, the effects run
  Field->>Field: notify(field, value)
  Others->>Others: onChange(value)
  Others->>Reducer: validate(values), then set_error for each field
  Reducer->>Provider: new errors and invalid, if any error changed
  Provider->>Field: render again
```

- One change can mean **two renders**: one with the new value, one with the new errors. If no error changed, the reducer returns the same state and there is no second render.
- **`notify` runs before the new errors arrive.** Its `getState()` has the new values, but the errors from before the change.
- Every action follows this path. There is no other way to change the state.

## The life of a field

`useFieldRegister` does this for `FieldController` and `FieldArray`.

```mermaid
flowchart LR
  new([Not in fields]) -- mounts --> registered[Registered]
  registered -- unmounts,<br/>or gets a new name --> unregistered[Unregistered]
  unregistered -- mounts again --> registered
  registered -- "reset, or its<br/>list is reordered" --> new
  unregistered -- "reset, or its<br/>list is reordered" --> new
```

- **Unregistered** keeps the entry in `fields` and the value in `values`. A field that comes back finds both.
- **Not in fields** after a reset or a reordered list means the entry is deleted. If the field is still on the page, it registers again at once, with a clean meta.
- In a list, the names are positions (`tags[0]`, `tags[1]`). When an item is added first, inserted, removed, or the list is replaced, the old meta would belong to the wrong item, so the item fields are removed and register again. Adding at the end and updating keep them.

## Validation

There are two ways to validate. Use **only one** in a form.

```mermaid
flowchart TD
  A["validate on Forma.Provider<br/>(useFormaValidate)"] --> R
  B["FormaValidator<br/>(useFormaInternalValidator)"] --> R
  R["Runs when the values, the number of fields<br/>or the validate function change"] --> F["Flatten the result:<br/>{ address: { city } } to address.city"]
  F --> E["set_error for every field,<br/>undefined when it is valid"]
  E --> Q{Did the error change?}
  Q -- no --> S[Same state, no render]
  Q -- yes --> N[New state, new invalid]
```

- Each validator sets the error of **every** field. Two validators overwrite each other, and two that disagree never stop.
- `FormaValidator` registers itself in the state (`inlineValidators`), as a field does. The Provider reads the count, and in development warns in the console when there is more than one validator.
- An inline `validate` is a new function on each render, so it runs on each render. That is fine, because the same error gives the same state.
- An error in the state is not always shown. `FieldError` shows it after a submit, or when the field was changed and lost the focus, or at once with `validateOnInitialize`. The rule is in `getFieldErrorMessage`.

## Submit

```mermaid
flowchart TD
  A["submit()"] --> B["triedToSubmit: true<br/>isSubmitting: true"]
  B --> C{invalid?}
  C -- yes --> D["isSubmitting: false<br/>onSubmit is not called"]
  C -- no --> E["onSubmit(values, actions)"]
  E -- resolves --> F["submitSucceeded: true<br/>submitFailed: false<br/>isSubmitting: false"]
  E -- rejects or throws --> G["submitFailed: true<br/>submitError: the error<br/>submitSucceeded: false<br/>isSubmitting: false"]
```

- `submit()` only changes the state. An effect in the Provider (`useFormaSubmit`) sees the change and calls `onSubmit`.
- `triedToSubmit` stays `true` until a reset. This is why every error is visible after the first try.

## Spies: who renders when

Every part of forma reads the same context, so React runs them all on every change. The spies are different: they keep their children in `useMemo` and render them again only when something they subscribed to changed.

| Part              | Renders its children when                                                                           |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| `Forma.Provider`  | Anything in the state changes                                                                       |
| `FieldController` | Anything in the state changes                                                                       |
| `FieldArray`      | Anything in the state changes                                                                       |
| `FieldSpy`        | Its value changes, or a meta key in `subscriptions`                                                 |
| `FieldError`      | Anything in the state changes, because the message inside its `FieldSpy` also reads `triedToSubmit` |
| `FieldCondition`  | The value of the field in `when` changes                                                            |
| `FormaSpy`        | A form key in `subscriptions` changes, or any of them when there are no `subscriptions`             |

**This is by design.** A spy does not see a change it did not subscribe to, and that includes a new `children` function. Anything else from outside must go into a component inside `children`, with its own hook. `FieldError` does this for `triedToSubmit`.

## Rules for changing forma

1. **Read the composition first.** Find the part in the diagrams above, and everything that points to it.
2. **Fix the base part, not the part where you saw the problem.** If `FieldError` is wrong, look at how it uses `FieldSpy`. Never replace a base component with a copy of its logic.
3. **Do not change what a spy subscribes to.** Rendering only on its subscriptions is its purpose.
4. **The state changes only in the reducer.** If nothing changed, return the same state object.
5. **The context has only `state` and `actions`.** To share something new inside the library, put it in the state, as `inlineValidators` does.
6. **`disabled` and `readonly` belong to the props.** They are not state that an action can change.
7. **One validator in a form.** Warn about a second one, do not support it.
8. **Forma compares basic values**: primitives, dates by day, lists in any order, plain objects. Other types are for `isEqual`.
9. **New features go to [backlog.md](../../backlog.md)**, not into a bug fix.
10. **Tests**: write the failing test first, in the test file named after the source file. Coverage must stay at 100%.

To see a problem, use the forma tab of the [playground](../../playground). Its URL keeps the settings, so you can share the exact case.

### What a good request says

- **The part**: for example `FieldError`, or `useFieldRegister` if the problem is in the base.
- **What you do and what you see**, or a playground link.
- **What must stay as it is**: for example "`FieldSpy` must not change".

## Where to look

| You see a problem with                          | Start here                                                            |
| ----------------------------------------------- | --------------------------------------------------------------------- |
| A value that is not saved, or saved wrongly     | `set_value` in `forma-reducer.ts`, then `setByPath`                   |
| `dirty` that is wrong                           | `isFieldEqual`, `updateInnerFields`                                   |
| `invalid`, or an error that is missing          | `useFormaValidate` or `useFormaInternalValidator`, then `set_error`   |
| An error that shows too early or too late       | `getFieldErrorMessage`, then `FieldError`                             |
| Something that does not render                  | Its subscriptions: `useFormaSubscription`, `useFieldMetaSubscription` |
| A field that forgets or keeps its state         | `useFieldRegister`, then `register_field`                             |
| List items that mix up                          | `forma-arrays-reducer.ts`, `removeItemFields`                         |
| `notify` that is called too often or not at all | `useFieldNotifier`                                                    |
| A submit that hangs or loses its error          | `useFormaSubmit`                                                      |
