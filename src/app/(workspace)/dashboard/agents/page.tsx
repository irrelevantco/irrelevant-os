import { requireContext } from "@/lib/context";
import { AgentWorkspace } from "@/components/chat/workspace";
import { redirect } from "next/navigation";
export const metadata = { title: "iR Agent" };
export default async function Agent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const query = await searchParams;
  if (query.task && query.task !== "home") {
    const params = new URLSearchParams();
    for (const key of ["task", "lead", "page"])
      if (query[key]) params.set(key, query[key]);
    redirect(`/dashboard/agents/workflows?${params}`);
  }
  const { role } = await requireContext();
  if (role !== "owner")
    return (
      <p>
        The workspace owner uses private agent conversations and approves
        operational actions.
      </p>
    );
  return <AgentWorkspace />;
}
