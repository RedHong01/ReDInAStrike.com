var ne=Object.defineProperty;var n=(y,o)=>ne(y,"name",{value:o,configurable:!0});(()=>{const y="red-invert-cursor-style",o="red-invert-cursor",p="has-red-invert-cursor",x="is-preview-label",_="is-paragraph-target",D="Click again to view",S="(any-hover: hover) and (any-pointer: fine)",h="cubic-bezier(0.22, 1, 0.36, 1)",g="red-cursor-type-masked",U="p, h1, h2, h3, h4, h5, h6, figcaption, li, dt, dd, blockquote, label";let i=null,s=null,a=null,A=0,w=0,E=0,u=!1,m=!1,b=0,I=!1,f=new Set,d=0,C=0,P=0;const B=typeof HTMLElement<"u"&&"showPopover"in HTMLElement.prototype,v="red-cursor-no-top-layer";function Y(){if(document.getElementById(y))return;const e=document.createElement("style");e.id=y,e.textContent=`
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
          width 420ms ${h},
          height 420ms ${h},
          padding 420ms ${h};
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
          max-width 420ms ${h},
          transform 420ms ${h};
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
      .${g} {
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
        html.${p},
        html.${p} *,
        html.${p} *::before,
        html.${p} *::after {
          cursor: none !important;
        }

        .${o} {
          display: block;
        }

        /* No top layer for the drawn cursor: show the native one over
           modal dialogs and fullscreen elements rather than nothing. */
        html.${v} dialog:modal,
        html.${v} dialog:modal *,
        html.${v} :fullscreen,
        html.${v} :fullscreen * {
          cursor: auto !important;
        }
      }
    `,document.head.appendChild(e)}n(Y,"ensureStyle");function k(e){document.documentElement.classList.toggle(p,e)}n(k,"setNativeCursorHidden");function L(e){let t=e;for(;t&&t!==document.documentElement;){if(t.nodeType===1){const r=t.nodeName;if(r==="IFRAME"||r==="EMBED"||r==="OBJECT")return!0}t=t.parentNode,t&&t.nodeType===11&&(t=t.host)}return!1}n(L,"isForeignSurface");function W(e){if(!e||typeof e.closest!="function")return!1;const t=e.closest('img:not([data-lightbox-disabled="true"])');if(t?.closest(".detail-page, .project-detail-drawer")&&!t.closest('a[href], button, [role="button"], .project-lightbox'))return"Click to view detail";const r=e.closest(".project-card.is-project-preview");return!r||r.classList.contains("project-preview-exit-ghost")||r.classList.contains("project-preview-expand-ghost")||r.hasAttribute("data-project-detail-open")?!1:D}n(W,"isPreviewLabelTarget");function Z(e){if(!e||typeof e.closest!="function")return!1;const t=e.closest("p");return!t||window.getComputedStyle(t).userSelect==="none"?!1:!t.closest(".project-preview-copy, .project-meta, [aria-hidden='true']")}n(Z,"isParagraphCaretTarget");function H(){if(!a)return 14;const e=a.style.maxWidth,t=a.style.opacity;a.style.maxWidth="none",a.style.opacity="0";const r=Math.ceil(a.scrollWidth);return a.style.maxWidth=e,a.style.opacity=t,Math.max(14,r+24)}n(H,"measureLabelWidth");function M(){d&&cancelAnimationFrame(d),d=0,C=0;for(const e of f){e.classList.remove(g);for(const t of["x","y","w","h"])e.style.removeProperty(`--red-cursor-hole-${t}`)}f=new Set}n(M,"clearTypeMask");function j(){if(!m||!u||!s){M();return}const e=s.getBoundingClientRect();if(!(e.width>0&&e.height>0))return;const t=new Set;for(const r of[.02,.25,.5,.75,.98])for(const c of[.08,.5,.92]){const F=document.elementFromPoint(e.left+e.width*r,e.top+e.height*c)?.closest?.(U);F&&!i?.contains(F)&&t.add(F)}for(const r of f)if(!t.has(r)){r.classList.remove(g);for(const c of["x","y","w","h"])r.style.removeProperty(`--red-cursor-hole-${c}`)}for(const r of t){const c=r.getBoundingClientRect();r.style.setProperty("--red-cursor-hole-x",`${(e.left-c.left).toFixed(2)}px`),r.style.setProperty("--red-cursor-hole-y",`${(e.top-c.top).toFixed(2)}px`),r.style.setProperty("--red-cursor-hole-w",`${e.width.toFixed(2)}px`),r.style.setProperty("--red-cursor-hole-h",`${e.height.toFixed(2)}px`),r.classList.add(g)}f=t}n(j,"syncTypeMask");function K(){if(C=performance.now()+420+80,d)return;const e=n(()=>{d=0,j(),m&&performance.now()<C&&(d=requestAnimationFrame(e))},"step");d=requestAnimationFrame(e)}n(K,"trackTypeMask");function X(e){if(!(!i||!s||!a)){if(m===e){e&&b>0&&(s.style.width=`${b}px`);return}m=e,i.classList.toggle(x,!!e),e?(a.textContent=e,b=H(),s.style.width=`${b}px`,K()):(s.style.width="14px",M())}}n(X,"setLabelActive");function V(){A=0,i&&(i.style.transform=`translate3d(${Math.round(w)}px, ${Math.round(E)}px, 0)`,i.classList.toggle("is-visible",u),m?j():f.size&&M())}n(V,"render");function T(){A||(A=requestAnimationFrame(V))}n(T,"scheduleRender");function l(){u=!1,i?.classList.remove(_),X(!1),T()}n(l,"hideCursor");function R(e,t,r){w=e,E=t,u=!0;const c=Z(r);i?.classList.toggle(_,c),X(c?!1:W(r)),T()}n(R,"showCursorAt");function G(){!u||P||(P=requestAnimationFrame(()=>{if(P=0,!u)return;const e=document.elementFromPoint(w,E);if(!e||L(e)){l();return}R(w,E,e)}))}n(G,"recheckUnderPointer");function $(){if(B){for(const e of[document.querySelector("[data-paragraph-hover-caret][popover]"),i])if(e?.isConnected)try{e.matches(":popover-open")&&e.hidePopover(),e.showPopover()}catch{}}}n($,"raiseCursor");function J(e){if(e.pointerType==="touch"||e.isPrimary===!1){l();return}if(L(e.target)){l();return}R(e.clientX,e.clientY,e.target)}n(J,"handlePointerMove");function q(e){if(!(e.pointerType==="touch"||e.isPrimary===!1)){if(L(e.target)){l();return}k(!0),R(e.clientX,e.clientY,e.target)}}n(q,"handlePointerDown");function Q(e){const t=e.relatedTarget;(!t||L(t))&&l()}n(Q,"handlePointerOut");function ee(e){(e.target===document.documentElement||e.target===document.body)&&l()}n(ee,"handleDocumentLeave");function te(){document.hidden&&l()}n(te,"handleVisibilityChange");function O(){I||!window.matchMedia?.(S).matches||(I=!0,Y(),k(!0),i=document.createElement("div"),i.className=o,i.setAttribute("aria-hidden","true"),s=document.createElement("div"),s.className=`${o}__chip`,a=document.createElement("span"),a.className=`${o}__label`,a.textContent=D,s.appendChild(a),i.appendChild(s),B?i.popover="manual":document.documentElement.classList.add(v),document.body.appendChild(i),$(),new MutationObserver(e=>{e.some(t=>t.target.nodeName==="DIALOG"&&t.target.open)&&$()}).observe(document.documentElement,{subtree:!0,attributes:!0,attributeFilter:["open"]}),document.addEventListener("fullscreenchange",$,{passive:!0}),document.addEventListener("webkitfullscreenchange",$,{passive:!0}),window.addEventListener("pointermove",J,{passive:!0}),window.addEventListener("pointerdown",q,{passive:!0}),window.addEventListener("pointerup",q,{passive:!0}),window.addEventListener("pointerout",Q,{passive:!0}),window.addEventListener("blur",l,{passive:!0}),window.addEventListener("resize",T,{passive:!0}),window.addEventListener("scroll",G,{passive:!0,capture:!0}),document.addEventListener("mouseleave",ee,{passive:!0}),document.documentElement.addEventListener("mouseleave",l,{passive:!0}),document.addEventListener("visibilitychange",te,{passive:!0}))}n(O,"start");function re(){k(!1),l()}n(re,"stopNativeOverride");const N=window.matchMedia?.(S),z=n(e=>{e.matches?O():re()},"handlePointerCapabilityChange");N?.addEventListener?.("change",z),N?.addEventListener||N?.addListener?.(z),document.readyState==="loading"?document.addEventListener("DOMContentLoaded",O,{once:!0}):O()})();
