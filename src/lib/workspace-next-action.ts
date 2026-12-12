type Context = {
  stages: { status: string; count: number }[];
  qualified: { id: string }[];
  next: { id: string; next_follow_up: string | null } | null;
};
export function workspaceNextAction(context: Context, today: string) {
  const count = (status: string) =>
    context.stages.find((s) => s.status === status)?.count ?? 0;
  if (context.next?.next_follow_up && context.next.next_follow_up <= today)
    return {
      title: "Pick up the next conversation.",
      label: "Review follow-up",
      href: `/dashboard/outreach/${context.next.id}`,
      reason:
        "An open lead has a recorded follow-up due. Review its contact history before preparing the next message.",
    };
  if (count("Ready for Outreach") > 0)
    return {
      title: "Turn verified research into an introduction.",
      label: "Review outreach drafts",
      href: "/dashboard/outreach",
      reason: `${count("Ready for Outreach")} leads are marked Ready for Outreach. Review each draft and its separate sending requirements.`,
    };
  if (context.qualified[0])
    return {
      title: "Make the next introduction specific.",
      label: "Continue research",
      href: `/dashboard/research/${context.qualified[0].id}`,
      reason:
        "A lead marked Qualified is next in your research queue. Verify sources before using them in outreach.",
    };
  if (count("Discovered") + count("Researching") > 0)
    return {
      title: "Find the detail worth starting with.",
      label: "Open research queue",
      href: "/dashboard/research",
      reason:
        "Your pipeline has prospects to research. Begin with one source-backed observation.",
    };
  return {
    title: "Start with a business you want to help.",
    label: "Import prospects",
    href: "/dashboard/imports",
    reason:
      "Bring in a contact file, preview it and choose your first prospect. No contact is made by importing.",
  };
}
