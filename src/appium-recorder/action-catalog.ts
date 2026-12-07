import type { FlowActionGroup } from './flow-graph';

export const insertActionGroups: FlowActionGroup[] = [
  {
    title: '组件操作',
    actions: [
      { type: 'tap', label: '录制点击' },
      { type: 'doubleTap', label: '双击' },
      { type: 'input', label: '录制输入' },
      { type: 'keyboard', label: '键盘操作' },
      { type: 'extractVariable', label: '提取变量' },
      { type: 'clearInput', label: '清空输入' },
      { type: 'coordinateTap', label: '点击坐标' },
      { type: 'longPress', label: '长按' },
      { type: 'scrollFind', label: '滚动查找元素' },
      { type: 'checkedState', label: '判断勾选' },
      { type: 'textClick', label: '文字点击' },
    ],
  },
  {
    title: '设备操作',
    actions: [
      { type: 'keyBack', label: '系统返回' },
      { type: 'keyHome', label: 'Home 键' },
      { type: 'keyRecent', label: '最近任务' },
      { type: 'keyPower', label: '电源键' },
      { type: 'swipe', label: '滑动' },
      { type: 'pinch', label: '双指缩放' },
      { type: 'clearAppData', label: '清理 App 缓存' },
      { type: 'launchApp', label: '启动 App' },
      { type: 'backgroundApp', label: '切到后台' },
      { type: 'activateApp', label: '恢复前台' },
      { type: 'stopApp', label: '杀死 APP' },
      { type: 'deepLink', label: '打开链接 / Deep Link' },
      { type: 'openGallery', label: '启动相册' },
      { type: 'clipboard', label: '剪贴板读写' },
      { type: 'network', label: '网络切换' },
      { type: 'permissions', label: '权限设置' },
    ],
  },
  {
    title: '等待断言',
    actions: [
      { type: 'delay', label: '添加延时' },
      { type: 'popupCondition', label: '判断存在' },
      { type: 'attributeCheck', label: '属性判断' },
      { type: 'waitAttribute', label: '等待属性满足' },
      { type: 'appState', label: '应用状态判断' },
      { type: 'tapIfExists', label: '存在则点击' },
      { type: 'inputIfExists', label: '存在则输入' },
      { type: 'clearIfExists', label: '存在则清空' },
      { type: 'backIfExists', label: '存在则返回' },
      { type: 'waitFor', label: '等待出现' },
      { type: 'waitDisappear', label: '等待元素消失' },
      { type: 'waitActivity', label: '等待 Activity' },
      {
        label: '检测画面变化',
        actions: [
          { type: 'visualChangeStart', label: '开始检测' },
          { type: 'visualChangeEnd', label: '结束检测' },
        ],
      },
    ],
  },
  {
    title: '视觉识别',
    actions: [
      { type: 'aiRecognition', label: 'AI 识别' },
      { type: 'imageCheck', label: '图像判断' },
    ],
  },
  {
    title: '流程控制',
    actions: [
      { type: 'randomValue', label: '获取随机值' },
      { type: 'noop', label: '空节点' },
      { type: 'endFlow', label: '终止流程' },
      {
        label: '循环',
        actions: [
          { type: 'loop', label: '有界循环' },
          { type: 'continueLoop', label: '继续下一次循环' },
          { type: 'breakLoop', label: '退出循环' },
        ],
      },
      { type: 'log', label: '输出日志' },
      { type: 'stopwatch', label: '计时打点' },
      { type: 'runScript', label: '连接脚本' },
    ],
  },
];
