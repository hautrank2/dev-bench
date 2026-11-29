import type { LogEntry, ProjectView } from "@shared/contracts";

export type LogOutputProps = Pick<LogEntry, "stream" | "text">;

export type LogsPanelProps = {
  project: ProjectView;
  open: boolean;
  inline?: boolean;
  onOpenChange?: (open: boolean) => void;
};
export type UseLogsPanelProps = LogsPanelProps;
