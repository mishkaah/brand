#!/usr/bin/env python3
"""
Deterministic Flutter `integration_test` Demo Recorder for Mishkaah Reels.

Supports single-scenario recording AND single-build batch recording (`--scenario all`
or comma-separated list) so all 10 scenarios run inside ONE Xcode build and are trimmed
into individual TRUE 1.0x CFR 60fps H.264 `app_recording.mp4` + `cue_points.json` files.
"""

from __future__ import annotations

import argparse
import json
import os
import signal
import subprocess
import threading
import time
from pathlib import Path
from typing import Any

DEFAULT_UDID = "8BF16846-8629-4B99-8966-75E2A881F630"
DEFAULT_FLUTTER = "/Users/elkattan/fvm/versions/3.50.4/bin/flutter"
DEFAULT_APP_DIR = "/Users/elkattan/Developer/personal/mishkaah/app/apps/mishkaah"
DEFAULT_FFMPEG = "/opt/homebrew/bin/ffmpeg"
DEFAULT_FFPROBE = "/opt/homebrew/bin/ffprobe"
EVENT_MARKER = "MISHKAAH_DEMO_EVENT "


def run_cmd(cmd: list[str], check: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, check=check, capture_output=True, text=True)


def set_clean_status_bar(udid: str) -> None:
    run_cmd(
        [
            "xcrun", "simctl", "status_bar", udid, "override",
            "--time", "9:41", "--batteryState", "charged", "--batteryLevel", "100",
            "--wifiBars", "3", "--cellularMode", "active", "--cellularBars", "4",
        ],
        check=False,
    )


def probe_video(path: str) -> dict[str, Any]:
    res = run_cmd(
        [
            DEFAULT_FFPROBE, "-v", "error", "-select_streams", "v:0",
            "-show_entries", "stream=width,height:format=duration",
            "-of", "json", path,
        ],
        check=True,
    )
    data = json.loads(res.stdout)
    stream = (data.get("streams") or [{}])[0]
    dur = float((data.get("format") or {}).get("duration") or 0.0)
    return {
        "width": int(stream.get("width") or 1206),
        "height": int(stream.get("height") or 2622),
        "duration": dur,
    }


def start_recording(udid: str, raw_mp4: str) -> tuple[subprocess.Popen[str], float, threading.Thread, list[str]]:
    if os.path.exists(raw_mp4):
        os.unlink(raw_mp4)
    proc = subprocess.Popen(
        ["xcrun", "simctl", "io", udid, "recordVideo", "--codec=h264", "--force", raw_mp4],
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1,
    )
    started_event = threading.Event()
    logs: list[str] = []
    rec_started_t: list[float] = [0.0]

    def reader() -> None:
        assert proc.stdout is not None
        for line in proc.stdout:
            logs.append(line)
            low = line.lower()
            if not started_event.is_set() and ("recording started" in low or "wrote first frame" in low):
                rec_started_t[0] = time.monotonic()
                started_event.set()

    t = threading.Thread(target=reader, daemon=True)
    t.start()
    if not started_event.wait(timeout=12.0):
        rec_started_t[0] = time.monotonic()
        print("[warn] simctl did not emit 'Recording started' banner; using fallback timestamp", flush=True)
    time.sleep(0.25)
    return proc, rec_started_t[0], t, logs


def stop_recording(proc: subprocess.Popen[str], reader_thread: threading.Thread) -> None:
    if proc.poll() is None:
        proc.send_signal(signal.SIGINT)
        try:
            proc.wait(timeout=20.0)
        except subprocess.TimeoutExpired:
            proc.terminate()
            proc.wait(timeout=5.0)
    reader_thread.join(timeout=3.0)


def parse_event_line(line: str) -> dict[str, Any] | None:
    idx = line.find(EVENT_MARKER)
    if idx < 0:
        return None
    raw_json = line[idx + len(EVENT_MARKER) :].strip()
    end = raw_json.rfind("}")
    if end >= 0:
        raw_json = raw_json[: end + 1]
    try:
        obj = json.loads(raw_json)
        return obj if isinstance(obj, dict) else None
    except json.JSONDecodeError:
        return None


def export_segment(
    *,
    raw_mp4: Path,
    raw_dur: float,
    rec_started_t: float,
    seg_events: list[tuple[float, dict[str, Any]]],
    scenario: str,
    lang: str,
    out_dir: Path,
    udid: str,
    fps: int,
) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    app_mp4 = out_dir / "app_recording.mp4"
    cues_path = out_dir / "cue_points.json"

    demo_start_host, demo_start_ev = seg_events[0]
    _demo_end_host, demo_end_ev = seg_events[-1]
    demo_start_offset = max(0.0, demo_start_host - rec_started_t)
    demo_dur_s = max(1.0, float(demo_end_ev.get("ts_ms") or 0) / 1000.0)

    trim_start = max(0.0, min(max(0.0, raw_dur - 1.5), demo_start_offset - 0.15))
    trim_end = min(raw_dur, demo_start_offset + demo_dur_s + 0.35)
    trim_dur = max(1.0, trim_end - trim_start)
    lead_pad = max(0.0, demo_start_offset - trim_start)

    print(
        f"[record] Exporting {scenario} ({lang}): [{trim_start:.2f}s .. {trim_end:.2f}s] "
        f"({trim_dur:.2f}s @ 1.0x {fps}fps CFR) -> {app_mp4}",
        flush=True,
    )
    ff_cmd = [
        DEFAULT_FFMPEG, "-y",
        "-ss", f"{trim_start:.4f}",
        "-i", str(raw_mp4),
        "-t", f"{trim_dur:.4f}",
        "-r", str(fps), "-fps_mode", "cfr",
        "-c:v", "libx264", "-pix_fmt", "yuv420p",
        "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-crf", "15", "-preset", "fast", "-movflags", "+faststart", "-an",
        str(app_mp4),
    ]
    res = subprocess.run(ff_cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg trim failed for {scenario}:\n{res.stderr[-2000:]}")

    out_info = probe_video(str(app_mp4))
    final_dur = out_info["duration"] or trim_dur

    cues: list[dict[str, Any]] = []
    gestures: list[dict[str, Any]] = []
    qa_points: list[dict[str, Any]] = []
    for _ht, ev in seg_events:
        t_rel = round(max(0.0, min(final_dur - 0.05, lead_pad + float(ev.get("ts_ms") or 0) / 1000.0)), 4)
        et = ev.get("event")
        if et == "cue":
            cues.append({
                "t": t_rel,
                "step": str(ev.get("step") or ""),
                "title": str(ev.get("title") or ""),
                "pill": str(ev.get("pill") or ""),
            })
        elif et == "gesture":
            g: dict[str, Any] = {
                "t": t_rel,
                "type": str(ev.get("type") or "tap"),
                "x": float(ev.get("x") or 0.5),
                "y": float(ev.get("y") or 0.5),
                "dur_s": round(max(0.18, float(ev.get("dur_ms") or 240) / 1000.0), 3),
            }
            if g["type"] == "swipe":
                g["x2"] = float(ev.get("x2") or g["x"])
                g["y2"] = float(ev.get("y2") or g["y"])
            gestures.append(g)
        elif et == "qa":
            lbl = str(ev.get("label") or "State")
            qa_points.append({"t": t_rel, "lbl": lbl, "label": lbl})

    cue_payload = {
        "scenario": scenario,
        "lang": lang,
        "source": "ios-simulator",
        "driver": "flutter-integration-test",
        "udid": udid,
        "width": out_info["width"],
        "height": out_info["height"],
        "logical_width": demo_start_ev.get("w"),
        "logical_height": demo_start_ev.get("h"),
        "fps": fps,
        "speed": 1.0,
        "duration_s": round(final_dur, 4),
        "initial_theme": "light",
        "theme_events": [{"t": 0.0, "theme": "light"}],
        "cues": cues,
        "gestures": gestures,
        "qa_points": qa_points,
        "qa_timestamps": qa_points,
    }
    cues_path.write_text(json.dumps(cue_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[record] OK {scenario}: {final_dur:.2f}s, {len(cues)} cues, {len(gestures)} gestures, {len(qa_points)} qa", flush=True)
    return cues_path


def record_run(
    *,
    scenario: str,
    lang: str,
    out_dir: Path,
    udid: str,
    fps: int,
    flutter_bin: str,
    app_dir: Path,
    no_pub: bool,
    keep_raw: bool = False,
) -> None:
    is_batch = scenario == "all" or "," in scenario
    # For batch mode, out_dir is the parent `_recordings/` directory containing `<scenario>-<lang>/`.
    raw_mp4 = out_dir / ("raw_batch_sim.mp4" if is_batch else "raw_sim.mp4")
    out_dir.mkdir(parents=True, exist_ok=True)

    set_clean_status_bar(udid)
    print(f"[record] Starting simctl recordVideo on {udid} for scenario={scenario} ({lang}) ...", flush=True)
    rec_proc, rec_started_t, rec_thread, rec_logs = start_recording(udid, str(raw_mp4))

    cmd = [
        flutter_bin, "test", "integration_test/demo_director_test.dart",
        "-d", udid,
        f"--dart-define=DEMO_SCENARIO={scenario}",
        f"--dart-define=DEMO_LANG={lang}",
    ]
    if no_pub:
        cmd.insert(3, "--no-pub")

    events: list[tuple[float, dict[str, Any]]] = []
    flutter_output: list[str] = []
    print(f"[record] Running: {' '.join(cmd)}", flush=True)
    flutter_proc = subprocess.Popen(
        cmd, cwd=str(app_dir), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1,
    )

    try:
        assert flutter_proc.stdout is not None
        for line in flutter_proc.stdout:
            now = time.monotonic()
            flutter_output.append(line)
            ev = parse_event_line(line)
            if ev is not None:
                events.append((now, ev))
                et = ev.get("event")
                print(
                    f"[event] {et} @ ts_ms={ev.get('ts_ms')} (+{(now - rec_started_t):.2f}s)"
                    + (f" [{ev.get('scenario')}]" if ev.get("scenario") else "")
                    + (f" [{ev.get('step')}] {ev.get('title')}" if et == "cue" else "")
                    + (f" {ev.get('type')} ({ev.get('x')},{ev.get('y')})" if et == "gesture" else "")
                    + (f" {ev.get('label')}" if et == "qa" else ""),
                    flush=True,
                )
            elif any(k in line for k in ("DEMO_DIAG", "EXCEPTION", "Expected:", "Actual:", "Some tests failed", "All tests passed")):
                print(f"[flutter] {line.rstrip()}", flush=True)
        exit_code = flutter_proc.wait()
    finally:
        time.sleep(0.5)
        stop_recording(rec_proc, rec_thread)

    if not raw_mp4.exists() or raw_mp4.stat().st_size < 1024:
        raise RuntimeError(f"Raw recording missing/empty: {raw_mp4}\nLogs: {''.join(rec_logs[-15:])}")

    # Group events into complete [demo_start .. demo_end] segments.
    segments: list[tuple[str, list[tuple[float, dict[str, Any]]]]] = []
    cur_name: str | None = None
    cur_list: list[tuple[float, dict[str, Any]]] = []
    for pair in events:
        et = pair[1].get("event")
        if et == "demo_start":
            cur_name = str(pair[1].get("scenario") or scenario)
            cur_list = [pair]
        elif cur_name is not None:
            cur_list.append(pair)
            if et == "demo_end":
                segments.append((cur_name, cur_list))
                cur_name = None
                cur_list = []

    raw_dur = probe_video(str(raw_mp4))["duration"]
    for seg_name, seg_ev in segments:
        target_dir = (out_dir / f"{seg_name}-{lang}") if is_batch else out_dir
        export_segment(
            raw_mp4=raw_mp4, raw_dur=raw_dur, rec_started_t=rec_started_t,
            seg_events=seg_ev, scenario=seg_name, lang=lang, out_dir=target_dir,
            udid=udid, fps=fps,
        )

    if not keep_raw and exit_code == 0 and raw_mp4.exists():
        raw_mp4.unlink()

    if exit_code != 0:
        tail = "".join(flutter_output[-40:])
        raise RuntimeError(
            f"flutter test failed (exit {exit_code}); exported {len(segments)} completed segments.\n{tail}"
        )
    if not segments:
        tail = "".join(flutter_output[-30:])
        raise RuntimeError(f"No complete demo_start..demo_end segment recorded!\n{tail}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Record Flutter integration_test demo(s) on iOS Simulator")
    parser.add_argument("--scenario", required=True, help="Single scenario, comma-separated list, or 'all'")
    parser.add_argument("--lang", default="ar", choices=["ar", "en"])
    parser.add_argument("--out-dir", required=True, help="Recording dir (single) or _recordings parent dir (batch)")
    parser.add_argument("--udid", default=DEFAULT_UDID)
    parser.add_argument("--fps", type=int, default=60)
    parser.add_argument("--flutter", default=DEFAULT_FLUTTER)
    parser.add_argument("--app-dir", default=DEFAULT_APP_DIR)
    parser.add_argument("--no-pub", action="store_true", default=True)
    parser.add_argument("--keep-raw", action="store_true", default=False)
    args = parser.parse_args()

    record_run(
        scenario=args.scenario,
        lang=args.lang,
        out_dir=Path(args.out_dir).resolve(),
        udid=args.udid,
        fps=args.fps,
        flutter_bin=args.flutter,
        app_dir=Path(args.app_dir).resolve(),
        no_pub=args.no_pub,
        keep_raw=args.keep_raw,
    )


if __name__ == "__main__":
    main()
