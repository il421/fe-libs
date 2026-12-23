import { Component, type JSX, type ReactNode, useRef } from "react";

const RENDER_LIMIT = 100;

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
      <p className="problem" role="alert">
        The form crashed: {this.state.error.message}
      </p>
    ) : (
      this.props.children
    );
}

// Counts the renders since the last click or key press, and stops an endless loop
export const useRenderLimit = (): {
  isOver: () => boolean;
  restart: () => void;
} => {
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

export const Stopped = (): JSX.Element => (
  <p className="problem" role="alert">
    Stopped: the form rendered {RENDER_LIMIT} times without any action from you.
    Press "Start again".
  </p>
);
