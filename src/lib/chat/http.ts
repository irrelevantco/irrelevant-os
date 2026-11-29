export async function readChatJSON(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw Error("Send a JSON request.");
  if (Number(request.headers.get("content-length")) > 32768)
    throw Error("Chat request is too large.");
  const reader = request.body?.getReader();
  if (!reader) throw Error("Request body is missing.");
  const decoder = new TextDecoder();
  let bytes = 0,
    text = "";
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > 32768) {
        await reader.cancel();
        throw Error("Chat request is too large.");
      }
      text += decoder.decode(part.value, { stream: true });
    }
    text += decoder.decode();
    return JSON.parse(text) as unknown;
  } finally {
    reader.releaseLock();
  }
}
