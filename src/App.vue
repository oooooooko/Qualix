<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Close, DataAnalysis, MagicStick, Monitor, InfoFilled, Setting } from '@element-plus/icons-vue';
import backIcon from './assets/device-actions/back.svg';
import homeIcon from './assets/device-actions/home.svg';
import powerIcon from './assets/device-actions/power.svg';
import tasksIcon from './assets/device-actions/tasks.svg';
import volumeDownIcon from './assets/device-actions/volume-down.svg';
import volumeUpIcon from './assets/device-actions/volume-up.svg';
import { t } from './i18n';
import changelog from '../CHANGELOG.md?raw';
import * as api from './api';
import type { AppPreset, MenuKey, SidebarMode } from './types';
import { useModelConfig } from './config/use-model-config';
import { useDevicePreview } from './composables/use-device-preview';
import AppHeader from './components/AppHeader.vue';
import AppPreferences from './components/AppPreferences.vue';
import AppSidebar from './components/AppSidebar.vue';
import FlowAppearanceSettings from './components/config/FlowAppearanceSettings.vue';
const AppiumPage = defineAsyncComponent(() => import('./appium-recorder/AppiumPage.vue'));
const AiOrchestrationPage = defineAsyncComponent(() => import('../ai-flow/ui/AiWorkspacePage.vue'));
const AnalysisPage = defineAsyncComponent(() => import('./pages/AnalysisPage.vue'));
const ConfigPage = defineAsyncComponent(() => import('./pages/ConfigPage.vue'));
const HelpCenter = defineAsyncComponent(() => import('./components/help/HelpCenter.vue'));
const menuItems = [
  { key: 'appium', label: '测试编排', icon: Monitor },
  { key: 'ai-orchestration', label: 'AI 编排', icon: MagicStick },
  { key: 'experimental', label: '新版编版', icon: Monitor },
  { key: 'analysis', label: '分析页', icon: DataAnalysis },
  { key: 'config', label: '参数配置', icon: Setting },
  { key: 'about', label: '关于', icon: InfoFilled },
] as const;
const stored = localStorage.getItem('qualix:active-menu') || localStorage.getItem('android-midscene-automation:active-menu');
const activeMenu = ref<MenuKey>(menuItems.some(item => item.key === stored) ? stored as MenuKey : 'ai-orchestration');
const visitedMenus = reactive(new Set<MenuKey>([activeMenu.value]));
const openMenus = ref<MenuKey[]>(menuItems.map(item => item.key));
const visibleMenuItems = computed(() => openMenus.value.map(key => menuItems.find(item => item.key === key)!));
const activeMenuLabel = computed(() => menuItems.find(item => item.key === activeMenu.value)!.label);
const sidebarMode = shallowRef<SidebarMode>(activeMenu.value === 'experimental' ? 'collapsed' : 'expanded');
const sidebarCollapsed = computed(() => sidebarMode.value !== 'expanded');
const changelogRevision = changelog.split(/^## /m)[1]?.trim() || '';
const readChangelogKey = 'qualix:read-changelog';
const readChangelogRevision = shallowRef(localStorage.getItem(readChangelogKey));
const hasUnreadChangelog = computed(() => Boolean(changelogRevision) && readChangelogRevision.value !== changelogRevision);
function markChangelogRead() {
  readChangelogRevision.value = changelogRevision;
  try { localStorage.setItem(readChangelogKey, changelogRevision); } catch { /* Keep the current session read when storage is unavailable. */ }
}
const aiOrchestrationBusy = shallowRef(false);
const aiDevicePreviewVisible = shallowRef(false);
const experimentalBusy = shallowRef(false);
const manualOrchestrationBusy = shallowRef(false);
const appiumScriptsRevision = shallowRef(0);
const requestedAppiumScriptId = shallowRef('');
const appPresets = ref<AppPreset[]>([]);
const appPresetForm = reactive<Pick<AppPreset, 'id' | 'name' | 'packageName' | 'platform'>>({ id: '', name: '', packageName: '', platform: 'universal' });
const isSavingAppPreset = shallowRef(false);
const resourceError = shallowRef('');
const { ready: configReady, configForm, appiumAutoSave, isSavingModelConfig, testingModelKey, modelTestStatus, aiRecognitionModelConfigured, loadConfig, saveModelConfig, testModel } = useModelConfig();
const { connectionError, reconnecting, reconnect, playgroundAvailable, playgroundPreviewError, playgroundDeviceId, playgroundFrameUrl, devicePreviewUrl, androidDevices, deviceInterfaceSize, refreshDevicePreview, tapDevice, swipeDevice, switchAndroidDevice, triggerDeviceKey } = useDevicePreview(activeMenu, aiDevicePreviewVisible);
watch(activeMenu, key => { visitedMenus.add(key); if (!openMenus.value.includes(key)) openMenus.value.push(key); localStorage.setItem('qualix:active-menu', key); });
function selectMenu(key: string) {
  if (!menuItems.some(item => item.key === key)) return;
  activeMenu.value = key as MenuKey;
  if (key === 'experimental') sidebarMode.value = 'collapsed';
}
function closeMenu(key: MenuKey) { if (openMenus.value.length < 2) return; const index = openMenus.value.indexOf(key); openMenus.value.splice(index, 1); if (activeMenu.value === key) activeMenu.value = openMenus.value[Math.max(0, index - 1)]; }
function editAiScript(id: string) { requestedAppiumScriptId.value = id; activeMenu.value = 'appium'; }
function resetAppPresetForm() { Object.assign(appPresetForm, { id: '', name: '', packageName: '', platform: 'universal' }); }
function editAppPreset(app: AppPreset) { Object.assign(appPresetForm, { id: app.id, name: app.name, packageName: app.packageName, platform: app.platform || 'universal' }); }
async function loadApps() { appPresets.value = (await api.getAppPresets()).apps || []; }
async function saveAppPreset() {
  if (isSavingAppPreset.value) return;
  isSavingAppPreset.value = true;
  try { await api.saveAppPreset({ ...appPresetForm }); await loadApps(); resetAppPresetForm(); ElMessage.success(t('App 已保存')); }
  catch (error) { ElMessage.error(t(error instanceof Error ? error.message : '保存失败')); }
  finally { isSavingAppPreset.value = false; }
}
async function removeAppPreset(id: string) {
  if (!await ElMessageBox.confirm(t('确定删除该 App 配置吗？'), t('删除 App'), { type: 'warning' }).then(() => true).catch(() => false)) return;
  try { await api.deleteAppPreset({ id }); await loadApps(); if (appPresetForm.id === id) resetAppPresetForm(); }
  catch (error) { ElMessage.error(t(error instanceof Error ? error.message : '删除失败')); }
}
async function loadResources() {
  resourceError.value = '';
  const results = await Promise.allSettled([loadConfig(), loadApps()]);
  resourceError.value = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected').map(result => String(result.reason?.message || result.reason)).join('；');
}
async function reloadSettings() { configReady.value = false; await loadResources(); }
onMounted(loadResources);
const deviceActions = [
  { key: 'power', label: '关机键', icon: powerIcon, keyCode: 26 },
  { key: 'volume-up', label: '音量+', icon: volumeUpIcon, keyCode: 24 },
  { key: 'volume-down', label: '音量-', icon: volumeDownIcon, keyCode: 25 },
  { key: 'back', label: '返回', icon: backIcon, keyCode: 4 },
  { key: 'home', label: '桌面', icon: homeIcon, keyCode: 3 },
  { key: 'tasks', label: '任务', icon: tasksIcon, keyCode: 187 },
] as const;
</script>

<template>
  <div class="layout" :class="{ 'layout--collapsed': sidebarCollapsed }">
    <AppSidebar v-model:mode="sidebarMode" :active-menu="activeMenu" :has-unread-changelog="hasUnreadChangelog" @select="selectMenu" />
    <div class="layout-main">
      <AppHeader
        :page-label="t(activeMenuLabel)"
        :sidebar-collapsed="sidebarCollapsed"
        :show-appium-actions="activeMenu === 'appium' || activeMenu === 'experimental'"
        @toggle-sidebar="sidebarMode = sidebarCollapsed ? 'expanded' : 'collapsed'"
      >
        <template #preferences>
          <AppPreferences
            :ready="configReady"
            :load-error="resourceError"
            :save-status="appiumAutoSave.status.value"
            :save-failed="appiumAutoSave.failed.value"
            @retry-load="loadResources"
            @retry-save="appiumAutoSave.retry"
          >
            <FlowAppearanceSettings
              v-model="configForm.appium.flowBackgroundColor"
              v-model:node-color="configForm.appium.flowNodeColor"
              v-model:node-border-color="configForm.appium.flowNodeBorderColor"
              v-model:line-color="configForm.appium.flowLineColor"
              v-model:line-style="configForm.appium.flowLineStyle"
              v-model:layout-direction="configForm.appium.flowLayoutDirection"
              @apply-theme="Object.assign(configForm.appium, $event.colors)"
            />
          </AppPreferences>
        </template>
      </AppHeader>
      <nav class="layout-page-tabs" :aria-label="t('页面导航')">
        <div v-for="item in visibleMenuItems" :key="item.key" class="layout-page-tab" :class="{ 'is-active': activeMenu === item.key }">
          <button type="button" class="layout-page-tab__select" :aria-current="activeMenu === item.key ? 'page' : undefined" @click="selectMenu(item.key)"><el-icon><component :is="item.icon" /></el-icon>{{ t(item.label) }}<span v-if="item.key === 'about' && hasUnreadChangelog" class="unread-update-label" role="img" :aria-label="t('有新的更新说明')">new</span></button>
          <button type="button" class="layout-page-tab__close" :aria-label="t('关闭{0}页签', { 0: t(item.label) })" :disabled="openMenus.length === 1" @click="closeMenu(item.key)"><el-icon><Close /></el-icon></button>
        </div>
      </nav>
      <div v-if="connectionError" class="connection-status" role="status"><span>{{ t(connectionError) }}</span><el-button link type="primary" :loading="reconnecting" @click="reconnect">{{ t('重新连接') }}</el-button></div>
      <div v-if="resourceError" class="connection-status" role="alert"><span>{{ t(resourceError) }}</span><el-button link @click="loadResources">{{ t('重试') }}</el-button></div>
      <main class="page-body" :class="{ 'page-body--appium': activeMenu === 'appium' || activeMenu === 'experimental' || activeMenu === 'ai-orchestration', 'page-body--config': activeMenu === 'config' }">
        <AnalysisPage v-if="visitedMenus.has('analysis')" v-show="activeMenu === 'analysis'" :active="activeMenu === 'analysis'" />
        <ConfigPage v-if="visitedMenus.has('config') && configReady" v-show="activeMenu === 'config'" :config-form="configForm" :app-presets="appPresets" :app-preset-form="appPresetForm" :testing-model-key="testingModelKey" :is-saving-model-config="isSavingModelConfig" :is-saving-app-preset="isSavingAppPreset" :model-test-status="modelTestStatus" :appium-save-status="appiumAutoSave.status.value" :appium-save-failed="appiumAutoSave.failed.value"
          @retry-appium-save="appiumAutoSave.retry" @test-model="testModel" @save-model-config="saveModelConfig" @save-app-preset="saveAppPreset" @edit-app-preset="editAppPreset" @delete-app-preset="removeAppPreset" @cancel-app-preset-edit="resetAppPresetForm" />
        <AppiumPage
          v-if="visitedMenus.has('appium')"
          v-show="activeMenu === 'appium'"
          :active="activeMenu === 'appium'"
          :external-busy="aiOrchestrationBusy || experimentalBusy"
          :scripts-revision="appiumScriptsRevision"
          :requested-script-id="requestedAppiumScriptId"
          @busy-change="manualOrchestrationBusy = $event"
          @script-opened="requestedAppiumScriptId = ''"
          :app-presets="appPresets"
          :ai-recognition-model-configured="aiRecognitionModelConfigured"
          :ai-prompt-presets="configForm.appium.aiPromptPresets"
          :report-summary="configForm.appium.reportSummary"
          :flow-background-color="configForm.appium.flowBackgroundColor"
          :flow-node-color="configForm.appium.flowNodeColor"
          :flow-node-border-color="configForm.appium.flowNodeBorderColor"
          :flow-line-color="configForm.appium.flowLineColor"
          :flow-line-style="configForm.appium.flowLineStyle"
          :flow-layout-direction="configForm.appium.flowLayoutDirection"
          :device-actions="deviceActions"
          :playground-available="playgroundAvailable"
          :playground-device-id="playgroundDeviceId"
          :playground-frame-url="activeMenu === 'appium' ? playgroundFrameUrl : ''"
          :playground-preview-error="playgroundPreviewError"
          :device-preview-url="activeMenu === 'appium' ? devicePreviewUrl : ''"
          :android-devices="androidDevices"
          :device-width="deviceInterfaceSize.width"
          :device-height="deviceInterfaceSize.height"
          :switch-android-device="switchAndroidDevice"
          :trigger-device-key="triggerDeviceKey"
          :refresh-device-preview="refreshDevicePreview"
          :swipe-device="swipeDevice"
        />

        <AppiumPage
          v-if="visitedMenus.has('experimental')"
          v-show="activeMenu === 'experimental'"
          :active="activeMenu === 'experimental'"
          :experimental="true"
          :external-busy="aiOrchestrationBusy || manualOrchestrationBusy"
          :scripts-revision="appiumScriptsRevision"
          @busy-change="experimentalBusy = $event"
          :app-presets="appPresets"
          :ai-recognition-model-configured="aiRecognitionModelConfigured"
          :ai-prompt-presets="configForm.appium.aiPromptPresets"
          :report-summary="configForm.appium.reportSummary"
          :flow-background-color="configForm.appium.flowBackgroundColor"
          :flow-node-color="configForm.appium.flowNodeColor"
          :flow-node-border-color="configForm.appium.flowNodeBorderColor"
          :flow-line-color="configForm.appium.flowLineColor"
          :flow-line-style="configForm.appium.flowLineStyle"
          :flow-layout-direction="configForm.appium.flowLayoutDirection"
          :device-actions="deviceActions"
          :playground-available="playgroundAvailable"
          :playground-device-id="playgroundDeviceId"
          :playground-frame-url="activeMenu === 'experimental' ? playgroundFrameUrl : ''"
          :playground-preview-error="playgroundPreviewError"
          :device-preview-url="activeMenu === 'experimental' ? devicePreviewUrl : ''"
          :android-devices="androidDevices"
          :device-width="deviceInterfaceSize.width"
          :device-height="deviceInterfaceSize.height"
          :switch-android-device="switchAndroidDevice"
          :trigger-device-key="triggerDeviceKey"
          :refresh-device-preview="refreshDevicePreview"
          :swipe-device="swipeDevice"
        />

        <AiOrchestrationPage v-if="visitedMenus.has('ai-orchestration')" v-show="activeMenu === 'ai-orchestration'"
          :system-config="configForm" @settings-saved="reloadSettings" :active="activeMenu === 'ai-orchestration'" :app-presets="appPresets" :model-configured="aiRecognitionModelConfigured"
          :external-busy="manualOrchestrationBusy || experimentalBusy" :appearance="configForm.appium" :device-id="playgroundDeviceId" :available="playgroundAvailable"
          :switch-android-device="switchAndroidDevice" :trigger-device-key="triggerDeviceKey" :refresh-device-preview="refreshDevicePreview" :swipe-device="swipeDevice"
          :devices="androidDevices" :frame-url="playgroundFrameUrl" :image-url="devicePreviewUrl" :preview-error="playgroundPreviewError"
          :device-actions="deviceActions" :device-width="deviceInterfaceSize.width" :device-height="deviceInterfaceSize.height"
          @busy-change="aiOrchestrationBusy = $event" @preview-change="aiDevicePreviewVisible = $event" @saved="appiumScriptsRevision++" @scripts-changed="appiumScriptsRevision++" @edit-script="editAiScript"
          @configure="activeMenu = 'config'" @switch-device="switchAndroidDevice" @trigger-key="triggerDeviceKey" @refresh-preview="refreshDevicePreview"
          @tap="tapDevice($event.x, $event.y)" @swipe="swipeDevice($event.startX, $event.startY, $event.endX, $event.endY, $event.duration)" />

        <HelpCenter v-if="visitedMenus.has('about')" v-show="activeMenu === 'about'" :active="activeMenu === 'about'" :has-unread-changelog="hasUnreadChangelog" @read-changelog="markChangelogRead" />
      </main>
    </div>
  </div>
</template>
