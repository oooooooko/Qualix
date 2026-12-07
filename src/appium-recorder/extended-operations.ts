import type { AppiumRecordedStep } from './types';

export const extendedOperationLabels = {
  scrollFind: '滚动查找元素', attributeCheck: '属性判断', waitAttribute: '等待属性满足',
  keyboard: '键盘操作', backgroundApp: '切到后台', activateApp: '恢复前台',
  deepLink: '打开链接 / Deep Link', doubleTap: '双击', clipboard: '剪贴板读写',
  appState: '应用状态判断', network: '网络切换', permissions: '权限设置',
} as const;
export type ExtendedOperation = keyof typeof extendedOperationLabels;
export type ExtendedOperationConfig = {
  direction?: 'up' | 'down' | 'left' | 'right'; maxSwipes?: number;
  attribute?: string; operator?: 'equals' | 'notEquals' | 'contains' | 'greater' | 'less'; expected?: string;
  keyboardAction?: 'hide' | 'search' | 'done' | 'next' | 'enter';
  seconds?: number; url?: string;
  wdaBundleId?: string; clipboardAction?: 'read' | 'write'; text?: string; variableName?: string; sensitive?: boolean;
  appState?: '0' | '1' | '3' | '4';
  wifi?: boolean; data?: boolean; airplaneMode?: boolean;
  permissions?: string; permissionAction?: 'grant' | 'revoke';
};
export function isExtendedOperation(type: string): type is ExtendedOperation {
  return Object.prototype.hasOwnProperty.call(extendedOperationLabels, type);
}
export const extendedElementOperations = new Set<string>(['scrollFind', 'attributeCheck', 'waitAttribute', 'doubleTap']);
export function defaultOperation(type: ExtendedOperation): ExtendedOperationConfig {
  switch (type) {
    case 'scrollFind': return { direction: 'down', maxSwipes: 10 };
    case 'attributeCheck': case 'waitAttribute': return { attribute: 'enabled', operator: 'equals', expected: 'true' };
    case 'keyboard': return { keyboardAction: 'hide' };
    case 'backgroundApp': return { seconds: 0 };
    case 'deepLink': return { url: '' };
    case 'clipboard': return { clipboardAction: 'read', variableName: 'clipboardText', sensitive: true };
    case 'appState': return { appState: '4' };
    case 'network': return { wifi: true };
    case 'permissions': return { permissions: 'android.permission.CAMERA', permissionAction: 'grant' };
    default: return {};
  }
}
export function validateExtendedOperation(step: Pick<AppiumRecordedStep, 'type' | 'operation' | 'value' | 'selector' | 'timeoutMs'>, allowVariables = true) {
  if (!isExtendedOperation(step.type)) return;
  const c = step.operation;
  if (!c || typeof c !== 'object' || Array.isArray(c)) throw new Error('缺少操作配置');
  const choices = (value: unknown, options: readonly unknown[], name: string) => { if (!options.includes(value)) throw new Error(`${name}无效`); };
  const text = (value: unknown, name: string) => { if (typeof value !== 'string' || !value.trim()) throw new Error(`请填写${name}`); };
  const number = (value: unknown, min: number, max: number, name: string) => { if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new Error(`${name}需在 ${min}～${max} 之间`); };
  if (step.timeoutMs !== undefined) number(step.timeoutMs, 0, 300000, '超时');
  if (extendedElementOperations.has(step.type)) {
    if (!step.selector || step.selector.strategy === 'bounds') throw new Error('请选择可重新定位的组件');
    text(step.selector.value, '组件定位');
  }
  switch (step.type) {
    case 'scrollFind': choices(c.direction, ['up','down','left','right'], '滚动方向'); number(c.maxSwipes, 1, 100, '最大滚动次数'); if (!Number.isInteger(c.maxSwipes)) throw new Error('滚动次数必须为整数'); break;
    case 'attributeCheck': case 'waitAttribute':
      if (!/^[a-zA-Z][\w-]*$/.test(c.attribute || '')) throw new Error('组件属性名称无效');
      choices(c.operator, ['equals','notEquals','contains','greater','less'], '比较方式');
      if (typeof c.expected !== 'string') throw new Error('请填写预期属性值');
      if (['greater','less'].includes(c.operator!) && !(allowVariables && c.expected.includes('{{')) && (!c.expected.trim() || !Number.isFinite(Number(c.expected)))) throw new Error('数值比较需要有效数字');
      break;
    case 'keyboard': choices(c.keyboardAction, ['hide','search','done','next','enter'], '键盘操作'); break;
    case 'backgroundApp': number(c.seconds, 0, 300, '后台停留秒数'); break;
    case 'deepLink': text(c.url, '链接'); if (!(allowVariables && c.url!.includes('{{')) && !/^[a-zA-Z][a-zA-Z\d+.-]*:\S+$/.test(c.url!)) throw new Error('链接必须包含有效协议'); break;
    case 'clipboard':
      choices(c.clipboardAction, ['read','write'], '剪贴板操作');
      if (c.clipboardAction === 'read' && !/^[a-zA-Z_][\w]*$/.test(c.variableName || '')) throw new Error('请输入有效变量名');
      if (c.clipboardAction === 'write' && typeof c.text !== 'string') throw new Error('请填写剪贴板内容');
      if (c.wdaBundleId !== undefined && !/^[\w-]+(?:\.[\w-]+)+$/.test(c.wdaBundleId)) throw new Error('WDA Bundle ID 无效');
      if (c.sensitive !== undefined && typeof c.sensitive !== 'boolean') throw new Error('敏感变量开关无效');
      break;
    case 'appState': choices(c.appState, ['0','1','3','4'], '应用状态'); break;
    case 'network': if (![c.wifi,c.data,c.airplaneMode].some(v => typeof v === 'boolean') || [c.wifi,c.data,c.airplaneMode].some(v => v !== undefined && typeof v !== 'boolean')) throw new Error('请至少配置一个网络开关'); break;
    case 'permissions': text(c.permissions, '权限名称'); if (!/^android\.permission\.[\w.]+(?:\s*[,\n]\s*android\.permission\.[\w.]+)*$/.test(c.permissions!)) throw new Error('请填写完整 Android 权限名称，以逗号或换行分隔'); choices(c.permissionAction, ['grant','revoke'], '授权操作'); break;
  }
  if (['activateApp','backgroundApp','appState','permissions'].includes(step.type)) {
    text(step.value, '目标 App');
    if (!(allowVariables && step.value!.includes('{{')) && !/^[\w-]+(?:\.[\w-]+)+$/.test(step.value!)) throw new Error('目标 App 标识无效');
  }
}
export function attributeMatches(actual: unknown, expected: string, operator: ExtendedOperationConfig['operator']) {
  if (actual === null || actual === undefined) throw new Error('组件不存在指定属性');
  const value = String(actual);
  switch (operator) {
    case 'equals': return value === expected;
    case 'notEquals': return value !== expected;
    case 'contains': return value.includes(expected);
    case 'greater': case 'less': {
      if (!value.trim() || !expected.trim() || !Number.isFinite(Number(value)) || !Number.isFinite(Number(expected))) throw new Error('属性值不是有效数字');
      return operator === 'greater' ? Number(value) > Number(expected) : Number(value) < Number(expected);
    }
    default: throw new Error('比较方式无效');
  }
}
