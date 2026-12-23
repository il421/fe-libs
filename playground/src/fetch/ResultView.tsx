import { FetchApiError, HttpStatusCode } from "@fe-libs/fetch-api-client";
import type { JSX } from "react";
import { CLASS_NAME, JSON_INDENT, NONE } from "./constants";
import type { Message, Result } from "./send";

const UNDEFINED = "__undefined__";

const getResultClass = (ok: boolean): string =>
  ok ? CLASS_NAME.good : CLASS_NAME.bad;

// JSON, but keeps undefined visible and reads Headers
const show = (value: unknown): string =>
  JSON.stringify(
    value,
    (_key, v: unknown): unknown => {
      if (v === undefined) return UNDEFINED;
      return v instanceof Headers ? Object.fromEntries(v) : v;
    },
    JSON_INDENT
  ).replaceAll(`"${UNDEFINED}"`, "undefined");

const pretty = (body: string): string => {
  try {
    return JSON.stringify(JSON.parse(body), null, JSON_INDENT);
  } catch {
    return body;
  }
};

const MessageView = ({ message }: { message: Message }): JSX.Element => (
  <>
    <p className={CLASS_NAME.line}>{message.title}</p>
    <dl>
      {message.headers.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
    {message.body ? (
      <pre>{pretty(message.body)}</pre>
    ) : (
      <p className={CLASS_NAME.none}>No body</p>
    )}
  </>
);

const Returned = ({
  returned
}: {
  returned: Result["returned"];
}): JSX.Element => {
  const { ok, value } = returned;
  if (ok) {
    return (
      <>
        <p className={CLASS_NAME.line}>Response</p>
        <pre>{show(value)}</pre>
      </>
    );
  }
  if (value instanceof FetchApiError) {
    const { httpStatusCode, message, detail, details, url, traceId } = value;
    return (
      <>
        <p className={CLASS_NAME.line}>Threw FetchApiError</p>
        <pre>
          {show({ httpStatusCode, message, detail, details, url, traceId })}
        </pre>
      </>
    );
  }
  return (
    <>
      <p className={CLASS_NAME.line}>
        Threw something that is not a FetchApiError
      </p>
      <pre>{String(value)}</pre>
    </>
  );
};

export const ResultView = ({ result }: { result: Result }): JSX.Element => {
  const { sent, replied, returned, middlewares, ms } = result;

  return (
    <div className="journey">
      <section>
        <h3>Sent</h3>
        {sent ? (
          <MessageView message={sent} />
        ) : (
          <p className={CLASS_NAME.none}>
            The library stopped before sending anything.
          </p>
        )}
      </section>
      <section
        className={
          replied &&
          getResultClass(replied.status < HttpStatusCode.MultipleChoices)
        }
      >
        <h3>Server replied</h3>
        {replied ? (
          <MessageView message={replied} />
        ) : (
          <p className={CLASS_NAME.none}>No reply reached the browser.</p>
        )}
      </section>
      <section className={getResultClass(returned.ok)}>
        <h3>
          Library returned <small>{Math.round(ms)} ms</small>
        </h3>
        <Returned returned={returned} />
        <p className={CLASS_NAME.none}>
          Custom middlewares called: {middlewares.join(", ") || NONE}
        </p>
      </section>
    </div>
  );
};
