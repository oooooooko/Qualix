<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { Fold } from '@element-plus/icons-vue';
import { t } from '../../i18n';
const root = ref<HTMLElement>();
const width = ref(1400);
const libraryHidden = ref(false);
const inspectorHidden = ref(false);
const rightDrawer = ref(false);
const inspectorTab = ref('preview');
const sizes = ref({ library: 220, inspector: 360 });
try { const saved = JSON.parse(localStorage.getItem('qualix:experimental-layout') || 'null'); if (saved) for (const key of ['library','inspector'] as const) if (Number.isFinite(saved[key])) sizes.value[key] = Math.max(key === 'library' ? 180 : 280, Math.min(520, saved[key])); } catch { /* Optional layout persistence. */ }
watch(sizes, value => { try { localStorage.setItem('qualix:experimental-layout', JSON.stringify(value)); } catch { /* Optional layout persistence. */ } }, { deep: true });
const narrow = computed(() => width.value < 1050);
const rightVisible = computed(() => !inspectorHidden.value && !narrow.value);
const libraryWidth = computed(() => libraryHidden.value ? 34 : sizes.value.library);
const inspectorWidth = computed(() => Math.min(sizes.value.inspector, Math.max(280, width.value - libraryWidth.value - 416)));
const columns = computed(() => `${libraryWidth.value}px 8px minmax(0, 1fr) 8px ${rightVisible.value ? inspectorWidth.value : 34}px`);
let observer: ResizeObserver | undefined;
onMounted(() => { observer = new ResizeObserver(([entry]) => { width.value = entry.contentRect.width; }); if (root.value) observer.observe(root.value); });
onBeforeUnmount(() => observer?.disconnect());
let drag: { key: 'library' | 'inspector'; start: number; size: number } | undefined;
function begin(event: PointerEvent, key: 'library' | 'inspector') { if (event.button !== 0) return; drag = { key, start: event.clientX, size: sizes.value[key] }; (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); }
function setSize(key: 'library' | 'inspector', value: number) { sizes.value[key] = Math.max(key === 'library' ? 180 : 280, Math.min(key === 'library' ? 300 : 520, value, width.value - (key === 'library' ? rightVisible.value ? inspectorWidth.value : 34 : libraryWidth.value) - 416)); }
function resize(event: PointerEvent) { if (drag) setSize(drag.key, drag.size + (event.clientX - drag.start) * (drag.key === 'library' ? 1 : -1)); }
function showPreview() { inspectorTab.value = 'preview'; inspectorHidden.value = false; if (narrow.value) rightDrawer.value = true; }
function showTree() { inspectorTab.value = 'tree'; inspectorHidden.value = false; if (narrow.value) rightDrawer.value = true; }
defineExpose({ showTree, showPreview });
</script>
<template>
  <div ref="root" class="experimental-workspace" :style="{ gridTemplateColumns: columns }">
    <aside v-show="!libraryHidden" class="experimental-workspace__library"><slot name="operations" /><el-tooltip :content="t('收起操作库')" placement="top" :show-after="200"><el-button class="panel-collapse recorder-panel-tool" :icon="Fold" size="small" :aria-label="t('收起操作库')" @click="libraryHidden = true" /></el-tooltip></aside>
    <button v-if="libraryHidden" class="panel-rail" :aria-label="t('展开操作库')" @click="libraryHidden = false">{{ t('操作库') }}</button>
    <div class="panel-separator" role="separator" :aria-label="t('调整操作库宽度')" aria-orientation="vertical" tabindex="0" :aria-valuenow="sizes.library" @pointerdown="begin($event, 'library')" @pointermove="resize" @pointerup="drag = undefined" @pointercancel="drag = undefined" @keydown.left.prevent="setSize('library', sizes.library - 20)" @keydown.right.prevent="setSize('library', sizes.library + 20)" />
    <main class="experimental-workspace__canvas"><slot /></main>
    <div class="panel-separator" role="separator" :aria-label="t('调整设备检查宽度')" aria-orientation="vertical" tabindex="0" :aria-valuenow="sizes.inspector" @pointerdown="begin($event, 'inspector')" @pointermove="resize" @pointerup="drag = undefined" @pointercancel="drag = undefined" @keydown.left.prevent="setSize('inspector', sizes.inspector + 20)" @keydown.right.prevent="setSize('inspector', sizes.inspector - 20)" />
    <aside v-show="rightVisible || rightDrawer" class="experimental-workspace__inspector" :class="{ 'is-drawer': rightDrawer && !rightVisible }">
      <el-tooltip :content="t('收起设备检查')" placement="top" :show-after="200"><el-button class="panel-collapse recorder-panel-tool" :icon="Fold" size="small" :aria-label="t('收起设备检查')" @click="inspectorHidden = true; rightDrawer = false" /></el-tooltip>
      <el-tabs v-model="inspectorTab" class="inspector-tabs">
        <el-tab-pane :label="t('设备预览')" name="preview"><section class="inspector-preview"><slot name="preview" /></section></el-tab-pane>
        <el-tab-pane :label="t('组件树')" name="tree"><section class="inspector-tree"><slot name="tree" /></section></el-tab-pane>
      </el-tabs>
    </aside>
    <button v-if="!rightVisible" class="panel-rail" :aria-label="t('展开设备检查')" @click="showPreview">{{ t('设备与组件') }}</button>
    <button v-if="rightDrawer && !rightVisible" class="panel-backdrop" :aria-label="t('关闭设备检查')" @click="rightDrawer = false" />
  </div>
</template>
<style scoped>
.experimental-workspace { display: grid; position: relative; flex: 1; min-width: 0; min-height: 0; }
.experimental-workspace__library, .experimental-workspace__canvas, .experimental-workspace__inspector { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.experimental-workspace__canvas :deep(> .el-card) { flex: 1; min-width: 0; min-height: 0; }
.experimental-workspace__inspector { background: var(--ui-surface); border: 1px solid var(--ui-border); border-radius: var(--ui-radius); overflow: hidden; }
.panel-collapse { position: absolute; right: 9px; top: 15px; z-index: 1; }
.experimental-workspace__inspector > .panel-collapse { top: 20px; }
.experimental-workspace__library :deep(.operation-library > header) { padding-right: 38px; }
.inspector-tabs { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.inspector-tabs :deep(.el-tabs__header) { flex: none; margin: 0; padding: 14px 48px 0 12px; }
.inspector-tabs :deep(.el-tabs__content) { flex: 1; min-height: 0; overflow: hidden; }
.inspector-tabs :deep(.el-tab-pane) { height: 100%; }
.inspector-tabs section { display: flex; flex-direction: column; height: 100%; min-height: 0; min-width: 0; overflow: hidden; }
.inspector-tabs section :deep(> .el-card) { flex: 1; min-height: 0; border: 0; border-radius: 0; }
.panel-separator { cursor: col-resize; touch-action: none; }
.panel-separator:hover, .panel-separator:focus-visible { background: var(--el-color-primary-light-8); }
.panel-rail { writing-mode: vertical-rl; align-self: stretch; border: 1px solid var(--ui-border); border-radius: 6px; background: var(--ui-surface); color: var(--ui-text-secondary); cursor: pointer; }
.is-drawer { position: absolute; width: min(380px, 100%); inset: 0 0 0 auto; z-index: 22; box-shadow: var(--ui-shadow-popover); }
.panel-backdrop { position: absolute; inset: 0; border: 0; background: #0003; z-index: 21; }
</style>
