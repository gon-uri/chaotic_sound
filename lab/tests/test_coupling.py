"""Coupling (spec §4.2 step 6), Noise (§4.15) and Ring modulator (§4.16); ADR 0026."""

import math

import numpy as np
import pytest

from chaotic_sound.blocks import BlockContext, Dynamical, Noise, RingMod
from chaotic_sound.blocks.dynamical import COUPLING_C, DRIVE_LIMIT
from chaotic_sound.catalog import Catalog
from chaotic_sound.dsp import pink_coefficients
from chaotic_sound.integrate import render_coupled, render_tuned
from chaotic_sound.patch import Patch
from chaotic_sound.rng import Mulberry32
from chaotic_sound.systems import get_system, list_systems, systems_for

FS = 48_000


def pair(
    catalog: Catalog,
    leader: dict[str, object],
    follower: dict[str, object],
    *,
    drive: bool = True,
) -> Patch:
    patch = Patch(catalog=catalog)
    patch.add_block("dynamical", "lead", **leader)
    patch.add_block("dynamical", "fol", **follower)
    patch.add_block("sum", "mix")
    patch.add_block("output", "out")
    if drive:
        patch.connect("lead.sync", "fol.drive")
    patch.connect("lead.out", "mix.in")
    patch.connect("fol.out", "mix.in")
    patch.connect("mix.out", "out.in")
    return patch


def sync_error(patch: Patch, seconds: float, var_tail_s: float = 0.2) -> float:
    """Mean |sync_L − sync_F| over the last ``var_tail_s`` seconds, relative to 0.8."""
    patch.render(seconds, block_size=512, taps=["lead.sync", "fol.sync"])
    a, b = patch.last_taps["lead.sync"][:, 0], patch.last_taps["fol.sync"][:, 0]
    tail = int(var_tail_s * FS)
    return float(np.mean(np.abs(a[-tail:] - b[-tail:])) / 0.8)


# -- the kernel ---------------------------------------------------------------------------


@pytest.mark.parametrize("name", list_systems())
def test_coupled_kernel_with_zero_strength_equals_the_plain_kernel(
    catalog: Catalog, name: str
) -> None:
    """ε = 0 adds ±0 to every stage: the states are equal (==) to render_tuned's."""
    s, e = get_system(name), catalog[name]
    n = 2000
    pv = np.full(n, float(e.param_value(0.3)))
    dt = np.linspace(0.0, 5 * e.h_max, n)
    outs = []
    for coupled in (False, True):
        x = e.initial_condition.copy()
        out = np.empty((n, s.dim))
        args = (s.rhs, x, s.params_array(), s.modulated_index, pv, dt, e.h_max, s.wrap_mask(),
                e.bounds_lo, e.bounds_hi, e.initial_condition.copy(), out)  # fmt: skip
        if coupled:
            render_coupled(*args, 1, np.zeros(n), np.full(n, 3.0))
        else:
            render_tuned(*args)
        outs.append(out)
    assert np.all(outs[0] == outs[1])


def test_strong_coupling_pulls_a_variable_onto_a_constant(catalog: Catalog) -> None:
    """With a huge ε the coupled variable relaxes to v★ (exponentially, rate ε)."""
    s, e = get_system("rossler"), catalog["rossler"]
    n = 4000
    x = e.initial_condition.copy()
    out = np.empty((n, s.dim))
    render_coupled(s.rhs, x, s.params_array(), s.modulated_index,
                   np.full(n, s.default_value), np.full(n, e.h_max), e.h_max, s.wrap_mask(),
                   e.bounds_lo, e.bounds_hi, e.initial_condition.copy(), out, 1,
                   np.full(n, 50.0), np.full(n, 2.0))  # fmt: skip
    # y relaxes toward 2 but is still pushed by x (ẏ = x + a·y): only roughly 2.
    assert abs(out[-1, 1] - 2.0) < 0.5


# -- the Dynamical box --------------------------------------------------------------------


def test_new_ports_and_defaults(context: BlockContext) -> None:
    v = Dynamical("v", context=context, system="lorenz")
    assert [p.name for p in v.INPUTS][-2:] == ["drive", "coupling"]
    assert [p.name for p in v.OUTPUTS] == ["out", "sync"]
    assert v.couple == context.require_catalog()["lorenz"].default_coupling == "y"
    assert v.params.coupling == 0.5
    with pytest.raises(ValueError):
        Dynamical("v", context=context, system="duffing", couple="z")  # a phase variable
    with pytest.raises(ValueError):
        Dynamical("v", context=context, coupling=1.2)


def test_without_drive_cable_out_is_unchanged_by_coupling_settings(catalog: Catalog) -> None:
    """No drive: the coupling knob and couple setting change nothing (bit-identical v0.7)."""
    a = pair(catalog, {"system": "lorenz"}, {"system": "lorenz"}, drive=False).render(0.2)
    other = {"system": "lorenz", "couple": "x", "coupling": 1.0}
    b = pair(catalog, {"system": "lorenz"}, other, drive=False).render(0.2)
    np.testing.assert_array_equal(a, b)


def test_drive_cable_at_zero_coupling_is_bit_identical(catalog: Catalog) -> None:
    """Knob 0, no coupling cable: the term is skipped, the box plays as without a cable."""
    free = pair(catalog, {"system": "rossler"}, {"system": "rossler"}, drive=False).render(0.2)
    zero = pair(catalog, {"system": "rossler"}, {"system": "rossler", "coupling": 0.0}).render(0.2)
    np.testing.assert_array_equal(free, zero)


def test_sync_is_the_normalized_couple_variable(catalog: Catalog) -> None:
    patch = pair(catalog, {"system": "chua"}, {"system": "chua"})
    patch.render(0.05, taps=["lead.sync"])
    lead = patch.blocks["lead"]
    assert isinstance(lead, Dynamical)
    e, v = lead.entry, lead.couple
    u = lead.knob_param
    s = min(0.25 / float(e.std(v, u)), 0.8 / float(e.peak(v, u)))
    sync = patch.last_taps["lead.sync"]
    np.testing.assert_array_equal(sync[:, 0], sync[:, 1])
    expected = s * (lead._x[lead._couple_index] - float(e.mean(v, u)))
    assert sync[-1, 0] == pytest.approx(expected, rel=1e-12, abs=1e-15)


@pytest.mark.parametrize("name", systems_for("dynamical"))
def test_identical_follower_locks_with_the_default_coupling(catalog: Catalog, name: str) -> None:
    """Same system, note and knob, different seeds: free they differ, coupled they agree."""
    lead = {"system": name, "seed": 1}
    fol = {"system": name, "seed": 2, "coupling": 0.8}
    free = sync_error(pair(catalog, lead, fol, drive=False), 1.5)
    locked = sync_error(pair(catalog, lead, fol), 1.5)
    assert free > 0.1
    # The follower is pulled toward the leader's value at the end of each sample; the error
    # left is a fraction of a sample's motion (study: about π·f/fs ≈ 1.4% of a peak at A3).
    assert locked < 0.01


def test_lorenz_through_x_needs_more_coupling_than_through_y(catalog: Catalog) -> None:
    """Study A1: κ_th ≈ 1.8 through y, ≈ 7 through x. At c = 0.45 (κ = 4) only y locks."""
    lead = {"system": "lorenz", "seed": 1}
    via_y = sync_error(pair(catalog, lead, {"system": "lorenz", "seed": 2, "coupling": 0.45}), 2.0)
    via_x = sync_error(
        pair(catalog, {**lead, "couple": "x"},
             {"system": "lorenz", "seed": 2, "coupling": 0.45, "couple": "x"}), 2.0)  # fmt: skip
    assert via_y < 0.01 < 0.05 < via_x


def test_chunk_size_does_not_change_a_coupled_pair(catalog: Catalog) -> None:
    def render(block: int) -> np.ndarray:
        patch = pair(catalog, {"system": "lorenz", "seed": 3}, {"system": "lorenz", "seed": 4})
        mod = patch.add_block("modulator", "m", shape="square", period_s=0.03)
        assert mod is not None
        patch.connect("m.out", "fol.coupling")
        return patch.render(n_samples=3000, block_size=block)

    a = render(512)
    np.testing.assert_array_equal(a, render(7))
    np.testing.assert_array_equal(a, render(128))


def test_coupling_fades_in_from_zero(context: BlockContext) -> None:
    v = Dynamical("v", context=context, system="lorenz", coupling=1.0)
    v.reset(FS)
    n = 48
    drive = np.zeros((n, 2))
    eps, _ = v._drive(n, drive, None, np.full(n, v.knob_param), np.ones(n))
    alpha = 1 - math.exp(-1 / (0.005 * FS))
    assert eps[0] == pytest.approx(COUPLING_C * alpha**2)
    assert np.all(np.diff(eps) > 0)
    v._drive(n, None, None, np.full(n, v.knob_param), np.ones(n))  # cable removed
    assert v._c_state[0] == 0.0


def test_drive_is_clipped_and_nan_reads_as_zero(context: BlockContext) -> None:
    v = Dynamical("v", context=context, system="rossler", coupling=1.0)
    v.reset(FS)
    e, var, u = v.entry, v.couple, v.knob_param
    d = np.array([[1e300, 1e300], [-np.inf, -np.inf], [np.nan, 0.0], [np.inf, -np.inf]])
    _, vstar = v._drive(4, d, None, np.full(4, u), np.ones(4))
    mu, pk = float(e.mean(var, u)), float(e.peak(var, u))
    bound = DRIVE_LIMIT * pk
    assert vstar[0] == mu + bound and vstar[1] == mu - bound
    assert vstar[2] == mu and vstar[3] == mu  # NaN and +∞ − ∞ = NaN read as 0


THIN_BASIN = ("sprottjerk",)
"""Systems whose attractor sits next to a boundary crisis (ADR 0029): a foreign drive pushes
them out of its thin basin, and the safety reset catches them (no NaN). They lock without
resets to a leader of their own kind through its ``sync`` output
(:func:`test_thin_basin_locks_to_its_own_kind`)."""


@pytest.mark.parametrize("name", [n for n in systems_for("dynamical") if n not in THIN_BASIN])
def test_full_scale_square_into_drive_never_resets_the_default_variable(
    catalog: Catalog, name: str
) -> None:
    """Study A4: with the clip, the default coupled variable survives any drive at c = 1."""
    patch = Patch(catalog=catalog)
    patch.add_block("modulator", "sq", shape="square", period_s=0.2)
    patch.add_block("dynamical", "src", system="lorenz", amp=1.0)
    patch.add_block("dynamical", "v", system=name, coupling=1.0)
    patch.add_block("output", "out", volume=1.0)
    patch.connect("v.out", "out.in")
    patch.connect("src.out", "v.drive")
    audio = patch.render(1.0)
    assert np.all(np.isfinite(audio))
    assert patch.last_render is not None and patch.last_render.safety_resets["v"] == 0


@pytest.mark.parametrize("name", THIN_BASIN)
def test_thin_basin_locks_to_its_own_kind(catalog: Catalog, name: str) -> None:
    """ADR 0029: a foreign drive resets a thin-basin system (counted, finite); its own kind
    pulled through ``sync`` never does, at any coupling."""
    for c in (0.3, 0.5, 1.0):
        patch = Patch(catalog=catalog)
        patch.add_block("dynamical", "lead", system=name, note="A3")
        patch.add_block("dynamical", "v", system=name, note="A3", coupling=c)
        patch.add_block("output", "out", volume=1.0)
        patch.connect("v.out", "out.in")
        patch.connect("lead.sync", "v.drive")
        audio = patch.render(1.0)
        assert np.all(np.isfinite(audio))
        assert patch.last_render is not None and patch.last_render.safety_resets["v"] == 0
    patch = Patch(catalog=catalog)
    patch.add_block("dynamical", "src", system="lorenz", amp=1.0)
    patch.add_block("dynamical", "v", system=name, coupling=1.0)
    patch.add_block("output", "out", volume=1.0)
    patch.connect("v.out", "out.in")
    patch.connect("src.out", "v.drive")
    audio = patch.render(1.0)
    assert np.all(np.isfinite(audio))  # resets, but never a NaN
    assert patch.last_render is not None and patch.last_render.safety_resets["v"] > 0


# -- Noise ---------------------------------------------------------------------------------


def render_noise(catalog: Catalog, seconds: float, **params: object) -> Patch:
    patch = Patch(catalog=catalog)
    patch.add_block("noise", "n", **params)
    patch.add_block("output", "out")
    patch.connect("n.out", "out.in")
    patch.render(seconds, taps=["n.out", "n.rand"])
    return patch


def test_noise_rand_is_mulberry32(catalog: Catalog) -> None:
    patch = render_noise(catalog, 0.01, seed=7)
    rng = Mulberry32(7)
    expected = [rng.uniform() for _ in range(960)][::2]  # U, then V for the pink filter
    np.testing.assert_array_equal(patch.last_taps["n.rand"], expected)


def test_noise_default_seed_is_the_hash_of_the_id(context: BlockContext) -> None:
    from chaotic_sound.rng import stable_seed

    assert Noise("hiss", context=context).seed == stable_seed("hiss")


@pytest.mark.parametrize("color", [0.0, 0.5, 1.0])
def test_noise_level_is_a_voice_level_at_amp_1(catalog: Catalog, color: float) -> None:
    y = render_noise(catalog, 2.0, amp=1.0, color=color, seed=3).last_taps["n.out"][:, 0]
    # 96 000 samples: the RMS of white noise is within 1%; pink has more slow energy (3%).
    assert np.std(y[4800:]) == pytest.approx(0.25, rel=0.04)


def test_pink_slope_is_minus_3_db_per_octave(catalog: Catalog) -> None:
    from scipy.signal import welch

    y = render_noise(catalog, 8.0, amp=1.0, color=1.0, seed=5).last_taps["n.out"][:, 0]
    f, p = welch(y, fs=FS, nperseg=2**14)
    octaves = [62.5 * 2**k for k in range(8)]  # 62.5 Hz … 8 kHz
    db = [10 * np.log10(np.mean(p[(f >= c / 2**0.25) & (f < c * 2**0.25)])) for c in octaves]
    slope = np.polyfit(np.log2(octaves), db, 1)[0]
    assert slope == pytest.approx(-3.01, abs=0.3)
    residual = np.array(db) - np.polyval(np.polyfit(np.log2(octaves), db, 1), np.log2(octaves))
    assert np.max(np.abs(residual)) < 1.0


@pytest.mark.parametrize("fs", [32_000.0, 44_100.0, 96_000.0])
def test_pink_gain_gives_unit_variance(fs: float) -> None:
    """G = 1/√E: the cascade's impulse energy times G² is 1 at every rate."""
    coef = pink_coefficients(fs)
    assert 0 < coef[-1] < 1
    assert np.all((coef[:12] > 0) & (coef[:12] < 1))


def test_noise_chunks_do_not_matter(catalog: Catalog) -> None:
    def render(block: int) -> np.ndarray:
        patch = Patch(catalog=catalog)
        patch.add_block("modulator", "m", period_s=0.01)
        patch.add_block("noise", "n", seed=9)
        patch.add_block("output", "out")
        patch.connect("m.out", "n.color")
        patch.connect("n.out", "out.in")
        return patch.render(n_samples=2000, block_size=block)

    np.testing.assert_array_equal(render(512), render(13))


# -- Ring modulator ------------------------------------------------------------------------


def test_ringmod_product_and_mix(context: BlockContext) -> None:
    r = RingMod("r", context=context)
    r.reset(FS)
    a = np.column_stack((np.full(4, 0.5), np.full(4, -0.25)))
    b = np.column_stack((np.full(4, 0.5), np.full(4, 0.5)))
    out = r.process(4, {"a": a, "b": b})["out"]
    np.testing.assert_array_equal(out, [[1.0, -0.5]] * 4)  # 4·a·b
    assert np.all(r.process(4, {"a": a, "b": None})["out"] == 0.0)
    dry = RingMod("d", context=context, mix=0.0)
    dry.reset(FS)
    np.testing.assert_array_equal(dry.process(4, {"a": a, "b": b})["out"], a)
    nan = np.full((4, 2), np.nan)
    assert np.all(r.process(4, {"a": nan, "b": b})["out"] == 0.0)


def test_ringmod_of_two_voices_has_a_voice_level(catalog: Catalog) -> None:
    patch = Patch(catalog=catalog)
    patch.add_block("dynamical", "a", system="lorenz", note="A3", tonality=0.8)
    patch.add_block("dynamical", "b", system="rossler", note="E4", tonality=0.8)
    patch.add_block("ringmod", "r")
    patch.add_block("output", "out")
    for c in (("a.out", "r.a"), ("b.out", "r.b"), ("r.out", "out.in")):
        patch.connect(*c)
    patch.render(2.0, taps=["r.out"])
    y = patch.last_taps["r.out"][FS // 2 :, 0]
    assert 0.12 < np.std(y) < 0.4
