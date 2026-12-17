<script setup lang="ts">
import { nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import JsonSourceEditor from './JsonSourceEditor.vue';
import { diagnoseJson, type JsonIssue } from '../json-syntax';
import { t } from '../../i18n';
import type { AppiumRecordedScript, AppiumRecordedStep } from '../types';

const props = defineProps<{ script: AppiumRecordedScript | null; saving: boolean }>();
const emit = defineEmits<{ close: []; save: [name: string, steps: AppiumRecordedStep[]] }>();
const name = shallowRef('');
const source = shallowRef('');
const editor = useTemplateRef('editor');
const issue = shallowRef<JsonIssue>();
const error = shallowRef('');

function clearError() {
  issue.value = undefined;
  error.value = '';
}

function jumpToError() {
  if (issue.value) editor.value?.focusIssue(issue.value);
}

watch(() => props.script, script => {
  if (!script) return;
  name.value = script.name;
  source.value = JSON.stringify(script.steps, null, 2);
  clearError();
}, { immediate: true });

function parseSteps(): AppiumRecordedStep[] | undefined {
  clearError();
  let steps: unknown;
  try {
    steps = JSON.parse(source.value);
  } catch {
    issue.value = diagnoseJson(source.value);
    void nextTick(jumpToError);
    return;
  }
  if (!Array.isArray(steps)) {
    error.value = t('请输入有效的 JSON 数组');
    return;
  }
  const ids = new Set<string>();
  for (const step of steps) {
    if (typeof step?.id !== 'string' || !step.id.trim() || ids.has(step.id)
      || typeof step.type !== 'string' || !step.type.trim() || typeof step.label !== 'string') {
      error.value = t('每个步骤须有唯一的 id，以及 type 和 label 字段');
      return;
    }
    ids.add(step.id);
  }
  return steps;
}

function format() {
  try {
    source.value = JSON.stringify(JSON.parse(source.value), null, 2);
    clearError();
  } catch {
    // Keep incomplete input intact until the user saves.
  }
}

function save() {
  const steps = parseSteps();
  if (steps && name.value.trim()) emit('save', name.value.trim(), steps);
}
</script>

<template>
  <el-drawer :model-value="!!script" :title="t('编辑脚本')" size="860px" class="appium-detail-drawer"
    append-to-body destroy-on-close :close-on-click-modal="false" :close-on-press-escape="!saving"
    :show-close="!saving" @update:model-value="!$event && emit('close')">
    <div class="script-editor">
      <label for="script-editor-name">{{ t('脚本名称') }}</label>
      <el-input id="script-editor-name" v-model="name" :disabled="saving" />
      <div class="script-editor__heading">
        <label for="script-editor-source">{{ t('脚本步骤（JSON）') }}</label>
        <el-button link type="primary" :disabled="saving" @click="format">{{ t('格式化 JSON') }}</el-button>
      </div>
      <JsonSourceEditor ref="editor" id="script-editor-source" v-model="source" :disabled="saving"
        :invalid="!!error || !!issue" :error-line="issue?.line" @update:model-value="clearError" />
      <div v-if="issue" role="alert" id="script-editor-source-error">
        <button type="button" class="script-editor__error script-editor__jump" @click="jumpToError">{{ issue.message }}</button>
      </div>
      <span v-else-if="error" id="script-editor-source-error" role="alert" class="script-editor__error">{{ error }}</span>
    </div>
    <template #footer>
      <el-button :disabled="saving" @click="emit('close')">{{ t('取消') }}</el-button>
      <el-button type="primary" :loading="saving" :disabled="!name.trim()" @click="save">{{ t('保存') }}</el-button>
    </template>
  </el-drawer>
</template>

<style scoped>
.script-editor { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 280px; font-size: 14px; color: var(--ui-text); }
.script-editor__heading { display: flex; align-items: center; justify-content: space-between; margin-top: 6px; }
.script-editor__error { color: var(--el-color-danger); }
.script-editor__jump { padding: 0; border: none; background: none; font: inherit; text-align: left; cursor: pointer; }
.script-editor__jump:hover { text-decoration: underline; }
</style>
