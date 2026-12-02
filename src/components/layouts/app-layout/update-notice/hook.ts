import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";

import { useUpdates } from "~/hooks/useUpdates";
import { useLocale } from "~/providers/locale/context";

import type { UseUpdateNoticeProps } from "./type";

// One reminder per version and app session, even if the header remounts.
const reminded = new Set<string>();

export const useUpdateNotice = (_props: UseUpdateNoticeProps) => {
  const { t } = useLocale();
  const navigate = useNavigate();
  const updates = useUpdates();
  const status = updates.status;
  const latest = status?.latest;
  const openReleases = () => void navigate({ to: "/releases" });

  useEffect(() => {
    // A required update has its own dialog instead.
    if (!latest || status?.required || reminded.has(latest.version)) return;
    reminded.add(latest.version);
    toast.info(t("HauBench {0} is available", { 0: latest.version }), {
      duration: 10000,
      action: {
        label: t("View"),
        onClick: () => void navigate({ to: "/releases" }),
      },
    });
  }, [latest, navigate, status?.required, t]);

  const label = !status
    ? ""
    : status.phase === "ready"
      ? t("Restart to update")
      : status.phase === "downloading"
        ? t("Downloading update {0}%", { 0: status.progress ?? 0 })
        : status.required
          ? t("Update required")
          : t("New version available");

  return { ...updates, latest, label, openReleases };
};
