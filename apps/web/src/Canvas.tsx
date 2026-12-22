/**
 * The patch editor canvas (React Flow). Nodes and edges are derived from the patch document;
 * every user action becomes a store action, which the engine validates.
 *
 * Editor ergonomics (ADR 0022) live here too: the selection is kept in the editor store (so
 * keyboard shortcuts can act on it), a dragged cable lights the ports it can land on, a
 * cable dropped on empty canvas or a double-click opens the quick-add palette, and the
 * minimap can be shown.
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
  ControlButton,
  Controls,
  type EdgeChange,
  type FinalConnectionState,
  type IsValidConnection,
  MiniMap,
  type Node,
  type NodeChange,
  type OnConnectStartParams,
  ReactFlow,
  useReactFlow,
} from "@xyflow/react";
import {
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { candidatePorts } from "./editor/cableRules.ts";
import { type CableStart, useEditorStore } from "./editor/editorStore.ts";
import { cableId, deleteEdits } from "./editor/fragment.ts";
import { isMutedInUi } from "./editor/mutes.ts";
import { setPointer } from "./editor/pointer.ts";
import { withShortcut } from "./editor/shortcuts.ts";
import { xt } from "./i18n/strings.ts";
import { ls } from "./lessons/strings.ts";
import type { BoxData } from "./nodes/BoxFrame.tsx";
import { nodeTypes } from "./nodes/boxes.tsx";
import { type CableEdgeType, edgeTypes } from "./nodes/CableEdge.tsx";
import { layout, type Position, usePatchStore } from "./store/patchStore.ts";
import { useUiStore } from "./store/uiStore.ts";
import { boxName, t } from "./strings.ts";
import { curtainLetters, useCurtainStore } from "./teach/curtain.ts";
import { openingBox } from "./touch/boxOrder.ts";
import { COARSE_QUERY, COMPACT_QUERY, matches, useCoarse, useCompact } from "./touch/layout.ts";
import { cancelTap } from "./touch/portActions.ts";
import { useBoxView, useFocusGesture, useFocusStore } from "./touch/useFocusGesture.ts";
import { MAX_ZOOM, MIN_ZOOM } from "./touch/viewFit.ts";
import { CableLayer } from "./ui/cables/CableLayer.tsx";

/** The signal type of an output reference such as "lfo1.out", from the engine's port specs. */
function signalType(doc: PatchDocument, ref: string): "audio" | "control" {
  const [blockId, port] = splitRef(ref);
  const block = doc.blocks.find((b) => b.id === blockId);
  const spec = block ? BLOCK_SPECS[block.type]?.outputs.find((p) => p.name === port) : undefined;
  return spec?.type ?? "audio";
}

/** A box whose "More" section is open is drawn above the others (it may reach over them). */
const EXPANDED_Z = 1000;

/** Open the quick-add palette at a point of the screen (CSS pixels). */
export function usePaletteOpener(): (screen: { x: number; y: number }, from?: CableStart) => void {
  const { screenToFlowPosition } = useReactFlow();
  return useCallback(
    (screen, from) => {
      const flow = screenToFlowPosition(screen);
      useEditorStore.getState().openPalette({ screen, flow, from: from ?? null });
    },
    [screenToFlowPosition],
  );
}

export function Canvas(): ReactNode {
  const doc = usePatchStore((s) => s.doc);
  const loads = usePatchStore((s) => s.loads);
  const selected = useEditorStore((s) => s.selection);
  const expanded = useEditorStore((s) => s.expanded);
  const minimap = useEditorStore((s) => s.minimap);
  // The curtain (teach/curtain.ts): lettered covers instead of boxes, and no cables.
  const curtain = useCurtainStore((s) => s.phase);
  const pins = useCurtainStore((s) => s.pins);
  const { fitView, getNodes } = useReactFlow();
  const openPalette = usePaletteOpener();
  const coarse = useCoarse();
  const compact = useCompact();
  // Touch screens: double-tap a box to zoom it to the screen, tap outside to zoom back.
  const focus = useFocusGesture();
  const { focusBox, showAll } = useBoxView();
  // Where a patch opens (ADR 0050): on a desktop all of it, clear of the now-playing card;
  // on a phone one box a finger can use (the whole patch is a tap on the canvas away).
  useEffect(() => {
    if (loads === 0) return;
    let frame = 0;
    const t0 = performance.now();
    const open = (): void => {
      // Wait until React Flow has measured the new boxes (usually one frame).
      const measured = getNodes().every((n) => (n.measured?.width ?? 0) > 0);
      if (!measured && performance.now() - t0 < 1500) {
        frame = requestAnimationFrame(open);
        return;
      }
      const { doc, source } = usePatchStore.getState();
      if (source?.kind === "lesson") {
        void fitView({ maxZoom: 1, padding: 0.12 }); // the lesson rail then fits it beside itself
        return;
      }
      showAll(0);
      const box = matches(COMPACT_QUERY) ? openingBox(doc) : null;
      if (box !== null) focusBox(box, 0);
    };
    frame = requestAnimationFrame(open);
    return () => cancelAnimationFrame(frame);
  }, [loads, fitView, getNodes, showAll, focusBox]);

  const positions = useMemo(() => layout(doc), [doc]);
  // The boxes' measured sizes, as React Flow reports them. A controlled flow must hand them
  // back on its nodes (`measured`), or the minimap draws nothing.
  const [sizes, setSizes] = useState<ReadonlyMap<string, { width: number; height: number }>>(
    new Map(),
  );

  // Box data is cached per box and rebuilt only when that box's block or cables change, so
  // turning one knob re-renders one box, not the whole patch.
  const dataCache = useRef(new Map<string, { key: string; data: BoxData }>());
  const letters = useMemo(
    () =>
      curtain === "up"
        ? null
        : curtainLetters(
            doc.blocks.map((b) => b.id),
            pins,
          ),
    [curtain, pins, doc.blocks],
  );
  useEffect(() => {
    if (curtain === "down") useEditorStore.getState().setSelection([]);
  }, [curtain]);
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
      const muted = isMutedInUi(block);
      const key = JSON.stringify([block.type, block.params, cin, cout, muted]);
      let entry = cache.get(block.id);
      if (!entry || entry.key !== key) {
        entry = { key, data: { block, cablesIn: cin, outConnected: cout, muted } };
        cache.set(block.id, entry);
      }
      const letter = letters?.get(block.id);
      if (letter !== undefined) {
        // Under the curtain: a cover that cannot be selected, deleted or wired, and whose
        // name for a screen reader is its letter only.
        const order = [...letters!.values()].sort().indexOf(letter);
        return {
          id: block.id,
          type: "curtain",
          ariaLabel: ls.curtainBox(letter),
          position: positions.get(block.id)!,
          data: { ...entry.data, letter, order, lifting: curtain === "lifting" },
          selectable: false,
          deletable: false,
          connectable: false,
          ...(sizes.has(block.id) ? { measured: sizes.get(block.id) } : {}),
        };
      }
      return {
        id: block.id,
        type: `box_${block.type}`, // prefixed: React Flow has built-in 'input'/'output' types
        // React Flow wraps each box in a focusable group: name it ("Chaos box chaos1").
        ariaLabel: t.boxLabel(boxName(block.type), block.id),
        position: positions.get(block.id)!,
        data: entry.data,
        selected: selected.has(block.id),
        deletable: block.type !== "output",
        ...(expanded.has(block.id) ? { zIndex: EXPANDED_Z } : {}),
        ...(sizes.has(block.id) ? { measured: sizes.get(block.id) } : {}),
      };
    });
    for (const id of cache.keys()) if (!live.has(id)) cache.delete(id);
    return result;
  }, [doc, selected, positions, expanded, sizes, letters, curtain]);

  const hideCables = curtain === "down";
  const edges: CableEdgeType[] = useMemo(
    () =>
      (hideCables ? [] : doc.cables).map((c) => {
        const [source, sourceHandle] = splitRef(c.from);
        const [target, targetHandle] = splitRef(c.to);
        return {
          id: cableId(c.from, c.to),
          type: "cable" as const,
          source,
          sourceHandle,
          target,
          targetHandle,
          ariaLabel: xt.flow.edge(source, target),
          data: { signal: signalType(doc, c.from) },
          selected: selected.has(cableId(c.from, c.to)),
        };
      }),
    [doc, selected, hideCables],
  );

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    const editor = useEditorStore.getState();
    // Dragging several boxes reports one change per box: move them all in one store update.
    const moved = new Map<string, Position>();
    const measured = new Map<string, { width: number; height: number }>();
    for (const ch of changes) {
      if (ch.type === "position" && ch.position) moved.set(ch.id, ch.position);
      if (ch.type === "select") editor.toggleSelected(ch.id, ch.selected);
      if (ch.type === "dimensions" && ch.dimensions) measured.set(ch.id, ch.dimensions);
    }
    if (moved.size > 0) usePatchStore.getState().moveBlocks(moved);
    if (measured.size > 0) setSizes((prev) => new Map([...prev, ...measured]));
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    const editor = useEditorStore.getState();
    for (const ch of changes) {
      if (ch.type === "select") editor.toggleSelected(ch.id, ch.selected);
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

  // A cable starts: light every port it may land on (the engine's rules, computed once).
  const onConnectStart = useCallback((_e: MouseEvent | TouchEvent, p: OnConnectStartParams) => {
    if (p.nodeId === null || p.handleId === null || p.handleType === null) return;
    const start: CableStart = { ref: `${p.nodeId}.${p.handleId}`, side: p.handleType };
    useEditorStore.getState().setCandidates(candidatePorts(usePatchStore.getState().doc, start));
  }, []);

  // A cable ends. Dropped on the bare canvas: offer the boxes that can take it.
  const onConnectEnd = useCallback(
    (e: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      useEditorStore.getState().setCandidates(new Set());
      // Dropped on a port that refuses it: say why, when the reason is a coupling loop.
      if (!state.isValid && state.toHandle && state.fromHandle) {
        const a = `${state.fromHandle.nodeId}.${state.fromHandle.id}`;
        const b = `${state.toHandle.nodeId}.${state.toHandle.id}`;
        const [from, to] = state.fromHandle.type === "source" ? [a, b] : [b, a];
        const doc = usePatchStore.getState().doc;
        void import("./nodes/playingFaces.tsx").then(({ refusal }) => {
          const why = refusal(doc, from, to);
          if (why !== null) useUiStore.getState().notify(why);
        });
        return;
      }
      if (state.isValid || state.toHandle || !state.fromHandle || !state.fromNode) return;
      const target = e.target as Element | null;
      if (!target?.classList.contains("react-flow__pane")) return;
      const point = "changedTouches" in e ? e.changedTouches[0] : e;
      if (!point) return;
      openPalette(
        { x: point.clientX, y: point.clientY },
        { ref: `${state.fromNode.id}.${state.fromHandle.id}`, side: state.fromHandle.type },
      );
    },
    [openPalette],
  );

  // React Flow passes the boxes and cables to delete: one undo step for all of them.
  const onDelete = useCallback(
    ({ nodes: ns, edges: es }: { nodes: Node[]; edges: CableEdgeType[] }) => {
      const store = usePatchStore.getState();
      const ids = new Set([...ns.map((n) => n.id), ...es.map((e) => e.id)]);
      store.editMany(deleteEdits(store.doc, ids));
      useEditorStore.getState().setSelection([]);
    },
    [],
  );

  // Double-click on the bare canvas: quick add at that spot. (On a touch screen a double
  // tap on the canvas fits the patch instead: there the + button adds.)
  const onDoubleClick = useCallback(
    (e: ReactMouseEvent) => {
      if (!(e.target as Element).classList.contains("react-flow__pane")) return;
      if (matches(COARSE_QUERY)) return;
      openPalette({ x: e.clientX, y: e.clientY });
    },
    [openPalette],
  );

  // A tap or click on the bare canvas: give up a cable started by a tap, or leave a
  // focused box (touch screens).
  const onPaneClick = useCallback(
    (e: ReactMouseEvent) => {
      if (useEditorStore.getState().pending !== null) {
        cancelTap();
        return;
      }
      if (matches(COARSE_QUERY) || matches(COMPACT_QUERY)) focus.onPaneTap(e);
    },
    [focus],
  );

  return (
    <ReactFlow
      ariaLabelConfig={flowLabels()}
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      onConnectStart={onConnectStart}
      onConnectEnd={onConnectEnd}
      isValidConnection={isValidConnection}
      onDelete={onDelete}
      onDoubleClick={onDoubleClick}
      onPaneClick={onPaneClick}
      onNodeClick={focus.onNodeTap}
      // Moved by hand (the event is null when the code moves it): no box is in focus now.
      onMove={(e) => {
        if (e !== null && useFocusStore.getState().focused !== null) {
          useFocusStore.setState({ focused: null, before: null });
        }
      }}
      // Cables are made by our own tap-to-connect (touch/connect.ts), not React Flow's.
      connectOnClick={false}
      onPointerMove={(e) => setPointer({ x: e.clientX, y: e.clientY })}
      onPointerLeave={() => setPointer(null)}
      zoomOnDoubleClick={false}
      deleteKeyCode={["Backspace", "Delete"]}
      fitView
      fitViewOptions={{ maxZoom: 1, padding: 0.12 }}
      minZoom={MIN_ZOOM}
      maxZoom={MAX_ZOOM}
      proOptions={{ hideAttribution: false }}
    >
      {/* A lab bench grid: fine dots and a coarser line every five cells. */}
      <Background id="fine" variant={BackgroundVariant.Dots} gap={24} size={1.2} />
      <Background id="coarse" variant={BackgroundVariant.Lines} gap={120} />
      <CableLayer />
      {/* Fingers pinch to zoom, so a touch screen has no zoom buttons; on a phone the strip
          of chips (touch/BoxChips.tsx) also takes the place of Fit view and the minimap. */}
      {!(coarse && compact) && (
        <Controls showInteractive={false} showZoom={!coarse} showFitView={false}>
          {/* Our own Fit view: React Flow's does not know the now-playing card. */}
          <ControlButton
            onClick={() => showAll()}
            title={withShortcut(xt.flow.fitView, "fit")}
            aria-label={xt.flow.fitView}
          >
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M1 4V1h3M8 1h3v3M11 8v3H8M4 11H1V8" fill="none" stroke="currentColor" />
            </svg>
          </ControlButton>
          <ControlButton
            onClick={() => useEditorStore.getState().setMinimap(!minimap)}
            title={withShortcut(t.minimapTitle, "minimap")}
            aria-label={t.minimap}
            aria-pressed={minimap}
            className={minimap ? "on" : ""}
          >
            {/* A small map: a frame with a box in it (drawn, so it takes the theme's colour). */}
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <rect x="1" y="2" width="10" height="8" rx="1" fill="none" stroke="currentColor" />
              <rect x="3" y="4" width="4" height="3" fill="currentColor" />
            </svg>
          </ControlButton>
        </Controls>
      )}
      {minimap && curtain === "up" && !(coarse && compact) && (
        <MiniMap
          pannable
          zoomable
          ariaLabel={t.minimap}
          nodeClassName={(n) => {
            const data = n.data as BoxData;
            const out = BLOCK_SPECS[data.block.type]?.outputs[0]?.type ?? "sink";
            return `minimap-box minimap-${out}${data.muted ? " muted" : ""}`;
          }}
          nodeBorderRadius={3}
        />
      )}
    </ReactFlow>
  );
}

/** React Flow's screen-reader words in the reader's language (its keys are React Flow's own). */
function flowLabels() {
  const f = xt.flow;
  return {
    "node.a11yDescription.default": f.nodeHelp,
    "node.a11yDescription.keyboardDisabled": f.nodeHelpKeys,
    "node.a11yDescription.ariaLiveMessage": (p: { direction: string; x: number; y: number }) =>
      f.nodeMoved(p.direction, p.x, p.y),
    "edge.a11yDescription.default": f.edgeHelp,
    "controls.ariaLabel": f.controls,
    "controls.zoomIn.ariaLabel": f.zoomIn,
    "controls.zoomOut.ariaLabel": f.zoomOut,
    "controls.fitView.ariaLabel": f.fitView,
    "controls.interactive.ariaLabel": f.interactive,
    "minimap.ariaLabel": f.minimap,
    "handle.ariaLabel": f.handle,
  };
}
