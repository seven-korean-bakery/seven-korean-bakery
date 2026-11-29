import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const files = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/transport.mjs", ["transport.mjs", "text/javascript; charset=utf-8"]],
]);
createServer(async (req, res) => {
  const file = files.get(req.url);
  if (req.method !== "GET" || !file) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(new URL(file[0], import.meta.url));
    res
      .writeHead(200, { "Content-Type": file[1], "Cache-Control": "no-store" })
      .end(body);
  } catch {
    res.writeHead(500).end();
  }
}).listen(4178, "127.0.0.1", () =>
  console.log("Local diagnostic: http://127.0.0.1:4178"),
);
