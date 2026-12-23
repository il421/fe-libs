import { type ComponentType, type JSX, useState } from "react";
import { createRoot } from "react-dom/client";
import { FetchPlayground } from "./fetch/FetchPlayground";
import { FormaPlayground } from "./forma/FormaPlayground";
import { readHash, writeHash } from "./hash";
import "./styles.css";

// Set in vite.config.mjs from what is really installed
declare const __LIBS__: {
  name: keyof typeof playgrounds;
  version: string;
  source: string;
}[];

const playgrounds = {
  "fetch-api-client": FetchPlayground,
  forma: FormaPlayground
} satisfies Record<string, ComponentType>;

const App = (): JSX.Element => {
  const [selected, setSelected] = useState(
    () =>
      (
        __LIBS__.find(({ name }) => name === readHash().get("tab")) ??
        __LIBS__[0]
      ).name
  );

  const select = (tab: typeof selected): void => {
    writeHash({ tab });
    setSelected(tab);
  };

  return (
    <>
      <header className="tabs" role="tablist">
        {__LIBS__.map(({ name, version, source }) => (
          <button
            key={name}
            role="tab"
            aria-selected={name === selected}
            onClick={() => select(name)}
          >
            {name}{" "}
            <small>
              {version} from {source}
            </small>
          </button>
        ))}
      </header>
      <main>
        {__LIBS__.map(({ name }) => {
          const Playground = playgrounds[name];
          return (
            <div key={name} role="tabpanel" hidden={name !== selected}>
              <Playground />
            </div>
          );
        })}
      </main>
    </>
  );
};

createRoot(document.getElementById("root")!).render(<App />);
