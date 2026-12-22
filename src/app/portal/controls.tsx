"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { PanelLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  access,
  availability,
  sections,
  views,
  type View,
} from "@/lib/neon/navigation";

export function Rail({
  current,
  owner,
  operator,
}: {
  current: View;
  owner: boolean;
  operator: boolean;
}) {
  const [closed, setClosed] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const links = (
    <nav aria-label="Workspace" className="space-y-1">
      {views
        .filter((v) => access(v, owner, operator))
        .map((v) => (
          <Link
            key={v}
            prefetch={false}
            onClick={() => drawer.current?.close()}
            href={"/portal?view=" + v}
            aria-current={v === current ? "page" : undefined}
            className="min-h-11 flex items-center justify-between gap-2 rounded-2xl px-3 hover:bg-white/10 aria-[current=page]:bg-lime-200 aria-[current=page]:text-black"
          >
            <span>{sections[v]}</span>
            <small className="text-xs whitespace-nowrap">
              {availability(v)}
            </small>
          </Link>
        ))}
    </nav>
  );
  return (
    <>
      <button
        type="button"
        aria-label={
          closed ? "Show workspace navigation" : "Hide workspace navigation"
        }
        aria-expanded={!closed}
        onClick={() => setClosed(!closed)}
        className={
          "hidden xl:flex fixed z-20 left-0 top-1/2 rounded-r-full items-center justify-center w-11 h-16 bg-lime-200 text-black " +
          (closed ? "rail-closed" : "")
        }
      >
        <PanelLeft size={20} />
      </button>
      {!closed && (
        <aside className="hidden xl:block fixed left-11 top-5 bottom-5 w-[264px] overflow-auto surface-glass rounded-3xl p-3">
          <h2 className="p-3 text-lg font-semibold">Workspace</h2>
          {links}
        </aside>
      )}
      <Button
        className="xl:hidden min-h-11 rounded-full"
        onClick={() => drawer.current?.showModal()}
        aria-haspopup="dialog"
      >
        <PanelLeft /> Menu
      </Button>
      <dialog
        ref={drawer}
        aria-label="Workspace menu"
        className="fixed inset-y-0 left-0 right-auto my-auto ml-0 max-h-dvh h-dvh w-80 max-w-[95vw] rounded-r-3xl bg-[#111711] text-white p-4 backdrop:bg-black/70"
      >
        <div className="flex justify-between items-center mb-3">
          <strong>Workspace</strong>
          <Button
            variant="outline"
            aria-label="Close menu"
            onClick={() => drawer.current?.close()}
          >
            <X />
          </Button>
        </div>
        {links}
      </dialog>
    </>
  );
}

export function DeleteLead({
  id,
  name,
  revision,
  action,
}: {
  id: string;
  name: string;
  revision: string;
  action: (form: FormData) => Promise<void>;
}) {
  const confirm = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="text-red-200"
        onClick={() => confirm.current?.showModal()}
      >
        Delete lead
      </Button>
      <dialog
        ref={confirm}
        aria-label={"Delete " + name + "?"}
        className="fixed m-auto max-w-[min(28rem,90vw)] rounded-3xl bg-[#161c17] p-6 text-white backdrop:bg-black/75"
      >
        <h3 className="text-2xl wrap-anywhere">Move {name} to Trash?</h3>
        <p className="my-4">
          Drafts, follow-ups and conversation history stay with the lead. Queued
          emails and pending preparation are cancelled. Restoring the lead won’t
          restart them.
        </p>
        <form
          action={action}
          className="flex flex-wrap gap-3"
          onSubmit={() => confirm.current?.close()}
        >
          <input type="hidden" name="op" value="trash" />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="revision" value={revision} />
          <input type="hidden" name="business" value={name} />
          <Button
            type="button"
            autoFocus
            variant="outline"
            onClick={() => confirm.current?.close()}
          >
            Cancel
          </Button>
          <Button
            name="confirmed"
            value="yes"
            className="bg-red-200 text-black hover:bg-red-300"
          >
            Move to Trash
          </Button>
        </form>
      </dialog>
    </>
  );
}
