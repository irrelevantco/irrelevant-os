"use client";
import { Sequence } from "@/components/interaction/sequence";
import { useActionState } from "react";
import { saveOperationsRecord } from "@/app/blueprint-actions";
import { Field, Feedback, Submit } from "@/components/forms";
import { Input, Select } from "@/components/ui/input";
export type OperationKind = "production" | "applicants" | "clients" | "jobs";
export type OperationRecord = {
  id: string;
  name: string;
  status: string;
  work_center?: string;
  quantity?: number;
  due_on?: string;
  role?: string;
  work_email?: string;
  contact_email?: string;
  customer?: string;
};
export function OperationsForm({
  kind,
  record,
}: {
  kind: OperationKind;
  record?: OperationRecord;
}) {
  const [state, action] = useActionState(saveOperationsRecord, {});
  const schedule = kind === "production" || kind === "jobs";
  const statuses = schedule
    ? ["planned", "in_progress", "complete", "cancelled"]
    : kind === "applicants"
      ? ["new", "contacted", "interview", "placed", "closed"]
      : ["active", "inactive"];
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={record?.id ?? ""} />
      <Sequence questions label="Question">
        <div className="space-y-4">
          <Field
            label={
              kind === "applicants"
                ? "Applicant name"
                : kind === "clients"
                  ? "Client company"
                  : "Work name"
            }
          >
            <Input
              name="name"
              defaultValue={record?.name}
              maxLength={120}
              required
            />
          </Field>
        </div>
        {kind === "production" && (
          <Field label="Work center / line">
            <Input
              name="work_center"
              defaultValue={record?.work_center}
              maxLength={100}
            />
          </Field>
        )}
        {kind === "production" && (
          <Field label="Planned quantity">
            <Input
              name="quantity"
              type="number"
              min={1}
              max={10000000}
              defaultValue={record?.quantity ?? 1}
              required
            />
          </Field>
        )}
        {kind === "jobs" && (
          <Field label="Customer or location">
            <Input
              name="customer"
              defaultValue={record?.customer}
              maxLength={120}
            />
          </Field>
        )}
        {schedule && (
          <Field label="Planned date">
            <Input
              name="due_on"
              type="date"
              required
              defaultValue={record?.due_on}
            />
          </Field>
        )}
        {kind === "applicants" && (
          <>
            <Field label="Role sought">
              <Input name="role" defaultValue={record?.role} maxLength={100} />
            </Field>
            <Field label="Contact email (optional)">
              <Input
                name="work_email"
                type="email"
                defaultValue={record?.work_email}
                maxLength={254}
              />
            </Field>
          </>
        )}
        {kind === "clients" && (
          <Field label="Work contact email (optional)">
            <Input
              name="contact_email"
              type="email"
              defaultValue={record?.contact_email}
              maxLength={254}
            />
          </Field>
        )}
        <div className="space-y-4">
          <Field label="Status">
            <Select name="status" defaultValue={record?.status ?? statuses[0]}>
              {statuses.map((s) => (
                <option key={s} value={s}>
                  {s.replaceAll("_", " ")}
                </option>
              ))}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Submit>{record ? "Save record" : "Add record"}</Submit>
            <Feedback state={state} />
          </div>
        </div>
      </Sequence>
    </form>
  );
}
