import { shell } from "electron";
import { autoUpdater } from "electron-updater";

import {
  parseReleases,
  pendingUpdate,
  releaseRepository,
  releasesPage,
  versionSchema,
  type ReleaseInfo,
  type UpdateStatus,
} from "../../shared/updates";
import { errorMessage } from "./config";

/** Cached release lists stay fresh enough without hitting GitHub's rate limit. */
const cacheMs = 10 * 60 * 1000;

export class UpdateService {
  private state: UpdateStatus;
  private releases: ReleaseInfo[] = [];
  private fetchedAt = 0;

  constructor(
    current: string,
    installable: boolean,
    private readonly notify: (status: UpdateStatus) => void,
  ) {
    this.state = {
      current,
      phase: "idle",
      required: false,
      canInstall: installable,
    };
    if (!installable) return;
    autoUpdater.logger = null;
    autoUpdater.autoDownload = false;
    autoUpdater.on("download-progress", (progress) =>
      this.set({ phase: "downloading", progress: Math.round(progress.percent) }),
    );
    autoUpdater.on("update-downloaded", () =>
      this.set({ phase: "ready", progress: 100, error: undefined }),
    );
    autoUpdater.on("error", (error) => {
      if (this.state.phase === "downloading")
        this.set({ phase: "error", error: errorMessage(error) });
    });
  }

  status() {
    return this.state;
  }

  private set(next: Partial<UpdateStatus>) {
    this.state = { ...this.state, ...next };
    this.notify(this.state);
  }

  private async fetchReleases() {
    const response = await fetch(
      `https://api.github.com/repos/${releaseRepository}/releases?per_page=30`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "HauBench",
        },
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok)
      throw new Error(
        response.status === 403
          ? "GitHub is limiting requests. Try again later."
          : `GitHub returned HTTP ${response.status}.`,
      );
    this.releases = parseReleases(await response.json());
    this.fetchedAt = Date.now();
    return this.releases;
  }

  async list() {
    if (Date.now() - this.fetchedAt < cacheMs) return this.releases;
    return this.check().then(() => this.releases);
  }

  async check() {
    // A download in progress or finished keeps its phase.
    const busy = ["downloading", "ready"].includes(this.state.phase);
    if (!busy) this.set({ phase: "checking", error: undefined });
    try {
      const { latest, required } = pendingUpdate(
        await this.fetchReleases(),
        this.state.current,
      );
      this.set({
        latest,
        required,
        checkedAt: new Date().toISOString(),
        ...(busy ? {} : { phase: latest ? "available" : "latest" }),
      });
    } catch (error) {
      if (!busy) this.set({ phase: "error", error: errorMessage(error) });
      throw error;
    }
    return this.state;
  }

  async download() {
    if (!this.state.canInstall)
      throw new Error("Updates are installed from the download page.");
    if (["downloading", "ready"].includes(this.state.phase)) return;
    this.set({ phase: "downloading", progress: 0, error: undefined });
    try {
      const result = await autoUpdater.checkForUpdates();
      if (!result?.isUpdateAvailable)
        throw new Error("The update is not published for this platform yet.");
      await autoUpdater.downloadUpdate();
    } catch (error) {
      this.set({ phase: "error", error: errorMessage(error) });
      throw error;
    }
  }

  assertReady() {
    if (this.state.phase !== "ready")
      throw new Error("Download the update before installing it.");
  }

  install() {
    // Silent install, then start the new version.
    autoUpdater.quitAndInstall(true, true);
  }

  async openRelease(version?: string) {
    const url = version
      ? `${releasesPage}/tag/v${versionSchema.parse(version)}`
      : `${releasesPage}/latest`;
    await shell.openExternal(url);
  }
}
