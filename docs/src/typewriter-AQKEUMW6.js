import"./shared-R2LLGP34.js";import{e as N,g as F}from"./shared-J3X76UIW.js";import{a}from"./shared-AFROVTVC.js";var c=F(window.__RED_MOTION_CONFIG__||N),f=null,L=null,B=null,R=null,x=null,S=null,_=0,D=0,Y=null,I=0,y=0,C=0,b=null,v=new WeakMap,M=new WeakMap,g=new Map,J=["#app main p","#app main li","#app main figcaption","#app .resume-project-body","#app .resume-sidebar-body","#app .resume-education-program","#app .resume-project-head p","#app .resume-project-head time","#app .body-copy-en","#app .body-copy-zh"].join(","),X=[".nav-detail",".site-header",".dither-lab",".project-lightbox",".project-meta",".footer-gallery-meta",".case-study-prototype-toolbar","[data-typewriter-skip]"].join(","),se=["#app .project-meta[data-typewriter-body]","#app .footer-gallery-meta[data-typewriter-body]"].join(","),ce=["active-color-snow-canvas","active-color-placeholder-canvas","dither-preview-canvas","dither-reveal-canvas","dither-resize-snow-canvas","dither-hover-return-snow-canvas","binary-pixel-handoff-canvas"];function w(){return new URLSearchParams(window.location.search).has("figma-state")||window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches}a(w,"prefersReducedMotion");function de(){if(document.querySelector("#typewriter-runtime-styles"))return;let e=document.createElement("style");e.id="typewriter-runtime-styles",e.textContent=`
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

    /* In the large header the line stands in the column. Its room opens and
       closes, instead of the whole column being half a line higher with the
       first letter and lower with the last. */
    body:not([data-header-compact="true"]) .nav-detail[data-typewriter-nav="true"] {
      height: 0;
    }

    body:not([data-header-compact="true"]) .nav-detail[data-typewriter-nav="true"].is-typewriter-visible {
      height: 1lh;
    }

    body:not([data-header-compact="true"]) .nav-list:not([data-nav-folding], [data-nav-measuring]) .nav-detail[data-typewriter-nav="true"] {
      transition: height 240ms var(--nav-ease) !important;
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
      /* It takes no room: neither a new line at the end of a full one, nor a
         higher one where type is set solid. */
      margin: -0.92em calc(-0.08em - var(--tw-caret-width, 1px)) 0 0.08em;
      vertical-align: -0.08em;
      background: currentColor;
      animation: typewriter-caret-blink var(--tw-caret-blink, 520ms) steps(1, end) infinite;
      pointer-events: none;
    }

    /* Where a block is made of parts, the caret would be one more of them. */
    [data-typewriter-body="typing"][data-typewriter-caret="none"]::after {
      content: none;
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
  `,document.head.append(e)}a(de,"ensureStyles");function K(){document.documentElement.style.setProperty("--tw-caret-blink",`${c.caretBlinkMs}ms`),document.documentElement.style.setProperty("--tw-caret-width",`${c.caretWidthPx}px`)}a(K,"applyMotionCssVariables");function le(){let e=document.querySelector(".catalog")?.dataset.activeFilter;return e&&document.querySelector(`.nav-item[data-nav-category="${CSS.escape(e)}"]`)?e:null}a(le,"getCatalogFilter");function Q(){return le()||x||S}a(Q,"getEffectiveNavCategory");function H(e){let t=e.dataset.typewriterText||e.textContent||"";e.dataset.typewriterText=t,e.dataset.typewriterNav="true",e.textContent="";let n={detail:e,text:t,count:0,target:0,accumulator:0,lastTime:0,frame:0};return M.set(e,n),n}a(H,"createNavState");function z(e){let t=e.text.slice(0,e.count);e.detail.textContent!==t&&(e.detail.textContent=t);let n=e.count!==e.target,r=e.count>0||n||e.target>0;e.detail.classList.toggle("is-typewriter-visible",r),e.detail.classList.toggle("is-typewriter-editing",n),h()}a(z,"renderNavState");function k(e,t){e.frame=0,e.lastTime||(e.lastTime=t);let n=Math.min(80,t-e.lastTime);e.lastTime=t,e.accumulator+=n;let r=e.target>e.count,i=Math.max(1,r?c.navTypeMs:c.navDeleteMs),o=!1;for(;e.count!==e.target&&e.accumulator>=i;)e.accumulator-=i,e.count+=r?1:-1,o=!0;if(o&&z(e),e.count!==e.target){e.frame=requestAnimationFrame(s=>k(e,s));return}e.accumulator=0,e.lastTime=0,z(e)}a(k,"animateNavState");function ue(e,t){let n=M.get(e)||H(e),r=t?n.text.length:0;n.target!==r&&(n.target=r,n.accumulator=0,n.lastTime=0,z(n),n.frame||(n.frame=requestAnimationFrame(i=>k(n,i))))}a(ue,"setNavTarget");function m(){let e=document.querySelector(".nav-list");if(!e)return;let t=Q();e.querySelectorAll(".nav-item[data-nav-category]").forEach(n=>{let r=n.querySelector(".nav-detail");r&&(M.has(r)||H(r),ue(r,n.dataset.navCategory===t))}),h()}a(m,"refreshNavTargets");function fe(){for(let[e]of g)e.isConnected||g.delete(e)}a(fe,"clearDetachedPushStates");function j(e){let t=g.get(e);return t||(t={item:e,x:0,velocity:0,target:0},g.set(e,t)),t}a(j,"getPushState");function P(){y||(y=requestAnimationFrame(ee))}a(P,"requestNavPushFrame");function pe(e){if(!e?.isConnected)return!1;let t=document.body.dataset.navDensity||"",n=document.body.dataset.headerCompact==="true";if(t==="full"||n&&(t==="mobile"||t==="tiny"||t==="titles")||(t==="mobile"||t==="tiny")&&!n)return!1;let r=getComputedStyle(e).flexDirection;return r!=="column"&&r!=="column-reverse"}a(pe,"navUsesHorizontalPush");function me(e=[]){y&&cancelAnimationFrame(y),y=0,C=0,e.forEach(t=>{let n=j(t);n.x=0,n.velocity=0,n.target=0,t.style.setProperty("--nav-typewriter-push-x","0px")})}a(me,"clearAllPushOffsets");function ye(){I=0;let e=document.querySelector(".nav-list");if(!e)return;let t=[...e.querySelectorAll(".nav-item[data-nav-category]")];if(fe(),t.forEach(p=>{j(p).target=0}),w()||!pe(e)||t.length<2){me(t);return}let n=Q(),r=t.findIndex(p=>p.dataset.navCategory===n);if(r<=0){P();return}let o=t[r].querySelector(".nav-detail"),s=o?M.get(o):null;if(!o||!s||s.count<=0){P();return}let l=o.getBoundingClientRect(),d=e.getBoundingClientRect();if(l.width<=1||d.width<=1){P();return}let u=l.left-c.navPushGapPx;for(let p=r-1;p>=0;p-=1){let A=t[p],q=j(A),U=A.getBoundingClientRect(),G=U.left-q.x,ie=U.right-q.x,E=Math.min(0,u-ie),oe=d.left-G;E=Math.max(E,oe),q.target=E,u=G+E-c.navPushGapPx}P()}a(ye,"measureNavPushTargets");function h(){I||(I=requestAnimationFrame(ye))}a(h,"scheduleNavPushMeasure");function ee(e){y=0;let t=C?Math.min(.034,(e-C)/1e3):1/60;C=e;let n=!1,r=Math.max(1,c.navSpringStiffness),i=Math.max(0,c.navSpringDamping),o=Math.max(.1,c.navSpringMass);for(let s of g.values())if(s.item.isConnected){if(w())s.x=s.target,s.velocity=0;else{let l=s.x-s.target,d=(-r*l-i*s.velocity)/o;s.velocity+=d*t,s.x+=s.velocity*t,Math.abs(s.x-s.target)<.08&&Math.abs(s.velocity)<1.2?(s.x=s.target,s.velocity=0):n=!0}s.item.style.setProperty("--nav-typewriter-push-x",`${s.x.toFixed(2)}px`)}n?y=requestAnimationFrame(ee):C=0}a(ee,"animateNavPush");function te(){let e=document.querySelector(".nav-list");if(e){if(Y!==e&&(b?.disconnect(),b=null,Y=e,x=null,S=null,g.clear()),e.dataset.typewriterBound==="true"&&b){m();return}e.dataset.typewriterBound="true",e.querySelectorAll(".nav-item[data-nav-category]").forEach(t=>{let n=t.querySelector(".nav-detail");n&&!M.has(n)&&H(n),t.addEventListener("pointerenter",()=>{x=t.dataset.navCategory||null,m()}),t.addEventListener("pointerleave",()=>{x===t.dataset.navCategory&&(x=null),m()}),t.addEventListener("focusin",()=>{S=t.dataset.navCategory||null,m()}),t.addEventListener("focusout",()=>{S===t.dataset.navCategory&&(S=null),m()})}),"ResizeObserver"in window&&(b=new ResizeObserver(h),b.observe(e)),m()}}a(te,"bindNav");function ne(){B?.disconnect(),B=null;let e=document.querySelector(".catalog");!e||!("MutationObserver"in window)||(B=new MutationObserver(t=>{t.some(n=>n.attributeName==="data-active-filter")&&m()}),B.observe(e,{attributes:!0,attributeFilter:["data-active-filter"]}))}a(ne,"bindCatalogObserver");function he(){R?.disconnect(),"MutationObserver"in window&&(R=new MutationObserver(e=>{e.some(t=>t.attributeName==="data-nav-density"||t.attributeName==="data-header-compact")&&h()}),R.observe(document.body,{attributes:!0,attributeFilter:["data-nav-density","data-header-compact"]}))}a(he,"bindBodyAttributeObserver");function ve(e){let t=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),n=[],r=0;for(;t.nextNode();){let i=t.currentNode,o=i.nodeValue||"";o&&(/^\s+$/.test(o)&&o.includes(`
`)||(n.push({node:i,text:o,start:r,end:r+o.length}),r+=o.length))}return{records:n,total:r}}a(ve,"collectTypingTextNodes");function ge(e){let t=new Set,n=null,r=null;try{r=document.createRange();for(let i of e){let o=i.text,s=/\S+\s*/g,l;for(;l=s.exec(o);){let d=l.index,u=Math.min(o.length,l.index+l[0].length);r.setStart(i.node,d),r.setEnd(i.node,u);let p=r.getClientRects();if(!p.length)continue;let A=p[0].top;n!==null&&Math.abs(A-n)>2&&t.add(i.start+d),n=p[p.length-1].top}}}catch{return t}finally{r?.detach?.()}return t}a(ge,"measureLineStarts");function we(e){return/[.!?。！？;；:：]/.test(e)?c.bodyPunctuationPauseMs:/[,，、]/.test(e)?c.bodyCommaPauseMs:/\s/.test(e)?c.bodyCharMs*c.bodySpaceFactor:c.bodyCharMs}a(we,"charDuration");function be(e,t,n){let r=new Array(n);for(let d of e)for(let u=0;u<d.text.length;u+=1)r[d.start+u]=d.text[u];let i=new Float32Array(n+1),o=0;for(let d=0;d<n;d+=1)t.has(d)&&(o+=c.bodyLinePauseMs),o+=we(r[d]||""),i[d+1]=o;if(!o)return i;let l=Math.min(c.bodyMaxDurationMs,Math.max(c.bodyMinDurationMs,o))/o;if(Math.abs(l-1)>.001)for(let d=1;d<i.length;d+=1)i[d]*=l;return i}a(be,"buildTimeline");function T(e,t){if(e.visibleCount!==t){e.visibleCount=t;for(let n of e.records){let r="";t>=n.end?r=n.text:t>n.start&&(r=n.text.slice(0,t-n.start)),n.node.nodeValue!==r&&(n.node.nodeValue=r)}}}a(T,"setVisibleCharacterCount");function xe(e,t){let n=0,r=e.length-1;for(;n<r;){let i=Math.ceil((n+r)/2);e[i]<=t?n=i:r=i-1}return n}a(xe,"findTimelineCount");function Se(e,t){let{display:n}=getComputedStyle(e);if(e.style.minHeight=`${Math.ceil(t.height)}px`,n!=="inline"&&(e.style.minWidth=`${t.width.toFixed(2)}px`),!(/grid|flex/.test(n)||[...e.children].some(o=>!/^(inline|contents|none)/.test(getComputedStyle(o).display))))return;e.dataset.typewriterCaret="none";let i=[...e.children].map(o=>[o,o.getClientRects()[0]]);for(let[o,s]of i)s&&(o.style.minWidth=`${s.width.toFixed(2)}px`,o.style.minHeight=`${s.height.toFixed(2)}px`)}a(Se,"holdTypedSize");function O(e){let t=e.dataset.typewriterCaret==="none"?[e,...e.children]:[e];for(let n of t)n.style.removeProperty("min-height"),n.style.removeProperty("min-width");delete e.dataset.typewriterCaret}a(O,"releaseTypedSize");function Ce(e){T(e,e.total),e.block.dataset.typewriterBody="done",O(e.block),e.block.removeAttribute("aria-busy"),e.frame=0,f?.unobserve(e.block)}a(Ce,"finishBodyState");function $(e,t){if(!e.block.isConnected){e.frame=0;return}if(e.startedAt||(e.startedAt=t),e.block.closest("[data-drawer-motion]")){e.startedAt+=Math.max(0,t-(e.seenAt||t)),e.seenAt=t,e.frame=requestAnimationFrame(i=>$(e,i));return}e.seenAt=t;let n=t-e.startedAt,r=xe(e.timeline,n);if(T(e,r),r>=e.total){Ce(e);return}e.frame=requestAnimationFrame(i=>$(e,i))}a($,"animateBodyState");function re(e){if(w())return;let t=v.get(e);if(t?.started||e.dataset.typewriterBody==="done")return;let n=e.getBoundingClientRect();if(n.width<=1||n.height<=1)return;let{records:r,total:i}=ve(e);if(!r.length||i<2){e.dataset.typewriterBody="done",f?.unobserve(e);return}let o=ge(r),s=be(r,o,i),l=t||{block:e,records:r,total:i,timeline:s,visibleCount:-1,started:!1,startedAt:0,frame:0};if(l.records=r,l.total=i,l.timeline=s,l.started=!0,v.set(e,l),e.dataset.typewriterBody="typing",e.setAttribute("aria-busy","true"),!e.hasAttribute("aria-label")){let u=(e.textContent||"").trim();u&&e.setAttribute("aria-label",u)}Se(e,n),T(l,0);let d=Math.min(c.blockStaggerMs*3,D*c.blockStaggerMs);D=(D+1)%4,window.setTimeout(()=>{e.dataset.typewriterBody==="typing"&&(l.frame=requestAnimationFrame(u=>$(l,u)))},d)}a(re,"startBodyState");function Me(e){if(!(e instanceof Element)||!e.isConnected)return!1;let t=v.get(e);return t&&(t.frame&&cancelAnimationFrame(t.frame),t.records&&T(t,t.total),v.delete(e)),f?.unobserve(e),e.removeAttribute("data-typewriter-body"),e.removeAttribute("aria-busy"),O(e),w()?!1:(re(e),e.dataset.typewriterBody==="typing")}a(Me,"retypeBlock");var W=new Set;function Te(){W.forEach(e=>{e.isConnected&&f?.observe(e)}),W.clear()}a(Te,"releaseHeldBlocks");window.__redTypewriter=Object.freeze({retype:Me,release:Te});function Ae(e){e.filter(n=>n.isIntersecting).sort((n,r)=>n.boundingClientRect.top-r.boundingClientRect.top).forEach(({target:n})=>{n.closest("[data-drawer-motion]")?(f?.unobserve(n),W.add(n)):re(n)})}a(Ae,"handleBodyIntersections");function V(){let e=[...document.querySelectorAll('[data-typewriter-body="observing"]')];if(f?.disconnect(),f=null,!("IntersectionObserver"in window)||w()){e.forEach(t=>{t.dataset.typewriterBody="done",O(t)});return}f=new IntersectionObserver(Ae,{root:null,rootMargin:`0px 0px -${c.triggerBottomPct}% 0px`,threshold:c.triggerThreshold}),e.forEach(t=>f.observe(t))}a(V,"configureBodyObserver");function Ee(e){return!e.isConnected||e.matches(X)||e.closest(X)||e.dataset.typewriterBody||e.querySelector(J)?!1:(e.textContent||"").trim().length>=2}a(Ee,"shouldTypeBodyBlock");function Be(){document.querySelectorAll(se).forEach(e=>{let t=v.get(e);t&&(t.frame&&cancelAnimationFrame(t.frame),T(t,t.total),v.delete(e)),e.removeAttribute("data-typewriter-body"),e.removeAttribute("aria-busy"),O(e),f?.unobserve(e)})}a(Be,"releaseStaticMetaBlocks");function ae(){if(Be(),w()||(f||V(),!f))return;[...document.querySelectorAll(J)].forEach(t=>{Ee(t)&&(t.dataset.typewriterBody="observing",f.observe(t))})}a(ae,"scanBodyBlocks");function Pe(){_||(_=requestAnimationFrame(()=>{_=0,te(),ne(),ae()}))}a(Pe,"scheduleScan");function Oe(e){if(e.type!=="childList")return!1;let t=[...e.addedNodes,...e.removedNodes];return t.length?t.every(n=>n instanceof Element&&ce.some(r=>n.classList.contains(r))):!1}a(Oe,"runtimeCanvasMutationOnly");function qe(){L?.disconnect();let e=document.querySelector("#app");!e||!("MutationObserver"in window)||(L=new MutationObserver(t=>{t.some(n=>n.type==="childList"&&!Oe(n))&&Pe()}),L.observe(e,{childList:!0,subtree:!0}))}a(qe,"bindAppObserver");function Ne(e){let t=c.triggerThreshold,n=c.triggerBottomPct;c=F(e||N),K(),(t!==c.triggerThreshold||n!==c.triggerBottomPct)&&V(),h()}a(Ne,"applyMotionConfig");function Z(){de(),K(),V(),te(),ne(),he(),ae(),qe(),window.addEventListener("hashchange",()=>{m(),h()}),window.addEventListener("resize",h,{passive:!0}),window.addEventListener("red:motion-config",e=>Ne(e.detail))}a(Z,"boot");document.readyState==="loading"?document.addEventListener("DOMContentLoaded",Z,{once:!0}):Z();
