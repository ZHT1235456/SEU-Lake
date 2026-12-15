varying vec4 course;
varying vec3 pointOnRim;
uniform sampler2D quarry;
uniform vec4 sectionDimensions;
float slabVariation(vec2 id){
  return fract(52.982*fract(dot(id,vec2(.06711,.00584))));
}
// Footprint-filtered joints. Distances are measured before taking fract.
float gapLine(float d,float period,float width) {
  float aa=max(fwidth(d),.0001);
  float g=abs(fract(d/period+.5)-.5)*period;
  return (1.-smoothstep(width-.5*aa,width+.5*aa,g))*min(1.,width*2./aa);
}
vec3 stoneTint(){
  float s=course.x, d=course.y, group=course.z, t=course.w;
  float y=pointOnRim.y;
  float cap=sectionDimensions.x,drain=sectionDimensions.z;
  vec2 p=vec2(s,d+.64*y);
  // Stones have fine mineral flecks, mottled patches and capillary stains.
  vec3 grain=texture2D(quarry,p*vec2(.65,.93)).rgb-.5;
  vec3 cloud=texture2D(quarry,p*vec2(.089,.143)).rgb-.5;
  float patina=texture2D(quarry,p*vec2(.024,.065)).g;
  // Stone contains a second, much finer aggregate than the clouding.
  float grit=texture2D(quarry,p*vec2(1.031,1.85)).r-.5;
  float light=1.+.49*grit+.48*grain.r+.17*grain.g+.135*cloud.b+.14*cloud.g+.135*(patina-.5);
  float seam=0.;
  float tone=0.;
  float grime=0.;
  float bloom=0.;
  if(group<.5){
    // The large forecourt is laid in straight, half-bond courses.
    vec2 q=pointOnRim.xz;
    float row=floor(q.y/.44);
    float x=q.x+.44*mod(row,2.);
    tone=slabVariation(vec2(floor(x/.88),row))-.5;
    seam=max(gapLine(x,.88,.004),gapLine(q.y,.44,.004));
    light+=.17*tone-.085*step(.64,abs(sin(q.y*.56)))*smoothstep(.38,.55,patina);
  } else if(group<2.5){
    // Treads, shadow of the nosing and the run-off below individual joints.
    float level=round(d/sectionDimensions.w-(group<1.5?t:0.));
    float x=s+.43*mod(level,2.);
    seam=gapLine(x,.94,.006);
    tone=slabVariation(vec2(floor(x/.94),level))-.5;
    light+=.24*tone;
    float drips=smoothstep(-.2,.36,cloud.g-.58*grain.g+.29*grain.r);
    grime+=.105*drips+gapLine(x,.94,.041)*.16*drips;
    float streaks=smoothstep(.2,.44,texture2D(quarry,vec2(s*.37,.31*y)).b);
    if(group>1.5){
      grime+=.51*smoothstep(.43,1.,t)+.25*(1.-t)+.16*streaks;
      grime+=.25*gapLine(x,.94,.021);
    }else{
      grime+=.34*smoothstep(.76,1.,t)+.13*streaks;
      bloom=.14*(1.-smoothstep(0.,.095,t));
    }
    grime+=.56*(1.-smoothstep(.18,.48,y+.044*grain.b));
  } else if(group<3.5){
    // Short radial blocks catch the light on the lake side.
    tone=slabVariation(vec2(floor(s/.36),.71))-.5;
    seam=gapLine(s,.36,.005);
    light+=.26*tone;
    grime+=.25*(1.-smoothstep(0.,.11,d))+.18*smoothstep(cap-.13,cap,d);
    grime+=.49*smoothstep(.53,.79,cloud.b+grain.g*.27+patina*.74);
    float stain=smoothstep(.17,.75,cloud.g+cloud.b*.5-.41*grain.r+.39);
    grime+=.38*stain*(1.-smoothstep(-.015,.15,d+.063*grain.g));
    bloom=.24*smoothstep(.21,.48,cloud.g+grain.b*.25);
  } else if(group<5.5){
    float unit=(drain-cap)/8.;
    float row=floor((d-cap)/unit);
    float x=s+mod(row,2.)*.225;
    tone=slabVariation(vec2(floor(x/.45),row))-.5;
    seam=max(gapLine(x,.45,.0035),gapLine(d-cap,unit,.0035));
    light+=.14*tone+.08*cloud.g;
    grime+=.36*(1.-smoothstep(cap,cap+.14,d+grain.b*.08));
    // Streaks follow the direction of traffic, grime collects in the joints.
    vec3 marks=texture2D(quarry,vec2(.082*s,1.02*d)).rgb-.5;
    float streak=clamp(.52+marks.g+.76*marks.b+.25*grain.g,0.,1.);
    grime+=.14*streak+.27*streak*gapLine(x,.45,.014);
    grime+=.19*smoothstep(.18,.54,cloud.b+marks.b+grain.g*.34);
    grime+=.135*(1.-smoothstep(.018,.077,abs(d-drain+.39+grain.g*.035)));
    light+=.19*marks.g;
    // Inlaid narrow line along the middle of the walk.
    float stripe=abs(d-sectionDimensions.y);
    float inlay=1.-smoothstep(.046,.057,stripe);
    light+=.32*inlay;
    grime+=.19*(1.-inlay)*(1.-smoothstep(.072,.127,stripe))*(.49+streak);
    grime*=1.-.64*inlay;
    seam*=1.-.71*inlay;
    if(group>4.5){
      vec2 grid=vec2(s,d-drain);
      vec2 cell=fract(grid/.1467)-.5;
      float aa=max(fwidth(grid.x),fwidth(grid.y))/.1467;
      float holes=(1.-smoothstep(.117-.45*aa,.117+.45*aa,length(cell)))*(1.-smoothstep(.12,.65,aa));
      light+=.09;
      grime+=.87*holes;
      seam=max(gapLine(s,.7335,.004),1.-smoothstep(.006,.018,min(t,1.-t)));
    }
  } else if(group<6.5){
    seam=max(gapLine(s,.92,.005),gapLine(y,.31,.007));
    grime=.34+.46*(1.-smoothstep(.05,.32,y+.13*cloud.g));
  }else if(group>7.5){
    float turf=.82+grain.r*.72+grain.g*.41+cloud.g*.27+cloud.b*.18;
    float low=smoothstep(0.,.36,abs(d-37.52))*smoothstep(0.,.48,abs(d-42.66));
    return vec3(turf*(.63+.37*low));
  }else{
    seam=gapLine(s,.94,.005);
  }
  float shade=clamp(light+.16*grain.b+bloom,.35,1.65)*(1.-min(.91,grime))*(1.-.72*seam);
  return vec3(shade)*(vec3(1.)+tone*vec3(.069,.031,-.026));
}
