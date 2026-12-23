export interface Person {
  name: string;
  email: string;
}

// Everything is optional, because the form can start empty
export interface FormValues {
  name?: string;
  email?: string;
  age?: number;
  birthday?: Date;
  newsletter?: boolean;
  plan?: string;
  company?: string;
  address?: { country?: string; city?: string };
  tags?: string[];
  people?: Person[];
}

export const NAME = {
  name: "name",
  email: "email",
  age: "age",
  birthday: "birthday",
  newsletter: "newsletter",
  plan: "plan",
  company: "company",
  country: "address.country",
  city: "address.city",
  tags: "tags",
  people: "people"
} as const;

export const PLAN = { personal: "personal", business: "business" } as const;

export const FILLED: FormValues = {
  name: "Ann",
  email: "ann@example.com",
  age: 30,
  birthday: new Date(1996, 4, 20),
  newsletter: true,
  plan: PLAN.personal,
  company: "",
  address: { country: "New Zealand", city: "Auckland" },
  tags: ["red", "blue"],
  people: [
    { name: "Bob", email: "bob@example.com" },
    { name: "Cat", email: "cat@example.com" }
  ]
};

export const EMPTY: FormValues = {};

const MIN_NAME_LENGTH = 3;
const MIN_AGE = 18;
const REQUIRED = "Required";

const getRequired = (value: unknown): string | undefined =>
  value ? undefined : REQUIRED;

const getEmailError = (email?: string): string | undefined => {
  if (!email) return REQUIRED;
  return email.includes("@") ? undefined : "Must contain @";
};

const getNameError = (name?: string): string | undefined => {
  if (!name) return REQUIRED;
  return name.length < MIN_NAME_LENGTH
    ? `At least ${MIN_NAME_LENGTH} letters`
    : undefined;
};

export const validate = (values: FormValues): object => ({
  name: getNameError(values.name),
  email: getEmailError(values.email),
  age: (values.age ?? 0) < MIN_AGE ? `At least ${MIN_AGE}` : undefined,
  company:
    values.plan === PLAN.business ? getRequired(values.company) : undefined,
  address: { city: getRequired(values.address?.city) },
  tags: values.tags?.map(getRequired),
  people: values.people?.map(({ name, email }) => ({
    name: getRequired(name),
    email: getEmailError(email)
  }))
});
