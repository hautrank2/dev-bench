import { useQuery } from "@tanstack/react-query";

import { compareVersions } from "@shared/updates";
import { updatesApi } from "~/api/api-list/updates";
import { useUpdates } from "~/hooks/useUpdates";
import { useLocale } from "~/providers/locale/context";

import type { UseReleasesProps } from "./type";

export const useReleases = (_props: UseReleasesProps) => {
  const { dateLocale } = useLocale();
  const updates = useUpdates();
  const releases = useQuery({
    queryKey: ["releases"],
    queryFn: updatesApi.releases,
    retry: false,
  });
  const date = (value?: string) =>
    value
      ? new Intl.DateTimeFormat(dateLocale, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(value))
      : "";
  const current = updates.status?.current ?? "";
  return {
    ...updates,
    releases,
    date,
    isNewer: (version: string) =>
      !!current && compareVersions(version, current) > 0,
    isCurrent: (version: string) =>
      !!current && compareVersions(version, current) === 0,
  };
};
