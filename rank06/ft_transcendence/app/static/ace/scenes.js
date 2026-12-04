// Each event has its own visual grammar. No presentation function consumes game RNG.
(function (root) {
  'use strict';
  const safe = text => String(text ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const frame = (view, html, options = {}) => ({view, html, ...options});
  const button = text => '<button class="scene-action" data-ui="sceneNext">' + safe(text) + '</button>';

  function scoreDigits(score) {
    return String(score).padStart(3,'0').split('').map((digit, lane) => {
      const target = Number(digit);
      const cells = Array.from({length:8}, (_, i) => '<i>' + ((target + i + 3) % 10) + '</i>').join('');
      return '<span class="score-column" aria-hidden="true"><span class="score-dial" style="--duration:' + (320 + lane*197) + 'ms">' + cells + '</span></span>';
    }).join('');
  }

  function examFrames(exam, campus, bsq) {
    const first = !exam.final && exam.day === 8;
    const tokyo = first && campus === '42 Tokyo' && (!('flavor' in exam) || exam.flavor==='momotaro');
    const name = exam.final ? 'FINAL EXAM' : 'EXAM ' + String(exam.day / 8 - 1).padStart(2, '0');
    const setting = tokyo ? '試験前の静けさに、突然「桃太郎」が流れた。隣と目が合って笑う。そろそろログインの時間だ。'
      : exam.final ? '最後の提出が受理された。席に座ったまま、採点を待つ。'
      : exam.day === 16 && campus === '42 Tokyo' && (!('flavor' in exam) || exam.flavor==='lunch') ? '試験前、同期と都庁の食堂へ。窓の外は一面の雲。「晴れてたら、校舎も見えたかな」'
      : first ? 'いつもの席が、今日だけ試験会場になる。' : '提出完了。手をキーボードから離して採点を待つ。';
    function consoleView(scored) {
      const digits = scored ? scoreDigits(exam.score) : '–––';
      const distinction = scored && exam.score>=90 ? '<span class="bonus-stamp exam-honors">' + (exam.score===100 ? '満点！' : '90点突破') + '</span>' : '';
      return '<section class="exam-console"><header><b>' + name + '</b><span>' + safe(campus) + '</span></header>' +
        '<p class="exam-prompt"><i>›</i> ' + (scored ? 'grade complete' : 'grading submission<span class="cursor">_</span>') + '</p>' +
        '<div class="exam-score"><strong role="img" aria-label="' + (scored ? exam.score + '点' : '採点中') + '">' + digits +  '</strong><small>/ 100</small>' + distinction + '</div>' +
        '<div class="exam-lines" aria-hidden="true"></div><p class="exam-story">' + safe(setting) + '</p>' +
        (bsq?.attempted ? '<small class="bsq-slip">BSQ　' + (bsq.pass ? '提出・合格' : '時間切れで未完成') + '</small>' : '') + '</section>';
    }
    return [frame('exam', consoleView(false), {ms:620, transient:true, sound:tokyo ? 'tokyo' : 'key'}),
      frame('exam', consoleView(true), {ms:tokyo ? 2050 : 1400, sound:exam.score>=90?'clear':'silver'})];
  }

  function rushFrames(label, overdrive) {
    const scene = ready => '<section class="rush-marquee"><div class="rush-grid" aria-hidden="true"></div><p class="rush-head">' + safe(label) + '　／　チーム提出</p>' +
      '<div class="crew-board" aria-label="' + (ready ? '3人' : '2人') + '提出">' +
      ['実装', 'テスト', 'レビュー'].map((role, i) => '<div class="' + (ready || i < 2 ? 'on' : 'standby') + '"><i></i><b>' + role + '</b></div>').join('') + '</div>' +
      '<h2 class="rush-word">' + (ready ? (overdrive ? 'OVERDRIVE' : 'ALL GREEN') : 'あと一人。') + '</h2>' +
      '<p class="rush-caption">' + (ready ? (overdrive ? '最後のテストも通った。次の2回は確変！' : '最後のテストが通った。三人そろって提出！') : 'テスト担当のターミナルに、最後の一行が流れる。') + '</p></section>';
    const rows = [];
    if (overdrive) rows.push(frame('rush-pending',scene(false),{ms:660,transient:true,sound:'drop'}));
    rows.push(frame(overdrive ? 'overdrive' : 'rush-clear',scene(true),{ms:overdrive ? 1400 : 850,sound:overdrive ? 'rainbow' : 'silver'}));
    return rows;
  }

  function admissionFrames(s) {
    const pass = s.piscineResult.pass;
    const closed = '<section class="mail-desk"><div class="envelope"><div class="fold"></div><div class="wax">42</div>' +
      '<p>Piscine 選考結果在中<br><b>' + safe(s.campus) + '　受験者の方へ</b></p></div>' + button('封を開ける') + '</section>';
    const letter = '<article class="admission-sheet ' + (pass ? 'accepted' : 'declined') + '"><header><b>' + safe(s.campus) + '</b><span>ADMISSIONS</span></header>' +
      '<p>28日間を泳ぎきったあなたへ</p><h2>Piscine 選考結果</h2><p>入学審査の結果をお知らせします。</p><div class="admission-stamp">' + (pass ? '合格' : '不合格') + '</div>' +
      '<p>' + (pass ? '最初の課題はLibftです。クラスタでまた会いましょう。' : '今回の選考はここまでです。仲間と書いたコードも、最後まで直せなかったバグも、この28日間の記録に残ります。') +
      '</p><footer>最終Exam　<strong>' + s.piscineResult.exam + '</strong> 点</footer>' + button(pass ? '合格通知をしまう' : 'この人生を振り返る') + '</article>';
    return [frame('envelope',closed,{action:true, sound:'mail'}), frame('letter',letter,{action:true,sound:pass?'clear':'fail'})];
  }

  function discordFrame() {
    return frame('archive',
      '<section class="chat-wall"><header><span>#</span><div><small>42 TOKYO　同期の部屋</small><h2>piscine-最終日</h2></div></header>' +
      '<p><b>となりの席</b>「この部屋、あと少しで爆破だって。連絡先交換しとこ」</p><p><b>Rushのチームメイト</b>「おつかれ！　……で、次どこに集合する？」</p>' +
      '<div class="channel-off"><i></i> チャンネルが閉じられました</div><p class="chat-after">返事のかわりに、隣の席から手が振られた。</p>' +
      button('選考結果へ') + '</section>',{ms:4200,sound:'mail'});
  }

  function reviewFrames(l) {
    const r = l.review, bh = Math.max(0,r.bhAfter);
    const label = r.phase === 'core' ? 'CIRCLE ' + r.index : 'RNCP ' + (r.index >= 3 ? '8' : '7');
    const degrees = {'COMMON CORE CLEAR':'Common Core 修了','RNCP LEVEL 7':'RNCP Level 7 達成','RNCP LEVEL 8':'RNCP Level 8 達成'};
    const award = degrees[l.milestone];
    const question = l.event?.correct === undefined ? '' : '<p class="peer-answer"><b>口頭説明　' + (l.event.correct ? '正解' : '要確認') + '</b><br>' + safe(l.event.text) + '</p>';
    const lastMinute = r.pass && r.bhBefore>0 && r.bhBefore<=14;
    function paper(stamped) {
      const next = bh === 0 ? '期限の判定へ' : r.pass ? '次へ進む' : '修正に戻る';
      return '<article class="evaluation-sheet"><div class="paper-tear"></div><header>' + label + '　／　PEER EVALUATION</header><h2>' + safe(r.name || '最終レビュー') +
        '</h2><div class="paper-line"></div>' + question + '<div class="review-ink ' + (stamped ? r.pass ? 'ok' : 'retry' : 'waiting') + '">' +
        (stamped ? r.pass ? 'VALIDATED' : '要修正' : '採点中') + '</div><p>' + safe(stamped ? r.pass ? 'レビュワーが評価を確定しました。' : r.reason || '指摘を確認してもう一度提出しよう。' : 'レビュワーが評価シートを記入しています。') +
         '</p>' + (stamped && lastMinute ? '<span class="bonus-stamp last-call">締切直前の合格</span>' : '') + '<footer>' + (award && stamped ? '<strong class="degree-seal">' + award + '</strong>' : 'Black Holeまで <b>' + bh + '</b> 日') + '</footer>' + (stamped ? button(award ? '次へ進む' : next) : '') + '</article>';
    }
    return [frame('review',paper(false),{ms:480,transient:true}),frame('review',paper(true),{action:!!award || !r.pass,ms:lastMinute?2200:1600,sound:r.pass?'stamp':'fail'})];
  }

  function horizon(l, s) {
    const rescue = l.event?.title === 'LIFESAVER';
    const alumni = s.core?.rank >= 7;
    return frame('horizon','<section class="orbit"><div class="orbit-rings" aria-hidden="true"></div><div class="orbit-type"><p>BLACK HOLE</p><h2>' +
      (rescue ? '期限延長' : alumni ? 'Alumni' : '期限到達') + '</h2><strong>' +
      (rescue ? safe(l.event.text) : alumni ? 'Common Coreの修了記録を持って、次の道へ。' : '最後の提出は、締切に間に合わなかった。') +
      '</strong>' + button(rescue ? 'クラスタに戻る' : '進路を見る') + '</div></section>',{action:true,sound:rescue?'clear':'drop'});
  }

  function frames(s,l) {
    const rows = [];
    if (l.exam) rows.push(...examFrames(l.exam,s.campus,l.bsq));
    if (l.type === 'rushResult' && (l.overdrive || !l.autoRole)) rows.push(...rushFrames('RUSH ' + String(s.turns / 2 - 1).padStart(2,'0'),l.overdrive));
    if (l.exam?.final) {
      if (s.campus === '42 Tokyo' && s.piscineResult.archive!==false) rows.push(discordFrame());
      rows.push(...admissionFrames(s));
    } else if (l.review) rows.push(...reviewFrames(l));
    if (l.event?.title === 'LIFESAVER' || s.done?.result === 'BLACK HOLE' ||
        (s.phase === 'end' && s.rncp && s.rncp.stage < 5)) rows.push(horizon(l,s));
    if (l.rarity === 'rainbow' && !l.overdrive && !l.medal && !l.exam?.final && !l.review) {
      rows.push(frame('awakening','<section class="limit-break"><div class="prism-fan"></div><p>LIMIT BREAK</p><h2>虹覚醒</h2><strong>次の2回は確変</strong></section>',{ms:1150,sound:'rainbow'}));
    }
    return rows;
  }

  function play(host, sequence, {compact, sound, done}) {
    const pages = compact ? sequence.filter(s => !s.transient) : sequence;
    host.classList.toggle('quick-stage',compact);
    let page = -1, timer, ended = false;
    host.hidden = false;
    host.setAttribute('role','dialog');
    host.setAttribute('aria-modal','true');
    host.setAttribute('aria-label','イベント演出');
    host.innerHTML = '<button class="stage-skip" data-ui="skipCinema">演出をスキップ</button><div class="stage-surface" aria-live="polite"></div>';
    const surface = host.querySelector('.stage-surface');
    function finish() {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      host.hidden = true;
      host.replaceChildren();
      delete host.dataset.scene;
      done();
    }
    function next() {
      if (ended) return;
      clearTimeout(timer);
      const current = pages[++page];
      if (!current) return finish();
      host.dataset.scene = current.view;
      surface.innerHTML = current.html;
      if (current.sound) sound(current.sound);
      const focus = surface.querySelector('[data-ui="sceneNext"]') || host.querySelector('.stage-skip');
      focus.focus({preventScroll:true});
      if (!current.action) timer = setTimeout(next, compact ? Math.min(750,current.ms) : current.ms);
    }
    next();
    return {next,finish};
  }

  root.CampusStage = {frames, play, examFrames, rushFrames, admissionFrames, reviewFrames};
  if (typeof module === 'object' && module.exports) module.exports = root.CampusStage;
})(globalThis);
