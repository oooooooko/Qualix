<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue';

defineProps<{ id: string; disabled: boolean; invalid: boolean; errorLine?: number }>();
const source = defineModel<string>({ required: true });
const input = useTemplateRef<HTMLTextAreaElement>('input');
const lineHeight = 21;
const top = shallowRef(0);
const left = shallowRef(0);
const height = shallowRef(0);
const lines = computed(() => source.value.split('\n'));
const first = computed(() => Math.max(0, Math.floor(top.value / lineHeight) - 1));

// JSON strings cannot span lines, so only tokenize the visible portion of long scripts.
function tokenize(line: string) {
  const pattern = /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\b(?:true|false|null)\b/g;
  const tokens: { text: string; kind: string }[] = [];
  let offset = 0;
  for (const match of line.matchAll(pattern)) {
    if (match.index > offset) tokens.push({ text: line.slice(offset, match.index), kind: '' });
    const text = match[0];
    offset = match.index + text.length;
    const kind = text.startsWith('"') ? (/^\s*:/.test(line.slice(offset)) ? 'key' : 'string')
      : /[-0-9]/.test(text[0]) ? 'number' : 'literal';
    tokens.push({ text, kind });
  }
  if (offset < line.length) tokens.push({ text: line.slice(offset), kind: '' });
  return tokens;
}

const visibleLines = computed(() => lines.value
  .slice(first.value, first.value + Math.ceil(height.value / lineHeight) + 2)
  .map(tokenize));
const offsetY = computed(() => first.value * lineHeight - top.value);

function syncScroll() {
  if (!input.value) return;
  top.value = input.value.scrollTop;
  left.value = input.value.scrollLeft;
  height.value = input.value.clientHeight;
}

function focusIssue({ line, offset }: { line: number; offset: number }) {
  const el = input.value;
  if (!el) return;
  el.focus({ preventScroll: true });
  el.setSelectionRange(offset, offset);
  el.scrollTop = (line - 1) * lineHeight - el.clientHeight / 2;
  syncScroll();
}

defineExpose({ focusIssue });

let observer: ResizeObserver;
onMounted(() => {
  observer = new ResizeObserver(syncScroll);
  observer.observe(input.value!);
  syncScroll();
});
onUnmounted(() => observer.disconnect());
watch(source, syncScroll, { flush: 'post' });
</script>

<template>
  <div class="json-editor" :style="{ lineHeight: lineHeight + 'px' }">
    <div class="gutter" aria-hidden="true" :style="{ minWidth: Math.max(2, String(lines.length).length) + 'ch' }">
      <div :style="{ transform: 'translateY(' + offsetY + 'px)' }">
        <div v-for="(_, i) in visibleLines" :key="i" :class="{ 'error-number': first + i + 1 === errorLine }">{{ first + i + 1 }}</div>
      </div>
    </div>
    <div class="code">
      <div v-if="errorLine" aria-hidden="true" class="error-line"
        :style="{ top: 12 + (errorLine - 1) * lineHeight - top + 'px' }" />
      <div class="highlight" aria-hidden="true" :style="{ transform: 'translate(' + -left + 'px,' + offsetY + 'px)' }">
        <div v-for="(tokens, i) in visibleLines" :key="i" class="line"><span
          v-for="(token, j) in tokens" :key="j" :class="token.kind">{{ token.text }}</span></div>
      </div>
      <textarea :id="id" ref="input" v-model="source" wrap="off" spellcheck="false" autocapitalize="off"
        :disabled="disabled" :aria-invalid="invalid" :aria-describedby="invalid ? id + '-error' : undefined" @scroll="syncScroll" />
    </div>
  </div>
</template>

<style scoped>
.json-editor {
  display: flex; flex: 1; min-height: 120px; overflow: hidden;
  border: 1px solid var(--ui-border); border-radius: var(--ui-radius); background: var(--ui-surface);
  font: 13px ui-monospace, SFMono-Regular, Consolas, monospace; font-variant-ligatures: none;
}
.json-editor:focus-within { border-color: var(--el-color-primary); }
.gutter {
  flex: none; box-sizing: content-box; padding: 12px 10px; overflow: hidden; text-align: right; user-select: none;
  border-right: 1px solid var(--ui-border); background: var(--ui-bg-soft); color: var(--ui-text-muted);
}
.code { position: relative; flex: 1; min-width: 0; overflow: hidden; }
.highlight, textarea {
  position: absolute; inset: 0; margin: 0; padding: 12px; white-space: pre;
  font: inherit; font-variant-ligatures: none; tab-size: 2;
}
.highlight { pointer-events: none; user-select: none; }
.line { height: 1lh; }
.error-line {
  position: absolute; inset-inline: 0; height: 1lh; pointer-events: none;
  background: rgb(239 68 68 / 14%); border-left: 3px solid var(--el-color-danger);
}
.error-number { color: var(--el-color-danger); font-weight: 700; }
textarea {
  width: 100%; height: 100%; border: 0; outline: none; resize: none; overflow: auto;
  background: transparent; color: transparent; caret-color: var(--ui-text);
}
textarea::selection { background: rgb(59 130 246 / 24%); color: transparent; }
.key { color: light-dark(#1557a8, #93c5fd); }
.string { color: light-dark(#08734e, #86efac); }
.number { color: light-dark(#a34408, #fdba74); }
.literal { color: light-dark(#7e22ce, #d8b4fe); }
</style>
