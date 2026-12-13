varying vec3 v;
 uniform vec3 sun,climate;
 float hash(vec2 p){return fract(sin(dot(mod(p,500.),vec2(43.1,117.7)))*4375.5);}
 float noise(vec2 p){vec2 t=fract(p);t=t*t*(3.-2.*t);vec2 i=floor(p);
 return mix(mix(hash(i),hash(i+vec2(1,0)),t.x),mix(hash(i+vec2(0,1)),hash(i+1.),t.x),t.y);}
 void main(){
 vec3 d=normalize(v-cameraPosition);float h=max(0.,d.y);
 float a=distance(d,sun);
 vec3 c=mix(vec3(1.,.71,.45),vec3(.13,.39,.62),smoothstep(0.,.46,h));
 c=mix(c,vec3(.035,.16,.34),smoothstep(.35,1.,h));
 vec2 uv=d.xz/max(.045,h)*vec2(1.3,3.);
 float f=.55*noise(uv)+.25*noise(uv*2.17)+.13*noise(uv*4.2)+.07*noise(uv*9.);
 c=mix(c,vec3(1.,.86,.74),smoothstep(.54,.8,f)*smoothstep(.06,.24,h)*.55);
 c+=vec3(1.,.56,.20)*(.52*exp(-a*4.)+1.65*exp(-a*28.));
 c+=vec3(4.,3.7,2.5)*(1.-smoothstep(.023,.025,a));
 c=mix(c,mix(vec3(.68,.81,.92),vec3(.055,.27,.65),smoothstep(.01,.8,h))+.42*pow(f,5.)+vec3(5.)*(1.-smoothstep(.016,.021,a)),climate.z);
 c=mix(c,vec3(.32,.39,.44)*(.46+f),climate.y);
 c=mix(mix(vec3(.023,.041,.078),vec3(.002,.006,.019),smoothstep(.0,.55,h)),c,climate.x);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }