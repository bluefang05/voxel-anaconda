// WebGL 2 renderer. All instance and particle storage is allocated at startup.
function createVoxelRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false});
  if (!gl) throw new Error('WebGL 2 unavailable');
  function program(vertex, fragment) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n'+source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    return p;
  }
  const scene=program(`
    layout(location=0) in vec3 vertex; layout(location=1) in vec3 normal;
    layout(location=2) in vec3 origin; layout(location=3) in vec3 size;
    layout(location=4) in vec4 pigment;
    uniform vec3 rightAxis,upAxis,eyeAxis;
    uniform vec4 lens;
    out vec3 pos,n,local; flat out vec4 color;
    void main(){
      pos=origin+vertex*size; local=vertex; n=normal; color=pigment;
      vec3 delta=pos-vec3(4); float depth=lens.z-dot(delta,eyeAxis);
      gl_Position=vec4(dot(delta,rightAxis)*lens.x+lens.w*depth,
        dot(delta,upAxis)*lens.y,1.01*depth-.5,depth);
    }`,`
    in vec3 pos,n,local; flat in vec4 color; out vec4 pixel;
    uniform vec3 beacon; uniform sampler2D blocks;
    float occupied(vec3 p){
      ivec3 c=ivec3(floor(p+.5));
      if(any(lessThan(c,ivec3(0))) || any(greaterThan(c,ivec3(8)))) return 0.;
      return texelFetch(blocks,ivec2(c.x+c.z*9,c.y),0).r;
    }
    void main(){
      vec3 sun=normalize(vec3(-.45,.90,.32)), toLight=beacon-pos;
      float shade=1., ao=1.;
      if(pos.y<-.45 && n.y>.9){
        // Soft projected shadows from occupied cells. A wider kernel softens distant samples.
        for(int i=1;i<=16;i++){
          float t=float(i)*.56; vec3 q=pos+sun*t; float r=.09+.036*t;
          float cover=occupied(q)+occupied(q+vec3(r,0,r))+occupied(q+vec3(-r,0,r))+occupied(q+vec3(0,0,-r));
          shade=min(shade,1.-cover*.15);
        }
        vec3 q=pos+vec3(0,.52,0);
        ao-=.095*(occupied(q+vec3(.44,0,0))+occupied(q-vec3(.44,0,0))+occupied(q+vec3(0,0,.44))+occupied(q-vec3(0,0,.44)));
      }
      vec3 a=abs(local); float edge=max(min(a.x,a.y),min(max(a.x,a.y),a.z));
      float rim=smoothstep(.46,.499,edge);
      vec3 lit=color.rgb*(.40+.69*max(dot(n,sun),0.)*shade)*ao;
      lit+=vec3(1.,.44,.09)*max(0.,dot(n,normalize(toLight+.0001)))*1.4/(1.+dot(toLight,toLight))*color.rgb;
      pixel=vec4(lit+rim*color.rgb*.14+color.rgb*color.a,1);
    }`);
  const post=program(`out vec2 uv; void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0,1);}`,`
    in vec2 uv; uniform sampler2D image; uniform vec2 texel;out vec4 pixel;
    void main(){vec3 c=texture(image,uv).rgb,glow=vec3(0);
      for(int i=0;i<8;i++){float a=float(i)*.785398;vec2 d=vec2(cos(a),sin(a))*texel;
        glow+=max(texture(image,uv+d*3.).rgb-.69,0.)+max(texture(image,uv+d*8.).rgb-.69,0.)*.55;}
      c+=glow*.10; c*=vec3(1.04,1.01,.96)*(1.-.23*dot(uv-.5,uv-.5));
      pixel=vec4(pow(c,vec3(.91)),1);}
    `);
  const loc=(p,k)=>gl.getUniformLocation(p,k);
  const right=loc(scene,'rightAxis'),up=loc(scene,'upAxis'),eye=loc(scene,'eyeAxis'),lens=loc(scene,'lens'),beacon=loc(scene,'beacon'),texel=loc(post,'texel');
  const vao=gl.createVertexArray(); gl.bindVertexArray(vao);
  const vertices=[];
  for(let axis=0;axis<3;axis++) for(const sign of [-1,1]) for(const k of [0,1,2,0,2,3]){
    const v=[0,0,0],n=[0,0,0]; n[axis]=sign;v[axis]=sign*.5;
    v[(axis+1)%3]=(k===1||k===2)?.5:-.5;v[(axis+2)%3]=k>=2?.5:-.5;
    vertices.push(...v,...n);
  }
  function attribute(index,count,stride,offset,divisor){
    gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,count,gl.FLOAT,false,stride,offset);gl.vertexAttribDivisor(index,divisor);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  attribute(0,3,24,0,0);attribute(1,3,24,12,0);
  const instances=new Float32Array(4096*10),buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,instances.byteLength,gl.DYNAMIC_DRAW);
  attribute(2,3,40,0,1);attribute(3,3,40,12,1);attribute(4,4,40,24,1);
  let count=0;
  function box(x,y,z,w,h,d,r,g,b,e=0){
    let i=count++*10;instances[i++]=x;instances[i++]=y;instances[i++]=z;
    instances[i++]=w;instances[i++]=h;instances[i++]=d;
    instances[i++]=r;instances[i++]=g;instances[i++]=b;instances[i]=e;
  }
  for(let x=0;x<9;x++)for(let z=0;z<9;z++)box(x,-.63,z,.985,.23,.985,.08,.19+((x+z)%2)*.025,.19);
  for(let i=0;i<4;i++){
    const a=i&1?8.5:-.5,b=i&2?8.5:-.5;
    box(a,4,b,.027,9,.027,.13,.45,.41,.2);
    box(4,a,b,9,.027,.027,.13,.45,.41,.2);
    box(a,b,4,.027,.027,9,.13,.45,.41,.2);
    box(a,-.63,b,.27,.36,.27,.65,.39,.15);
  }
  const fixed=count;
  function texture(filter){
    const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,filter);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    return t;
  }
  const target=texture(gl.LINEAR),fbo=gl.createFramebuffer(),depth=gl.createRenderbuffer();
  const occupancy=new Uint8Array(729),blocks=texture(gl.NEAREST);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,81,9,0,gl.RED,gl.UNSIGNED_BYTE,occupancy);
  gl.useProgram(scene);gl.uniform1i(loc(scene,'blocks'),1);
  const preview=[[5,4,5],[5,4,4],[5,4,3],[4,4,3],[3,4,3],[3,3,3],[3,2,3],[3,2,4],[3,2,5],[4,2,5],[5,2,5],[6,2,5]];
  const particles=new Float32Array(96*7);let cursor=0,width=0,height=0;
  function burst(p,impact){
    for(let k=0;k<(impact?34:16);k++){
      let i=(cursor++%96)*7;for(let a=0;a<3;a++)particles[i+a]=p[a];
      for(let a=3;a<6;a++)particles[i+a]=(Math.random()-.5)*(impact?7:4);
      particles[i+6]=impact?-.65:.48;
    }
  }
  function draw(s,cfg,dt){
    const w=canvas.width,h=canvas.height;if(!w||!h)return;
    gl.activeTexture(gl.TEXTURE0);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    if(w!==width||h!==height){
      width=w;height=h;gl.bindTexture(gl.TEXTURE_2D,target);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    }
    gl.bindTexture(gl.TEXTURE_2D,null);
    count=fixed;occupancy.fill(0);
    const body=cfg.preview?preview:s.body,clock=Math.min(1,s.clock),t=clock*clock*(3-2*clock);
    for(let i=0;i<body.length;i++){
      const p=body[i],old=cfg.preview||!s.started||s.over?p:s.prev[i]||p;
      const x=old[0]+(p[0]-old[0])*t,y=old[1]+(p[1]-old[1])*t,z=old[2]+(p[2]-old[2])*t;
      occupancy[p[0]+9*p[2]+81*p[1]]=255;
      const size=i===0?.80:.73-.21*i/body.length;
      box(x,y,z,size,size*.82,size,.85,i%3===0?.39:.55,.13);
      box(x,y-size*.31,z,size*.89,.17,size*.90,.92,.74,.42);
      if(i===0){
        const dx=s.dir[0],dy=s.dir[1],dz=s.dir[2],sx=dz||dy,sz=-dx;
        box(x+dx*.35,y+dy*.35,z+dz*.35,.47,.38,.47,.75,.36,.08);
        for(let side=-1;side<=1;side+=2)box(x+dx*.29+sx*.35*side,y+.13+dy*.29,z+dz*.29+sz*.35*side,.13,.13,.13,.91,.95,.52,.6);
      }
    }
    const orb=s.orb,pulse=.34+.04*Math.sin(5*s.t);
    box(orb[0],orb[1],orb[2],pulse,pulse,pulse,.99,.64,.14,1.1);
    box(orb[0],-.49,orb[2],.36,.025,.36,.83,.49,.09,.4);
    // Wall projections preserve the original depth and altitude cues.
    box(8.5,orb[1],orb[2],.021,.21,.21,.85,.48,.09,.3);
    box(orb[0],orb[1],8.5,.21,.21,.021,.85,.48,.09,.3);
    const head=body[0];
    box(8.5,head[1],head[2],.021,.24,.24,.19,.51,.55);
    box(head[0],head[1],8.5,.24,.24,.021,.19,.51,.55);
    box(head[0],-.49,head[2],.45,.018,.45,.22,.65,.61);
    if(s.special){const p=s.special.p,b=s.special.kind==='blessing';box(p[0],p[1],p[2],.49,.49,.49,b?.04:.86,b?.69:.07,b?.89:.14,.65);
      box(p[0],p[1]+.32,p[2],b?.32:.09,.09,.09,1,1,1,.7);if(b)box(p[0],p[1]+.32,p[2],.09,.09,.32,1,1,1,.7);}
    for(let i=0;i<s.obstacles.length;i++){const o=s.obstacles[i],p=o.p,live=s.t>=o.activeAt;
      const size=live?.83:.42+.14*Math.sin(s.t*8);box(p[0],p[1],p[2],size,size,size,live?.23:.85,.14,.20,live?0:.45);
      if(live)occupancy[p[0]+9*p[2]+81*p[1]]=255;}
    for(let i=0;i<particles.length;i+=7){
      const life=particles[i+6];if(!life)continue;
      const sign=Math.sign(life),left=Math.max(0,Math.abs(life)-dt);particles[i+6]=left*sign;
      particles[i+4]-=dt*5;for(let j=0;j<3;j++)particles[i+j]+=particles[i+j+3]*dt;
      const r=.16*left;box(particles[i],particles[i+1],particles[i+2],r,r,r,1,sign>0?.69:.21,.06,.65);
    }
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,blocks);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,81,9,gl.RED,gl.UNSIGNED_BYTE,occupancy);
    gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.clearColor(.032,.077,.095,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(scene);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,instances,0,count*10);
    const sy=Math.sin(s.yaw),cy=Math.cos(s.yaw),sp=Math.sin(s.pitch),cp=Math.cos(s.pitch),f=1.64*Math.min(w,h);
    gl.uniform3f(right,cy,0,-sy);gl.uniform3f(up,-sp*sy,cp,-sp*cy);gl.uniform3f(eye,cp*sy,sp,cp*cy);
    gl.uniform4f(lens,f/w,f/h,24.8/(1+(cfg.zoom-1)*.55),cfg.preview?.34:0);gl.uniform3f(beacon,orb[0],orb[1],orb[2]);
    gl.drawArraysInstanced(gl.TRIANGLES,0,36,count);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.useProgram(post);gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target);gl.uniform2f(texel,1/w,1/h);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {draw,burst,reset(){particles.fill(0)}};
}
