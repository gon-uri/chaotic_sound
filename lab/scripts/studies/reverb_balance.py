"""Study: the Reverb's left/right balance for steady tones (``docs/studies/reverb-balance.md``).

The preset audit (ADR 0036) found low drones through the Reverb 4–5 dB louder on one side
(``simplest_choir``, ``tidal_drone``) while broadband sound is balanced. This study measures
the Reverb's left and right responses (spec §4.9) with the Python reference engine.

Usage (from ``lab/``)::

    uv run python scripts/studies/reverb_balance.py

Parts:

- ``bands``: the wet impulse responses H_L(f) and H_R(f) of a mono input, at three settings
  (the default and the two presets'); per octave band, the mean and the spread of
  D(f) = 20·log10|H_L/H_R| (what a steady sine at f hears) and the band's power balance (what
  broadband sound hears).
- ``sines``: steady sines through the Reverb, wet only and at the presets' mix 0.35: the
  measured balance against the impulse-response prediction.
- ``signs``: every other pair of Hadamard rows as the output signs (the only constants that
  choose the stereo image): the spread of D and the broadband correlation of the two
  channels, to see whether a change of constants would even out a steady tone.

Writes ``outputs/studies/reverb_balance/balance.png`` and copies it to
``../docs/figures/reverb_balance.png``; prints the tables of the study page.
"""

from __future__ import annotations

import itertools
import shutil
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from scipy.linalg import hadamard

from chaotic_sound.blocks.reverb import Reverb

LAB = Path(__file__).resolve().parents[2]
OUT = LAB / "outputs" / "studies" / "reverb_balance"
FIG = LAB.parent / "docs" / "figures"
FS = 48_000

SETTINGS = {
    "default (size 0.5, decay 0.5)": dict(size=0.5, decay=0.5, damping=0.4),
    "simplest_choir (decay 0.55)": dict(size=0.5, decay=0.55, damping=0.4),
    "tidal_drone (size 0.7, decay 0.6)": dict(size=0.7, decay=0.6, damping=0.4),
}
BANDS = [31.5 * 2**k for k in range(9)]  # octave centres 31.5 Hz … 8 kHz


def run(block: Reverb, x: np.ndarray, signs: tuple | None = None) -> np.ndarray:
    """Reset ``block`` (optionally with other output signs) and feed it ``x`` (n, 2)."""
    block.reset(FS)
    if signs is not None:
        block._signs = signs  # a study of the constants
    out = np.empty_like(x)
    for pos in range(0, len(x), 8192):
        m = min(8192, len(x) - pos)
        out[pos : pos + m] = block.process(m, {"in": x[pos : pos + m]})["out"]
    return out


def responses(params: dict, signs: tuple | None = None, seconds: float = 12.0):
    """Frequencies and the wet transfer functions H_L, H_R of a mono impulse."""
    n = int(seconds * FS)
    x = np.zeros((n, 2))
    x[0] = 1.0
    h = run(Reverb("r", mix=1.0, **params), x, signs)
    return np.fft.rfftfreq(n, 1 / FS), np.fft.rfft(h[:, 0]), np.fft.rfft(h[:, 1]), h


def bands(f: np.ndarray, hl: np.ndarray, hr: np.ndarray) -> list[tuple[float, float, float, float]]:
    """Per octave band: mean D, sd D, |D| exceeded by 10 % of sines, power balance (dB)."""
    d = 20 * np.log10(np.abs(hl) / np.abs(hr))
    rows = []
    for fc in BANDS:
        sel = (f >= fc / np.sqrt(2)) & (f < fc * np.sqrt(2))
        p = 10 * np.log10(np.sum(np.abs(hl[sel]) ** 2) / np.sum(np.abs(hr[sel]) ** 2))
        rows.append((float(np.mean(d[sel])), float(np.std(d[sel])),
                     float(np.quantile(np.abs(d[sel]), 0.9)), float(p)))  # fmt: skip
    return rows


def part_bands() -> None:
    print("\n## bands: D(f) = 20·log10|H_L/H_R| of the wet signal, per octave band")
    print("(mean / sd / 90th percentile of |D| / power balance, dB)\n")
    print("| Setting | " + " | ".join(f"{fc:g} Hz" for fc in BANDS) + " |")
    print("|---|" + "---|" * len(BANDS))
    for name, params in SETTINGS.items():
        f, hl, hr, _ = responses(params)
        cells = [f"{m:+.1f} / {s:.1f} / {q:.1f} / {p:+.1f}" for m, s, q, p in bands(f, hl, hr)]
        print(f"| {name} | " + " | ".join(cells) + " |")
    # Two independent complex Gaussian responses: |H|² exponential, the dB ratio logistic,
    # sd = (π/√3)·(10/ln 10) ≈ 7.9 dB.
    print(
        f"\nTwo independent random rooms: sd of D = {np.pi / np.sqrt(3) * 10 / np.log(10):.1f} dB"
    )


def part_sines() -> None:
    print("\n## sines: steady tones (amplitude 0.25, both channels) through the default Reverb")
    params = SETTINGS["default (size 0.5, decay 0.5)"]
    f, hl, hr, _ = responses(params)
    print("\n| Tone | predicted wet D | measured wet D | measured, mix 0.35 |")
    print("|---|---|---|---|")
    for hz in (55.0, 110.0, 220.0, 440.0, 880.0, 1760.0):
        n = 8 * FS
        t = np.arange(n) / FS
        s = 0.25 * np.sin(2 * np.pi * hz * t)
        x = np.stack([s, s], axis=1)
        tail = slice(5 * FS, n)
        res = []
        for mix in (1.0, 0.35):
            y = run(Reverb("r", mix=mix, **params), x)[tail]
            res.append(20 * np.log10(np.std(y[:, 0]) / np.std(y[:, 1])))
        k = int(np.argmin(np.abs(f - hz)))
        pred = 20 * np.log10(np.abs(hl[k]) / np.abs(hr[k]))
        print(f"| {hz:g} Hz | {pred:+.1f} dB | {res[0]:+.1f} dB | {res[1]:+.1f} dB |")


def part_signs() -> None:
    print("\n## signs: other Hadamard rows as the output signs (default setting)")
    params = SETTINGS["default (size 0.5, decay 0.5)"]
    h8 = hadamard(8).astype(np.float64)
    sig = np.array((1.0, 1.0, 1.0, -1.0, 1.0, -1.0, -1.0, -1.0))
    rows = []
    for i, j in itertools.combinations(range(1, 8), 2):
        f, hl, hr, h = responses(params, (sig, h8[i], h8[j]), seconds=6.0)
        sel = (f >= 40) & (f < 1000)
        d = 20 * np.log10(np.abs(hl[sel]) / np.abs(hr[sel]))
        corr = float(np.corrcoef(h[:, 0], h[:, 1])[0, 1])
        rows.append((i, j, float(np.std(d)), float(np.mean(d)), corr))
    print("\n| Rows (L, R) | sd of D, 40 Hz–1 kHz | mean D | correlation of the IRs |")
    print("|---|---|---|---|")
    for i, j, sd, mean, corr in rows:
        mark = " (the spec)" if (i, j) == (1, 2) else ""
        print(f"| {i}, {j}{mark} | {sd:.1f} dB | {mean:+.1f} dB | {corr:+.2f} |")
    print("| 1, 1 (a mono tail) | 0.0 dB | +0.0 dB | +1.00 |")
    sds = [r[2] for r in rows]
    print(f"\nOver the 21 pairs: sd of D from {min(sds):.1f} to {max(sds):.1f} dB")


def figure() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    fig, axes = plt.subplots(2, 1, figsize=(9, 5.5), sharex=True)
    params = SETTINGS["default (size 0.5, decay 0.5)"]
    f, hl, hr, _ = responses(params)
    sel = (f >= 50) & (f <= 70)
    axes[0].plot(f[sel], 20 * np.log10(np.abs(hl[sel])), lw=0.8, label="left")
    axes[0].plot(f[sel], 20 * np.log10(np.abs(hr[sel])), lw=0.8, label="right")
    axes[0].set_ylabel("wet gain (dB)")
    axes[0].legend(loc="lower right")
    axes[0].set_title("Default Reverb, a mono input: the two channels' responses, 50–70 Hz")
    d = 20 * np.log10(np.abs(hl[sel]) / np.abs(hr[sel]))
    axes[1].plot(f[sel], d, lw=0.8, color="k")
    axes[1].axhline(0, color="0.6", lw=0.5)
    axes[1].set_ylabel("left − right (dB)")
    axes[1].set_xlabel("frequency of a steady tone (Hz)")
    fig.tight_layout()
    path = OUT / "balance.png"
    fig.savefig(path, dpi=90)
    plt.close(fig)
    FIG.mkdir(parents=True, exist_ok=True)
    shutil.copy(path, FIG / "reverb_balance.png")
    print(f"\nwrote {path} and {FIG / 'reverb_balance.png'}")


if __name__ == "__main__":
    part_bands()
    part_sines()
    part_signs()
    figure()
