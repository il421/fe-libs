import { JSX } from "react";

import { render } from "@testing-library/react";

import { FormaValidator } from "../../components";
import { Forma } from "../../Forma";

describe("useFormaValidatorRegister", () => {
  const WARNING = expect.stringContaining("not both");

  const validateNothing = (): object => ({});

  const setUp = (
    providerValidate?: () => object,
    validatorValidate?: () => object
  ): void => {
    render(
      <Forma.Provider
        validate={providerValidate}
        onSubmit={async () => undefined}
      >
        {() => <FormaValidator validate={validatorValidate} />}
      </Forma.Provider>
    );
  };

  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("should warn once if both are used", () => {
    setUp(validateNothing, validateNothing);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(WARNING);
  });

  it("should not warn if only one is used", () => {
    setUp(validateNothing);
    setUp(undefined, validateNothing);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("should warn once if there are two FormaValidators", () => {
    render(
      <Forma.Provider onSubmit={async () => undefined}>
        {() => (
          <>
            <FormaValidator validate={validateNothing} />
            <FormaValidator validate={validateNothing} />
          </>
        )}
      </Forma.Provider>
    );
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(WARNING);
  });

  it("should not warn if one FormaValidator replaces another", () => {
    const Form = ({ step }: { step: string }): JSX.Element => (
      <Forma.Provider onSubmit={async () => undefined}>
        {() => <FormaValidator key={step} validate={validateNothing} />}
      </Forma.Provider>
    );

    const { rerender } = render(<Form step="first" />);
    rerender(<Form step="second" />);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("should not warn in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    setUp(validateNothing, validateNothing);
    expect(console.warn).not.toHaveBeenCalled();
  });
});
