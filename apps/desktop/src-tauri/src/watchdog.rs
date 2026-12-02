//! Notices when the page stops answering: its script thread is stuck, so nothing on the page can
//! draw or take a click, not even the canvas's question about slow work (`SlowWork.tsx`). The page
//! says it is alive once a second (`page-alive.ts`). After ten seconds without a word, while the
//! window is in front, a native dialog offers to keep waiting or to reload; after Wait it asks
//! again after twice as long. Projects are journaled on every change, so reloading loses nothing.
//! The page comes back at the library with `#recovered`, as after a crash (`crash.rs`), so a
//! project that hangs is not opened again by itself.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::{Manager, WebviewWindow};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};

/// Silence before asking: where attention leaves a task (Nielsen's response-time limits), the same
/// as for a stuck step in the geometry engine (`slow-work.ts`).
const SILENT: Duration = Duration::from_secs(10);
/// A tick of the watch that took this long means the watch itself was not running: the machine
/// slept, or the system held the whole app back. The page could not speak meanwhile either, so
/// that time says nothing about it.
const PAUSED: Duration = Duration::from_secs(3);

/// When the page last said it was alive (none until it first does, and again after a reload), and
/// whether it last said it is hidden.
#[derive(Default)]
pub struct Heartbeat(Mutex<Beat>);

#[derive(Default)]
pub struct Beat {
    last: Option<Instant>,
    hidden: bool,
}

/// A hidden page (a locked screen, another Space, a covered window) has its timers held back by
/// the system and cannot keep time, so it says so and is not waited on until it speaks again.
#[tauri::command]
pub fn page_alive(beat: tauri::State<'_, Heartbeat>, hidden: Option<bool>) {
    if let Ok(mut now) = beat.0.lock() {
        now.last = Some(Instant::now());
        now.hidden = hidden.unwrap_or(false);
    }
}

/// Whether the page has been silent for `limit`, counted from its last word, from when the window
/// came to the front, or from the person's last Wait, whichever is latest.
fn silent_too_long(
    now: Instant,
    last: Instant,
    in_front_since: Instant,
    answered: Option<Instant>,
    limit: Duration,
) -> bool {
    let from = answered.unwrap_or(last).max(last).max(in_front_since);
    now.saturating_duration_since(from) >= limit
}

pub fn watch(window: WebviewWindow) {
    std::thread::spawn(move || {
        // Time behind other windows or minimised does not count: the system slows a page's timers
        // there, and nobody is waiting on it.
        let mut in_front_since: Option<Instant> = None;
        let mut limit = SILENT;
        let mut answered: Option<Instant> = None;
        let mut tick = Instant::now();
        loop {
            std::thread::sleep(Duration::from_secs(1));
            let woke = Instant::now();
            let paused = woke.saturating_duration_since(tick) >= PAUSED;
            tick = woke;
            if paused {
                in_front_since = None;
            }
            let in_front = window.is_visible().unwrap_or(false)
                && !window.is_minimized().unwrap_or(true)
                && window.is_focused().unwrap_or(false);
            let now = Instant::now();
            if !in_front {
                in_front_since = None;
                continue;
            }
            let Some(last) = window.state::<Heartbeat>().0.lock().ok().and_then(|beat| {
                if beat.hidden {
                    None
                } else {
                    beat.last
                }
            }) else {
                in_front_since = None;
                continue;
            };
            let since = *in_front_since.get_or_insert(now);
            // The page spoke since the last answer: the next silence is judged afresh.
            if answered.is_some_and(|at| last > at) {
                limit = SILENT;
                answered = None;
            }
            if !silent_too_long(now, last, since, answered, limit) {
                continue;
            }
            let reload = window
                .app_handle()
                .dialog()
                .message(
                    "Bezier has not answered for a while. Your work is saved with every change, \
                     so reloading loses nothing; the project opens again from the start page.",
                )
                .title("Bezier is not responding")
                .buttons(MessageDialogButtons::OkCancelCustom(
                    "Reload".into(),
                    "Wait".into(),
                ))
                .blocking_show();
            if reload {
                if let Ok(mut beat) = window.state::<Heartbeat>().0.lock() {
                    *beat = Beat::default();
                }
                if let Ok(mut url) = window.url() {
                    url.set_fragment(Some("recovered"));
                    let _ = window.navigate(url);
                }
                limit = SILENT;
                answered = None;
            } else {
                limit *= 2;
                answered = Some(Instant::now());
            }
            in_front_since = None;
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    const S: fn(u64) -> Duration = Duration::from_secs;

    #[test]
    fn asks_after_ten_silent_seconds_in_front() {
        let t = Instant::now();
        assert!(!silent_too_long(t + S(9), t, t, None, SILENT));
        assert!(silent_too_long(t + S(10), t, t, None, SILENT));
    }

    #[test]
    fn time_behind_other_windows_does_not_count() {
        let t = Instant::now();
        // Silent for a minute, but in front only for five seconds of it.
        assert!(!silent_too_long(t + S(60), t, t + S(55), None, SILENT));
    }

    #[test]
    fn after_wait_asks_again_after_twice_as_long() {
        let t = Instant::now();
        let answered = Some(t + S(10));
        assert!(!silent_too_long(t + S(29), t, t, answered, SILENT * 2));
        assert!(silent_too_long(t + S(30), t, t, answered, SILENT * 2));
    }
}
