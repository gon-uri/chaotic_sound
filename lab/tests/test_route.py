"""The route to chaos (spec v0.9 §4.2 "Range", ADR 0033): the setting, rendering, landmarks."""

import numpy as np
import pytest

from chaotic_sound.analysis.route import count_distinct, route_point, section_values
from chaotic_sound.catalog import Catalog
from chaotic_sound.patch import Patch
from chaotic_sound.systems import get_system

FS = 48_000


def voice(**params: object) -> np.ndarray:
    """Left channel of one Dynamical box into the Output, 0.5 s at 48 kHz."""
    p = Patch()
    p.add_block("dynamical", "osc", **params)
    p.add_block("output", "out", volume=0.5)
    p.connect("osc.out", "out.in")
    return p.render(seconds=0.5, sample_rate=FS)[:, 0]


def test_chaos_is_the_default_bit_for_bit() -> None:
    np.testing.assert_array_equal(voice(system="chua", range="chaos"), voice(system="chua"))


def test_route_on_a_system_without_one_plays_chaos() -> None:
    np.testing.assert_array_equal(voice(system="rikitake", range="route"), voice(system="rikitake"))


def test_unknown_range_is_refused() -> None:
    with pytest.raises(ValueError, match="range"):
        voice(range="routes")


def test_route_sounds_and_differs_from_chaos() -> None:
    a = voice(system="rossler", param=0.3)
    b = voice(system="rossler", param=0.3, range="route")
    assert not np.array_equal(a, b)
    assert np.isfinite(b).all() and np.std(b[FS // 10 :]) > 0.03


@pytest.mark.parametrize(("u", "count"), [(0.125, 1), (0.375, 2), (0.5625, 4)])
def test_landmarks_place_the_periods(catalog: Catalog, u: float, count: int) -> None:
    """The orbit at the knob's period-1, 2 and 4 stretches has 1, 2 and 4 section values."""
    entry = catalog["rossler"].for_range("route")
    p = entry.param_value(u)
    r = route_point(get_system("rossler"), p, entry.initial_condition, "x", 5.8)
    assert r.bounded
    assert r.count == count


def test_section_values_and_counts() -> None:
    """A sine has one section value per cycle; a two-level signal has two distinct ones."""
    t = np.linspace(0.0, 20.0, 4001)
    s = section_values(np.sin(2 * np.pi * t))
    assert s.size in (19, 20) and np.allclose(s, 1.0, atol=1e-4)
    two = np.sin(2 * np.pi * t) * np.where(np.floor(t) % 2 == 0, 1.0, 0.8)
    assert count_distinct(section_values(two), 1e-3) == 2
