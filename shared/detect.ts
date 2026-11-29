import { z } from "zod";

export const detectFolderSchema = z.object({
  folder: z.string().trim().min(1).max(4096),
  workingDirectory: z.string().trim().max(4096).optional(),
});

export type DetectFolderRequest = z.infer<typeof detectFolderSchema>;
/** Values guessed from a repository's own files; every part is optional. */
export type FolderSuggestion = {
  command?: string;
  url?: string;
  /** File the suggestion came from. */
  source?: string;
};

export const scanFolderSchema = detectFolderSchema.pick({ folder: true });
export type ScanFolderRequest = z.infer<typeof scanFolderSchema>;
/** An immediate subfolder offered when adding several repositories. */
export type ScannedFolder = FolderSuggestion & {
  name: string;
  folder: string;
  isGit: boolean;
  /** Already saved in the active project set. */
  added: boolean;
};
export type FolderScan = {
  folder: string;
  folders: ScannedFolder[];
  /** Subfolders left out because the folder holds too many. */
  omitted: number;
};
