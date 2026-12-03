# Changelog

Each `## vX.Y.Z` section below becomes the notes of that GitHub Release (the
release workflow copies it), and the in-app **Releases** page shows those
notes. Write user-facing changes; add a new section before tagging.

The 0.2.x sections are kept as history only: their tags and GitHub Releases
were removed, so v1.0.0 is the oldest published version. Commits:
v0.2.0 `c6eec00`, v0.2.1 `034a054`, v0.2.2 `a75f16a`, v0.2.3 `9520944`.

## v1.0.0

First stable release of HauBench. Everything from the 0.2.x previews, plus:

- The update button now names the version it installs, for example
  **Install v1.0.0**, instead of "Download and install".
- The version at the bottom of the sidebar is shown as a centered badge
  (HauBench vX.Y.Z).

Upgrading:

- From **v0.2.1 – v0.2.3** on Windows: HauBench offers this update in the
  header and under **Releases**; projects and settings are kept.
- From **v0.2.0**, or from builds that were labelled 1.0.0 / 1.1.0 before the
  version renumbering: download `HauBench-Setup-1.0.0.exe` and install it over
  the old version.
- macOS: download the new `.dmg` from this release.

## v0.2.3

- **Open at login**: new option under **Settings → Language → Startup**.
  When it is on, HauBench registers itself with the system and appears in
  Windows **Settings → Apps → Startup**. Only available in the installed app.
- Settings are split into tabs: Language, Appearance, Terminal, Project sets,
  Account & backup.
- Quieter update notice: no more pop-up toast; the header button uses a
  softer style; **Releases** in the sidebar shows a **New** tag (a dot when
  the sidebar is collapsed) when an update exists.
- The current version is shown at the bottom of the sidebar.
- Development runs (`pnpm dev`) use a separate data folder,
  `%APPDATA%\HauBench Dev`, so they no longer share projects or the
  single-instance lock with the installed app.

## v0.2.2

- No app changes from v0.2.1. Release numbering moved to 0.2.x so that
  1.0.0 marks the first stable release; documentation and developer commands
  were updated.

## v0.2.1

- Renamed the app from DevBench to **HauBench** (window, logo, installers).
  Data moves to `%APPDATA%\HauBench`, copied from the old folder on first
  launch.
- **In-app updates**: HauBench checks GitHub Releases at start and every four
  hours. The header shows **New version available** and the new **Releases**
  page lists every published version with its notes.
- Windows downloads and installs updates in the app; macOS opens the release
  page (the app is not signed).
- A release can be marked required; older apps then show a dialog that only
  allows updating or quitting.

## v0.2.0

First published build, still named **DevBench** (no in-app updates).

- Projects made of several repositories: run and stop dev servers, Run All /
  Stop All, logs with colored levels, ports, Git status, commit, pull, push.
- Add multiple repositories at once by scanning a folder.
- Open a repository in VS Code, a terminal or the browser.
- Delete logs and clear errors from a repository page.
- Project sets per machine, import/export, and Google sign-in with cloud
  backup.
- English and Vietnamese interface, light/dark themes, terminal palettes.
- Windows installer and macOS `.dmg` built from Git tags.
