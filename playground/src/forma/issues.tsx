import {
  FieldArray,
  FieldCondition,
  FieldController,
  FieldError,
  FieldSpy,
  Forma,
  FormaSpy,
  FormaValidator
} from "@fe-libs/forma";
import {
  Component,
  type ComponentType,
  type FormEvent,
  type JSX,
  type ReactNode,
  useRef,
  useState
} from "react";

const FIELD = {
  city: "city",
  country: "country",
  email: "email",
  file: "file",
  name: "name",
  nestedCity: "address.city",
  names: "names",
  firstName: "names[0]",
  period: "period",
  tags: "tags",
  firstTag: "tags[0]"
} as const;

const LABEL = {
  name: "Name",
  email: "Email",
  submit: "Submit"
} as const;

const ERROR = {
  required: "Required",
  short: "Too short",
  taken: "Already taken"
} as const;

const CITY = "Auckland";
const PERSON = "Ann";
const OTHER_PERSON = "Bob";
const TAG = "red";
const OTHER_TAG = "blue";
const NONE = "none";
const MIN_NAME_LENGTH = 3;
const RENDER_LIMIT = 100;
const START = new Date(2026, 0, 1);
const LATER_START = new Date(2027, 0, 1);

const save = async (): Promise<void> => undefined;

interface NameForm {
  name: string;
}

const validateName = ({ name }: NameForm): object => {
  if (!name) return { name: ERROR.required };
  return name.length < MIN_NAME_LENGTH ? { name: ERROR.short } : {};
};

// Shared parts of the forms

const onFormSubmit =
  (submit: () => void) =>
  (event: FormEvent): void => {
    event.preventDefault();
    submit();
  };

const show = (value: unknown): string =>
  value === undefined ? String(value) : JSON.stringify(value);

const Facts = ({ items }: { items: Record<string, unknown> }): JSX.Element => (
  <dl className="facts">
    {Object.entries(items).map(([name, value]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{show(value)}</dd>
      </div>
    ))}
  </dl>
);

const TextField = ({
  name,
  label
}: {
  name: string;
  label: string;
}): JSX.Element => (
  <label>
    {label}
    <FieldController<string> name={name}>
      {({
        value,
        setFieldValue,
        focusField,
        blurField,
        disabledForm,
        readonlyForm
      }) => (
        <input
          value={value ?? ""}
          disabled={disabledForm}
          readOnly={readonlyForm}
          onChange={event => setFieldValue(event.target.value)}
          onFocus={focusField}
          onBlur={blurField}
        />
      )}
    </FieldController>
  </label>
);

export class CrashView extends Component<
  { children: ReactNode },
  { error?: Error }
> {
  state: { error?: Error } = {};

  static getDerivedStateFromError = (error: Error): { error: Error } => ({
    error
  });

  render = (): ReactNode =>
    this.state.error ? (
      <p className="problem">The form crashed: {this.state.error.message}</p>
    ) : (
      this.props.children
    );
}

interface RenderLimit {
  isOver: () => boolean;
  restart: () => void;
}

// Counts the renders since the last click or key press, and stops an endless loop
const useRenderLimit = (): RenderLimit => {
  const renders = useRef(0);
  return {
    isOver: () => {
      renders.current += 1;
      return renders.current > RENDER_LIMIT;
    },
    restart: () => {
      if (renders.current <= RENDER_LIMIT) renders.current = 0;
    }
  };
};

const Stopped = (): JSX.Element => (
  <p className="problem">
    Stopped: the form rendered {RENDER_LIMIT} times without any action from you.
  </p>
);

// The forms. Each card shows the code of its form from here

const InlineValidate = (): JSX.Element => {
  const { isOver, restart } = useRenderLimit();
  return (
    <div onInput={restart}>
      <Forma.Provider<{ email: string }>
        initialValues={{ email: "" }}
        onSubmit={save}
      >
        {(state, actions) => {
          if (isOver()) return <Stopped />;
          return (
            <form onSubmit={onFormSubmit(actions.submit)}>
              <FormaValidator<{ email: string }>
                validate={values => ({
                  email: !values.email ? ERROR.required : undefined
                })}
              />
              <TextField name={FIELD.email} label={LABEL.email} />
              <Facts items={{ invalid: state.invalid }} />
            </form>
          );
        }}
      </Forma.Provider>
    </div>
  );
};

const SetBeforeShown = (): JSX.Element => {
  const [shown, setShown] = useState<string>();
  const { isOver, restart } = useRenderLimit();
  return (
    <div onClickCapture={restart} onInput={restart}>
      <Forma.Provider
        initialValues={{ city: "", address: { city: "" } }}
        onSubmit={save}
      >
        {(state, actions) => {
          if (isOver()) return <Stopped />;
          return (
            <>
              {[FIELD.city, FIELD.nestedCity].map(name => (
                <p key={name}>
                  <button onClick={() => actions.setValue(name, CITY)}>
                    Set {name}
                  </button>{" "}
                  <button onClick={() => setShown(name)}>Show {name}</button>
                </p>
              ))}
              {shown && <TextField key={shown} name={shown} label={shown} />}
              <Facts items={{ values: state.values }} />
            </>
          );
        }}
      </Forma.Provider>
    </div>
  );
};

const ListWithoutValue = (): JSX.Element => (
  <Forma.Provider<{ tags?: string[] }> initialValues={{}} onSubmit={save}>
    {(state, actions) => (
      <>
        <button onClick={() => actions.setValue(FIELD.firstTag, TAG)}>
          Set tags[0]
        </button>
        <FieldArray<string> name={FIELD.tags}>
          {(names, { push }) => (
            <>
              <button onClick={() => push(OTHER_TAG)}>Push a tag</button>
              <Facts items={{ "tags in values": state.values.tags, names }} />
            </>
          )}
        </FieldArray>
      </>
    )}
  </Forma.Provider>
);

class DueDate {
  constructor(private readonly date: Date) {}
  format(): string {
    return this.date.toDateString();
  }
}

const ObjectInValues = (): JSX.Element => (
  <Forma.Provider
    initialValues={{ name: "", due: new DueDate(START) }}
    onSubmit={save}
  >
    {state => (
      <>
        <TextField name={FIELD.name} label={LABEL.name} />
        <p>Due: {state.values.due.format()}</p>
      </>
    )}
  </Forma.Provider>
);

const FunctionInValues = (): JSX.Element => (
  <Forma.Provider
    initialValues={{ name: "", onDone: (): void => undefined }}
    onSubmit={save}
  >
    {() => <TextField name={FIELD.name} label={LABEL.name} />}
  </Forma.Provider>
);

const SyncThrow = (): JSX.Element => (
  <Forma.Provider
    onSubmit={() => {
      throw new Error("You are not signed in");
    }}
  >
    {(state, actions) => (
      <>
        <button onClick={actions.submit}>{LABEL.submit}</button>
        <Facts items={{ submitFailed: state.submitFailed }} />
      </>
    )}
  </Forma.Provider>
);

const LateFieldError = (): JSX.Element => (
  <Forma.Provider<NameForm>
    initialValues={{ name: "" }}
    validate={validateName}
    onSubmit={save}
  >
    {(state, actions) => (
      <form onSubmit={onFormSubmit(actions.submit)}>
        <TextField name={FIELD.name} label={LABEL.name} />
        <button>{LABEL.submit}</button>
        <p>
          FieldError shows:{" "}
          <FieldError name={FIELD.name} validateOnInitialize={false}>
            {error => <strong>{error ?? NONE}</strong>}
          </FieldError>
        </p>
        <Facts
          items={{
            "error in the form state": state.fields[FIELD.name]?.error,
            triedToSubmit: state.triedToSubmit
          }}
        />
      </form>
    )}
  </Forma.Provider>
);

const OldFieldMessage = (): JSX.Element => (
  <Forma.Provider<NameForm>
    initialValues={{ name: "" }}
    validate={validateName}
    onSubmit={save}
  >
    {state => (
      <>
        <TextField name={FIELD.name} label={LABEL.name} />
        <p>
          FieldSpy shows:{" "}
          <FieldSpy<string> name={FIELD.name} subscriptions={{ error: true }}>
            {(_value, meta) => <strong>{meta?.error ?? NONE}</strong>}
          </FieldSpy>
        </p>
        <Facts
          items={{ "error in the form state": state.fields[FIELD.name]?.error }}
        />
      </>
    )}
  </Forma.Provider>
);

const OldFormMessage = (): JSX.Element => {
  const attempts = useRef(0);
  return (
    <Forma.Provider
      onSubmit={async () => {
        attempts.current += 1;
        throw new Error(`Error ${attempts.current}`);
      }}
    >
      {(state, actions) => (
        <>
          <button onClick={actions.submit}>{LABEL.submit}</button>
          <p>
            FormaSpy shows:{" "}
            <FormaSpy subscriptions={{ submitError: true }}>
              {({ submitError }) => (
                <strong>{submitError?.message ?? NONE}</strong>
              )}
            </FormaSpy>
          </p>
          <Facts
            items={{
              "submitError in the form state": state.submitError?.message
            }}
          />
        </>
      )}
    </Forma.Provider>
  );
};

const validateTags = ({ tags }: { tags: string[] }): object => ({
  tags: tags.map(tag => (tag ? undefined : ERROR.required))
});

const ListItemErrors = (): JSX.Element => {
  const [submitted, setSubmitted] = useState<unknown>();
  return (
    <Forma.Provider<{ tags: string[] }>
      initialValues={{ tags: [""] }}
      validate={validateTags}
      onSubmit={async values => setSubmitted(values)}
    >
      {(state, actions) => (
        <form onSubmit={onFormSubmit(actions.submit)}>
          <FieldArray<string> name={FIELD.tags}>
            {names => (
              <>
                {names.map(name => (
                  <TextField key={name} name={name} label={name} />
                ))}
              </>
            )}
          </FieldArray>
          <button>{LABEL.submit}</button>
          <Facts
            items={{
              "validate returns": validateTags(state.values),
              "error of tags[0]": state.fields[FIELD.firstTag]?.error,
              invalid: state.invalid,
              "onSubmit received": submitted
            }}
          />
        </form>
      )}
    </Forma.Provider>
  );
};

const SetThenSubmit = (): JSX.Element => {
  const [submitted, setSubmitted] = useState<unknown>();
  return (
    <Forma.Provider<NameForm>
      initialValues={{ name: PERSON }}
      validate={validateName}
      onSubmit={async values => setSubmitted(values)}
    >
      {(state, actions) => (
        <form onSubmit={onFormSubmit(actions.submit)}>
          <TextField name={FIELD.name} label={LABEL.name} />
          <button>{LABEL.submit}</button>{" "}
          <button
            type="button"
            onClick={() => {
              actions.setValue(FIELD.name, "");
              actions.submit();
            }}
          >
            Clear the name and submit
          </button>
          <Facts
            items={{ invalid: state.invalid, "onSubmit received": submitted }}
          />
        </form>
      )}
    </Forma.Provider>
  );
};

const RemovedItemError = (): JSX.Element => (
  <Forma.Provider
    initialValues={{ names: [PERSON, OTHER_PERSON] }}
    onSubmit={save}
  >
    {(state, actions) => (
      <>
        <button onClick={() => actions.setError(FIELD.firstName, ERROR.taken)}>
          Set an error on the first name
        </button>
        <FieldArray<string> name={FIELD.names}>
          {(names, { remove }) => (
            <>
              {names.map((name, index) => (
                <p key={name}>
                  <TextField name={name} label={name} />{" "}
                  <button onClick={() => remove(index)}>Remove</button>{" "}
                  <span className="problem">{state.fields[name]?.error}</span>
                </p>
              ))}
            </>
          )}
        </FieldArray>
        <Facts items={{ names: state.values.names, invalid: state.invalid }} />
      </>
    )}
  </Forma.Provider>
);

const NotifyFields = (): JSX.Element => {
  const [notified, setNotified] = useState<string[]>([]);
  return (
    <Forma.Provider
      initialValues={{ name: "", address: { city: "" }, tags: [""] }}
      notify={({ field }) => setNotified(all => [...all, field])}
      onSubmit={save}
    >
      {state => (
        <>
          {[FIELD.name, FIELD.nestedCity, FIELD.firstTag].map(name => (
            <TextField key={name} name={name} label={name} />
          ))}
          <Facts
            items={{ values: state.values, "notify was called for": notified }}
          />
        </>
      )}
    </Forma.Provider>
  );
};

const ResetDisabled = (): JSX.Element => (
  <Forma.Provider
    initialValues={{ name: PERSON }}
    disabled
    readonly
    onSubmit={save}
  >
    {(state, actions) => (
      <>
        <TextField name={FIELD.name} label={LABEL.name} />{" "}
        <button onClick={() => actions.reset()}>Reset</button>
        <Facts items={{ disabled: state.disabled, readonly: state.readonly }} />
      </>
    )}
  </Forma.Provider>
);

const HiddenFields = (): JSX.Element => {
  const [hidden, setHidden] = useState<string[]>([]);
  return (
    <Forma.Provider
      initialValues={{ city: "", address: { city: "" } }}
      onSubmit={save}
    >
      {state => (
        <>
          {[FIELD.city, FIELD.nestedCity]
            .filter(name => !hidden.includes(name))
            .map(name => (
              <p key={name}>
                <TextField name={name} label={name} />{" "}
                <button onClick={() => setHidden(all => [...all, name])}>
                  Hide {name}
                </button>
              </p>
            ))}
          <Facts
            items={{
              dirty: state.dirty,
              "city registered": state.fields[FIELD.city]?.registered,
              "address.city registered":
                state.fields[FIELD.nestedCity]?.registered
            }}
          />
        </>
      )}
    </Forma.Provider>
  );
};

const NestedSetValues = (): JSX.Element => (
  <Forma.Provider initialValues={{ address: { city: "" } }} onSubmit={save}>
    {(state, actions) => (
      <>
        <TextField name={FIELD.nestedCity} label={FIELD.nestedCity} />{" "}
        <button onClick={() => actions.setValues({ address: { city: CITY } })}>
          Call setValues
        </button>
        <Facts items={{ values: state.values, dirty: state.dirty }} />
      </>
    )}
  </Forma.Provider>
);

const DateInObject = (): JSX.Element => (
  <Forma.Provider initialValues={{ period: { start: START } }} onSubmit={save}>
    {state => (
      <FieldController<{ start: Date }> name={FIELD.period}>
        {({ setFieldValue }) => (
          <>
            <button onClick={() => setFieldValue({ start: LATER_START })}>
              Move the start to 2027
            </button>
            <Facts
              items={{
                "initial start":
                  state.initialValues.period.start.toDateString(),
                "start now": state.values.period.start.toDateString(),
                dirty: state.dirty
              }}
            />
          </>
        )}
      </FieldController>
    )}
  </Forma.Provider>
);

const FileField = (): JSX.Element => {
  const [notified, setNotified] = useState(0);
  return (
    <Forma.Provider<{ file?: File }>
      initialValues={{}}
      notify={() => setNotified(count => count + 1)}
      onSubmit={save}
    >
      {state => (
        <FieldController<File> name={FIELD.file}>
          {({ setFieldValue }) => (
            <>
              <input
                type="file"
                aria-label="File"
                onChange={({ target }) => {
                  if (target.files?.[0]) setFieldValue(target.files[0]);
                }}
              />
              <Facts
                items={{
                  "file in values": state.values.file?.name,
                  "notify calls": notified
                }}
              />
            </>
          )}
        </FieldController>
      )}
    </Forma.Provider>
  );
};

const OldConditionContent = (): JSX.Element => (
  <Forma.Provider
    initialValues={{ name: PERSON, country: "nz" }}
    onSubmit={save}
  >
    {state => (
      <>
        <TextField name={FIELD.name} label={LABEL.name} />
        <p>
          Inside FieldCondition:{" "}
          <FieldCondition when={FIELD.country} is="nz">
            <strong>Hello {state.values.name}</strong>
          </FieldCondition>
        </p>
        <p>
          Outside FieldCondition: <strong>Hello {state.values.name}</strong>
        </p>
      </>
    )}
  </Forma.Provider>
);

const ChangedName = (): JSX.Element => {
  const [name, setName] = useState("home");
  const [notified, setNotified] = useState<string[]>([]);
  return (
    <Forma.Provider
      initialValues={{ home: "09 111", work: "09 222" }}
      notify={({ field }) => setNotified(all => [...all, field])}
      onSubmit={save}
    >
      {state => (
        <>
          <TextField name={name} label={`${name} phone`} />{" "}
          <button onClick={() => setName("work")}>Show the work phone</button>
          <Facts
            items={{
              "home registered": state.fields["home"]?.registered,
              "work registered": state.fields["work"]?.registered,
              values: state.values,
              "notify was called for": notified
            }}
          />
        </>
      )}
    </Forma.Provider>
  );
};

export interface Issue {
  title: string;
  // Exact text from forma's README
  readme?: string;
  steps: string[];
  claim: string;
  forms: ComponentType[];
  command?: string;
}

export const groups: { name: string; issues: Issue[] }[] = [
  {
    name: "Freezes or crashes",
    issues: [
      {
        title: "FormaValidator with an inline validate renders forever",
        readme:
          "Use it as a declarative alternative to passing `validate` directly to `Forma.Provider`",
        steps: ["Open this card. Don't click or type anything."],
        claim:
          "The form keeps rendering by itself. The README example passes validate inline, like this form.",
        forms: [InlineValidate]
      },
      {
        title:
          "A nested field that gets a value before it is shown renders forever",
        readme: "Supports dot-notation and bracket-notation for nested paths",
        steps: [
          'Press "Set city", then "Show city". This plain name works.',
          'Press "Set address.city", then "Show address.city".'
        ],
        claim: "The nested field makes the form render without end.",
        forms: [SetBeforeShown]
      },
      {
        title: "Setting tags[0] on an empty form creates an object, not a list",
        readme: "Supports dot-notation and bracket-notation for nested paths",
        steps: [
          'Press "Set tags[0]" and look at "tags in values".',
          'Press "Push a tag".'
        ],
        claim: "tags becomes an object, and the push crashes the form.",
        forms: [ListWithoutValue]
      },
      {
        title: "Class instances and functions in the values break the form",
        steps: [
          "First form: its values contain a class instance with a format method. Type a letter in Name.",
          "Second form: its values contain a function. Type a letter in Name."
        ],
        claim:
          "The first form crashes because format is gone. The second crashes because a function can't be copied.",
        forms: [ObjectInValues, FunctionInValues]
      },
      {
        title:
          "An error thrown before onSubmit returns a promise crashes the form",
        readme: "`true` if the last `onSubmit` call threw or rejected.",
        steps: ['Press "Submit".'],
        claim: "The form crashes instead of setting submitFailed to true.",
        forms: [SyncThrow]
      }
    ]
  },
  {
    name: "Wrong errors or validation",
    issues: [
      {
        title: "FieldError is one step behind",
        readme:
          "Otherwise the error is shown only after the field has been modified and blurred, or after the first submission attempt.",
        steps: [
          'Leave Name empty and press "Submit". Compare FieldError with the form state.',
          "Type one letter, then type three or more."
        ],
        claim:
          "Nothing shows after Submit. Then each message arrives one letter too late.",
        forms: [LateFieldError]
      },
      {
        title: "FieldSpy and FormaSpy keep an old message",
        readme:
          "Subscribes to form-level state and re-renders only when one of the subscribed slices changes.",
        steps: [
          "First form: type one letter in Name.",
          'Second form: press "Submit" twice.'
        ],
        claim:
          "The form state has the new message, but the spy shows the old one.",
        forms: [OldFieldMessage, OldFormMessage]
      },
      {
        title: "Errors for a list of simple values are lost",
        readme:
          "Nested objects and arrays are supported and are flattened internally.",
        steps: [
          'Compare what validate returns with "error of tags[0]".',
          'Leave the tag empty and press "Submit".'
        ],
        claim: "The form counts as valid, and onSubmit gets the empty tag.",
        forms: [ListItemErrors]
      },
      {
        title: "setValue followed by submit() checks the old errors",
        readme: "then calls `onSubmit` if the form is valid.",
        steps: [
          'Press "Clear the name and submit".',
          'To compare, press "Start again", clear the name by hand and press "Submit".'
        ],
        claim:
          "The button sends an empty name to onSubmit. By hand, the form stops it.",
        forms: [SetThenSubmit]
      },
      {
        title: "The error of a removed list item stays",
        steps: [
          'Press "Set an error on the first name". It uses setError, as you might after a server reply.',
          "Remove the first name.",
          "Remove the other name too."
        ],
        claim:
          "The error moves to Bob. With no names left, the form is still invalid.",
        forms: [RemovedItemError]
      }
    ]
  },
  {
    name: "Wrong form state",
    issues: [
      {
        title: "notify is not called for nested and list fields",
        readme: "Called whenever a field value changes.",
        steps: ["Type one letter in each field."],
        claim: "notify is called only for name.",
        forms: [NotifyFields]
      },
      {
        title: "reset() loses disabled and readonly",
        readme: "Mirrors the `disabled` prop on `Forma.Provider`.",
        steps: ['Try to type in Name, then press "Reset" and try again.'],
        claim:
          "After the reset you can type, although the form still gets the disabled and readonly props.",
        forms: [ResetDisabled]
      },
      {
        title: "Hidden nested fields stay registered",
        readme:
          "`true` while the field is mounted and registered with the form.",
        steps: [
          'Type a letter in city, then press "Hide city". dirty goes back to false.',
          "Do the same with address.city."
        ],
        claim: "address.city stays registered, so dirty stays true.",
        forms: [HiddenFields]
      },
      {
        title: "setValues with nested values does not make the form dirty",
        readme:
          "`true` if any registered field has been modified from its initial value.",
        steps: [
          'Press "Call setValues".',
          'To compare, press "Start again" and type in the field instead.'
        ],
        claim: "The city changes, but dirty stays false. Typing makes it true.",
        forms: [NestedSetValues]
      },
      {
        title:
          "Different dates in objects, and different files, count as equal",
        readme: "Defaults to built-in deep equality.",
        steps: [
          'First form: press "Move the start to 2027".',
          "Second form: choose a file, then choose a different file."
        ],
        claim:
          "The start changes but dirty stays false. The second file does not call notify.",
        forms: [DateInObject, FileField]
      },
      {
        title: "FieldCondition keeps old content",
        readme:
          "Conditionally renders children based on another field's current value.",
        steps: ["Type in Name and compare the two lines."],
        claim: "The text inside FieldCondition does not change.",
        forms: [OldConditionContent]
      },
      {
        title: "A field that changes its name leaves the old name registered",
        readme: "Called whenever a field value changes.",
        steps: ['Press "Show the work phone".'],
        claim:
          "home stays registered, and notify is called for work although no value changed.",
        forms: [ChangedName]
      }
    ]
  },
  {
    name: "Package",
    issues: [
      {
        title: "import fails on older Node versions",
        readme:
          "This package exposes both **ESM** and **CommonJS** entry points via the package root.",
        steps: [
          "Run this command in the playground folder. It makes your Node behave like an older one."
        ],
        claim: "It ends with a SyntaxError instead of printing true.",
        forms: [],
        command: `node --no-experimental-detect-module --input-type=module -e 'import { Forma } from "@fe-libs/forma"; console.log(!!Forma)'`
      }
    ]
  }
];
