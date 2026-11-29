import { readdir, stat } from "node:fs/promises";
import path from "node:path";

import type { FolderScan, ScanFolderRequest } from "../../shared/detect";
import { assertFolder } from "./config";
import { detectFolder } from "./detect";

export const SCAN_LIMIT = 200;
// Dependency folders are never repositories of their own.
const SKIPPED = new Set(["node_modules", "$RECYCLE.BIN"]);

// Windows paths differ only by case when they name the same folder.
const key = (folder: string) => {
  const resolved = path.resolve(folder);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
};
const isDirectory = (target: string) =>
  stat(target).then(
    (info) => info.isDirectory(),
    () => false,
  );

/** Lists the immediate subfolders of a folder; reads only, nothing runs. */
export const scanFolder = async (
  { folder }: ScanFolderRequest,
  savedFolders: string[],
): Promise<FolderScan> => {
  if (!path.isAbsolute(folder)) throw new Error("Choose an absolute folder.");
  const root = path.resolve(folder);
  await assertFolder(root);
  const entries = await readdir(root, { withFileTypes: true });
  const candidates = await Promise.all(
    entries
      .filter(
        (entry) => !entry.name.startsWith(".") && !SKIPPED.has(entry.name),
      )
      .map(async (entry) => {
        const child = path.join(root, entry.name);
        // Junctions and symlinked checkouts count when they lead to a folder.
        const directory =
          entry.isDirectory() ||
          (entry.isSymbolicLink() && (await isDirectory(child)));
        if (!directory) return undefined;
        // .git is a file in worktrees and submodules.
        const isGit = await stat(path.join(child, ".git")).then(
          () => true,
          () => false,
        );
        return { name: entry.name, folder: child, isGit };
      }),
  );
  // Repositories first, so the limit never drops one in favor of a plain folder.
  const found = candidates
    .filter((item) => item !== undefined)
    .sort(
      (a, b) =>
        Number(b.isGit) - Number(a.isGit) ||
        a.name.localeCompare(b.name, undefined, { numeric: true }),
    );
  const saved = new Set(savedFolders.map(key));
  const folders = await Promise.all(
    found.slice(0, SCAN_LIMIT).map(async (item) => ({
      ...item,
      ...(await detectFolder({ folder: item.folder }).catch(() => ({}))),
      added: saved.has(key(item.folder)),
    })),
  );
  return { folder: root, folders, omitted: found.length - folders.length };
};
