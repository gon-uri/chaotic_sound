"""Small DSP building blocks (architecture layer 3): smoothing, DC blocking, soft clipping.

Every recurrence here is pinned exactly in the spec (§3, §4.2, §4.4) so that another engine
can reproduce it sample for sample:

- one-pole smoother: ``y[n] = y[n−1] + α_n (x[n] − y[n−1])``, output *after* the update;
- DC blocker: ``y[n] = x[n] − x[n−1] + R·y[n−1]`` with ``x[−1] = y[−1] = 0``;
- both flush their state to 0 when ``|state| < FLUSH_TO_ZERO`` (avoids subnormal numbers,
  which are slow on many CPUs and never decay to an exact 0).

Stateful filters take an explicit ``state`` array that the caller keeps between calls, so
chunked processing is seamless (spec §6, block-size independence).
"""

from __future__ import annotations

import math

import numpy as np
from numba import njit
from numpy.typing import NDArray

SOFT_CLIP_KNEE = 0.9
"""Below this absolute value the soft clipper is the identity (spec §4.4)."""
FLUSH_TO_ZERO = 1e-30
"""Filter states smaller than this in magnitude are set to exactly 0."""
AMP_EXPONENT = 1.0 / (2.0 * math.log10(2.0))
"""Perceptual gain curve g = a^1.661: every halving of the knob is −10 dB (half as loud)."""

TONAL_HARMONICS = 8
"""Harmonics resynthesized by the tonality step (spec §4.2 step 7, ADR 0015)."""
TONAL_Q = (1.0 / (2.0 * math.cos(math.pi / 8.0)), 1.0 / (2.0 * math.cos(3.0 * math.pi / 8.0)))
"""Q of the two state-variable sections of the 4th-order Butterworth band low-pass."""
TONAL_COHERENCE_FLOOR = 0.1
"""Phase normalization floor d_k = max(|v_k|, 0.1·(1 − τ)·√p_k): an incoherent band fades
out instead of flipping its partial's phase (spec §4.2 step 7, item 6). It scales with
(1 − τ) because fast phase flips need the short smoothing of low tonality; at τ = 1 (2 s
smoothing) directions change slowly and a floor would only lower the level."""
TONAL_MIX_EXPONENT = 0.75
"""Mix law m = (1 − τ)^0.75·r + τ^0.75·t: between equal amplitude (right for coherent sums)
and equal power (right for incoherent ones); keeps every v1 system within about ±1.2 dB."""


def one_pole_coefficient(time_constant_s: float, sample_rate: float) -> float:
    """Smoothing coefficient ``α = 1 − exp(−1 / (τ·fs))`` of a one-pole low-pass.

    A step input reaches 63 % after τ seconds. ``τ ≤ 0`` gives ``α = 1`` (no smoothing).
    """
    if time_constant_s <= 0:
        return 1.0
    return 1.0 - math.exp(-1.0 / (time_constant_s * sample_rate))


@njit(cache=True)
def one_pole(x_in, state, alpha, out):  # type: ignore[no-untyped-def]
    """One-pole low-pass with a constant coefficient. ``state[0]`` is ``y[n−1]``."""
    y = state[0]
    for i in range(x_in.shape[0]):
        y += alpha * (x_in[i] - y)
        if abs(y) < FLUSH_TO_ZERO:
            y = 0.0
        out[i] = y
    state[0] = y


@njit(cache=True)
def one_pole_varying(x_in, state, alpha, out):  # type: ignore[no-untyped-def]
    """One-pole low-pass with a per-sample coefficient array ``alpha`` (same length as x)."""
    y = state[0]
    for i in range(x_in.shape[0]):
        y += alpha[i] * (x_in[i] - y)
        if abs(y) < FLUSH_TO_ZERO:
            y = 0.0
        out[i] = y
    state[0] = y


def dc_block_coefficient(cutoff_hz: float, sample_rate: float) -> float:
    """Pole radius ``R = exp(−2π f_c / fs)`` of the first-order DC blocker."""
    return math.exp(-2.0 * math.pi * cutoff_hz / sample_rate)


@njit(cache=True)
def dc_block(x_in, state, r, out):  # type: ignore[no-untyped-def]
    """First-order DC blocker ``y[n] = x[n] − x[n−1] + R·y[n−1]``.

    ``state = [x_prev, y_prev]`` is updated in place (both start at 0).
    """
    xp = state[0]
    yp = state[1]
    for i in range(x_in.shape[0]):
        y = x_in[i] - xp + r * yp
        if abs(y) < FLUSH_TO_ZERO:
            y = 0.0
        xp = x_in[i]
        yp = y
        out[i] = y
    state[0] = xp
    state[1] = yp


def soft_clip(x: NDArray[np.float64], knee: float = SOFT_CLIP_KNEE) -> NDArray[np.float64]:
    """Identity for ``|x| ≤ knee``; above it, squash smoothly into ``(knee, 1)``.

    ``y = sign(x)·(knee + (1 − knee)·tanh((|x| − knee)/(1 − knee)))``. The curve and its slope
    are continuous at the knee, and ``|y| ≤ 1`` (strictly below 1 up to float rounding).
    """
    ax = np.abs(x)
    over = ax > knee
    y = np.array(x, dtype=np.float64, copy=True)
    width = 1.0 - knee
    y[over] = np.sign(x[over]) * (knee + width * np.tanh((ax[over] - knee) / width))
    return y


def tonal_state(n_harmonics: int = TONAL_HARMONICS) -> tuple[np.ndarray, ...]:
    """Fresh state of one tonality channel: (scalars, coefficients, filter memories, bands).

    ``scalars`` = [φ, n, f_last, τ_last, β_env, raw gain, tonal gain]; NaN in f_last and
    τ_last forces the first coefficient computation. ``coef`` = [a1, a2, a3] of the two
    state-variable sections. ``filt`` holds their states (s1, s2) per harmonic, part (re,
    im) and section. ``bands`` holds, per harmonic k, the smoothed power p_k and the
    smoothed complex amplitude v_k: [p, Re v, Im v] × K.
    """
    scalars = np.array([0.0, 0.0, np.nan, np.nan, 0.0, 0.0, 0.0])
    return scalars, np.zeros(6), np.zeros(8 * n_harmonics), np.zeros(3 * n_harmonics)


@njit(cache=True)
def tonal(r, f_a, tau, fs, scalars, coef, filt, bands, q1, q2, mix_exp, floor, out):  # type: ignore[no-untyped-def]
    """Harmonic resynthesis (spec §4.2 step 7, "Tonality"), one channel, ``n = len(r)`` samples.

    ``r`` is the level-normalized signal, ``f_a`` the fundamental actually heard (Hz) and
    ``tau`` the smoothed tonality, all per sample. Each band k = [k − ½, k + ½]·f_a is moved
    onto one partial with the band's smoothed power and smoothed phase. Writes
    m = (1 − τ)^0.75·r + τ^0.75·t to ``out``. The operation order follows the spec
    literally (it is mirrored by the TypeScript engine).
    """
    n_harm = bands.shape[0] // 3
    two_pi = 2.0 * math.pi
    for i in range(r.shape[0]):
        f = f_a[i]
        if f != scalars[2]:  # Butterworth low-pass at f_a/2: two TPT state-variable sections
            g = math.tan(math.pi * (f * 0.5) / fs)
            for j in range(2):
                kappa = 1.0 / (q1 if j == 0 else q2)
                a1 = 1.0 / (1.0 + g * (g + kappa))
                a2 = g * a1
                coef[3 * j] = a1
                coef[3 * j + 1] = a2
                coef[3 * j + 2] = g * a2
            scalars[2] = f
        t = tau[i]
        if t != scalars[3]:
            t_env = 0.002 * 10.0 ** (3.0 * t)
            scalars[4] = 1.0 - math.exp(-1.0 / (t_env * fs))
            scalars[5] = (1.0 - t) ** mix_exp
            scalars[6] = t**mix_exp
            scalars[3] = t
        ph = scalars[0] + f / fs
        ph = ph - math.floor(ph)
        scalars[0] = ph
        zr = math.cos(two_pi * ph)
        zi = math.sin(two_pi * ph)
        count = scalars[1]
        beta = max(scalars[4], 1.0 / (count + 1.0))
        scalars[1] = count + 1.0
        x = r[i]
        fl = floor * (1.0 - t)
        wr = 1.0
        wi = 0.0
        acc = 0.0
        for k in range(n_harm):
            nr = wr * zr - wi * zi
            ni = wr * zi + wi * zr
            wr = nr
            wi = ni
            c_re = 0.0
            c_im = 0.0
            for part in range(2):
                y = x * wr if part == 0 else -(x * wi)
                for j in range(2):
                    m = 8 * k + 4 * part + 2 * j
                    s1 = filt[m]
                    s2 = filt[m + 1]
                    v3 = y - s2
                    v1 = coef[3 * j] * s1 + coef[3 * j + 1] * v3
                    v2 = s2 + coef[3 * j + 1] * s1 + coef[3 * j + 2] * v3
                    filt[m] = 2.0 * v1 - s1
                    filt[m + 1] = 2.0 * v2 - s2
                    y = v2
                if part == 0:
                    c_re = y
                else:
                    c_im = y
            pw = c_re * c_re + c_im * c_im
            pk = bands[3 * k] + beta * (pw - bands[3 * k])
            vr = bands[3 * k + 1] + beta * (c_re - bands[3 * k + 1])
            vi = bands[3 * k + 2] + beta * (c_im - bands[3 * k + 2])
            bands[3 * k] = pk
            bands[3 * k + 1] = vr
            bands[3 * k + 2] = vi
            sp = math.sqrt(pk)
            den = max(math.sqrt(vr * vr + vi * vi), fl * sp)
            if den > 0.0:
                w = (0.45 * fs - (k + 1.0) * f) / (0.05 * fs)
                w = 0.0 if w < 0.0 else (1.0 if w > 1.0 else w)
                acc += w * 2.0 * sp * (vr * wr - vi * wi) / den
        out[i] = scalars[5] * x + scalars[6] * acc


# -- Effects: Filter, Delay, Reverb (spec §4.6–4.9, ADR 0018) ----------------------------

SQRT2 = math.sqrt(2.0)
"""√2 (the nearest float64), used by the filter's level compensation."""
HALF_PI = 0.5 * math.pi
"""π/2 of the equal-power dry/wet law."""

FILTER_MODES = ("lowpass", "bandpass", "highpass")
FILTER_F_MIN = 20.0
"""Cut-off at knob 0 (Hz); the knob spans three decades: f = 20·1000^u."""
FILTER_F_SPAN = 1000.0
FILTER_NYQUIST_FRACTION = 0.45
"""The cut-off is limited to 0.45·fs (spec §4.7)."""
FILTER_Q_MIN = 0.5
FILTER_Q_SPAN = 24.0
"""Q = 0.5·24^r: from 0.5 (no peak) to 12 (+21.6 dB peak before compensation)."""

DELAY_T_MIN = 0.01
DELAY_T_SPAN = 300.0
"""Delay time T = 0.01·300^u seconds: 10 ms … 3 s."""
DELAY_MAX_S = 3.0
DELAY_MIN_SAMPLES = 3.0
"""Shortest delay in samples (the cubic read needs two samples after the read point)."""
DELAY_SLEW_S = 0.1
"""Time constant of the tape-like slew of the delay length (spec §4.8)."""
DELAY_MAX_RATE = 0.5
"""Largest change of the delay length per sample: the read head plays between ×0.5 and ×1.5."""
DELAY_FEEDBACK_MAX = 0.9
DELAY_DAMP_HZ = 4000.0
"""Cut-off of the one-pole low-pass in the feedback path: each echo is darker."""

REVERB_LINES = 8
REVERB_BASE_S = 0.040
"""FDN line i is 0.040·2^(i/7)·S seconds long, S = 2^(2·size − 1) (spec §4.9)."""
REVERB_T_MIN = 0.3
REVERB_T_SPAN = 100.0
"""Reverberation time T60 = 0.3·100^u seconds: 0.3 … 30 s."""
REVERB_DAMP_SPAN = 10.0
"""Damping ρ = 10^(−damping): at Nyquist the reverberation time is ρ·T60 (1 … 0.1 of it)."""
REVERB_DIFFUSER_S = (0.0048, 0.0036, 0.0127, 0.0093)
REVERB_DIFFUSER_G = (0.75, 0.75, 0.625, 0.625)
"""Input diffusion: four Schroeder all-passes per channel (lengths and gains after Dattorro)."""
REVERB_INPUT_SIGNS = (1.0, 1.0, 1.0, -1.0, 1.0, -1.0, -1.0, -1.0)
"""Signs σ_i of the input into line i (even lines take the left channel, odd lines the right)."""
REVERB_LEFT_SIGNS = (1.0, -1.0, 1.0, -1.0, 1.0, -1.0, 1.0, -1.0)
REVERB_RIGHT_SIGNS = (1.0, 1.0, -1.0, -1.0, 1.0, 1.0, -1.0, -1.0)
"""Output taps: rows 1 and 2 of the 8×8 Hadamard matrix (orthogonal: decorrelated outputs)."""
REVERB_SIZE_FADE_S = 0.05
"""A live size change cross-fades the read taps over 50 ms (spec §6)."""


def round_half_up(x: float) -> int:
    """floor(x + 0.5): the rounding the effect boxes use to turn seconds into samples."""
    return math.floor(x + 0.5)


def mix_gains(m: float) -> tuple[float, float]:
    """Equal-power dry/wet gains (sin(π/2·(1 − m)), sin(π/2·m)); exact 1 and 0 at the ends."""
    return math.sin(HALF_PI * (1.0 - m)), math.sin(HALF_PI * m)


def delay_buffer_length(fs: float) -> int:
    """Return the samples per delay line: enough for 3 s plus the cubic read (spec §4.8)."""
    return math.floor(DELAY_MAX_S * fs) + 8


def reverb_lengths(size: float, fs: float) -> list[int]:
    """FDN line lengths in samples, mutually prime (spec §4.9).

    n_i = max(1, floor(d_i·fs + 0.5)) with d_i = S·0.040·2^(i/7) s and S = 2^(2·size − 1);
    then, line by line, n_i is increased by 1 until gcd(n_i, n_j) = 1 for every j < i.
    """
    scale = 2.0 ** (2.0 * size - 1.0)
    out: list[int] = []
    for i in range(REVERB_LINES):
        d = scale * (REVERB_BASE_S * 2.0 ** (i / 7.0))
        n = max(1, round_half_up(d * fs))
        while any(math.gcd(n, m) != 1 for m in out):
            n += 1
        out.append(n)
    return out


def reverb_buffer_length(fs: float) -> int:
    """Return the samples per FDN line: the longest line at size 1, plus headroom for any size."""
    return max(reverb_lengths(1.0, fs)) + 64


def diffuser_lengths(fs: float) -> list[int]:
    """All-pass lengths M_j = max(1, floor(t_j·fs + 0.5)) samples."""
    return [max(1, round_half_up(t * fs)) for t in REVERB_DIFFUSER_S]


@njit(cache=True)
def _soft_clip(x):  # type: ignore[no-untyped-def]
    """Scalar soft clip of spec §4.4 (knee 0.9)."""
    ax = abs(x)
    if ax <= SOFT_CLIP_KNEE:
        return x
    width = 1.0 - SOFT_CLIP_KNEE
    s = 1.0 if x > 0.0 else -1.0
    return s * (SOFT_CLIP_KNEE + width * math.tanh((ax - SOFT_CLIP_KNEE) / width))


@njit(cache=True)
def svf_filter(x, u, r, w_lp, w_bp, w_hp, fs, coef, state, out):  # type: ignore[no-untyped-def]
    """State-variable filter (TPT), stereo, spec §4.7.

    ``x`` (n, 2) input; ``u``, ``r`` (n,) smoothed cutoff and resonance knobs; ``w_*`` (n,)
    mode weights. ``coef`` = [u_last, r_last, a1, a2, a3, κ, c] (NaN forces the first
    computation); ``state`` = [s1 L, s2 L, s1 R, s2 R]. Writes ``out`` (n, 2).
    """
    for i in range(x.shape[0]):
        uu = u[i]
        rr = r[i]
        if uu != coef[0] or rr != coef[1]:
            fc = FILTER_F_MIN * FILTER_F_SPAN**uu
            top = FILTER_NYQUIST_FRACTION * fs
            if fc > top:
                fc = top
            g = math.tan(math.pi * fc / fs)
            q = FILTER_Q_MIN * FILTER_Q_SPAN**rr
            kappa = 1.0 / q
            a1 = 1.0 / (1.0 + g * (g + kappa))
            a2 = g * a1
            coef[2] = a1
            coef[3] = a2
            coef[4] = g * a2
            coef[5] = kappa
            coef[6] = 1.0 / math.sqrt(max(1.0, SQRT2 * q))
            coef[0] = uu
            coef[1] = rr
        a1 = coef[2]
        a2 = coef[3]
        a3 = coef[4]
        kappa = coef[5]
        c = coef[6]
        wl = w_lp[i]
        wb = w_bp[i]
        wh = w_hp[i]
        for ch in range(2):
            v0 = x[i, ch]
            if not math.isfinite(v0):
                v0 = 0.0
            s1 = state[2 * ch]
            s2 = state[2 * ch + 1]
            v3 = v0 - s2
            v1 = a1 * s1 + a2 * v3
            v2 = s2 + a2 * s1 + a3 * v3
            s1 = 2.0 * v1 - s1
            s2 = 2.0 * v2 - s2
            if abs(s1) < FLUSH_TO_ZERO:
                s1 = 0.0
            if abs(s2) < FLUSH_TO_ZERO:
                s2 = 0.0
            state[2 * ch] = s1
            state[2 * ch + 1] = s2
            hp = v0 - kappa * v1 - v2
            out[i, ch] = c * (wl * v2 + wb * v1 + wh * hp)


@njit(cache=True)
def delay_echo(x, u, fb, mix, pp, fs, scal, buf, damp, out):  # type: ignore[no-untyped-def]
    """Stereo echo with feedback, spec §4.8. Returns 1 if a non-finite value was written.

    ``x`` (n, 2) input; ``u`` (n,) raw time knob (the slew below is its smoother); ``fb``,
    ``mix`` (n,) smoothed feedback and mix knobs; ``pp`` (n,) ping-pong blend (0 or 1).
    ``scal`` = [u_last, D_target, D, β, a_damp, m_last, g_dry, g_wet, w]; ``buf`` (2, N)
    the lines; ``damp`` = [f L, f R] the feedback low-pass states. Writes ``out`` (n, 2).
    """
    nbuf = buf.shape[1]
    bad = 0.0
    beta = scal[3]
    ad = scal[4]
    w = int(scal[8])
    for i in range(x.shape[0]):
        uu = u[i]
        if uu != scal[0]:
            dt = DELAY_T_MIN * DELAY_T_SPAN**uu * fs
            if dt < DELAY_MIN_SAMPLES:
                dt = DELAY_MIN_SAMPLES
            scal[1] = dt
            scal[0] = uu
        d = scal[2]
        if math.isnan(d):  # D[−1] is the first target: no initial glide
            d = scal[1]
        step = beta * (scal[1] - d)
        if step > DELAY_MAX_RATE:
            step = DELAY_MAX_RATE
        elif step < -DELAY_MAX_RATE:
            step = -DELAY_MAX_RATE
        d = d + step
        scal[2] = d
        m = mix[i]
        if m != scal[5]:
            scal[6] = math.sin(HALF_PI * (1.0 - m))
            scal[7] = math.sin(HALF_PI * m)
            scal[5] = m
        # Read point D samples ago: between the samples written `base` and `base − 1`
        # samples ago, at t from the older one (computed from D alone, so exact).
        kd = math.floor(d)
        phi = d - kd
        if phi == 0.0:
            base = int(kd)
            t = 0.0
        else:
            base = int(kd) + 1
            t = 1.0 - phi
        i0 = w - base
        jm1 = (i0 - 1) % nbuf
        j0 = i0 % nbuf
        j1 = (i0 + 1) % nbuf
        j2 = (i0 + 2) % nbuf
        xl = x[i, 0]
        if not math.isfinite(xl):
            xl = 0.0
        xr = x[i, 1]
        if not math.isfinite(xr):
            xr = 0.0
        wet_l = 0.0
        wet_r = 0.0
        for ch in range(2):
            ym1 = buf[ch, jm1]
            y0 = buf[ch, j0]
            y1 = buf[ch, j1]
            y2 = buf[ch, j2]
            c1 = 0.5 * (y1 - ym1)
            c2 = ym1 - 2.5 * y0 + 2.0 * y1 - 0.5 * y2
            c3 = 0.5 * (y2 - ym1) + 1.5 * (y0 - y1)
            v = ((c3 * t + c2) * t + c1) * t + y0
            f = damp[ch] + ad * (v - damp[ch])
            if abs(f) < FLUSH_TO_ZERO:
                f = 0.0
            damp[ch] = f
            if ch == 0:
                wet_l = v
            else:
                wet_r = v
        g = DELAY_FEEDBACK_MAX * fb[i]
        p = pp[i]
        q = 1.0 - p
        in_l = q * xl + p * (0.5 * (xl + xr)) + g * (q * damp[0] + p * damp[1])
        in_r = q * xr + g * (q * damp[1] + p * damp[0])
        v_l = _soft_clip(in_l)
        v_r = _soft_clip(in_r)
        if abs(v_l) < FLUSH_TO_ZERO:
            v_l = 0.0
        if abs(v_r) < FLUSH_TO_ZERO:
            v_r = 0.0
        bad += v_l * 0.0 + v_r * 0.0
        buf[0, w] = v_l
        buf[1, w] = v_r
        out[i, 0] = scal[6] * xl + scal[7] * wet_l
        out[i, 1] = scal[6] * xr + scal[7] * wet_r
        w += 1
        if w == nbuf:
            w = 0
    scal[8] = w
    return 0 if bad == 0.0 else 1


@njit(cache=True)
def reverb_fdn(  # type: ignore[no-untyped-def]
    x, decay, damping, mix, fs, scal, lengths, coef, ap_buf, ap_len, ap_idx, ap_g,
    lines, lp, sig, tl, tr, out,
):  # fmt: skip
    """Feedback delay network reverb, stereo, spec §4.9.

    Returns 1 if a non-finite value was written into a line, else 0.

    ``x`` (n, 2) input; ``decay``, ``damping``, ``mix`` (n,) smoothed knobs. ``scal`` =
    [decay_last, damping_last, m_last, c_in, unused, g_dry, g_wet, w]; ``lengths`` (8,) the
    line lengths n_i (float64 holding integers); ``coef`` (16,) the absorbent one-pole of
    each line, [c_0, b_0, c_1, b_1, …];
    ``ap_buf`` (2, 4, M) the all-pass memories with lengths ``ap_len`` (4,), indices
    ``ap_idx`` (4,) and gains ``ap_g``; ``lines`` (8, B); ``lp`` (8,) the one-pole states;
    ``sig``, ``tl``, ``tr`` (8,) the input and output signs. Writes ``out`` (n, 2).
    """
    nb = lines.shape[1]
    kappa = 1.0 / math.sqrt(8.0)
    s = np.empty(8)
    rd = np.empty(8)
    diff = np.empty(2)
    bad = 0.0
    w = int(scal[7])
    for i in range(x.shape[0]):
        ud = decay[i]
        um = damping[i]
        if ud != scal[0] or um != scal[1]:
            t60 = REVERB_T_MIN * REVERB_T_SPAN**ud
            rho = REVERB_DAMP_SPAN ** (-um)
            for j in range(8):
                e = -3.0 * lengths[j] / (fs * t60)
                g0 = 10.0**e
                gn = 10.0 ** (e / rho)
                b = (g0 - gn) / (g0 + gn)
                coef[2 * j] = (1.0 - b) * g0
                coef[2 * j + 1] = b
            nbar = 0.0
            for j in range(8):
                nbar += lengths[j]
            gb = 10.0 ** (-3.0 * (nbar / 8.0) / (fs * t60))
            scal[3] = math.sqrt(1.0 - gb * gb)
            scal[0] = ud
            scal[1] = um
        m = mix[i]
        if m != scal[2]:
            scal[5] = math.sin(HALF_PI * (1.0 - m))
            scal[6] = math.sin(HALF_PI * m)
            scal[2] = m
        cin = scal[3]
        xl = x[i, 0]
        if not math.isfinite(xl):
            xl = 0.0
        xr = x[i, 1]
        if not math.isfinite(xr):
            xr = 0.0
        # Input diffusion: four Schroeder all-passes per channel.
        for ch in range(2):
            a = xl if ch == 0 else xr
            for j in range(4):
                k = int(ap_idx[j])
                dd = ap_buf[ch, j, k]
                v = a + ap_g[j] * dd
                if abs(v) < FLUSH_TO_ZERO:
                    v = 0.0
                ap_buf[ch, j, k] = v
                a = dd - ap_g[j] * v
            diff[ch] = a
        for j in range(4):
            k = int(ap_idx[j]) + 1
            ap_idx[j] = 0 if k == int(ap_len[j]) else k
        # Read each line through its absorbent one-pole (decay gain and damping).
        for j in range(8):
            r = lines[j, (w - int(lengths[j])) % nb]
            rd[j] = r
            h = coef[2 * j] * r + coef[2 * j + 1] * lp[j]
            if abs(h) < FLUSH_TO_ZERO:
                h = 0.0
            lp[j] = h
            s[j] = h
        out_l = 0.0
        out_r = 0.0
        for j in range(8):
            out_l += tl[j] * rd[j]
            out_r += tr[j] * rd[j]
        out_l = kappa * out_l
        out_r = kappa * out_r
        # Hadamard mixing (fast Walsh-Hadamard transform, then 1/√8).
        h2 = 1
        while h2 < 8:
            for start in range(0, 8, 2 * h2):
                for j in range(start, start + h2):
                    a = s[j]
                    b = s[j + h2]
                    s[j] = a + b
                    s[j + h2] = a - b
            h2 *= 2
        for j in range(8):
            v = kappa * s[j] + cin * sig[j] * diff[j % 2]
            if abs(v) < FLUSH_TO_ZERO:
                v = 0.0
            bad += v * 0.0
            lines[j, w] = v
        out[i, 0] = scal[5] * xl + scal[6] * out_l
        out[i, 1] = scal[5] * xr + scal[6] * out_r
        w += 1
        if w == nb:
            w = 0
    scal[7] = w
    return 0 if bad == 0.0 else 1


# -- Playing boxes: Keyboard, Envelope, Chaos, Sample & hold, Quantizer (spec §4.10–4.14) --

GATE_HIGH = 0.5
"""A gate is high at or above this value (spec §3)."""

KEYBOARD_MAX_KEYS = 16
"""Held keys a Keyboard box remembers; pressing a 17th forgets the oldest (spec §4.10)."""
GLIDE_T_MIN = 0.002
GLIDE_T_SPAN = 500.0
"""Keyboard glide time constant T_g = 0.002·500^u seconds (2 ms … 1 s); u = 0 is no glide."""

ENVELOPE_T_MIN = 0.001
ENVELOPE_T_SPAN = 10_000.0
"""Envelope times T = 0.001·10000^u seconds (1 ms … 10 s), spec §4.11."""
ENVELOPE_ATTACK_TARGET = 1.2
"""The attack is a one-pole toward 1.2 that stops at 1 (the analog shape)."""
LN6 = math.log(6.0)
"""ln 6: a one-pole toward 1.2 from 0 reaches 1 when (1 − a)^N = 1/6."""
LN1000 = math.log(1000.0)
"""ln 1000: a one-pole loses 60 dB of its distance to the target when (1 − d)^N = 1/1000."""
ENVELOPE_IDLE, ENVELOPE_ATTACK, ENVELOPE_DECAY, ENVELOPE_RELEASE = 0, 1, 2, 3
"""Envelope stages (the probe reports these numbers); sustain is where the decay settles."""

CHAOS_PERIOD_MIN = 0.01
CHAOS_PERIOD_MAX = 600.0
"""Seconds per loop of a Chaos box's attractor (spec §4.12)."""
CHAOS_SLEW_MIN = 0.005
CHAOS_SLEW_PERIODS = 2.0
CHAOS_SLEW_MAX = 0.25
"""Chaos parameter slew τ = min(max(0.005, 2·T), 0.25) seconds: §4.2's rule with f = 1/T,
capped so that the knob does not feel dead at slow periods."""
CHAOS_HYSTERESIS = 0.01
"""The Chaos gate falls only below threshold − 0.01: one clean edge per crossing."""
TWO_PI = 2.0 * math.pi

NOTE_NAMES = ("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")
"""Roots of the Quantizer, by pitch class (C = 0)."""
SCALES: dict[str, tuple[int, ...]] = {
    "chromatic": (0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11),
    "major": (0, 2, 4, 5, 7, 9, 11),
    "minor": (0, 2, 3, 5, 7, 8, 10),
    "pentatonic_major": (0, 2, 4, 7, 9),
    "pentatonic_minor": (0, 3, 5, 7, 10),
    "blues": (0, 3, 5, 6, 7, 10),
    "dorian": (0, 2, 3, 5, 7, 9, 10),
    "phrygian": (0, 1, 3, 5, 7, 8, 10),
    "lydian": (0, 2, 4, 6, 7, 9, 11),
    "mixolydian": (0, 2, 4, 5, 7, 9, 10),
    "harmonic_minor": (0, 2, 3, 5, 7, 8, 11),
    "whole_tone": (0, 2, 4, 6, 8, 10),
    "fifths": (0, 7),
    "octaves": (0,),
}
"""Quantizer scales as semitones above the root (spec §4.14), in menu order."""


def glide_seconds(u: float) -> float:
    """Keyboard glide time constant (s) for the knob ``u``; 0 means no glide (spec §4.10)."""
    return 0.0 if u <= 0.0 else GLIDE_T_MIN * GLIDE_T_SPAN**u


def envelope_seconds(u: float) -> float:
    """Envelope time T = 0.001·10000^u seconds for a knob ``u`` (spec §4.11)."""
    return ENVELOPE_T_MIN * ENVELOPE_T_SPAN**u


def envelope_coefficients(
    attack: float, decay: float, release: float, fs: float
) -> tuple[float, float, float]:
    """One-pole coefficients (a, d, r) of the attack, decay and release (spec §4.11).

    a = 1 − exp(−ln 6/(T_a·fs)); d and r = 1 − exp(−ln 1000/(T·fs)).
    """
    a = 1.0 - math.exp(-LN6 / (envelope_seconds(attack) * fs))
    d = 1.0 - math.exp(-LN1000 / (envelope_seconds(decay) * fs))
    r = 1.0 - math.exp(-LN1000 / (envelope_seconds(release) * fs))
    return a, d, r


def keyboard_pitch(midi: float, midi_min: float, midi_max: float) -> float:
    """Pitch control of a MIDI note: clip((m − m_min)/(m_max − m_min), 0, 1) (spec §4.10)."""
    q = (midi - midi_min) / (midi_max - midi_min)
    return 0.0 if q < 0.0 else (1.0 if q > 1.0 else q)


def chaos_slew_coefficient(period_s: float, fs: float) -> float:
    """α of the Chaos parameter smoother: τ = min(max(0.005, 2·T), 0.25) (spec §4.12 step 1)."""
    tau = min(max(CHAOS_SLEW_MIN, CHAOS_SLEW_PERIODS * period_s), CHAOS_SLEW_MAX)
    return 1.0 - math.exp(-1.0 / (tau * fs))


def chaos_output(v: NDArray[np.float64], mean: NDArray[np.float64],
                 peak: NDArray[np.float64]) -> NDArray[np.float64]:  # fmt: skip
    """Scale a variable: clip(0.5 + 0.5·((v − μ)/π), 0, 1), so 0.5 is the mean (§4.12 step 4)."""
    return np.clip(0.5 + 0.5 * ((v - mean) / peak), 0.0, 1.0)


def chaos_phase_output(v: NDArray[np.float64]) -> NDArray[np.float64]:
    """Scale a phase variable in [0, 2π) as clip(v/(2π), 0, 1): a ramp (spec §4.12 step 4)."""
    return np.clip(v / TWO_PI, 0.0, 1.0)


def quantizer_tables(
    scale: str, root: str, midi_min: int, midi_max: int
) -> tuple[NDArray[np.int64], NDArray[np.int64]]:
    """Return the allowed notes of a Quantizer as two lookup tables over k = m_min … m_max.

    ``lower[k − m_min]`` is the largest allowed note ≤ k and ``upper[k − m_min]`` the
    smallest allowed note ≥ k, or −1 where there is none. A note is allowed when it lies in
    the range and its pitch class above the root is in the scale; a range holding no note
    of the scale allows every semitone (spec §4.14).
    """
    r = NOTE_NAMES.index(root)
    steps = set(SCALES[scale])
    notes = [k for k in range(midi_min, midi_max + 1) if (k - r) % 12 in steps]
    if not notes:
        notes = list(range(midi_min, midi_max + 1))
    allowed = set(notes)
    size = midi_max - midi_min + 1
    lower = np.full(size, -1, dtype=np.int64)
    upper = np.full(size, -1, dtype=np.int64)
    last = -1
    for i in range(size):
        if midi_min + i in allowed:
            last = midi_min + i
        lower[i] = last
    last = -1
    for i in range(size - 1, -1, -1):
        if midi_min + i in allowed:
            last = midi_min + i
        upper[i] = last
    return lower, upper


@njit(cache=True)
def quantize(x_in, low, high, m_min, m_max, lower, upper, out, notes):  # type: ignore[no-untyped-def]
    """Quantizer (spec §4.14), ``n = len(x_in)`` samples.

    x = low + in·(high − low), m = m_min + x·(m_max − m_min), then the nearest allowed
    note (a tie goes to the lower one); ``out`` = (n − m_min)/(m_max − m_min) and ``notes``
    the MIDI number chosen.
    """
    span = m_max - m_min
    for i in range(x_in.shape[0]):
        x = low + x_in[i] * (high - low)
        m = m_min + x * span
        f = math.floor(m)
        c = math.ceil(m)
        lo = lower[int(f - m_min)] if f >= m_min else -1
        hi = upper[int(c - m_min)] if c <= m_max else -1
        note = lo if hi < 0 or (lo >= 0 and m - lo <= hi - m) else hi  # a tie goes down
        notes[i] = note
        out[i] = (note - m_min) / span


@njit(cache=True)
def envelope(gate, has_gate, a, d, r, sustain, state, out):  # type: ignore[no-untyped-def]
    """Envelope (spec §4.11), ``n = len(out)`` samples.

    ``state`` = [y, stage, gate high on the previous sample (0/1)]; ``gate`` is read only
    when ``has_gate`` (without a cable the gate is 0).
    """
    y = state[0]
    stage = int(state[1])
    prev = state[2] != 0.0
    for i in range(out.shape[0]):
        high = has_gate and gate[i] >= GATE_HIGH
        if high and not prev:
            stage = ENVELOPE_ATTACK
        elif not high and stage in (ENVELOPE_ATTACK, ENVELOPE_DECAY):
            stage = ENVELOPE_RELEASE
        prev = high
        if stage == ENVELOPE_ATTACK:
            y = y + a * (ENVELOPE_ATTACK_TARGET - y)
            if y >= 1.0:
                y = 1.0
                stage = ENVELOPE_DECAY
        elif stage == ENVELOPE_DECAY:
            y = y + d * (sustain - y)
        elif stage == ENVELOPE_RELEASE:
            y = y + r * (0.0 - y)
        if abs(y) < FLUSH_TO_ZERO:
            y = 0.0
            if stage == ENVELOPE_RELEASE:
                stage = ENVELOPE_IDLE
        out[i] = y
    state[0] = y
    state[1] = stage
    state[2] = 1.0 if prev else 0.0


@njit(cache=True)
def sample_hold(x_in, gate, has_gate, state, out):  # type: ignore[no-untyped-def]
    """Sample & hold (spec §4.13), ``n = len(out)`` samples.

    ``state`` = [h, gate high on the previous sample (0/1), samples since the reset > 0
    (0/1)]. Without a gate cable it follows its input.
    """
    h = state[0]
    prev = state[1] != 0.0
    started = state[2] != 0.0
    for i in range(out.shape[0]):
        x = x_in[i]
        if has_gate:
            high = gate[i] >= GATE_HIGH
            if (high and not prev) or not started:
                h = x
            prev = high
        else:
            h = x
            prev = False
        started = True
        out[i] = h
    state[0] = h
    state[1] = 1.0 if prev else 0.0
    state[2] = 1.0 if started else 0.0


@njit(cache=True)
def schmitt_gate(s, theta, hysteresis, state, out):  # type: ignore[no-untyped-def]
    """Chaos gate (spec §4.12 step 5): up when s ≥ θ, down when s < θ − hysteresis.

    ``state[0]`` is 1 while the gate is high (0 at reset). Writes 0 or 1 to ``out``.
    """
    high = state[0] != 0.0
    fall = theta - hysteresis
    for i in range(s.shape[0]):
        if high:
            if s[i] < fall:
                high = False
        elif s[i] >= theta:
            high = True
        out[i] = 1.0 if high else 0.0
    state[0] = 1.0 if high else 0.0


# --------------------------------------------------------------------------------------
# Noise and Ring modulator (spec §4.15, §4.16, ADR 0026)
# --------------------------------------------------------------------------------------

NOISE_SECTIONS = 6
"""First-order sections of the pink filter: poles at 20·4^k Hz, zeros an octave above."""
NOISE_POLE_HZ = 20.0
NOISE_SPACING = 4.0
NOISE_RMS = 0.25
"""RMS of the Noise box at amp 1: the nominal level of a voice (spec §3)."""
SQRT3 = math.sqrt(3.0)
RINGMOD_GAIN = 4.0
"""Product gain 1/0.25: two voices at RMS 0.25 give a product of RMS 0.25 (spec §4.16)."""
_MASK32 = 0xFFFFFFFF


def pink_coefficients(fs: float) -> NDArray[np.float64]:
    """Pink filter coefficients ``[a_0 … a_5, b_0 … b_5, G]`` at rate ``fs`` (spec §4.15 step 3).

    a_k = exp((−2π·f_p)/fs), b_k = exp((−2π·f_z)/fs), f_p = 20·4^k Hz, f_z = 2·f_p; G makes
    the pink signal's variance 1 (the impulse response's energy over floor(fs) samples).
    """
    coef = np.empty(2 * NOISE_SECTIONS + 1)
    two_pi = 2.0 * math.pi
    for k in range(NOISE_SECTIONS):
        fp = NOISE_POLE_HZ * NOISE_SPACING**k
        coef[k] = math.exp((-two_pi * fp) / fs)
        coef[NOISE_SECTIONS + k] = math.exp((-two_pi * (2.0 * fp)) / fs)
    coef[2 * NOISE_SECTIONS] = 1.0
    state = np.zeros(2 * NOISE_SECTIONS)
    energy = _impulse_energy(coef, state, math.floor(fs))
    coef[2 * NOISE_SECTIONS] = 1.0 / math.sqrt(energy)
    return coef


@njit(cache=True)
def _pink_step(x, coef, state):  # type: ignore[no-untyped-def]
    """One sample through the six sections; ``state`` = [x_prev 0…5, y_prev 0…5]."""
    for k in range(NOISE_SECTIONS):
        y = x - coef[NOISE_SECTIONS + k] * state[k] + coef[k] * state[NOISE_SECTIONS + k]
        if abs(y) < FLUSH_TO_ZERO:
            y = 0.0
        state[k] = x
        state[NOISE_SECTIONS + k] = y
        x = y
    return x


@njit(cache=True)
def _impulse_energy(coef, state, n):  # type: ignore[no-untyped-def]
    e = 0.0
    for i in range(n):
        h = _pink_step(1.0 if i == 0 else 0.0, coef, state)
        e += h * h
    return e


@njit(cache=True)
def _mulberry32(rng):  # type: ignore[no-untyped-def]
    """Next uniform of mulberry32 (spec §4.2 step 9); ``rng`` = int64[1], the state.

    int64 products wrap around, and only their low 32 bits are kept, as in 32-bit ``imul``.
    """
    a = (rng[0] + 0x6D2B79F5) & _MASK32
    rng[0] = a
    t = ((a ^ (a >> 15)) * (a | 1)) & _MASK32
    t = ((t + (((t ^ (t >> 7)) * (t | 61)) & _MASK32)) & _MASK32) ^ t
    return ((t ^ (t >> 14)) & _MASK32) / 4294967296.0


@njit(cache=True)
def noise(color, rng, coef, state, scal, white_out, rand_out):  # type: ignore[no-untyped-def]
    """Noise before the amp (spec §4.15 steps 1–4): writes n = g_w·w + g_p·p and U.

    ``color`` (n,) the smoothed color; ``rng`` int64[1] the mulberry32 state; ``coef`` from
    :func:`pink_coefficients`; ``state`` the pink filter memories; ``scal`` = [c_last, g_w,
    g_p] (c_last NaN at reset).
    """
    g = coef[2 * NOISE_SECTIONS]
    for i in range(color.shape[0]):
        u = _mulberry32(rng)
        w = (2.0 * u - 1.0) * SQRT3
        u2 = _mulberry32(rng)  # the pink filter gets its own draw: w and p are independent
        p = g * _pink_step((2.0 * u2 - 1.0) * SQRT3, coef, state)
        c = color[i]
        if c != scal[0]:
            scal[1] = math.sin(HALF_PI * (1.0 - c))
            scal[2] = math.sin(HALF_PI * c)
            scal[0] = c
        white_out[i] = scal[1] * w + scal[2] * p
        rand_out[i] = u


@njit(cache=True)
def ring_modulate(xa, xb, mix, scal, out):  # type: ignore[no-untyped-def]
    """Ring modulation: g_a·a + g_p·(4·a·b) per channel (spec §4.16); non-finite inputs → 0.

    ``xa``, ``xb`` (n, 2); ``mix`` (n,) smoothed; ``scal`` = [m_last, g_a, g_p].
    """
    for i in range(mix.shape[0]):
        m = mix[i]
        if m != scal[0]:
            scal[1] = math.sin(HALF_PI * (1.0 - m))
            scal[2] = math.sin(HALF_PI * m)
            scal[0] = m
        for ch in range(2):
            a = xa[i, ch]
            if not math.isfinite(a):
                a = 0.0
            b = xb[i, ch]
            if not math.isfinite(b):
                b = 0.0
            out[i, ch] = scal[1] * a + scal[2] * (RINGMOD_GAIN * a * b)
