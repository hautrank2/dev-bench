import { z } from "zod";

import { cloudUrlSchema, setNameSchema } from "@shared/workspace";

export const serverFormSchema = z.object({ apiUrl: cloudUrlSchema });
export const setFormSchema = z.object({ name: setNameSchema });
export const settingsTabSchema = z.enum([
  "language",
  "appearance",
  "terminal",
  "projects",
  "account",
]);
export type SettingsTab = z.infer<typeof settingsTabSchema>;
export type SettingsProps = Record<string, never>;
export type UseSettingsProps = SettingsProps;
