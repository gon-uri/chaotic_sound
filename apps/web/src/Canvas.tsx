/**
 * The patch editor canvas (React Flow). Nodes and edges are derived from the patch document;
 * every user action becomes a store action, which the engine validates.
 */

import {
  applyEdit,
  BLOCK_SPECS,
  checkAndOrder,
  type PatchDocument,
  splitRef,
} from "@chaotic-sound/engine";
import {
  Background,
  BackgroundVariant,
  type Connection,
  Controls,
  type EdgeChange,
  type IsValidConnection,
  type Node,
  type NodeChange,
  ReactFlow,
  useReactFlow,
} from "@xyflow/react";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BoxData } from "./nodes/BoxFrame.tsx";
import { nodeTypes } from "./nodes/boxes.tsx";
import { type CableEdgeType, edgeTypes } from "./nodes/CableEdge.tsx";
import { layout, usePatchStore } from "./store/patchStore.ts";

function cableId(from: string, to: string): string {
  return `${from}->${to}`;
}

/** The signal type of an output reference such as "lfo1.out", from the engine's port specs. */
function signalType(doc: PatchDocument, ref: string): "audio" | "control" {
  const [blockId, port] = splitRef(ref);
  const block = doc.blocks.find((b) => b.id === blockId);
  const spec = block ? BLOCK_SPECS[block.type]?.outputs.find((p) => p.name === port) : undefined;
  return spec?.type ?? "audio";
}

export function Canvas(): ReactNode {
  const doc = usePatchStore((s) => s.doc);
  const loads = usePatchStore((s) => s.loads);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const { fitView } = useReactFlow();
  useEffect(() => {
    if (loads === 0) return;
    // Wait one frame so React Flow has measured the new boxes.
    const id = requestAnimationFrame(() => void fitView({ maxZoom: 1, padding: 0.12 }));
    return () => cancelAnimationFrame(id);
  }, [loads, fitView]);

  const positions = useMemo(() => layout(doc), [doc]);

  // Box data is cached per box and rebuilt only when that box's block or cables change, so
  // turning one knob re-renders one box, not the whole patch.
  const dataCache = useRef(new Map<string, { key: string; data: BoxData }>());
  const nodes: Node<BoxData>[] = useMemo(() => {
    const cablesIn = new Map<string, Record<string, number>>();
    const outConnected = new Map<string, string[]>();
    for (const c of doc.cables) {
      const [src, srcPort] = splitRef(c.from);
      const [dst, dstPort] = splitRef(c.to);
      const counts = cablesIn.get(dst) ?? {};
      counts[dstPort] = (counts[dstPort] ?? 0) + 1;
      cablesIn.set(dst, counts);
      outConnected.set(src, [...(outConnected.get(src) ?? []), srcPort]);
    }
    const cache = dataCache.current;
    const live = new Set<string>();
    const result = doc.blocks.map((block) => {
      live.add(block.id);
      const cin = cablesIn.get(block.id) ?? {};
      const cout = outConnected.get(block.id) ?? [];
      const key = JSON.stringify([block.type, block.params, cin, cout]);
      let entry = cache.get(block.id);
      if (!entry || entry.key !== key) {
        entry = { key, data: { block, cablesIn: cin, outConnected: cout } };
        cache.set(block.id, entry);
      }
      return {
        id: block.id,
        type: `box_${block.type}`, // prefixed: React Flow has built-in 'input'/'output' types
        position: positions.get(block.id)!,
        data: entry.data,
        selected: selected.has(block.id),
        deletable: block.type !== "output",
      };
    });
    for (const id of cache.keys()) if (!live.has(id)) cache.delete(id);
    return result;
  }, [doc, selected, positions]);

  const edges: CableEdgeType[] = useMemo(
    () =>
      doc.cables.map((c) => {
        const [source, sourceHandle] = splitRef(c.from);
        const [target, targetHandle] = splitRef(c.to);
        return {
          id: cableId(c.from, c.to),
          type: "cable" as const,
          source,
          sourceHandle,
          target,
          targetHandle,
          data: { signal: signalType(doc, c.from) },
          selected: selected.has(cableId(c.from, c.to)),
        };
      }),
    [doc, selected],
  );

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    const store = usePatchStore.getState();
    for (const ch of changes) {
      if (ch.type === "position" && ch.position) store.moveBlock(ch.id, ch.position);
      if (ch.type === "select") {
        setSelected((prev) => {
          const next = new Set(prev);
          if (ch.selected) next.add(ch.id);
          else next.delete(ch.id);
          return next;
        });
      }
    }
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    for (const ch of changes) {
      if (ch.type === "select") {
        setSelected((prev) => {
          const next = new Set(prev);
          if (ch.selected) next.add(ch.id);
          else next.delete(ch.id);
          return next;
        });
      }
    }
  }, []);

  const onConnect = useCallback((c: Connection) => {
    usePatchStore.getState().edit({
      op: "connect",
      from: `${c.source}.${c.sourceHandle}`,
      to: `${c.target}.${c.targetHandle}`,
    });
  }, []);

  // Cheap, exact check while dragging: the engine's graph rules on the candidate patch.
  const isValidConnection: IsValidConnection = useCallback((c) => {
    try {
      const candidate = applyEdit(usePatchStore.getState().doc, {
        op: "connect",
        from: `${c.source}.${c.sourceHandle}`,
        to: `${c.target}.${c.targetHandle}`,
      });
      checkAndOrder(candidate);
      return true;
    } catch {
      return false;
    }
  }, []);

  const onDelete = useCallback(
    ({ nodes: ns, edges: es }: { nodes: Node[]; edges: CableEdgeType[] }) => {
      const store = usePatchStore.getState();
      for (const e of es) {
        const cable = store.doc.cables.find((c) => cableId(c.from, c.to) === e.id);
        if (cable) store.edit({ op: "disconnect", from: cable.from, to: cable.to });
      }
      for (const n of ns) {
        if (store.doc.blocks.some((b) => b.id === n.id && b.type !== "output")) {
          store.edit({ op: "removeBlock", id: n.id });
        }
      }
      setSelected(new Set());
    },
    [],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      isValidConnection={isValidConnection}
      onDelete={onDelete}
      deleteKeyCode={["Backspace", "Delete"]}
      fitView
      fitViewOptions={{ maxZoom: 1, padding: 0.12 }}
      minZoom={0.25}
      maxZoom={2.5}
      proOptions={{ hideAttribution: false }}
    >
      {/* A lab bench grid: fine dots and a coarser line every five cells. */}
      <Background id="fine" variant={BackgroundVariant.Dots} gap={24} size={1.2} />
      <Background id="coarse" variant={BackgroundVariant.Lines} gap={120} />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}
