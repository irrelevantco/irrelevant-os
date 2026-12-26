import { workspaceBlueprint } from "@/lib/workspace/data";
import { Morning } from "@/components/workspace/morning";
import { requireContext } from "@/lib/context";
import { playbookState } from "@/lib/playbook/server";
import { PlaybookWorkspace } from "@/components/playbook/workspace";
import "./playbook.css";
export const metadata = { title: "Daily Playbook" };
export default async function Playbook() {
  const context = await requireContext();
  const { blueprint } = await workspaceBlueprint();
  if (blueprint?.navigation.generated)
    return <Morning preset={blueprint.preset} />;
  if (context.role !== "owner")
    return <p>Playbook is available to the workspace owner.</p>;
  return (
    <PlaybookWorkspace
      key={context.organization.id}
      initial={await playbookState(context)}
    />
  );
}
