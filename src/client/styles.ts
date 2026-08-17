import idleAnimation from './idle-animation.json' with { type: 'json' }

const STYLE_ID = 'dsh-whale-pet/styles'

const css = `
.dwp-root{position:absolute;inset:0;pointer-events:none;overflow:hidden;color:var(--color-text,#17324d);font-family:var(--font-sans,ui-sans-serif,system-ui,-apple-system,sans-serif);z-index:1}
.dwp-shell{position:absolute;pointer-events:auto;overflow:visible;transition:left 240ms cubic-bezier(.22,1,.36,1),top 240ms cubic-bezier(.22,1,.36,1),width 240ms cubic-bezier(.22,1,.36,1),height 240ms cubic-bezier(.22,1,.36,1);contain:layout style}
.dwp-shell[data-dragging="true"]{transition:none;z-index:2}
.dwp-pet,.dwp-launcher{position:relative;width:100%;height:100%;padding:0;border:1px solid transparent;background:transparent;display:grid;place-items:center;cursor:grab;touch-action:none;border-radius:24px;outline:none;box-shadow:0 0 0 rgba(16,52,76,0);transition:background-color 240ms cubic-bezier(.22,1,.36,1),border-color 240ms cubic-bezier(.22,1,.36,1),box-shadow 240ms cubic-bezier(.22,1,.36,1),border-radius 240ms cubic-bezier(.22,1,.36,1);-webkit-tap-highlight-color:transparent}
.dwp-pet:active{cursor:grabbing}
.dwp-pet:focus-visible,.dwp-launcher:focus-visible,.dwp-control:focus-visible{outline:3px solid var(--color-accent,#2f80ed);outline-offset:2px}
.dwp-art{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;transform-origin:50% 72%;transition:opacity 160ms ease,transform 240ms cubic-bezier(.22,1,.36,1)}
.dwp-petArt{opacity:1;transform:scale(1)}.dwp-launcherArt{opacity:0;transform:scale(.78)}
.dwp-shell[data-collapsed="true"] .dwp-petArt{opacity:0;transform:scale(.78)}.dwp-shell[data-collapsed="true"] .dwp-launcherArt{opacity:1;transform:scale(1)}
.dwp-imageMotion{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;transform-origin:50% 72%}
.dwp-image{display:block;width:100%;height:100%;object-fit:contain;user-select:none;-webkit-user-drag:none;filter:drop-shadow(0 7px 9px rgba(22,55,82,.18));pointer-events:none;transition:transform .2s cubic-bezier(.2,.8,.3,1);transform-origin:50% 72%}
.dwp-shell:not([data-collapsed="true"])[data-state="idle"][data-idle-phase="awake"] .dwp-imageMotion{animation:dwp-idle-breathe 4.8s ease-in-out infinite}
.dwp-shell:not([data-collapsed="true"])[data-state="idle"][data-idle-phase="drowsy"] .dwp-imageMotion{animation:dwp-idle-drowsy ${idleAnimation.timing.drowsyDurationMs}ms ease-in both}
.dwp-shell:not([data-collapsed="true"])[data-state="idle"][data-idle-phase="sleeping"] .dwp-imageMotion{animation:dwp-idle-sleep 3.4s ease-in-out infinite}
.dwp-shell:not([data-collapsed="true"])[data-state="idle"][data-idle-phase="waking"] .dwp-imageMotion{animation:dwp-idle-startle ${idleAnimation.timing.wakeDurationMs}ms cubic-bezier(.16,1,.3,1) both}
.dwp-shell:not([data-collapsed="true"])[data-idle-interacting="true"] .dwp-petArt .dwp-image{transform:translateY(-3%) scale(1.035) rotate(-1deg)}
.dwp-launcher{background:color-mix(in srgb,var(--color-surface,#fff) 84%,transparent);box-shadow:0 7px 24px rgba(16,52,76,.22);border:1px solid color-mix(in srgb,var(--color-border,#9bb7cb) 60%,transparent);cursor:pointer;border-radius:999px}
.dwp-launcherArt .dwp-image{width:92%;height:92%;filter:none}
.dwp-sleepZzz{position:absolute;z-index:2;left:64%;top:7%;display:flex;align-items:flex-end;gap:1px;color:#2877d7;font-size:18px;font-weight:850;line-height:1;letter-spacing:-2px;text-shadow:0 2px 0 rgba(255,255,255,.94),0 4px 9px rgba(39,109,192,.24);pointer-events:none;transform:rotate(-8deg)}
.dwp-sleepZzz>span{display:block;animation:dwp-zzz-float 2.4s ease-in-out infinite}.dwp-sleepZzz>span:nth-child(2){font-size:14px;animation-delay:.22s}.dwp-sleepZzz>span:nth-child(3){font-size:11px;animation-delay:.44s}
.dwp-bubble{position:absolute;z-index:3;width:max-content;max-width:min(210px,calc(100vw - 28px));padding:9px 12px;border-radius:16px;background:linear-gradient(145deg,color-mix(in srgb,var(--color-surface,#fff) 97%,#e9f7ff 3%),color-mix(in srgb,var(--color-surface,#fff) 91%,#cfeaff 9%));border:1px solid color-mix(in srgb,var(--color-accent,#2f80ed) 24%,var(--color-border,#a8bdcc));box-shadow:0 10px 26px rgba(25,78,122,.18),inset 0 1px 0 rgba(255,255,255,.72);backdrop-filter:blur(14px) saturate(1.12);pointer-events:none;font-size:13px;line-height:1.4;font-weight:650;animation:dwp-bubble-in .2s cubic-bezier(.16,1,.3,1)}
.dwp-bubble[data-tone="activity"]{border-color:color-mix(in srgb,var(--color-accent,#2f80ed) 38%,var(--color-border,#a8bdcc));color:color-mix(in srgb,var(--color-text,#17324d) 88%,#176fc1)}
.dwp-bubble[data-tone="alert"]{background:linear-gradient(145deg,color-mix(in srgb,var(--color-surface,#fff) 94%,#fff3e6 6%),color-mix(in srgb,var(--color-surface,#fff) 88%,#ffe1c4 12%));border-color:color-mix(in srgb,#e68a2e 46%,var(--color-border,#a8bdcc))}
.dwp-bubble>span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
.dwp-bubble[data-horizontal="left"]{left:50%}.dwp-bubble[data-horizontal="right"]{right:38%}.dwp-bubble[data-vertical="above"]{bottom:76%}.dwp-bubble[data-vertical="below"]{top:76%}
.dwp-bubble::after{content:"";position:absolute;width:9px;height:9px;background:inherit;border:inherit;transform:rotate(45deg)}.dwp-bubble[data-horizontal="left"]::after{left:18px}.dwp-bubble[data-horizontal="right"]::after{right:18px}.dwp-bubble[data-vertical="above"]::after{bottom:-6px;border-left:0;border-top:0}.dwp-bubble[data-vertical="below"]::after{top:-6px;border-right:0;border-bottom:0}
.dwp-panel{position:absolute;width:min(248px,calc(100vw - 24px));padding:14px;border-radius:16px;background:color-mix(in srgb,var(--color-surface,#fff) 94%,transparent);border:1px solid color-mix(in srgb,var(--color-border,#a8bdcc) 72%,transparent);box-shadow:0 18px 54px rgba(10,37,57,.24);backdrop-filter:blur(16px);pointer-events:auto;font-size:13px;line-height:1.4}
.dwp-panel[data-horizontal="left"]{left:0}.dwp-panel[data-horizontal="right"]{right:0}.dwp-panel[data-vertical="above"]{bottom:calc(100% + 8px)}.dwp-panel[data-vertical="below"]{top:calc(100% + 8px)}
.dwp-panelHeader{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}.dwp-title{font-size:14px;font-weight:700}.dwp-state{display:inline-flex;align-items:center;gap:6px;font-weight:650;color:var(--color-accent,#216fb3)}
.dwp-state::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 0 4px color-mix(in srgb,currentColor 15%,transparent)}
.dwp-meta{display:grid;grid-template-columns:max-content 1fr;gap:6px 10px;margin:10px 0 12px}.dwp-meta dt{opacity:.65}.dwp-meta dd{margin:0;overflow-wrap:anywhere}
.dwp-control{border:1px solid color-mix(in srgb,var(--color-border,#a8bdcc) 72%,transparent);background:color-mix(in srgb,var(--color-surface,#fff) 82%,transparent);color:inherit;border-radius:9px;min-height:30px;padding:5px 8px;cursor:pointer;font:inherit}
.dwp-actions{display:flex;gap:6px;margin-top:12px}.dwp-actions .dwp-control{flex:1}.dwp-close{width:28px;min-height:28px;padding:0;border-radius:999px}.dwp-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@keyframes dwp-bubble-in{from{opacity:0;transform:translateY(3px) scale(.98)}to{opacity:1;transform:none}}
@keyframes dwp-idle-breathe{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-1.5%) scale(1.008)}}
@keyframes dwp-idle-drowsy{0%{transform:translateY(0) rotate(0)}100%{transform:translateY(1.5%) rotate(1deg)}}
@keyframes dwp-idle-sleep{0%,100%{transform:translateY(1%) scale(1)}50%{transform:translateY(1.8%) scale(1.012)}}
@keyframes dwp-idle-startle{0%{transform:translateY(2%) scale(.98)}45%{transform:translateY(-6%) scale(1.04) rotate(-1.5deg)}100%{transform:translateY(0) scale(1)}}
@keyframes dwp-zzz-float{0%,100%{opacity:.22;transform:translate(0,5px) scale(.82)}42%{opacity:1;transform:translate(3px,-4px) scale(1)}}
@media(prefers-reduced-motion:reduce){.dwp-shell,.dwp-pet,.dwp-launcher,.dwp-art,.dwp-image{transition:none!important}.dwp-bubble,.dwp-imageMotion,.dwp-sleepZzz>span{animation:none!important}.dwp-shell[data-idle-interacting="true"] .dwp-petArt .dwp-image{transform:none}}
`

export function adoptStyles(): () => void {
  const selector = `style[data-plugin-css="${STYLE_ID}"]`
  if (document.querySelector(selector) !== null) return () => {}
  const tag = document.createElement('style')
  tag.dataset.plugin = 'dsh-whale-pet'
  tag.dataset.pluginCss = STYLE_ID
  tag.textContent = css
  document.head.append(tag)
  return () => { tag.remove() }
}
