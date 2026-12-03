import { CircleArrowUp } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { useLocale } from "~/providers/locale/context";

import { useUpdateNotice } from "./hook";
import type { UpdateNoticeProps } from "./type";

export const UpdateNotice = (props: UpdateNoticeProps) => {
  const { t } = useLocale();
  const state = useUpdateNotice(props);
  const status = state.status;
  if (!status || !state.latest) return null;
  const blocked = (event: Event) => event.preventDefault();

  return (
    <>
      <Button
        size="sm"
        variant={status.required ? "destructive" : "ghost-primary"}
        onClick={state.openReleases}
        className="layout-update-notice"
        title={t("HauBench {0} is available", { 0: state.latest.version })}
      >
        <CircleArrowUp />
        <span className="hidden sm:inline">{state.label}</span>
      </Button>
      {/* A required update can only be installed or the app closed. */}
      <Dialog open={status.required} onOpenChange={() => undefined}>
        <DialogContent
          showCloseButton={false}
          onEscapeKeyDown={blocked}
          onInteractOutside={blocked}
          className="layout-update-required"
        >
          <DialogHeader>
            <DialogTitle>{t("Update required")}</DialogTitle>
            <DialogDescription>
              {t(
                "HauBench {0} is required. Install it to keep using the app.",
                { 0: state.latest.version },
              )}
            </DialogDescription>
          </DialogHeader>
          {state.latest.notes && (
            <p className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-md border p-3 text-sm text-muted-foreground">
              {state.latest.notes}
            </p>
          )}
          {status.phase === "downloading" && (
            <div
              className="h-1.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={status.progress ?? 0}
            >
              <div
                className="h-full bg-primary transition-[width]"
                style={{ width: `${status.progress ?? 0}%` }}
              />
            </div>
          )}
          {status.phase === "error" && status.error && (
            <p role="alert" className="text-sm text-destructive">
              {t(status.error)}
            </p>
          )}
          <DialogFooter>
            <Button variant="text" onClick={state.quit}>
              {t("Quit HauBench")}
            </Button>
            {state.action && (
              <Button
                disabled={state.action.disabled}
                onClick={state.action.onClick}
              >
                {state.action.label}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
