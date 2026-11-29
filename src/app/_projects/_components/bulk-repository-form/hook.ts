import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";

import { projectInputSchema } from "@shared/contracts";
import type { ScannedFolder } from "@shared/detect";

import { projectsApi } from "~/api/api-list/projects";

import {
  bulkRepositoryFormSchema,
  type FolderRowValues,
  type UseBulkRepositoryFormProps,
} from "./type";

const toRow = (item: ScannedFolder): FolderRowValues => ({
  selected: false,
  folderName: item.name,
  isGit: item.isGit,
  added: item.added,
  source: item.source,
  name: item.name.slice(0, 120),
  folder: item.folder,
  command: item.command ?? "",
  url: item.url ?? "",
  includeInRunAll: true,
});
const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export const useBulkRepositoryForm = (props: UseBulkRepositoryFormProps) => {
  const form = useForm({
    resolver: zodResolver(bulkRepositoryFormSchema),
    defaultValues: {
      groupId: props.defaultGroupId,
      rows: [] as FolderRowValues[],
    },
  });
  const { fields, replace } = useFieldArray({
    control: form.control,
    name: "rows",
  });
  const rows = useWatch({ control: form.control, name: "rows" });
  const [scan, setScan] = useState<{ folder: string; omitted: number }>();
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");

  const chooseFolder = async () => {
    setScanError("");
    try {
      const folder = await projectsApi.pickFolder();
      if (!folder) return;
      setScanning(true);
      setScan(undefined);
      replace([]);
      form.clearErrors();
      const result = await projectsApi.scanFolder({ folder });
      replace(result.folders.map(toRow));
      setScan({ folder: result.folder, omitted: result.omitted });
    } catch (error) {
      setScanError(message(error));
    } finally {
      setScanning(false);
    }
  };
  const available = rows.filter((row) => !row.added);
  const selectedCount = available.filter((row) => row.selected).length;
  const toggleAll = (selected: boolean) =>
    rows.forEach((row, index) => {
      if (!row.added) form.setValue(`rows.${index}.selected`, selected);
    });
  const submit = form.handleSubmit(async (values) => {
    const inputs = values.rows
      .filter((row) => row.selected)
      .map((row) => projectInputSchema.parse(row));
    if (!inputs.length) return;
    try {
      await props.onSubmit({ groupId: values.groupId, inputs });
      props.onOpenChange(false);
    } catch (error) {
      form.setError("root", { message: message(error) });
    }
  });

  return {
    form,
    fields,
    rows,
    scan,
    scanning,
    scanError,
    chooseFolder,
    availableCount: available.length,
    selectedCount,
    allSelected:
      selectedCount === 0
        ? false
        : selectedCount === available.length
          ? true
          : ("indeterminate" as const),
    gitCount: rows.filter((row) => row.isGit).length,
    toggleAll,
    submit,
    isSubmitting: form.formState.isSubmitting,
  };
};
