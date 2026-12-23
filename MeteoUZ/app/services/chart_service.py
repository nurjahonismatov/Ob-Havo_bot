import io
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


def _finalize_png(fig: plt.Figure) -> bytes:
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=140, bbox_inches="tight", facecolor="#FFFFFF")
    plt.close(fig)
    buf.seek(0)
    return buf.read()


def render_hourly_temp_chart(place: str, times: list[str], temps: list[float]) -> bytes:
    fig, ax = plt.subplots(figsize=(8.2, 3.6))
    labels = [t[11:16] for t in times[:24]]
    vals = temps[:24]
    x = list(range(len(labels)))

    ax.plot(x, vals, color="#0284C7", linewidth=2.4, marker="o", markersize=3.5)
    ax.fill_between(x, vals, min(vals) - 2, color="#E0F2FE", alpha=0.6)
    ax.set_title(f"{place} — 24h Harorat (°C)", fontsize=12, fontweight="bold", color="#0F172A", pad=12)
    ax.set_xticks(x[::3])
    ax.set_xticklabels([labels[i] for i in x[::3]], fontsize=8.5, color="#475569")
    ax.grid(axis="y", linestyle="--", linewidth=0.6, color="#CBD5E1", alpha=0.7)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["left"].set_color("#CBD5E1")
    ax.spines["bottom"].set_color("#CBD5E1")
    return _finalize_png(fig)


def render_daily_temp_chart(place: str, dates: list[str], highs: list[float], lows: list[float]) -> bytes:
    fig, ax = plt.subplots(figsize=(8.4, 3.8))
    labels = [d[5:] for d in dates[:14]]
    x = list(range(len(labels)))

    ax.plot(x, highs[:14], color="#0284C7", linewidth=2.3, marker="o", label="Max °C")
    ax.plot(x, lows[:14], color="#64748B", linewidth=2.0, linestyle="--", marker="o", markersize=3, label="Min °C")
    ax.fill_between(x, lows[:14], highs[:14], color="#E0F2FE", alpha=0.55)
    ax.set_title(f"{place} — 14 kunlik harorat prognozi", fontsize=12, fontweight="bold", color="#0F172A", pad=12)
    ax.set_xticks(x[::2])
    ax.set_xticklabels([labels[i] for i in x[::2]], fontsize=8.5, color="#475569")
    ax.legend(frameon=False, loc="upper right")
    ax.grid(axis="y", linestyle="--", linewidth=0.6, color="#CBD5E1", alpha=0.7)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    return _finalize_png(fig)


def render_precipitation_chart(place: str, times: list[str], probs: list[float], mm_vals: list[float]) -> bytes:
    fig, ax1 = plt.subplots(figsize=(8.2, 3.6))
    labels = [t[11:16] for t in times[:24]]
    x = list(range(len(labels)))

    ax1.bar(x, mm_vals[:24], color="#0284C7", alpha=0.75, label="Yog‘in (mm)")
    ax1.set_ylabel("mm", color="#0284C7", fontsize=9)
    ax2 = ax1.twinx()
    ax2.plot(x, probs[:24], color="#0F172A", linewidth=1.8, linestyle="-", label="Ehtimol (%)")
    ax2.set_ylabel("%", color="#0F172A", fontsize=9)
    ax2.set_ylim(0, 105)
    ax1.set_title(f"{place} — 24h Yog‘ingarchilik", fontsize=12, fontweight="bold", color="#0F172A", pad=12)
    ax1.set_xticks(x[::3])
    ax1.set_xticklabels([labels[i] for i in x[::3]], fontsize=8.5, color="#475569")
    ax1.spines["top"].set_visible(False)
    ax2.spines["top"].set_visible(False)
    return _finalize_png(fig)


def render_wind_chart(place: str, times: list[str], speeds: list[float], gusts: list[float]) -> bytes:
    fig, ax = plt.subplots(figsize=(8.2, 3.5))
    labels = [t[11:16] for t in times[:24]]
    x = list(range(len(labels)))

    ax.plot(x, speeds[:24], color="#0284C7", linewidth=2.2, label="Tezlik (km/s)")
    ax.plot(x, gusts[:24], color="#94A3B8", linewidth=1.6, linestyle="--", label="Zarbalar (gust)")
    ax.set_title(f"{place} — Shamol tezligi", fontsize=12, fontweight="bold", color="#0F172A", pad=12)
    ax.set_xticks(x[::3])
    ax.set_xticklabels([labels[i] for i in x[::3]], fontsize=8.5, color="#475569")
    ax.legend(frameon=False)
    ax.grid(axis="y", linestyle="--", linewidth=0.6, color="#CBD5E1", alpha=0.7)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    return _finalize_png(fig)
