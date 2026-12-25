import { join } from "node:path";
import { MemoryHub } from "./hub.ts";
import { MemoryHubMcpServer } from "./mcp-server.ts";

const dataDir = process.env.MEMORY_HUB_DIR ?? join(process.cwd(), ".memory-hub-data");
const hub = new MemoryHub({ dataDir });
const server = new MemoryHubMcpServer({ hub, input: process.stdin, output: process.stdout });

await server.start();
hub.close();
