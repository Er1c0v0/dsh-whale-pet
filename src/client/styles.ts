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
.dwp-image{display:block;width:100%;height:100%;object-fit:contain;user-select:none;-webkit-user-drag:none;filter:drop-shadow(0 7px 9px rgba(22,55,82,.18));pointer-events:none;transition:transform .2s cubic-bezier(.2,.8,.3,1);transform-origin:50% 72%}
.dwp-shell[data-idle-interacting="true"] .dwp-petArt .dwp-image{transform:translateY(-3%) scale(1.035) rotate(-1deg)}
.dwp-launcher{background:color-mix(in srgb,var(--color-surface,#fff) 84%,transparent);box-shadow:0 7px 24px rgba(16,52,76,.22);border:1px solid color-mix(in srgb,var(--color-border,#9bb7cb) 60%,transparent);cursor:pointer;border-radius:999px}
.dwp-launcherArt .dwp-image{width:92%;height:92%;filter:none}
.dwp-bubble{position:absolute;z-index:1;width:max-content;max-width:min(220px,calc(100vw - 32px));padding:8px 11px;border-radius:13px;background:color-mix(in srgb,var(--color-surface,#fff) 96%,transparent);border:1px solid color-mix(in srgb,var(--color-border,#a8bdcc) 70%,transparent);box-shadow:0 10px 30px rgba(10,37,57,.18);backdrop-filter:blur(12px);pointer-events:none;font-size:13px;line-height:1.35;font-weight:600;animation:dwp-bubble-in .18s ease-out}
.dwp-bubble>span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
.dwp-bubble[data-horizontal="left"]{left:18%}.dwp-bubble[data-horizontal="right"]{right:18%}.dwp-bubble[data-vertical="above"]{bottom:calc(88% - 2px)}.dwp-bubble[data-vertical="below"]{top:calc(84% - 2px)}
.dwp-bubble::after{content:"";position:absolute;width:8px;height:8px;background:inherit;border:inherit;transform:rotate(45deg)}.dwp-bubble[data-horizontal="left"]::after{left:22px}.dwp-bubble[data-horizontal="right"]::after{right:22px}.dwp-bubble[data-vertical="above"]::after{bottom:-5px;border-left:0;border-top:0}.dwp-bubble[data-vertical="below"]::after{top:-5px;border-right:0;border-bottom:0}
.dwp-panel{position:absolute;width:min(248px,calc(100vw - 24px));padding:14px;border-radius:16px;background:color-mix(in srgb,var(--color-surface,#fff) 94%,transparent);border:1px solid color-mix(in srgb,var(--color-border,#a8bdcc) 72%,transparent);box-shadow:0 18px 54px rgba(10,37,57,.24);backdrop-filter:blur(16px);pointer-events:auto;font-size:13px;line-height:1.4}
.dwp-panel[data-horizontal="left"]{left:0}.dwp-panel[data-horizontal="right"]{right:0}.dwp-panel[data-vertical="above"]{bottom:calc(100% + 8px)}.dwp-panel[data-vertical="below"]{top:calc(100% + 8px)}
.dwp-panelHeader{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}.dwp-title{font-size:14px;font-weight:700}.dwp-state{display:inline-flex;align-items:center;gap:6px;font-weight:650;color:var(--color-accent,#216fb3)}
.dwp-state::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 0 4px color-mix(in srgb,currentColor 15%,transparent)}
.dwp-meta{display:grid;grid-template-columns:max-content 1fr;gap:6px 10px;margin:10px 0 12px}.dwp-meta dt{opacity:.65}.dwp-meta dd{margin:0;overflow-wrap:anywhere}
.dwp-control{border:1px solid color-mix(in srgb,var(--color-border,#a8bdcc) 72%,transparent);background:color-mix(in srgb,var(--color-surface,#fff) 82%,transparent);color:inherit;border-radius:9px;min-height:30px;padding:5px 8px;cursor:pointer;font:inherit}
.dwp-actions{display:flex;gap:6px;margin-top:12px}.dwp-actions .dwp-control{flex:1}.dwp-close{width:28px;min-height:28px;padding:0;border-radius:999px}.dwp-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@keyframes dwp-bubble-in{from{opacity:0;transform:translateY(3px) scale(.98)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.dwp-shell,.dwp-pet,.dwp-launcher,.dwp-art,.dwp-image{transition:none!important}.dwp-bubble{animation:none!important}.dwp-shell[data-idle-interacting="true"] .dwp-petArt .dwp-image{transform:none}}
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
