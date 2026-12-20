import { paypal } from "@/lib/website/paypal";
import { previewDB } from "@/lib/website/preview";
export async function POST(request: Request) {
  return paypal(request, previewDB());
}
