<script setup lang="ts">
import { computed } from 'vue';
import { t } from '../../i18n';
import type { AppiumRecordedStep } from '../types';
import { extendedElementOperations, type ExtendedOperationConfig } from '../extended-operations';
const props = defineProps<{ step: AppiumRecordedStep; disabled?: boolean; platform?: 'android' | 'ios' }>();
const emit = defineEmits<{ update: [patch: Partial<AppiumRecordedStep>] }>();
const c = computed(() => props.step.operation || {});
function update(patch: Partial<ExtendedOperationConfig>) { emit('update', { operation: { ...c.value, ...patch } }); }
const appTarget = computed(() => ['activateApp','backgroundApp','deepLink','appState','permissions'].includes(props.step.type));
const attributes = computed(() => props.platform === 'ios' ? ['enabled','visible','selected','label','value','name','accessible'] : ['enabled','displayed','selected','checked','text','content-desc','clickable']);
</script>
<template>
  <div class="extended-operation-settings">
    <template v-if="extendedElementOperations.has(step.type)">
      <el-form-item :label="t('定位方式')"><el-select :model-value="step.selector?.strategy || 'id'" :disabled="disabled" @update:model-value="emit('update', { selector: { strategy: $event, value: step.selector?.value || '' }, selectorChain: undefined, contextSelector: undefined })"><el-option v-for="item in ['id','accessibilityId','xpath', ...(platform === 'ios' ? [] : ['androidUiAutomator'])]" :key="item" :label="item" :value="item" /></el-select></el-form-item>
      <el-form-item :label="t('组件定位')"><el-input :model-value="step.selector?.value || ''" :disabled="disabled" :aria-label="t('组件定位')" @update:model-value="emit('update', { selector: { strategy: step.selector?.strategy || 'id', value: String($event) }, selectorChain: undefined, contextSelector: undefined })" /></el-form-item>
    </template>
    <el-form-item v-if="appTarget" :label="platform === 'ios' ? 'Bundle ID' : t('目标 App 包名')"><el-input :model-value="step.value || ''" :disabled="disabled" @update:model-value="emit('update', { value: String($event) })" /></el-form-item>
    <template v-if="step.type === 'scrollFind'">
      <el-form-item :label="t('滚动方向')"><el-select :model-value="c.direction" :disabled="disabled" @update:model-value="update({ direction: $event })"><el-option v-for="(label, value) in { down: '向下查找', up: '向上查找', left: '向左查找', right: '向右查找' }" :key="value" :label="t(label)" :value="value" /></el-select></el-form-item>
      <el-form-item :label="t('最大滚动次数')"><el-input-number :model-value="c.maxSwipes" :disabled="disabled" :min="1" :max="100" :precision="0" @update:model-value="update({ maxSwipes: $event })" /></el-form-item>
      <p>{{ t('在屏幕中央滚动并查找可见目标；达到次数或超时后进入 false 分支。') }}</p>
    </template>
    <template v-if="['attributeCheck','waitAttribute'].includes(step.type)">
      <el-form-item :label="t('组件属性')"><el-select :model-value="c.attribute" filterable allow-create default-first-option :disabled="disabled" @update:model-value="update({ attribute: $event })"><el-option v-for="name in attributes" :key="name" :label="name" :value="name" /></el-select></el-form-item>
      <el-form-item :label="t('比较方式')"><el-select :model-value="c.operator" :disabled="disabled" @update:model-value="update({ operator: $event })"><el-option v-for="(label, value) in { equals: '等于', notEquals: '不等于', contains: '包含', greater: '大于', less: '小于' }" :key="value" :label="t(label)" :value="value" /></el-select></el-form-item>
      <el-form-item :label="t('预期属性值')"><el-input :model-value="c.expected" :disabled="disabled" @update:model-value="update({ expected: String($event) })" /></el-form-item>
    </template>
    <el-form-item v-if="['scrollFind','waitAttribute'].includes(step.type)" :label="t('超时 ms')"><el-input-number :model-value="step.timeoutMs ?? 30000" :disabled="disabled" :min="0" :max="300000" :step="1000" @update:model-value="emit('update', { timeoutMs: $event })" /></el-form-item>
    <template v-if="step.type === 'keyboard'">
      <el-form-item :label="t('键盘动作')"><el-select :model-value="c.keyboardAction" :disabled="disabled" @update:model-value="update({ keyboardAction: $event })"><el-option v-for="(label, value) in { hide: '收起键盘', search: '搜索', done: '完成', next: '下一项', enter: '回车' }" :key="value" :label="t(label)" :value="value" /></el-select></el-form-item>
      <p v-if="platform === 'ios'">{{ t('iOS 动作按键通过系统键盘按钮执行；自定义键盘可使用组件点击。无法收起时会报告失败。') }}</p>
    </template>
    <template v-if="step.type === 'backgroundApp'">
      <el-form-item :label="t('后台停留秒数')"><el-input-number :model-value="c.seconds" :disabled="disabled" :min="0" :max="300" @update:model-value="update({ seconds: $event })" /></el-form-item>
      <p>{{ t('0 表示仅切到后台；大于 0 时等待指定秒数后恢复目标 App。') }}</p>
    </template>
    <template v-if="step.type === 'deepLink'">
      <el-form-item :label="t('链接 URL')"><el-input :model-value="c.url" :disabled="disabled" :placeholder="t('https://example.com 或 myapp://page')" @update:model-value="update({ url: String($event) })" /></el-form-item>
      <p v-if="platform === 'ios'">{{ t('需要支持打开链接的 WDA、iOS 16.4+ 和 Xcode 14.3+。') }}</p>
    </template>
    <template v-if="step.type === 'clipboard'">
      <el-form-item :label="t('剪贴板操作')"><el-select :model-value="c.clipboardAction" :disabled="disabled" @update:model-value="update({ clipboardAction: $event, text: c.text ?? '' })"><el-option :label="t('读取到变量')" value="read" /><el-option :label="t('写入剪贴板')" value="write" /></el-select></el-form-item>
      <template v-if="c.clipboardAction === 'read'">
        <el-form-item :label="t('变量名')"><el-input :model-value="c.variableName" :disabled="disabled" @update:model-value="update({ variableName: String($event) })" /></el-form-item>
        <el-form-item :label="t('敏感变量')"><el-switch :model-value="c.sensitive !== false" :disabled="disabled" @update:model-value="update({ sensitive: Boolean($event) })" /></el-form-item>
      </template>
      <el-form-item v-else :label="t('剪贴板内容')"><el-input :model-value="c.text || ''" type="textarea" :disabled="disabled" @update:model-value="update({ text: String($event) })" /></el-form-item>
      <template v-if="platform === 'ios'">
        <el-form-item :label="t('WDA Bundle ID')"><el-input :model-value="c.wdaBundleId || 'com.facebook.WebDriverAgentRunner.xctrunner'" :disabled="disabled" @update:model-value="update({ wdaBundleId: String($event) })" /></el-form-item>
        <p>{{ t('读写时会短暂切换到 WDA，再恢复原前台 App；自定义签名时请填写实际 WDA Bundle ID。') }}</p>
      </template>
    </template>
    <el-form-item v-if="step.type === 'appState'" :label="t('预期应用状态')"><el-select :model-value="c.appState" :disabled="disabled" @update:model-value="update({ appState: $event })"><el-option v-for="(label, value) in { '0': '未安装', '1': '未运行', '3': '后台运行', '4': '前台运行' }" :key="value" :label="t(label)" :value="value" /></el-select></el-form-item>
    <template v-if="step.type === 'network'">
      <el-form-item v-for="(label, key) in { wifi: 'Wi-Fi', data: '移动数据', airplaneMode: '飞行模式' }" :key="key" :label="t(label)"><el-select :model-value="c[key] === undefined ? 'keep' : c[key] ? 'on' : 'off'" :disabled="disabled" @update:model-value="update({ [key]: $event === 'keep' ? undefined : $event === 'on' })"><el-option :label="t('保持不变')" value="keep" /><el-option :label="t('开启')" value="on" /><el-option :label="t('关闭')" value="off" /></el-select></el-form-item>
      <p>{{ t('仅支持 Android；网络切换可能断开无线设备或自动化会话。恢复网络后需检查实际连接。') }}</p>
    </template>
    <template v-if="step.type === 'permissions'">
      <el-form-item :label="t('权限名称')"><el-input :model-value="c.permissions" type="textarea" :disabled="disabled" placeholder="android.permission.CAMERA" @update:model-value="update({ permissions: String($event) })" /></el-form-item>
      <el-form-item :label="t('授权操作')"><el-select :model-value="c.permissionAction" :disabled="disabled" @update:model-value="update({ permissionAction: $event })"><el-option :label="t('授予')" value="grant" /><el-option :label="t('撤销')" value="revoke" /></el-select></el-form-item>
      <p>{{ t('仅支持 Android 已声明且允许动态授予的权限；多个权限以逗号或换行分隔。') }}</p>
    </template>
  </div>
</template>
<style scoped>
.extended-operation-settings { width: 100%; min-width: 0; }
.extended-operation-settings .el-input, .extended-operation-settings .el-textarea, .extended-operation-settings .el-select, .extended-operation-settings .el-input-number { width: 100%; }
p { margin: 4px 0 12px; color: var(--ui-text-secondary); font-size: 12px; line-height: 1.6; }
</style>
