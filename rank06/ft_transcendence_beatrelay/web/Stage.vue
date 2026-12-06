<script setup>
import { onMounted, ref } from 'vue';
import { colors, drawPlayer, drawScene } from './art.js';
const props = defineProps({
  people: Array,
  actor: Number,
  you: Number,
  active: Boolean,
  canChoose: Boolean,
  target: Number,
  beat: Number,
  intro: Boolean,
  ended: Boolean,
  speech: String,
  winner: Number
});
defineEmits(['choose']);
const background = ref(null);
onMounted(() => drawScene(background.value));
function draw(el, seat) {
  if (el && !el.dataset.drawn) {
    drawPlayer(el, seat);
    el.dataset.drawn = '1';
  }
}
</script>
<template>
  <div class="scene" :class="{ playing: active, crowded: people.length > 2 }">
    <canvas ref="background" class="scenery" width="420" height="148" aria-hidden="true"></canvas>
    <div class="stage-fade"></div>
    <span v-if="people.length === 2 && !intro && !ended" class="versus" aria-hidden="true">VS</span>
    <span v-if="intro && beat >= 0" class="versus countdown" aria-hidden="true">{{ beat + 1 }}</span>
    <div class="cast">
      <div
        v-for="(person, i) in people"
        :key="i"
        class="performer"
        :class="{
          out: person.alive === false,
          lead: active && actor === i,
          bounced: active && actor === i && beat >= 0 && beat % 2 === 0
        }"
        :style="{ '--seat': colors[i] }"
      >
        <span v-if="(speech && actor === i) || (ended && winner === i)" class="shout">{{
          ended ? 'WIN!' : speech
        }}</span>
        <button
          class="portrait"
          :disabled="!canChoose || person.alive === false || i === you"
          :aria-label="person.name + 'を指名'"
          @click="$emit('choose', i)"
        >
          <span class="platform"></span
          ><canvas width="44" height="46" :ref="(el) => draw(el, i)" aria-hidden="true"></canvas>
        </button>
        <span class="nameplate"><i></i>{{ person.name }}<b v-if="active && target === i"> ●</b></span>
      </div>
    </div>
  </div>
</template>
