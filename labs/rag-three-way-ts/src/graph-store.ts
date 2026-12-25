import { isAuthorized } from "./bm25-store.ts";
import type {
  ChannelHit,
  ChildChunk,
  DocumentEntitySpec,
  DocumentRelationSpec,
  QueryPrincipal,
} from "./types.ts";

interface GraphNode {
  id: string;
  name: string;
  type: DocumentEntitySpec["type"];
  aliases: Set<string>;
  chunkIds: Set<string>;
}

interface GraphEdge {
  from: string;
  to: string;
  relation: string;
  weight: number;
  docId: string;
  chunkIds: Set<string>;
}

/**
 * Channel 3: Entity Knowledge Graph Recall (Multi-Hop Traversal).
 *
 * Solves what BOTH Vector & BM25 miss:
 *   Suppose Doc A says "OrderService calls PaymentGateway",
 *   and Doc B says "PaymentGateway depends on RedisCluster-B (fails with ERR-50304 when full)".
 *   Query: "OrderService 下单失败和哪个缓存集群有关？"
 *   Neither Doc B mentions "OrderService", nor Doc A mentions "缓存集群".
 *   Graph Channel links `OrderService` -> 1-hop `PaymentGateway` -> 2-hop `RedisCluster-B`
 *   and pulls Doc B's evidence chunks with full path provenance!
 */
export class EntityGraphStore {
  private readonly nodes = new Map<string, GraphNode>();
  private readonly edges: GraphEdge[] = [];
  private readonly chunkLookup = new Map<string, ChildChunk>();

  deleteByDocId(docId: string): void {
    const removedChunkIds = new Set<string>();
    for (const [id, chunk] of this.chunkLookup) {
      if (chunk.docId === docId) {
        removedChunkIds.add(id);
        this.chunkLookup.delete(id);
      }
    }
    for (const node of this.nodes.values()) {
      for (const cid of removedChunkIds) node.chunkIds.delete(cid);
    }
    for (let i = this.edges.length - 1; i >= 0; i--) {
      if (this.edges[i]!.docId === docId) {
        this.edges.splice(i, 1);
      }
    }
    // Prune orphan nodes with zero chunks and zero connected edges (prevents stale entity leaks)
    const connectedIds = new Set<string>();
    for (const edge of this.edges) {
      connectedIds.add(edge.from);
      connectedIds.add(edge.to);
    }
    for (const [nodeId, node] of this.nodes) {
      if (node.chunkIds.size === 0 && !connectedIds.has(nodeId)) {
        this.nodes.delete(nodeId);
      }
    }
  }

  indexDocument(
    docId: string,
    chunks: ChildChunk[],
    entities: DocumentEntitySpec[] = [],
    relations: DocumentRelationSpec[] = [],
  ): void {
    for (const c of chunks) {
      this.chunkLookup.set(c.id, c);
    }

    for (const spec of entities) {
      const existing = this.nodes.get(spec.id);
      const node: GraphNode = existing ?? {
        id: spec.id,
        name: spec.name,
        type: spec.type,
        aliases: new Set<string>([spec.name.toLowerCase(), spec.id.toLowerCase()]),
        chunkIds: new Set<string>(),
      };
      for (const alias of spec.aliases ?? []) {
        node.aliases.add(alias.toLowerCase());
      }
      // Match strictly against sectionPath + rawText (NOT doc title prefix!) so sibling
      // sections like ERR-50301 don't falsely inherit PaymentGateway/RedisCluster-B entities.
      const names = Array.from(node.aliases);
      let matchedAny = false;
      for (const chunk of chunks) {
        const hay = `${chunk.sectionPath}\n${chunk.rawText}`.toLowerCase();
        if (names.some((n) => n.length >= 2 && hay.includes(n))) {
          node.chunkIds.add(chunk.id);
          matchedAny = true;
        }
      }
      if (!matchedAny && chunks[0]) {
        node.chunkIds.add(chunks[0].id);
      }
      this.nodes.set(spec.id, node);
    }

    for (const rel of relations) {
      const relChunkIds = new Set<string>();
      const fromNode = this.nodes.get(rel.from);
      const toNode = this.nodes.get(rel.to);
      for (const chunk of chunks) {
        const hay = `${chunk.sectionPath}\n${chunk.rawText}`.toLowerCase();
        const hitFrom = fromNode
          ? Array.from(fromNode.aliases).some((a) => hay.includes(a))
          : hay.includes(rel.from.toLowerCase());
        const hitTo = toNode
          ? Array.from(toNode.aliases).some((a) => hay.includes(a))
          : hay.includes(rel.to.toLowerCase());
        if (hitFrom || hitTo) {
          relChunkIds.add(chunk.id);
        }
      }
      this.edges.push({
        from: rel.from,
        to: rel.to,
        relation: rel.relation,
        weight: rel.weight ?? 1.0,
        docId,
        chunkIds: relChunkIds,
      });
    }
  }

  /**
   * 1. Entity Linking: match query terms against node names & aliases.
   * 2. Multi-hop BFS (up to `maxHops = 2`) with hop decay (0.68^hop).
   * 3. Enforce ACL Pre-Filter before returning Top-K hits.
   */
  search(
    query: string,
    principal: QueryPrincipal,
    topK: number,
    minUpdatedAt?: string,
    maxHops = 2,
  ): ChannelHit[] {
    const qLower = query.toLowerCase();
    const seedNodes: GraphNode[] = [];

    for (const node of this.nodes.values()) {
      for (const alias of node.aliases) {
        if (alias.length >= 2 && qLower.includes(alias)) {
          seedNodes.push(node);
          break;
        }
      }
    }

    if (seedNodes.length === 0) return [];

    // BFS traversal from seed entities
    const chunkScores = new Map<string, { score: number; path: string; hop: number }>();

    const recordChunk = (chunkId: string, score: number, path: string, hop: number) => {
      const chunk = this.chunkLookup.get(chunkId);
      if (!chunk) return;
      if (!isAuthorized(chunk.acl, principal)) return;
      if (minUpdatedAt && chunk.updatedAt < minUpdatedAt) return;

      const prev = chunkScores.get(chunkId);
      if (!prev) {
        chunkScores.set(chunkId, { score, path, hop });
      } else {
        // Keep deeper multi-hop provenance path so 2-hop chains (OrderService->PaymentGateway->RedisCluster-B) stay visible!
        chunkScores.set(chunkId, {
          score: prev.score + score * 0.55,
          path: hop > prev.hop ? path : prev.path,
          hop: Math.max(prev.hop, hop),
        });
      }
    };

    const visited = new Map<string, number>();
    const queue: Array<{ nodeId: string; hop: number; path: string }> = [];

    for (const seed of seedNodes) {
      visited.set(seed.id, 0);
      queue.push({ nodeId: seed.id, hop: 0, path: seed.name });
      for (const cid of seed.chunkIds) {
        recordChunk(cid, 1.0, `实体命中: ${seed.name}`, 0);
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.hop >= maxHops) continue;

      for (const edge of this.edges) {
        let nextId: string | null = null;
        let stepLabel = "";
        if (edge.from === cur.nodeId) {
          nextId = edge.to;
          stepLabel = `-[${edge.relation}]->`;
        } else if (edge.to === cur.nodeId) {
          nextId = edge.from;
          stepLabel = `<-[${edge.relation}]-`;
        }
        if (!nextId) continue;

        const nextHop = cur.hop + 1;
        const prevHop = visited.get(nextId);
        // Never bounce back along the same edge to an already-visited node!
        if (prevHop !== undefined && prevHop <= nextHop) continue;

        const nextNode = this.nodes.get(nextId);
        const nextName = nextNode?.name ?? nextId;
        const nextPath = `${cur.path} ${stepLabel} ${nextName}`;
        const hopWeight = Math.pow(0.72, nextHop) * edge.weight;

        for (const cid of edge.chunkIds) {
          recordChunk(cid, hopWeight, `图谱 ${nextHop}-hop: ${nextPath}`, nextHop);
        }
        if (nextNode) {
          for (const cid of nextNode.chunkIds) {
            recordChunk(cid, hopWeight * 1.05, `图谱 ${nextHop}-hop: ${nextPath}`, nextHop);
          }
        }

        visited.set(nextId, nextHop);
        queue.push({ nodeId: nextId, hop: nextHop, path: nextPath });
      }
    }

    const sorted = Array.from(chunkScores.entries()).sort((a, b) => b[1].score - a[1].score);
    return sorted.slice(0, topK).map(([chunkId, info], idx) => ({
      chunkId,
      channel: "graph",
      rawScore: Number(info.score.toFixed(4)),
      rank: idx + 1,
      reason: info.path,
    }));
  }
}
