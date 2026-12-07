import { attributeMatches, validateExtendedOperation } from '../../src/appium-recorder/extended-operations';
import type { AppiumRecordedStepRecord } from './repository';
import { ConditionTimeoutError } from './condition-timeout';

export type OperationDevice = {
  ios: boolean;
  request: (path: string, body?: unknown, cleanup?: boolean) => Promise<unknown>;
  elements: (step: AppiumRecordedStepRecord) => Promise<string[]>;
  swipe: (direction: string) => Promise<void>;
  wait: (ms: number) => Promise<void>;
  checkStopped: () => void;
  setVariable: (name: string, value: string, sensitive: boolean) => void;
};

export async function runExtendedOperation(step: AppiumRecordedStepRecord, device: OperationDevice): Promise<boolean | string> {
  validateExtendedOperation(step, false);
  const c = step.operation!;
  const post = (path: string, body: unknown = {}) => device.request(path, body);
  const mobile = (name: string, args: unknown = {}) => post('/execute/sync', { script: `mobile: ${name}`, args: [args] });
  const appId = step.value;
  device.checkStopped();
  if (device.ios && ['network','permissions'].includes(step.type)) throw new Error('此操作仅支持 Android');
  const element = async (optional = false) => {
    const ids = await device.elements(step);
    if (ids.length > 1) throw new Error('定位匹配到多个组件，请使用唯一定位');
    if (!ids.length && !optional) throw new Error('未找到目标组件');
    return ids[0];
  };
  if (step.type === 'scrollFind') {
    const deadline = Date.now() + (step.timeoutMs ?? 30000);
    for (let count = 0; count <= c.maxSwipes!; count++) {
      device.checkStopped();
      const id = await element(true);
      if (id && await device.request(`/element/${encodeURIComponent(id)}/displayed`) === true) return true;
      if (count === c.maxSwipes || Date.now() >= deadline) return false;
      await device.swipe(c.direction!);
      await device.wait(300);
    }
    return false;
  }
  if (step.type === 'attributeCheck' || step.type === 'waitAttribute') {
    const deadline = Date.now() + (step.timeoutMs ?? 10000);
    do {
      device.checkStopped();
      const id = await element(step.type === 'waitAttribute');
      if (id) {
        const attribute = device.ios && c.attribute === 'text' ? 'label' : c.attribute!;
        const actual = await device.request(`/element/${encodeURIComponent(id)}/attribute/${encodeURIComponent(attribute)}`);
        const matched = attributeMatches(actual, c.expected!, c.operator);
        if (step.type === 'attributeCheck') return matched;
        if (matched) return '属性已满足预期';
      }
      if (Date.now() >= deadline) throw new ConditionTimeoutError('等待属性满足超时');
      await device.wait(Math.min(300, Math.max(0, deadline - Date.now())));
    } while (true);
  }
  switch (step.type) {
    case 'doubleTap': {
      const id = await element();
      if (device.ios) await post(`/wda/element/${encodeURIComponent(id)}/doubleTap`);
      else await mobile('doubleClickGesture', { elementId: id });
      return '已双击目标组件';
    }
    case 'keyboard':
      if (!device.ios) {
        if (c.keyboardAction === 'hide') {
          if (await mobile('isKeyboardShown') === true) await mobile('hideKeyboard');
        } else if (c.keyboardAction === 'enter') await mobile('pressKey', { keycode: 66 });
        else await mobile('performEditorAction', { action: c.keyboardAction });
      } else if (c.keyboardAction === 'hide') {
        const keyboards = await post('/elements', { using: 'class name', value: 'XCUIElementTypeKeyboard' }) as unknown[];
        if (keyboards.length) await post('/wda/keyboard/dismiss');
      } else {
        const names = c.keyboardAction === 'search' ? ['Search','搜索'] : c.keyboardAction === 'next' ? ['Next','下一项','下一步'] : c.keyboardAction === 'done' ? ['Done','完成'] : ['Return','换行','回车'];
        const matches = await post('/elements', { using: 'xpath', value: `//XCUIElementTypeKeyboard//XCUIElementTypeButton[${names.map(name => `@name="${name}"`).join(' or ')}]` }) as Record<string,string>[];
        if (matches.length !== 1) throw new Error('未找到唯一的键盘动作按钮，请使用组件点击');
        const id = matches[0]['element-6066-11e4-a52e-4f735466cecf'] || matches[0].ELEMENT;
        if (!id) throw new Error('键盘按钮返回无效');
        await post(`/element/${encodeURIComponent(id)}/click`);
      }
      return '已执行键盘操作';
    case 'backgroundApp': {
      const actual = device.ios ? (await device.request('/wda/activeAppInfo') as { bundleId?: string }).bundleId : await mobile('getCurrentPackage');
      if (actual !== appId) throw new Error('目标 App 当前不在前台，不能切到后台');
      // Split the wait so stopping the flow never schedules an unexpected future activation.
      if (device.ios) await post('/wda/pressButton', { name: 'home' });
      else await mobile('backgroundApp', { seconds: 0 });
      if (c.seconds! > 0) {
        await device.wait(c.seconds! * 1000);
        device.checkStopped();
        if (device.ios) await post('/wda/apps/activate', { bundleId: appId });
        else await mobile('activateApp', { appId });
      }
      return c.seconds ? '后台停留后已恢复前台' : '已切到后台';
    }
    case 'activateApp':
      if (device.ios) await post('/wda/apps/activate', { bundleId: appId });
      else await mobile('activateApp', { appId });
      return '已恢复目标 App 前台';
    case 'deepLink':
      if (device.ios) await post('/url', { url: c.url, ...(appId ? { bundleId: appId } : {}) });
      else await mobile('deepLink', { url: c.url, ...(appId ? { package: appId } : {}) });
      return '已打开链接';
    case 'appState': {
      const state = device.ios ? await post('/wda/apps/state', { bundleId: appId }) : await mobile('queryAppState', { appId });
      if (typeof state !== 'number' || ![0,1,2,3,4].includes(state)) throw new Error('应用状态返回无效');
      return String(state === 2 ? 3 : state) === c.appState;
    }
    case 'clipboard': {
      let previousApp: string | undefined;
      if (device.ios) {
        previousApp = (await device.request('/wda/activeAppInfo') as { bundleId?: string }).bundleId;
        if (!previousApp) throw new Error('无法读取当前前台 App，取消剪贴板操作');
      }
      try {
        if (device.ios) await post('/wda/apps/activate', { bundleId: c.wdaBundleId || 'com.facebook.WebDriverAgentRunner.xctrunner' });
        if (c.clipboardAction === 'write') {
          const content = Buffer.from(c.text!, 'utf8').toString('base64');
          if (device.ios) await post('/wda/setPasteboard', { content, contentType: 'plaintext' });
          else await mobile('setClipboard', { content, contentType: 'plaintext' });
          return '已写入剪贴板';
        }
        const content = device.ios ? await post('/wda/getPasteboard', { contentType: 'plaintext' }) : await mobile('getClipboard', { contentType: 'plaintext' });
        if (typeof content !== 'string') throw new Error('剪贴板返回无效');
        device.setVariable(c.variableName!, Buffer.from(content, 'base64').toString('utf8'), c.sensitive !== false);
        return `已读取剪贴板到变量 ${c.variableName}`;
      } finally {
        // Restore the tested app even if the clipboard command fails or is cancelled.
        if (device.ios && previousApp) await device.request('/wda/apps/activate', { bundleId: previousApp }, true);
      }
    }
    case 'network': {
      const args = Object.fromEntries(['wifi','data','airplaneMode'].filter(k => typeof c[k as keyof typeof c] === 'boolean').map(k => [k, c[k as keyof typeof c]]));
      await mobile('setConnectivity', args);
      const actual = await mobile('getConnectivity') as Record<string, boolean>;
      if (Object.entries(args).some(([key, value]) => actual?.[key] !== value)) throw new Error('网络开关未达到预期状态');
      return '网络开关已切换；实际联网情况由后续业务检查确认';
    }
    case 'permissions':
      await mobile('changePermissions', { appPackage: appId, action: c.permissionAction, permissions: c.permissions!.split(/[,\n]/).map(v => v.trim()) });
      return '已设置目标 App 权限';
    default: throw new Error(`不支持的扩展操作：${step.type}`);
  }
}
