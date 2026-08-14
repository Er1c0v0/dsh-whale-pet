export const NS = 'whale-pet'

export const zh = {
  'pet.label': '鲸鱼娘宠物，当前状态：{state}',
  'panel.title': '鲸鱼娘',
  'state.idle': '待机',
  'state.working': '工作中',
  'state.needs_input': '需要你的操作',
  'state.ready': '任务完成',
  'state.blocked': '遇到问题',
  'pending.approval': '等待审批',
  'pending.plan-review': '等待计划确认',
  'pending.question': '等待回答',
  'activity.label': '当前操作',
  'activity.none': '暂无',
  'elapsed.label': '已工作',
  'elapsed.value': '{seconds} 秒',
  'size.label': '尺寸',
  'animation.label': '启用动画',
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
  'pending.approval': 'Waiting for approval',
  'pending.plan-review': 'Waiting for plan review',
  'pending.question': 'Waiting for an answer',
  'activity.label': 'Current activity',
  'activity.none': 'None',
  'elapsed.label': 'Working for',
  'elapsed.value': '{seconds}s',
  'size.label': 'Size',
  'animation.label': 'Enable animation',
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
