import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { ConfigStore } from "../electron/services/config";
import { scanFolder } from "../electron/services/scan";
import { fixture } from "./helpers";

const input = (folder: string, name = path.basename(folder)) => ({
  name,
  folder,
  command: "",
  url: "",
  includeInRunAll: true,
});

describe("adding several repositories", () => {
  it("lists only immediate subfolders, Git repositories first", async () => {
    const root = await fixture("scan");
    const web = path.join(root, "web");
    await mkdir(path.join(web, ".git"), { recursive: true });
    await writeFile(
      path.join(web, "package.json"),
      JSON.stringify({ scripts: { dev: "vite" } }),
    );
    const worker = path.join(root, "worker");
    await mkdir(worker);
    await writeFile(path.join(worker, ".git"), "gitdir: ../elsewhere\n");
    await mkdir(path.join(root, "assets", "nested"), { recursive: true });
    await mkdir(path.join(root, ".cache"));
    await mkdir(path.join(root, "node_modules"));
    await writeFile(path.join(root, "notes.txt"), "");

    const result = await scanFolder({ folder: root }, [
      process.platform === "win32" ? worker.toUpperCase() : worker,
    ]);
    expect(result.folder).toBe(root);
    expect(result.omitted).toBe(0);
    expect(result.folders.map((item) => item.name)).toEqual([
      "web",
      "worker",
      "assets",
    ]);
    expect(result.folders[0]).toEqual({
      name: "web",
      folder: web,
      isGit: true,
      added: false,
      command: "npm run dev",
      url: "http://localhost:5173",
      source: "package.json",
    });
    expect(result.folders[1]).toMatchObject({ isGit: true, added: true });
    expect(result.folders[2]).toMatchObject({ isGit: false, added: false });
  });

  it("reports a folder it cannot read", async () => {
    const root = await fixture("scan-missing");
    await expect(
      scanFolder({ folder: path.join(root, "missing") }, []),
    ).rejects.toThrow("Project folder is unavailable");
    await expect(scanFolder({ folder: "relative" }, [])).rejects.toThrow(
      "Choose an absolute folder.",
    );
  });

  it("saves every repository in one write, or none of them", async () => {
    const root = await fixture("save-many");
    const store = new ConfigStore(path.join(root, "settings", "projects.json"));
    await store.load();
    const group = await store.saveGroup({ name: "Suite", description: "" });
    const first = path.join(root, "first");
    const second = path.join(root, "second");
    await mkdir(first);
    await mkdir(second);

    await expect(
      store.saveMany({
        groupId: group.id,
        inputs: [input(first), input(path.join(root, "gone"))],
      }),
    ).rejects.toThrow("Project folder is unavailable");
    expect(store.list()).toEqual([]);

    const added = await store.saveMany({
      groupId: group.id,
      inputs: [input(first), input(second)],
    });
    expect(added.map((repo) => repo.name)).toEqual(["first", "second"]);
    expect(new Set(added.map((repo) => repo.id)).size).toBe(2);
    const reloaded = new ConfigStore(store.file);
    await reloaded.load();
    expect(reloaded.list()).toEqual(added);
    expect(reloaded.list().every((repo) => repo.groupId === group.id)).toBe(
      true,
    );
  });
});
