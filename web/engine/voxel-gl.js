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
    uniform vec3 beacon; uniform sampler2D blocks; uniform float showGuides;
    float occupied(vec3 p){
      ivec3 c=ivec3(floor(p+.5));
      if(any(lessThan(c,ivec3(0))) || any(greaterThan(c,ivec3(8)))) return 0.;
      return texelFetch(blocks,ivec2(c.x+c.z*9,c.y),0).r;
    }
    void main(){
      vec3 sun=normalize(vec3(-.45,.90,.32)), toLight=beacon-pos;
      float shade=1., ao=1.;
      if(showGuides>.5 && pos.y<-.45 && n.y>.9){
        // Soft projected shadows from occupied cells. A wider kernel softens distant samples.
        for(int i=1;i<=16;i++){
          float t=float(i)*.56; vec3 q=pos+vec3(0.,t,0.); float r=.09+.036*t;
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
  const guides=loc(scene,'showGuides');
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
  const instances=new Float32Array(12288*10),buffer=gl.createBuffer();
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
  // Sculpt in local coordinates: width, height and distance toward the nose.
  // A signed permutation rotates each part through the six cardinal headings.
  const jade=[.12,.46,.32], deep=[.045,.19,.17], gold=[.9,.56,.17],
        ivory=[.94,.82,.55], iris=[1,.71,.13], ink=[.035,.055,.046], coral=[.96,.24,.33];
  const skull=[
    [0,.01,-.12,.88,.47,.60,jade],[0,.22,-.12,.66,.12,.47,jade],
    [0,-.19,.13,.69,.15,.74,ivory],[0,-.085,.28,.67,.055,.52,ink],
    [0,.025,.27,.68,.20,.52,jade],[0,.12,.42,.49,.065,.19,jade],
    [0,.295,-.14,.18,.04,.30,gold]
  ];
  for(const side of [-1,1]){
    skull.push([side*.33,.14,.03,.21,.21,.27,deep],
      [side*.396,.15,.10,.135,.135,.18,iris],[side*.456,.15,.11,.03,.112,.042,ink],
      [side*.35,.238,.015,.23,.06,.28,jade],[side*.20,.158,.43,.074,.024,.075,ink],
      [side*.28,-.114,.41,.065,.115,.065,ivory],
      [side*.396,-.005,-.16,.10,.07,.34,gold]);
  }
  function headPart(x,y,z,dx,dy,dz,a,b,f,w,h,d,color){
    const rx=dz||dy,rz=-dx,ux=dy*rz,uy=dz*rx-dx*rz,uz=-dy*rx;
    box(x+rx*a+ux*b+dx*f,y+uy*b+dy*f,z+rz*a+uz*b+dz*f,
      Math.abs(rx)*w+Math.abs(ux)*h+Math.abs(dx)*d,
      Math.abs(uy)*h+Math.abs(dy)*d,
      Math.abs(rz)*w+Math.abs(uz)*h+Math.abs(dz)*d,color[0],color[1],color[2]);
  }
  function serpentHead(x,y,z,dir,time){
    const dx=dir[0],dy=dir[1],dz=dir[2];
    for(let i=0;i<skull.length;i++){
      const part=skull[i];
      headPart(x,y,z,dx,dy,dz,part[0],part[1],part[2],part[3],part[4],part[5],part[6]);
    }
    const length=.19+.15*Math.cos(time*5);
    headPart(x,y,z,dx,dy,dz,0,-.09,.50+length/2,.047,.035,length,coral);
    for(let side=-1;side<=1;side+=2)
      headPart(x,y,z,dx,dy,dz,side*.032,-.09,.52+length,.036,.029,.085,coral);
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
    const showGuides=!(s.effect?.kind==='blind'&&s.t<s.effect.until);
    count=fixed;occupancy.fill(0);
    let headX=0,headY=0,headZ=0;
    const body=cfg.preview?preview:s.body,clock=Math.min(1,s.clock),t=clock*clock*(3-2*clock);
    for(let i=0;i<body.length;i++){
      const p=body[i],old=cfg.preview||!s.started||s.over?p:s.prev[i]||p;
      const x=old[0]+(p[0]-old[0])*t,y=old[1]+(p[1]-old[1])*t,z=old[2]+(p[2]-old[2])*t;
      occupancy[p[0]+9*p[2]+81*p[1]]=255;
      const footprint=i===0?.82:.76-.42*Math.pow(i/body.length,2);
      // Orthogonal footprints follow the same interpolated positions as the model.
      if(showGuides)box(x,-.495,z,footprint,.012,footprint,.018,.039,.043);
      if(i===0){
        headX=x;headY=y;headZ=z;
        serpentHead(x,y,z,s.dir,s.t);
      }
      else {
        const size=.76-.42*Math.pow(i/body.length,2);
        const front=body[i-1],before=cfg.preview||!s.started||s.over?front:s.prev[i-1]||front;
        const ax=before[0]+(front[0]-before[0])*t,ay=before[1]+(front[1]-before[1])*t,az=before[2]+(front[2]-before[2])*t;
        if(showGuides)box((ax+x)/2,-.495,(az+z)/2,Math.max(size*.68,Math.abs(ax-x)*.82),.012,Math.max(size*.68,Math.abs(az-z)*.82),.018,.039,.043);
        // Overlapping neck joints keep the silhouette continuous through corners.
        box((ax+x)/2,(ay+y)/2,(az+z)/2,Math.max(size*.68,Math.abs(ax-x)*.82),Math.max(size*.58,Math.abs(ay-y)*.82),Math.max(size*.68,Math.abs(az-z)*.82),.095,.32,.23);
        box(x,y,z,size,size*.75,size,.15,.49,.32);
        box(x,y-size*.31,z,size*.84,size*.21,size*.86,.84,.73,.43);
        box(x,y+size*.34,z,size*.72,size*.16,size*.72,.10,.36,.25);
        const side=i%2?1:-1;
        box(x+side*size*.21,y+size*.418,z,size*.37,size*.065,size*.39,.055,.20,.15);
        box(x+side*size*.21,y+size*.456,z,size*.16,size*.025,size*.17,.91,.62,.24);
      }
    }
    const orb=s.orb,ox=orb[0],oy=orb[1]+.035*Math.sin(4*s.t),oz=orb[2];
    // Amber fruit with lobes, a stem, and a two-step leaf.
    box(ox,oy,oz,.44,.29,.39,.97,.49,.075,.32);
    box(ox,oy-.15,oz,.31,.10,.30,.81,.33,.045,.22);
    box(ox-.102,oy+.15,oz,.18,.10,.29,1,.65,.16,.35);
    box(ox+.102,oy+.15,oz,.18,.10,.29,1,.58,.11,.32);
    box(ox,oy+.245,oz,.048,.18,.05,.38,.21,.08);
    box(ox+.083,oy+.28,oz,.155,.045,.088,.28,.69,.27);
    box(ox+.162,oy+.313,oz,.085,.035,.063,.49,.80,.32);
    if(showGuides){
    box(orb[0],-.49,orb[2],.36,.025,.36,.83,.49,.09,.4);
    // Wall projections preserve the original depth and altitude cues.
    box(8.5,orb[1],orb[2],.021,.21,.21,.85,.48,.09,.3);
    box(orb[0],orb[1],8.5,.21,.21,.021,.85,.48,.09,.3);
    // Cyan hollow reticles identify the head on the two rear walls and floor.
    // The walls at negative coordinates stay behind the snake for this camera.
    const wall=-.49, half=.29, thickness=.035;
    for(let sign=-1;sign<=1;sign+=2){
      box(wall,headY+sign*half,headZ,.014,thickness,.61,.19,.76,.82,.35);
      box(wall,headY,headZ+sign*half,.014,.61,thickness,.19,.76,.82,.35);
      box(headX+sign*half,headY,wall,thickness,.61,.014,.19,.76,.82,.35);
      box(headX,headY+sign*half,wall,.61,thickness,.014,.19,.76,.82,.35);
      box(headX+sign*half,-.48,headZ,thickness,.012,.61,.19,.76,.82,.28);
      box(headX,-.48,headZ+sign*half,.61,.012,thickness,.19,.76,.82,.28);
    }
    box(wall,headY,headZ,.018,.095,.095,.48,.93,.91,.35);
    box(headX,headY,wall,.095,.095,.018,.48,.93,.91,.35);
    // Dotted perpendicular guides make the correspondence with the head explicit.
    for(let at=wall+.18;at<headX-.40;at+=.42)
      box(at,headY,headZ,.085,.018,.018,.12,.37,.39,.12);
    for(let at=wall+.18;at<headZ-.40;at+=.42)
      box(headX,headY,at,.018,.018,.085,.12,.37,.39,.12);
    }
    if(s.special){
      const p=s.special.p,x=p[0],y=p[1],z=p[2];
      if(s.special.kind==='blessing'){
        for(let tier=-2;tier<=2;tier++){
          const width=.44-.14*Math.abs(tier);
          box(x,y+tier*.103,z,width,.105,width,.095,.78,.88,.52);
        }
        for(let side=-1;side<=1;side+=2){
          box(x+side*.26,y,z,.12,.19,.12,.43,.92,.90,.35);
          box(x+side*.35,y+.10,z,.075,.16,.085,.67,.98,.94,.4);
        }
      }else{
        box(x,y,z,.40,.39,.36,.44,.065,.13);
        for(let side=-1;side<=1;side+=2){
          box(x+side*.20,y+.18,z,.13,.26,.15,.87,.17,.24,.28);
          box(x+side*.26,y+.31,z,.065,.15,.08,1,.44,.30,.25);
        }
        box(x,y-.23,z,.16,.19,.18,.73,.10,.18);
        box(x,y+.025,z+.19,.24,.07,.035,1,.35,.22,.8);
      }
    }
    for(let i=0;i<s.obstacles.length;i++){
      const o=s.obstacles[i],p=o.p,live=s.t>=o.activeAt;
      const size=live?.74:.35+.09*Math.sin(s.t*8);
      box(p[0],p[1],p[2],size,size,size,.22,.16,.23);
      for(let side=-1;side<=1;side+=2){
        box(p[0],p[1]+side*size*.42,p[2],size*1.10,size*.14,size*1.10,.48,.31,.19);
        box(p[0]+side*size*.48,p[1],p[2],.05,size*.31,size*.27,.96,.31,.13,.5);
      }
      box(p[0],p[1],p[2]+size*.5,size*.45,.08,.04,.98,.35,.12,.58);
      if(live)occupancy[p[0]+9*p[2]+81*p[1]]=255;
    }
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
    gl.uniform1f(guides,showGuides?1:0);
    gl.uniform3f(right,cy,0,-sy);gl.uniform3f(up,-sp*sy,cp,-sp*cy);gl.uniform3f(eye,cp*sy,sp,cp*cy);
    gl.uniform4f(lens,f/w,f/h,24.8/(1+(cfg.zoom-1)*.55),cfg.preview?.34:0);gl.uniform3f(beacon,orb[0],orb[1],orb[2]);
    gl.drawArraysInstanced(gl.TRIANGLES,0,36,count);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.useProgram(post);gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target);gl.uniform2f(texel,1/w,1/h);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return {draw,burst,reset(){particles.fill(0)}};
}
