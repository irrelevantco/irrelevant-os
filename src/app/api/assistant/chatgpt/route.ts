import { z } from "zod";
import { appOrigin } from "@/lib/acquisition/origin";
import { chatOwner, chatFailure, privateHeaders } from "@/lib/chat/server";
import {
  chatGPTAvailable,
  chatGPTCall,
  chatGPTState,
} from "@/lib/chat/chatgpt";
import { readChatJSON } from "@/lib/chat/http";
const schema = z
  .object({
    op: z.enum([
      "connect",
      "cancel",
      "models",
      "select",
      "disconnect",
      "acknowledge",
    ]),
    account_id: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  })
  .strict();
export async function GET() {
  try {
    const c = await chatOwner();
    if (!(await chatGPTAvailable()))
      return Response.json(
        {
          error:
            "ChatGPT plan sign-in is available only in the updated bundled Windows app.",
        },
        { status: 403, headers: privateHeaders },
      );
    return Response.json(await chatGPTState(c), { headers: privateHeaders });
  } catch (e) {
    return chatFailure(e);
  }
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== appOrigin(request))
    return new Response("Invalid origin", { status: 403 });
  try {
    const c = await chatOwner();
    const { op, ...body } = schema.parse(await readChatJSON(request));
    const r = await chatGPTCall(c, `/${op}`, body);
    return Response.json(await r.json(), {
      status: r.status,
      headers: privateHeaders,
    });
  } catch (e) {
    return chatFailure(e);
  }
}
