import"./shared-K6BBGCQE.js";import{e as N,g as q}from"./shared-J3X76UIW.js";import{a}from"./shared-AFROVTVC.js";var c=q(window.__RED_MOTION_CONFIG__||N),p=null,L=null,P=null,F=null,x=null,S=null,R=0,_=0,W=null,D=0,y=0,M=0,b=null,g=new WeakMap,C=new WeakMap,h=new Map,Y=["#app main p","#app main li","#app main figcaption","#app .resume-project-body","#app .resume-sidebar-body","#app .resume-education-program","#app .resume-project-head p","#app .resume-project-head time","#app .detail-heading p","#app .detail-heading span","#app .framer-derived-year","#app .framer-derived-category","#app .framer-case-year","#app .framer-case-category","#app .body-copy-en","#app .body-copy-zh"].join(","),G=[".nav-detail",".site-header",".dither-lab",".project-lightbox",".project-meta",".footer-gallery-meta","[data-typewriter-skip]"].join(","),ie=["#app .project-meta[data-typewriter-body]","#app .footer-gallery-meta[data-typewriter-body]"].join(","),oe=["active-color-snow-canvas","active-color-placeholder-canvas","dither-preview-canvas","dither-reveal-canvas","dither-resize-snow-canvas","dither-hover-return-snow-canvas","binary-pixel-handoff-canvas"];function w(){return new URLSearchParams(window.location.search).has("figma-state")||window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches}a(w,"prefersReducedMotion");function se(){if(document.querySelector("#typewriter-runtime-styles"))return;let e=document.createElement("style");e.id="typewriter-runtime-styles",e.textContent=`
    @keyframes typewriter-caret-blink {
      0%, 46% { opacity: 1; }
      47%, 100% { opacity: 0; }
    }

    .nav-detail[data-typewriter-nav="true"] {
      max-height: 24px !important;
      max-width: min(360px, calc(100vw - 32px)) !important;
      overflow: visible !important;
      visibility: hidden !important;
      opacity: 1 !important;
      clip-path: none !important;
      transform: none !important;
      transition: none !important;
      will-change: auto !important;
    }

    .nav-detail[data-typewriter-nav="true"].is-typewriter-visible {
      visibility: visible !important;
    }

    body[data-nav-density="full"] .nav-detail[data-typewriter-nav="true"] {
      max-width: min(260px, calc(100vw - var(--header-pad) * 2 - var(--logo-width) - 80px)) !important;
      max-height: 18px !important;
      margin-top: 1px;
      transform: none !important;
    }

    body[data-header-compact="true"] .nav-detail[data-typewriter-nav="true"] {
      max-width: min(260px, calc(100vw - 32px)) !important;
      max-height: 18px !important;
      margin-top: 0;
    }

    .nav-detail[data-typewriter-nav="true"].is-typewriter-editing::after,
    [data-typewriter-body="typing"]::after {
      content: "";
      display: inline-block;
      width: var(--tw-caret-width, 1px);
      height: 0.92em;
      margin-left: 0.08em;
      vertical-align: -0.08em;
      background: currentColor;
      animation: typewriter-caret-blink var(--tw-caret-blink, 520ms) steps(1, end) infinite;
      pointer-events: none;
    }

    .nav-item {
      --nav-typewriter-push-x: 0px;
      translate: var(--nav-typewriter-push-x) 0;
      will-change: transform, translate;
    }

    [data-typewriter-body] {
      position: relative;
    }

    [data-typewriter-body="observing"] {
      visibility: hidden;
    }

    [data-typewriter-body="typing"],
    [data-typewriter-body="done"] {
      visibility: visible;
    }

    @media (prefers-reduced-motion: reduce) {
      .nav-detail[data-typewriter-nav="true"].is-typewriter-editing::after,
      [data-typewriter-body="typing"]::after {
        animation: none;
        opacity: 0;
      }
    }
  `,document.head.append(e)}a(se,"ensureStyles");function X(){document.documentElement.style.setProperty("--tw-caret-blink",`${c.caretBlinkMs}ms`),document.documentElement.style.setProperty("--tw-caret-width",`${c.caretWidthPx}px`)}a(X,"applyMotionCssVariables");function ce(){let e=document.querySelector(".catalog")?.dataset.activeFilter;return e&&document.querySelector(`.nav-item[data-nav-category="${CSS.escape(e)}"]`)?e:null}a(ce,"getCatalogFilter");function Z(){return ce()||x||S}a(Z,"getEffectiveNavCategory");function z(e){let t=e.dataset.typewriterText||e.textContent||"";e.dataset.typewriterText=t,e.dataset.typewriterNav="true",e.textContent="";let n={detail:e,text:t,count:0,target:0,accumulator:0,lastTime:0,frame:0};return C.set(e,n),n}a(z,"createNavState");function I(e){let t=e.text.slice(0,e.count);e.detail.textContent!==t&&(e.detail.textContent=t);let n=e.count!==e.target,r=e.count>0||n||e.target>0;e.detail.classList.toggle("is-typewriter-visible",r),e.detail.classList.toggle("is-typewriter-editing",n),v()}a(I,"renderNavState");function J(e,t){e.frame=0,e.lastTime||(e.lastTime=t);let n=Math.min(80,t-e.lastTime);e.lastTime=t,e.accumulator+=n;let r=e.target>e.count,i=Math.max(1,r?c.navTypeMs:c.navDeleteMs),s=!1;for(;e.count!==e.target&&e.accumulator>=i;)e.accumulator-=i,e.count+=r?1:-1,s=!0;if(s&&I(e),e.count!==e.target){e.frame=requestAnimationFrame(o=>J(e,o));return}e.accumulator=0,e.lastTime=0,I(e)}a(J,"animateNavState");function le(e,t){let n=C.get(e)||z(e),r=t?n.text.length:0;n.target!==r&&(n.target=r,n.accumulator=0,n.lastTime=0,I(n),n.frame||(n.frame=requestAnimationFrame(i=>J(n,i))))}a(le,"setNavTarget");function m(){let e=document.querySelector(".nav-list");if(!e)return;let t=Z();e.querySelectorAll(".nav-item[data-nav-category]").forEach(n=>{let r=n.querySelector(".nav-detail");r&&(C.has(r)||z(r),le(r,n.dataset.navCategory===t))}),v()}a(m,"refreshNavTargets");function de(){for(let[e]of h)e.isConnected||h.delete(e)}a(de,"clearDetachedPushStates");function j(e){let t=h.get(e);return t||(t={item:e,x:0,velocity:0,target:0},h.set(e,t)),t}a(j,"getPushState");function B(){y||(y=requestAnimationFrame(K))}a(B,"requestNavPushFrame");function ue(e){if(!e?.isConnected)return!1;let t=document.body.dataset.navDensity||"",n=document.body.dataset.headerCompact==="true";if(t==="full"||n&&(t==="mobile"||t==="tiny"||t==="titles")||(t==="mobile"||t==="tiny")&&!n)return!1;let r=getComputedStyle(e).flexDirection;return r!=="column"&&r!=="column-reverse"}a(ue,"navUsesHorizontalPush");function fe(e=[]){y&&cancelAnimationFrame(y),y=0,M=0,e.forEach(t=>{let n=j(t);n.x=0,n.velocity=0,n.target=0,t.style.setProperty("--nav-typewriter-push-x","0px")})}a(fe,"clearAllPushOffsets");function pe(){D=0;let e=document.querySelector(".nav-list");if(!e)return;let t=[...e.querySelectorAll(".nav-item[data-nav-category]")];if(de(),t.forEach(f=>{j(f).target=0}),w()||!ue(e)||t.length<2){fe(t);return}let n=Z(),r=t.findIndex(f=>f.dataset.navCategory===n);if(r<=0){B();return}let s=t[r].querySelector(".nav-detail"),o=s?C.get(s):null;if(!s||!o||o.count<=0){B();return}let d=s.getBoundingClientRect(),l=e.getBoundingClientRect();if(d.width<=1||l.width<=1){B();return}let u=d.left-c.navPushGapPx;for(let f=r-1;f>=0;f-=1){let A=t[f],O=j(A),V=A.getBoundingClientRect(),U=V.left-O.x,re=V.right-O.x,E=Math.min(0,u-re),ae=l.left-U;E=Math.max(E,ae),O.target=E,u=U+E-c.navPushGapPx}B()}a(pe,"measureNavPushTargets");function v(){D||(D=requestAnimationFrame(pe))}a(v,"scheduleNavPushMeasure");function K(e){y=0;let t=M?Math.min(.034,(e-M)/1e3):1/60;M=e;let n=!1,r=Math.max(1,c.navSpringStiffness),i=Math.max(0,c.navSpringDamping),s=Math.max(.1,c.navSpringMass);for(let o of h.values())if(o.item.isConnected){if(w())o.x=o.target,o.velocity=0;else{let d=o.x-o.target,l=(-r*d-i*o.velocity)/s;o.velocity+=l*t,o.x+=o.velocity*t,Math.abs(o.x-o.target)<.08&&Math.abs(o.velocity)<1.2?(o.x=o.target,o.velocity=0):n=!0}o.item.style.setProperty("--nav-typewriter-push-x",`${o.x.toFixed(2)}px`)}n?y=requestAnimationFrame(K):M=0}a(K,"animateNavPush");function Q(){let e=document.querySelector(".nav-list");if(e){if(W!==e&&(b?.disconnect(),b=null,W=e,x=null,S=null,h.clear()),e.dataset.typewriterBound==="true"&&b){m();return}e.dataset.typewriterBound="true",e.querySelectorAll(".nav-item[data-nav-category]").forEach(t=>{let n=t.querySelector(".nav-detail");n&&!C.has(n)&&z(n),t.addEventListener("pointerenter",()=>{x=t.dataset.navCategory||null,m()}),t.addEventListener("pointerleave",()=>{x===t.dataset.navCategory&&(x=null),m()}),t.addEventListener("focusin",()=>{S=t.dataset.navCategory||null,m()}),t.addEventListener("focusout",()=>{S===t.dataset.navCategory&&(S=null),m()})}),"ResizeObserver"in window&&(b=new ResizeObserver(v),b.observe(e)),m()}}a(Q,"bindNav");function k(){P?.disconnect(),P=null;let e=document.querySelector(".catalog");!e||!("MutationObserver"in window)||(P=new MutationObserver(t=>{t.some(n=>n.attributeName==="data-active-filter")&&m()}),P.observe(e,{attributes:!0,attributeFilter:["data-active-filter"]}))}a(k,"bindCatalogObserver");function me(){F?.disconnect(),"MutationObserver"in window&&(F=new MutationObserver(e=>{e.some(t=>t.attributeName==="data-nav-density"||t.attributeName==="data-header-compact")&&v()}),F.observe(document.body,{attributes:!0,attributeFilter:["data-nav-density","data-header-compact"]}))}a(me,"bindBodyAttributeObserver");function ye(e){let t=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),n=[],r=0;for(;t.nextNode();){let i=t.currentNode,s=i.nodeValue||"";s&&(/^\s+$/.test(s)&&s.includes(`
`)||(n.push({node:i,text:s,start:r,end:r+s.length}),r+=s.length))}return{records:n,total:r}}a(ye,"collectTypingTextNodes");function ve(e){let t=new Set,n=null,r=null;try{r=document.createRange();for(let i of e){let s=i.text,o=/\S+\s*/g,d;for(;d=o.exec(s);){let l=d.index,u=Math.min(s.length,d.index+d[0].length);r.setStart(i.node,l),r.setEnd(i.node,u);let f=r.getClientRects();if(!f.length)continue;let A=f[0].top;n!==null&&Math.abs(A-n)>2&&t.add(i.start+l),n=f[f.length-1].top}}}catch{return t}finally{r?.detach?.()}return t}a(ve,"measureLineStarts");function ge(e){return/[.!?。！？;；:：]/.test(e)?c.bodyPunctuationPauseMs:/[,，、]/.test(e)?c.bodyCommaPauseMs:/\s/.test(e)?c.bodyCharMs*c.bodySpaceFactor:c.bodyCharMs}a(ge,"charDuration");function he(e,t,n){let r=new Array(n);for(let l of e)for(let u=0;u<l.text.length;u+=1)r[l.start+u]=l.text[u];let i=new Float32Array(n+1),s=0;for(let l=0;l<n;l+=1)t.has(l)&&(s+=c.bodyLinePauseMs),s+=ge(r[l]||""),i[l+1]=s;if(!s)return i;let d=Math.min(c.bodyMaxDurationMs,Math.max(c.bodyMinDurationMs,s))/s;if(Math.abs(d-1)>.001)for(let l=1;l<i.length;l+=1)i[l]*=d;return i}a(he,"buildTimeline");function T(e,t){if(e.visibleCount!==t){e.visibleCount=t;for(let n of e.records){let r="";t>=n.end?r=n.text:t>n.start&&(r=n.text.slice(0,t-n.start)),n.node.nodeValue!==r&&(n.node.nodeValue=r)}}}a(T,"setVisibleCharacterCount");function we(e,t){let n=0,r=e.length-1;for(;n<r;){let i=Math.ceil((n+r)/2);e[i]<=t?n=i:r=i-1}return n}a(we,"findTimelineCount");function be(e){T(e,e.total),e.block.dataset.typewriterBody="done",e.block.style.removeProperty("min-height"),e.block.removeAttribute("aria-busy"),e.frame=0,p?.unobserve(e.block)}a(be,"finishBodyState");function ee(e,t){e.startedAt||(e.startedAt=t);let n=t-e.startedAt,r=we(e.timeline,n);if(T(e,r),r>=e.total){be(e);return}e.frame=requestAnimationFrame(i=>ee(e,i))}a(ee,"animateBodyState");function te(e){if(w())return;let t=g.get(e);if(t?.started||e.dataset.typewriterBody==="done")return;let n=e.getBoundingClientRect();if(n.width<=1||n.height<=1)return;let{records:r,total:i}=ye(e);if(!r.length||i<2){e.dataset.typewriterBody="done",p?.unobserve(e);return}let s=ve(r),o=he(r,s,i),d=t||{block:e,records:r,total:i,timeline:o,visibleCount:-1,started:!1,startedAt:0,frame:0};if(d.records=r,d.total=i,d.timeline=o,d.started=!0,g.set(e,d),e.dataset.typewriterBody="typing",e.setAttribute("aria-busy","true"),!e.hasAttribute("aria-label")){let u=(e.textContent||"").trim();u&&e.setAttribute("aria-label",u)}e.style.minHeight=`${Math.ceil(n.height)}px`,T(d,0);let l=Math.min(c.blockStaggerMs*3,_*c.blockStaggerMs);_=(_+1)%4,window.setTimeout(()=>{e.dataset.typewriterBody==="typing"&&(d.frame=requestAnimationFrame(u=>ee(d,u)))},l)}a(te,"startBodyState");function xe(e){if(!(e instanceof Element)||!e.isConnected)return!1;let t=g.get(e);return t&&(t.frame&&cancelAnimationFrame(t.frame),t.records&&T(t,t.total),g.delete(e)),p?.unobserve(e),e.removeAttribute("data-typewriter-body"),e.removeAttribute("aria-busy"),e.style.removeProperty("min-height"),w()?!1:(te(e),e.dataset.typewriterBody==="typing")}a(xe,"retypeBlock");window.__redTypewriter=Object.freeze({retype:xe});function Se(e){e.filter(n=>n.isIntersecting).sort((n,r)=>n.boundingClientRect.top-r.boundingClientRect.top).forEach(n=>te(n.target))}a(Se,"handleBodyIntersections");function $(){let e=[...document.querySelectorAll('[data-typewriter-body="observing"]')];if(p?.disconnect(),p=null,!("IntersectionObserver"in window)||w()){e.forEach(t=>{t.dataset.typewriterBody="done",t.style.removeProperty("min-height")});return}p=new IntersectionObserver(Se,{root:null,rootMargin:`0px 0px -${c.triggerBottomPct}% 0px`,threshold:c.triggerThreshold}),e.forEach(t=>p.observe(t))}a($,"configureBodyObserver");function Me(e){return!e.isConnected||e.matches(G)||e.closest(G)||e.dataset.typewriterBody||e.querySelector(Y)?!1:(e.textContent||"").trim().length>=2}a(Me,"shouldTypeBodyBlock");function Ce(){document.querySelectorAll(ie).forEach(e=>{let t=g.get(e);t&&(t.frame&&cancelAnimationFrame(t.frame),T(t,t.total),g.delete(e)),e.removeAttribute("data-typewriter-body"),e.removeAttribute("aria-busy"),e.style.removeProperty("min-height"),p?.unobserve(e)})}a(Ce,"releaseStaticMetaBlocks");function ne(){if(Ce(),w()||(p||$(),!p))return;[...document.querySelectorAll(Y)].forEach(t=>{Me(t)&&(t.dataset.typewriterBody="observing",p.observe(t))})}a(ne,"scanBodyBlocks");function Te(){R||(R=requestAnimationFrame(()=>{R=0,Q(),k(),ne()}))}a(Te,"scheduleScan");function Ae(e){if(e.type!=="childList")return!1;let t=[...e.addedNodes,...e.removedNodes];return t.length?t.every(n=>n instanceof Element&&oe.some(r=>n.classList.contains(r))):!1}a(Ae,"runtimeCanvasMutationOnly");function Ee(){L?.disconnect();let e=document.querySelector("#app");!e||!("MutationObserver"in window)||(L=new MutationObserver(t=>{t.some(n=>n.type==="childList"&&!Ae(n))&&Te()}),L.observe(e,{childList:!0,subtree:!0}))}a(Ee,"bindAppObserver");function Pe(e){let t=c.triggerThreshold,n=c.triggerBottomPct;c=q(e||N),X(),(t!==c.triggerThreshold||n!==c.triggerBottomPct)&&$(),v()}a(Pe,"applyMotionConfig");function H(){se(),X(),$(),Q(),k(),me(),ne(),Ee(),window.addEventListener("hashchange",()=>{m(),v()}),window.addEventListener("resize",v,{passive:!0}),window.addEventListener("red:motion-config",e=>Pe(e.detail))}a(H,"boot");document.readyState==="loading"?document.addEventListener("DOMContentLoaded",H,{once:!0}):H();
