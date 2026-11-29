import { FolderOpen } from "lucide-react";
import { Controller } from "react-hook-form";

import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { useLocale } from "~/providers/locale/context";

import { FolderRow } from "./folder-row";
import { useBulkRepositoryForm } from "./hook";
import type {
  BulkRepositoryFormDialogProps,
  BulkRepositoryFormProps,
} from "./type";

export const BulkRepositoryFormDialog = ({
  open,
  ...props
}: BulkRepositoryFormDialogProps) => (
  <Dialog open={open} onOpenChange={props.onOpenChange}>
    <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
      <BulkRepositoryForm {...props} />
    </DialogContent>
  </Dialog>
);

export const BulkRepositoryForm = (props: BulkRepositoryFormProps) => {
  const { t } = useLocale();
  const state = useBulkRepositoryForm(props);
  return (
    <form
      onSubmit={state.submit}
      noValidate
      className="projects-bulk-form flex min-h-0 flex-col"
    >
      <DialogHeader className="border-b px-6 py-5">
        <DialogTitle>{t("Add Multiple Repositories")}</DialogTitle>
        <DialogDescription>
          {t("Choose a folder, then tick the subfolders to add.")}
        </DialogDescription>
      </DialogHeader>
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <FieldSet disabled={state.isSubmitting}>
          <FieldLegend className="sr-only">
            {t("Project configuration")}
          </FieldLegend>
          <FieldGroup>
            <Controller
              control={state.form.control}
              name="groupId"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid || undefined}>
                  <FieldLabel htmlFor="bulk-repository-project">
                    {t("Project")}
                  </FieldLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="bulk-repository-project"
                      className="w-full"
                    >
                      <SelectValue placeholder={t("Choose a project")} />
                    </SelectTrigger>
                    <SelectContent>
                      {props.groups.map((group) => (
                        <SelectItem key={group.id} value={group.id}>
                          {group.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
            <Field data-invalid={!!state.scanError || undefined}>
              <FieldLabel htmlFor="bulk-repository-folder">
                {t("Parent folder")}
              </FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="bulk-repository-folder"
                  readOnly
                  value={state.scan?.folder ?? ""}
                  placeholder="D:\Projects"
                />
                <Button
                  type="button"
                  variant="outline"
                  loading={state.scanning}
                  onClick={() => void state.chooseFolder()}
                  aria-label={t("Browse parent folder")}
                >
                  <FolderOpen /> {t(" Browse")}
                </Button>
              </div>
              <FieldDescription role="status">
                {state.scanning
                  ? t("Scanning folder…")
                  : state.scan
                    ? t("Subfolders: {0} · Git repositories: {1}", {
                        0: state.rows.length,
                        1: state.gitCount,
                      })
                    : t("Only folders directly inside it are listed.")}
              </FieldDescription>
              <FieldError>{state.scanError}</FieldError>
            </Field>
            {state.scan && state.rows.length === 0 && (
              <p className="text-center text-muted-foreground">
                {t("This folder has no subfolders.")}
              </p>
            )}
            {state.rows.length > 0 && (
              <div className="space-y-3">
                <Field orientation="horizontal" className="px-4">
                  <Checkbox
                    id="bulk-repository-all"
                    checked={state.allSelected}
                    disabled={!state.availableCount}
                    onCheckedChange={(checked) =>
                      state.toggleAll(checked === true)
                    }
                  />
                  <FieldLabel htmlFor="bulk-repository-all">
                    {t("Select all")}
                  </FieldLabel>
                </Field>
                <ul className="space-y-2">
                  {state.fields.map((field, index) => {
                    const row = state.rows[index];
                    return (
                      row && (
                        <FolderRow
                          key={field.id}
                          control={state.form.control}
                          index={index}
                          row={row}
                        />
                      )
                    );
                  })}
                </ul>
              </div>
            )}
            {!!state.scan?.omitted && (
              <FieldDescription>
                {t("Folders not listed: {0}. Choose a more specific folder.", {
                  0: state.scan.omitted,
                })}
              </FieldDescription>
            )}
          </FieldGroup>
        </FieldSet>
      </div>
      {/* Save errors stay outside the scroll area so a long list cannot hide them. */}
      <FieldError
        className="whitespace-pre-wrap break-words border-t px-6 py-3"
        errors={[state.form.formState.errors.root]}
      />
      <DialogFooter className="border-t bg-card px-6 py-4">
        <Button
          type="button"
          variant="text"
          disabled={state.isSubmitting}
          onClick={() => props.onOpenChange(false)}
        >
          {t("Cancel")}
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={state.isSubmitting}
          disabled={!state.selectedCount}
        >
          {t("Add selected ({0})", { 0: state.selectedCount })}
        </Button>
      </DialogFooter>
    </form>
  );
};
