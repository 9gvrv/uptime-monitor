"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { formatInterval } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  createMonitor,
  runMonitorCheck,
} from "@/lib/monitors/api";
import { ProxyApiError } from "@/lib/monitors/proxy-client";
import { queryKeys } from "@/lib/monitors/query-keys";

const intervals = [30, 60, 300, 600, 1_800, 3_600, 21_600, 86_400];

const formSchema = z.object({
  name: z.string().trim().min(1, "Enter a monitor name.").max(100),
  url: z
    .string()
    .trim()
    .transform((value) =>
      /^https?:\/\//i.test(value) ? value : `https://${value}`,
    )
    .pipe(
      z.url().refine((value) => {
        const protocol = new URL(value).protocol;
        return protocol === "http:" || protocol === "https:";
      }, "Enter an HTTP or HTTPS URL."),
    ),
  intervalSeconds: z.coerce.number().int().min(30).max(86_400),
  timeoutMs: z.coerce.number().int().min(100).max(60_000),
});

type FormValues = {
  name: string;
  url: string;
  intervalSeconds: string;
  timeoutMs: string;
};

type FieldName = keyof FormValues;
type FormErrors = Partial<Record<FieldName, string>>;

const initialValues: FormValues = {
  name: "",
  url: "",
  intervalSeconds: "300",
  timeoutMs: "5000",
};

function getApiFieldErrors(error: ProxyApiError): FormErrors {
  const result: FormErrors = {};
  for (const entry of error.errors) {
    if (!entry || typeof entry !== "object") continue;
    const field = "field" in entry ? entry.field : null;
    const message = "message" in entry ? entry.message : null;
    if (
      typeof field === "string" &&
      typeof message === "string" &&
      field in initialValues
    ) {
      result[field as FieldName] = message;
    }
  }
  return result;
}

export function NewMonitorSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);

  function updateField(field: FieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setFormError("");

    const parsed = formSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && field in initialValues) {
          nextErrors[field as FieldName] ??= issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setPending(true);
    try {
      const created = await createMonitor(parsed.data);
      setValues(initialValues);
      onOpenChange(false);
      toast.success("Monitor created");
      await queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
      void runMonitorCheck(created.id)
        .catch(() => {
          toast.error("Monitor created, but the first check could not run.");
        })
        .finally(() => {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.dashboard,
          });
        });
    } catch (error) {
      if (error instanceof ProxyApiError) {
        const apiErrors = getApiFieldErrors(error);
        if (error.statusCode === 409) {
          apiErrors.url = "A monitor with this URL already exists.";
        }
        setErrors(apiErrors);
        if (Object.keys(apiErrors).length === 0) {
          setFormError(error.message);
        }
      } else {
        setFormError("Could not create this monitor. Please try again.");
      }
    } finally {
      setPending(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setErrors({});
      setFormError("");
    }
    onOpenChange(nextOpen);
  }

  return (
    <Sheet onOpenChange={handleOpenChange} open={open}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md" side="right">
        <SheetHeader className="border-b border-border px-5 py-5">
          <SheetTitle>New monitor</SheetTitle>
          <SheetDescription>
            Choose a public HTTP or HTTPS URL to check.
          </SheetDescription>
        </SheetHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-5 py-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="monitor-name">Name</Label>
              <Input
                aria-describedby={errors.name ? "monitor-name-error" : undefined}
                aria-invalid={Boolean(errors.name)}
                autoComplete="off"
                id="monitor-name"
                maxLength={100}
                onChange={(event) => updateField("name", event.target.value)}
                placeholder="Production website"
                value={values.name}
              />
              {errors.name && (
                <p className="text-xs text-destructive" id="monitor-name-error">
                  {errors.name}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="monitor-url">URL</Label>
              <Input
                aria-describedby={errors.url ? "monitor-url-error" : undefined}
                aria-invalid={Boolean(errors.url)}
                autoComplete="url"
                id="monitor-url"
                maxLength={2048}
                onBlur={() => {
                  const url = values.url.trim();
                  if (url && !/^https?:\/\//i.test(url)) {
                    updateField("url", `https://${url}`);
                  } else if (url !== values.url) {
                    updateField("url", url);
                  }
                }}
                onChange={(event) => updateField("url", event.target.value)}
                placeholder="https://example.com"
                type="url"
                value={values.url}
              />
              {errors.url && (
                <p className="text-xs text-destructive" id="monitor-url-error">
                  {errors.url}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="monitor-interval">Check interval</Label>
              <Select
                onValueChange={(value) => updateField("intervalSeconds", value)}
                value={values.intervalSeconds}
              >
                <SelectTrigger aria-label="Check interval" id="monitor-interval">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {intervals.map((interval) => (
                    <SelectItem key={interval} value={String(interval)}>
                      {formatInterval(interval)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.intervalSeconds && (
                <p className="text-xs text-destructive" role="alert">
                  {errors.intervalSeconds}
                </p>
              )}
            </div>

            <details className="group rounded-lg border border-border px-3 py-3">
              <summary className="cursor-pointer text-sm font-medium outline-none marker:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/50">
                Advanced
              </summary>
              <div className="mt-4 flex flex-col gap-2">
                <Label htmlFor="monitor-timeout">Timeout (ms)</Label>
                <Input
                  aria-describedby={errors.timeoutMs ? "monitor-timeout-error" : undefined}
                  aria-invalid={Boolean(errors.timeoutMs)}
                  id="monitor-timeout"
                  max={60_000}
                  min={100}
                  onChange={(event) => updateField("timeoutMs", event.target.value)}
                  step={100}
                  type="number"
                  value={values.timeoutMs}
                />
                {errors.timeoutMs && (
                  <p className="text-xs text-destructive" id="monitor-timeout-error">
                    {errors.timeoutMs}
                  </p>
                )}
              </div>
            </details>

            {formError && (
              <p className="text-sm text-destructive" role="alert">
                {formError}
              </p>
            )}
          </div>
          <SheetFooter className="border-t border-border px-5 py-4">
            <Button disabled={pending} type="submit">
              {pending && <LoaderCircle aria-hidden="true" className="animate-spin" />}
              {pending ? "Creating monitor" : "Create monitor"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
