'use strict';

// Shared by both renderer windows and the Node test suite.
const Timer = (() => {
  const MINUTE = 60000;

  function total(active) {
    return active.reduce((sum, p) => sum + p.minutes, 0);
  }

  // Whole minutes belong to the configured phases. A manually selected
  // deadline can leave a fraction of a minute, assigned to the last phase.
  function position(active, elapsed, duration) {
    let start = 0;
    for (const [index, phase] of active.entries()) {
      const end = index === active.length - 1 ? duration : start + phase.minutes * MINUTE;
      if (elapsed < end) {
        return { index, progress: (elapsed - start) / (end - start), remaining: end - elapsed };
      }
      start = end;
    }
    return { index: -1, progress: 1, remaining: 0 };
  }

  // Largest remainders with a lower bound for each phase. Allocate only
  // after checking feasibility, so rejected edits never mutate the program.
  function redistribute(active, duration, elapsed = 0) {
    const budget = Math.floor(duration / MINUTE);
    if (!active.length || !Number.isSafeInteger(budget) || duration <= elapsed) return false;
    let completed = 0;
    const pending = [];
    for (const [i, phase] of active.entries()) {
      if (i < active.length - 1 && (completed + phase.minutes) * MINUTE <= elapsed) {
        completed += phase.minutes;
      } else {
        const minimum = pending.length ? 1 : Math.floor(elapsed / MINUTE) - completed + 1;
        pending.push({ phase, minimum });
      }
    }
    let available = budget - completed;
    if (pending.reduce((sum, p) => sum + p.minimum, 0) > available) return false;
    while (pending.length) {
      const weight = pending.reduce((sum, p) => sum + p.phase.minutes, 0);
      for (const item of pending) item.share = available * item.phase.minutes / weight;
      const fixed = pending.findIndex(p => p.share < p.minimum);
      if (fixed === -1) break;
      const [item] = pending.splice(fixed, 1);
      item.phase.minutes = item.minimum;
      available -= item.minimum;
    }
    for (const item of pending) {
      item.phase.minutes = Math.floor(item.share);
      item.remainder = item.share - item.phase.minutes;
      available -= item.phase.minutes;
    }
    pending.sort((a, b) => b.remainder - a.remainder);
    for (let i = 0; i < available; i++) pending[i].phase.minutes++;
    return true;
  }

  function arcAngle(phase, last, duration, offset) {
    return last ? 360 - offset : phase.minutes * MINUTE / duration * 360;
  }

  function visualEnd(end, transition, now) {
    if (!transition) return end;
    const t = Math.max(0, Math.min((now - transition.start) / 10000, 1));
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    return transition.from + (end - transition.from) * eased;
  }

  function format(ms) {
    const seconds = Math.ceil(Math.max(0, ms) / 1000);
    return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  }

  return { arcAngle, MINUTE, total, position, redistribute, visualEnd, format };
})();

if (typeof module !== 'undefined') module.exports = Timer;
