// log.js — the discovery log: every charted world, anomaly and event is
// written here with the mission clock, newest first, capped at 40 entries.

export function createLog() {
  return { entries: [] };
}

export function addLogEntry(log, timeSec, text, kind = 'info') {
  const mm = String(Math.floor(timeSec / 60)).padStart(2, '0');
  const ss = String(Math.floor(timeSec % 60)).padStart(2, '0');
  log.entries.unshift({ time: `${mm}:${ss}`, text, kind });
  if (log.entries.length > 40) log.entries.length = 40;
}

export function recentEntries(log, count) {
  return log.entries.slice(0, count);
}
