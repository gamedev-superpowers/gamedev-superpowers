// Small rendering experiments. CPU diagrams share the same sample coordinates as their readouts.
(() => {
  const { U, define, GL, Diorama: D } = Demo;
  const { C, clamp, mix } = U, T = GL.T;
  const slider = (k, label, min, max, v, step = 1) => ({ k, label, min, max, v, step });
  const toggle = (k, label, v) => ({ k, label, type: 'bool', v });
  const panel = (label, verdict, caption, good = null) => ({ label, verdict, caption, good });
  const rect = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  const tile = (w, h) => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    return cv.getContext('2d');
  };
  const start = () => ({ t: 0 });
  function drag(s, dt, p, input) {
    s.t += dt;
    const m = input.mouse;
    if (m.down) { s.x = clamp(m.x, 0, 639); s.y = clamp(m.y, 28, 284); }
  }
  const motion = s => s.x == null ? Math.sin(s.t * .78) : s.x / 320 - 1;
  const point = (c, x, y, color) => {
    U.glow(c, x, y, 20, color, .65);
    rect(c, x - 5, y - 5, 10, 10, color);
    rect(c, x - 2, y - 2, 4, 4, C.ink);
  };
  function line(c, pts, color, width = 2) {
    c.beginPath();
    for (const [x, y] of pts) c.lineTo(x, y);
    c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }
  // Screen coordinates increase downward. Positive area means clockwise.
  const edge = (a,b,x,y) => (b[0]-a[0])*(y-a[1]) - (b[1]-a[1])*(x-a[0]);
  const owns = (a,b) => a[1] > b[1] || (a[1] === b[1] && a[0] < b[0]);
  function weights([a,b,d],x,y,both = false) {
    const u = edge(b,d,x,y), v = edge(d,a,x,y), w = edge(a,b,x,y);
    if (u < 0 || v < 0 || w < 0 || u+v+w === 0) return null;
    if (!both && ((!u && !owns(b,d)) || (!v && !owns(d,a)) || (!w && !owns(a,b)))) return null;
    return [u/(u+v+w), v/(u+v+w), w/(u+v+w)];
  }
  function clipRight(poly) {
    const out = [];
    poly.forEach((a,i) => {
      const b = poly[(i+1)%poly.length], da = a[2]-a[0], db = b[2]-b[0];
      if (da >= 0) out.push(a);
      if ((da >= 0) !== (db >= 0)) out.push(a.map((v,j) => v + (b[j]-v)*da/(da-db)));
    });
    return out;
  }
  define('triangle-to-pixel', {
    h: 362, tip: 'Drag across the picture to step through the four stages',
    hint: 'The dashed frame is the view. The red sail extends beyond it. Slide the rock forward to see which covered samples fail the depth test.',
    params: [slider('depth','Rock depth',1,9,3),slider('reach','Sail width',0,8,5)],
    init:start, update:drag,
    draw(c,s,p,w,h) {
      const stage = s.x == null ? Math.floor(s.t/1.4)%4 : Math.floor(s.x/160);
      const vertices = [[-.75,.81,1], [.88+p.reach*.1,-.63,1], [-.75,-.63,1]];
      const project = ([x,y,w]) => [26+x/w*19,15-y/w*12];
      const tri = (stage ? clipRight(vertices) : vertices).map(project);
      const rock = [[23,24],[33,10],[42,24]];
      let covered = 0, hidden = 0;
      const names = ['1   Vertices','2   Clip to the view','3   Rasterize','4   Depth test'];
      const info = panel(names[stage],'','The blue rock wins only if its depth is less than the sail’s depth of five.');
      U.clear(c,h);
      U.lanes(c,h,[info],(g)=>{
        U.gridBg(g,w,h,20);
        g.save(); g.translate(-40,20); g.scale(.93,1);
        const sky=['#253951','#384c65','#525d79','#85657a','#ba7778','#de9276','#e4ab7f'];
        const sea=['#244755','#376372','#48848b','#539b99'];
        for(let j=3;j<27;j++) for(let i=7;i<45;i++) {
          const sail = stage >= 2 && tri.slice(2).some((d,k)=>weights([tri[0],tri[k+1],d],i+.5,j+.5));
          const stone = weights(rock,i+.5,j+.5);
          if(sail) covered++;
          const behind = sail && stone && stage===3 && p.depth<5;
          if(behind) hidden++;
          let bg=sky[Math.floor((j-3)/3)];
          if(Math.hypot(i-38,j-9)<4) bg=C.yellow;
          if(j>=23) bg=sea[(j*3+Math.floor(i/4))%4];
          if(j===24 && i>=10 && i<44 || j===25 && i>=12 && i<42) bg='#693d35';
          if(i===11 && j>=5 && j<24) bg=C.ink;
          const rockShade=i<33?C.blue:'#53749c';
          const color=sail&&!behind ? (j%6<2?C.yellow:C.accent) : stone?rockShade:bg;
          rect(g,i*10,j*10,stage<2?10:9,stage<2?10:9,color);
        }
        if(stage<2){
          g.fillStyle=C.accent+'55'; g.beginPath();
          for(const [x,y] of tri)g.lineTo(x*10,y*10);
          g.fill();
        }
        g.strokeStyle=C.mute; g.setLineDash([5,5]); g.strokeRect(70,30,380,240); g.setLineDash([]);
        if(stage<3) {
          line(g,[...tri,tri[0]].map(([x,y])=>[x*10,y*10]),C.ink);
          tri.forEach(([x,y])=>point(g,x*10,y*10,C.accent));
        }
        g.restore();
        for(const [j,label] of ['Sail depth','Rock depth','Covered','Rejected'].entries()){
          const y=81+j*53, color=[C.accent,C.blue,C.ink,C.bad][j];
          U.text(g,label,552,y,color,13,'center');
          U.text(g,[5,p.depth,stage>=2?covered:'—',stage===3?hidden:'—'][j]+'',552,y+22,C.ink,20,'center');
        }
        names.forEach((label,i)=>{
          U.shape(g,i*160+4,306,152,35,i===stage?C.good:C.grid);
          U.text(g,label,i*160+80,328,i===stage?C.bg:C.ink,13,'center');
        });
        info.verdict = ['3 corners',tri.length+' corners after clipping',covered+' covered samples',hidden+' of '+covered+' sail samples hidden'][stage];
      });
    }
  });

  function bridge(socket) {
    const {scene} = D.stage('dusk',1.25,13,32), b = new D.Batch();
    for(let z=-5;z<=5;z++) {
      b.box(z%2?D.paint.bark:D.paint.wood,0,-.13,z,3.8,.26,.95);
      for (const x of [-1.8,1.8]) if(z%2) b.prop(D.lantern(),x,0,z,.85);
    }
    for(const x of [-5.5,5.5]) for(const z of [-6,-3,0,3]) b.prop(D.pine(),x,-1,z,2.7);
    if(!socket) b.prop(D.robot(C.info),.68,0,-2,1.65);
    b.build(scene);
    const body = new D.Batch().prop(D.robot(),0,0,0,socket?2.6:1.65).build(scene);
    body.position.set(socket?0:-.68,0,socket?0:2);
    return {t:0, scene, body, cam:new T.PerspectiveCamera(42,1.25,.1,45), map:new T.OrthographicCamera(-5,5,4,-4,.1,45)};
  }
  function aim(cam,a,r,y) {
    cam.position.set(r*Math.sin(a),y,r*Math.cos(a)); cam.lookAt(0,1,0); cam.updateProjectionMatrix();
  }
  const dispose = s=>D.dispose(s.scene);
  define('camera-projection',{
    h:312, fidelity:'live-gpu',tip:'Drag left or right to orbit both cameras',
    hint:'Watch the two equal robots swap places as the bridge turns. The field of view changes only the left camera.',
    params:[slider('fov','Vertical field of view (°)',30,85,46),slider('span','Map height (m)',5,14,8,.5)],
    init:()=>bridge(false),update:drag,dispose,
    draw(c,s,p,w,h) {
      const a=.42+motion(s)*1.6;
      s.cam.fov=p.fov;
      const m=s.map;
      m.left= -p.span*.625;m.right=-m.left;m.top=p.span/2;m.bottom=-m.top;
      for(const cam of [s.cam,m]) aim(cam,a,8,3.8);
      U.pair(c,h,[panel('Perspective',p.fov+'° vertical','Far objects shrink.'),panel('Orthographic',p.span+' m tall','Equal objects keep equal heights.')],
        (g,w,t,b,i)=>GL.render(g,s.scene,i?m:s.cam,0,t,w,b-t));
    }
  });
  define('coordinate-spaces',{
    h:312,fidelity:'live-gpu',tip:'Drag sideways to rotate the robot',
    hint:'The spark starts at the right glove. Turn the robot, then orbit the camera with the slider.',
    params:[slider('orbit','Camera orbit (°)',-180,180,18)],init:()=>bridge(true),update:drag,dispose,
    draw(c,s,p,w,h) {
      s.body.rotation.y=motion(s)*Math.PI;
      aim(s.cam,p.orbit*Math.PI/180,5.6,2.6);
      const offset=new T.Vector3(.702,.624,.338),hand=s.body.localToWorld(offset.clone());
      U.pair(c,h,[panel('World offset',offset.distanceTo(hand).toFixed(2)+' m from hand','Translation alone misses the turn.',false),
        panel('Local attachment','0 m from hand','The parent carries its own axes.',true)],(g,w,t,b,i)=>{
        GL.render(g,s.scene,s.cam,0,t,w,b-t);
        const xy=GL.toScreen(i?hand:offset,s.cam,0,t,w,b-t);
        if(xy) point(g,...xy,i?C.good:C.bad);
      });
    }
  });

  define('rasterization',{
    h:312,tip:'Drag the top right corner of the cloth',
    hint:'White squares mark double hits. The diagonal crosses sample centers exactly. Change the depth ratio to see the corner colors redistribute.',
    params:[toggle('both','Both triangles accept ties',true),slider('depth','Far / near depth',1,8,3,.25)],
    init:start,update:drag,
    draw(c,s,p,w,h){
      const a=[3,2], b=[s.x==null?26+motion(s)*3:clamp((s.x%320)/10,16,31),s.y==null?2:clamp((s.y-28)/10,.5,10)], d=[23,22], e=[3,22];
      const triangles=[[a,b,d],[a,d,e]];
      // Only samples exactly on the common edge can be counted twice.
      let doubles=0;
      if(p.both) for(let y=a[1]+.5;y<d[1];y++){
        const x=a[0]+(y-a[1])*(d[0]-a[0])/(d[1]-a[1]);
        if(x%1===.5 && triangles.every(q=>weights(q,x,y,true))) doubles++;
      }
      const panels=[panel('Screen weights',doubles+' samples shaded twice','Shared samples turn white when both edges accept zero.'),panel('Corrected for depth','0 samples shaded twice','Divide by clip w and renormalize. Only one triangle owns the seam.',true)];
      U.pair(c,h,panels,(g,w,t,base,i)=>{
        rect(g,0,t,w,base-t,C.bg2);
        for(let y=0;y<25;y++) for(let x=0;x<32;x++){
          const hits=triangles.map(q=>weights(q,x+.5,y+.5,!i&&p.both)).filter(Boolean);
          if(!hits.length) continue;
          const [u,v,z]=hits[0], left=edge(a,d,x+.5,y+.5)>0;
          const q=i?p.depth:1, r=u/q, m=left?v:v/q, l=z, sum=r+m+l;
          const col=mix(mix(C.bad,left?C.info:C.yellow,m/(r+m||1)),left?C.violet:C.info,l/sum);
          rect(g,x*10,t+y*10,9,9,hits.length===2?C.ink:col);
        }
        point(g,b[0]*10,t+b[1]*10,C.yellow);
      });
    }
  });

  define('visibility-buffer',{
    h:312,tip:'Drag the front sail across the back one',
    hint:'The first pass writes one triangle ID per sample. The second reads that ID, fetches three corners and reconstructs stripes. The totals exclude depth.',
    params:[slider('bytes','G-buffer bytes per sample',8,32,16,4)],
    init:start,update:drag,
    draw(c,s,p,w,h){
      const x=19+motion(s)*12;
      const triangles=[[[6,4],[55,39],[6,39]],[[x,45],[x+13,8],[x+32,45]]];
      const ids=new Uint32Array(64*50);
      for(let j=0;j<50;j++) for(let i=0;i<64;i++)
        triangles.forEach((q,k)=>{ if(weights(q,i+.5,j+.5)) ids[j*64+i]=k+1; }); // back to front
      U.pair(c,h,[panel('Visibility · 32-bit IDs',ids.byteLength+' bytes','Later, nearer geometry overwrites the earlier ID.'),
        panel('Material resolve','G-buffer alternative · '+ids.length*p.bytes+' bytes','The resolve only shades the winner.')],(g,w,t,b,k)=>{
        rect(g,0,t,w,b-t,C.bg2);
        ids.forEach((id,n)=>{
          if(!id)return;
          const x=n%64,y=n>>6;
          let col=id===1?C.info:C.accent;
          if(k){
            const [a,b,d]=weights(triangles[id-1],x+.5,y+.5);
            col=mix(col,Math.floor((a+d*.45)*10)%2?C.ink:C.bg,.22+b*.42);
          }
          rect(g,x*5,t+y*5,5,5,col);
        });
      });
    }
  });
  // A small authored banner feeds both the block encoder and the residency demos.
  function banner(k=0,hues=false) {
    const c=tile(64,64), col=[C.blue,C.teal,C.bad,C.violet,C.accent][k%5];
    for(let y=0;y<64;y++) rect(c,0,y,64,1,mix(col,C.bg,y/70));
    // A hue ramp puts more than one line segment of colors in each block, which BC1 cannot store.
    if(hues) for(let x=0;x<64;x++) rect(c,x,54,1,6,`hsl(${x*5.6},75%,58%)`);
    for(let j=2;j<62;j+=4) for(let i=2;i<62;i+=4)
      if((i+j)%8===0) rect(c,i,j,2,2,col+'66');
    for(const x of [3,59]) rect(c,x,0,2,64,C.ink);
    for(let y=-22;y<=22;y++) {
      const a=Math.abs(y), half=Math.floor(a<5?21-2*a:Math.max(1,12-a*.54));
      rect(c,32-half,32+y,half*2+1,1,C.accent);
      rect(c,32-half,32+y,half+1,1,C.yellow);
      if(a<9) rect(c,27+Math.floor(a/2),32+y,10-2*Math.floor(a/2),1,C.ink);
    }
    return c.canvas;
  }
  const dist=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
  const pack=a=>((a[0]>>3)<<11)|((a[1]>>2)<<5)|(a[2]>>3);
  function unpack(v){
    const r=v>>11,g=(v>>5)&63,b=v&31;
    return [(r<<3)|(r>>2),(g<<2)|(g>>4),(b<<3)|(b>>2)];
  }
  function bc1(src,output) {
    const image=src.getImageData(0,0,64,64), data=image.data, words=new Uint16Array(1024);
    let error=0,at=0;
    for(let y=0;y<64;y+=4) for(let x=0;x<64;x+=4) {
      const samples=[], offsets=[];
      let max=-1,a,b;
      for(let j=0;j<16;j++){
        const offset=4*((y+(j>>2))*64+x+(j&3)),v=data.subarray(offset,offset+3);
        samples.push(v); offsets.push(offset);
        for(const q of samples) if(dist(q,v)>max){max=dist(q,v);a=pack(q);b=pack(v);}
      }
      if(b>a) [a,b]=[b,a];
      if(a===b) { if(a<65535) a++; else b--; }
      words[at++]=a; words[at++]=b;
      const lo=unpack(a), hi=unpack(b);
      const colors=[lo,hi,...[1,2].map(t=>lo.map((v,i)=>Math.round((v*(3-t)+hi[i]*t)/3)))];
      let selectors=0;
      samples.forEach((v,j)=>{
        let best=0;
        for(let i=1;i<4;i++) if(dist(v,colors[i])<dist(v,colors[best])) best=i;
        selectors|=best<<(2*j);
        error=Math.max(error,dist(v,colors[best]));
      });
      words[at++]=selectors&65535; words[at++]=selectors>>>16;
      offsets.forEach((o,j)=>data.set(colors[(selectors>>>(2*j))&3],o));
    }
    output.putImageData(image,0,0);
    return {words,error:Math.round(Math.sqrt(error))};
  }
  define('texture-compression',{
    h:312,tip:'Drag across the banner to shift the block alignment',
    hint:'Raise the zoom to see 4×4 blocks. Turn on the error view: the hue ramp and the star edge fail because each block keeps only four colors on one line through RGB.',
    params:[slider('zoom','Zoom',1,4,2),toggle('err','Show error × 8',false),toggle('grid','Outline blocks',true)],
    init:()=>({t:0,art:banner(0,true),src:tile(64,64),result:tile(64,64),diff:tile(64,64)}),update:drag,
    draw(c,s,p,w,h){
      const shift=Math.round(motion(s)*5);
      if(shift!==s.shift) {
        s.shift=shift;
        for(const i of [-64,0,64]) s.src.drawImage(s.art,i+shift,0);
        s.encode=bc1(s.src,s.result);
        const a=s.src.getImageData(0,0,64,64), b=s.result.getImageData(0,0,64,64), d=s.diff.createImageData(64,64);
        let sum=0;
        for(let i=0;i<a.data.length;i+=4){
          for(let k=0;k<3;k++){const e=Math.abs(a.data[i+k]-b.data[i+k]);d.data[i+k]=Math.min(255,e*8);sum+=e*e;}
          d.data[i+3]=255;
        }
        s.diff.putImageData(d,0,0);
        s.psnr=(10*Math.log10(255*255/(sum/(64*64*3)))).toFixed(1);
      }
      // Zoom around the star's right point and the hue ramp below it.
      const z=p.zoom, span=64/z, sx=clamp(40-span/2,0,64-span), sy=clamp(46-span/2,0,64-span);
      U.pair(c,h,[panel('Original · RGBA8','16,384 bytes','Four bytes per texel.'),panel(p.err?'BC1 error × 8':'Opaque BC1',s.encode.words.byteLength+' bytes · PSNR '+s.psnr+' dB','Eight bytes for each 4×4 block: two endpoints and 2-bit indices.')],(g,w,t,b,i)=>{
        rect(g,0,t,w,b-t,C.bg2);
        g.imageSmoothingEnabled=false;
        g.drawImage(i?(p.err?s.diff.canvas:s.result.canvas):s.src.canvas,sx,sy,span,span,32,t,256,256);
        const cell=16*z;
        if(p.grid) for(let n=-(sx%4)*4*z;n<256;n+=cell) if(n>=0){rect(g,32+n,t,1,256,C.bg+'99');}
        if(p.grid) for(let n=-(sy%4)*4*z;n<256;n+=cell) if(n>=0){rect(g,32,t+n,256,1,C.bg+'99');}
      });
    }
  });
  function cacheLoad(cache,id,limit,value) {
    cache.delete(id); cache.set(id,value);
    while(cache.size>limit) cache.delete(cache.keys().next().value);
  }
  define('texture-streaming',{
    h:312,fidelity:'model',modelNote:'Actual mip images and eviction order, with a simulated fixed upload delay and equal-size high-detail slots.',
    tip:'Drag between five signs. Wait for fine detail to arrive.',
    hint:'The dots show resident high mips. Two slots allow a predicted neighbor to load before you reach it.',
    params:[slider('slots','High mip slots',1,5,2),slider('delay','Upload delay (ms)',60,800,350,10)],
    init(){
      const art=Array.from({length:5},(_,i)=>banner(i));
      const low=art.map(cv=>{const c=tile(8,8);c.imageSmoothingQuality='high';c.drawImage(cv,0,0,8,8);return c.canvas;});
      return {t:0,art,low,lists:[new Map(),new Map()],jobs:[null,null],last:0,dir:1};
    },
    update(s,dt,p,I){
      drag(s,dt,p,I);
      const x=s.x==null?2-2*Math.cos(s.t*.95):s.x/160;
      if(x!==s.last) s.dir=Math.sign(x-s.last);
      s.last=x;s.id=Math.round(x);
      s.lists.forEach((list,i)=>{
        while(list.size>p.slots) list.delete(list.keys().next().value);
        const id=s.id;
        if(list.has(id))cacheLoad(list,id,p.slots,true);
        const want=list.has(id)?(i&&p.slots>1?id+s.dir:-1):id;
        if(want<0||want>=5||list.has(want)){s.jobs[i]=null;return;}
        if(s.jobs[i]?.id!==want) s.jobs[i]={id:want,elapsed:0};
        const job=s.jobs[i];job.elapsed+=dt;
        if(job.elapsed*1000>=p.delay){cacheLoad(list,want,p.slots,true);s.jobs[i]=null;}
      });
    },
    draw(c,s,p,w,h) {
      U.pair(c,h,s.lists.map((list,i)=>panel(i?'Prefetch next sign':'On demand','Sign '+(s.id+1)+' · '+(list.has(s.id)?'sharp':'waiting')+' · '+list.size+'/'+p.slots+' slots','The moving bar tracks one upload.',list.has(s.id))),(g,w,t,b,i)=>{
        rect(g,0,t,w,b-t,C.bg2);
        for(let k=0;k<5;k++){
          const loaded=s.lists[i].has(k);
          U.blit(g,(loaded?s.art:s.low)[k],56+(k-s.last)*224,t+4,208,208);
          rect(g,78+34*k,252,26,9,loaded?C.good:C.line);
          if(k===s.id)rect(g,78+34*k,264,26,3,C.ink);
        }
        if(s.jobs[i])rect(g,0,277,w*s.jobs[i].elapsed*1000/p.delay,4,C.accent);
      });
    }
  });
  define('virtual-texturing',{
    h:312,tip:'Drag to pan the window over the page map',
    fidelity:'model',modelNote:'A real LRU tile cache reads from a generated atlas. A timer stands in for disk and transfer time.',
    hint:'Green pages are resident. A yellow frame marks the requested view. Missing tiles use a coarse parent instead of stale data.',
    params:[slider('slots','Page slots',3,36,14),slider('ms','Time per page (ms)',10,300,70,10)],
    init(){
      const fine=tile(512,512),coarse=tile(32,32);
      for(let i=0;i<64;i++)fine.drawImage(banner((i*3+(i>>3))%5),(i%8)*64,(i>>3)*64);
      coarse.imageSmoothingQuality='high';coarse.drawImage(fine.canvas,0,0,32,32);
      return {t:0,time:0,fine:fine.canvas,coarse:coarse.canvas,pages:new Map()};
    },
    update(s,dt,p,I){
      drag(s,dt,p,I);
      s.u=2.5+motion(s)*2.5;s.v=clamp(s.y==null?2.5+2*Math.cos(s.t*.55):(s.y-28)/51.2,0,5);
      s.time+=dt;
      const want=[];
      for(let j=Math.floor(s.v);j<Math.ceil(s.v+3);j++)for(let i=Math.floor(s.u);i<Math.ceil(s.u+3);i++)want.push(j*8+i);
      while(s.pages.size>p.slots)s.pages.delete(s.pages.keys().next().value);
      for(const id of want)if(s.pages.has(id))cacheLoad(s.pages,id,p.slots,s.pages.get(id));
      if(s.time*1000>=p.ms){
        s.time=0;
        const id=want.find(id=>!s.pages.has(id));
        if(id!=null){
          const pg=tile(64,64);pg.drawImage(s.fine,id%8*64,(id>>3)*64,64,64,0,0,64,64);
          cacheLoad(s.pages,id,p.slots,pg.canvas);
        }
      }
      s.want=want;
    },
    draw(c,s,p,w,h){
      const count=s.want.filter(id=>!s.pages.has(id)).length;
      U.clear(c,h);
      U.pair(c,h,[panel('Page map',s.pages.size+' of '+p.slots+' slots used','Each framed square is resident.'),panel('Visible detail',count+' missing pages','Coarse parents fill gaps.',count===0)],(g,w,t,b,i)=>{
        rect(g,0,t,w,b-t,C.bg2);
        g.save();g.beginPath();g.rect(32,t,256,256);g.clip();
        if(!i) {
          g.drawImage(s.fine,32,t,256,256);rect(g,32,t,256,256,C.bg+'99');
          g.lineWidth=2;g.strokeStyle=C.good;
          for(const id of s.pages.keys())g.strokeRect(33+id%8*32,t+1+(id>>3)*32,30,30);
          g.strokeStyle=C.yellow;g.strokeRect(32+s.u*32,t+s.v*32,96,96);
        }else for(const id of s.want){
          const x=id%8,y=id>>3,dx=Math.round((x-s.u)*256/3)+32,dy=Math.round((y-s.v)*256/3)+t;
          g.imageSmoothingEnabled=false;
          if(s.pages.has(id))g.drawImage(s.pages.get(id),dx,dy,86,86);
          else g.drawImage(s.coarse,x*4,y*4,4,4,dx,dy,86,86);
        }
        g.restore(); // the panel header and result are painted after this
      });
    }
  });
  // Full-screen analytic surfaces on the shared WebGL renderer.
  function shader(fragment, options) {
    return {
      h:312,fidelity:'live-gpu',update:drag,dispose,
      init(){
        const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
        const args=new Float32Array(4),material=new T.ShaderMaterial({
          uniforms:{args:{value:args},paint:{value:new T.Color(C.bad)},sky:{value:new T.Color(C.info)},bg:{value:new T.Color(C.bg2)}},
          vertexShader:`varying vec2 pos;
            void main(){pos=position.xy;gl_Position=vec4(pos,0.,1.);}`,
          fragmentShader:`varying vec2 pos;
            uniform vec4 args;
            uniform vec3 paint, sky, bg;
            void main(){
              float right=step(0.,pos.x);
              vec2 p=vec2((fract(pos.x)*2.-1.)*1.25,pos.y);
              vec3 col=bg+sky*.047*(pos.y+1.);
              ${fragment}
              gl_FragColor=vec4(col,1.);
              #include <colorspace_fragment>
            }`
        });
        scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
        return {scene,cam,args,t:0};
      },
      draw(c,s,p,w,h){
        const [values,panels]=options.setup(s,p);
        s.args.set(values);
        GL.render(c,s.scene,s.cam,0,28,w,h-56,'noaa');
        U.pair(c,h,panels,(g,w,t,b)=>options.paint?.(g,s,w,t,b));
      },...options
    };
  }
  define('surface-finish',shader(`
    vec2 xy=p/.805;
    if(dot(xy,xy)<1.){
      vec3 n=vec3(xy,sqrt(1.-dot(xy,xy))),v=vec3(0,0,1),l=normalize(vec3(args.xy,1.));
      vec3 h=normalize(l+v);
      float nl=max(0.,dot(n,l)),nv=max(.001,n.z),nh=max(0.,dot(n,h));
      float a=pow(mix(.23,args.z,right),2.),a2=a*a,den=nh*nh*(a2-1.)+1.;
      float D=a2/(3.141593*den*den);
      float V=.5/max(.0001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
      float metal=args.w*right;
      vec3 f0=mix(vec3(.04),paint,metal),F=f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.);
      vec3 brdf=(1.-metal)*(1.-F)*paint/3.141593+D*V*F;
      col=brdf*nl*3.+.055*paint+sky*.12*pow(1.-nv,3.);
      col=col/(1.+col);
    }`,{
    tip:'Drag the lamp in two dimensions',hint:'The left finish stays at 0.23. Match its highlight with the roughness slider, then switch the right sphere to metal.',
    params:[slider('rough','Right roughness',.1,1,.46,.01),toggle('metal','Right sphere is metal',false)],
    setup(s,p){return [[motion(s)*2,s.y==null?.6:(156-s.y)/80,p.rough,+p.metal],
      [panel('Polished paint','Roughness 0.23','Both spheres share one white lamp.'),panel(p.metal?'Metal':'Paint','Roughness '+p.rough.toFixed(2),'Roughness changes the width of the highlight.')]];}
  }));
  define('hair-shading',shader(`
    float x=p.x+.19*sin(p.y*3.),id=floor(x*115.);
    float seed=fract(sin(id*13.31)*437.51);
    float fiber=x+.012*sin(20.*p.y+seed);
    if(abs(fiber)<.71-.17*p.y*p.y){
      float slope=.75*p.y+.16*sin(x*6.)+.08*seed;
      float theta=slope-args.x;
      float R=exp(-pow(abs(theta+.11)/.074,2.));
      float TRT=exp(-pow(abs(theta-.23)/.135,2.))*exp(-args.y*2.);
      float strand=.5+.5*seed;
      col=strand*(1.-fiber*fiber)*(.26*paint+R*.8+right*TRT*paint*2.);
    }`,{
    fidelity:'model',modelNote:'Two shifted longitudinal lobes approximate front-lit R and TRT. This slice omits azimuthal scattering and transmission through the back.',
    tip:'Drag vertically to sweep the lamp',hint:'Increase absorption to suppress the tinted secondary reflection.',
    params:[slider('absorb','Pigment absorption',0,2,.45,.05)],
    setup(s,p){return [[s.y==null?.33*motion(s):(156-s.y)/240,p.absorb,0,0],
      [panel('Surface reflection','One band','The surface path avoids the pigment.'),panel('Surface + internal reflection',Math.round(100*Math.exp(-2*p.absorb))+'% internal transmission factor','The secondary band crosses pigment twice.')]];}
  }));
  define('eye-shading',shader(`
    vec2 xy=p/.86;
    if(dot(xy,xy)<1.){
      vec3 n=vec3(xy,sqrt(1.-dot(xy,xy))),v=vec3(0.,0.,1.);
      vec3 l=normalize(vec3(args.y,.63,1.)),axis=vec3(sin(args.x),0.,cos(args.x));
      vec3 ray=refract(-v,n,1./1.376);
      float t=(args.z-dot(n,axis))/min(-.001,dot(ray,axis));
      vec3 hit=n+t*ray-axis*args.z;
      vec2 iris=mix(xy-vec2(axis.x,0.),vec2(dot(hit,vec3(axis.z,0.,-axis.x)),hit.y),right);
      float r=length(iris),a=atan(iris.y,iris.x);
      col=vec3(.83,.78,.66);
      if(r<.47 && (right<.5||t>=0.)){
        float fibers=.52+.14*cos(51.*a+5.*r)+.2*cos(83.*a-10.*r);
        col=sky*fibers*(1.-smoothstep(.38,.47,r));
        if(r<.185)col=bg*.38;
      }
      col*=.18+.83*max(dot(n,l),0.);
      float glint=mix(1.-smoothstep(.058,.074,length(iris-vec2(-.16,.2))),pow(max(0.,dot(n,normalize(l+v))),240.),right);
      col+=glint*1.5;
    }`,{
    fidelity:'model',modelNote:'The right eye refracts a ray through one spherical interface into a flat iris. It omits the lens, lids and non-spherical corneal shape.',
    tip:'Drag sideways to turn both eyes',hint:'Move the lamp while holding the gaze. Watch which glint follows the lamp.',
    params:[slider('light','Lamp position',-2,2,-.7,.05),slider('depth','Iris plane radius',.6,.88,.8,.01)],
    setup(s,p){return [[motion(s)*.53,p.light,p.depth,0],
      [panel('Painted catchlight','Attached to iris','The dot follows the painted pupil.',false),panel('Corneal reflection','Separate reflected and refracted rays','The glint responds to the lamp.',true)]];}
  }));

  // Practical split scheme (Zhang et al. 2006): blend logarithmic and uniform split distances.
  function splits(n,f,count,lambda){
    return Array.from({length:count+1},(_,i)=>lambda*n*Math.pow(f/n,i/count)+(1-lambda)*(n+(f-n)*i/count));
  }
  define('shadow-resolution',{
    h:340,tip:'Drag sideways to swing the sun',
    fidelity:'model',modelNote:'Each map stores which light-space texels a fence post or rail covers (an occupancy map, no depth or filtering). Ground pixels look up the texel under them, so the staircase is exactly what the map resolution allows.',
    hint:'The camera walks forward. Near the bottom the single map gives each texel about 10 cm, so the rail shadow is a staircase and posts vanish. Turn on cascade colors to see where each map takes over, and switch off snapping to watch the near edges crawl as the camera moves.',
    params:[slider('res','Map width (texels)',256,2048,1024,256),slider('count','Cascades',2,4,4),slider('lambda','Log / uniform split',0,1,.8,.05),toggle('snap','Snap to texels',true),toggle('tint','Cascade colors',false)],
    init:()=>({t:0,img:null}),
    update(s,dt,p,I){s.t+=dt;const m=I.mouse;if(m.down)s.x=clamp(m.x,0,639);},
    draw(c,s,p,w,h){
      const near=1,far=100,f=200,hc=1.7,post=.12,height=1.2,railY=.8;
      const az=(s.x==null?.35*Math.sin(s.t*.25):s.x/320-1)*1.2, dir=[Math.sin(az)*.75,-Math.cos(az)*.35];
      const camZ=(s.t*.8)%2;
      const one=[near,far], many=splits(near,far,p.count,p.lambda);
      // Each cascade is a square light-space map wide enough for its slice of the view.
      const size=(z0,z1)=>Math.max(z1-z0,2*z1*.8)/p.res;
      const texel=(sp,z)=>{for(let i=1;i<sp.length;i++)if(z<sp[i])return [i-1,size(sp[i-1],sp[i])];return [-1,0];};
      const shade=(x,z,ts)=>{
        // z is world depth along the path; posts stand every 2 m at x = ±1.4.
        const o=p.snap?0:camZ%ts;
        const qx=(Math.floor(x/ts)+.5)*ts, qz=(Math.floor((z-o)/ts)+.5)*ts+o;
        for(const side of [-1.4,1.4]){
          if(Math.abs(qx-side)>1.1)continue;
          const k0=Math.round((qz-dir[1]*height)/2)*2;
          for(let k=k0-2;k<=k0+2;k+=2){
            // Post k, world z = k - camZ: its shadow is a capsule swept along the light direction.
            const pz=k-camZ;
            const dx=qx-side, dz=qz-pz;
            const l2=dir[0]*dir[0]+dir[1]*dir[1], tt=clamp((dx*dir[0]+dz*dir[1])/l2,0,height);
            const ex=dx-dir[0]*tt, ez=dz-dir[1]*tt;
            if(ex*ex+ez*ez<post*post/4)return 1;
          }
          // The rail at 0.8 m casts a line offset by the light direction.
          if(Math.abs(qx-(side+dir[0]*railY))<.03)return 1;
        }
        return 0;
      };
      const H=h-56,W2=320,horizon=34;
      if(!s.img||s.img.width!==W2)s.img=c.createImageData(W2,H);
      const ground=[190,150,96], dark=[96,78,62], tints=[[255,120,100],[120,220,150],[110,170,255],[240,200,90]];
      const near5=[];
      const panels=[[one,false],[many,true]].map(([sp,good],pi)=>{
        const d=s.img.data;
        for(let y=0;y<H;y++){
          const v=y-horizon, row=y*W2*4, z=v>0?hc*f/v:0, [ci,ts]=v>0?texel(sp,z):[-1,0];
          for(let x=0;x<W2;x++){
            const o=row+x*4;
            if(v<=0){d[o]=58;d[o+1]=74+y;d[o+2]=110+y;d[o+3]=255;continue;}
            const wx=(x-160)*z/f;
            let col=ground;
            if(z<far){
              if(ci>=0&&shade(wx,z,ts))col=dark;
              if(p.tint&&ci>=0){const t=tints[pi?ci:0];col=[col[0]*.7+t[0]*.3,col[1]*.7+t[1]*.3,col[2]*.7+t[2]*.3];}
            }
            const fog=Math.min(1,z/140);
            d[o]=col[0]+(150-col[0])*fog;d[o+1]=col[1]+(160-col[1])*fog;d[o+2]=col[2]+(170-col[2])*fog;d[o+3]=255;
          }
        }
        near5.push(texel(sp,5)[1]*100);
        const cv=tile(W2,H); cv.putImageData(s.img,0,0); return [cv.canvas,good];
      });
      const fmt=v=>v<1?v.toFixed(2):v.toFixed(1);
      U.pair(c,h,[panel('One map to 100 m',fmt(near5[0])+' cm per texel at 5 m','One grid stretched over the whole view.',false),panel(p.count+' cascades',fmt(near5[1])+' cm per texel at 5 m','Splits at '+many.slice(1,-1).map(v=>v.toFixed(1)).join(', ')+' m.',true)],(g,w,t,b,i)=>{
        g.drawImage(panels[i][0],0,t);
        // Fence posts and rails, drawn in the same perspective.
        g.fillStyle='#4a3a2e';
        for(const side of [-1.4,1.4]){
          let prev=null;
          for(let k=2;k<60;k+=2){
            const z=k-camZ; if(z<.8)continue;
            const u=160+side*f/z, y0=t+horizon+hc*f/z, y1=t+horizon+(hc-height)*f/z, wpx=Math.max(1,post*f/z);
            g.fillRect(u-wpx/2,y1,wpx,y0-y1);
            const ry=t+horizon+(hc-railY)*f/z;
            if(prev){g.beginPath();g.moveTo(prev[0],prev[1]);g.lineTo(u,ry);g.lineWidth=Math.max(1,.06*f/z);g.strokeStyle='#4a3a2e';g.stroke();}
            prev=[u,ry];
          }
        }
      });
    }
  });

  define('soft-shadows',{
    h:362,tip:'Drag upward to raise the blocker',
    hint:'The yellow strip is the source. The blue bar casts the shadow on the ground. Compare the edge widths near contact.',
    params:[slider('width','Emitter width',12,110,64)],
    init:start,update:drag,
    draw(c,s,p,w,h){
      const gap=s.y==null?42+39*motion(s):clamp(204-s.y,1,90),z=160-gap;
      const map=Float32Array.from({length:320},(_,x)=>Math.abs(x-160)<32*160/z?z:160);
      const fetch=x=>map[clamp(Math.round(x),0,319)];
      U.clear(c,h);
      U.pair(c,h,[panel('Fixed PCF','24 px filter','Same radius at every height.'),panel('Blocker search + PCSS',(p.width*gap/z).toFixed(1)+' px estimated width','A nearby blocker casts a sharper edge.')],(g,w,t,b,i)=>{
        U.gridBg(g,w,b,24);
        U.glow(g,160,44,92,C.accent,.45);
        rect(g,160-p.width/2-5,30,p.width+10,8,C.line);
        rect(g,160-p.width/2,38,p.width,6,C.yellow);
        const reach=32*160/z, spread=p.width*gap/z;
        g.fillStyle=C.yellow+'19'; g.beginPath();
        g.moveTo(160-p.width/2,44); g.lineTo(160+p.width/2,44);
        g.lineTo(160+reach+spread/2,204); g.lineTo(160-reach-spread/2,204); g.fill();
        for(const side of [-1,1]) for(const end of [-1,1]){
          const x=160+side*p.width/2;
          line(g,[[x,44],[x+(160+end*32-x)*160/z,204]],C.yellow+'66',1);
        }
        U.shape(g,128,194-gap,64,10,C.blue);
        rect(g,132,196-gap,56,2,C.ink);
        line(g,[[278,204-gap],[278,204]],C.info);
        for(const y of [204-gap,204])rect(g,272,y,12,2,C.info);
        U.tag(g,266,180-gap,Math.round(gap)+' px gap',C.info);
        const profile=[];
        for(let x=0;x<320;x++){
          let sum=0,count=0;
          for(let k=-12;k<=12;k++){const d=fetch(x+k*p.width/18);if(d<160){sum+=d;count++;}}
          const radius=i?(count?p.width*.5*(160*count/sum-1):0):12;
          let lit=0;
          for(let k=-16;k<=16;k++)lit+=fetch(x+radius*k/16)>=160;
          rect(g,x,204,1,65,mix('#172735','#ffd792',lit/33));
          profile.push([x,320-34*lit/33]);
        }
        line(g,profile,C.yellow,2);
        U.tag(g,160,289,'Light reaching the floor',C.ink);
      });
    }
  });
  // Addition theorem: sum_m Y_lm(n)Y_lm(l) = (2l+1) P_l(n·l) / (4π).
  define('light-probes',shader(`
    vec2 xy=p/.83;
    if(dot(xy,xy)<1.){
      vec3 n=vec3(xy,sqrt(1.-dot(xy,xy)));
      vec3 l=normalize(vec3(args.xy,.28));
      float u=dot(n,l);
      float even=.25+right*args.z*.3125*(1.5*u*u-.5);
      col=sky*max(0.,even+right*.5*u)+paint*max(0.,even-right*.5*u);
    }`,{
    tip:'Drag the teal lamp around the sphere',hint:'Two lamps circle a white ball, and a probe stores their light. On the left it keeps only the average color, so the ball is flat and nobody can tell where the lamps are. On the right it keeps a few numbers more, and the ball is teal on one side and pink on the other. Turn off the quadratic band to see what four numbers keep.',
    paint(g,s,w,t,b){const a=Math.atan2(s.args[1],s.args[0]),y=(t+b)/2;point(g,w/2+119*Math.cos(a),y-119*Math.sin(a),C.info);point(g,w/2-119*Math.cos(a),y+119*Math.sin(a),C.bad);},
    params:[toggle('last','Include the quadratic band',true)],
    setup(s,p){return [[s.x==null?Math.cos(s.t):motion(s),(s.y==null?Math.sin(s.t):(156-s.y)/128),+p.last,0],
      [panel('One average color','1 number per color','The two lamps mix into one color, and the direction is lost.',false),panel('Light stored by direction',(p.last?9:4)+' numbers per color','Each side of the ball gets the light of its own lamp.',true)]];}
  }));

  // Directional moments for a slice through the end of a thin partition.
  define('dynamic-gi',{
    h:340,tip:'Drag the lamp across the wall',
    fidelity:'model',modelNote:'A 2D slice uses four probes, explicit wall intersections and a variance bound. It isolates DDGI visibility and history, without Lumen scene tracing.',
    hint:'The white line is a wall, and the four squares are probes that remember light. Look at the dark room, right beside the wall: above, light from the other side shines through. Below, each probe knows how far the wall is and keeps out of the other room. Raise the history weight and the old light stays after the lamp has left.',
    params:[slider('history','History weight',0,.99,.92,.01)],
    // A phone writes the results before it draws the picture, so it gets those of the last frame.
    init:()=>({t:0,said:['',''],probes:[23,54,74,105].map(x=>({x,y:12,v:0}))}),
    update(s,dt,p,I){
      drag(s,dt,p,I);
      s.lamp=64+motion(s)*43;
      for(const q of s.probes){
        const lit=(s.lamp<64)===(q.x<64)?1/(1+.002*(q.x-s.lamp)**2):0;
        q.v+=(lit-q.v)*(1-Math.pow(p.history,dt*60));
      }
    },
    draw(c,s,p,w,h){
      const colors=Array.from({length:101},(_,i)=>mix(C.bg2,C.accent,i/100));
      const panels=[panel('Probes that ignore the wall',s.said[0],'A spot takes light from the nearest probes, also from those behind the wall.',false),panel('Probes that know how far the wall is',s.said[1],'A probe counts less for a spot that lies farther away than its wall.',true)];
      U.lanes(c,h,panels,(g,w,h,i)=>{
        let leak=0,cells=0;
        for(let y=0;y<26;y++) for(let x=.5;x<128;x++){
          let sum=0,total=0;
          for(const q of s.probes){
            const dx=x-q.x, dy=y-q.y,r=Math.sqrt(dx*dx+dy*dy);
            let weight=Math.max(0,1-r/34);
            if(i&&(x<64)!==(q.x<64)){
              // Three neighboring directions sample the wall or escape around its tip.
              let mean=0,second=0;
              for(let a=-1;a<=1;a++){
                const slope=(dy+a*1.5)/dx,hitY=q.y+(64-q.x)*slope;
                const d=hitY<23?Math.abs(64-q.x)*Math.sqrt(1+slope*slope):80;
                mean+=d/3;second+=d*d/3;
              }
              const variance=Math.max(.06,second-mean*mean);
              if(r>mean)weight*=variance/(variance+(r-mean)**2);
            }
            sum+=weight*q.v;total+=weight;
          }
          const value=sum/(total||1);
          if((x<64)!==(s.lamp<64)&&Math.abs(x-64)<32&&y<16){leak+=value;cells++;}
          rect(g,x*5-2.5,28+y*5,5,5,colors[Math.round(100*value)]);
        }
        rect(g,317,28,6,115,C.ink);
        for(const q of s.probes){rect(g,q.x*5-6,82,12,12,C.bg);rect(g,q.x*5-4,84,8,8,colors[Math.round(100*q.v)]);}
        point(g,s.lamp*5,53,C.yellow);
        panels[i].verdict=s.said[i]='beside the wall: '+(100*leak/cells).toFixed(1)+'% light';
      });
    }
  });

  function bounds(list) {
    const xs=list.map(a=>a.x),ys=list.map(a=>a.y);
    const x=Math.min(...xs)-5,y=Math.min(...ys)-5,w=Math.max(...xs)+5-x,h=Math.max(...ys)+5-y;
    return {x,y,w,h,area:2*(w*h+10*(w+h)),list};
  }
  function split(items,bins){
    const groups=[items.slice(0,items.length/2),items.slice(items.length/2)].map(bounds);
    let best=Infinity,children;
    for(const axis of ['x','y']){
      const v=items.map(a=>a[axis]),min=Math.min(...v),max=Math.max(...v);
      for(let k=1;k<bins;k++){
        const plane=min+(max-min)*k/bins;
        const a=items.filter(o=>o[axis]<plane),b=items.filter(o=>o[axis]>=plane);
        if(!a.length||!b.length)continue;
        const left=bounds(a),right=bounds(b),cost=left.area*a.length+right.area*b.length;
        if(cost<best){best=cost;children=[left,right];}
      }
    }
    return [groups,children];
  }
  define('bvh-construction',{
    h:400,tip:'Drag sideways to move the vertical ray',
    hint:'A ray tests every cube in each box it passes through and skips the rest. Above, both boxes hold 24 cubes, but the right one is mostly empty space that many rays cross. Below, the cut is where the estimated cost is lowest, so a big box holds few cubes and some rays meet no box at all. Single rays on the left side are dearer below. The average over every ray is what counts.',
    params:[slider('bins','SAH bins per axis',2,24,8)],
    init(){
      const r=U.rng(91);
      const items=Array.from({length:48},(_,k)=>({x:k<35?40+r()*170:k<39?264+r()*56:421+r()*168,y:74+r()*78})).sort((a,b)=>a.x-b.x);
      return {t:0,items,said:['','']};
    },update:drag,
    draw(c,s,p,w,h){
      const x=s.x??(320+255*Math.sin(s.t*1.45));
      if(s.bins!==p.bins){s.groups=split(s.items,p.bins);s.bins=p.bins;}
      const panels=s.groups.map((list,i)=>panel(i?'Cut where the cost is lowest':'Cut into equal halves',s.said[i],i?'big boxes are hit often, so they should hold few cubes':'the large box is hit often, and every hit tests half of the cubes',!!i));
      U.clear(c,h);
      U.lanes(c,h,panels,(g,w,h,i)=>{
        U.gridBg(g,w,h,20);
        const root=bounds(s.items);
        const cost=s.groups[i].reduce((n,b)=>n+b.area*b.list.length/root.area,0);
        let all=0;
        for(let at=root.x;at<root.x+root.w;at++)for(const b of s.groups[i])if(at>=b.x&&at<=b.x+b.w)all+=b.list.length;
        U.text(g,'estimated cost '+cost.toFixed(1),320,48,C.ink,13,'center');
        let tests=0;
        s.groups[i].forEach(({x:x0,y,w,h,list},k)=>{
          const inside=x>=x0&&x<=x0+w, col=k?C.info:C.accent;
          g.strokeStyle=col;g.lineWidth=inside?3:1;g.strokeRect(x0,y,w,h);
          U.tag(g,x0+w/2,175,list.length+(inside?' tested':' skipped'),col);
          if(inside){tests+=list.length;rect(g,x0,y,w,h,col+'22');}
          for(const a of list){
            const hit=inside&&Math.abs(a.x-x)<=5;
            rect(g,a.x-5,a.y-5,10,10,hit?C.yellow:inside?col:col+'77');
            rect(g,a.x-5,a.y+2,10,3,C.bg+'55');
          }
        });
        rect(g,x-1,56,2,106,C.yellow);point(g,x,57,C.yellow);
        U.glow(g,x,109,40,C.yellow,.2);
        panels[i].verdict=s.said[i]=(all/root.w).toFixed(1)+' tests on average · this ray '+tests;
      });
    }
  });

  // A stationary receiver grid permits exact reprojection. Only the lamp moves.
  // All proposals have support everywhere. Re-evaluate the old winner at the new time.
  define('restir',{
    h:312,tip:'Drag the bright source along the arcade',
    hint:'A row of lamps lights a floor, and one of them is very bright. Every pixel may test only one lamp for shadow. On the left it picks any lamp, so most pixels test a weak one and the picture is grainy. On the right it weighs several lamps, keeps the best pick and compares it with the one from the last frame. Turn the reuse off and the grain comes back.',
    params:[slider('m','Fresh candidates',1,16,6),toggle('reuse','Temporal reuse',true)],
    init(){
      const lights=Array.from({length:32},(_,i)=>({x:2+2.45*i,power:i%4===0?1:.13}));
      return {t:0,r:U.rng(112),lights,history:[],images:[tile(80,64),tile(80,64)]};
    },update:drag,
    draw(c,s,p,w,h){
      const {lights,r,history}=s;
      lights[15].x=s.x==null?40+motion(s)*33:clamp((s.x%320)/4,2,78); lights[15].power=9;
      const out=s.images.map(g=>g.createImageData(80,64));
      const target=(i,x,y)=>lights[i].power/(18+(lights[i].x-x)**2+y*y);
      for(let n=0;n<80*64;n++){
        const x=n%80,y=(n/80|0)+1;
        let sum=0,id=0,m=p.m;
        for(let k=0;k<p.m;k++){
          const i=r()*32|0,weight=target(i,x,y)*32;
          sum+=weight;if(r()*sum<weight)id=i;
        }
        const old=history[n];
        if(p.reuse&&old){
          const count=Math.min(old.m,8*p.m),weight=target(old.id,x,y)*old.W*count;
          sum+=weight;m+=count;if(r()*sum<weight)id=old.id;
        }
        history[n]={id,m,W:sum/(m*target(id,x,y))};
        for(let k=0;k<2;k++){
          const i=k?id:r()*32|0, lx=lights[i].x;
          const blocked=y>17&&Math.abs(x+(lx-x)*17/y-40)<7;
          const light=blocked?0:85*(k?sum/m:32*target(i,x,y));
          const a=light/(1+light),data=out[k].data;
          data[n*4]=14+235*a;data[n*4+1]=22+172*a;data[n*4+2]=24+92*a;data[n*4+3]=255;
        }
      }
      U.pair(c,h,[panel('Pick any lamp','1 lamp looked at · 1 shadow test','Most pixels test a weak lamp and miss the bright one.',false),panel('Keep the best pick',history[0].m+' lamps looked at · 1 shadow test','The pick stands for all the lamps it was compared with, so the average stays right.',true)],(g,w,t,b,i)=>{
        s.images[i].putImageData(out[i],0,0);U.blit(g,s.images[i].canvas,0,t,w,b-t);
        rect(g,132,t+64,56,7,C.bg);
        lights.forEach(l=>rect(g,l.x*4-2,t,4,6,l.power>=1?C.ink:C.line));
        point(g,lights[15].x*4,t+6,C.yellow);
      });
    }
  });
})();
