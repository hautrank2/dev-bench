import { ExternalLink, RefreshCw } from "lucide-react";

import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import { useLocale } from "~/providers/locale/context";

import { useReleases } from "./hook";
import type { ReleasesProps } from "./type";

const badge = "rounded-full px-2 py-0.5 text-xs font-medium";

const ReleasesPage = (props: ReleasesProps) => {
  const { t } = useLocale();
  const state = useReleases(props);
  const status = state.status;
  const latest = status?.latest;
  const message = !status
    ? ""
    : status.phase === "checking"
      ? t("Checking for updates…")
      : status.phase === "downloading" && latest
        ? t("Downloading version {0}…", { 0: latest.version })
        : status.phase === "ready" && latest
          ? t("Version {0} is downloaded. Restart HauBench to install it.", {
              0: latest.version,
            })
          : status.phase === "error"
            ? t(status.error ?? "")
            : latest
              ? t("Version {0} is available.", { 0: latest.version })
              : status.phase === "latest"
                ? t("You're on the latest version.")
                : t("Not checked yet.");

  return (
    <div className="releases-root mx-auto max-w-4xl space-y-6 px-5 py-8 sm:px-8">
      <div className="releases-heading space-y-2">
        <h1>{t("Releases")}</h1>
        <p className="text-muted-foreground">
          {t(
            "See which version you are running and what changed in each release.",
          )}
        </p>
      </div>

      <section className="releases-current space-y-4 rounded-md border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              {t("Current version")}
            </p>
            <p className="text-2xl font-semibold">
              {status ? `v${status.current}` : "—"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={state.check}
              disabled={
                status?.phase === "checking" ||
                status?.phase === "downloading"
              }
            >
              <RefreshCw
                className={cn(status?.phase === "checking" && "animate-spin")}
              />
              {t("Check for updates")}
            </Button>
            {state.action && (
              <Button
                variant={status?.required ? "destructive" : "primary"}
                disabled={state.action.disabled}
                onClick={state.action.onClick}
              >
                {state.action.label}
              </Button>
            )}
          </div>
        </div>
        <div className="space-y-2">
          <p
            role={status?.phase === "error" ? "alert" : "status"}
            className={cn(
              "text-sm",
              status?.phase === "error" && "text-destructive",
            )}
          >
            {message}
            {status?.required && latest && (
              <span className="ml-1 font-medium text-destructive">
                {t("This update is required.")}
              </span>
            )}
          </p>
          {status?.phase === "downloading" && (
            <div
              className="releases-progress h-1.5 overflow-hidden rounded-full bg-muted"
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
          {status?.checkedAt && (
            <p className="text-xs text-muted-foreground">
              {t("Last checked {0}", { 0: state.date(status.checkedAt) })}
            </p>
          )}
          {status && !status.canInstall && (
            <p className="text-xs text-muted-foreground">
              {t("Updates for this build are installed from the download page.")}
            </p>
          )}
        </div>
      </section>

      <section className="releases-list space-y-3">
        <h2>{t("All versions")}</h2>
        {state.releases.error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/30 p-5 text-destructive"
          >
            <span>
              {t("Could not load releases")}: {t(state.releases.error.message)}
            </span>
            <Button variant="outline" onClick={state.check}>
              {t("Try again")}
            </Button>
          </div>
        )}
        {state.releases.isPending && (
          <p className="text-sm text-muted-foreground">
            {t("Checking for updates…")}
          </p>
        )}
        {state.releases.data?.map((release) => (
          <article
            key={release.version}
            data-release-version={release.version}
            className={cn(
              "releases-item space-y-3 rounded-md border bg-card p-5",
              state.isCurrent(release.version) && "border-primary-ink/50",
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3>{`v${release.version}`}</h3>
                  {release.name !== `v${release.version}` && (
                    <span className="text-muted-foreground">
                      {release.name}
                    </span>
                  )}
                  {state.isCurrent(release.version) && (
                    <span className={cn(badge, "bg-primary/10 text-primary-ink")}>
                      {t("Current")}
                    </span>
                  )}
                  {state.isNewer(release.version) && (
                    <span className={cn(badge, "bg-success/10 text-success")}>
                      {t("New")}
                    </span>
                  )}
                  {release.required && (
                    <span
                      className={cn(badge, "bg-destructive/10 text-destructive")}
                    >
                      {t("Required")}
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {state.date(release.publishedAt)}
                </p>
              </div>
              <Button
                variant="text"
                size="sm"
                onClick={() => state.openRelease(release.version)}
              >
                <ExternalLink />
                {t("View on GitHub")}
              </Button>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
              {release.notes || t("No release notes.")}
            </p>
          </article>
        ))}
      </section>
    </div>
  );
};

export default ReleasesPage;
