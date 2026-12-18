import hashlib
import json
import math

import numpy as np
import pytest

from chaotic_sound.catalog import Catalog
from chaotic_sound.systems import get_system, list_systems


def test_committed_catalog_is_complete_and_sane(catalog: Catalog) -> None:
    assert set(catalog.entries) == set(list_systems())
    for name, e in catalog.entries.items():
        system = get_system(name)
        e.check_against(system)
        assert e.p_reference == system.default_value
        assert e.u_default in e.u_grid  # exact node at the default
        assert 0.3 <= e.u_default <= 0.7, name  # default near the middle (ADR 0012)
        assert np.all(e.period_table > 0)
        for table in e.observables.values():
            assert np.all(table.std > 0) and np.all(table.peak > table.std)
        # spec §4.2 step 5: h_max = min(P_ref, min P(u)) / steps_per_period
        expected = min(e.info["reference_period"], float(e.period_table.min())) / e.steps_per_period
        assert e.h_max == pytest.approx(expected)
        assert np.all(e.bounds_lo < e.initial_condition) and np.all(
            e.initial_condition < e.bounds_hi
        )
        # Pitch lock needs a smooth tuning curve; musicality needs a pitched tuning variable.
        steps = np.abs(np.diff(e.period_table) / e.period_table[:-1])
        assert steps.max() <= 0.15, name
        assert e.boxes == system.boxes, name
        if system.serves("dynamical"):  # a voice must be pitched; a burster is not (ADR 0038)
            assert e.observables[e.period_observable].prominence.min() >= 0.15, name
        assert e.info["range_selection"]["chaotic_fraction"] >= 0.6, name


def test_forced_system_uses_the_exact_drive_period(catalog: Catalog) -> None:
    e = catalog["duffing"]
    assert e.period_method == "drive"
    drive = get_system("duffing").drive_period()
    np.testing.assert_allclose(e.period_table, drive, rtol=0, atol=0)
    assert drive == pytest.approx(2 * math.pi / 1.4)


def test_round_trip(catalog: Catalog) -> None:
    again = Catalog.from_dict(catalog.to_dict())
    for name in catalog.entries:
        a, b = catalog[name], again[name]
        np.testing.assert_array_equal(a.period_table, b.period_table)
        assert a.to_dict() == b.to_dict()


def test_interpolation(catalog: Catalog) -> None:
    e = catalog["lorenz"]
    assert e.param_value(0.0) == pytest.approx(e.p_min)
    assert e.param_value(1.0) == pytest.approx(e.p_max)
    assert e.param_value(2.0) == pytest.approx(e.p_max)  # clipped
    assert e.period(0.0) == pytest.approx(e.period_table[0])
    mid = 0.5 * (e.u_grid[3] + e.u_grid[4])
    assert e.period(mid) == pytest.approx(0.5 * (e.period_table[3] + e.period_table[4]))


def test_version_and_consistency_checks(catalog: Catalog) -> None:
    d = catalog.to_dict()
    d["catalog_version"] = 999
    with pytest.raises(ValueError, match="version"):
        Catalog.from_dict(d)
    with pytest.raises(KeyError):
        catalog["nope"]
    with pytest.raises(ValueError, match=r"does not fit|param"):
        catalog["lorenz"].check_against(get_system("rossler"))


# The route to chaos (spec v0.9, ADR 0033) ---------------------------------------------

# SHA-256 of each entry's JSON without its `route` object, as committed before ADR 0033
# (catalog of 2026-12-18, commit 6893ec9). Adding routes must not touch any other field.
CHAOS_FIELDS_SHA256 = {
    "lorenz": "da2f86fbdd1b640f66126b23f0b8a3a9396b08fced7f9dc821f50d7b4eea03c5",
    "rossler": "c4a42207bb2f4fbbe9ecd901808ef757ba9962c4486478f923de783070ff27a8",
    "chua": "cbdeddafd469c12b1e05940868be2f012cf86f2071db37a43cd5c6215a1e847f",
    "rikitake": "aac420be0244e417a9a9de9100c6d7d2f982a2a3829d813e2d9df2c73517e3d9",
    "duffing": "b750e383ff9353a6fddb79043c323a9b2f88993d311ecf1df831f2990ac1bbc2",
    "moorespiegel": "7799d3cf13e51bceff4cf0e034fa9831b41b4527dc893414d8a89ae31a8806bc",
    "aizawa": "da46fb3945a7cc3ec3343260758f31e5ce97e99cc13aa8727e8302f199b992a5",
    "rucklidge": "d0394a80a4110f93a56901f568f0783c074837964214738aa49c211fcde3b6d6",
    "sprottjerk": "7170bca379d54e2d41e2d99caf02a4dc523c55d1af2510da444088871424a5b7",
}
ROUTE_SYSTEMS = ("rossler", "chua", "sprottjerk")
NEW_SYSTEMS = ("hindmarshrose",)
"""Systems added after the hashes above (ADR 0038): adding them changed no old entry."""


def test_old_fields_of_every_entry_are_unchanged() -> None:
    from chaotic_sound.catalog import default_catalog_path

    raw = json.loads(default_catalog_path().read_text(encoding="utf-8"))["systems"]
    assert set(raw) == set(CHAOS_FIELDS_SHA256) | set(NEW_SYSTEMS)
    for name in CHAOS_FIELDS_SHA256:
        entry = raw[name]
        assert "boxes" not in entry, name  # the nine voices of v0.8 serve every box
        rest = {k: v for k, v in entry.items() if k != "route"}
        text = json.dumps(rest, sort_keys=True, ensure_ascii=False).encode()
        assert hashlib.sha256(text).hexdigest() == CHAOS_FIELDS_SHA256[name], name


def test_routes_exist_exactly_where_the_systems_declare_one(catalog: Catalog) -> None:
    for name, e in catalog.entries.items():
        has = get_system(name).route_interval is not None
        assert (e.route is not None) == has, name
    assert {n for n, e in catalog.entries.items() if e.route is not None} == set(ROUTE_SYSTEMS)


@pytest.mark.parametrize("name", ROUTE_SYSTEMS)
def test_route_tables_are_sane(catalog: Catalog, name: str) -> None:
    e = catalog[name]
    r = e.route
    assert r is not None
    view = e.for_range("route")
    view.check_against(get_system(name))
    start, end = get_system(name).route_interval  # type: ignore[misc]
    # Knob 0 is the start (period 1), knob 1 the end (chaos); the map is monotone.
    assert r.p_table[0] == start and r.p_table[-1] == end
    assert view.param_value(0.0) == start and view.param_value(1.0) == end
    assert view.u_default == r.u_default == 0.0
    counts = r.info["section_counts"]
    marks = r.landmarks
    # Period 1, 2 and 4 each get at least an eighth of the knob (ADR 0033).
    assert marks["first_doubling"]["u"] - 0.0 >= 0.125
    assert marks["second_doubling"]["u"] - marks["first_doubling"]["u"] >= 0.125
    assert marks["third_doubling"]["u"] - marks["second_doubling"]["u"] >= 0.125
    # Section counts on the grid: 1 before the first doubling, 2 before the second, 4 before
    # the third (one grid step of slack at each landmark), many at the end.
    for u, c in zip(r.u_grid, counts, strict=True):
        if u < marks["first_doubling"]["u"] - 0.01:
            assert c == 1, (name, u, c)
        elif marks["first_doubling"]["u"] + 0.01 < u < marks["second_doubling"]["u"] - 0.01:
            assert c == 2, (name, u, c)
        elif marks["second_doubling"]["u"] + 0.01 < u < marks["third_doubling"]["u"] - 0.01:
            assert c == 4, (name, u, c)
    assert counts[-1] > 16
    # Pitch lock needs a smooth loop time: no step above 5 % between grid points (the
    # chaotic range allows 15 %), and the route's h_max resolves its shortest loop.
    steps = np.abs(np.diff(r.period_table) / r.period_table[:-1])
    assert steps.max() <= 0.05, name
    assert r.h_max == pytest.approx(float(r.period_table.min()) / r.steps_per_period)
    for table in r.observables.values():
        assert np.all(table.std > 0) and np.all(table.peak > table.std)
    assert np.all(r.bounds_lo < r.initial_condition) and np.all(r.initial_condition < r.bounds_hi)


def test_range_view_rules(catalog: Catalog) -> None:
    e = catalog["rikitake"]  # no route: "route" plays the chaotic range (spec §4.2)
    assert e.for_range("route") is e and e.for_range("chaos") is e
    with pytest.raises(ValueError, match="range"):
        e.for_range("nope")
    ross = catalog["rossler"].for_range("route")
    assert ross.default_observable == catalog["rossler"].default_observable
    mid = 0.5 * (ross.u_grid[3] + ross.u_grid[4])
    table = ross.param_table
    assert table is not None
    assert ross.param_value(mid) == pytest.approx(0.5 * (table[3] + table[4]))


# A bursting neuron for the Chaos box (spec v0.9 §7 `boxes` and "burst", ADR 0038) --------


def test_the_neuron_is_tuned_by_its_bursts(catalog: Catalog) -> None:
    e = catalog["hindmarshrose"]
    assert e.boxes == ("chaos",) and e.route is None
    assert (e.period_method, e.period_observable, e.default_coupling) == ("burst", "x", "y")
    assert e.to_dict()["boxes"] == ["chaos"]
    # A burst lasts many spikes: P is several times the reference (spike) time scale.
    assert e.period_table.min() > 4 * e.info["reference_period"]
    # Chaos is counted per burst at the reference's P_burst (ADR 0038).
    assert e.info["chaos_threshold"] == 0.1
    assert e.info["range_selection"]["chaotic_fraction"] >= 0.6
