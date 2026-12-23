import { isValidElement, useEffect, useRef } from "react";

import { isProduction } from "../environment";

type UnsupportedValue = { name: string; kind: string };

const UNSUPPORTED_TYPES = ["function", "symbol"];
const REACT_ELEMENT = "React element";
const CLASS_INSTANCE = "class instance";

const isPlainObject = (value: object): boolean => {
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || Object.getPrototypeOf(prototype) === null;
};

const getUnsupportedKind = (value: unknown): string | undefined => {
  if (UNSUPPORTED_TYPES.includes(typeof value)) return typeof value;
  if (typeof value !== "object" || value === null) return undefined;
  if (isValidElement(value)) return REACT_ELEMENT;
  if (Array.isArray(value) || value instanceof Date) return undefined;
  return isPlainObject(value) ? undefined : CLASS_INSTANCE;
};

const findUnsupportedValues = (
  value: unknown,
  name = "",
  parents: unknown[] = []
): UnsupportedValue[] => {
  const kind = getUnsupportedKind(value);
  if (kind) return [{ name, kind }];
  if (typeof value !== "object" || value === null) return [];
  if (parents.includes(value)) return [];

  return Object.entries(value).flatMap(([key, item]) => {
    const childName = Array.isArray(value) ? `[${key}]` : `.${key}`;
    return findUnsupportedValues(item, name ? name + childName : key, [
      ...parents,
      value
    ]);
  });
};

export const useFormaValuesWarning = (values: object): void => {
  const warnedNames = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (isProduction()) return;

    findUnsupportedValues(values).forEach(({ name, kind }) => {
      if (warnedNames.current.has(name)) return;
      warnedNames.current.add(name);
      console.warn(
        `[forma] The value of \`${name}\` is a ${kind}. Use only primitives, plain objects, lists and dates in form values.`
      );
    });
  }, [values]);
};
