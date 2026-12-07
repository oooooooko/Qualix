<script setup lang="ts">
import { PASTE_COMMAND } from '../flow-graph';
import { insertActionGroups } from '../action-catalog';
import { t } from '../../i18n';
import { computed, nextTick, shallowRef, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Aim, CopyDocument, FullScreen, Close, Delete } from '@element-plus/icons-vue';
import { removeFlowSteps } from '../flow-remove';
import type { AppiumRecordedStep } from '../types';
import { createFlowClipboard } from '../flow-copy';
import OperationLibrary from './OperationLibrary.vue';
import FlowCanvas from './FlowCanvas.vue';
import MergeBranchesDialog from './MergeBranchesDialog.vue';
import FlowNodeSearch from './FlowNodeSearch.vue';
import { searchFlowNodes } from '../flow-search';
import { labelFlowStep } from '../flow-labels';
import type { FlowActionGroup, FlowBranch, InsertAction, FlowInsertionPoint } from '../flow-graph';
import { iosUnsupportedActions } from '../../ios/capabilities';

const props = defineProps<{
  pointInsertion?: boolean;
  appActivity?: string;
  appPackage?: string;
  platform?: 'android' | 'ios';
  aiRecognitionModelConfigured?: boolean;
  steps: AppiumRecordedStep[];
  canvasId?: string;
  autoFit?: boolean;
  layoutRevision?: number;
  disabled?: boolean;
  removeDisabled?: boolean;
  mergeDisabled?: boolean;
  allowedLockedActions?: InsertAction[];
  launchingStepId?: string;
  clipboardCount?: number;
}>();

const emit = defineEmits<{
  insertionSelected: [selected: boolean];
  editEntry: [];
  remove: [index: number];
  copy: [indexes: number[]];
  paste: [index: number, branch?: FlowBranch, beforeStepId?: string];
  addDelay: [index?: number];
  insertAction: [index: number, action: InsertAction, beforeStepId?: string];
  insertBranchAction: [index: number, branch: FlowBranch, action: InsertAction];
  editInput: [index: number];
  previewLinkedScript: [index: number];
  executeStep: [index: number];
  updateStep: [index: number, step: AppiumRecordedStep];
  replaceSteps: [steps: AppiumRecordedStep[]];
}>();

const expandedStepIndex = shallowRef<number | null>(null);
const mergeConditionId = shallowRef('');
const copyMode = shallowRef(false);
const deleteMode = shallowRef(false);
const deleting = shallowRef(false);
const selectedCopyIndexes = shallowRef<number[]>([]);
const flowDialogVisible = shallowRef(false);
const mainResetViewToken = shallowRef(0);
watch(() => [props.steps.map(step => step.id).join('|'), props.layoutRevision], () => { if (props.autoFit) mainResetViewToken.value++; });
const dialogResetViewToken = shallowRef(0);
const searchQuery = shallowRef('');
const searchTargetId = shallowRef('');
const searchFocusToken = shallowRef(0);
const searchResults = computed(() => searchFlowNodes(props.steps, searchQuery.value));
function focusSearchResult(id: string) { searchTargetId.value = id; searchFocusToken.value++; }
watch(searchResults, (results) => {
  if (!results.some((result) => result.id === searchTargetId.value)) focusSearchResult(results[0]?.id || '');
});

const mainActionGroups = insertActionGroups.map((group) => ({
  ...group,
  actions: group.actions.filter((action) => !('type' in action) || action.type !== 'clearAppData'),
}));
const startActionGroups = insertActionGroups;
const hasClearAppDataStep = computed(() => props.steps.some((step) => step.type === 'clearAppData'));

function isDescendantStep(descendantIndex: number, ancestorIndex: number) {
  const ancestorId = props.steps[ancestorIndex]?.id;
  let parentId = props.steps[descendantIndex]?.flow?.parentConditionId;
  while (ancestorId && parentId) {
    if (parentId === ancestorId) return true;
    parentId = props.steps.find((item) => item.id === parentId)?.flow?.parentConditionId;
  }
  return false;
}

function isCopySelected(index: number) {
  return selectedCopyIndexes.value.includes(index)
    || selectedCopyIndexes.value.some((selectedIndex) => isDescendantStep(index, selectedIndex));
}

function toggleCopySelection(index: number) {
  const step = props.steps[index];
  if (!step) return;
  if (step.type === 'launchApp' || step.type === 'clearAppData') {
    ElMessage.warning(t(deleteMode.value ? t("App 初始化节点不参与批量删除") : t("App 初始化节点不能复制")));
    return;
  }
  if (selectedCopyIndexes.value.includes(index)) {
    selectedCopyIndexes.value = selectedCopyIndexes.value.filter((item) => item !== index);
    return;
  }
  if (selectedCopyIndexes.value.some((item) => isDescendantStep(index, item))) {
    ElMessage.info(t("该子节点已随判断节点选中"));
    return;
  }
  const candidate = [
    ...selectedCopyIndexes.value.filter((item) => !isDescendantStep(item, index)),
    index,
  ].sort((left, right) => left - right);
  try {
    createFlowClipboard(props.steps, candidate);
  } catch (error) {
    const message = error instanceof Error ? error.message : '当前节点不能一起选择';
    ElMessage.warning(t(deleteMode.value ? message.replace(/复制/g, t("删除")) : message));
    return;
  }
  selectedCopyIndexes.value = candidate;
}

function handleNodeClick(index: number) {
  if (copyMode.value) {
    toggleCopySelection(index);
    return;
  }
  expandedStepIndex.value = expandedStepIndex.value === index ? null : index;
}

function startCopyMode() {
  deleteMode.value = false;
  copyMode.value = true;
  selectedCopyIndexes.value = [];
  expandedStepIndex.value = null;
}

function cancelCopyMode() {
  deleteMode.value = false;
  copyMode.value = false;
  selectedCopyIndexes.value = [];
}

function copySelectedNodes() {
  if (!selectedCopyIndexes.value.length) return;
  emit('copy', selectedCopyIndexes.value);
  cancelCopyMode();
}

function startDeleteMode() {
  if (props.mergeDisabled || props.removeDisabled) return;
  startCopyMode();
  deleteMode.value = true;
}

async function deleteSelectedNodes() {
  if (deleting.value || props.mergeDisabled || props.removeDisabled || !selectedCopyIndexes.value.length) return;
  const original = props.steps;
  const next = removeFlowSteps(original, selectedCopyIndexes.value);
  deleting.value = true;
  try {
    await ElMessageBox.confirm(t("确认删除选中的 {0} 个节点？所属分支子节点会一起删除，公共流程保留。", { 0: original.length - next.length }), t("批量删除"), {
      type: 'warning', confirmButtonText: t("删除"), cancelButtonText: t("取消"), appendTo: 'body',
    });
    if (props.steps !== original || props.mergeDisabled || props.removeDisabled) {
      ElMessage.warning(t("流程或运行状态已变化，请重新选择"));
      return;
    }
    emit('replaceSteps', next);
    cancelCopyMode();
  } catch { /* 取消确认时保留选中状态。 */ }
  finally { deleting.value = false; }
}

watch(() => props.steps, (steps, previous) => {
  if (copyMode.value) cancelCopyMode();
  if (expandedStepIndex.value === null) return;
  const id = previous[expandedStepIndex.value]?.id;
  const index = steps.findIndex(step => step.id === id);
  expandedStepIndex.value = index < 0 ? null : index;
});

function resetMainFlowPosition() {
  mainResetViewToken.value += 1;
}

const insertionPoint = shallowRef<FlowInsertionPoint | null>(null);
function selectInsertion(point: FlowInsertionPoint) {
  insertionPoint.value = insertionPoint.value?.id === point.id ? null : point;
  emit('insertionSelected', Boolean(insertionPoint.value));
}
function isLibraryActionDisabled(action: InsertAction) {
  const point = insertionPoint.value;
  return !point || (point.afterIndex < 0 ? isStartActionDisabled(action) : action === 'clearAppData' || isInsertActionDisabled(action));
}
function insertAtPoint(action: InsertAction | typeof PASTE_COMMAND) {
  const point = insertionPoint.value;
  if (!point || !canOpenInsertMenu() || (action !== PASTE_COMMAND && isLibraryActionDisabled(action))) return;
  if (action === PASTE_COMMAND) {
    if (props.clipboardCount) emit('paste', point.afterIndex, point.branch, point.beforeStepId);
  } else if (point.branch) emit('insertBranchAction', point.afterIndex, point.branch, action);
  else emit('insertAction', point.afterIndex, action, point.beforeStepId);
}
watch(() => props.steps, () => { insertionPoint.value = null; emit('insertionSelected', false); });
defineExpose({ resetMainFlowPosition, insertAtPoint, isLibraryActionDisabled });

function resetDialogFlowPosition() {
  dialogResetViewToken.value += 1;
}

watch(flowDialogVisible, (visible) => {
  if (!visible) return;
  void nextTick(() => {
    dialogResetViewToken.value += 1;
  });
});

function canOpenInsertMenu() {
  return !props.disabled || Boolean(props.allowedLockedActions?.length);
}

function isInsertActionDisabled(action: InsertAction) {
  return Boolean(props.platform === 'ios' && iosUnsupportedActions.has(action) || props.disabled && !props.allowedLockedActions?.includes(action));
}

function isStartActionDisabled(action: InsertAction) {
  return (action === 'clearAppData' && hasClearAppDataStep.value)
    || isInsertActionDisabled(action);
}

function isAppExecutionDisabled(action: 'launchApp' | 'clearAppData') {
  return isInsertActionDisabled(action);
}

function updateStep(index: number, step: AppiumRecordedStep) {
  emit('updateStep', index, step);
}
</script>

<template>
  <div class="appium-recorded-steps-panel">
    <div class="appium-flow-toolbar">
      <FlowNodeSearch v-model:query="searchQuery" :results="searchResults" :selected-id="searchTargetId" @select="focusSearchResult" />
      <template v-if="copyMode">
        <span class="appium-flow-toolbar__status">{{ t("已选择") }} {{ selectedCopyIndexes.length }} {{ t("个节点") }}</span>
        <el-tooltip :content="deleteMode ? t('删除选中') : t('复制选中')" placement="top" :show-after="200"><span class="flow-toolbar-icon">
        <el-button :aria-label="deleteMode ? t('删除选中') : t('复制选中')"
          size="small"
          :type="deleteMode ? 'danger' : 'primary'"
          :loading="deleting"
          :disabled="!selectedCopyIndexes.length || (deleteMode && (mergeDisabled || removeDisabled))"
          :icon="deleteMode ? Delete : CopyDocument"
          @click="deleteMode ? deleteSelectedNodes() : copySelectedNodes()"
        />
        </span></el-tooltip>
        <el-tooltip :content="t('取消')" placement="top" :show-after="200"><span class="flow-toolbar-icon"><el-button size="small" :icon="Close" :aria-label="t('取消')" @click="cancelCopyMode" /></span></el-tooltip>
      </template>
      <el-tooltip v-else :content="t('批量复制')" placement="top" :show-after="200"><span class="flow-toolbar-icon">
      <el-button :aria-label="t('批量复制')"
        size="small"
        :icon="CopyDocument"
        :disabled="!steps.length"
        @click="startCopyMode"
      />
      </span></el-tooltip>
      <el-tooltip v-if="!copyMode" :content="t('批量删除')" placement="top" :show-after="200"><span class="flow-toolbar-icon">
        <el-button :aria-label="t('批量删除')" size="small" :icon="Delete" :disabled="!steps.length || mergeDisabled || removeDisabled" @click="startDeleteMode" />
      </span></el-tooltip>
      <el-tooltip :content="t('还原位置')" placement="top" :show-after="200"><span class="flow-toolbar-icon">
      <el-button :aria-label="t('还原位置')"
        size="small"
        :icon="Aim"
        @click="resetMainFlowPosition"
      />
      </span></el-tooltip>
      <el-tooltip :content="t('放大')" placement="top" :show-after="200"><span class="flow-toolbar-icon">
      <el-button :aria-label="t('放大')"
        size="small"
        :icon="FullScreen"
        @click="flowDialogVisible = true"
      />
      </span></el-tooltip>
    </div>

    <FlowCanvas
      :point-insertion="pointInsertion" :selected-insertion-id="insertionPoint?.id" @select-insertion="selectInsertion"
      :app-package="appPackage"
      :platform="platform"
      :app-activity="appActivity"
      @edit-entry="emit('editEntry')"
      :id="`${canvasId || 'appium-flow'}-main`"
      :search-target-id="searchTargetId"
      :search-focus-token="searchFocusToken"
      :search-active="!flowDialogVisible"
      :steps="steps"
      :expanded-step-index="expandedStepIndex"
      :copy-mode="copyMode"
      :delete-mode="deleteMode"
      :selected-copy-indexes="selectedCopyIndexes"
      :disabled="disabled"
      :remove-disabled="removeDisabled"
      :merge-disabled="mergeDisabled"
      :launching-step-id="launchingStepId"
      :ai-recognition-model-configured="aiRecognitionModelConfigured"
      :clipboard-count="clipboardCount"
      :reset-view-token="mainResetViewToken"
      :start-action-groups="startActionGroups"
      :main-action-groups="mainActionGroups"
      :can-open-insert-menu="canOpenInsertMenu()"
      :is-start-action-disabled="isStartActionDisabled"
      :is-insert-action-disabled="isInsertActionDisabled"
      :is-app-execution-disabled="isAppExecutionDisabled"
      :label-step="labelFlowStep"
      :is-copy-selected="isCopySelected"
      @node-click="handleNodeClick"
      @copy="(indexes) => emit('copy', indexes)"
      @paste="(index, branch, beforeStepId) => emit('paste', index, branch, beforeStepId)"
      @remove="(index) => emit('remove', index)"
      @insert-action="(index, action, beforeStepId) => emit('insertAction', index, action, beforeStepId)"
      @insert-branch-action="(index, branch, action) => emit('insertBranchAction', index, branch, action)"
      @edit-input="(index) => emit('editInput', index)"
      @preview-linked-script="(index) => emit('previewLinkedScript', index)"
      @execute-step="(index) => emit('executeStep', index)"
      @update-step="(index, step) => updateStep(index, step)"
      @merge="mergeConditionId = steps[$event]?.id || ''"
    />

    <el-dialog
      v-model="flowDialogVisible"
      :title="t('流程总览')"
      @opened="searchTargetId && focusSearchResult(searchTargetId)"
      width="86vw"
      class="appium-flow-dialog"
      align-center
      append-to-body
      draggable
    >
      <div class="appium-flow-toolbar appium-flow-dialog__toolbar">
        <FlowNodeSearch v-model:query="searchQuery" :results="searchResults" :selected-id="searchTargetId" @select="focusSearchResult" />
        <template v-if="copyMode">
          <span class="appium-flow-toolbar__status">{{ t("已选择") }} {{ selectedCopyIndexes.length }} {{ t("个节点") }}</span>
          <el-tooltip :content="deleteMode ? t('删除选中') : t('复制选中')" placement="top" :show-after="200"><span class="flow-toolbar-icon">
          <el-button :aria-label="deleteMode ? t('删除选中') : t('复制选中')"
            size="small"
            :type="deleteMode ? 'danger' : 'primary'"
            :loading="deleting"
            :disabled="!selectedCopyIndexes.length || (deleteMode && (mergeDisabled || removeDisabled))"
            :icon="deleteMode ? Delete : CopyDocument"
            @click="deleteMode ? deleteSelectedNodes() : copySelectedNodes()"
          />
          </span></el-tooltip>
          <el-tooltip :content="t('取消')" placement="top" :show-after="200"><span class="flow-toolbar-icon"><el-button size="small" :icon="Close" :aria-label="t('取消')" @click="cancelCopyMode" /></span></el-tooltip>
        </template>
        <el-tooltip v-else :content="t('批量复制')" placement="top" :show-after="200"><span class="flow-toolbar-icon">
        <el-button :aria-label="t('批量复制')"
          size="small"
          :icon="CopyDocument"
          :disabled="!steps.length"
          @click="startCopyMode"
        />
        </span></el-tooltip>
        <el-tooltip v-if="!copyMode" :content="t('批量删除')" placement="top" :show-after="200"><span class="flow-toolbar-icon">
          <el-button :aria-label="t('批量删除')" size="small" :icon="Delete" :disabled="!steps.length || mergeDisabled || removeDisabled" @click="startDeleteMode" />
        </span></el-tooltip>
        <el-tooltip :content="t('还原位置')" placement="top" :show-after="200"><span class="flow-toolbar-icon">
          <el-button
            :aria-label="t('还原位置')"
            size="small"
            :icon="Aim"
            @click="resetDialogFlowPosition"
          />
        </span></el-tooltip>
      </div>
      <div class="flow-dialog-workspace" :class="{ 'flow-dialog-workspace--with-library': pointInsertion }">
        <OperationLibrary v-if="pointInsertion" :selected="Boolean(insertionPoint)" :clipboard-count="clipboardCount || 0" :disabled="!canOpenInsertMenu()" :is-action-disabled="isLibraryActionDisabled" @select="insertAtPoint" @paste="insertAtPoint(PASTE_COMMAND)" />
      <FlowCanvas
        :point-insertion="pointInsertion" :selected-insertion-id="insertionPoint?.id" @select-insertion="selectInsertion"
        :app-package="appPackage"
        :platform="platform"
        :app-activity="appActivity"
        @edit-entry="emit('editEntry')"
        :id="`${canvasId || 'appium-flow'}-dialog`"
        :search-target-id="searchTargetId"
        :search-focus-token="searchFocusToken"
        :search-active="flowDialogVisible"
        class="appium-flow-canvas--dialog"
        :steps="steps"
        :expanded-step-index="expandedStepIndex"
        :copy-mode="copyMode"
        :delete-mode="deleteMode"
        :selected-copy-indexes="selectedCopyIndexes"
        :disabled="disabled"
        :remove-disabled="removeDisabled"
        :merge-disabled="mergeDisabled"
        :launching-step-id="launchingStepId"
        :ai-recognition-model-configured="aiRecognitionModelConfigured"
        :clipboard-count="clipboardCount"
        :reset-view-token="dialogResetViewToken"
        :start-action-groups="startActionGroups"
        :main-action-groups="mainActionGroups"
        :can-open-insert-menu="canOpenInsertMenu()"
        :is-start-action-disabled="isStartActionDisabled"
        :is-insert-action-disabled="isInsertActionDisabled"
        :is-app-execution-disabled="isAppExecutionDisabled"
        :label-step="labelFlowStep"
        :is-copy-selected="isCopySelected"
        @node-click="handleNodeClick"
        @copy="(indexes) => emit('copy', indexes)"
        @paste="(index, branch, beforeStepId) => emit('paste', index, branch, beforeStepId)"
        @remove="(index) => emit('remove', index)"
        @insert-action="(index, action, beforeStepId) => emit('insertAction', index, action, beforeStepId)"
        @insert-branch-action="(index, branch, action) => emit('insertBranchAction', index, branch, action)"
        @edit-input="(index) => emit('editInput', index)"
        @preview-linked-script="(index) => emit('previewLinkedScript', index)"
        @execute-step="(index) => emit('executeStep', index)"
        @update-step="(index, step) => updateStep(index, step)"
        @merge="mergeConditionId = steps[$event]?.id || ''"
      />
      </div>
    </el-dialog>
    <MergeBranchesDialog :steps="steps" :condition-id="mergeConditionId" :disabled="mergeDisabled"
      @close="mergeConditionId = ''" @confirm="expandedStepIndex = null; emit('replaceSteps', $event)" />
  </div>
</template>

<style scoped>
.flow-dialog-workspace { display: contents; }
.flow-dialog-workspace--with-library { display: grid; grid-template-columns: 210px minmax(0, 1fr); gap: 12px; flex: 1; min-height: 0; }
.flow-toolbar-icon { display: inline-flex; }
.flow-toolbar-icon .el-button { width: 30px; height: 30px; padding: 0; }
</style>
