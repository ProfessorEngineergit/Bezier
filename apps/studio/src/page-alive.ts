/**
 * Tells the desktop shell once a second that the page still runs. When the page's script thread is
 * stuck, these stop, and the shell asks natively whether to wait or reload (`watchdog.rs`), since
 * the page itself can then show nothing.
 */

import { invoke, isTauri } from '@tauri-apps/api/core';

export function sayAlive(): void {
  if (!isTauri()) return;
  // A hidden page's timers are held back by the system (a locked screen, another Space), so it
  // says it is hidden rather than fall silent, and speaks at once when it is shown again.
  const say = () =>
    invoke('page_alive', { hidden: document.visibilityState === 'hidden' }).catch(() => undefined);
  window.setInterval(say, 1000);
  document.addEventListener('visibilitychange', say);
}
