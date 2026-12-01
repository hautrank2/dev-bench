import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { projectsApi } from "~/api/api-list/projects";
import { useLocale } from "~/providers/locale/context";
import { useNotify } from "~/providers/messages/useNotify";
import { useTheme } from "~/providers/theme/context";

import type { UseLogsPanelProps } from "./type";

export const useLogsPanel = (props: UseLogsPanelProps) => {
  const { t } = useLocale();
  const notify = useNotify();
  const { terminalTheme } = useTheme();
  const query = useQuery({
    queryKey: ["logs", props.project.id],
    queryFn: () => projectsApi.logs(props.project.id),
    enabled: props.open,
    refetchInterval: 800,
  });
  const [follow, setFollow] = useState(true);
  const output = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (follow && output.current) {
      output.current.scrollTop = output.current.scrollHeight;
    }
  }, [query.data, follow]);
  const [clearing, setClearing] = useState(false);
  const clear = async () => {
    setClearing(true);
    try {
      await projectsApi.clearLogs(props.project.id);
      // Also cancels a poll that started before the logs were deleted.
      await query.refetch();
    } catch (error) {
      notify.error(
        t("Could not delete the logs"),
        t(error instanceof Error ? error.message : String(error)),
      );
    } finally {
      setClearing(false);
    }
  };
  return {
    query,
    follow,
    setFollow,
    output,
    terminalTheme,
    clear,
    clearing,
  };
};
