import{a as x}from"./shared-AFROVTVC.js";var D=x((s,t=0,o=1)=>Math.min(o,Math.max(t,s)),"clamp"),q=x((s,t,o)=>s+(t-s)*o,"mix"),H=x((s,t,o)=>{let e=D((o-s)/(t-s));return e*e*(3-2*e)},"smoothstep"),O=Math.PI,$=.11,_e=.035,V=72;function ee({caliper:s=120,gsm:t=120,modulus:o=4.5,curl:e=.5,pageWidthMm:r=215.9,cover:n=!1}={}){let a=s*1e-6*(n?1.7:1),l=t/1e3*(n?1.7:1),i=o*1e9*a**3/12,h=l*9.81,u=2**((.5-D(e))*1.6),f=Math.cbrt(i/h)*u,d=f*1e3/r,c=1/(1+(d/.42)**1.6),p=r/1e3,v=3.516*Math.sqrt(i/(l*p**4))/Math.sqrt(u);return{bendLength:d,bendLengthMm:f*1e3,softness:c,stiffness:i,weight:h,areal:l,thickness:a*1e3/r,omegaFlex:D(v*1.7,7,26),zetaFlex:.4+.42*(1-c),omegaFollow:D(34/Math.sqrt(Math.max(.45,l/.12)),20,40),omegaRelease:D((9.5+4*(1-c))*(l/.12)**.08,8,15)}}x(ee,"paperMechanics");function Pe(s,t){let o=s/O;return Math.min(s,1.55*t.softness*s*(1-o*o))}x(Pe,"restingBend");function je(s,t,o,e,r=null){let n=D(e/O),a=D(s[1]/(t/2),-1,1),l=.46*a*Math.abs(a)**.25*(.3+.7*o.softness)*(1-n)**.7,i=0;if(r){let h=s[0]-r[0],u=s[1]-r[1],f=Math.hypot(h,u);f>1e-4&&(i=Math.atan2(u,Math.max(h,.04))*H(.03,.22,f)*.8*(1-n))}return D(l+i,-.74,.74)*H(.1,.55,s[0])}x(je,"foldTilt");function oe({theta:s=0,bend:t=0,tilt:o=0,grip:e=[1,0],aspect:r,mech:n,side:a=1,rise0:l=.006,rise1:i=.006,base0:h=.003,base1:u=.003}){let f=Math.cos(o),d=Math.sin(o),c=$*f+Math.abs(d)*r/2+_e*.3,p=e[0]*f+e[1]*d,v=D(.62*n.bendLength+.07,.14,1.1),b=Math.max(0,p-c),M=Math.min(v,b),k=v>0?Math.min(Math.sqrt(D(b/v)),.15+.85*H(.12,.8,p)):0,m=t*k,w=D(s-m,0,O);m=D(m,-w,O-w);let F=M>1e-5?m/M:0,_=Math.max(p-M,c),L=Math.max(...[[0,-1],[0,1],[1,-1],[1,1]].map(([P,C])=>P*f+C*r/2*d))-_,U=Math.max(0,L-M),E=-1.6*n.softness*H(.02,.25,U)*Math.cos(w+m);if(U>1e-4){let P=m+E*U;P<-w&&(E=(-w-m)/U),P>O-w&&(E=(O-w-m)/U)}let S=w/O,T=3*q(l,i,S)/$,R=q(h,u,S),g=Math.cos(w),y=1.5/V,A=new Float64Array(V+1),I=new Float64Array(V+1),X=new Float64Array(V+1),N=x(P=>{let C=P<$?T*(1-P/$)**2:0;return w+C*g},"angle");I[0]=R,X[0]=N(0);for(let P=1;P<=V;P++){let C=X[P-1],G=N(P*y),Z=N((P-.5)*y);A[P]=A[P-1]+y*(Math.cos(C)+4*Math.cos(Z)+Math.cos(G))/6,I[P]=I[P-1]+y*(Math.sin(C)+4*Math.sin(Z)+Math.sin(G))/6,X[P]=G}return{theta:s,alpha:w,beta:m,k:F,k2:E,arc:M,fold:_,cphi:f,sphi:d,side:a,aspect:r,grip:e,tilt:o,step:y,bx:A,bz:I,bp:X,lever:k,overhang:U}}x(oe,"leafPose");function W(s,t,o,e,r){let{cphi:n,sphi:a,fold:l,arc:i,k:h,k2:u}=s,f=t*n+o*a,d=-t*a+o*n,c=f-l,p=f,v=0,b=0;if(c>0){let E=Math.min(c,i),S=E,B=0;Math.abs(h)>1e-7&&(b=h*E,S=Math.sin(b)/h,B=(1-Math.cos(b))/h);let T=c-E;if(T>0)if(Math.abs(u)>1e-7){let R=b+u*T;S+=(Math.sin(R)-Math.sin(b))/u,B+=(Math.cos(b)-Math.cos(R))/u,b=R}else S+=T*Math.cos(b),B+=T*Math.sin(b);p=l+S,v=B}let M=p*n-d*a,k=p*a+d*n,m=M/s.step,w,F,_;if(m<=0)_=s.bp[0],w=M*Math.cos(_),F=s.bz[0]+M*Math.sin(_);else if(m>=V){_=s.bp[V];let E=M-V*s.step;w=s.bx[V]+E*Math.cos(_),F=s.bz[V]+E*Math.sin(_)}else{let E=Math.floor(m),S=m-E;w=q(s.bx[E],s.bx[E+1],S),F=q(s.bz[E],s.bz[E+1],S),_=q(s.bp[E],s.bp[E+1],S)}let L=Math.cos(_),U=Math.sin(_);if(e[0]=s.side*(w-v*U),e[1]=k,e[2]=F+v*L,r){let E=Math.sin(b),S=Math.cos(b),B=-E*n,T=-E*a,R=S;r[0]=s.side*(B*L-R*U),r[1]=T,r[2]=B*U+R*L}return e}x(W,"leafPoint");function se({side:s,aspect:t,mech:o,rise:e,base:r}){return oe({theta:0,bend:0,tilt:0,grip:[1,0],aspect:t,mech:o,side:s,rise0:e,rise1:e,base0:r,base1:r})}x(se,"stackPose");function He(s,t,o){if(!t||!o)return s;let e={paper:o,wrapper:!0,blank:!0,alt:t.insideAlt||"Inside of the wrapper, unprinted"};return[{...t.front,paper:o,wrapper:!0},e,...s,{...e},{...t.back,paper:o,wrapper:!0}]}x(He,"wrapperFaces");function Ke(s,t,o){let e=s.pages,r=s.aspect,n=Math.ceil(e.length/2),a=Math.floor(e.length/2),l=s.pageWidthMm||215.9,i=Math.max(1,Math.round(s.plies||1)),h={caliper:t.caliper*i,gsm:t.gsm*i,modulus:(o.modulus??4.5)/i,curl:t.curl,pageWidthMm:l},u=ee(h),f=ee({...h,cover:!0}),d=x(T=>e[T*2]?.paper||e[T*2+1]?.paper||null,"paperOf"),c=e.some(T=>T?.paper),p=new Map,v=x(T=>(p.has(T)||p.set(T,ee({caliper:T.caliper,gsm:T.gsm,modulus:T.modulus??4.5,curl:T.curl??.5,pageWidthMm:l})),p.get(T)),"ownMechanics"),b=x(T=>!c&&n>1&&(T===0||T===n-1),"isCover"),M=x(T=>{let R=d(T);return R?v(R):b(T)?f:u},"mechanicsFor"),k=x(T=>Math.max(7e-4,M(T).thickness*1.5),"leafDepth"),m=x((T,R)=>{let g=0;for(let y=T;y<R;y++)g+=k(y);return g},"depth"),w=x((T,R)=>.0015+m(T,R),"top"),F=x(T=>({rise:.011+T*.6,base:T*.35}),"profile"),_=x(T=>{let{rise:R,base:g}=F(T);return W(oe({aspect:r,mech:u,rise0:R,rise1:R,base0:g,base1:g}),.6,0,[0,0,0])[2]},"surface"),L=c&&d(0)?1:0,U=c&&n>1&&d(n-1)?1:0,E=x(T=>T<=L&&n>0?.5:T>=a-U&&e.length%2===0?-.5:0,"centerFor"),S=x((T,R,g,y)=>{if(!e[R]||y<=g)return null;let A=w(g,y);return{side:T,page:e[R],pageIndex:R,leaves:y-g,top:A,...F(A)}},"stack");function B(T,R=null){if(!R)return{center:E(T),stacks:[S(-1,T*2-1,0,T),S(1,T*2,T,n)].filter(Boolean),leaf:null};let g=R.direction,y=T+g,A,I;if(g>0){let P=T,C=w(P,n),G=w(0,P+1);A=[S(-1,T*2-1,0,T),S(1,y*2,y,n)],I={side:1,leafIndex:P,up:e[P*2],down:e[P*2+1],upIndex:P*2,downIndex:P*2+1,cover:b(P),rise0:F(C).rise,base0:F(C).base,rise1:F(G).rise,base1:F(G).base,startTop:C,endTop:G,startZ:_(C),endZ:_(G)}}else{let P=T-1,C=w(0,P+1),G=w(P,n);A=[S(-1,y*2-1,0,y),S(1,T*2,T,n)],I={side:-1,leafIndex:P,up:e[P*2+1],down:e[P*2],upIndex:P*2+1,downIndex:P*2,cover:b(P),rise0:F(C).rise,base0:F(C).base,rise1:F(G).rise,base1:F(G).base,startTop:C,endTop:G,startZ:_(C),endZ:_(G)}}let X=I.leafIndex===0?1:-1,N=c&&d(I.leafIndex)?{centerSpan:I.side===X?[.55,.95]:[.05,.45]}:{};return{center:E(T),centerTo:E(y),stacks:A.filter(Boolean),leaf:I,...N}}return x(B,"scene"),{aspect:r,pages:e,leafCount:n,maxSpread:a,centerFor:E,scene:B,mechanicsFor:M,inner:u,cover:f,isCover:b}}x(Ke,"bookLayout");var re=.002,ne=.03,fe=x(s=>H(re,ne,s),"liftWeight"),ae=x((s,t)=>q(s.startZ,s.endZ,D(t/O)),"leafRest"),te=[[.3,.08],[.3,.92],[.55,.5],[.8,.08],[.8,.92],[1,0],[1,.5],[1,1]];function me(s,t){let o=[0,0,0],e=0,r=0;for(let[n,a]of te)W(s,n,(a-.5)*s.aspect,o),t.side*o[0]>0?e+=1-fe(o[2]-t.startZ):r+=1-fe(o[2]-t.endZ);return{from:e/te.length,to:r/te.length}}x(me,"leafLanding");function Le(s,t){if(s.centerTo===void 0||s.centerTo===s.center)return s.center;let[o,e]=s.centerSpan||[.12,.88];return q(s.center,s.centerTo,H(o,e,t/O))}x(Le,"turnCenter");function Be(s,t,o,e,r,n=0){let a=t.mechanicsFor(s.leafIndex);return oe({theta:r,bend:Pe(r,a)+n,tilt:e,grip:o,aspect:t.aspect,mech:a,side:s.side,rise0:s.rise0,rise1:s.rise1,base0:s.base0,base1:s.base1})}x(Be,"heldPose");function Ye(s,t,o,e,r,n,a=48){let l=[0,0,0],i=s.side*n,h=1/0;for(let u=0;u<=a;u++){let f=O*u/a;W(Be(s,t,e,r,f),e[0],e[1],l);let d=Math.min(h,s.side*(l[0]-Le(o,f)));if(u===0&&i>=d)return 0;if(d<=i){let c=h-d>1e-9?(h-i)/(h-d):1;return O*(u-1+D(c))/a}h=d}return O}x(Ye,"solveGrip");function Ze(s,t,o,e,r,n){let a=Math.max(1,Math.ceil(n*240)),l=n/a;for(let i=0;i<a;i++)t+=(-e*e*(s-o)-2*r*e*t)*l,s+=t*l;return[s,t]}x(Ze,"springStep");var j={perspective(s,t,o,e){let r=1/Math.tan(s/2),n=1/(o-e);return[r/t,0,0,0,0,r,0,0,0,0,(e+o)*n,-1,0,0,2*e*o*n,0]},lookAt(s,t,o){let e=s[0]-t[0],r=s[1]-t[1],n=s[2]-t[2],a=Math.hypot(e,r,n);e/=a,r/=a,n/=a;let l=o[1]*n-o[2]*r,i=o[2]*e-o[0]*n,h=o[0]*r-o[1]*e;a=Math.hypot(l,i,h),l/=a,i/=a,h/=a;let u=r*h-n*i,f=n*l-e*h,d=e*i-r*l;return[l,u,e,0,i,f,r,0,h,d,n,0,-(l*s[0]+i*s[1]+h*s[2]),-(u*s[0]+f*s[1]+d*s[2]),-(e*s[0]+r*s[1]+n*s[2]),1]},multiply(s,t){let o=new Array(16);for(let e=0;e<4;e++)for(let r=0;r<4;r++)o[e*4+r]=s[r]*t[e*4]+s[4+r]*t[e*4+1]+s[8+r]*t[e*4+2]+s[12+r]*t[e*4+3];return o},invert(s){let[t,o,e,r,n,a,l,i,h,u,f,d,c,p,v,b]=s,M=t*a-o*n,k=t*l-e*n,m=t*i-r*n,w=o*l-e*a,F=o*i-r*a,_=e*i-r*l,L=h*p-u*c,U=h*v-f*c,E=h*b-d*c,S=u*v-f*p,B=u*b-d*p,T=f*b-d*v,R=1/(M*T-k*B+m*S+w*E-F*U+_*L);return[(a*T-l*B+i*S)*R,(e*B-o*T-r*S)*R,(p*_-v*F+b*w)*R,(f*F-u*_-d*w)*R,(l*E-n*T-i*U)*R,(t*T-e*E+r*U)*R,(v*m-c*_-b*k)*R,(h*_-f*m+d*k)*R,(n*B-a*E+i*L)*R,(o*E-t*B-r*L)*R,(c*F-p*m+b*M)*R,(u*m-h*F-d*M)*R,(a*U-n*S-l*L)*R,(t*S-o*U+e*L)*R,(p*k-c*w-v*M)*R,(h*w-u*k+f*M)*R]}};function $e({stageWidth:s,stageHeight:t,aspect:o,center:e=0,tilt:r=0,fov:n=32,overscan:a=null,overscanX:l=0,overscanY:i=0,single:h=!1,zoom:u=null}){let f=a||{left:l,right:l,top:i,bottom:i},d=s/Math.max(1,t),c=h?.68:1.12,p=o/2*1.1+.02,v=Math.max(p,c/d),b=n*O/180,M=v/Math.tan(b/2),k=r*O/180,m=[h?.5:e,0,0],w=[m[0],-M*Math.sin(k),M*Math.cos(k)],F=j.perspective(b,d,M*.25,M*4),_=j.lookAt(w,m,[0,1,0]),L=j.multiply(F,_);u&&(u.s!==1||u.x||u.y)&&(L=j.multiply([u.s,0,0,0,0,u.s,0,0,0,0,1,0,u.x,u.y,0,1],L));let U=-1-2*f.left,E=1+2*f.right,S=-1-2*f.bottom,B=1+2*f.top,T=[2/(E-U),0,0,0,0,2/(B-S),0,0,0,0,1,0,-(E+U)/(E-U),-(B+S)/(B-S),0,1],R=j.multiply(T,L);return{eye:w,target:m,distance:M,center:m[0],viewProjection:R,stageViewProjection:L,inverse:j.invert(L),angle:k,halfH:v,overscan:{...f}}}x($e,"bookCamera");function Qe(s,t,o,e){let r=s.stageViewProjection,[n,a,l]=t,i=r[0]*n+r[4]*a+r[8]*l+r[12],h=r[1]*n+r[5]*a+r[9]*l+r[13],u=r[3]*n+r[7]*a+r[11]*l+r[15];return[(i/u+1)/2*o,(1-h/u)/2*e]}x(Qe,"projectToStage");function Je(s,t,o,e,r){let n=t/e*2-1,a=1-o/r*2,l=x(d=>{let c=s.inverse,p=c[0]*n+c[4]*a+c[8]*d+c[12],v=c[1]*n+c[5]*a+c[9]*d+c[13],b=c[2]*n+c[6]*a+c[10]*d+c[14],M=c[3]*n+c[7]*a+c[11]*d+c[15];return[p/M,v/M,b/M]},"unproject"),i=l(-1),h=l(1),u=[h[0]-i[0],h[1]-i[1],h[2]-i[2]],f=Math.hypot(...u);return{origin:i,direction:u.map(d=>d/f)}}x(Je,"cameraRay");function de(s,t){if(Math.abs(s.direction[2])<1e-6)return null;let o=(t-s.origin[2])/s.direction[2];return[s.origin[0]+s.direction[0]*o,s.origin[1]+s.direction[1]*o,t]}x(de,"rayAtHeight");function ze(s,t,o,e){let r=null;for(let n of t){let a=se({side:n.side,aspect:o,mech:e,rise:n.rise,base:n.base}),l=n.top,i=de(s,l),h=[0,0,0];for(let c=0;c<3&&i;c++){let p=D(n.side*i[0],0,1.2);W(a,p,i[1],h),i=de(s,h[2])}if(!i)continue;let u=n.side*i[0];if(u<-.01||u>1.02||Math.abs(i[1])>o/2+.02)continue;let f=0,d=1.05;for(let c=0;c<30;c++){let p=(f+d)/2;n.side*W(a,p,i[1],h)[0]<u?f=p:d=p}(!r||i[2]>r.z)&&(r={side:n.side,s:D((f+d)/2),y:D(i[1],-o/2,o/2),z:i[2],stack:n})}return r}x(ze,"hitStack");function ie(s,t){let o=(s+1)*(t+1),e=new Float32Array(o*8),r=new Uint16Array(s*t*6),n=0;for(let a=0;a<t;a++)for(let l=0;l<s;l++){let i=a*(s+1)+l,h=i+s+1;r[n++]=i,r[n++]=i+1,r[n++]=h,r[n++]=i+1,r[n++]=h+1,r[n++]=h}return{columns:s,rows:t,vertices:e,indices:r}}x(ie,"createGrid");var Ie=x((s,t)=>{let o=s/t;return o-.06*Math.sin(2*O*o)},"columnAt");function le(s,t){let{columns:o,rows:e,vertices:r}=s,n=[0,0,0],a=[0,0,0],l=t.aspect;for(let i=0;i<=e;i++)for(let h=0;h<=o;h++){let u=Ie(h,o),f=i/e,d=(i*(o+1)+h)*8;W(t,u,(f-.5)*l,n,a),r[d]=n[0],r[d+1]=n[1],r[d+2]=n[2],r[d+3]=a[0],r[d+4]=a[1],r[d+5]=a[2],r[d+6]=u,r[d+7]=f}return s}x(le,"fillLeaf");function pe(s,t,o,e=40){let r=[],n=[],a=[0,0,0],l=s.aspect,i=s.side,h=x((f,d)=>{let c=r.length/8;f.forEach(([p,v,b,M],k)=>{if(r.push(p,v,b,...d,M,1),r.push(p,v,0,...d,M,0),k>0){let m=c+(k-1)*2;n.push(m,m+1,m+2,m+1,m+3,m+2)}})},"quadStrip");for(let[f,d]of[[-l/2,-1],[l/2,1]]){let c=[];for(let p=0;p<=e;p++){let v=p/e;W(s,v,f,a),c.push([a[0],a[1],a[2],v])}d>0&&c.reverse(),h(c,[0,d,0])}let u=[];for(let f=0;f<=4;f++){let d=f/4;W(s,1,(d-.5)*l,a),u.push([a[0],a[1],a[2],d])}return h(u,[i,0,0]),{vertices:new Float32Array(r),indices:new Uint16Array(n),leaves:o}}x(pe,"stackEdges");function ce(s="auto",t=!1){return t?s==="economy"?{cap:1,pixels:4e6}:s==="high"?{cap:3,pixels:24e6}:{cap:3,pixels:18e6}:s==="economy"?{cap:1,pixels:2e6}:s==="high"?{cap:3,pixels:14e6}:{cap:3,pixels:1e7}}x(ce,"framebufferBudget");function ve(s,t,o,e="auto",r=!1){let{cap:n,pixels:a}=ce(e,r),l=Math.min(o||1,n),i=l;return s*t*i*i>a*1.01&&(i=Math.max(Math.min(1,l),l/Math.ceil(l/Math.sqrt(a/(s*t))))),[Math.max(1,Math.round(s*i)),Math.max(1,Math.round(t*i)),i]}x(ve,"framebufferSize");function et(s,t,o,e,r="auto"){let{cap:n,pixels:a}=ce(r),l=Math.min(e||1,n),i=a*.995/(l*l),h=o.left+o.right,u=o.top+o.bottom,f=1;if((s+h)*(t+u)>i){let d=h*u,c=s*u+t*h,p=s*t-i;f=p>=0?0:d>1e-9?(-c+Math.sqrt(c*c-4*d*p))/(2*d):c>0?-p/c:1,f=D(f)}return{left:o.left*f,right:o.right*f,top:o.top*f,bottom:o.bottom*f,scale:l,fitted:f}}x(et,"fitOverscan");function tt(s,t,o,e,r,n="auto"){let{cap:a,pixels:l}=ce(n,!0),i=Math.min(r||1,a),h=s+o.left+o.right,u=t+o.top+o.bottom,f=l*.995/(i*i)/h-u,d=e.top+e.bottom,c=d>1e-9?D(f/d):1;return{left:o.left,right:o.right,top:o.top+e.top*c,bottom:o.bottom+e.bottom*c,scale:i,fitted:c}}x(tt,"fitLoupe");var K=`#version 300 es
precision highp float;
precision highp int;
`,Q=`${K}
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUV;
uniform mat4 uViewProjection;
out vec3 vWorld;
out vec3 vNormal;
out vec2 vUV;
void main() {
  vWorld = aPosition;
  vNormal = aNormal;
  vUV = aUV;
  gl_Position = uViewProjection * vec4(aPosition, 1.0);
}`,he=`
uniform sampler2D uMask;
uniform vec3 uLight;
uniform vec2 uMaskMin, uMaskSize;
uniform float uMaskOn, uMaskTexel, uMaskZ, uPenumbra, uShadowStrength;
float leafShadow(vec3 p) {
  if (uMaskOn < 0.5) return 0.0;
  vec2 q = p.xy - uLight.xy / uLight.z * p.z;
  vec2 uv = (q - uMaskMin) / uMaskSize;
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return 0.0;
  // A coarse blocker estimate keeps the penumbra smooth across the shadow
  // instead of tracing which part of the leaf happens to project here.
  vec2 blocker = textureLod(uMask, uv, 5.0).rg;
  if (blocker.r < 0.003) return 0.0;
  float gap = max(blocker.g / blocker.r * uMaskZ - p.z, 0.0);
  float radius = gap * uPenumbra + 0.005;
  float lod = clamp(log2(radius / uMaskTexel), 0.5, 6.0);
  float coverage = textureLod(uMask, uv, lod).r;
  return coverage * uShadowStrength * smoothstep(0.0, 0.02, gap) * (0.72 + 0.28 * exp(-gap));
}`,ge=`
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 toSRGB(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
// Highlights roll off instead of clipping; everything below stays exact so a
// flat page at rest shows the artwork's own values.
vec3 shoulder(vec3 c) { vec3 knee = vec3(0.94); return mix(c, knee + 0.06 * tanh((c - knee) / 0.06), step(knee, c)); }
const float PI = 3.14159265;
`,xe=`${K}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uFace, uReverse, uFiber;
uniform vec2 uFaceCrop, uFaceFit, uReverseCrop, uReverseFit, uFiberScale;
uniform float uFlipU, uNormalSign, uAspect;
uniform vec3 uTint, uEye;
uniform float uGrain, uRoughness, uInkGloss, uShowThrough, uInkBlack, uInkSaturation, uFormation, uToner;
uniform float uKey, uAmbient, uSpecular, uExposure, uSpineShade, uReceive, uTransmit, uSoftness, uInset;
// Rough and absorbent stocks: the sheet's specks (R) and pits (G), and how
// far ink spreads into it. All 0 on other stocks.
uniform sampler2D uMarks;
uniform float uFlecks, uPits, uSpread;
// 1 on red PET film printed with one metallic silver (stock.film; see filmShade).
uniform float uFilm;
// A see-through sheet (stock.seeThrough: rice paper) over the page it lies on;
// uRest is the height of that page (10, above everything: lying on it), and
// uUnder (left, right of the spine) 1 where a page lies under the sheet, 0
// where it lies on the bare table.
uniform float uSeeThrough, uRest;
uniform vec2 uUnder;
// A thin sheet's waves (stock.cockle: newsprint off a laser's fuser).
uniform float uCockle;
${he}
${ge}
// Distance to an edge in pixels, from how fast the coordinate changes on screen.
float pixelsTo(float distance, float coordinate) {
  return distance / max(length(vec2(dFdx(coordinate), dFdy(coordinate))), 1e-6);
}
// Artwork lookup in page coordinates. Exports whose proportions differ from
// the paper are fitted, never stretched; the margin is unprinted paper.
vec4 artwork(sampler2D image, vec2 uv, vec2 crop, vec2 fit) {
  vec2 p = (uv - 0.5) / fit + 0.5;
  vec2 edge = fwidth(p) * 0.75 + 1e-5;
  vec2 inside2 = smoothstep(-edge, edge, p) * (1.0 - smoothstep(1.0 - edge, 1.0 + edge, p));
  float inside = inside2.x * inside2.y;
  // A small negative LOD bias: a page drawn a little smaller than its image
  // would otherwise blend in a third of the next, half-size mip and go soft.
  vec3 c = texture(image, vec2(crop.x + clamp(p.x, 0.0, 1.0) * crop.y, 1.0 - clamp(p.y, 0.0, 1.0)), -0.35).rgb;
  return vec4(mix(vec3(1.0), c, inside), inside);
}
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// GGX lobe of a light (without Fresnel), as the paper's below.
float ggx(vec3 n, vec3 l, vec3 v, float a2) {
  vec3 h = normalize(l + v);
  float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 1e-3), nl = max(dot(n, l), 0.0);
  float d = a2 / (PI * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
  return d * nl * 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-4);
}
// Film pages are flat previews, bare film red to silver grey: the green
// channel is the silver's coverage (make_film_pages.py writes it so).
const float FILM_G = 20.0 / 255.0, SILVER_G = 198.0 / 255.0;
float silverOf(vec3 c) { return clamp((c.g - FILM_G) / (SILVER_G - FILM_G), 0.0, 1.0); }
// Red PET film with one UV metallic silver (OFF SCREEN's film version).
//   - The silver printed on top is a satin metal: it mirrors the room, a bright
//     ceiling and softbox above and a dim horizon, broadly, and the key light.
//   - Where there is no silver the film's own surface is glass-smooth plastic
//     (PET, n 1.64: 6 % at normal incidence), a sharp glint and a faint sheen.
//   - Through it (uTint: one pass), the other half of the French-folded sheet,
//     print side out, so its silver faces away and reads as a mirror behind
//     the film (reverse printing, the way a metallic ink is made to look like
//     a mirror), mirrored left to right; under that, the rest of the book,
//     deeper red with every film.
//   - Lit from behind (a leaf in the air), the film glows red and the silver
//     stands dark in it.
// The studio a metal mirrors: a dim room, brighter towards the ceiling, and
// the key's softbox, a broad bright patch towards the light (narrower for a
// smoother metal). Seen from above, a flat silver sheet takes a soft gradient
// across the page from it; a curving leaf sweeps the patch over itself.
float studio(vec3 r, float spread, float valley) {
  float ceiling = 0.07 + 0.2 * smoothstep(-0.2, 1.0, r.z);
  return (ceiling + 0.85 * pow(max(dot(r, uLight), 0.0), spread)) * valley;
}
vec4 filmShade(vec3 art, vec2 uv, vec3 n, float s, float coverage) {
  float silver = silverOf(art);
  float under = uShowThrough > 0.0005 ? silverOf(artwork(uReverse, vec2(1.0 - uv.x, uv.y), uReverseCrop, uReverseFit).rgb) : 0.0;
  vec3 T = uTint, T2 = T * T;
  vec3 v = normalize(uEye - vWorld), l = uLight, r = reflect(-v, n);
  float shadow = uReceive > 0.5 ? leafShadow(vWorld) : 0.0;
  float valley = 1.0 - uSpineShade * 0.42 * exp(-s / 0.05);
  float lit = uAmbient * (0.62 + 0.38 * n.z) * valley + uKey * max(dot(n, l), 0.0) * (1.0 - shadow);
  vec3 dn1 = dFdx(n), dn2 = dFdy(n);
  float wide = min(2.0 * (dot(dn1, dn1) + dot(dn2, dn2)), 0.18) + uSoftness * 0.02;
  float key = uKey * uSpecular * (1.0 - shadow);
  float nv = max(dot(n, v), 1e-3), hv = max(dot(normalize(l + v), v), 0.0);
  // The metal: aluminium flakes in a cured resin, about 63 % reflective; a
  // little of the light scatters off the flakes' edges.
  vec3 metal = vec3(0.62, 0.63, 0.66);
  vec3 metalF = metal + (1.0 - metal) * pow(1.0 - hv, 5.0);
  float satin = 0.0105 + wide;                      // roughness about 0.32
  vec3 top = metalF * (studio(r, 5.0, valley) + ggx(n, l, v, satin) * key) + 0.07 * lit;
  // The bare film's surface: a sharp glint and the room, faintly.
  float glass = clamp(0.0001 + wide, 0.0006, 1.0);
  float filmF = 0.059 + 0.941 * pow(1.0 - hv, 5.0);
  vec3 sheen = vec3(min(filmF * ggx(n, l, v, glass) * key, 2.0) + (0.059 + 0.941 * pow(1.0 - nv, 5.0)) * studio(r, 40.0, valley) * 0.5);
  // Under the film: the mirror of the other ply's silver, or the book below.
  float mirror = clamp(0.0012 + wide, 0.0012, 1.0); // roughness about 0.19
  vec3 behindMirror = T2 * (metalF * (studio(r, 14.0, valley) + ggx(n, l, v, mirror) * key) + 0.05 * lit);
  vec3 behindBook = T2 * T2 * 0.5 * lit;
  vec3 through = T2 * mix(behindBook, behindMirror, under);
  // A leaf lit from behind glows red through the film.
  float back = uTransmit > 0.0005 ? max(-dot(n, l), 0.0) : 0.0;
  through += back * uKey * T * (1.0 - under) * 1.4;
  vec3 c = mix(sheen + through, top, silver);
  c = shoulder(c * uExposure);
  return vec4(toSRGB(c) * coverage, coverage);
}
void main() {
  // Analytic edge coverage (the canvas has no MSAA): about one pixel of fade
  // inside the fore-edge (s = 1) and the head and foot (v = 0, 1). Never at
  // the spine (s = 0), where the page runs on into the binding and a fade
  // would open a seam in the gutter. uInset moves the fade inwards on a stack
  // whose top leaf still lies over it, so the two edges never add up.
  float coverage = clamp(pixelsTo(1.0 - vUV.x, vUV.x) - uInset, 0.0, 1.0)
                 * clamp(pixelsTo(min(vUV.y, 1.0 - vUV.y), vUV.y) - uInset, 0.0, 1.0);
  vec3 n = normalize(vNormal) * uNormalSign;
  float s = vUV.x;
  vec2 uv = vec2(uFlipU > 0.5 ? 1.0 - s : s, vUV.y);
  vec3 art = artwork(uFace, uv, uFaceCrop, uFaceFit).rgb;
  if (uFilm > 0.5) { outColor = filmShade(art, uv, n, s, coverage); return; }
  // Ink sinking into an absorbent sheet spreads, so tints print darker (dot
  // gain). The spread itself, about a tenth of a millimetre, is under a texel.
  art = 1.0 - min(vec3(1.0), (1.0 - art) * (1.0 + uSpread * 0.5 * art));
  // Ink coverage from the printed value: unprinted paper is 0.
  float ink = clamp((1.0 - luma(art)) * 1.04, 0.0, 1.0);
  // Fused toner lies on the sheet as a film, and what makes it gloss is how
  // much toner is down, not how dark the print looks: a solid of any toner (a
  // yellow too) covers the paper, and a rich black, four toners deep, is the
  // thickest film. With uToner 0 (ink in the paper) film is exactly ink.
  float cover = clamp((1.0 - min(min(art.r, art.g), art.b)) * 1.1, 0.0, 1.0);
  float pile = clamp((3.0 - art.r - art.g - art.b) / 3.0, 0.0, 1.0);
  float film = mix(ink, cover * (0.7 + 0.3 * pile), uToner);
  // Paper fibre: mipmapped unit normals in RGB, formation in A. The averaged
  // normal shortens where fibres are too fine to resolve; that lost length is
  // returned as roughness (Toksvig), so grain never sparkles at a distance.
  vec4 fibre = texture(uFiber, vec2(vUV.x, vUV.y * uAspect) * uFiberScale);
  // Look-through: thin places in a cloudy formation pass more light and more
  // of the reverse print, dense flocs and strands less. Exactly 1 on stocks
  // with an even formation (uFormation 0).
  float cloud = 1.0 + uFormation * (0.5 - fibre.a) * 1.6;
  vec3 printed = toLinear(art);
  printed = mix(vec3(luma(printed)), printed, uInkSaturation);
  printed = uInkBlack + (1.0 - uInkBlack) * printed;
  // The deepest pits of a rough sheet lie out of the ink's reach (uMarks G):
  // there a solid shows bare paper. Its specks (uMarks R) darken the sheet
  // wherever nothing covers them (below).
  vec4 marks = texture(uMarks, vec2(vUV.x, vUV.y * uAspect) * uFiberScale);
  float reach = 1.0 - uPits * marks.g;
  printed = mix(vec3(1.0), printed, reach);
  ink *= reach; film *= reach;
  float reverseInk = 0.0;
  if (uShowThrough > 0.0005 || uTransmit > 0.0005) {
    vec3 reverse = toLinear(artwork(uReverse, vec2(1.0 - uv.x, uv.y), uReverseCrop, uReverseFit).rgb);
    reverseInk = 1.0 - luma(reverse);
  }
  printed *= 1.0 - uShowThrough * cloud * reverseInk * (1.0 - 0.7 * ink);
  vec3 albedo = printed * uTint;
  albedo *= 1.0 - uFlecks * marks.r * (1.0 - ink) * vec3(0.8, 0.84, 0.92);

  vec3 fn = fibre.rgb * 2.0 - 1.0;
  float fl = max(length(fn), 1e-3);
  // Fused toner flows into the fibre and levels it: under a toner film the
  // sheen is a smooth satin, not the sheet's tooth (which, at the mirror
  // angle, read as canvas or a hammered sheet over every dark area). Exactly
  // 1 with uToner 0, so ink-in-paper stocks are unchanged.
  float level = 1.0 - 0.85 * uToner * film;
  float g = uGrain * (1.0 - 0.65 * film) * level;
  albedo *= 1.0 + (fibre.a - 0.5) * uGrain * 0.08 * (1.0 - film);
  vec3 dp1 = dFdx(vWorld), dp2 = dFdy(vWorld);
  vec2 duv1 = dFdx(vUV), duv2 = dFdy(vUV);
  vec3 dp2perp = cross(dp2, n), dp1perp = cross(n, dp1);
  vec3 t = dp2perp * duv1.x + dp1perp * duv2.x;
  vec3 b = dp2perp * duv1.y + dp1perp * duv2.y;
  float frameScale = inversesqrt(max(max(dot(t, t), dot(b, b)), 1e-20));
  // Cockle: a thin sheet off a laser's fuser, or wetted by ink, waves gently,
  // three to five centimetres from crest to crest. Attached to the page.
  vec2 q = vec2(vUV.x, vUV.y * uAspect) * 20.0;
  vec2 wave = vec2(sin(q.x * 1.3 + 1.6 * sin(q.y * 0.7)) + 0.5 * sin(q.x * 2.3 - q.y * 1.1),
                   sin(q.y * 1.1 + 1.4 * sin(q.x * 0.8)) + 0.5 * sin(q.y * 2.1 + q.x * 0.9));
  vec3 detail = normalize(vec3(fn.xy / fl * g * 0.9 + uCockle * 0.06 * wave, 1.0));
  vec3 np = normalize(mat3(t * frameScale, b * frameScale, n) * detail);
  if (dot(np, n) < 0.2) np = n;

  vec3 v = normalize(uEye - vWorld);
  vec3 l = uLight;
  float ndl = dot(np, l);
  float shadow = uReceive > 0.5 ? leafShadow(vWorld) : 0.0;
  // The binding valley sees less of the room.
  float valley = 1.0 - uSpineShade * 0.42 * exp(-s / 0.05);
  float hemisphere = 0.62 + 0.38 * np.z;
  vec3 diffuse = albedo * (uAmbient * hemisphere * valley + uKey * max(ndl, 0.0) * (1.0 - shadow));
  // Light through a thin leaf lit from behind, carrying the reverse print.
  float behind = max(-dot(n, l), 0.0);
  diffuse += uTransmit * cloud * behind * uKey * uTint * (1.0 - 0.85 * reverseInk) * (1.0 - 0.6 * ink);

  // Broad GGX lobe: a softbox on paper, not a point light on plastic.
  // What the formation still leaves under the film is a soft gloss mottle,
  // millimetres across, in the gloss rather than in the relief.
  float rough = clamp(uRoughness - uInkGloss * film * 0.32 + uToner * film * (fibre.a - 0.5) * 0.22, 0.12, 1.0);
  float a2 = rough * rough; a2 *= a2;
  a2 += uGrain * uGrain * 0.81 * (1.0 - fl) / fl * level;
  vec3 dn1 = dFdx(n), dn2 = dFdy(n);
  a2 += min(2.0 * (dot(dn1, dn1) + dot(dn2, dn2)), 0.18);
  a2 = clamp(a2 + uSoftness * 0.02, 0.002, 1.0);
  vec3 h = normalize(l + v);
  float nh = max(dot(np, h), 0.0), nv = max(dot(np, v), 1e-3), nl = max(ndl, 0.0);
  float d = a2 / (PI * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
  float vis = 0.5 / (nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2) + 1e-4);
  float f0 = 0.035 + 0.03 * uInkGloss * film;
  float fresnel = f0 + (1.0 - f0) * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  float spec = min(d * vis * fresnel * nl * uKey * uSpecular * (1.0 - shadow), 0.4);

  vec3 c = shoulder((diffuse + spec) * uExposure);
  if (uSeeThrough > 0.0005) {
    // A see-through sheet (rice paper) shows the page it lies on, drawn just
    // before it: the light crosses the sheet twice, so that page comes back at
    // uSeeThrough of its brightness, less where either face of the sheet is
    // printed (ink stops the light) and where its fibre lies dense, more in its
    // thin places. Lifted off that page the light spreads out before it comes
    // back, so within a few millimetres the page fades into an even glow. On
    // their own the thin places are darker and the strands whiter; over a
    // light page the two nearly cancel, so the sheet's own share is pushed
    // past that, most for the strands, to keep them and its clouds in sight.
    float pass = clamp(uSeeThrough * cloud * (1.0 - ink) * (1.0 - reverseInk), 0.0, 0.95);
    float touch = exp(-max(vWorld.z - uRest, 0.0) / 0.008) * (vWorld.x < 0.0 ? uUnder.x : uUnder.y);
    // What comes back through the sheet without a page to show: lifted off
    // it, that page's light spread into a glow; on the bare table (whatever
    // lies behind the canvas is not the table), a light table's.
    vec3 own = toSRGB(c * (1.0 + 1.3 * max(1.0 - cloud, 0.0) - 0.6 * max(cloud - 1.0, 0.0))) + pass * (1.0 - touch) * 0.85 * uExposure;
    float keep = pass * touch;
    // Premultiplied: alpha is what the sheet hides of the page under it.
    outColor = vec4(min(own, vec3(1.0 - keep)) * coverage, (1.0 - keep) * coverage);
    return;
  }
  // Premultiplied, drawn with ONE, ONE_MINUS_SRC_ALPHA over the table.
  outColor = vec4(toSRGB(c) * coverage, coverage);
}`,be=`${K}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform vec3 uTint;
uniform float uLeaves, uKey, uAmbient, uExposure;
${he}
${ge}
void main() {
  vec3 n = normalize(vNormal);
  float f = vUV.y * uLeaves;
  float w = fwidth(f);
  float lines = mix(0.5 + 0.5 * cos(6.2831853 * f), 0.5, smoothstep(0.3, 0.7, w));
  vec3 albedo = uTint * (0.8 + 0.1 * lines) * (0.9 + 0.1 * vUV.y);
  float shadow = leafShadow(vWorld);
  vec3 c = albedo * (uAmbient * (0.62 + 0.38 * n.z) + uKey * max(dot(n, uLight), 0.0) * (1.0 - shadow));
  outColor = vec4(toSRGB(shoulder(c * uExposure)), 1.0);
}`,Te=`${K}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform vec2 uSides;
uniform float uBookHeight, uSoftness, uAspect;
${he}
float box(vec2 p, vec4 r, float blur) {
  vec2 lo = smoothstep(vec2(r.x, r.z) - blur, vec2(r.x, r.z) + blur, p);
  vec2 hi = 1.0 - smoothstep(vec2(r.y, r.w) - blur, vec2(r.y, r.w) + blur, p);
  return lo.x * hi.x * lo.y * hi.y;
}
void main() {
  vec2 p = vWorld.xy;
  float h = uAspect * 0.5;
  vec4 left = vec4(-1.0, 0.0, -h, h), right = vec4(0.0, 1.0, -h, h);
  vec2 away = -uLight.xy / uLight.z * (uBookHeight + 0.02);
  float blur = mix(0.02, 0.07, uSoftness);
  float drop = (uSides.x * box(p - away, left, blur) + uSides.y * box(p - away, right, blur)) * 0.2;
  float rim = (uSides.x * box(p, left + vec4(-0.003, 0.003 * (1.0 - uSides.y), -0.003, 0.003), 0.006)
             + uSides.y * box(p, right + vec4(-0.003 * (1.0 - uSides.x), 0.003, -0.003, 0.003), 0.006)) * 0.32;
  float a = max(max(drop, rim), leafShadow(vec3(p, 0.0)) * 0.85);
  outColor = vec4(vec3(0.11, 0.1, 0.085) * a, a);
}`,Me=`${K}
in vec3 aPosition;
uniform vec3 uLight;
uniform vec2 uMaskMin, uMaskSize;
uniform float uMaskZ, uRest;
out float vHeight;
out float vLift;
void main() {
  vec2 q = aPosition.xy - uLight.xy / uLight.z * aPosition.z;
  vHeight = aPosition.z / uMaskZ;
  vLift = aPosition.z - uRest;
  gl_Position = vec4((q - uMaskMin) / uMaskSize * 2.0 - 1.0, 0.0, 1.0);
}`,ke=`${K}
in float vHeight;
in float vLift;
out vec4 outColor;
void main() {
  float lifted = smoothstep(${re.toFixed(4)}, ${ne.toFixed(4)}, vLift);
  outColor = vec4(lifted, clamp(vHeight, 0.0, 1.0) * lifted, 0.0, 1.0);
}`;var Ae=1024*1024,Ue=10,De=112*Ae,Ce=4,Ge=2,Ne=48*Ae,Y=512,we=[64,26],ye={pulp:{size:256,scale:4.2,make:x(s=>Xe(s),"make")},kozo:{size:512,scale:2.1,make:x(s=>Ve(s),"make")},groundwood:{size:512,scale:2.1,make:x(s=>qe(s),"make")},rice:{size:512,scale:2.1,make:x(s=>We(s),"make")}},ue=new Map,Oe=x(s=>s<=.04045?s/12.92:((s+.055)/1.055)**2.4,"linear");function Ee(s,t,o){let e=s.createShader(t);if(s.shaderSource(e,o),s.compileShader(e),!s.getShaderParameter(e,s.COMPILE_STATUS)){let r=s.getShaderInfoLog(e);throw s.deleteShader(e),new Error(r||"Paper shader could not compile")}return e}x(Ee,"compile");function J(s,t,o,e){let r=Ee(s,s.VERTEX_SHADER,t),n=Ee(s,s.FRAGMENT_SHADER,o),a=s.createProgram();if(s.attachShader(a,r),s.attachShader(a,n),s.linkProgram(a),s.deleteShader(r),s.deleteShader(n),!s.getProgramParameter(a,s.LINK_STATUS)){let l=s.getProgramInfoLog(a);throw s.deleteProgram(a),new Error(l||"Paper shader could not link")}return{handle:a,u:Object.fromEntries(e.map(l=>[l,s.getUniformLocation(a,`u${l}`)])),a:["Position","Normal","UV"].map(l=>s.getAttribLocation(a,`a${l}`))}}x(J,"program");function Fe(s,t,o,e){if(!s||!t)return[1,1];let r=t/(s*(o?.[1]||1));return r>e?[e/r,1]:[1,r/e]}x(Fe,"pageTextureFit");function Xe(s=256){let t=new Float32Array(s*s),o=2402396455,e=x(()=>(o=Math.imul(o,1664525)+1013904223>>>0,o/4294967296),"random"),r=x((n,a)=>(a%s+s)%s*s+(n%s+s)%s,"at");for(let[n,a]of[[8,.5],[16,.32],[32,.2],[64,.12]]){let l=Array.from({length:n*n},e),i=x((h,u)=>l[(u%n+n)%n*n+(h%n+n)%n],"g");for(let h=0;h<s;h++)for(let u=0;u<s;u++){let f=u/s*n,d=h/s*n,c=Math.floor(f),p=Math.floor(d),v=f-c,b=d-p;v=v*v*(3-2*v),b=b*b*(3-2*b);let M=(i(c,p)*(1-v)+i(c+1,p)*v)*(1-b)+(i(c,p+1)*(1-v)+i(c+1,p+1)*v)*b;t[h*s+u]+=(M-.5)*a}}for(let n=0;n<s*s/5;n++){let a=e()*s,l=e()*s,i=(e()-.5)*1.4,h=3+e()*10,u=(e()-.5)*.35;for(let f=0;f<h;f++)t[r(Math.round(a+Math.cos(i)*f),Math.round(l+Math.sin(i)*f))]+=u*Math.sin(Math.PI*(f+.5)/h)}return z(t,s)}x(Xe,"makePaperFibre");function Ve(s=512){let t=new Float32Array(s*s),o=new Float32Array(s*s),e=1563181495,r=x(()=>(e=Math.imul(e,1664525)+1013904223>>>0,e/4294967296),"random"),n=x((l,i)=>(i%s+s)%s*s+(l%s+s)%s,"at"),a=x((l,i,h,u=1)=>{let f=Math.floor(l),d=Math.floor(i),c=l-f,p=i-d;for(let[v,b]of[[n(f,d),(1-c)*(1-p)],[n(f+1,d),c*(1-p)],[n(f,d+1),(1-c)*p],[n(f+1,d+1),c*p]])t[v]+=h*b*u,o[v]+=h*b},"splat");for(let[l,i]of[[4,.34],[8,.3],[16,.18],[32,.1],[64,.05]]){let h=Array.from({length:l*l},r),u=x((f,d)=>h[(d%l+l)%l*l+(f%l+l)%l],"g");for(let f=0;f<s;f++)for(let d=0;d<s;d++){let c=d/s*l,p=f/s*l,v=Math.floor(c),b=Math.floor(p),M=c-v,k=p-b;M=M*M*(3-2*M),k=k*k*(3-2*k);let m=(u(v,b)*(1-M)+u(v+1,b)*M)*(1-k)+(u(v,b+1)*(1-M)+u(v+1,b+1)*M)*k;t[f*s+d]+=(m-.5)*i,o[f*s+d]+=(m-.5)*i}}for(let l=0;l<s*s/8;l++){let i=r()*s,h=r()*s,u=(r()-.5)*1.6,f=2+r()*7,d=(r()-.5)*.24;for(let c=0;c<f;c++)a(i+Math.cos(u)*c,h+Math.sin(u)*c,d*Math.sin(Math.PI*(c+.5)/f))}for(let l=0;l<s*s/200;l++){let i=r()*s,h=r()*s,u=(r()-.5)*2.6,f=25+r()*75,d=.08+r()*.18,c=(r()-.5)*.024;for(let p=0;p<f;p++)a(i,h,d*Math.sqrt(Math.max(0,Math.sin(Math.PI*(p+.5)/f))),.45),i+=Math.cos(u),h+=Math.sin(u),u+=c+(r()-.5)*.035}for(let l of[t,o]){let i=0;for(let h of l)i+=h;i/=l.length;for(let h=0;h<l.length;h++)l[h]-=i}return z(t,s,o)}x(Ve,"makeKozoFibre");function qe(s=512){let t=s*s,o=new Float32Array(t),e=new Float32Array(t),r=new Float32Array(t),n=1000216517,a=x(()=>(n=Math.imul(n,1664525)+1013904223>>>0,n/4294967296),"random"),l=x(c=>(c%s+s)%s,"wrap"),i=x((c,p,v,b,M,k=0)=>{let m=Math.floor(c),w=Math.floor(p),F=c-m,_=p-w,L=l(m),U=l(m+1),E=l(w)*s,S=l(w+1)*s,B=(1-F)*(1-_),T=F*(1-_),R=(1-F)*_,g=F*_;o[E+L]+=v*b*B,o[E+U]+=v*b*T,o[S+L]+=v*b*R,o[S+U]+=v*b*g,e[E+L]+=v*M*B,e[E+U]+=v*M*T,e[S+L]+=v*M*R,e[S+U]+=v*M*g,k&&(r[E+L]+=k*B,r[E+U]+=k*T,r[S+L]+=k*R,r[S+U]+=k*g)},"splat");for(let[c,p,v,b]of[[8,.08,.04,1],[16,.18,.06,1],[32,.2,.1,.9],[64,.1,.3,.55],[128,.05,.85,.25],[256,.045,1,.15]]){let M=new Float32Array(c*c);for(let k=0;k<M.length;k++)M[k]=a()-.5;for(let k=0;k<s;k++){let m=k/s*c,w=Math.floor(m),F=m-w;F=F*F*(3-2*F);let _=w%c*c,L=(w+1)%c*c;for(let U=0;U<s;U++){let E=U/s*c,S=Math.floor(E),B=E-S;B=B*B*(3-2*B);let T=S%c,R=(S+1)%c,g=(M[_+T]*(1-B)+M[_+R]*B)*(1-F)+(M[L+T]*(1-B)+M[L+R]*B)*F;o[k*s+U]+=g*p*v,e[k*s+U]+=g*p*b}}}for(let c=0;c<t/5;c++){let p=a()*s,v=a()*s,b=(a()-.5)*2.2,M=3+a()*9,k=(a()-.5)*.26,m=(a()-.5)*.6;for(let w=0;w<M;w++)i(p,v,k*Math.max(0,Math.sin(Math.PI*(w+.5)/M)),.75,.45),p+=Math.cos(b),v+=Math.sin(b),b+=m/M}for(let c=0;c<t;c++)o[c]+=(a()-.5)*.07;for(let c=0;c<t/7e3;c++){let p=a()*s,v=a()*s,b=(a()-.5)*2,M=10+a()*10,k=.1+a()*.08,m=.1+a()*.14;for(let w=0;w<M;w++){let F=Math.sqrt(Math.max(0,Math.sin(Math.PI*(w+.5)/M)));i(p,v,k*F,.8,.6,m*F),p+=Math.cos(b),v+=Math.sin(b),b+=(a()-.5)*.08}}for(let c=0;c<t/9e3;c++){let p=a()*s,v=a()*s,b=.45+a()*.4,M=.4+a()*.8;for(let k=-2;k<=2;k++)for(let m=-2;m<=2;m++){let w=Math.max(0,1-Math.hypot(m,k)/(M+.5));w>0&&i(p+m,v+k,.02*w,1,1,b*w)}}for(let c of[o,e]){let p=0;for(let v=0;v<t;v++)p+=c[v];p/=t;for(let v=0;v<t;v++)c[v]-=p}let h=Float32Array.from(o).sort(),u=h[Math.floor(t*.015)],f=h[Math.floor(t*.04)],d=new Uint8Array(t*4);for(let c=0;c<t;c++){let p=Math.min(1,Math.max(0,(f-o[c])/(f-u)));d[c*4]=Math.round(Math.min(1,r[c])*255),d[c*4+1]=Math.round(p*p*(3-2*p)*255),d[c*4+3]=255}return{fibre:z(o,s,e),marks:d}}x(qe,"makeGroundwoodFibre");function We(s=512){let t=s*s,o=new Float32Array(t),e=new Float32Array(t),r=1779033703,n=x(()=>(r=Math.imul(r,1664525)+1013904223>>>0,r/4294967296),"random"),a=x(i=>(i%s+s)%s,"wrap"),l=x((i,h,u,f)=>{let d=Math.floor(i),c=Math.floor(h),p=i-d,v=h-c,b=a(d),M=a(d+1),k=a(c)*s,m=a(c+1)*s,w=(1-p)*(1-v),F=p*(1-v),_=(1-p)*v,L=p*v;o[k+b]+=u*f*w,o[k+M]+=u*f*F,o[m+b]+=u*f*_,o[m+M]+=u*f*L,e[k+b]+=u*w,e[k+M]+=u*F,e[m+b]+=u*_,e[m+M]+=u*L},"splat");for(let[i,h,u]of[[4,.14,.2],[8,.22,.2],[16,.16,.25],[32,.09,.4],[64,.05,.6]]){let f=new Float32Array(i*i);for(let d=0;d<f.length;d++)f[d]=n()-.5;for(let d=0;d<s;d++){let c=d/s*i,p=Math.floor(c),v=c-p;v=v*v*(3-2*v);let b=p%i*i,M=(p+1)%i*i;for(let k=0;k<s;k++){let m=k/s*i,w=Math.floor(m),F=m-w;F=F*F*(3-2*F);let _=w%i,L=(w+1)%i,U=(f[b+_]*(1-F)+f[b+L]*F)*(1-v)+(f[M+_]*(1-F)+f[M+L]*F)*v;o[d*s+k]+=U*h*u,e[d*s+k]+=U*h}}}for(let i=0;i<t/10;i++){let h=n()*s,u=n()*s,f=n()*Math.PI*2,d=2+n()*6,c=(n()-.5)*.14;for(let p=0;p<d;p++)l(h,u,c*Math.sin(Math.PI*(p+.5)/d),.6),h+=Math.cos(f),u+=Math.sin(f)}for(let i=0;i<t/1300;i++){let h=n()*s,u=n()*s,f=n()*Math.PI*2,d=(n()-.5)*.05,c=40+n()*110,p=.18+n()*.2;for(let v=0;v<c;v++)l(h,u,p*Math.sqrt(Math.max(0,Math.sin(Math.PI*(v+.5)/c))),.12),h+=Math.cos(f),u+=Math.sin(f),d+=(n()-.5)*.03,d*=.97,f+=d}for(let i of[o,e]){let h=0;for(let u=0;u<t;u++)h+=i[u];h/=t;for(let u=0;u<t;u++)i[u]-=h}return z(o,s,e)}x(We,"makeRiceFibre");function z(s,t,o=s){let e=x((a,l)=>(l%t+t)%t*t+(a%t+t)%t,"at"),r=new Uint8Array(t*t*4),n=x(a=>Math.round(Math.min(1,Math.max(0,a))*255),"byte");for(let a=0;a<t;a++)for(let l=0;l<t;l++){let i=(s[e(l+1,a)]-s[e(l-1,a)])*2.2,h=(s[e(l,a+1)]-s[e(l,a-1)])*2.2,u=Math.hypot(i,h,1),f=(a*t+l)*4;r[f]=n(.5-i/u*.5),r[f+1]=n(.5-h/u*.5),r[f+2]=n(.5+.5/u),r[f+3]=n(.5+o[a*t+l]*.9)}return r}x(z,"fibreBytes");function Re(s,t,o,e=De/Ue){let r=Math.min(1,o/Math.max(s,t),Math.sqrt(e/(s*t*4*4/3)));return[Math.max(1,Math.floor(s*r)),Math.max(1,Math.floor(t*r))]}x(Re,"artworkSize");var Se=class{static{x(this,"PaperRenderer")}constructor(t,{resolveUrl:o,invalidate:e,onError:r}){Object.assign(this,{canvas:t,resolveUrl:o,invalidate:e,onError:r}),this.textures=new Map,this.urls=new Map,this.detail=new Map,this.detailUrls=new Map,this.detailClock=0,this.detailLimit=globalThis.matchMedia?.("(pointer: coarse)").matches?Ge:Ce,this.queue=[],this.destroyed=!1,this.size={width:0,height:0},this.stats={drawCalls:0,triangles:0,textureBytes:0,loadedTextures:0,pendingTextures:0,maskPasses:0,pixels:0,ready:!1,cpuMs:0},this.maskPasses=0,this.totalUploads=0;let n=t.getContext("webgl2",{alpha:!0,antialias:!1,premultipliedAlpha:!0,depth:!0,stencil:!1,powerPreference:"default",preserveDrawingBuffer:!1});if(!n)throw new Error("WebGL2 is unavailable");this.gl=n,this.maxTextureSize=Math.min(4096,n.getParameter(n.MAX_TEXTURE_SIZE)),this.anisotropy=n.getExtension("EXT_texture_filter_anisotropic"),this.anisotropyLevel=this.anisotropy?Math.min(16,n.getParameter(this.anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;let a=["Mask","Light","MaskMin","MaskSize","MaskOn","MaskTexel","MaskZ","Penumbra","ShadowStrength"];this.paper=J(n,Q,xe,["ViewProjection",...a,"Face","Reverse","Fiber","FaceCrop","FaceFit","ReverseCrop","ReverseFit","FiberScale","FlipU","NormalSign","Aspect","Tint","Eye","Grain","Roughness","InkGloss","ShowThrough","InkBlack","InkSaturation","Formation","Toner","Marks","Flecks","Pits","Spread","Key","Ambient","Specular","Exposure","SpineShade","Receive","Transmit","Softness","Inset","Film","SeeThrough","Rest","Under","Cockle"]),this.edge=J(n,Q,be,["ViewProjection",...a,"Tint","Leaves","Key","Ambient","Exposure"]),this.floor=J(n,Q,Te,["ViewProjection",...a,"Sides","BookHeight","Softness","Aspect"]),this.mask=J(n,Me,ke,["Light","MaskMin","MaskSize","MaskZ","Rest"]),this.vao=n.createVertexArray(),n.bindVertexArray(this.vao),n.enable(n.DEPTH_TEST),n.depthFunc(n.LEQUAL),this.blank=this.makeTexture(),n.texImage2D(n.TEXTURE_2D,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,new Uint8Array([255,255,255,255])),this.fibres=new Map,this.fibreTexture("pulp"),this.createMask(),this.leafGrid=ie(...we),this.leafBuffer=this.createBuffer(this.leafGrid,n.DYNAMIC_DRAW),this.stackBuffers=new Map;let l={vertices:new Float32Array([-9,-9,0,0,0,1,0,0,9,-9,0,0,0,1,1,0,-9,9,0,0,0,1,0,1,9,9,0,0,0,1,1,1]),indices:new Uint16Array([0,1,2,1,3,2])};this.floorBuffer=this.createBuffer(l,n.STATIC_DRAW)}makeTexture(t=!1){let o=this.gl,e=o.createTexture();return o.bindTexture(o.TEXTURE_2D,e),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,t?o.LINEAR_MIPMAP_LINEAR:o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),t&&this.anisotropy&&o.texParameterf(o.TEXTURE_2D,this.anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,this.anisotropyLevel),e}fibreTexture(t){let o=Object.hasOwn(ye,t)?t:"pulp",e=this.fibres.get(o);if(!e){let r=this.gl,n=ye[o];ue.has(o)||ue.set(o,n.make(n.size));let a=ue.get(o),l=x(i=>{let h=this.makeTexture(!0);return r.texImage2D(r.TEXTURE_2D,0,r.RGBA,n.size,n.size,0,r.RGBA,r.UNSIGNED_BYTE,i),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_S,r.REPEAT),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_T,r.REPEAT),r.generateMipmap(r.TEXTURE_2D),h},"upload");r.activeTexture(r.TEXTURE2),e={texture:l(a.fibre??a),marks:a.marks?l(a.marks):null,scale:n.scale},this.fibres.set(o,e)}return e}createMask(){let t=this.gl;this.maskTexture=this.makeTexture(!0),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,Y,Y,0,t.RGBA,t.UNSIGNED_BYTE,null),t.generateMipmap(t.TEXTURE_2D),this.maskFramebuffer=t.createFramebuffer(),t.bindFramebuffer(t.FRAMEBUFFER,this.maskFramebuffer),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,this.maskTexture,0),this.maskAvailable=t.checkFramebufferStatus(t.FRAMEBUFFER)===t.FRAMEBUFFER_COMPLETE,t.bindFramebuffer(t.FRAMEBUFFER,null)}createBuffer(t,o){let e=this.gl,r=e.createBuffer(),n=e.createBuffer();return e.bindBuffer(e.ARRAY_BUFFER,r),e.bufferData(e.ARRAY_BUFFER,t.vertices,o),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,n),e.bufferData(e.ELEMENT_ARRAY_BUFFER,t.indices,e.STATIC_DRAW),{vbo:r,ibo:n,count:t.indices.length,key:""}}updateBuffer(t,o){let e=this.gl;e.bindBuffer(e.ARRAY_BUFFER,t.vbo),e.bufferSubData(e.ARRAY_BUFFER,0,o.vertices)}deleteBuffer(t){this.gl.deleteBuffer(t.vbo),this.gl.deleteBuffer(t.ibo)}stackMesh(t,o,e){let r=[t.side,t.top,t.rise,t.base,t.leaves,o].join("/"),n=this.stackBuffers.get(t.side);if(n?.key===r)return n;n&&(this.deleteBuffer(n.top),this.deleteBuffer(n.edges));let a=se({side:t.side,aspect:o,mech:e,rise:t.rise,base:t.base}),l=le(ie(...we),a),i=pe(a,t.top,t.leaves);return n={key:r,top:this.createBuffer(l,this.gl.STATIC_DRAW),edges:this.createBuffer(i,this.gl.STATIC_DRAW)},this.stackBuffers.set(t.side,n),n}url(t){return t?.src?(this.urls.has(t.src)||this.urls.set(t.src,this.resolveUrl(t.src)),this.urls.get(t.src)):null}entry(t){return this.textures.get(this.url(t))}texture(t){return this.detailEntry(t)?.texture||this.entry(t)?.texture||this.blank}detailUrl(t){return t?.hd?(this.detailUrls.has(t.hd)||this.detailUrls.set(t.hd,this.resolveUrl(t.hd)),this.detailUrls.get(t.hd)):null}detailEntry(t){let o=this.detailUrl(t),e=o&&this.detail.get(o);return e?.state==="ready"?e:null}prepareDetail(t,o=!0){let e=new Set(t.map(h=>this.detailUrl(h)).filter(Boolean)),r=++this.detailClock;for(let h of e){let u=this.detail.get(h);u||(u={state:"queued",texture:null,image:null,width:0,height:0,bytes:0,used:r},this.detail.set(h,u)),u.used=r}let n=[...this.detail].filter(([h])=>!e.has(h)).sort((h,u)=>h[1].used-u[1].used);for(;this.detail.size>this.detailLimit&&n.length;)this.removeDetail(...n.shift());let l=[...this.detail.values()].some(h=>h.state==="loading")?null:[...this.detail].find(([h,u])=>e.has(h)&&u.state==="queued");l&&this.loadDetail(...l);let i=o&&[...this.detail.values()].find(h=>h.state==="decoded");i?this.uploadDetail(i):!o&&[...this.detail.values()].some(h=>h.state==="decoded")&&this.invalidate()}loadDetail(t,o){o.state="loading";let e=o.image=new Image;/^(data|blob):/.test(t)||(e.crossOrigin="anonymous"),e.decoding="async",e.src=t,e.decode().then(()=>{this.destroyed||this.detail.get(t)!==o||(o.width=e.naturalWidth,o.height=e.naturalHeight,o.state="decoded",this.invalidate())},()=>{this.destroyed||this.detail.get(t)!==o||(o.state="failed",o.image=null)})}uploadDetail(t){let o=this.gl;try{let[e,r]=Re(t.width,t.height,this.maxTextureSize,Ne),n=t.image;if(e!==t.width||r!==t.height){let a=document.createElement("canvas");a.width=e,a.height=r;let l=a.getContext("2d");l.imageSmoothingQuality="high",l.drawImage(n,0,0,e,r),n=a}if(o.activeTexture(o.TEXTURE0),t.texture=this.makeTexture(!0),o.pixelStorei(o.UNPACK_FLIP_Y_WEBGL,!1),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texImage2D(o.TEXTURE_2D,0,o.RGBA8,o.RGBA,o.UNSIGNED_BYTE,n),o.generateMipmap(o.TEXTURE_2D),o.getError()!==o.NO_ERROR)throw new Error("Detail texture upload failed");t.width=e,t.height=r,t.bytes=Math.ceil(e*r*4*4/3),t.state="ready"}catch{t.texture&&o.deleteTexture(t.texture),t.texture=null,t.state="failed"}finally{t.image=null}this.invalidate()}removeDetail(t,o){o.image&&(o.image.src=""),o.texture&&this.gl.deleteTexture(o.texture),this.detail.delete(t)}removeTexture(t,o){o.image&&(o.image.onload=null,o.image.onerror=null,o.image.src=""),o.texture&&this.gl.deleteTexture(o.texture),this.textures.delete(t)}prepareTextures(t,o){let e=new Map;for(let a of[...t,...o]){let l=this.url(a);l&&!e.has(l)&&e.set(l,a)}let r=new Set(t.map(a=>this.url(a)).filter(Boolean)).size,n=new Map([...e].slice(0,Math.max(Ue,r)));for(let[a,l]of this.textures)n.has(a)||this.removeTexture(a,l);for(let[a,l]of n)this.textures.has(a)||this.textures.set(a,{page:l,state:"queued",texture:null,width:0,height:0,bytes:0});this.queue=[...n.keys()],this.pump()}pump(){if(this.destroyed)return;let t=[...this.textures.values()].filter(o=>o.state==="loading").length;for(let o of this.queue){if(t>=3)break;let e=this.textures.get(o);if(!e||e.state!=="queued")continue;t++,e.state="loading";let r=e.image=new Image;/^(data|blob):/.test(o)||(r.crossOrigin="anonymous"),r.decoding="async",r.src=o,r.decode().then(()=>{this.destroyed||this.textures.get(o)!==e||(e.width=r.naturalWidth,e.height=r.naturalHeight,e.state="decoded",this.invalidate())},()=>{this.destroyed||this.textures.get(o)!==e||(e.state="failed",e.image=null,this.onError(e.page),this.pump(),this.invalidate())})}}uploadOne(t){let o=this.gl,r=[...t.map(n=>this.url(n)),...this.queue].map(n=>this.textures.get(n)).find(n=>n?.state==="decoded");if(r){try{let[n,a]=Re(r.width,r.height,this.maxTextureSize),l=r.image;if(n!==r.width||a!==r.height){let i=document.createElement("canvas");i.width=n,i.height=a;let h=i.getContext("2d");h.imageSmoothingQuality="high",h.drawImage(l,0,0,n,a),l=i}if(o.activeTexture(o.TEXTURE0),r.texture=this.makeTexture(!0),o.pixelStorei(o.UNPACK_FLIP_Y_WEBGL,!1),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texImage2D(o.TEXTURE_2D,0,o.RGBA8,o.RGBA,o.UNSIGNED_BYTE,l),o.generateMipmap(o.TEXTURE_2D),o.getError()!==o.NO_ERROR)throw new Error("Page texture upload failed");r.bytes=Math.ceil(n*a*4*4/3),r.state="ready",this.totalUploads++}catch{r.texture&&o.deleteTexture(r.texture),r.texture=null,r.state="failed",this.onError(r.page)}finally{r.image=null}this.pump(),[...this.textures.values()].some(n=>n.state==="decoded"||n.state==="loading")&&this.invalidate()}}retry(){for(let t of this.textures.values())t.state==="failed"&&(t.state="queued");this.pump(),this.invalidate()}areReady(t){return t.filter(Boolean).every(o=>!this.url(o)||["ready","failed"].includes(this.entry(o)?.state))}setSize(t,o){this.size={width:t,height:o},this.invalidate()}bind(t,o){let e=this.gl;e.useProgram(t.handle),e.bindBuffer(e.ARRAY_BUFFER,o.vbo),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,o.ibo);for(let r=0;r<4;r++)e.disableVertexAttribArray(r);t.a.forEach((r,n)=>{r<0||(e.enableVertexAttribArray(r),e.vertexAttribPointer(r,[3,3,2][n],e.FLOAT,!1,32,[0,12,24][n]))})}draw(t){this.gl.drawElements(this.gl.TRIANGLES,t.count,this.gl.UNSIGNED_SHORT,0),this.stats.drawCalls++,this.stats.triangles+=t.count/3}shadowUniforms(t,o){let e=this.gl,r=t.u;e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,this.maskTexture),e.uniform1i(r.Mask,3),e.uniform3fv(r.Light,o.light.direction),e.uniform2fv(r.MaskMin,o.mask.min),e.uniform2fv(r.MaskSize,o.mask.size),e.uniform1f(r.MaskOn,o.mask.on?1:0),e.uniform1f(r.MaskTexel,o.mask.texel),e.uniform1f(r.MaskZ,o.mask.z),e.uniform1f(r.Penumbra,o.mask.penumbra),e.uniform1f(r.ShadowStrength,o.mask.strength)}faceUniforms(t,o,e,r){let n=this.gl;n.activeTexture(n.TEXTURE0),n.bindTexture(n.TEXTURE_2D,this.texture(o)),n.activeTexture(n.TEXTURE1),n.bindTexture(n.TEXTURE_2D,this.texture(e));let a=this.detailEntry(o)||this.entry(o),l=this.detailEntry(e)||this.entry(e);n.uniform2fv(t.FaceCrop,o?.crop||[0,1]),n.uniform2fv(t.FaceFit,Fe(a?.width,a?.height,o?.crop,r)),n.uniform2fv(t.ReverseCrop,e?.crop||[0,1]),n.uniform2fv(t.ReverseFit,Fe(l?.width,l?.height,e?.crop,r))}render(t){if(this.destroyed||this.gl.isContextLost())return!1;let o=performance.now(),e=this.gl,{width:r,height:n}=this.size;if(r<1||n<1)return!1;let a=t.settings,l=t.stock,i=t.aspect,[h,u]=ve(r,n,globalThis.devicePixelRatio||1,a.quality,!!t.loupe);(this.canvas.width!==h||this.canvas.height!==u)&&(this.canvas.width=h,this.canvas.height=u);let f=[...t.stacks.flatMap(g=>[g.page,g.reverse,g.under]),...t.leaf?[t.leaf.up,t.leaf.down]:[]].filter(Boolean);this.prepareTextures(f,t.preload||[]);let d=this.totalUploads;if(this.uploadOne(f),t.detail){let y=[...t.stacks.flatMap(A=>[A.page,A.under]),...t.leaf?[t.leaf.up,t.leaf.down]:[]].filter(Boolean).filter(A=>{let I=this.entry(A);return!A.hd||I?.state!=="ready"?!1:t.detail.zoomed||t.detail.pagePixels>I.width*(A.crop?.[1]??1)*1.05});this.prepareDetail(y,this.totalUploads===d)}this.stats.drawCalls=0,this.stats.triangles=0;let c=t.camera,p=1.9,v=i/2+1.35,b=i/2+.35;t.mask={on:!1,min:[t.camera.center-p,-v],size:[p*2,v+b],texel:p*2/Y,z:1.25,penumbra:.06+a.softness*.42,strength:.42+.2*(1-a.softness)};let M=t.leaf?t.leaf.up?.paper||t.leaf.down?.paper||l:null;if(M?.seeThrough&&(t.mask.strength*=1-.6*(M.transmit??.5)),t.leafPose){let g=t.leafKey;this.leafBuffer.key!==g&&(le(this.leafGrid,t.leafPose),this.updateBuffer(this.leafBuffer,this.leafGrid),this.leafBuffer.key=g,this.maskKey="");let y=`${g}|${t.light.direction.join(",")}|${t.mask.min.join(",")}`;if(this.maskAvailable&&(t.mask.on=!0,this.maskKey!==y)){e.bindFramebuffer(e.FRAMEBUFFER,this.maskFramebuffer),e.viewport(0,0,Y,Y),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT),e.disable(e.DEPTH_TEST),e.disable(e.CULL_FACE),e.enable(e.BLEND),e.blendEquation(e.MAX),e.blendFunc(e.ONE,e.ONE),this.bind(this.mask,this.leafBuffer);let A=this.mask.u;e.uniform3fv(A.Light,t.light.direction),e.uniform2fv(A.MaskMin,t.mask.min),e.uniform2fv(A.MaskSize,t.mask.size),e.uniform1f(A.MaskZ,t.mask.z),e.uniform1f(A.Rest,t.leaf?ae(t.leaf,t.leafPose.theta):0),this.draw(this.leafBuffer),e.blendEquation(e.FUNC_ADD),e.bindFramebuffer(e.FRAMEBUFFER,null),e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,this.maskTexture),e.generateMipmap(e.TEXTURE_2D),this.maskKey=y,this.maskPasses++}}let k=this.paper,m=k.u,w=t.lighting,F=x((g=null)=>{let y=g||l,A=g||a;e.uniformMatrix4fv(m.ViewProjection,!1,c.viewProjection),this.shadowUniforms(k,t),e.uniform1i(m.Face,0),e.uniform1i(m.Reverse,1),e.uniform1i(m.Fiber,2);let I=this.fibreTexture(y.fibre);e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,I.texture),e.uniform1i(m.Marks,4),e.activeTexture(e.TEXTURE4),e.bindTexture(e.TEXTURE_2D,I.marks||this.blank),e.uniform1f(m.Flecks,I.marks?y.flecks??0:0),e.uniform1f(m.Pits,I.marks?y.pits??0:0),e.uniform1f(m.Spread,y.spread??0),e.uniform2f(m.FiberScale,I.scale,I.scale),e.uniform1f(m.Aspect,i),e.uniform3fv(m.Tint,g?g.tint.map(Oe):w.tint),e.uniform3fv(m.Eye,c.eye),e.uniform1f(m.Grain,A.grain),e.uniform1f(m.Roughness,A.roughness),e.uniform1f(m.InkGloss,A.inkGloss),e.uniform1f(m.InkBlack,y.inkBlack??.02),e.uniform1f(m.InkSaturation,y.inkSaturation??1),e.uniform1f(m.Formation,y.formation??0),e.uniform1f(m.Toner,y.toner??0),e.uniform1f(m.Film,y.film?1:0),e.uniform1f(m.SeeThrough,y.seeThrough??0),e.uniform1f(m.Rest,10),e.uniform2f(m.Under,0,0),e.uniform1f(m.Cockle,y.cockle??0),e.uniform1f(m.Key,w.key),e.uniform1f(m.Ambient,w.ambient),e.uniform1f(m.Specular,w.specular),e.uniform1f(m.Exposure,a.exposure),e.uniform1f(m.Softness,a.softness)},"paperCommon"),_=x((g,y=null)=>{let A=(y||l).back,I=y||a;A&&(e.uniform1f(m.Grain,Math.min(1,I.grain*(g?A.grain??1:1))),e.uniform1f(m.Roughness,Math.min(1,I.roughness*(g?A.roughness??1:1))))},"side"),L=x(()=>{let g=t.leaf,y=g.up?.paper||g.down?.paper||null;e.enable(e.DEPTH_TEST),e.enable(e.CULL_FACE),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA),e.enable(e.POLYGON_OFFSET_FILL),e.polygonOffset(-1,-2),e.frontFace(g.side>0?e.CCW:e.CW),this.bind(k,this.leafBuffer),F(y);let A=(y||a).showThrough*(g.cover?.2:1),I=Math.min(t.leafPose.alpha,Math.PI-t.leafPose.alpha),X=Math.max(0,1-I/.35)*Math.max(0,1-Math.abs(t.leafPose.beta)/.6);e.uniform1f(m.Receive,0),e.uniform1f(m.SpineShade,X),e.uniform1f(m.Inset,0),e.uniform1f(m.Rest,ae(g,t.leafPose.theta)),e.uniform2f(m.Under,t.stacks.some(N=>N.side<0)?1:0,t.stacks.some(N=>N.side>0)?1:0);for(let[N,P,C,G,Z]of[[e.BACK,g.up,g.down,g.side<0,1],[e.FRONT,g.down,g.up,g.side>0,-1]])e.cullFace(N),this.faceUniforms(m,P,C,i),e.uniform1f(m.FlipU,G?1:0),e.uniform1f(m.NormalSign,Z),_(G,y),e.uniform1f(m.ShowThrough,A),e.uniform1f(m.Transmit,y?.transmit??Math.min(.5,A*4)),this.draw(this.leafBuffer);e.disable(e.POLYGON_OFFSET_FILL)},"drawLeaf");e.viewport(0,0,h,u),e.clearColor(0,0,0,0),e.clearDepth(1),e.depthMask(!0),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT);let U=t.leafPose&&t.leaf?me(t.leafPose,t.leaf):null,E={[-1]:0,1:0},S={[-1]:0,1:0};for(let g of t.stacks)E[g.side]=1,S[g.side]=g.top;if(U){let g=t.leaf;for(let[y,A,I]of[[g.side,U.from,g.startTop],[-g.side,U.to,g.endTop]])S[y]=E[y]?q(S[y],I,A):I,E[y]=Math.max(E[y],A)}let B=x(g=>U?g===t.leaf.side?U.from:U.to:0,"inset");this.stats.sides=[E[-1],E[1]],e.disable(e.DEPTH_TEST),e.disable(e.CULL_FACE),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA),this.bind(this.floor,this.floorBuffer),e.uniformMatrix4fv(this.floor.u.ViewProjection,!1,c.viewProjection),this.shadowUniforms(this.floor,t),e.uniform2f(this.floor.u.Sides,E[-1],E[1]),e.uniform1f(this.floor.u.BookHeight,Math.max(E[-1]*S[-1],E[1]*S[1])),e.uniform1f(this.floor.u.Softness,a.softness),e.uniform1f(this.floor.u.Aspect,i),this.draw(this.floorBuffer),e.enable(e.DEPTH_TEST),e.enable(e.CULL_FACE);for(let g of t.stacks){let y=this.stackMesh(g,i,t.mech);e.frontFace(g.side>0?e.CCW:e.CW),e.cullFace(e.BACK);let A=this.edge;this.bind(A,y.edges),e.uniformMatrix4fv(A.u.ViewProjection,!1,c.viewProjection),this.shadowUniforms(A,t),e.uniform3fv(A.u.Tint,w.tint),e.uniform1f(A.u.Leaves,g.leaves),e.uniform1f(A.u.Key,w.key),e.uniform1f(A.u.Ambient,w.ambient),e.uniform1f(A.u.Exposure,a.exposure),this.draw(y.edges);for(let I of g.under?[g.under,g.page]:[g.page]){let X=I.paper||null,N=I===g.page;this.bind(k,y.top),F(X),this.faceUniforms(m,I,t.single||!N?null:g.reverse,i),e.uniform1f(m.FlipU,g.side<0?1:0),e.uniform1f(m.NormalSign,1),_(g.side<0,X),e.uniform1f(m.ShowThrough,t.single||!N||!g.reverse?0:(X||a).showThrough*(g.cover?.2:1)),e.uniform1f(m.SpineShade,t.single?0:1),e.uniform1f(m.Receive,1),e.uniform1f(m.Transmit,0),e.uniform1f(m.Inset,B(g.side)),N&&g.under&&e.uniform2f(m.Under,1,1),this.draw(y.top)}}t.leafPose&&t.leaf&&L(),e.disable(e.CULL_FACE),e.disable(e.BLEND);let T=[...this.textures.values()],R=f.every(g=>!this.url(g)||this.entry(g)?.state==="ready");return Object.assign(this.stats,{textureBytes:T.reduce((g,y)=>g+y.bytes,0),loadedTextures:T.filter(g=>g.state==="ready").length,pendingTextures:T.filter(g=>["queued","loading","decoded"].includes(g.state)).length,maskPasses:this.maskPasses,pixels:h*u,totalUploads:this.totalUploads,webgl:2,ready:R,cpuMs:performance.now()-o,backing:[h,u],anisotropy:this.anisotropyLevel,detailTextures:[...this.detail.values()].filter(g=>g.state==="ready").length,detailBytes:[...this.detail.values()].reduce((g,y)=>g+y.bytes,0),detailPending:[...this.detail.values()].filter(g=>["queued","loading","decoded"].includes(g.state)).length}),R}readPixels(t,o,e,r){let n=new Uint8Array(e*r*4);return this.gl.readPixels(t,o,e,r,this.gl.RGBA,this.gl.UNSIGNED_BYTE,n),n}getStats(){return{...this.stats}}destroy(){if(this.destroyed)return;this.destroyed=!0;let t=this.gl;for(let[o,e]of this.textures)this.removeTexture(o,e);for(let[o,e]of this.detail)this.removeDetail(o,e);this.urls.clear(),this.detailUrls.clear();for(let o of this.stackBuffers.values())this.deleteBuffer(o.top),this.deleteBuffer(o.edges);this.deleteBuffer(this.leafBuffer),this.deleteBuffer(this.floorBuffer);for(let o of[this.blank,...[...this.fibres.values()].flatMap(e=>[e.texture,e.marks].filter(Boolean)),this.maskTexture])t.deleteTexture(o);t.deleteFramebuffer(this.maskFramebuffer),t.deleteVertexArray(this.vao);for(let o of[this.paper,this.edge,this.floor,this.mask])t.deleteProgram(o.handle);t.isContextLost()||t.getExtension("WEBGL_lose_context")?.loseContext()}};export{D as a,H as b,ee as c,Pe as d,je as e,oe as f,W as g,He as h,Ke as i,Le as j,Ye as k,Ze as l,$e as m,Qe as n,Je as o,de as p,ze as q,et as r,tt as s,Fe as t,Xe as u,Se as v};
