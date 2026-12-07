<script setup lang="ts">
import { computed, ref } from 'vue';
import { Search } from '@element-plus/icons-vue';
import { t } from '../../i18n';
import { insertActionGroups } from '../action-catalog';
import { actionDescriptions } from '../action-descriptions';
import type { InsertAction } from '../flow-graph';
const props = defineProps<{ selected: boolean; clipboardCount: number; disabled?: boolean; isActionDisabled: (action: InsertAction) => boolean }>();
const emit = defineEmits<{ select: [action: InsertAction]; paste: [] }>();
const search = ref('');
const groups = computed(() => insertActionGroups.map(group => ({ title: group.title,
  actions: group.actions.flatMap(item => 'actions' in item ? item.actions.map(action => ({ ...action, label: `${t(item.label)} · ${t(action.label)}` })) : [{ ...item, label: t(item.label) }]).filter(action => action.label.toLowerCase().includes(search.value.trim().toLowerCase())),
})).filter(group => group.actions.length));
</script>
<template>
  <section class="operation-library" :aria-label="t('选择操作')">
    <header><el-input v-model="search" clearable :prefix-icon="Search" :placeholder="t('搜索操作')" :aria-label="t('搜索操作')" /></header>
    <p v-if="selected" class="operation-library__hint" role="status">{{ t('已选中插入点，点击操作添加节点') }}</p>
    <div class="operation-library__groups">
      <details v-for="group in groups" :key="group.title" open><summary>{{ t(group.title) }} <small>{{ group.actions.length }}</small></summary><div class="operation-library__actions">
        <el-tooltip v-for="action in group.actions" :key="action.type" :content="t(actionDescriptions[action.type])" :show-after="500" placement="right"><span><button type="button" :disabled="disabled || !selected || isActionDisabled(action.type)" @click="emit('select', action.type)">{{ action.label }}</button></span></el-tooltip>
      </div></details>
      <p v-if="!groups.length">{{ t('没有匹配的操作') }}</p>
    </div>
    <el-button v-if="clipboardCount" :disabled="disabled || !selected" @click="emit('paste')">{{ t('粘贴') }} {{ clipboardCount }} {{ t('个节点') }}</el-button>
  </section>
</template>
<style scoped>
.operation-library { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--ui-surface); border: 1px solid var(--ui-border); border-radius: var(--ui-radius); padding: 14px 12px; box-sizing: border-box; }
header { flex: none; }
.operation-library__hint { font-size: 12px; color: var(--ui-text-secondary); line-height: 1.6; margin: 12px 0; }
.operation-library__groups { overflow: auto; flex: 1; min-height: 0; }
summary { cursor: pointer; padding: 10px 0; font-size: 13px; font-weight: 600; } small { color: var(--ui-text-secondary); font-weight: normal; }
.operation-library__actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; padding-bottom: 12px; }
.operation-library__actions span { min-width: 0; }
button { display: block; width: 100%; min-height: 52px; padding: 8px 4px; border: 1px solid var(--ui-border); border-radius: 6px; background: var(--ui-bg-soft); color: var(--ui-text); font-size: 12px; cursor: pointer; overflow-wrap: anywhere; }
button:hover:enabled { border-color: var(--el-color-primary); color: var(--el-color-primary); }
button:disabled { opacity: .45; cursor: not-allowed; }
</style>
