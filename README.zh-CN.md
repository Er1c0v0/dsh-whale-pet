# dsh-whale-pet

[English](./README.md)

一个运行在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) Web UI 中的鲸鱼娘桌面宠物插件。

| 待机 | 悬停挥手 | 工作中 | 已完成 |
|:---:|:---:|:---:|:---:|
| ![待机动画](https://raw.githubusercontent.com/Er1c0v0/dsh-whale-pet/main/docs/idle-preview.gif) | ![悬停挥手](https://raw.githubusercontent.com/Er1c0v0/dsh-whale-pet/main/docs/hover-preview.gif) | ![工作动画](https://raw.githubusercontent.com/Er1c0v0/dsh-whale-pet/main/docs/working-preview.gif) | ![完成动画](https://raw.githubusercontent.com/Er1c0v0/dsh-whale-pet/main/docs/ready-preview.gif) |

## 主要功能

- 映射 Harness 的五种状态：待机、工作中、需要操作、任务完成和遇到问题。
- 待机时抱着 DeepSeek 鲸鱼标识启发的抱枕，40 秒后入睡，鼠标悬停或键盘聚焦时会惊醒并播放一次友好的三姿势挥手。
- 根据正在运行的工具名称和数量显示工作摘要；气泡会根据宠物和视口位置自动避让，不遮挡人物并保持在页面内。
- 支持拖拽、键盘移动、位置重置、折叠/恢复、减少动态效果、中英文界面。
- 仅使用官方 `shell.overlay` 插槽，不修改 Harness，也不抓取界面文字。

## 安装

当前源码适配 DeepSeek Harness 0.2.2-rc.5，需要 Node.js 24.9+。从成功的 CI 运行中下载并解压 `dsh-whale-pet-package`，或按下方开发命令构建安装包。在安装包所在目录执行以下命令即可安装到 Web UI。

```bash
dsh plugin --profile web add ./dsh-whale-pet-0.2.0.tgz
dsh --profile web --dump-config
dsh --profile web
```

桌面版请先完全退出应用，用桌面版提供的 CLI 执行 `dsh plugin --profile desktop add ./dsh-whale-pet-0.2.0.tgz`，然后重新打开应用。使用 Harness 0.1.0-rc.6 的用户可安装 `dsh-whale-pet@0.1.0`。

配置中应只出现一条 `dsh-whale-pet`；宠物会显示在 Web UI 右下角。

卸载：

```bash
dsh plugin --profile web remove dsh-whale-pet
dsh --profile web --dump-config
```

## 状态映射

| 优先级 | 会话条件 | 宠物状态 |
|---:|---|---|
| 1 | 会话已移除 | 遇到问题 |
| 2 | 等待审批、计划确认或回答 | 需要操作 |
| 3 | 正在运行 | 工作中 |
| 4 | 存在明确的打开、代理或发送错误 | 遇到问题 |
| 5 | 运行中的会话正常停止 | 完成 1600 毫秒 |
| 6 | 无会话、冷启动/加载中或已稳定 | 待机 |

## 开发与验证

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm test:visual
npm pack
node scripts/smoke-harness.mjs --package ./dsh-whale-pet-*.tgz
```

待机资源、帧顺序和交互时序统一以 `src/client/idle-animation.json` 为单一数据源。`pnpm assets:check` 会强制检查 700,000 字节的运行时 WebP 上限；当前资源占用 679,044 字节，继续增加美术资源前需先评估体积。

美术与验证规则见 [CONTRIBUTING.md](./CONTRIBUTING.md)。

## 隐私与许可证

插件只读取当前会话状态、运行中的工具名称和数量，不读取工具参数、提示词、模型推理或会话正文，也不发送分析请求。偏好仅保存在浏览器本地。

代码采用 [MIT](./LICENSE)，美术采用 [CC BY 4.0](./LICENSES/CC-BY-4.0.txt)；来源与哈希见 [ASSET_ATTRIBUTION.md](./ASSET_ATTRIBUTION.md)。
