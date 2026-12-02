# Download HauBench

## Windows

1. Download **`HauBench-Setup-<version>.exe`** from the
   [latest release](https://github.com/hautrank2/hau-bench/releases/latest)
   (under **Assets**).
2. Run the `.exe` and click through the installer.
3. Open HauBench from the Start menu or the desktop shortcut.

If Windows shows "Windows protected your PC", click **More info → Run anyway**.
This appears because the installer is not code-signed yet.

That's it. You only need the `.exe`; ignore the other files on the release.

### Update

HauBench tells you when a new version is out: the header shows **New version
available**. Click it (or open **Releases** in the sidebar), then **Download
and install**, and **Restart to update** when the download finishes. Your
projects and settings are kept.

Some versions are marked as required. Then HauBench shows **Update required**
and you need to install it to keep using the app.

You can also download the new `.exe` yourself and run it over the old version.

### Uninstall

**Settings → Apps → Installed apps → HauBench → Uninstall**.

## Requirements

HauBench runs your projects, so install what they need:
[Git](https://git-scm.com/downloads) and your project tools, such as
[Node.js](https://nodejs.org) or the .NET SDK.

## macOS

Download the `.dmg` instead: `HauBench-<version>-arm64.dmg` for Apple Silicon
(M1 or newer) or `HauBench-<version>-x64.dmg` for Intel. Open it and drag
HauBench into Applications.

The app is not notarized yet. If macOS blocks it, open **System Settings →
Privacy & Security** and click **Open Anyway**. If it says the app "is
damaged", run this in Terminal and open it again:

```sh
xattr -dr com.apple.quarantine /Applications/HauBench.app
```

On macOS, HauBench tells you about new versions but cannot install them
itself yet: **Open download page** opens the release so you can download the
new `.dmg`.
