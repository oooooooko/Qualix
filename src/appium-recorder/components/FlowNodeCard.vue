<script setup lang="ts">
import { t } from '../../i18n';
import { computed, inject, onBeforeUnmount, onMounted, shallowRef } from 'vue';
import { flowLayoutDirectionKey, normalizeFlowLayoutDirection } from '../flow-appearance';
import { Handle, Position } from '@vue-flow/core';
import { CopyDocument, Delete, Edit, Plus, VideoPlay, View, WarningFilled, Connection, RefreshLeft } from '@element-plus/icons-vue';
import type { AppiumRecordedStep } from '../types';
import {
  PASTE_COMMAND,
  type FlowInsertionPoint,
  type FlowBranch,
  type FlowGraphNodeData,
  type InsertAction,
} from '../flow-graph';
import FlowStepEditor from './FlowStepEditor.vue';
import FlowActionMenu from './FlowActionMenu.vue';
import { androidActivityName } from '../script-entry';

const props = defineProps<{
  nodeId: string;
  data: FlowGraphNodeData;
  steps: AppiumRecordedStep[];
  expanded: boolean;
  readonly?: boolean;
  pointInsertion?: boolean;
  insertionSelected?: boolean;
  appActivity?: string;
  appPackage?: string;
  platform?: 'android' | 'ios';
  disabled?: boolean;
  searchHighlighted?: boolean;
}>();

const emit = defineEmits<{
  selectInsertion: [point: FlowInsertionPoint];
  editEntry: [];
  nodeClick: [index: number];
  copy: [index: number];
  merge: [index: number];
  remove: [index: number];
  editInput: [index: number];
  previewLinkedScript: [index: number];
  execute: [index: number];
  insert: [payload: { afterIndex: number; action: InsertAction | typeof PASTE_COMMAND; branch?: FlowBranch; conditionIndex?: number; beforeStepId?: string }];
  updateStep: [payload: { index: number; step: AppiumRecordedStep }];
  resize: [payload: { id: string; height: number }];
}>();

const layoutDirection = inject(flowLayoutDirectionKey, computed(() => normalizeFlowLayoutDirection(undefined)));
const horizontal = computed(() => layoutDirection.value === 'horizontal');
const entryActivity = computed(() => props.platform === 'ios' ? props.appActivity : androidActivityName(props.appActivity || ''));

const rootRef = shallowRef<HTMLElement | null>(null);
const cardRef = shallowRef<HTMLButtonElement | null>(null);
const cardHeight = shallowRef(0);
const handleStyle = computed(() => horizontal.value && props.data.kind === 'step'
  ? { top: `${(cardHeight.value || props.data.cardMinHeight) / 2}px` }
  : undefined);
let resizeObserver: ResizeObserver | null = null;

const insertTitle = computed(() => {
  if (props.data.kind !== 'insert') return '';
  if (props.data.beforeStepId) return '在合流后插入操作';
  if (props.data.branch) return `在“${props.data.branchLabel || (props.data.branch === 'yes' ? '是' : '否')}”分支插入操作`;
  return props.data.afterIndex < 0 ? '在开始后插入操作' : '插入操作';
});

function emitInsert(command: string | number | object) {
  if (props.readonly || props.data.kind !== 'insert') return;
  emit('insert', {
    afterIndex: props.data.afterIndex,
    beforeStepId: props.data.beforeStepId,
    action: command === PASTE_COMMAND ? PASTE_COMMAND : command as InsertAction,
    branch: props.data.branch,
    conditionIndex: props.data.conditionIndex,
  });
}

function updateStep(payload: { index: number; step: AppiumRecordedStep }) {
  if (props.readonly) return;
  emit('updateStep', payload);
}

function handleStepClick() {
  if (props.readonly || props.data.kind !== 'step') return;
  emit('nodeClick', props.data.index);
}

onMounted(() => {
  if (!rootRef.value || (props.data.kind !== 'step' && props.data.kind !== 'start')) return;
  resizeObserver = new ResizeObserver(([entry]) => {
    if (!entry) return;
    // 横向端点跟随卡片，展开的编辑区域不参与端点居中。
    cardHeight.value = cardRef.value?.offsetHeight ?? 0;
    emit('resize', {
      id: props.nodeId,
      height: entry.borderBoxSize[0]?.blockSize ?? rootRef.value!.offsetHeight,
    });
  });
  resizeObserver.observe(rootRef.value);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
});
</script>

<template>
  <div
    ref="rootRef"
    class="appium-flow-graph-node nodrag nopan"
    :class="[`appium-flow-graph-node--${data.kind}`, { 'appium-flow-graph-node--search-highlighted': searchHighlighted }]"
    :style="data.kind === 'branch' ? { width: `${data.width}px` } : undefined"
    @pointerdown.stop
    @mousedown.stop
    @touchstart.stop
  >
    <Handle
      id="input"
      type="target"
      :position="horizontal ? Position.Left : Position.Top"
      class="appium-flow-handle"
      :style="handleStyle"
    />

    <div v-if="data.kind === 'start'" class="appium-flow-start-card nodrag nopan">
      <span class="appium-flow-start-card__icon">S</span>
      <span class="appium-flow-start-card__label">
        <strong :title="t('当前脚本入口')">{{ t("当前脚本入口") }}</strong>
        <small>
          {{ t('App 包名') }}
          <span class="appium-flow-start-card__value appium-flow-start-card__package" :title="appPackage">{{ appPackage || t('未设置') }}</span>
        </small>
        <small>
          {{ platform === 'ios' ? 'Bundle ID' : 'Activity' }}
          <span class="appium-flow-start-card__value appium-flow-start-card__activity" :title="entryActivity">{{ entryActivity || t('未设置') }}</span>
        </small>
      </span>
      <el-button
        v-if="!props.readonly && appActivity !== undefined"
        text
        size="small"
        :icon="Edit"
        :disabled="disabled"
        :title="t('修改脚本入口')"
        :aria-label="t('修改脚本入口')"
        @click="emit('editEntry')"
      />
    </div>

    <button
      v-else-if="data.kind === 'branch'"
      type="button"
      class="appium-flow-branch-pill nodrag nopan"
      :class="`appium-flow-branch-pill--${data.branch}`"
      style="width: 100%"
      tabindex="-1"
    >
      {{ t(data.label) }}
    </button>

    <span
      v-else-if="data.kind === 'split'"
      class="appium-flow-split-joint"
      aria-hidden="true"
    />

    <div v-else-if="data.kind === 'insert'" class="appium-flow-insert-node nodrag nopan">
      <span
        v-if="props.readonly"
        class="appium-flow-insert-preview-point"
        aria-hidden="true"
      />
      <button v-else-if="pointInsertion" type="button" class="flow-insertion-point" :class="{ 'is-selected': insertionSelected }" :aria-label="t(insertTitle)" :aria-pressed="Boolean(insertionSelected)" :disabled="!data.canOpenInsertMenu" :title="t(insertTitle)" @click="emit('selectInsertion', { id: nodeId, afterIndex: data.afterIndex, beforeStepId: data.beforeStepId, branch: data.branch, conditionIndex: data.conditionIndex })"><span /></button>
      <el-tooltip v-else :content="t('添加操作')" placement="top">
        <FlowActionMenu
          :groups="data.actionGroups"
          :disabled="!data.canOpenInsertMenu"
          :clipboard-count="data.clipboardCount"
          :is-action-disabled="data.isActionDisabled"
          @command="emitInsert"
        >
          <el-button
            circle
            type="primary"
            :icon="Plus"
            :disabled="!data.canOpenInsertMenu"
            :aria-label="t(insertTitle)"
          />
        </FlowActionMenu>
      </el-tooltip>
    </div>

    <div
      v-else
      class="appium-flow-step-shell"
      :class="[
        `appium-flow-step-shell--${data.flowKind}`,
        {
          'appium-flow-step-shell--expanded': expanded,
          'appium-flow-step-shell--selected': data.selected,
          'appium-flow-step-shell--delete-selected': data.selected && data.deleteMode,
          'appium-flow-step-shell--copying': data.copyMode,
          'appium-flow-step-shell--readonly': props.readonly,
        },
      ]"
    >
      <button
        ref="cardRef"
        type="button"
        class="appium-flow-step-card nodrag nopan"
        :style="{ minHeight: `${data.cardMinHeight}px` }"
        @click="handleStepClick"
      >
        <span class="appium-flow-step-card__content">
          <el-tooltip v-if="data.missingAiModel" :content="t('请在参数配置 > 测试编排配置中配置 AI 识别模型')" placement="top">
            <el-icon class="appium-ai-model-warning" color="var(--el-color-danger)" role="img" :aria-label="t('AI 识别模型未配置')" tabindex="0">
              <WarningFilled />
            </el-icon>
          </el-tooltip>
          <strong :title="`${data.index + 1}. ${data.title}`"><span class="appium-flow-node-number">{{ data.index + 1 }}.</span> {{ data.title }}</strong>
          <small
            :class="{ 'appium-flow-step-card__meta--clamped': data.step.type === 'aiRecognition' }"
            :title="t(data.meta)"
          >{{ data.meta }}</small>
          <em v-if="data.note" :title="data.note">{{ data.note }}</em>
        </span>
      </button>
      <span v-if="!props.readonly && !data.deleteMode" class="appium-flow-step-card__actions nodrag nopan" @click.stop>
        <el-tooltip v-if="data.flowKind === 'condition' && data.step.type !== 'loop' && !data.copyMode" :content="data.step.flow?.successTargetId ? t('取消合并：还原分支并保留后续编辑') : t('合并分支：将两侧后续节点汇入公共流程')" placement="top" :show-after="200">
        <span class="appium-node-action-tooltip"><el-button text size="small" :icon="data.step.flow?.successTargetId ? RefreshLeft : Connection"
          :title="data.step.flow?.successTargetId ? t('取消合并') : t('合并分支')" :aria-label="data.step.flow?.successTargetId ? t('取消合并') : t('合并分支')" :disabled="data.mergeDisabled"
          @click="emit('merge', data.index)" />
        </span></el-tooltip>
        <el-tooltip v-if="!data.copyMode && data.canCopy" :content="t('复制节点：复制后可在插入位置粘贴')" placement="top" :show-after="200">
        <span class="appium-node-action-tooltip">
        <el-button
          text
          size="small"
          :icon="CopyDocument"
          :title="t('复制节点')"
          @click="emit('copy', data.index)"
        />
        </span></el-tooltip>
        <el-tooltip v-if="data.canExecute" :content="data.step.type === 'aiRecognition' ? t('测试 AI 识别：使用当前设备画面测试识别结果') : t('立即执行：在当前设备上执行此操作')" placement="top" :show-after="200">
        <span class="appium-node-action-tooltip">
        <el-button
          text
          size="small"
          :icon="VideoPlay"
          :loading="data.launching"
          :disabled="data.disabled"
          :title="data.step.type === 'aiRecognition' ? t('测试 AI 识别') : t('立即执行')"
          :aria-label="data.step.type === 'aiRecognition' ? t('测试 AI 识别') : t('立即执行')"
          @click="emit('execute', data.index)"
        />
        </span></el-tooltip>
        <el-tooltip v-if="data.canEditInput" :content="data.step.type === 'runScript' ? t('修改连接脚本') : data.step.type === 'imageCheck' ? t('修改图像判断配置') : t('修改输入内容：编辑此节点要输入的文字')" placement="top" :show-after="200">
        <span class="appium-node-action-tooltip">
        <el-button
          text
          size="small"
          :icon="Edit"
          :disabled="data.disabled"
          :title="data.step.type === 'runScript' ? t('修改连接脚本') : data.step.type === 'imageCheck' ? t('修改图像判断配置') : t('修改输入内容')"
          @click="emit('editInput', data.index)"
        />
        </span></el-tooltip>
        <el-tooltip v-if="data.step.type === 'runScript'" :content="t('预览连接脚本：查看关联脚本的流程')" placement="top" :show-after="200">
        <span class="appium-node-action-tooltip">
        <el-button
          text
          size="small"
          :icon="View"
          :title="t('预览连接脚本')"
          @click="emit('previewLinkedScript', data.index)"
        />
        </span></el-tooltip>
        <el-tooltip :content="data.flowKind === 'condition' ? t('删除节点：同时删除所属分支子节点，保留公共流程') : t('删除节点：移除此操作并连接前后节点')" placement="top" :show-after="200">
        <span class="appium-node-action-tooltip">
        <el-button
          text
          size="small"
          :icon="Delete"
          :disabled="data.removeDisabled"
          :title="t('删除节点')"
          @click="emit('remove', data.index)"
        />
        </span></el-tooltip>
      </span>
      <FlowStepEditor
        :platform="platform"
        v-if="!props.readonly && expanded"
        class="appium-flow-step-editor nodrag nopan"
        :step="data.step"
        :steps="steps"
        :index="data.index"
        :disabled="data.disabled"
        @update="updateStep"
      />
    </div>

    <Handle
      id="output"
      type="source"
      :position="horizontal ? Position.Right : Position.Bottom"
      class="appium-flow-handle"
      :style="handleStyle"
    />
  </div>
</template>

<style scoped>
.appium-flow-start-card__label {
  min-width: 0;
  flex: 1;
}
.appium-flow-start-card__label strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.appium-flow-start-card__label small {
  white-space: normal;
  overflow-wrap: anywhere;
}
.appium-flow-start-card__value {
  display: block;
  color: var(--ui-text);
}
.appium-flow-start-card > .el-button {
  flex-shrink: 0;
  padding: 4px;
}
.appium-flow-step-shell--expanded {
  overflow: hidden;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-control);
  background: var(--ui-surface);
  box-shadow: var(--ui-shadow-card);
}
.appium-flow-step-shell--expanded.appium-flow-step-shell--selected { border-color: var(--ui-primary); }
.appium-flow-step-shell--expanded > .appium-flow-step-card {
  width: 100%;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}
.appium-flow-step-shell--expanded > .appium-flow-step-editor {
  width: 100%;
  margin-top: 0;
  border: 0;
  border-top: 1px solid var(--ui-border);
  border-radius: 0;
}

.appium-flow-step-shell--delete-selected .appium-flow-step-card { background: #b83232; border-color: #a52a2a; }
.appium-flow-step-shell--delete-selected .appium-flow-step-card__content strong,
.appium-flow-step-shell--delete-selected .appium-flow-step-card__content em { color: #fff; }
.appium-flow-step-shell--delete-selected .appium-flow-step-card__content small { color: #fee2e2; }
.appium-node-action-tooltip { display: inline-flex; }
.appium-ai-model-warning { float: left; margin: 2px 6px 0 0; font-size: 16px; }
.appium-flow-step-card__meta--clamped {
  display: -webkit-box;
  overflow: hidden;
  text-overflow: ellipsis;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}
</style>

<style scoped>
.flow-insertion-point { display: grid; place-items: center; width: 34px; height: 34px; padding: 0; background: transparent; border: 0; cursor: pointer; }
.flow-insertion-point span { width: 12px; height: 12px; border: 2px solid var(--ui-surface); border-radius: 50%; background: #94a3b8; box-shadow: 0 0 0 1px #94a3b8; transition: background .15s, box-shadow .15s; }
.flow-insertion-point.is-selected span { background: var(--el-color-primary); box-shadow: 0 0 0 4px var(--el-color-primary-light-7); }
.flow-insertion-point:focus-visible { outline: 2px solid var(--el-color-primary); border-radius: 50%; }
.flow-insertion-point:disabled { cursor: not-allowed; opacity: .5; }
</style>
