var ie=Object.defineProperty;var n=(v,o)=>ie(v,"name",{value:o,configurable:!0});(()=>{const v="red-invert-cursor-style",o="red-invert-cursor",$="has-red-invert-cursor",x="is-preview-label",_="is-paragraph-target",D="Click again to view",S="(any-hover: hover) and (any-pointer: fine)",p="cubic-bezier(0.22, 1, 0.36, 1)",y="red-cursor-type-masked",W="p, h1, h2, h3, h4, h5, h6, figcaption, li, dt, dd, blockquote, label";let i=null,s=null,a=null,A=0,g=0,w=0,d=!1,h=!1,E=0,I=!1,m=new Set,u=0,C=0,P=0,j=0;const B=typeof HTMLElement<"u"&&"showPopover"in HTMLElement.prototype,f="red-cursor-no-top-layer";function Z(){if(document.getElementById(v))return;const e=document.createElement("style");e.id=v,e.textContent=`
      .${o} {
        position: fixed;
        inset: 0 auto auto 0;
        z-index: 2147483647;
        display: none;
        margin: 0;
        padding: 0;
        border: 0;
        overflow: visible;
        background: transparent;
        opacity: 0;
        pointer-events: none;
        mix-blend-mode: difference;
        transform: translate3d(-100px, -100px, 0);
        will-change: transform, opacity;
        cursor: none !important;
      }

      .${o}.is-visible {
        opacity: 1;
      }

      /* Paragraphs use the line-aware caret from main.js as their sole
         pointer surface. Keep this chip hidden while the pointer is over
         selectable copy so the square and vertical states never overlap. */
      .${o}.${_} {
        opacity: 0 !important;
      }

      /* During the paragraph caret's reverse squeeze, keep the square cursor
         hidden until that owner has completed its return. This prevents a
         one-frame A/B overlap when the pointer leaves selectable copy. */
      html[data-paragraph-caret-transition="true"] .${o} {
        opacity: 0 !important;
      }

      .${o}__chip {
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        width: 14px;
        height: 14px;
        padding: 0;
        overflow: hidden;
        background: #fff;
        color: #000;
        white-space: nowrap;
        image-rendering: pixelated;
        transform: translate(-50%, -50%);
        transform-origin: center center;
        transition:
          width 420ms ${p},
          height 420ms ${p},
          padding 420ms ${p};
      }

      .${o}.${x} .${o}__chip {
        height: 22px;
        padding: 0 12px;
      }

      .${o}__label {
        display: block;
        max-width: 0;
        opacity: 0;
        overflow: hidden;
        font-family: var(--type-subtitle-font, var(--mono, "Courier New", monospace));
        font-size: var(--project-caption-size, var(--type-subtitle-size, 13px));
        line-height: 1;
        letter-spacing: 0.01em;
        text-transform: none;
        transform: translate3d(-6px, 0, 0);
        transition:
          opacity 260ms ease,
          max-width 420ms ${p},
          transform 420ms ${p};
      }

      .${o}.${x} .${o}__label {
        max-width: 18rem;
        opacity: 1;
        transform: translate3d(0, 0, 0);
        transition-delay: 48ms, 0ms, 0ms;
      }

      /* A hole the size of the live chip: the copy inside it is hidden, the
         surface behind it (colour field or image) stays for the chip to
         invert. The edge cuts the type like an opaque plate would. */
      .${y} {
        -webkit-mask:
          linear-gradient(#000 0 0),
          linear-gradient(#000 0 0) var(--red-cursor-hole-x) var(--red-cursor-hole-y) /
            var(--red-cursor-hole-w) var(--red-cursor-hole-h) no-repeat;
        -webkit-mask-composite: xor;
        mask:
          linear-gradient(#000 0 0) exclude,
          linear-gradient(#000 0 0) var(--red-cursor-hole-x) var(--red-cursor-hole-y) /
            var(--red-cursor-hole-w) var(--red-cursor-hole-h) no-repeat;
      }

      @media (prefers-reduced-motion: reduce) {
        .${o}__chip,
        .${o}__label {
          transition-duration: 1ms !important;
          transition-delay: 0ms !important;
        }
      }

      @media ${S} {
        html.${$},
        html.${$} * {
          cursor: none !important;
        }

        .${o} {
          display: block;
        }

        /* No top layer for the drawn cursor: show the native one over
           modal dialogs and fullscreen elements rather than nothing. */
        html.${f} dialog:modal,
        html.${f} dialog:modal *,
        html.${f} :fullscreen,
        html.${f} :fullscreen * {
          cursor: auto !important;
        }
      }
    `,document.head.appendChild(e)}n(Z,"ensureStyle");function k(e){document.documentElement.classList.toggle($,e)}n(k,"setNativeCursorHidden");function b(e){let t=e;for(;t&&t!==document.documentElement;){if(t.nodeType===1){const r=t.nodeName;if(r==="IFRAME"||r==="EMBED"||r==="OBJECT")return!0}t=t.parentNode,t&&t.nodeType===11&&(t=t.host)}return!1}n(b,"isForeignSurface");function H(e){if(!e||typeof e.closest!="function")return!1;const t=e.closest('img:not([data-lightbox-disabled="true"])');if(t?.closest(".project-detail-drawer")&&!t.closest('a[href], button, [role="button"], .project-lightbox'))return"Click to view detail";const r=e.closest(".project-card.is-project-preview");return!r||r.classList.contains("project-preview-exit-ghost")||r.hasAttribute("data-project-bar-push")||r.hasAttribute("data-project-detail-open")&&!r.hasAttribute("data-project-preview-lead")?!1:D}n(H,"isPreviewLabelTarget");function K(e){if(!e||typeof e.closest!="function")return!1;const t=e.closest("p");return!t||window.getComputedStyle(t).userSelect==="none"?!1:!t.closest(".project-preview-copy, .project-meta, [aria-hidden='true']")}n(K,"isParagraphCaretTarget");function V(){if(!a)return 14;const e=a.style.maxWidth,t=a.style.opacity;a.style.maxWidth="none",a.style.opacity="0";const r=Math.ceil(a.scrollWidth);return a.style.maxWidth=e,a.style.opacity=t,Math.max(14,r+24)}n(V,"measureLabelWidth");function T(){u&&cancelAnimationFrame(u),u=0,C=0;for(const e of m){e.classList.remove(y);for(const t of["x","y","w","h"])e.style.removeProperty(`--red-cursor-hole-${t}`)}m=new Set}n(T,"clearTypeMask");function X(){if(!h||!d||!s){T();return}const e=s.getBoundingClientRect();if(!(e.width>0&&e.height>0))return;const t=new Set;for(const r of[.02,.25,.5,.75,.98])for(const c of[.08,.5,.92]){const F=document.elementFromPoint(e.left+e.width*r,e.top+e.height*c)?.closest?.(W);F&&!i?.contains(F)&&t.add(F)}for(const r of m)if(!t.has(r)){r.classList.remove(y);for(const c of["x","y","w","h"])r.style.removeProperty(`--red-cursor-hole-${c}`)}for(const r of t){const c=r.getBoundingClientRect();r.style.setProperty("--red-cursor-hole-x",`${(e.left-c.left).toFixed(2)}px`),r.style.setProperty("--red-cursor-hole-y",`${(e.top-c.top).toFixed(2)}px`),r.style.setProperty("--red-cursor-hole-w",`${e.width.toFixed(2)}px`),r.style.setProperty("--red-cursor-hole-h",`${e.height.toFixed(2)}px`),r.classList.add(y)}m=t}n(X,"syncTypeMask");function G(){if(C=performance.now()+420+80,u)return;const e=n(()=>{u=0,X(),h&&performance.now()<C&&(u=requestAnimationFrame(e))},"step");u=requestAnimationFrame(e)}n(G,"trackTypeMask");function q(e){if(!(!i||!s||!a)){if(h===e){e&&E>0&&(s.style.width=`${E}px`);return}h=e,i.classList.toggle(x,!!e),e?(a.textContent=e,E=V(),s.style.width=`${E}px`,G()):(s.style.width="14px",T())}}n(q,"setLabelActive");function J(){A=0,i&&(i.style.transform=`translate3d(${Math.round(g)}px, ${Math.round(w)}px, 0)`,i.classList.toggle("is-visible",d),h?X():m.size&&T())}n(J,"render");function M(){A||(A=requestAnimationFrame(J))}n(M,"scheduleRender");function l(){d=!1,i?.classList.remove(_),q(!1),M()}n(l,"hideCursor");function R(e,t,r){g=e,w=t,d=!0;const c=K(r);i?.classList.toggle(_,c),q(c?!1:H(r)),M()}n(R,"showCursorAt");function Q(){d&&(window.clearTimeout(j),j=window.setTimeout(z,140),z())}n(Q,"recheckUnderPointer");function z(){!d||P||(P=requestAnimationFrame(()=>{if(P=0,!d)return;const e=document.elementFromPoint(g,w);if(!e||b(e)){l();return}R(g,w,e)}))}n(z,"lookUnderPointer");function L(){if(B){for(const e of[document.querySelector("[data-paragraph-hover-caret][popover]"),i])if(e?.isConnected)try{e.matches(":popover-open")&&e.hidePopover(),e.showPopover()}catch{}}}n(L,"raiseCursor");function ee(e){if(e.pointerType==="touch"||e.isPrimary===!1){l();return}if(b(e.target)){l();return}R(e.clientX,e.clientY,e.target)}n(ee,"handlePointerMove");function U(e){if(!(e.pointerType==="touch"||e.isPrimary===!1)){if(b(e.target)){l();return}k(!0),R(e.clientX,e.clientY,e.target)}}n(U,"handlePointerDown");function te(e){const t=e.relatedTarget;(!t||b(t))&&l()}n(te,"handlePointerOut");function re(e){(e.target===document.documentElement||e.target===document.body)&&l()}n(re,"handleDocumentLeave");function ne(){document.hidden&&l()}n(ne,"handleVisibilityChange");function O(){I||!window.matchMedia?.(S).matches||(I=!0,Z(),k(!0),i=document.createElement("div"),i.className=o,i.setAttribute("aria-hidden","true"),s=document.createElement("div"),s.className=`${o}__chip`,a=document.createElement("span"),a.className=`${o}__label`,a.textContent=D,s.appendChild(a),i.appendChild(s),B?i.popover="manual":document.documentElement.classList.add(f),document.body.appendChild(i),L(),new MutationObserver(e=>{e.some(t=>t.target.nodeName==="DIALOG"&&t.target.open)&&L()}).observe(document.documentElement,{subtree:!0,attributes:!0,attributeFilter:["open"]}),document.addEventListener("fullscreenchange",L,{passive:!0}),document.addEventListener("webkitfullscreenchange",L,{passive:!0}),window.addEventListener("pointermove",ee,{passive:!0}),window.addEventListener("pointerdown",U,{passive:!0}),window.addEventListener("pointerup",U,{passive:!0}),window.addEventListener("pointerout",te,{passive:!0}),window.addEventListener("blur",l,{passive:!0}),window.addEventListener("resize",M,{passive:!0}),window.addEventListener("scroll",Q,{passive:!0,capture:!0}),document.addEventListener("mouseleave",re,{passive:!0}),document.documentElement.addEventListener("mouseleave",l,{passive:!0}),document.addEventListener("visibilitychange",ne,{passive:!0}))}n(O,"start");function oe(){k(!1),l()}n(oe,"stopNativeOverride");const N=window.matchMedia?.(S),Y=n(e=>{e.matches?O():oe()},"handlePointerCapabilityChange");N?.addEventListener?.("change",Y),N?.addEventListener||N?.addListener?.(Y),document.readyState==="loading"?document.addEventListener("DOMContentLoaded",O,{once:!0}):O()})();
