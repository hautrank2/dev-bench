import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  shell,
  type IpcMainInvokeEvent,
} from "electron";
import { cpSync, existsSync } from "node:fs";
import path from "node:path";
import { readFile, stat, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { z } from "zod";

import {
  commitSchema,
  idSchema,
  saveManySchema,
  saveSchema,
  stageSchema,
  type Result,
} from "../shared/contracts";
import { ConfigStore, assertFolder, errorMessage } from "./services/config";
import { CloudService } from "./services/cloud";
import { LocaleService } from "./services/locale";
import {
  appearanceSchema,
  backupSchema,
  cloudUrlSchema,
  setNameSchema,
  saveGroupSchema,
  moveGroupSchema,
  moveRepositorySchema,
  type Backup,
  type ImportPreview,
} from "../shared/workspace";
import {
  shellOpenSchema,
  shellResizeSchema,
  shellWriteSchema,
} from "../shared/terminal";
import { GitService } from "./services/git";
import { detectFolderSchema, scanFolderSchema } from "../shared/detect";
import { detectFolder } from "./services/detect";
import { scanFolder } from "./services/scan";
import { FolderMemory } from "./services/folder-memory";
import { ProcessManager } from "./services/processes";
import { runDirectory } from "./services/repository-directory";
import { hydrateLoginPath, openTerminal, openVsCode } from "./services/system";
import { TerminalManager } from "./services/terminals";
import { UpdateService } from "./services/updates";
import { versionSchema } from "../shared/updates";
import {
  findConfigFiles,
  inspectSystem,
  mapPorts,
  readHosts,
  readNetwork,
} from "./services/inspector";

let window: BrowserWindow | null = null;
let quitting = false;
let closing = false;
let changedTimer: ReturnType<typeof setTimeout> | undefined;
const changed = () => {
  if (changedTimer) return;
  changedTimer = setTimeout(() => {
    changedTimer = undefined;
    if (window && !window.isDestroyed())
      window.webContents.send("dashboard:changed");
  }, 100);
};
const processes = new ProcessManager(changed);
const git = new GitService(changed);
const terminals = new TerminalManager((event) => {
  if (window && !window.isDestroyed())
    window.webContents.send("shell:event", event);
});
let store: ConfigStore;
let cloud: CloudService;
let locale: LocaleService;
let updates: UpdateService;
const nativeT = (message: string) => locale?.t(message) ?? message;
let pendingImport: ImportPreview | null = null;
let workspaceChanging = false;
app.setName("HauBench");
const devUrl =
  !app.isPackaged && process.env.DEV_BENCH_DEV_URL === "http://127.0.0.1:5173"
    ? process.env.DEV_BENCH_DEV_URL
    : undefined;
const rendererFile = path.join(__dirname, "../dist/index.html");

const trusted = (event: IpcMainInvokeEvent) => {
  if (
    !window ||
    event.sender !== window.webContents ||
    event.senderFrame !== window.webContents.mainFrame
  )
    return false;
  const url = event.senderFrame?.url ?? "";
  return devUrl
    ? url.startsWith(`${devUrl}/`)
    : url.split("#")[0] === pathToFileURL(rendererFile).href;
};

const handle = <S extends z.ZodType, T>(
  channel: string,
  schema: S,
  action: (payload: z.infer<S>) => Promise<T> | T,
) => {
  ipcMain.handle(
    channel,
    async (event, payload: unknown): Promise<Result<T>> => {
      try {
        if (!trusted(event)) throw new Error("Untrusted IPC sender");
        if (
          closing &&
          [
            "process:run",
            "process:run-all",
            "groups:run",
            "projects:save",
            "projects:save-many",
            "workspace:select",
            "workspace:create",
            "workspace:import",
            "shell:open",
            "groups:move",
            "projects:move",
          ].includes(channel)
        ) {
          throw new Error(
            "The app is preparing to close. Cancel closing before starting new work.",
          );
        }
        if (
          workspaceChanging &&
          [
            "process:run",
            "process:run-all",
            "groups:run",
            "projects:save",
            "projects:save-many",
            "groups:save",
            "groups:move",
            "projects:move",
          ].includes(channel)
        ) {
          throw new Error("Project set is changing. Try again shortly.");
        }
        const data = await action(schema.parse(payload));
        return { ok: true, data };
      } catch (error) {
        return { ok: false, error: errorMessage(error) };
      }
    },
  );
};

/** Opening at login only makes sense for the installed app, not the dev Electron binary. */
const startupStatus = () => ({
  supported: app.isPackaged && process.platform !== "linux",
  openAtLogin: app.isPackaged && app.getLoginItemSettings().openAtLogin,
});

const registerActions = () => {
  handle("settings:startup", z.undefined(), startupStatus);
  handle("settings:set-startup", z.boolean(), (openAtLogin) => {
    if (!startupStatus().supported)
      throw new Error(
        "Opening at login is only available in the installed app.",
      );
    app.setLoginItemSettings({ openAtLogin });
    return startupStatus();
  });
  handle("settings:language", z.enum(["en", "vi"]), (language) =>
    locale.setLanguage(language),
  );
  const repositoryViews = async () =>
    Promise.all(
      store.list().map(async (repo) => ({
        ...repo,
        runtime: processes.runtime(repo.id),
        git: await git.summary(repo),
      })),
    );
  handle("inspect:ports", z.undefined(), async () =>
    mapPorts(await readNetwork(), await repositoryViews(), store.info().groups),
  );
  handle("inspect:system", z.undefined(), inspectSystem);
  handle("inspect:hosts", z.undefined(), readHosts);
  handle("inspect:config-files", z.undefined(), async () =>
    findConfigFiles(await repositoryViews()),
  );
  handle(
    "inspect:open-config",
    z.object({ repositoryId: idSchema, fileName: z.string() }),
    async (input) => {
      const files = await findConfigFiles(
        (await repositoryViews()).filter(
          (repo) => repo.id === input.repositoryId,
        ),
      );
      const file = files.find((item) => item.fileName === input.fileName);
      if (!file) throw new Error("Configuration file is not available.");
      const error = await shell.openPath(file.path);
      if (error) throw new Error(error);
    },
  );
  const changeWorkspace = async (action: () => Promise<unknown>) => {
    if (workspaceChanging)
      throw new Error("A project set change is already in progress.");
    if (processes.activeIds().length)
      throw new Error(
        "Stop your running projects before changing project sets.",
      );
    workspaceChanging = true;
    try {
      await action();
      changed();
      return store.info();
    } finally {
      workspaceChanging = false;
    }
  };
  const preview = async (snapshot: Backup): Promise<ImportPreview> => {
    const checks = await Promise.all(
      [
        ...new Set(
          snapshot.set.repositories.flatMap((project) => [
            project.folder,
            runDirectory(project),
          ]),
        ),
      ].map(async (folder) => {
        try {
          await assertFolder(folder);
          return null;
        } catch {
          return folder;
        }
      }),
    );
    pendingImport = {
      snapshot,
      missingFolders: checks.filter(
        (folder): folder is string => folder !== null,
      ),
    };
    return pendingImport;
  };
  handle("workspace:info", z.undefined(), () => store.info());
  handle("groups:save", saveGroupSchema, async (input) => {
    const group = await store.saveGroup(input);
    changed();
    return group;
  });
  handle("groups:move", moveGroupSchema, async (input) => {
    await store.moveGroup(input);
    changed();
  });
  handle("projects:move", moveRepositorySchema, async (input) => {
    if (
      processes.activeIds().includes(input.id) &&
      store.get(input.id).groupId !== input.groupId
    )
      throw new Error(
        "Stop this repository before moving it to another project.",
      );
    await store.moveRepository(input);
    changed();
  });
  handle("groups:run", idSchema, (id) => {
    store.getGroup(id);
    return processes.runAll(
      store
        .list()
        .filter((repo) => repo.groupId === id)
        .map((repo) => ({ ...repo, includeInRunAll: true })),
    );
  });
  handle("groups:stop", idSchema, async (id) => {
    store.getGroup(id);
    return Promise.all(
      store
        .list()
        .filter((repo) => repo.groupId === id)
        .map(async (repo) => {
          try {
            await processes.stop(repo);
            return {
              id: repo.id,
              name: repo.name,
              outcome: "Stopped" as const,
              message: "Process stopped",
            };
          } catch (error) {
            return {
              id: repo.id,
              name: repo.name,
              outcome: "Failed" as const,
              message: errorMessage(error),
            };
          }
        }),
    );
  });
  handle("workspace:create", setNameSchema, (name) =>
    changeWorkspace(() => store.createSet(name)),
  );
  handle("workspace:select", idSchema, (id) =>
    changeWorkspace(() => store.selectSet(id)),
  );
  handle("workspace:rename", setNameSchema, async (name) => {
    const info = await store.renameSet(name);
    changed();
    return info;
  });
  handle("workspace:export", appearanceSchema, async (appearance) => {
    const snapshot = store.snapshot(appearance);
    const result = await dialog.showSaveDialog({
      title: nativeT("Export project set"),
      defaultPath: "haubench-project-set.json",
      filters: [{ name: nativeT("JSON configuration"), extensions: ["json"] }],
    });
    if (result.canceled || !result.filePath) return null;
    await writeFile(result.filePath, JSON.stringify(snapshot, null, 2), "utf8");
    return result.filePath;
  });
  handle("workspace:preview-import", z.undefined(), async () => {
    const result = await dialog.showOpenDialog({
      title: nativeT("Import project set"),
      properties: ["openFile"],
      filters: [{ name: nativeT("JSON configuration"), extensions: ["json"] }],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    if ((await stat(result.filePaths[0])).size > 2 * 1024 * 1024)
      throw new Error("Configuration file must be smaller than 2 MB.");
    const snapshot = backupSchema.parse(
      JSON.parse(await readFile(result.filePaths[0], "utf8")),
    );
    return preview(snapshot);
  });
  handle("workspace:import", z.undefined(), () =>
    changeWorkspace(async () => {
      if (!pendingImport)
        throw new Error("Choose a configuration to import first.");
      await store.importSet(pendingImport.snapshot);
      pendingImport = null;
    }),
  );
  handle("cloud:status", z.undefined(), () => cloud.status());
  handle("cloud:configure", cloudUrlSchema, (url) => cloud.configure(url));
  handle("cloud:sign-in", z.undefined(), () => cloud.signIn(store.info()));
  handle("cloud:cancel-sign-in", z.undefined(), () => cloud.cancelSignIn());
  handle("cloud:sign-out", z.undefined(), () => cloud.signOut());
  handle("cloud:backups", z.undefined(), () => cloud.listBackups());
  handle("cloud:backup", appearanceSchema, (appearance) =>
    cloud.backup(store.snapshot(appearance)),
  );
  handle("cloud:preview-restore", idSchema, async (id) =>
    preview(await cloud.restore(id)),
  );
  handle("projects:list", z.undefined(), async () =>
    Promise.all(
      store.list().map(async (project) => ({
        ...project,
        runtime: processes.runtime(project.id),
        git: await git.summary(project),
      })),
    ),
  );
  handle("projects:save", saveSchema, async (payload) => {
    if (payload.id && processes.activeIds().includes(payload.id)) {
      const previous = store.get(payload.id);
      if (
        previous.folder !== path.resolve(payload.input.folder) ||
        runDirectory(previous) !== runDirectory(payload.input) ||
        previous.command !== payload.input.command
      ) {
        throw new Error(
          "Stop this repository before changing its folder, working directory or run command.",
        );
      }
    }
    const project = await store.save(payload);
    await terminals.closeIfMoved(project);
    changed();
    return project;
  });
  handle("projects:save-many", saveManySchema, async (payload) => {
    const projects = await store.saveMany(payload);
    changed();
    return projects;
  });
  const browsed = new FolderMemory(
    path.join(app.getPath("userData"), "last-folder.json"),
  );
  handle("system:pick-folder", z.undefined(), async () => {
    const result = await dialog.showOpenDialog({
      defaultPath: await browsed.recall(),
      properties: ["openDirectory"],
    });
    const folder = result.canceled ? undefined : result.filePaths[0];
    if (!folder) return null;
    await browsed.remember(folder);
    return folder;
  });
  handle("system:detect-folder", detectFolderSchema, detectFolder);
  handle("system:scan-folder", scanFolderSchema, (request) =>
    scanFolder(
      request,
      store.list().map((repo) => repo.folder),
    ),
  );
  handle("process:run", idSchema, (id) => processes.run(store.get(id)));
  handle("process:stop", idSchema, (id) => processes.stop(store.get(id)));
  handle("process:run-all", z.undefined(), () =>
    processes.runAll(store.list()),
  );
  handle("process:logs", idSchema, (id) => {
    store.get(id);
    return processes.logs(id);
  });
  handle("process:clear-logs", idSchema, (id) => {
    store.get(id);
    processes.clearLogs(id);
  });
  handle("repository:clear-errors", idSchema, async (id) => {
    const project = store.get(id);
    processes.clearError(id);
    await git.clearError(project);
  });
  handle("system:copy-path", idSchema, (id) =>
    clipboard.writeText(store.get(id).folder),
  );
  handle("system:terminal", idSchema, (id) =>
    openTerminal(store.get(id).folder),
  );
  handle("system:vscode", idSchema, (id) => openVsCode(store.get(id).folder));
  handle("shell:open", shellOpenSchema, ({ id, ...options }) =>
    terminals.open(store.get(id), options),
  );
  handle("shell:write", shellWriteSchema, ({ id, session, data }) =>
    terminals.write(id, session, data),
  );
  handle("shell:resize", shellResizeSchema, ({ id, session, ...size }) =>
    terminals.resize(id, session, size),
  );
  handle("system:remote", idSchema, async (id) => {
    const project = store.get(id);
    const { web } = await git.summary(project);
    if (!web)
      throw new Error(
        `${project.name}: No web page was found for the Git remote.`,
      );
    await shell.openExternal(web.url);
  });
  handle("system:web", idSchema, async (id) => {
    const project = store.get(id);
    if (!project.url)
      throw new Error(`${project.name}: Set Web URL in Edit Project.`);
    await shell.openExternal(project.url);
  });
  handle("git:status", idSchema, (id) => git.snapshot(store.get(id)));
  handle("git:stage", stageSchema, (value) =>
    git.stage(store.get(value.id), value.paths),
  );
  handle("git:commit", commitSchema, (value) =>
    git.commit(store.get(value.id), value),
  );
  handle("git:pull", idSchema, (id) => git.pull(store.get(id)));
  handle("git:push", idSchema, (id) => git.push(store.get(id)));
  handle("updates:status", z.undefined(), () => updates.status());
  handle("updates:check", z.undefined(), () => updates.check());
  handle("updates:releases", z.undefined(), () => updates.list());
  handle("updates:download", z.undefined(), () => {
    // Progress arrives through updates:status events.
    void updates.download().catch(() => undefined);
  });
  handle("updates:install", z.undefined(), () => {
    updates.assertReady();
    void requestQuit(() => updates.install());
  });
  handle("updates:open", versionSchema.optional(), (version) =>
    updates.openRelease(version),
  );
  handle("app:quit", z.undefined(), () => {
    void requestQuit();
  });
};

/** Asks about running work, then runs finish (quit, or quit and install an update). */
const requestQuit = async (finish = () => app.quit()) => {
  if (closing) return;
  closing = true;
  try {
    const ids = processes.activeIds();
    const shells = terminals.usedCount();
    if (ids.length || shells) {
      const { response } = await dialog.showMessageBox({
        type: "question",
        title: nativeT(
          ids.length
            ? "Projects are still running"
            : "Terminals are still open",
        ),
        message: nativeT(
          ids.length
            ? "Stop all dashboard processes and quit?"
            : "Close all terminals and quit?",
        ),
        detail: nativeT(
          shells
            ? "Open terminals and the commands running in them will be closed."
            : "Processes started outside HauBench will keep running.",
        ),
        buttons: [
          nativeT(ids.length ? "Stop All and Quit" : "Close and Quit"),
          nativeT("Cancel"),
        ],
        defaultId: 1,
        cancelId: 1,
      });
      if (response !== 0) return;
      // A pending Run owns Starting until it resolves; wait before stopping it.
      const deadline = Date.now() + 10000;
      while (
        ids.some((id) => processes.runtime(id).status === "Starting") &&
        Date.now() < deadline
      ) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      const results = await Promise.allSettled(
        ids.map((id) => processes.stop(store.get(id))),
      );
      const errors = results.filter((result) => result.status === "rejected");
      if (errors.length || processes.activeIds().length) {
        dialog.showErrorBox(
          nativeT("Could not stop all projects"),
          errors
            .map((result) =>
              result.status === "rejected" ? errorMessage(result.reason) : "",
            )
            .join("\n"),
        );
        return;
      }
    }
    await terminals.closeAll();
    quitting = true;
    cloud?.cancelSignIn();
    finish();
  } finally {
    closing = false;
  }
};

// Isolate automated app runs from the user's normal saved projects.
if (process.env.DEV_BENCH_TEST_USER_DATA) {
  app.setPath("userData", process.env.DEV_BENCH_TEST_USER_DATA);
} else if (devUrl) {
  // Keep development sessions and their instance lock separate from the installed app.
  app.setPath("userData", path.join(app.getPath("appData"), "HauBench Dev"));
} else {
  const directory = path.join(app.getPath("appData"), "HauBench");
  // Preserve projects, cloud sessions and UI preferences from earlier names.
  const legacyDirectory = ["DevBench", "Dev Bench"]
    .map((name) => path.join(app.getPath("appData"), name))
    .find((folder) => existsSync(folder));
  if (!existsSync(directory) && legacyDirectory) {
    cpSync(legacyDirectory, directory, {
      recursive: true,
      errorOnExist: true,
      force: false,
    });
  }
  app.setPath("userData", directory);
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    window?.restore();
    window?.focus();
  });
  app
    .whenReady()
    .then(async () => {
      await hydrateLoginPath();
      app.setAppUserModelId("com.devbench.desktop");
      locale = new LocaleService(app.getPath("userData"));
      await locale.load();
      store = new ConfigStore(
        path.join(app.getPath("userData"), "projects.json"),
      );
      await store
        .load()
        .catch((error: unknown) =>
          dialog.showErrorBox(
            nativeT("Configuration error"),
            nativeT(errorMessage(error)),
          ),
        );
      cloud = new CloudService(
        app.getPath("userData"),
        changed,
        process.env.DEV_BENCH_API_ORIGIN ?? "",
      );
      await cloud
        .load()
        .catch((error: unknown) =>
          dialog.showErrorBox(
            nativeT("Cloud configuration error"),
            nativeT(errorMessage(error)),
          ),
        );
      updates = new UpdateService(
        app.getVersion(),
        // Unsigned macOS builds cannot replace themselves; they open the download page.
        app.isPackaged &&
          process.platform === "win32" &&
          !process.env.PORTABLE_EXECUTABLE_DIR,
        (status) => {
          if (window && !window.isDestroyed())
            window.webContents.send("updates:changed", status);
        },
      );
      registerActions();
      window = new BrowserWindow({
        width: 1280,
        height: 840,
        minWidth: 720,
        minHeight: 480,
        title: "HauBench",
        icon: path.join(
          __dirname,
          "assets",
          process.platform === "win32" ? "icon.ico" : "icon.png",
        ),
        autoHideMenuBar: true,
        webPreferences: {
          preload: path.join(__dirname, "preload.cjs"),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
        },
      });
      window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      window.webContents.on("will-navigate", (event) => event.preventDefault());
      window.webContents.session.setPermissionRequestHandler(
        (_contents, _permission, callback) => callback(false),
      );
      window.on("close", (event) => {
        if (!quitting) {
          event.preventDefault();
          void requestQuit();
        }
      });
      if (devUrl) await window.loadURL(devUrl);
      else await window.loadFile(rendererFile);
      // Automated runs never reach GitHub.
      if (!process.env.DEV_BENCH_TEST_USER_DATA) {
        const check = () => void updates.check().catch(() => undefined);
        setTimeout(check, 5000);
        setInterval(check, 4 * 60 * 60 * 1000);
      }
    })
    .catch((error: unknown) => {
      dialog.showErrorBox(
        nativeT("HauBench failed to start"),
        nativeT(errorMessage(error)),
      );
      app.quit();
    });
  app.on("before-quit", (event) => {
    if (!quitting && window && !window.isDestroyed()) {
      event.preventDefault();
      void requestQuit();
    }
  });
  app.on("window-all-closed", () => app.quit());
}
