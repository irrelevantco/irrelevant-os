import { readChatJSON } from "@/lib/chat/http";
import { z } from "zod";
import {
  chatOwner,
  chatState,
  chatFailure,
  privateHeaders,
  chatRpc,
} from "@/lib/chat/server";
import { appOrigin } from "@/lib/acquisition/origin";
export async function GET(request: Request) {
  try {
    const c = await chatOwner();
    const id = new URL(request.url).searchParams.get("thread");
    if (id) z.uuid().parse(id);
    return Response.json(await chatState(c, id), { headers: privateHeaders });
  } catch (e) {
    return chatFailure(e, 503);
  }
}
export async function DELETE(request: Request) {
  if (request.headers.get("origin") !== appOrigin(request))
    return new Response("Invalid origin", { status: 403 });
  try {
    const c = await chatOwner();
    const body = z
      .object({ thread_id: z.uuid(), confirm: z.literal(true) })
      .strict()
      .parse(await readChatJSON(request));
    return Response.json(await chatRpc(c, "forget", body), {
      headers: privateHeaders,
    });
  } catch (e) {
    return chatFailure(e);
  }
}
