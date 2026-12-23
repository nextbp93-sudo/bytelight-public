shader_type spatial;
render_mode unshaded;
uniform vec3 tint=vec3(1.);
uniform bool ocean=false;
varying vec2 p;
void vertex(){p=(MODEL_MATRIX*vec4(VERTEX,1.)).xz-vec2(3.,21.);}
void fragment(){
 float d=p.x+110.-2.*cos(p.y*.21)+1.4*sin(p.y*.37);
 float noise=sin(p.x*1.7+p.y)*cos(p.y*1.42)+.37*sin(p.y*6.2+p.x*4.2);
 vec3 color;
 if(ocean){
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
   color+=.024*noise+.012*sin(p.y*50.+p.x*32.);
 }
 ALBEDO=color*tint;
}
