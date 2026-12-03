# HauBench

A desktop dashboard for projects made of several repositories/services: run and
stop dev servers, use Git, read logs, check ports, and back up each machine's
configuration with Google + MongoDB.

```text
Account → Project set per machine → Project → Repositories / services
                                    OpsDesk → server, client, mobile, broker
```

Each repository has its own folder, command, URL, Git checkout and process. A
project groups repositories; it is not the same as a single Git folder.
Details: [product model](docs/product-model.md).

## Download

Current version: **1.0.0**. What changed in each version:
[CHANGELOG.md](CHANGELOG.md).

Download **`HauBench-Setup-<version>.exe`** from the
[latest release](https://github.com/hautrank2/hau-bench/releases/latest)
and run it. If SmartScreen appears, click **More info → Run anyway**.
macOS and details: [download guide](docs/download.md).

## Releasing

The Git tag is the version source. Every release has a `## vX.Y.Z` section in
[CHANGELOG.md](CHANGELOG.md) describing what changed; write it first. Pushing
the tag runs `.github/workflows/release.yml`, which sets the version in
`package.json` from the tag, builds Windows and macOS installers, and publishes
a GitHub Release whose notes are that changelog section (the workflow fails if
the section is missing). The in-app **Releases** page shows the same notes.

```powershell
git tag -a v1.0.1 -m "v1.0.1"
```

```powershell
git push origin v1.0.1
```

A release uploads the Windows installer with its `.blockmap` and
`latest.yml` (read by the in-app updater) and the macOS `.dmg` files.

To make a release **required**, edit it on GitHub after the workflow finishes
and add `[required]` anywhere in the release notes. Apps older than that
release then show a dialog that only allows updating or quitting.

## Updates

HauBench checks GitHub Releases a few seconds after it starts and every four
hours. When a newer version exists, the header shows **New version
available** and **Releases** in the sidebar gets a **New** tag. The Releases
page lists the current version, every published version and its notes; the
current version is also shown at the bottom of the sidebar.

- Windows: **Install vX.Y.Z** downloads the update in the background;
  **Restart to update** asks to stop running projects like a normal quit,
  then installs and reopens HauBench.
- macOS: the app is not signed, so it cannot replace itself; **Open download
  page** opens the release to download the new `.dmg`.
- A required update (`[required]` in the notes of any newer release) shows
  **Update required** in red and a dialog that cannot be dismissed.

## Running locally

Requires Node.js 24, pnpm 10.4.1 and Git on PATH. On Windows install
[Git for Windows](https://git-scm.com/downloads/win) and
[Node.js](https://nodejs.org/en/download), then `npm install -g pnpm@10.4.1`.
Each managed repository installs its own dependencies; HauBench never does.

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm dev` opens Electron with Vite on `127.0.0.1:5173`. The renderer has HMR;
restart dev after changing `electron/` or `shared/`. Do not use a regular
browser instead of Electron: OS actions and the account go through
preload/main.

Development uses a separate `HauBench Dev` user data directory (on Windows,
`%APPDATA%\HauBench Dev`), so it can run alongside the installed app without
sharing its instance lock, saved projects or account session.

Set the default backend URL in `.env` at the repository root:

```dotenv
DEV_BENCH_API_ORIGIN=https://your-api.example.com
```

Template: `.env.example`. Restart dev/build after editing it; a server URL
saved in Settings still takes priority. Only put a public URL here, never a
backend secret. See the [.env guide](docs/cloud-setup.md#đặt-url-backend-qua-env).

## Usage

The app starts in **English**. Switch with **Settings → Language → Tiếng
Việt**; the UI changes immediately and the choice is remembered. The words
`project`, `port` and `Dashboard`, proper names and your own data are never
translated.

1. **Add Project**: give it a name and description, for example OpsDesk.
2. **Add Repository** for each part: server, client, mobile, broker…
3. Browse to the folder, set the command (`pnpm run dev`), Web URL and startup
   selection. If the command runs outside the repository root, fill in
   **Working directory (optional)**: `apps/web` (relative to the repository) or
   an absolute path. Leave it blank to use the repository folder. Run/Run All
   use this folder; Git, Copy Path and Open Terminal keep the repository folder.
   The folder must exist; it is kept in JSON export/import and cloud backups.
   Stop the repository before changing it.
4. Run a single repository, or **Run project** to run all of its repositories.
5. **Run All** on Projects only runs repositories marked Include in Run All;
   it skips repositories that are already running and reports each failure
   separately.

The Projects page is a table: each project row shows its repositories in a
subtable, so projects and all their repositories are controlled from one
screen. The sidebar expands Projects and each project to list its
repositories. Ports matches local Web URLs with real TCP listeners and PIDs;
Stats is a current snapshot; Utilities checks Node/pnpm/Git; Hosts is
read-only; Config Files opens common config files in the default editor and
never lists real `.env` files.

The Processes page was removed; old URLs redirect to Projects. The Projects,
Ports and Stats tables keep a sticky header while scrolling, up to
min(65vh, 640px) tall. Nested repository tables scroll on their own, up to
min(40vh, 320px).

**Run / Stop** only manages process trees HauBench started. Windows uses
`taskkill /T /F`; macOS sends SIGTERM to the process group, then SIGKILL if
needed. Processes outside the app are never stopped. Quitting with live
processes offers Stop All and Quit / Cancel. Running means the process is
alive, not that HTTP is ready.

Command and Web URL may be left blank. When an action needs one, the app opens
Edit Repository at that field. The URL does not set the server port: your
repository, script or env decides the real port. One OpsDesk could use:

| Repository | Command             | Web URL                 |
| ---------- | ------------------- | ----------------------- |
| server     | `pnpm run dev`      | `http://localhost:3003` |
| client     | `pnpm run dev`      | `http://localhost:3000` |
| mobile     | the repo's command  | may be blank            |
| broker     | `docker compose up` | may be blank            |

Logs keep stdout, stderr and lifecycle events: the latest 1,500 chunks, each
up to 32,000 characters. They offer Follow output and their own theme.

## In-app terminal

A repository page has **Logs** and **Terminal** tabs. Terminal is a real
interactive shell in the repository folder (PowerShell on Windows, `$SHELL`
on macOS), built on xterm.js and node-pty. The shell survives tab and page
changes and keeps the latest 200,000 characters of output; **Restart
terminal** closes the old shell and whatever it is running. Copy with `Ctrl+C`
while text is selected and paste with `Ctrl+V`. The **Open Terminal** menu
still opens an external terminal.

## Sidebar ordering

Drag and drop projects or repositories to reorder them; drop a repository on
another project's name to move it there. The right-click menu has **Move Up**,
**Move Down** and **Move to Project** for keyboard use. Stop a repository
before moving it to another project.

The repository right-click menu has Run/Stop, Open Web, open the remote page,
Open Terminal, Copy Path and a **Git** submenu (Pull Code, Git Commit, Push).
The project menu has Run/Stop project and Add Repository. Stop buttons and
menu items use the destructive (red) color.

## Notifications

Results and errors appear as toasts at the bottom. Errors and results with
details (Pull, Push, Commit, running a whole project) are kept under the bell
in the header: click an entry for details, delete entries one by one or
**Clear all**. The list lives in memory only (up to 200 entries) and is lost
when the app closes.

## Run command and Web URL suggestions

**Browse** opens at the folder you chose last time (remembered per machine
across restarts; if that folder was deleted, the OS default is used).

After you pick or type a folder, the form reads `package.json`, a .NET project
or Compose files to fill in **Run command** and **Web URL**. It only fills
empty fields, fields still holding the default, or fields it filled itself;
check the port before saving.

## Git

The repository menu has Copy Path, Open Terminal, Pull Code, Git Commit and
Push. Repositories with a Git remote also show **Open GitHub**, **Open GitLab**
or **Open repository** (prefers `origin`; HTTPS and SSH supported, SSH aliases
are not). The app shows the real root and branch and supports monorepo
subprojects; a shared checkout is locked so two Git writes never run at once.

- Pull Code: `git pull --ff-only`; never stashes, merges or rebases.
- Git Commit: select files (or **Select all**) → Stage selected → enter a
  message → Review staged files → see the full Final staged list → Confirm
  Commit. Unstaged and Staged are two columns, each with its own scroll;
  very large selections are `git add`-ed in batches.
- The confirmation step offers **Confirm Commit** and **Commit and Push**
  (needs an upstream). If the push fails, the commit stays; push again from
  the repository menu.
- Push status next to the changed-file count: **Pushed**, commits not yet
  pushed, commits behind upstream, or **No upstream**. It compares with the
  last fetch/pull/push; HauBench never fetches on its own.
- Files staged from a terminal are shown too; unstaged files are never
  committed. If the staged list changes outside the app, review it again.
- A failed stage, commit or hook keeps your message and reloads the real
  staged list.
- Push is separate from commit, pushes HEAD to the right upstream remote/ref,
  and never forces.
- Without an upstream, set one in a terminal:
  `git push --set-upstream <remote> <branch>`.
- Uses the machine's own credentials and hooks; no Git password or token is
  stored in the app.

## Theme and Settings

The HauBench logo is a custom terminal mark shared by the sidebar, favicon and
Windows icon. The source SVG is `src/assets/dev-bench.svg`, PNG/ICO files are
in `build/`; run `pnpm icons` after editing the SVG. See
[brand assets](build/README.md).

The look is inspired by VS Code: Dark uses a `#282c34` content area,
`#21252b` sidebar/header and soft `#343943` borders; Light uses a `#f7f8fb`
canvas, white cards and neutral gray chrome. Cards have subtle depth; corners
are 8px (12px large, 16px extra-large). The primary color is deep teal
`#0f766e` in both modes, with Lucide icons and shadcn/Radix/Tailwind patterns.
Labels always sit above inputs, selects and textareas; no floating labels.
The UI font is Segoe UI with a bundled **Be Vietnam Pro** fallback; logs use
**JetBrains Mono**. Fallback fonts (Latin/Vietnamese) are bundled for offline
use. Font and terminal library licenses are in `docs/licenses/`.

Settings → Appearance → Interface font: System default, Be Vietnam Pro or
JetBrains Mono. Applies immediately, is remembered, and is included in JSON
export/import; logs stay monospace. Older or cloud backups without a font
keep the current local choice on restore.

- One sidebar button shows the current theme and opens Light / Dark / System.
  Settings keeps the appearance tiles in sync.
- The active sidebar item has a light primary tint and a 1px primary border,
  keeps normal text/icon colors and uses a solid icon; repository dots always
  show runtime status. Applies to the full, collapsed and mobile sidebar.
- The sidebar has a soft shadow. Clicking a repository in the project tree
  opens its own page with Logs / Terminal tabs, Run/Stop, Open Web and that
  repository's actions. Reloading a repository URL expands its project; logs
  only scroll inside the output area.
- Text and icons on primary buttons are white in both modes.
- Buttons follow an MUI-style reference: contained with shadow, outlined with
  a primary border, text with a light hover tint; no uppercase labels, 8px
  corners. Primary for main actions, outline for secondary ones, text for
  Cancel/Edit/light navigation; secondary and status variants remain.
- Inputs, textareas and selects use a soft background, a fine gray border and
  a light shadow, with 8px corners, primary focus and a distinct error state.
- Stats cards use rose, lilac, mint and sand tones with large real values and
  ratio bars from real data.
- The Add/Edit project form has name and description only, no cover image.
- The sidebar collapses to an icon rail with the Collapse/Expand sidebar
  button and remembers its state. Hover an icon to see its name; mobile uses
  a full drawer.
- The logo sits in the full-height sidebar. Header and body belong to the
  content column; the Collapse/Expand button is at the start of the header.
- App modes: System / Light / Dark; the old blueDark preference becomes Dark.
- The in-app terminal and logs have 4 themes: Dark / White / Dracula / Rose.
  Dark (Midnight) comes first and is the default when no valid choice is
  saved; saved choices are kept. The old "Follow app" choice becomes Dark.
  Cloud backups send Dracula as `app` because the API has no newer value.
- The in-app terminal cursor can be Line (default), Block or Underline, with
  optional blinking (on by default). Stored per device.
- External terminals keep their own theme.
- Settings manages project sets, export/import, the account and cloud backup.

## Google account and cloud backup

The backend lives in the separate **hau-bench-server** repository (ASP.NET Core
.NET 10 + MongoDB). This repository only holds the Electron + React desktop
app; .NET is not needed to build it, and it never starts the backend. The
backend does not depend on the desktop source.

See the [connection guide](docs/cloud-setup.md). In Settings → Account &
backup, enter the backend origin, then Continue with Google. The account is
created on the first Google sign-in. The MongoDB URI and client secret only
live on the backend.

Each account holds many configuration snapshots per machine. Back up current
set creates a new snapshot; restoring always imports it as a new set. Source
code still goes through Git. Local Export JSON / Import JSON and project
management work without an account or backend.

## Storage and migration

`%APPDATA%\HauBench\projects.json` on Windows, the matching Electron userData
folder on macOS. On the first launch after the rename, the app copies data
from the old `DevBench` (or older `Dev Bench`) folder to `HauBench` if the new folder does not exist
yet, leaving the old one untouched. Workspace schema v3 holds sets, project
groups and repositories. v1/v2 files are migrated automatically, keeping
repository IDs and saving the original as `projects.json.legacy.bak`. Old
entries become single-repository projects. Backup schema v2 still imports v1.

JSON is written via temp file + rename; a corrupt JSON file is never silently
overwritten. Process state is not saved. The Google session is encrypted with
OS safeStorage, tied to the API origin, and never exported with the config.
After resetting the machine or keychain, sign in with Google again.

## Testing and packaging

```powershell
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm test:cloud-e2e
pnpm dist:win
```

- Vitest/RTL and desktop integration tests use temporary repositories and
  processes in `.test-artifacts/`.
- Backend/MongoDB tests run separately in the `hau-bench-server` repository.
- Desktop smoke tests drive the production renderer in real Electron.
- Cloud smoke connects to the .NET harness in the API repository; see
  `docs/cloud-setup.md`. Google identity is faked only in tests; production
  has no bypass.
- Native folder/save/quit dialogs are stubbed in tests. Clipboard, OS
  terminal/browser and real Google credentials have manual acceptance steps.
- Windows installer: `release/HauBench-Setup-<version>.exe`.
- Unpacked app: `release/win-unpacked/HauBench.exe`.
- Smoke-test the unpacked app with
  `node scripts/smoke-electron.mjs "release/win-unpacked/HauBench.exe"`.
- Installers are not code-signed. Backend source is never included in the
  desktop package.

### macOS

There are adapters for Terminal.app, the login PATH and process groups, plus
`pnpm dist:mac` (DMG/ZIP for Apple Silicon + Intel). Releases build macOS on
a GitHub macOS runner, and `.github/workflows/macos.yml` validates each push
to `main`. It has not been tested on a real Mac yet: terminal/PATH/stop tree,
build and signing still need acceptance on a Mac. See
[electron-builder](https://www.electron.build/v26/docs/features/multi-platform-build/).

Backend split results: [verification-repo-split.md](docs/verification-repo-split.md).
Current verification results: [verification.md](docs/verification.md).

## Troubleshooting

| Problem                          | Fix                                                        |
| -------------------------------- | ---------------------------------------------------------- |
| Git/pnpm missing                 | Check PATH in Utilities; install the tool, reopen the app  |
| Folder missing after restore     | Edit Repository and Browse to the folder again             |
| Failed / command exit code       | Read Logs; check the repository's command and dependencies |
| EADDRINUSE / Port Conflict       | Check Ports/PID; stop the outside process yourself         |
| Pull diverged / local changes    | Resolve history or changes in a terminal                   |
| Google redirect_uri_mismatch     | Check the OAuth Web client and callback URI origin         |
| Session expired                  | Sign in with Google again; other machines stay signed in   |
| Backup API unreachable           | Check backend/HTTPS/network; local features still work     |

Rules are adapted from OpsDesk Client and front-end-origin in `CLAUDE.md`,
`.claude/rules` and `docs/rules`. The two reference repositories are not
modified.
