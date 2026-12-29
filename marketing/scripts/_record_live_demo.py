#!/usr/bin/env python3
"""
Deterministic live interactive demo recorder for Mishkaah Flutter Web Reels.

Captures native 786x1704 Retina frames (393x852 viewport @ dsf=2) using
high-speed Playwright JPEG frame capture stamped with monotonic timestamps,
injects a subtle translucent Champagne-Gold (#D6BE88) tap-pulse ripple overlay
on real interactions, and encodes a crisp 1:1 real-time H.264 MP4 plus a
synchronized cue_points.json for generate_live_reel.mjs.

Always run with Python 3.14 (Playwright installed):
  /opt/homebrew/opt/python@3.14/bin/python3.14 _record_live_demo.py \
    --scenario live-search-mastery --lang ar --out-dir /tmp/live_rec
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, sync_playwright

VIEWPORT_W = 393
VIEWPORT_H = 852
DSF = 2
OUT_W = VIEWPORT_W * DSF  # 786
OUT_H = VIEWPORT_H * DSF  # 1704
DEFAULT_URL = "https://web.mishkaah.org"
DEFAULT_PROFILE = "/tmp/mishkaah_reel_profile"
DEFAULT_FFMPEG = "/opt/homebrew/bin/ffmpeg"

RIPPLE_INIT_JS = r"""
(() => {
  if (window.__mishkaahRippleInstalled) return;
  window.__mishkaahRippleInstalled = true;

  const ensureHost = () => {
    let host = document.getElementById('__mishkaah_ripple_host');
    if (!host) {
      host = document.createElement('div');
      host.id = '__mishkaah_ripple_host';
      host.style.cssText = [
        'position:fixed',
        'inset:0',
        'pointer-events:none',
        'z-index:2147483647',
        'overflow:hidden'
      ].join(';');
      (document.body || document.documentElement).appendChild(host);
    }
    return host;
  };

  window.__mishkaahPulse = (x, y, kind = 'tap') => {
    const host = ensureHost();
    const wrap = document.createElement('div');
    wrap.style.cssText = `
      position:fixed;
      left:${x}px;
      top:${y}px;
      width:0;
      height:0;
      pointer-events:none;
    `;

    // Soft Champagne-Gold inner dot (mimics fingertip contact)
    const dot = document.createElement('div');
    dot.style.cssText = `
      position:absolute;
      left:-11px;
      top:-11px;
      width:22px;
      height:22px;
      border-radius:999px;
      background:rgba(214, 190, 136, 0.56);
      border:1.5px solid rgba(246, 229, 187, 0.88);
      box-shadow:0 0 18px rgba(214, 190, 136, 0.45);
      transform:scale(0.82);
      opacity:1;
      transition:transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease-out;
    `;

    // Expanding translucent ring
    const ring = document.createElement('div');
    const ringSize = kind === 'swipe' ? 42 : 56;
    ring.style.cssText = `
      position:absolute;
      left:-${ringSize / 2}px;
      top:-${ringSize / 2}px;
      width:${ringSize}px;
      height:${ringSize}px;
      border-radius:999px;
      border:2px solid rgba(214, 190, 136, 0.78);
      background:rgba(214, 190, 136, 0.16);
      transform:scale(0.32);
      opacity:0.95;
      transition:transform 480ms cubic-bezier(0.16, 1, 0.3, 1), opacity 500ms ease-out;
    `;

    wrap.appendChild(ring);
    wrap.appendChild(dot);
    host.appendChild(wrap);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        dot.style.transform = 'scale(1.06)';
        dot.style.opacity = '0';
        ring.style.transform = 'scale(1.42)';
        ring.style.opacity = '0';
      });
    });

    setTimeout(() => {
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    }, 560);
  };

  // Drag ghost indicator for smooth swipes
  window.__mishkaahDragMove = (x, y, active) => {
    const host = ensureHost();
    let puck = document.getElementById('__mishkaah_drag_puck');
    if (!active) {
      if (puck) {
        puck.style.opacity = '0';
        puck.style.transform = 'scale(0.7)';
        setTimeout(() => { if (puck && puck.parentNode) puck.remove(); }, 220);
      }
      return;
    }
    if (!puck) {
      puck = document.createElement('div');
      puck.id = '__mishkaah_drag_puck';
      puck.style.cssText = [
        'position:fixed',
        'width:28px',
        'height:28px',
        'margin-left:-14px',
        'margin-top:-14px',
        'border-radius:999px',
        'background:rgba(214, 190, 136, 0.42)',
        'border:1.5px solid rgba(246, 229, 187, 0.85)',
        'box-shadow:0 0 16px rgba(214, 190, 136, 0.4)',
        'pointer-events:none',
        'transition:opacity 120ms ease-out, transform 120ms ease-out'
      ].join(';');
      host.appendChild(puck);
    }
    puck.style.left = `${x}px`;
    puck.style.top = `${y}px`;
    puck.style.opacity = '1';
    puck.style.transform = 'scale(1)';
  };
})();
"""


def find_ffmpeg() -> str:
    for candidate in (DEFAULT_FFMPEG, "/usr/local/bin/ffmpeg", "/usr/bin/ffmpeg"):
        if os.path.exists(candidate):
            return candidate
    raise FileNotFoundError("ffmpeg binary not found")


def enable_semantics(page: Page, timeout_s: float = 8.0) -> None:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        try:
            count = page.locator("flt-semantics-placeholder").count()
            if count > 0:
                page.evaluate(
                    "() => { const el = document.querySelector('flt-semantics-placeholder'); if (el) el.click(); }"
                )
                break
        except Exception:
            pass
        page.wait_for_timeout(300)
    page.wait_for_timeout(450)


def wait_app_ready(page: Page, timeout_s: float = 45.0) -> None:
    deadline = time.monotonic() + timeout_s
    i = 0
    while time.monotonic() < deadline:
        try:
            if i == 5:
                enable_semantics(page, timeout_s=3.0)
            info = page.evaluate(
                """() => {
                    const hasCanvas = !!document.querySelector('flutter-view, flt-glass-pane, canvas');
                    const txt = (document.body.innerText || '');
                    const aria = [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label') || '').join(' ');
                    return { hasCanvas, combined: txt + ' ' + aria };
                }"""
            )
            combined = info.get("combined", "")
            if info.get("hasCanvas") and any(
                k in combined
                for k in (
                    "ختمة", "القرآن", "البحث", "الأذكار", "المكتبة", "الإعدادات",
                    "الحديث", "الأربعون", "سورة", "آية", "الحفظ", "المظهر",
                    "Khatma", "Quran", "Search", "Adhkar", "Library", "Settings",
                )
            ):
                page.wait_for_timeout(800)
                return
        except Exception:
            pass
        i += 1
        page.wait_for_timeout(450)
    page.wait_for_timeout(1500)


def set_theme_mode(page: Page, base_url: str, mode: str) -> None:
    """Off-camera helper to ensure clean starting theme ('light' | 'dark' | 'auto')."""
    page.goto(f"{base_url}/settings", wait_until="domcontentloaded", timeout=30000)
    wait_app_ready(page)
    enable_semantics(page, timeout_s=4.0)
    x_map = {"auto": 317, "light": 196, "dark": 76}
    page.mouse.click(x_map.get(mode, 196), 221)
    page.wait_for_timeout(700)


class LiveRecorder:
    """Captures exact real-time Retina JPEG frames and cue timestamps."""

    def __init__(self, page: Page, frames_dir: Path, target_fps: float = 28.0) -> None:
        self.page = page
        self.frames_dir = frames_dir
        self.frames_dir.mkdir(parents=True, exist_ok=True)
        self.frame_interval = 1.0 / target_fps
        self.frames: list[tuple[float, Path]] = []
        self.t0: float = 0.0
        self.started: bool = False
        self._pause_t: float | None = None
        self.cues: list[dict[str, Any]] = []
        self.theme_events: list[dict[str, Any]] = []
        self.initial_theme: str = "light"

    def _ensure_ripple(self) -> None:
        try:
            self.page.evaluate(RIPPLE_INIT_JS)
        except Exception:
            pass

    def start(self, initial_theme: str = "light") -> None:
        self._ensure_ripple()
        self.initial_theme = initial_theme
        self.theme_events = [{"t": 0.0, "theme": initial_theme}]
        self.t0 = time.monotonic()
        self._pause_t = None
        self.started = True
        self.capture_frame()

    def pause(self) -> None:
        if self.started and self._pause_t is None:
            self._pause_t = time.monotonic()
            self.started = False

    def resume(self) -> None:
        if self._pause_t is not None:
            self.t0 += time.monotonic() - self._pause_t
            self._pause_t = None
            self.started = True
            self._ensure_ripple()
            self.capture_frame()

    def stop(self) -> None:
        self.started = False
        self._pause_t = None

    def now(self) -> float:
        if not self.started:
            return 0.0
        return round(time.monotonic() - self.t0, 3)

    def cue(self, step: str, title: str, pill: str) -> None:
        self.cues.append({
            "t": self.now(),
            "step": step,
            "title": title,
            "pill": pill,
        })
        print(f"  [cue {self.now():5.2f}s] {step} — {title}", flush=True)

    def mark_theme(self, theme: str) -> None:
        self.theme_events.append({"t": self.now(), "theme": theme})

    def capture_frame(self) -> None:
        if not self.started:
            return
        idx = len(self.frames)
        fp = self.frames_dir / f"f_{idx:05d}.jpg"
        t = time.monotonic() - self.t0
        buf = self.page.screenshot(type="jpeg", quality=92, animations="allow")
        fp.write_bytes(buf)
        self.frames.append((t, fp))

    def hold(self, ms: int) -> None:
        """Wait `ms` milliseconds while continuously capturing smooth live frames."""
        if not self.started:
            self.page.wait_for_timeout(ms)
            return
        end_t = time.monotonic() + (ms / 1000.0)
        while True:
            step_start = time.monotonic()
            if step_start >= end_t:
                break
            self.capture_frame()
            elapsed = time.monotonic() - step_start
            rem_to_end = end_t - time.monotonic()
            sleep_s = min(max(0.0, self.frame_interval - elapsed), max(0.0, rem_to_end))
            if sleep_s > 0.005:
                time.sleep(sleep_s)
        self.capture_frame()

    def tap(self, x: float, y: float, post_ms: int = 700, pulse: bool = True, kind: str = "tap") -> None:
        self._ensure_ripple()
        if pulse:
            try:
                self.page.evaluate(f"() => window.__mishkaahPulse && window.__mishkaahPulse({x}, {y}, '{kind}')")
            except Exception:
                pass
            self.hold(110)
        self.page.mouse.click(x, y)
        if post_ms > 0:
            self.hold(post_ms)

    def swipe(
        self,
        x1: float,
        y1: float,
        x2: float,
        y2: float,
        steps: int = 12,
        step_ms: int = 28,
        post_ms: int = 650,
    ) -> None:
        self._ensure_ripple()
        try:
            self.page.evaluate(f"() => window.__mishkaahDragMove && window.__mishkaahDragMove({x1}, {y1}, true)")
        except Exception:
            pass
        self.page.mouse.move(x1, y1)
        self.page.mouse.down()
        self.hold(60)
        for i in range(1, steps + 1):
            p = i / steps
            # Smooth ease-in-out
            ep = 3 * p * p - 2 * p * p * p
            cx = x1 + (x2 - x1) * ep
            cy = y1 + (y2 - y1) * ep
            self.page.mouse.move(cx, cy)
            try:
                self.page.evaluate(f"() => window.__mishkaahDragMove && window.__mishkaahDragMove({cx:.1f}, {cy:.1f}, true)")
            except Exception:
                pass
            self.hold(step_ms)
        self.page.mouse.up()
        try:
            self.page.evaluate(f"() => window.__mishkaahDragMove && window.__mishkaahDragMove({x2}, {y2}, false)")
        except Exception:
            pass
        if post_ms > 0:
            self.hold(post_ms)

    def wheel(self, dx: float, dy: float, steps: int = 12, step_ms: int = 40, post_ms: int = 700, at_x: float = 196, at_y: float = 480) -> None:
        """Smooth mouse-wheel scrolling (reliable for Flutter Web vertical & horizontal ListViews)."""
        self.page.mouse.move(at_x, at_y)
        self.hold(80)
        sdx = dx / steps
        sdy = dy / steps
        for _ in range(steps):
            self.page.mouse.wheel(sdx, sdy)
            self.hold(step_ms)
        if post_ms > 0:
            self.hold(post_ms)

    def type_human(self, text: str, delay_ms: int = 85, post_ms: int = 1200) -> None:
        for ch in text:
            self.page.keyboard.insert_text(ch) if ord(ch) > 127 else self.page.keyboard.type(ch)
            self.hold(delay_ms)
        if post_ms > 0:
            self.hold(post_ms)

    def key(self, key_name: str, post_ms: int = 500) -> None:
        self.page.keyboard.press(key_name)
        if post_ms > 0:
            self.hold(post_ms)

    def encode(self, out_mp4: Path, ffmpeg_bin: str) -> float:
        if len(self.frames) < 2:
            raise RuntimeError("Too few frames captured")
        total_dur = max(0.5, self.frames[-1][0] - self.frames[0][0] + self.frame_interval)
        manifest_path = self.frames_dir / "frames.ffconcat"
        lines = ["ffconcat version 1.0"]
        for i, (ts, fp) in enumerate(self.frames):
            if i < len(self.frames) - 1:
                dur = max(0.016, self.frames[i + 1][0] - ts)
            else:
                dur = max(0.04, self.frame_interval)
            lines.append(f"file '{fp.as_posix()}'")
            lines.append(f"duration {dur:.4f}")
        # FFmpeg concat demuxer requires repeating last file without duration
        lines.append(f"file '{self.frames[-1][1].as_posix()}'")
        manifest_path.write_text("\n".join(lines) + "\n", encoding="utf-8")

        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            ffmpeg_bin, "-y",
            "-f", "concat", "-safe", "0", "-i", str(manifest_path),
            "-vf", "fps=30,format=yuv420p",
            "-c:v", "libx264", "-preset", "medium", "-crf", "16",
            "-movflags", "+faststart",
            str(out_mp4),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f"ffmpeg encode failed:\n{res.stderr}")
        return round(total_dur, 3)


def focus_search_input(rec: LiveRecorder, pulse: bool = False) -> None:
    """Click the search input and guarantee the underlying Flutter text input has focus."""
    for x in (260, 220, 195):
        rec.tap(x, 82, post_ms=260, pulse=pulse)
        pulse = False
        try:
            focused = rec.page.evaluate(
                "() => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); }"
            )
            if focused:
                return
        except Exception:
            pass


def clear_search_input(rec: LiveRecorder, lang: str) -> None:
    """Reliably clear search box and keep keyboard focus active for the next query."""
    # Clear via X button at (133, 78) inside the RTL search bar
    rec.tap(133, 78, post_ms=380)
    # Re-focus explicitly and ensure empty value
    focus_search_input(rec, pulse=False)
    for _ in range(2):
        rec.page.keyboard.press("Meta+A")
        rec.page.keyboard.press("Backspace")
        rec.hold(160)
    focus_search_input(rec, pulse=False)


# ---------------------------------------------------------------------------
# Scenario definitions (100% live interactive flows on https://web.mishkaah.org)
# ---------------------------------------------------------------------------

def tap_open_in_mushaf_hero(rec: LiveRecorder, post_ms: int = 2800) -> None:
    """Locate the 'فتح في المصحف' button in the first direct-jump search card dynamically."""
    enable_semantics(rec.page, timeout_s=2.0)
    xy = rec.page.evaluate("""() => {
        const groups = [...document.querySelectorAll('flt-semantics[role="group"], [aria-label]')];
        const hero = groups.find(el => (el.getAttribute('aria-label') || '').includes('انتقال مباشر'));
        if (hero) {
            const hr = hero.getBoundingClientRect();
            const btns = [...document.querySelectorAll('flt-semantics[role="button"], button')].filter(b => {
                const r = b.getBoundingClientRect();
                return r.y > hr.y + hr.height * 0.55 && r.y < hr.bottom + 10 && r.x >= hr.x && r.right <= hr.right && r.width > 90 && r.height >= 28 && r.height <= 54;
            });
            if (btns.length) {
                // Leftmost wide button in RTL hero card is "فتح في المصحف"
                btns.sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x);
                const r = btns[0].getBoundingClientRect();
                return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)];
            }
        }
        return [113, 513];
    }""")
    rec.tap(xy[0], xy[1], post_ms=post_ms)


def run_search_mastery(page: Page, rec: LiveRecorder, base_url: str, lang: str) -> None:
    is_ar = lang == "ar"
    # Dark obsidian theme makes search results & Sahih International cards glow cleanly
    set_theme_mode(page, base_url, "dark")
    page.goto(f"{base_url}/search", wait_until="domcontentloaded", timeout=30000)
    wait_app_ready(page)
    enable_semantics(page, timeout_s=4.0)
    page.wait_for_timeout(500)

    rec.start(initial_theme="dark")

    if is_ar:
        rec.cue("١ / ٤", "ابحث كما يخطر ببالك", "اقتراحات فورية · انتقال مباشر للسورة")
        rec.hold(550)
        focus_search_input(rec, pulse=True)
        rec.type_human("الكهف", delay_ms=110, post_ms=2200)

        rec.cue("٢ / ٤", "نتائج فورية عبر كل العلوم", "القرآن · الحديث · المتون · التفسير")
        rec.tap(244, 242, post_ms=1100)  # Filter: القرآن
        rec.tap(149, 242, post_ms=1100)  # Filter: الحديث
        rec.tap(335, 242, post_ms=700)   # Back to: الكل

        rec.cue("٣ / ٤", "ابحث بكلمة.. أو بموضوع", "٢٧+ نتيجة محلية بلا إنترنت")
        clear_search_input(rec, lang)
        rec.type_human("الرحمة", delay_ms=105, post_ms=1900)

        rec.cue("٤ / ٤", "من البحث إلى المصحف بلمسة", "فتح مباشر على السورة أو الآية")
        tap_open_in_mushaf_hero(rec, post_ms=2800)
    else:
        rec.cue("1 / 4", "Search by theme across languages", "Conceptual matches · Instant & offline")
        rec.hold(550)
        focus_search_input(rec, pulse=True)
        rec.type_human("Mercy", delay_ms=115, post_ms=2300)

        rec.cue("2 / 4", "Instant English verse results", "Sahih International · Zero network wait")
        rec.wheel(0, 260, steps=10, step_ms=38, post_ms=1100)
        rec.wheel(0, -260, steps=10, step_ms=38, post_ms=700)

        rec.cue("3 / 4", "Jump directly to any Surah", "Live suggestions · Exact verse highlight")
        clear_search_input(rec, lang)
        rec.type_human("Cave", delay_ms=120, post_ms=2300)

        rec.cue("4 / 4", "Land straight inside the Mushaf", "One tap from query to Surah Al-Kahf")
        tap_open_in_mushaf_hero(rec, post_ms=3000)


def run_mushaf_customization(page: Page, rec: LiveRecorder, base_url: str, lang: str) -> None:
    is_ar = lang == "ar"
    set_theme_mode(page, base_url, "light")
    page.goto(f"{base_url}/quran?page=2", wait_until="domcontentloaded", timeout=30000)
    wait_app_ready(page)
    enable_semantics(page, timeout_s=4.0)
    page.wait_for_timeout(600)

    rec.start(initial_theme="light")

    if is_ar:
        rec.cue("١ / ٤", "اضغط أي آية لفهمها فوراً", "ابن كثير · السعدي · أسباب النزول · القراءات")
        rec.hold(1100)
        rec.tap(196, 400, post_ms=2000)  # Open AyahStudySheet on Al-Baqarah 3
        rec.tap(210, 560, post_ms=1400)  # Switch tafsir pill (السعدي)
        rec.tap(88, 502, post_ms=1400)   # Switch tab (الترجمة)
        # Close AyahStudySheet via Escape
        rec.key("Escape", post_ms=650)

        rec.cue("٢ / ٤", "شريط قراءة هادئ يظهر بلمسة", "صفحة · تمرير · بطاقات · علامات")
        rec.tap(196, 18, post_ms=1500)   # Toggle reader toolbar

        rec.cue("٣ / ٤", "خصّص الخط وفواصل الآيات مباشرة", "معاينة حيّة · تكبير حتى ٤٠٠٪")
        rec.tap(36, 24, post_ms=1400)    # Open reader customization settings
        rec.tap(55, 488, post_ms=650)    # Font size +
        rec.tap(55, 488, post_ms=650)    # Font size +
        rec.tap(111, 708, post_ms=900)   # Ayah marker: دائرة بسيطة
        rec.tap(282, 809, post_ms=1000)  # Ayah marker: نجمة مثمنة
        rec.tap(282, 708, post_ms=800)   # Restore: الرمز العثماني

        rec.cue("٤ / ٤", "انتقل للوضع الليلي لقيام الليل", "قراءة صافية مريحة للعين")
        # Pause capture across hard route jump so zero splash/spinner enters the frame
        rec.pause()
        page.goto(f"{base_url}/settings", wait_until="domcontentloaded", timeout=30000)
        wait_app_ready(page)
        rec.resume()
        rec.hold(600)
        rec.tap(76, 221, post_ms=900)    # داكن (Dark mode)
        rec.mark_theme("dark")
        rec.pause()
        page.goto(f"{base_url}/quran?page=2", wait_until="domcontentloaded", timeout=30000)
        wait_app_ready(page)
        rec.resume()
        rec.hold(2600)
    else:
        rec.cue("1 / 4", "Tap any verse for deep context", "Tafsir · Revelation · Qiraat · Translation")
        rec.hold(1500)
        rec.tap(196, 430, post_ms=1400)  # Open AyahStudySheet on Al-Baqarah 3
        enable_semantics(rec.page, timeout_s=1.5)
        has_sheet = rec.page.evaluate("() => [...document.querySelectorAll('[aria-label]')].some(e => (e.getAttribute('aria-label')||'').includes('التفسير') || (e.getAttribute('aria-label')||'').includes('ابن كثير'))")
        if not has_sheet:
            rec.tap(196, 360, post_ms=1400)
        rec.hold(1200)
        rec.tap(88, 502, post_ms=1600)   # Switch to Translation tab
        rec.key("Escape", post_ms=650)

        rec.cue("2 / 4", "Reveal reader controls on demand", "Page · Scroll · Cards · Bookmarks")
        rec.tap(196, 18, post_ms=1500)

        rec.cue("3 / 4", "Tune font size & verse markers live", "Instant preview · Tahajjud zoom up to 400%")
        rec.tap(36, 24, post_ms=1400)
        rec.tap(55, 488, post_ms=650)
        rec.tap(55, 488, post_ms=650)
        rec.tap(111, 708, post_ms=900)
        rec.tap(282, 809, post_ms=1000)
        rec.tap(282, 708, post_ms=800)

        rec.cue("4 / 4", "Switch smoothly to night recitation", "Calm obsidian mode for late-night reading")
        rec.pause()
        page.goto(f"{base_url}/settings", wait_until="domcontentloaded", timeout=30000)
        wait_app_ready(page)
        rec.resume()
        rec.hold(600)
        rec.tap(76, 221, post_ms=900)
        rec.mark_theme("dark")
        rec.pause()
        page.goto(f"{base_url}/quran?page=2", wait_until="domcontentloaded", timeout=30000)
        wait_app_ready(page)
        rec.resume()
        rec.hold(2600)

    # Restore light/auto off-camera after stop
    rec.stop()
    set_theme_mode(page, base_url, "light")


def run_khatma_hifz_contexts(page: Page, rec: LiveRecorder, base_url: str, lang: str) -> None:
    set_theme_mode(page, base_url, "light")
    page.goto(f"{base_url}/khatma", wait_until="domcontentloaded", timeout=30000)
    wait_app_ready(page)
    enable_semantics(page, timeout_s=4.0)
    page.wait_for_timeout(500)

    rec.start(initial_theme="light")

    rec.cue("١ / ٤", "تابع ختمتك يوماً بيوم بهدوء", "تقدم الأجزاء الثلاثين · ورد واضح ومريح")
    rec.hold(2100)

    rec.cue("٢ / ٤", "يوم مزدحم؟ خفّف وردك دون تأنيب", "صفحة واحدة تحفظ صلتك بالقرآن")
    rec.tap(278, 347, post_ms=2600)  # Open يوم مزدحم؟ sheet
    rec.tap(196, 480, post_ms=1100)  # Tap نصف الورد اليوم option
    rec.key("Escape", post_ms=700)   # Close sheet cleanly

    rec.cue("٣ / ٤", "مسارات مستقلة للحفظ والمراجعة", "حفظك · أبناؤك · حلقتك في مكان واحد")
    rec.tap(109, 89, post_ms=1400)   # Switch to الحفظ tab
    rec.tap(196, 275, post_ms=1900)  # Tap ابدأ حفظي الآن

    rec.cue("٤ / ٤", "خريطة ٣٠ جزءاً لحفظ متقن", "متقن · تثبيت · جديد بملفات متعددة")
    rec.hold(2200)
    # Tap '+' profile chip to showcase multi-context creation
    rec.tap(153, 152, post_ms=2100)
    rec.key("Escape", post_ms=1200)


def run_hadith_library_isnad(page: Page, rec: LiveRecorder, base_url: str, lang: str) -> None:
    set_theme_mode(page, base_url, "light")
    page.goto(f"{base_url}/hadith/forty_nawawi", wait_until="domcontentloaded", timeout=30000)
    wait_app_ready(page)
    enable_semantics(page, timeout_s=4.0)
    page.wait_for_timeout(500)

    rec.start(initial_theme="light")

    rec.cue("١ / ٤", "متن نبوي صافٍ وتخريج موثّق", "الأربعون النووية · ضبط وتشكيل كامل")
    rec.hold(2600)

    rec.cue("٢ / ٤", "اجمع كل روايات الحديث بلمسة", "١٧ رواية قريبة في الصحيحين أمامك")
    rec.tap(196, 498, post_ms=3400)  # Expand روايات أخرى لهذا الحديث (١٧)

    rec.cue("٣ / ٤", "تصفّح الأحاديث بسلاسة تامّة", "مراجع محققة دون تشتّت")
    rec.wheel(0, 620, steps=16, step_ms=45, post_ms=2600)

    rec.cue("٤ / ٤", "مكتبة شرعية كاملة في رفٍّ واحد", "مصاحف · تفاسير · حديث · متون · لغة")
    rec.pause()
    page.goto(f"{base_url}/library", wait_until="domcontentloaded", timeout=30000)
    wait_app_ready(page)
    rec.resume()
    rec.hold(1600)
    # Scroll category strip horizontally (-dx in RTL!) & scroll library vertically to reveal Tafsir & Hadith sections
    rec.wheel(-360, 0, steps=12, step_ms=38, post_ms=900, at_x=196, at_y=86)
    rec.wheel(0, 620, steps=16, step_ms=42, post_ms=2800, at_x=196, at_y=520)


def run_adhkar_daily_ritual(page: Page, rec: LiveRecorder, base_url: str, lang: str) -> None:
    set_theme_mode(page, base_url, "light")
    page.goto(f"{base_url}/adhkar", wait_until="domcontentloaded", timeout=30000)
    wait_app_ready(page)
    enable_semantics(page, timeout_s=4.0)
    page.wait_for_timeout(500)

    rec.start(initial_theme="light")

    rec.cue("١ / ٤", "أذكارك بخطّ مصحفك الموثّق", "آية الكرسي والأذكار الصافية بلا إعلانات")
    rec.hold(2200)

    rec.cue("٢ / ٤", "أكثر بكثير من الصباح والمساء", "٢١ باباً من حصن المسلم ليومك كله")
    rec.tap(199, 85, post_ms=1300)   # Switch to أذكار المساء
    # Scroll horizontal RTL category strip via negative deltaX to reveal الطهارة، المنزل، الصلاة...
    rec.wheel(-460, 0, steps=12, step_ms=40, post_ms=1400, at_x=196, at_y=85)
    rec.wheel(-460, 0, steps=12, step_ms=40, post_ms=1200, at_x=196, at_y=85)
    rec.wheel(920, 0, steps=10, step_ms=32, post_ms=600, at_x=196, at_y=85)

    rec.cue("٣ / ٤", "عدّاد تفاعلي ومصدر صحيح لكل ذكر", "اضغط لحساب التكرار بسكينة ووضوح")
    # Complete Ayah al-Kursi card to advance smoothly to Surah Al-Ikhlas (3x counter!)
    rec.tap(196, 480, post_ms=1100)
    rec.hold(700)
    # Tap Surah Al-Ikhlas counter chip/card twice so viewers watch 3/1 -> 3/2 -> 3/3 live
    rec.tap(196, 520, post_ms=950)
    rec.tap(196, 520, post_ms=950)
    rec.tap(196, 520, post_ms=1200)

    rec.cue("٤ / ٤", "تنقّل سلس بين أذكار اليوم والليلة", "ورد ثابت يرافقك أينما كنت")
    rec.hold(1800)


SCENARIOS = {
    "live-search-mastery": run_search_mastery,
    "live-mushaf-customization": run_mushaf_customization,
    "live-khatma-hifz-contexts": run_khatma_hifz_contexts,
    "live-hadith-library-isnad": run_hadith_library_isnad,
    "live-adhkar-daily-ritual": run_adhkar_daily_ritual,
}


def main() -> None:
    parser = argparse.ArgumentParser(description="Record live Mishkaah Flutter Web demo for Reels.")
    parser.add_argument("--scenario", required=True, choices=list(SCENARIOS.keys()))
    parser.add_argument("--lang", default="ar", choices=["ar", "en"])
    parser.add_argument("--out-dir", required=True)
    parser.add_argument("--url", default=DEFAULT_URL)
    parser.add_argument("--profile", default=DEFAULT_PROFILE)
    parser.add_argument("--fps", type=float, default=26.0)
    args = parser.parse_args()

    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    ffmpeg_bin = find_ffmpeg()

    work_dir = Path(tempfile.mkdtemp(prefix=f"mishkaah-rec-{args.scenario}-{args.lang}-"))
    frames_dir = work_dir / "frames"
    raw_mp4 = out_dir / "app_recording.mp4"
    cues_json = out_dir / "cue_points.json"

    profile_dir = args.profile if args.lang == "ar" else f"{args.profile}_en"

    print(f"Recording {args.scenario} ({args.lang}) from {args.url} ...", flush=True)
    try:
        with sync_playwright() as p:
            ctx = p.chromium.launch_persistent_context(
                profile_dir,
                headless=True,
                viewport={"width": VIEWPORT_W, "height": VIEWPORT_H},
                device_scale_factor=DSF,
                locale="ar" if args.lang == "ar" else "en-US",
                args=[
                    "--disable-dev-shm-usage",
                    "--no-sandbox",
                    "--use-gl=angle",
                    "--use-angle=swiftshader-webgl",
                    "--enable-unsafe-swiftshader",
                ],
            )
            page = ctx.pages[0] if ctx.pages else ctx.new_page()
            page.add_init_script(RIPPLE_INIT_JS)

            rec = LiveRecorder(page, frames_dir, target_fps=args.fps)
            SCENARIOS[args.scenario](page, rec, args.url.rstrip("/"), args.lang)
            ctx.close()

        duration_s = rec.encode(raw_mp4, ffmpeg_bin)
        payload = {
            "scenario": args.scenario,
            "lang": args.lang,
            "url": args.url,
            "width": OUT_W,
            "height": OUT_H,
            "frames_captured": len(rec.frames),
            "duration_s": duration_s,
            "initial_theme": rec.initial_theme,
            "theme_events": rec.theme_events,
            "cues": rec.cues,
            "video_path": str(raw_mp4),
        }
        cues_json.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Recorded {len(rec.frames)} frames ({duration_s:.2f}s) -> {raw_mp4}", flush=True)
        print(f"Cues saved -> {cues_json}", flush=True)
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
