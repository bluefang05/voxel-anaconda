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
    uniform vec3 rightAxis,upAxis,eyeAxis,center;
    uniform vec4 lens;
    out vec3 pos,n,local; flat out vec4 color;
    void main(){
      pos=origin+vertex*size; local=vertex; n=normal; color=pigment;
      vec3 delta=pos-center; float depth=lens.z-dot(delta,eyeAxis);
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
    in vec2 uv; uniform sampler2D image; uniform vec2 texel; uniform float bloom; uniform vec3 skyTop,skyBot,skyGlow; out vec4 pixel;
    void main(){
      vec4 samp=texture(image,uv);
      vec2 centered=uv-vec2(.5,.52);
      float radial=exp(-2.6*dot(centered,centered));
      vec3 sky=mix(skyBot,skyTop,smoothstep(0.,1.,uv.y))+skyGlow*radial*.42;
      vec3 c=mix(sky,samp.rgb,samp.a),glow=vec3(0);
      if(bloom>.5)for(int i=0;i<8;i++){float a=float(i)*.785398;vec2 d=vec2(cos(a),sin(a))*texel;
        glow+=max(texture(image,uv+d*3.).rgb-.68,0.)+max(texture(image,uv+d*8.).rgb-.68,0.)*.55;}
      c+=glow*.105; c*=vec3(1.04,1.01,.96)*(1.-.22*dot(uv-.5,uv-.5));
      pixel=vec4(pow(max(c,0.),vec3(.91)),1);}
    `);
  const loc=(p,k)=>gl.getUniformLocation(p,k);
  const bloom=loc(post,'bloom'),skyTopLoc=loc(post,'skyTop'),skyBotLoc=loc(post,'skyBot'),skyGlowLoc=loc(post,'skyGlow');
  const guides=loc(scene,'showGuides');
  const right=loc(scene,'rightAxis'),up=loc(scene,'upAxis'),eye=loc(scene,'eyeAxis'),centerLoc=loc(scene,'center'),lens=loc(scene,'lens'),beacon=loc(scene,'beacon'),texel=loc(post,'texel');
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
  // Sculpted sanctuary plinth beneath the tile deck for grounded architectural presence.
  box(4,-.83,4,9.36,.17,9.36,.045,.105,.115);
  box(4,-.96,4,9.68,.10,9.68,.032,.072,.082);
  box(4,-.745,-0.58,9.24,.035,.045,.58,.42,.19,.16);
  box(-0.58,-.745,4,.045,.035,9.24,.58,.42,.19,.16);
  for(let i=0;i<4;i++){
    const a=i&1?8.5:-.5,b=i&2?8.5:-.5;
    box(a,4,b,.027,9,.027,.13,.45,.41,.2);
    box(4,a,b,9,.027,.027,.13,.45,.41,.2);
    box(a,b,4,.027,.027,9,.13,.45,.41,.2);
    box(a,-.68,b,.30,.46,.30,.65,.39,.15,.08);
  }
  const fixed=count;
  const tileColors=[[.08,.19,.19],[.17,.13,.23],[.14,.19,.10],[.21,.11,.14],[.22,.15,.08],[.09,.14,.24]];
  const biomeSkies=[
    [[.048,.115,.135],[.014,.032,.045],[.10,.34,.29]],
    [[.085,.068,.145],[.020,.016,.042],[.30,.16,.46]],
    [[.062,.110,.068],[.016,.030,.022],[.18,.34,.14]],
    [[.115,.065,.075],[.028,.015,.022],[.40,.19,.14]],
    [[.125,.082,.045],[.030,.018,.012],[.46,.26,.09]],
    [[.048,.075,.155],[.012,.018,.048],[.18,.26,.54]]
  ];
  let lastBiome=-1;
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
  const obstacleFootprints=new Uint8Array(81);
  const particles=new Float32Array(128*10);let cursor=0,width=0,height=0;
  const BURST_PALETTES={
    orb:[1,.72,.14],
    death:[1,.21,.12],
    blessing:[.28,.92,1],
    portal:[.28,1,.64],
    molt:[1,.86,.48]
  };
  function burst(p,kindOrImpact){
    const kind=kindOrImpact===true?'death':kindOrImpact===false||!kindOrImpact?'orb':String(kindOrImpact);
    const col=BURST_PALETTES[kind]||BURST_PALETTES.orb;
    const isImpact=kind==='death';
    const total=isImpact?36:kind==='portal'||kind==='molt'?26:18;
    const spread=isImpact?7.2:kind==='portal'||kind==='molt'?5.4:4.2;
    for(let k=0;k<total;k++){
      let i=(cursor++%128)*10;for(let a=0;a<3;a++)particles[i+a]=p[a];
      for(let a=3;a<6;a++)particles[i+a]=(Math.random()-.5)*spread;
      particles[i+6]=isImpact?.68:.52;
      particles[i+7]=col[0];particles[i+8]=col[1];particles[i+9]=col[2];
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
    const s=1.14,rx=dz||dy,rz=-dx,ux=dy*rz,uy=dz*rx-dx*rz,uz=-dy*rx;
    a*=s;b*=s;f*=s;w*=s;h*=s;d*=s;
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
  function draw(s,cfg,dt,cameraDistance=22,lookTarget=[4,4,4]){
    const w=canvas.width,h=canvas.height;if(!w||!h)return;
    gl.activeTexture(gl.TEXTURE0);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    if(w!==width||h!==height){
      width=w;height=h;gl.bindTexture(gl.TEXTURE_2D,target);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0);
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    }
    gl.bindTexture(gl.TEXTURE_2D,null);
    const animTime=s.visualTime||s.t||0;
    const showGuides=!(s.effect?.kind==='blind'&&s.t<s.effect.until);
    const swayYaw=(cfg.preview&&!cfg.snapVisuals)?.068*Math.sin(animTime*.42):0;
    const swayPitch=(cfg.preview&&!cfg.snapVisuals)?.024*Math.cos(animTime*.31):0;
    const shakeAmt=(!cfg.preview&&cfg.shake!==false&&!cfg.snapVisuals&&(s.shake||0)>.001)?s.shake:0;
    const sy=Math.sin(s.yaw+swayYaw+shakeAmt*Math.sin(animTime*53)*.032),
          cy=Math.cos(s.yaw+swayYaw+shakeAmt*Math.sin(animTime*53)*.032),
          sp=Math.sin(s.pitch+swayPitch+shakeAmt*Math.cos(animTime*61)*.028),
          cp=Math.cos(s.pitch+swayPitch+shakeAmt*Math.cos(animTime*61)*.028);
    count=fixed;occupancy.fill(0);obstacleFootprints.fill(0);
    const biome=s.biome||0;
    if(biome!==lastBiome){
      const color=tileColors[biome%tileColors.length];
      for(let i=0;i<81;i++){
        const offset=i*10+6;instances[offset]=color[0];instances[offset+1]=color[1]+(i%2)*.025;instances[offset+2]=color[2];
      }
      lastBiome=biome;
    }
    for(let i=0;i<6;i++){
      const at=i*1.5+.2;
      if(biome===1){box(at,-.28,-.78,.19,.6,.19,.48,.25,.66,.22);box(at+.15,-.4,-.74,.13,.36,.13,.31,.51,.67,.18);}
      if(biome===2){box(-.78,-.28,at,.18,.68,.20,.26,.46,.22);box(-.78,.12,at,.28,.16,.28,.45,.74,.32,.20);}
      if(biome===3){box(at,-.34,-.78,.22,.46,.22,.56,.26,.22,.14);box(at,-.05,-.76,.14,.18,.14,.92,.54,.30,.36);}
      if(biome===4){box(-.78,-.2,at,.24,.8,.27,.53,.33,.14);box(-.78,.24,at,.34,.1,.36,.97,.68,.34,.45);}
      if(biome===5){box(at,-.18,-.82,.16,.88,.16,.24,.30,.64,.16);box(at,.34,-.82,.24,.10,.24,.66,.78,1,.42);}
    }
    if(!cfg.economy){
      // Subtle ambient sanctuary spores drifting gently around the cube perimeter.
      const glowCol=(biomeSkies[biome%biomeSkies.length]||biomeSkies[0])[2];
      for(let m=0;m<18;m++){
        const ang=m*2.39996+animTime*.08;
        const rad=6.1+(m%3)*1.15;
        const mx=4+Math.cos(ang)*rad, mz=4+Math.sin(ang)*rad;
        const my=((m*.63+animTime*.22)%9.2)-.4;
        const pulse=.35+.35*Math.sin(animTime*1.7+m*1.3);
        const ms=.042+(m%2)*.018;
        box(mx,my,mz,ms,ms,ms,glowCol[0]*1.5+.25,glowCol[1]*1.5+.25,glowCol[2]*1.5+.2,pulse);
      }
    }
    let headX=0,headY=0,headZ=0;
    const body=cfg.preview?preview:s.body,clock=cfg.motion==='snap'?1:Math.min(1,s.clock),t=clock*clock*(3-2*clock);
    for(let i=0;i<(s.extracted?0:body.length);i++){
      const p=body[i],old=cfg.preview||!s.started||s.over?p:s.prev[i]||p;
      const x=old[0]+(p[0]-old[0])*t,y=old[1]+(p[1]-old[1])*t,z=old[2]+(p[2]-old[2])*t;
      occupancy[p[0]+9*p[2]+81*p[1]]=255;
      const footprint=i===0?.88:.86-.28*Math.pow(i/body.length,2);
      // Orthogonal footprints follow the same interpolated positions as the model.
      if(showGuides)box(x,-.495,z,footprint,.012,footprint,.018,.039,.043);
      if(i===0){
        headX=x;headY=y;headZ=z;
        serpentHead(x,y,z,s.dir,animTime);
      }
      else {
        if(cfg.guidesVolume&&showGuides){
          box(x,y-.39,z,.88,.025,.03,.28,.55,.39);box(x,y-.39,z,.03,.025,.88,.28,.55,.39);
        }
        const hx=x-headX,hy=y-headY,hz=z-headZ;
        const lateral=hx*cy-hz*sy,vertical=-sp*sy*hx+cp*hy-sp*cy*hz;
        const occludes=i>1&&showGuides&&lateral*lateral+vertical*vertical<.48&&hx*cp*sy+hy*sp+hz*cp*cy>.65;
        const size=(.86-.28*Math.pow(i/body.length,2))*(occludes?.42:1);
        const front=body[i-1],before=cfg.preview||!s.started||s.over?front:s.prev[i-1]||front;
        const ax=before[0]+(front[0]-before[0])*t,ay=before[1]+(front[1]-before[1])*t,az=before[2]+(front[2]-before[2])*t;
        if(showGuides)box((ax+x)/2,-.495,(az+z)/2,Math.max(size*.68,Math.abs(ax-x)*.82),.012,Math.max(size*.68,Math.abs(az-z)*.82),.018,.039,.043);
        // Overlapping neck joints keep the silhouette continuous through corners.
        box((ax+x)/2,(ay+y)/2,(az+z)/2,Math.max(size*.68,Math.abs(ax-x)*.82),Math.max(size*.58,Math.abs(ay-y)*.82),Math.max(size*.68,Math.abs(az-z)*.82),jade[0]*.78,jade[1]*.70,jade[2]*.72);
        box(x,y,z,size,size*.75,size,jade[0],jade[1],jade[2]);
        box(x,y-size*.31,z,size*.84,size*.21,size*.86,ivory[0]*.90,ivory[1]*.89,ivory[2]*.78);
        box(x,y+size*.34,z,size*.72,size*.16,size*.72,jade[0]*.83,jade[1]*.78,jade[2]*.78);
        const side=i%2?1:-1;
        const comboGlow=(!cfg.preview&&s.combo>=2)?.18+.28*(.5+.5*Math.sin(animTime*9-i*.65)):0;
        box(x+side*size*.21,y+size*.418,z,size*.37,size*.065,size*.39,deep[0],deep[1],deep[2]);
        box(x+side*size*.21,y+size*.456,z,size*.16,size*.025,size*.17,gold[0],gold[1],gold[2],comboGlow);
      }
    }
    const orb=s.orb,ox=orb[0],oy=orb[1]+.042*Math.sin(3.6*animTime),oz=orb[2];
    // Amber fruit with lobes, a stem, and a two-step leaf.
    for(const [a,b] of s.edges||[]){
      box((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,
        Math.max(.024,b[0]-a[0]),Math.max(.024,b[1]-a[1]),Math.max(.024,b[2]-a[2]),.52,.37,.72,.24);
    }
    for(let i=0;i<(s.plates||[]).length;i++){
      const p=s.plates[i],active=s.plateStates[i];
      box(p[0],p[1]-.3,p[2],.88,.13,.88,active?.20:.62,active?.94:.26,active?.56:1,active?.75:.38);
      // Four raised corners communicate a switch independently of its color.
      for(const sign of [-1,1]){
        box(p[0]+sign*.36,p[1]-.19,p[2],.09,active?.06:.19,.72,.78,.86,.78,.25);
      }
      if(showGuides){
        box(p[0],-.48,p[2],.48,.016,.48,active?.20:.58,active?.88:.28,active?.54:.92,.28);
      }
    }
    if(s.portal&&showGuides&&s.plates?.length&&!s.exitOpen){
      const routePts=[...(s.approach?.length?s.approach:s.plates.slice().reverse()),s.orb];
      for(let k=0;k<routePts.length-1;k++){
        const a=routePts[k],b=routePts[k+1],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        const steps=Math.max(2,Math.ceil(Math.hypot(dx,dy,dz)*3));
        for(let j=1;j<steps;j++){
          const f=j/steps;
          box(a[0]+dx*f,a[1]+dy*f-.36,a[2]+dz*f,.11,.035,.11,.74,.48,1,.55);
        }
      }
    }
    for(const p of s.membranes||[]){
      box(p[0],p[1],p[2],.88,.88,.14,1,.26,.16,.52);
      box(p[0],p[1],p[2],.14,.88,.88,1,.26,.16,.52);
    }
    if(s.portal){
      // Locked portals glow violet like inactive plates; open portals shine emerald green.
      const time=s.visualTime||0,ready=s.exitOpen,pulse=1+.065*Math.sin(time*2.4);
      const lift=.06*Math.sin(time*1.8),y=orb[1]+lift;
      for(let tier=-2;tier<=2;tier++){
        const width=(Math.abs(tier)===2?.28:Math.abs(tier)===1?.50:.58)*pulse;
        box(ox,y+tier*.112,oz,width,.12*pulse,width,ready?.16:.56,ready?.86:.26,ready?.56:.94,ready?.46:.34);
      }
      box(ox,y,oz,.30,.36,.30,ready?.86:.82,ready?1:.66,ready?.74:1,.85);
      for(let i=0;i<6;i++){
        const angle=time*.9+i*Math.PI/3;
        const vertical=.20*Math.sin(angle*2+time*.35);
        box(ox+Math.cos(angle)*.66,y+vertical,oz+Math.sin(angle)*.66,.09,.09,.09,ready?.62:.76,ready?1:.48,ready?.68:1,.65);
      }
      if(showGuides){
        // Keep the footprint fixed beneath the actual destination cell.
        box(ox,-.485,oz,.66,.018,.66,.025,.065,.045);
        for(let i=0;i<12;i++){
          const angle=i*Math.PI/6,r=.46+.025*Math.sin(time*2.4);
          box(ox+Math.cos(angle)*r,-.47,oz+Math.sin(angle)*r,.085,.016,.085,ready?.19:.58,ready?.82:.28,ready?.50:.92,.36);
        }
      }
    }else if(!s.waitingOrb){
    const fs=1.26;
    box(ox,oy,oz,.60*fs,.42*fs,.55*fs,1,.64,.10,.85);
    box(ox,oy-.06*fs,oz,.64*fs,.20*fs,.38*fs,1,.76,.23,.75);
    box(ox-.16*fs,oy+.10*fs,oz+.25*fs,.13*fs,.14*fs,.035*fs,1,.95,.68,1);
    box(ox,oy-.15*fs,oz,.31*fs,.10*fs,.30*fs,.81,.33,.045,.22);
    box(ox-.102*fs,oy+.15*fs,oz,.18*fs,.10*fs,.29*fs,1,.65,.16,.35);
    box(ox+.102*fs,oy+.15*fs,oz,.18*fs,.10*fs,.29*fs,1,.58,.11,.32);
    box(ox,oy+.245*fs,oz,.048*fs,.18*fs,.05*fs,.38,.21,.08);
    box(ox+.083*fs,oy+.28*fs,oz,.155*fs,.045*fs,.088*fs,.28,.69,.27);
    box(ox+.162*fs,oy+.313*fs,oz,.085*fs,.035*fs,.063*fs,.49,.80,.32);
    // Detached golden corners distinguish the collectible from the thin lattice.
    if(showGuides)for(const side of [-1,1]){
      box(ox+side*.46*fs,oy+.41*fs,oz,.20,.065,.065,1,.83,.35,.92);
      box(ox+side*.52*fs,oy+.34*fs,oz,.065,.20,.065,1,.83,.35,.92);
      box(ox+side*.46*fs,oy-.41*fs,oz,.20,.065,.065,1,.83,.35,.92);
      box(ox+side*.52*fs,oy-.34*fs,oz,.065,.20,.065,1,.83,.35,.92);
    }
    }
    if(showGuides){
    const wall=-.49, half=.29, thickness=.035;
    if(!s.waitingOrb){
    const pr=s.portal?(s.exitOpen?.22:.64):.95,pg=s.portal?(s.exitOpen?.88:.34):.58,pb=s.portal?(s.exitOpen?.56:.96):.12;
    if(!s.portal)box(orb[0],-.49,orb[2],.50,.026,.50,.92,.56,.12,.50);
    // Vertical stem from floor to target makes 3D position and altitude effortless to read.
    for(let yAt=-.25;yAt<orb[1]-.42;yAt+=.45){
      box(orb[0],yAt,orb[2],.032,.16,.032,pr,pg,pb,.28);
    }
    if(Math.abs(headX-orb[0])+Math.abs(headZ-orb[2])<=2&&Math.abs(headY-orb[1])>=.5){
      const yLo=Math.min(headY,orb[1]),yHi=Math.max(headY,orb[1]);
      for(let yAt=yLo+.25;yAt<yHi-.20;yAt+=.36)box(orb[0],yAt,orb[2],.075,.18,.075,pr,pg,pb,.72);
    }
    // Project target onto the same two rear walls as the cyan head reticles for direct alignment.
    box(wall,orb[1],orb[2],.022,.28,.28,pr,pg,pb,.52);
    box(orb[0],orb[1],wall,.28,.28,.022,pr,pg,pb,.52);
    }
    // Rear-post altitude ruler makes the current height and target floor easy to count.
    const headFloor=Math.round(headY);
    for(let y=0;y<9;y++){
      const isHead=y===headFloor, isTarget=!s.waitingOrb&&y===orb[1];
      const wTick=isHead||isTarget?.20:.10;
      const tr=isTarget?(s.portal?(s.exitOpen?.22:.66):1):isHead?.22:.18;
      const tg=isTarget?(s.portal?(s.exitOpen?.92:.36):.68):isHead?.88:.45;
      const tb=isTarget?(s.portal?(s.exitOpen?.58:.98):.14):isHead?.92:.41;
      const te=isHead||isTarget?.78:.24;
      box(-.48,y,-.48,wTick,.045,wTick,tr,tg,tb,te);
    }
    // Cyan hollow reticles identify the head on the two rear walls and floor.
    // The walls at negative coordinates stay behind the snake for this camera.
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
      if(showGuides){
        const blessing=s.special.kind==='blessing';
        const red=blessing?.20:1,green=blessing?.86:.25,blue=blessing?1:.32;
        // Fixed floor markers and a vertical stem locate the pickup independently of its height.
        box(x,-.485,z,.60,.015,.60,.025,.04,.05);
        for(const side of [-1,1]){
          box(x+side*.34,-.46,z,.035,.02,.71,red,green,blue,.55);
          box(x,-.46,z+side*.34,.71,.02,.035,red,green,blue,.55);
        }
        if(blessing){
          box(x,-.44,z,.32,.02,.065,red,green,blue,.65);
          box(x,-.44,z,.065,.02,.32,red,green,blue,.65);
        }else{
          box(x,-.44,z,.075,.02,.26,red,green,blue,.65);
          box(x,-.44,z+.23,.075,.02,.075,red,green,blue,.65);
        }
        for(let height=-.25;height<y-.42;height+=.45){
          box(x,height,z,.032,.16,.032,red,green,blue,.28);
        }
        box(-.49,y,z,.022,.24,.24,red,green,blue,.48);
        box(x,y,-.49,.24,.24,.022,red,green,blue,.48);
      }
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
        for(let mark=0;mark<=(s.special.fate||0);mark++)box(x+(mark-(s.special.fate||0)/2)*.15,y+.48,z,.09,.13,.09,1,.76,.58,.8);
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
      // Project every solid column straight down, including suspended lattice pieces.
      const floorCell=p[0]+9*p[2];
      if(showGuides&&live&&s.t<o.expiresAt&&(o.lattice||o.pillar||o.gate)&&!obstacleFootprints[floorCell]){
        obstacleFootprints[floorCell]=1;
        box(p[0],-.489,p[2],.98,.012,.98,.025,.049,.053);
        box(p[0],-.478,p[2],.90,.012,.90,.009,.019,.023);
      }
      if(o.skin){
        for(let axis=0;axis<3;axis++)for(const a of [-.38,.38])for(const b of [-.38,.38]){
          const x=p[0]+(axis===0?0:a),y=p[1]+(axis===0?a:axis===1?0:b),z=p[2]+(axis===2?0:b);
          box(x,y,z,axis===0?.82:.055,axis===1?.82:.055,axis===2?.82:.055,.78,.52,.21,.20);
        }
        occupancy[p[0]+9*p[2]+81*p[1]]=255;continue;
      }
      if(o.pillar){
        box(p[0],p[1],p[2],.86,1,.86,.16,.30,.31,.06);
        box(p[0],p[1],p[2],.92,.14,.92,.28,.48,.46,.10);
        occupancy[p[0]+9*p[2]+81*p[1]]=255;continue;
      }
      if(o.lattice){
        // Pale metal separates solid bars from the dark jade arena.
        const width=o.roots?.19:.14;
        const r=o.roots?.45:.46,g=o.roots?.61:.61,b=o.roots?.33:.66;
        box(p[0],p[1],p[2],width,1,width,r,g,b,.18);
        box(p[0],p[1],p[2],width,width,1,r,g,b,.18);
        // A narrow lit edge gives each bar thickness without filling the openings.
        box(p[0]+width*.51,p[1],p[2],.025,1,.035,.82,.86,.72,.22);
        box(p[0]+width*.51,p[1]+width*.3,p[2],.025,.035,1,.82,.86,.72,.22);
        box(p[0],p[1],p[2],width+.035,width+.035,width+.035,.62,.72,.68,.16);
        if(p[1]===0)box(p[0],-.39,p[2],.25,.14,.25,.64,.60,.43,.16);
        continue;
      }
      if(o.gate){
        // Outer perimeter frame around the 3x3 gate window keeps the passage clean and readable.
        const red=live?1:o.warning?1:.18;
        const green=live?.24:o.warning?.68:1;
        const blue=live?.16:o.warning?.16:.72;
        const yMin=o.yMin??3,yMax=o.yMax??5,zMin=o.zMin??3,zMax=o.zMax??5;
        if(p[1]===yMin)box(p[0],p[1]-.52,p[2],.22,.11,1.04,red,green,blue,.85);
        if(p[1]===yMax)box(p[0],p[1]+.52,p[2],.22,.11,1.04,red,green,blue,.85);
        if(p[2]===zMin)box(p[0],p[1],p[2]-.52,.22,1.04,.11,red,green,blue,.85);
        if(p[2]===zMax)box(p[0],p[1],p[2]+.52,.22,1.04,.11,red,green,blue,.85);
        if(live){
          // Closed shutters fill the opening. Open gates leave the 3x3 window clear.
          box(p[0],p[1],p[2],.16,.96,.12,red,green,blue,.55);
          box(p[0],p[1],p[2],.16,.12,.96,red,green,blue,.45);
          occupancy[p[0]+9*p[2]+81*p[1]]=255;
        }else if(p[1]===yMin&&p[2]===Math.floor((zMin+zMax)/2)){
          // Approach lights on the floor below the gate center show the crossing lane.
          for(const side of [-1,1])for(let step=1;step<=2;step++){
            box(p[0]+side*step*.42,-.46,p[2],.22,.03,.38,red,green,blue,.55);
          }
        }
        continue;
      }
      const size=live?.74:.35+.09*Math.sin(s.t*8);
      box(p[0],p[1],p[2],size,size,size,.22,.16,.23);
      for(let side=-1;side<=1;side+=2){
        box(p[0],p[1]+side*size*.42,p[2],size*1.10,size*.14,size*1.10,.48,.31,.19);
        box(p[0]+side*size*.48,p[1],p[2],.05,size*.31,size*.27,.96,.31,.13,.5);
      }
      box(p[0],p[1],p[2]+size*.5,size*.45,.08,.04,.98,.35,.12,.58);
      if(live)occupancy[p[0]+9*p[2]+81*p[1]]=255;
    }
    if(s.impact){
      const p=s.impact;for(let axis=0;axis<3;axis++)box(p[0],p[1],p[2],axis===0?.96:.12,axis===1?.96:.12,axis===2?.96:.12,1,.18,.12,.8);
    }
    for(let i=0;i<particles.length;i+=10){
      const life=particles[i+6];if(!life)continue;
      const left=Math.max(0,life-dt);particles[i+6]=left;
      particles[i+4]-=dt*5;for(let j=0;j<3;j++)particles[i+j]+=particles[i+j+3]*dt;
      const r=.17*left;box(particles[i],particles[i+1],particles[i+2],r,r,r,particles[i+7],particles[i+8],particles[i+9],.72);
    }
    const skyPal=biomeSkies[biome%biomeSkies.length]||biomeSkies[0];
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,blocks);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,81,9,gl.RED,gl.UNSIGNED_BYTE,occupancy);
    gl.viewport(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.clearColor(skyPal[1][0],skyPal[1][1],skyPal[1][2],0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(scene);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,instances,0,count*10);
    const f=1.64*Math.min(w,h);
    gl.uniform1f(guides,showGuides?1:0);
    gl.uniform3f(right,cy,0,-sy);gl.uniform3f(up,-sp*sy,cp,-sp*cy);gl.uniform3f(eye,cp*sy,sp,cp*cy);
    gl.uniform3f(centerLoc,lookTarget[0],lookTarget[1],lookTarget[2]);
    gl.uniform4f(lens,f/w,f/h,cameraDistance,cfg.preview?.34:0);gl.uniform3f(beacon,orb[0],orb[1],orb[2]);
    gl.drawArraysInstanced(gl.TRIANGLES,0,36,count);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.useProgram(post);gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,target);
    gl.uniform1f(bloom,cfg.economy?0:1);
    gl.uniform3fv(skyTopLoc,skyPal[0]);gl.uniform3fv(skyBotLoc,skyPal[1]);gl.uniform3fv(skyGlowLoc,skyPal[2]);
    gl.uniform2f(texel,1/w,1/h);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function setSkin(palette){
    if(!palette)return;
    const targets={jade,deep,gold,ivory,iris,coral};
    for(const key of Object.keys(targets)){
      const v=palette[key];
      if(Array.isArray(v)&&v.length===3)for(let i=0;i<3;i++)targets[key][i]=v[i];
    }
  }
  function info(){return {renderer:gl.getParameter(gl.RENDERER),vendor:gl.getParameter(gl.VENDOR),lastInstances:count};}
  return {draw,burst,setSkin,info,reset(){particles.fill(0)}};
}
