import { createRoot } from "react-dom/client";
import { FetchPlayground } from "./fetch/FetchPlayground";
import "./styles.css";

// Set in vite.config.mjs from what is really installed
declare const __LIB__: { name: string; version: string; source: string };

createRoot(document.getElementById("root")!).render(
  <>
    <header>
      {__LIB__.name}{" "}
      <small>
        {__LIB__.version} from {__LIB__.source}
      </small>
    </header>
    <main>
      <FetchPlayground />
    </main>
  </>
);
