import{a as b}from"./shared-AFROVTVC.js";var I=b((r,t=0,o=1)=>Math.min(o,Math.max(t,r)),"clamp"),O=b((r,t,o)=>r+(t-r)*o,"mix"),q=b((r,t,o)=>{let e=I((o-r)/(t-r));return e*e*(3-2*e)},"smoothstep"),D=Math.PI,Z=.11,_e=.035,G=72;function he({caliper:r=120,gsm:t=120,modulus:o=4.5,curl:e=.5,pageWidthMm:s=215.9,cover:a=!1}={}){let i=r*1e-6*(a?1.7:1),n=t/1e3*(a?1.7:1),l=o*1e9*i**3/12,c=n*9.81,u=2**((.5-I(e))*1.6),f=Math.cbrt(l/c)*u,d=f*1e3/s,h=1/(1+(d/.42)**1.6),p=s/1e3,v=3.516*Math.sqrt(l/(n*p**4))/Math.sqrt(u);return{bendLength:d,bendLengthMm:f*1e3,softness:h,stiffness:l,weight:c,areal:n,thickness:i*1e3/s,omegaFlex:I(v*1.7,7,26),zetaFlex:.4+.42*(1-h),omegaFollow:I(34/Math.sqrt(Math.max(.45,n/.12)),20,40),omegaRelease:I((9.5+4*(1-h))*(n/.12)**.08,8,15)}}b(he,"paperMechanics");function Pe(r,t){let o=r/D;return Math.min(r,1.55*t.softness*r*(1-o*o))}b(Pe,"restingBend");function We(r,t,o,e,s=null){let a=I(e/D),i=I(r[1]/(t/2),-1,1),n=.46*i*Math.abs(i)**.25*(.3+.7*o.softness)*(1-a)**.7,l=0;if(s){let c=r[0]-s[0],u=r[1]-s[1],f=Math.hypot(c,u);f>1e-4&&(l=Math.atan2(u,Math.max(c,.04))*q(.03,.22,f)*.8*(1-a))}return I(n+l,-.74,.74)*q(.1,.55,r[0])}b(We,"foldTilt");function z({theta:r=0,bend:t=0,tilt:o=0,grip:e=[1,0],aspect:s,mech:a,side:i=1,rise0:n=.006,rise1:l=.006,base0:c=.003,base1:u=.003}){let f=Math.cos(o),d=Math.sin(o),h=Z*f+Math.abs(d)*s/2+_e*.3,p=e[0]*f+e[1]*d,v=I(.62*a.bendLength+.07,.14,1.1),x=Math.max(0,p-h),T=Math.min(v,x),m=v>0?Math.min(Math.sqrt(I(x/v)),.15+.85*q(.12,.8,p)):0,k=t*m,w=I(r-k,0,D);k=I(k,-w,D-w);let _=T>1e-5?k/T:0,M=Math.max(p-T,h),F=Math.max(...[[0,-1],[0,1],[1,-1],[1,1]].map(([B,N])=>B*f+N*s/2*d))-M,y=Math.max(0,F-T),E=-1.6*a.softness*q(.02,.25,y)*Math.cos(w+k);if(y>1e-4){let B=k+E*y;B<-w&&(E=(-w-k)/y),B>D-w&&(E=(D-w-k)/y)}let R=w/D,A=3*O(n,l,R)/Z,S=O(c,u,R),g=Math.cos(w),L=1.5/G,P=new Float64Array(G+1),C=new Float64Array(G+1),V=new Float64Array(G+1),H=b(B=>{let N=B<Z?A*(1-B/Z)**2:0;return w+N*g},"angle");C[0]=S,V[0]=H(0);for(let B=1;B<=G;B++){let N=V[B-1],K=H(B*L),ce=H((B-.5)*L);P[B]=P[B-1]+L*(Math.cos(N)+4*Math.cos(ce)+Math.cos(K))/6,C[B]=C[B-1]+L*(Math.sin(N)+4*Math.sin(ce)+Math.sin(K))/6,V[B]=K}return{theta:r,alpha:w,beta:k,k:_,k2:E,arc:T,fold:M,cphi:f,sphi:d,side:i,aspect:s,grip:e,tilt:o,step:L,bx:P,bz:C,bp:V,lever:m,overhang:y}}b(z,"leafPose");function X(r,t,o,e,s){let{cphi:a,sphi:i,fold:n,arc:l,k:c,k2:u}=r,f=t*a+o*i,d=-t*i+o*a,h=f-n,p=f,v=0,x=0;if(h>0){let E=Math.min(h,l),R=E,U=0;Math.abs(c)>1e-7&&(x=c*E,R=Math.sin(x)/c,U=(1-Math.cos(x))/c);let A=h-E;if(A>0)if(Math.abs(u)>1e-7){let S=x+u*A;R+=(Math.sin(S)-Math.sin(x))/u,U+=(Math.cos(x)-Math.cos(S))/u,x=S}else R+=A*Math.cos(x),U+=A*Math.sin(x);p=n+R,v=U}let T=p*a-d*i,m=p*i+d*a,k=T/r.step,w,_,M;if(k<=0)M=r.bp[0],w=T*Math.cos(M),_=r.bz[0]+T*Math.sin(M);else if(k>=G){M=r.bp[G];let E=T-G*r.step;w=r.bx[G]+E*Math.cos(M),_=r.bz[G]+E*Math.sin(M)}else{let E=Math.floor(k),R=k-E;w=O(r.bx[E],r.bx[E+1],R),_=O(r.bz[E],r.bz[E+1],R),M=O(r.bp[E],r.bp[E+1],R)}let F=Math.cos(M),y=Math.sin(M);if(e[0]=r.side*(w-v*y),e[1]=m,e[2]=_+v*F,s){let E=Math.sin(x),R=Math.cos(x),U=-E*a,A=-E*i,S=R;s[0]=r.side*(U*F-S*y),s[1]=A,s[2]=U*y+S*F}return e}b(X,"leafPoint");function ee({side:r,aspect:t,mech:o,rise:e,base:s}){return z({theta:0,bend:0,tilt:0,grip:[1,0],aspect:t,mech:o,side:r,rise0:e,rise1:e,base0:s,base1:s})}b(ee,"stackPose");function qe(r,t,o){let e=r.pages,s=r.aspect,a=Math.ceil(e.length/2),i=Math.floor(e.length/2),n=r.pageWidthMm||215.9,l=Math.max(1,Math.round(r.plies||1)),c={caliper:t.caliper*l,gsm:t.gsm*l,modulus:(o.modulus??4.5)/l,curl:t.curl,pageWidthMm:n},u=he(c),f=he({...c,cover:!0}),d=b(M=>a>1&&(M===0||M===a-1),"isCover"),h=b(M=>Math.max(7e-4,(d(M)?f:u).thickness*1.5),"leafDepth"),p=b((M,F)=>{let y=0;for(let E=M;E<F;E++)y+=h(E);return y},"depth"),v=b((M,F)=>.0015+p(M,F),"top"),x=b(M=>({rise:.011+M*.6,base:M*.35}),"profile"),T=b(M=>{let{rise:F,base:y}=x(M);return X(z({aspect:s,mech:u,rise0:F,rise1:F,base0:y,base1:y}),.6,0,[0,0,0])[2]},"surface"),m=b(M=>M===0&&a>0?.5:M===i&&e.length%2===0?-.5:0,"centerFor"),k=b((M,F,y,E)=>{if(!e[F]||E<=y)return null;let R=v(y,E);return{side:M,page:e[F],pageIndex:F,leaves:E-y,top:R,...x(R)}},"stack");function w(M,F=null){if(!F)return{center:m(M),stacks:[k(-1,M*2-1,0,M),k(1,M*2,M,a)].filter(Boolean),leaf:null};let y=F.direction,E=M+y,R,U;if(y>0){let A=M,S=v(A,a),g=v(0,A+1);R=[k(-1,M*2-1,0,M),k(1,E*2,E,a)],U={side:1,leafIndex:A,up:e[A*2],down:e[A*2+1],upIndex:A*2,downIndex:A*2+1,cover:d(A),rise0:x(S).rise,base0:x(S).base,rise1:x(g).rise,base1:x(g).base,startTop:S,endTop:g,startZ:T(S),endZ:T(g)}}else{let A=M-1,S=v(0,A+1),g=v(A,a);R=[k(-1,E*2-1,0,E),k(1,M*2,M,a)],U={side:-1,leafIndex:A,up:e[A*2+1],down:e[A*2],upIndex:A*2+1,downIndex:A*2,cover:d(A),rise0:x(S).rise,base0:x(S).base,rise1:x(g).rise,base1:x(g).base,startTop:S,endTop:g,startZ:T(S),endZ:T(g)}}return{center:m(M),centerTo:m(E),stacks:R.filter(Boolean),leaf:U}}return b(w,"scene"),{aspect:s,pages:e,leafCount:a,maxSpread:i,centerFor:m,scene:w,mechanicsFor:b(M=>d(M)?f:u,"mechanicsFor"),inner:u,cover:f,isCover:d}}b(qe,"bookLayout");var te=.002,oe=.03,ue=b(r=>q(te,oe,r),"liftWeight"),de=b((r,t)=>O(r.startZ,r.endZ,I(t/D)),"leafRest"),J=[[.3,.08],[.3,.92],[.55,.5],[.8,.08],[.8,.92],[1,0],[1,.5],[1,1]];function me(r,t){let o=[0,0,0],e=0,s=0;for(let[a,i]of J)X(r,a,(i-.5)*r.aspect,o),t.side*o[0]>0?e+=1-ue(o[2]-t.startZ):s+=1-ue(o[2]-t.endZ);return{from:e/J.length,to:s/J.length}}b(me,"leafLanding");function Le(r,t){return r.centerTo===void 0||r.centerTo===r.center?r.center:O(r.center,r.centerTo,q(.12,.88,t/D))}b(Le,"turnCenter");function Be(r,t,o,e,s,a=0){let i=t.mechanicsFor(r.leafIndex);return z({theta:s,bend:Pe(s,i)+a,tilt:e,grip:o,aspect:t.aspect,mech:i,side:r.side,rise0:r.rise0,rise1:r.rise1,base0:r.base0,base1:r.base1})}b(Be,"heldPose");function je(r,t,o,e,s,a,i=48){let n=[0,0,0],l=r.side*a,c=1/0;for(let u=0;u<=i;u++){let f=D*u/i;X(Be(r,t,e,s,f),e[0],e[1],n);let d=Math.min(c,r.side*(n[0]-Le(o,f)));if(u===0&&l>=d)return 0;if(d<=l){let h=c-d>1e-9?(c-l)/(c-d):1;return D*(u-1+I(h))/i}c=d}return D}b(je,"solveGrip");function He(r,t,o,e,s,a){let i=Math.max(1,Math.ceil(a*240)),n=a/i;for(let l=0;l<i;l++)t+=(-e*e*(r-o)-2*s*e*t)*n,r+=t*n;return[r,t]}b(He,"springStep");var W={perspective(r,t,o,e){let s=1/Math.tan(r/2),a=1/(o-e);return[s/t,0,0,0,0,s,0,0,0,0,(e+o)*a,-1,0,0,2*e*o*a,0]},lookAt(r,t,o){let e=r[0]-t[0],s=r[1]-t[1],a=r[2]-t[2],i=Math.hypot(e,s,a);e/=i,s/=i,a/=i;let n=o[1]*a-o[2]*s,l=o[2]*e-o[0]*a,c=o[0]*s-o[1]*e;i=Math.hypot(n,l,c),n/=i,l/=i,c/=i;let u=s*c-a*l,f=a*n-e*c,d=e*l-s*n;return[n,u,e,0,l,f,s,0,c,d,a,0,-(n*r[0]+l*r[1]+c*r[2]),-(u*r[0]+f*r[1]+d*r[2]),-(e*r[0]+s*r[1]+a*r[2]),1]},multiply(r,t){let o=new Array(16);for(let e=0;e<4;e++)for(let s=0;s<4;s++)o[e*4+s]=r[s]*t[e*4]+r[4+s]*t[e*4+1]+r[8+s]*t[e*4+2]+r[12+s]*t[e*4+3];return o},invert(r){let[t,o,e,s,a,i,n,l,c,u,f,d,h,p,v,x]=r,T=t*i-o*a,m=t*n-e*a,k=t*l-s*a,w=o*n-e*i,_=o*l-s*i,M=e*l-s*n,F=c*p-u*h,y=c*v-f*h,E=c*x-d*h,R=u*v-f*p,U=u*x-d*p,A=f*x-d*v,S=1/(T*A-m*U+k*R+w*E-_*y+M*F);return[(i*A-n*U+l*R)*S,(e*U-o*A-s*R)*S,(p*M-v*_+x*w)*S,(f*_-u*M-d*w)*S,(n*E-a*A-l*y)*S,(t*A-e*E+s*y)*S,(v*k-h*M-x*m)*S,(c*M-f*k+d*m)*S,(a*U-i*E+l*F)*S,(o*E-t*U-s*F)*S,(h*_-p*k+x*T)*S,(u*k-c*_-d*T)*S,(i*y-a*R-n*F)*S,(t*R-o*y+e*F)*S,(p*m-h*w-v*T)*S,(c*w-u*m+f*T)*S]}};function Ke({stageWidth:r,stageHeight:t,aspect:o,center:e=0,tilt:s=0,fov:a=32,overscan:i=null,overscanX:n=0,overscanY:l=0,single:c=!1,zoom:u=null}){let f=i||{left:n,right:n,top:l,bottom:l},d=r/Math.max(1,t),h=c?.68:1.12,p=o/2*1.1+.02,v=Math.max(p,h/d),x=a*D/180,T=v/Math.tan(x/2),m=s*D/180,k=[c?.5:e,0,0],w=[k[0],-T*Math.sin(m),T*Math.cos(m)],_=W.perspective(x,d,T*.25,T*4),M=W.lookAt(w,k,[0,1,0]),F=W.multiply(_,M);u&&(u.s!==1||u.x||u.y)&&(F=W.multiply([u.s,0,0,0,0,u.s,0,0,0,0,1,0,u.x,u.y,0,1],F));let y=-1-2*f.left,E=1+2*f.right,R=-1-2*f.bottom,U=1+2*f.top,A=[2/(E-y),0,0,0,0,2/(U-R),0,0,0,0,1,0,-(E+y)/(E-y),-(U+R)/(U-R),0,1],S=W.multiply(A,F);return{eye:w,target:k,distance:T,center:k[0],viewProjection:S,stageViewProjection:F,inverse:W.invert(F),angle:m,halfH:v,overscan:{...f}}}b(Ke,"bookCamera");function Ye(r,t,o,e){let s=r.stageViewProjection,[a,i,n]=t,l=s[0]*a+s[4]*i+s[8]*n+s[12],c=s[1]*a+s[5]*i+s[9]*n+s[13],u=s[3]*a+s[7]*i+s[11]*n+s[15];return[(l/u+1)/2*o,(1-c/u)/2*e]}b(Ye,"projectToStage");function Ze(r,t,o,e,s){let a=t/e*2-1,i=1-o/s*2,n=b(d=>{let h=r.inverse,p=h[0]*a+h[4]*i+h[8]*d+h[12],v=h[1]*a+h[5]*i+h[9]*d+h[13],x=h[2]*a+h[6]*i+h[10]*d+h[14],T=h[3]*a+h[7]*i+h[11]*d+h[15];return[p/T,v/T,x/T]},"unproject"),l=n(-1),c=n(1),u=[c[0]-l[0],c[1]-l[1],c[2]-l[2]],f=Math.hypot(...u);return{origin:l,direction:u.map(d=>d/f)}}b(Ze,"cameraRay");function fe(r,t){if(Math.abs(r.direction[2])<1e-6)return null;let o=(t-r.origin[2])/r.direction[2];return[r.origin[0]+r.direction[0]*o,r.origin[1]+r.direction[1]*o,t]}b(fe,"rayAtHeight");function $e(r,t,o,e){let s=null;for(let a of t){let i=ee({side:a.side,aspect:o,mech:e,rise:a.rise,base:a.base}),n=a.top,l=fe(r,n),c=[0,0,0];for(let h=0;h<3&&l;h++){let p=I(a.side*l[0],0,1.2);X(i,p,l[1],c),l=fe(r,c[2])}if(!l)continue;let u=a.side*l[0];if(u<-.01||u>1.02||Math.abs(l[1])>o/2+.02)continue;let f=0,d=1.05;for(let h=0;h<30;h++){let p=(f+d)/2;a.side*X(i,p,l[1],c)[0]<u?f=p:d=p}(!s||l[2]>s.z)&&(s={side:a.side,s:I((f+d)/2),y:I(l[1],-o/2,o/2),z:l[2],stack:a})}return s}b($e,"hitStack");function re(r,t){let o=(r+1)*(t+1),e=new Float32Array(o*8),s=new Uint16Array(r*t*6),a=0;for(let i=0;i<t;i++)for(let n=0;n<r;n++){let l=i*(r+1)+n,c=l+r+1;s[a++]=l,s[a++]=l+1,s[a++]=c,s[a++]=l+1,s[a++]=c+1,s[a++]=c}return{columns:r,rows:t,vertices:e,indices:s}}b(re,"createGrid");var Ie=b((r,t)=>{let o=r/t;return o-.06*Math.sin(2*D*o)},"columnAt");function se(r,t){let{columns:o,rows:e,vertices:s}=r,a=[0,0,0],i=[0,0,0],n=t.aspect;for(let l=0;l<=e;l++)for(let c=0;c<=o;c++){let u=Ie(c,o),f=l/e,d=(l*(o+1)+c)*8;X(t,u,(f-.5)*n,a,i),s[d]=a[0],s[d+1]=a[1],s[d+2]=a[2],s[d+3]=i[0],s[d+4]=i[1],s[d+5]=i[2],s[d+6]=u,s[d+7]=f}return r}b(se,"fillLeaf");function pe(r,t,o,e=40){let s=[],a=[],i=[0,0,0],n=r.aspect,l=r.side,c=b((f,d)=>{let h=s.length/8;f.forEach(([p,v,x,T],m)=>{if(s.push(p,v,x,...d,T,1),s.push(p,v,0,...d,T,0),m>0){let k=h+(m-1)*2;a.push(k,k+1,k+2,k+1,k+3,k+2)}})},"quadStrip");for(let[f,d]of[[-n/2,-1],[n/2,1]]){let h=[];for(let p=0;p<=e;p++){let v=p/e;X(r,v,f,i),h.push([i[0],i[1],i[2],v])}d>0&&h.reverse(),c(h,[0,d,0])}let u=[];for(let f=0;f<=4;f++){let d=f/4;X(r,1,(d-.5)*n,i),u.push([i[0],i[1],i[2],d])}return c(u,[l,0,0]),{vertices:new Float32Array(s),indices:new Uint16Array(a),leaves:o}}b(pe,"stackEdges");function ae(r="auto",t=!1){return t?r==="economy"?{cap:1,pixels:4e6}:r==="high"?{cap:3,pixels:24e6}:{cap:3,pixels:18e6}:r==="economy"?{cap:1,pixels:2e6}:r==="high"?{cap:3,pixels:14e6}:{cap:3,pixels:1e7}}b(ae,"framebufferBudget");function ve(r,t,o,e="auto",s=!1){let{cap:a,pixels:i}=ae(e,s),n=Math.min(o||1,a),l=n;return r*t*l*l>i*1.01&&(l=Math.max(Math.min(1,n),n/Math.ceil(n/Math.sqrt(i/(r*t))))),[Math.max(1,Math.round(r*l)),Math.max(1,Math.round(t*l)),l]}b(ve,"framebufferSize");function Qe(r,t,o,e,s="auto"){let{cap:a,pixels:i}=ae(s),n=Math.min(e||1,a),l=i*.995/(n*n),c=o.left+o.right,u=o.top+o.bottom,f=1;if((r+c)*(t+u)>l){let d=c*u,h=r*u+t*c,p=r*t-l;f=p>=0?0:d>1e-9?(-h+Math.sqrt(h*h-4*d*p))/(2*d):h>0?-p/h:1,f=I(f)}return{left:o.left*f,right:o.right*f,top:o.top*f,bottom:o.bottom*f,scale:n,fitted:f}}b(Qe,"fitOverscan");function Je(r,t,o,e,s,a="auto"){let{cap:i,pixels:n}=ae(a,!0),l=Math.min(s||1,i),c=r+o.left+o.right,u=t+o.top+o.bottom,f=n*.995/(l*l)/c-u,d=e.top+e.bottom,h=d>1e-9?I(f/d):1;return{left:o.left,right:o.right,top:o.top+e.top*h,bottom:o.bottom+e.bottom*h,scale:l,fitted:h}}b(Je,"fitLoupe");var j=`#version 300 es
precision highp float;
precision highp int;
`,$=`${j}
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
}`,ie=`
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
`,xe=`${j}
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
${ie}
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
  vec3 detail = normalize(vec3(fn.xy / fl * g * 0.9, 1.0));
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
  // Premultiplied, drawn with ONE, ONE_MINUS_SRC_ALPHA over the table.
  outColor = vec4(toSRGB(c) * coverage, coverage);
}`,be=`${j}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform vec3 uTint;
uniform float uLeaves, uKey, uAmbient, uExposure;
${ie}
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
}`,Te=`${j}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform vec2 uSides;
uniform float uBookHeight, uSoftness, uAspect;
${ie}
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
}`,Me=`${j}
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
}`,ke=`${j}
in float vHeight;
in float vLift;
out vec4 outColor;
void main() {
  float lifted = smoothstep(${te.toFixed(4)}, ${oe.toFixed(4)}, vLift);
  outColor = vec4(lifted, clamp(vHeight, 0.0, 1.0) * lifted, 0.0, 1.0);
}`;var Ae=1024*1024,Ue=10,De=112*Ae,Ce=4,Ge=2,Ne=48*Ae,Y=512,Ee=[64,26],ye={pulp:{size:256,scale:4.2,make:b(r=>Oe(r),"make")},kozo:{size:512,scale:2.1,make:b(r=>Xe(r),"make")},groundwood:{size:512,scale:2.1,make:b(r=>Ve(r),"make")}},ne=new Map;function we(r,t,o){let e=r.createShader(t);if(r.shaderSource(e,o),r.compileShader(e),!r.getShaderParameter(e,r.COMPILE_STATUS)){let s=r.getShaderInfoLog(e);throw r.deleteShader(e),new Error(s||"Paper shader could not compile")}return e}b(we,"compile");function Q(r,t,o,e){let s=we(r,r.VERTEX_SHADER,t),a=we(r,r.FRAGMENT_SHADER,o),i=r.createProgram();if(r.attachShader(i,s),r.attachShader(i,a),r.linkProgram(i),r.deleteShader(s),r.deleteShader(a),!r.getProgramParameter(i,r.LINK_STATUS)){let n=r.getProgramInfoLog(i);throw r.deleteProgram(i),new Error(n||"Paper shader could not link")}return{handle:i,u:Object.fromEntries(e.map(n=>[n,r.getUniformLocation(i,`u${n}`)])),a:["Position","Normal","UV"].map(n=>r.getAttribLocation(i,`a${n}`))}}b(Q,"program");function Fe(r,t,o,e){if(!r||!t)return[1,1];let s=t/(r*(o?.[1]||1));return s>e?[e/s,1]:[1,s/e]}b(Fe,"pageTextureFit");function Oe(r=256){let t=new Float32Array(r*r),o=2402396455,e=b(()=>(o=Math.imul(o,1664525)+1013904223>>>0,o/4294967296),"random"),s=b((a,i)=>(i%r+r)%r*r+(a%r+r)%r,"at");for(let[a,i]of[[8,.5],[16,.32],[32,.2],[64,.12]]){let n=Array.from({length:a*a},e),l=b((c,u)=>n[(u%a+a)%a*a+(c%a+a)%a],"g");for(let c=0;c<r;c++)for(let u=0;u<r;u++){let f=u/r*a,d=c/r*a,h=Math.floor(f),p=Math.floor(d),v=f-h,x=d-p;v=v*v*(3-2*v),x=x*x*(3-2*x);let T=(l(h,p)*(1-v)+l(h+1,p)*v)*(1-x)+(l(h,p+1)*(1-v)+l(h+1,p+1)*v)*x;t[c*r+u]+=(T-.5)*i}}for(let a=0;a<r*r/5;a++){let i=e()*r,n=e()*r,l=(e()-.5)*1.4,c=3+e()*10,u=(e()-.5)*.35;for(let f=0;f<c;f++)t[s(Math.round(i+Math.cos(l)*f),Math.round(n+Math.sin(l)*f))]+=u*Math.sin(Math.PI*(f+.5)/c)}return le(t,r)}b(Oe,"makePaperFibre");function Xe(r=512){let t=new Float32Array(r*r),o=new Float32Array(r*r),e=1563181495,s=b(()=>(e=Math.imul(e,1664525)+1013904223>>>0,e/4294967296),"random"),a=b((n,l)=>(l%r+r)%r*r+(n%r+r)%r,"at"),i=b((n,l,c,u=1)=>{let f=Math.floor(n),d=Math.floor(l),h=n-f,p=l-d;for(let[v,x]of[[a(f,d),(1-h)*(1-p)],[a(f+1,d),h*(1-p)],[a(f,d+1),(1-h)*p],[a(f+1,d+1),h*p]])t[v]+=c*x*u,o[v]+=c*x},"splat");for(let[n,l]of[[4,.34],[8,.3],[16,.18],[32,.1],[64,.05]]){let c=Array.from({length:n*n},s),u=b((f,d)=>c[(d%n+n)%n*n+(f%n+n)%n],"g");for(let f=0;f<r;f++)for(let d=0;d<r;d++){let h=d/r*n,p=f/r*n,v=Math.floor(h),x=Math.floor(p),T=h-v,m=p-x;T=T*T*(3-2*T),m=m*m*(3-2*m);let k=(u(v,x)*(1-T)+u(v+1,x)*T)*(1-m)+(u(v,x+1)*(1-T)+u(v+1,x+1)*T)*m;t[f*r+d]+=(k-.5)*l,o[f*r+d]+=(k-.5)*l}}for(let n=0;n<r*r/8;n++){let l=s()*r,c=s()*r,u=(s()-.5)*1.6,f=2+s()*7,d=(s()-.5)*.24;for(let h=0;h<f;h++)i(l+Math.cos(u)*h,c+Math.sin(u)*h,d*Math.sin(Math.PI*(h+.5)/f))}for(let n=0;n<r*r/200;n++){let l=s()*r,c=s()*r,u=(s()-.5)*2.6,f=25+s()*75,d=.08+s()*.18,h=(s()-.5)*.024;for(let p=0;p<f;p++)i(l,c,d*Math.sqrt(Math.max(0,Math.sin(Math.PI*(p+.5)/f))),.45),l+=Math.cos(u),c+=Math.sin(u),u+=h+(s()-.5)*.035}for(let n of[t,o]){let l=0;for(let c of n)l+=c;l/=n.length;for(let c=0;c<n.length;c++)n[c]-=l}return le(t,r,o)}b(Xe,"makeKozoFibre");function Ve(r=512){let t=r*r,o=new Float32Array(t),e=new Float32Array(t),s=new Float32Array(t),a=1000216517,i=b(()=>(a=Math.imul(a,1664525)+1013904223>>>0,a/4294967296),"random"),n=b(h=>(h%r+r)%r,"wrap"),l=b((h,p,v,x,T,m=0)=>{let k=Math.floor(h),w=Math.floor(p),_=h-k,M=p-w,F=n(k),y=n(k+1),E=n(w)*r,R=n(w+1)*r,U=(1-_)*(1-M),A=_*(1-M),S=(1-_)*M,g=_*M;o[E+F]+=v*x*U,o[E+y]+=v*x*A,o[R+F]+=v*x*S,o[R+y]+=v*x*g,e[E+F]+=v*T*U,e[E+y]+=v*T*A,e[R+F]+=v*T*S,e[R+y]+=v*T*g,m&&(s[E+F]+=m*U,s[E+y]+=m*A,s[R+F]+=m*S,s[R+y]+=m*g)},"splat");for(let[h,p,v,x]of[[16,.2,.35,1],[32,.18,.4,1],[64,.13,.6,.8],[128,.14,1,.35],[256,.11,1,.15]]){let T=new Float32Array(h*h);for(let m=0;m<T.length;m++)T[m]=i()-.5;for(let m=0;m<r;m++){let k=m/r*h,w=Math.floor(k),_=k-w;_=_*_*(3-2*_);let M=w%h*h,F=(w+1)%h*h;for(let y=0;y<r;y++){let E=y/r*h,R=Math.floor(E),U=E-R;U=U*U*(3-2*U);let A=R%h,S=(R+1)%h,g=(T[M+A]*(1-U)+T[M+S]*U)*(1-_)+(T[F+A]*(1-U)+T[F+S]*U)*_;o[m*r+y]+=g*p*v,e[m*r+y]+=g*p*x}}}for(let h=0;h<t/3;h++){let p=i()*r,v=i()*r,x=(i()-.5)*2.4,T=2+i()*7,m=(i()-.5)*.34,k=(i()-.5)*.5;for(let w=0;w<T;w++)l(p,v,m*Math.max(0,Math.sin(Math.PI*(w+.5)/T)),1,.55),p+=Math.cos(x),v+=Math.sin(x),x+=k/T}for(let h=0;h<t/2600;h++){let p=i()*r,v=i()*r,x=(i()-.5)*2,T=6+i()*16,m=.15+i()*.14,k=.08+i()*.16,w=-Math.sin(x)*.7,_=Math.cos(x)*.7;for(let M=0;M<T;M++){let F=Math.sqrt(Math.max(0,Math.sin(Math.PI*(M+.5)/T)));l(p,v,m*F,1,.8,k*F),l(p+w,v+_,m*F*.6,1,.8,k*F*.6),p+=Math.cos(x),v+=Math.sin(x),x+=(i()-.5)*.08}}for(let h=0;h<t/3e3;h++){let p=i()*r,v=i()*r,x=.55+i()*.4,T=.5+i()*.9;for(let m=-2;m<=2;m++)for(let k=-2;k<=2;k++){let w=Math.max(0,1-Math.hypot(k,m)/(T+.5));w>0&&l(p+k,v+m,.05*w,1,1,x*w)}}for(let h of[o,e]){let p=0;for(let v=0;v<t;v++)p+=h[v];p/=t;for(let v=0;v<t;v++)h[v]-=p}let c=Float32Array.from(o).sort(),u=c[Math.floor(t*.012)],f=c[Math.floor(t*.05)],d=new Uint8Array(t*4);for(let h=0;h<t;h++){let p=Math.min(1,Math.max(0,(f-o[h])/(f-u)));d[h*4]=Math.round(Math.min(1,s[h])*255),d[h*4+1]=Math.round(p*p*(3-2*p)*255),d[h*4+3]=255}return{fibre:le(o,r,e),marks:d}}b(Ve,"makeGroundwoodFibre");function le(r,t,o=r){let e=b((i,n)=>(n%t+t)%t*t+(i%t+t)%t,"at"),s=new Uint8Array(t*t*4),a=b(i=>Math.round(Math.min(1,Math.max(0,i))*255),"byte");for(let i=0;i<t;i++)for(let n=0;n<t;n++){let l=(r[e(n+1,i)]-r[e(n-1,i)])*2.2,c=(r[e(n,i+1)]-r[e(n,i-1)])*2.2,u=Math.hypot(l,c,1),f=(i*t+n)*4;s[f]=a(.5-l/u*.5),s[f+1]=a(.5-c/u*.5),s[f+2]=a(.5+.5/u),s[f+3]=a(.5+o[i*t+n]*.9)}return s}b(le,"fibreBytes");function Re(r,t,o,e=De/Ue){let s=Math.min(1,o/Math.max(r,t),Math.sqrt(e/(r*t*4*4/3)));return[Math.max(1,Math.floor(r*s)),Math.max(1,Math.floor(t*s))]}b(Re,"artworkSize");var Se=class{static{b(this,"PaperRenderer")}constructor(t,{resolveUrl:o,invalidate:e,onError:s}){Object.assign(this,{canvas:t,resolveUrl:o,invalidate:e,onError:s}),this.textures=new Map,this.urls=new Map,this.detail=new Map,this.detailUrls=new Map,this.detailClock=0,this.detailLimit=globalThis.matchMedia?.("(pointer: coarse)").matches?Ge:Ce,this.queue=[],this.destroyed=!1,this.size={width:0,height:0},this.stats={drawCalls:0,triangles:0,textureBytes:0,loadedTextures:0,pendingTextures:0,maskPasses:0,pixels:0,ready:!1,cpuMs:0},this.maskPasses=0,this.totalUploads=0;let a=t.getContext("webgl2",{alpha:!0,antialias:!1,premultipliedAlpha:!0,depth:!0,stencil:!1,powerPreference:"default",preserveDrawingBuffer:!1});if(!a)throw new Error("WebGL2 is unavailable");this.gl=a,this.maxTextureSize=Math.min(4096,a.getParameter(a.MAX_TEXTURE_SIZE)),this.anisotropy=a.getExtension("EXT_texture_filter_anisotropic"),this.anisotropyLevel=this.anisotropy?Math.min(16,a.getParameter(this.anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;let i=["Mask","Light","MaskMin","MaskSize","MaskOn","MaskTexel","MaskZ","Penumbra","ShadowStrength"];this.paper=Q(a,$,xe,["ViewProjection",...i,"Face","Reverse","Fiber","FaceCrop","FaceFit","ReverseCrop","ReverseFit","FiberScale","FlipU","NormalSign","Aspect","Tint","Eye","Grain","Roughness","InkGloss","ShowThrough","InkBlack","InkSaturation","Formation","Toner","Marks","Flecks","Pits","Spread","Key","Ambient","Specular","Exposure","SpineShade","Receive","Transmit","Softness","Inset","Film"]),this.edge=Q(a,$,be,["ViewProjection",...i,"Tint","Leaves","Key","Ambient","Exposure"]),this.floor=Q(a,$,Te,["ViewProjection",...i,"Sides","BookHeight","Softness","Aspect"]),this.mask=Q(a,Me,ke,["Light","MaskMin","MaskSize","MaskZ","Rest"]),this.vao=a.createVertexArray(),a.bindVertexArray(this.vao),a.enable(a.DEPTH_TEST),a.depthFunc(a.LEQUAL),this.blank=this.makeTexture(),a.texImage2D(a.TEXTURE_2D,0,a.RGBA,1,1,0,a.RGBA,a.UNSIGNED_BYTE,new Uint8Array([255,255,255,255])),this.fibres=new Map,this.fibreTexture("pulp"),this.createMask(),this.leafGrid=re(...Ee),this.leafBuffer=this.createBuffer(this.leafGrid,a.DYNAMIC_DRAW),this.stackBuffers=new Map;let n={vertices:new Float32Array([-9,-9,0,0,0,1,0,0,9,-9,0,0,0,1,1,0,-9,9,0,0,0,1,0,1,9,9,0,0,0,1,1,1]),indices:new Uint16Array([0,1,2,1,3,2])};this.floorBuffer=this.createBuffer(n,a.STATIC_DRAW)}makeTexture(t=!1){let o=this.gl,e=o.createTexture();return o.bindTexture(o.TEXTURE_2D,e),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,t?o.LINEAR_MIPMAP_LINEAR:o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),t&&this.anisotropy&&o.texParameterf(o.TEXTURE_2D,this.anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,this.anisotropyLevel),e}fibreTexture(t){let o=Object.hasOwn(ye,t)?t:"pulp",e=this.fibres.get(o);if(!e){let s=this.gl,a=ye[o];ne.has(o)||ne.set(o,a.make(a.size));let i=ne.get(o),n=b(l=>{let c=this.makeTexture(!0);return s.texImage2D(s.TEXTURE_2D,0,s.RGBA,a.size,a.size,0,s.RGBA,s.UNSIGNED_BYTE,l),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_S,s.REPEAT),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_T,s.REPEAT),s.generateMipmap(s.TEXTURE_2D),c},"upload");s.activeTexture(s.TEXTURE2),e={texture:n(i.fibre??i),marks:i.marks?n(i.marks):null,scale:a.scale},this.fibres.set(o,e)}return e}createMask(){let t=this.gl;this.maskTexture=this.makeTexture(!0),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,Y,Y,0,t.RGBA,t.UNSIGNED_BYTE,null),t.generateMipmap(t.TEXTURE_2D),this.maskFramebuffer=t.createFramebuffer(),t.bindFramebuffer(t.FRAMEBUFFER,this.maskFramebuffer),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,this.maskTexture,0),this.maskAvailable=t.checkFramebufferStatus(t.FRAMEBUFFER)===t.FRAMEBUFFER_COMPLETE,t.bindFramebuffer(t.FRAMEBUFFER,null)}createBuffer(t,o){let e=this.gl,s=e.createBuffer(),a=e.createBuffer();return e.bindBuffer(e.ARRAY_BUFFER,s),e.bufferData(e.ARRAY_BUFFER,t.vertices,o),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,a),e.bufferData(e.ELEMENT_ARRAY_BUFFER,t.indices,e.STATIC_DRAW),{vbo:s,ibo:a,count:t.indices.length,key:""}}updateBuffer(t,o){let e=this.gl;e.bindBuffer(e.ARRAY_BUFFER,t.vbo),e.bufferSubData(e.ARRAY_BUFFER,0,o.vertices)}deleteBuffer(t){this.gl.deleteBuffer(t.vbo),this.gl.deleteBuffer(t.ibo)}stackMesh(t,o,e){let s=[t.side,t.top,t.rise,t.base,t.leaves,o].join("/"),a=this.stackBuffers.get(t.side);if(a?.key===s)return a;a&&(this.deleteBuffer(a.top),this.deleteBuffer(a.edges));let i=ee({side:t.side,aspect:o,mech:e,rise:t.rise,base:t.base}),n=se(re(...Ee),i),l=pe(i,t.top,t.leaves);return a={key:s,top:this.createBuffer(n,this.gl.STATIC_DRAW),edges:this.createBuffer(l,this.gl.STATIC_DRAW)},this.stackBuffers.set(t.side,a),a}url(t){return t?.src?(this.urls.has(t.src)||this.urls.set(t.src,this.resolveUrl(t.src)),this.urls.get(t.src)):null}entry(t){return this.textures.get(this.url(t))}texture(t){return this.detailEntry(t)?.texture||this.entry(t)?.texture||this.blank}detailUrl(t){return t?.hd?(this.detailUrls.has(t.hd)||this.detailUrls.set(t.hd,this.resolveUrl(t.hd)),this.detailUrls.get(t.hd)):null}detailEntry(t){let o=this.detailUrl(t),e=o&&this.detail.get(o);return e?.state==="ready"?e:null}prepareDetail(t,o=!0){let e=new Set(t.map(c=>this.detailUrl(c)).filter(Boolean)),s=++this.detailClock;for(let c of e){let u=this.detail.get(c);u||(u={state:"queued",texture:null,image:null,width:0,height:0,bytes:0,used:s},this.detail.set(c,u)),u.used=s}let a=[...this.detail].filter(([c])=>!e.has(c)).sort((c,u)=>c[1].used-u[1].used);for(;this.detail.size>this.detailLimit&&a.length;)this.removeDetail(...a.shift());let n=[...this.detail.values()].some(c=>c.state==="loading")?null:[...this.detail].find(([c,u])=>e.has(c)&&u.state==="queued");n&&this.loadDetail(...n);let l=o&&[...this.detail.values()].find(c=>c.state==="decoded");l?this.uploadDetail(l):!o&&[...this.detail.values()].some(c=>c.state==="decoded")&&this.invalidate()}loadDetail(t,o){o.state="loading";let e=o.image=new Image;/^(data|blob):/.test(t)||(e.crossOrigin="anonymous"),e.decoding="async",e.src=t,e.decode().then(()=>{this.destroyed||this.detail.get(t)!==o||(o.width=e.naturalWidth,o.height=e.naturalHeight,o.state="decoded",this.invalidate())},()=>{this.destroyed||this.detail.get(t)!==o||(o.state="failed",o.image=null)})}uploadDetail(t){let o=this.gl;try{let[e,s]=Re(t.width,t.height,this.maxTextureSize,Ne),a=t.image;if(e!==t.width||s!==t.height){let i=document.createElement("canvas");i.width=e,i.height=s;let n=i.getContext("2d");n.imageSmoothingQuality="high",n.drawImage(a,0,0,e,s),a=i}if(o.activeTexture(o.TEXTURE0),t.texture=this.makeTexture(!0),o.pixelStorei(o.UNPACK_FLIP_Y_WEBGL,!1),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texImage2D(o.TEXTURE_2D,0,o.RGBA8,o.RGBA,o.UNSIGNED_BYTE,a),o.generateMipmap(o.TEXTURE_2D),o.getError()!==o.NO_ERROR)throw new Error("Detail texture upload failed");t.width=e,t.height=s,t.bytes=Math.ceil(e*s*4*4/3),t.state="ready"}catch{t.texture&&o.deleteTexture(t.texture),t.texture=null,t.state="failed"}finally{t.image=null}this.invalidate()}removeDetail(t,o){o.image&&(o.image.src=""),o.texture&&this.gl.deleteTexture(o.texture),this.detail.delete(t)}removeTexture(t,o){o.image&&(o.image.onload=null,o.image.onerror=null,o.image.src=""),o.texture&&this.gl.deleteTexture(o.texture),this.textures.delete(t)}prepareTextures(t,o){let e=new Map;for(let i of[...t,...o]){let n=this.url(i);n&&!e.has(n)&&e.set(n,i)}let s=new Set(t.map(i=>this.url(i)).filter(Boolean)).size,a=new Map([...e].slice(0,Math.max(Ue,s)));for(let[i,n]of this.textures)a.has(i)||this.removeTexture(i,n);for(let[i,n]of a)this.textures.has(i)||this.textures.set(i,{page:n,state:"queued",texture:null,width:0,height:0,bytes:0});this.queue=[...a.keys()],this.pump()}pump(){if(this.destroyed)return;let t=[...this.textures.values()].filter(o=>o.state==="loading").length;for(let o of this.queue){if(t>=3)break;let e=this.textures.get(o);if(!e||e.state!=="queued")continue;t++,e.state="loading";let s=e.image=new Image;/^(data|blob):/.test(o)||(s.crossOrigin="anonymous"),s.decoding="async",s.src=o,s.decode().then(()=>{this.destroyed||this.textures.get(o)!==e||(e.width=s.naturalWidth,e.height=s.naturalHeight,e.state="decoded",this.invalidate())},()=>{this.destroyed||this.textures.get(o)!==e||(e.state="failed",e.image=null,this.onError(e.page),this.pump(),this.invalidate())})}}uploadOne(t){let o=this.gl,s=[...t.map(a=>this.url(a)),...this.queue].map(a=>this.textures.get(a)).find(a=>a?.state==="decoded");if(s){try{let[a,i]=Re(s.width,s.height,this.maxTextureSize),n=s.image;if(a!==s.width||i!==s.height){let l=document.createElement("canvas");l.width=a,l.height=i;let c=l.getContext("2d");c.imageSmoothingQuality="high",c.drawImage(n,0,0,a,i),n=l}if(o.activeTexture(o.TEXTURE0),s.texture=this.makeTexture(!0),o.pixelStorei(o.UNPACK_FLIP_Y_WEBGL,!1),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texImage2D(o.TEXTURE_2D,0,o.RGBA8,o.RGBA,o.UNSIGNED_BYTE,n),o.generateMipmap(o.TEXTURE_2D),o.getError()!==o.NO_ERROR)throw new Error("Page texture upload failed");s.bytes=Math.ceil(a*i*4*4/3),s.state="ready",this.totalUploads++}catch{s.texture&&o.deleteTexture(s.texture),s.texture=null,s.state="failed",this.onError(s.page)}finally{s.image=null}this.pump(),[...this.textures.values()].some(a=>a.state==="decoded"||a.state==="loading")&&this.invalidate()}}retry(){for(let t of this.textures.values())t.state==="failed"&&(t.state="queued");this.pump(),this.invalidate()}areReady(t){return t.filter(Boolean).every(o=>["ready","failed"].includes(this.entry(o)?.state))}setSize(t,o){this.size={width:t,height:o},this.invalidate()}bind(t,o){let e=this.gl;e.useProgram(t.handle),e.bindBuffer(e.ARRAY_BUFFER,o.vbo),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,o.ibo);for(let s=0;s<4;s++)e.disableVertexAttribArray(s);t.a.forEach((s,a)=>{s<0||(e.enableVertexAttribArray(s),e.vertexAttribPointer(s,[3,3,2][a],e.FLOAT,!1,32,[0,12,24][a]))})}draw(t){this.gl.drawElements(this.gl.TRIANGLES,t.count,this.gl.UNSIGNED_SHORT,0),this.stats.drawCalls++,this.stats.triangles+=t.count/3}shadowUniforms(t,o){let e=this.gl,s=t.u;e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,this.maskTexture),e.uniform1i(s.Mask,3),e.uniform3fv(s.Light,o.light.direction),e.uniform2fv(s.MaskMin,o.mask.min),e.uniform2fv(s.MaskSize,o.mask.size),e.uniform1f(s.MaskOn,o.mask.on?1:0),e.uniform1f(s.MaskTexel,o.mask.texel),e.uniform1f(s.MaskZ,o.mask.z),e.uniform1f(s.Penumbra,o.mask.penumbra),e.uniform1f(s.ShadowStrength,o.mask.strength)}faceUniforms(t,o,e,s){let a=this.gl;a.activeTexture(a.TEXTURE0),a.bindTexture(a.TEXTURE_2D,this.texture(o)),a.activeTexture(a.TEXTURE1),a.bindTexture(a.TEXTURE_2D,this.texture(e));let i=this.detailEntry(o)||this.entry(o),n=this.detailEntry(e)||this.entry(e);a.uniform2fv(t.FaceCrop,o?.crop||[0,1]),a.uniform2fv(t.FaceFit,Fe(i?.width,i?.height,o?.crop,s)),a.uniform2fv(t.ReverseCrop,e?.crop||[0,1]),a.uniform2fv(t.ReverseFit,Fe(n?.width,n?.height,e?.crop,s))}render(t){if(this.destroyed||this.gl.isContextLost())return!1;let o=performance.now(),e=this.gl,{width:s,height:a}=this.size;if(s<1||a<1)return!1;let i=t.settings,n=t.stock,l=t.aspect,[c,u]=ve(s,a,globalThis.devicePixelRatio||1,i.quality,!!t.loupe);(this.canvas.width!==c||this.canvas.height!==u)&&(this.canvas.width=c,this.canvas.height=u);let f=[...t.stacks.flatMap(g=>[g.page,g.reverse]),...t.leaf?[t.leaf.up,t.leaf.down]:[]].filter(Boolean);this.prepareTextures(f,t.preload||[]);let d=this.totalUploads;if(this.uploadOne(f),t.detail){let L=[...t.stacks.map(P=>P.page),...t.leaf?[t.leaf.up,t.leaf.down]:[]].filter(Boolean).filter(P=>{let C=this.entry(P);return!P.hd||C?.state!=="ready"?!1:t.detail.zoomed||t.detail.pagePixels>C.width*(P.crop?.[1]??1)*1.05});this.prepareDetail(L,this.totalUploads===d)}this.stats.drawCalls=0,this.stats.triangles=0;let h=t.camera,p=1.9,v=l/2+1.35,x=l/2+.35;if(t.mask={on:!1,min:[t.camera.center-p,-v],size:[p*2,v+x],texel:p*2/Y,z:1.25,penumbra:.06+i.softness*.42,strength:.42+.2*(1-i.softness)},t.leafPose){let g=t.leafKey;this.leafBuffer.key!==g&&(se(this.leafGrid,t.leafPose),this.updateBuffer(this.leafBuffer,this.leafGrid),this.leafBuffer.key=g,this.maskKey="");let L=`${g}|${t.light.direction.join(",")}|${t.mask.min.join(",")}`;if(this.maskAvailable&&(t.mask.on=!0,this.maskKey!==L)){e.bindFramebuffer(e.FRAMEBUFFER,this.maskFramebuffer),e.viewport(0,0,Y,Y),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT),e.disable(e.DEPTH_TEST),e.disable(e.CULL_FACE),e.enable(e.BLEND),e.blendEquation(e.MAX),e.blendFunc(e.ONE,e.ONE),this.bind(this.mask,this.leafBuffer);let P=this.mask.u;e.uniform3fv(P.Light,t.light.direction),e.uniform2fv(P.MaskMin,t.mask.min),e.uniform2fv(P.MaskSize,t.mask.size),e.uniform1f(P.MaskZ,t.mask.z),e.uniform1f(P.Rest,t.leaf?de(t.leaf,t.leafPose.theta):0),this.draw(this.leafBuffer),e.blendEquation(e.FUNC_ADD),e.bindFramebuffer(e.FRAMEBUFFER,null),e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,this.maskTexture),e.generateMipmap(e.TEXTURE_2D),this.maskKey=L,this.maskPasses++}}let T=this.paper,m=T.u,k=t.lighting,w=b(()=>{e.uniformMatrix4fv(m.ViewProjection,!1,h.viewProjection),this.shadowUniforms(T,t),e.uniform1i(m.Face,0),e.uniform1i(m.Reverse,1),e.uniform1i(m.Fiber,2);let g=this.fibreTexture(n.fibre);e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,g.texture),e.uniform1i(m.Marks,4),e.activeTexture(e.TEXTURE4),e.bindTexture(e.TEXTURE_2D,g.marks||this.blank),e.uniform1f(m.Flecks,g.marks?n.flecks??0:0),e.uniform1f(m.Pits,g.marks?n.pits??0:0),e.uniform1f(m.Spread,n.spread??0),e.uniform2f(m.FiberScale,g.scale,g.scale),e.uniform1f(m.Aspect,l),e.uniform3fv(m.Tint,k.tint),e.uniform3fv(m.Eye,h.eye),e.uniform1f(m.Grain,i.grain),e.uniform1f(m.Roughness,i.roughness),e.uniform1f(m.InkGloss,i.inkGloss),e.uniform1f(m.InkBlack,n.inkBlack??.02),e.uniform1f(m.InkSaturation,n.inkSaturation??1),e.uniform1f(m.Formation,n.formation??0),e.uniform1f(m.Toner,n.toner??0),e.uniform1f(m.Film,n.film?1:0),e.uniform1f(m.Key,k.key),e.uniform1f(m.Ambient,k.ambient),e.uniform1f(m.Specular,k.specular),e.uniform1f(m.Exposure,i.exposure),e.uniform1f(m.Softness,i.softness)},"paperCommon"),_=n.back,M=b(g=>{_&&(e.uniform1f(m.Grain,Math.min(1,i.grain*(g?_.grain??1:1))),e.uniform1f(m.Roughness,Math.min(1,i.roughness*(g?_.roughness??1:1))))},"side"),F=b(()=>{let g=t.leaf;e.enable(e.DEPTH_TEST),e.enable(e.CULL_FACE),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA),e.enable(e.POLYGON_OFFSET_FILL),e.polygonOffset(-1,-2),e.frontFace(g.side>0?e.CCW:e.CW),this.bind(T,this.leafBuffer),w();let L=i.showThrough*(g.cover?.2:1),P=Math.min(t.leafPose.alpha,Math.PI-t.leafPose.alpha),C=Math.max(0,1-P/.35)*Math.max(0,1-Math.abs(t.leafPose.beta)/.6);e.uniform1f(m.Receive,0),e.uniform1f(m.SpineShade,C),e.uniform1f(m.Inset,0);for(let[V,H,B,N,K]of[[e.BACK,g.up,g.down,g.side<0,1],[e.FRONT,g.down,g.up,g.side>0,-1]])e.cullFace(V),this.faceUniforms(m,H,B,l),e.uniform1f(m.FlipU,N?1:0),e.uniform1f(m.NormalSign,K),M(N),e.uniform1f(m.ShowThrough,L),e.uniform1f(m.Transmit,Math.min(.5,L*4)),this.draw(this.leafBuffer);e.disable(e.POLYGON_OFFSET_FILL)},"drawLeaf");e.viewport(0,0,c,u),e.clearColor(0,0,0,0),e.clearDepth(1),e.depthMask(!0),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT);let y=t.leafPose&&t.leaf?me(t.leafPose,t.leaf):null,E={[-1]:0,1:0},R={[-1]:0,1:0};for(let g of t.stacks)E[g.side]=1,R[g.side]=g.top;if(y){let g=t.leaf;for(let[L,P,C]of[[g.side,y.from,g.startTop],[-g.side,y.to,g.endTop]])R[L]=E[L]?O(R[L],C,P):C,E[L]=Math.max(E[L],P)}let U=b(g=>y?g===t.leaf.side?y.from:y.to:0,"inset");this.stats.sides=[E[-1],E[1]],e.disable(e.DEPTH_TEST),e.disable(e.CULL_FACE),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA),this.bind(this.floor,this.floorBuffer),e.uniformMatrix4fv(this.floor.u.ViewProjection,!1,h.viewProjection),this.shadowUniforms(this.floor,t),e.uniform2f(this.floor.u.Sides,E[-1],E[1]),e.uniform1f(this.floor.u.BookHeight,Math.max(E[-1]*R[-1],E[1]*R[1])),e.uniform1f(this.floor.u.Softness,i.softness),e.uniform1f(this.floor.u.Aspect,l),this.draw(this.floorBuffer),e.enable(e.DEPTH_TEST),e.enable(e.CULL_FACE);for(let g of t.stacks){let L=this.stackMesh(g,l,t.mech);e.frontFace(g.side>0?e.CCW:e.CW),e.cullFace(e.BACK);let P=this.edge;this.bind(P,L.edges),e.uniformMatrix4fv(P.u.ViewProjection,!1,h.viewProjection),this.shadowUniforms(P,t),e.uniform3fv(P.u.Tint,k.tint),e.uniform1f(P.u.Leaves,g.leaves),e.uniform1f(P.u.Key,k.key),e.uniform1f(P.u.Ambient,k.ambient),e.uniform1f(P.u.Exposure,i.exposure),this.draw(L.edges),this.bind(T,L.top),w(),this.faceUniforms(m,g.page,t.single?null:g.reverse,l),e.uniform1f(m.FlipU,g.side<0?1:0),e.uniform1f(m.NormalSign,1),M(g.side<0),e.uniform1f(m.ShowThrough,t.single||!g.reverse?0:i.showThrough*(g.cover?.2:1)),e.uniform1f(m.SpineShade,t.single?0:1),e.uniform1f(m.Receive,1),e.uniform1f(m.Transmit,0),e.uniform1f(m.Inset,U(g.side)),this.draw(L.top)}t.leafPose&&t.leaf&&F(),e.disable(e.CULL_FACE),e.disable(e.BLEND);let A=[...this.textures.values()],S=f.every(g=>this.entry(g)?.state==="ready");return Object.assign(this.stats,{textureBytes:A.reduce((g,L)=>g+L.bytes,0),loadedTextures:A.filter(g=>g.state==="ready").length,pendingTextures:A.filter(g=>["queued","loading","decoded"].includes(g.state)).length,maskPasses:this.maskPasses,pixels:c*u,totalUploads:this.totalUploads,webgl:2,ready:S,cpuMs:performance.now()-o,backing:[c,u],anisotropy:this.anisotropyLevel,detailTextures:[...this.detail.values()].filter(g=>g.state==="ready").length,detailBytes:[...this.detail.values()].reduce((g,L)=>g+L.bytes,0),detailPending:[...this.detail.values()].filter(g=>["queued","loading","decoded"].includes(g.state)).length}),S}readPixels(t,o,e,s){let a=new Uint8Array(e*s*4);return this.gl.readPixels(t,o,e,s,this.gl.RGBA,this.gl.UNSIGNED_BYTE,a),a}getStats(){return{...this.stats}}destroy(){if(this.destroyed)return;this.destroyed=!0;let t=this.gl;for(let[o,e]of this.textures)this.removeTexture(o,e);for(let[o,e]of this.detail)this.removeDetail(o,e);this.urls.clear(),this.detailUrls.clear();for(let o of this.stackBuffers.values())this.deleteBuffer(o.top),this.deleteBuffer(o.edges);this.deleteBuffer(this.leafBuffer),this.deleteBuffer(this.floorBuffer);for(let o of[this.blank,...[...this.fibres.values()].flatMap(e=>[e.texture,e.marks].filter(Boolean)),this.maskTexture])t.deleteTexture(o);t.deleteFramebuffer(this.maskFramebuffer),t.deleteVertexArray(this.vao);for(let o of[this.paper,this.edge,this.floor,this.mask])t.deleteProgram(o.handle);t.isContextLost()||t.getExtension("WEBGL_lose_context")?.loseContext()}};export{I as a,q as b,he as c,Pe as d,We as e,z as f,X as g,qe as h,Le as i,je as j,He as k,Ke as l,Ye as m,Ze as n,fe as o,$e as p,Qe as q,Je as r,Fe as s,Oe as t,Se as u};
