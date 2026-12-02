/**
 * Tells the desktop shell once a second that the page still runs. When the page's script thread is
 * stuck, these stop, and the shell asks natively whether to wait or reload (`watchdog.rs`), since
 * the page itself can then show nothing.
 */

import { invoke, isTauri } from '@tauri-apps/api/core';

export function sayAlive(): void {
  if (!isTauri()) return;
  window.setInterval(() => {
    invoke('page_alive').catch(() => undefined);
  }, 1000);
}
