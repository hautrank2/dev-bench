import { GitBranch } from "lucide-react";
import { Controller } from "react-hook-form";

import { Checkbox } from "~/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { cn } from "~/lib/utils";
import { useLocale } from "~/providers/locale/context";

import type { FolderRowProps } from "./type";

const TEXT_FIELDS = [
  {
    name: "name",
    label: "Name",
    placeholder: "Enter a repository name",
    mono: false,
  },
  {
    name: "command",
    label: "Run command",
    placeholder: "pnpm run dev",
    mono: true,
  },
  {
    name: "url",
    label: "Web URL",
    placeholder: "http://localhost:3000",
    mono: false,
  },
] as const;

export const FolderRow = ({ control, index, row }: FolderRowProps) => {
  const { t } = useLocale();
  const id = `bulk-repository-${index}`;
  return (
    <li
      data-folder={row.folder}
      className={cn(
        "projects-bulk-row rounded-lg border",
        row.selected && "border-primary",
      )}
    >
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <Controller
          control={control}
          name={`rows.${index}.selected`}
          render={({ field }) => (
            <Checkbox
              id={id}
              ref={field.ref}
              checked={field.value}
              disabled={row.added}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
          )}
        />
        <FieldLabel
          htmlFor={id}
          className={cn(
            "min-w-0 flex-1 break-all",
            row.added && "text-muted-foreground",
          )}
        >
          {row.folderName}
        </FieldLabel>
        {row.source && (
          <span className="text-xs text-muted-foreground">{row.source}</span>
        )}
        {row.isGit && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full",
              "bg-primary/10 px-2 py-0.5 text-xs text-primary-ink",
            )}
          >
            <GitBranch className="size-3" />
            Git
          </span>
        )}
        {row.added && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {t("Already added")}
          </span>
        )}
      </div>
      {row.selected && (
        <div className="grid gap-4 border-t p-4 sm:grid-cols-2">
          {TEXT_FIELDS.map((item) => (
            <Controller
              key={item.name}
              control={control}
              name={`rows.${index}.${item.name}`}
              render={({ field, fieldState }) => (
                <Field
                  data-invalid={fieldState.invalid || undefined}
                  className={cn(item.name === "url" && "sm:col-span-2")}
                >
                  <FieldLabel htmlFor={`${id}-${item.name}`}>
                    {t(item.label)}
                  </FieldLabel>
                  <Input
                    {...field}
                    id={`${id}-${item.name}`}
                    aria-invalid={fieldState.invalid}
                    placeholder={t(item.placeholder)}
                    className={cn(item.mono && "font-mono")}
                  />
                  <FieldError errors={[fieldState.error]} />
                </Field>
              )}
            />
          ))}
          <Controller
            control={control}
            name={`rows.${index}.includeInRunAll`}
            render={({ field }) => (
              <Field orientation="horizontal" className="sm:col-span-2">
                <Checkbox
                  id={`${id}-run-all`}
                  checked={field.value}
                  onCheckedChange={(checked) =>
                    field.onChange(checked === true)
                  }
                />
                <FieldLabel htmlFor={`${id}-run-all`}>
                  {t("Include in Run All")}
                </FieldLabel>
              </Field>
            )}
          />
        </div>
      )}
    </li>
  );
};
