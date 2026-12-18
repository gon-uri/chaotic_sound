/**
 * The header: the instrument's front panel. From left to right: the mark and wordmark,
 * the patch tools (Add, File, Undo/Redo), the transport (Play/Stop, elapsed time, master
 * meter and scope), and the app tools (Atlas, theme, help, About).
 */

import {
  BLOCK_SPECS,
  type BlockType,
  type PatchDocument,
  withoutDefaults,
} from "@chaotic-sound/engine";
import { useReactFlow } from "@xyflow/react";
import { type ReactNode, useRef } from "react";
import { play, stop, useAudioStore } from "./audio/engineBridge.ts";
import { EXAMPLES } from "./examples.ts";
import { boxSize, defaultPatch, freeSpot, usePatchStore } from "./store/patchStore.ts";
import { useUiStore } from "./store/uiStore.ts";
import { boxName, t } from "./strings.ts";
import { THEMES } from "./theme.ts";
import { formatElapsed } from "./ui/format.ts";
import { prefersReducedMotion } from "./ui/frameLoop.ts";
import { LorenzMark } from "./ui/LorenzMark.tsx";
import { MenuButton, MenuItem, MenuSeparator } from "./ui/Menu.tsx";
import { MeterScreen, readLevels, ScopeScreen } from "./ui/screens/meters.tsx";

/** Box types for the Add menu: the familiar ones first, new engine types next, Output last. */
function addOrder(): BlockType[] {
  const first = ["dynamical", "modulator", "sum", "control_sum"];
  const all = Object.keys(BLOCK_SPECS) as BlockType[];
  const known = first.filter((x) => all.includes(x as BlockType)) as BlockType[];
  const rest = all.filter((x) => !first.includes(x) && x !== "output");
  return [...known, ...rest, ...(all.includes("output") ? (["output"] as BlockType[]) : [])];
}

function download(name: string, text: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Play or stop (also bound to the space bar in App.tsx). */
export function togglePlay(): void {
  if (useAudioStore.getState().playing) stop();
  else void play();
}

function Elapsed(): ReactNode {
  const seconds = useAudioStore((s) => s.seconds);
  const playing = useAudioStore((s) => s.playing);
  return (
    <output className={`elapsed${playing ? " on" : ""}`} aria-label={t.elapsed}>
      {formatElapsed(seconds)}
    </output>
  );
}

function Transport(): ReactNode {
  const playing = useAudioStore((s) => s.playing);
  const outputId = usePatchStore((s) => s.doc.blocks.find((b) => b.type === "output")?.id ?? "");
  return (
    <div className="transport">
      <button
        type="button"
        className={`play-button${playing ? " playing" : ""}`}
        aria-pressed={playing}
        title={t.playHint}
        onClick={togglePlay}
      >
        <span className="play-icon" aria-hidden="true">
          {playing ? "■" : "▶"}
        </span>
        <span className="play-label">{playing ? t.stop : t.play}</span>
      </button>
      <Elapsed />
      <div className="master" role="img" aria-label={t.master}>
        <ScopeScreen width={96} height={30} grid={false} />
        <MeterScreen
          read={() => readLevels(outputId, "stereo", true)}
          channels={2}
          signal="audio"
          width={96}
          height={8}
          segments={24}
        />
      </div>
    </div>
  );
}

function ThemeSwitch(): ReactNode {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  return (
    <div className="theme-switch" role="radiogroup" aria-label={t.theme}>
      {THEMES.map((name) => (
        // biome-ignore lint/a11y/useSemanticElements: a styled radio button
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={theme === name}
          title={`${t.theme}: ${t.themes[name]}`}
          aria-label={t.themes[name]}
          className={theme === name ? "on" : ""}
          onClick={() => setTheme(name)}
        >
          {/* The swatch shows that theme's own tokens (data-theme-preview in theme.css). */}
          <span className="swatch" data-theme-preview={name} aria-hidden="true">
            <span className="swatch-audio" />
            <span className="swatch-control" />
          </span>
        </button>
      ))}
    </div>
  );
}

export function Toolbar(): ReactNode {
  const { screenToFlowPosition } = useReactFlow();
  const playing = useAudioStore((s) => s.playing);
  const canUndo = usePatchStore((s) => s.past.length > 0);
  const canRedo = usePatchStore((s) => s.future.length > 0);
  const hasOutput = usePatchStore((s) => s.doc.blocks.some((b) => b.type === "output"));
  const store = usePatchStore.getState;
  const notify = useUiStore((s) => s.notify);
  const fileInput = useRef<HTMLInputElement>(null);

  const add = (type: BlockType): void => {
    const canvas = document.querySelector(".canvas")?.getBoundingClientRect();
    const rect = canvas ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    // The part of the canvas on screen, in flow units (the patch's own coordinates).
    const topLeft = screenToFlowPosition({ x: rect.left, y: rect.top });
    const bottomRight = screenToFlowPosition({ x: rect.right, y: rect.bottom });
    const view = {
      x: topLeft.x,
      y: topLeft.y,
      width: bottomRight.x - topLeft.x,
      height: bottomRight.y - topLeft.y,
    };
    const size = boxSize(type);
    // The middle of the view, moved to the nearest spot where the box covers no other box.
    const wanted = {
      x: view.x + (view.width - size.width) / 2,
      y: view.y + (view.height - size.height) / 2,
    };
    store().addBlock(type, freeSpot(store().doc, type, wanted, view));
  };

  return (
    <header className="toolbar">
      <div className="brand">
        <LorenzMark playing={playing} reduced={prefersReducedMotion()} />
        <div className="brand-text">
          <span className="wordmark">{t.wordmark}</span>
          <span className="tagline">{t.tagline}</span>
        </div>
      </div>

      <nav className="tools" aria-label={t.file}>
        <MenuButton
          label={<>＋ {t.add}</>}
          className="tool accent"
          title={t.addTitle}
          panelClassName="add-menu"
        >
          {(close) =>
            addOrder().map((type) => {
              const spec = BLOCK_SPECS[type];
              const disabled = type === "output" && hasOutput;
              return (
                <MenuItem
                  key={type}
                  disabled={disabled}
                  onSelect={() => {
                    add(type);
                    close();
                  }}
                >
                  <span className="add-name">{boxName(type)}</span>
                  <span className="add-blurb">{t.boxBlurbs[type] ?? ""}</span>
                  <span className="add-ports" aria-hidden="true">
                    {spec.inputs.map((p) => (
                      <i key={`i${p.name}`} className={`dot dot-${p.type}`} />
                    ))}
                    <b>→</b>
                    {spec.outputs.map((p) => (
                      <i key={`o${p.name}`} className={`dot dot-${p.type}`} />
                    ))}
                  </span>
                </MenuItem>
              );
            })
          }
        </MenuButton>
        <MenuButton label={<>{t.file} ▾</>} className="tool" panelClassName="file-menu">
          {(close) => (
            <>
              <MenuItem
                onSelect={() => {
                  store().load(defaultPatch());
                  close();
                }}
              >
                {t.newPatch}
              </MenuItem>
              <MenuItem
                onSelect={() => {
                  fileInput.current?.click();
                  close();
                }}
              >
                {t.open}
              </MenuItem>
              <MenuItem
                onSelect={() => {
                  download("patch.json", JSON.stringify(withoutDefaults(store().doc), null, 2));
                  close();
                }}
              >
                {t.save}
              </MenuItem>
              <MenuSeparator />
              <div className="menu-heading">{t.examples}</div>
              {EXAMPLES.map((ex) => (
                <MenuItem
                  key={ex.name}
                  className="example-item"
                  onSelect={() => {
                    store().load(structuredClone(ex.patch));
                    close();
                  }}
                >
                  {ex.name.replace(/_/g, " ")}
                </MenuItem>
              ))}
            </>
          )}
        </MenuButton>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept="application/json,.json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            file
              .text()
              .then((text) => store().load(JSON.parse(text) as PatchDocument))
              .catch((err: unknown) => notify(`${t.error}: ${String(err)}`));
            e.target.value = "";
          }}
        />
        <span className="tool-pair">
          <button
            type="button"
            className="tool icon"
            disabled={!canUndo}
            onClick={() => store().undo()}
            title={t.undoTitle}
            aria-label={t.undo}
          >
            ↶
          </button>
          <button
            type="button"
            className="tool icon"
            disabled={!canRedo}
            onClick={() => store().redo()}
            title={t.redoTitle}
            aria-label={t.redo}
          >
            ↷
          </button>
        </span>
      </nav>

      <Transport />

      <div className="app-tools">
        <button
          type="button"
          className="tool atlas-button"
          title={t.atlasTitle}
          onClick={() => useUiStore.getState().setAtlas(true)}
        >
          <span aria-hidden="true">◎</span>
          <span className="atlas-label">{t.atlas}</span>
        </button>
        <ThemeSwitch />
        <MenuButton
          label="?"
          kind="dialog"
          className="tool icon"
          ariaLabel={t.help}
          title={t.help}
          align="end"
          panelClassName="help-panel"
        >
          {() => (
            <>
              <h2>{t.helpTitle}</h2>
              <ul>
                {t.helpItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="legend">
                <span className="legend-cable audio" /> {t.signalAudio}
                <span className="legend-cable control" /> {t.signalControl}
              </p>
            </>
          )}
        </MenuButton>
        <button
          type="button"
          className="tool icon"
          title={t.about}
          aria-label={t.about}
          onClick={() => useUiStore.getState().setAbout(true)}
        >
          i
        </button>
      </div>
    </header>
  );
}
