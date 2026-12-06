// Presentation clock. The game has already committed all four gains before this runs.
(function (root) {
  'use strict';

  function stopOrder(gains, compact) {
    let elapsed = 40;
    return Object.entries(gains)
      .sort((left, right) => left[1] - right[1])
      .map(([skill, gain]) => {
        const beat = gain === 0 ? 160 : gain <= 4 ? 215 : gain <= 11 ? 350 : gain <= 18 ? 490 : gain <= 35 ? 680 : 920;
        elapsed += compact ? Math.max(65, Math.round(beat * 0.35)) : beat;
        return {skill, gain, at: elapsed};
      });
  }

  const gainBands = [[40,'prism'],[30,'magenta'],[20,'golden'],[16,'ember'],[12,'violet'],
    [8,'azure'],[5,'aqua'],[2,'mint'],[1,'pearl'],[0,'quiet']];
  function gainTier(gain) { return 'gain-' + gainBands.find(([min]) => gain >= min)[1]; }

  function highlight(gain, revival, oldRank, newRank) {
    if (revival) return '復活当たり';
    if (gain >= 40) return '虹の大当たり';
    if (oldRank !== newRank && (newRank === 'SS' || newRank === 'S')) return newRank + 'ランク到達';
    if (gain >= 30) return '特大上乗せ';
    if (gain >= 24) return '金の大当たり';
    return '';
  }
  const tape = [0, 4, 8, 1, 12, 3, 20, 0, 7, 2, 16, 5, 32, 0, 6, 10, 2, 24];
  function strip(values, index) {
    const position = n => 'translateY(' + (-100 * n / values.length) + '%)';
    const html = values.map(value => '<span class="drum-step">+' + value + '</span>').join('');
    return {html: '<div class="drum-tape" aria-hidden="true" style="transform:' + position(index) + '">' + html + '</div>', position};
  }

  function resting(gain) {
    return strip([gain === 0 ? 4 : 0, gain, gain === 1 ? 6 : 1], 1).html;
  }

  // Animate a whole strip past a fixed payline, brake, then spring back a fraction of a stop.
  function spinStrip(view, from, to, duration, lane, reduced) {
    if (reduced || !view.animate) {
      view.innerHTML = '<span class="waiting-digit" aria-hidden="true">···</span>';
      return null;
    }
    const stops = Math.max(3, Math.ceil(duration / 88));
    const values = [2, from];
    for (let i = 0; i < stops; i++) values.push(tape[(i + 5 * lane) % tape.length]);
    values.push(to, 3);
    const end = values.length - 2;
    const roll = strip(values, end);
    view.innerHTML = roll.html;
    return view.firstElementChild.animate([
      {transform: roll.position(1), offset: 0, easing: 'cubic-bezier(.32,0,.62,.92)'},
      {transform: roll.position(1 + (end - 1) * .73), offset: .54, easing: 'cubic-bezier(.12,.52,.22,1)'},
      {transform: roll.position(end + .085), offset: .94, easing: 'ease-out'},
      {transform: roll.position(end)}
    ], {duration});
  }

  function play(cabinet, result, stats, options) {
    const {compact, reduced, tone, grade, labels, done} = options;
    const order = stopOrder(result.gains, compact);
    const cells = new Map(Array.from(cabinet.querySelectorAll('[data-skill]'), el => [el.dataset.skill, el]));
    const jobs = [], animations = [];
    const badge = cabinet.querySelector('.tier');
    const sum = Object.values(stats).reduce((a, b) => a + b, 0);
    const delta = order.reduce((total, entry) => total + entry.gain, 0);
    const ribbon = cabinet.querySelector('.reel-cut');
    // One cut-in per spin. Reserve it for the largest qualifying stop.
    const spotlight = order.slice().reverse().find(({skill,gain}) =>
      highlight(gain, result.revival===skill, grade(stats[skill]-gain), grade(stats[skill])));
    let paid = 0, stopped = 0, closed = false;
    const later = (time, fn) => jobs.push(setTimeout(fn, time));
    const meters = () => {
      cabinet.querySelector('#overallValue').textContent = (sum - delta + paid).toLocaleString('ja-JP');
      cabinet.querySelector('#overallGain').textContent = '+' + paid;
    };
    function land(cell, gain, skill) {
      const view = cell.querySelector('.reelwindow');
      cell.className = 'stat landed ' + gainTier(gain);
      view.innerHTML = resting(gain);
      view.dataset.gain = gain;
      view.setAttribute('aria-label', labelsForGain(gain));
      cell.querySelector('.reeltotal b').textContent = stats[skill];
      const oldGrade = cell.querySelector('.skill-grade');
      const rank = grade(stats[skill]);
      if (spotlight?.skill === skill) {
        ribbon.className = 'reel-cut ' + gainTier(gain);
        ribbon.querySelector('strong').textContent = highlight(gain,result.revival===skill,oldGrade.textContent,rank);
        ribbon.querySelector('small').textContent = labels[skill] + ' +' + gain;
        ribbon.hidden = false;
      }
      if (rank !== oldGrade.textContent) {
        oldGrade.textContent = rank;
        oldGrade.className = 'skill-grade grade-' + rank + ' rank-up';
        oldGrade.setAttribute('aria-label', '能力ランク ' + rank);
      }
      stopped++;
      paid += gain;
      meters();
      badge.textContent = stopped + ' / ' + order.length + ' 停止';
      tone(gain, stopped);
    }

    function finish() {
      if (closed) return;
      closed = true;
      jobs.forEach(clearTimeout);
      animations.forEach(anim => anim?.cancel());
      cabinet.classList.remove('rolling');
      done(); // Restore a single canonical render, including any skipped stops.
    }

    meters();
    badge.className = 'tier';
    badge.textContent = '0 / ' + order.length + ' 停止';
    cabinet.classList.add('rolling');
    let last = order.at(-1).at;
    for (const [lane, {skill, gain, at}] of order.entries()) {
      const cell = cells.get(skill);
      const view = cell.querySelector('.reelwindow');
      const tease = !compact && !reduced && skill === result.revival && gain >= 19;
      const rollUntil = tease ? Math.max(180, at - 330) : at;
      cell.className = 'stat spinning';
      view.setAttribute('aria-label', '回転中');
      animations.push(spinStrip(view, Number(view.dataset.gain) || 0, tease ? 0 : gain, rollUntil, lane, reduced));
      if (tease) {
        later(rollUntil, () => {
          cell.className = 'stat provisional';
          view.innerHTML = resting(0);
          view.setAttribute('aria-label', '仮停止、プラス0');
          badge.textContent = '仮停止';
          tone(0, 0);
        });
        later(at + 40, () => {
          cell.className = 'stat spinning second-wind';
          view.setAttribute('aria-label', '再始動');
          badge.textContent = '再始動';
          tone(12, 1);
          animations.push(spinStrip(view, 0, gain, 610, lane + 1, false));
        });
        last = Math.max(last, at + 650);
        later(at + 650, () => land(cell, gain, skill));
      } else {
        later(at, () => land(cell, gain, skill));
      }
    }
    later(last + (spotlight ? (compact ? 325 : 860) : (compact ? 140 : 395)), finish);
    return finish;
  }
  function labelsForGain(gain) { return '上昇値 プラス' + gain; }

  const api = {stopOrder, resting, play, labelsForGain, gainTier, highlight};
  root.ArcadeReels = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
