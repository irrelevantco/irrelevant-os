import { chatOwner, chatFailure, privateHeaders } from "@/lib/chat/server";
import { localSetupKit } from "@/lib/chat/local-kit";
export async function GET() {
  try {
    await chatOwner();
    const zip = await localSetupKit();
    return new Response(new Uint8Array(zip), {
      headers: {
        ...privateHeaders,
        "Content-Type": "application/zip",
        "Content-Disposition":
          'attachment; filename="iR-Agent-local-setup.zip"',
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return chatFailure(e, 503);
  }
}
