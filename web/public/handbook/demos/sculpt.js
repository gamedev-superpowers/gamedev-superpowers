// Models written as distance functions, for demos where a small lit object has to look good from one camera.
// Sculpt.make() finds the surface once and keeps its position and normal in two textures, so that moving a lamp or
// changing a material costs one pass of shading and not another search.
//   const pot = Sculpt.make('pot', { eye, at, zoom, scene, shade, back })
//   pot.draw(ctx, x, y, w, h, { uniforms for shade and back }, pose)
// scene: GLSL `vec2 scene(vec3 p)` that returns distance and material number. `pose` (a vec4 uniform) may move parts of it.
// shade: GLSL `vec3 shade(vec3 p, vec3 n, float m, float ao, vec3 v)` in linear light, back: `vec3 back(vec2 q, vec3 d)`.
(() => {
  const { FX } = Demo;
  const SHAPES = `
uniform vec3 eye, at; uniform float zoom; uniform vec4 pose;
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float sx(float a,float b,float k){return -sm(-a,-b,k);}
float ball(vec3 p,float r){return length(p)-r;}
float egg(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/max(b,1e-4);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float rod(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(r1,r2,h);}
float ring(vec3 p,float R,float r){return length(vec2(length(p.xz)-R,p.y))-r;}
float tube(vec3 p,float r,float h,float e){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h)+e;return min(max(d.x,d.y),0.)+length(max(d,0.))-e;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 both(vec2 a,vec2 b){return a.x<b.x?a:b;}
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .5*vn(p)+.25*vn(p*2.03)+.15*vn(p*4.1)+.1*vn(p*8.3);}
vec3 ray(vec2 q){vec3 f=normalize(at-eye),r=normalize(cross(f,vec3(0,1,0)));return normalize(f*zoom+r*q.x+cross(r,f)*q.y);}
`;
  const LIGHT = `
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 enc(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
float ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.14159265*d*d);}
float smith(float nl,float nv,float a){float a2=a*a;return .5/max(1e-4,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));}
vec3 fres(vec3 f0,float c){return f0+(1.-f0)*pow(1.-clamp(c,0.,1.),5.);}
// What one light returns: color, roughness and metalness as in the maps of an engine.
vec3 lit(vec3 n,vec3 v,vec3 l,vec3 base,float rough,float metal){
  float nl=max(dot(n,l),0.),nv=max(dot(n,v),.001);vec3 h=normalize(l+v);float a=max(rough*rough,.002);
  vec3 f=fres(mix(vec3(.04),base,metal),dot(v,h));
  return ((1.-metal)*(1.-f)*base/3.14159265+f*ggx(max(dot(n,h),0.),a)*smith(nl,nv,a))*nl;
}
// A fit of the two numbers that scale a surrounding light (Karis, 2014).
vec3 around(vec3 f0,float rough,float nv){vec4 r=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;vec2 k=vec2(-1.04,1.04)*a+r.zw;return f0*k.x+k.y;}
`;
  const MARCH = (scene) => `${SHAPES}${scene}
void main(){
  vec2 q=(uv*2.-1.)*vec2(res.x/res.y,1.);vec3 d=ray(q);float t=.2;vec2 s;bool hit=false;
  for(int i=0;i<150;i++){s=scene(eye+d*t);if(s.x<.0007*t){hit=true;break;}t+=s.x*.8;if(t>14.)break;}
  if(!hit){o=vec4(0.);return;}
  o=vec4(eye+d*t,1.+s.y);
}`;
  const NORMAL = (scene) => `uniform sampler2D spot;${SHAPES}${scene}
void main(){
  vec4 g=texelFetch(spot,ivec2(gl_FragCoord.xy),0);if(g.a<.5){o=vec4(0.);return;}
  // One loop over all nine probes, so that the compiler sees the model once: it pastes in a copy for each call.
  vec3 p=g.xyz,n=vec3(0.);float ao=0.,k=1.,r=0.;
  for(int i=0;i<9;i++){
    vec3 at9;if(i<4)at9=(vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))*2.-1.)*.00092;
    else{if(i==4)n=normalize(n);float j=float(i-3);r=.01575*j*j+.02;at9=n*r;}
    float s=scene(p+at9).x;
    if(i<4)n+=at9*s;else{ao+=(r-s)*k;k*=.72;}
  }
  o=vec4(n,clamp(1.-2.2*ao,.05,1.));
}`;
  const PAINT = (o) => `uniform sampler2D spot, facing;${SHAPES}${LIGHT}${o.scene}
${o.shade}
${o.back}
vec3 film(vec3 c){return enc((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14));}
void main(){
  // Four samples for each pixel, shown before they are averaged, or a bright glint would eat the edge around it.
  vec2 size=vec2(textureSize(spot,0));vec3 sum=vec3(0.);
  for(int i=0;i<4;i++){
    ivec2 at4=ivec2(gl_FragCoord.xy)*2+ivec2(i&1,i>>1);
    vec4 g=texelFetch(spot,at4,0);vec2 q=((vec2(at4)+.5)/size*2.-1.)*vec2(size.x/size.y,1.);vec3 d=ray(q);
    if(g.a<.5)sum+=film(back(q,d));
    else{vec4 f=texelFetch(facing,at4,0);sum+=film(shade(g.xyz,normalize(f.xyz),g.a-1.,f.a,-d));}
  }
  o=vec4(sum*.25,1.);
}`;

  function make(key, o) {
    const look = { eye: o.eye, at: o.at, zoom: o.zoom };
    let was = '';
    return {
      look,
      // Where a point of the model lands inside a w x h picture.
      place(p, w, h) {
        const sub = (a, b) => a.map((v, k) => v - b[k]), unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
        const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0);
        const f = unit(sub(look.at, look.eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), d = sub(p, look.eye), z = dot(d, f);
        return [w / 2 + (dot(d, r) / z) * look.zoom * h / 2, h / 2 - (dot(d, u) / z) * look.zoom * h / 2, z];
      },
      // Draws into ctx. Everything with the same pose and size shares one search for the surface.
      draw(ctx, x, y, w, h, uniforms, pose = [0, 0, 0, 0]) {
        if (!FX.init()) return FX.none(ctx, w, h);
        const scale = Math.min(2, ctx.getTransform().a || 1), pw = Math.round(w * scale), ph = Math.round(h * scale);
        const march = FX.program(`${key}:march`, MARCH(o.scene)), normal = FX.program(`${key}:normal`, NORMAL(o.scene)), paint = FX.program(`${key}:paint`, PAINT(o));
        const spot = FX.target('sculpt:spot', pw * 2, ph * 2), facing = FX.target('sculpt:facing', pw * 2, ph * 2);
        const now = [key, pw, ph, look.eye, look.at, look.zoom, pose].join();
        if (Sculpt.holds !== now || was !== now) {
          FX.pass(march, { ...look, pose }, spot, pw * 2, ph * 2);
          FX.pass(normal, { ...look, pose, spot }, facing, pw * 2, ph * 2);
          // Until all shaders are ready the passes above did nothing.
          if (march.loc && normal.loc) Sculpt.holds = was = now;
        }
        FX.pass(paint, { ...look, pose, spot, facing, ...uniforms }, null, pw, ph);
        FX.copy(ctx, pw, ph, x, y, w, h);
      },
    };
  }
  const Sculpt = Demo.Sculpt = { make, holds: '', color: (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) };
})();
