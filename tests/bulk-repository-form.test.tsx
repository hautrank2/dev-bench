// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BulkRepositoryFormDialog } from "../src/app/_projects/_components/bulk-repository-form";

const groupId = "11111111-1111-4111-8111-111111111111";
const api = vi.hoisted(() => ({
  pickFolder: vi.fn(async () => "/work"),
  scanFolder: vi.fn(async () => ({
    folder: "/work",
    omitted: 0,
    folders: [
      {
        name: "client",
        folder: "/work/client",
        isGit: true,
        added: false,
        command: "pnpm run dev",
        url: "http://localhost:5173",
        source: "package.json",
      },
      { name: "server", folder: "/work/server", isGit: true, added: true },
      { name: "docs", folder: "/work/docs", isGit: false, added: false },
    ],
  })),
}));
vi.mock("../src/api/api-list/projects", () => ({ projectsApi: api }));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
afterEach(cleanup);

const mount = async (onSubmit = vi.fn(async () => undefined)) => {
  const onOpenChange = vi.fn();
  render(
    <BulkRepositoryFormDialog
      open
      groups={[{ id: groupId, name: "Suite", description: "" }]}
      defaultGroupId={groupId}
      onSubmit={onSubmit}
      onOpenChange={onOpenChange}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Browse parent folder" }));
  await screen.findByText("Subfolders: 3 · Git repositories: 2");
  return { onSubmit, onOpenChange };
};
const check = (name: string) =>
  fireEvent.click(screen.getByRole("checkbox", { name }));

describe("Add multiple repositories", () => {
  it("saves only ticked folders with the values filled in", async () => {
    const { onSubmit, onOpenChange } = await mount();
    expect(api.scanFolder).toHaveBeenCalledWith({ folder: "/work" });
    expect(
      screen.getByRole("button", { name: "Add selected (0)" }),
    ).toBeDisabled();
    expect(screen.queryByLabelText("Run command")).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "server" })).toBeDisabled();
    expect(screen.getByText("Already added")).toBeInTheDocument();

    check("client");
    expect(screen.getByLabelText("Run command")).toHaveValue("pnpm run dev");
    expect(screen.getByLabelText("Web URL")).toHaveValue(
      "http://localhost:5173",
    );
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "storefront" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add selected (1)" }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSubmit).toHaveBeenCalledWith({
      groupId,
      inputs: [
        {
          name: "storefront",
          folder: "/work/client",
          command: "pnpm run dev",
          url: "http://localhost:5173",
          includeInRunAll: true,
        },
      ],
    });
  });

  it("selects every new folder and validates only the ticked ones", async () => {
    const { onSubmit } = await mount();
    check("Select all");
    expect(screen.getAllByLabelText("Name")).toHaveLength(2);
    expect(screen.getByRole("checkbox", { name: "server" })).not.toBeChecked();

    const urls = screen.getAllByLabelText("Web URL");
    expect(urls[1]).toHaveValue("");
    fireEvent.change(urls[1] as HTMLElement, {
      target: { value: "file:///etc/passwd" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add selected (2)" }));
    expect(
      await screen.findByText("Enter an http:// or https:// URL"),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    check("docs");
    fireEvent.click(screen.getByRole("button", { name: "Add selected (1)" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });

  it("stays open and shows why saving failed", async () => {
    const { onOpenChange } = await mount(
      vi.fn(async () => {
        throw new Error("Project folder is unavailable: /work/client");
      }),
    );
    check("client");
    fireEvent.click(screen.getByRole("button", { name: "Add selected (1)" }));
    expect(
      await screen.findByText(/Project folder is unavailable/),
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Name")).toHaveValue("client");
  });
});
