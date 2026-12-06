// Each number occupies one or two four-beat measures.
export function replyCounts(number) {
  if (number <= 4) return [number];
  return [number % 4 || 4, 4];
}

export function goalReached(kind, limit, rounds, misses, scores) {
  if (kind === 'rounds') return rounds >= limit;
  if (kind === 'misses') return misses >= limit;
  if (kind === 'gap') {
    const [leader, second] = [...scores].sort((a, b) => b - a);
    return leader - second >= limit;
  }
  return false;
}

// Either physical key may arrive first. Keep the first key's musical timestamp.
export function chordInput(commit, delay = 70) {
  let pending;
  function cancel() {
    if (pending) clearTimeout(pending.timer);
    pending = null;
  }
  function flush() {
    if (!pending) return;
    const { seat, key, time } = pending;
    cancel();
    commit(seat, key, time);
  }
  function press(seat, key, time) {
    if (pending && pending.seat === seat && (pending.key === 4) !== (key === 4)
        && time - pending.time <= delay / 1000) {
      const first = pending;
      cancel();
      commit(seat, (key === 4 ? first.key : key) + 5, first.time);
      return;
    }
    flush();
    pending = {seat, key, time, timer: setTimeout(flush, delay)};
  }
  function release(seat, key) {
    if (pending && pending.seat === seat && pending.key === key) flush();
  }
  return { press, release, cancel, waiting: () => Boolean(pending) };
}

export function hitPoints({seat, actor, caller, target, precise, finished, chorus, challenge}) {
  const nominatedSelf = caller === target && seat === caller;
  const owns = seat === actor;
  return {
    perfect: owns && precise && !nominatedSelf ? 1 : 0,
    base: finished && !nominatedSelf ? (chorus ? 5 : owns ? 10 : 0) : 0,
    bonus: owns && finished && challenge && !nominatedSelf ? 15 : 0
  };
}

export const cpuLevels = [
  null,
  {skip:.09, wrong:.045, jitter:.14},
  {skip:.035, wrong:.018, jitter:.045},
  {skip:.007, wrong:.004, jitter:.037}
];
export function floorLevel(combo) {
  return Number(combo >= 4) + Number(combo >= 10) + Number(combo >= 20) + Number(combo >= 32);
}

// Only a caller who has already named a target can prepare the fourth-beat number.
export function numberLead(beatSeconds) {
  return Math.min(.44, beatSeconds * .70);
}
