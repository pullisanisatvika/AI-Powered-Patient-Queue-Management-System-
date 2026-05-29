from __future__ import annotations

import json
import os
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd


ROOT = Path(__file__).resolve().parent.parent
RESULTS_DIR = ROOT / "results"
FIGURES_DIR = ROOT / "figures"


def load_data() -> tuple[pd.DataFrame, dict]:
    metrics = pd.read_csv(RESULTS_DIR / "experiment_summary.csv")
    with open(RESULTS_DIR / "experiment_results.json", "r", encoding="utf-8") as handle:
        details = json.load(handle)
    return metrics, details


def configure_matplotlib() -> None:
    plt.style.use("seaborn-v0_8-whitegrid")
    plt.rcParams.update(
        {
            "figure.dpi": 180,
            "axes.titlesize": 12,
            "axes.labelsize": 10,
            "xtick.labelsize": 9,
            "ytick.labelsize": 9,
            "legend.fontsize": 8,
        }
    )


def save_metric_comparison(metrics: pd.DataFrame) -> None:
    label_map = {
        "fcfs": "FCFS",
        "urgency": "Urgency",
        "prototype": "Prototype",
    }
    colors = {
        "FCFS": "#4C78A8",
        "Urgency": "#F58518",
        "Prototype": "#54A24B",
    }

    plot_df = metrics.copy()
    plot_df["strategy"] = plot_df["strategy"].map(label_map)

    fig, axes = plt.subplots(1, 2, figsize=(10.5, 4.2))

    wait_cols = ["averageWaitTime", "highPriorityWaitTime"]
    wait_labels = ["Average wait", "High-priority wait"]
    x = range(len(plot_df))
    width = 0.34

    for idx, (col, label) in enumerate(zip(wait_cols, wait_labels)):
        offset = (idx - 0.5) * width
        axes[0].bar(
            [value + offset for value in x],
            plot_df[col],
            width=width,
            label=label,
            color=["#4C78A8", "#E45756"][idx],
        )

    axes[0].set_xticks(list(x), plot_df["strategy"])
    axes[0].set_ylabel("Minutes")
    axes[0].set_title("Waiting-time comparison")
    axes[0].legend(frameon=False)

    throughput = plot_df["throughput"]
    utilization = plot_df["providerUtilization"]
    axes[1].bar(
        plot_df["strategy"],
        utilization,
        color=[colors[name] for name in plot_df["strategy"]],
    )
    axes[1].plot(
        plot_df["strategy"],
        throughput * 10,
        marker="o",
        linewidth=2,
        color="#7A5195",
        label="Throughput (x10)",
    )
    axes[1].set_ylabel("Provider utilization (%)")
    axes[1].set_title("Resource use and throughput")
    axes[1].legend(frameon=False)

    fig.suptitle("Prototype queue-management experiment", y=1.02)
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "queue_experiment_metric_comparison.png", bbox_inches="tight")
    plt.close(fig)


def save_prototype_rank_figure(details: dict) -> None:
    prototype = next(
        item for item in details["baseline"]["rankedOrders"] if item["strategy"] == "prototype"
    )
    ranked = prototype["rankedPatients"]
    df = pd.DataFrame(ranked)
    df["rank"] = range(1, len(df) + 1)
    if "assignedProvider" not in df.columns:
        df["assignedProvider"] = "Unassigned"
    df["assignedProvider"] = df["assignedProvider"].fillna("").replace("", "Unassigned")
    df["label"] = df["name"] + " (" + df["assignedProvider"] + ")"

    fig, ax = plt.subplots(figsize=(8.6, 4.8))
    scatter = ax.scatter(
        df["rank"],
        df["priorityScore"],
        s=df["expectedConsultationDuration"] * 10,
        c=df["urgencyScore"],
        cmap="YlOrRd",
        edgecolor="black",
        linewidth=0.6,
    )

    for _, row in df.iterrows():
        ax.annotate(
            row["name"],
            (row["rank"], row["priorityScore"]),
            textcoords="offset points",
            xytext=(0, 7),
            ha="center",
            fontsize=8,
        )

    cbar = fig.colorbar(scatter, ax=ax)
    cbar.set_label("Urgency score")
    ax.set_xlabel("Recommended queue rank")
    ax.set_ylabel("Priority score")
    ax.set_title("Prototype-ranked queue with urgency and service-time weighting")
    ax.grid(True, alpha=0.3)
    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "prototype_ranked_queue.png", bbox_inches="tight")
    plt.close(fig)


def save_load_comparison_figure(details: dict) -> None:
    df = pd.DataFrame(details["loadComparison"])
    label_map = {"fcfs": "FCFS", "urgency": "Urgency", "prototype": "Prototype"}
    df["strategy"] = df["strategy"].map(label_map)

    fig, axes = plt.subplots(1, 2, figsize=(10.5, 4.2))

    for strategy, group in df.groupby("strategy"):
        axes[0].plot(
            group["patientCount"],
            group["averageWaitTime"],
            marker="o",
            linewidth=2,
            label=strategy,
        )
        axes[1].plot(
            group["patientCount"],
            group["highPriorityWaitTime"],
            marker="o",
            linewidth=2,
            label=strategy,
        )

    axes[0].set_title("Average wait under increasing queue load")
    axes[0].set_xlabel("Patients in queue scenario")
    axes[0].set_ylabel("Average waiting time (min)")
    axes[1].set_title("High-priority wait under increasing queue load")
    axes[1].set_xlabel("Patients in queue scenario")
    axes[1].set_ylabel("High-priority waiting time (min)")
    axes[1].legend(frameon=False)

    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "load_comparison.png", bbox_inches="tight")
    plt.close(fig)


def save_provider_comparison_figure(details: dict) -> None:
    df = pd.DataFrame(details["providerComparison"])
    label_map = {"fcfs": "FCFS", "urgency": "Urgency", "prototype": "Prototype"}
    df["strategy"] = df["strategy"].map(label_map)

    fig, axes = plt.subplots(1, 2, figsize=(10.5, 4.2))

    for strategy, group in df.groupby("strategy"):
        axes[0].plot(
            group["providerCount"],
            group["averageWaitTime"],
            marker="o",
            linewidth=2,
            label=strategy,
        )
        axes[1].plot(
            group["providerCount"],
            group["providerUtilization"],
            marker="o",
            linewidth=2,
            label=strategy,
        )

    axes[0].set_title("Average wait by available provider count")
    axes[0].set_xlabel("Available providers")
    axes[0].set_ylabel("Average waiting time (min)")
    axes[1].set_title("Provider utilization by available provider count")
    axes[1].set_xlabel("Available providers")
    axes[1].set_ylabel("Provider utilization (%)")
    axes[1].legend(frameon=False)

    fig.tight_layout()
    fig.savefig(FIGURES_DIR / "provider_comparison.png", bbox_inches="tight")
    plt.close(fig)


def save_result_table(details: dict) -> None:
    rows = []
    for item in details["baseline"]["rankedOrders"]:
        if item["strategy"] != "prototype":
            continue
        for index, patient in enumerate(item["rankedPatients"], start=1):
            rows.append(
                {
                    "rank": index,
                    "patient": patient["name"],
                    "urgencyScore": patient["urgencyScore"],
                    "predictedWaitTime": patient["predictedWaitTime"],
                    "priorityScore": round(patient["priorityScore"], 2),
                    "assignedProvider": patient.get("assignedProvider") or "Unassigned",
                }
            )

    pd.DataFrame(rows).to_csv(RESULTS_DIR / "prototype_ranked_queue.csv", index=False)


def main() -> None:
    os.environ.setdefault("MPLCONFIGDIR", str(RESULTS_DIR / ".mplconfig"))
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)
    (RESULTS_DIR / ".mplconfig").mkdir(parents=True, exist_ok=True)

    configure_matplotlib()
    metrics, details = load_data()
    numeric_cols = ["averageWaitTime", "highPriorityWaitTime", "throughput", "providerUtilization"]
    metrics[numeric_cols] = metrics[numeric_cols].apply(pd.to_numeric)

    save_metric_comparison(metrics)
    save_prototype_rank_figure(details)
    save_load_comparison_figure(details)
    save_provider_comparison_figure(details)
    save_result_table(details)


if __name__ == "__main__":
    main()
