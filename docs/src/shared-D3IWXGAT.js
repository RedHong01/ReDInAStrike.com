import{a as x}from"./shared-AFROVTVC.js";var N=x((s,t=0,o=1)=>Math.min(o,Math.max(t,s)),"clamp"),K=x((s,t,o)=>s+(t-s)*o,"mix"),Y=x((s,t,o)=>{let e=N((o-s)/(t-s));return e*e*(3-2*e)},"smoothstep"),O=Math.PI,ee=.11,Ve=.035,H=72;function ae({caliper:s=120,gsm:t=120,modulus:o=4.5,curl:e=.5,pageWidthMm:r=215.9,cover:n=!1}={}){let a=s*1e-6*(n?1.7:1),l=t/1e3*(n?1.7:1),i=o*1e9*a**3/12,h=l*9.81,f=2**((.5-N(e))*1.6),u=Math.cbrt(i/h)*f,d=u*1e3/r,c=1/(1+(d/.42)**1.6),v=r/1e3,g=3.516*Math.sqrt(i/(l*v**4))/Math.sqrt(f);return{bendLength:d,bendLengthMm:u*1e3,softness:c,stiffness:i,weight:h,areal:l,thickness:a*1e3/r,omegaFlex:N(g*1.7,7,26),zetaFlex:.4+.42*(1-c),omegaFollow:N(34/Math.sqrt(Math.max(.45,l/.12)),20,40),omegaRelease:N((9.5+4*(1-c))*(l/.12)**.08,8,15)}}x(ae,"paperMechanics");function qe(s,t){let o=s/O;return Math.min(s,1.55*t.softness*s*(1-o*o))}x(qe,"restingBend");function st(s,t,o,e,r=null){let n=N(e/O),a=N(s[1]/(t/2),-1,1),l=.46*a*Math.abs(a)**.25*(.3+.7*o.softness)*(1-n)**.7,i=0;if(r){let h=s[0]-r[0],f=s[1]-r[1],u=Math.hypot(h,f);u>1e-4&&(i=Math.atan2(f,Math.max(h,.04))*Y(.03,.22,u)*.8*(1-n))}return N(l+i,-.74,.74)*Y(.1,.55,s[0])}x(st,"foldTilt");function ce({theta:s=0,bend:t=0,tilt:o=0,grip:e=[1,0],aspect:r,mech:n,side:a=1,rise0:l=.006,rise1:i=.006,base0:h=.003,base1:f=.003}){let u=Math.cos(o),d=Math.sin(o),c=ee*u+Math.abs(d)*r/2+Ve*.3,v=e[0]*u+e[1]*d,g=N(.62*n.bendLength+.07,.14,1.1),M=Math.max(0,v-c),k=Math.min(g,M),T=g>0?Math.min(Math.sqrt(N(M/g)),.15+.85*Y(.12,.8,v)):0,m=t*T,y=N(s-m,0,O);m=N(m,-y,O-y);let R=k>1e-5?m/k:0,A=Math.max(v-k,c),P=Math.max(...[[0,-1],[0,1],[1,-1],[1,1]].map(([S,C])=>S*u+C*r/2*d))-A,F=Math.max(0,P-k),E=-1.6*n.softness*Y(.02,.25,F)*Math.cos(y+m);if(F>1e-4){let S=m+E*F;S<-y&&(E=(-y-m)/F),S>O-y&&(E=(O-y-m)/F)}let B=y/O,I=3*K(l,i,B)/ee,_=K(h,f,B),D=Math.cos(y),V=1.5/H,b=new Float64Array(H+1),p=new Float64Array(H+1),w=new Float64Array(H+1),U=x(S=>{let C=S<ee?I*(1-S/ee)**2:0;return y+C*D},"angle");p[0]=_,w[0]=U(0);for(let S=1;S<=H;S++){let C=w[S-1],X=U(S*V),q=U((S-.5)*V);b[S]=b[S-1]+V*(Math.cos(C)+4*Math.cos(q)+Math.cos(X))/6,p[S]=p[S-1]+V*(Math.sin(C)+4*Math.sin(q)+Math.sin(X))/6,w[S]=X}return{theta:s,alpha:y,beta:m,k:R,k2:E,arc:k,fold:A,cphi:u,sphi:d,side:a,aspect:r,grip:e,tilt:o,step:V,bx:b,bz:p,bp:w,lever:T,overhang:F}}x(ce,"leafPose");function Z(s,t,o,e,r){let{cphi:n,sphi:a,fold:l,arc:i,k:h,k2:f}=s,u=t*n+o*a,d=-t*a+o*n,c=u-l,v=u,g=0,M=0;if(c>0){let E=Math.min(c,i),B=E,L=0;Math.abs(h)>1e-7&&(M=h*E,B=Math.sin(M)/h,L=(1-Math.cos(M))/h);let I=c-E;if(I>0)if(Math.abs(f)>1e-7){let _=M+f*I;B+=(Math.sin(_)-Math.sin(M))/f,L+=(Math.cos(M)-Math.cos(_))/f,M=_}else B+=I*Math.cos(M),L+=I*Math.sin(M);v=l+B,g=L}let k=v*n-d*a,T=v*a+d*n,m=k/s.step,y,R,A;if(m<=0)A=s.bp[0],y=k*Math.cos(A),R=s.bz[0]+k*Math.sin(A);else if(m>=H){A=s.bp[H];let E=k-H*s.step;y=s.bx[H]+E*Math.cos(A),R=s.bz[H]+E*Math.sin(A)}else{let E=Math.floor(m),B=m-E;y=K(s.bx[E],s.bx[E+1],B),R=K(s.bz[E],s.bz[E+1],B),A=K(s.bp[E],s.bp[E+1],B)}let P=Math.cos(A),F=Math.sin(A);if(e[0]=s.side*(y-g*F),e[1]=T,e[2]=R+g*P,r){let E=Math.sin(M),B=Math.cos(M),L=-E*n,I=-E*a,_=B;r[0]=s.side*(L*P-_*F),r[1]=I,r[2]=L*F+_*P}return e}x(Z,"leafPoint");function he({side:s,aspect:t,mech:o,rise:e,base:r}){return ce({theta:0,bend:0,tilt:0,grip:[1,0],aspect:t,mech:o,side:s,rise0:e,rise1:e,base0:r,base1:r})}x(he,"stackPose");function rt(s,t,o){if(!t||!o)return s;let e={paper:o,wrapper:!0,blank:!0,alt:t.insideAlt||"Inside of the wrapper, unprinted"};return[{...t.front,paper:o,wrapper:!0},e,...s,{...e},{...t.back,paper:o,wrapper:!0}]}x(rt,"wrapperFaces");function nt(s,t,o,e={}){let r=s.pages,n=s.aspect,a=Math.ceil(r.length/2),l=Math.floor(r.length/2),i=!!e.fold&&a>1,h=s.pageWidthMm||215.9,f=Math.max(1,Math.round(s.plies||1)),u={caliper:t.caliper*f,gsm:t.gsm*f,modulus:(o.modulus??4.5)/f,curl:t.curl,pageWidthMm:h},d=ae(u),c=ae({...u,cover:!0}),v=x(p=>r[p*2]?.paper||r[p*2+1]?.paper||null,"paperOf"),g=r.some(p=>p?.paper),M=new Map,k=x(p=>(M.has(p)||M.set(p,ae({caliper:p.caliper,gsm:p.gsm,modulus:p.modulus??4.5,curl:p.curl??.5,pageWidthMm:h})),M.get(p)),"ownMechanics"),T=x(p=>!g&&a>1&&(p===0||p===a-1),"isCover"),m=x(p=>{let w=v(p);return w?k(w):T(p)?c:d},"mechanicsFor"),y=x(p=>Math.max(7e-4,m(p).thickness*1.5),"leafDepth"),R=x((p,w)=>{let U=0;for(let S=p;S<w;S++)U+=y(S);return U},"depth"),A=x((p,w)=>.0015+R(p,w),"top"),P=x(p=>i?{rise:0,base:p}:{rise:.011+p*.6,base:p*.35},"profile"),F=x(p=>{let{rise:w,base:U}=P(p);return Z(ce({aspect:n,mech:d,rise0:w,rise1:w,base0:U,base1:U}),.6,0,[0,0,0])[2]},"surface"),E=g&&v(0)?1:0,B=g&&a>1&&v(a-1)?1:0,L=x(p=>p===l&&r.length%2===0,"closedBack"),I=i?p=>L(p)?-.5:.5:p=>p<=E&&a>0?.5:p>=l-B&&r.length%2===0?-.5:0,_=x((p,w,U,S)=>{if(!r[w]||S<=U)return null;let C=A(U,S);return{side:p,page:r[w],pageIndex:w,leaves:S-U,top:C,...P(C)}},"stack"),D=x(p=>i&&!L(p),"folded"),V=x((p,w,U,S)=>{let C=_(-1,p*2-1,0,p);return!C||!i?C:{...C,fold:w,foldTo:U,foldTop:S,radius:ie(R(0,p))}},"leftStack");function b(p,w=null){if(!w){let G=D(p)?1:0;return{center:I(p),stacks:[V(p,G,G,A(p,a)),_(1,p*2,p,a)].filter(Boolean),leaf:null}}let U=w.direction,S=p+U,C=x(G=>D(G)?1:0,"foldOf"),X,q,$={};if(U>0){let G=p,W=A(G,a),j=D(S)?A(S,a):A(0,G+1);X=[V(p,C(p),C(S),A(S,a)),_(1,S*2,S,a)],q={side:1,leafIndex:G,up:r[G*2],down:r[G*2+1],upIndex:G*2,downIndex:G*2+1,cover:T(G),rise0:P(W).rise,base0:P(W).base,rise1:P(j).rise,base1:P(j).base,startTop:W,endTop:j,startZ:F(W),endZ:F(j)},D(S)&&($={wrap:!0,foldRadius:ie(R(0,S)),foldTop:j})}else{let G=p-1,W=D(p)?A(p,a):A(0,G+1),j=A(G,a);X=[V(S,C(p),C(S),D(p)?W:j),_(1,p*2,p,a)],q={side:-1,leafIndex:G,up:r[G*2+1],down:r[G*2],upIndex:G*2+1,downIndex:G*2,cover:T(G),rise0:P(W).rise,base0:P(W).base,rise1:P(j).rise,base1:P(j).base,startTop:W,endTop:j,startZ:F(W),endZ:F(j)},D(p)&&($={unwrap:!0,foldRadius:ie(R(0,p)),foldTop:W})}let ne=q.leafIndex===0?1:-1,Xe=g&&v(q.leafIndex)?{centerSpan:q.side===ne?[.55,.95]:[.05,.45]}:{};return{center:I(p),centerTo:I(S),stacks:X.filter(Boolean),leaf:q,...Xe,...$}}return x(b,"scene"),{aspect:n,pages:r,leafCount:a,maxSpread:l,centerFor:I,scene:b,mechanicsFor:m,inner:d,cover:c,isCover:T,fold:i}}x(nt,"bookLayout");function We(s,t,o,e,r,n,a){let l=N(s)*O,i=Math.max(1e-4,t),h=l*i,f,u,d;if(e<=h){let c=e/i;f=-i*Math.sin(c),u=o-i*(1-Math.cos(c)),d=c}else{let c=e-h;f=-i*Math.sin(l)-c*Math.cos(l),u=o-i*(1-Math.cos(l))-c*Math.sin(l),d=l}return n[0]=f,n[1]=r,n[2]=u,a&&(a[0]=-Math.sin(d),a[1]=0,a[2]=Math.cos(d)),n}x(We,"foldPoint");var je=.075,ie=x(s=>je+s,"foldRadius");function fe(s,t){let o=N(s)*O;return o<=O/2?t*Math.sin(o)+Math.max(0,1-o*t)*Math.cos(o):t}x(fe,"foldReach");function at(s,t){let o=s.fold??0,e=s.foldTo??o;if(o===e)return o;let r=N(t/O);return o>e?1-Y(.05,.55,r):Y(.45,.95,r)}x(at,"stackFoldAt");var we=x((s,t,o)=>({fold:t,radius:s.radius,z0:K(s.top,s.foldTop??s.top,t),aspect:o}),"stackFoldPose");function ue(s,t,o=!1){let{columns:e,rows:r,vertices:n}=s,a=[0,0,0],l=[0,0,0],i=o?-1:1;for(let h=0;h<=r;h++)for(let f=0;f<=e;f++){let u=Ee(f,e),d=h/r,c=(h*(e+1)+f)*8;We(t.fold,t.radius,t.z0,u,(d-.5)*t.aspect,a,l),n[c]=a[0],n[c+1]=a[1],n[c+2]=a[2],n[c+3]=l[0]*i,n[c+4]=l[1]*i,n[c+5]=l[2]*i,n[c+6]=u,n[c+7]=d}return s}x(ue,"fillFold");var de=.002,pe=.03,Te=x(s=>Y(de,pe,s),"liftWeight"),me=x((s,t)=>K(s.startZ,s.endZ,N(t/O)),"leafRest"),le=[[.3,.08],[.3,.92],[.55,.5],[.8,.08],[.8,.92],[1,0],[1,.5],[1,1]];function ye(s,t){let o=[0,0,0],e=0,r=0;for(let[n,a]of le)Z(s,n,(a-.5)*s.aspect,o),t.side*o[0]>0?e+=1-Te(o[2]-t.startZ):r+=1-Te(o[2]-t.endZ);return{from:e/le.length,to:r/le.length}}x(ye,"leafLanding");function He(s,t){if(s.centerTo===void 0||s.centerTo===s.center)return s.center;let[o,e]=s.centerSpan||[.12,.88];return K(s.center,s.centerTo,Y(o,e,t/O))}x(He,"turnCenter");function Ke(s,t,o,e,r,n=0){let a=t.mechanicsFor(s.leafIndex);return ce({theta:r,bend:qe(r,a)+n,tilt:e,grip:o,aspect:t.aspect,mech:a,side:s.side,rise0:s.rise0,rise1:s.rise1,base0:s.base0,base1:s.base1})}x(Ke,"heldPose");function it(s,t,o,e,r,n,a=48){let l=[0,0,0],i=s.side*n,h=1/0;for(let f=0;f<=a;f++){let u=O*f/a;Z(Ke(s,t,e,r,u),e[0],e[1],l);let d=Math.min(h,s.side*(l[0]-He(o,u)));if(f===0&&i>=d)return 0;if(d<=i){let c=h-d>1e-9?(h-i)/(h-d):1;return O*(f-1+N(c))/a}h=d}return O}x(it,"solveGrip");function lt(s,t,o,e,r,n){let a=Math.max(1,Math.ceil(n*240)),l=n/a;for(let i=0;i<a;i++)t+=(-e*e*(s-o)-2*r*e*t)*l,s+=t*l;return[s,t]}x(lt,"springStep");var Q={perspective(s,t,o,e){let r=1/Math.tan(s/2),n=1/(o-e);return[r/t,0,0,0,0,r,0,0,0,0,(e+o)*n,-1,0,0,2*e*o*n,0]},lookAt(s,t,o){let e=s[0]-t[0],r=s[1]-t[1],n=s[2]-t[2],a=Math.hypot(e,r,n);e/=a,r/=a,n/=a;let l=o[1]*n-o[2]*r,i=o[2]*e-o[0]*n,h=o[0]*r-o[1]*e;a=Math.hypot(l,i,h),l/=a,i/=a,h/=a;let f=r*h-n*i,u=n*l-e*h,d=e*i-r*l;return[l,f,e,0,i,u,r,0,h,d,n,0,-(l*s[0]+i*s[1]+h*s[2]),-(f*s[0]+u*s[1]+d*s[2]),-(e*s[0]+r*s[1]+n*s[2]),1]},multiply(s,t){let o=new Array(16);for(let e=0;e<4;e++)for(let r=0;r<4;r++)o[e*4+r]=s[r]*t[e*4]+s[4+r]*t[e*4+1]+s[8+r]*t[e*4+2]+s[12+r]*t[e*4+3];return o},invert(s){let[t,o,e,r,n,a,l,i,h,f,u,d,c,v,g,M]=s,k=t*a-o*n,T=t*l-e*n,m=t*i-r*n,y=o*l-e*a,R=o*i-r*a,A=e*i-r*l,P=h*v-f*c,F=h*g-u*c,E=h*M-d*c,B=f*g-u*v,L=f*M-d*v,I=u*M-d*g,_=1/(k*I-T*L+m*B+y*E-R*F+A*P);return[(a*I-l*L+i*B)*_,(e*L-o*I-r*B)*_,(v*A-g*R+M*y)*_,(u*R-f*A-d*y)*_,(l*E-n*I-i*F)*_,(t*I-e*E+r*F)*_,(g*m-c*A-M*T)*_,(h*A-u*m+d*T)*_,(n*L-a*E+i*P)*_,(o*E-t*L-r*P)*_,(c*R-v*m+M*k)*_,(f*m-h*R-d*k)*_,(a*F-n*B-l*P)*_,(t*B-o*F+e*P)*_,(v*T-c*y-g*k)*_,(h*y-f*T+u*k)*_]}};function ct({stageWidth:s,stageHeight:t,aspect:o,center:e=0,tilt:r=0,fov:n=32,overscan:a=null,overscanX:l=0,overscanY:i=0,single:h=!1,fold:f=!1,zoom:u=null}){let d=a||{left:l,right:l,top:i,bottom:i},c=s/Math.max(1,t),v=h?.68:f?.6:1.12,g=o/2*1.1+.02,M=Math.max(g,v/c),k=n*O/180,T=M/Math.tan(k/2),m=r*O/180,y=[h?.5:e,0,0],R=[y[0],-T*Math.sin(m),T*Math.cos(m)],A=Q.perspective(k,c,T*.25,T*4),P=Q.lookAt(R,y,[0,1,0]),F=Q.multiply(A,P);u&&(u.s!==1||u.x||u.y)&&(F=Q.multiply([u.s,0,0,0,0,u.s,0,0,0,0,1,0,u.x,u.y,0,1],F));let E=-1-2*d.left,B=1+2*d.right,L=-1-2*d.bottom,I=1+2*d.top,_=[2/(B-E),0,0,0,0,2/(I-L),0,0,0,0,1,0,-(B+E)/(B-E),-(I+L)/(I-L),0,1],D=Q.multiply(_,F);return{eye:R,target:y,distance:T,center:y[0],viewProjection:D,stageViewProjection:F,inverse:Q.invert(F),angle:m,halfH:M,overscan:{...d}}}x(ct,"bookCamera");function ht(s,t,o,e){let r=s.stageViewProjection,[n,a,l]=t,i=r[0]*n+r[4]*a+r[8]*l+r[12],h=r[1]*n+r[5]*a+r[9]*l+r[13],f=r[3]*n+r[7]*a+r[11]*l+r[15];return[(i/f+1)/2*o,(1-h/f)/2*e]}x(ht,"projectToStage");function ft(s,t,o,e,r){let n=t/e*2-1,a=1-o/r*2,l=x(d=>{let c=s.inverse,v=c[0]*n+c[4]*a+c[8]*d+c[12],g=c[1]*n+c[5]*a+c[9]*d+c[13],M=c[2]*n+c[6]*a+c[10]*d+c[14],k=c[3]*n+c[7]*a+c[11]*d+c[15];return[v/k,g/k,M/k]},"unproject"),i=l(-1),h=l(1),f=[h[0]-i[0],h[1]-i[1],h[2]-i[2]],u=Math.hypot(...f);return{origin:i,direction:f.map(d=>d/u)}}x(ft,"cameraRay");function ke(s,t){if(Math.abs(s.direction[2])<1e-6)return null;let o=(t-s.origin[2])/s.direction[2];return[s.origin[0]+s.direction[0]*o,s.origin[1]+s.direction[1]*o,t]}x(ke,"rayAtHeight");function ut(s,t,o,e){let r=null;for(let n of t){let a=he({side:n.side,aspect:o,mech:e,rise:n.rise,base:n.base}),l=n.top,i=ke(s,l),h=[0,0,0];for(let c=0;c<3&&i;c++){let v=N(n.side*i[0],0,1.2);Z(a,v,i[1],h),i=ke(s,h[2])}if(!i)continue;let f=n.side*i[0];if(f<-.01||f>1.02||Math.abs(i[1])>o/2+.02)continue;let u=0,d=1.05;for(let c=0;c<30;c++){let v=(u+d)/2;n.side*Z(a,v,i[1],h)[0]<f?u=v:d=v}(!r||i[2]>r.z)&&(r={side:n.side,s:N((u+d)/2),y:N(i[1],-o/2,o/2),z:i[2],stack:n})}return r}x(ut,"hitStack");function te(s,t){let o=(s+1)*(t+1),e=new Float32Array(o*8),r=new Uint16Array(s*t*6),n=0;for(let a=0;a<t;a++)for(let l=0;l<s;l++){let i=a*(s+1)+l,h=i+s+1;r[n++]=i,r[n++]=i+1,r[n++]=h,r[n++]=i+1,r[n++]=h+1,r[n++]=h}return{columns:s,rows:t,vertices:e,indices:r}}x(te,"createGrid");var Ee=x((s,t)=>{let o=s/t;return o-.06*Math.sin(2*O*o)},"columnAt");function ve(s,t){let{columns:o,rows:e,vertices:r}=s,n=[0,0,0],a=[0,0,0],l=t.aspect;for(let i=0;i<=e;i++)for(let h=0;h<=o;h++){let f=Ee(h,o),u=i/e,d=(i*(o+1)+h)*8;Z(t,f,(u-.5)*l,n,a),r[d]=n[0],r[d+1]=n[1],r[d+2]=n[2],r[d+3]=a[0],r[d+4]=a[1],r[d+5]=a[2],r[d+6]=f,r[d+7]=u}return s}x(ve,"fillLeaf");function Fe(s,t,o,e=40){let r=[],n=[],a=[0,0,0],l=s.aspect,i=s.side,h=x((u,d)=>{let c=r.length/8;u.forEach(([v,g,M,k],T)=>{if(r.push(v,g,M,...d,k,1),r.push(v,g,0,...d,k,0),T>0){let m=c+(T-1)*2;n.push(m,m+1,m+2,m+1,m+3,m+2)}})},"quadStrip");for(let[u,d]of[[-l/2,-1],[l/2,1]]){let c=[];for(let v=0;v<=e;v++){let g=v/e;Z(s,g,u,a),c.push([a[0],a[1],a[2],g])}d>0&&c.reverse(),h(c,[0,d,0])}let f=[];for(let u=0;u<=4;u++){let d=u/4;Z(s,1,(d-.5)*l,a),f.push([a[0],a[1],a[2],d])}return h(f,[i,0,0]),{vertices:new Float32Array(r),indices:new Uint16Array(n),leaves:o}}x(Fe,"stackEdges");function ge(s="auto",t=!1){return t?s==="economy"?{cap:1,pixels:4e6}:s==="high"?{cap:3,pixels:24e6}:{cap:3,pixels:18e6}:s==="economy"?{cap:1,pixels:2e6}:s==="high"?{cap:3,pixels:14e6}:{cap:3,pixels:1e7}}x(ge,"framebufferBudget");function Re(s,t,o,e="auto",r=!1){let{cap:n,pixels:a}=ge(e,r),l=Math.min(o||1,n),i=l;return s*t*i*i>a*1.01&&(i=Math.max(Math.min(1,l),l/Math.ceil(l/Math.sqrt(a/(s*t))))),[Math.max(1,Math.round(s*i)),Math.max(1,Math.round(t*i)),i]}x(Re,"framebufferSize");function dt(s,t,o,e,r="auto"){let{cap:n,pixels:a}=ge(r),l=Math.min(e||1,n),i=a*.995/(l*l),h=o.left+o.right,f=o.top+o.bottom,u=1;if((s+h)*(t+f)>i){let d=h*f,c=s*f+t*h,v=s*t-i;u=v>=0?0:d>1e-9?(-c+Math.sqrt(c*c-4*d*v))/(2*d):c>0?-v/c:1,u=N(u)}return{left:o.left*u,right:o.right*u,top:o.top*u,bottom:o.bottom*u,scale:l,fitted:u}}x(dt,"fitOverscan");function pt(s,t,o,e,r,n="auto"){let{cap:a,pixels:l}=ge(n,!0),i=Math.min(r||1,a),h=s+o.left+o.right,f=t+o.top+o.bottom,u=l*.995/(i*i)/h-f,d=e.top+e.bottom,c=d>1e-9?N(u/d):1;return{left:o.left,right:o.right,top:o.top+e.top*c,bottom:o.bottom+e.bottom*c,scale:i,fitted:c}}x(pt,"fitLoupe");var J=`#version 300 es
precision highp float;
precision highp int;
`,oe=`${J}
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
}`,xe=`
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
}`,Se=`
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 toSRGB(vec3 c) { c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
// Highlights roll off instead of clipping; everything below stays exact so a
// flat page at rest shows the artwork's own values.
vec3 shoulder(vec3 c) { vec3 knee = vec3(0.94); return mix(c, knee + 0.06 * tanh((c - knee) / 0.06), step(knee, c)); }
const float PI = 3.14159265;
`,Ae=`${J}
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
${xe}
${Se}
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
}`,Ue=`${J}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform vec3 uTint;
uniform float uLeaves, uKey, uAmbient, uExposure;
${xe}
${Se}
void main() {
  vec3 n = normalize(vNormal);
  float f = vUV.y * uLeaves;
  float w = fwidth(f);
  float lines = mix(0.5 + 0.5 * cos(6.2831853 * f), 0.5, smoothstep(0.3, 0.7, w));
  vec3 albedo = uTint * (0.8 + 0.1 * lines) * (0.9 + 0.1 * vUV.y);
  float shadow = leafShadow(vWorld);
  vec3 c = albedo * (uAmbient * (0.62 + 0.38 * n.z) + uKey * max(dot(n, uLight), 0.0) * (1.0 - shadow));
  outColor = vec4(toSRGB(shoulder(c * uExposure)), 1.0);
}`,_e=`${J}
in vec3 vWorld;
in vec3 vNormal;
in vec2 vUV;
out vec4 outColor;
uniform vec2 uSides;
uniform float uBookHeight, uSoftness, uAspect;
// A folded book (bookLayout's fold): the pages folded behind the page make a
// block of their own on the left, as far as their curl reaches (uCurl.y),
// weight uCurl.x, in place of a left-hand page's.
uniform vec2 uCurl;
${xe}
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
  vec4 curl = vec4(-uCurl.y, 0.0, -h, h);
  float leftSide = max(uSides.x, uCurl.x);
  float drop = (max(uSides.x * box(p - away, left, blur), uCurl.x * box(p - away, curl, blur)) + uSides.y * box(p - away, right, blur)) * 0.2;
  vec4 spineIn = vec4(-0.003, 0.003 * (1.0 - uSides.y), -0.003, 0.003);
  float rim = (max(uSides.x * box(p, left + spineIn, 0.006), uCurl.x * box(p, curl + spineIn, 0.006))
             + uSides.y * box(p, right + vec4(-0.003 * (1.0 - leftSide), 0.003, -0.003, 0.003), 0.006)) * 0.32;
  float a = max(max(drop, rim), leafShadow(vec3(p, 0.0)) * 0.85);
  outColor = vec4(vec3(0.11, 0.1, 0.085) * a, a);
}`,Pe=`${J}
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
}`,Be=`${J}
in float vHeight;
in float vLift;
out vec4 outColor;
void main() {
  float lifted = smoothstep(${de.toFixed(4)}, ${pe.toFixed(4)}, vLift);
  outColor = vec4(lifted, clamp(vHeight, 0.0, 1.0) * lifted, 0.0, 1.0);
}`;var Ne=1024*1024,Oe=10,Ye=112*Ne,Ze=4,$e=2,Qe=48*Ne,z=512,be=[64,26],Le={pulp:{size:256,scale:4.2,make:x(s=>ze(s),"make")},kozo:{size:512,scale:2.1,make:x(s=>et(s),"make")},groundwood:{size:512,scale:2.1,make:x(s=>tt(s),"make")},rice:{size:512,scale:2.1,make:x(s=>ot(s),"make")}},Me=new Map,Je=x(s=>s<=.04045?s/12.92:((s+.055)/1.055)**2.4,"linear");function Ie(s,t,o){let e=s.createShader(t);if(s.shaderSource(e,o),s.compileShader(e),!s.getShaderParameter(e,s.COMPILE_STATUS)){let r=s.getShaderInfoLog(e);throw s.deleteShader(e),new Error(r||"Paper shader could not compile")}return e}x(Ie,"compile");function se(s,t,o,e){let r=Ie(s,s.VERTEX_SHADER,t),n=Ie(s,s.FRAGMENT_SHADER,o),a=s.createProgram();if(s.attachShader(a,r),s.attachShader(a,n),s.linkProgram(a),s.deleteShader(r),s.deleteShader(n),!s.getProgramParameter(a,s.LINK_STATUS)){let l=s.getProgramInfoLog(a);throw s.deleteProgram(a),new Error(l||"Paper shader could not link")}return{handle:a,u:Object.fromEntries(e.map(l=>[l,s.getUniformLocation(a,`u${l}`)])),a:["Position","Normal","UV"].map(l=>s.getAttribLocation(a,`a${l}`))}}x(se,"program");function Ce(s,t,o,e){if(!s||!t)return[1,1];let r=t/(s*(o?.[1]||1));return r>e?[e/r,1]:[1,r/e]}x(Ce,"pageTextureFit");function ze(s=256){let t=new Float32Array(s*s),o=2402396455,e=x(()=>(o=Math.imul(o,1664525)+1013904223>>>0,o/4294967296),"random"),r=x((n,a)=>(a%s+s)%s*s+(n%s+s)%s,"at");for(let[n,a]of[[8,.5],[16,.32],[32,.2],[64,.12]]){let l=Array.from({length:n*n},e),i=x((h,f)=>l[(f%n+n)%n*n+(h%n+n)%n],"g");for(let h=0;h<s;h++)for(let f=0;f<s;f++){let u=f/s*n,d=h/s*n,c=Math.floor(u),v=Math.floor(d),g=u-c,M=d-v;g=g*g*(3-2*g),M=M*M*(3-2*M);let k=(i(c,v)*(1-g)+i(c+1,v)*g)*(1-M)+(i(c,v+1)*(1-g)+i(c+1,v+1)*g)*M;t[h*s+f]+=(k-.5)*a}}for(let n=0;n<s*s/5;n++){let a=e()*s,l=e()*s,i=(e()-.5)*1.4,h=3+e()*10,f=(e()-.5)*.35;for(let u=0;u<h;u++)t[r(Math.round(a+Math.cos(i)*u),Math.round(l+Math.sin(i)*u))]+=f*Math.sin(Math.PI*(u+.5)/h)}return re(t,s)}x(ze,"makePaperFibre");function et(s=512){let t=new Float32Array(s*s),o=new Float32Array(s*s),e=1563181495,r=x(()=>(e=Math.imul(e,1664525)+1013904223>>>0,e/4294967296),"random"),n=x((l,i)=>(i%s+s)%s*s+(l%s+s)%s,"at"),a=x((l,i,h,f=1)=>{let u=Math.floor(l),d=Math.floor(i),c=l-u,v=i-d;for(let[g,M]of[[n(u,d),(1-c)*(1-v)],[n(u+1,d),c*(1-v)],[n(u,d+1),(1-c)*v],[n(u+1,d+1),c*v]])t[g]+=h*M*f,o[g]+=h*M},"splat");for(let[l,i]of[[4,.34],[8,.3],[16,.18],[32,.1],[64,.05]]){let h=Array.from({length:l*l},r),f=x((u,d)=>h[(d%l+l)%l*l+(u%l+l)%l],"g");for(let u=0;u<s;u++)for(let d=0;d<s;d++){let c=d/s*l,v=u/s*l,g=Math.floor(c),M=Math.floor(v),k=c-g,T=v-M;k=k*k*(3-2*k),T=T*T*(3-2*T);let m=(f(g,M)*(1-k)+f(g+1,M)*k)*(1-T)+(f(g,M+1)*(1-k)+f(g+1,M+1)*k)*T;t[u*s+d]+=(m-.5)*i,o[u*s+d]+=(m-.5)*i}}for(let l=0;l<s*s/8;l++){let i=r()*s,h=r()*s,f=(r()-.5)*1.6,u=2+r()*7,d=(r()-.5)*.24;for(let c=0;c<u;c++)a(i+Math.cos(f)*c,h+Math.sin(f)*c,d*Math.sin(Math.PI*(c+.5)/u))}for(let l=0;l<s*s/200;l++){let i=r()*s,h=r()*s,f=(r()-.5)*2.6,u=25+r()*75,d=.08+r()*.18,c=(r()-.5)*.024;for(let v=0;v<u;v++)a(i,h,d*Math.sqrt(Math.max(0,Math.sin(Math.PI*(v+.5)/u))),.45),i+=Math.cos(f),h+=Math.sin(f),f+=c+(r()-.5)*.035}for(let l of[t,o]){let i=0;for(let h of l)i+=h;i/=l.length;for(let h=0;h<l.length;h++)l[h]-=i}return re(t,s,o)}x(et,"makeKozoFibre");function tt(s=512){let t=s*s,o=new Float32Array(t),e=new Float32Array(t),r=new Float32Array(t),n=1000216517,a=x(()=>(n=Math.imul(n,1664525)+1013904223>>>0,n/4294967296),"random"),l=x(c=>(c%s+s)%s,"wrap"),i=x((c,v,g,M,k,T=0)=>{let m=Math.floor(c),y=Math.floor(v),R=c-m,A=v-y,P=l(m),F=l(m+1),E=l(y)*s,B=l(y+1)*s,L=(1-R)*(1-A),I=R*(1-A),_=(1-R)*A,D=R*A;o[E+P]+=g*M*L,o[E+F]+=g*M*I,o[B+P]+=g*M*_,o[B+F]+=g*M*D,e[E+P]+=g*k*L,e[E+F]+=g*k*I,e[B+P]+=g*k*_,e[B+F]+=g*k*D,T&&(r[E+P]+=T*L,r[E+F]+=T*I,r[B+P]+=T*_,r[B+F]+=T*D)},"splat");for(let[c,v,g,M]of[[8,.08,.04,1],[16,.18,.06,1],[32,.2,.1,.9],[64,.1,.3,.55],[128,.05,.85,.25],[256,.045,1,.15]]){let k=new Float32Array(c*c);for(let T=0;T<k.length;T++)k[T]=a()-.5;for(let T=0;T<s;T++){let m=T/s*c,y=Math.floor(m),R=m-y;R=R*R*(3-2*R);let A=y%c*c,P=(y+1)%c*c;for(let F=0;F<s;F++){let E=F/s*c,B=Math.floor(E),L=E-B;L=L*L*(3-2*L);let I=B%c,_=(B+1)%c,D=(k[A+I]*(1-L)+k[A+_]*L)*(1-R)+(k[P+I]*(1-L)+k[P+_]*L)*R;o[T*s+F]+=D*v*g,e[T*s+F]+=D*v*M}}}for(let c=0;c<t/5;c++){let v=a()*s,g=a()*s,M=(a()-.5)*2.2,k=3+a()*9,T=(a()-.5)*.26,m=(a()-.5)*.6;for(let y=0;y<k;y++)i(v,g,T*Math.max(0,Math.sin(Math.PI*(y+.5)/k)),.75,.45),v+=Math.cos(M),g+=Math.sin(M),M+=m/k}for(let c=0;c<t;c++)o[c]+=(a()-.5)*.07;for(let c=0;c<t/7e3;c++){let v=a()*s,g=a()*s,M=(a()-.5)*2,k=10+a()*10,T=.1+a()*.08,m=.1+a()*.14;for(let y=0;y<k;y++){let R=Math.sqrt(Math.max(0,Math.sin(Math.PI*(y+.5)/k)));i(v,g,T*R,.8,.6,m*R),v+=Math.cos(M),g+=Math.sin(M),M+=(a()-.5)*.08}}for(let c=0;c<t/9e3;c++){let v=a()*s,g=a()*s,M=.45+a()*.4,k=.4+a()*.8;for(let T=-2;T<=2;T++)for(let m=-2;m<=2;m++){let y=Math.max(0,1-Math.hypot(m,T)/(k+.5));y>0&&i(v+m,g+T,.02*y,1,1,M*y)}}for(let c of[o,e]){let v=0;for(let g=0;g<t;g++)v+=c[g];v/=t;for(let g=0;g<t;g++)c[g]-=v}let h=Float32Array.from(o).sort(),f=h[Math.floor(t*.015)],u=h[Math.floor(t*.04)],d=new Uint8Array(t*4);for(let c=0;c<t;c++){let v=Math.min(1,Math.max(0,(u-o[c])/(u-f)));d[c*4]=Math.round(Math.min(1,r[c])*255),d[c*4+1]=Math.round(v*v*(3-2*v)*255),d[c*4+3]=255}return{fibre:re(o,s,e),marks:d}}x(tt,"makeGroundwoodFibre");function ot(s=512){let t=s*s,o=new Float32Array(t),e=new Float32Array(t),r=1779033703,n=x(()=>(r=Math.imul(r,1664525)+1013904223>>>0,r/4294967296),"random"),a=x(i=>(i%s+s)%s,"wrap"),l=x((i,h,f,u)=>{let d=Math.floor(i),c=Math.floor(h),v=i-d,g=h-c,M=a(d),k=a(d+1),T=a(c)*s,m=a(c+1)*s,y=(1-v)*(1-g),R=v*(1-g),A=(1-v)*g,P=v*g;o[T+M]+=f*u*y,o[T+k]+=f*u*R,o[m+M]+=f*u*A,o[m+k]+=f*u*P,e[T+M]+=f*y,e[T+k]+=f*R,e[m+M]+=f*A,e[m+k]+=f*P},"splat");for(let[i,h,f]of[[4,.14,.2],[8,.22,.2],[16,.16,.25],[32,.09,.4],[64,.05,.6]]){let u=new Float32Array(i*i);for(let d=0;d<u.length;d++)u[d]=n()-.5;for(let d=0;d<s;d++){let c=d/s*i,v=Math.floor(c),g=c-v;g=g*g*(3-2*g);let M=v%i*i,k=(v+1)%i*i;for(let T=0;T<s;T++){let m=T/s*i,y=Math.floor(m),R=m-y;R=R*R*(3-2*R);let A=y%i,P=(y+1)%i,F=(u[M+A]*(1-R)+u[M+P]*R)*(1-g)+(u[k+A]*(1-R)+u[k+P]*R)*g;o[d*s+T]+=F*h*f,e[d*s+T]+=F*h}}}for(let i=0;i<t/10;i++){let h=n()*s,f=n()*s,u=n()*Math.PI*2,d=2+n()*6,c=(n()-.5)*.14;for(let v=0;v<d;v++)l(h,f,c*Math.sin(Math.PI*(v+.5)/d),.6),h+=Math.cos(u),f+=Math.sin(u)}for(let i=0;i<t/1300;i++){let h=n()*s,f=n()*s,u=n()*Math.PI*2,d=(n()-.5)*.05,c=40+n()*110,v=.18+n()*.2;for(let g=0;g<c;g++)l(h,f,v*Math.sqrt(Math.max(0,Math.sin(Math.PI*(g+.5)/c))),.12),h+=Math.cos(u),f+=Math.sin(u),d+=(n()-.5)*.03,d*=.97,u+=d}for(let i of[o,e]){let h=0;for(let f=0;f<t;f++)h+=i[f];h/=t;for(let f=0;f<t;f++)i[f]-=h}return re(o,s,e)}x(ot,"makeRiceFibre");function re(s,t,o=s){let e=x((a,l)=>(l%t+t)%t*t+(a%t+t)%t,"at"),r=new Uint8Array(t*t*4),n=x(a=>Math.round(Math.min(1,Math.max(0,a))*255),"byte");for(let a=0;a<t;a++)for(let l=0;l<t;l++){let i=(s[e(l+1,a)]-s[e(l-1,a)])*2.2,h=(s[e(l,a+1)]-s[e(l,a-1)])*2.2,f=Math.hypot(i,h,1),u=(a*t+l)*4;r[u]=n(.5-i/f*.5),r[u+1]=n(.5-h/f*.5),r[u+2]=n(.5+.5/f),r[u+3]=n(.5+o[a*t+l]*.9)}return r}x(re,"fibreBytes");function De(s,t,o,e=Ye/Oe){let r=Math.min(1,o/Math.max(s,t),Math.sqrt(e/(s*t*4*4/3)));return[Math.max(1,Math.floor(s*r)),Math.max(1,Math.floor(t*r))]}x(De,"artworkSize");var Ge=class{static{x(this,"PaperRenderer")}constructor(t,{resolveUrl:o,invalidate:e,onError:r}){Object.assign(this,{canvas:t,resolveUrl:o,invalidate:e,onError:r}),this.textures=new Map,this.urls=new Map,this.detail=new Map,this.detailUrls=new Map,this.detailClock=0,this.detailLimit=globalThis.matchMedia?.("(pointer: coarse)").matches?$e:Ze,this.queue=[],this.destroyed=!1,this.size={width:0,height:0},this.stats={drawCalls:0,triangles:0,textureBytes:0,loadedTextures:0,pendingTextures:0,maskPasses:0,pixels:0,ready:!1,cpuMs:0},this.maskPasses=0,this.totalUploads=0;let n=t.getContext("webgl2",{alpha:!0,antialias:!1,premultipliedAlpha:!0,depth:!0,stencil:!1,powerPreference:"default",preserveDrawingBuffer:!1});if(!n)throw new Error("WebGL2 is unavailable");this.gl=n,this.maxTextureSize=Math.min(4096,n.getParameter(n.MAX_TEXTURE_SIZE)),this.anisotropy=n.getExtension("EXT_texture_filter_anisotropic"),this.anisotropyLevel=this.anisotropy?Math.min(16,n.getParameter(this.anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;let a=["Mask","Light","MaskMin","MaskSize","MaskOn","MaskTexel","MaskZ","Penumbra","ShadowStrength"];this.paper=se(n,oe,Ae,["ViewProjection",...a,"Face","Reverse","Fiber","FaceCrop","FaceFit","ReverseCrop","ReverseFit","FiberScale","FlipU","NormalSign","Aspect","Tint","Eye","Grain","Roughness","InkGloss","ShowThrough","InkBlack","InkSaturation","Formation","Toner","Marks","Flecks","Pits","Spread","Key","Ambient","Specular","Exposure","SpineShade","Receive","Transmit","Softness","Inset","Film","SeeThrough","Rest","Under","Cockle"]),this.edge=se(n,oe,Ue,["ViewProjection",...a,"Tint","Leaves","Key","Ambient","Exposure"]),this.floor=se(n,oe,_e,["ViewProjection",...a,"Sides","BookHeight","Softness","Aspect","Curl"]),this.mask=se(n,Pe,Be,["Light","MaskMin","MaskSize","MaskZ","Rest"]),this.vao=n.createVertexArray(),n.bindVertexArray(this.vao),n.enable(n.DEPTH_TEST),n.depthFunc(n.LEQUAL),this.blank=this.makeTexture(),n.texImage2D(n.TEXTURE_2D,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,new Uint8Array([255,255,255,255])),this.fibres=new Map,this.fibreTexture("pulp"),this.createMask(),this.leafGrid=te(...be),this.leafBuffer=this.createBuffer(this.leafGrid,n.DYNAMIC_DRAW),this.stackBuffers=new Map,this.foldGrid=te(...be),this.foldBuffer=this.createBuffer(this.foldGrid,n.DYNAMIC_DRAW);let l={vertices:new Float32Array([-9,-9,0,0,0,1,0,0,9,-9,0,0,0,1,1,0,-9,9,0,0,0,1,0,1,9,9,0,0,0,1,1,1]),indices:new Uint16Array([0,1,2,1,3,2])};this.floorBuffer=this.createBuffer(l,n.STATIC_DRAW)}makeTexture(t=!1){let o=this.gl,e=o.createTexture();return o.bindTexture(o.TEXTURE_2D,e),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,t?o.LINEAR_MIPMAP_LINEAR:o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),t&&this.anisotropy&&o.texParameterf(o.TEXTURE_2D,this.anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,this.anisotropyLevel),e}fibreTexture(t){let o=Object.hasOwn(Le,t)?t:"pulp",e=this.fibres.get(o);if(!e){let r=this.gl,n=Le[o];Me.has(o)||Me.set(o,n.make(n.size));let a=Me.get(o),l=x(i=>{let h=this.makeTexture(!0);return r.texImage2D(r.TEXTURE_2D,0,r.RGBA,n.size,n.size,0,r.RGBA,r.UNSIGNED_BYTE,i),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_S,r.REPEAT),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_T,r.REPEAT),r.generateMipmap(r.TEXTURE_2D),h},"upload");r.activeTexture(r.TEXTURE2),e={texture:l(a.fibre??a),marks:a.marks?l(a.marks):null,scale:n.scale},this.fibres.set(o,e)}return e}createMask(){let t=this.gl;this.maskTexture=this.makeTexture(!0),t.texImage2D(t.TEXTURE_2D,0,t.RGBA8,z,z,0,t.RGBA,t.UNSIGNED_BYTE,null),t.generateMipmap(t.TEXTURE_2D),this.maskFramebuffer=t.createFramebuffer(),t.bindFramebuffer(t.FRAMEBUFFER,this.maskFramebuffer),t.framebufferTexture2D(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,this.maskTexture,0),this.maskAvailable=t.checkFramebufferStatus(t.FRAMEBUFFER)===t.FRAMEBUFFER_COMPLETE,t.bindFramebuffer(t.FRAMEBUFFER,null)}createBuffer(t,o){let e=this.gl,r=e.createBuffer(),n=e.createBuffer();return e.bindBuffer(e.ARRAY_BUFFER,r),e.bufferData(e.ARRAY_BUFFER,t.vertices,o),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,n),e.bufferData(e.ELEMENT_ARRAY_BUFFER,t.indices,e.STATIC_DRAW),{vbo:r,ibo:n,count:t.indices.length,key:""}}updateBuffer(t,o){let e=this.gl;e.bindBuffer(e.ARRAY_BUFFER,t.vbo),e.bufferSubData(e.ARRAY_BUFFER,0,o.vertices)}deleteBuffer(t){this.gl.deleteBuffer(t.vbo),this.gl.deleteBuffer(t.ibo)}stackMesh(t,o,e){let r=[t.side,t.top,t.rise,t.base,t.leaves,o].join("/"),n=this.stackBuffers.get(t.side);if(n?.key===r)return n;n&&(this.deleteBuffer(n.top),this.deleteBuffer(n.edges));let a=he({side:t.side,aspect:o,mech:e,rise:t.rise,base:t.base}),l=ve(te(...be),a),i=Fe(a,t.top,t.leaves);return n={key:r,top:this.createBuffer(l,this.gl.STATIC_DRAW),edges:this.createBuffer(i,this.gl.STATIC_DRAW)},this.stackBuffers.set(t.side,n),n}foldMesh(t,o){let e=we(t,t.fold,o),r=[e.fold,e.radius,e.z0,o].join("/");return this.foldBuffer.key!==r&&(ue(this.foldGrid,e),this.updateBuffer(this.foldBuffer,this.foldGrid),this.foldBuffer.key=r),{top:this.foldBuffer,edges:null}}url(t){return t?.src?(this.urls.has(t.src)||this.urls.set(t.src,this.resolveUrl(t.src)),this.urls.get(t.src)):null}entry(t){return this.textures.get(this.url(t))}texture(t){return this.detailEntry(t)?.texture||this.entry(t)?.texture||this.blank}detailUrl(t){return t?.hd?(this.detailUrls.has(t.hd)||this.detailUrls.set(t.hd,this.resolveUrl(t.hd)),this.detailUrls.get(t.hd)):null}detailEntry(t){let o=this.detailUrl(t),e=o&&this.detail.get(o);return e?.state==="ready"?e:null}prepareDetail(t,o=!0){let e=new Set(t.map(h=>this.detailUrl(h)).filter(Boolean)),r=++this.detailClock;for(let h of e){let f=this.detail.get(h);f||(f={state:"queued",texture:null,image:null,width:0,height:0,bytes:0,used:r},this.detail.set(h,f)),f.used=r}let n=[...this.detail].filter(([h])=>!e.has(h)).sort((h,f)=>h[1].used-f[1].used);for(;this.detail.size>this.detailLimit&&n.length;)this.removeDetail(...n.shift());let l=[...this.detail.values()].some(h=>h.state==="loading")?null:[...this.detail].find(([h,f])=>e.has(h)&&f.state==="queued");l&&this.loadDetail(...l);let i=o&&[...this.detail.values()].find(h=>h.state==="decoded");i?this.uploadDetail(i):!o&&[...this.detail.values()].some(h=>h.state==="decoded")&&this.invalidate()}loadDetail(t,o){o.state="loading";let e=o.image=new Image;/^(data|blob):/.test(t)||(e.crossOrigin="anonymous"),e.decoding="async",e.src=t,e.decode().then(()=>{this.destroyed||this.detail.get(t)!==o||(o.width=e.naturalWidth,o.height=e.naturalHeight,o.state="decoded",this.invalidate())},()=>{this.destroyed||this.detail.get(t)!==o||(o.state="failed",o.image=null)})}uploadDetail(t){let o=this.gl;try{let[e,r]=De(t.width,t.height,this.maxTextureSize,Qe),n=t.image;if(e!==t.width||r!==t.height){let a=document.createElement("canvas");a.width=e,a.height=r;let l=a.getContext("2d");l.imageSmoothingQuality="high",l.drawImage(n,0,0,e,r),n=a}if(o.activeTexture(o.TEXTURE0),t.texture=this.makeTexture(!0),o.pixelStorei(o.UNPACK_FLIP_Y_WEBGL,!1),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texImage2D(o.TEXTURE_2D,0,o.RGBA8,o.RGBA,o.UNSIGNED_BYTE,n),o.generateMipmap(o.TEXTURE_2D),o.getError()!==o.NO_ERROR)throw new Error("Detail texture upload failed");t.width=e,t.height=r,t.bytes=Math.ceil(e*r*4*4/3),t.state="ready"}catch{t.texture&&o.deleteTexture(t.texture),t.texture=null,t.state="failed"}finally{t.image=null}this.invalidate()}removeDetail(t,o){o.image&&(o.image.src=""),o.texture&&this.gl.deleteTexture(o.texture),this.detail.delete(t)}removeTexture(t,o){o.image&&(o.image.onload=null,o.image.onerror=null,o.image.src=""),o.texture&&this.gl.deleteTexture(o.texture),this.textures.delete(t)}prepareTextures(t,o){let e=new Map;for(let a of[...t,...o]){let l=this.url(a);l&&!e.has(l)&&e.set(l,a)}let r=new Set(t.map(a=>this.url(a)).filter(Boolean)).size,n=new Map([...e].slice(0,Math.max(Oe,r)));for(let[a,l]of this.textures)n.has(a)||this.removeTexture(a,l);for(let[a,l]of n)this.textures.has(a)||this.textures.set(a,{page:l,state:"queued",texture:null,width:0,height:0,bytes:0});this.queue=[...n.keys()],this.pump()}pump(){if(this.destroyed)return;let t=[...this.textures.values()].filter(o=>o.state==="loading").length;for(let o of this.queue){if(t>=3)break;let e=this.textures.get(o);if(!e||e.state!=="queued")continue;t++,e.state="loading";let r=e.image=new Image;/^(data|blob):/.test(o)||(r.crossOrigin="anonymous"),r.decoding="async",r.src=o,r.decode().then(()=>{this.destroyed||this.textures.get(o)!==e||(e.width=r.naturalWidth,e.height=r.naturalHeight,e.state="decoded",this.invalidate())},()=>{this.destroyed||this.textures.get(o)!==e||(e.state="failed",e.image=null,this.onError(e.page),this.pump(),this.invalidate())})}}uploadOne(t){let o=this.gl,r=[...t.map(n=>this.url(n)),...this.queue].map(n=>this.textures.get(n)).find(n=>n?.state==="decoded");if(r){try{let[n,a]=De(r.width,r.height,this.maxTextureSize),l=r.image;if(n!==r.width||a!==r.height){let i=document.createElement("canvas");i.width=n,i.height=a;let h=i.getContext("2d");h.imageSmoothingQuality="high",h.drawImage(l,0,0,n,a),l=i}if(o.activeTexture(o.TEXTURE0),r.texture=this.makeTexture(!0),o.pixelStorei(o.UNPACK_FLIP_Y_WEBGL,!1),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texImage2D(o.TEXTURE_2D,0,o.RGBA8,o.RGBA,o.UNSIGNED_BYTE,l),o.generateMipmap(o.TEXTURE_2D),o.getError()!==o.NO_ERROR)throw new Error("Page texture upload failed");r.bytes=Math.ceil(n*a*4*4/3),r.state="ready",this.totalUploads++}catch{r.texture&&o.deleteTexture(r.texture),r.texture=null,r.state="failed",this.onError(r.page)}finally{r.image=null}this.pump(),[...this.textures.values()].some(n=>n.state==="decoded"||n.state==="loading")&&this.invalidate()}}retry(){for(let t of this.textures.values())t.state==="failed"&&(t.state="queued");this.pump(),this.invalidate()}areReady(t){return t.filter(Boolean).every(o=>!this.url(o)||["ready","failed"].includes(this.entry(o)?.state))}setSize(t,o){this.size={width:t,height:o},this.invalidate()}bind(t,o){let e=this.gl;e.useProgram(t.handle),e.bindBuffer(e.ARRAY_BUFFER,o.vbo),e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,o.ibo);for(let r=0;r<4;r++)e.disableVertexAttribArray(r);t.a.forEach((r,n)=>{r<0||(e.enableVertexAttribArray(r),e.vertexAttribPointer(r,[3,3,2][n],e.FLOAT,!1,32,[0,12,24][n]))})}draw(t){this.gl.drawElements(this.gl.TRIANGLES,t.count,this.gl.UNSIGNED_SHORT,0),this.stats.drawCalls++,this.stats.triangles+=t.count/3}shadowUniforms(t,o){let e=this.gl,r=t.u;e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,this.maskTexture),e.uniform1i(r.Mask,3),e.uniform3fv(r.Light,o.light.direction),e.uniform2fv(r.MaskMin,o.mask.min),e.uniform2fv(r.MaskSize,o.mask.size),e.uniform1f(r.MaskOn,o.mask.on?1:0),e.uniform1f(r.MaskTexel,o.mask.texel),e.uniform1f(r.MaskZ,o.mask.z),e.uniform1f(r.Penumbra,o.mask.penumbra),e.uniform1f(r.ShadowStrength,o.mask.strength)}faceUniforms(t,o,e,r){let n=this.gl;n.activeTexture(n.TEXTURE0),n.bindTexture(n.TEXTURE_2D,this.texture(o)),n.activeTexture(n.TEXTURE1),n.bindTexture(n.TEXTURE_2D,this.texture(e));let a=this.detailEntry(o)||this.entry(o),l=this.detailEntry(e)||this.entry(e);n.uniform2fv(t.FaceCrop,o?.crop||[0,1]),n.uniform2fv(t.FaceFit,Ce(a?.width,a?.height,o?.crop,r)),n.uniform2fv(t.ReverseCrop,e?.crop||[0,1]),n.uniform2fv(t.ReverseFit,Ce(l?.width,l?.height,e?.crop,r))}render(t){if(this.destroyed||this.gl.isContextLost())return!1;let o=performance.now(),e=this.gl,{width:r,height:n}=this.size;if(r<1||n<1)return!1;let a=t.settings,l=t.stock,i=t.aspect,[h,f]=Re(r,n,globalThis.devicePixelRatio||1,a.quality,!!t.loupe);(this.canvas.width!==h||this.canvas.height!==f)&&(this.canvas.width=h,this.canvas.height=f);let u=[...t.stacks.flatMap(b=>[b.page,b.reverse,b.under]),...t.leaf?[t.leaf.up,t.leaf.down]:[]].filter(Boolean);this.prepareTextures(u,t.preload||[]);let d=this.totalUploads;if(this.uploadOne(u),t.detail){let p=[...t.stacks.flatMap(w=>[w.page,w.under]),...t.leaf?[t.leaf.up,t.leaf.down]:[]].filter(Boolean).filter(w=>{let U=this.entry(w);return!w.hd||U?.state!=="ready"?!1:t.detail.zoomed||t.detail.pagePixels>U.width*(w.crop?.[1]??1)*1.05});this.prepareDetail(p,this.totalUploads===d)}this.stats.drawCalls=0,this.stats.triangles=0;let c=t.camera,v=1.9,g=i/2+1.35,M=i/2+.35;t.mask={on:!1,min:[t.camera.center-v,-g],size:[v*2,g+M],texel:v*2/z,z:1.25,penumbra:.06+a.softness*.42,strength:.42+.2*(1-a.softness)};let k=t.leaf?t.leaf.up?.paper||t.leaf.down?.paper||l:null;if(k?.seeThrough&&(t.mask.strength*=1-.6*(k.transmit??.5)),t.leafPose){let b=t.leafKey;this.leafBuffer.key!==b&&(t.leafFold?ue(this.leafGrid,t.leafFold,t.leaf.side>0):ve(this.leafGrid,t.leafPose),this.updateBuffer(this.leafBuffer,this.leafGrid),this.leafBuffer.key=b,this.maskKey="");let p=`${b}|${t.light.direction.join(",")}|${t.mask.min.join(",")}`;if(this.maskAvailable&&(t.mask.on=!0,this.maskKey!==p)){e.bindFramebuffer(e.FRAMEBUFFER,this.maskFramebuffer),e.viewport(0,0,z,z),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT),e.disable(e.DEPTH_TEST),e.disable(e.CULL_FACE),e.enable(e.BLEND),e.blendEquation(e.MAX),e.blendFunc(e.ONE,e.ONE),this.bind(this.mask,this.leafBuffer);let w=this.mask.u;e.uniform3fv(w.Light,t.light.direction),e.uniform2fv(w.MaskMin,t.mask.min),e.uniform2fv(w.MaskSize,t.mask.size),e.uniform1f(w.MaskZ,t.mask.z),e.uniform1f(w.Rest,t.leaf?me(t.leaf,t.leafPose.theta):0),this.draw(this.leafBuffer),e.blendEquation(e.FUNC_ADD),e.bindFramebuffer(e.FRAMEBUFFER,null),e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,this.maskTexture),e.generateMipmap(e.TEXTURE_2D),this.maskKey=p,this.maskPasses++}}let T=this.paper,m=T.u,y=t.lighting,R=x((b=null)=>{let p=b||l,w=b||a;e.uniformMatrix4fv(m.ViewProjection,!1,c.viewProjection),this.shadowUniforms(T,t),e.uniform1i(m.Face,0),e.uniform1i(m.Reverse,1),e.uniform1i(m.Fiber,2);let U=this.fibreTexture(p.fibre);e.activeTexture(e.TEXTURE2),e.bindTexture(e.TEXTURE_2D,U.texture),e.uniform1i(m.Marks,4),e.activeTexture(e.TEXTURE4),e.bindTexture(e.TEXTURE_2D,U.marks||this.blank),e.uniform1f(m.Flecks,U.marks?p.flecks??0:0),e.uniform1f(m.Pits,U.marks?p.pits??0:0),e.uniform1f(m.Spread,p.spread??0),e.uniform2f(m.FiberScale,U.scale,U.scale),e.uniform1f(m.Aspect,i),e.uniform3fv(m.Tint,b?b.tint.map(Je):y.tint),e.uniform3fv(m.Eye,c.eye),e.uniform1f(m.Grain,w.grain),e.uniform1f(m.Roughness,w.roughness),e.uniform1f(m.InkGloss,w.inkGloss),e.uniform1f(m.InkBlack,p.inkBlack??.02),e.uniform1f(m.InkSaturation,p.inkSaturation??1),e.uniform1f(m.Formation,p.formation??0),e.uniform1f(m.Toner,p.toner??0),e.uniform1f(m.Film,p.film?1:0),e.uniform1f(m.SeeThrough,p.seeThrough??0),e.uniform1f(m.Rest,10),e.uniform2f(m.Under,0,0),e.uniform1f(m.Cockle,p.cockle??0),e.uniform1f(m.Key,y.key),e.uniform1f(m.Ambient,y.ambient),e.uniform1f(m.Specular,y.specular),e.uniform1f(m.Exposure,a.exposure),e.uniform1f(m.Softness,a.softness)},"paperCommon"),A=x((b,p=null)=>{let w=(p||l).back,U=p||a;w&&(e.uniform1f(m.Grain,Math.min(1,U.grain*(b?w.grain??1:1))),e.uniform1f(m.Roughness,Math.min(1,U.roughness*(b?w.roughness??1:1))))},"side"),P=x(()=>{let b=t.leaf,p=b.up?.paper||b.down?.paper||null;e.enable(e.DEPTH_TEST),e.enable(e.CULL_FACE),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA),e.enable(e.POLYGON_OFFSET_FILL),e.polygonOffset(-1,-2),e.frontFace(b.side>0?e.CCW:e.CW),this.bind(T,this.leafBuffer),R(p);let w=(p||a).showThrough*(b.cover?.2:1),U=Math.min(t.leafPose.alpha,Math.PI-t.leafPose.alpha),S=Math.max(0,1-U/.35)*Math.max(0,1-Math.abs(t.leafPose.beta)/.6);e.uniform1f(m.Receive,0),e.uniform1f(m.SpineShade,S*_.leaf),e.uniform1f(m.Inset,0),e.uniform1f(m.Rest,me(b,t.leafPose.theta)),e.uniform2f(m.Under,t.stacks.some(C=>C.side<0&&!(C.fold>0))?1:0,t.stacks.some(C=>C.side>0)?1:0);for(let[C,X,q,$,ne]of[[e.BACK,b.up,b.down,b.side<0,1],[e.FRONT,b.down,b.up,b.side>0,-1]])e.cullFace(C),this.faceUniforms(m,X,q,i),e.uniform1f(m.FlipU,$?1:0),e.uniform1f(m.NormalSign,ne),A($,p),e.uniform1f(m.ShowThrough,w),e.uniform1f(m.Transmit,p?.transmit??Math.min(.5,w*4)),this.draw(this.leafBuffer);e.disable(e.POLYGON_OFFSET_FILL)},"drawLeaf");e.viewport(0,0,h,f),e.clearColor(0,0,0,0),e.clearDepth(1),e.depthMask(!0),e.clear(e.COLOR_BUFFER_BIT|e.DEPTH_BUFFER_BIT);let F=t.leafPose&&t.leaf?t.leafFold?{from:0,to:0}:ye(t.leafPose,t.leaf):null,E={[-1]:0,1:0},B={[-1]:0,1:0},L=0;for(let b of t.stacks){if(b.fold>0){L=Math.max(L,fe(b.fold,b.radius));continue}E[b.side]=1,B[b.side]=b.top}if(t.leafFold&&(L=Math.max(L,fe(t.leafFold.fold,t.leafFold.radius))),F){let b=t.leaf;for(let[p,w,U]of[[b.side,F.from,b.startTop],[-b.side,F.to,b.endTop]])B[p]=E[p]?K(B[p],U,w):U,E[p]=Math.max(E[p],w)}let I=x(b=>F?b===t.leaf.side?F.from:F.to:0,"inset");this.stats.sides=[E[-1],E[1]];let _={[-1]:1,1:1,leaf:1};if(t.fold){let b=t.stacks.find(X=>X.side<0),p=t.stacks.find(X=>X.side>0),w=t.leafPose?t.leaf:null,U={[-1]:b?1-(b.fold??0):0,1:p?1:0},S=w?t.leafFold?1-t.leafFold.fold:w.side>0?F.to:F.from:0,C=w&&!t.leafFold?w.side>0?F.from:F.to:0;if(_[1]=Math.max(U[-1],S),_[-1]=U[-1]*Math.max(U[1],C),w){let X=w.side>0==t.leafPose.theta>Math.PI/2;_.leaf=(X?U[1]:U[-1])*(t.leafFold?1-t.leafFold.fold:1)}}e.disable(e.DEPTH_TEST),e.disable(e.CULL_FACE),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA),this.bind(this.floor,this.floorBuffer),e.uniformMatrix4fv(this.floor.u.ViewProjection,!1,c.viewProjection),this.shadowUniforms(this.floor,t),e.uniform2f(this.floor.u.Sides,E[-1],E[1]),e.uniform2f(this.floor.u.Curl,L>0?1:0,L),e.uniform1f(this.floor.u.BookHeight,Math.max(E[-1]*B[-1],E[1]*B[1])),e.uniform1f(this.floor.u.Softness,a.softness),e.uniform1f(this.floor.u.Aspect,i),this.draw(this.floorBuffer),e.enable(e.DEPTH_TEST),e.enable(e.CULL_FACE);for(let b of t.stacks){let p=b.fold>0?this.foldMesh(b,i):this.stackMesh(b,i,t.mech);e.frontFace(b.side>0?e.CCW:e.CW),e.cullFace(e.BACK);let w=this.edge;p.edges&&(this.bind(w,p.edges),e.uniformMatrix4fv(w.u.ViewProjection,!1,c.viewProjection),this.shadowUniforms(w,t),e.uniform3fv(w.u.Tint,y.tint),e.uniform1f(w.u.Leaves,b.leaves),e.uniform1f(w.u.Key,y.key),e.uniform1f(w.u.Ambient,y.ambient),e.uniform1f(w.u.Exposure,a.exposure),this.draw(p.edges));for(let U of b.under?[b.under,b.page]:[b.page]){let S=U.paper||null,C=U===b.page;this.bind(T,p.top),R(S),this.faceUniforms(m,U,t.single||!C?null:b.reverse,i),e.uniform1f(m.FlipU,b.side<0?1:0),e.uniform1f(m.NormalSign,1),A(b.side<0,S),e.uniform1f(m.ShowThrough,t.single||!C||!b.reverse?0:(S||a).showThrough*(b.cover?.2:1)),e.uniform1f(m.SpineShade,t.single?0:_[b.side]),e.uniform1f(m.Receive,1),e.uniform1f(m.Transmit,0),e.uniform1f(m.Inset,I(b.side)),C&&b.under&&e.uniform2f(m.Under,1,1),this.draw(p.top)}}t.leafPose&&t.leaf&&P(),e.disable(e.CULL_FACE),e.disable(e.BLEND);let D=[...this.textures.values()],V=u.every(b=>!this.url(b)||this.entry(b)?.state==="ready");return Object.assign(this.stats,{textureBytes:D.reduce((b,p)=>b+p.bytes,0),loadedTextures:D.filter(b=>b.state==="ready").length,pendingTextures:D.filter(b=>["queued","loading","decoded"].includes(b.state)).length,maskPasses:this.maskPasses,pixels:h*f,totalUploads:this.totalUploads,webgl:2,ready:V,cpuMs:performance.now()-o,backing:[h,f],anisotropy:this.anisotropyLevel,detailTextures:[...this.detail.values()].filter(b=>b.state==="ready").length,detailBytes:[...this.detail.values()].reduce((b,p)=>b+p.bytes,0),detailPending:[...this.detail.values()].filter(b=>["queued","loading","decoded"].includes(b.state)).length}),V}readPixels(t,o,e,r){let n=new Uint8Array(e*r*4);return this.gl.readPixels(t,o,e,r,this.gl.RGBA,this.gl.UNSIGNED_BYTE,n),n}getStats(){return{...this.stats}}destroy(){if(this.destroyed)return;this.destroyed=!0;let t=this.gl;for(let[o,e]of this.textures)this.removeTexture(o,e);for(let[o,e]of this.detail)this.removeDetail(o,e);this.urls.clear(),this.detailUrls.clear();for(let o of this.stackBuffers.values())this.deleteBuffer(o.top),this.deleteBuffer(o.edges);this.deleteBuffer(this.leafBuffer),this.deleteBuffer(this.floorBuffer),this.deleteBuffer(this.foldBuffer);for(let o of[this.blank,...[...this.fibres.values()].flatMap(e=>[e.texture,e.marks].filter(Boolean)),this.maskTexture])t.deleteTexture(o);t.deleteFramebuffer(this.maskFramebuffer),t.deleteVertexArray(this.vao);for(let o of[this.paper,this.edge,this.floor,this.mask])t.deleteProgram(o.handle);t.isContextLost()||t.getExtension("WEBGL_lose_context")?.loseContext()}};export{N as a,Y as b,ae as c,qe as d,st as e,ce as f,Z as g,rt as h,nt as i,at as j,He as k,it as l,lt as m,ct as n,ht as o,ft as p,ke as q,ut as r,dt as s,pt as t,Ce as u,ze as v,Ge as w};
