/**
 * The header: the instrument's front panel. From left to right: the mark and wordmark,
 * the patch tools (Add, File, Undo/Redo), the transport (Play/Stop, Record, elapsed time,
 * master meter and scope), and the app tools (Share, Pad, Stage, Lessons, Atlas, help with
 * the shortcuts, and the settings: theme, language, About).
 */

import {
  BLOCK_SPECS,
  type BlockType,
  type PatchDocument,
  withoutDefaults,
} from "@chaotic-sound/engine";
import { useReactFlow } from "@xyflow/react";
import {
  Fragment,
  lazy,
  type ReactNode,
  type RefObject,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";
import { togglePlay, useAudioStore } from "./audio/engineBridge.ts";
import { toggleRecording, useRecorderStore } from "./audio/recorder.ts";
import { RECORD_CAP_S } from "./audio/recording.ts";
import { useEditorStore } from "./editor/editorStore.ts";
import { boxTypeOrder } from "./editor/palette.ts";
import { RefusedMenuItems } from "./editor/RefusedMenuItems.tsx";
import { isMac, SHORTCUTS, shortcutLabel, withShortcut } from "./editor/shortcuts.ts";
import { LanguageSwitch } from "./i18n/LanguageSwitch.tsx";
import { xt } from "./i18n/strings.ts";
import { LessonButton } from "./lessons/LessonSlot.tsx";
import { PadButton } from "./pad/PadSlot.tsx";
import { ShareTools } from "./share/ShareTools.tsx";
import { StageButton } from "./stage/StageSlot.tsx";
import { boxSize, defaultPatch, freeSpot, usePatchStore } from "./store/patchStore.ts";
import { useUiStore } from "./store/uiStore.ts";
import { boxName, t } from "./strings.ts";
import { THEMES } from "./theme.ts";
import { useCoarse } from "./touch/layout.ts";
import { tt } from "./touch/strings.ts";
import { formatElapsed } from "./ui/format.ts";
import { LorenzMark } from "./ui/LorenzMark.tsx";
import { MenuButton, MenuItem, MenuSeparator } from "./ui/Menu.tsx";
import { MeterScreen, readLevels, ScopeScreen } from "./ui/screens/meters.tsx";
import { useWelcomeStore } from "./welcome/welcomeStore.ts";

// The presets of the File menu (their list and pictures) load when the menu first opens.
const PresetMenuItems = lazy(() =>
  import("./presets/PresetMenu.tsx").then((m) => ({ default: m.PresetMenuItems })),
);

// Play or stop: kept here too, so code that imports it from the toolbar keeps working.
export { togglePlay };

function download(name: string, text: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/**
 * Record what is heard into a WAV file (audio/recorder.ts). Pressed while stopped, it starts
 * Play too. While recording it shows the recorded time; the length is capped.
 */
function RecordButton(): ReactNode {
  const status = useRecorderStore((s) => s.status);
  const seconds = useRecorderStore((s) => s.seconds);
  const on = status === "recording" || status === "saving";
  return (
    <button
      type="button"
      className={`record-button${on ? " recording" : ""}`}
      aria-pressed={on}
      aria-label={on ? t.recordStop : t.record}
      title={withShortcut(t.recordTitle, "record")}
      disabled={status === "arming" || status === "saving"}
      onClick={toggleRecording}
    >
      <span className="record-dot" aria-hidden="true" />
      <span className="record-time">
        {on ? formatElapsed(seconds) : t.record}
        {on && <span className="record-cap"> / {formatElapsed(RECORD_CAP_S)}</span>}
      </span>
    </button>
  );
}

/** The cheat sheet: every shortcut, from the same table the keyboard handler reads. */
function CheatSheet(): ReactNode {
  const mac = isMac();
  const groups = ["play", "keys", "edit", "view"] as const;
  return (
    <div className="cheat-sheet">
      <h2>{t.shortcutsTitle}</h2>
      {groups.map((g) => (
        <dl key={g} aria-label={t.shortcutGroups[g]}>
          {SHORTCUTS.filter((s) => s.group === g).map((s) => (
            <Fragment key={s.id}>
              <dt>
                {s.keys.length === 0 ? (
                  <kbd>{t.doubleClick}</kbd>
                ) : (
                  s.keys.map((k, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list of keys
                    <kbd key={i}>{shortcutLabel([k], mac)}</kbd>
                  ))
                )}
              </dt>
              <dd>{t.shortcutNames[s.id]}</dd>
            </Fragment>
          ))}
        </dl>
      ))}
    </div>
  );
}

function Elapsed(): ReactNode {
  const seconds = useAudioStore((s) => s.seconds);
  const playing = useAudioStore((s) => s.playing);
  return (
    // role="timer": a clock whose changes screen readers do not announce (an <output> would
    // be a live region, read out ten times a second).
    <span role="timer" className={`elapsed${playing ? " on" : ""}`} aria-label={t.elapsed}>
      {formatElapsed(seconds)}
    </span>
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
        data-lesson="play"
        aria-pressed={playing}
        // On a narrow window the word is hidden: the name must not depend on it.
        aria-label={playing ? t.stop : t.play}
        title={withShortcut(t.play, "play")}
        onClick={togglePlay}
      >
        <span className="play-icon" aria-hidden="true">
          {playing ? "■" : "▶"}
        </span>
        <span className="play-label">{playing ? t.stop : t.play}</span>
      </button>
      <RecordButton />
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

/**
 * What a visitor sets once and then leaves alone: the theme, the language, and the way to
 * About. One button for the three, so that Stage, Lessons and Atlas have room for their names.
 */
function SettingsMenu(): ReactNode {
  return (
    <MenuButton
      kind="dialog"
      label={<span aria-hidden="true">⚙</span>}
      className="tool icon"
      ariaLabel={tt.settings}
      title={tt.settingsTitle}
      align="end"
      panelClassName="settings-panel"
    >
      {(close) => (
        <>
          <div className="settings-row">
            <span className="label">{t.theme}</span>
            <ThemeSwitch />
          </div>
          <div className="settings-row">
            <span className="label">{xt.language}</span>
            <LanguageSwitch />
          </div>
          <button
            type="button"
            className="tool settings-about"
            onClick={() => {
              close();
              useUiStore.getState().setAbout(true);
            }}
          >
            {t.about}
          </button>
        </>
      )}
    </MenuButton>
  );
}

/**
 * On a compact screen (touch/layout.ts) the tools fold away: this button shows or hides
 * them, in rows under the header (styles/touch.css). They stay the same elements on every
 * screen, only their place changes. A tap outside the header folds them again.
 */
function useDrawer(header: RefObject<HTMLElement | null>) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent): void => {
      const target = e.target as Element;
      // A menu opened from the drawer (File, Help…) is a popover in <body>: it counts as inside.
      if (header.current?.contains(target) || target.closest?.(".popover")) return;
      setOpen(false);
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [open, header]);
  return [open, setOpen] as const;
}

function HelpItems(): ReactNode {
  // On a touch screen the touch gestures come first; the keyboard line is for everyone.
  const coarse = useCoarse();
  const items = coarse
    ? [...tt.touchHelpItems, ...t.helpItems, ...tt.keyboardHelpItems]
    : [...t.helpItems, ...tt.keyboardHelpItems];
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export function Toolbar(): ReactNode {
  const { screenToFlowPosition } = useReactFlow();
  const header = useRef<HTMLElement>(null);
  const [drawer, setDrawer] = useDrawer(header);
  const playing = useAudioStore((s) => s.playing);
  const canUndo = usePatchStore((s) => s.past.length > 0);
  const canRedo = usePatchStore((s) => s.future.length > 0);
  const hasOutput = usePatchStore((s) => s.doc.blocks.some((b) => b.type === "output"));
  const store = usePatchStore.getState;
  const notify = useUiStore((s) => s.notify);
  const fileInput = useRef<HTMLInputElement>(null);
  const helpOpen = useEditorStore((s) => s.helpOpen);
  const setHelpOpen = useEditorStore((s) => s.setHelpOpen);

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
    <header ref={header} className="toolbar" data-drawer={drawer ? "open" : undefined}>
      {/* The logo leads home, as on most sites: to the welcome and all its presets. */}
      <button
        type="button"
        className="brand"
        title={t.homeTitle}
        onClick={() => useWelcomeStore.getState().show()}
      >
        <LorenzMark playing={playing} />
        <span className="brand-text">
          <span className="wordmark">{t.wordmark}</span>
          <span className="tagline">{t.tagline}</span>
        </span>
        <span className="sr-only">{t.homeTitle}</span>
      </button>

      {/* Shown only on compact screens (styles/touch.css). */}
      <button
        type="button"
        className="tool icon drawer-toggle"
        aria-expanded={drawer}
        aria-controls="toolbar-tools toolbar-app-tools"
        aria-label={tt.moreTools}
        title={tt.moreToolsTitle}
        onClick={() => setDrawer(!drawer)}
      >
        <span aria-hidden="true">{drawer ? "✕" : "☰"}</span>
      </button>

      <nav id="toolbar-tools" className="tools" aria-label={t.file}>
        <MenuButton
          label={<>＋ {t.add}</>}
          className="tool accent"
          title={withShortcut(t.addTitle, "add")}
          panelClassName="add-menu"
        >
          {(close) =>
            boxTypeOrder().map((type) => {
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
                  store().load(defaultPatch(), { kind: "new" });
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
              <RefusedMenuItems close={close} />
              <MenuSeparator />
              <Suspense fallback={null}>
                <PresetMenuItems close={close} />
              </Suspense>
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
              .then((text) => store().load(JSON.parse(text) as PatchDocument, { kind: "file" }))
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
            title={withShortcut(t.undo, "undo")}
            aria-label={t.undo}
          >
            ↶
          </button>
          <button
            type="button"
            className="tool icon"
            disabled={!canRedo}
            onClick={() => store().redo()}
            title={withShortcut(t.redo, "redo")}
            aria-label={t.redo}
          >
            ↷
          </button>
        </span>
      </nav>

      <Transport />

      <div id="toolbar-app-tools" className="app-tools">
        <ShareTools />
        <PadButton />
        <StageButton />
        <LessonButton />
        <button
          type="button"
          className="tool atlas-button"
          title={t.atlasTitle}
          // The word may be hidden on a narrow screen: the name stays.
          aria-label={t.atlas}
          onClick={() => useUiStore.getState().setAtlas(true)}
        >
          <span aria-hidden="true">◎</span>
          <span className="atlas-label">{t.atlas}</span>
        </button>
        <MenuButton
          label="?"
          kind="dialog"
          className="tool icon"
          ariaLabel={t.help}
          title={withShortcut(t.help, "help")}
          align="end"
          panelClassName="help-panel"
          open={helpOpen}
          onOpenChange={setHelpOpen}
        >
          {() => (
            <>
              <h2>{t.helpTitle}</h2>
              <HelpItems />
              <p className="legend">
                <span className="legend-cable audio" /> {t.signalAudio}
                <span className="legend-cable control" /> {t.signalControl}
              </p>
              <CheatSheet />
            </>
          )}
        </MenuButton>
        <SettingsMenu />
      </div>
    </header>
  );
}
