import { useNavigate } from "@tanstack/react-router";

import { useUpdates } from "~/hooks/useUpdates";
import { useLocale } from "~/providers/locale/context";

import type { UseUpdateNoticeProps } from "./type";

export const useUpdateNotice = (_props: UseUpdateNoticeProps) => {
  const { t } = useLocale();
  const navigate = useNavigate();
  const updates = useUpdates();
  const status = updates.status;
  const latest = status?.latest;
  const openReleases = () => void navigate({ to: "/releases" });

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
