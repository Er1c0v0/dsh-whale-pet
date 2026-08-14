# DeepSeek Harness Whale Pet System

Version: v0.1.0
Status: MVP Design Document
Target Platform: DeepSeek Harness Plugin
Project Type: Open Source Community Plugin

---

# 1. 项目概述

## 1.1 项目名称

DeepSeek Harness Whale Pet

简称：

- dsh-pet

---

## 1.2 项目定位

DeepSeek Harness Whale Pet 是一个基于 DeepSeek Harness Plugin 系统开发的桌面宠物插件。

它通过一个可爱的鲸鱼娘 AI Companion，将 Agent 当前运行状态可视化。

核心理念：

> 不增加额外交互负担，通过低注意力成本的视觉反馈，让用户随时知道 AI Agent 正在做什么。

类似 Codex Pet：

- Agent 工作 → 宠物工作
- Agent 等待输入 → 宠物提醒用户
- Agent 完成任务 → 宠物庆祝
- Agent 阻塞 → 宠物提示异常

---

# 2. 产品目标

## 2.1 核心目标

实现一个：

- 低资源占用
- 非侵入式
- 可扩展
- 角色素材驱动

的 Agent 状态可视化系统。

---

## 2.2 非目标

v0.1 不实现：

- 宠物养成
- 等级系统
- 好感度
- 任务奖励
- 商城
- 多角色系统
- AI 对话
- 复杂 Live2D

---

# 3. 用户体验设计

## 3.1 使用场景

用户启动 DeepSeek Harness：

默认显示 Whale Pet。

用户提交任务：

```
"帮我重构这个项目"
```

Agent 开始执行。

用户无需查看日志：

通过宠物状态即可判断：

- 是否正在执行
- 是否需要操作
- 是否完成
- 是否出现问题

---

# 4. 角色设计规范

## 4.1 角色名称

Whale Girl Companion

---

## 4.2 角色定位

一个生活在 AI Coding Agent 中的 Q 版鲸鱼少女助手。角色以温和、亲近的默认表情为基础，并通过现有素材呈现专注、疑问、庆祝和受阻等状态。

现有表情与状态语义：

- 默认：睁眼微笑，安静友好
- 工作：注视笔记本电脑，专注操作
- 需要输入：张口疑问，双手向上摊开
- 完成：闭眼大笑，双拳举起庆祝
- 阻塞：眉眼低垂、嘴角下压，表现失落和无奈

---

## 4.3 固定视觉元素

所有状态必须保持：

- 深蓝至亮青蓝渐变的中长发、厚刘海和头顶呆毛
- 佩戴在角色左侧头发上的蓝白鲸鱼发卡
- 蓝色渐变大眼睛
- 白色连帽外套，带深蓝袖口、下摆和亮青蓝装饰
- 深蓝水手风连衣裙、亮青蓝领带和蓝色短靴
- 从身后伸出的深蓝鲸尾，尾腹带浅蓝高光
- 大头短身的 Q 版比例

禁止：

- 改变发型
- 改变服装
- 改变尾巴结构
- 改变颜色体系

## 4.4 素材基准

角色总设定以 [`character/reference.png`](character/reference.png) 为准。该图包含正面、四分之三侧面、侧面、背面、四组表情和一个迷你比例示意，只用于设计校准，不作为运行态图片。

当前运行态素材规格：

- `idle.png`、`working_0.png`、`working_1.png`、`working_2.png`、`working_3.png`、`need_input.png`、`ready.png`、`blocked.png` 均为 1254×1254 PNG
- 所有图片当前均为 RGB 不透明图片，带浅灰白背景，不得按透明底素材处理
- `reference.png` 为 1402×1122 PNG，同样为 RGB 不透明图片
- 运行时应保持图片完整比例，禁止非等比拉伸；如需透明底或统一锚点，应在导出资源阶段另行处理，不能把该能力视为现有素材已具备

---

# 5. 状态系统设计

## 5.1 状态枚举

```typescript
enum PetState {
  IDLE,
  WORKING,
  NEEDS_INPUT,
  READY,
  BLOCKED
}
```

---

# 6. 状态详细设计

---

# 6.1 IDLE

## 含义

Agent 当前没有执行任务。

---

## 视觉表现

素材：

```
character/idle.png
```

画面内容：

- 角色面向画面，双腿向左前方伸出坐下
- 双手自然放在腿上，睁眼微笑
- 鲸尾从身体右后方弯出，尾鳍朝上
- 图片本身是单张静态图，不包含眨眼帧或尾巴摆动帧

---

## 动画参数

使用整张图片做低幅度循环浮动；不得宣称现有素材具备逐帧眨眼或尾巴动画。

循环：2~4 秒

效果：

```text
translateY:
0px -> -3px -> 0px
```

---

# 6.2 WORKING

## 含义

Agent 正在执行任务。

包括：

- 推理
- 工具调用
- 文件操作
- 代码修改

---

## 视觉表现

素材：

```
character/working_0.png
character/working_1.png
character/working_2.png
character/working_3.png
```

画面内容：

- 角色屈膝坐在打开的深蓝色笔记本电脑后方
- 四张图片均睁眼微笑并看向电脑区域
- `working_0.png`：画面左侧手抬起握拳，另一只手靠近键盘
- `working_1.png`：画面左侧手指向或按向电脑，另一只手靠近键盘
- `working_2.png`：双手更接近键盘，呈连续操作状态
- `working_3.png`：双手落在键盘区域，呈输入状态
- 鲸尾在身体右后方保持上扬；现有四帧不构成独立的尾巴摆动动画

---

## 动画方式

四帧循环，文件编号以现有文件名为准：

```
working_0 -> working_1 -> working_2 -> working_3
    ^                                      |
    +--------------------------------------+
```

建议速度：250~400ms/frame。由于四张源图的人物和电脑位置并非严格逐像素对齐，正式实现前应统一裁切框与锚点；未对齐时不要高速切帧，以免画面抖动。

---

## Tool 状态扩展

不生成独立动画。

通过 Badge 实现：

例如：

```
[>_]
terminal

[📄]
file

[🔧]
tool
```

---

# 6.3 NEEDS_INPUT

## 含义

Agent 暂停，需要用户操作。

例如：

- 权限确认
- 用户回答问题
- 批准操作

---

## 视觉表现

素材：

```
character/need_input.png
```

画面内容：

- 角色正面站立
- 双臂向两侧上方摊开，手掌朝上
- 睁眼、张口，表现疑问或等待说明
- 头顶已经绘制一个蓝色问号

---

## UI Overlay

图片已包含问号，前端不得重复叠加 `?`。具体请求类型（如“需要确认权限”“请回答问题”）由图片外的状态文案或 Badge 显示；素材本身不包含 `!`、`approval` 或具体文字。

---

# 6.4 READY

## 含义

任务完成。

---

## 视觉表现

素材：

```
character/ready.png
```

画面内容：

- 角色处于腾空庆祝姿势，双腿向后弯曲
- 双拳向斜上方举起
- 闭眼大笑，脸颊带红晕
- 鲸尾向身体右侧扬起
- 图片是单张静态的跳跃定格，不包含连续跳跃帧

---

## 动画

通过 CSS 位移与缩放让静态定格图单次入场：

```
idle

 ↓

ready.png entrance

 ↓

idle/ready waiting
```

持续：

1~2 秒。

---

# 6.5 BLOCKED

## 含义

Agent 无法继续。

例如：

- Tool error
- Permission error
- Network error

---

## 视觉表现

素材：

```
character/blocked.png
```

画面内容：

- 角色正面坐地，双腿向前伸出，双手落在腿间
- 眉眼低垂、嘴角下压，表现失落、无奈和无法继续
- 鲸尾沿身体右后方贴地伸出
- 头顶已经绘制三个深蓝色圆点组成的省略号

---

## 状态 Overlay

图片已包含省略号，前端不得重复绘制。具体阻塞原因由图片外的状态文案显示，例如：

```
Tool Error
```

或：

```
Network Error
```

---

# 7. 状态转换逻辑

状态机：

```
              task start

IDLE -----------------> WORKING


WORKING -------------> NEEDS_INPUT


WORKING -------------> READY


WORKING -------------> BLOCKED


NEEDS_INPUT ---------> WORKING


READY ---------------> IDLE


BLOCKED -------------> IDLE
```

---

# 8. 技术架构

## 8.1 总体结构

```
DeepSeek Harness

        |
        |
   Event Listener

        |
        |

Pet State Manager

        |
        |

Animation Controller

        |
        |

Whale Pet UI
```

---

# 9. 模块设计

## 9.1 Event Adapter

负责监听 Harness 状态。

输入：

```typescript
Harness Event
```

输出：

```typescript
PetState
```

---

示例：

```typescript
{
 status:"working"
}
```

转换：

```typescript
PetState.WORKING
```

---

# 9.2 State Manager

职责：

- 保存当前状态
- 管理状态切换
- 防止动画冲突

---

接口：

```typescript
setState(
 state:PetState
)
```

---

# 9.3 Animation Manager

职责：

根据状态播放动画。

接口：

```typescript
play(state)
```

---

示例：

```typescript
play("working")
```

加载：

```
character/working_0.png
character/working_1.png
character/working_2.png
character/working_3.png
```

---

# 9.4 Pet Renderer

负责：

- 图片显示
- CSS Animation
- Overlay
- 状态文案或 Badge

渲染约束：

- 现有图片带不透明浅灰白背景，默认按完整方形画布显示
- 状态图统一以角色底部中心为锚点，WORKING 四帧还需在资源预处理阶段做视觉对齐
- `need_input.png` 的问号和 `blocked.png` 的省略号属于图片内容，Overlay 不得重复绘制
- 状态原因、工具类型等动态信息放在图片边界之外，避免遮挡角色和素材内置符号

---

# 10. 文件结构

当前仓库及约定的资源结构：

```
dsh-pet/
├── character/
│   ├── reference.png
│   ├── idle.png
│   ├── working_0.png
│   ├── working_1.png
│   ├── working_2.png
│   ├── working_3.png
│   ├── need_input.png
│   ├── ready.png
│   └── blocked.png
└── PRD.md
```

后续新增代码目录不得改变上述源素材文件名。若构建流程生成透明底、裁切或对齐后的派生资源，应输出到独立的构建目录，并保留 `character/` 作为原始素材基准。

---

# 11. UI 设计

## 11.1 默认位置

右下角：

```
----------------

              🐋


----------------
```

---

## 11.2 尺寸

默认：

128×128 px

支持：

96px
160px
256px

---

## 11.3 交互

支持：

- 拖动位置
- 点击查看状态
- 隐藏
- 显示

---

# 12. 用户命令

支持：

```
/pet
```

打开宠物。

---

```
/pet off
```

关闭宠物。

---

```
/pet reset
```

恢复默认位置。

---

# 13. 配置文件

示例：

```json
{
  "enabled": true,
  "size":128,
  "position":"bottom-right",
  "animation":true
}
```

---

# 14. MVP 开发计划

## Phase 1

基础 UI

完成：

- 图片加载
- 不透明背景适配
- WORKING 四帧裁切与锚点对齐
- 浮动窗口
- 拖动

---

## Phase 2

状态系统

完成：

- IDLE
- WORKING
- NEEDS_INPUT
- READY
- BLOCKED

---

## Phase 3

动画

完成：

- IDLE 整图低幅浮动
- WORKING 四帧循环
- READY 静态跳跃定格图的单次入场效果

---

## Phase 4

Harness 集成

完成：

- event listener
- state adapter
- plugin registration

---

## Phase 5

发布

完成：

- README
- Demo GIF
- npm package
- GitHub Release

---

# 15. 后续版本规划

## v0.2

增加：

- 更多工具状态
- 状态气泡
- 设置页面
- 多主题

---

## v0.3

增加：

- Live2D
- 更多动作
- 用户自定义皮肤

---

# 16. 开源规范

代码：

MIT License

素材：

单独声明授权。

目录：

```
LICENSE
LICENSE-ASSETS
```

README 明确：

This project is an unofficial community plugin for DeepSeek Harness.

---

# 17. 成功标准

v0.1 发布满足：

- 安装后无需修改 Harness 核心
- 宠物可以正确响应 Agent 状态
- 用户无需阅读日志即可理解状态
- CPU 占用极低
- 动画流畅
- GitHub README 有完整 Demo

---

# End
