import { agentRuntimePlugin, ToolRegistry } from "./agent-loop.ts";
import type { AgentRuntime } from "./agent-loop.ts";
import { CordisRoot } from "./cordis.ts";
import { PiAiGateway } from "./pi-ai.ts";
import { EcommerceScenarioProvider, ecommerceToolsPlugin } from "./plugins/ecommerce-ops.ts";
import { HeadlessRpcServer } from "./rpc-server.ts";
import { JsonlSessionTree } from "./session-tree.ts";

const root = new CordisRoot();
const ctx = root.createContext();

// Register runtime BEFORE providers to showcase Cordis Spatial Composability!
ctx.plugin(agentRuntimePlugin);
ctx.plugin(ecommerceToolsPlugin, { simulatedIoDelayMs: 5 });

const gateway = new PiAiGateway();
gateway.registerProvider("scenario", new EcommerceScenarioProvider(), true);
ctx.provide("llm", gateway);
ctx.provide("tools", new ToolRegistry());
ctx.provide(
  "session",
  new JsonlSessionTree({
    sessionId: `rpc-${Date.now()}`,
    systemPrompt: "You are a Pi/DSH Headless Ops Agent.",
  }),
);

const server = new HeadlessRpcServer({
  runtime: ctx.service<AgentRuntime>("runtime"),
  session: ctx.service<JsonlSessionTree>("session"),
  input: process.stdin,
  output: process.stdout,
});

await server.start();
