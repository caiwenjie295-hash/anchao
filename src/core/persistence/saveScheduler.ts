const pendingSaveFlushers = new Set<() => void>();
let lifecycleFlushInstalled = false;

function flushPendingSaves(): void {
  // A save listener can schedule a new edit during the flush.
  for (const flush of [...pendingSaveFlushers]) flush();
}

function installSaveLifecycleFlush(): void {
  if (lifecycleFlushInstalled || typeof window === 'undefined' || typeof document === 'undefined') return;
  lifecycleFlushInstalled = true;
  window.addEventListener('pagehide', flushPendingSaves);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingSaves();
  });
}

/** Each game owns its own timer. A lifecycle flush drains only outstanding edits. */
export class SaveScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly persist: () => void) {}

  defer(): void {
    this.cancel();
    installSaveLifecycleFlush();
    pendingSaveFlushers.add(this.flush);
    this.timer = setTimeout(this.flush, 300);
  }

  cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    pendingSaveFlushers.delete(this.flush);
  }

  private flush = (): void => {
    if (this.timer === null) return;
    this.cancel();
    this.persist();
  };
}
