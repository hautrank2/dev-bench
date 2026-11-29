import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import path from "node:path";

import { assertFolder } from "./config";
import { execute } from "./command";

export const hydrateLoginPath = async () => {
  if (process.platform !== "darwin") return;
  const shell = process.env.SHELL?.startsWith("/")
    ? process.env.SHELL
    : "/bin/zsh";
  const output = await execute(shell, [
    "-l",
    "-c",
    "printf '\\0DEV_BENCH_PATH\\0%s\\0' \"$PATH\"",
  ]).catch(() => "");
  const loginPath = output.split("\0DEV_BENCH_PATH\0")[1]?.split("\0")[0];
  process.env.PATH = [
    ...new Set((loginPath ?? process.env.PATH ?? "").split(":")),
  ]
    .concat(["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"])
    .join(":");
};

const launch = (executable: string, args: string[], cwd: string) =>
  new Promise<void>((resolve, reject) => {
    const env = { ...process.env };
    // Inherited, it would make VS Code (also Electron) start as plain Node.
    delete env.ELECTRON_RUN_AS_NODE;
    const child = spawn(executable, args, {
      cwd,
      env,
      detached: true,
      stdio: "ignore",
      windowsHide: false,
    });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });

export const openTerminal = async (folder: string) => {
  await assertFolder(folder);
  if (process.platform === "darwin") {
    const script = `on run argv
      tell application "Terminal"
        activate
        do script "cd -- " & quoted form of (item 1 of argv)
      end tell
    end run`;
    await execute("/usr/bin/osascript", ["-e", script, folder], folder);
    return;
  }
  if (process.platform !== "win32")
    throw new Error("Open Terminal is supported on Windows and macOS.");
  try {
    await launch("wt.exe", ["-d", folder], folder);
  } catch {
    // Encoded PowerShell avoids interpolating Unicode, quotes or metacharacters.
    const literal = folder.replaceAll("'", "''");
    const command = `Set-Location -LiteralPath '${literal}'`;
    await launch(
      "powershell.exe",
      [
        "-NoExit",
        "-EncodedCommand",
        Buffer.from(command, "utf16le").toString("base64"),
      ],
      folder,
    );
  }
};

const exists = (file: string) =>
  access(file).then(
    () => true,
    () => false,
  );

/**
 * Code.exe rather than code.cmd: a .cmd needs a shell, and a shell would
 * reinterpret folder names containing &, ^ or %.
 */
const findVsCodeWindows = async () => {
  const candidates = [
    process.env.LOCALAPPDATA &&
      path.join(process.env.LOCALAPPDATA, "Programs", "Microsoft VS Code"),
    process.env.ProgramFiles &&
      path.join(process.env.ProgramFiles, "Microsoft VS Code"),
    process.env["ProgramFiles(x86)"] &&
      path.join(process.env["ProgramFiles(x86)"], "Microsoft VS Code"),
    // The installer puts <install>/bin (holding code.cmd) on PATH.
    ...(process.env.PATH ?? "")
      .split(path.delimiter)
      .filter((entry) => /[\\/]bin[\\/]?$/i.test(entry))
      .map((entry) => path.dirname(entry.replace(/[\\/]+$/, ""))),
  ];
  for (const folder of candidates) {
    if (!folder) continue;
    const executable = path.join(folder, "Code.exe");
    if (await exists(executable)) return executable;
  }
  throw new Error(
    "Visual Studio Code was not found. Install it or add it to PATH.",
  );
};

export const openVsCode = async (folder: string) => {
  await assertFolder(folder);
  if (process.platform === "win32") {
    await launch(await findVsCodeWindows(), [folder], folder);
    return;
  }
  if (process.platform === "darwin") {
    await execute(
      "/usr/bin/open",
      ["-b", "com.microsoft.VSCode", folder],
      folder,
    ).catch(() => {
      throw new Error(
        "Visual Studio Code was not found. Install it or add it to PATH.",
      );
    });
    return;
  }
  await launch("code", [folder], folder);
};
