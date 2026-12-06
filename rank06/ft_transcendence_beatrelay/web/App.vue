<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import Stage from './Stage.vue';
import Setup from './Setup.vue';
import Info from './Info.vue';
import Scores from './Scores.vue';
import { colors } from './art.js';
import { beatMs, nextSeat, required } from '../shared/game.js';
import { offline, useRelay } from './useRelay.js';
import { unlock } from './sound.js';

const relay = useRelay();
const { user, room, game, mode, you, now, status, error, muted, localHistory } = relay;
const names = ref(['ソラ', 'ミミ', 'ポン', 'スイ']),
  size = ref(2),
  bpm = ref(84);
const dialog = ref(null),
  modal = ref(''),
  example = ref(2);
const readPage = () =>
  ['stats', 'privacy', 'terms'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'arena';
const page = ref(readPage());
const isLive = computed(() => game.value && game.value.phase !== 'end');
const isPaused = computed(
  () =>
    room.value &&
    (status.value !== '接続済み' || room.value.paused !== null || now.value < room.value.resumeUntil)
);
const isTurn = computed(
  () => isLive.value && !isPaused.value && game.value.actor === you.value && game.value.phase !== 'intro'
);
const people = computed(
  () =>
    game.value?.players ||
    room.value?.people ||
    (mode.value === 'couch'
      ? names.value.slice(0, size.value)
      : [names.value[0], names.value[0] === 'ミミ' ? 'モモ' : 'ミミ']
    ).map((n, i) => ({ name: n || i + 1 + 'P' }))
);
const beat = computed(() => {
  if (!isLive.value || isPaused.value) return -1;
  const n = Math.floor((now.value - game.value.start + 30) / beatMs(game.value));
  return n >= 0 && n < 4 ? n : -1;
});
const progress = computed(() => {
  if (!isLive.value || isPaused.value) return 0;
  return Math.max(0, Math.min(100, (100 * (now.value - game.value.start)) / (4 * beatMs(game.value))));
});
const reason = {
  timing: '拍からタイミングがずれました',
  wrong: '押す操作が違いました',
  rest: '休みの拍で押しました',
  late: '必要な拍で入力がありませんでした',
  leave: 'ルームから退出しました',
  disconnect: '接続の復帰が間に合いませんでした'
};
const title = computed(() => {
  const g = game.value;
  if (!g) return room.value ? 'メンバーを待っています' : 'スタンバイ';
  if (g.phase === 'end') return g.players[g.winner].name + 'の勝利！';
  if (isPaused.value)
    return room.value.paused !== null || status.value !== '接続済み'
      ? '再接続を待っています'
      : 'まもなく再開';
  const name = g.players[g.actor].name;
  if (g.phase === 'intro') return name + 'からスタート';
  if (g.phase === 'call') return name + 'のコール';
  return name + ' × ' + g.count + ' 回';
});
const stageLabel = computed(() => {
  const phase = game.value?.phase;
  return (
    { intro: 'COUNT IN', call: 'CALL', reply: 'RESPONSE', end: 'RESULT' }[phase] ||
    (room.value ? 'LOBBY' : 'STAND BY')
  );
});
const tip = computed(() => {
  const g = game.value;
  if (!g)
    return room.value
      ? '全員がそろったらホストがスタート。'
      : '「' +
          example.value +
          '回」と呼ばれたら、' +
          ['4拍目', '3・4拍目', '2〜4拍目', 'すべての拍'][example.value - 1] +
          'で返します。';
  if (g.phase === 'end') return g.last ? g.players[g.last.seat].name + '：' + reason[g.last.reason] : '';
  if (isPaused.value)
    return room.value.paused !== null
      ? '接続が戻ると再開します。猶予は25秒です。'
      : 'ビートが戻るまで待ちましょう。';
  if (g.phase === 'intro') return '4拍数えて、コールに入ります。';
  if (g.phase === 'call') {
    if (g.target !== null) return g.players[g.target].name + 'を指名。4拍目に1〜4で回数を選びます。';
    return '3拍目で相手を指名。4拍目で回数を選びます。';
  }
  return g.count === 4
    ? '4拍すべてで、1回ずつ名前を返します。'
    : 5 - g.count + '拍目から、1拍ずつ名前を返します。';
});
const speech = computed(() => {
  const g = game.value;
  if (!g || isPaused.value || !g.mask) return '';
  const b = 31 - Math.clz32(g.mask);
  if (now.value > g.start + (b + 0.7) * beatMs(g)) return '';
  if (g.phase === 'reply') return g.players[g.actor].name + '！';
  if (g.phase === 'call') return b === 2 ? g.players[g.target].name + '！' : g.count + '！';
  return '';
});
function padLabel(i) {
  const g = game.value;
  if (!g) return room.value ? '待機' : i >= 4 - example.value ? people.value[0]?.name || '名前' : '休み';
  if (g.phase === 'intro') return ['いち', 'に', 'さん', 'よん'][i];
  if (g.phase === 'end') return '—';
  const kind = required(g, i);
  if (kind === 'name') return g.target === null ? '指名' : g.players[g.target].name;
  if (kind === 'number') return g.count ? g.count + '回' : '回数';
  if (kind === 'tap') return g.players[g.actor].name;
  return '休み';
}
function playableSpace() {
  const g = game.value;
  if (!isTurn.value) return;
  if (g.phase === 'call') relay.action('name', nextSeat(g));
  else relay.action('tap');
}
function keydown(e) {
  if (
    e.repeat ||
    e.isComposing ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    dialog.value?.open ||
    page.value !== 'arena' ||
    !isTurn.value ||
    ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)
  )
    return;
  if (e.code === 'Space') {
    e.preventDefault();
    playableSpace();
    return;
  }
  const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
  if (digit) {
    e.preventDefault();
    relay.action('number', Number(digit[1]));
    return;
  }
  const i = ['KeyA', 'KeyS', 'KeyD', 'KeyF'].indexOf(e.code);
  if (i >= 0 && game.value.phase === 'call') {
    e.preventDefault();
    relay.action('name', i);
  }
}
function navigate() {
  if(readPage()==='arena' && location.pathname==='/account'){location.replace('/online');return;}
  page.value = readPage();
}
async function show(kind) {
  modal.value = kind;
  await nextTick();
  if (!dialog.value.open) dialog.value.showModal();
}
function close() {
  dialog.value.close();
  modal.value = '';
}
function leaveNow() {
  if (dialog.value?.open) close();
  relay.leave();
}
function again() {
  const g = game.value;
  relay.startLocal(
    g.players.map((p) => p.name),
    g.bpm,
    mode.value
  );
}
watch([page, modal], ([p, m]) => relay.hold('overlay', p !== 'arena' || !!m));
watch(
  () => !!game.value,
  async (started) => {
    if (started && matchMedia('(max-width:730px)').matches) {
      await nextTick();
      document.querySelector('.console')?.scrollIntoView({ block: 'start' });
    }
  }
);
onMounted(() => {
  navigate();
  window.addEventListener('keydown', keydown);
  window.addEventListener('hashchange', navigate);
});
onUnmounted(() => {
  window.removeEventListener('keydown', keydown);
  window.removeEventListener('hashchange', navigate);
});
</script>
<template>
  <header class="topbar">
    <div class="topinner">
      <a href="#arena" class="brand" aria-label="BEAT RELAY ホーム"
        ><span class="brand-symbol" aria-hidden="true"><i></i><i></i><i></i><i></i></span>BEAT
        <em>RELAY</em></a
      >
      <nav aria-label="メイン">
        <a href="#arena" :class="{ selected: page === 'arena' }">アリーナ</a
        ><a href="#stats" :class="{ selected: page === 'stats' }">戦績</a>
      </nav>
      <div class="top-tools">
        <button class="sound" :aria-pressed="!muted" @click="relay.toggleSound">
          <span aria-hidden="true">♪</span> 音 {{ muted ? 'OFF' : 'ON' }}</button
        ><button class="help" @click="show('guide')"><b>?</b><span> 遊び方</span></button>
      </div>
    </div>
  </header>
  <main class="wrap">
    <template v-if="page === 'arena'">
      <div class="page-head">
        <div>
          <h1>リズムアリーナ<span class="title-dot">.</span></h1>
          <p>相手を呼んで、4拍でこたえるリズムゲーム。</p>
        </div>
        <div class="meter-art" aria-hidden="true">
          <i
            v-for="(h, i) in [2, 4, 7, 5, 3, 6, 8, 4, 2, 5, 3, 1]"
            :key="i"
            :style="{ height: h * 4 + 'px' }"
          ></i>
        </div>
      </div>
      <div class="layout">
        <section class="console" aria-label="ゲーム盤">
          <div class="display">
            <div class="display-head">
              <span class="stage-status"><i></i>{{ stageLabel }}</span
              ><span class="stage-tempo">♩ {{ game?.bpm || room?.bpm || bpm }} <small>BPM</small></span>
            </div>
            <Stage
              :people="people"
              :actor="game?.actor ?? -1"
              :you="you ?? -1"
              :target="game?.target ?? -1"
              :active="!!isLive"
              :intro="game?.phase === 'intro'"
              :ended="game?.phase === 'end'"
              :can-choose="!!isTurn && game.phase === 'call'"
              :beat="beat"
              :speech="speech"
              :winner="game?.winner ?? -1"
              @choose="(i) => relay.action('name', i)"
            />
            <div v-if="game || room" class="live-caption" aria-live="polite">
              <strong>{{ title }}</strong
              ><span v-if="game && isLive">{{
                room?.you === -1
                  ? '観戦中'
                  : mode === 'couch'
                    ? '対面対戦'
                    : isTurn
                      ? 'あなたの番'
                      : '待機中'
              }}</span>
            </div>
          </div>
          <div class="lane">
            <div class="lane-head">
              <h2><span class="pad-icon" aria-hidden="true">⠿</span>ビートパッド</h2>
              <span class="time-sign">4 / 4</span>
            </div>
            <div class="pads" aria-label="4拍の譜面">
              <div
                v-for="(_, i) in 4"
                :key="i"
                class="pad"
                :class="{
                  lit: beat === i,
                  hit: game && game.mask & (1 << i),
                  note: padLabel(i) !== '休み' && padLabel(i) !== '—'
                }"
              >
                <small>BEAT</small><strong>0{{ i + 1 }}</strong
                ><span>{{ padLabel(i) }}</span
                ><i></i>
              </div>
            </div>
            <div v-if="isLive" class="bar-progress"><i :style="{ width: progress + '%' }"></i></div>
            <p class="lane-tip" aria-live="polite"><b aria-hidden="true">♪</b>{{ tip }}</p>
            <div v-if="!game && !room" class="example-pick">
              <span>返し方の見本</span
              ><button v-for="n in 4" :key="n" :aria-pressed="example === n" @click="example = n">
                {{ n }}回
              </button>
            </div>
            <div v-if="game && isLive && game.phase !== 'intro' && room?.you !== -1" class="controls">
              <button class="action-pad" :disabled="!isTurn" @click="playableSpace">
                {{ game.phase === 'reply' ? '名前を返す' : '相手を呼ぶ' }} <kbd>Space</kbd>
              </button>
              <div v-if="game.phase === 'call'" class="numbers" aria-label="4拍目の回数">
                <button
                  v-for="n in 4"
                  :key="n"
                  :disabled="!isTurn"
                  :aria-label="n + '回指定'"
                  @click="relay.action('number', n)"
                >
                  {{ n }}
                </button>
              </div>
            </div>
          </div>
        </section>
        <aside>
          <Setup
            v-if="!game && !room"
            :relay="relay"
            :names="names"
            :size="size"
            :bpm="bpm"
            @tempo="(n) => (bpm = n)"
            @size="(n) => (size = n)"
            @name="(i, v) => (names[i] = v)"
          />
          <section v-else class="card setup active-panel">
            <h2 class="side-title">
              {{ game?.phase === 'end' ? 'リザルト' : room ? 'ルーム' : '練習ステージ' }}
            </h2>
            <div v-if="room" class="room-code">
              <small>ルームコード</small><strong>{{ room.code }}</strong
              ><span>観戦 {{ room.spectators }}人</span>
            </div>
            <p v-if="game?.phase === 'end'" class="winner">{{ title }}</p>
            <ul class="roster">
              <li v-for="(p, i) in people" :key="i">
                <i :style="{ background: colors[i] }"></i><b>{{ p.name }}</b
                ><small>{{
                  p.alive === false
                    ? '脱落'
                    : game?.winner === i
                      ? '勝者'
                      : room?.people[i]?.online === false
                        ? '再接続中'
                        : !game && i === 0
                          ? 'ホスト'
                          : mode === 'cpu' && i === 1
                            ? 'CPU'
                            : room?.you === i || (mode === 'cpu' && i === 0)
                              ? 'あなた'
                              : i + 1 + 'P'
                }}</small>
              </li>
            </ul>
            <p v-if="game" class="small">
              {{ game.relay }} リレー成功<span v-if="game.last && isLive">
                · {{ game.players[game.last.seat].name }}が脱落</span
              >
            </p>
            <p v-else class="small">同じコードで2〜4人が入室できます。</p>
            <button
              v-if="room && !game && room.you === 0"
              class="primary wide"
              :disabled="room.people.length < 2 || room.people.some((p) => !p.online)"
              @click="
                unlock();
                relay.send({ type: 'start' });
              "
            >
              対戦スタート<span class="tail">→</span>
            </button>
            <button v-if="game?.phase === 'end' && !room" class="primary wide" @click="again">
              もう一度遊ぶ<span class="tail">↻</span>
            </button>
            <button
              class="secondary wide"
              @click="isLive && room?.you !== -1 ? show('leave') : leaveNow()"
            >
              {{
                game?.phase === 'end' ? 'ロビーに戻る' : room?.you === -1 ? '観戦を終える' : '退出する'
              }}
            </button>
            <p v-if="error" class="error" role="alert">{{ error }}</p>
          </section>
          <section class="quick">
            <h2><span class="guide-icon" aria-hidden="true">?</span>リズムの基本</h2>
            <p>
              <strong>3拍目</strong
              >で相手を呼び、<strong>4拍目</strong>で回数を指定。呼ばれた人は、次の小節の後ろからその回数だけ叩きます。
            </p>
            <button @click="show('guide')">操作とルールを見る <span>↗</span></button>
          </section>
        </aside>
      </div>
    </template>
    <template v-else-if="page === 'stats'"
      ><div class="page-head">
        <div>
          <h1>戦績<span class="title-dot">.</span></h1>
          <p>対戦結果とこれまでのリレー。</p>
        </div>
      </div>
      <Scores :key="game?.phase === 'end' ? 1 : 0" :user="user" :history="localHistory"
    /></template>
    <section v-else class="card legal">
      <Info :kind="page" /><a href="#arena">← アリーナに戻る</a>
    </section>
  </main>
  <footer class="foot">
    <span>BEAT RELAY <i>/</i> 42 Tokyo</span>
    <div><a href="#privacy">プライバシー</a><a href="#terms">利用規約</a></div>
  </footer>
  <dialog
    ref="dialog"
    @close="modal = ''"
    @click="
      (e) => {
        if (e.target === dialog) close();
      }
    "
  >
    <div class="dialog-inner">
      <button class="dialog-close" aria-label="閉じる" @click="close">×</button>
      <Info v-if="modal === 'guide'" kind="guide" /><template v-else-if="modal === 'leave'"
        ><h2>対戦を退出しますか？</h2>
        <p>{{ room ? '今退出すると棄権になります。' : 'この対戦は終了します。' }}</p>
        <div class="double">
          <button class="secondary" @click="close">続ける</button
          ><button class="primary" @click="leaveNow">退出する</button>
        </div></template
      >
    </div>
  </dialog>
</template>
