export const NS = 'whale-pet'

export const zh = {
  'pet.label': '鲸鱼娘宠物，当前状态：{state}',
  'panel.title': '鲸鱼娘',
  'state.idle': '待机',
  'state.working': '工作中',
  'state.needs_input': '需要你的操作',
  'state.ready': '任务完成',
  'state.blocked': '遇到问题',
  'idle.greeting': '我在这里～',
  'idle.wake': '你、你来啦！',
  'working.thinking': '正在思考…',
  'activity.summary.multi': '正在运行 {count} 个工具',
  'activity.summary.terminal': '正在执行命令',
  'activity.summary.diff': '正在修改文件',
  'activity.summary.generic': '正在处理当前任务',
  'blocked.error': '遇到问题',
  'blocked.agent-error': '遇到问题',
  'blocked.prompt-error': '提示词错误',
  'blocked.not-open': '会话不可用',
  'pending.approval': '等待审批',
  'pending.plan-review': '等待计划确认',
  'pending.question': '等待回答',
  'activity.label': '当前操作',
  'activity.none': '暂无',
  'elapsed.label': '已工作',
  'elapsed.value': '{seconds} 秒',
  'collapse': '折叠宠物',
  'restore': '恢复宠物',
  'reset': '重置位置',
  'close': '关闭状态面板',
} as const

export type WhalePetKey = keyof typeof zh

export const en: Record<WhalePetKey, string> = {
  'pet.label': 'Whale-girl pet, current state: {state}',
  'panel.title': 'Whale Girl',
  'state.idle': 'Idle',
  'state.working': 'Working',
  'state.needs_input': 'Needs your input',
  'state.ready': 'Task complete',
  'state.blocked': 'Blocked',
  'idle.greeting': "I'm right here!",
  'idle.wake': "Oh—you’re here!",
  'working.thinking': 'Thinking…',
  'activity.summary.multi': 'Running {count} tools',
  'activity.summary.terminal': 'Running a command',
  'activity.summary.diff': 'Editing files',
  'activity.summary.generic': 'Working on the current task',
  'blocked.error': 'Blocked by an error',
  'blocked.agent-error': 'Agent error',
  'blocked.prompt-error': 'Prompt error',
  'blocked.not-open': 'Session unavailable',
  'pending.approval': 'Waiting for approval',
  'pending.plan-review': 'Waiting for plan review',
  'pending.question': 'Waiting for an answer',
  'activity.label': 'Current activity',
  'activity.none': 'None',
  'elapsed.label': 'Working for',
  'elapsed.value': '{seconds}s',
  'collapse': 'Collapse pet',
  'restore': 'Restore pet',
  'reset': 'Reset position',
  'close': 'Close status panel',
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'whale-pet': WhalePetKey
  }
}
