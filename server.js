import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const root = fileURLToPath(new URL(".", import.meta.url));
const publicRoot = join(root, "public");
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 4400);
const maxRuns = Math.max(10, Number(process.env.MAX_RUNS || 100));
const cronToken = process.env.CRON_TOKEN || "";
const startedAt = new Date();
const clients = new Set();
const runs = [];

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8"
};

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  response.end(JSON.stringify(payload));
}

function broadcast(event, payload) {
  const message = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of clients) client.write(message);
}

function addRun({ source, method, headers, body, query }) {
  const receivedAt = new Date();
  const run = {
    id: randomUUID(),
    sequence: runs.length ? runs[0].sequence + 1 : 1,
    status: "success",
    source,
    method,
    receivedAt: receivedAt.toISOString(),
    durationMs: Math.floor(18 + Math.random() * 112),
    responseCode: 200,
    payload: body ?? query ?? null,
    headers: {
      "user-agent": headers?.["user-agent"] || "NEO Cron simulator",
      "x-neo-cron-run-id": headers?.["x-neo-cron-run-id"] || null
    }
  };
  runs.unshift(run);
  if (runs.length > maxRuns) runs.length = maxRuns;
  broadcast("run", run);
  return run;
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 256_000) throw new Error("Payload exceeds 256 KB");
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function isAuthorized(request) {
  if (!cronToken) return true;
  const authorization = request.headers.authorization || "";
  return authorization === `Bearer ${cronToken}`;
}

async function serveStatic(pathname, response) {
  const requested = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = normalize(join(publicRoot, requested));
  if (!filePath.startsWith(publicRoot)) {
    sendJson(response, 403, { error: "Forbidden" });
    return;
  }
  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      "content-type": mimeTypes[extname(filePath)] || "application/octet-stream",
      "cache-control": "no-cache"
    });
    response.end(content);
  } catch {
    sendJson(response, 404, { error: "Not found" });
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host || `${host}:${port}`}`);

  if (url.pathname === "/api/cron" && request.method === "GET") {
    if (!isAuthorized(request)) {
      sendJson(response, 401, { error: "Invalid bearer token" });
      return;
    }
    try {
      const query = Object.fromEntries(url.searchParams.entries());
      const run = addRun({
        source: request.headers["x-neo-cron-source"] || "NEO Cron",
        method: request.method,
        headers: request.headers,
        body: null,
        query: Object.keys(query).length ? query : null
      });
      sendJson(response, 200, {
        ok: true,
        message: "Cron callback received",
        runId: run.id,
        receivedAt: run.receivedAt
      });
    } catch (error) {
      sendJson(response, 400, { error: error.message });
    }
    return;
  }

  if (url.pathname === "/api/cron") {
    response.setHeader("allow", "GET");
    sendJson(response, 405, { error: "Method not allowed. Use GET." });
    return;
  }

  if (url.pathname === "/api/runs" && request.method === "GET") {
    sendJson(response, 200, { runs, count: runs.length });
    return;
  }

  if (url.pathname === "/api/status" && request.method === "GET") {
    sendJson(response, 200, {
      status: "healthy",
      startedAt: startedAt.toISOString(),
      schedule: "* * * * *",
      timezone: "Asia/Jakarta"
    });
    return;
  }

  if (url.pathname === "/api/events" && request.method === "GET") {
    response.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive"
    });
    response.write(`event: connected\ndata: ${JSON.stringify({ connectedAt: new Date().toISOString() })}\n\n`);
    clients.add(response);
    request.on("close", () => clients.delete(response));
    return;
  }

  await serveStatic(url.pathname, response);
});

server.listen(port, host, () => {
  console.log(`NEO Cron Test running at http://${host}:${port}`);
  console.log(`Callback endpoint: http://${host}:${port}/api/cron`);
  console.log("Waiting for real NEO Cron callbacks (GET only)");
});
