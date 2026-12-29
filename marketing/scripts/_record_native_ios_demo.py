#!/usr/bin/env python3
"""
Native 60fps iOS Simulator Demo Recorder for Mishkaah Reels.

Drives the real native Flutter iOS app (`org.mishkaah.app`) on iPhone 18 Pro
via Maestro CLI, captures hardware H.264 framebuffer video directly with
`xcrun simctl io <udid> recordVideo`, trims Maestro's startup delay precisely
using monotonic step timestamps, encodes CFR 60fps H.264 (yuv420p/bt709/tv),
and writes synchronized `cue_points.json` for `generate_live_reel.mjs`.

Usage:
  /opt/homebrew/opt/python@3.14/bin/python3.14 _record_native_ios_demo.py \
    --scenario live-search-mastery --lang ar --out-dir /path/to/rec_dir --fps 60
"""

from __future__ import annotations

import argparse
import json
import os
import signal
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
from typing import Any

DEFAULT_UDID = "8BF16846-8629-4B99-8966-75E2A881F630"
DEFAULT_BUNDLE_ID = "org.mishkaah.app"
DEFAULT_MAESTRO = "/opt/homebrew/bin/maestro"
DEFAULT_FFMPEG = "/opt/homebrew/bin/ffmpeg"
DEFAULT_FFPROBE = "/opt/homebrew/bin/ffprobe"


def pause_yaml(ms: int) -> str:
    return (
        f"- extendedWaitUntil:\n"
        f"    visible: \"__mishkaah_pause_noop__\"\n"
        f"    timeout: {int(ms)}\n"
        f"    optional: true\n"
    )


def tap_yaml(x_pct: float, y_pct: float, wait_anim: bool = True) -> str:
    s = f'- tapOn:\n    point: "{x_pct:g}%,{y_pct:g}%"\n'
    if wait_anim:
        s += "- waitForAnimationToEnd\n"
    return s


def swipe_yaml(x1: float, y1: float, x2: float, y2: float, duration_ms: int = 380, wait_anim: bool = True) -> str:
    s = (
        f"- swipe:\n"
        f"    start: \"{x1:g}%,{y1:g}%\"\n"
        f"    end: \"{x2:g}%,{y2:g}%\"\n"
        f"    duration: {int(duration_ms)}\n"
    )
    if wait_anim:
        s += "- waitForAnimationToEnd\n"
    return s


def input_yaml(text: str, wait_anim: bool = True) -> str:
    esc = text.replace("\\", "\\\\").replace('"', '\\"')
    s = f'- inputText: "{esc}"\n'
    if wait_anim:
        s += "- waitForAnimationToEnd\n"
    return s


def run_cmd(cmd: list[str], check: bool = True, capture: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, check=check, capture_output=capture, text=True)


def set_clean_status_bar(udid: str) -> None:
    run_cmd([
        "xcrun", "simctl", "status_bar", udid, "override",
        "--time", "9:41",
        "--batteryState", "charged",
        "--batteryLevel", "100",
        "--wifiBars", "3",
        "--cellularMode", "active",
        "--cellularBars", "4",
    ], check=False)


def relaunch_app(udid: str, bundle_id: str, wait_s: float = 2.8) -> None:
    run_cmd(["xcrun", "simctl", "terminate", udid, bundle_id], check=False)
    time.sleep(0.45)
    run_cmd(["xcrun", "simctl", "launch", udid, bundle_id], check=True)
    time.sleep(wait_s)


def run_maestro_flow(udid: str, yaml_body: str, timeout_s: int = 120) -> None:
    """Off-camera setup Maestro flow (theme, locale, pre-warm)."""
    with tempfile.NamedTemporaryFile("w", suffix=".yaml", delete=False, encoding="utf-8") as tf:
        tf.write(f"appId: {DEFAULT_BUNDLE_ID}\n---\n{yaml_body}")
        yp = tf.name
    try:
        res = run_cmd([DEFAULT_MAESTRO, "--device", udid, "test", "--no-ansi", yp], check=False)
        if res.returncode != 0:
            print(f"[warn] setup maestro exited {res.returncode}: {res.stdout[-500:]} {res.stderr[-500:]}", flush=True)
    finally:
        if os.path.exists(yp):
            os.unlink(yp)


SIM_LANG_STATE_FILE = Path("/tmp/mishkaah_sim_lang.txt")


def get_current_sim_lang() -> str:
    try:
        v = SIM_LANG_STATE_FILE.read_text(encoding="utf-8").strip().lower()
        if v in ("ar", "en"):
            return v
    except Exception:
        pass
    return "ar"


def set_current_sim_lang(lang: str) -> None:
    try:
        SIM_LANG_STATE_FILE.write_text(lang, encoding="utf-8")
    except Exception:
        pass


def set_app_appearance(udid: str, theme: str = "light", target_lang: str = "ar") -> None:
    """Off-camera helper: relaunch app, open Settings, apply light/dark theme cleanly.
    Note: Preview 4 app chrome is RTL Arabic regardless of appLocaleCode, so we always
    use RTL coordinates and leave appLocaleCode set to Arabic for visual consistency.
    """
    relaunch_app(udid, DEFAULT_BUNDLE_ID, wait_s=2.6)
    body = tap_yaml(11, 12) + pause_yaml(350)
    theme_x = {"auto": 81, "light": 50, "dark": 20}[theme]
    body += tap_yaml(theme_x, 33) + pause_yaml(400)
    body += tap_yaml(93, 10) + pause_yaml(450)
    run_maestro_flow(udid, body)


def build_scenario_spec(scenario: str, lang: str) -> dict[str, Any]:
    """
    Returns scenario definition:
      - initial_theme: "light" | "dark"
      - setup_yaml: optional off-camera setup steps executed right before recording
      - actions: list of {"yaml": str, "cue": (step, title, pill) | None, "theme": str | None}
    Every step coordinate is calibrated for iPhone 18 Pro (402x874 pt, 1206x2622 px).
    """
    is_ar = lang == "ar"

    if scenario == "live-search-mastery":
        if is_ar:
            return {
                "initial_theme": "light",
                "setup_yaml": (
                    tap_yaml(39, 93)  # Navigate to Search tab off-camera so reel opens right in Search
                    + pause_yaml(500)
                ),
                "actions": [
                    {
                        "cue": ("١ / ٤", "البحث المباشر عن السورة", "انتقال فوري إلى سورة الكهف"),
                        "yaml": (
                            pause_yaml(600)
                            + tap_yaml(58, 16)       # Focus search input
                            + input_yaml("الكهف")
                            + pause_yaml(2000)
                        ),
                    },
                    {
                        "cue": ("٢ / ٤", "تصفية النتائج حسب المصدر", "القرآن · الحديث · المتون · التفسير"),
                        "yaml": (
                            tap_yaml(70, 33)         # Filter: القرآن
                            + pause_yaml(700)
                            + tap_yaml(51, 33)       # Filter: الحديث
                            + pause_yaml(700)
                            + tap_yaml(33, 33)       # Filter: المتون
                            + pause_yaml(600)
                            + tap_yaml(88, 33)       # Back to: الكل
                            + pause_yaml(400)
                        ),
                    },
                    {
                        "cue": ("٣ / ٤", "البحث اللفظي والموضوعي", "نتائج محلية دون اتصال بالإنترنت"),
                        "yaml": (
                            tap_yaml(33, 16)         # Clear search (X icon inside input)
                            + pause_yaml(450)
                            + tap_yaml(58, 16)       # Re-focus search input
                            + input_yaml("الرحمة")
                            + pause_yaml(1900)
                            + swipe_yaml(50, 74, 50, 36, 360)
                            + pause_yaml(1400)
                        ),
                    },
                    {
                        "cue": ("٤ / ٤", "الانتقال المباشر إلى الآية", "آية الكرسي في المصحف الشريف"),
                        "yaml": (
                            tap_yaml(33, 16)         # Clear search
                            + pause_yaml(450)
                            + tap_yaml(83, 42)       # Quick chip: آية الكرسي
                            + pause_yaml(1700)
                            + tap_yaml(30, 66)       # Tap "فتح في المصحف" on hero jump card
                            + pause_yaml(2600)
                        ),
                    },
                ],
            }
        else:
            return {
                "initial_theme": "light",
                "setup_yaml": tap_yaml(39, 93) + pause_yaml(500),  # Search tab (RTL app chrome)
                "actions": [
                    {
                        "cue": ("1 / 4", "Search by theme", "Cross-language conceptual results"),
                        "yaml": (
                            pause_yaml(500)
                            + tap_yaml(58, 16)       # Focus search input
                            + input_yaml("Mercy")
                            + pause_yaml(1500)
                            + swipe_yaml(50, 74, 50, 38, 360)
                            + pause_yaml(900)
                            + swipe_yaml(50, 38, 50, 74, 340)
                            + pause_yaml(450)
                        ),
                    },
                    {
                        "cue": ("2 / 4", "Direct Surah lookup", "Instant local index · Works offline"),
                        "yaml": (
                            tap_yaml(33, 16)         # Clear search X
                            + pause_yaml(400)
                            + tap_yaml(58, 16)
                            + input_yaml("Cave")
                            + pause_yaml(1600)
                        ),
                    },
                    {
                        "cue": ("3 / 4", "Filtered across sources", "Quran · Hadith · Classical Texts"),
                        "yaml": (
                            tap_yaml(70, 33)         # Filter: Quran
                            + pause_yaml(650)
                            + tap_yaml(51, 33)       # Filter: Hadith
                            + pause_yaml(650)
                            + tap_yaml(88, 33)       # Back to: All
                            + pause_yaml(450)
                        ),
                    },
                    {
                        "cue": ("4 / 4", "Open directly in the Mushaf", "One step from search to verse"),
                        "yaml": (
                            tap_yaml(30, 66)         # Open Surah Al-Kahf in Mushaf
                            + pause_yaml(2200)
                        ),
                    },
                ],
            }

    if scenario == "live-mushaf-customization":
        if is_ar:
            return {
                "initial_theme": "light",
                "setup_yaml": (
                    tap_yaml(75, 48)   # Open Mushaf via "متابعة القراءة"
                    + pause_yaml(900)
                ),
                "actions": [
                    {
                        "cue": ("١ / ٤", "المصحف برواية حفص", "خطّ واضح وضبط عثماني كامل"),
                        "yaml": (
                            pause_yaml(1100)
                            + swipe_yaml(18, 52, 82, 52, 340)  # Smooth page turn!
                            + pause_yaml(1300)
                        ),
                    },
                    {
                        "cue": ("٢ / ٤", "دراسة الآية والكلمة", "التفسير والتحليل الصرفي في موضعٍ واحد"),
                        "yaml": (
                            "- longPressOn:\n    point: \"50%,36%\"\n- waitForAnimationToEnd\n"
                            + pause_yaml(1200)
                            + tap_yaml(84, 11)       # Tap highlighted word -> WordLensSheet (FIXED!)
                            + pause_yaml(1600)
                            + swipe_yaml(50, 68, 50, 42, 300)  # Scroll slightly inside WordLensSheet to show Tafsir span
                            + pause_yaml(1200)
                        ),
                    },
                    {
                        "cue": ("٣ / ٤", "الوضع الداكن للقراءة الهادئة", "مظهر داكن متوازن للعين"),
                        "theme": "dark",
                        "yaml": (
                            tap_yaml(50, 22)         # Tap scrim above WordLensSheet to dismiss both
                            + pause_yaml(500)
                            + tap_yaml(50, 22)       # Ensure AyahStudySheet dismissed
                            + pause_yaml(500)
                            + tap_yaml(50, 50)       # Reveal Mushaf toolbar
                            + pause_yaml(450)
                            + tap_yaml(88, 10)       # Close Mushaf to Home
                            + pause_yaml(450)
                            + tap_yaml(11, 12)       # Open Settings
                            + pause_yaml(500)
                            + tap_yaml(20, 33)       # Toggle Dark mode ("داكن")
                            + pause_yaml(900)
                            + tap_yaml(93, 10)       # Return Home (dark)
                            + pause_yaml(500)
                        ),
                    },
                    {
                        "cue": ("٤ / ٤", "المصحف في الوضع الداكن", "صفاء الخطّ وتباين مريح للقراءة"),
                        "yaml": (
                            tap_yaml(75, 48)         # Re-open Mushaf in Dark mode!
                            + pause_yaml(2400)
                        ),
                    },
                ],
            }
        else:
            return {
                "initial_theme": "light",
                "setup_yaml": tap_yaml(75, 48) + pause_yaml(900),  # Continue reading (RTL chrome)
                "actions": [
                    {
                        "cue": ("1 / 4", "Uthmani Mushaf page", "Crisp script and clear verse numbering"),
                        "yaml": (
                            pause_yaml(900)
                            + swipe_yaml(18, 52, 82, 52, 340)
                            + pause_yaml(1000)
                        ),
                    },
                    {
                        "cue": ("2 / 4", "Verse & word study", "Tafsir, morphology & root in one view"),
                        "yaml": (
                            "- longPressOn:\n    point: \"50%,36%\"\n- waitForAnimationToEnd\n"
                            + pause_yaml(1200)
                            + tap_yaml(84, 11)       # Tap highlighted word -> WordLensSheet (FIXED!)
                            + pause_yaml(1600)
                            + swipe_yaml(50, 68, 50, 42, 300)
                            + pause_yaml(1200)
                        ),
                    },
                    {
                        "cue": ("3 / 4", "Dark appearance", "Balanced contrast for quiet reading"),
                        "theme": "dark",
                        "yaml": (
                            tap_yaml(50, 22)
                            + pause_yaml(500)
                            + tap_yaml(50, 22)
                            + pause_yaml(500)
                            + tap_yaml(50, 50)
                            + pause_yaml(450)
                            + tap_yaml(88, 10)
                            + pause_yaml(450)
                            + tap_yaml(11, 12)
                            + pause_yaml(500)
                            + tap_yaml(20, 33)
                            + pause_yaml(900)
                            + tap_yaml(93, 10)
                            + pause_yaml(500)
                        ),
                    },
                    {
                        "cue": ("4 / 4", "Mushaf in dark mode", "Clean contrast and legible Uthmani script"),
                        "yaml": (
                            tap_yaml(75, 48)
                            + pause_yaml(2400)
                        ),
                    },
                ],
            }

    if scenario == "live-khatma-hifz-contexts":
        return {
            "initial_theme": "light",
            "setup_yaml": pause_yaml(300),
            "actions": [
                {
                    "cue": ("١ / ٤", "متابعة الختمة اليومية", "تقدّم واضح عبر الأجزاء الثلاثين"),
                    "yaml": (
                        pause_yaml(900)
                        + tap_yaml(26, 48)         # Open "الختمات والحفظ" from Home
                        + pause_yaml(2000)
                        + swipe_yaml(50, 72, 50, 45, 360)  # Scroll down to show 30-Juz grid clearly
                        + pause_yaml(1300)
                        + swipe_yaml(50, 45, 50, 72, 340)
                        + pause_yaml(650)
                    ),
                },
                {
                    "cue": ("٢ / ٤", "ضبط الورد اليومي", "مرونة في المدة والمقدار اليومي"),
                    "yaml": (
                        tap_yaml(28, 49)           # Open "يوم مزدحم؟" flexible pacing sheet
                        + pause_yaml(2100)
                        + tap_yaml(50, 14)         # Dismiss sheet
                        + pause_yaml(600)
                        + tap_yaml(14, 10)         # Open "+ ختمة جديدة" setup sheet
                        + pause_yaml(2000)
                        + tap_yaml(50, 14)         # Dismiss sheet
                        + pause_yaml(600)
                    ),
                },
                {
                    "cue": ("٣ / ٤", "الانتقال إلى مسار الحفظ", "متابعة مستقلّة لكل ختمةٍ ولكل حفظ"),
                    "yaml": (
                        tap_yaml(28, 18)           # Switch to "الحفظ" tab
                        + pause_yaml(2100)
                    ),
                },
                {
                    "cue": ("٤ / ٤", "خريطة الحفظ والمراجعة", "عرض الأجزاء الثلاثين في موضعٍ واحد"),
                    "yaml": (
                        swipe_yaml(50, 74, 50, 40, 380)  # Scroll Hifz map smoothly
                        + pause_yaml(2200)
                        + swipe_yaml(50, 40, 50, 74, 340)
                        + pause_yaml(1500)
                    ),
                },
            ],
        }

    if scenario == "live-hadith-library-isnad":
        return {
            "initial_theme": "light",
            "setup_yaml": tap_yaml(61, 93) + pause_yaml(600),  # Start on Library tab
            "actions": [
                {
                    "cue": ("١ / ٤", "المكتبة الشرعية الشاملة", "المصاحف · التفاسير · الحديث · المتون"),
                    "yaml": (
                        pause_yaml(900)
                        + swipe_yaml(16, 16, 82, 16, 360)  # Scroll horizontal category chips RTL
                        + pause_yaml(700)
                        + swipe_yaml(50, 76, 50, 32, 420)  # Reveal Tafsir & الأربعون النووية shelf
                        + pause_yaml(1400)
                    ),
                },
                {
                    "cue": ("٢ / ٤", "الأحاديث برواياتها وأسانيدها", "الأربعون النووية · تخريج موثّق"),
                    "yaml": (
                        tap_yaml(50, 84)           # Tap الأربعون النووية directly from Library!
                        + pause_yaml(2100)
                    ),
                },
                {
                    "cue": ("٣ / ٤", "الروايات المتوازية للحديث", "تصفّح المتون والروايات دون تشتّت"),
                    "yaml": (
                        swipe_yaml(50, 76, 50, 30, 420)  # Scroll through Hadith & linked narrations
                        + pause_yaml(1700)
                        + swipe_yaml(50, 30, 50, 76, 360)
                        + pause_yaml(600)
                    ),
                },
                {
                    "cue": ("٤ / ٤", "تصفّح الكتب والأقسام", "فهرسة هادئة لكتب التراث"),
                    "yaml": (
                        tap_yaml(93, 10)           # Back to Library shelves cleanly
                        + pause_yaml(600)
                        + swipe_yaml(50, 74, 50, 32, 420)
                        + pause_yaml(1900)
                    ),
                },
            ],
        }

    if scenario == "live-adhkar-daily-ritual":
        return {
            "initial_theme": "light",
            "setup_yaml": (
                swipe_yaml(50, 75, 50, 25, 300)  # Scroll Home to expose Adhkar card
                + pause_yaml(450)
                + tap_yaml(26, 49)               # Open Adhkar ("٢١ باباً من حصن المسلم")
                + pause_yaml(850)
            ),
            "actions": [
                {
                    "cue": ("١ / ٤", "حصن المسلم والأذكار اليومية", "آية الكرسي والأذكار بخطّ المصحف"),
                    "yaml": (
                        pause_yaml(1800)
                    ),
                },
                {
                    "cue": ("٢ / ٤", "التخريج والفضل المأثور", "توثيق الحديث من مصادره المعتمدة"),
                    "yaml": (
                        tap_yaml(13, 30)           # Exact info icon (i) on Ayat al-Kursi card
                        + pause_yaml(2100)
                        + swipe_yaml(50, 52, 50, 94, 320)  # Dismiss virtue sheet cleanly
                        + pause_yaml(500)
                    ),
                },
                {
                    "cue": ("٣ / ٤", "٢١ باباً من أبواب الأذكار", "الصباح · المساء · النوم · الصلاة · المسجد"),
                    "yaml": (
                        tap_yaml(50, 15)           # Switch category chip (Evening / المساء)
                        + pause_yaml(1100)
                        + swipe_yaml(20, 15, 84, 15, 360)  # Glide across category chips
                        + pause_yaml(1100)
                        + swipe_yaml(20, 15, 84, 15, 360)
                        + pause_yaml(1100)
                        + swipe_yaml(84, 15, 16, 15, 340)  # Return to Morning / first categories
                        + pause_yaml(600)
                    ),
                },
                {
                    "cue": ("٤ / ٤", "عدّاد التكرار والانتقال السلس", "متابعة واضحة لكل ذكرٍ وعدد"),
                    "yaml": (
                        tap_yaml(50, 56)           # Tap counter / card to advance
                        + pause_yaml(950)
                        + tap_yaml(50, 56)
                        + pause_yaml(950)
                        + tap_yaml(50, 56)
                        + pause_yaml(1800)
                    ),
                },
            ],
        }

    raise ValueError(f"Unknown scenario: {scenario}")


def probe_video_info(ffprobe_bin: str, video_path: Path) -> dict[str, Any]:
    res = run_cmd([
        ffprobe_bin, "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,r_frame_rate,avg_frame_rate,duration,nb_frames",
        "-of", "json", str(video_path),
    ])
    data = json.loads(res.stdout)
    st = data["streams"][0]
    return {
        "width": int(st["width"]),
        "height": int(st["height"]),
        "duration": float(st.get("duration") or 0.0),
        "r_frame_rate": st.get("r_frame_rate"),
        "avg_frame_rate": st.get("avg_frame_rate"),
        "nb_frames": int(st.get("nb_frames") or 0),
    }


def record_scenario(
    *,
    scenario: str,
    lang: str,
    out_dir: Path,
    udid: str,
    fps: int,
    ffmpeg_bin: str,
    ffprobe_bin: str,
) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    raw_mp4 = out_dir / "raw_simctl.mp4"
    final_mp4 = out_dir / "app_recording.mp4"
    cues_json = out_dir / "cue_points.json"

    spec = build_scenario_spec(scenario, lang)
    initial_theme = spec["initial_theme"]

    print(f"[native-ios] Setting clean Apple status bar on {udid} ...", flush=True)
    set_clean_status_bar(udid)

    print(f"[native-ios] Preparing fresh org.mishkaah.app (theme={initial_theme}, lang={lang}) ...", flush=True)
    # Keep app clean in light mode + exact target language before each scenario.
    set_app_appearance(udid, theme=initial_theme, target_lang=lang)
    if spec["setup_yaml"].strip():
        run_maestro_flow(udid, spec["setup_yaml"])

    # Build single continuous Maestro YAML with visible step markers via pause/noop comments
    # We detect exact action start/end timestamps using step count from Maestro stdout!
    action_yamls = []
    marker_lines: list[dict[str, Any]] = []
    for idx, act in enumerate(spec["actions"]):
        # Insert a distinct dummy wait marker? Better: measure exact step count!
        step_text = act["yaml"].strip()
        # Count only real completed Maestro steps (extendedWaitUntil optional noops print WARNED, not COMPLETED)
        n_steps = sum(
            1 for ln in step_text.splitlines()
            if ln.startswith("- ") and not ln.startswith("- extendedWaitUntil:")
        )
        marker_lines.append({
            "idx": idx,
            "cue": act.get("cue"),
            "theme": act.get("theme"),
            "n_steps": n_steps,
        })
        action_yamls.append(step_text)

    full_yaml = f"appId: {DEFAULT_BUNDLE_ID}\n---\n" + "\n".join(action_yamls) + "\n"
    with tempfile.NamedTemporaryFile("w", suffix=".yaml", delete=False, encoding="utf-8") as tf:
        tf.write(full_yaml)
        yaml_path = tf.name

    try:
        print(f"[native-ios] Starting xcrun simctl recordVideo -> {raw_mp4} ...", flush=True)
        rec = subprocess.Popen(
            ["xcrun", "simctl", "io", udid, "recordVideo", "--codec=h264", "--force", str(raw_mp4)],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1,
        )
        started = threading.Event()
        err_lines: list[str] = []

        def watch_err() -> None:
            assert rec.stderr is not None
            for line in rec.stderr:
                err_lines.append(line.strip())
                if "Recording started" in line:
                    started.set()

        t_err = threading.Thread(target=watch_err, daemon=True)
        t_err.start()
        if not started.wait(timeout=20):
            rec.kill()
            raise RuntimeError(f"simctl recordVideo failed to start: {err_lines}")

        t_rec_start = time.monotonic()
        print(f"[native-ios] Recording confirmed. Running Maestro flow ({scenario}:{lang}) ...", flush=True)

        m_proc = subprocess.Popen(
            [DEFAULT_MAESTRO, "--device", udid, "test", "--no-ansi", yaml_path],
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1,
        )

        flow_start_rel: float | None = None
        completed_steps: list[tuple[float, str]] = []
        assert m_proc.stdout is not None
        for line in m_proc.stdout:
            now_rel = time.monotonic() - t_rec_start
            s = line.strip()
            if s.startswith("> Flow") and flow_start_rel is None:
                flow_start_rel = now_rel
                print(f"  [{now_rel:5.2f}s] {s}", flush=True)
            if "... COMPLETED" in s:
                completed_steps.append((now_rel, s))
                print(f"  [{now_rel:5.2f}s] {s}", flush=True)
            elif "... FAILED" in s:
                print(f"  [{now_rel:5.2f}s] WARN: {s}", flush=True)

        m_proc.wait()
        time.sleep(0.55)
        rec.send_signal(signal.SIGINT)
        rec.wait(timeout=25)
        t_rec_end = time.monotonic() - t_rec_start

        if not raw_mp4.exists() or raw_mp4.stat().st_size < 10_000:
            raise RuntimeError(f"Recorded file missing or empty: {raw_mp4}")

        raw_info = probe_video_info(ffprobe_bin, raw_mp4)
        print(f"[native-ios] Raw simctl video: {raw_info}", flush=True)

        # Compute exact trim window covering strictly the live demo flow (zero JVM wait!)
        trim_start = max(0.0, (flow_start_rel if flow_start_rel is not None else 0.0) - 0.15)
        trim_end = min(raw_info["duration"], (completed_steps[-1][0] + 0.35) if completed_steps else t_rec_end)
        trim_dur = max(1.0, trim_end - trim_start)

        # Smooth natural time compression so every Reel hits crisp 25-32s total runtime
        # (1.8s hook + ~25.5s live + 2.8s sting - 0.7s xfade = ~29.4s!)
        target_live_dur = 25.5
        speed = 1.0
        if trim_dur > 28.5:
            speed = min(2.4, trim_dur / target_live_dur)
        out_dur_est = trim_dur / speed

        # Map completed steps back to action cues cleanly (scaled by speed factor)
        cues: list[dict[str, Any]] = []
        theme_events: list[dict[str, Any]] = [{"t": 0.0, "theme": initial_theme}]
        cursor = 0
        for info in marker_lines:
            start_idx = cursor
            end_idx = cursor + info["n_steps"] - 1
            if start_idx == 0:
                t_act = 0.0
            elif start_idx - 1 < len(completed_steps):
                t_act = max(0.0, (completed_steps[start_idx - 1][0] - trim_start) / speed)
            else:
                t_act = max(0.0, (info["idx"] / max(1, len(marker_lines))) * out_dur_est)
            if info["cue"]:
                step_lbl, title, pill = info["cue"]
                cues.append({
                    "t": round(t_act, 3),
                    "step": step_lbl,
                    "title": title,
                    "pill": pill,
                })
            if info["theme"]:
                theme_events.append({"t": round(t_act + 0.6, 3), "theme": info["theme"]})
            cursor = end_idx + 1

        # Encode trimmed native recording as crisp CFR 60fps H.264 (yuv420p/bt709/tv)
        pts_filter = f"setpts=PTS/{speed:.5f}," if speed > 1.01 else ""
        print(f"[native-ios] Trimming {trim_start:.2f}s..{trim_end:.2f}s ({trim_dur:.2f}s @ {speed:.2f}x -> ~{out_dur_est:.2f}s) CFR {fps}fps ...", flush=True)
        enc = run_cmd([
            ffmpeg_bin, "-y",
            "-ss", f"{trim_start:.3f}",
            "-t", f"{trim_dur:.3f}",
            "-i", str(raw_mp4),
            "-vf", f"{pts_filter}fps={fps},format=yuv420p",
            "-c:v", "libx264", "-preset", "fast", "-crf", "16",
            "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
            "-movflags", "+faststart",
            "-an",
            str(final_mp4),
        ], check=False)
        if enc.returncode != 0:
            raise RuntimeError(f"FFmpeg encode failed:\n{enc.stderr[-2000:]}")

        # Remove bulky untrimmed raw file
        raw_mp4.unlink(missing_ok=True)

        final_info = probe_video_info(ffprobe_bin, final_mp4)
        payload = {
            "scenario": scenario,
            "lang": lang,
            "source": "ios-simulator",
            "device": "iPhone 18 Pro (iOS 27.2)",
            "udid": udid,
            "width": final_info["width"],
            "height": final_info["height"],
            "fps": fps,
            "duration_s": round(final_info["duration"], 3),
            "raw_nb_frames": raw_info["nb_frames"],
            "raw_duration_s": round(raw_info["duration"], 3),
            "initial_theme": initial_theme,
            "theme_events": theme_events,
            "cues": cues,
            "video_path": str(final_mp4),
        }
        cues_json.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"[native-ios] DONE -> {final_mp4} ({final_info['duration']:.2f}s, {fps}fps, {final_info['width']}x{final_info['height']})", flush=True)
        print(f"[native-ios] CUES -> {cues_json}", flush=True)
    finally:
        if os.path.exists(yaml_path):
            os.unlink(yaml_path)


def main() -> None:
    parser = argparse.ArgumentParser(description="Record native 60fps iOS Simulator demo for Mishkaah Reels.")
    parser.add_argument("--scenario", required=True, choices=[
        "live-search-mastery",
        "live-mushaf-customization",
        "live-khatma-hifz-contexts",
        "live-hadith-library-isnad",
        "live-adhkar-daily-ritual",
    ])
    parser.add_argument("--lang", default="ar", choices=["ar", "en"])
    parser.add_argument("--out-dir", required=True)
    parser.add_argument("--udid", default=DEFAULT_UDID)
    parser.add_argument("--fps", type=int, default=60)
    args = parser.parse_args()

    record_scenario(
        scenario=args.scenario,
        lang=args.lang,
        out_dir=Path(args.out_dir).resolve(),
        udid=args.udid,
        fps=args.fps,
        ffmpeg_bin=DEFAULT_FFMPEG,
        ffprobe_bin=DEFAULT_FFPROBE,
    )


if __name__ == "__main__":
    main()
