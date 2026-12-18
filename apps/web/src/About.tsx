/**
 * About: the Appropriate Legal Notices of the GNU AGPL (section 5(d)): copyright, the author
 * attribution required by the additional term in NOTICE.md (section 7(b)), no warranty, the
 * license and where to get the source (section 13).
 */

import { type ReactNode, useCallback, useEffect, useRef } from "react";
import { xt } from "./i18n/strings.ts";
import { useModal } from "./presets/modal.ts";
import { useUiStore } from "./store/uiStore.ts";
import { t } from "./strings.ts";

export const REPOSITORY = "https://github.com/gon-uri/chaotic_sound";
/** The attribution every copy and modified version must keep (NOTICE.md, section 7(b)). */
export const ATTRIBUTION = `Based on chaotic_sound by Gonzalo Uribarri (${REPOSITORY.replace("https://", "")})`;

function ExternalLink(props: { href: string; children: ReactNode }): ReactNode {
  return (
    <a href={props.href} target="_blank" rel="noreferrer">
      {props.children}
    </a>
  );
}

export function About(): ReactNode {
  const open = useUiStore((s) => s.aboutOpen);
  return open ? <AboutDialog /> : null;
}

/**
 * The dialog itself, mounted only while open. `useModal` (presets/modal.ts) gives it what
 * every dialog needs: Esc closes, Tab stays inside, and the focus goes back on close.
 */
function AboutDialog(): ReactNode {
  const setAbout = useUiStore((s) => s.setAbout);
  const close = useCallback(() => setAbout(false), [setAbout]);
  const root = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const onKeyDown = useModal("about", root, close);
  // The focus moves into the dialog when it opens.
  useEffect(() => closeButton.current?.focus({ preventScroll: true }), []);
  return (
    <div className="modal-backdrop">
      <dialog
        ref={root}
        open
        className="modal about"
        aria-label={t.about}
        aria-modal="true"
        onKeyDown={onKeyDown}
      >
        <button
          ref={closeButton}
          type="button"
          className="modal-close"
          onClick={close}
          aria-label={t.close}
        >
          ×
        </button>
        <h1>chaotic_sound</h1>
        <p>{t.aboutTagline}</p>
        <p>
          <strong>{ATTRIBUTION}</strong>
          <br />
          Copyright © 2026 Gonzalo Uribarri.
        </p>
        <h2>{t.aboutLicense}</h2>
        <p>
          {xt.aboutLicense1}{" "}
          <ExternalLink href="https://www.gnu.org/licenses/agpl-3.0.html">
            GNU Affero General Public License
          </ExternalLink>{" "}
          {xt.aboutLicense2}{" "}
          <ExternalLink href={`${REPOSITORY}/blob/main/NOTICE.md`}>NOTICE.md</ExternalLink>
          {xt.aboutLicense3} <strong>{xt.aboutNoWarranty}</strong>
          {xt.aboutLicense4}{" "}
          <ExternalLink href={REPOSITORY}>{REPOSITORY.replace("https://", "")}</ExternalLink>.
        </p>
        <p>
          {xt.aboutTexts1}{" "}
          <ExternalLink href="https://creativecommons.org/licenses/by-sa/4.0/">
            CC BY-SA 4.0
          </ExternalLink>
          {xt.aboutTexts2}
        </p>
        {xt.aboutLicenseNote && <p className="about-note">{xt.aboutLicenseNote}</p>}
        <h2>{t.aboutCredits}</h2>
        <p>
          {xt.aboutCredits1}{" "}
          <ExternalLink href="https://github.com/GilpinLab/dysts">dysts</ExternalLink> (W. Gilpin).{" "}
          {xt.aboutCredits2}
        </p>
      </dialog>
    </div>
  );
}
