"""
Load action-rate-limits-generated.json and plot per-action histograms + timelines.
"""
import argparse
import json
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np

DATA_PATH = "output/action-rate-limits-generated.json"
OUT_PATH = "output/action-rate-limits-plot.png"

def main():
    parser = argparse.ArgumentParser(description="Plot action rate-limit generated data")
    parser.add_argument("--show", action="store_true", help="Open interactive plot window")
    args = parser.parse_args()

    with open(DATA_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    actions = data.get("actions", {})
    if not actions:
        print("No actions in data")
        return

    wh = data.get("working_hours", {})
    start_hour = wh.get("start_hour", 9)
    end_hour = wh.get("end_hour", 17)
    work_start_min = start_hour * 60
    work_end_min = end_hour * 60
    work_duration_min = work_end_min - work_start_min

    action_list = list(actions.keys())
    n = len(action_list)
    # 2 rows: row0 = histogram of intervals, row1 = timeline over working hours
    fig, axes = plt.subplots(2, n, figsize=(4 * n, 8))
    if n == 1:
        axes = axes.reshape(-1, 1)

    for col, action_type in enumerate(action_list):
        act = actions[action_type]
        intervals = np.array(act["intervalsMinutes"])
        timestamps = act.get("timestamps", [])
        delay_config = act.get("delay_config", {})
        target_mean = act.get("target_mean_interval_minutes")

        # Histogram of intervals
        ax1 = axes[0, col]
        if len(intervals) > 0:
            ax1.hist(
                intervals,
                bins=min(30, max(10, len(intervals) // 3)),
                color="steelblue",
                edgecolor="white",
                alpha=0.85,
                density=True,
            )
            ax1.axvline(
                intervals.mean(),
                color="coral",
                linestyle="--",
                linewidth=1.5,
                label=f"mean={intervals.mean():.2f}m",
            )
            if target_mean is not None:
                ax1.axvline(target_mean, color="green", linestyle=":", linewidth=1.5, label=f"target={target_mean}m")
        ax1.set_xlabel("Interval (min)")
        ax1.set_ylabel("Density")
        title = f"{action_type}\nmedian={delay_config.get('median_seconds', 0)/60:.1f}m σ={delay_config.get('sigma')}"
        if target_mean is not None:
            title += f" (target mean {target_mean}m for limit)"
        ax1.set_title(title)
        ax1.legend(fontsize=8)
        ax1.grid(True, alpha=0.3)

        # Timeline: events across working hours only (e.g. 9h–17h)
        ax2 = axes[1, col]
        if timestamps:
            minutes = np.array([t["minutesFromMidnight"] for t in timestamps])
            # map [work_start_min, work_end_min] -> [0, 1]
            x = (minutes - work_start_min) / work_duration_min
            x = np.clip(x, 0, 1)
            ax2.scatter(x, np.ones_like(x) * 0.5, alpha=0.6, s=15, c="steelblue")
        ax2.set_xlim(0, 1)
        ax2.set_ylim(0, 1)
        ticks = np.linspace(0, 1, end_hour - start_hour + 1)
        ax2.set_xticks(ticks)
        ax2.set_xticklabels([f"{start_hour + i}h" for i in range(end_hour - start_hour + 1)])
        ax2.set_xlabel("Working hours")
        ax2.set_yticks([])
        ax2.set_title(f"n={len(timestamps)} / {act.get('daily_limit', '?')} (limit)")
        ax2.grid(True, alpha=0.3, axis="x")

    plt.tight_layout()
    out_path = OUT_PATH
    plt.savefig(out_path, dpi=150)
    print(f"Plot saved -> {out_path}")

    if args.show:
        plt.show()


if __name__ == "__main__":
    main()
