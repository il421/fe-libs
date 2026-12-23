import { FetchApiError } from "@fe-libs/fetch-api-client";
import type { Message, Result } from "./send";

const UNDEFINED = "__undefined__";

/** JSON, but keeps undefined visible and reads Headers. */
const show = (value: unknown) =>
  JSON.stringify(
    value,
    (_key, v: unknown) => {
      if (v === undefined) return UNDEFINED;
      return v instanceof Headers ? Object.fromEntries(v) : v;
    },
    2
  ).replaceAll(`"${UNDEFINED}"`, "undefined");

const pretty = (body: string) => {
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
};

const MessageView = ({ message }: { message: Message }) => (
  <>
    <p className="line">{message.title}</p>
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
      <p className="none">No body</p>
    )}
  </>
);

const Returned = ({ returned }: { returned: Result["returned"] }) => {
  const { ok, value } = returned;
  if (ok) {
    return (
      <>
        <p className="line">Response</p>
        <pre>{show(value)}</pre>
      </>
    );
  }
  if (value instanceof FetchApiError) {
    const { httpStatusCode, message, detail, details, url, traceId } = value;
    return (
      <>
        <p className="line">Threw FetchApiError</p>
        <pre>
          {show({ httpStatusCode, message, detail, details, url, traceId })}
        </pre>
      </>
    );
  }
  return (
    <>
      <p className="line">Threw something that is not a FetchApiError</p>
      <pre>{String(value)}</pre>
    </>
  );
};

export const ResultView = ({ result }: { result: Result }) => {
  const { sent, replied, returned, middlewares, ms } = result;

  return (
    <div className="journey">
      <section>
        <h3>Sent</h3>
        {sent ? (
          <MessageView message={sent} />
        ) : (
          <p className="none">The library stopped before sending anything.</p>
        )}
      </section>
      <section className={replied && (replied.status < 300 ? "good" : "bad")}>
        <h3>Server replied</h3>
        {replied ? (
          <MessageView message={replied} />
        ) : (
          <p className="none">No reply reached the browser.</p>
        )}
      </section>
      <section className={returned.ok ? "good" : "bad"}>
        <h3>
          Library returned <small>{Math.round(ms)} ms</small>
        </h3>
        <Returned returned={returned} />
        <p className="none">
          Custom middlewares called: {middlewares.join(", ") || "none"}
        </p>
      </section>
    </div>
  );
};
