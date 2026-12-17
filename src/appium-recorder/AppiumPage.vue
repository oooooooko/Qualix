<script setup lang="ts">
import ExtendedOperationSettings from './components/ExtendedOperationSettings.vue';
import { defaultOperation, extendedElementOperations, extendedOperationLabels, isExtendedOperation, validateExtendedOperation } from './extended-operations';
import { locale, t } from '../i18n';
import { computed, h, nextTick, onMounted, onUnmounted, provide, reactive, shallowRef, useTemplateRef, watch } from 'vue';
import { flowBackgroundKey, normalizeFlowBackground, flowLineColorKey, normalizeFlowLineColor, flowLineStyleKey, normalizeFlowLineStyle, type FlowLineStyle, flowLayoutDirectionKey, normalizeFlowLayoutDirection, type FlowLayoutDirection, flowNodeColorKey, normalizeFlowNodeColor, flowNodeBorderColorKey, normalizeFlowNodeBorderColor } from './flow-appearance';
import { useCoordinatePicker } from './coordinate-preview';
import { DEFAULT_NODE_TIMEOUT_MS } from './node-timeout';
import { aiPromptPresetsKey, DEFAULT_AI_PROMPT_PRESETS, type AiPromptPreset } from './ai-prompt-presets';
import AiRecognitionPromptInput from './components/AiRecognitionPromptInput.vue';
import { ElForm, ElFormItem, ElInputNumber, ElMessage, ElMessageBox, ElOption, ElSelect } from 'element-plus';
import { ArrowDown, CaretRight, Check, CircleClose, CopyDocument, Delete, Document, Download, EditPen, Loading, Plus, Refresh, Upload, VideoPlay, View, Clock } from '@element-plus/icons-vue';
import RunHistoryDialog from './RunHistoryDialog.vue';
import type { AndroidDevice, AppPreset, DeviceAction } from '../types';
import { appPresetsForDevice } from '../app-presets';
import DevicePreviewPanel from '../components/device/DevicePreviewPanel.vue';
import LoopSettings from './components/LoopSettings.vue';
import BreakLoopSettings from './components/BreakLoopSettings.vue';
import VisualChangeEndPicker from './components/VisualChangeEndPicker.vue';
import PresetVariables from './components/PresetVariables.vue';
import { insertBeforeSharedStep } from './flow-insert';
import VariableExtractionSettings from './components/VariableExtractionSettings.vue';
import ScriptParameterSettings from './components/ScriptParameterSettings.vue';
import { validateVariables, validateExtraction, validateReturns, type TestVariable } from './variables';
import { breakLoopTarget, continueLoopTarget, defaultLoopConfig, enclosingLoops, validateLoop, validateLoopSteps } from './bounded-loop';
import {
  clearAppiumDeviceAppData,
  checkReportSummaryModel,
  deleteAppiumScript,
  downloadAppiumScript,
  getAppiumScripts,
  getAppiumTree,
  importAppiumScripts,
  launchAppiumDeviceApp,
  loadVariables,
  replayAppiumScript,
  saveAppiumScript,
  saveVariables,
  stopAppiumReplay,
  tapAppiumDevice,
} from './api';
import ComponentInspector from './components/ComponentInspector.vue';
import ExperimentalWorkspace from './components/ExperimentalWorkspace.vue';
import OperationLibrary from './components/OperationLibrary.vue';
import { PASTE_COMMAND } from './flow-graph';
import RecorderWorkspace from './components/RecorderWorkspace.vue';
import FlowCanvas from './components/FlowCanvas.vue';
import LongPressSettings from './components/LongPressSettings.vue';
import StageLogSettings from './components/StageLogSettings.vue';
import StopwatchSettings from './components/StopwatchSettings.vue';
import { defaultStopwatch, validateStopwatch, stopwatchTargetsKey, remapStopwatchIds } from './stopwatch';
import TextClickSettings from './components/TextClickSettings.vue';
import { textClickSelector } from './text-click';
import { DEFAULT_LOG_PREFIX, validateStageLog } from './stage-log';
import RandomValueSettings from './components/RandomValueSettings.vue';
import { defaultRandomValue, validateRandomValue } from './random-value';
import { variablePresetKey, variablePresetOptions, type VariablePresetContext } from './variable-presets';
import RecordedSteps from './components/RecordedSteps.vue';
import NewScriptDialog from './components/NewScriptDialog.vue';
import ScriptEntryDialog from './components/ScriptEntryDialog.vue';
import ScriptEditorDrawer from './components/ScriptEditorDrawer.vue';
import ScriptListItems from './components/ScriptListItems.vue';
import ScriptPlatformIcon from './components/ScriptPlatformIcon.vue';
import { assertLinkedScriptPlatforms, assertScriptPlatform, scriptPlatform, type ScriptPlatform } from './platform';
import { assertIosSteps, iosUnsupportedActions } from '../ios/capabilities';
import VisualChangeDialog from './components/VisualChangeDialog.vue';
import ImageCheckDialog from './components/ImageCheckDialog.vue';
import AiRecognitionTestDialog from './components/AiRecognitionTestDialog.vue';
import { validateAiRecognitionPrompt } from './ai-recognition';
import { DEFAULT_REPORT_SUMMARY_PROMPT, REPORT_SUMMARY_PROMPT_PRESETS, type ReportSummaryConfig } from './report-summary';
import { createImageCheckConfig, validateImageCheck, type ImageCheckConfig } from './image-check';
import {
  createFlowClipboard,
  pasteFlowClipboard,
  type FlowClipboard,
} from './flow-copy';
import { labelFlowStep } from './flow-labels';
import { validateLongPress } from './long-press';
import { nativeControlName, matchesNativeControl } from './native-control-state';
import { normalizeLegacyNestedConditionBranches } from './flow-normalize';
import { removeFlowStep } from './flow-remove';
import type { FlowActionGroup, InsertAction } from './flow-graph';
import { findTopmostNodeAtPoint, flattenNodes, parseWindowHierarchy } from './tree';
import {
  boundsToVisualRegion,
  createStepId,
  normalizeVisualChangeConfig,
  syncVisualChangeThreshold,
  visualRegionToBounds,
} from './visual-change';
import {
  findOpenVisualChangeStarts,
  nextVisualChangePairLabel,
} from './visual-change-pairs';
import type {
  AppiumNode,
  AppiumRecordedScript,
  AppiumScriptDraft,
  AppiumRecordedStep,
  AppiumVisualChangeConfig,
  AppiumVisualChangeRegion,
} from './types';

type NodeStepType = 'tap' | 'input' | 'waitFor';
type BranchName = 'yes' | 'no';
type LegacyFlow = NonNullable<AppiumRecordedStep['flow']> & { scope?: string };
type SwipeGesture = NonNullable<AppiumRecordedStep['swipe']>;
type SwipeForm = SwipeGesture & { direction: string };
type BranchTarget = {
  beforeStepId?: string;
  stepId: string;
  branch: BranchName;
  updateTarget?: boolean;
  entryTargetId?: string;
  nextTargetId?: string;
};
type RecorderAction = InsertAction;

const WORKBENCH_TAB_STORAGE_KEY = 'android-midscene-automation:appium-workbench-tab';
const workspaceRef = shallowRef<InstanceType<typeof RecorderWorkspace>>();
const historyScript = shallowRef<{ id: string; name: string } | null>(null);
const AUTO_TREE_REFRESH_INTERVAL_MS = 1800;
const externalExecutionBusy = computed(() => props.externalBusy === true);
const emit = defineEmits<{ busyChange: [busy: boolean]; scriptOpened: []; draftChange: [draft: AppiumScriptDraft] }>();

const readonlyFlowActionGroups: FlowActionGroup[] = [];
const readonlyFlowSelectedIndexes: number[] = [];
const recordReplayVideo = shallowRef(false);
const selectedReportTemplateName = shallowRef('');

const props = defineProps<{
  aiRecognitionModelConfigured?: boolean;
  aiPromptPresets?: AiPromptPreset[];
  reportSummary?: ReportSummaryConfig;
  flowBackgroundColor?: string;
  flowNodeColor?: string;
  flowNodeBorderColor?: string;
  flowLineColor?: string;
  flowLineStyle?: FlowLineStyle;
  flowLayoutDirection?: FlowLayoutDirection;
  active: boolean;
  experimental?: boolean;
  canvasOnly?: boolean;
  canvasDraft?: AppiumScriptDraft | null;
  canvasScriptId?: string;
  canvasRevision?: number;
  externalBusy?: boolean;
  scriptsRevision?: number;
  requestedScriptId?: string;
  appPresets: AppPreset[];
  deviceActions: readonly DeviceAction[];
  playgroundAvailable: boolean;
  playgroundDeviceId: string;
  playgroundFrameUrl: string;
  playgroundPreviewError: string;
  devicePreviewUrl: string;
  androidDevices: AndroidDevice[];
  deviceWidth: number;
  deviceHeight: number;
  switchAndroidDevice: (deviceId: string) => Promise<void>;
  triggerDeviceKey: (keyCode: number) => Promise<void>;
  refreshDevicePreview: () => void | Promise<void>;
  swipeDevice: (
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    duration?: number,
  ) => Promise<void>;
}>();

// provide/inject 随组件关系传递，放大弹窗 teleport 后也能使用同一颜色。
provide(flowBackgroundKey, computed(() => normalizeFlowBackground(props.flowBackgroundColor)));
provide(flowNodeColorKey, computed(() => normalizeFlowNodeColor(props.flowNodeColor)));
provide(flowNodeBorderColorKey, computed(() => normalizeFlowNodeBorderColor(props.flowNodeBorderColor)));
provide(flowLineColorKey, computed(() => normalizeFlowLineColor(props.flowLineColor)));
provide(flowLineStyleKey, computed(() => normalizeFlowLineStyle(props.flowLineStyle)));
provide(flowLayoutDirectionKey, computed(() => normalizeFlowLayoutDirection(props.flowLayoutDirection)));
const availableAiPromptPresets = computed(() => props.aiPromptPresets ?? DEFAULT_AI_PROMPT_PRESETS);
const availableReportTemplates = computed(() => [
  ...REPORT_SUMMARY_PROMPT_PRESETS,
  ...(props.reportSummary?.customPresets || []),
]);
const selectedReportTemplate = computed(() => availableReportTemplates.value.find(item => item.name === selectedReportTemplateName.value));
provide(aiPromptPresetsKey, availableAiPromptPresets);
const selectedDeviceId = computed(() => props.playgroundDeviceId);
const tree = shallowRef<AppiumNode | null>(null);
const selectedNode = shallowRef<AppiumNode | null>(null);
const scripts = shallowRef<AppiumRecordedScript[]>([]);
const selectedScriptId = shallowRef('');
const editingScript = shallowRef<AppiumRecordedScript | null>(null);
const scriptListSelectedId = shallowRef('');
watch(selectedScriptId, id => { scriptListSelectedId.value = id; });
const insertionSelected = shallowRef(false);
function libraryActionDisabled(action: InsertAction) { return recordedStepsRef.value?.isLibraryActionDisabled(action) ?? true; }
const recordedStepsRef = useTemplateRef('recordedStepsRef');
const newScriptDialogVisible = shallowRef(false);
const scriptEntryDialogVisible = shallowRef(false);
const newScriptRevision = shallowRef(0);
const storedWorkbenchTab = props.canvasOnly ? null : window.localStorage.getItem(props.experimental ? 'qualix:experimental-workbench-tab' : WORKBENCH_TAB_STORAGE_KEY);
const activeWorkbenchTab = shallowRef<'recording' | 'scripts' | 'variables'>(storedWorkbenchTab === 'scripts' ? 'scripts' : storedWorkbenchTab === 'variables' ? 'variables' : 'recording');
const steps = shallowRef<AppiumRecordedStep[]>([]);
const aiRecognitionTestStep = shallowRef<AppiumRecordedStep | null>(null);
const flowClipboard = shallowRef<FlowClipboard | null>(null);
const rawXml = shallowRef('');
const currentActivity = shallowRef('');
const replayOutput = shallowRef('');
const replayOutputDialogVisible = shallowRef(false);
const linkedScriptDialogVisible = shallowRef(false);
const linkedScriptEditingId = shallowRef('');
const linkedScriptTargetId = shallowRef('');
const linkedParameters = reactive<AppiumRecordedStep>({ id: 'link-parameters', type: 'runScript', label: '', parameters: [], returns: [] });
const linkedScriptInsertIndex = shallowRef<number | undefined>();
const linkedScriptBranchTarget = shallowRef<BranchTarget | null>(null);
const linkedScriptExpectedActivity = shallowRef('');
const linkedScriptPreviewVisible = shallowRef(false);
const linkedScriptPreviewScriptId = shallowRef('');
const linkedScriptPreviewResetToken = shallowRef(0);
const visualChangeDialogVisible = shallowRef(false);
const imageCheckDraft = shallowRef<AppiumRecordedStep | null>(null);
let imageCheckIndex: number | undefined;
let imageCheckBranch: BranchTarget | undefined;
let imageCheckEditing = false;
const imageCheckPicking = shallowRef(false);
const visualChangePicking = shallowRef(false);
const visualChangeInsertIndex = shallowRef<number | undefined>();
const visualChangeBranchTarget = shallowRef<BranchTarget | null>(null);
const visualChangeConfig = shallowRef<AppiumVisualChangeConfig>(normalizeVisualChangeConfig());
const loadingTree = shallowRef(false);
const saving = shallowRef(false);
const importingScript = shallowRef(false);
const scriptImportInput = shallowRef<HTMLInputElement | null>(null);
const deletingScriptId = shallowRef('');
const duplicatingScriptId = shallowRef('');
const downloadingScriptId = shallowRef('');
const replaying = shallowRef(false);
const preparingReplay = shallowRef(false);
const stoppingReplay = shallowRef(false);
const activeReplayDeviceId = shallowRef('');
const recordingTap = shallowRef(false);
const resolvingNavigation = shallowRef(false);
const launchingApp = shallowRef(false);
const executingAppStepId = shallowRef('');
const pendingNavigation = shallowRef<{
  beforeActivity: string;
  afterActivity: string;
} | null>(null);
type TreePayload = Awaited<ReturnType<typeof getAppiumTree>>;
let treeRequest: Promise<TreePayload> | null = null;
let treeGeometryRevision: number | undefined;
let autoTreeRefreshTimer: number | null = null;
let autoTreeRefreshInFlight = false;

const form = reactive({
  name: '',
  platform: 'android' as ScriptPlatform,
  appPackage: '',
  appActivity: '',
});
const appOptions = computed(() => appPresetsForDevice(props.appPresets, props.androidDevices, selectedDeviceId.value));
const customAppOption = computed(() => {
  const device = props.androidDevices.find(item => item.id === selectedDeviceId.value);
  return form.appPackage && !props.appPresets.some(app => app.packageName === form.appPackage)
    && (!device || form.platform === scriptPlatform(device.platform)) ? form.appPackage : '';
});
// Hide an incompatible saved selection without rewriting the script or its nodes.
const selectedAppOption = computed({
  get: () => appOptions.value.some(app => app.packageName === form.appPackage) ? form.appPackage : customAppOption.value,
  set: (value: string) => { form.appPackage = value; },
});
watch(() => props.androidDevices.find(device => device.id === selectedDeviceId.value)?.platform, platform => {
  if (!selectedScriptId.value && !steps.value.length) form.platform = scriptPlatform(platform);
}, { immediate: true });
const stopwatchTargets = computed(() => [
  ...scripts.value.filter(script => script.id !== selectedScriptId.value),
  { name: form.name || '当前脚本', steps: steps.value },
].flatMap(script => script.steps.flatMap((step, index) => step.type === 'stopwatch' && step.stopwatch?.action === 'start' && step.stopwatch.timerId
  ? [{ timerId: step.stopwatch.timerId, name: step.stopwatch.name,
    label: t("{0} · {1} · 节点 {2} · {3}", { 0: step.stopwatch.name, 1: script.name, 2: index + 1, 3: step.stopwatch.timerId }) }] : [])));
provide(stopwatchTargetsKey, stopwatchTargets);
const scriptVariables = shallowRef<TestVariable[]>([]);
const globalVariables = shallowRef<TestVariable[]>([]);
const variablePresetsLoading = shallowRef(false);
const variablePresetsError = shallowRef('');
const availableVariablePresets = computed(() => variablePresetOptions(globalVariables.value, scriptVariables.value));
const pendingRandomValue = shallowRef<{ step: AppiumRecordedStep; index?: number; branchTarget?: BranchTarget } | null>(null);
let variablePresetsRequest: Promise<void> | undefined;

function refreshVariablePresets(): Promise<void> {
  if (variablePresetsRequest) return variablePresetsRequest;
  variablePresetsLoading.value = true;
  variablePresetsError.value = '';
  variablePresetsRequest = loadVariables('/api/appium-recorder/variables').then(result => {
    globalVariables.value = result.variables;
  }).catch(error => {
    variablePresetsError.value = error instanceof Error ? error.message : '预设变量加载失败';
  }).finally(() => {
    variablePresetsLoading.value = false;
    variablePresetsRequest = undefined;
  });
  return variablePresetsRequest;
}

const variablePresets: VariablePresetContext = {
  options: availableVariablePresets, loading: variablePresetsLoading, error: variablePresetsError,
  refresh: refreshVariablePresets, open: () => setActiveWorkbenchTab('variables'),
};
provide(variablePresetKey, variablePresets);

function validateRandomValueTarget(step: AppiumRecordedStep, presets = availableVariablePresets.value) {
  if (!presets.some(variable => variable.name === step.randomValue?.name)) {
    throw new Error(`节点「${step.label}」请选择已有预设变量；没有对应 key 时请先到“预设变量”添加`);
  }
}

async function validateRandomValueTargets(list: AppiumRecordedStep[], variables: TestVariable[]) {
  const randomSteps = list.filter(step => step.type === 'randomValue');
  if (!randomSteps.length) return list;
  await refreshVariablePresets();
  const presets = variablePresetOptions(globalVariables.value, variables);
  randomSteps.forEach(step => validateRandomValueTarget(step, presets));
  return list.map(step => step.randomValue && presets.some(variable => variable.name === step.randomValue!.name && variable.sensitive)
    ? { ...step, randomValue: { ...step.randomValue, sensitive: true } } : step);
}

function resumeRandomValue() {
  const pending = pendingRandomValue.value;
  if (!pending) return;
  setActiveWorkbenchTab('recording');
  void addAction('randomValue', pending.index, pending.branchTarget);
}

const savedDraftSnapshot = shallowRef('');
const currentDraftSnapshot = computed(() => JSON.stringify({
  name: form.name,
  platform: form.platform,
  appPackage: form.appPackage,
  appActivity: form.appActivity,
  steps: steps.value,
  variables: scriptVariables.value,
}));
const flowClipboardCount = computed(() => flowClipboard.value?.steps.length || 0);
const hasUnsavedChanges = computed(() => currentDraftSnapshot.value !== savedDraftSnapshot.value);

function markDraftSaved() {
  savedDraftSnapshot.value = currentDraftSnapshot.value;
}

function onVariablesSaved(id: string, variables: TestVariable[]) {
  const script = scripts.value.find(item => item.id === id);
  if (script) script.variables = variables;
  if (id && selectedScriptId.value === id) {
    // 仅更新变量的已保存基线，不把尚未保存的节点标记为已保存。
    const snapshot = JSON.parse(savedDraftSnapshot.value);
    savedDraftSnapshot.value = JSON.stringify({ ...snapshot, variables });
  }
}

function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (!hasUnsavedChanges.value && !externalExecutionBusy.value) return;
  event.preventDefault();
  event.returnValue = '';
}

markDraftSaved();

const selectedScript = computed(() => scripts.value.find((script) => script.id === selectedScriptId.value) || null);
const scriptListSelection = computed(() => scripts.value.find(script => script.id === scriptListSelectedId.value) || null);
const scriptListBusy = computed(() => newScriptDisabled.value || Boolean(duplicatingScriptId.value || downloadingScriptId.value || deletingScriptId.value));
const linkableScripts = computed(() => scripts.value.filter((script) => script.id !== selectedScriptId.value));
const linkedScriptTarget = computed(() => scripts.value.find((script) => script.id === linkedScriptTargetId.value) || null);
const linkedScriptPreviewScript = computed(() => (
  scripts.value.find((script) => script.id === linkedScriptPreviewScriptId.value) || null
));
const compatibleLinkableScripts = computed(() => linkableScripts.value.filter(
  (script) => {
    if (script.appPackage !== form.appPackage) return false;
    try {
      assertScriptPlatform(script, form.platform);
      assertLinkedScriptPlatforms(script, id => scripts.value.find(item => item.id === id));
      return true;
    } catch { return false; }
  },
));
const replayPlatformError = computed(() => {
  if (!selectedScript.value) return '';
  try {
    const device = props.androidDevices.find(item => item.id === selectedDeviceId.value);
    if (!device || device.status !== 'device') return '请选择在线设备后再回放';
    // Legacy responses from the Android device inventory have no platform field.
    const devicePlatform = scriptPlatform(device.platform);
    const draft = { ...selectedScript.value, platform: form.platform, steps: steps.value };
    assertScriptPlatform(draft, devicePlatform);
    assertLinkedScriptPlatforms(draft, id => scripts.value.find(item => item.id === id));
    if (devicePlatform === 'ios') {
      assertIosSteps(steps.value);
      for (const script of scripts.value) {
        // Dependency platform validation above walks reachable scripts only;
        // detailed capability checks are repeated by the server before dispatch.
        if (steps.value.some(step => step.type === 'runScript' && step.value === script.id)) assertIosSteps(script.steps);
      }
      if (recordReplayVideo.value) return 'iOS 暂不支持回放录屏，请关闭录制回放视频';
    }
    return '';
  } catch (error) { return error instanceof Error ? error.message : '脚本平台校验失败'; }
});
const hasSelectedAppPackage = computed(() => Boolean(form.appPackage.trim()));
const scriptActivityMismatch = computed(() => {
  const expectedActivity = form.appActivity.trim();
  if (!expectedActivity) return false;
  return currentActivity.value !== expectedActivity;
});
const recordingBusy = computed(() => (
  recordingTap.value
  || resolvingNavigation.value
  || Boolean(pendingNavigation.value)
));
const recordingLocked = computed(() => recordingBusy.value || replaying.value || preparingReplay.value || externalExecutionBusy.value);
const newScriptDisabled = computed(() => saving.value || recordingLocked.value || launchingApp.value || importingScript.value);
const overlayBounds = computed(() => flattenNodes(tree.value).flatMap((node) => (
  node.bounds ? [{ id: node.id, ...node.bounds }] : []
)));
const selectedBounds = computed(() => {
  const bounds = selectedNode.value?.bounds;
  return bounds && selectedNode.value ? { id: selectedNode.value.id, ...bounds } : undefined;
});
const visualChangeSelectedRegion = computed(() => {
  if (imageCheckDraft.value?.imageCheck?.target === 'region') return visualRegionToBounds('image-check-region', imageCheckDraft.value.imageCheck.region);
  if (!visualChangeDialogVisible.value || visualChangeConfig.value.mode !== 'region') return undefined;
  return visualRegionToBounds('visual-change-region', visualChangeConfig.value.region);
});
const visualChangeRegionSelectionEnabled = computed(() => (
  (visualChangeDialogVisible.value && visualChangeConfig.value.mode === 'region') || imageCheckDraft.value?.imageCheck?.target === 'region'
));

const coordinatePicker = useCoordinatePicker(
  computed(() => Boolean(selectedDeviceId.value) && !recordingLocked.value && !visualChangeRegionSelectionEnabled.value),
  () => workspaceRef.value?.showPreview(),
);
const pickingCoordinate = coordinatePicker.picking;
watch([selectedDeviceId, () => props.active], () => coordinatePicker.cancel());

function stepWithBranchTarget(step: AppiumRecordedStep, branchTarget: BranchTarget) {
  return {
    ...step,
    flow: {
      ...(step.flow || {}),
      parentConditionId: branchTarget.stepId,
      parentBranch: branchTarget.branch,
      ...(branchTarget.nextTargetId ? { successTargetId: branchTarget.nextTargetId } : {}),
    },
  };
}

function insertStep(step: AppiumRecordedStep, index?: number, branchTarget?: BranchTarget) {
  if (branchTarget?.beforeStepId) {
    steps.value = insertBeforeSharedStep(steps.value, branchTarget.beforeStepId, [step], [step.id]);
    return steps.value.find(item => item.id === step.id)!;
  }
  let nextSteps = [...steps.value];
  let insertedStep = branchTarget ? stepWithBranchTarget(step, branchTarget) : step;
  if (index === -1) {
    nextSteps.unshift(insertedStep);
  } else if (typeof index === 'number') {
    const previousStep = nextSteps[index];
    const previousTargetId = previousStep?.flow?.successTargetId;
    const shouldRewireSuccess = previousStep
      && previousTargetId
      && !(branchTarget && previousStep.id === branchTarget.stepId);
    if (shouldRewireSuccess) {
      insertedStep = {
        ...insertedStep,
        flow: {
          ...(insertedStep.flow || {}),
          successTargetId: previousTargetId,
        },
      };
      nextSteps[index] = {
        ...previousStep,
        flow: {
          ...(previousStep.flow || {}),
          successTargetId: insertedStep.id,
        },
      };
    }
    nextSteps.splice(index + 1, 0, insertedStep);
  } else {
    nextSteps.push(insertedStep);
  }
  if (branchTarget?.updateTarget) {
    const targetKey = branchTarget.branch === 'yes' ? 'yesTargetId' : 'noTargetId';
    nextSteps = nextSteps.map((item) => (
      item.id === branchTarget.stepId
        ? {
            ...item,
            flow: {
              ...(item.flow || {}),
              nodeKind: 'condition',
              [targetKey]: branchTarget.entryTargetId || insertedStep.id,
            },
          }
        : item
    ));
  }
  steps.value = nextSteps;
  return insertedStep;
}

function copyFlowNodes(indexes: number[]) {
  try {
    flowClipboard.value = createFlowClipboard(steps.value, indexes);
    ElMessage.success(t("已复制 {0} 个节点", { 0: flowClipboardCount.value }));
  } catch (error) {
    ElMessage.warning(t(error instanceof Error ? error.message : t("复制节点失败")));
  }
}

function pasteFlowNodes(index: number, branch?: BranchName, beforeStepId?: string) {
  if (!flowClipboard.value) {
    ElMessage.warning(t("请先复制节点"));
    return;
  }
  if (recordingBusy.value) {
    ElMessage.warning(t("页面操作处理中，请稍后再粘贴"));
    return;
  }
  try {
    const nextSteps = pasteFlowClipboard(steps.value, flowClipboard.value, {
      afterIndex: index,
      branch,
      beforeStepId,
    });
    validateLoopSteps(nextSteps);
    steps.value = nextSteps;
    ElMessage.success(t("已粘贴 {0} 个节点{1}", { 0: flowClipboardCount.value, 1: branch ? `到${branch === 'yes' ? '是' : '否'}分支` : '' }));
    flowClipboard.value = null;
  } catch (error) {
    ElMessage.warning(t(error instanceof Error ? error.message : t("粘贴节点失败")));
  }
}

function normalizeLegacyFlowScope(step: AppiumRecordedStep): AppiumRecordedStep {
  const flow = step.flow as LegacyFlow | undefined;
  if (!flow?.scope) return step;
  const nextFlow = { ...flow };
  delete nextFlow.scope;
  return {
    ...step,
    flow: Object.keys(nextFlow).length ? nextFlow : undefined,
  };
}

function updateBranchTarget(stepId: string, branch: BranchName, targetId: string) {
  const targetKey = branch === 'yes' ? 'yesTargetId' : 'noTargetId';
  steps.value = steps.value.map((step) => (
    step.id === stepId
      ? {
          ...step,
          flow: {
            ...(step.flow || {}),
            nodeKind: 'condition',
            [targetKey]: targetId,
          },
        }
      : step
  ));
}

function attachStepToBranch(stepId: string, conditionId: string, branch: BranchName) {
  steps.value = steps.value.map((step) => (
    step.id === stepId
      ? {
          ...step,
          flow: {
            ...(step.flow || {}),
            parentConditionId: conditionId,
            parentBranch: branch,
          },
        }
      : step
  ));
}

function applyBranchTargetToInsertedStep(inserted: AppiumRecordedStep, branchTarget: BranchTarget) {
  attachStepToBranch(inserted.id, branchTarget.stepId, branchTarget.branch);
  if (branchTarget.nextTargetId) {
    steps.value = steps.value.map((step) => (
      step.id === inserted.id
        ? {
            ...step,
            flow: { ...(step.flow || {}), successTargetId: branchTarget.nextTargetId },
          }
        : step
    ));
  }
  if (branchTarget.updateTarget) {
    updateBranchTarget(
      branchTarget.stepId,
      branchTarget.branch,
      branchTarget.entryTargetId || inserted.id,
    );
  }
}

function branchContextForInsert(index: number, branch: BranchName) {
  const anchor = steps.value[index];
  if (!anchor) return undefined;
  if (anchor.flow?.nodeKind === 'condition') {
    return { condition: anchor, conditionIndex: index };
  }
  if (anchor.flow?.parentConditionId && anchor.flow.parentBranch === branch) {
    const conditionIndex = steps.value.findIndex((step) => step.id === anchor.flow?.parentConditionId);
    const condition = conditionIndex >= 0 ? steps.value[conditionIndex] : undefined;
    return condition ? { condition, conditionIndex } : undefined;
  }
  return undefined;
}

function nextBranchStepAfter(conditionId: string, branch: BranchName, index: number) {
  return steps.value.slice(index + 1).find((step) => (
    step.flow?.parentConditionId === conditionId && step.flow.parentBranch === branch
  ));
}

function createStep(type: NodeStepType, node: AppiumNode): AppiumRecordedStep {
  const labelMap = {
    tap: '点击',
    input: '输入',
    waitFor: '等待出现',
  };
  return {
    id: `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    type,
    label: `${t(labelMap[type])} ${node.label}`,
    hierarchyMode: 'compressed',
    selector: node.selector,
    contextSelector: node.contextSelector,
    selectorChain: node.xpath && node.selector.value !== node.xpath
      ? [{ strategy: 'xpath', value: node.xpath, unique: true, matchCount: 1 }]
      : undefined,
    fallback: node.bounds ? { strategy: 'bounds', centerX: node.bounds.centerX, centerY: node.bounds.centerY } : undefined,
    timeoutMs: type === 'waitFor' ? DEFAULT_NODE_TIMEOUT_MS : undefined,
    pageBefore: currentPageSnapshot(node),
    snapshot: {
      text: node.text,
      resourceId: node.resourceId,
      contentDesc: node.contentDesc,
      className: node.className,
    },
  };
}

async function copyReplayOutput() {
  if (!replayOutput.value) return;
  await navigator.clipboard.writeText(replayOutput.value);
  ElMessage.success(t("执行日志已复制"));
}

function clearReplayOutput() {
  replayOutput.value = '';
  replayOutputDialogVisible.value = false;
}

function createDelayStep(timeoutMs: number): AppiumRecordedStep {
  return {
    id: `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    type: 'delay',
    label: t("延时 {0}ms", { 0: timeoutMs }),
    timeoutMs,
  };
}

function createNodeActionStep(
  type: AppiumRecordedStep['type'],
  label: string,
  node: AppiumNode,
  options: Pick<AppiumRecordedStep, 'timeoutMs' | 'value'> = {},
): AppiumRecordedStep {
  return {
    id: `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    type,
    label: `${t(label)} ${node.label}`,
    hierarchyMode: 'compressed',
    selector: node.selector,
    contextSelector: node.contextSelector,
    selectorChain: node.xpath && node.selector.value !== node.xpath
      ? [{ strategy: 'xpath', value: node.xpath, unique: true, matchCount: 1 }]
      : undefined,
    fallback: node.bounds ? { strategy: 'bounds', centerX: node.bounds.centerX, centerY: node.bounds.centerY } : undefined,
    ...options,
    pageBefore: currentPageSnapshot(node),
    snapshot: {
      text: node.text,
      resourceId: node.resourceId,
      contentDesc: node.contentDesc,
      className: node.className,
    },
  };
}

function createKeyStep(keyCode: number, label = '按返回键'): AppiumRecordedStep {
  return {
    id: `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    type: 'key',
    label: t(label),
    keyCode,
  };
}

function swipePreset(direction: string): { direction: string; label: string; swipe: SwipeGesture } {
  const normalizedDirection = ({ 上: 'up', 下: 'down', 左: 'left', 右: 'right' } as Record<string, string>)[direction] || direction;
  const width = props.deviceWidth || 1080;
  const height = props.deviceHeight || 1920;
  const centerX = Math.round(width * 0.5);
  const centerY = Math.round(height * 0.5);
  const distanceX = Math.round(width * 0.35);
  const distanceY = Math.round(height * 0.35);
  const swipeMap: Record<string, SwipeGesture> = {
    up: { startX: centerX, startY: centerY + distanceY, endX: centerX, endY: centerY - distanceY, duration: 500 },
    down: { startX: centerX, startY: centerY - distanceY, endX: centerX, endY: centerY + distanceY, duration: 500 },
    left: { startX: centerX + distanceX, startY: centerY, endX: centerX - distanceX, endY: centerY, duration: 500 },
    right: { startX: centerX - distanceX, startY: centerY, endX: centerX + distanceX, endY: centerY, duration: 500 },
  };
  const labelMap: Record<string, string> = { up: '上滑', down: '下滑', left: '左滑', right: '右滑' };
  return {
    direction: normalizedDirection,
    label: t(labelMap[normalizedDirection] || '滑动'),
    swipe: swipeMap[normalizedDirection] || swipeMap.up,
  };
}

function createSwipeStep(input: { label: string; swipe: SwipeGesture }): AppiumRecordedStep {
  return {
    id: `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    type: 'swipe',
    label: input.label,
    swipe: input.swipe,
  };
}

function createWaitActivityStep(activity: string): AppiumRecordedStep {
  return {
    id: `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    type: 'waitActivity',
    label: t("等待 Activity {0}", { 0: activity }),
    value: activity,
    timeoutMs: DEFAULT_NODE_TIMEOUT_MS,
  };
}

function createRunScriptStep(script: AppiumRecordedScript): AppiumRecordedStep {
  return {
    id: `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    type: 'runScript',
    label: t("连接脚本 {0}", { 0: script.name }),
    value: script.id,
    flow: { nodeKind: 'action' },
  };
}

function createNoopStep(): AppiumRecordedStep {
  return {
    id: createStepId(),
    type: 'noop',
    label: t("空节点"),
    flow: { nodeKind: 'action' },
  };
}

function defaultVisualChangeRegion(): AppiumVisualChangeRegion {
  const width = props.deviceWidth || 1080;
  const height = props.deviceHeight || 1920;
  const regionWidth = Math.max(1, Math.round(width * 0.5));
  const regionHeight = Math.max(1, Math.round(height * 0.25));
  return {
    x: Math.max(0, Math.round((width - regionWidth) / 2)),
    y: Math.max(0, Math.round((height - regionHeight) / 2)),
    width: regionWidth,
    height: regionHeight,
  };
}

function updateImageCheck(config: ImageCheckConfig) {
  if (imageCheckDraft.value) imageCheckDraft.value = { ...imageCheckDraft.value, imageCheck: config };
}

function useImageCheckElement() {
  const node = selectedNode.value;
  if (!node?.bounds || !imageCheckDraft.value?.imageCheck) return;
  const located = createNodeActionStep('imageCheck', '图像判断', node);
  imageCheckDraft.value = { ...imageCheckDraft.value, selector: located.selector, contextSelector: located.contextSelector,
    selectorChain: located.selectorChain, hierarchyMode: located.hierarchyMode, fallback: undefined,
    imageCheck: { ...imageCheckDraft.value.imageCheck, target: 'element', region: boundsToVisualRegion(node.bounds) } };
}

function confirmImageCheck() {
  const draft = imageCheckDraft.value;
  if (!draft || recordingLocked.value) return;
  try {
    validateImageCheck(draft.imageCheck);
    if (draft.imageCheck?.target === 'element' && (!draft.selector || draft.selector.strategy === 'bounds')) throw new Error('请选择具有有效定位信息的组件');
    if (imageCheckEditing) {
      const index = steps.value.findIndex(step => step.id === draft.id);
      if (index < 0) throw new Error('原节点已删除');
      updateStep(index, draft);
    } else insertStep(draft, imageCheckIndex, imageCheckBranch);
    imageCheckDraft.value = null;
    imageCheckPicking.value = false;
  } catch (error) { ElMessage.warning(t((error as Error).message)); }
}

function currentVisualChangeConfig() {
  const bounds = selectedNode.value?.bounds;
  return normalizeVisualChangeConfig({
    mode: bounds ? 'selectedElement' : 'region',
    region: bounds ? boundsToVisualRegion(bounds) : defaultVisualChangeRegion(),
  } as AppiumVisualChangeConfig);
}

function createVisualChangeStartStep(config: AppiumVisualChangeConfig): AppiumRecordedStep {
  const normalizedConfig = normalizeVisualChangeConfig(config);
  const pairId = createStepId();
  const pairLabel = nextVisualChangePairLabel(steps.value);
  const visualChange = {
    ...normalizedConfig,
    role: 'start' as const,
    pairId,
    pairLabel,
    startStepId: '',
    endStepId: '',
  };
  const node = normalizedConfig.mode === 'selectedElement' ? selectedNode.value : null;
  if (node) {
    const step = createNodeActionStep('visualChange', `${pairLabel}-开始节点`, node);
    return {
      ...step,
      label: t("{0}-开始节点", { 0: pairLabel }),
      visualChange,
      flow: { ...(step.flow || {}), nodeKind: 'assertion' },
    };
  }
  return {
    id: createStepId(),
    type: 'visualChange',
    label: t("{0}-开始节点", { 0: pairLabel }),
    visualChange,
    flow: { nodeKind: 'assertion' },
  };
}

function createVisualChangeEndStep(startStep: AppiumRecordedStep): AppiumRecordedStep {
  const config = normalizeVisualChangeConfig(startStep.visualChange);
  const id = createStepId();
  const pairLabel = config.pairLabel || '检测画面变化';
  const pairId = config.pairId || startStep.id;
  return {
    id,
    type: 'visualChange',
    label: t("{0}-结束节点", { 0: pairLabel }),
    visualChange: {
      ...config,
      role: 'end',
      pairId,
      startStepId: startStep.id,
      endStepId: id,
    },
    flow: { nodeKind: 'assertion' },
  };
}

function linkedScriptExitActivity(script: AppiumRecordedScript) {
  for (let index = script.steps.length - 1; index >= 0; index -= 1) {
    const activity = script.steps[index]?.pageAfter?.activity;
    if (activity) return activity;
  }
  return script.appActivity;
}

function expectedActivityAfterStep(index?: number) {
  const scriptActivity = form.appActivity || currentActivity.value;
  if (typeof index !== 'number' || index < 0) return scriptActivity;

  const previousStep = steps.value[index];
  if (!previousStep) return scriptActivity;
  if (previousStep.type === 'runScript') {
    const script = scripts.value.find((item) => item.id === previousStep.value);
    if (script) return linkedScriptExitActivity(script);
  }
  return previousStep.pageAfter?.activity || previousStep.pageBefore?.activity || scriptActivity;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function treeSignature(root: AppiumNode | null) {
  return flattenNodes(root)
    .slice(0, 300)
    .map((node) => [
      node.resourceId,
      node.text,
      node.contentDesc,
      node.className,
      node.xpath,
    ].join('|'))
    .join('\n');
}

async function fetchTreePayload(forceFresh = false) {
  if (forceFresh && treeRequest) await treeRequest.catch(() => undefined);
  if (treeRequest) return treeRequest;

  const request = getAppiumTree(selectedDeviceId.value);
  treeRequest = request;
  try {
    return await request;
  } finally {
    if (treeRequest === request) treeRequest = null;
  }
}

function applyTreeSnapshot(payload: TreePayload, parsedTree: AppiumNode | null, clearSelection: boolean) {
  if (payload.deviceId !== selectedDeviceId.value) return;
  const previousSelection = clearSelection ? null : selectedNode.value;
  rawXml.value = payload.xml;
  treeGeometryRevision = payload.geometry?.revision;
  currentActivity.value = payload.activity || '';
  tree.value = parsedTree;
  selectedNode.value = previousSelection
    ? flattenNodes(parsedTree).find((node) => (
        node.id === previousSelection.id || node.xpath === previousSelection.xpath
      )) || null
    : null;
}

function currentPageSnapshot(node = selectedNode.value) {
  return {
    activity: currentActivity.value,
    packageName: node?.packageName || '',
    treeSignature: treeSignature(tree.value),
    selectedNodePath: node?.xpath || '',
  };
}

function ensureAppPackageSelected() {
  if (hasSelectedAppPackage.value) return true;
  ElMessage.warning(t("请先设置 App 包名"));
  return false;
}

function getSelectedNode() {
  if (selectedNode.value) return selectedNode.value;
  ElMessage.warning(t("请先选择组件"));
  return null;
}

async function loadTreeSnapshot(clearSelection = true, forceFresh = false) {
  const payload = await fetchTreePayload(forceFresh);
  if (payload.deviceId !== selectedDeviceId.value) throw new Error('设备已切换，请重新刷新组件树');
  const parsedTree = parseWindowHierarchy(payload.xml);
  applyTreeSnapshot(payload, parsedTree, clearSelection);
  return {
    activity: payload.activity || '',
    signature: treeSignature(parsedTree),
    tree: parsedTree,
  };
}

function stopAutoTreeRefresh() {
  if (autoTreeRefreshTimer === null) return;
  window.clearTimeout(autoTreeRefreshTimer);
  autoTreeRefreshTimer = null;
}

function scheduleAutoTreeRefresh(delay = AUTO_TREE_REFRESH_INTERVAL_MS) {
  stopAutoTreeRefresh();
  if (!props.active || !selectedDeviceId.value || replaying.value || externalExecutionBusy.value) return;
  autoTreeRefreshTimer = window.setTimeout(() => {
    autoTreeRefreshTimer = null;
    void syncTreeWhenPageChanges();
  }, delay);
}

async function pauseAutoTreeRefresh() {
  stopAutoTreeRefresh();
  const pendingRequest = treeRequest;
  if (pendingRequest) await pendingRequest.catch(() => undefined);
  await wait(300);
}

async function syncTreeWhenPageChanges() {
  if (
    autoTreeRefreshInFlight
    || loadingTree.value
    || recordingBusy.value
    || replaying.value
    || externalExecutionBusy.value
    || launchingApp.value
  ) {
    scheduleAutoTreeRefresh();
    return;
  }

  autoTreeRefreshInFlight = true;
  try {
    const payload = await fetchTreePayload();
    const changed = (payload.activity || '') !== currentActivity.value
      || payload.xml !== rawXml.value;
    if (changed) {
      applyTreeSnapshot(payload, parseWindowHierarchy(payload.xml), false);
    }
  } catch {
    // A transient ADB/UIAutomator failure should not interrupt recording.
  } finally {
    autoTreeRefreshInFlight = false;
    scheduleAutoTreeRefresh();
  }
}

async function loadScripts() {
  const payload = await getAppiumScripts();
  scripts.value = payload.scripts || [];
  if (selectedScriptId.value && !scripts.value.some((script) => script.id === selectedScriptId.value)) {
    selectedScriptId.value = '';
  }
  if (!scripts.value.some(script => script.id === scriptListSelectedId.value)) {
    scriptListSelectedId.value = selectedScriptId.value || scripts.value[0]?.id || '';
  }
}

async function switchDevice(deviceId: string) {
  stopAutoTreeRefresh();
  tree.value = null;
  selectedNode.value = null;
  currentActivity.value = '';
  await props.switchAndroidDevice(deviceId);
}

async function triggerDeviceKey(keyCode: number) {
  if (!selectedDeviceId.value) return;
  try {
    await props.triggerDeviceKey(keyCode);
    scheduleAutoTreeRefresh(500);
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : t("设备操作失败")));
  }
}

async function refreshTree() {
  if (loadingTree.value || replaying.value) return;
  if (!selectedDeviceId.value) {
    ElMessage.warning(t("请选择设备"));
    return;
  }
  loadingTree.value = true;
  try {
    await loadTreeSnapshot(true, true);
    props.refreshDevicePreview();
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : t("刷新组件树失败")));
  } finally {
    loadingTree.value = false;
  }
}

async function exportTreeXml() {
  if (loadingTree.value || replaying.value || externalExecutionBusy.value || !selectedDeviceId.value) return;
  loadingTree.value = true;
  try {
    const payload = await fetchTreePayload(true);
    const blob = new Blob([payload.xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `app-components-${Date.now()}.xml`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : t('导出组件 XML 失败')));
  } finally {
    loadingTree.value = false;
  }
}

async function executeFlowStep(index: number) {
  const step = steps.value[index];
  if (step?.type === 'aiRecognition') {
    if (replaying.value || recordingBusy.value) { ElMessage.warning(t("设备正在执行操作，请稍后测试")); return; }
    aiRecognitionTestStep.value = { ...step };
    return;
  }
  if (!step || (step.type !== 'launchApp' && step.type !== 'clearAppData')) return;
  if (launchingApp.value) return;
  if (!selectedDeviceId.value) {
    ElMessage.warning(t("请选择设备"));
    return;
  }
  const packageName = step.value?.trim() || form.appPackage;
  if (!packageName || (!props.appPresets.some((app) => app.packageName === packageName)
    && !(packageName === form.appPackage && hasSelectedAppPackage.value))) {
    ElMessage.warning(t("当前节点没有匹配的预设 App"));
    return;
  }

  if (step.type === 'clearAppData') {
    const confirmed = await ElMessageBox.confirm(
      t('Android 将清除该 App 的全部数据和缓存，登录状态与本地设置也会被重置。'),
      t('确认清理 App 缓存'),
      {
        confirmButtonText: t('确认清理'),
        cancelButtonText: t('取消'),
        type: 'warning',
        center: true,
      },
    ).catch(() => false);
    if (!confirmed) return;
  }

  launchingApp.value = true;
  executingAppStepId.value = step.id;
  try {
    if (step.type === 'clearAppData') {
      await clearAppiumDeviceAppData({ deviceId: selectedDeviceId.value, packageName });
    } else {
      await launchAppiumDeviceApp({ deviceId: selectedDeviceId.value, packageName });
    }
    props.refreshDevicePreview();
    await wait(800);
    await loadTreeSnapshot(true, true);
    props.refreshDevicePreview();
    if (step.type === 'clearAppData') {
      ElMessage.success(t("App 数据与缓存已清理"));
    } else if (scriptActivityMismatch.value) {
      ElMessage.warning(t("App 已启动，当前页面仍为 {0}", { 0: currentActivity.value || '-' }));
    } else {
      ElMessage.success(t("已进入脚本绑定页面"));
    }
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : t("App 操作失败")));
  } finally {
    launchingApp.value = false;
    executingAppStepId.value = '';
  }
}

function selectNodeFromPoint(point: { x: number; y: number }) {
  if (pickingCoordinate.value) {
    coordinatePicker.select(point);
    return;
  }
  const node = findTopmostNodeAtPoint(tree.value, point.x, point.y);
  if (node) {
    selectedNode.value = node;
    workspaceRef.value?.showTree();
    return;
  }
  ElMessage.warning(t("未命中组件树节点"));
}

async function swipePreview(gesture: {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  duration: number;
}) {
  if (recordingBusy.value || replaying.value) return;
  if (!selectedDeviceId.value) return;
  try {
    await props.swipeDevice(
      gesture.startX,
      gesture.startY,
      gesture.endX,
      gesture.endY,
      gesture.duration,
    );
    scheduleAutoTreeRefresh(500);
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : t("滑动失败")));
  }
}

async function recordTapStep(index?: number, branchTarget?: BranchTarget) {
  if (!selectedNode.value || recordingTap.value) return;
  if (!ensureAppPackageSelected()) return;
  if (!selectedDeviceId.value) {
    ElMessage.warning(t("请选择设备"));
    return;
  }
  const node = selectedNode.value;
  const bounds = node.bounds;
  if (!bounds) {
    ElMessage.warning(t("当前组件没有可点击坐标"));
    return;
  }
  const beforeActivity = currentActivity.value;
  const step = createStep('tap', node);
  const inserted = insertStep(step, index, branchTarget);
  recordingTap.value = true;
  try {
    await tapAppiumDevice({ deviceId: selectedDeviceId.value, x: bounds.centerX, y: bounds.centerY, geometryRevision: treeGeometryRevision });
    await wait(1200);
    const after = await loadTreeSnapshot(true, true);
    steps.value = steps.value.map((item) => (
      item.id === step.id ? { ...item, pageAfter: currentPageSnapshot() } : item
    ));
    const activityChanged = Boolean(beforeActivity && after.activity && beforeActivity !== after.activity);
    if (activityChanged) {
      pendingNavigation.value = {
        beforeActivity,
        afterActivity: after.activity,
      };
      return step;
    }
    ElMessage.success(t("已录制点击"));
    return step;
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : t("录制点击失败")));
    return undefined;
  } finally {
    recordingTap.value = false;
  }
}

async function addStep(type: NodeStepType, index?: number, branchTarget?: BranchTarget) {
  if (recordingBusy.value) return;
  if (!selectedNode.value) return;
  if (!ensureAppPackageSelected()) return;
  if (type === 'tap') {
    return recordTapStep(index, branchTarget);
  }
  const step = createStep(type, selectedNode.value);
  if (type === 'input') step.value = '';
  return insertStep(step, index, branchTarget);
}

async function addDelayStep(index?: number, branchTarget?: BranchTarget) {
  if (recordingBusy.value) return;
  const input = await ElMessageBox.prompt(t('请输入延时时间，单位毫秒'), t('添加延时'), {
    inputValue: '1000',
    inputPattern: /^[1-9]\d{0,5}$/,
    inputErrorMessage: t('请输入 1 到 999999 之间的整数'),
    confirmButtonText: t('添加'),
    cancelButtonText: t('取消'),
  }).catch(() => null);
  if (!input) return;
  const timeoutMs = Number(input.value);
  const step = createDelayStep(timeoutMs);
  return insertStep(step, index, branchTarget);
}

function toSwipeNumber(value: unknown, fallback: number) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(number) : fallback;
}

function patchSwipeForm(form: SwipeForm, key: keyof SwipeGesture, value: unknown) {
  form[key] = toSwipeNumber(value, form[key]);
}

function renderSwipeForm(form: SwipeForm) {
  const coordinateInput = (label: string, key: keyof SwipeGesture, min = 0) => h(ElFormItem, { label }, () => h(ElInputNumber, {
    modelValue: form[key],
    min,
    max: 99999,
    precision: 0,
    controlsPosition: 'right',
    'onUpdate:modelValue': (value: number | undefined) => patchSwipeForm(form, key, value),
  }));

  return h(ElForm, { labelPosition: 'top', size: 'small', class: 'appium-swipe-dialog-form' }, () => [
    h(ElFormItem, { label: t("滑动方向") }, () => h(ElSelect, {
      modelValue: form.direction,
      'onUpdate:modelValue': (value: string) => {
        const preset = swipePreset(value);
        form.direction = preset.direction;
        Object.assign(form, preset.swipe);
      },
    }, () => [
      h(ElOption, { label: t("上滑"), value: 'up' }),
      h(ElOption, { label: t("下滑"), value: 'down' }),
      h(ElOption, { label: t("左滑"), value: 'left' }),
      h(ElOption, { label: t("右滑"), value: 'right' }),
    ])),
    h('div', { class: 'appium-swipe-dialog-grid' }, () => [
      coordinateInput('起点 X', 'startX'),
      coordinateInput('起点 Y', 'startY'),
      coordinateInput('终点 X', 'endX'),
      coordinateInput('终点 Y', 'endY'),
      coordinateInput('时长 ms', 'duration', 80),
    ]),
  ]);
}

async function addSwipeStep(index?: number, branchTarget?: BranchTarget) {
  const preset = swipePreset('up');
  const form = reactive<SwipeForm>({
    direction: preset.direction,
    ...preset.swipe,
  });
  const result = await ElMessageBox({
    title: t("添加滑动"),
    message: renderSwipeForm(form),
    showCancelButton: true,
    confirmButtonText: t("添加"),
    cancelButtonText: t("取消"),
    customClass: 'appium-swipe-message-box',
  }).catch(() => null);
  if (!result) return;
  const finalPreset = swipePreset(form.direction);
  return insertStep(createSwipeStep({
    label: finalPreset.label,
    swipe: {
      startX: toSwipeNumber(form.startX, finalPreset.swipe.startX),
      startY: toSwipeNumber(form.startY, finalPreset.swipe.startY),
      endX: toSwipeNumber(form.endX, finalPreset.swipe.endX),
      endY: toSwipeNumber(form.endY, finalPreset.swipe.endY),
      duration: Math.max(80, toSwipeNumber(form.duration, finalPreset.swipe.duration)),
    },
  }), index, branchTarget);
}

function openLinkedScriptDialog(index?: number, branchTarget?: BranchTarget) {
  linkedScriptEditingId.value = '';
  if (!linkableScripts.value.length) {
    ElMessage.warning(t("暂无可连接的已保存脚本"));
    return;
  }
  linkedScriptBranchTarget.value = branchTarget || null;
  linkedScriptExpectedActivity.value = expectedActivityAfterStep(index);
  if (!compatibleLinkableScripts.value.length) {
    ElMessage.warning(t("没有属于当前 App 且平台一致的可连接脚本"));
    linkedScriptExpectedActivity.value = '';
    linkedScriptBranchTarget.value = null;
    return;
  }
  linkedScriptTargetId.value = compatibleLinkableScripts.value[0]?.id || '';
  linkedParameters.parameters = [];
  linkedParameters.returns = [];
  linkedScriptInsertIndex.value = index;
  linkedScriptDialogVisible.value = true;
}

function addLinkedScriptStep() {
  try { validateVariables(linkedParameters.parameters); validateReturns(linkedParameters.returns); }
  catch (error) { ElMessage.error(t(error instanceof Error ? error.message : String(error))); return; }
  const script = scripts.value.find((item) => item.id === linkedScriptTargetId.value);
  if (!script) {
    ElMessage.warning(t("请选择要连接的脚本"));
    return;
  }
  if (script.appPackage !== form.appPackage) {
    ElMessage.error(t("连接脚本必须属于当前 App"));
    return;
  }
  try {
    assertScriptPlatform(script, form.platform);
    assertLinkedScriptPlatforms(script, id => scripts.value.find(item => item.id === id));
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : '脚本平台校验失败'));
    return;
  }
  const editingIndex = linkedScriptEditingId.value ? steps.value.findIndex(step => step.id === linkedScriptEditingId.value) : -1;
  if (linkedScriptEditingId.value && editingIndex < 0) { ElMessage.warning(t("原节点已删除，请重新打开")); return; }
  if (editingIndex >= 0) {
    const original = steps.value[editingIndex]!;
    updateStep(editingIndex, { ...original, value: script.id,
      ...(original.label.startsWith('连接脚本 ') ? { label: t("连接脚本 {0}", { 0: script.name }) } : {}),
      parameters: JSON.parse(JSON.stringify(linkedParameters.parameters || [])), returns: JSON.parse(JSON.stringify(linkedParameters.returns || [])) });
  } else insertStep(
    { ...createRunScriptStep(script), parameters: JSON.parse(JSON.stringify(linkedParameters.parameters || [])), returns: JSON.parse(JSON.stringify(linkedParameters.returns || [])) },
    linkedScriptInsertIndex.value,
    linkedScriptBranchTarget.value || undefined,
  );
  linkedScriptInsertIndex.value = undefined;
  linkedScriptBranchTarget.value = null;
  linkedScriptExpectedActivity.value = '';
  linkedScriptDialogVisible.value = false;
  ElMessage.success(t(editingIndex >= 0 ? t("已修改连接脚本") : t("已添加连接脚本步骤")));
  linkedScriptEditingId.value = '';
}

function closeLinkedScriptDialog() {
  linkedScriptEditingId.value = '';
  linkedScriptDialogVisible.value = false;
  linkedScriptInsertIndex.value = undefined;
  linkedScriptBranchTarget.value = null;
  linkedScriptExpectedActivity.value = '';
}

function openLinkedScriptPreview(scriptId = linkedScriptTargetId.value) {
  const script = scripts.value.find((item) => item.id === scriptId);
  if (!script) {
    ElMessage.warning(t("请选择要预览的脚本"));
    return;
  }
  linkedScriptPreviewScriptId.value = script.id;
  linkedScriptPreviewResetToken.value += 1;
  linkedScriptPreviewVisible.value = true;
}

function previewLinkedScriptStep(index: number) {
  openLinkedScriptPreview(steps.value[index]?.value || '');
}

function loadPreviewScriptForEditing() {
  if (!linkedScriptPreviewScript.value) return;
  linkedScriptPreviewVisible.value = false;
  linkedScriptDialogVisible.value = false;
  loadScript(linkedScriptPreviewScript.value);
}

function openVisualChangeDialog(index?: number, branchTarget?: BranchTarget) {
  visualChangeInsertIndex.value = index;
  visualChangeBranchTarget.value = branchTarget || null;
  visualChangeConfig.value = currentVisualChangeConfig();
  visualChangePicking.value = false;
  visualChangeDialogVisible.value = true;
}

function closeVisualChangeDialog() {
  visualChangeDialogVisible.value = false;
  visualChangePicking.value = false;
  visualChangeInsertIndex.value = undefined;
  visualChangeBranchTarget.value = null;
}

function updateVisualChangeConfig(config: AppiumVisualChangeConfig) {
  visualChangeConfig.value = normalizeVisualChangeConfig(config);
}

function pickVisualChangeRegion() {
  if (!selectedDeviceId.value) {
    ElMessage.warning(t("请选择设备"));
    return;
  }
  visualChangeConfig.value = normalizeVisualChangeConfig({
    ...visualChangeConfig.value,
    mode: 'region',
  });
  visualChangePicking.value = true;
  workspaceRef.value?.showPreview();
  ElMessage.info(t("请在设备预览中拖拽框选检测区域"));
}

function applyVisualChangeRegion(region: AppiumVisualChangeRegion) {
  if (imageCheckDraft.value?.imageCheck) {
    updateImageCheck({ ...imageCheckDraft.value.imageCheck, region, screenWidth: props.deviceWidth || 0, screenHeight: props.deviceHeight || 0 });
    imageCheckPicking.value = false;
    return;
  }
  visualChangeConfig.value = normalizeVisualChangeConfig({
    ...visualChangeConfig.value,
    mode: 'region',
    region,
  });
  visualChangePicking.value = false;
  ElMessage.success(t("已选择检测区域"));
}

function confirmVisualChangeStep() {
  const config = normalizeVisualChangeConfig(visualChangeConfig.value);
  if (config.mode === 'selectedElement' && !selectedNode.value?.bounds) {
    ElMessage.warning(t("当前没有可用的选中元素，请先选择组件或改为手动框选区域"));
    return;
  }
  const step = createVisualChangeStartStep(config);
  insertStep(
    step,
    visualChangeInsertIndex.value,
    visualChangeBranchTarget.value || undefined,
  );
  closeVisualChangeDialog();
  ElMessage.success(t("已添加检测画面变化开始节点"));
}

function isReadonlyFlowActionDisabled(_action: InsertAction) {
  return true;
}

function isReadonlyFlowAppExecutionDisabled(_action: 'launchApp' | 'clearAppData') {
  return true;
}

function isReadonlyFlowCopySelected(_index: number) {
  return false;
}

function addSharedAction(action: RecorderAction, index: number, beforeStepId?: string) {
  if (!beforeStepId) return addAction(action, index);
  const target = steps.value.find(step => step.id === beforeStepId);
  if (!target) return;
  return addAction(action, index, { beforeStepId, stepId: target.flow?.parentConditionId || '', branch: target.flow?.parentBranch || 'yes' });
}

async function addAction(
  action: RecorderAction,
  index?: number,
  branchTarget?: BranchTarget,
) {
  if (recordingBusy.value) return;
  if (form.platform === 'ios' && iosUnsupportedActions.has(action)) { ElMessage.warning(t('此操作仅支持 Android')); return; }
  if (!ensureAppPackageSelected()) return;
  if (action === 'clearAppData' && steps.value.some((step) => step.type === 'clearAppData')) {
    ElMessage.warning(t("清理 App 缓存节点只能添加一个"));
    return;
  }
  if (action === 'clearAppData' && index !== -1) {
    ElMessage.warning(t("清理 App 缓存只能从开始节点添加"));
    return;
  }
  if (isExtendedOperation(action)) {
    const originalSteps = steps.value;
    const originalApp = form.appPackage;
    const step = reactive<AppiumRecordedStep>({ id: createStepId(), type: action, label: extendedOperationLabels[action],
      value: ['backgroundApp','activateApp','deepLink','appState','permissions'].includes(action) ? form.appPackage : undefined,
      selector: extendedElementOperations.has(action) ? { ...(selectedNode.value?.selector || { strategy: 'id', value: '' }) } : undefined,
      timeoutMs: 30000, operation: defaultOperation(action),
      flow: { nodeKind: ['scrollFind','attributeCheck','appState'].includes(action) ? 'condition' : 'action' },
    });
    const accepted = await ElMessageBox({
      title: t(extendedOperationLabels[action]),
      customClass: 'extended-operation-dialog',
      message: h(ElForm, { labelPosition: 'top', size: 'large' }, () => h(ExtendedOperationSettings, { step, platform: form.platform, onUpdate: patch => Object.assign(step, patch) })),
      showCancelButton: true, confirmButtonText: t('添加'), cancelButtonText: t('取消'), closeOnClickModal: false,
      beforeClose: (result, _instance, done) => {
        if (result === 'confirm') { try { validateExtendedOperation(step); } catch (error) { ElMessage.warning(t((error as Error).message)); return; } }
        done();
      },
    }).then(() => true).catch(() => false);
    if (accepted && !recordingLocked.value) {
      if (steps.value !== originalSteps || form.appPackage !== originalApp) { ElMessage.warning(t('流程已变化，请重新选择插入位置')); return; }
      return insertStep(JSON.parse(JSON.stringify(step)), index, branchTarget);
    }
    return;
  }
  if (action === 'runScript') {
    openLinkedScriptDialog(index, branchTarget);
    return;
  }
  if (action === 'delay') {
    return addDelayStep(index, branchTarget);
  }
  if (action === 'openGallery') {
    return insertStep({ id: createStepId(), type: 'openGallery', label: t("启动相册"), flow: { nodeKind: 'action' } }, index, branchTarget);
  }
  if (action === 'endFlow') {
    return insertStep({ id: createStepId(), type: 'endFlow', label: t("终止流程"), flow: { nodeKind: 'action' } }, index, branchTarget);
  }
  if (action === 'loop') {
    const step = reactive<AppiumRecordedStep>({
      id: createStepId(), type: 'loop', label: t("有界循环"), loop: defaultLoopConfig(),
      hierarchyMode: 'compressed',
      selector: selectedNode.value?.selector ? { ...selectedNode.value.selector } : { strategy: 'id', value: '' },
      flow: { nodeKind: 'condition' },
    });
    const result = await ElMessageBox({
      title: t("添加有界循环"),
      message: h(ElForm, { labelPosition: 'top' }, () => h(LoopSettings, { step, onUpdate: (patch) => Object.assign(step, patch) })),
      showCancelButton: true, confirmButtonText: t("添加"), cancelButtonText: t("取消"),
      beforeClose: (action, _instance, done) => {
        if (action === 'confirm') {
          try { validateLoop(step); } catch (error) { ElMessage.warning(t((error as Error).message)); return; }
        }
        done();
      },
    }).catch(() => null);
    if (result) return insertStep({ ...step, loop: { ...step.loop! }, selector: { ...step.selector! } }, index, branchTarget);
    return;
  }
  if (action === 'breakLoop') {
    const step: AppiumRecordedStep = { id: createStepId(), type: 'breakLoop', label: t("退出循环"), flow: { nodeKind: 'action' } };
    const scoped = reactive(branchTarget ? stepWithBranchTarget(step, branchTarget) : step);
    const loops = enclosingLoops(steps.value, scoped);
    if (!loops.length) { ElMessage.warning(t("退出循环只能添加在循环体内")); return; }
    scoped.breakLoopTargetId = loops[0]!.id;
    const result = await ElMessageBox({
      title: t("添加退出循环"),
      message: h(ElForm, { labelPosition: 'top' }, () => h(BreakLoopSettings, { step: scoped, steps: steps.value, onUpdate: (patch) => Object.assign(scoped, patch) })),
      showCancelButton: true, confirmButtonText: t("添加"), cancelButtonText: t("取消"),
      beforeClose: (action, _instance, done) => {
        if (action === 'confirm') {
          try { breakLoopTarget(steps.value, scoped); } catch (error) { ElMessage.warning(t((error as Error).message)); return; }
        }
        done();
      },
    }).catch(() => null);
    if (result) return insertStep({ ...step, breakLoopTargetId: scoped.breakLoopTargetId }, index, branchTarget);
    return;
  }
  if (action === 'continueLoop') {
    const step: AppiumRecordedStep = { id: createStepId(), type: 'continueLoop', label: t("继续下一次循环"), flow: { nodeKind: 'action' } };
    const scoped = reactive(branchTarget ? stepWithBranchTarget(step, branchTarget) : step);
    const loops = enclosingLoops(steps.value, scoped);
    if (!loops.length) { ElMessage.warning(t("继续下一次循环只能添加在循环体内")); return; }
    scoped.continueLoopTargetId = loops[0]!.id;
    const result = await ElMessageBox({
      title: t("添加继续下一次循环"),
      message: h(ElForm, { labelPosition: 'top' }, () => h(BreakLoopSettings, {
        step: scoped,
        steps: steps.value,
        mode: 'continue',
        onUpdate: (patch) => Object.assign(scoped, patch),
      })),
      showCancelButton: true, confirmButtonText: t("添加"), cancelButtonText: t("取消"),
      beforeClose: (action, _instance, done) => {
        if (action === 'confirm') {
          try { continueLoopTarget(steps.value, scoped); } catch (error) { ElMessage.warning(t((error as Error).message)); return; }
        }
        done();
      },
    }).catch(() => null);
    if (result) return insertStep({ ...step, continueLoopTargetId: scoped.continueLoopTargetId }, index, branchTarget);
    return;
  }
  if (action === 'imageCheck') {
    imageCheckIndex = index;
    imageCheckBranch = branchTarget;
    imageCheckEditing = false;
    imageCheckPicking.value = false;
    imageCheckDraft.value = { id: createStepId(), type: 'imageCheck', label: t("图像判断"), hierarchyMode: 'compressed', flow: { nodeKind: 'condition' },
      imageCheck: { ...createImageCheckConfig(), region: defaultVisualChangeRegion(), screenWidth: props.deviceWidth || 0, screenHeight: props.deviceHeight || 0 } };
    if (selectedNode.value?.bounds) useImageCheckElement();
    return;
  }
  if (action === 'aiRecognition') {
    const draft = reactive({ value: '', error: '' });
    const result = await ElMessageBox({
      title: t("添加 AI 识别"),
      message: () => h(ElForm, { labelPosition: 'top', style: { width: 'min(380px, calc(100vw - 64px))' } },
        () => h(ElFormItem, { label: t("识别内容"), error: draft.error },
          () => h(AiRecognitionPromptInput, {
            modelValue: draft.value, presets: availableAiPromptPresets.value,
            placeholder: t("例如：检查当前画面有没有显示黑屏"),
            'onUpdate:modelValue': (value: string) => { draft.value = value; draft.error = ''; },
          }))),
      showCancelButton: true, confirmButtonText: t("添加"), cancelButtonText: t("取消"),
      beforeClose: (action, _instance, done) => {
        if (action === 'confirm') {
          try { draft.value = validateAiRecognitionPrompt(draft.value); }
          catch (error) { draft.error = error instanceof Error ? error.message : '识别内容无效'; return; }
        }
        done();
      },
    }).catch(() => null);
    if (!result) return;
    return insertStep({ id: createStepId(), type: 'aiRecognition', label: t("AI 识别"), value: draft.value, aiBranchEnabled: false, timeoutMs: DEFAULT_NODE_TIMEOUT_MS, flow: { nodeKind: 'action' } }, index, branchTarget);
  }
  if (action === 'textClick') {
    const step = reactive<AppiumRecordedStep>({
      id: createStepId(), type: 'textClick', label: t("文字点击"), value: '', timeoutMs: DEFAULT_NODE_TIMEOUT_MS,
      hierarchyMode: 'compressed',
      flow: { nodeKind: 'condition', textMatch: 'exact' },
    });
    const result = await ElMessageBox({
      title: t("添加文字点击"),
      message: h(ElForm, { labelPosition: 'top', style: { width: 'min(380px, calc(100vw - 64px))' } },
        () => h(TextClickSettings, { step, onUpdate: (patch) => Object.assign(step, patch) })),
      showCancelButton: true, confirmButtonText: t("添加"), cancelButtonText: t("取消"),
      beforeClose: (action, _instance, done) => {
        if (action === 'confirm') {
          try { textClickSelector(step); }
          catch (error) { ElMessage.warning(t((error as Error).message)); return; }
        }
        done();
      },
    }).catch(() => null);
    if (result) return insertStep({ ...step }, index, branchTarget);
    return;
  }
  if (action === 'tap' || action === 'input' || action === 'waitFor') {
    return addStep(action, index, branchTarget);
  }
  if (action === 'keyBack') {
    return insertStep(createKeyStep(4, '系统返回'), index, branchTarget);
  }
  if (action === 'keyHome') {
    return insertStep(createKeyStep(3, 'Home 键'), index, branchTarget);
  }
  if (action === 'keyRecent') {
    return insertStep(createKeyStep(187, '最近任务'), index, branchTarget);
  }
  if (action === 'keyPower') {
    return insertStep(createKeyStep(26, '电源键'), index, branchTarget);
  }
  if (action === 'waitActivity') {
    const input = await ElMessageBox.prompt(t('请输入目标 Activity'), t('等待 Activity'), {
      inputValue: currentActivity.value,
      confirmButtonText: t('添加'),
      cancelButtonText: t('取消'),
    }).catch(() => null);
    if (input?.value) return insertStep(createWaitActivityStep(input.value), index, branchTarget);
    return;
  }
  if (action === 'swipe') {
    return addSwipeStep(index, branchTarget);
  }
  if (action === 'visualChange' || action === 'visualChangeStart') {
    openVisualChangeDialog(index, branchTarget);
    return;
  }
  if (action === 'visualChangeEnd') {
    const candidates = findOpenVisualChangeStarts(steps.value, index, branchTarget);
    if (!candidates.length) {
      ElMessage.warning(t("当前分支没有可对应的检测画面变化开始节点"));
      return;
    }
    let selectedId = candidates.length === 1 ? candidates[0].id : '';
    if (candidates.length > 1) {
      selectedId = await new Promise<string>((resolve) => { void ElMessageBox({
        title: t("选择要结束的画面变化检测"),
        showConfirmButton: false,
        showCancelButton: false,
        callback: () => resolve(''),
        message: h(VisualChangeEndPicker, {
          candidates: candidates.map(step => ({ id: step.id, label: step.visualChange?.pairLabel || step.label, number: steps.value.findIndex(item => item.id === step.id) + 1 })),
          onSelect: (id: string) => { resolve(id); ElMessageBox.close(); },
        }),
      }); });
      if (!selectedId) return;
    }
    // 选择期间流程可能发生变化；插入前重新检查配对，不能使用过期候选。
    const startStep = findOpenVisualChangeStarts(steps.value, index, branchTarget).find(step => step.id === selectedId);
    if (!startStep) {
      ElMessage.warning(t("该开始节点已结束或不再属于当前路径，请重新选择"));
      return;
    }
    const inserted = insertStep(createVisualChangeEndStep(startStep), index, branchTarget);
    ElMessage.success(t("已添加 {0}", { 0: inserted.label }));
    return inserted;
  }
  if (action === 'pinch') {
    const input = await ElMessageBox.prompt(t('请输入缩放方向：放大 / 缩小'), t('添加双指缩放'), {
      inputValue: locale.value === 'zh-CN' ? '放大' : 'out',
      inputPattern: /^(放大|缩小|out|in)$/,
      inputErrorMessage: t('只能输入 放大 或 缩小'),
      confirmButtonText: t('添加'),
      cancelButtonText: t('取消'),
    }).catch(() => null);
    if (!input?.value) return;
    const direction = input.value === '缩小' || input.value === 'in' ? 'in' : 'out';
    return insertStep({
      id: `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      type: 'pinch',
      label: direction === 'out' ? t('双指放大') : t('双指缩小'),
      pinch: {
        direction,
        centerX: Math.round((props.deviceWidth || 1080) / 2),
        centerY: Math.round((props.deviceHeight || 1920) / 2),
        percent: 0.5,
      },
    }, index, branchTarget);
  }
  if (action === 'noop') {
    return insertStep(createNoopStep(), index, branchTarget);
  }
  if (action === 'log') {
    const step = reactive<AppiumRecordedStep>({
      id: createStepId(), type: 'log', label: t("输出日志"), logPrefix: DEFAULT_LOG_PREFIX, value: '',
    });
    const result = await ElMessageBox({
      title: t("添加输出日志"),
      message: h(ElForm, { labelPosition: 'top', style: { width: 'min(380px, calc(100vw - 64px))' } }, () => h(StageLogSettings, {
        step, onUpdate: (patch) => Object.assign(step, patch),
      })),
      showCancelButton: true, confirmButtonText: t("添加"), cancelButtonText: t("取消"),
      beforeClose: (action, _instance, done) => {
        const error = action === 'confirm' ? validateStageLog(step) : '';
        if (error) { ElMessage.warning(t(error)); return; }
        done();
      },
    }).catch(() => null);
    if (result) return insertStep({ ...step }, index, branchTarget);
    return;
  }
  if (action === 'stopwatch') {
    const step = reactive<AppiumRecordedStep>({ id: createStepId(), type: 'stopwatch', label: t("计时打点"), stopwatch: defaultStopwatch(), flow: { nodeKind: 'action' } });
    const result = await ElMessageBox({
      title: t("添加计时打点"),
      message: h(ElForm, { labelPosition: 'top', style: { width: 'min(380px, calc(100vw - 64px))' } }, () => h(StopwatchSettings, { step, targets: stopwatchTargets.value, onUpdate: patch => Object.assign(step, patch) })),
      showCancelButton: true, confirmButtonText: t("添加"), cancelButtonText: t("取消"),
      beforeClose: (action, _instance, done) => {
        if (action === 'confirm') {
          try { validateStopwatch(step.stopwatch); } catch (error) { ElMessage.warning(t((error as Error).message)); return; }
        }
        done();
      },
    }).catch(() => null);
    if (result) return insertStep({ ...step, stopwatch: { ...step.stopwatch! } }, index, branchTarget);
    return;
  }
  if (action === 'randomValue') {
    const step = reactive<AppiumRecordedStep>(pendingRandomValue.value?.step || {
      id: createStepId(), type: 'randomValue', label: t("获取随机值"), randomValue: { ...defaultRandomValue(), name: '' }, flow: { nodeKind: 'action' },
    });
    pendingRandomValue.value = null;
    const dialogPresets: VariablePresetContext = { ...variablePresets, open: () => {
      pendingRandomValue.value = { step: JSON.parse(JSON.stringify(step)), index, branchTarget };
      ElMessageBox.close();
      variablePresets.open();
    } };
    const result = await ElMessageBox({
      title: t("添加获取随机值"),
      message: h(ElForm, { labelPosition: 'top', style: { width: 'min(380px, calc(100vw - 64px))', maxHeight: '65vh', overflowY: 'auto', paddingRight: '4px' } }, () => h(RandomValueSettings, {
        step, presets: dialogPresets, onUpdate: patch => Object.assign(step, patch),
      })),
      showCancelButton: true, confirmButtonText: t("添加"), cancelButtonText: t("取消"),
      beforeClose: (action, _instance, done) => {
        if (action === 'confirm') {
          try {
            validateRandomValueTarget(step);
            validateRandomValue(step.randomValue);
            if (availableVariablePresets.value.some(variable => variable.name === step.randomValue!.name && variable.sensitive)) step.randomValue!.sensitive = true;
          } catch (error) { ElMessage.warning(t(error instanceof Error ? error.message : '随机值配置无效')); return; }
        }
        done();
      },
    }).catch(() => null);
    if (result) return insertStep(JSON.parse(JSON.stringify(step)), index, branchTarget);
    return;
  }
  if (action === 'launchApp') {
    return insertStep({
      id: `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      type: 'launchApp',
      label: t("启动 APP {0}", { 0: form.appPackage }),
      value: form.appPackage,
    }, index, branchTarget);
  }
  if (action === 'stopApp') {
    return insertStep({ id: createStepId(), type: 'stopApp', label: t("杀死 APP {0}", { 0: form.appPackage }),
      value: form.appPackage, flow: { nodeKind: 'action' } }, index, branchTarget);
  }
  if (action === 'clearAppData') {
    return insertStep({
      id: `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      type: 'clearAppData',
      label: t("清理 APP 缓存（含数据）{0}", { 0: form.appPackage }),
      value: form.appPackage,
    }, index);
  }
  const node = getSelectedNode();
  if (!node) return;
  if (action === 'extractVariable') {
    const step = reactive<AppiumRecordedStep>({ ...createNodeActionStep('extractVariable', '提取变量', node), extractVariable: { name: '', attribute: 'text', sensitive: false }, flow: { nodeKind: 'action' } });
    const result = await ElMessageBox({
      title: t("提取组件到变量"),
      message: h(ElForm, { labelPosition: 'top' }, () => h(VariableExtractionSettings, { step, onUpdate: patch => Object.assign(step, patch) })),
      showCancelButton: true, confirmButtonText: t("添加"), cancelButtonText: t("取消"),
      beforeClose: (action, _instance, done) => {
        if (action === 'confirm') {
          try { validateExtraction(step.extractVariable); } catch (error) { ElMessage.error(t(error instanceof Error ? error.message : String(error))); return; }
        }
        done();
      },
    }).catch(() => null);
    if (result) return insertStep(JSON.parse(JSON.stringify(step)), index, branchTarget);
    return;
  }
  if (action === 'checkboxState' || action === 'radioButtonState' || action === 'checkedState') {
    const controlName = nativeControlName(action);
    if (!matchesNativeControl(action, node.className) || node.checkable !== true) {
      ElMessage.warning(t("请选择原生 {0} 元素，当前选中：{1}", { 0: controlName, 1: node.className || '未知类型' }));
      return;
    }
    const step = createNodeActionStep(action, action === 'checkedState' ? '判断勾选' : `判断 ${controlName} 状态`, node, { timeoutMs: DEFAULT_NODE_TIMEOUT_MS });
    if ((!step.selector?.value || step.selector.strategy === 'bounds') && node.xpath) {
      step.selector = { strategy: 'xpath', value: node.xpath };
      step.contextSelector = undefined;
      step.selectorChain = undefined;
    }
    if (!step.selector?.value || step.selector.strategy === 'bounds') {
      ElMessage.warning(t("当前 {0} 没有可用的元素定位器", { 0: controlName }));
      return;
    }
    // 只保存定位信息，回放时读取实时状态；坐标不能用于判断元素属性。
    step.fallback = undefined;
    step.flow = { nodeKind: 'condition' };
    return insertStep(step, index, branchTarget);
  }
  if (action === 'popupCondition') {
    const step = createNodeActionStep('assertExists', '判断存在', node, { timeoutMs: DEFAULT_NODE_TIMEOUT_MS });
    const inserted = insertStep({ ...step, flow: { nodeKind: 'condition' } }, index, branchTarget);
    ElMessage.success(t("已添加判断节点，请在节点面板配置是/否分支"));
    return inserted;
  }
  if (action === 'tapIfExists') {
    return insertStep(createNodeActionStep('tapIfExists', '存在则点击', node, { timeoutMs: DEFAULT_NODE_TIMEOUT_MS }), index, branchTarget);
  }
  if (action === 'inputIfExists') {
    return insertStep(
      createNodeActionStep('inputIfExists', '存在则输入', node, { timeoutMs: DEFAULT_NODE_TIMEOUT_MS, value: '' }),
      index,
      branchTarget,
    );
  }
  if (action === 'clearIfExists') {
    return insertStep(createNodeActionStep('clearIfExists', '存在则清空', node, { timeoutMs: DEFAULT_NODE_TIMEOUT_MS }), index, branchTarget);
  }
  if (action === 'backIfExists') {
    return insertStep(createNodeActionStep('backIfExists', '存在则返回', node, { timeoutMs: DEFAULT_NODE_TIMEOUT_MS }), index, branchTarget);
  }
  if (action === 'clearInput') {
    return insertStep(createNodeActionStep('clearInput', '清空输入', node), index, branchTarget);
  }
  if (action === 'coordinateTap') {
    if (!node.bounds) {
      ElMessage.warning(t("当前组件没有可点击坐标"));
      return;
    }
    return insertStep({
      id: `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      type: 'coordinateTap',
      label: t("点击坐标 {0},{1}", { 0: node.bounds.centerX, 1: node.bounds.centerY }),
      fallback: { strategy: 'bounds', centerX: node.bounds.centerX, centerY: node.bounds.centerY },
    }, index, branchTarget);
  }
  if (action === 'longPress') {
    const step = reactive<AppiumRecordedStep>({
      ...createNodeActionStep('longPress', '长按', node, { timeoutMs: 800 }),
      longPressMode: 'element',
    });
    // 无 id/text 的组件仍可用组件树中的绝对 XPath 定位，不依赖录制坐标。
    if ((!step.selector?.value || step.selector.strategy === 'bounds') && node.xpath) {
      step.selector = { strategy: 'xpath', value: node.xpath };
      step.contextSelector = undefined;
      step.selectorChain = undefined;
    }
    const result = await ElMessageBox({
      title: t("添加长按"),
      message: h(ElForm, { labelPosition: 'top', size: 'small' }, () => [
        h(ElFormItem, { label: t("当前元素") }, () => h('div', { style: { overflowWrap: 'anywhere' } }, node.label)),
        h(LongPressSettings, { step, onUpdate: (patch) => Object.assign(step, patch) }),
      ]),
      showCancelButton: true,
      confirmButtonText: t("添加"),
      cancelButtonText: t("取消"),
      beforeClose: (action, _instance, done) => {
        const error = action === 'confirm' ? validateLongPress(step) : '';
        if (error) { ElMessage.warning(t(error)); return; }
        done();
      },
    }).catch(() => null);
    if (!result) return;
    return insertStep({ ...step }, index, branchTarget);
  }
  if (action === 'waitDisappear') {
    return insertStep(createNodeActionStep('waitDisappear', '等待元素消失', node, { timeoutMs: DEFAULT_NODE_TIMEOUT_MS }), index, branchTarget);
  }
}

async function addBranchAction(index: number, branch: BranchName, action: RecorderAction) {
  const context = branchContextForInsert(index, branch);
  if (!context) return;
  const { condition, conditionIndex } = context;
  const existingBranchSteps = steps.value.filter((step) => (
    step.flow?.parentConditionId === condition.id && step.flow.parentBranch === branch
  ));
  const currentTargetId = branch === 'yes' ? condition.flow?.yesTargetId : condition.flow?.noTargetId;
  const currentTarget = steps.value.find((step) => step.id === currentTargetId);
  const targetIsBranchStep = currentTarget?.flow?.parentConditionId === condition.id
    && currentTarget.flow.parentBranch === branch;
  const insertAtBranchEntry = index === conditionIndex;
  const insertIndex = insertAtBranchEntry ? conditionIndex : index;
  const nextTargetId = insertAtBranchEntry
    ? nextBranchStepAfter(condition.id, branch, index)?.id || (!targetIsBranchStep ? currentTargetId : undefined)
    : undefined;
  const branchTarget: BranchTarget = {
    stepId: condition.id,
    branch,
    updateTarget: insertAtBranchEntry || !currentTargetId || !targetIsBranchStep,
    entryTargetId: insertAtBranchEntry ? undefined : existingBranchSteps[0]?.id,
    nextTargetId,
  };
  const inserted = await addAction(action, insertIndex, branchTarget);
  if (!inserted) return;
  const currentInserted = steps.value.find((step) => step.id === inserted.id);
  if (currentInserted?.flow?.parentConditionId === condition.id && currentInserted.flow.parentBranch === branch) return;
  applyBranchTargetToInsertedStep(inserted, branchTarget);
}

function continueOnActivityChange() {
  if (!pendingNavigation.value || resolvingNavigation.value) return;
  // 跨页面继续录制时，入口仍是首次录制页面，不能改成跳转后的页面。
  form.appActivity ||= pendingNavigation.value.beforeActivity;
  pendingNavigation.value = null;
  ElMessage.success(t("已继续录制，后续操作将加入当前脚本"));
}

async function saveOnActivityChange() {
  const pending = pendingNavigation.value;
  if (!pending || resolvingNavigation.value) return;
  if (!ensureAppPackageSelected()) return;
  resolvingNavigation.value = true;
  const activityName = (pending.beforeActivity || 'Activity').split(/[/.]/).filter(Boolean).pop() || 'Activity';
  const scriptName = form.name.trim() || `${activityName}-${Date.now().toString(36).slice(-4)}`;
  try {
    const payload = await saveAppiumScript({
      id: selectedScriptId.value || undefined,
      name: scriptName,
      platform: form.platform,
      appPackage: form.appPackage,
      appActivity: form.appActivity || pending.beforeActivity,
      deviceId: selectedDeviceId.value,
      steps: steps.value,
      variables: scriptVariables.value,
    });
    await loadScripts();
    pendingNavigation.value = null;
    resetCurrentScript();
    form.appActivity = pending.afterActivity;
    markDraftSaved();
    ElMessage.success(t("脚本「{0}」已保存，可开始录制新 Activity", { 0: payload.script.name }));
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : t("保存脚本失败")));
  } finally {
    resolvingNavigation.value = false;
  }
}

function removeStep(index: number) {
  if (recordingBusy.value) return;
  steps.value = removeFlowStep(steps.value, index);
}

function syncVisualChangePairConfig(
  candidate: AppiumRecordedStep,
  sourceConfig: NonNullable<AppiumRecordedStep['visualChange']>,
) {
  if (candidate.visualChange?.role !== 'end') return candidate;
  if (!sourceConfig.pairId || candidate.visualChange.pairId !== sourceConfig.pairId) return candidate;
  return {
    ...candidate,
    visualChange: {
      ...candidate.visualChange,
      mode: sourceConfig.mode,
      region: sourceConfig.region,
      pairLabel: sourceConfig.pairLabel,
      durationMs: sourceConfig.durationMs,
      intervalMs: sourceConfig.intervalMs,
      changeRatioThreshold: sourceConfig.changeRatioThreshold,
      pixelmatchThreshold: sourceConfig.pixelmatchThreshold,
    },
  };
}

function updateStep(index: number, step: AppiumRecordedStep) {
  if (recordingLocked.value) return;
  const visualChange = step.visualChange?.role === 'start'
    ? normalizeVisualChangeConfig(step.visualChange)
    : undefined;
  const nextSteps = steps.value.map((candidate, stepIndex) => (
    stepIndex === index
      ? step
      : visualChange
        ? syncVisualChangePairConfig(candidate, visualChange)
        : candidate
  ));
  steps.value = syncVisualChangeThreshold(nextSteps, step);
}

async function editInputStep(index: number) {
  const step = steps.value[index];
  if (step?.type === 'runScript' && !recordingBusy.value) {
    const parentId = step.flow?.parentConditionId;
    openLinkedScriptDialog(index - 1, parentId && step.flow?.parentBranch ? { stepId: parentId, branch: step.flow.parentBranch } : undefined);
    if (!linkedScriptDialogVisible.value) return;
    linkedScriptEditingId.value = step.id;
    linkedScriptTargetId.value = step.value || '';
    linkedParameters.parameters = JSON.parse(JSON.stringify(step.parameters || []));
    linkedParameters.returns = JSON.parse(JSON.stringify(step.returns || []));
    return;
  }
  if (step?.type === 'imageCheck' && !recordingBusy.value) {
    imageCheckIndex = index;
    imageCheckEditing = true;
    imageCheckPicking.value = false;
    imageCheckDraft.value = JSON.parse(JSON.stringify(step));
    return;
  }
  if (!step || (step.type !== 'input' && step.type !== 'inputIfExists') || recordingBusy.value) return;
  const input = await ElMessageBox.prompt('', t('修改输入内容'), {
    inputValue: step.value || '',
    confirmButtonText: t('保存'),
    cancelButtonText: t('取消'),
    center: true,
  }).catch(() => null);
  if (!input) return;
  const nextSteps = [...steps.value];
  nextSteps[index] = { ...step, value: input.value };
  steps.value = nextSteps;
}

function setActiveWorkbenchTab(tab: string | number) {
  const nextTab = tab === 'scripts' ? 'scripts' : tab === 'variables' ? 'variables' : 'recording';
  activeWorkbenchTab.value = nextTab;
  if (!props.canvasOnly) window.localStorage.setItem(props.experimental ? 'qualix:experimental-workbench-tab' : WORKBENCH_TAB_STORAGE_KEY, nextTab);
}

function loadScript(script: AppiumRecordedScript) {
  pendingRandomValue.value = null;
  setActiveWorkbenchTab('recording');
  flowClipboard.value = null;
  selectedScriptId.value = script.id;
  form.name = script.name;
  form.platform = scriptPlatform(script.platform);
  form.appPackage = script.appPackage;
  form.appActivity = script.appActivity;
  scriptVariables.value = JSON.parse(JSON.stringify(script.variables || []));
  const recordedDevice = props.androidDevices.find(device => device.id === script.deviceId);
  if (recordedDevice && scriptPlatform(recordedDevice.platform) === form.platform && script.deviceId !== selectedDeviceId.value) {
    void switchDevice(script.deviceId);
  }
  steps.value = normalizeLegacyNestedConditionBranches((script.steps || []).map(normalizeLegacyFlowScope));
  markDraftSaved();
  void nextTick(() => recordedStepsRef.value?.resetMainFlowPosition());
}

function loadSelectedScript() {
  if (selectedScript.value) {
    loadScript(selectedScript.value);
    return;
  }
  resetCurrentScript();
}

function resetCurrentScript() {
  pendingRandomValue.value = null;
  void saveVariables('/api/appium-recorder/variables?draft=1', []).catch(() => ElMessage.error(t("变量草稿清理失败")));
  scriptVariables.value = [];
  flowClipboard.value = null;
  selectedScriptId.value = '';
  form.name = '';
  form.platform = scriptPlatform(props.androidDevices.find(device => device.id === selectedDeviceId.value)?.platform);
  form.appActivity = '';
  steps.value = [];
  replayOutput.value = '';
  markDraftSaved();
}

function requestNewScript() {
  if (newScriptDisabled.value) return;
  if (selectedScriptId.value || form.name.trim() || steps.value.length || scriptVariables.value.length) {
    newScriptDialogVisible.value = true;
    return;
  }
  startNewScript();
}

function startNewScript() {
  if (newScriptDisabled.value) return;
  resetCurrentScript();
  // 新脚本不沿用旧画布的展开、批量选择和缩放状态。
  newScriptRevision.value += 1;
  newScriptDialogVisible.value = false;
  setActiveWorkbenchTab('recording');
}

async function saveAndNewScript() {
  if (newScriptDisabled.value) return;
  // 保存成功后才重置，校验错误或网络异常均保留当前草稿。
  if (await saveScript()) startNewScript();
}

function cloneScriptSteps(stepList: AppiumRecordedStep[]) {
  return JSON.parse(JSON.stringify(stepList || [])) as AppiumRecordedStep[];
}

function isScriptNameTaken(name: string, exceptId = '') {
  return scripts.value.some((script) => script.id !== exceptId && script.name === name);
}

function createDuplicateScriptName(sourceName: string) {
  const baseName = `${sourceName} Copy`;
  if (!isScriptNameTaken(baseName)) return baseName;

  let suffix = 2;
  let nextName = `${baseName} ${suffix}`;
  while (isScriptNameTaken(nextName)) {
    suffix += 1;
    nextName = `${baseName} ${suffix}`;
  }
  return nextName;
}

async function duplicateScript(script: AppiumRecordedScript) {
  if (duplicatingScriptId.value) return;
  duplicatingScriptId.value = script.id;
  try {
    const payload = await saveAppiumScript({
      name: createDuplicateScriptName(script.name),
      platform: scriptPlatform(script.platform),
      variables: script.variables || [],
      appPackage: script.appPackage,
      appActivity: script.appActivity,
      deviceId: script.deviceId,
      steps: remapStopwatchIds(cloneScriptSteps(script.steps)),
    });
    await loadScripts();
    ElMessage.success(t("已复制为「{0}」", { 0: payload.script.name }));
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : t("复制脚本失败")));
  } finally {
    duplicatingScriptId.value = '';
  }
}

function openScriptEditor(script: AppiumRecordedScript) {
  if (selectedScriptId.value === script.id && hasUnsavedChanges.value) {
    ElMessage.warning(t('请先保存画布中对该脚本的修改'));
    return;
  }
  editingScript.value = script;
}

async function saveScriptEdit(name: string, list: AppiumRecordedStep[]) {
  const script = editingScript.value;
  if (!script || scriptListBusy.value) return;
  if (isScriptNameTaken(name, script.id)) {
    ElMessage.error(t('脚本名称已存在'));
    return;
  }
  saving.value = true;
  try {
    const { id, platform, appPackage, appActivity, deviceId } = script;
    const validatedSteps = await validateRandomValueTargets(list, script.variables || []);
    const { script: saved } = await saveAppiumScript({
      id, name, platform, appPackage, appActivity, deviceId, steps: validatedSteps,
    });
    scripts.value = scripts.value.map(item => item.id === id ? saved : item);
    if (selectedScriptId.value === id) {
      form.name = saved.name;
      form.appActivity = saved.appActivity;
      steps.value = normalizeLegacyNestedConditionBranches(saved.steps.map(normalizeLegacyFlowScope));
      markDraftSaved();
    }
    editingScript.value = null;
    ElMessage.success(t('测试编排脚本已保存'));
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : '保存失败'));
  } finally {
    saving.value = false;
  }
}

async function removeScript(script: AppiumRecordedScript) {
  try {
    await ElMessageBox.confirm(t("确定删除脚本「{0}」吗？", { 0: script.name }), t("删除脚本"), {
      confirmButtonText: t("删除"),
      cancelButtonText: t("取消"),
      type: 'warning',
      confirmButtonClass: 'el-button--danger',
    });
  } catch {
    return;
  }

  deletingScriptId.value = script.id;
  const wasCurrent = selectedScriptId.value === script.id;
  try {
    await deleteAppiumScript(script.id);
    await loadScripts();
    if (wasCurrent) {
      resetCurrentScript();
    }
    ElMessage.success(t("脚本已删除"));
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : t("删除脚本失败")));
  } finally {
    deletingScriptId.value = '';
  }
}

async function downloadScript(script: AppiumRecordedScript) {
  if (downloadingScriptId.value) return;
  downloadingScriptId.value = script.id;
  try {
    const { blob, fileName } = await downloadAppiumScript(script.id);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : t("导出脚本失败")));
  } finally {
    downloadingScriptId.value = '';
  }
}

function chooseScriptImportFile() {
  if (importingScript.value) return;
  scriptImportInput.value?.click();
}

async function importScriptFile(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  const files = Array.from(input.files || []);
  input.value = '';
  if (!files.length) return;
  importingScript.value = true;

  const importedScripts: AppiumRecordedScript[] = [];
  const failedFiles: Array<{ name: string; reason: string }> = [];
  try {
    const parsedFiles: Array<{ name: string; payload: unknown }> = [];
    for (const file of files) {
      try {
        const payload = JSON.parse(await file.text()) as unknown;
        parsedFiles.push({ name: file.name, payload });
      } catch (error) {
        failedFiles.push({
          name: file.name,
          reason: error instanceof Error ? error.message : '文件格式无效',
        });
      }
    }

    if (parsedFiles.length) {
      try {
        const result = await importAppiumScripts(parsedFiles.map(item => item.payload));
        importedScripts.push(...result.scripts);
      } catch (error) {
        const reason = error instanceof Error ? error.message : '导入失败';
        failedFiles.push(...parsedFiles.map(file => ({ name: file.name, reason })));
      }
    }

    if (importedScripts.length) {
      try {
        await loadScripts();
      } catch (error) {
        ElMessage.warning(t("脚本已导入，但刷新列表失败：{0}", { 0: error instanceof Error ? error.message : '未知错误' }));
        return;
      }
    }

    if (!failedFiles.length) {
      ElMessage.success(t(files.length === 1
        ? t("脚本「{0}」已导入", { 0: importedScripts[0].name })
        : t("已成功导入 {0} 个脚本", { 0: importedScripts.length })));
      return;
    }

    const failedSummary = failedFiles
      .map(({ name, reason }) => `${name}（${reason}）`)
      .join('；');
    if (importedScripts.length) {
      ElMessage.warning(t("已导入 {0} 个脚本，{1} 个失败：{2}", { 0: importedScripts.length, 1: failedFiles.length, 2: failedSummary }));
    } else {
      ElMessage.error(t("导入失败：{0}", { 0: failedSummary }));
    }
  } finally {
    importingScript.value = false;
  }
}

function editScriptEntry() {
  if (newScriptDisabled.value) return;
  scriptEntryDialogVisible.value = true;
}

function updateScriptEntry(entry: { appPackage: string; appActivity: string }) {
  if (newScriptDisabled.value) return;
  Object.assign(form, entry);
  scriptEntryDialogVisible.value = false;
}

async function saveScript() {
  if (!ensureAppPackageSelected()) return false;
  const wasNew = !selectedScriptId.value;
  saving.value = true;
  try {
    for (const step of steps.value) validateExtendedOperation(step);
    validateVariables(scriptVariables.value);
    steps.value = await validateRandomValueTargets(steps.value, scriptVariables.value);
    const payload = await saveAppiumScript({
      id: selectedScriptId.value || undefined,
      name: form.name,
      platform: form.platform,
      appPackage: form.appPackage,
      appActivity: form.appActivity,
      deviceId: selectedDeviceId.value,
      steps: steps.value,
      variables: scriptVariables.value,
    });
    await loadScripts();
    selectedScriptId.value = payload.script.id;
    if (wasNew) void saveVariables('/api/appium-recorder/variables?draft=1', []).catch(() => ElMessage.error(t("变量草稿清理失败")));
    markDraftSaved();
    ElMessage.success(t("测试编排脚本已保存"));
    return true;
  } catch (error) {
    ElMessage.error(t(error instanceof Error ? error.message : t("保存失败")));
    return false;
  } finally {
    saving.value = false;
  }
}

async function replayScript() {
  if (preparingReplay.value || replaying.value || externalExecutionBusy.value) return;
  if (!selectedScript.value) {
    ElMessage.warning(t("请选择已保存脚本"));
    return;
  }
  if (replayPlatformError.value) {
    ElMessage.warning(t(replayPlatformError.value));
    return;
  }
  if (hasUnsavedChanges.value) {
    const saved = await saveScript();
    if (!saved || !selectedScript.value) return;
  }
  let reportSummaryEnabled = false;
  let reportSummaryPrompt: string | undefined;
  if (props.reportSummary?.enabled) {
    preparingReplay.value = true;
    try {
      const status = await checkReportSummaryModel();
      if (status.available) {
        reportSummaryEnabled = true;
        reportSummaryPrompt = selectedReportTemplate.value?.prompt || DEFAULT_REPORT_SUMMARY_PROMPT;
      } else {
        await ElMessageBox.alert(
          t(`当前提示词优化模型不可用${status.message ? `：${status.message}` : ''}。本次将跳过 AI 总结并生成默认格式的基础报告。`),
          t('回放报告总结不可用'),
          { type: 'warning', confirmButtonText: t('继续回放') },
        ).catch(() => {});
      }
    } catch (error) {
      await ElMessageBox.alert(
        t(`无法检测提示词优化模型：${error instanceof Error ? error.message : '未知错误'}。本次将跳过 AI 总结并生成默认格式的基础报告。`),
        t('回放报告总结不可用'),
        { type: 'warning', confirmButtonText: t('继续回放') },
      ).catch(() => {});
    } finally {
      preparingReplay.value = false;
    }
  }
  // Selection can change while saving or checking the report model.
  if (replayPlatformError.value || !selectedScript.value) {
    ElMessage.warning(t(replayPlatformError.value || '请选择已保存脚本'));
    return;
  }
  const replayScriptId = selectedScript.value.id;
  replaying.value = true;
  stoppingReplay.value = false;
  activeReplayDeviceId.value = selectedDeviceId.value;
  replayOutput.value = '';
  try {
    await pauseAutoTreeRefresh();
    const result = await replayAppiumScript(
      {
        id: replayScriptId,
        deviceId: activeReplayDeviceId.value,
        recordVideo: recordReplayVideo.value,
        reportSummaryEnabled,
        reportSummaryPrompt,
      },
      (line) => {
        replayOutput.value += `${replayOutput.value ? '\n' : ''}${line}`;
      },
    );
    replayOutput.value = result.output || '';
    if (result.stopped) {
      ElMessage.info(t("回放已终止，报告、日志和截图回放已生成"));
    } else if (result.softFailureCount) {
      ElMessage.warning(t("回放完成，但存在 {0} 个视觉变化未达预期节点", { 0: result.softFailureCount }));
    } else if (result.success) {
      ElMessage.success(t("回放完成"));
    } else {
      ElMessage.error(t("回放失败，详情见执行日志"));
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : '回放失败';
    replayOutput.value += `${replayOutput.value ? '\n' : ''}${message}`;
    ElMessage.error(t("回放失败，详情见执行日志"));
  } finally {
    replaying.value = false;
    stoppingReplay.value = false;
    activeReplayDeviceId.value = '';
    scheduleAutoTreeRefresh(800);
  }
}

async function stopReplay() {
  if (!replaying.value || stoppingReplay.value) return;
  stoppingReplay.value = true;
  try {
    const result = await stopAppiumReplay(activeReplayDeviceId.value);
    if (!result.stopped) {
      stoppingReplay.value = false;
      ElMessage.warning(t("当前没有可终止的回放任务"));
    }
  } catch (error) {
    stoppingReplay.value = false;
    ElMessage.error(t(error instanceof Error ? error.message : t("终止回放失败")));
  }
}

let externalCanvasSnapshot = '';
watch(() => [props.canvasDraft, props.canvasScriptId] as const, ([draft, scriptId]) => {
  if (!props.canvasOnly) return;
  selectedScriptId.value = scriptId || '';
  const snapshot = JSON.stringify({ name: draft?.name || '', platform: scriptPlatform(draft?.platform), appPackage: draft?.appPackage || '', appActivity: draft?.appActivity || '',
    steps: draft?.steps || [], variables: draft?.variables || [] });
  if (snapshot === currentDraftSnapshot.value) { externalCanvasSnapshot = snapshot; return; }
  const data = JSON.parse(snapshot);
  Object.assign(form, { name: data.name, platform: data.platform, appPackage: data.appPackage, appActivity: data.appActivity });
  steps.value = data.steps;
  scriptVariables.value = data.variables;
  externalCanvasSnapshot = currentDraftSnapshot.value;
  markDraftSaved();
}, { immediate: true, flush: 'sync' });
watch(currentDraftSnapshot, snapshot => {
  if (!props.canvasOnly || snapshot === externalCanvasSnapshot) return;
  externalCanvasSnapshot = snapshot;
  emit('draftChange', { id: props.canvasDraft?.id || 'ai-editor-draft', name: form.name, platform: form.platform, appPackage: form.appPackage,
    appActivity: form.appActivity, deviceId: selectedDeviceId.value, steps: steps.value, variables: scriptVariables.value });
});
defineExpose({ selectNodeFromPoint, applyVisualChangeRegion, swipePreview, cancelPointSelection: coordinatePicker.cancel,
  previewState: computed(() => ({ overlayBounds: overlayBounds.value, selectedBounds: selectedBounds.value, selectedRegion: visualChangeSelectedRegion.value,
    regionSelection: visualChangeRegionSelectionEnabled.value, pointSelection: pickingCoordinate.value,
    regionDrawMode: visualChangePicking.value || imageCheckPicking.value, locked: recordingLocked.value })) });

watch(() => recordingBusy.value || replaying.value || preparingReplay.value || saving.value || launchingApp.value || importingScript.value,
  busy => emit('busyChange', busy), { flush: 'sync', immediate: true });
watch(() => [props.active, props.scriptsRevision, props.requestedScriptId] as const, async ([active, , requestedId], previous) => {
  if (!active) return;
  try {
    await loadScripts();
    if (!props.active || requestedId !== props.requestedScriptId) return;
    if (!requestedId || (previous?.[0] && previous?.[2] === requestedId)) return;
    const script = scripts.value.find(item => item.id === requestedId);
    if (!script) { emit('scriptOpened'); return; }
    if (hasUnsavedChanges.value && (steps.value.length || form.name.trim())) {
      const confirmed = await ElMessageBox.confirm(t('加载生成的脚本将替换当前未保存的流程，是否继续？'), t('加载脚本'), {
        confirmButtonText: t('加载'), cancelButtonText: t('取消'), type: 'warning',
      }).then(() => true).catch(() => false);
      if (!confirmed) { emit('scriptOpened'); return; }
      if (!props.active || requestedId !== props.requestedScriptId) return;
    }
    loadScript(script);
    emit('scriptOpened');
  } catch (error) { ElMessage.error(t(error instanceof Error ? error.message : t('读取脚本列表失败'))); }
}, { immediate: true });

onMounted(() => {
  window.addEventListener('beforeunload', warnBeforeUnload);
});

onUnmounted(() => {
  window.removeEventListener('beforeunload', warnBeforeUnload);
  stopAutoTreeRefresh();
});

watch(() => form.appPackage, (packageName) => {
  if (!packageName) return;
  steps.value = steps.value.map((step) => (
    step.type === 'launchApp'
      ? { ...step, label: t("启动 APP {0}", { 0: packageName }), value: packageName }
      : step.type === 'clearAppData'
        ? { ...step, label: t("清理 APP 缓存（含数据）{0}", { 0: packageName }), value: packageName }
        : step
  ));
});

watch(
  () => [props.active, props.playgroundDeviceId, externalExecutionBusy.value] as const,
  ([active, deviceId, generating]) => {
    stopAutoTreeRefresh();
    tree.value = null;
    selectedNode.value = null;
    treeGeometryRevision = undefined;
    if (active && deviceId && !generating) {
      void refreshTree().finally(() => scheduleAutoTreeRefresh());
    }
  },
  { immediate: true },
);
</script>

<template>
  <section class="appium-recorder-page" :class="{ 'appium-recorder-page--canvas-only': canvasOnly }">
    <Teleport to="#appium-header-actions">
    <div v-if="active && !canvasOnly" class="appium-header-actions">
      <el-select
        v-model="selectedScriptId"
        clearable
        :placeholder="t('选择脚本')"
        class="appium-header-actions__script"
        :disabled="externalExecutionBusy"
        @change="loadSelectedScript"
      >
        <template v-if="selectedScript" #prefix>
          <ScriptPlatformIcon :platform="selectedScript.platform" />
        </template>
        <el-option v-for="script in scripts" :key="script.id" :label="script.name" :value="script.id">
          <span class="appium-script-name">
            <ScriptPlatformIcon :platform="script.platform" />
            <span class="appium-script-name__text">{{ script.name }}</span>
          </span>
        </el-option>
      </el-select>
      <el-button :icon="Plus" :disabled="newScriptDisabled || newScriptDialogVisible" @click="requestNewScript">{{ t("新建") }}</el-button>
      <el-button :icon="Check" :loading="saving" :disabled="externalExecutionBusy" @click="saveScript">{{ t("保存") }}</el-button>
      <el-button-group class="replay-button-group">
        <el-button
          type="primary"
          :icon="VideoPlay"
          :loading="replaying || preparingReplay"
          :disabled="!selectedScript || externalExecutionBusy || Boolean(replayPlatformError)"
          :title="replayPlatformError ? t(replayPlatformError) : undefined"
          @click="replayScript"
        > {{ t("回放") }} </el-button>
        <el-popover trigger="click" placement="bottom" :width="320">
          <template #reference><el-button type="primary" :icon="ArrowDown" :disabled="replaying || preparingReplay" :aria-label="t('回放设置')" :title="t('回放设置')" class="replay-settings-toggle" /></template>
          <div class="replay-settings-panel">
            <el-tooltip :content="t('使用内置服务端后台录制，无需安装 scrcpy 或 FFmpeg。含敏感变量的运行不录制；分享 HTML 报告时需同时携带 MP4。')" placement="bottom" :show-after="300">
              <el-checkbox v-model="recordReplayVideo" :disabled="replaying || preparingReplay">{{ t("录制回放视频") }}</el-checkbox>
            </el-tooltip>
            <div class="replay-report-template">
              <span>{{ t("报告模板") }}</span>
              <el-select v-model="selectedReportTemplateName" clearable :disabled="replaying || preparingReplay || !reportSummary?.enabled" :placeholder="t('默认测试报告（未选择时使用）')">
                <el-option v-for="template in availableReportTemplates" :key="template.name" :label="t(template.name)" :value="template.name" />
              </el-select>
              <small v-if="!reportSummary?.enabled">{{ t("需先在参数配置中开启回放报告总结。") }}</small>
            </div>
          </div>
        </el-popover>
      </el-button-group>
      <el-button
        v-if="replaying"
        type="danger"
        :icon="CircleClose"
        :loading="stoppingReplay"
        @click="stopReplay"
      > {{ t("终止") }} </el-button>
    </div>

    </Teleport>

    <component :is="experimental ? ExperimentalWorkspace : RecorderWorkspace" ref="workspaceRef" :canvas-only="canvasOnly">
      <template v-if="experimental" #operations>
        <OperationLibrary :selected="insertionSelected" :clipboard-count="flowClipboardCount" :disabled="recordingLocked || activeWorkbenchTab !== 'recording'" :is-action-disabled="libraryActionDisabled" @select="recordedStepsRef?.insertAtPoint($event)" @paste="recordedStepsRef?.insertAtPoint(PASTE_COMMAND)" />
      </template>
      <template #preview>
      <DevicePreviewPanel
        compact
        :interaction-disabled="recordingLocked"
        :available="playgroundAvailable"
        :devices="androidDevices"
        :selected-device-id="selectedDeviceId"
        :frame-url="playgroundFrameUrl"
        :image-url="devicePreviewUrl"
        :preview-error="playgroundPreviewError"
        :actions="deviceActions"
        :overlay-bounds="overlayBounds"
        :selected-bounds="selectedBounds"
        :selected-region="visualChangeSelectedRegion"
        :region-selection="visualChangeRegionSelectionEnabled"
        :point-selection="pickingCoordinate"
        @cancel-point-selection="coordinatePicker.cancel()"
        :region-draw-mode="visualChangePicking || imageCheckPicking"
        :device-width="deviceWidth"
        :device-height="deviceHeight"
        @switch-device="switchDevice"
        @trigger-key="triggerDeviceKey"
        @refresh-preview="refreshDevicePreview"
        @tap="selectNodeFromPoint"
        @region-select="applyVisualChangeRegion"
        @swipe="swipePreview"
      />
      </template>
      <template #tree>
        <ComponentInspector :tree="tree" :node="selectedNode" :activity="currentActivity" :loading="loadingTree" :disabled="replaying || externalExecutionBusy || !selectedDeviceId" :recording="recordingTap" @refresh="refreshTree" @export="exportTreeXml" @select="selectedNode = $event" />
      </template>

      <el-card shadow="never" class="appium-recorder-card appium-recorder-card--workbench">
        <el-button v-if="canvasOnly && activeWorkbenchTab !== 'recording'" size="small" @click="setActiveWorkbenchTab('recording')">{{ t('返回流程画布') }}</el-button>
        <el-tabs
          :model-value="activeWorkbenchTab"
          class="appium-workbench-tabs"
          @tab-click="setActiveWorkbenchTab($event.paneName)"
        >
          <el-tab-pane :label="t('当前录制')" name="recording">
            <div class="appium-workbench" :class="{ 'appium-workbench--canvas-only': canvasOnly }">
              <section v-if="!canvasOnly" class="appium-workbench__section appium-script-settings">
                <div v-if="!experimental" class="appium-section-title">
                  <div class="appium-section-title__label">
                    <h3>{{ t("节点与脚本") }}</h3>

                  </div>
                </div>
                <div class="appium-side-form">
                  <div class="script-context-field">
                    <label :for="experimental ? 'experimental-script-name' : 'orchestration-script-name'">{{ t('脚本名称') }}</label>
                    <el-input :id="experimental ? 'experimental-script-name' : 'orchestration-script-name'" v-model="form.name" :disabled="externalExecutionBusy" :placeholder="t('脚本名称')" :aria-label="t('脚本名称')" :title="form.name" />
                  </div>
                  <div class="script-context-field">
                    <label :for="experimental ? 'experimental-app' : 'orchestration-app'">App</label>
                  <el-select
                    :id="experimental ? 'experimental-app' : 'orchestration-app'"
                    v-model="selectedAppOption"
                    :disabled="externalExecutionBusy"
                    filterable
                    :placeholder="t('选择 App')"
                    :aria-label="t('选择 App')"
                    :title="selectedAppOption"
                  >
                    <el-option
                      v-if="customAppOption"
                      :label="customAppOption"
                      :value="customAppOption"
                    />
                    <el-option
                      v-for="app in appOptions"
                      :key="app.id"
                      :label="app.name"
                      :value="app.packageName"
                    ><span>{{ app.name }}</span><small class="app-option-package">{{ app.packageName }}</small></el-option>
                  </el-select>
                  </div>
                </div>

                <el-alert v-if="selectedScript && replayPlatformError" class="appium-platform-warning" :title="t(replayPlatformError)" type="warning" :closable="false" show-icon />
              </section>

              <section class="appium-workbench__section appium-workbench__flow">
                <RecordedSteps
                  :app-package="form.appPackage"
                  :app-activity="form.appActivity"
                  @edit-entry="editScriptEntry"
                  ref="recordedStepsRef"
                  :key="newScriptRevision"
                  :point-insertion="experimental" @insertion-selected="insertionSelected = $event"
                  :canvas-id="canvasOnly ? 'ai-orchestration-flow' : experimental ? 'experimental-flow' : 'appium-flow'"
                  :auto-fit="canvasOnly"
                  :layout-revision="canvasRevision"
                  :ai-recognition-model-configured="aiRecognitionModelConfigured"
                  :steps="steps"
                  :platform="form.platform"
                  :clipboard-count="flowClipboardCount"
                  :disabled="recordingLocked"
                  :remove-disabled="recordingLocked"
                  :merge-disabled="recordingBusy || replaying || saving || externalExecutionBusy"
                  :launching-step-id="executingAppStepId"
                  @remove="removeStep"
                  @copy="copyFlowNodes"
                  @paste="pasteFlowNodes"
                  @add-delay="addDelayStep"
                  @insert-action="(index, action, beforeStepId) => addSharedAction(action, index, beforeStepId)"
                  @insert-branch-action="addBranchAction"
                  @edit-input="editInputStep"
                  @preview-linked-script="previewLinkedScriptStep"
                  @execute-step="executeFlowStep"
                  @update-step="updateStep"
                  @replace-steps="!recordingBusy && !replaying && !saving && !externalExecutionBusy && (steps = $event)"
                />
              </section>

            </div>
          </el-tab-pane>

          <el-tab-pane v-if="!canvasOnly" :label="t('脚本列表')" name="scripts">
            <div class="appium-script-list">
              <div class="appium-script-list__toolbar" role="toolbar" :aria-label="t('脚本操作')">
                <el-tooltip :content="t('导入脚本（支持多选）')" placement="top" :show-after="200"><span class="appium-script-icon">
                  <el-button size="small" :icon="Upload" :aria-label="t('导入脚本')" :loading="importingScript" :disabled="scriptListBusy" @click="chooseScriptImportFile" />
                </span></el-tooltip>
                <el-tooltip :content="t('历史结果对比')" placement="top" :show-after="200"><span class="appium-script-icon">
                  <el-button size="small" :icon="Clock" :aria-label="t('历史结果对比')" :disabled="!scriptListSelection" @click="scriptListSelection && (historyScript = { id: scriptListSelection.id, name: scriptListSelection.name })" />
                </span></el-tooltip>
                <el-tooltip :content="t('加载')" placement="top" :show-after="200"><span class="appium-script-icon">
                  <el-button class="appium-script-load-button" size="small" :icon="CaretRight" :disabled="!scriptListSelection || scriptListBusy" :aria-label="t('加载')" @click="scriptListSelection && loadScript(scriptListSelection)" />
                </span></el-tooltip>
                <el-tooltip :content="t('编辑脚本')" placement="top" :show-after="200"><span class="appium-script-icon">
                  <el-button size="small" :icon="EditPen" :aria-label="t('编辑脚本')" :disabled="!scriptListSelection || scriptListBusy"
                    @click="scriptListSelection && openScriptEditor(scriptListSelection)" />
                </span></el-tooltip>
                <el-tooltip :content="t('复制脚本')" placement="top" :show-after="200"><span class="appium-script-icon">
                  <el-button
                    size="small"
                    :icon="CopyDocument"
                    :loading="duplicatingScriptId === scriptListSelection?.id"
                    :disabled="!scriptListSelection || scriptListBusy" :aria-label="t('复制脚本')"
                    @click="scriptListSelection && duplicateScript(scriptListSelection)"
                  />
                </span></el-tooltip>
                <el-tooltip :content="t('下载脚本')" placement="top" :show-after="200"><span class="appium-script-icon">
                  <el-button
                    size="small"
                    :icon="Download"
                    :loading="downloadingScriptId === scriptListSelection?.id"
                    :disabled="!scriptListSelection || scriptListBusy"
                    :aria-label="t('下载脚本')"
                    @click="scriptListSelection && downloadScript(scriptListSelection)"
                  />
                </span></el-tooltip>
                <el-tooltip :content="t('删除脚本')" placement="top" :show-after="200"><span class="appium-script-icon">
                  <el-button
                    size="small"
                    type="danger"
                    :icon="Delete"
                    :loading="deletingScriptId === scriptListSelection?.id"
                    :disabled="!scriptListSelection || scriptListBusy" :aria-label="t('删除脚本')"
                    @click="scriptListSelection && removeScript(scriptListSelection)"
                  />
                </span></el-tooltip>
                <input
                  ref="scriptImportInput"
                  class="appium-script-list__file-input"
                  type="file"
                  accept="application/json,.json"
                  multiple
                  @change="importScriptFile"
                >
              </div>
              <el-empty v-if="!scripts.length" :description="t('暂无录制脚本')" />
              <ScriptListItems v-else v-model:selected-id="scriptListSelectedId" :scripts="scripts" :disabled="scriptListBusy" />
              <ScriptEditorDrawer :script="editingScript" :saving="saving" @close="editingScript = null" @save="saveScriptEdit" />
            </div>
          </el-tab-pane>
          <el-tab-pane :label="t('预设变量')" name="variables" lazy>
            <div v-if="pendingRandomValue" class="random-value-return">
              <span>{{ t("随机值节点配置已保留") }}</span>
              <el-button type="primary" plain :disabled="recordingLocked" @click="resumeRandomValue">{{ t("返回节点配置") }}</el-button>
            </div>
            <PresetVariables :key="`${selectedScriptId}:${newScriptRevision}`" v-model:variables="scriptVariables" v-model:globals="globalVariables" :script-id="selectedScriptId" :script-name="form.name" :disabled="recordingBusy || saving" @saved="onVariablesSaved" />
          </el-tab-pane>
        </el-tabs>
      </el-card>
    </component>

    <RunHistoryDialog v-if="historyScript" :script-id="historyScript.id" :script-name="historyScript.name" @close="historyScript = null" />
    <ScriptEntryDialog v-if="scriptEntryDialogVisible" :platform="form.platform" :app-package="form.appPackage"
      :app-activity="form.appActivity" :disabled="newScriptDisabled" @confirm="updateScriptEntry" @cancel="scriptEntryDialogVisible = false" />
    <NewScriptDialog
      v-if="newScriptDialogVisible"
      :script-name="form.name"
      :saving="saving"
      @save="saveAndNewScript"
      @discard="startNewScript"
      @cancel="newScriptDialogVisible = false"
    />


    <AiRecognitionTestDialog v-if="aiRecognitionTestStep" :step="aiRecognitionTestStep" :device-id="selectedDeviceId" :model-configured="Boolean(aiRecognitionModelConfigured)" @close="aiRecognitionTestStep = null" />
    <ImageCheckDialog
      v-if="imageCheckDraft?.imageCheck"
      :timeout-branch="imageCheckDraft.timeoutBranch"
      @timeout-branch="imageCheckDraft = { ...imageCheckDraft!, timeoutBranch: $event }"
      :config="imageCheckDraft.imageCheck" :device-id="selectedDeviceId"
      :has-element="Boolean(selectedNode?.bounds)" :editing="imageCheckEditing" :picking="imageCheckPicking"
      @update="updateImageCheck" @close="imageCheckDraft = null; imageCheckPicking = false"
      @confirm="confirmImageCheck" @use-element="useImageCheckElement"
      @pick="imageCheckPicking = true; workspaceRef?.showPreview()"
    />
    <VisualChangeDialog
      :model-value="visualChangeDialogVisible"
      :config="visualChangeConfig"
      :has-selected-element="Boolean(selectedNode?.bounds)"
      :picking-region="visualChangePicking"
      @update:model-value="$event ? (visualChangeDialogVisible = true) : closeVisualChangeDialog()"
      @update:config="updateVisualChangeConfig"
      @pick-region="pickVisualChangeRegion"
      @confirm="confirmVisualChangeStep"
    />

    <el-dialog
      :model-value="Boolean(pendingNavigation)"
      :title="t('检测到 Activity 跳转')"
      width="560px"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      :show-close="false"
    >
      <div class="appium-navigation-dialog">
        <p>{{ t("检测到 Activity 已跳转。可以继续在当前脚本中录制后续操作，或保存当前脚本并开始录制新页面。") }}</p>
        <dl>
          <div>
            <dt>{{ t("点击前") }}</dt>
            <dd>{{ pendingNavigation?.beforeActivity || '-' }}</dd>
          </div>
          <div>
            <dt>{{ t("点击后") }}</dt>
            <dd>{{ pendingNavigation?.afterActivity || '-' }}</dd>
          </div>
        </dl>
      </div>
      <template #footer>
        <div class="appium-navigation-footer">
          <el-button :disabled="resolvingNavigation" @click="continueOnActivityChange">{{ t("继续录制") }}</el-button>
          <el-button type="primary" :loading="resolvingNavigation" @click="saveOnActivityChange">{{ t("保存脚本") }}</el-button>
        </div>
      </template>
    </el-dialog>

    <el-dialog
      v-model="linkedScriptDialogVisible"
      :title="t('连接脚本')"
      width="640px"
      class="appium-linked-script-dialog"
      align-center
      @closed="closeLinkedScriptDialog"
    >
      <el-form label-position="top">
        <el-form-item :label="linkedScriptBranchTarget ? t('分支录制 Activity') : t('插入点 Activity')">
          <code class="appium-linked-script-activity">{{ linkedScriptExpectedActivity || '-' }}</code>
        </el-form-item>
        <el-form-item :label="t('选择同一 App 的脚本')">
          <div class="appium-linked-script-picker">
            <el-select
              v-model="linkedScriptTargetId"
              filterable
              :placeholder="t('选择要连接的脚本')"
              class="appium-linked-script-select"
            >
              <template v-if="linkedScriptTarget" #prefix>
                <ScriptPlatformIcon :platform="linkedScriptTarget.platform" />
              </template>
              <el-option
                v-for="script in compatibleLinkableScripts"
                :key="script.id"
                :label="t('{0} · {1} · {2} 步', { 0: script.name, 1: script.appActivity || '未绑定 Activity', 2: script.steps.length })"
                :value="script.id"
              >
                <span class="appium-script-name">
                  <ScriptPlatformIcon :platform="script.platform" />
                  <span class="appium-script-name__text">{{ t('{0} · {1} · {2} 步', { 0: script.name, 1: script.appActivity || '未绑定 Activity', 2: script.steps.length }) }}</span>
                </span>
              </el-option>
            </el-select>
            <el-button
              :icon="View"
              :disabled="!linkedScriptTarget"
              @click="openLinkedScriptPreview()"
            > {{ t("预览") }} </el-button>
          </div>
        </el-form-item>
        <el-alert v-if="linkedScriptTarget" :closable="false" type="info" show-icon
          :title="linkedScriptTarget.appActivity
            ? t('回放时等待进入 {0}，请在前序步骤中完成页面跳转。', { 0: linkedScriptTarget.appActivity })
            : t('此脚本未绑定入口 Activity，将直接从当前画面执行。请确保前序步骤已进入目标页面。')"
        />
        <ScriptParameterSettings :step="linkedParameters" @update="Object.assign(linkedParameters, $event)" />
      </el-form>
      <template #footer>
        <el-button @click="closeLinkedScriptDialog">{{ t("取消") }}</el-button>
        <el-button type="primary" @click="addLinkedScriptStep">{{ linkedScriptEditingId ? t("保存") : t("添加连接") }}</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="linkedScriptPreviewVisible"
      :title="linkedScriptPreviewScript ? t('预览脚本：{0}', { 0: linkedScriptPreviewScript.name }) : t('预览脚本')"
      width="86vw"
      top="6vh"
      class="appium-linked-script-preview-dialog"
      :z-index="4000"
      append-to-body
    >
      <template v-if="linkedScriptPreviewScript">
        <div class="appium-linked-script-preview-meta">
          <strong>{{ linkedScriptPreviewScript.name }}</strong>
          <span>
            {{ linkedScriptPreviewScript.appPackage || '-' }}
            · {{ linkedScriptPreviewScript.appActivity || t("未绑定 Activity") }}
            · {{ linkedScriptPreviewScript.steps.length }} {{ t("步") }} </span>
        </div>
        <FlowCanvas
          :id="canvasOnly ? 'ai-linked-script-preview' : experimental ? 'experimental-linked-script-preview' : 'appium-linked-script-preview'"
          :ai-recognition-model-configured="aiRecognitionModelConfigured"
          class="appium-linked-script-preview-canvas"
          readonly
          disabled
          remove-disabled
          :steps="linkedScriptPreviewScript.steps"
          :app-activity="linkedScriptPreviewScript.appActivity"
          :app-package="linkedScriptPreviewScript.appPackage"
          :platform="linkedScriptPreviewScript.platform"
          :expanded-step-index="null"
          :copy-mode="false"
          :selected-copy-indexes="readonlyFlowSelectedIndexes"
          :reset-view-token="linkedScriptPreviewResetToken"
          :start-action-groups="readonlyFlowActionGroups"
          :main-action-groups="readonlyFlowActionGroups"
          :can-open-insert-menu="false"
          :is-start-action-disabled="isReadonlyFlowActionDisabled"
          :is-insert-action-disabled="isReadonlyFlowActionDisabled"
          :is-app-execution-disabled="isReadonlyFlowAppExecutionDisabled"
          :label-step="labelFlowStep"
          :is-copy-selected="isReadonlyFlowCopySelected"
        />
      </template>
      <template #footer>
        <el-button @click="linkedScriptPreviewVisible = false">{{ t("关闭") }}</el-button>
        <el-button
          type="primary"
          :disabled="!linkedScriptPreviewScript"
          @click="loadPreviewScriptForEditing"
        > {{ t("加载后修改") }} </el-button>
      </template>
    </el-dialog>

    <el-dialog
      :model-value="stoppingReplay"
      :title="t('报告正在生成中')"
      width="420px"
      align-center
      append-to-body
      :show-close="false"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
    >
      <div class="appium-report-progress" role="status" aria-live="polite">
        <el-icon class="is-loading" aria-hidden="true"><Loading /></el-icon>
        <span>{{ t("正在终止回放并生成报告、日志和截图回放，请稍候。") }}</span>
      </div>
    </el-dialog>

    <el-dialog
      v-model="replayOutputDialogVisible"
      :title="t('执行日志')"
      width="820px"
      top="8vh"
      class="appium-replay-dialog"
      draggable
      overflow
    >
      <pre class="appium-replay-output appium-replay-output--dialog">{{ replayOutput }}</pre>
      <template #footer>
        <el-button :icon="CopyDocument" :disabled="!replayOutput" @click="copyReplayOutput">{{ t("复制") }}</el-button>
        <el-button :icon="Delete" :disabled="!replayOutput" @click="clearReplayOutput">{{ t("清除") }}</el-button>
        <el-button type="primary" @click="replayOutputDialogVisible = false">{{ t("关闭") }}</el-button>
      </template>
    </el-dialog>

    <el-tooltip v-if="active && !canvasOnly" :content="t('查看执行日志')" placement="left">
      <el-badge
        :is-dot="Boolean(replayOutput) && !replayOutputDialogVisible"
        class="appium-replay-fab"
      >
        <el-button
          type="primary"
          circle
          :icon="Document"
          :class="{ 'appium-replay-fab__button--running': replaying || externalExecutionBusy }"
          :aria-label="t('查看执行日志')"
          @click="replayOutputDialogVisible = true"
        />
      </el-badge>
    </el-tooltip>
  </section>
</template>

<style scoped>
.appium-recorder-page--canvas-only { flex: 1; min-height: 0; gap: 0; }
.appium-recorder-page--canvas-only .appium-recorder-card--workbench { border: 0; border-radius: 0; }
.appium-recorder-page--canvas-only :deep(.appium-workbench-tabs > .el-tabs__header) { display: none; }

.appium-recorder-page--canvas-only .appium-workbench__flow :deep(.appium-flow-toolbar) { padding: 0 10px; }
.appium-recorder-page--canvas-only .appium-workbench__flow :deep(.appium-flow-canvas--vue) { border: 0; border-radius: 0; }
.appium-report-progress { display: flex; align-items: center; gap: 12px; line-height: 1.6; }
.random-value-return { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; color: var(--el-text-color-secondary); font-size: 13px; }
.appium-script-icon { display: inline-flex; }
.appium-script-name { display: flex; align-items: center; gap: 8px; min-width: 0; }
.appium-platform-warning { margin-top: 10px; }
.appium-script-name__text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: inherit; font: inherit; }
.appium-script-icon .el-button { width: 30px; height: 30px; min-height: 30px; padding: 0; margin: 0; }
:deep(.appium-recorder-card--workbench > .el-card__body) { overflow: hidden; }
:deep(.appium-workbench-tabs > .el-tabs__content) { overflow: hidden; }
:deep(.appium-workbench-tabs .el-tab-pane) { height: 100%; overflow: auto; }
.appium-workbench { height: 100%; box-sizing: border-box; grid-template-rows: auto minmax(0, 1fr); gap: 12px; overflow: hidden; padding: 8px 16px 16px; }
.appium-script-settings { overflow: visible; }
.appium-section-title__label { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; min-width: 0; }
.appium-section-title__label h3 { margin: 0; white-space: nowrap; }
.appium-side-form { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 16px; max-width: 680px; margin-bottom: 0; }
.script-context-field { display: flex; align-items: center; gap: 8px; min-width: 0; }
.script-context-field label { flex-shrink: 0; font-size: 12px; font-weight: 500; color: var(--el-text-color-secondary); white-space: nowrap; }
.script-context-field :deep(.el-input), .script-context-field :deep(.el-select) { flex: 1; min-width: 0; --el-component-size: 32px; }
.script-context-field :deep(.el-input__wrapper), .script-context-field :deep(.el-select__wrapper) { min-height: 32px; padding-inline: 12px; }
.app-option-package { margin-left: 10px; color: var(--el-text-color-secondary); font-size: 12px; }
.appium-workbench__flow { display: flex; flex-direction: column; min-height: 0; }
.appium-workbench__flow h3 { margin-bottom: 6px; }
.appium-workbench__flow :deep(.appium-recorded-steps-panel) { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.appium-workbench__flow :deep(.appium-flow-toolbar) { flex: none; margin-bottom: 8px; }
.appium-workbench__flow :deep(.appium-flow-canvas--vue:not(.appium-flow-canvas--dialog)) { flex: 1; height: auto; min-height: 120px; }
.replay-button-group { display: inline-flex; flex-shrink: 0; }
.replay-settings-toggle { padding-inline: 8px; }
.replay-settings-panel { display: grid; gap: 14px; }
.replay-report-template { display: grid; gap: 6px; }
.replay-report-template > span { color: var(--el-text-color-regular); font-size: 13px; }
.replay-report-template small { color: var(--el-text-color-secondary); line-height: 1.5; }
.appium-workbench.appium-workbench--canvas-only { grid-template-rows: minmax(0, 1fr); padding: 10px 0 0; gap: 0; }
</style>
