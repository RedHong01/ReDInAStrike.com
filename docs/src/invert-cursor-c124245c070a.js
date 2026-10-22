var J=Object.defineProperty;var n=(m,i)=>J(m,"name",{value:i,configurable:!0});(()=>{const m="red-invert-cursor-style",i="red-invert-cursor",u="has-red-invert-cursor",E="is-preview-label",b="is-paragraph-target",M="Click again to view",x="(any-hover: hover) and (any-pointer: fine)",h="cubic-bezier(0.22, 1, 0.36, 1)",y="red-cursor-type-masked",j="p, h1, h2, h3, h4, h5, h6, figcaption, li, dt, dd, blockquote, label";let a=null,s=null,o=null,$=0,T=0,R=0,g=!1,p=!1,v=0,N=!1,f=new Set,d=0,L=0;function X(){if(document.getElementById(m))return;const e=document.createElement("style");e.id=m,e.textContent=`
      .${i} {
        position: fixed;
        left: 0;
        top: 0;
        z-index: 2147483647;
        display: none;
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent;
        opacity: 0;
        pointer-events: none;
        mix-blend-mode: difference;
        transform: translate3d(-100px, -100px, 0);
        will-change: transform, opacity;
        cursor: none !important;
      }

      .${i}.is-visible {
        opacity: 1;
      }

      /* Paragraphs use the line-aware caret from main.js as their sole
         pointer surface. Keep this chip hidden while the pointer is over
         selectable copy so the square and vertical states never overlap. */
      .${i}.${b} {
        opacity: 0 !important;
      }

      /* During the paragraph caret's reverse squeeze, keep the square cursor
         hidden until that owner has completed its return. This prevents a
         one-frame A/B overlap when the pointer leaves selectable copy. */
      html[data-paragraph-caret-transition="true"] .${i} {
        opacity: 0 !important;
      }

      .${i}__chip {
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

      .${i}.${E} .${i}__chip {
        height: 22px;
        padding: 0 12px;
      }

      .${i}__label {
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

      .${i}.${E} .${i}__label {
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
        .${i}__chip,
        .${i}__label {
          transition-duration: 1ms !important;
          transition-delay: 0ms !important;
        }
      }

      @media ${x} {
        html.${u},
        html.${u} *,
        html.${u} *::before,
        html.${u} *::after {
          cursor: none !important;
        }

        .${i} {
          display: block;
        }
      }
    `,document.head.appendChild(e)}n(X,"ensureStyle");function _(e){document.documentElement.classList.toggle(u,e)}n(_,"setNativeCursorHidden");function S(e){let t=e;for(;t&&t!==document.documentElement;){if(t.nodeType===1){const r=t.nodeName;if(r==="IFRAME"||r==="EMBED"||r==="OBJECT")return!0}t=t.parentNode,t&&t.nodeType===11&&(t=t.host)}return!1}n(S,"isForeignSurface");function z(e){if(!e||typeof e.closest!="function")return!1;const t=e.closest('img:not([data-lightbox-disabled="true"])');if(t?.closest(".detail-page, .project-detail-drawer")&&!t.closest('a[href], button, [role="button"], .project-lightbox'))return"Click to view detail";const r=e.closest(".project-card.is-project-preview");return!r||r.classList.contains("project-preview-exit-ghost")||r.classList.contains("project-preview-expand-ghost")||r.hasAttribute("data-project-detail-open")?!1:M}n(z,"isPreviewLabelTarget");function q(e){if(!e||typeof e.closest!="function")return!1;const t=e.closest("p");return!t||window.getComputedStyle(t).userSelect==="none"?!1:!t.closest(".project-preview-copy, .project-meta, [aria-hidden='true']")}n(q,"isParagraphCaretTarget");function U(){if(!o)return 14;const e=o.style.maxWidth,t=o.style.opacity;o.style.maxWidth="none",o.style.opacity="0";const r=Math.ceil(o.scrollWidth);return o.style.maxWidth=e,o.style.opacity=t,Math.max(14,r+24)}n(U,"measureLabelWidth");function A(){d&&cancelAnimationFrame(d),d=0,L=0;for(const e of f){e.classList.remove(y);for(const t of["x","y","w","h"])e.style.removeProperty(`--red-cursor-hole-${t}`)}f=new Set}n(A,"clearTypeMask");function O(){if(!p||!g||!s){A();return}const e=s.getBoundingClientRect();if(!(e.width>0&&e.height>0))return;const t=new Set;for(const r of[.02,.25,.5,.75,.98])for(const c of[.08,.5,.92]){const P=document.elementFromPoint(e.left+e.width*r,e.top+e.height*c)?.closest?.(j);P&&!a?.contains(P)&&t.add(P)}for(const r of f)if(!t.has(r)){r.classList.remove(y);for(const c of["x","y","w","h"])r.style.removeProperty(`--red-cursor-hole-${c}`)}for(const r of t){const c=r.getBoundingClientRect();r.style.setProperty("--red-cursor-hole-x",`${(e.left-c.left).toFixed(2)}px`),r.style.setProperty("--red-cursor-hole-y",`${(e.top-c.top).toFixed(2)}px`),r.style.setProperty("--red-cursor-hole-w",`${e.width.toFixed(2)}px`),r.style.setProperty("--red-cursor-hole-h",`${e.height.toFixed(2)}px`),r.classList.add(y)}f=t}n(O,"syncTypeMask");function W(){if(L=performance.now()+420+80,d)return;const e=n(()=>{d=0,O(),p&&performance.now()<L&&(d=requestAnimationFrame(e))},"step");d=requestAnimationFrame(e)}n(W,"trackTypeMask");function D(e){if(!(!a||!s||!o)){if(p===e){e&&v>0&&(s.style.width=`${v}px`);return}p=e,a.classList.toggle(E,!!e),e?(o.textContent=e,v=U(),s.style.width=`${v}px`,W()):(s.style.width="14px",A())}}n(D,"setLabelActive");function Y(){$=0,a&&(a.style.transform=`translate3d(${Math.round(T)}px, ${Math.round(R)}px, 0)`,a.classList.toggle("is-visible",g),p?O():f.size&&A())}n(Y,"render");function w(){$||($=requestAnimationFrame(Y))}n(w,"scheduleRender");function l(){g=!1,a?.classList.remove(b),D(!1),w()}n(l,"hideCursor");function F(e,t,r){T=e,R=t,g=!0;const c=q(r);a?.classList.toggle(b,c),D(c?!1:z(r)),w()}n(F,"showCursorAt");function Z(e){if(e.pointerType==="touch"||e.isPrimary===!1){l();return}if(S(e.target)){l();return}F(e.clientX,e.clientY,e.target)}n(Z,"handlePointerMove");function B(e){if(!(e.pointerType==="touch"||e.isPrimary===!1)){if(S(e.target)){l();return}_(!0),F(e.clientX,e.clientY,e.target)}}n(B,"handlePointerDown");function K(e){const t=e.relatedTarget;(!t||S(t))&&l()}n(K,"handlePointerOut");function V(e){(e.target===document.documentElement||e.target===document.body)&&l()}n(V,"handleDocumentLeave");function H(){document.hidden&&l()}n(H,"handleVisibilityChange");function C(){N||!window.matchMedia?.(x).matches||(N=!0,X(),_(!0),a=document.createElement("div"),a.className=i,a.setAttribute("aria-hidden","true"),s=document.createElement("div"),s.className=`${i}__chip`,o=document.createElement("span"),o.className=`${i}__label`,o.textContent=M,s.appendChild(o),a.appendChild(s),document.body.appendChild(a),window.addEventListener("pointermove",Z,{passive:!0}),window.addEventListener("pointerdown",B,{passive:!0}),window.addEventListener("pointerup",B,{passive:!0}),window.addEventListener("pointerout",K,{passive:!0}),window.addEventListener("blur",l,{passive:!0}),window.addEventListener("resize",w,{passive:!0}),window.addEventListener("scroll",()=>{p&&w()},{passive:!0,capture:!0}),document.addEventListener("mouseleave",V,{passive:!0}),document.documentElement.addEventListener("mouseleave",l,{passive:!0}),document.addEventListener("visibilitychange",H,{passive:!0}))}n(C,"start");function G(){_(!1),l()}n(G,"stopNativeOverride");const k=window.matchMedia?.(x),I=n(e=>{e.matches?C():G()},"handlePointerCapabilityChange");k?.addEventListener?.("change",I),k?.addEventListener||k?.addListener?.(I),document.readyState==="loading"?document.addEventListener("DOMContentLoaded",C,{once:!0}):C()})();
