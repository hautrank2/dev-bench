import type { Control } from "react-hook-form";
import { z } from "zod";

import { projectInputSchema, type SaveProjects } from "@shared/contracts";
import type { ProjectGroup } from "@shared/workspace";

const folderRowSchema = z.object({
  selected: z.boolean(),
  folderName: z.string(),
  isGit: z.boolean(),
  added: z.boolean(),
  source: z.string().optional(),
  name: z.string(),
  folder: z.string(),
  command: z.string(),
  url: z.string(),
  includeInRunAll: z.boolean(),
});

export const bulkRepositoryFormSchema = z
  .object({
    groupId: z.uuid("Select a valid project for this repository"),
    rows: z.array(folderRowSchema),
  })
  .superRefine((value, ctx) => {
    // Only ticked folders are saved, so only they have to be valid.
    value.rows.forEach((row, index) => {
      if (!row.selected) return;
      for (const issue of projectInputSchema.safeParse(row).error?.issues ?? [])
        ctx.addIssue({
          code: "custom",
          message: issue.message,
          path: ["rows", index, ...issue.path],
        });
    });
  });

export type BulkRepositoryFormValues = z.infer<typeof bulkRepositoryFormSchema>;
export type FolderRowValues = BulkRepositoryFormValues["rows"][number];

export type BulkRepositoryFormProps = {
  groups: ProjectGroup[];
  defaultGroupId: string;
  onSubmit: (values: SaveProjects) => Promise<void>;
  onOpenChange: (open: boolean) => void;
};
export type BulkRepositoryFormDialogProps = BulkRepositoryFormProps & {
  open: boolean;
};
export type UseBulkRepositoryFormProps = BulkRepositoryFormProps;
export type FolderRowProps = {
  control: Control<BulkRepositoryFormValues>;
  index: number;
  row: FolderRowValues;
};
