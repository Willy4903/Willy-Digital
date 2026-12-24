/* Esculturas de los seis pilotos para herramientas/retratos.html.
 * def: constantes de cámara, pelaje y mirada. glsl: forma (mapa), dirección del
 * pelo (peine), color de la piel (piel) y materiales (sombrear). Y arriba, Z al frente. */
'use strict';
const SIN_EFECTO = 'vec3 efecto(vec3 c,vec2 uv,float t,vec3 ro,vec3 rd){return c;}';
const CUERO = 'vec3 cuero(vec3 p,vec3 v,vec3 al){vec3 n=nor(p,.004);float a=fbm(p*26.),b=fbm(p*26.+vec3(.05,0,0)),c=fbm(p*26.+vec3(0,.05,0));n=normalize(n+vec3(a-b,a-c,0.)*1.1);float g=fbm(p*3.);return pbr(p,n,v,al*(.55+.8*g)+vec3(.12,.1,.08)*smoothstep(.62,.8,fbm(p*9.)),.38+.25*g,0.);}';
const METAL = 'vec3 metal(vec3 p,vec3 v,vec3 al,vec3 ox,float des){vec3 n=nor(p,.003);float a=fbm(p*5.),r=smoothstep(.5-des*.25,.72-des*.2,a+.25*fbm(p*22.)-.12);float s=ns(vec3(p.x*6.,p.y*70.,p.z*6.));n=normalize(n+(vec3(ns(p*60.),ns(p*60.+3.),ns(p*60.+7.))-.5)*(.05+.35*r));float ra=smoothstep(.93,.99,ns(vec3(p.x*30.+p.y*22.,p.y*3.,p.z*4.)));al=mix(al*(.8+.3*s),ox*(.5+.9*fbm(p*16.)),r);return pbr(p,n,v,al+ra*.25,mix(.3+.12*s,.85,r),1.-r);}';

window.ESCULTURAS = {
  /* Zorra andina: hocico largo, cicatriz, casaca de cuero con faja tejida */
  killa: {
    tinte: [1, .36, .1],
    def: '#define PELO .07\n#define DENS vec3(74.)\n#define CAMZ 5.6\n#define CAMX 0.\n#define CAMY .02\n#define MIRA vec3(.22,-.02,1.)\n#define IRIS 1.12\n',
    glsl: `
vec3 cab(vec3 p){p.y-=.02;p.xz*=rot(.45);p.yz*=rot(-.1);p.xy*=rot(.05);return p;}
vec2 mapa(vec3 w){vec3 p=cab(w),s=vec3(abs(p.x),p.yz);
 float d=eli(p-vec3(0,.2,-.12),vec3(.62,.56,.68));d=smin(d,eli(s-vec3(.4,-.12,.0),vec3(.34,.36,.42)),.25);
 d=smin(d,cono(p,vec3(0,-.08,.42),vec3(0,-.23,1.16),.29,.115),.22);d=smin(d,cono(p,vec3(0,-.36,.3),vec3(0,-.4,1.0),.2,.075),.05);
 d=smin(d,cono(s,vec3(.12,.27,.52),vec3(.42,.36,.36),.1,.07),.14);
 vec3 o=vec3(.27,.13,.5);d=smax(d,-(length(s-o-vec3(.0,0,.03))-.155),.07);
 vec3 e=s-vec3(.44,.62,-.12);e.xy*=rot(.24);e.xz*=rot(-.35);float an=mix(.3,.02,clamp(e.y/.92,0.,1.));float or=max(eli(e-vec3(0,.28,0),vec3(.36,.6,.14)),length(e.xz*vec2(1,1.6))-an*1.15-.03);
 or=smax(or,-eli(e-vec3(0,.27,.14),vec3(.23,.46,.13)),.04);
 if(p.x>0.)or=smax(or,-(length(e-vec3(.24,.62,0))-.12),.02);
 d=smin(d,or,.1);
 d=smin(d,cono(w,vec3(0,-.3,-.25),vec3(0,-1.15,-.2),.4,.5),.3);
 float fr=smoothstep(.55,1.15,p.z);d+=.035*fr*0.;
 vec2 r=vec2(d-FH*mix(1.,.25,smoothstep(.5,1.,p.z)),1.);
 float lid=parpado(s,o,.15,.16,.5,.6);r=un(r,vec2(lid,3.));r=un(r,vec2(length(s-o)-.15,2.));
 float na=eli(p-vec3(0,-.165,1.27),vec3(.105,.08,.075));na=smax(na,-(length(s-vec3(.055,-.17,1.34))-.028),.02);r=un(r,vec2(na,3.));
 float co=cono(s,vec3(.115,-.32,.98),vec3(.115,-.44,1.0),.026,.004);r=un(r,vec2(co,10.));
 vec3 b=w-vec3(0,-2.05,-.3);float tr=eli(b,vec3(1.45,.98,.72));vec3 sb=vec3(abs(b.x),b.yz);
 float cu=max(abs(length(vec2(w.x*.86,w.z+.2))-.66-.18*(w.y+1.2))-.05,abs(w.y+1.16-.25*w.z*-1.)-.34);cu=smax(cu,-(abs(w.x)-.0-(w.y+1.55)*.55*step(0.,w.z)-step(w.z,0.)*-9.),.04);
 tr=smin(tr,cu-.02,.08);tr+=.012*sin(b.y*17.+sin(b.x*5.)*2.)*smoothstep(.5,1.2,abs(b.x));r=un(r,vec2(tr*.8,4.));
 return r;}
vec3 peine(vec3 w){vec3 p=cab(w);vec3 g=vec3(sign(p.x)*.35,-.35,-1.);g=mix(g,vec3(sign(p.x)*.2,1.,-.1),smoothstep(.5,.8,p.y));g=mix(g,vec3(p.x*.4,-1.,.1),smoothstep(-.3,-.8,w.y));g.xz*=rot(-.45);return normalize(g);}
vec3 piel(vec3 w){vec3 p=cab(w);float n=fbm(p*9.)*.12;vec3 o=mix(vec3(.62,.16,.025),vec3(.8,.3,.06),fbm(p*5.));o*=mix(1.,.45,smoothstep(.2,.8,p.y-.35*p.z)*smoothstep(.75,.55,p.y)*.5);
 vec3 bl=vec3(.86,.78,.66);float m=smoothstep(.03,-.06,p.y+.13+n-.1*p.z+.12*smoothstep(.2,.45,abs(p.x)));m=max(m,smoothstep(-.4,-.55,w.y+n));vec3 c=mix(o,bl,m);
 c=mix(c,vec3(.05,.025,.02),smoothstep(.95,1.35,p.y+n));float li=smoothstep(.07,.02,abs(p.y-.05+.16*(p.z-.9)+n*.5))*smoothstep(.45,.6,p.z)*smoothstep(.95,.7,p.z)*smoothstep(.12,.2,abs(p.x));c=mix(c,vec3(.06,.025,.02),li*.8);
 float ci=smoothstep(.03,.012,abs((p.x+.36)+(p.y-.1)*.3))*step(-.22,p.y)*step(p.y,.42)*step(0.,p.z);return mix(c,vec3(.45,.17,.13),ci*.85);}
${CUERO}
vec3 sombrear(vec3 p,vec3 rd,vec3 v,int m){vec3 n=nor(p,.004);if(m==1)return pelo(p,rd,nor(p,.02));if(m==2){vec3 q=cab(p);q.x=abs(q.x);vec3 k=n;return ojo(p,k,v,vec3(1.3,.62,.05),1.);}
 if(m==3)return pbr(p,normalize(n+(vec3(ns(p*70.),ns(p*70.+4.),ns(p*70.+8.))-.5)*.3),v,vec3(.022,.016,.018),.32,0.);if(m==10)return pbr(p,n,v,vec3(.8,.74,.6),.25,0.);
 vec3 al=vec3(.05,.045,.11);float f=p.x*.8+p.y+2.05;if(f>.02&&f<.32&&p.x<-.25&&p.z>-.2){int k=int(f/.06);al=k==0?vec3(.75,.42,.04):k==1?vec3(.55,.03,.1):k==2?vec3(.02,.3,.27):k==3?vec3(.7,.6,.45):vec3(.55,.03,.1);al*=.6+.6*ns(vec3((p.x-p.y)*60.,f*90.,0.));return pbr(p,n,v,al,.8,0.);}
 return cuero(p,v,al);}
${SIN_EFECTO}` },

  /* Oso de anteojos: cabeza maciza, hocico corto, poncho pesado y soga cruzada */
  rumi: {
    tinte: [.28, .75, .22],
    def: '#define PELO .09\n#define DENS vec3(58.)\n#define CAMZ 5.8\n#define CAMX 0.\n#define CAMY -.1\n#define MIRA vec3(-.12,-.02,1.)\n#define IRIS 1.05\n',
    glsl: `
vec3 cab(vec3 p){p.y-=.0;p.xz*=rot(-.36);p.yz*=rot(-.1);return p;}
vec2 mapa(vec3 w){vec3 p=cab(w),s=vec3(abs(p.x),p.yz);
 float d=eli(p-vec3(0,.2,-.15),vec3(.84,.72,.8));d=smin(d,eli(s-vec3(.52,-.2,.02),vec3(.44,.46,.5)),.3);
 d=smin(d,cono(p,vec3(0,-.1,.42),vec3(0,-.12,.95),.36,.235),.18);d=smin(d,cono(p,vec3(0,-.42,.3),vec3(0,-.4,.88),.26,.17),.035);
 d=smin(d,cono(s,vec3(.1,.25,.66),vec3(.52,.36,.46),.13,.12),.12);
 vec3 o=vec3(.3,.1,.66);d=smax(d,-(length(s-o-vec3(0,0,.05))-.135),.06);
 vec3 e=s-vec3(.72,.66,-.25);float or=smax(eli(e,vec3(.24,.25,.13)),-eli(e-vec3(0,-.02,.12),vec3(.15,.16,.1)),.04);d=smin(d,or,.09);
 d=smin(d,cono(w,vec3(0,-.35,-.3),vec3(0,-1.1,-.35),.68,.85),.3);
 vec2 r=vec2(d-FH*mix(1.,.35,smoothstep(.55,.95,p.z)),1.);
 r=un(r,vec2(parpado(s,o,.125,.1,.45,.5),3.));r=un(r,vec2(length(s-o)-.125,2.));
 float na=eli(p-vec3(0,-.03,1.17),vec3(.175,.115,.09));na=smax(na,-(length((s-vec3(.085,-.045,1.25))*vec3(1,1.3,1))-.042),.025);r=un(r,vec2(na,3.));
 r=un(r,vec2(cono(s,vec3(.15,-.36,1.0),vec3(.165,-.14,1.13),.05,.008),10.));
 vec3 b=w-vec3(0,-2.0,-.4);float tr=eli(b,vec3(2.0,1.12,.92));float pl=sin(b.x*7.+sin(b.y*2.)*1.5);tr+=.03*pl*smoothstep(.6,-.2,b.y);r=un(r,vec2(tr*.75,7.));
 vec3 q=b;q.xy*=rot(.72);float so=length(vec2(q.y-.3,eli(b,vec3(2.0,1.12,.92))-.04))-.085;so+=.02*sin(q.x*26.+atan(eli(b,vec3(2.0,1.12,.92))-.04,q.y-.3)*2.);r=un(r,vec2(so*.6,12.));
 return r;}
vec3 peine(vec3 w){vec3 p=cab(w);vec3 g=vec3(sign(p.x)*.5,-.45,-.9);g=mix(g,vec3(p.x*.3,-1.,.1),smoothstep(-.3,-.9,w.y));g=mix(g,vec3(p.x*.4,.6,-.8),smoothstep(.5,.9,p.y));g.xz*=rot(.36);return normalize(g);}
vec3 piel(vec3 w){vec3 p=cab(w);float n=(fbm(p*8.)-.5)*.16;vec3 c=mix(vec3(.028,.018,.014),vec3(.1,.058,.038),fbm(p*6.));vec3 cr=vec3(.68,.5,.27);
 vec2 e=vec2(abs(p.x)-.33,p.y-.13);float an=smoothstep(.09,.03,abs(length(e*vec2(1.,.95))-.3+n)-.025)*step(.1,p.z)*smoothstep(-.1,.12,e.y+e.x*.5+(p.x>0.?.1:0.));c=mix(c,cr,an*.85);
 float h=smoothstep(.76,.9,p.z+n)*smoothstep(.42,.3,abs(p.x));c=mix(c,cr*.6,h);float ga=smoothstep(-.42,-.6,p.y+n)*smoothstep(.55,.25,abs(p.x))*step(-.2,p.z);c=mix(c,cr*.6,ga*.6);
 float ci=smoothstep(.035,.014,abs((p.x-.3)-(p.y-.35)*.45))*step(.28,p.y)*step(p.y,.72)*step(0.,p.z);return mix(c,vec3(.36,.17,.14),ci);}
vec3 sombrear(vec3 p,vec3 rd,vec3 v,int m){vec3 n=nor(p,.004);if(m==1)return pelo(p,rd,nor(p,.025));if(m==2)return ojo(p,n,v,vec3(.5,.2,.05),0.);
 if(m==3)return pbr(p,normalize(n+(vec3(ns(p*60.),ns(p*60.+4.),ns(p*60.+8.))-.5)*.35),v,vec3(.02,.015,.015),.34,0.);if(m==10)return pbr(p,n,v,vec3(.72,.64,.46),.3,0.);
 if(m==12)return pbr(p,normalize(n+(vec3(ns(p*50.),ns(p*50.+4.),0.)-.5)*.5),v,vec3(.42,.27,.11)*(.5+.9*ns(p*vec3(40.,40.,10.))),.9,0.);
 float y=-(p.y+1.05+.12*p.x*p.x),f=fract(y/.62);vec3 al=vec3(.27,.018,.03);if(f<.09)al=vec3(.72,.42,.05);else if(f<.17)al=vec3(.03,.02,.035);else if(f<.42){float z=abs(fract(p.x*3.2)-.5)*.5+abs(f-.295)*1.3;z=floor(z*13.)/13.;al=z<.16?vec3(.02,.25,.16):vec3(.62,.52,.36);}else if(f<.5)al=vec3(.03,.02,.035);
 float te=ns(vec3(p.x*85.,p.y*85.,p.z*20.)),hi=sin(p.x*150.)*sin(p.y*150.);n=normalize(n+vec3(te-.5,hi*.25,0.)*.5);return pbr(p,n,v,al*(.55+.7*te),.95,0.);}
${SIN_EFECTO}` },

  /* Colibrí: plumas tornasoladas, pico de aguja y arnés de vuelo */
  wayra: {
    tinte: [.08, .72, .85],
    def: '#define PELO .035\n#define DENS vec3(60.)\n#define CAMZ 5.6\n#define ZOOM .33\n#define CAMX -.26\n#define CAMY -.02\n#define MIRA vec3(-.05,.0,1.)\n#define IRIS .95\n',
    glsl: `
vec3 cab(vec3 p){p.y-=.22;p.xz*=rot(-.98);p.yz*=rot(-.06);return p;}
vec2 mapa(vec3 w){vec3 p=cab(w),s=vec3(abs(p.x),p.yz);
 float d=eli(p-vec3(0,.12,-.1),vec3(.5,.5,.66));d=smin(d,cono(p,vec3(0,.04,.35),vec3(0,-.02,.72),.27,.08),.22);
 d=smin(d,cono(p,vec3(0,-.2,-.2),vec3(0,-1.25,-.42),.4,.62),.35);d=smin(d,cono(s,vec3(.18,.3,.38),vec3(.36,.3,.0),.07,.06),.12);
 vec3 o=vec3(.355,.12,.26);d=smax(d,-(length(s-o)-.15),.05);
 for(int i=0;i<5;i++){float f=float(i);vec3 a=vec3((f-2.)*.09,.46-.04*abs(f-2.),-.2),b=vec3((f-2.)*.17,.86-.17*abs(f-2.),-1.2+.12*abs(f-2.));d=smin(d,cono(p,a,b,.14,.015),.07);}
 vec2 r=vec2(d-FH,1.);
 r=un(r,vec2(parpado(s.zyx,o.zyx,.14,.45,.62,-.35),3.));r=un(r,vec2(length(s-o)-.146,2.));
 float pi=cono(p,vec3(0,.02,.62),vec3(0,-.13,2.35),.085,.012);pi=smax(pi,-(abs(p.y-.0+.085*(p.z-.62))-.005),.012);r=un(r,vec2(pi,3.));
 vec3 b=w-vec3(0,-2.05,-.35);float tr=eli(b,vec3(1.2,.95,.72));r=un(r,vec2(tr-FH,1.));
 float a1=max(abs(tr-.05)-.03,abs(abs(b.x+.0)-.62-.25*(b.y-.5))-.15);r=un(r,vec2(a1*.8,4.));
 vec3 h=b-vec3(0.,.62,.62);h.yz*=rot(.55);float he=cil(h.xzy,.2,.06,.02);r=un(r,vec2(he,5.));r=un(r,vec2(cil((h-vec3(0,0,.05)).xzy,.12,.03,.02),6.));
 float a2=max(abs(tr-.05)-.028,abs(b.y-.52+.1*abs(b.x))-.07);r=un(r,vec2(a2*.8,4.));
 return r;}
vec3 peine(vec3 w){vec3 p=cab(w);vec3 g=vec3(sign(p.x)*.1,-.25,-1.);if(p.y>.5)g=vec3(0,.5,-1.);if(w.y<-.35)g=vec3(p.x*.2,-1.,-.1);g.xz*=rot(.98);return normalize(g);}
vec3 piel(vec3 w){return vec3(.02,.2,.13);}
/* Pluma: escamas superpuestas con raquis y color por interferencia (cambia con el ángulo). */
vec3 pluma(vec3 p,vec3 v){vec3 q=cab(p),n=nor(p,.012),g=peine(p);bool cu=p.y<-1.1;float gar=smoothstep(.02,-.1,q.y+.16-.18*q.z)*smoothstep(-.35,.0,q.z+.25*(-q.y))*(p.y>-1.25?1.:0.);
 vec3 e=normalize(cross(n,g));g=cross(e,n);float k=cu?7.:mix(17.,12.,gar);vec2 u=vec2(atan(q.x,q.z+.12)*(.5+max(0.,-q.y)*.35)*k,(q.y>.0&&!cu?q.z*.9:q.y*1.)*k);if(cu)u=vec2(p.x,p.y+.3*p.z)*k;
 float mejor=9.;vec2 mf=vec2(0);float id=0.;for(int j=0;j<=2;j++){float fila=floor(u.y)+float(j);float ox=mod(fila,2.)*.5;float cx=floor(u.x-ox+.5)+ox;vec2 f=vec2(u.x-cx,u.y-fila);float di=length(vec2(f.x*1.05,min(f.y+.1,0.)*.62+max(f.y+.1,0.)*.3));if(di<.6&&mejor>8.){mejor=di;mf=f;id=h1(vec3(cx,fila,3.));}}
 float bar=sin((abs(mf.x)*1.6+mf.y)*46.)*.5+.5,raq=smoothstep(.05,.0,abs(mf.x)),bo=smoothstep(.6,.42,mejor);
 n=normalize(n+e*mf.x*.55-g*(mf.y)*.32+(id-.5)*.16);float nv=max(dot(n,v),0.),nl=max(dot(n,normalize(L1+v)),0.);float fa=nl*1.15+id*.12;
 vec3 ve=mix(vec3(.0,.16,.3),mix(vec3(.01,.42,.2),vec3(.2,.5,.08),smoothstep(.95,1.2,fa)),smoothstep(.45,.8,fa)),ma=mix(vec3(.13,.0,.16),mix(vec3(.85,.02,.28),vec3(.95,.12,.1),smoothstep(1.,1.25,fa)),smoothstep(.5,.85,fa));
 vec3 al=mix(ve,ma,gar);if(cu)al=mix(vec3(.015,.05,.07),vec3(.04,.2,.24),bo);if(!cu)al=mix(al,mix(vec3(.1,.01,.2),vec3(.5,.03,.3),id),smoothstep(-.55,-.85,q.z)*smoothstep(.1,.35,q.y));
 float an=smoothstep(.0,.05,abs(length(vec2(q.z-.26,q.y-.12))-.165)-.015);al=mix(vec3(.012,.02,.02),al,max(an,.0));al*=mix(.18,1.,bo)*(.72+.4*bar)*(1.-.35*raq);return pbr(p,n,v,al,.36,cu?0.:.55)*1.15;}
${CUERO}${METAL}
vec3 sombrear(vec3 p,vec3 rd,vec3 v,int m){vec3 n=nor(p,.004);if(m==1)return pluma(p,v);if(m==2){return ojo(p,n,v,vec3(.42,.14,.03),0.);}
 if(m==3)return pbr(p,normalize(n+(ns(p*vec3(30.,90.,30.))-.5)*.12),v,vec3(.03,.027,.032),.28,0.);if(m==5)return metal(p,v,vec3(.75,.5,.2),vec3(.12,.05,.02),.1);if(m==6)return vec3(.25,2.2,3.);return cuero(p,v,vec3(.12,.07,.045));}
${SIN_EFECTO}` },

  /* Carcelero mecánico: yelmo de acero gastado, un solo ojo y mandíbula de barrotes */
  grillete: {
    tinte: [.95, .12, .14],
    def: '#define CAMZ 5.9\n#define CAMX 0.\n#define CAMY -.08\n#define MIRA vec3(0,0,1)\n#define IRIS .5\n',
    glsl: `
vec3 cab(vec3 p){p.y-=.2;p.xz*=rot(.46);p.yz*=rot(.05);return p;}
vec2 mapa(vec3 w){vec3 p=cab(w),s=vec3(abs(p.x),p.yz);
 float d=caja(p-vec3(0,.1,-.05),vec3(.66,.82,.68),.16);d=smax(d,dot(s-vec3(.42,.92,0),normalize(vec3(.8,.62,0))),.05);d=smax(d,dot(s-vec3(0,-.5,.63),normalize(vec3(.3,-.55,.62)))-.12,.04);d=smax(d,dot(s-vec3(.62,-.35,.3),normalize(vec3(.8,-.45,.25)))-.05,.04);
 d=smax(d,-(abs(abs(p.y-.42)-.0)-.007),.012);d=max(d,-(caja(p-vec3(0,.2,.68),vec3(.55,.125,.24),.03)));d=max(d,-(caja(p-vec3(0,-.42,.66),vec3(.4,.27,.26),.04)));
 vec2 r=vec2(d,5.);
 float ce=caja(p-vec3(0,.36,.67),vec3(.63,.06,.1),.03);ce=min(ce,caja(s-vec3(.6,.1,.42),vec3(.09,.34,.24),.04));ce=min(ce,caja(p-vec3(0,.62,.05),vec3(.07,.5,.76),.04));r=un(r,vec2(ce,5.));
 float ba=1e3;for(int i=0;i<5;i++){float x=(float(i)-2.)*.165;ba=min(ba,cono(p,vec3(x,-.13,.67),vec3(x*.93,-.68,.62),.043,.043));}ba=min(ba,caja(p-vec3(0,-.42,.69),vec3(.4,.035,.03),.012));r=un(r,vec2(ba,5.));
 float fo=caja(p-vec3(0,-.1,.4),vec3(.55,.55,.06),.02);r=un(r,vec2(fo,4.));
 vec3 e=p-vec3(-.2,.2,.52);r=un(r,vec2(cil(e.xzy,.115,.1,.02),5.));r=un(r,vec2(length(e-vec3(0,0,.05))-.085,6.));
 for(int i=0;i<4;i++){float f=float(i);r=un(r,vec2(length(s-vec3(.52,.62-f*.0,.0)-vec3(.0,.0,.62-f*.38))-.035,5.));r=un(r,vec2(length(s-vec3(.695,.32-f*.16,.42))-.024,5.));}
 r=un(r,vec2(cil(w-vec3(0,-1.05,-.15),.42,.5,.04)+.02*step(0.,sin(w.y*34.)),4.));
 vec3 sw=vec3(abs(w.x),w.yz);vec3 b=sw-vec3(1.18,-1.35,-.25);b.xy*=rot(-.3);float ho=smax(eli(b,vec3(.78,.66,.8)),-eli(b-vec3(0,-.12,0),vec3(.7,.6,.72)),.03);ho=smax(ho,-(abs(b.y-.12)-.008),.015);r=un(r,vec2(ho,5.));
 for(int i=0;i<5;i++){float a=-.9+float(i)*.45;vec3 c=vec3(sin(a)*.72,.02,cos(a)*.76);r=un(r,vec2(length(b-c)-.05,5.));}
 float pe=caja(w-vec3(0,-2.05,-.2),vec3(1.05,.72,.62),.12);r=un(r,vec2(pe,5.));
 vec3 c=w-vec3(0,-1.22,.02);float cat=1e3;for(int i=0;i<9;i++){float a=(float(i)-4.)*.27;vec3 q=c-vec3(sin(a)*.98,-.38*cos(a),.46+cos(a)*.2);q.xy*=rot(-a*.65);if(i%2==0)q.yz*=rot(1.3);q.x-=clamp(q.x,-.07,.07);cat=min(cat,length(vec2(length(q.xy)-.085,q.z))-.034);}r=un(r,vec2(cat*.8,5.));
 return r;}
vec3 peine(vec3 p){return vec3(0,-1,0);}vec3 piel(vec3 p){return vec3(.1);}
${METAL}
vec3 sombrear(vec3 p,vec3 rd,vec3 v,int m){vec3 n=nor(p,.003);if(m==6)return vec3(7.,.3,.25)*(.35+pow(max(dot(n,v),0.),2.));if(m==4)return pbr(p,n,v,vec3(.02,.02,.024),.55,0.);vec3 q=cab(p);
 vec3 al=vec3(.42,.46,.5);float des=.45;vec3 c=metal(p,v,m==6?al:al,vec3(.2,.075,.03),des);
 if(p.y<-1.62&&abs(p.x)<1.1&&p.z>.3){float f=fract((p.x+p.y)*2.6);float d=smoothstep(.45,.6,fbm(p*8.));vec3 k=pbr(p,n,v,f<.5?vec3(.72,.4,.02):vec3(.02),.55,0.);c=mix(k,c,d*.8);}
 float gl=exp(-7.*length(q-vec3(-.2,.2,.72)));return c+vec3(.8,.02,.02)*gl;}
vec3 efecto(vec3 c,vec2 uv,float t,vec3 ro,vec3 rd){vec3 e=vec3(-.2,.2,.62);e.yz*=rot(-.05);e.xz*=rot(-.46);e.y+=.2;vec3 d=e-ro;float k=length(cross(d,rd));return c+vec3(1.,.07,.07)*(.03/(k*k*14.+.03))*.4;}` },

  /* Caldera viva: tambor de cobre remachado, dos toberas y un hogar encendido por boca */
  fumarola: {
    tinte: [1, .34, .05],
    def: '#define ZOOM .34\n#define CAMZ 6.0\n#define CAMX 0.\n#define CAMY .06\n#define MIRA vec3(0,0,1)\n#define IRIS .5\n',
    glsl: `
vec3 cab(vec3 p){p.xz*=rot(-.4);p.yz*=rot(.03);return p;}
vec2 mapa(vec3 w){vec3 p=cab(w),s=vec3(abs(p.x),p.yz);
 float d=cil(p-vec3(0,-.1,0),.86,.72,.1);d=smin(d,eli(p-vec3(0,.55,0),vec3(.84,.34,.84)),.06);
 float bo=caja(p-vec3(0,-.42,.75),vec3(.47,.2,.4),.09);d=smax(d,-bo,.03);
 vec3 o=s-vec3(.36,.2,.76);o.xy*=rot(-.38);float oj=caja(o,vec3(.2,.075,.3),.05);d=smax(d,-oj,.03);vec2 r=vec2(d,9.);
 r=un(r,vec2(min(max(abs(caja(p-vec3(0,-.42,.8),vec3(.53,.26,2.),.1))-.035,abs(p.z-.8)-.1),9.),5.));r=un(r,vec2(max(abs(caja(o,vec3(.25,.12,2.),.07))-.03,abs(o.z-.02)-.09),5.));
 float br=1e3;for(int i=0;i<6;i++){float x=(float(i)-2.5)*.16;br=min(br,cono(p,vec3(x,-.2,.84-.25*x*x),vec3(x,-.64,.84-.25*x*x),.03,.03));}r=un(r,vec2(br,5.));
 float ar=min(toro(p-vec3(0,.53,0),vec2(.87,.055)),toro(p-vec3(0,-.76,0),vec2(.87,.06)));r=un(r,vec2(ar,5.));
 float a=atan(p.x,p.z),k=PI/14.;a=mod(a+k,2.*k)-k;vec3 q=vec3(sin(a)*length(p.xz),p.y,cos(a)*length(p.xz));r=un(r,vec2(min(length(q-vec3(0,.53,.93)),length(q-vec3(0,-.76,.93)))-.04,5.));
 vec3 c=p-vec3(-.1,1.12,-.1);float ch=max(cil(c,.24,.42,.03),-cil(c-vec3(0,.3,0),.19,.4,.0));ch=min(ch,toro(c-vec3(0,.4,0),vec2(.245,.045)));r=un(r,vec2(ch,5.));
 vec3 t=p-vec3(.86,.05,.1);float tu=toro((t-vec3(0,.0,.0)).yxz.xzy.yxz,vec2(.34,.075));r=un(r,vec2(tu,9.));vec3 t2=p-vec3(-.95,-.02,.15);r=un(r,vec2(cil(t2.yxz,.2,.12,.03),5.));r=un(r,vec2(cil((t2+vec3(.11,0,0)).yxz,.15,.03,.01),11.));
 r=un(r,vec2(length(p-vec3(0,-.3,.1))-.56,6.));r=un(r,vec2(eli(s-vec3(.36,.2,.5),vec3(.24,.2,.2)),6.));
 r=un(r,vec2(cil(w-vec3(0,-1.,-.05),.5,.4,.05)+.025*sin(w.y*38.),5.));vec3 b=vec3(abs(w.x),w.yz)-vec3(0,-1.95,-.15);float cu=cil(b.xyz,1.25,.78,.35);cu=smin(cu,eli(b-vec3(1.2,.25,0),vec3(.62,.5,.6)),.12);r=un(r,vec2(cu,9.));r=un(r,vec2(toro(b-vec3(0,.68,0),vec2(.92,.08)),5.));for(int i=0;i<4;i++){float g=.25+float(i)*.36;r=un(r,vec2(length(b-vec3(sin(g)*1.24,.36,cos(g)*1.24))-.05,5.));}
 return r;}
vec3 peine(vec3 p){return vec3(0,-1,0);}vec3 piel(vec3 p){return vec3(.1);}
${METAL}
vec3 sombrear(vec3 p,vec3 rd,vec3 v,int m){vec3 q=cab(p);if(m==6){float f=fbm(vec3(q.x*5.,q.y*3.,q.z*3.)+3.);float g=smoothstep(.25,.75,f+.15);return mix(vec3(.5,.02,.0),vec3(3.2,.85,.07),g*g)*mix(.8,1.7,g);}
 if(m==11)return pbr(p,nor(p,.003),v,vec3(.75,.7,.55),.1,0.);
 vec3 c=m==9?metal(p,v,vec3(.78,.32,.14),vec3(.07,.13,.1),.28):metal(p,v,vec3(.26,.24,.24),vec3(.16,.06,.025),.5);
 float g=exp(-3.6*max(0.,length((q-vec3(0,-.42,.86))*vec3(.8,1.2,1.))-.12))+.8*exp(-7.*length(vec3(abs(q.x),q.yz)-vec3(.36,.2,.88)));float s=smoothstep(.1,-.5,q.y)*.0;return c*(1.-.55*smoothstep(.55,.0,length((q.xy-vec2(0.,-.12))*vec2(.9,1.6)))*step(0.,q.z))+vec3(.55,.12,.01)*g*.45;}
/* Humo: volumen de ruido sobre la chimenea, iluminado por el fuego desde abajo. */
vec3 efecto(vec3 c,vec2 uv,float t,vec3 ro,vec3 rd){float a=0.;vec3 h=vec3(0);for(int i=0;i<34;i++){float s=ro.z-1.+float(i)*.075;if(s>t)break;vec3 p=ro+rd*s;float y=p.y-1.42;if(y<0.)continue;float r=.2+.75*y;vec2 q=p.xz-vec2(-.05+.5*y*y+.12*sin(y*5.),-.1);float d=smoothstep(r,r*.25,length(q)+(.5-fbm(p*vec3(2.6,2.,2.6)-vec3(0,.7,0)))*1.05*r);d*=smoothstep(0.,.12,y);if(d>.01){float A=d*.26;float l=.35+.65*fbm(p*3.+L1*.3);h+=(1.-a)*A*(vec3(.3,.29,.33)*l+vec3(1.,.3,.05)*.5*exp(-3.*y));a+=(1.-a)*A;}}c=c*(1.-a)+h;
 for(int i=0;i<22;i++){float f=float(i);vec2 k=vec2(h1(vec3(f,1.,2.)),h1(vec3(f,5.,9.)))*2.-1.;float r=.0035+.006*h1(vec3(f,3.,3.));float d=length((uv-k)*vec2(1.,.6));c+=vec3(3.,.9,.1)*smoothstep(r,0.,d)+vec3(.8,.2,.02)*.00012/(d*d+.0008);}return c;}` },

  /* Baronesa: autómata de porcelana craquelada, corona de bobinas y lente de cuarzo */
  ohm: {
    tinte: [.5, .28, 1],
    def: '#define CAMZ 5.8\n#define CAMX 0.\n#define CAMY .16\n#define ZOOM .315\n#define MIRA vec3(.2,-.02,1.)\n#define IRIS .68\n',
    glsl: `
vec3 cab(vec3 p){p.y-=.05;p.xz*=rot(.4);p.yz*=rot(-.06);p.xy*=rot(-.05);return p;}
vec2 mapa(vec3 w){vec3 p=cab(w),s=vec3(abs(p.x),p.yz);
 float d=eli(p-vec3(0,.28,-.08),vec3(.55,.62,.62));d=smin(d,eli(p-vec3(0,-.12,.14),vec3(.4,.52,.42)),.3);d=smin(d,eli(s-vec3(.27,-.03,.32),vec3(.17,.12,.17)),.14);d=smin(d,eli(p-vec3(0,-.53,.36),vec3(.13,.1,.12)),.17);
 d=smin(d,cono(s,vec3(.08,.27,.51),vec3(.34,.33,.36),.045,.03),.1);vec3 o=vec3(.2,.13,.42);d=smax(d,-(length(s-o)-.13),.09);
 float na=cono(p,vec3(0,.2,.52),vec3(0,-.07,.69),.035,.058);na=smin(na,length(s-vec3(.055,-.09,.6))-.04,.05);d=smin(d,na,.07);
 float la=eli(s-vec3(.045,-.262,.55),vec3(.11,.032,.06));la=min(la,eli(p-vec3(0,-.325,.545),vec3(.105,.04,.06)));d=smin(d,eli(p-vec3(0,-.29,.47),vec3(.17,.1,.09)),.09);
 d=smax(d,-(abs(s.x-.3-.1*(p.y+.3))+max(0.,p.y+.12)*9.-.006),.01);
 vec2 r=vec2(d,8.);r=un(r,vec2(la,7.));r=un(r,vec2(parpado(s,o,.105,.2,.4,.3),8.));r=un(r,vec2(length(s-o)-.103,2.));
 vec3 le=p-vec3(.2,.13,.55);r=un(r,vec2(toro(le.xzy,vec2(.155,.026)),9.));
 float ce=1e3;{vec3 q=s-vec3(.0,.13,.42);float a=clamp((q.x-.09)/.24,0.,1.);ce=length(vec2(q.y-.145-.05*sin(a*2.6)-.03*a,q.z-.16+.18*a*a))-.012;ce=max(ce,abs(q.x-.21)-.13);}if(p.x<0.)r=un(r,vec2(ce,3.));
 r=un(r,vec2(cil(w-vec3(0,-.95,-.1),.2,.5,.03)+.018*step(0.,sin(w.y*42.)),9.));
 vec3 c=p-vec3(0,.62,-.12);c.yz*=rot(.25);r=un(r,vec2(max(abs(length(c.xz)-.52+.05*c.y)-.03,abs(c.y)-.1),9.));
 float bu=1e3,bo=1e3;for(int i=0;i<5;i++){float a=(float(i)-2.)*.62;vec3 q=c-vec3(sin(a)*.5,.1,cos(a)*.42-.02);q.xy*=rot(sin(a)*.3);float al=.36-.05*abs(float(i)-2.);bu=min(bu,cil(q-vec3(0,al,0),.075,al,.01)+.016*sin(q.y*62.));bo=min(bo,length(q-vec3(0,al*2.+.07,0))-.1);}r=un(r,vec2(bu*.8,9.));r=un(r,vec2(bo,11.));
 float ca=eli(p-vec3(0,.42,-.22),vec3(.57,.6,.56));ca=smax(ca,-(dot(p-vec3(0,.5,.22),normalize(vec3(0,-.55,.85)))),.03);ca+=.012*sin(atan(p.x,p.y)*34.);r=un(r,vec2(ca*.8,5.));
 r=un(r,vec2(cono(s,vec3(.54,-.1,-.02),vec3(.55,-.34,-.0),.035,.05),11.));
 vec3 b=w-vec3(0,-2.05,-.25);float tr=eli(b,vec3(1.35,.95,.66));vec3 sw=vec3(abs(w.x),w.yz);float y=w.y+1.35;float cu=abs(length(vec2(w.x,w.z+.12)*vec2(.82,1.))-.36-.42*y)-.028;cu=max(cu,max(-y,y-.95+.55*smoothstep(-.4,.7,w.z)*1.2));cu=max(cu,-(sw.x-.16-.05*y)*step(0.,w.z)-step(w.z,0.)*9.);tr=smin(tr,cu,.05);r=un(r,vec2(tr*.6,4.));
 r=un(r,vec2(eli(w-vec3(0,-1.22,.42),vec3(.1,.13,.06)),11.));r=un(r,vec2(eli(w-vec3(0,-1.22,.4),vec3(.14,.17,.05)),9.));
 return r;}
vec3 peine(vec3 p){return vec3(0,-1,0);}vec3 piel(vec3 p){return vec3(.1);}
${METAL}
float grieta(vec3 p){vec3 q=p*4.2+vec3(ns(p*5.),ns(p*5.+4.),ns(p*5.+8.))*1.3;vec3 i=floor(q),f=fract(q);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z);vec3 o=g+vec3(h1(i+g),h1(i+g+31.),h1(i+g+57.))-f;float d=dot(o,o);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(b)-sqrt(a);}
vec3 sombrear(vec3 p,vec3 rd,vec3 v,int m){vec3 n=nor(p,.003),q=cab(p);
 if(m==2)return ojo(p,n,v,q.x>0.?vec3(.15,1.6,2.):vec3(.42,.2,.95),0.)*(q.x>0.?1.6:1.);
 if(m==8){float g=smoothstep(.035,.008,grieta(q))*smoothstep(.42,.6,fbm(q*2.2+vec3(1.7,.4,0.))+.22*smoothstep(.0,.4,q.x));vec3 al=vec3(.8,.73,.68);al=mix(al,vec3(.72,.38,.36),.3*smoothstep(.2,.0,length(vec2(abs(q.x)-.27,q.y+.04))));vec3 o=vec3(abs(q.x)-.2,q.y-.15,0.);al=mix(al,vec3(.16,.07,.24),.85*smoothstep(.17,.08,length(o.xy*vec2(.8,1.2)))*step(.2,q.z));al=mix(al,vec3(.05,.03,.04),g);vec3 c=pbr(p,n,v,al,.22,0.);c+=al*vec3(.5,.2,.14)*.12*pow(1.-max(dot(n,v),0.),2.);return c;}
 if(m==7)return pbr(p,n,v,vec3(.28,.01,.045),.2,0.);if(m==3)return pbr(p,n,v,vec3(.03,.02,.03),.6,0.);
 if(m==9)return metal(p,v,vec3(.85,.56,.22),vec3(.1,.05,.03),.12);if(m==5)return metal(p,v,vec3(.62,.6,.68),vec3(.1,.09,.12),.05);
 if(m==11){float f=pow(1.-max(dot(n,v),0.),2.);return vec3(.35,.75,1.6)*(1.1+2.*f)+est(reflect(-v,n))*.5;}
 float w=ns(p*vec3(5.,2.,5.));vec3 al=vec3(.05,.012,.085)*(.7+.7*w);vec3 c=pbr(p,normalize(n+(ns(p*90.)-.5)*.1),v,al,.6,0.);return c+vec3(.2,.08,.34)*pow(1.-max(dot(n,v),0.),3.)*.8;}
/* Arcos eléctricos entre bobinas */
vec3 efecto(vec3 c,vec2 uv,float t,vec3 ro,vec3 rd){for(int k=0;k<4;k++){float f=float(k);float x0=-.6+f*.28,x1=x0+.3;float u=clamp((uv.x-x0)/(x1-x0),0.,1.);float y=.8+.1*sin(u*3.14)+.16*sin((x0+u*.3+.05)*2.2+1.5)*.6-.02*f+(fbm(vec3(uv.x*9.+f*7.,f,1.))-.5)*.3*sin(u*3.14);float d=length(vec2(uv.x-clamp(uv.x,x0,x1),uv.y-y));c+=vec3(.45,.6,1.6)*(.00035/(d*d+.00025))*.8;}return c;}` },
};
