"use client";
import { Sequence } from "@/components/interaction/sequence";
import { WorkflowToggle } from "./workflow-toggle";
import { useActionState } from "react";
import {
  saveStudioSetup,
  saveEmployee,
  scheduleShift,
  cancelShift,
} from "@/app/studio-actions";
import { Field, Feedback, Submit } from "@/components/forms";
import { Input, Select } from "@/components/ui/input";
import type { Tables } from "@/lib/supabase/database.types";
import type { z } from "zod";
import type { preferencesSchema } from "@/lib/studio/contracts";
export function StudioSetup({
  settings,
  locked = false,
}: {
  settings: z.infer<typeof preferencesSchema>;
  locked?: boolean;
}) {
  const [state, action] = useActionState(saveStudioSetup, {});
  return (
    <form key={JSON.stringify(settings)} action={action} className="space-y-4">
      {locked ? (
        <>
          <input type="hidden" name="workflow" value={settings.workflow} />
          <p className="text-xs text-muted-foreground">
            Business type is managed in company setup above.
          </p>
        </>
      ) : (
        <WorkflowToggle key={settings.workflow} initial={settings.workflow} />
      )}
      <Field label="Payroll preparation">
        <Select
          name="payroll_provider"
          defaultValue={settings.payroll_provider}
        >
          <option value="undecided">Choose a provider later</option>
          <option value="existing">Keep my existing payroll provider</option>
          <option value="accountant">
            Prepare information for my accountant
          </option>
        </Select>
      </Field>
      <Field label="Planned pay cadence">
        <Select name="payroll_cadence" defaultValue={settings.payroll_cadence}>
          <option value="weekly">Weekly</option>
          <option value="biweekly">Every two weeks</option>
          <option value="semimonthly">Twice a month</option>
          <option value="monthly">Monthly</option>
        </Select>
      </Field>
      <Submit>Save workspace setup</Submit>
      <Feedback state={state} />
    </form>
  );
}
export function EmployeeForm({
  employee,
}: {
  employee?: Tables<"company_employees">;
}) {
  const [state, action] = useActionState(saveEmployee, {});
  return (
    <form
      key={JSON.stringify(employee)}
      action={action}
      className="grid gap-4 sm:grid-cols-2"
    >
      <input type="hidden" name="id" value={employee?.id ?? ""} />
      <Field label="Employee name">
        <Input
          name="name"
          required
          maxLength={120}
          defaultValue={employee?.name}
        />
      </Field>
      <Field label="Work email (optional)">
        <Input
          name="work_email"
          type="email"
          maxLength={254}
          defaultValue={employee?.work_email}
        />
      </Field>
      <Field label="Employee code (optional)">
        <Input
          name="employee_code"
          maxLength={40}
          defaultValue={employee?.employee_code}
        />
      </Field>
      <Field label="Department or role">
        <Input
          name="department"
          maxLength={100}
          defaultValue={employee?.department}
        />
      </Field>
      <Field label="Employee status">
        <Select name="status" defaultValue={employee?.status ?? "active"}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
      </Field>
      <div className="sm:col-span-2">
        <Submit>{employee ? "Save employee" : "Add employee"}</Submit>
        <Feedback state={state} />
      </div>
    </form>
  );
}
export function ShiftForm({
  employees,
}: {
  employees: Tables<"company_employees">[];
}) {
  const [state, action] = useActionState(scheduleShift, {});
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Sequence questions label="Question">
        <div className="space-y-4">
          <Field label="Employee">
            <Select name="employee_id" required>
              <option value="">Choose an employee</option>
              {employees
                .filter((e) => e.status === "active")
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
            </Select>
          </Field>
        </div>
        <div className="space-y-4">
          <Field label="Shift date (Eastern)">
            <Input type="date" name="date" required />
          </Field>
        </div>
        <div className="space-y-4">
          <Field label="Shift template">
            <Select name="preset" defaultValue="morning">
              <option value="morning">Morning · 7 am–3 pm</option>
              <option value="afternoon">Afternoon · 3 pm–11 pm</option>
              <option value="night">Night · 11 pm–7 am next day</option>
              <option value="custom">Custom times below</option>
            </Select>
          </Field>
        </div>
        <div className="space-y-4">
          <div className="flex gap-3">
            <Field label="Custom start">
              <Input name="start" type="time" defaultValue="07:00" />
            </Field>
            <Field label="Custom end">
              <Input name="end" type="time" defaultValue="15:00" />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Submit disabled={!employees.some((e) => e.status === "active")}>
              Schedule shift
            </Submit>
            <Feedback state={state} />
          </div>
        </div>
      </Sequence>
    </form>
  );
}
export function CancelShift({ id }: { id: string }) {
  const [state, action] = useActionState(cancelShift, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <Submit>Cancel shift</Submit>
      <Feedback state={state} />
    </form>
  );
}
