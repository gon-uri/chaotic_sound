/**
 * The teachers' page (ADR 0035, a lazy chunk): the course, and for each lesson a plan and a
 * student worksheet, both ready to print. Opened from the Lessons menu ("For teachers") or
 * by the address (`?teach`, `?teach=<lesson id>`); TeachSlot.tsx decides when.
 *
 * It covers the editor like a document: the editor stays as it was behind it, and Esc or
 * "Back to the app" closes it. Printing prints only the page (teach-print.css), black on
 * white whatever the theme.
 */

import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { TEXT_LANG } from "../i18n/index.ts";
import { LESSON_LIST, lessonMeta } from "../lessons/catalog.ts";
import { LESSONS } from "../lessons/content/index.ts";
import { openLesson } from "../lessons/LessonSlot.tsx";
import { useModal } from "../presets/modal.ts";
import { type Course, course as EN_COURSE, type Part } from "./content/course.ts";
import { EN_PLANS } from "./content/index.ts";
import { mergeWords, type TeachPlan } from "./format.ts";
import { blankFigure, computeFigure, type Figure, figureSvg } from "./pictures.ts";
import { EN_STRINGS, type TeachStrings } from "./strings.ts";
import { closeTeach, openTeach, useTeachStore } from "./TeachSlot.tsx";
// `?inline`: Vite hands over the stylesheet as a string instead of adding it to the page, so
// the page can add it itself with `media="print"` (or "all" for the `?print` preview).
import printCss from "./teach-print.css?inline";
import "./teach.css";

interface TeachWords {
  s: TeachStrings;
  plans: Readonly<Record<string, TeachPlan>>;
  course: Course;
}

/** The words in the reader's language (English until `loadTeachWords` says otherwise). */
let W: TeachWords = { s: EN_STRINGS, plans: EN_PLANS, course: EN_COURSE };

/**
 * Fetch the Spanish words for a Spanish reader (a file of their own: an English reader never
 * downloads them). TeachSlot.tsx awaits this before the page draws.
 */
export async function loadTeachWords(): Promise<void> {
  if (TEXT_LANG !== "es") return;
  const es = await import("./content/index.es.ts");
  const plans = Object.fromEntries(
    Object.entries(EN_PLANS).map(([id, p]) => [
      id,
      mergeWords(p, (es.plans as Record<string, unknown>)[id]),
    ]),
  );
  W = {
    s: mergeWords(EN_STRINGS, es.strings),
    plans,
    course: mergeWords(EN_COURSE as Course, es.course),
  };
}

/** The full address that opens a lesson, to print for the students. */
export function lessonAddress(id: string): string {
  const here = globalThis.location;
  const base = here ? `${here.origin}${here.pathname}` : "/";
  return `${base}?lesson=${id}`;
}

/** Minutes of class a plan takes (its timeline). */
export function planMinutes(p: TeachPlan): number {
  return p.timeline.reduce((sum, slot) => sum + slot.minutes, 0);
}

/** Minutes of a part of a class: a lesson's plan, or the part's own. */
export function partMinutes(p: Part): number {
  if ("lesson" in p) {
    const plan = EN_PLANS[p.lesson];
    return plan ? planMinutes(plan) : 0;
  }
  return p.minutes;
}

const FLAGS = new URLSearchParams(globalThis.location?.search ?? "");

/** Add the print stylesheet while the page is open: for print, or on screen with `?print`. */
function usePrintStyles(preview: boolean): void {
  useLayoutEffect(() => {
    const style = document.createElement("style");
    style.media = preview ? "all" : "print";
    style.textContent = printCss;
    document.head.append(style);
    document.documentElement.classList.add("teach-open");
    return () => {
      style.remove();
      document.documentElement.classList.remove("teach-open");
    };
  }, [preview]);
}

/** Print, after the picture of the plan on screen is ready. */
async function printNow(root: RefObject<HTMLElement | null>, sheetOnly: boolean): Promise<void> {
  const lesson = useTeachStore.getState().lesson;
  if (lesson !== null) await computeFigure(lesson).catch(() => undefined);
  const el = root.current;
  el?.classList.toggle("print-sheet-only", sheetOnly);
  // Give React a frame to draw the picture that just arrived.
  await new Promise((r) => requestAnimationFrame(() => r(undefined)));
  window.print();
  el?.classList.remove("print-sheet-only");
}

export function TeachPage(): ReactNode {
  const lesson = useTeachStore((s) => s.lesson);
  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const onKeyDown = useModal("teach", root, closeTeach);
  const preview = FLAGS.has("print");
  usePrintStyles(preview);
  const s = W.s;

  // A new view: back to its top, and the keyboard focus on its heading.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs again for each new view
  useEffect(() => {
    root.current?.querySelector(".teach-main")?.scrollTo?.({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [lesson]);

  return (
    <div
      ref={root}
      className={`teach-root${preview ? " teach-print-preview" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="teach-title"
      onKeyDown={onKeyDown}
    >
      <div className="teach-bar no-print">
        <h1 id="teach-title" className="teach-title">
          <span aria-hidden="true">▦</span> {s.page}
        </h1>
        <nav className="teach-nav" aria-label={s.nav}>
          <button
            type="button"
            className="teach-tab"
            aria-current={lesson === null ? "page" : undefined}
            onClick={() => openTeach(null)}
          >
            {s.course}
          </button>
          {LESSON_LIST.map((l, i) => (
            <button
              key={l.id}
              type="button"
              className="teach-tab"
              aria-current={lesson === l.id ? "page" : undefined}
              title={l.title}
              onClick={() => openTeach(l.id)}
            >
              <span aria-hidden="true">{i + 1}</span>
              <span className="sr-only">{`${s.lessonN(i + 1)}: ${l.title}`}</span>
            </button>
          ))}
        </nav>
        <span className="teach-bar-spacer" />
        <button
          type="button"
          className="teach-button primary"
          title={lesson === null ? s.printCourse : s.printTitle}
          onClick={() => void printNow(root, false)}
        >
          ⎙ {s.print}
        </button>
        {lesson !== null && (
          <button
            type="button"
            className="teach-button"
            title={s.printSheetTitle}
            onClick={() => void printNow(root, true)}
          >
            {s.printSheet}
          </button>
        )}
        <button type="button" className="teach-button" onClick={closeTeach}>
          {s.close} <span aria-hidden="true">✕</span>
        </button>
      </div>
      {/* Not <main>: the editor behind has its own (one per page). */}
      <div className="teach-main">
        {lesson === null ? (
          <CourseView heading={heading} />
        ) : (
          <PlanView key={lesson} id={lesson} heading={heading} />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------
// The course.

function CourseView({ heading }: { heading: RefObject<HTMLHeadingElement | null> }): ReactNode {
  const { s, course } = W;
  return (
    <article className="teach-doc teach-course">
      <h2 ref={heading} tabIndex={-1} className="teach-h1">
        {course.title}
      </h2>
      <p className="teach-lead">{s.pageIntro}</p>
      <p>{course.intro.replace("{n}", String(LESSON_LIST.length))}</p>

      <h3 className="teach-h2">{course.pathTitle}</h3>
      <ol className="teach-path">
        {LESSON_LIST.map((l, i) => {
          const plan = W.plans[l.id];
          return (
            <li key={l.id} className="teach-stop">
              <span className="teach-stop-n" aria-hidden="true">
                {i + 1}
              </span>
              <span className="teach-stop-title">{l.title}</span>
              <span className="teach-stop-promise">{l.promise}</span>
              <span className="teach-stop-meta">
                {plan ? s.classMinutes(planMinutes(plan)) : ""}
              </span>
              <button
                type="button"
                className="teach-link no-print"
                onClick={() => openTeach(l.id)}
                aria-label={`${s.plan}: ${l.title}`}
              >
                {s.plan} →
              </button>
            </li>
          );
        })}
      </ol>

      <h3 className="teach-h2">{s.cuts}</h3>
      <div className="teach-cuts">
        {course.cuts.map((cut) => (
          <section key={cut.title} className="teach-cut">
            <h4 className="teach-h3">{cut.title}</h4>
            <p className="teach-muted">{cut.note}</p>
            {cut.classes.map((c) => (
              <div key={c.title} className="teach-class">
                <p className="teach-class-title">
                  {c.title}{" "}
                  <span className="teach-muted">
                    · {s.total(c.parts.reduce((t, p) => t + partMinutes(p), 0))}
                  </span>
                </p>
                <ul className="teach-parts">
                  {c.parts.map((p, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
                    <li key={i}>
                      <span className="teach-part-min">{s.minutes(partMinutes(p))}</span>
                      <span>
                        {"lesson" in p ? (
                          <>
                            {s.lessonN(LESSON_LIST.findIndex((l) => l.id === p.lesson) + 1)}:{" "}
                            {lessonMeta(p.lesson)?.title}
                          </>
                        ) : (
                          <>
                            {s.discussion}: {p.what}
                          </>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </div>

      <h3 className="teach-h2">{s.stress}</h3>
      <div className="teach-cuts">
        {course.stress.map((st) => (
          <section key={st.title} className="teach-cut">
            <h4 className="teach-h3">{st.title}</h4>
            <ul className="teach-points">
              {st.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------------------
// A plan and its worksheet.

/** The key picture: computed once, drawn here (or blank, for the worksheet). */
function usePicture(id: string): { figure: Figure | null; failed: boolean; retry: () => void } {
  const [figure, setFigure] = useState<Figure | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` asks for a new try
  useEffect(() => {
    let live = true; // the page may close before the numbers arrive
    setFailed(false);
    computeFigure(id).then(
      (f) => live && setFigure(f),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [id, attempt]);
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return { figure, failed, retry };
}

function Picture(props: {
  figure: Figure | null;
  failed: boolean;
  retry: () => void;
  plan: TeachPlan;
  blank: boolean;
}): ReactNode {
  const { s } = W;
  const { figure, plan } = props;
  if (props.failed) {
    return (
      <p className="teach-picture-wait" role="alert">
        {s.pictureFailed}{" "}
        <button type="button" className="teach-link" onClick={props.retry}>
          {s.retry}
        </button>
      </p>
    );
  }
  if (figure === null) {
    return (
      <p className="teach-picture-wait" role="status">
        {s.computing}
      </p>
    );
  }
  const svg = figureSvg(props.blank ? blankFigure(figure) : figure, plan.picture, props.blank);
  return (
    <div
      className="teach-picture"
      role="img"
      aria-label={props.blank ? plan.worksheet.draw : plan.picture.caption}
      // The SVG is built from numbers and escaped words (pictures.ts), never from input.
      // biome-ignore lint/security/noDangerouslySetInnerHtml: our own drawing
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/** "Steps 1–2": the lesson's step numbers a moment covers. */
function stepRange(id: string, covers: readonly string[]): string {
  const steps = LESSONS[id]?.steps ?? [];
  const n = covers.map((c) => steps.findIndex((st) => st.id === c) + 1).filter((i) => i > 0);
  return n.length === 0 ? "" : W.s.stepsOf(Math.min(...n), Math.max(...n));
}

function PlanView(props: { id: string; heading: RefObject<HTMLHeadingElement | null> }): ReactNode {
  const { id } = props;
  const { s } = W;
  const plan = W.plans[id];
  const meta = lessonMeta(id);
  const picture = usePicture(id);
  if (plan === undefined || meta === undefined) return null;
  const n = LESSON_LIST.findIndex((l) => l.id === id) + 1;
  const total = planMinutes(plan);
  const steps = LESSONS[id]?.steps ?? [];
  const address = lessonAddress(id);

  return (
    <>
      <article className="teach-doc teach-plan" aria-labelledby="teach-plan-title">
        <header className="teach-plan-head">
          <p className="teach-kicker">
            {s.lessonN(n)} · {s.classMinutes(total)}
          </p>
          <h2 ref={props.heading} id="teach-plan-title" tabIndex={-1} className="teach-h1">
            {meta.title}
          </h2>
          <p className="teach-muted">{meta.promise}</p>
          <p className="teach-address">
            {s.address}: <code>{address}</code>
          </p>
          <button
            type="button"
            className="teach-button no-print"
            title={s.openLessonTitle}
            onClick={() => {
              closeTeach();
              openLesson(id, "start");
            }}
          >
            {s.openLesson} →
          </button>
        </header>

        <section className="teach-goal">
          <h3 className="teach-h3">{s.goal}</h3>
          <p className="teach-goal-text">{plan.goal}</p>
        </section>

        <dl className="teach-facts">
          <div>
            <dt>{s.audience}</dt>
            <dd>{plan.audience}</dd>
          </div>
          <div>
            <dt>{s.prior}</dt>
            <dd>{plan.prior}</dd>
          </div>
          <div>
            <dt>{s.room}</dt>
            <dd>
              <strong>{s.projector}:</strong> {plan.room.projector}
              <br />
              <strong>{s.pairs}:</strong> {plan.room.pairs}
            </dd>
          </div>
        </dl>

        <section>
          <h3 className="teach-h2">{s.timeline}</h3>
          {/* A bar of the class, each part as wide as its minutes. */}
          <div className="teach-timebar" aria-hidden="true">
            {plan.timeline.map((slot, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
                key={i}
                style={{ flexGrow: slot.minutes }}
              >
                {slot.minutes}′
              </span>
            ))}
          </div>
          <ol className="teach-timeline">
            {plan.timeline.map((slot, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list
              <li key={i}>
                <span className="teach-part-min">{s.minutes(slot.minutes)}</span>
                <span>{slot.what}</span>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h3 className="teach-h2">{s.steps}</h3>
          <ol className="teach-moments">
            {plan.moments.map((m) => (
              <li key={m.covers.join()} className="teach-moment">
                <p className="teach-moment-steps">{stepRange(id, m.covers)}</p>
                <ul className="teach-screen" aria-label={s.onScreen}>
                  {m.covers.map((c) => {
                    const st = steps.find((x) => x.id === c);
                    return st ? <li key={c}>“{st.text}”</li> : null;
                  })}
                </ul>
                <dl className="teach-moment-fields">
                  <dt>{s.do}</dt>
                  <dd>{m.do}</dd>
                  <dt>{s.ask}</dt>
                  <dd className="teach-ask">{m.ask}</dd>
                  <dt>{s.expect}</dt>
                  <dd>{m.expect}</dd>
                  <dt>{s.wrong}</dt>
                  <dd>{m.wrong}</dd>
                  <dt>{s.meet}</dt>
                  <dd>{m.meet}</dd>
                </dl>
              </li>
            ))}
          </ol>
        </section>

        <section className="teach-extension">
          <h3 className="teach-h3">{s.extension}</h3>
          <p>{plan.extension}</p>
        </section>

        <section className="teach-figure-wrap">
          <h3 className="teach-h2">{s.picture}</h3>
          <figure className="teach-figure">
            <Picture {...picture} plan={plan} blank={false} />
            <figcaption>{plan.picture.caption}</figcaption>
          </figure>
        </section>

        <section>
          <h3 className="teach-h2">{s.checks}</h3>
          <ol className="teach-checks">
            {plan.checks.map((c) => (
              <li key={c.q}>
                <p className="teach-q">{c.q}</p>
                <p className="teach-a">
                  <strong>{s.answer}:</strong> {c.a}
                </p>
              </li>
            ))}
          </ol>
        </section>
      </article>

      <Worksheet id={id} n={n} plan={plan} picture={picture} address={address} />
    </>
  );
}

/** The student's sheet: one printed page, no answers. */
function Worksheet(props: {
  id: string;
  n: number;
  plan: TeachPlan;
  picture: ReturnType<typeof usePicture>;
  address: string;
}): ReactNode {
  const { s } = W;
  const { plan } = props;
  const meta = lessonMeta(props.id);
  return (
    <section className="teach-doc teach-worksheet" aria-labelledby="teach-sheet-title">
      <header className="teach-sheet-head">
        <div>
          <p className="teach-kicker">
            {s.worksheet} · {s.lessonN(props.n)}
          </p>
          <h2 id="teach-sheet-title" className="teach-h1">
            {meta?.title}
          </h2>
        </div>
        <div className="teach-sheet-name">
          <span>{s.name}: ________________________</span>
          <span>{s.date}: ____________</span>
        </div>
      </header>
      <p className="teach-address">
        {s.open} <code>{props.address}</code>
      </p>
      <p>{plan.worksheet.intro}</p>
      <h3 className="teach-h3">{s.predict}</h3>
      <ol className="teach-sheet-list">
        {plan.worksheet.predict.map((q) => (
          <li key={q}>
            {q}
            <span className="teach-write" aria-hidden="true" />
          </li>
        ))}
      </ol>
      <h3 className="teach-h3">{s.draw}</h3>
      <p>{plan.worksheet.draw}</p>
      <figure className="teach-figure teach-sheet-figure">
        <Picture {...props.picture} plan={plan} blank />
      </figure>
      <h3 className="teach-h3">{s.questions}</h3>
      <ol className="teach-sheet-list">
        {plan.worksheet.questions.map((q) => (
          <li key={q}>
            {q}
            <span className="teach-write" aria-hidden="true" />
          </li>
        ))}
      </ol>
    </section>
  );
}
