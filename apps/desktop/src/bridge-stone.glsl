uniform sampler2D quarry;
varying vec4 course;
varying float halfWidth;
float joint(float u,float pitch,float w){
  float aa=max(.0002,fwidth(u));
  float g=abs(fract(u/pitch+.5)-.5)*pitch;
  return (1.-smoothstep(w-.5*aa,w+.5*aa,g))*min(1.,2.*w/aa);
}
float blockTone(vec2 tile){
  return fract(52.982*fract(dot(tile,vec2(.06711,.00584))))-.5;
}
vec3 bridgeColor(){
  float s=course.x,l=course.y,h=course.z,kind=course.w;
  vec2 uv=kind<1.5?vec2(l,s):vec2(s+.9*l,h);
  vec3 gravel=texture2D(quarry,uv*vec2(.85,1.22)).rgb-.5;
  vec3 weather=texture2D(quarry,uv*vec2(.183,.119)).rgb-.5;
  float dirt=texture2D(quarry,uv*.045).g-.5;
  float shade=1.+dot(gravel,vec3(.62,.18,.19))+.17*weather.g+.15*weather.b;
  vec3 tint=vec3(1.);
  if(kind<.5){
    // Pale ashlar, offset half a block. A single charcoal strip runs
    // down the middle and thin ochre lines stop short of the stones.
    float row=floor(s/.36);
    float x=l+.36*mod(row,2.);
    float gap=max(joint(x,.72,.003),joint(s,.36,.0036));
    float trim=halfWidth-abs(l);
    float stripe=1.-smoothstep(.168,.185,abs(l));
    float wet=clamp(.44+weather.g+.37*weather.b+.5*dirt,0.,1.);
    shade*=1.+.128*blockTone(vec2(row,floor(x/.72)))-.21*wet;
    shade*=1.-.58*gap;
    shade*=1.-.17*(1.-smoothstep(.19,.39,trim));
    tint=mix(tint,vec3(.46,.51,.54),stripe);
    tint=mix(tint,vec3(1.24,.85,.28),(1.-smoothstep(.036,.046,abs(trim-.32)))*(.83+.21*gravel.b));
  }else if(kind<1.5){
    // Fine aggregate in the oxide red footpath.
    shade*=1.+gravel.r*.55+weather.b*.18-.07*joint(s,2.5,.005);
    tint*=1.-.32*(1.-smoothstep(.12,.3,halfWidth-abs(l)));
  }else if(kind<3.5){
    float dark=1.-smoothstep(.01,.21,abs(fract(s/.92+.5)-.5));
    float run=texture2D(quarry,vec2(s*.29,h*.038)).g;
    float stains=clamp(.45+.51*dirt+.67*weather.g+.47*gravel.b+.65*(run-.5),0.,1.);
    shade*=1.+.31*blockTone(vec2(floor(s/.92),.1))+.59*weather.b-.41*stains;
    shade*=1.-.62*joint(s,.92,.008)-.16*dark;
    // Salt on individual lower corners, kept away from the upper nosing.
    float salt=smoothstep(.51,.85,stains+gravel.g*.32+.21*dark)*(1.-smoothstep(.71,1.04,h));
    tint+=vec3(1.5,1.19,.93)*salt;
  }else if(kind<4.5){
    shade*=.44;
  }else{
    float courseY=floor(h/.257);
    float x=uv.x+.41*mod(courseY,2.);
    float seam=kind<5.5?max(joint(x,.82,.006),joint(h,.257,.005)):0.;
    shade*=.67+.29*weather.g+.41*gravel.b+.31*weather.b+.17*dirt;
    shade*=1.-.52*seam+.19*blockTone(vec2(floor(x/.82),courseY));
    shade*=.42+.58*smoothstep(.03,.27,h+.047*gravel.g);
    if(kind>5.5){
      float stain=texture2D(quarry,uv*vec2(.49,.163)).b;
      tint+=vec3(.91,.94,.94)*smoothstep(.52,.81,stain+gravel.g*.33);
    }
  }
  return tint*clamp(shade,.12,1.65);
}
