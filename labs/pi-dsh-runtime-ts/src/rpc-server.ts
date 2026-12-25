/**
 * Pi-Agent `--mode rpc` Headless JSON-Lines Protocol Server.
 *
 * Aligns directly with real `pi-mono` (`pi --mode rpc`) JSON-Lines wire semantics:
 *   Request : { "id": "cmd-1", "type": "prompt" | "steer" | "follow_up" | "fork" | "tree" | "get_state" | "abort", "message"?: "...", "entryId"?: "..." }
 *   Response: { "type": "response", "id": "cmd-1", "command": "steer", "success": true, "data": { ... } }
 *   Event   : { "type": "event", "event": { ...RuntimeEvent } }
 *
 * Also supports legacy `{ id, method, params }` shape seamlessly for convenience.
 */

import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";
import type { AgentRuntime } from "./agent-loop.ts";
import type { JsonlSessionTree } from "./session-tree.ts";

export interface PiRpcCommand {
  id?: string;
  type?: "prompt" | "steer" | "follow_up" | "fork" | "tree" | "get_state" | "state" | "abort";
  message?: string;
  entryId?: string;
  // Optional fallback fields for JSON-RPC style callers
  method?: string;
  params?: Record<string, unknown>;
}

export class HeadlessRpcServer {
  private readonly runtime: AgentRuntime;
  private readonly session: JsonlSessionTree;
  private readonly input: Readable;
  private readonly output: Writable;

  constructor(opts: {
    runtime: AgentRuntime;
    session: JsonlSessionTree;
    input: Readable;
    output: Writable;
  }) {
    this.runtime = opts.runtime;
    this.session = opts.session;
    this.input = opts.input;
    this.output = opts.output;
  }

  private writeLine(payload: unknown): void {
    this.output.write(`${JSON.stringify(payload)}\n`);
  }

  start(): Promise<void> {
    const unsubscribe = this.runtime.subscribe((event) => {
      this.writeLine({ type: "event", event });
    });

    const rl = createInterface({ input: this.input, crlfDelay: Infinity });
    // Bounded active-job Set (prevents unbounded promise retention in long-lived RPC daemons!)
    const inFlight = new Set<Promise<void>>();

    return new Promise((resolve) => {
      rl.on("line", (rawLine: string) => {
        const line = rawLine.trim();
        if (!line) return;

        const job = this.handleLine(line).finally(() => {
          inFlight.delete(job);
        });
        inFlight.add(job);
      });

      rl.on("close", () => {
        void Promise.allSettled(Array.from(inFlight)).then(() => {
          unsubscribe();
          resolve();
        });
      });
    });
  }

  private async handleLine(line: string): Promise<void> {
    let req: PiRpcCommand;
    try {
      const parsed: unknown = JSON.parse(line);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Command must be a JSON object");
      }
      req = parsed as PiRpcCommand;
    } catch {
      this.writeLine({ type: "response", id: null, command: "unknown", success: false, error: "Invalid JSON line" });
      return;
    }

    const command = String(req.type ?? req.method ?? "");
    const text = String(req.message ?? req.params?.text ?? req.params?.message ?? "");
    const entryId = String(req.entryId ?? req.params?.entryId ?? req.params?.nodeId ?? "");
    const id = req.id ?? null;

    try {
      switch (command) {
        case "prompt": {
          const data = await this.runtime.prompt(text);
          this.writeLine({ type: "response", id, command, success: true, data });
          break;
        }
        case "steer": {
          this.runtime.steer(text);
          this.writeLine({ type: "response", id, command, success: true, data: { queued: "steer", message: text } });
          break;
        }
        case "follow_up": {
          this.runtime.followUp(text);
          this.writeLine({ type: "response", id, command, success: true, data: { queued: "follow_up", message: text } });
          break;
        }
        case "fork": {
          // Guard session tree integrity: NEVER mutate active leaf pointer mid-turn!
          if (this.runtime.isRunning()) {
            throw new Error("Cannot fork session tree while a turn is running. Wait for end_turn or abort first.");
          }
          const node = this.session.checkout(entryId);
          this.writeLine({ type: "response", id, command, success: true, data: { activeLeafId: node.id } });
          break;
        }
        case "tree": {
          this.writeLine({
            type: "response",
            id,
            command,
            success: true,
            data: { leafId: this.session.getLeafId(), ascii: this.session.renderAsciiTree() },
          });
          break;
        }
        case "get_state":
        case "state": {
          this.writeLine({
            type: "response",
            id,
            command,
            success: true,
            data: {
              running: this.runtime.isRunning(),
              leafId: this.session.getLeafId(),
              todos: this.runtime.taskBoard.snapshot(),
              trajectoryLength: this.runtime.getTrajectory().length,
            },
          });
          break;
        }
        case "abort": {
          this.runtime.abort();
          this.writeLine({ type: "response", id, command, success: true, data: { aborted: true } });
          break;
        }
        default: {
          this.writeLine({
            type: "response",
            id,
            command,
            success: false,
            error: `Unsupported Pi RPC command: ${command}`,
          });
        }
      }
    } catch (err) {
      this.writeLine({
        type: "response",
        id,
        command,
        success: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}
