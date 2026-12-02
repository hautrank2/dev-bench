import type { UpdateStatus } from "@shared/updates";

import { bridge, unwrap } from "./projects";

export const updatesApi = {
  status: () => unwrap(bridge().updateStatus()),
  check: () => unwrap(bridge().checkUpdates()),
  releases: () => unwrap(bridge().releases()),
  download: () => unwrap(bridge().downloadUpdate()),
  install: () => unwrap(bridge().installUpdate()),
  open: (version?: string) => unwrap(bridge().openRelease(version)),
  quit: () => unwrap(bridge().quitApp()),
  subscribe: (listener: (status: UpdateStatus) => void) =>
    bridge().onUpdateStatus(listener),
};
