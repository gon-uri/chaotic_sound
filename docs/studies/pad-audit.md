# The pads, measured

Written by `npm run pad -- --all` (ADR 0053, point 11); do not edit by hand. Each place of each
pad was rendered offline and measured for 10 s. What the numbers mean and how they were
calibrated is in the header of `apps/web/scripts/audit/pad.ts`.

- The number after an axis or a switch is how different its two ends sound: 1 and more is
  clearly heard. **Chance** is the same number for two orbits of the preset at home.
- **Against home** is the quietest and the loudest place, in LU.
- **Sweep** is the clicks while a finger crosses the whole pad in 4 s, and the clicks of
  the most clicking place at rest in the same time.

5 of 60 presets break a rule.

| Preset | Left to right | Bottom to top | Switches | Chance | Home (LUFS) | Against home (LU) | Peak | Sweep clicks | Verdicts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `butterfly_sings` | low … high 11.0 | slow … fast 2.2 | raw 2.1, space 1.8 | 0.4 | −16.4 | −0.7 / 1.8 | 0.66 | 0 / 0.0 | 0 |
| `play_me` | low … high 13.9 | smooth … rough 7.5 | glide 1.7, echo 2.4 | 0.5 | −17.4 | −0.9 / 1.9 | 0.56 | 0 / 0.0 | 0 |
| `strange_attractor_choir` | low … high 11.1 | raw … pure 6.3 | near 1.3, alone 4.1 | 0.4 | −14.7 | −4.4 / 1.3 | 0.77 | 0 / 0.0 | 0 |
| `butterfly_wings` | low … high 7.8 | pure … raw 9.9 | bounce 1.9, free 1.9 | 0.5 | −16.0 | −1.8 / 2.4 | 0.79 | 0 / 0.0 | 0 |
| `double_scroll_echoes` | low … high 13.8 | dry … echoes 4.0 | pure 6.2, half 2.9 | 0.3 | −16.8 | −1.4 / 1.8 | 0.60 | 0 / 0.0 | 0 |
| `07_twins` | low … high 7.1 | calm … wild 14.2 | alone 2.0, pure 7.3 | 0.7 | −16.9 | −1.8 / 1.9 | 0.42 | 0 / 0.0 | 0 |
| `16_endless_melody` | low … high 8.7 | slow … fast 3.0 | major 1.9, space 2.9 | 0.6 | −15.7 | −3.4 / 1.2 | 0.76 | 0 / 0.0 | 0 |
| `melody_and_weather` | slow … fast 2.8 | calm … wild 2.6 | octaveDown 7.3, space 2.7 | 0.5 | −16.4 | −4.2 / 0.7 | 0.60 | 0 / 0.0 | 0 |
| `dynamo_drummer` | slow … fast 4.4 | low … high 8.4 | steady 2.7, space 2.8 | 0.8 | −18.1 | −6.4 / 1.7 | 0.49 | 0 / 0.0 | 0 |
| `clock_and_trigger` | slow … fast 3.5 | short … long 2.6 | octaveDown 2.3, space 3.1 | 0.4 | −17.6 | −6.8 / 2.6 | 0.70 | 0 / 0.0 | 0 |
| `weather_pad` | low … high 8.9 | still … restless 2.7 | space 2.2, pure 2.1 | 0.4 | −16.5 | −5.9 / 1.3 | 0.63 | 0 / 0.0 | 0 |
| `19_two_become_one` | low … high 2.1 | raw … pure 2.2 | alone 1.6 | 0.3 | −15.4 | −5.8 / 0.0 | 0.48 | 0 / 0.0 | 0 |
| `held_unison` | low … high 13.6 | apart … together 3.3 | octaveUp 7.3, long 1.7 | 0.3 | −14.7 | −1.6 / 0.0 | 0.75 | 0 / 0.0 | 0 |
| `captured_choir` | low … high 5.2 | apart … together 1.2 | pure 7.3, space 2.0 | 0.3 | −16.7 | −5.2 / 0.6 | 0.63 | 0 / 0.0 | 0 |
| `20_leader_and_choir` | apart … together 2.6 | low … high 13.5 | pure 5.0, space 1.7 | 0.7 | −15.1 | −3.1 / 6.0 | 0.78 | 0 / 0.0 | 2 |
| `21_captured` | low … high 13.3 | calm … wild 5.5 | alone 3.0, pure 7.1 | 0.2 | −16.6 | −3.6 / 1.1 | 0.40 | 0 / 0.0 | 0 |
| `22_noise_or_chaos` | slow … fast 2.6 | low … high 6.5 | major 4.6, space 2.5 | 1.4 | −15.9 | −1.6 / 0.8 | 0.79 | 0 / 0.0 | 0 |
| `23_ring_of_two` | low … high 3.8 | raw … pure 6.7 | octaveDown 2.6, calm 1.5 | 0.4 | −14.9 | −3.6 / 0.5 | 0.80 | 0 / 0.0 | 0 |
| `24_route_to_chaos` | low … high 14.9 | soft … loud 3.3 | pure 2.1 | 0.0 | −16.0 | −8.3 / 3.5 | 0.31 | 0 / 0.0 | 0 |
| `doubling_staircase` | order … chaos 8.4 | low … high 14.8 | pure 5.5, space 1.7 | 0.0 | −16.1 | −2.4 / 9.3 | 0.62 | 0 / 0.0 | 2 |
| `chord_on_the_route` | order … chaos 7.9 | low … high 14.5 | alone 5.8, space 2.9 | 0.0 | −16.0 | −3.7 / 2.9 | 0.52 | 0 / 0.0 | 0 |
| `road_on_the_keys` | order … chaos 12.3 | short … long 4.5 | octaveUp 8.4, echo 3.2 | 0.0 | −17.0 | −5.8 / 2.5 | 0.58 | 0 / 0.0 | 0 |
| `18_keyboard_voice` | low … high 14.2 | short … long 3.1 | pure 7.3, space 3.1 | 0.4 | −17.8 | −5.5 / 6.1 | 0.59 | 0 / 0.0 | 1 |
| `15_lorenz_drummer` | slow … fast 3.8 | low … high 14.1 | steady 4.5, space 4.2 | 0.8 | −19.8 | −2.4 / 2.9 | 0.50 | 0 / 0.0 | 0 |
| `17_one_orbit_three_hands` | slow … fast 2.4 | smooth … ringing 1.7 | octaveUp 6.8, echo 2.5 | 0.4 | −17.6 | −1.7 / 2.8 | 0.79 | 0 / 0.0 | 0 |
| `dynamo_reversals` | low … high 10.2 | raw … pure 6.7 | free 2.0, space 2.4 | 0.5 | −16.5 | −3.8 / 3.0 | 0.81 | 0 / 0.0 | 0 |
| `windows_of_order` | low … high 13.8 | soft … loud 2.5 | pure 8.8 | 0.4 | −13.9 | −7.1 / 2.4 | 0.44 | 0 / 0.0 | 0 |
| `tidal_drone` | still … restless 4.1 | low … high 9.7 | pure 5.7, thin 1.8 | 0.3 | −14.8 | −2.2 / 2.3 | 0.75 | 0 / 0.0 | 0 |
| `clockwork_polyrhythm` | low … high 2.7 | raw … pure 4.3 | octaveUp 3.7, space 2.9 | 0.2 | −15.3 | −1.1 / 2.2 | 0.80 | 0 / 0.0 | 0 |
| `pendulum_swing` | low … high 15.8 | still … restless 3.9 | echo 2.8, muted 1.5 | 0.3 | −16.9 | −8.2 / 4.1 | 0.79 | 0 / 0.0 | 1 |
| `01_voice_lorenz` | low … high 8.5 | calm … wild 2.2 | pure 9.7 | 0.3 | −16.6 | −1.2 / 0.3 | 0.61 | 0 / 0.0 | 0 |
| `01_voice_rossler` | low … high 15.3 | raw … pure 9.3 | wild 2.5 | 0.4 | −15.4 | −1.9 / 0.3 | 0.35 | 0 / 0.0 | 0 |
| `01_voice_chua` | low … high 14.0 | order … chaos 9.0 | pure 8.5 | 0.4 | −15.9 | −1.4 / 0.9 | 0.29 | 0 / 0.0 | 0 |
| `01_voice_rikitake` | low … high 13.6 | raw … pure 9.2 | steady 10.5 | 0.4 | −15.9 | −1.3 / 0.2 | 0.39 | 0 / 0.0 | 0 |
| `01_voice_duffing` | low … high 14.0 | calm … wild 2.1 | pure 12.1 | 0.5 | −16.9 | −1.7 / 0.7 | 0.36 | 0 / 0.0 | 0 |
| `02_owner_example` | low … high 13.1 | low … high 1.9 | pulse 3.7, pure 6.9 | 0.2 | −15.9 | −7.2 / 0.2 | 0.48 | 0 / 0.0 | 0 |
| `03_lorenz_sweep_locked` | low … high 13.8 | raw … pure 10.8 | drifting 1.7 | 0.3 | −15.7 | −1.3 / 0.1 | 0.47 | 0 / 0.0 | 0 |
| `03_lorenz_sweep_free` | low … high 14.0 | raw … pure 8.3 | steady 1.5 | 0.4 | −16.0 | −1.2 / 0.4 | 0.48 | 0 / 0.0 | 0 |
| `04_chua_square` | low … high 16.6 | raw … pure 10.3 | free 1.3 | 0.8 | −16.0 | −2.3 / 0.5 | 0.29 | 0 / 1.2 | 0 |
| `05_duffing_drive` | low … high 14.0 | soft … loud 3.1 | pure 10.3 | 0.3 | −15.8 | −8.2 / 3.3 | 0.54 | 0 / 0.0 | 0 |
| `06_chaotic_chord` | low … high 13.6 | raw … pure 7.3 | minor 2.0, few 2.6 | 0.2 | −16.0 | −3.4 / 1.0 | 0.50 | 0 / 0.4 | 0 |
| `09_pitch_glide` | calm … wild 2.2 | raw … pure 2.6 | narrow 4.7 | 0.4 | −15.8 | −0.7 / 0.8 | 0.46 | 0 / 0.0 | 0 |
| `10_control_sum` | low … high 14.2 | still … restless 11.0 | pure 3.3 | 0.7 | −15.9 | −1.3 / 1.3 | 0.30 | 0 / 0.0 | 0 |
| `11_amp_envelope` | low … high 16.2 | calm … wild 1.9 | long 1.5, pure 7.9 | 0.4 | −16.3 | −2.5 / 1.3 | 0.56 | 0 / 0.0 | 0 |
| `12_filter_sweep` | low … high 14.1 | calm … wild 7.0 | pulse 3.4, pure 5.8 | 0.3 | −15.6 | −5.0 / 1.0 | 0.84 | 0 / 0.0 | 0 |
| `13_ping_pong_echo` | low … high 13.7 | dry … echoes 5.4 | narrow 1.6, pure 7.8 | 0.4 | −16.7 | −2.0 / 2.7 | 0.70 | 0 / 0.0 | 0 |
| `14_chord_reverb` | low … high 10.9 | short … long 4.0 | pure 4.5, wild 2.1 | 0.9 | −15.6 | −1.9 / 1.1 | 0.61 | 0 / 0.0 | 0 |
| `pulsating_star` | low … high 13.3 | smooth … rough 7.7 | free 2.0, space 2.0 | 0.4 | −17.5 | −4.8 / 3.1 | 0.51 | 0 / 0.0 | 0 |
| `spindle_clock` | slow … fast 5.7 | dry … echoes 8.7 | octaveUp 8.4, uneven 3.3 | 0.1 | −15.2 | −1.0 / 2.6 | 0.65 | 0 / 0.0 | 0 |
| `rocking_rolls` | low … high 10.3 | steady … restless 5.4 | alone 8.4, space 2.4 | 0.3 | −16.3 | −7.5 / 3.1 | 0.73 | 0 / 0.0 | 0 |
| `simplest_choir` | low … high 11.0 | raw … pure 6.1 | apart 2.1, space 1.6 | 0.4 | −15.4 | −4.9 / 3.5 | 0.50 | 0 / 0.0 | 0 |
| `01_voice_moorespiegel` | low … high 13.4 | raw … pure 10.5 | wild 3.0 | 0.2 | −15.5 | −1.9 / 0.1 | 0.28 | 0 / 0.0 | 0 |
| `01_voice_aizawa` | still … restless 2.8 | low … high 10.5 | pure 9.1 | 0.1 | −15.9 | −0.8 / 0.3 | 0.45 | 1 / 0.0 | 0 |
| `01_voice_rucklidge` | low … high 14.0 | raw … pure 10.4 | calm 2.0 | 0.4 | −16.4 | −1.4 / 0.1 | 0.36 | 0 / 0.0 | 0 |
| `01_voice_sprottjerk` | low … high 8.0 | soft … loud 2.7 | pure 7.4 | 0.1 | −16.6 | −5.6 / 2.7 | 0.35 | 0 / 0.0 | 0 |
| `neuron_drummer` | low … high 5.1 | short … long 2.3 | pure 5.8, space 3.5 | 0.4 | −16.4 | −4.8 / 0.4 | 0.81 | 0 / 0.0 | 0 |
| `25_huygens_clocks` | apart … together 6.5 | order … chaos 6.6 | octaveDown 10.5, alone 3.8 | 0.0 | −15.5 | −2.1 / 1.4 | 0.31 | 0 / 0.0 | 0 |
| `26_who_gives_way` | low … high 15.8 | apart … together 2.5 | sharp 2.5, chaos 6.4 | 0.0 | −15.7 | −1.3 / 1.4 | 0.31 | 0 / 0.0 | 0 |
| `ring_of_three` | apart … together 3.2 | low … high 13.8 | wild 2.0, space 1.8 | 0.2 | −13.8 | −2.9 / 3.3 | 0.88 | 0 / 0.0 | 2 |
| `tug_of_war` | low … high 3.4 | order … chaos 8.5 | octaveDown 10.4, echo 2.5 | 0.0 | −16.6 | −1.9 / 3.1 | 0.41 | 0 / 0.0 | 0 |

## What breaks a rule

### 20_leader_and_choir

- note 7 of 11 from the bottom + pure + space: too loud (-9.1 LUFS, the limit is -11)
- note 7 of 11 from the bottom + pure + space: 6.0 LU over home

### doubling_staircase

- note 7 of 11 from the bottom + pure + space: too loud (-6.8 LUFS, the limit is -11)
- note 7 of 11 from the bottom + pure + space: 9.3 LU over home

### 18_keyboard_voice

- note 6 of 13 from the left + pure + space: 6.1 LU over home

### pendulum_swing

- note 12 of 13 from the left: 4.1 LU over home

### ring_of_three

- note 3 of 8 from the bottom: too loud (-10.5 LUFS, the limit is -11)
- note 6 of 8 from the bottom + wild + space: too loud (-10.5 LUFS, the limit is -11)
