shader_type spatial;
render_mode unshaded;
uniform vec3 tint=vec3(1.);
uniform bool ocean=false;
uniform int region=0;
varying float altitude;
varying vec2 p;
void vertex(){altitude=VERTEX.y;p=(MODEL_MATRIX*vec4(VERTEX,1.)).xz-vec2(3.,21.);}
void fragment(){
 float d=p.x+110.-2.*cos(p.y*.21)+1.4*sin(p.y*.37);
 float noise=sin(p.x*1.7+p.y)*cos(p.y*1.42)+.37*sin(p.y*6.2+p.x*4.2);
 vec3 color;
 if(region==1){
   float path=abs(p.x-8.*sin((p.y+55.)*.115));
   float shade=clamp(.55+noise*.085+.18*sin(p.x*.37+p.y*.24),0.,1.);
   vec3 slate=mix(vec3(.24,.18,.31),vec3(.72,.61,.64),shade);
   color=mix(vec3(.29,.42,.31),slate,smoothstep(3.,9.,altitude+noise));
   color=mix(color,vec3(.86,.71,.57),.75*(1.-smoothstep(.6,1.8,path+noise*.27)));
   color=mix(color,mix(vec3(.69,.77,.91),vec3(1.,.97,.94),shade),smoothstep(11.,14.,altitude+noise*.65));
 }else if(region==2){
   float path=abs(p.y-6.*sin(p.x*.12));
   float sun=.5+.24*sin(p.x*.21+p.y*.16)+.19*cos(p.y*.53)+noise*.06;
   color=mix(vec3(.36,.49,.24),vec3(.95,.74,.36),sun);
   color=mix(color,vec3(.86,.65,.44),1.-smoothstep(.68,1.46,path+noise*.24));
 }else if(ocean){
   float ripple=sin(p.x*9.+sin(p.y*3.+TIME)*1.2+TIME*2.);
   float crest=sin(d*2.8-TIME*1.55+noise*.3);
   float foam=smoothstep(.78,1.,crest)*(1.-smoothstep(0.,8.,-d));
   color=mix(vec3(.10,.37,.52),vec3(.32,.79,.77),smoothstep(-20.,0.,d));
   color+=.037*ripple+.027*noise;
   color=mix(color,vec3(.97,1.,.97),foam*.85+.45*smoothstep(1.85,2.,ripple+cos(p.y*7.+TIME)));
 }else{
   float path=min(abs(p.y-4.-5.*sin((p.x+45.)*.155)),min(abs(p.y+13.+5.*cos(p.x*.15)),abs(p.x+72.-3.*sin(p.y*.22))));
   float light=.5+.25*sin(p.x*.75+p.y*.35)+.25*cos(p.y*.69-p.x*.62);
   color=mix(vec3(.17,.30,.23),vec3(.51,.61,.28),light);
   color=mix(color,vec3(.69,.53,.35),1.-smoothstep(.68,1.5,path+noise*.18));
   color=mix(vec3(.99,.83,.64),color,smoothstep(7.,12.,d+noise*.55));
   color+=.024*noise+.013*sin(p.y*4.+p.x*3.+noise);
 }
 ALBEDO=color*tint;
}
