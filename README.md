# LinkedIn Actions — delay / rate-limit tooling

Small utilities to generate and visualize per-action delay distributions and working-hours schedules used to tune LinkedIn-ish actions (invitations, messages, profile views, emails, etc.).

Why this repo

- Model per-action delays using lognormal distributions so daily limits distribute across working hours.
- Quick iteration: change `scripts/action-rate-limit-config.json` → generate timestamps → produce a plot to inspect spacing.

Prerequisites

- Node.js (v14+ recommended) — generators
- Python 3 (matplotlib, numpy) — plotting

Quick setup

- Install Node deps:
  npm install
- Install Python deps:
  pip install -r requirements.txt

Main scripts

- scripts/action-rate-limit-config.json
  - Configure `working_hours` and per-action `delay_config` (median_seconds, sigma, min/max intervals) plus `daily_limit`/`weekly_limit`.
- scripts/generate-action-rate-limits.js
  - Generates `scripts/action-rate-limits-generated.json` from the config.
  - Run: node scripts/generate-action-rate-limits.js
- scripts/plot-action-rate-limits.py
  - Creates `scripts/action-rate-limits-plot.png` (histograms + timelines).
  - Run: python scripts/plot-action-rate-limits.py
  - Open interactively: python scripts/plot-action-rate-limits.py --show

Typical workflow

1. Edit `scripts/action-rate-limit-config.json` to adjust working hours, daily limits, or sigma.
2. node scripts/generate-action-rate-limits.js
3. python scripts/plot-action-rate-limits.py --show
4. Inspect `scripts/action-rate-limits-generated.json` and `scripts/action-rate-limits-plot.png`

Outputs
Outputs

- action-rate-limits-generated.json — per-action timestamps, intervals, and simple stats
- action-rate-limits-plot.png — visualization saved next to the data file

Preview

![Action rate limits plot](output/action-rate-limits-plot.png)

Notes

- The generator tunes suggested median_seconds so mean interval ≈ working_minutes / daily_limit (see generator comments).
- Intervals in the JSON are in minutes; median_seconds is stored in seconds.
- Keep new features and schemas consistent with the repository's feature-folder style (follow `campaign` pattern) and prefer existing DB clients/helpers if present.

Contributing

- Small fixes welcome: update config, add tests, or improve plots. Open a PR.

License

- Use as needed for the project.
