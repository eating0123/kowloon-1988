import * as T from 'three'
import { lightFieldGLSL } from '../city/StreetLightField.js'

// Batched surface codes. Printing, lamp response and grime use shop-local
// coordinates so opposite walls share one material and one lighting model.
export const S = {
  plain: 0,
  steel: 1,
  wall: 2,
  tile: 3,
  china: 4,
  timber: 5,
  zinc: 6,
  canvas: 7,
  tube: 8,
  bulb: 9,
  tv: 10,
  fridge: 11,
  glass: 12,
  frosted: 13,
  shutter: 14,
  mirror: 15,
  barber: 16,
  pool: 17,
  plastic: 19,
  beam: 20,
  foam: 21,
  white: 22,
  skylight: 23,
  enamel: 24,
  bottle: 25,
  food: 26,
  cooler: 27,
  broth: 28,
  print: 100,
}

const varying = `
  varying vec3 roomPos,roomN,roomEye,alleyPos,alleyN;
  varying vec2 laneAxis;
  varying vec2 sheetUV;
  varying float finishCode,useType;
`
const vertex = `
  vec3 wp=(instanceMatrix*vec4(transformed,1.)).xyz;
  float co=cos(shopInfo.z),si=sin(shopInfo.z);
  mat3 back=mat3(co,0.,si,0.,1.,0.,-si,0.,co);
  roomPos=back*(wp-vec3(shopInfo.x,0.,shopInfo.y));
  mat3 m=mat3(instanceMatrix);
  vec3 n=normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  roomN=normalize(back*m*n);
  float east=step(4.5,wp.x);
  alleyPos=mix(wp,vec3(-wp.z,wp.y,wp.x),east);
  vec3 wn=normalize(m*n);
  alleyN=mix(wn,vec3(-wn.z,wn.y,wn.x),east);
  laneAxis=vec2(east,sin(shopInfo.z-east*1.570796));
  roomEye=back*(cameraPosition-wp);
  sheetUV=uv;finishCode=shopStyle;useType=shopInfo.w;
`
const fragment = `
  float k=floor(finishCode+.5),role=floor(useType+.5);
  vec3 p=roomPos,n=normalize(roomN),v=normalize(roomEye);
  vec2 uv0=sheetUV;
  vec3 color=diffuseColor.rgb;
  vec2 grainUV=vec2(abs(n.x)>.65?p.z:p.x,abs(n.y)>.65?p.z:p.y);
  vec2 uvAge=grainUV*.471+vec2(fract(useType*.37),.092);
  vec3 damage=texture2D(shopGrime,uvAge).rgb;
  vec3 chip=texture2D(shopGrime,grainUV*1.47).rgb;
  float wear=damage.r, fine=chip.r;
  float stains=clamp(.38*wear+.49*damage.g+.13*chip.b,0.,1.);
  float sand=damage.b*.62+chip.b*.38;
  vec3 nn=normalize(alleyN);
  if(!gl_FrontFacing && k!=7. && k!=19.){n=-n;nn=-nn;}
  float east=laneAxis.x;
  vec3 eye=toStreet(cameraPosition,east);
  float ao=contact(alleyPos,nn,east);
  float lampCode=clamp(floor((alleyPos.z-5.91)/2.76+.5),.0,5.);
  vec3 overhead=vec3(mix(-.282,.241,mod(lampCode,2.)),3.29,5.91+lampCode*2.76)-alleyPos;
  float daylight=skyFootprint(alleyPos);
  float litSide=clamp(.25+.75*dot(nn,normalize(vec3(-.61,1.,.28))),0.,1.);
  vec3 sun=mix(vec3(.42,.75,.68),vec3(4.68,3.47,2.01),shopDay)*daylight*litSide;

  float metal=0.,gloss=.035;
  vec3 radiance=vec3(0.);
  float lightPower=1.-.73*shopDay;
  if(k==25.){
    gloss=.76; metal=.44;
    color*=.56;
    radiance=vec3(.039,.079,.061)*max(0.,n.y);
  } else if(k==26.){
    color*=.48+.65*chip.b;gloss=.093;
  } else if(k==28.){
    float ripple=texture2D(shopGrime,p.xz*2.65+shopClock*vec2(.038,.02)).b;
    float oil=smoothstep(.65,.78,ripple);
    color*=.38+.9*ripple;
    gloss=.06+.35*oil;
    radiance=vec3(.42,.22,.08)*oil;
  } else if(k==27.){
    float edge=min(min(uv0.x,1.-uv0.x),min(uv0.y,1.-uv0.y));
    float corrode=smoothstep(.39,.52,stains*.65+.35*sand+edge*.5);
    color=mix(vec3(.159,.063,.026),color*(.54+.59*stains),corrode);
    gloss=.23*corrode;
  } else if(k==23.) {
    radiance=mix(vec3(.47,.9,.83),vec3(4.6,3.93,2.88),shopDay)*(.6+.6*stains);
  } else if(k==24.){
    metal=.42;gloss=.28;
    color*=.81+fine*.36;
  }else if(k==1. || k==6.){
    metal=1.;gloss=k==1.?.65:.24;
    color*=.52+.36*fine+.49*stains;
    if(k==6.){
      float flake=smoothstep(.372,.501,stains*.65+sand*.35);
      color=mix(vec3(.095,.034,.016)*(.45+sand),color,flake);
      gloss*=.24+flake;
    }
  }else if(k==21.){
    color*=.45+.66*fine;
    gloss=.21;
  }else if(k==2.){
    color*=.18+stains*(.61+.23*damage.b);
    color=mix(vec3(.062,.041,.032),color,smoothstep(.32,.39,stains*.68+chip.b*.32));
    gloss=.084*(1.-damage.g);
  }else if(k==3.||k==4.){
    vec2 g=grainUV*(k==3.?12.:6.5);
    vec2 seam=abs(fract(g)-.5);
    float cell=1.-smoothstep(.428,.498,max(seam.x,seam.y));
    float tile=shopRnd(floor(g));
    color*=mix(vec3(.29),k==3.?mix(vec3(.39,.63,.58),vec3(.89,.93,.81),tile):vec3(.77+.21*tile),cell);
    float wetCell=stains*.67+sand*.33;
    color*=mix(.42,1.09,smoothstep(.23,.71,wetCell));
    float lost=1.-smoothstep(.31,.346,wetCell+.024*tile);
    color=mix(color,vec3(.11,.071,.04)*(.3+sand),lost);
    gloss=.32*cell*(1.-lost);
    vec2 slope=(fract(g)-.5)*smoothstep(.365,.474,seam);
    vec3 slopeDir=abs(n.y)>.5?vec3(slope.x,0.,slope.y):abs(n.x)>.5?vec3(0.,slope.y,slope.x):vec3(slope,0.);
    n=normalize(n+slopeDir*.245);

  }else if(k==5.){
    color*=.45+texture2D(shopGrime,grainUV.yx*vec2(1.94,.174)).r;
  }else if(k==7.){
    color*=mix(vec3(.116,.241,.335),vec3(.814,.78,.676),step(.49,fract(p.x*4.))) *wear;
  }else if(k==8.||k==9.||k==11.||k==22.){
    radiance=color*(k==9.?6.2:k==11.?1.28:k==22.?2.1:3.15)*(role==6.?1.:lightPower);
  }else if(k==10.){
    float f=floor(shopClock*15.);
    float snow=shopRnd(floor(uv0*vec2(192.,144.))+vec2(f,13.*f));
    float scan=.7+.22*cos(uv0.y*295.+f);
    radiance=vec3(.28,.48,.64)*(.38+snow*.44)*scan*(.88+.14*shopRnd(vec2(f,9.)));
    radiance*=1.-.55*dot(uv0-.5,uv0-.5)*2.;
  }else if(k==12.||k==13.||k==19.){
    float edge=pow(max(0.,1.-abs(dot(v,n))),3.);
    float frost=k==13.? .25+.1*fine:k==19.?.49:.071;
    diffuseColor.a=clamp(frost+.29*edge+.075*wear,0.,.76);
    float mist=mix(.13,.72,smoothstep(.52,.69,stains+(.55-uv0.y)*.26));
    float glassband=exp(-30.*abs(reflect(-v,n).y-.24));
    float condensation=smoothstep(.56,.82,chip.b+(.46-uv0.y)*.37);
    float smear=fract(uv0.x*4. - uv0.y*.34);
    float bevel=1.-smoothstep(.003,.022,min(min(uv0.x,1.-uv0.x),min(uv0.y,1.-uv0.y)));
    radiance=vec3(0.);
    glassband+=.45*bevel+.29*(1.-smoothstep(.0,.12,smear))*mist+.21*condensation;
    diffuseColor.a+=.086*mist+.14*glassband;
    radiance=vec3(.145,.209,.187)*(.22+edge*.55+mist*.74)+vec3(.32,.417,.384)*glassband;
    color*=.37;
    gloss=.55;
  }else if(k==16.){
    color=texture2D(poleMap,uv0+vec2(shopClock*.096,0.)).rgb;
    radiance=color*(.46+.37*max(0.,dot(n,v)))*lightPower;gloss=.42;
  }else if(k==20.){
    float softEdge=smoothstep(.06,.82,abs(dot(n,v)));
    diffuseColor.a=.019*pow(max(0.,uv0.y),1.8)*softEdge*lightPower;
    radiance=color;
  }else if(k>=100.){
    float slot=k-100.;
    vec2 grid=vec2(mod(slot,6.),5.-floor(slot/6.));
    vec4 printInk=texture2D(printMap,(grid+mix(vec2(.016),vec2(.984),uv0))/6.);
    #ifdef PAPER_EDGES
      if(printInk.a<.45)discard;
    #endif
    vec2 margin=min(uv0,1.-uv0);
    float d=min(margin.x,margin.y);
    float rust=1.-smoothstep(.007,.024,d+.04*(sand-.54)-.061*(.43-stains));
    color=mix(printInk.rgb,vec3(.15,.056,.016)*(.54+sand),rust*.76);
    color*=.49+.78*stains+.135*chip.b;
    float powered=slot<16.&&role!=0.?(slot>=8.?.48:.19):.049;
    float tube=.59+.62*sin(uv0.x*3.14159);
    radiance=color*lightPower*powered*tube;
    gloss=.077;
  }
  // A tungsten or fluorescent key inside the recess and a cooler strip
  // above the gutter. Highlights follow the eye, including on round tubing.
  vec3 warm=vec3(1.,.452,.159),cool=vec3(.43,1.,.774);
  vec3 tint=role==3.?cool:role==1.?vec3(.96,.883,.674):role==5.?vec3(1.,.67,.411):warm;
  vec3 delta=vec3(role==2.?-.59:0.,role==2.?2.063:2.62,role==2.?.192:-.91)-p;
  float d2=dot(delta,delta);
  vec3 l=normalize(delta),top=normalize(overhead);
  vec3 laneL=vec3(l.z*laneAxis.y,l.y,-l.x*laneAxis.y);
  float hot=role==4.?.49:role==0.||role==6.?0.:1.;
  float intensity=hot*lightPower*(role==2.?2.09:2.61)/(.57+1.21*d2);
  if(role==2.)intensity*=.3+.84*smoothstep(.16,.94,l.y);
  float mainOccluder=castLight(alleyPos,nn,hot>.0?laneL:top,east);
  vec3 bounced=tint*intensity*(.136+.864*max(0.,dot(n,l))*mix(.13,1.,mainOccluder));
  float canopy=role==6.?1.:smoothstep(-1.18,.68,p.z);
  float glossAngle=max(0.,dot(nn,top));
  float fromAbove=1./(.33+dot(overhead,overhead)*.54);
  float alt=mod(lampCode,3.)==1.?.346:1.;
  vec3 streetLight=vec3(.46,.811,.701)*canopy*fromAbove*alt*
    (.13+glossAngle*(role==6.?mainOccluder:ao))*2.35;
  if(role==1. && p.z>-.74)streetLight+=vec3(.38,.67,.64)*.15*smoothstep(.1,1.1,p.x);
  vec3 fill=vec3(.042,.059,.054)+shopDay*vec3(.231,.258,.249);
  float occlusion=ao*(.52+.48*smoothstep(.0,.49,p.y));
  float specPower=k==1.?72.:34.;
  vec3 spec=pow(max(0.,dot(n,normalize(l+v))),specPower)*intensity*tint*mainOccluder;
  vec3 eyeRay=normalize(eye-alleyPos);
  spec+=pow(max(0.,dot(nn,normalize(top+eyeRay))),42.)*vec3(.67,.94,.809)*alt*.71;
  spec+=metal*pow(max(0.,1.-abs(dot(n,v))),3.)*vec3(.24,.305,.282);
  if(k==1.||k==24.||k==6.||k==25.){
    vec3 reflected=reflect(-eyeRay,nn);
    float strip=exp(-37.*abs(reflected.y-.24+(fine-.6)*.058));
    float edge=exp(-22.*abs(reflected.x-.37));
    color*=k==1.?.57:.86;
    vec3 env=mix(vec3(.02,.033,.031),vec3(.139,.2,.171),smoothstep(-.19,.04,reflected.y));
    env+=vec3(.41,.62,.56)*(strip+.54*edge)*(.38+.8*stains);
    env+=vec3(.64,.37,.16)*smoothstep(.91,.97,sin(reflected.x*8.+reflected.z*3.))*.35;
    spec+=env*.67;
  }
  if(k<8.)color*=.64+.49*sand+.21*wear;
  if(k==1.){
    // Rolled metal has a softer, elongated highlight along its grain.
    float scratch=texture2D(shopGrime,grainUV.yx*vec2(4.7,.134)).r;
    vec3 R=reflect(-eyeRay,nn);
    spec+=vec3(.24,.268,.25)*exp(-4.*abs(R.y-.26))*(.28+scratch*.56);
    color*=.61+.53*scratch;
  }
  if(k==26.)occlusion=max(occlusion,.61)*(.61+.38*n.y);
  if(k==25.)occlusion=max(occlusion,.55);
  outgoingLight=occlusion*(color*(bounced+streetLight+fill+sun)+gloss*spec)+radiance;
  if(!isOrthographic && cameraPosition.y>0.)
     outgoingLight+=scatteredLight(eye,alleyPos,shopDay);

`

export function shopMaterials(textures, uniforms, planes) {
  function custom(translucent = false, solid = false, paper = false) {
    const m = new T.MeshBasicMaterial({
      transparent: translucent,
      depthWrite: !translucent,
      side: solid ? T.FrontSide : T.DoubleSide,
      forceSinglePass: true,
    })
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms, {
        shopGrime: { value: textures.grime },
        printMap: { value: textures.atlas },
        poleMap: { value: textures.barber },
      })
      s.vertexShader =
        varying +
        'attribute vec4 shopInfo;attribute float shopStyle;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex)
      s.fragmentShader =
        lightFieldGLSL +
        (paper ? '#define PAPER_EDGES\n' : '') +
        varying +
        `
        uniform sampler2D shopGrime,printMap,poleMap;
        uniform float shopClock,shopDay;
        float shopRnd(vec2 uv){return fract(52.982*fract(dot(uv,vec2(.06711056,.00583715))));}
      ` +
        s.fragmentShader.replace('#include <opaque_fragment>', fragment + '\n#include <opaque_fragment>')
    }
    m.customProgramCacheKey = () => 'kowloon-bay-' + paper
    return m
  }
  const shutter = new T.MeshStandardMaterial({
    map: textures.shutter,
    bumpMap: textures.relief,
    bumpScale: 0.063,
    metalness: 0.45,
    roughness: 0.67,
    side: T.DoubleSide,
  })
  const mirror = new T.MeshStandardMaterial({ color: '#c2c8bf', metalness: 0.96, roughness: 0.095 })
  mirror.onBeforeCompile = (s) => {
    // Local reflected rays reach a procedural image of the entrance and
    // the backs of the two chairs without a second render of the city.
    s.uniforms.mirrorWear = { value: textures.grime }
    s.vertexShader =
      'varying vec3 mirrorRay; varying vec2 mirrorUV;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec3 eye=cameraPosition-(instanceMatrix*vec4(transformed,1.)).xyz;
        mirrorRay=vec3(-dot(eye,normalize(instanceMatrix[0].xyz)),-eye.y,dot(eye,instanceMatrix[2].xyz));
        mirrorUV=uv;
      `,
      )
    s.fragmentShader =
      'varying vec3 mirrorRay; varying vec2 mirrorUV;uniform sampler2D mirrorWear;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
       vec2 start=(mirrorUV-.5)*vec2(2.471,1.212)+vec2(0.,1.669);
       vec2 dir=mirrorRay.xy/max(.15,mirrorRay.z);
       vec2 entry=start+dir*1.69;
       vec2 farWall=start+dir*4.72;
       vec2 chair=start+dir*.64;
       float wear=texture2D(mirrorWear,mirrorUV).g;
       float lintel=1.-smoothstep(2.22,2.38,entry.y);
       float outside=lintel*(1.-smoothstep(1.33,1.54,abs(entry.x)));
       vec3 color=mix(vec3(.084,.073,.052),vec3(.092,.159,.154),outside);
       color*=.74+.26*smoothstep(.04,.34,fract(farWall.x*.334));
       color+=vec3(.189,.161,.118)*outside*(1.-smoothstep(.16,.37,abs(farWall.y-2.5)));
       color+=vec3(.32,.241,.119)*exp(-24.*abs(entry.y-2.54));
       float edge=abs(abs(chair.x)-.605);
       float back=1.-smoothstep(.0,.044,max(edge-.25,chair.y-1.18));
       float head=1.-smoothstep(.0,.036,max(edge-.154,abs(chair.y-1.342)-.071));
       color=mix(color,vec3(.056,.026,.016),max(head,back));
       outgoingLight+=color*(.59+wear*.47);
       #include <opaque_fragment>`,
      )
  }
  const pool = new T.MeshBasicMaterial({
    map: textures.light,
    transparent: true,
    opacity: 0.23,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  pool.onBeforeCompile = (s) => {
    s.uniforms.wetGlints = { value: textures.grime }
    s.fragmentShader =
      'uniform sampler2D wetGlints;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      float wear=texture2D(wetGlints,vMapUv*vec2(4.6,1.3)).r;
      float ridge=texture2D(wetGlints,vMapUv.yx*vec2(1.3,2.3)).r;
      float ripple=sin(vMapUv.x*186.+ridge*7.)*.17;
      diffuseColor.a*=.039+.135*smoothstep(.5,.84,wear+ripple)+.16*ridge;
    `,
      )
  }
  const materials = {
    opaque: custom(false, true),
    sheet: custom(),
    paper: custom(false, false, true),
    glass: custom(true),
    mirror,
    shutter,
    pool,
  }
  for (const m of Object.values(materials)) {
    m.clippingPlanes = planes
    m.clipShadows = true
  }
  return materials
}
