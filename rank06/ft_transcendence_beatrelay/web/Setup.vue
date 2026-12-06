<script setup>
import { ref } from 'vue';
import { TEMPOS } from '../shared/game.js';
import { emailOK, nickOK, passwordOK, roomOK } from '../shared/validation.js';
import { api, offline } from './useRelay.js';
import { unlock } from './sound.js';
const props = defineProps({ relay: Object, names: Array, size: Number, bpm: Number });
const emit = defineEmits(['tempo', 'size', 'name', 'guide']);
const { user, room, mode, status, error, signedIn, logout, startLocal, send, connect } = props.relay;
const register = ref(false),
  email = ref(''),
  password = ref(''),
  nickname = ref(''),
  code = ref(''),
  busy = ref(false);
function selectMode(next) {
  mode.value = next;
  error.value = '';
}
async function submitAccount() {
  const address = email.value.trim();
  if (!emailOK(address) || !passwordOK(password.value) || (register.value && !nickOK(nickname.value))) {
    error.value = 'メールアドレス、10〜128文字のパスワード、1〜8文字の呼び名を確認してください。';
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    const data = await api(register.value ? 'register' : 'login', {
      email: address,
      password: password.value,
      name: nickname.value
    });
    password.value = '';
    await signedIn(data.user);
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
function localStart() {
  const names =
    mode.value === 'cpu'
      ? [props.names[0], props.names[0] === 'ミミ' ? 'モモ' : 'ミミ']
      : props.names.slice(0, props.size);
  if (!names.every(nickOK) || new Set(names).size !== names.length) {
    error.value = '呼び名は重複しない1〜8文字にしてください。';
    return;
  }
  startLocal(names, props.bpm, mode.value);
}
function enter(type) {
  unlock();
  error.value = '';
  const value = code.value.trim().toUpperCase();
  if (type !== 'create' && !roomOK(value)) {
    error.value = '5文字のルームコードを入力してください。';
    return;
  }
  send({ type, code: value, bpm: props.bpm });
}
async function signOut() {
  try {
    await logout();
  } catch (e) {
    error.value = e.message;
  }
}
</script>
<template>
  <section class="card setup" :class="{ 'local-setup': mode !== 'online' }">
    <h2 class="side-title"><span class="knobs" aria-hidden="true"></span>プレイ設定</h2>
    <div class="mode-tabs" aria-label="プレイモード">
      <button
        v-for="item in offline
          ? [
              ['cpu', 'CPU練習'],
              ['couch', '対面対戦']
            ]
          : [
              ['cpu', 'CPU練習'],
              ['couch', '対面対戦'],
              ['online', 'オンライン']
            ]"
        :key="item[0]"
        :aria-pressed="mode === item[0]"
        @click="selectMode(item[0])"
      >
        {{ item[1] }}
      </button>
    </div>
    <template v-if="mode !== 'online'">
      <label v-if="mode === 'couch'" class="field"
        >参加人数
        <select :value="size" @change="emit('size', Number($event.target.value))">
          <option v-for="n in [2, 3, 4]" :key="n" :value="n">{{ n }}人</option>
        </select>
      </label>
      <label
        v-for="(_, i) in mode === 'cpu' ? names.slice(0, 1) : names.slice(0, size)"
        :key="i"
        class="field"
      >
        {{ mode === 'cpu' ? 'あなたの呼び名' : i + 1 + '人目の呼び名' }}
        <input
          :value="names[i]"
          maxlength="8"
          :aria-label="mode === 'cpu' ? 'あなたの呼び名' : i + 1 + '人目の呼び名'"
          autocomplete="off"
          @input="emit('name', i, $event.target.value)"
        />
      </label>
    </template>
    <template v-if="mode !== 'online' || user">
      <fieldset class="tempos">
        <legend>テンポ <small>BPM</small></legend>
        <div class="tempo-grid">
          <button v-for="(t, i) in TEMPOS" :key="t" :aria-pressed="bpm === t" @click="emit('tempo', t)">
            <strong>{{ t }}</strong><span>{{ ['ゆっくり', 'ふつう', 'はやい'][i] }}</span>
          </button>
        </div>
      </fieldset>
    </template>
    <button v-if="mode !== 'online'" class="primary wide" @click="localStart">
      <span class="play-tri"></span>{{ mode === 'cpu' ? '練習スタート' : '対戦スタート'
      }}<span class="tail">→</span>
    </button>
    <template v-else-if="!user">
      <form @submit.prevent="submitAccount">
        <label class="field"
          >メールアドレス<input
            type="email"
            v-model="email"
            required
            maxlength="254"
            autocomplete="email"
        /></label>
        <label class="field"
          >パスワード <small>10〜128文字</small
          ><input
            type="password"
            v-model="password"
            required
            minlength="10"
            maxlength="128"
            :autocomplete="register ? 'new-password' : 'current-password'"
        /></label>
        <label class="field" v-if="register"
          >呼び名 <small>1〜8文字</small
          ><input v-model="nickname" required maxlength="8" autocomplete="nickname"
        /></label>
        <button class="primary wide" :disabled="busy">
          {{ register ? '登録して入室へ' : 'ログイン' }}<span class="tail">→</span>
        </button>
      </form>
      <button
        class="linklike"
        @click="
          register = !register;
          error = '';
        "
      >
        {{ register ? '登録済みの方はログイン' : '初めての方はアカウント登録' }}
      </button>
    </template>
    <template v-else-if="!room">
      <p class="account-line">
        <b>{{ user.name }}</b> · {{ status
        }}<button class="linklike" @click="signOut">ログアウト</button>
      </p>
      <button v-if="status === '未接続'" class="secondary wide" @click="connect">接続する</button>
      <button class="primary wide" :disabled="status !== '接続済み'" @click="enter('create')">
        ルームを作る<span class="tail">＋</span>
      </button>
      <label class="field codefield"
        >ルームコード<input
          v-model="code"
          maxlength="5"
          autocapitalize="characters"
          placeholder="5文字"
          @input="code = code.toUpperCase()"
          @keyup.enter="enter('join')"
      /></label>
      <div class="double">
        <button class="secondary" @click="enter('join')">入室する</button
        ><button class="secondary" @click="enter('watch')">観戦する</button>
      </div>
    </template>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
  </section>
</template>
