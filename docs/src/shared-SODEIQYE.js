import{a as g}from"./shared-AFROVTVC.js";var G=g((s,e=0,o=1)=>Math.min(o,Math.max(e,s)),"clamp"),W=g((s,e,o)=>s+(e-s)*o,"mix"),$=g((s,e,o)=>{let t=G((o-s)/(e-s));return t*t*(3-2*t)},"smoothstep"),X=Math.PI,ee=.11,He=.035,Y=72;function fe({caliper:s=120,gsm:e=120,modulus:o=4.5,curl:t=.5,drape:r=0,pageWidthMm:n=215.9,cover:i=!1}={}){let l=s*1e-6*(i?1.7:1),a=e/1e3*(i?1.7:1),h=o*1e9*l**3/12,f=a*9.81,u=2**((.5-G(t))*1.6),d=Math.cbrt(h/f)*u,c=d*1e3/n,m=1/(1+(c/.42)**1.6),x=n/1e3,M=3.516*Math.sqrt(h/(a*x**4))/Math.sqrt(u),T=G(r);return{bendLength:c,bendLengthMm:d*1e3,softness:m,stiffness:h,weight:f,areal:a,drape:T,thickness:l*1e3/n,omegaFlex:W(G(M*1.7,7,26),13,T),zetaFlex:W(.4+.42*(1-m),1,T),omegaFollow:G(34/Math.sqrt(Math.max(.45,a/.12)),20,40),omegaRelease:G((9.5+4*(1-m))*(a/.12)**.08,8,15)*(1-.35*T)}}g(fe,"paperMechanics");function Ke(s,e){let o=s/X;return Math.min(s,1.55*e.softness*s*(1-o*o))}g(Ke,"restingBend");function ft(s,e,o,t,r=null){let n=G(t/X),i=G(s[1]/(e/2),-1,1),l=.46*i*Math.abs(i)**.25*(.3+.7*o.softness)*(1+.7*(o.drape||0))*(1-n)**.7,a=0;if(r){let h=s[0]-r[0],f=s[1]-r[1],u=Math.hypot(h,f);u>1e-4&&(a=Math.atan2(f,Math.max(h,.04))*$(.03,.22,u)*.8*(1-n))}return G(l+a,-.74,.74)*$(.1,.55,s[0])}g(ft,"foldTilt");function pe({theta:s=0,bend:e=0,tilt:o=0,grip:t=[1,0],aspect:r,mech:n,side:i=1,rise0:l=.006,rise1:a=.006,base0:h=.003,base1:f=.003}){let u=Math.cos(o),d=Math.sin(o),c=ee*u+Math.abs(d)*r/2+He*.3,m=t[0]*u+t[1]*d,x=G(.62*n.bendLength+.07+.5*(n.drape||0),.14,1.1),M=Math.max(0,m-c),T=Math.min(x,M),w=x>0?Math.min(Math.sqrt(G(M/x)),.15+.85*$(.12,.8,m)):0,E=e*w,F=G(s-E,0,X);E=G(E,-F,X-F);let v=T>1e-5?E/T:0,U=Math.max(m-T,c),A=Math.max(...[[0,-1],[0,1],[1,-1],[1,1]].map(([b,y])=>b*u+y*r/2*d))-U,_=Math.max(0,A-T),I=-1.6*n.softness*$(.02,.25,_)*Math.cos(F+E);if(_>1e-4){let b=E+I*_;b<-F&&(I=(-F-E)/_),b>X-F&&(I=(X-F-E)/_)}let S=F/X,B=3*W(l,a,S)/ee,P=W(h,f,S),C=Math.cos(F),j=1.5/Y,H=new Float64Array(Y+1),k=new Float64Array(Y+1),D=new Float64Array(Y+1),p=g(b=>{let y=b<ee?B*(1-b/ee)**2:0;return F+y*C},"angle");k[0]=P,D[0]=p(0);for(let b=1;b<=Y;b++){let y=D[b-1],L=p(b*j),O=p((b-.5)*j);H[b]=H[b-1]+j*(Math.cos(y)+4*Math.cos(O)+Math.cos(L))/6,k[b]=k[b-1]+j*(Math.sin(y)+4*Math.sin(O)+Math.sin(L))/6,D[b]=L}return{theta:s,alpha:F,beta:E,k:v,k2:I,arc:T,fold:U,cphi:u,sphi:d,side:i,aspect:r,grip:t,tilt:o,step:j,bx:H,bz:k,bp:D,lever:w,overhang:_}}g(pe,"leafPose");function J(s,e,o,t,r){let{cphi:n,sphi:i,fold:l,arc:a,k:h,k2:f}=s,u=e*n+o*i,d=-e*i+o*n,c=u-l,m=u,x=0,M=0;if(c>0){let S=Math.min(c,a),R=S,B=0;Math.abs(h)>1e-7&&(M=h*S,R=Math.sin(M)/h,B=(1-Math.cos(M))/h);let P=c-S;if(P>0)if(Math.abs(f)>1e-7){let C=M+f*P;R+=(Math.sin(C)-Math.sin(M))/f,B+=(Math.cos(M)-Math.cos(C))/f,M=C}else R+=P*Math.cos(M),B+=P*Math.sin(M);m=l+R,x=B}let T=m*n-d*i,w=m*i+d*n,E=c>0&&T<ee&&l*n-d*i>=ee,F=T/s.step,v,U,A;if(E||F>=Y){A=s.bp[Y];let S=T-Y*s.step;v=s.bx[Y]+S*Math.cos(A),U=s.bz[Y]+S*Math.sin(A)}else if(F<=0)A=s.bp[0],v=T*Math.cos(A),U=s.bz[0]+T*Math.sin(A);else{let S=Math.floor(F),R=F-S;v=W(s.bx[S],s.bx[S+1],R),U=W(s.bz[S],s.bz[S+1],R),A=W(s.bp[S],s.bp[S+1],R)}let _=Math.cos(A),I=Math.sin(A);if(t[0]=s.side*(v-x*I),t[1]=w,t[2]=U+x*_,r){let S=Math.sin(M),R=Math.cos(M),B=-S*n,P=-S*i,C=R;r[0]=s.side*(B*_-C*I),r[1]=P,r[2]=B*I+C*_}return t}g(J,"leafPoint");function me({side:s,aspect:e,mech:o,rise:t,base:r}){return pe({theta:0,bend:0,tilt:0,grip:[1,0],aspect:e,mech:o,side:s,rise0:t,rise1:t,base0:r,base1:r})}g(me,"stackPose");function ut(s,e,o){if(!e||!o)return s;let t={paper:o,wrapper:!0,blank:!0,alt:e.insideAlt||"Inside of the wrapper, unprinted"};return[{...e.front,paper:o,wrapper:!0},t,...s,{...t},{...e.back,paper:o,wrapper:!0}]}g(ut,"wrapperFaces");function dt(s,e,o,t={}){let r=s.pages,n=s.aspect,i=Math.ceil(r.length/2),l=Math.floor(r.length/2),a=!!t.fold&&i>1,h=s.pageWidthMm||215.9,f=Math.max(1,Math.round(s.plies||1)),u={caliper:e.caliper*f,gsm:e.gsm*f,modulus:(o.modulus??4.5)/f,curl:e.curl,drape:o.drape??0,pageWidthMm:h},d=fe(u),c=fe({...u,cover:!0}),m=g(k=>r[k*2]?.paper||r[k*2+1]?.paper||null,"paperOf"),x=r.some(k=>k?.paper),M=new Map,T=g(k=>(M.has(k)||M.set(k,fe({caliper:k.caliper,gsm:k.gsm,modulus:k.modulus??4.5,curl:k.curl??.5,drape:k.drape??0,pageWidthMm:h})),M.get(k)),"ownMechanics"),w=g(k=>!x&&i>1&&(k===0||k===i-1),"isCover"),E=g(k=>{let D=m(k);return D?T(D):w(k)?c:d},"mechanicsFor"),F=g(k=>Math.max(7e-4,E(k).thickness*1.5),"leafDepth"),v=g((k,D)=>{let p=0;for(let b=k;b<D;b++)p+=F(b);return p},"depth"),U=g((k,D)=>.0015+v(k,D),"top"),A=g(k=>a?{rise:0,base:k}:{rise:.011+k*.6,base:k*.35},"profile"),_=g(k=>{let{rise:D,base:p}=A(k);return J(pe({aspect:n,mech:d,rise0:D,rise1:D,base0:p,base1:p}),.6,0,[0,0,0])[2]},"surface"),I=x&&m(0)?1:0,S=x&&i>1&&m(i-1)?1:0,R=g(k=>k===l&&r.length%2===0,"closedBack"),B=a?k=>R(k)?-.5:.5:k=>k<=I&&i>0?.5:k>=l-S&&r.length%2===0?-.5:0,P=g((k,D,p,b)=>{if(!r[D]||b<=p)return null;let y=U(p,b);return{side:k,page:r[D],pageIndex:D,leaves:b-p,top:y,...A(y)}},"stack"),C=g(k=>a&&!R(k),"folded"),j=g((k,D,p,b)=>{let y=P(-1,k*2-1,0,k);return!y||!a?y:{...y,fold:D,foldTo:p,foldTop:b,radius:ue(v(0,k))}},"leftStack");function H(k,D=null){if(!D){let N=C(k)?1:0;return{center:B(k),stacks:[j(k,N,N,U(k,i)),P(1,k*2,k,i)].filter(Boolean),leaf:null}}let p=D.direction,b=k+p,y=g(N=>C(N)?1:0,"foldOf"),L,O,V={};if(p>0){let N=k,q=U(N,i),K=C(b)?U(b,i):U(0,N+1);L=[j(k,y(k),y(b),U(b,i)),P(1,b*2,b,i)],O={side:1,leafIndex:N,up:r[N*2],down:r[N*2+1],upIndex:N*2,downIndex:N*2+1,cover:w(N),rise0:A(q).rise,base0:A(q).base,rise1:A(K).rise,base1:A(K).base,startTop:q,endTop:K,startZ:_(q),endZ:_(K)},C(b)&&(V={wrap:!0,foldRadius:ue(v(0,b)),foldTop:K})}else{let N=k-1,q=C(k)?U(k,i):U(0,N+1),K=U(N,i);L=[j(b,y(k),y(b),C(k)?q:K),P(1,k*2,k,i)],O={side:-1,leafIndex:N,up:r[N*2+1],down:r[N*2],upIndex:N*2+1,downIndex:N*2,cover:w(N),rise0:A(q).rise,base0:A(q).base,rise1:A(K).rise,base1:A(K).base,startTop:q,endTop:K,startZ:_(q),endZ:_(K)},C(k)&&(V={unwrap:!0,foldRadius:ue(v(0,k)),foldTop:q})}let Z=O.leafIndex===0?1:-1,he=x&&m(O.leafIndex)?{centerSpan:O.side===Z?[.55,.95]:[.05,.45]}:{};return{center:B(k),centerTo:B(b),stacks:L.filter(Boolean),leaf:O,...he,...V}}return g(H,"scene"),{aspect:n,pages:r,leafCount:i,maxSpread:l,centerFor:B,scene:H,mechanicsFor:E,inner:d,cover:c,isCover:w,fold:a}}g(dt,"bookLayout");function Ye(s,e,o,t,r,n,i){let l=G(s)*X,a=Math.max(1e-4,e),h=l*a,f,u,d;if(t<=h){let c=t/a;f=-a*Math.sin(c),u=o-a*(1-Math.cos(c)),d=c}else{let c=t-h;f=-a*Math.sin(l)-c*Math.cos(l),u=o-a*(1-Math.cos(l))-c*Math.sin(l),d=l}return n[0]=f,n[1]=r,n[2]=u,i&&(i[0]=-Math.sin(d),i[1]=0,i[2]=Math.cos(d)),n}g(Ye,"foldPoint");var $e=.075,ue=g(s=>$e+s,"foldRadius");function pt(s,e){let o=s.fold??0,t=s.foldTo??o;if(o===t)return o;let r=G(e/X);return o>t?1-$(.05,.55,r):$(.45,.95,r)}g(pt,"stackFoldAt");var Re=g((s,e,o)=>({fold:e,radius:s.radius,z0:W(s.top,s.foldTop??s.top,e),aspect:o}),"stackFoldPose");function ve(s,e,o=!1){let{columns:t,rows:r,vertices:n}=s,i=[0,0,0],l=[0,0,0],a=o?-1:1;for(let h=0;h<=r;h++)for(let f=0;f<=t;f++){let u=Ue(f,t),d=h/r,c=(h*(t+1)+f)*8;Ye(e.fold,e.radius,e.z0,u,(d-.5)*e.aspect,i,l),n[c]=i[0],n[c+1]=i[1],n[c+2]=i[2],n[c+3]=l[0]*a,n[c+4]=l[1]*a,n[c+5]=l[2]*a,n[c+6]=u,n[c+7]=d}return s}g(ve,"fillFold");var ge=.002,xe=.03,Fe=g(s=>$(ge,xe,s),"liftWeight"),be=g((s,e)=>W(s.startZ,s.endZ,G(e/X)),"leafRest"),de=[[.3,.08],[.3,.92],[.55,.5],[.8,.08],[.8,.92],[1,0],[1,.5],[1,1]];function Ae(s,e){let o=[0,0,0],t=0,r=0;for(let[n,i]of de)J(s,n,(i-.5)*s.aspect,o),e.side*o[0]>0?t+=1-Fe(o[2]-e.startZ):r+=1-Fe(o[2]-e.endZ);return{from:t/de.length,to:r/de.length}}g(Ae,"leafLanding");function Ze(s,e){if(s.centerTo===void 0||s.centerTo===s.center)return s.center;let[o,t]=s.centerSpan||[.12,.88];return W(s.center,s.centerTo,$(o,t,e/X))}g(Ze,"turnCenter");function Qe(s,e,o,t,r,n=0){let i=e.mechanicsFor(s.leafIndex);return pe({theta:r,bend:Ke(r,i)+n,tilt:t,grip:o,aspect:e.aspect,mech:i,side:s.side,rise0:s.rise0,rise1:s.rise1,base0:s.base0,base1:s.base1})}g(Qe,"heldPose");function mt(s,e,o,t,r,n,i=48){let l=[0,0,0],a=s.side*n,h=1/0;for(let f=0;f<=i;f++){let u=X*f/i;J(Qe(s,e,t,r,u),t[0],t[1],l);let d=Math.min(h,s.side*(l[0]-Ze(o,u)));if(f===0&&a>=d)return 0;if(d<=a){let c=h-d>1e-9?(h-a)/(h-d):1;return X*(f-1+G(c))/i}h=d}return X}g(mt,"solveGrip");function vt(s,e,o,t,r,n){let i=Math.max(1,Math.ceil(n*240)),l=n/i;for(let a=0;a<i;a++)e+=(-t*t*(s-o)-2*r*t*e)*l,s+=e*l;return[s,e]}g(vt,"springStep");var z={perspective(s,e,o,t){let r=1/Math.tan(s/2),n=1/(o-t);return[r/e,0,0,0,0,r,0,0,0,0,(t+o)*n,-1,0,0,2*t*o*n,0]},lookAt(s,e,o){let t=s[0]-e[0],r=s[1]-e[1],n=s[2]-e[2],i=Math.hypot(t,r,n);t/=i,r/=i,n/=i;let l=o[1]*n-o[2]*r,a=o[2]*t-o[0]*n,h=o[0]*r-o[1]*t;i=Math.hypot(l,a,h),l/=i,a/=i,h/=i;let f=r*h-n*a,u=n*l-t*h,d=t*a-r*l;return[l,f,t,0,a,u,r,0,h,d,n,0,-(l*s[0]+a*s[1]+h*s[2]),-(f*s[0]+u*s[1]+d*s[2]),-(t*s[0]+r*s[1]+n*s[2]),1]},multiply(s,e){let o=new Array(16);for(let t=0;t<4;t++)for(let r=0;r<4;r++)o[t*4+r]=s[r]*e[t*4]+s[4+r]*e[t*4+1]+s[8+r]*e[t*4+2]+s[12+r]*e[t*4+3];return o},invert(s){let[e,o,t,r,n,i,l,a,h,f,u,d,c,m,x,M]=s,T=e*i-o*n,w=e*l-t*n,E=e*a-r*n,F=o*l-t*i,v=o*a-r*i,U=t*a-r*l,A=h*m-f*c,_=h*x-u*c,I=h*M-d*c,S=f*x-u*m,R=f*M-d*m,B=u*M-d*x,P=1/(T*B-w*R+E*S+F*I-v*_+U*A);return[(i*B-l*R+a*S)*P,(t*R-o*B-r*S)*P,(m*U-x*v+M*F)*P,(u*v-f*U-d*F)*P,(l*I-n*B-a*_)*P,(e*B-t*I+r*_)*P,(x*E-c*U-M*w)*P,(h*U-u*E+d*w)*P,(n*R-i*I+a*A)*P,(o*I-e*R-r*A)*P,(c*v-m*E+M*T)*P,(f*E-h*v-d*T)*P,(i*_-n*S-l*A)*P,(e*S-o*_+t*A)*P,(m*w-c*F-x*T)*P,(h*F-f*w+u*T)*P]}};function gt({stageWidth:s,stageHeight:e,aspect:o,center:t=0,tilt:r=0,fov:n=32,overscan:i=null,overscanX:l=0,overscanY:a=0,single:h=!1,fold:f=!1,zoom:u=null}){let d=i||{left:l,right:l,top:a,bottom:a},c=s/Math.max(1,e),m=h?.68:f?.6:1.12,x=o/2*1.1+.02,M=Math.max(x,m/c),T=n*X/180,w=M/Math.tan(T/2),E=r*X/180,F=[h?.5:t,0,0],v=[F[0],-w*Math.sin(E),w*Math.cos(E)],U=z.perspective(T,c,w*.25,w*4),A=z.lookAt(v,F,[0,1,0]),_=z.multiply(U,A);u&&(u.s!==1||u.x||u.y)&&(_=z.multiply([u.s,0,0,0,0,u.s,0,0,0,0,1,0,u.x,u.y,0,1],_));let I=-1-2*d.left,S=1+2*d.right,R=-1-2*d.bottom,B=1+2*d.top,P=[2/(S-I),0,0,0,0,2/(B-R),0,0,0,0,1,0,-(S+I)/(S-I),-(B+R)/(B-R),0,1],C=z.multiply(P,_);return{eye:v,target:F,distance:w,center:F[0],viewProjection:C,stageViewProjection:_,inverse:z.invert(_),angle:E,halfH:M,overscan:{...d}}}g(gt,"bookCamera");function xt(s,e,o,t){let r=s.stageViewProjection,[n,i,l]=e,a=r[0]*n+r[4]*i+r[8]*l+r[12],h=r[1]*n+r[5]*i+r[9]*l+r[13],f=r[3]*n+r[7]*i+r[11]*l+r[15];return[(a/f+1)/2*o,(1-h/f)/2*t]}g(xt,"projectToStage");function bt(s,e,o,t,r){let n=e/t*2-1,i=1-o/r*2,l=g(d=>{let c=s.inverse,m=c[0]*n+c[4]*i+c[8]*d+c[12],x=c[1]*n+c[5]*i+c[9]*d+c[13],M=c[2]*n+c[6]*i+c[10]*d+c[14],T=c[3]*n+c[7]*i+c[11]*d+c[15];return[m/T,x/T,M/T]},"unproject"),a=l(-1),h=l(1),f=[h[0]-a[0],h[1]-a[1],h[2]-a[2]],u=Math.hypot(...f);return{origin:a,direction:f.map(d=>d/u)}}g(bt,"cameraRay");function Se(s,e){if(Math.abs(s.direction[2])<1e-6)return null;let o=(e-s.origin[2])/s.direction[2];return[s.origin[0]+s.direction[0]*o,s.origin[1]+s.direction[1]*o,e]}g(Se,"rayAtHeight");function Mt(s,e,o,t){let r=null;for(let n of e){let i=me({side:n.side,aspect:o,mech:t,rise:n.rise,base:n.base}),l=n.top,a=Se(s,l),h=[0,0,0];for(let c=0;c<3&&a;c++){let m=G(n.side*a[0],0,1.2);J(i,m,a[1],h),a=Se(s,h[2])}if(!a)continue;let f=n.side*a[0];if(f<-.01||f>1.02||Math.abs(a[1])>o/2+.02)continue;let u=0,d=1.05;for(let c=0;c<30;c++){let m=(u+d)/2;n.side*J(i,m,a[1],h)[0]<f?u=m:d=m}(!r||a[2]>r.z)&&(r={side:n.side,s:G((u+d)/2),y:G(a[1],-o/2,o/2),z:a[2],stack:n})}return r}g(Mt,"hitStack");function ne(s,e){let o=(s+1)*(e+1),t=new Float32Array(o*8),r=new Uint16Array(s*e*6),n=0;for(let i=0;i<e;i++)for(let l=0;l<s;l++){let a=i*(s+1)+l,h=a+s+1;r[n++]=a,r[n++]=a+1,r[n++]=h,r[n++]=a+1,r[n++]=h+1,r[n++]=h}return{columns:s,rows:e,vertices:t,indices:r}}g(ne,"createGrid");var Ue=g((s,e)=>{let o=s/e;return o-.06*Math.sin(2*X*o)},"columnAt");function Me(s,e){let{columns:o,rows:t,vertices:r}=s,n=[0,0,0],i=[0,0,0],l=e.aspect;for(let a=0;a<=t;a++)for(let h=0;h<=o;h++){let f=Ue(h,o),u=a/t,d=(a*(o+1)+h)*8;J(e,f,(u-.5)*l,n,i),r[d]=n[0],r[d+1]=n[1],r[d+2]=n[2],r[d+3]=i[0],r[d+4]=i[1],r[d+5]=i[2],r[d+6]=f,r[d+7]=u}return s}g(Me,"fillLeaf");function _e(s,e,o,t=40){let r=[],n=[],i=[0,0,0],l=s.aspect,a=s.side,h=g((u,d)=>{let c=r.length/8;u.forEach(([m,x,M,T],w)=>{if(r.push(m,x,M,...d,T,1),r.push(m,x,0,...d,T,0),w>0){let E=c+(w-1)*2;n.push(E,E+1,E+2,E+1,E+3,E+2)}})},"quadStrip");for(let[u,d]of[[-l/2,-1],[l/2,1]]){let c=[];for(let m=0;m<=t;m++){let x=m/t;J(s,x,u,i),c.push([i[0],i[1],i[2],x])}d>0&&c.reverse(),h(c,[0,d,0])}let f=[];for(let u=0;u<=4;u++){let d=u/4;J(s,1,(d-.5)*l,i),f.push([i[0],i[1],i[2],d])}return h(f,[a,0,0]),{vertices:new Float32Array(r),indices:new Uint16Array(n),leaves:o}}g(_e,"stackEdges");function Te(s="auto",e=!1){return e?s==="economy"?{cap:1,pixels:4e6}:s==="high"?{cap:3,pixels:24e6}:{cap:3,pixels:18e6}:s==="economy"?{cap:1,pixels:2e6}:s==="high"?{cap:3,pixels:14e6}:{cap:3,pixels:1e7}}g(Te,"framebufferBudget");function Pe(s,e,o,t="auto",r=!1){let{cap:n,pixels:i}=Te(t,r),l=Math.min(o||1,n),a=l;return s*e*a*a>i*1.01&&(a=Math.max(Math.min(1,l),l/Math.ceil(l/Math.sqrt(i/(s*e))))),[Math.max(1,Math.round(s*a)),Math.max(1,Math.round(e*a)),a]}g(Pe,"framebufferSize");function Tt(s,e,o,t,r="auto"){let{cap:n,pixels:i}=Te(r),l=Math.min(t||1,n),a=i*.995/(l*l),h=o.left+o.right,f=o.top+o.bottom,u=1;if((s+h)*(e+f)>a){let d=h*f,c=s*f+e*h,m=s*e-a;u=m>=0?0:d>1e-9?(-c+Math.sqrt(c*c-4*d*m))/(2*d):c>0?-m/c:1,u=G(u)}return{left:o.left*u,right:o.right*u,top:o.top*u,bottom:o.bottom*u,scale:l,fitted:u}}g(Tt,"fitOverscan");function kt(s,e,o,t,r,n="auto"){let{cap:i,pixels:l}=Te(n,!0),a=Math.min(r||1,i),h=s+o.left+o.right,f=e+o.top+o.bottom,u=l*.995/(a*a)/h-f,d=t.top+t.bottom,c=d>1e-9?G(u/d):1;return{left:o.left,right:o.right,top:o.top+t.top*c,bottom:o.bottom+t.bottom*c,scale:a,fitted:c}}g(kt,"fitLoupe");var te=`#version 300 es
precision highp float;
precision highp int;
`,ie=`${te}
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
}`,ke=`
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
}`,Be=`
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 toSRGB(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
// Highlights roll off instead of clipping; everything below stays exact so a
// flat page at rest shows the artwork's own values.
vec3 shoulder(vec3 c) { vec3 knee = vec3(0.94); return mix(c, knee + 0.06 * tanh((c - knee) / 0.06), step(knee, c)); }
const float PI = 3.14159265;
`,Le=`${te}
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
${ke}
${Be}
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
}`,Ie=`${te}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform vec3 uTint;
uniform float uLeaves, uKey, uAmbient, uExposure;
${ke}
${Be}
void main() {
  vec3 n = normalize(vNormal);
  float f = vUV.y * uLeaves;
  float w = fwidth(f);
  float lines = mix(0.5 + 0.5 * cos(6.2831853 * f), 0.5, smoothstep(0.3, 0.7, w));
  vec3 albedo = uTint * (0.8 + 0.1 * lines) * (0.9 + 0.1 * vUV.y);
  float shadow = leafShadow(vWorld);
  vec3 c = albedo * (uAmbient * (0.62 + 0.38 * n.z) + uKey * max(dot(n, uLight), 0.0) * (1.0 - shadow));
  outColor = vec4(toSRGB(shoulder(c * uExposure)), 1.0);
}`,Ce=`${te}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform vec2 uSides;
uniform float uBookHeight, uSoftness, uAspect;
// A folded book (bookLayout's fold): the pages folded behind the page, whose
// curl reaches uCurl.y left of the spine (weight uCurl.x). The curl stands
// clear of the table, so no contact line runs along it, and its block of
// shadow stays in under the paper: its soft edge would show as a grey band
// beside the roll and square off its rounded ends. What shows is the drop
// below the foot, continuing the page's.
uniform vec2 uCurl;
${ke}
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
  vec4 curl = vec4(-0.6 * uCurl.y, 0.0, -h, h);
  float leftSide = max(uSides.x, uCurl.x);
  float drop = (max(uSides.x * box(p - away, left, blur), uCurl.x * box(p - away, curl, blur)) + uSides.y * box(p - away, right, blur)) * 0.2;
  // Beside a curl the page's own contact line does not stop dead at the
  // spine: the paper lifts into the fold, so it fades in from there.
  float lifts = mix(1.0, smoothstep(0.0, 0.05, p.x), uCurl.x * (1.0 - uSides.x));
  float rim = (uSides.x * box(p, left + vec4(-0.003, 0.003 * (1.0 - uSides.y), -0.003, 0.003), 0.006)
             + uSides.y * lifts * box(p, right + vec4(-0.003 * (1.0 - leftSide), 0.003, -0.003, 0.003), 0.006)) * 0.32;
  float a = max(max(drop, rim), leafShadow(vec3(p, 0.0)) * 0.85);
  outColor = vec4(vec3(0.11, 0.1, 0.085) * a, a);
}`,De=`${te}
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
}`,Ne=`${te}
in float vHeight;
in float vLift;
out vec4 outColor;
void main() {
  float lifted = smoothstep(${ge.toFixed(4)}, ${xe.toFixed(4)}, vLift);
  outColor = vec4(lifted, clamp(vHeight, 0.0, 1.0) * lifted, 0.0, 1.0);
}`;var We=1024*1024,je=10,Je=112*We,ze=4,et=2,tt=48*We,se=512,we=[64,26],oe={pulp:{size:256,scale:4.2,make:g(s=>at(s),"make")},kozo:{size:512,scale:2.1,make:g(s=>lt(s),"make")},groundwood:{size:512,scale:2.1,make:g(s=>ct(s),"make")},rice:{size:512,scale:2.1,make:g(s=>ht(s),"make")}},Ge=new Set,Q=new Map,ye=new Map,re,ae=!1;function ot(s){let e=Object.hasOwn(oe,s)?s:"pulp";return Q.has(e)?Promise.resolve():(ye.has(e)||ye.set(e,new Promise(o=>{let t=g(()=>{Q.has(e)||Q.set(e,oe[e].make(oe[e].size)),o()},"here");if(ae){t();return}setTimeout(()=>{Q.has(e)||(ae=!0,t())},2500);try{re||=new Worker(new URL("./print-fibre-worker.js",import.meta.url),{type:"module"}),re.addEventListener("message",g(function r({data:n}){n.key===e&&(re.removeEventListener("message",r),Q.set(e,n.made),o())},"done")),re.addEventListener("error",()=>{ae=!0,t()},{once:!0}),re.postMessage(e)}catch{ae=!0,t()}})),ye.get(e))}g(ot,"primeFibre");var st=g(s=>Q.has(Object.hasOwn(oe,s)?s:"pulp"),"fibreReady"),Ee=/^Apple/.test(globalThis.navigator?.vendor||""),rt=Ee||typeof createImageBitmap!="function";function Oe(s,e="auto"){if(rt||/^(data|blob):/.test(s)){let t=new Image;return/^(data|blob):/.test(s)||(t.crossOrigin="anonymous"),t.decoding="async",t.src=s,{ready:t.decode().then(()=>t),cancel(){t.src=""}}}let o=new AbortController;return{ready:fetch(s,{signal:o.signal,priority:e}).then(t=>{if(!t.ok)throw new Error(`${t.status} ${s}`);return t.blob()}).then(t=>createImageBitmap(t,{premultiplyAlpha:"none"})),cancel(){o.abort()}}}g(Oe,"loadPicture");var nt=g(s=>s<=.04045?s/12.92:((s+.055)/1.055)**2.4,"linear");function le(s,e,o,t){let r=g((a,h)=>{let f=s.createShader(a);return s.shaderSource(f,h),s.compileShader(f),f},"shader"),n=r(s.VERTEX_SHADER,e),i=r(s.FRAGMENT_SHADER,o),l=s.createProgram();return s.attachShader(l,n),s.attachShader(l,i),s.linkProgram(l),{handle:l,vertex:n,fragment:i,uniforms:t}}g(le,"startProgram");function it(s,{handle:e,vertex:o,fragment:t,uniforms:r}){if(!s.getProgramParameter(e,s.LINK_STATUS)){let n=s.getShaderInfoLog(o)||s.getShaderInfoLog(t)||s.getProgramInfoLog(e);throw s.deleteShader(o),s.deleteShader(t),s.deleteProgram(e),new Error(n||"Paper shader could not compile")}return s.deleteShader(o),s.deleteShader(t),{handle:e,u:Object.fromEntries(r.map(n=>[n,s.getUniformLocation(e,`u${n}`)])),a:["Position","Normal","UV"].map(n=>s.getAttribLocation(e,`a${n}`))}}g(it,"finishProgram");function Xe(s,e,o,t){if(!s||!e)return[1,1];let r=e/(s*(o?.[1]||1));return r>t?[t/r,1]:[1,r/t]}g(Xe,"pageTextureFit");function at(s=256){let e=new Float32Array(s*s),o=2402396455,t=g(()=>(o=Math.imul(o,1664525)+1013904223>>>0,o/4294967296),"random"),r=g((n,i)=>(i%s+s)%s*s+(n%s+s)%s,"at");for(let[n,i]of[[8,.5],[16,.32],[32,.2],[64,.12]]){let l=Array.from({length:n*n},t),a=g((h,f)=>l[(f%n+n)%n*n+(h%n+n)%n],"g");for(let h=0;h<s;h++)for(let f=0;f<s;f++){let u=f/s*n,d=h/s*n,c=Math.floor(u),m=Math.floor(d),x=u-c,M=d-m;x=x*x*(3-2*x),M=M*M*(3-2*M);let T=(a(c,m)*(1-x)+a(c+1,m)*x)*(1-M)+(a(c,m+1)*(1-x)+a(c+1,m+1)*x)*M;e[h*s+f]+=(T-.5)*i}}for(let n=0;n<s*s/5;n++){let i=t()*s,l=t()*s,a=(t()-.5)*1.4,h=3+t()*10,f=(t()-.5)*.35;for(let u=0;u<h;u++)e[r(Math.round(i+Math.cos(a)*u),Math.round(l+Math.sin(a)*u))]+=f*Math.sin(Math.PI*(u+.5)/h)}return ce(e,s)}g(at,"makePaperFibre");function lt(s=512){let e=new Float32Array(s*s),o=new Float32Array(s*s),t=1563181495,r=g(()=>(t=Math.imul(t,1664525)+1013904223>>>0,t/4294967296),"random"),n=g((l,a)=>(a%s+s)%s*s+(l%s+s)%s,"at"),i=g((l,a,h,f=1)=>{let u=Math.floor(l),d=Math.floor(a),c=l-u,m=a-d;for(let[x,M]of[[n(u,d),(1-c)*(1-m)],[n(u+1,d),c*(1-m)],[n(u,d+1),(1-c)*m],[n(u+1,d+1),c*m]])e[x]+=h*M*f,o[x]+=h*M},"splat");for(let[l,a]of[[4,.34],[8,.3],[16,.18],[32,.1],[64,.05]]){let h=Array.from({length:l*l},r),f=g((u,d)=>h[(d%l+l)%l*l+(u%l+l)%l],"g");for(let u=0;u<s;u++)for(let d=0;d<s;d++){let c=d/s*l,m=u/s*l,x=Math.floor(c),M=Math.floor(m),T=c-x,w=m-M;T=T*T*(3-2*T),w=w*w*(3-2*w);let E=(f(x,M)*(1-T)+f(x+1,M)*T)*(1-w)+(f(x,M+1)*(1-T)+f(x+1,M+1)*T)*w;e[u*s+d]+=(E-.5)*a,o[u*s+d]+=(E-.5)*a}}for(let l=0;l<s*s/8;l++){let a=r()*s,h=r()*s,f=(r()-.5)*1.6,u=2+r()*7,d=(r()-.5)*.24;for(let c=0;c<u;c++)i(a+Math.cos(f)*c,h+Math.sin(f)*c,d*Math.sin(Math.PI*(c+.5)/u))}for(let l=0;l<s*s/200;l++){let a=r()*s,h=r()*s,f=(r()-.5)*2.6,u=25+r()*75,d=.08+r()*.18,c=(r()-.5)*.024;for(let m=0;m<u;m++)i(a,h,d*Math.sqrt(Math.max(0,Math.sin(Math.PI*(m+.5)/u))),.45),a+=Math.cos(f),h+=Math.sin(f),f+=c+(r()-.5)*.035}for(let l of[e,o]){let a=0;for(let h of l)a+=h;a/=l.length;for(let h=0;h<l.length;h++)l[h]-=a}return ce(e,s,o)}g(lt,"makeKozoFibre");function ct(s=512){let e=s*s,o=new Float32Array(e),t=new Float32Array(e),r=new Float32Array(e),n=1000216517,i=g(()=>(n=Math.imul(n,1664525)+1013904223>>>0,n/4294967296),"random"),l=g(c=>(c%s+s)%s,"wrap"),a=g((c,m,x,M,T,w=0)=>{let E=Math.floor(c),F=Math.floor(m),v=c-E,U=m-F,A=l(E),_=l(E+1),I=l(F)*s,S=l(F+1)*s,R=(1-v)*(1-U),B=v*(1-U),P=(1-v)*U,C=v*U;o[I+A]+=x*M*R,o[I+_]+=x*M*B,o[S+A]+=x*M*P,o[S+_]+=x*M*C,t[I+A]+=x*T*R,t[I+_]+=x*T*B,t[S+A]+=x*T*P,t[S+_]+=x*T*C,w&&(r[I+A]+=w*R,r[I+_]+=w*B,r[S+A]+=w*P,r[S+_]+=w*C)},"splat");for(let[c,m,x,M]of[[8,.08,.04,1],[16,.18,.06,1],[32,.2,.1,.9],[64,.1,.3,.55],[128,.05,.85,.25],[256,.045,1,.15]]){let T=new Float32Array(c*c);for(let w=0;w<T.length;w++)T[w]=i()-.5;for(let w=0;w<s;w++){let E=w/s*c,F=Math.floor(E),v=E-F;v=v*v*(3-2*v);let U=F%c*c,A=(F+1)%c*c;for(let _=0;_<s;_++){let I=_/s*c,S=Math.floor(I),R=I-S;R=R*R*(3-2*R);let B=S%c,P=(S+1)%c,C=(T[U+B]*(1-R)+T[U+P]*R)*(1-v)+(T[A+B]*(1-R)+T[A+P]*R)*v;o[w*s+_]+=C*m*x,t[w*s+_]+=C*m*M}}}for(let c=0;c<e/5;c++){let m=i()*s,x=i()*s,M=(i()-.5)*2.2,T=3+i()*9,w=(i()-.5)*.26,E=(i()-.5)*.6;for(let F=0;F<T;F++)a(m,x,w*Math.max(0,Math.sin(Math.PI*(F+.5)/T)),.75,.45),m+=Math.cos(M),x+=Math.sin(M),M+=E/T}for(let c=0;c<e;c++)o[c]+=(i()-.5)*.07;for(let c=0;c<e/7e3;c++){let m=i()*s,x=i()*s,M=(i()-.5)*2,T=10+i()*10,w=.1+i()*.08,E=.1+i()*.14;for(let F=0;F<T;F++){let v=Math.sqrt(Math.max(0,Math.sin(Math.PI*(F+.5)/T)));a(m,x,w*v,.8,.6,E*v),m+=Math.cos(M),x+=Math.sin(M),M+=(i()-.5)*.08}}for(let c=0;c<e/9e3;c++){let m=i()*s,x=i()*s,M=.45+i()*.4,T=.4+i()*.8;for(let w=-2;w<=2;w++)for(let E=-2;E<=2;E++){let F=Math.max(0,1-Math.hypot(E,w)/(T+.5));F>0&&a(m+E,x+w,.02*F,1,1,M*F)}}for(let c of[o,t]){let m=0;for(let x=0;x<e;x++)m+=c[x];m/=e;for(let x=0;x<e;x++)c[x]-=m}let h=Float32Array.from(o).sort(),f=h[Math.floor(e*.015)],u=h[Math.floor(e*.04)],d=new Uint8Array(e*4);for(let c=0;c<e;c++){let m=Math.min(1,Math.max(0,(u-o[c])/(u-f)));d[c*4]=Math.round(Math.min(1,r[c])*255),d[c*4+1]=Math.round(m*m*(3-2*m)*255),d[c*4+3]=255}return{fibre:ce(o,s,t),marks:d}}g(ct,"makeGroundwoodFibre");function ht(s=512){let e=s*s,o=new Float32Array(e),t=new Float32Array(e),r=1779033703,n=g(()=>(r=Math.imul(r,1664525)+1013904223>>>0,r/4294967296),"random"),i=g(a=>(a%s+s)%s,"wrap"),l=g((a,h,f,u)=>{let d=Math.floor(a),c=Math.floor(h),m=a-d,x=h-c,M=i(d),T=i(d+1),w=i(c)*s,E=i(c+1)*s,F=(1-m)*(1-x),v=m*(1-x),U=(1-m)*x,A=m*x;o[w+M]+=f*u*F,o[w+T]+=f*u*v,o[E+M]+=f*u*U,o[E+T]+=f*u*A,t[w+M]+=f*F,t[w+T]+=f*v,t[E+M]+=f*U,t[E+T]+=f*A},"splat");for(let[a,h,f]of[[4,.14,.2],[8,.22,.2],[16,.16,.25],[32,.09,.4],[64,.05,.6]]){let u=new Float32Array(a*a);for(let d=0;d<u.length;d++)u[d]=n()-.5;for(let d=0;d<s;d++){let c=d/s*a,m=Math.floor(c),x=c-m;x=x*x*(3-2*x);let M=m%a*a,T=(m+1)%a*a;for(let w=0;w<s;w++){let E=w/s*a,F=Math.floor(E),v=E-F;v=v*v*(3-2*v);let U=F%a,A=(F+1)%a,_=(u[M+U]*(1-v)+u[M+A]*v)*(1-x)+(u[T+U]*(1-v)+u[T+A]*v)*x;o[d*s+w]+=_*h*f,t[d*s+w]+=_*h}}}for(let a=0;a<e/10;a++){let h=n()*s,f=n()*s,u=n()*Math.PI*2,d=2+n()*6,c=(n()-.5)*.14;for(let m=0;m<d;m++)l(h,f,c*Math.sin(Math.PI*(m+.5)/d),.6),h+=Math.cos(u),f+=Math.sin(u)}for(let a=0;a<e/1300;a++){let h=n()*s,f=n()*s,u=n()*Math.PI*2,d=(n()-.5)*.05,c=40+n()*110,m=.18+n()*.2;for(let x=0;x<c;x++)l(h,f,m*Math.sqrt(Math.max(0,Math.sin(Math.PI*(x+.5)/c))),.12),h+=Math.cos(u),f+=Math.sin(u),d+=(n()-.5)*.03,d*=.97,u+=d}for(let a of[o,t]){let h=0;for(let f=0;f<e;f++)h+=a[f];h/=e;for(let f=0;f<e;f++)a[f]-=h}return ce(o,s,t)}g(ht,"makeRiceFibre");function ce(s,e,o=s){let t=g((i,l)=>(l%e+e)%e*e+(i%e+e)%e,"at"),r=new Uint8Array(e*e*4),n=g(i=>Math.round(Math.min(1,Math.max(0,i))*255),"byte");for(let i=0;i<e;i++)for(let l=0;l<e;l++){let a=(s[t(l+1,i)]-s[t(l-1,i)])*2.2,h=(s[t(l,i+1)]-s[t(l,i-1)])*2.2,f=Math.hypot(a,h,1),u=(i*e+l)*4;r[u]=n(.5-a/f*.5),r[u+1]=n(.5-h/f*.5),r[u+2]=n(.5+.5/f),r[u+3]=n(.5+o[i*e+l]*.9)}return r}g(ce,"fibreBytes");function Ve(s,e,o,t=Je/je){let r=Math.min(1,o/Math.max(s,e),Math.sqrt(t/(s*e*4*4/3)));return[Math.max(1,Math.floor(s*r)),Math.max(1,Math.floor(e*r))]}g(Ve,"artworkSize");var qe=class{static{g(this,"PaperRenderer")}constructor(e,{resolveUrl:o,invalidate:t,onError:r}){Object.assign(this,{canvas:e,resolveUrl:o,invalidate:t,onError:r}),this.textures=new Map,this.urls=new Map,this.detail=new Map,this.detailUrls=new Map,this.detailClock=0,this.detailLimit=globalThis.matchMedia?.("(pointer: coarse)").matches?et:ze,this.queue=[],this.destroyed=!1,this.size={width:0,height:0},this.stats={drawCalls:0,triangles:0,textureBytes:0,loadedTextures:0,pendingTextures:0,maskPasses:0,pixels:0,ready:!1,cpuMs:0},this.maskPasses=0,this.totalUploads=0;let n=e.getContext("webgl2",{alpha:!0,antialias:!1,premultipliedAlpha:!0,depth:!0,stencil:!1,powerPreference:"default",preserveDrawingBuffer:!1});if(!n)throw new Error("WebGL2 is unavailable");this.gl=n,this.maxTextureSize=Math.min(4096,n.getParameter(n.MAX_TEXTURE_SIZE)),this.anisotropy=n.getExtension("EXT_texture_filter_anisotropic"),this.anisotropyLevel=this.anisotropy?Math.min(16,n.getParameter(this.anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1,this.compiler=n.getExtension("KHR_parallel_shader_compile");let i=["Mask","Light","MaskMin","MaskSize","MaskOn","MaskTexel","MaskZ","Penumbra","ShadowStrength"];this.starting={},this.starting.paper=le(n,ie,Le,["ViewProjection",...i,"Face","Reverse","Fiber","FaceCrop","FaceFit","ReverseCrop","ReverseFit","FiberScale","FlipU","NormalSign","Aspect","Tint","Eye","Grain","Roughness","InkGloss","ShowThrough","InkBlack","InkSaturation","Formation","Toner","Marks","Flecks","Pits","Spread","Key","Ambient","Specular","Exposure","SpineShade","Receive","Transmit","Softness","Inset","Film","SeeThrough","Rest","Under","Cockle"]),this.starting.edge=le(n,ie,Ie,["ViewProjection",...i,"Tint","Leaves","Key","Ambient","Exposure"]),this.starting.floor=le(n,ie,Ce,["ViewProjection",...i,"Sides","BookHeight","Softness","Aspect","Curl"]),this.starting.mask=le(n,De,Ne,["Light","MaskMin","MaskSize","MaskZ","Rest"]),this.vao=n.createVertexArray(),n.bindVertexArray(this.vao),n.enable(n.DEPTH_TEST),n.depthFunc(n.LEQUAL),this.blank=this.makeTexture(),n.texImage2D(n.TEXTURE_2D,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,new Uint8Array([255,255,255,255])),this.fibres=new Map,this.createMask(),this.leafGrid=ne(...we),this.leafBuffer=this.createBuffer(this.leafGrid,n.DYNAMIC_DRAW),this.stackBuffers=new Map,this.foldGrid=ne(...we),this.foldBuffer=this.createBuffer(this.foldGrid,n.DYNAMIC_DRAW);let l={vertices:new Float32Array([-9,-9,0,0,0,1,0,0,9,-9,0,0,0,1,1,0,-9,9,0,0,0,1,0,1,9,9,0,0,0,1,1,1]),indices:new Uint16Array([0,1,2,1,3,2])};this.floorBuffer=this.createBuffer(l,n.STATIC_DRAW)}compiled(){if(!this.starting)return!0;let e=this.gl,o=this.compiler,t=Object.values(this.starting);if(o&&!t.every(r=>e.getProgramParameter(r.handle,o.COMPLETION_STATUS_KHR)))return!1;for(let[r,n]of Object.entries(this.starting))this[r]=it(e,n);return this.starting=null,this.toPrime=["floor","edge","paper","mask"],!0}primed(){let e=this.gl;if(this.primeUntil){if(performance.now()<this.primeUntil)return!1;this.primeUntil=0}if(this.fence){if(e.getSyncParameter(this.fence,e.SYNC_STATUS)!==e.SIGNALED)return!1;e.deleteSync(this.fence),this.fence=null}if(!this.toPrime?.length)return!0;let o=this.toPrime.shift(),t=o==="mask";return t&&!this.maskAvailable||Ee&&Ge.has(o)?this.primed():(Ge.add(o),e.bindFramebuffer(e.FRAMEBUFFER,t?this.maskFramebuffer:null),e.viewport(0,0,1,1),e.enable(e.BLEND),e.blendEquation(t?e.MAX:e.FUNC_ADD),e.blendFunc(e.ONE,t?e.ONE:e.ONE_MINUS_SRC_ALPHA),t||o==="floor"?e.disable(e.DEPTH_TEST):e.enable(e.DEPTH_TEST),this.bind(this[o],this.floorBuffer),e.drawElements(e.TRIANGLES,3,e.UNSIGNED_SHORT,0),this.stats.drawCalls=1,e.blendEquation(e.FUNC_ADD),e.bindFramebuffer(e.FRAMEBUFFER,null),Ee?this.primeUntil=performance.now()+(o==="paper"?190:70):(this.fence=e.fenceSync(e.SYNC_GPU_COMMANDS_COMPLETE,0),e.flush()),!1)}makeTexture(e=!1){let o=this.gl,t=o.createTexture();return o.bindTexture(o.TEXTURE_2D,t),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,e?o.LINEAR_MIPMAP_LINEAR:o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),e&&this.anisotropy&&o.texParameterf(o.TEXTURE_2D,this.anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,this.anisotropyLevel),t}fibreTexture(e){let o=Object.hasOwn(oe,e)?e:"pulp",t=this.fibres.get(o);if(!t){let r=this.gl,n=oe[o];Q.has(o)||Q.set(o,n.make(n.size));let i=Q.get(o),l=g(a=>{let h=this.makeTexture(!0);return r.texImage2D(r.TEXTURE_2D,0,r.RGBA,n.size,n.size,0,r.RGBA,r.UNSIGNED_BYTE,a),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_S,r.REPEAT),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_T,r.REPEAT),r.generateMipmap(r.TEXTURE_2D),h},"upload");r.activeTexture(r.TEXTURE2),t={texture:l(i.fibre??i),marks:i.marks?l(i.marks):null,scale:n.scale},this.fibres.set(o,t)}return t}createMask(){let e=this.gl;this.maskTexture=this.makeTexture(!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,se,se,0,e.RGBA,e.UNSIGNED_BYTE,null),e.generateMipmap(e.TEXTURE_2D),this.maskFramebuffer=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,this.maskFramebuffer),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,this.maskTexture,0),this.maskAvailable=e.checkFramebufferStatus(e.FRAMEBUFFER)===e.FRAMEBUFFER_COMPLETE,e.bindFramebuffer(e.FRAMEBUFFER,null)}createBuffer(e,o){let t=this.gl,r=t.createBuffer(),n=t.createBuffer();return t.bindBuffer(t.ARRAY_BUFFER,r),t.bufferData(t.ARRAY_BUFFER,e.vertices,o),t.bindBuffer(t.ELEMENT_ARRAY_BUFFER,n),t.bufferData(t.ELEMENT_ARRAY_BUFFER,e.indices,t.STATIC_DRAW),{vbo:r,ibo:n,count:e.indices.length,key:""}}updateBuffer(e,o){let t=this.gl;t.bindBuffer(t.ARRAY_BUFFER,e.vbo),t.bufferSubData(t.ARRAY_BUFFER,0,o.vertices)}deleteBuffer(e){this.gl.deleteBuffer(e.vbo),this.gl.deleteBuffer(e.ibo)}stackMesh(e,o,t){let r=[e.side,e.top,e.rise,e.base,e.leaves,o].join("/"),n=this.stackBuffers.get(e.side);if(n?.key===r)return n;n&&(this.deleteBuffer(n.top),this.deleteBuffer(n.edges));let i=me({side:e.side,aspect:o,mech:t,rise:e.rise,base:e.base}),l=Me(ne(...we),i),a=_e(i,e.top,e.leaves);return n={key:r,top:this.createBuffer(l,this.gl.STATIC_DRAW),edges:this.createBuffer(a,this.gl.STATIC_DRAW)},this.stackBuffers.set(e.side,n),n}foldMesh(e,o){let t=Re(e,e.fold,o),r=[t.fold,t.radius,t.z0,o].join("/");return this.foldBuffer.key!==r&&(ve(this.foldGrid,t),this.updateBuffer(this.foldBuffer,this.foldGrid),this.foldBuffer.key=r),{top:this.foldBuffer,edges:null}}url(e){return e?.src?(this.urls.has(e.src)||this.urls.set(e.src,this.resolveUrl(e.src)),this.urls.get(e.src)):null}entry(e){return this.textures.get(this.url(e))}texture(e){return this.detailEntry(e)?.texture||this.entry(e)?.texture||this.blank}detailUrl(e){return e?.hd?(this.detailUrls.has(e.hd)||this.detailUrls.set(e.hd,this.resolveUrl(e.hd)),this.detailUrls.get(e.hd)):null}detailEntry(e){let o=this.detailUrl(e),t=o&&this.detail.get(o);return t?.state==="ready"?t:null}prepareDetail(e,o=!0){let t=new Set(e.map(h=>this.detailUrl(h)).filter(Boolean)),r=++this.detailClock;for(let h of t){let f=this.detail.get(h);f||(f={state:"queued",texture:null,image:null,width:0,height:0,bytes:0,used:r},this.detail.set(h,f)),f.used=r}let n=[...this.detail].filter(([h])=>!t.has(h)).sort((h,f)=>h[1].used-f[1].used);for(;this.detail.size>this.detailLimit&&n.length;)this.removeDetail(...n.shift());let l=[...this.detail.values()].some(h=>h.state==="loading")?null:[...this.detail].find(([h,f])=>t.has(h)&&f.state==="queued");l&&this.loadDetail(...l);let a=o&&[...this.detail.values()].find(h=>h.state==="decoded");a?this.uploadDetail(a):!o&&[...this.detail.values()].some(h=>h.state==="decoded")&&this.invalidate()}loadDetail(e,o){o.state="loading",(o.picture=Oe(e,"low")).ready.then(r=>{if(this.destroyed||this.detail.get(e)!==o){r.close?.();return}o.image=r,o.width=r.naturalWidth||r.width,o.height=r.naturalHeight||r.height,o.state="decoded",this.invalidate()},()=>{this.destroyed||this.detail.get(e)!==o||(o.state="failed",o.image=null)})}uploadDetail(e){let o=this.gl;try{let[t,r]=Ve(e.width,e.height,this.maxTextureSize,tt),n=e.image;if(t!==e.width||r!==e.height){let i=document.createElement("canvas");i.width=t,i.height=r;let l=i.getContext("2d");l.imageSmoothingQuality="high",l.drawImage(n,0,0,t,r),n=i}o.activeTexture(o.TEXTURE0),e.texture=this.makeTexture(!0),o.pixelStorei(o.UNPACK_FLIP_Y_WEBGL,!1),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texImage2D(o.TEXTURE_2D,0,o.RGBA8,o.RGBA,o.UNSIGNED_BYTE,n),o.generateMipmap(o.TEXTURE_2D),e.width=t,e.height=r,e.bytes=Math.ceil(t*r*4*4/3),e.state="ready"}catch{e.texture&&o.deleteTexture(e.texture),e.texture=null,e.state="failed"}finally{e.image?.close?.(),e.image=null}this.invalidate()}removeDetail(e,o){o.state==="loading"&&o.picture?.cancel(),o.image?.close?.(),o.texture&&this.gl.deleteTexture(o.texture),this.detail.delete(e)}removeTexture(e,o){o.state==="loading"&&o.picture?.cancel(),o.image?.close?.(),o.texture&&this.gl.deleteTexture(o.texture),this.textures.delete(e)}prepareTextures(e,o){let t=new Map;for(let i of[...e,...o]){let l=this.url(i);l&&!t.has(l)&&t.set(l,i)}let r=new Set(e.map(i=>this.url(i)).filter(Boolean)).size,n=new Map([...t].slice(0,Math.max(je,r)));for(let[i,l]of this.textures)n.has(i)||this.removeTexture(i,l);for(let[i,l]of n)this.textures.has(i)||this.textures.set(i,{page:l,state:"queued",texture:null,width:0,height:0,bytes:0});this.queue=[...n.keys()],this.pump()}pump(){if(this.destroyed)return;let e=[...this.textures.values()].filter(o=>o.state==="loading").length;for(let o of this.queue){if(e>=3)break;let t=this.textures.get(o);if(!t||t.state!=="queued")continue;e++,t.state="loading",(t.picture=Oe(o)).ready.then(n=>{if(this.destroyed||this.textures.get(o)!==t){n.close?.();return}t.image=n,t.width=n.naturalWidth||n.width,t.height=n.naturalHeight||n.height,t.state="decoded",this.invalidate()},()=>{this.destroyed||this.textures.get(o)!==t||(t.state="failed",t.image=null,this.onError(t.page),this.pump(),this.invalidate())})}}uploadOne(e){let o=this.gl,r=[...e.map(n=>this.url(n)),...this.queue].map(n=>this.textures.get(n)).find(n=>n?.state==="decoded");if(r){try{let[n,i]=Ve(r.width,r.height,this.maxTextureSize),l=r.image;if(n!==r.width||i!==r.height){let a=document.createElement("canvas");a.width=n,a.height=i;let h=a.getContext("2d");h.imageSmoothingQuality="high",h.drawImage(l,0,0,n,i),l=a}o.activeTexture(o.TEXTURE0),r.texture=this.makeTexture(!0),o.pixelStorei(o.UNPACK_FLIP_Y_WEBGL,!1),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texImage2D(o.TEXTURE_2D,0,o.RGBA8,o.RGBA,o.UNSIGNED_BYTE,l),o.generateMipmap(o.TEXTURE_2D),r.bytes=Math.ceil(n*i*4*4/3),r.state="ready",this.totalUploads++}catch{r.texture&&o.deleteTexture(r.texture),r.texture=null,r.state="failed",this.onError(r.page)}finally{r.image?.close?.(),r.image=null}this.pump(),[...this.textures.values()].some(n=>n.state==="decoded"||n.state==="loading")&&this.invalidate()}}retry(){for(let e of this.textures.values())e.state==="failed"&&(e.state="queued");this.pump(),this.invalidate()}areReady(e){return e.filter(Boolean).every(o=>!this.url(o)||["ready","failed"].includes(this.entry(o)?.state))}setSize(e,o){this.size={width:e,height:o},this.invalidate()}bind(e,o){let t=this.gl;t.useProgram(e.handle),t.bindBuffer(t.ARRAY_BUFFER,o.vbo),t.bindBuffer(t.ELEMENT_ARRAY_BUFFER,o.ibo);for(let r=0;r<4;r++)t.disableVertexAttribArray(r);e.a.forEach((r,n)=>{r<0||(t.enableVertexAttribArray(r),t.vertexAttribPointer(r,[3,3,2][n],t.FLOAT,!1,32,[0,12,24][n]))})}draw(e){this.gl.drawElements(this.gl.TRIANGLES,e.count,this.gl.UNSIGNED_SHORT,0),this.stats.drawCalls++,this.stats.triangles+=e.count/3}shadowUniforms(e,o){let t=this.gl,r=e.u;t.activeTexture(t.TEXTURE3),t.bindTexture(t.TEXTURE_2D,this.maskTexture),t.uniform1i(r.Mask,3),t.uniform3fv(r.Light,o.light.direction),t.uniform2fv(r.MaskMin,o.mask.min),t.uniform2fv(r.MaskSize,o.mask.size),t.uniform1f(r.MaskOn,o.mask.on?1:0),t.uniform1f(r.MaskTexel,o.mask.texel),t.uniform1f(r.MaskZ,o.mask.z),t.uniform1f(r.Penumbra,o.mask.penumbra),t.uniform1f(r.ShadowStrength,o.mask.strength)}faceUniforms(e,o,t,r){let n=this.gl;n.activeTexture(n.TEXTURE0),n.bindTexture(n.TEXTURE_2D,this.texture(o)),n.activeTexture(n.TEXTURE1),n.bindTexture(n.TEXTURE_2D,this.texture(t));let i=this.detailEntry(o)||this.entry(o),l=this.detailEntry(t)||this.entry(t);n.uniform2fv(e.FaceCrop,o?.crop||[0,1]),n.uniform2fv(e.FaceFit,Xe(i?.width,i?.height,o?.crop,r)),n.uniform2fv(e.ReverseCrop,t?.crop||[0,1]),n.uniform2fv(e.ReverseFit,Xe(l?.width,l?.height,t?.crop,r))}render(e){if(this.destroyed||this.gl.isContextLost())return!1;let o=performance.now(),t=this.gl,{width:r,height:n}=this.size;if(r<1||n<1)return!1;let i=e.settings,l=e.stock,a=e.aspect,[h,f]=Pe(r,n,globalThis.devicePixelRatio||1,i.quality,!!e.loupe);(this.canvas.width!==h||this.canvas.height!==f)&&(this.canvas.width=h,this.canvas.height=f);let u=[...e.stacks.flatMap(p=>[p.page,p.reverse,p.under]),...e.leaf?[e.leaf.up,e.leaf.down]:[]].filter(Boolean);this.prepareTextures(u,e.preload||[]),this.stats.drawCalls=0,this.stats.triangles=0;let c=[l.fibre,...u.map(p=>p.paper?.fibre).filter(Boolean)].filter(p=>!st(p));if(c.length&&(c.forEach(p=>ot(p).then(()=>this.invalidate())),!this.drawn))return!1;if(!this.compiled()||!this.drawn&&!this.primed())return this.invalidate(),!1;let m=this.totalUploads;if(this.uploadOne(u),e.detail){let b=[...e.stacks.flatMap(y=>[y.page,y.under]),...e.leaf?[e.leaf.up,e.leaf.down]:[]].filter(Boolean).filter(y=>{let L=this.entry(y);return!y.hd||L?.state!=="ready"?!1:e.detail.zoomed||e.detail.pagePixels>L.width*(y.crop?.[1]??1)*1.05});this.prepareDetail(b,this.totalUploads===m)}if(!this.drawn){if(!u.every(p=>!this.url(p)||this.entry(p)?.state==="ready"))return!1;if(this.totalUploads!==m)return this.invalidate(),!1;this.drawn=!0}this.stats.drawCalls=0,this.stats.triangles=0;let x=e.camera,M=1.9,T=a/2+1.35,w=a/2+.35;e.mask={on:!1,min:[e.camera.center-M,-T],size:[M*2,T+w],texel:M*2/se,z:1.25,penumbra:.06+i.softness*.42,strength:.42+.2*(1-i.softness)};let E=e.leaf?e.leaf.up?.paper||e.leaf.down?.paper||l:null;if(E?.seeThrough&&(e.mask.strength*=1-.6*(E.transmit??.5)),e.leafPose){let p=e.leafKey;this.leafBuffer.key!==p&&(e.leafFold?ve(this.leafGrid,e.leafFold,e.leaf.side>0):Me(this.leafGrid,e.leafPose),this.updateBuffer(this.leafBuffer,this.leafGrid),this.leafBuffer.key=p,this.maskKey="");let b=`${p}|${e.light.direction.join(",")}|${e.mask.min.join(",")}`;if(this.maskAvailable&&(e.mask.on=!0,this.maskKey!==b)){t.bindFramebuffer(t.FRAMEBUFFER,this.maskFramebuffer),t.viewport(0,0,se,se),t.clearColor(0,0,0,0),t.clear(t.COLOR_BUFFER_BIT),t.disable(t.DEPTH_TEST),t.disable(t.CULL_FACE),t.enable(t.BLEND),t.blendEquation(t.MAX),t.blendFunc(t.ONE,t.ONE),this.bind(this.mask,this.leafBuffer);let y=this.mask.u;t.uniform3fv(y.Light,e.light.direction),t.uniform2fv(y.MaskMin,e.mask.min),t.uniform2fv(y.MaskSize,e.mask.size),t.uniform1f(y.MaskZ,e.mask.z),t.uniform1f(y.Rest,e.leaf?be(e.leaf,e.leafPose.theta):0),this.draw(this.leafBuffer),t.blendEquation(t.FUNC_ADD),t.bindFramebuffer(t.FRAMEBUFFER,null),t.activeTexture(t.TEXTURE3),t.bindTexture(t.TEXTURE_2D,this.maskTexture),t.generateMipmap(t.TEXTURE_2D),this.maskKey=b,this.maskPasses++}}let F=this.paper,v=F.u,U=e.lighting,A=g((p=null)=>{let b=p||l,y=p||i;t.uniformMatrix4fv(v.ViewProjection,!1,x.viewProjection),this.shadowUniforms(F,e),t.uniform1i(v.Face,0),t.uniform1i(v.Reverse,1),t.uniform1i(v.Fiber,2);let L=this.fibreTexture(b.fibre);t.activeTexture(t.TEXTURE2),t.bindTexture(t.TEXTURE_2D,L.texture),t.uniform1i(v.Marks,4),t.activeTexture(t.TEXTURE4),t.bindTexture(t.TEXTURE_2D,L.marks||this.blank),t.uniform1f(v.Flecks,L.marks?b.flecks??0:0),t.uniform1f(v.Pits,L.marks?b.pits??0:0),t.uniform1f(v.Spread,b.spread??0),t.uniform2f(v.FiberScale,L.scale,L.scale),t.uniform1f(v.Aspect,a),t.uniform3fv(v.Tint,p?p.tint.map(nt):U.tint),t.uniform3fv(v.Eye,x.eye),t.uniform1f(v.Grain,y.grain),t.uniform1f(v.Roughness,y.roughness),t.uniform1f(v.InkGloss,y.inkGloss),t.uniform1f(v.InkBlack,b.inkBlack??.02),t.uniform1f(v.InkSaturation,b.inkSaturation??1),t.uniform1f(v.Formation,b.formation??0),t.uniform1f(v.Toner,b.toner??0),t.uniform1f(v.Film,b.film?1:0),t.uniform1f(v.SeeThrough,b.seeThrough??0),t.uniform1f(v.Rest,10),t.uniform2f(v.Under,0,0),t.uniform1f(v.Cockle,b.cockle??0),t.uniform1f(v.Key,U.key),t.uniform1f(v.Ambient,U.ambient),t.uniform1f(v.Specular,U.specular),t.uniform1f(v.Exposure,i.exposure),t.uniform1f(v.Softness,i.softness)},"paperCommon"),_=g((p,b=null)=>{let y=(b||l).back,L=b||i;y&&(t.uniform1f(v.Grain,Math.min(1,L.grain*(p?y.grain??1:1))),t.uniform1f(v.Roughness,Math.min(1,L.roughness*(p?y.roughness??1:1))))},"side"),I=g(()=>{let p=e.leaf,b=p.up?.paper||p.down?.paper||null;t.enable(t.DEPTH_TEST),t.enable(t.CULL_FACE),t.enable(t.BLEND),t.blendFunc(t.ONE,t.ONE_MINUS_SRC_ALPHA),t.enable(t.POLYGON_OFFSET_FILL),t.polygonOffset(-1,-2),t.frontFace(p.side>0?t.CCW:t.CW),this.bind(F,this.leafBuffer),A(b);let y=(b||i).showThrough*(p.cover?.2:1),L=Math.min(e.leafPose.alpha,Math.PI-e.leafPose.alpha),O=Math.max(0,1-L/.35)*Math.max(0,1-Math.abs(e.leafPose.beta)/.6);t.uniform1f(v.Receive,0),t.uniform1f(v.SpineShade,O*H.leaf),t.uniform1f(v.Inset,0),t.uniform1f(v.Rest,be(p,e.leafPose.theta)),t.uniform2f(v.Under,e.stacks.some(V=>V.side<0&&!(V.fold>0))?1:0,e.stacks.some(V=>V.side>0)?1:0);for(let[V,Z,he,N,q]of[[t.BACK,p.up,p.down,p.side<0,1],[t.FRONT,p.down,p.up,p.side>0,-1]])t.cullFace(V),this.faceUniforms(v,Z,he,a),t.uniform1f(v.FlipU,N?1:0),t.uniform1f(v.NormalSign,q),_(N,b),t.uniform1f(v.ShowThrough,y),t.uniform1f(v.Transmit,b?.transmit??Math.min(.5,y*4)),this.draw(this.leafBuffer);t.disable(t.POLYGON_OFFSET_FILL)},"drawLeaf");t.viewport(0,0,h,f),t.clearColor(0,0,0,0),t.clearDepth(1),t.depthMask(!0),t.clear(t.COLOR_BUFFER_BIT|t.DEPTH_BUFFER_BIT);let S=e.leafPose&&e.leaf?e.leafFold?{from:0,to:0}:Ae(e.leafPose,e.leaf):null,R={[-1]:0,1:0},B={[-1]:0,1:0},P=0,C=g((p,b,y)=>{P=Math.max(P,b*Math.sin(Math.min(p,.5)*Math.PI));let L=1-$(0,.15,p);L>R[-1]&&(R[-1]=L,B[-1]=y)},"folding");for(let p of e.stacks){if(p.fold>0){C(p.fold,p.radius,p.top);continue}R[p.side]=1,B[p.side]=p.top}if(e.leafFold&&C(e.leafFold.fold,e.leafFold.radius,e.leafFold.z0),S){let p=e.leaf;for(let[b,y,L]of[[p.side,S.from,p.startTop],[-p.side,S.to,p.endTop]])B[b]=R[b]?W(B[b],L,y):L,R[b]=Math.max(R[b],y)}let j=g(p=>S?p===e.leaf.side?S.from:S.to:0,"inset");this.stats.sides=[R[-1],R[1]];let H={[-1]:1,1:1,leaf:1};if(e.fold){let p=e.stacks.find(Z=>Z.side<0),b=e.stacks.find(Z=>Z.side>0),y=e.leafPose?e.leaf:null,L={[-1]:p?1-(p.fold??0):0,1:b?1:0},O=y?e.leafFold?1-e.leafFold.fold:y.side>0?S.to:S.from:0,V=y&&!e.leafFold?y.side>0?S.from:S.to:0;if(H[1]=Math.max(L[-1],O),H[-1]=L[-1]*Math.max(L[1],V),y){let Z=y.side>0==e.leafPose.theta>Math.PI/2;H.leaf=(Z?L[1]:L[-1])*(e.leafFold?1-e.leafFold.fold:1)}}t.disable(t.DEPTH_TEST),t.disable(t.CULL_FACE),t.enable(t.BLEND),t.blendFunc(t.ONE,t.ONE_MINUS_SRC_ALPHA),this.bind(this.floor,this.floorBuffer),t.uniformMatrix4fv(this.floor.u.ViewProjection,!1,x.viewProjection),this.shadowUniforms(this.floor,e),t.uniform2f(this.floor.u.Sides,R[-1],R[1]),t.uniform2f(this.floor.u.Curl,P>0?1:0,P),t.uniform1f(this.floor.u.BookHeight,Math.max(R[-1]*B[-1],R[1]*B[1])),t.uniform1f(this.floor.u.Softness,i.softness),t.uniform1f(this.floor.u.Aspect,a),this.draw(this.floorBuffer),t.enable(t.DEPTH_TEST),t.enable(t.CULL_FACE);for(let p of e.stacks){let b=p.fold>0?this.foldMesh(p,a):this.stackMesh(p,a,e.mech);t.frontFace(p.side>0?t.CCW:t.CW),t.cullFace(t.BACK);let y=this.edge;b.edges&&(this.bind(y,b.edges),t.uniformMatrix4fv(y.u.ViewProjection,!1,x.viewProjection),this.shadowUniforms(y,e),t.uniform3fv(y.u.Tint,U.tint),t.uniform1f(y.u.Leaves,p.leaves),t.uniform1f(y.u.Key,U.key),t.uniform1f(y.u.Ambient,U.ambient),t.uniform1f(y.u.Exposure,i.exposure),this.draw(b.edges));for(let L of p.under?[p.under,p.page]:[p.page]){let O=L.paper||null,V=L===p.page;this.bind(F,b.top),A(O),this.faceUniforms(v,L,e.single||!V?null:p.reverse,a),t.uniform1f(v.FlipU,p.side<0?1:0),t.uniform1f(v.NormalSign,1),_(p.side<0,O),t.uniform1f(v.ShowThrough,e.single||!V||!p.reverse?0:(O||i).showThrough*(p.cover?.2:1)),t.uniform1f(v.SpineShade,e.single?0:H[p.side]),t.uniform1f(v.Receive,1),t.uniform1f(v.Transmit,0),t.uniform1f(v.Inset,j(p.side)),V&&p.under&&t.uniform2f(v.Under,1,1),this.draw(b.top)}}e.leafPose&&e.leaf&&I(),t.disable(t.CULL_FACE),t.disable(t.BLEND);let k=[...this.textures.values()],D=u.every(p=>!this.url(p)||this.entry(p)?.state==="ready");return Object.assign(this.stats,{textureBytes:k.reduce((p,b)=>p+b.bytes,0),loadedTextures:k.filter(p=>p.state==="ready").length,pendingTextures:k.filter(p=>["queued","loading","decoded"].includes(p.state)).length,maskPasses:this.maskPasses,pixels:h*f,totalUploads:this.totalUploads,webgl:2,ready:D,cpuMs:performance.now()-o,backing:[h,f],anisotropy:this.anisotropyLevel,detailTextures:[...this.detail.values()].filter(p=>p.state==="ready").length,detailBytes:[...this.detail.values()].reduce((p,b)=>p+b.bytes,0),detailPending:[...this.detail.values()].filter(p=>["queued","loading","decoded"].includes(p.state)).length}),D}readPixels(e,o,t,r){let n=new Uint8Array(t*r*4);return this.gl.readPixels(e,o,t,r,this.gl.RGBA,this.gl.UNSIGNED_BYTE,n),n}getStats(){return{...this.stats}}destroy(){if(this.destroyed)return;this.destroyed=!0;let e=this.gl;for(let[o,t]of this.textures)this.removeTexture(o,t);for(let[o,t]of this.detail)this.removeDetail(o,t);this.urls.clear(),this.detailUrls.clear();for(let o of this.stackBuffers.values())this.deleteBuffer(o.top),this.deleteBuffer(o.edges);this.deleteBuffer(this.leafBuffer),this.deleteBuffer(this.floorBuffer),this.deleteBuffer(this.foldBuffer);for(let o of[this.blank,...[...this.fibres.values()].flatMap(t=>[t.texture,t.marks].filter(Boolean)),this.maskTexture])e.deleteTexture(o);e.deleteFramebuffer(this.maskFramebuffer),e.deleteVertexArray(this.vao),this.fence&&e.deleteSync(this.fence);for(let o of Object.values(this.starting||{paper:this.paper,edge:this.edge,floor:this.floor,mask:this.mask}))o.vertex&&(e.deleteShader(o.vertex),e.deleteShader(o.fragment)),e.deleteProgram(o.handle);e.isContextLost()||e.getExtension("WEBGL_lose_context")?.loseContext()}};export{G as a,$ as b,fe as c,Ke as d,ft as e,pe as f,J as g,ut as h,dt as i,pt as j,Ze as k,mt as l,vt as m,gt as n,xt as o,bt as p,Se as q,Mt as r,Tt as s,kt as t,ot as u,Xe as v,at as w,qe as x};
