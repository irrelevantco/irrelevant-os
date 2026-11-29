export async function readAgentStream(
  body: ReadableStream<Uint8Array>,
  receive: (event: string, data: unknown) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  function frame(raw: string) {
    let event = "message";
    const data: string[] = [];
    for (const line of raw.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
    }
    if (data.length) receive(event, JSON.parse(data.join("\n")));
  }
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      buffer = (buffer + decoder.decode(part.value, { stream: true })).replace(
        /\r\n/g,
        "\n",
      );
      if (buffer.length > 65536)
        throw Error("Agent stream exceeded its frame limit.");
      let boundary: number;
      while ((boundary = buffer.indexOf("\n\n")) >= 0) {
        frame(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) frame(buffer);
  } finally {
    reader.releaseLock();
  }
}
