import { type JSX, useEffect, useState } from "react";
import { Controls } from "./Controls";
import { DemoForm } from "./DemoForm";
import { CrashView } from "./guards";
import { createLog } from "./log";
import { DEFAULTS, useSettings } from "./settings";

const FORMA_WARNING = "[forma]";

export const FormaPlayground = (): JSX.Element => {
  const [settings, change] = useSettings();
  const [attempt, setAttempt] = useState(0);
  const [log] = useState(createLog);

  // forma warns in the console, so show it in the log too
  useEffect(() => {
    const { warn } = console;
    console.warn = (...args: unknown[]): void => {
      warn(...args);
      if (String(args[0]).startsWith(FORMA_WARNING)) {
        log.add("console.warn", args[0]);
      }
    };
    return () => {
      console.warn = warn;
    };
  }, [log]);

  const startAgain = (): void => {
    log.clear();
    setAttempt(attempt + 1);
  };

  return (
    <div className="lab">
      <aside aria-label="Controls">
        <div className="toolbar">
          <button className="primary" onClick={startAgain}>
            Start again
          </button>
          <button
            onClick={() => {
              change(DEFAULTS);
              startAgain();
            }}
          >
            Default controls
          </button>
        </div>
        <Controls settings={settings} change={change} />
      </aside>
      <CrashView key={`${attempt}-${settings.start}`}>
        <DemoForm settings={settings} log={log} />
      </CrashView>
    </div>
  );
};
