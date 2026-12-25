import { join } from "node:path";
import { createMemoryHubHttpServer } from "./http-server.ts";
import { MemoryHub } from "./hub.ts";

const dataDir = process.env.MEMORY_HUB_DIR ?? join(process.cwd(), ".memory-hub-data");
const sqlitePath = join(dataDir, "index.sqlite");
const port = Number(process.env.PORT ?? 4321);

const hub = new MemoryHub({ dataDir, sqlitePath });
const server = createMemoryHubHttpServer(hub);

server.listen(port, "127.0.0.1", () => {
  console.log(`[MemoryHub HA Server] Listening on http://127.0.0.1:${port}`);
  console.log(`  Probes : GET /healthz | GET /readyz | GET /metrics`);
  console.log(`  API    : POST /v1/memories | POST /v1/recall | POST /v1/handoff | POST /v1/snapshot | POST /v1/restore`);
});

const shutdown = () => {
  console.log("\n[MemoryHub HA Server] Draining in-flight requests and closing SQLite WAL...");
  server.close(() => {
    hub.close();
    process.exit(0);
  });
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
