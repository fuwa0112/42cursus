<script setup>
import { computed, ref, watch } from 'vue';
import { api } from './useRelay.js';
const props = defineProps({ user: Object, history: Array });
const stats = ref(null),
  error = ref('');
watch(
  () => props.user,
  async (u) => {
    stats.value = null;
    error.value = '';
    if (!u) return;
    try {
      stats.value = await api('stats');
    } catch (e) {
      error.value = e.message;
    }
  },
  { immediate: true }
);
const xp = computed(() =>
  stats.value ? stats.value.me.played * 10 + stats.value.me.wins * 25 + stats.value.me.hits * 2 : 0
);
const date = (n) =>
  new Intl.DateTimeFormat('ja-JP', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(n);
</script>
<template>
  <div class="scores">
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <template v-if="stats">
      <section class="card score-card">
        <h2>{{ user.name }} のオンライン戦績</h2>
        <div class="score-numbers">
          <div>
            <strong>{{ stats.me.wins }}</strong
            >勝
          </div>
          <div>
            <strong>{{ stats.me.played - stats.me.wins }}</strong
            >敗
          </div>
          <div>
            <strong>{{ stats.me.rank || '—' }}</strong
            >位
          </div>
          <div>
            <strong>{{ 1 + Math.floor(xp / 100) }}</strong
            >レベル
          </div>
        </div>
        <progress :value="xp % 100" max="100"></progress>
        <p class="small">次のレベルまで {{ 100 - (xp % 100) }} XP · 参加10 / 勝利＋25 / 成功入力＋2</p>
        <div class="badges">
          <span :class="{ earned: stats.me.played > 0 }">初ステージ</span
          ><span :class="{ earned: stats.me.wins > 0 }">初勝利</span
          ><span :class="{ earned: stats.me.hits >= 20 }">20ヒット</span>
        </div>
      </section>
      <section class="card score-card">
        <h2>オンライン対戦履歴</h2>
        <p v-if="!stats.history.length">最初の対戦を終えると、ここに記録が残ります。</p>
        <ul class="record-list">
          <li v-for="(m, i) in stats.history" :key="i">
            <strong>{{ m.won ? '勝利' : '敗退' }}</strong
            ><span
              >vs {{ m.opponents
              }}<small>{{ date(m.finished) }} · {{ m.bpm }} BPM · {{ m.hits }}ヒット</small></span
            >
          </li>
        </ul>
      </section>
      <section class="card score-card">
        <h2>ランキング</h2>
        <p class="small">勝利数、成功入力数の順で上位10人を表示します。</p>
        <ol class="board-list">
          <li v-for="u in stats.board" :key="u.id">
            <span>{{ u.name }}</span
            ><b>{{ u.wins }}勝 · {{ u.hits }}ヒット</b>
          </li>
        </ol>
      </section>
    </template>
    <section class="card score-card">
      <h2>この端末のプレイ履歴</h2>
      <p v-if="!history.length">
        まだ記録がありません。CPU練習か対面対戦を1回遊ぶと、ここに結果が残ります。
      </p>
      <ul class="record-list">
        <li v-for="(m, i) in history" :key="i">
          <strong>{{ m.mode === 'cpu' ? (m.won ? '勝利' : '敗退') : '対面' }}</strong
          ><span
            >{{ m.winner }} の勝利<small
              >{{ date(m.date) }} · {{ m.bpm }} BPM · {{ m.relay }}リレー</small
            ></span
          >
        </li>
      </ul>
    </section>
  </div>
</template>
