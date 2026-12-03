import { contextBridge, ipcRenderer } from "electron";

import type { DesktopApi } from "../shared/contracts";
import type { ShellEvent } from "../shared/terminal";
import type { UpdateStatus } from "../shared/updates";

const api: DesktopApi = {
  setLanguage: (language) => ipcRenderer.invoke("settings:language", language),
  startupStatus: () => ipcRenderer.invoke("settings:startup"),
  setOpenAtLogin: (enabled) =>
    ipcRenderer.invoke("settings:set-startup", enabled),
  saveGroup: (input) => ipcRenderer.invoke("groups:save", input),
  moveGroup: (input) => ipcRenderer.invoke("groups:move", input),
  moveRepository: (input) => ipcRenderer.invoke("projects:move", input),
  runGroup: (id) => ipcRenderer.invoke("groups:run", id),
  stopGroup: (id) => ipcRenderer.invoke("groups:stop", id),
  ports: () => ipcRenderer.invoke("inspect:ports"),
  systemInfo: () => ipcRenderer.invoke("inspect:system"),
  hosts: () => ipcRenderer.invoke("inspect:hosts"),
  configFiles: () => ipcRenderer.invoke("inspect:config-files"),
  openConfigFile: (input) => ipcRenderer.invoke("inspect:open-config", input),
  workspace: () => ipcRenderer.invoke("workspace:info"),
  createSet: (name) => ipcRenderer.invoke("workspace:create", name),
  selectSet: (id) => ipcRenderer.invoke("workspace:select", id),
  renameSet: (name) => ipcRenderer.invoke("workspace:rename", name),
  exportSet: (appearance) => ipcRenderer.invoke("workspace:export", appearance),
  previewImport: () => ipcRenderer.invoke("workspace:preview-import"),
  confirmImport: () => ipcRenderer.invoke("workspace:import"),
  cloudStatus: () => ipcRenderer.invoke("cloud:status"),
  configureCloud: (url) => ipcRenderer.invoke("cloud:configure", url),
  signIn: () => ipcRenderer.invoke("cloud:sign-in"),
  cancelSignIn: () => ipcRenderer.invoke("cloud:cancel-sign-in"),
  signOut: () => ipcRenderer.invoke("cloud:sign-out"),
  cloudBackups: () => ipcRenderer.invoke("cloud:backups"),
  backupSet: (appearance) => ipcRenderer.invoke("cloud:backup", appearance),
  previewRestore: (id) => ipcRenderer.invoke("cloud:preview-restore", id),
  list: () => ipcRenderer.invoke("projects:list"),
  saveProject: (value) => ipcRenderer.invoke("projects:save", value),
  saveProjects: (value) => ipcRenderer.invoke("projects:save-many", value),
  pickFolder: () => ipcRenderer.invoke("system:pick-folder"),
  detectFolder: (request) =>
    ipcRenderer.invoke("system:detect-folder", request),
  scanFolder: (request) => ipcRenderer.invoke("system:scan-folder", request),
  run: (id) => ipcRenderer.invoke("process:run", id),
  stop: (id) => ipcRenderer.invoke("process:stop", id),
  runAll: () => ipcRenderer.invoke("process:run-all"),
  logs: (id) => ipcRenderer.invoke("process:logs", id),
  clearLogs: (id) => ipcRenderer.invoke("process:clear-logs", id),
  clearErrors: (id) => ipcRenderer.invoke("repository:clear-errors", id),
  copyPath: (id) => ipcRenderer.invoke("system:copy-path", id),
  openTerminal: (id) => ipcRenderer.invoke("system:terminal", id),
  openVsCode: (id) => ipcRenderer.invoke("system:vscode", id),
  openWeb: (id) => ipcRenderer.invoke("system:web", id),
  openRemote: (id) => ipcRenderer.invoke("system:remote", id),
  shellOpen: (request) => ipcRenderer.invoke("shell:open", request),
  shellWrite: (request) => ipcRenderer.invoke("shell:write", request),
  shellResize: (request) => ipcRenderer.invoke("shell:resize", request),
  onShellEvent: (callback) => {
    const listener = (_event: unknown, value: ShellEvent) => callback(value);
    ipcRenderer.on("shell:event", listener);
    return () => ipcRenderer.removeListener("shell:event", listener);
  },
  gitStatus: (id) => ipcRenderer.invoke("git:status", id),
  stage: (request) => ipcRenderer.invoke("git:stage", request),
  commit: (request) => ipcRenderer.invoke("git:commit", request),
  pull: (id) => ipcRenderer.invoke("git:pull", id),
  push: (id) => ipcRenderer.invoke("git:push", id),
  updateStatus: () => ipcRenderer.invoke("updates:status"),
  checkUpdates: () => ipcRenderer.invoke("updates:check"),
  releases: () => ipcRenderer.invoke("updates:releases"),
  downloadUpdate: () => ipcRenderer.invoke("updates:download"),
  installUpdate: () => ipcRenderer.invoke("updates:install"),
  openRelease: (version) => ipcRenderer.invoke("updates:open", version),
  quitApp: () => ipcRenderer.invoke("app:quit"),
  onUpdateStatus: (callback) => {
    const listener = (_event: unknown, value: UpdateStatus) => callback(value);
    ipcRenderer.on("updates:changed", listener);
    return () => ipcRenderer.removeListener("updates:changed", listener);
  },
  onChanged: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("dashboard:changed", listener);
    return () => ipcRenderer.removeListener("dashboard:changed", listener);
  },
};
contextBridge.exposeInMainWorld("desktop", Object.freeze(api));
