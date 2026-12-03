import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";

import type { UpdateStatus } from "@shared/updates";
import { updatesApi } from "~/api/api-list/updates";
import { useLocale } from "~/providers/locale/context";
import { useNotify } from "~/providers/messages/useNotify";

const statusKey = ["update-status"];

export type UpdateAction = {
  label: string;
  disabled?: boolean;
  onClick: () => void;
};

/** Update status from main plus the actions the header, dialog and Releases page share. */
export const useUpdates = () => {
  const { t } = useLocale();
  const notify = useNotify();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: statusKey,
    queryFn: updatesApi.status,
    staleTime: Infinity,
  });
  useEffect(() => {
    try {
      return updatesApi.subscribe((status) =>
        client.setQueryData<UpdateStatus>(statusKey, status),
      );
    } catch {
      return undefined;
    }
  }, [client]);

  return useMemo(() => {
    const attempt =
      (title: string, action: () => Promise<unknown>) => async () => {
        try {
          await action();
        } catch (error) {
          notify.error(
            t(title),
            t(error instanceof Error ? error.message : String(error)),
          );
        }
      };
    const status = query.data;
    const check = attempt("Could not check for updates", async () => {
      client.setQueryData(statusKey, await updatesApi.check());
      await client.invalidateQueries({ queryKey: ["releases"] });
    });
    const openRelease = (version?: string) =>
      void attempt("Could not open the download page", () =>
        updatesApi.open(version),
      )();
    const download = attempt(
      "Could not download the update",
      updatesApi.download,
    );
    const install = attempt("Could not install the update", updatesApi.install);
    // The next step for the pending update, if any.
    const action: UpdateAction | undefined = !status?.latest
      ? undefined
      : status.phase === "ready"
        ? { label: t("Restart to update"), onClick: () => void install() }
        : status.phase === "downloading"
          ? {
              label: t("Downloading {0}%", { 0: status.progress ?? 0 }),
              disabled: true,
              onClick: () => undefined,
            }
          : status.canInstall
            ? {
                label: t("Install {0}", { 0: `v${status.latest.version}` }),
                onClick: () => void download(),
              }
            : {
                label: t("Open download page"),
                onClick: () => openRelease(status.latest?.version),
              };
    return {
      status,
      action,
      check: () => void check(),
      openRelease,
      quit: () => void attempt("Could not quit", updatesApi.quit)(),
    };
  }, [client, notify, query.data, t]);
};
