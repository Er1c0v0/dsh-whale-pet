# dsh-whale-pet

[简体中文](./README.zh-CN.md)

An unofficial whale-girl desktop pet for the [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) Web UI.

![Working animation](https://raw.githubusercontent.com/Er1c0v0/dsh-whale-pet/main/docs/working-preview.gif)

The pet lives in Harness's additive `shell.overlay` slot, follows the currently selected session, and never patches Harness source files or scrapes UI text. All runtime artwork is packed into the plugin's `client.js`, so the Web server does not need an extra static-asset route.

> [!IMPORTANT]
> This is an independent community project. It is not created, sponsored, endorsed, or supported by DeepSeek.

## Compatibility

| Plugin | DeepSeek Harness | Surface |
|---|---|---|
| `0.1.x` | `0.1.0-rc.6` | Official Web UI |

Harness is currently a developer preview. Versions outside this table are unsupported until they pass this project's integration tests.

## Features

- Five deterministic states: idle, working, needs input, ready, and blocked.
- Working animation with a six-step ping-pong sequence; reduced-motion mode freezes the first frame.
- Clickable status panel showing pending-interaction type, current tool, and elapsed work time.
- Dragging, keyboard movement, four sizes, animation toggle, reset, and a recoverable 32px collapsed launcher.
- English and Simplified Chinese UI copy.
- Browser-local preferences only; no analytics, remote calls, or cross-browser synchronization.

## Install

The package uses Harness's current profile-bundle format. It does **not** use the removed `.dsh-plugin` format.

```bash
dsh plugin --profile web add dsh-whale-pet@0.1.0
dsh --profile web --dump-config
dsh --profile web
```

`--dump-config` should contain one `dsh-whale-pet` row. In the Web UI, the pet appears at the bottom-right after the client bundle loads.

### Install a local build

```bash
pnpm install --frozen-lockfile
pnpm check
npm pack
dsh plugin --profile web add ./dsh-whale-pet-0.1.0.tgz
```

### Uninstall

```bash
dsh plugin --profile web remove dsh-whale-pet
dsh --profile web --dump-config
```

The plugin stores preferences under `localStorage["dsh-whale-pet/preferences/v1"]`. Removing the package leaves that browser-local value in place so a later reinstall can restore the layout; clear that key manually if you also want to remove preferences.

## State mapping

| Priority | Current Harness session | Pet state |
|---|---|---|
| 1 | No current/open session | Idle |
| 2 | Approval, plan review, or question pending | Needs input |
| 3 | Running | Working |
| 4 | Settled with an explicit agent, prompt, or open error | Blocked |
| 5 | Same session transitions from running to successful stop | Ready for 1600ms |
| 6 | Other settled state | Idle |

Switching sessions resets edge detection, so opening an already completed session does not create a false ready notification.

## Development

Requirements: Node 22.19+ or 24+, pnpm 11.19.0, and DeepSeek Harness 0.1.0-rc.6 for integration testing.

```bash
pnpm install --frozen-lockfile
pnpm assets:build
pnpm check
pnpm test:visual
npm pack
node scripts/smoke-harness.mjs --package ./dsh-whale-pet-*.tgz
```

The source PNGs under `character/` are immutable inputs. `pnpm assets:build` verifies their SHA-256 values, removes only edge-connected background pixels, aligns the working frames, and produces ignored WebP build inputs plus tracked documentation previews.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the complete verification flow.

## Licenses

- Source code: [MIT](./LICENSE)
- Original and processed artwork: [CC BY 4.0](./LICENSES/CC-BY-4.0.txt)
- Artwork creator, hashes, and modification record: [ASSET_ATTRIBUTION.md](./ASSET_ATTRIBUTION.md)
