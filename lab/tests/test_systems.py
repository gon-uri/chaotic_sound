"""Our system definitions must match dysts exactly (ADR 0007), or a hand-coded reference
when dysts has no class with the same equations (Hindmarsh–Rose, ADR 0038)."""

import numpy as np
import pytest

from chaotic_sound.systems import SYSTEMS, get_system, list_systems, systems_for

dysts_flows = pytest.importorskip("dysts.flows")
DYSTS = [n for n in list_systems() if get_system(n).dysts_name]


@pytest.mark.parametrize("name", DYSTS)
def test_defaults_match_dysts(name: str) -> None:
    system = get_system(name)
    ref = getattr(dysts_flows, system.dysts_name)()
    assert set(ref.params) == set(system.param_names)
    for pname, value in zip(system.param_names, system.default_params, strict=True):
        assert value == pytest.approx(ref.params[pname], rel=0, abs=0), pname
    np.testing.assert_array_equal(system.initial_state(), np.asarray(ref.ic, dtype=float))


@pytest.mark.parametrize("name", DYSTS)
def test_rhs_matches_dysts(name: str) -> None:
    system = get_system(name)
    ref = getattr(dysts_flows, system.dysts_name)()
    rng = np.random.default_rng(1234)
    p = system.params_array()
    out = np.empty(system.dim)
    scale = np.maximum(np.abs(system.initial_state()), 1.0)
    for _ in range(50):
        x = system.initial_state() + scale * rng.normal(size=system.dim)
        system.rhs(x, p, out)
        expected = np.asarray(ref.rhs(x, 0.0), dtype=float)
        # Same formula in float64: only reassociation round-off can differ.
        np.testing.assert_allclose(out, expected, rtol=1e-12, atol=1e-12)


def test_registry() -> None:
    assert list_systems() == [
        "lorenz", "rossler", "chua", "rikitake", "duffing",
        "moorespiegel", "aizawa", "rucklidge", "sprottjerk", "hindmarshrose",
    ]  # fmt: skip
    assert list_systems()[:-1] == DYSTS
    assert set(SYSTEMS) == set(list_systems())
    with pytest.raises(KeyError):
        get_system("nope")


def test_systemdef_helpers() -> None:
    lorenz = get_system("lorenz")
    assert lorenz.modulated_index == 1
    assert lorenz.default_value == 28.0
    np.testing.assert_array_equal(lorenz.params_array(rho=35), [10.0, 35.0, 2.667])
    with pytest.raises(KeyError):
        lorenz.params_array(nope=1.0)
    duffing = get_system("duffing")
    assert duffing.audio_variables == ("x", "y")
    assert duffing.drive_period() == pytest.approx(2 * np.pi / 1.4)
    assert lorenz.drive_period() is None


@pytest.mark.parametrize("name", DYSTS)
def test_period_hint_is_dysts_period(name: str) -> None:
    system = get_system(name)
    ref = getattr(dysts_flows, system.dysts_name)()
    assert system.period_hint == pytest.approx(ref.period, rel=1e-4)


# -- Hindmarsh–Rose (ADR 0038): the standard form, not dysts' scaling ----------------------


def _hindmarsh_rose_reference(x: np.ndarray, i_ext: float) -> np.ndarray:
    """Hindmarsh & Rose (1984), with the textbook constants written out (a = 1, b = 3,
    c = 1, d = 5, s = 4, x_R = −1.6) and r = 0.006."""
    v, w, z = x
    return np.array(
        [w - v**3 + 3.0 * v**2 - z + i_ext, 1.0 - 5.0 * v**2 - w, 0.006 * (4.0 * (v + 1.6) - z)]
    )


def test_hindmarsh_rose_matches_the_standard_form() -> None:
    system = get_system("hindmarshrose")
    rng = np.random.default_rng(38)
    out = np.empty(3)
    for _ in range(50):
        x = np.array([2.0, 10.0, 4.0]) * rng.normal(size=3)
        i_ext = rng.uniform(2.5, 3.5)
        system.rhs(x, system.params_array(I=i_ext), out)
        # Same formula in float64; v**3 vs v*v*v and the term order differ only by round-off.
        np.testing.assert_allclose(out, _hindmarsh_rose_reference(x, i_ext), rtol=1e-12, atol=1e-12)


def test_hindmarsh_rose_serves_only_the_chaos_box() -> None:
    system = get_system("hindmarshrose")
    assert system.boxes == ("chaos",) and system.default_coupling == "y"
    assert (system.period_method, system.period_observable) == ("burst", "x")
    assert systems_for("chaos") == list_systems()
    assert systems_for("dynamical") == list_systems()[:-1]
    assert all(get_system(n).boxes is None for n in systems_for("dynamical"))
