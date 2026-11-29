// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { LogOutput } from "../src/app/_projects/_components/logs-panel/log-output";

afterEach(cleanup);

it("colors INFO blue within mixed stderr output after removing ANSI codes", () => {
  const text =
    "\x1b[32mINFO\x1b[0m:     Application startup complete.\nERROR: Port in use\nTraceback details\n";
  const { container } = render(<LogOutput stream="stderr" text={text} />);
  expect(screen.getByText("INFO: Application startup complete.")).toHaveClass(
    "text-terminal-info",
  );
  expect(screen.getByText("ERROR: Port in use")).toHaveClass(
    "text-terminal-error",
  );
  expect(screen.getByText("Traceback details")).toHaveClass(
    "text-terminal-error",
  );
  expect(container.querySelector("pre")?.textContent).toBe(
    text.replace(/\x1b\[[0-9;]*[A-Za-z]/g, ""),
  );
});

it("colors stdout INFO blue while leaving ordinary stdout uncolored", () => {
  render(
    <LogOutput
      stream="stdout"
      text={
        "INFO:     Application startup complete.\nNormal output\nUser mentioned INFO: in a message"
      }
    />,
  );
  expect(screen.getByText("INFO: Application startup complete.")).toHaveClass(
    "text-terminal-info",
  );
  expect(screen.getByText("Normal output")).not.toHaveClass(
    "text-terminal-info",
    "text-terminal-error",
  );
  expect(screen.getByText("User mentioned INFO: in a message")).not.toHaveClass(
    "text-terminal-info",
  );
});

it("preserves the muted color of system events", () => {
  render(<LogOutput stream="system" text="INFO: system event" />);
  expect(screen.getByText("INFO: system event")).toHaveClass(
    "text-terminal-muted",
  );
});
