var x={size:1200,box:[.24833333333333332,.29333333333333333,.5033333333333333,.6333333333333333],empty:3.2617,drink:4.1445,white:[.6582,.5371,.4341],clear:[.8184,.5684,.3564],axis:[[.5,.75494],[.5,.71952],[.5,.68401],[.5,.64842],[.5,.61273],[.5,.57696],[.5,.5411],[.5,.50514],[.5,.4691],[.5,.43297],[.5,.39675]],rim:[.5,.34451],rimBack:[.5,.31244],exposure:-.2,power:1.28,sat:1.16};var T=(r,c=0,i=1)=>Math.min(i,Math.max(c,r)),re=r=>[1,3,5].map(c=>Math.pow(parseInt(r.slice(c,c+2),16)/255,2.2)),O=x.box,B=x.axis,ie=x.rim,U=Math.pow(2,x.exposure);function he(r){let c=0,i=r.slice(0,4).map(p=>{let f=T(+p.share||0,0,1),e=c;return c=Math.min(1,c+f),{color:re(/^#[0-9a-f]{6}$/i.test(p.color)?p.color:"#7a3a1a"),clear:T(+p.clear||0),from:e,to:c,share:c-e}}).filter(p=>p.share>.005),h=c||1,u=[0,0,0,0];return i.forEach(p=>{let f=p.share/h;p.color.forEach((e,E)=>u[E]+=e*f),u[3]+=p.clear*f}),{list:i,fill:h,avg:u}}var z=r=>{let c=T(r)*(B.length-1),i=Math.min(B.length-2,Math.floor(c)),h=c-i;return[0,1].map(u=>B[i][u]+(B[i+1][u]-B[i][u])*h)},ne=`#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D empty, drink, depth; uniform float level, fill, time; uniform vec4 lay[4], avg, stream; uniform float tops[4]; uniform int count;
const vec4 BOX = vec4(${O.map(r=>r.toFixed(5))});
const vec3 WHITE = vec3(${x.white.map(r=>r.toFixed(5))}), CLEAR = vec3(${x.clear.map(r=>r.toFixed(5))});
vec3 un(vec3 c) { return c * c * c; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
vec3 agx(vec3 x) {
  const mat3 m = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104);
  vec3 v = clamp((log2(max(m * x * ${U.toFixed(5)}, 1e-10)) + 12.47393) / 16.5, 0., 1.), a = v * v, b = a * a;
  v = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232;
  v = pow(clamp(v, 0., 1.), vec3(${x.power.toFixed(3)})); v = mix(vec3(dot(v, vec3(.2126, .7152, .0722))), v, ${x.sat.toFixed(3)});
  return clamp(inverse(m) * v, 0., 1.);
}
// the drink at a height: each layer's colour, blended over the width of a pixel at the seams
vec4 at(float h, float w) {
  vec4 c = lay[0];
  for (int i = 1; i < 4; i++) if (i < count) c = mix(c, lay[i], smoothstep(tops[i - 1] - w, tops[i - 1] + w, h));
  return c;
}
vec3 look(vec4 c, vec3 l0, vec3 l1, vec3 c0, vec3 c1) { return mix(l0 + c.rgb * (l1 - l0), c0 + c.rgb * (c1 - c0), c.a); }
void main() {
  vec3 sum = un(texture(empty, uv).rgb) * ${x.empty.toFixed(5)};
  vec2 q = (uv - BOX.xy) / BOX.zw;
  if (all(greaterThan(q, vec2(0))) && all(lessThan(q, vec2(1)))) {
    vec3 d = texture(depth, q).rgb; float hf = d.r, m = d.g, hb = d.b;
    vec2 a = q * .5; float s = ${x.drink.toFixed(5)};
    vec3 l0 = un(texture(drink, a).rgb) * s, l1 = un(texture(drink, a + vec2(.5, 0)).rgb) * s, c0 = un(texture(drink, a + vec2(0, .5)).rgb) * s, c1 = un(texture(drink, a + .5).rgb) * s;
    vec2 e = min(q, 1. - q); float edge = smoothstep(0., .07, min(e.x, e.y));
    // the drink's light outside it, on the rim and the counter, comes up as the glass fills
    sum = mix(sum, look(avg, l0, l1, c0, c1), clamp(level / fill, 0., 1.) * edge * (1. - m));
    float w = max(fwidth(hf) * 1.2, .003), side = step(hf, level + .0005), top = (1. - side) * step(hb, level);
    vec4 c = at(side > .5 ? hf : level - .004, w);
    vec3 liquid = look(c, l0, l1, c0, c1);
    // where the surface meets the front of the glass it catches the light in a thin line, while it is still rising
    liquid += WHITE * .32 * exp(-pow((hf - level) / .007, 2.)) * step(level, fill - .01) * mix(c.rgb, vec3(1), .5);
    liquid *= 1. - .14 * top;
    sum = mix(sum, liquid, m * max(side, top));
  }
  // the pour: a twisting thread from above, the colour of the layer being poured, a little foam where it lands
  if (stream.y > stream.x) {
    float y = uv.y, land = stream.w;
    if (y > stream.x && y < min(stream.y, land + .004)) {
      float wob = (noise(vec2(y * 18. - time * 7., 3.)) - .5) * .004 + (noise(vec2(y * 70. - time * 26., 9.)) - .5) * .0016;
      float tw = .0042 + .0012 * noise(vec2(y * 40. - time * 20., 5.)), n = (uv.x - ${z(0)[0].toFixed(5)} - wob * smoothstep(0., .3, y)) / tw;
      float cover = smoothstep(1., .55, abs(n)) * smoothstep(stream.x, stream.x + .02, y);
      vec4 c = lay[int(stream.z)];
      float body = .45 + .55 * sqrt(max(0., 1. - n * n)), shine = exp(-pow((n + .38) / .2, 2.));
      vec3 col = mix(c.rgb * WHITE * body * 1.05, c.rgb * CLEAR * (.55 + .45 * body), c.a) + WHITE * shine * mix(.35, .7, c.a);
      if (y > ${ie[1].toFixed(5)}) col *= .9;
      sum = mix(sum, col, cover * mix(1., .8, c.a));
    }
    vec2 p = (uv - vec2(${z(0)[0].toFixed(5)}, land)) / vec2(.016, .006);
    float foam = exp(-dot(p, p)) * (.6 + .4 * noise(uv * 300. + time * 30.)) * step(land - .02, stream.y);
    sum += lay[int(stream.z)].rgb * WHITE * foam * .5 + WHITE * foam * .15;
  }
  o = vec4(agx(sum) + (hash(gl_FragCoord.xy + fract(time) * 61.) - .5) / 90., 1.);
}`,ce=`#version 300 es
in vec2 p; out vec2 uv; uniform vec4 view; void main() { uv = view.xy + vec2(p.x * .5 + .5, .5 - p.y * .5) * view.zw; gl_Position = vec4(p, 0., 1.); }`;async function j(r){if(typeof createImageBitmap=="function")try{return await createImageBitmap(await(await fetch(r)).blob(),{colorSpaceConversion:"none",premultiplyAlpha:"none"})}catch{}let c=new Image;return c.src=r,await c.decode(),c}function se(r,c){let i=r/c;if(i>=1){let h=1/i;return[0,T(.62-h/2,0,1-h),1,h]}return[.5-i/2,0,i,1]}function K(r){let c=.15;return{steps:r.list.map(h=>{let u={...h,at:c,dur:.34+1.05*h.share};return c+=u.dur+.14,u}),end:c+.9}}function le(r,c,i){let h=0,u=[0,0,0,0];r.steps.forEach((e,E)=>{let _=T((i-e.at)/e.dur);i>=e.at&&(h=e.from+e.share*(1-Math.pow(1-_,1.7)));let m=.13,v=z(Math.max(h,.01))[1];if(i>e.at-m&&i<e.at+e.dur+m){let d=T((i-e.at+m)/m)*v;u=[T((i-e.at-e.dur)/m)*v,d,E,v]}});let p=r.steps[r.steps.length-1],f=p?i-p.at-p.dur:0;return f>0&&(h=c.fill+.005*Math.exp(-f*6)*Math.sin(f*27)),{level:Math.min(h,1),stream:u}}function pe({canvas:r,root:c,drink:i,reduced:h,onLevel:u,onReady:p,onFail:f}){let e=r.getContext("webgl2",{antialias:!1,alpha:!1,powerPreference:"low-power"});if(!e)throw new Error("no webgl2");let E=e.createProgram();for(let[s,l]of[[e.VERTEX_SHADER,ce],[e.FRAGMENT_SHADER,ne]]){let t=e.createShader(s);if(e.shaderSource(t,l),e.compileShader(t),!e.getShaderParameter(t,e.COMPILE_STATUS))throw new Error(e.getShaderInfoLog(t));e.attachShader(E,t)}if(e.linkProgram(E),!e.getProgramParameter(E,e.LINK_STATUS))throw new Error(e.getProgramInfoLog(E));e.useProgram(E),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);let _=e.getAttribLocation(E,"p");e.enableVertexAttribArray(_),e.vertexAttribPointer(_,2,e.FLOAT,!1,0,0);let m=s=>e.getUniformLocation(E,s);["empty","drink","depth"].forEach((s,l)=>{e.activeTexture(e.TEXTURE0+l),e.bindTexture(e.TEXTURE_2D,e.createTexture()),e.texImage2D(e.TEXTURE_2D,0,e.RGB8,1,1,0,e.RGB,e.UNSIGNED_BYTE,new Uint8Array(3));for(let[t,o]of[[e.TEXTURE_MIN_FILTER,e.LINEAR],[e.TEXTURE_MAG_FILTER,e.LINEAR],[e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE],[e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE]])e.texParameteri(e.TEXTURE_2D,t,o);e.uniform1i(m(s),l)});let v=!0,d=0,q=0,M=h?1e3:0,A=!1,I=s=>{let l=s.list.length?s.list:[{color:[.5,.2,.05],clear:0,to:1}];e.uniform4fv(m("lay"),new Float32Array([0,1,2,3].flatMap(t=>{let o=l[Math.min(t,l.length-1)];return[...o.color,o.clear]}))),e.uniform1fv(m("tops"),new Float32Array([0,1,2,3].map(t=>(l[t]||l[l.length-1]).to))),e.uniform1i(m("count"),l.length),e.uniform4fv(m("avg"),new Float32Array(s.avg)),e.uniform1f(m("fill"),s.fill)},S=K(i);I(i);function F(){let s=r.getBoundingClientRect(),l=Math.min(devicePixelRatio||1,2),t=Math.max(1,Math.round(s.width*l)),o=Math.max(1,Math.round(s.height*l));(r.width!==t||r.height!==o)&&(r.width=t,r.height=o),e.viewport(0,0,t,o),e.uniform4fv(m("view"),new Float32Array(se(t,o)))}function b(s){let l=le(S,i,s);return e.uniform1f(m("level"),l.level),e.uniform4fv(m("stream"),new Float32Array(l.stream)),e.uniform1f(m("time"),s),e.drawArrays(e.TRIANGLES,0,3),u?.(l.level,i),s<S.end}let D=s=>{if(!v)return;let l=(s-q)/1e3;d=b(l)?requestAnimationFrame(D):0,d||(M=l)},L=new ResizeObserver(()=>{A&&(F(),d||b(M))});return L.observe(r),Promise.all([["empty","empty.webp"],["drink","drink.webp"],["depth","depth.webp"]].map(async([s,l],t)=>{let o=await j(c+l);!v||e.isContextLost()||(e.activeTexture(e.TEXTURE0+t),e.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,e.NONE),e.texImage2D(e.TEXTURE_2D,0,e.RGB8,e.RGB,e.UNSIGNED_BYTE,o))})).then(()=>{v&&(A=!0,F(),b(M),p?.())},s=>f?.(s)),r.addEventListener("webglcontextlost",s=>{s.preventDefault(),f?.(new Error("context lost"))}),{pour(){!A||!v||(cancelAnimationFrame(d),q=performance.now(),d=requestAnimationFrame(D))},fill(){!A||!v||(cancelAnimationFrame(d),d=0,M=1e3,b(M))},change(s){i=s,S=K(s),I(s),A&&!d&&b(M)},get ready(){return A},dispose(){v=!1,cancelAnimationFrame(d),L.disconnect(),e.getExtension("WEBGL_lose_context")?.loseContext()}}}async function ue({canvas:r,root:c,drink:i}){let[h,u,p]=await Promise.all(["empty.webp","drink.webp","depth.webp"].map(t=>j(c+t))),f=x.size,e=t=>{let o=new OffscreenCanvas(t.width,t.height),a=o.getContext("2d");return a.drawImage(t,0,0),a.getImageData(0,0,t.width,t.height)},E=e(h),_=e(u),m=e(p),v=m.width,d=m.height,q=Math.round(O[0]*f),M=Math.round(O[1]*f);r.width=f,r.height=f;let A=r.getContext("2d"),I=A.createImageData(f,f),S=t=>Math.pow(t/255,3),F=(t,o,a)=>t+(o-t)*a,b=i.list.length?i.list:[{color:[.5,.2,.05],clear:0,to:1}],D=t=>{let o=[...b[0].color,b[0].clear];for(let a=1;a<b.length;a++){let n=T((t-b[a-1].to+.003)/.006);o=o.map((g,y)=>F(g,y<3?b[a].color[y]:b[a].clear,n))}return o},L=[[.842479062253094,.0784335999999992,.0792237451477643],[.0423282422610123,.878468636469772,.0791661274605434],[.0423756549057051,.0784336,.879142973793104]],s=(()=>{let[t,o,a]=L,n=t[0]*(o[1]*a[2]-o[2]*a[1])-t[1]*(o[0]*a[2]-o[2]*a[0])+t[2]*(o[0]*a[1]-o[1]*a[0]);return[[(o[1]*a[2]-o[2]*a[1])/n,(t[2]*a[1]-t[1]*a[2])/n,(t[1]*o[2]-t[2]*o[1])/n],[(o[2]*a[0]-o[0]*a[2])/n,(t[0]*a[2]-t[2]*a[0])/n,(t[2]*o[0]-t[0]*o[2])/n],[(o[0]*a[1]-o[1]*a[0])/n,(t[1]*a[0]-t[0]*a[1])/n,(t[0]*o[1]-t[1]*o[0])/n]]})(),l=t=>{let o=L.map(n=>n[0]*t[0]*U+n[1]*t[1]*U+n[2]*t[2]*U).map(n=>T((Math.log2(Math.max(n,1e-10))+12.47393)/16.5));o=o.map(n=>{let g=n*n,y=g*g;return Math.pow(T(15.5*y*g-40.14*y*n+31.96*y-6.868*g*n+.4298*g+.1191*n-.00232),x.power)});let a=.2126*o[0]+.7152*o[1]+.0722*o[2];return o=o.map(n=>a+x.sat*(n-a)),s.map(n=>T(n[0]*o[0]+n[1]*o[1]+n[2]*o[2]))};for(let t=0;t<f;t++)for(let o=0;o<f;o++){let a=(t*f+o)*4,n=[0,1,2].map(P=>S(E.data[a+P])*x.empty),g=o-q,y=t-M;if(g>=0&&y>=0&&g<v&&y<d){let P=(y*v+g)*4,$=m.data[P]/255,W=m.data[P+1]/255,Z=m.data[P+2]/255,C=(R,w)=>{let G=((y+w)*_.width+g+R)*4;return[0,1,2].map(oe=>S(_.data[G+oe])*x.drink)},H=C(0,0),J=C(v,0),k=C(0,d),Q=C(v,d),V=R=>[0,1,2].map(w=>F(H[w]+R[w]*(J[w]-H[w]),k[w]+R[w]*(Q[w]-k[w]),R[3])),ee=T(Math.min(g/v,y/d,1-g/v,1-y/d)/.07),te=V(i.avg);n=n.map((R,w)=>F(R,te[w],ee*(1-W)));let X=$<=i.fill+5e-4,Y=!X&&Z<i.fill;if(X||Y){let R=V(D(X?$:i.fill-.004));n=n.map((w,G)=>F(w,R[G]*(Y?.86:1),W))}}let N=l(n);I.data[a]=N[0]*255+.5,I.data[a+1]=N[1]*255+.5,I.data[a+2]=N[2]*255+.5,I.data[a+3]=255}A.putImageData(I,0,0)}export{pe as pourShot,he as recipe,ue as stillShot};
