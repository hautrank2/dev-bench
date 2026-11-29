import { cn } from "~/lib/utils";

import type { LogOutputProps } from "./type";

export const LogOutput = ({ stream, text }: LogOutputProps) => (
  <pre className="m-0 whitespace-pre-wrap break-all">
    {text
      .replace(/\x1b\[[0-9;]*[A-Za-z]/g, "")
      .split("\n")
      .map((line, index) => (
        <span
          key={index}
          className={cn(
            stream === "system"
              ? "text-terminal-muted"
              : /^\s*INFO\s*:/i.test(line)
                ? "text-terminal-info"
                : stream === "stderr" && "text-terminal-error",
          )}
        >
          {index > 0 ? "\n" : ""}
          {line}
        </span>
      ))}
  </pre>
);
