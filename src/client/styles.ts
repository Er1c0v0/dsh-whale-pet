const STYLE_ID = 'dsh-whale-pet/styles'

const css = `
.dwp-root{position:absolute;inset:0;pointer-events:none;overflow:hidden;color:var(--color-text,#17324d);font-family:var(--font-sans,ui-sans-serif,system-ui,-apple-system,sans-serif);z-index:1}
.dwp-shell{position:absolute;pointer-events:auto;overflow:visible;transition:left .16s ease,top .16s ease,width .16s ease,height .16s ease;contain:layout style}
.dwp-shell[data-dragging="true"]{transition:none;z-index:2}
.dwp-pet,.dwp-launcher{width:100%;height:100%;padding:0;border:0;background:transparent;display:grid;place-items:center;cursor:grab;touch-action:none;border-radius:24px;outline:none;-webkit-tap-highlight-color:transparent}
.dwp-pet:active{cursor:grabbing}
.dwp-pet:focus-visible,.dwp-launcher:focus-visible,.dwp-control:focus-visible,.dwp-size:focus-visible{outline:3px solid var(--color-accent,#2f80ed);outline-offset:2px}
.dwp-image{display:block;width:100%;height:100%;object-fit:contain;user-select:none;-webkit-user-drag:none;filter:drop-shadow(0 7px 9px rgba(22,55,82,.18));pointer-events:none}
.dwp-shell[data-state="ready"] .dwp-image[data-animate="true"]{animation:dwp-ready 800ms cubic-bezier(.2,.8,.3,1) 2}
.dwp-launcher{background:color-mix(in srgb,var(--color-surface,#fff) 84%,transparent);box-shadow:0 7px 24px rgba(16,52,76,.22);border:1px solid color-mix(in srgb,var(--color-border,#9bb7cb) 60%,transparent);cursor:pointer;border-radius:999px}
.dwp-launcher .dwp-image{width:88%;height:88%;filter:none}
.dwp-panel{position:absolute;width:min(248px,calc(100vw - 24px));padding:14px;border-radius:16px;background:color-mix(in srgb,var(--color-surface,#fff) 94%,transparent);border:1px solid color-mix(in srgb,var(--color-border,#a8bdcc) 72%,transparent);box-shadow:0 18px 54px rgba(10,37,57,.24);backdrop-filter:blur(16px);pointer-events:auto;font-size:13px;line-height:1.4}
.dwp-panel[data-horizontal="left"]{left:0}.dwp-panel[data-horizontal="right"]{right:0}.dwp-panel[data-vertical="above"]{bottom:calc(100% + 8px)}.dwp-panel[data-vertical="below"]{top:calc(100% + 8px)}
.dwp-panelHeader{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}.dwp-title{font-size:14px;font-weight:700}.dwp-state{display:inline-flex;align-items:center;gap:6px;font-weight:650;color:var(--color-accent,#216fb3)}
.dwp-state::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor;box-shadow:0 0 0 4px color-mix(in srgb,currentColor 15%,transparent)}
.dwp-meta{display:grid;grid-template-columns:max-content 1fr;gap:6px 10px;margin:10px 0 12px}.dwp-meta dt{opacity:.65}.dwp-meta dd{margin:0;overflow-wrap:anywhere}
.dwp-section{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px}.dwp-sizeRow{display:flex;gap:4px}.dwp-size,.dwp-control{border:1px solid color-mix(in srgb,var(--color-border,#a8bdcc) 72%,transparent);background:color-mix(in srgb,var(--color-surface,#fff) 82%,transparent);color:inherit;border-radius:9px;min-height:30px;padding:5px 8px;cursor:pointer;font:inherit}
.dwp-size[aria-pressed="true"]{background:var(--color-accent,#2f80ed);border-color:var(--color-accent,#2f80ed);color:#fff}.dwp-toggle{width:38px;height:22px;border:0;border-radius:999px;background:color-mix(in srgb,var(--color-border,#a8bdcc) 86%,transparent);padding:2px;cursor:pointer}.dwp-toggle::after{content:"";display:block;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.28);transition:transform .18s ease}.dwp-toggle[aria-checked="true"]{background:var(--color-accent,#2f80ed)}.dwp-toggle[aria-checked="true"]::after{transform:translateX(16px)}
.dwp-actions{display:flex;gap:6px;margin-top:12px}.dwp-actions .dwp-control{flex:1}.dwp-close{width:28px;min-height:28px;padding:0;border-radius:999px}.dwp-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@keyframes dwp-ready{0%,100%{transform:translateY(0) rotate(0)}35%{transform:translateY(-8%) rotate(-2deg)}65%{transform:translateY(-3%) rotate(2deg)}}
@media(prefers-reduced-motion:reduce){.dwp-shell,.dwp-toggle::after{transition:none}.dwp-shell[data-state="ready"] .dwp-image{animation:none!important}}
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
