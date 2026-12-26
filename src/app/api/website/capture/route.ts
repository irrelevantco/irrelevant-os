import { capture } from "@/lib/website/capture";
import { previewDB } from "@/lib/website/preview";
export { OPTIONS } from "@/lib/website/capture";
export async function POST(request: Request) {
  return capture(request, previewDB());
}
