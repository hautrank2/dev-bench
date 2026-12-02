// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  compareVersions,
  parseReleases,
  pendingUpdate,
  type UpdateStatus,
} from "../shared/updates";
import { UpdateNotice } from "../src/components/layouts/app-layout/update-notice";
import { createFileRouter } from "../src/lib/file-router";
import { LocaleProvider } from "../src/providers/locale";
import { MessagesProvider } from "../src/providers/messages";

const api = vi.hoisted(() => ({
  status: vi.fn(),
  check: vi.fn(),
  releases: vi.fn(async () => []),
  download: vi.fn(async () => undefined),
  install: vi.fn(async () => undefined),
  open: vi.fn(async () => undefined),
  quit: vi.fn(async () => undefined),
  subscribe: vi.fn(() => () => undefined),
}));
vi.mock("../src/api/api-list/updates", () => ({ updatesApi: api }));

const release = (tag: string, body = "", extra = {}) => ({
  tag_name: tag,
  name: null,
  body,
  draft: false,
  prerelease: false,
  published_at: "2026-12-01T00:00:00Z",
  ...extra,
});

describe("release versions", () => {
  it("compares x.y.z numerically", () => {
    expect(compareVersions("1.10.0", "1.9.9")).toBe(1);
    expect(compareVersions("v1.0.0", "1.0.0")).toBe(0);
    expect(compareVersions("1.0.0", "1.0.1")).toBe(-1);
  });

  it("parses GitHub releases and the [required] marker", () => {
    const releases = parseReleases([
      release("v1.2.0", "Security fix\n[required]"),
      release("v1.1.0", "Features"),
      release("v1.3.0", "", { draft: true }),
      release("v2.0.0-beta.1", "", { prerelease: true }),
      release("nightly"),
    ]);
    expect(releases.map((item) => item.version)).toEqual(["1.2.0", "1.1.0"]);
    expect(releases[0]).toMatchObject({
      name: "v1.2.0",
      notes: "Security fix",
      required: true,
    });
    expect(releases[1].required).toBe(false);
  });

  it("requires an update when any newer release is required", () => {
    const releases = parseReleases([
      release("v1.2.0"),
      release("v1.1.0", "[required]"),
      release("v1.0.0", "[REQUIRED]"),
    ]);
    expect(pendingUpdate(releases, "1.0.0")).toMatchObject({
      latest: { version: "1.2.0" },
      required: true,
    });
    // Required releases at or below the current version no longer apply.
    expect(pendingUpdate(releases, "1.1.0")).toMatchObject({
      latest: { version: "1.2.0" },
      required: false,
    });
    expect(pendingUpdate(releases, "1.2.0").latest).toBeUndefined();
  });
});

const status = (value: Partial<UpdateStatus>): UpdateStatus => ({
  current: "1.0.0",
  phase: "available",
  required: false,
  canInstall: true,
  ...value,
});
const latest = {
  version: "1.1.0",
  name: "v1.1.0",
  notes: "Fixes",
  required: false,
};

const mount = () => {
  window.location.hash = "#/";
  const router = createFileRouter(
    { "/src/app/page.tsx": { default: () => <UpdateNotice /> } },
    {},
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <LocaleProvider>
        <MessagesProvider>
          <RouterProvider router={router} />
        </MessagesProvider>
      </LocaleProvider>
    </QueryClientProvider>,
  );
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("header update notice", () => {
  it("stays hidden without a newer version", async () => {
    api.status.mockResolvedValue(status({ phase: "latest" }));
    mount();
    await waitFor(() => expect(api.status).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(
      screen.queryByRole("button", { name: /New version available/ }),
    ).not.toBeInTheDocument();
  });

  it("shows a button when a newer version exists", async () => {
    api.status.mockResolvedValue(status({ latest }));
    mount();
    expect(
      await screen.findByRole("button", { name: /New version available/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("blocks the app with a required update until it is installed", async () => {
    api.status.mockResolvedValue(
      status({ latest: { ...latest, required: true }, required: true }),
    );
    mount();
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("HauBench 1.1.0 is required");
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Download and install" }));
    expect(api.download).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Quit HauBench" }));
    expect(api.quit).toHaveBeenCalled();
  });

  it("opens the download page where the app cannot install itself", async () => {
    api.status.mockResolvedValue(
      status({
        latest: { ...latest, required: true },
        required: true,
        canInstall: false,
      }),
    );
    mount();
    fireEvent.click(
      await screen.findByRole("button", { name: "Open download page" }),
    );
    expect(api.open).toHaveBeenCalledWith("1.1.0");
  });
});
