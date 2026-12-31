import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadSettings } from "./config.js";
import { gatewayReady } from "./graph.js";
import { openLake } from "./lake.js";
import { createService } from "./service.js";
import { startTelemetry } from "./telemetry.js";

await startTelemetry();

const settings = loadSettings();
const lake = openLake(settings);
const app = new Hono();

app.get("/healthz", (c) => c.json({ status: "ok", process: "document-hub" }));
app.get("/readyz", async (c) => {
  const ready = await lake.ping();
  return c.json({ status: ready ? "ready" : "not-ready" }, ready ? 200 : 503);
});

app.route("/v1", createService(settings, lake));

app.get("/api/session", async (c) => {
  const status = await gatewayReady(settings);
  const response = await app.request("/v1/status");
  const body = (await response.json()) as Record<string, unknown>;
  return c.json({ ...body, gateway: status });
});

app.get("/api/docs", async (c) => {
  return c.json({
    pages: [
      "README.md",
      "implementation/README.md",
      "implementation/architecture.md",
      "implementation/layout.md",
      "implementation/config.md",
      "implementation/http.md",
      "implementation/auth.md",
      "implementation/lake.md",
      "implementation/identity.md",
      "implementation/documents.md",
      "implementation/weave.md",
      "implementation/ontology.md",
      "implementation/graph.md",
      "implementation/updates.md",
      "implementation/hydration.md",
      "implementation/ui.md",
      "implementation/stages.md",
      "implementation/corpus.md",
      "implementation/registry.md",
      "implementation/data.md",
      "implementation/flows.md",
      "implementation/local.md",
      "implementation/deploy.md",
      "implementation/observability.md",
      "implementation/tests.md",
    ],
  });
});

app.get("/api/docs/*", async (c) => {
  const rel = c.req.path.replace(/^\/api\/docs\//, "");
  if (rel.includes("..")) return c.json({ error: "invalid path" }, 400);
  try {
    const body = await readFile(path.join(settings.docsRoot, rel), "utf8");
    const type = rel.endsWith(".svg") ? "image/svg+xml" : "text/plain; charset=utf-8";
    return c.body(body, 200, { "content-type": type });
  } catch {
    return c.json({ error: "not found" }, 404);
  }
});

app.use("/*", serveStatic({ root: settings.webRoot }));
app.get("*", async (c) => {
  try {
    const html = await readFile(path.join(settings.webRoot, "index.html"), "utf8");
    return c.html(html);
  } catch {
    return c.text("Validator UI is not built. Run npm run build, or use the Vite dev server.", 503);
  }
});

if (process.env.HUB_NO_LISTEN !== "1") {
  serve({ fetch: app.fetch, port: settings.port }, () => {
    console.log(`product document service listening on ${settings.port}`);
  });
}

export { app, lake, settings };
