import { SupportLinks } from "@/components/support-links";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
export default function Setup() {
  return (
    <AuthShell
      eyebrow="Invitation required"
      title="We’re preparing your workspace."
      description="You’ll receive an invitation when it’s ready. If you already have one, contact iRRELEVANT CO for help."
    >
      <SupportLinks />
      <Button asChild>
        <Link href="/login">Check again</Link>
      </Button>
    </AuthShell>
  );
}
