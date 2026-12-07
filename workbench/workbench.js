/* Breakdown workbench with tool chest: the 3D model on /workbench/.
   Sizes are in inches: x along the 30 in length, y across the 24 in width, z up.
   The page text, tables and tool tray drawing are plain HTML in index.html; this file only draws the model.
   The address can name a view and a camera angle, e.g. #packed,low or #exploded,end, which is how the
   still pictures in media/ were made. */
(function(){
  /* inches: x along the 30, y across the 24, z up */
  var T=1, L=30, W=24, H=34, BASE_H=8, FLOOR=5, INNER_H=4, PLY=1.5, BOT=0.5, LEG_W=4, TOP_IN=2.5, TOP_WALL=5;
  var CUT_W=18, CUT_H=2.5;                 /* the cutout in each of the base's four walls */
  var TEN_Z=4.5;                         /* how far off the ground the bottom tenon ends: makes both tenons the same length */
  var CLEAT=1;                           /* the tray floor rests on 1 x 1 cleats */
  var NOTCH=LEG_W-T, STOW_GAP=0.25;      /* tray corner notch: as long as the tenon is wide, 1 deep */
  var IN=2*T, legX=[0, L-LEG_W], TEN_W=LEG_W-T;   /* each leg stands in the corner; its tenon is 1 narrower, clear of the end wall */
  var insideLen=L-2*T, insideWid=W-2*T, wellLen=L-2*IN, wellWid=W-6*T;
  var between=legX[1]-(legX[0]+LEG_W), endLen=W-4*T;
  var CB_D=1.125, CB_DEEP=0.3125, BOLT_LEN=2.75;
  var BOLT_S=2, BOLT_X=2.75;   /* one bolt at each joint: 2 from the leg's shoulder and 2 3/4 from the end of the long wall. The same at both ends of a leg, so a leg can go either end up */
  var COLORS={wall:0xc9ab7c, ply:0xd8c598, leg:0xa9713f, pocket:0x86a596, bolt:0x2e3436, divider:0xe6dcc6, toolSteel:0xb9c2ca, toolIron:0x4b5258, toolWood:0x8f5f35, toolDark:0x5d3f27, toolBeech:0xdcc08f, toolYellow:0xe2b53a};

  function fmt(v){
    var s=Math.round(v*16), w=Math.floor(s/16), r=s-w*16;
    if(!r) return String(w);
    var d=16; while(r%2===0){r/=2; d/=2;}
    return (w? w+' ':'')+r+'/'+d;
  }
  function cutText(c){ return fmt(c.t)+' × '+fmt(c.w)+' × '+fmt(c.l); }

  function dims(){
    var d={};
    d.zRim=BASE_H; d.zFloor=FLOOR; d.zLip=FLOOR+INNER_H; d.proud=d.zLip-d.zRim;
    d.zPly=H-PLY; d.zTop=H-TOP_WALL; d.zInner=d.zPly-TOP_IN;
    d.over=d.zInner-d.zTop;                 /* how far the top's walls hang below its inner pieces */
    d.gap=Math.max(0,d.proud-d.over);       /* how far short of closing the lid stops */
    d.lidDrop=Math.min(d.zInner-d.zLip, d.zTop-d.zRim);
    d.zTen=TEN_Z;
    d.legLong=d.zPly-d.zTen; d.legShort=d.zTop-d.zRim;
    d.tenonUp=d.zPly-d.zTop; d.tenonDown=d.zRim-d.zTen;
    d.tenonMax=d.zRim-(d.zPly-L);           /* deepest bottom tenon that still leaves a leg no longer than the box */
    d.closedH=d.zRim+TOP_WALL+d.gap;
    d.underLid=(d.zPly-d.lidDrop)-d.zFloor;
    d.zRest=0;                              /* the stowed legs lie on the ground under the box */
    d.stowTop=d.zRest+2*T;
    d.stowEnd=(L-d.legLong)/2;
    d.underFloor=d.zFloor-BOT-CLEAT;
    return d;
  }

  function makeParts(d){
    var parts=[];
    function add(asm,role,name,at,size,cut,from,shape){ parts.push({asm:asm,role:role,name:name,at:at,size:size,cut:cut,from:from,shape:shape}); }
    var cx0=(L-CUT_W)/2, cx1=cx0+CUT_W, cy0=(W-CUT_W)/2, cy1=cy0+CUT_W, cutName=', '+CUT_W+' × '+fmt(CUT_H)+' cutout';
    [0,W-T].forEach(function(y){ add('base','wall','Long wall'+cutName,[0,y,0],[L,T,BASE_H],{t:T,w:BASE_H,l:L},'1 × 8',
      {plane:'xz',pts:[[0,0],[cx0,0],[cx0,CUT_H],[cx1,CUT_H],[cx1,0],[L,0],[L,BASE_H],[0,BASE_H]]}); });
    [0,L-T].forEach(function(x){ add('base','wall','End wall'+cutName,[x,T,0],[T,insideWid,BASE_H],{t:T,w:BASE_H,l:insideWid},'1 × 8',
      {plane:'yz',pts:[[T,0],[cy0,0],[cy0,CUT_H],[cy1,CUT_H],[cy1,0],[W-T,0],[W-T,BASE_H],[T,BASE_H]]}); });
    var nx0=T+NOTCH, nx1=L-T-NOTCH;
    add('base','ply','Tray floor, corners notched '+NOTCH+' × 1',[T,T,d.zFloor-BOT],[insideLen,insideWid,BOT],{t:BOT,w:insideWid,l:insideLen},'1/2 plywood',
      {plane:'xy',pts:[[nx0,T],[nx1,T],[nx1,2*T],[L-T,2*T],[L-T,W-2*T],[nx1,W-2*T],[nx1,W-T],[nx0,W-T],[nx0,W-2*T],[T,W-2*T],[T,2*T],[nx0,2*T]]});
    [T,L-2*T].forEach(function(x){ add('base','wall','Floor cleat, end',[x,2*T,d.underFloor],[CLEAT,endLen,CLEAT],{t:CLEAT,w:CLEAT,l:endLen},'1 × 1'); });
    [T,W-2*T].forEach(function(y){ add('base','wall','Floor cleat, side',[legX[0]+LEG_W,y,d.underFloor],[between,CLEAT,CLEAT],{t:CLEAT,w:CLEAT,l:between},'1 × 1'); });
    [T,L-2*T].forEach(function(x){ add('base','pocket','End piece, between the rails',[x,3*T,d.zFloor],[T,wellWid,INNER_H],{t:T,w:INNER_H,l:wellWid},'1 × '+INNER_H); });
    [2*T,W-3*T].forEach(function(y){ add('base','pocket','Inner rail, full length',[T,y,d.zFloor],[insideLen,T,INNER_H],{t:T,w:INNER_H,l:insideLen},'1 × '+INNER_H); });
    [T,W-2*T].forEach(function(y){ add('base','pocket','Stop block, between the mortises',[legX[0]+LEG_W,y,d.zFloor],[between,T,INNER_H],{t:T,w:INNER_H,l:between},'1 × '+INNER_H); });

    var ws='1 × '+TOP_WALL, rip='1 × '+fmt(TOP_IN);
    [0,W-T].forEach(function(y){ add('top','wall','Long wall',[0,y,d.zTop],[L,T,TOP_WALL],{t:T,w:TOP_WALL,l:L},ws); });
    [0,L-T].forEach(function(x){ add('top','wall','End wall',[x,T,d.zTop],[T,insideWid,TOP_WALL],{t:T,w:TOP_WALL,l:insideWid},ws); });
    [T,L-2*T].forEach(function(x){ add('top','pocket','End piece, between the supports',[x,3*T,d.zInner],[T,wellWid,TOP_IN],{t:T,w:TOP_IN,l:wellWid},rip); });
    [2*T,W-3*T].forEach(function(y){ add('top','pocket','Full-length support',[T,y,d.zInner],[insideLen,T,TOP_IN],{t:T,w:TOP_IN,l:insideLen},rip); });
    [T,W-2*T].forEach(function(y){ add('top','pocket','Stop block, between the mortises',[legX[0]+LEG_W,y,d.zInner],[between,T,TOP_IN],{t:T,w:TOP_IN,l:between},rip); });
    [0,1].forEach(function(i){ add('top','ply','Plywood top, one of two layers glued together',[T,T,d.zPly+i*PLY/2],[insideLen,insideWid,PLY/2],{t:PLY/2,w:insideWid,l:insideLen},'3/4 plywood'); });
    return parts;
  }
  function legCuts(d){ return [
    {name:'Long board, notched 1 × '+fmt(d.tenonUp)+' at both ends', cut:{t:T,w:LEG_W,l:d.legLong}, from:'1 × 4'},
    {name:'Short board, square both ends', cut:{t:T,w:LEG_W,l:d.legShort}, from:'1 × 4'}
  ]; }

  var TRAYDATA={"tray":{"len":26,"wid":18,"wall":4,"clear":6.5},"tools":[{"id":"handsaw","name":"Handsaw, push or pull","how":"edge","size":[24.5,1.25,5.5],"h":5.5,"src":"typical","parts":[[0.75,0,24.5,1.25]],"badge":[13,0.62],"n":1},{"id":"flush","name":"Flush-cut saw","how":"edge","size":[13.5,1,2],"h":2,"src":"typical","note":"Drawn for one student","parts":[[0,1.75,13.5,1.0]],"badge":[6.7,2.25],"n":1},{"id":"square","name":"Combination square, 12 in","how":"edge","size":[12,0.75,3.5],"h":3.5,"src":"typical","parts":[[13.75,1.75,12,0.75]],"badge":[19.7,2.12],"n":1},{"id":"reamer","name":"Reamer, Tim Manney, thin end toward its cross-bar","how":"flat","size":[15,1.5,1.5],"h":1.5,"src":"photo","note":"The 15 in length and the 1/2 to 1 1/4 in taper are the maker's figures","parts":[[0.25,3.25,5.75,1.5],[6.0,3.25,3.0,1.25],[9.0,3.25,3.0,1.0],[12.0,3.25,2.0,0.75],[14.0,3.25,1.25,0.62]],"badge":[3.2,4.0],"n":1,"poly":[[0.25,3.25],[15.25,3.25],[15.25,3.75],[6.25,4.5],[5.75,4.75],[0.25,4.75]]},{"id":"chisel","name":"Bench chisel","how":"flat","size":[9.25,1.25,1.25],"h":1.25,"src":"typical","note":"Drawn for one student. Length assumed","parts":[[24.7,8.75,1.25,9.25]],"badge":[25.32,13.4],"n":1},{"id":"plane","name":"Tapering plane, Kelly Harris","how":"side","size":[16,3,3.5],"h":3.5,"src":"photo","note":"Length may be off by 1 in","parts":[[0,5.25,16,3.0]],"badge":[8,6.75],"n":1},{"id":"gauge","name":"Marking gauge","how":"flat","size":[8.5,2.75,2.75],"h":2.75,"src":"typical","parts":[[16.75,5.25,8.5,2.75]],"badge":[21,6.62],"n":1},{"id":"spokeshave","name":"Spokeshave","how":"side","size":[10.5,1.75,2.25],"h":2.25,"src":"typical","parts":[[0,8.75,10.5,1.75]],"badge":[5.2,9.62],"n":1},{"id":"tape","name":"Tape measure","how":"edge","size":[3,1.5,3],"h":3,"src":"typical","parts":[[10.75,8.75,3,1.5]],"badge":[12.25,9.5],"n":1},{"id":"ruler","name":"Ruler, 12 in","how":"edge","size":[12,0.25,1],"h":1,"src":"typical","parts":[[2.5,11.6,12,0.25]],"badge":[15.3,11.85],"n":1},{"id":"drawknife","name":"Drawknife, Jason Lonon, 8 in blade","how":"flat","size":[17,5.5,3],"h":3,"src":"photo","note":"Made with 7, 8 and 9 in blades; the 8 is drawn","parts":[[0,12.5,1.5,5.5],[15.5,12.5,1.5,5.5],[1.5,16.25,14,1.75]],"badge":[8.5,17.1],"n":1},{"id":"travisher","name":"Travisher, Windsor Workshop, between the drawknife's handles","how":"side","size":[12,2.25,4.25],"h":4.25,"src":"photo","note":"The 2 1/4 in width on its side is a guess","parts":[[2.5,12.75,12,2.25]],"badge":[8.5,13.87],"n":1},{"id":"bar","name":"Reamer's cross-bar, alongside the reamer's thin end","how":"flat","size":[11.5,0.75,0.75],"h":0.75,"src":"photo","parts":[[14.25,4.0,11.5,0.75]],"badge":[20.5,4.37],"n":1},{"id":"scorp","name":"Scorp, Jason Lonon","how":"side","size":[9,4,6],"h":6,"src":"photo","note":"May be off by 1 in each way","parts":[[17.5,8.9,4,9]],"badge":[19.5,13.4],"n":1},{"id":"bevel","name":"Bevel gauge, 6 in","how":"edge","size":[7,0.75,1.25],"h":1.25,"src":"typical","parts":[[22.25,8.9,0.75,7]],"badge":[22.62,16.7],"n":1},{"id":"scraper","name":"Card scraper","how":"edge","size":[6,0.25,2.5],"h":2.5,"src":"typical","note":"Drawn for one student","parts":[[23.3,8.9,0.25,6]],"badge":[23.42,15.7],"n":1}],"dividers":[[0,1.25,26,0.5,3.5],[0,2.75,26,0.5,3.5],[0,4.75,26,0.5,3.5],[0,8.25,26,0.5,3.5],[16.1,5.25,0.5,3,3.5],[0,10.75,17,0.5,3.5],[17,8.75,0.5,9.25,3.5],[21.5,8.75,0.5,9.25,3.5]],"spare":[[14,8.75,3,1.75],[2.6,15.1,11.8,1.05]],"note":"Sample layout, in one layer, using the height under the lid. Measure your own tools before cutting dividers."};
  /* ---------- tool tray: the sample layout, used to place the simplified tools in the model ---------- */
  var SRC={maker:'maker\'s figure', photo:'scaled from a photo', typical:'typical size', mine:'added'};
  function sizeText(t){ return fmt(t.size[0])+' × '+fmt(t.size[1])+' × '+fmt(t.size[2]); }
  /* ---------- model ---------- */
  var stage=document.getElementById('stage'), canvas=document.getElementById('c'), read=document.getElementById('read');
  function fail(){ var f=document.createElement('div'); f.className='fallback'; f.textContent='The 3D model could not start in this browser. The sizes and the cut list below are complete without it.'; stage.appendChild(f); }
  var d=dims(), renderer=null;
  if(window.THREE){ try{ renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,alpha:true}); }catch(e){ renderer=null; } }
  if(!renderer){ fail(); return; }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  var scene=new THREE.Scene();
  var camera=new THREE.PerspectiveCamera(28,4/3,1,1000);
  scene.add(new THREE.AmbientLight(0xffffff,0.68));
  var sun=new THREE.DirectionalLight(0xffffff,0.5); sun.position.set(40,80,-60); scene.add(sun);
  var fill=new THREE.DirectionalLight(0xffffff,0.18); fill.position.set(-60,30,50); scene.add(fill);

  var pick=[], legs=[], plyMeshes=[], lit=null;
  var baseG=new THREE.Group(), topG=new THREE.Group(), boltG=new THREE.Group(), legG=new THREE.Group(), topBoltG=new THREE.Group();
  var toolG=new THREE.Group();
  scene.add(baseG); scene.add(topG); scene.add(boltG); scene.add(legG); scene.add(toolG);
  var boltGeo=new THREE.CylinderGeometry(0.3,0.3,0.05,6); boltGeo.rotateX(Math.PI/2);
  var boreGeo=new THREE.CylinderGeometry(CB_D/2,CB_D/2,0.02,24); boreGeo.rotateX(Math.PI/2);
  var boreMat=new THREE.MeshLambertMaterial({color:0x6b5536});
  var boltMat=new THREE.MeshLambertMaterial({color:COLORS.bolt});
  var tnutGeo=new THREE.CylinderGeometry(0.44,0.44,0.02,20); tnutGeo.rotateX(Math.PI/2);
  /* a stowed leg lies along the length, long board down */
  var flatQ=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,0,-1),new THREE.Vector3(1,0,0),new THREE.Vector3(0,-1,0)));

  function finish(geo,role,label,thr){
    var m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:COLORS[role]}));
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo,thr||1),new THREE.LineBasicMaterial({color:0x35281b,transparent:true,opacity:0.6})));
    m.userData.label=label; pick.push(m); return m;
  }
  function boxMesh(dx,dy,dz,role,label){ return finish(new THREE.BoxGeometry(dx,dy,dz),role,label); }
  /* a piece with a cut-away outline: the outline is drawn in one plane and pushed through the piece's thickness */
  function shapeMesh(p,label){
    var sh=p.shape, s=new THREE.Shape(), geo, depth;
    function path(f){ sh.pts.forEach(function(q,i){ var a=f(q); if(i) s.lineTo(a[0],a[1]); else s.moveTo(a[0],a[1]); }); }
    if(sh.plane==='xz'){
      path(function(q){ return [q[0]-L/2,q[1]]; }); depth=p.size[1];
      geo=new THREE.ExtrudeGeometry(s,{depth:depth,bevelEnabled:false}); geo.translate(0,0,p.at[1]-W/2);
    } else if(sh.plane==='yz'){
      path(function(q){ return [q[0]-W/2,q[1]]; }); depth=p.size[0];
      geo=new THREE.ExtrudeGeometry(s,{depth:depth,bevelEnabled:false}); geo.rotateY(-Math.PI/2); geo.translate(p.at[0]+depth-L/2,0,0);
    } else {
      path(function(q){ return [q[0]-L/2,-(q[1]-W/2)]; }); depth=p.size[2];
      geo=new THREE.ExtrudeGeometry(s,{depth:depth,bevelEnabled:false}); geo.rotateX(-Math.PI/2); geo.translate(0,p.at[2],0);
    }
    return finish(geo,p.role,label);
  }
  /* the long board: full width between the shoulders, 1 narrower over each tenon on the edge that sits on the end wall */
  function tenonBoard(low,label){
    var len=d.legLong, s=new THREE.Shape();
    [[T,0],[LEG_W,0],[LEG_W,len],[T,len],[T,len-d.tenonUp],[0,len-d.tenonUp],[0,d.tenonDown],[T,d.tenonDown]].forEach(function(q,i){
      var x=low?q[0]:LEG_W-q[0]; if(i) s.lineTo(x,q[1]); else s.moveTo(x,q[1]);
    });
    var geo=new THREE.ExtrudeGeometry(s,{depth:T,bevelEnabled:false}); geo.translate(0,0,T);
    return finish(geo,'leg',label);
  }
  /* ---------- the tools, as simple shapes standing in the tray. Sizes and places come from TRAYDATA ---------- */
  function buildTools(){
    var F=d.zFloor, by={}, t, r;
    TRAYDATA.tools.forEach(function(x){ by[x.id]=x; });
    function lab(x){ return x.name+' · '+sizeText(x)+' in as stored · '+SRC[x.src]; }
    function put(m,u,v,w){ m.position.set(IN+u-L/2, F+w, 3*T+v-W/2); toolG.add(m); return m; }
    function box(x,u,v,w,du,dv,dw,role){ return put(boxMesh(du,dw,dv,role,lab(x)), u+du/2, v+dv/2, w+dw/2); }
    function cyl(x,axis,u,v,w,len,r1,r2,role,seg){     /* centred on (u, v, w); r1 at the low end of the axis, r2 at the high end */
      var g=new THREE.CylinderGeometry(r2,r1,len,seg||18);
      if(axis==='u') g.rotateZ(-Math.PI/2); else if(axis==='v') g.rotateX(Math.PI/2);
      return put(finish(g,role,lab(x),40),u,v,w);
    }
    t=by.handsaw; if(t){ r=t.parts[0]; box(t,r[0],r[1]+r[3]/2-0.04,0,r[2]-5.5,0.08,4.6,'toolSteel'); box(t,r[0]+r[2]-5.5,r[1]+0.1,0,5.5,r[3]-0.2,5.2,'toolDark'); }
    t=by.flush; if(t){ r=t.parts[0]; box(t,r[0],r[1]+r[3]/2-0.03,0,6,0.06,1.8,'toolSteel'); cyl(t,'u',r[0]+9.75,r[1]+r[3]/2,0.9,7.5,0.42,0.42,'toolWood'); }
    t=by.square; if(t){ r=t.parts[0]; box(t,r[0],r[1]+r[3]/2-0.05,0,r[2],0.1,1,'toolSteel'); box(t,r[0]+1,r[1],0,4.25,r[3],3.3,'toolIron'); }
    t=by.reamer; if(t){
      var gr=new THREE.Group(), g1=new THREE.CylinderGeometry(0.72,0.72,5.5,18), g2=new THREE.CylinderGeometry(0.25,0.62,9.5,18);
      g1.rotateZ(-Math.PI/2); g2.rotateZ(-Math.PI/2);
      var m1=finish(g1,'toolBeech',lab(t),40), m2=finish(g2,'toolBeech',lab(t),40); m1.position.x=2.75; m2.position.x=10.25; gr.add(m1); gr.add(m2);
      gr.rotation.y=0.0333; put(gr,0.25,4.0,0.72);
    }
    t=by.bar; if(t){ r=t.parts[0]; cyl(t,'u',r[0]+r[2]/2,r[1]+r[3]/2,0.375,r[2],0.375,0.375,'toolBeech'); }
    t=by.chisel; if(t){ r=t.parts[0]; cyl(t,'v',r[0]+r[2]/2,r[1]+2.4,0.6,4.8,0.55,0.5,'toolWood'); box(t,r[0]+r[2]/2-0.375,r[1]+4.8,0.45,0.75,r[3]-4.8,0.22,'toolSteel'); }
    t=by.plane; if(t){ r=t.parts[0]; box(t,r[0],r[1],0,r[2],r[3],3.5,'toolBeech'); box(t,r[0]+5.5,r[1]+0.4,3.5,4,2.2,0.12,'toolSteel'); }
    t=by.gauge; if(t){ r=t.parts[0]; box(t,r[0],r[1]+1.0,1.0,r[2],0.75,0.75,'toolWood'); box(t,r[0]+2.2,r[1],0,1.0,r[3],2.75,'toolDark'); }
    t=by.spokeshave; if(t){ r=t.parts[0]; box(t,r[0]+3.75,r[1],0,3,r[3],2.25,'toolIron'); box(t,r[0],r[1]+0.4,0.3,3.75,0.95,0.95,'toolIron'); box(t,r[0]+6.75,r[1]+0.4,0.3,3.75,0.95,0.95,'toolIron'); }
    t=by.tape; if(t){ r=t.parts[0]; cyl(t,'v',r[0]+1.5,r[1]+0.75,1.5,1.5,1.5,1.5,'toolYellow',28); }
    t=by.ruler; if(t){ r=t.parts[0]; box(t,r[0],r[1]+0.1,0,r[2],0.06,1,'toolSteel'); }
    t=by.drawknife; if(t){
      var h1=t.parts[0], h2=t.parts[1], bl=t.parts[2];
      box(t,bl[0]+0.5,bl[1]+0.15,0.55,bl[2]-1,1.4,0.2,'toolSteel');
      box(t,h1[0]+0.5,bl[1]+0.4,0.5,1.6,0.5,0.3,'toolSteel'); box(t,h2[0]-0.6,bl[1]+0.4,0.5,1.6,0.5,0.3,'toolSteel');
      cyl(t,'v',h1[0]+0.75,h1[1]+2.6,0.75,5,0.6,0.5,'toolWood'); cyl(t,'v',h2[0]+0.75,h2[1]+2.6,0.75,5,0.6,0.5,'toolWood');
    }
    t=by.travisher; if(t){ r=t.parts[0]; box(t,r[0]+3.5,r[1]+0.2,0,5,1.85,2.3,'toolBeech'); box(t,r[0],r[1]+0.5,1.1,3.6,1.3,1.5,'toolBeech'); box(t,r[0]+8.4,r[1]+0.5,1.1,3.6,1.3,1.5,'toolBeech'); box(t,r[0]+4.3,r[1]+0.08,0.3,3.4,0.1,1.7,'toolSteel'); }
    t=by.scorp; if(t){
      r=t.parts[0]; var R=2.2, tg=new THREE.TorusGeometry(R,0.14,8,28,Math.PI); tg.rotateZ(Math.PI/2); tg.rotateY(-Math.PI/2);
      put(finish(tg,'toolSteel',lab(t),40),r[0]+r[2]/2,r[1]+2.4,2.9);
      cyl(t,'v',r[0]+r[2]/2,r[1]+5.0,2.9-R,5.2,0.6,0.5,'toolWood'); cyl(t,'v',r[0]+r[2]/2,r[1]+5.0,2.9+R,5.2,0.6,0.5,'toolWood');
    }
    t=by.bevel; if(t){ r=t.parts[0]; box(t,r[0],r[1],0,r[2],4.75,1.1,'toolWood'); box(t,r[0]+0.32,r[1]+0.4,0.15,0.1,6.5,0.9,'toolSteel'); }
    t=by.scraper; if(t){ r=t.parts[0]; box(t,r[0]+0.1,r[1],0,0.05,r[3],2.5,'toolSteel'); }
    TRAYDATA.dividers.forEach(function(q){
      var m=boxMesh(q[2],q[4]||2,q[3],'divider','Divider, 1/2 in'); m.position.set(IN+q[0]+q[2]/2-L/2, F+(q[4]||2)/2, 3*T+q[1]+q[3]/2-W/2); toolG.add(m);
    });
    toolG.visible=document.getElementById('showTools').checked;
  }
  function build(){
    var parts=makeParts(d), lc=legCuts(d);
    topG.add(topBoltG);
    parts.forEach(function(p){
      var s=p.size, label=p.name+', '+p.asm+' · '+cutText(p.cut)+' in', m;
      if(p.shape) m=shapeMesh(p,label);
      else { m=boxMesh(s[0],s[2],s[1],p.role,label); m.position.set(p.at[0]+s[0]/2-L/2, p.at[2]+s[2]/2, p.at[1]+s[1]/2-W/2); }
      (p.asm==='base'?baseG:topG).add(m);
      if(p.asm==='top'&&p.role==='ply') plyMeshes.push(m);
    });
    plyMeshes.forEach(function(m){ m.visible=document.getElementById('showPly').checked; });

    [0,1].forEach(function(side){ legX.forEach(function(x0,xi){
      var g=new THREE.Group();
      var a=tenonBoard((side===0)===(xi===0),'Leg, long board, notched for the tenons · '+cutText(lc[0].cut)+' in');
      var b=boxMesh(LEG_W,d.legShort,T,'leg','Leg, short board · '+cutText(lc[1].cut)+' in');
      b.position.set(LEG_W/2,d.tenonDown+d.legShort/2,0.5*T);
      g.add(a); g.add(b); legG.add(g);
      var home=new THREE.Vector3(), q=new THREE.Quaternion();
      if(side===0){ home.set(x0-L/2,d.zTen,-W/2); }
      else { home.set(x0+LEG_W-L/2,d.zTen,W/2); q.setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI); }
      legs.push({g:g,home:home,q:q});
    }); });

    [-1,1].forEach(function(sgn){ legX.forEach(function(x0,xi){
      var inside=W/2-3*T, xa=xi===0?BOLT_X:L-BOLT_X;
      [[xa,d.zRim-BOLT_S,boltG,'the long wall, the tenon and the inner rail','the inner rail, inside the tray'],
       [xa,d.zTop+BOLT_S,topBoltG,'the long wall, the tenon and the support','the support, under the top']].forEach(function(b){
        var bore=new THREE.Mesh(boreGeo,boreMat); bore.position.set(b[0]-L/2,b[1],sgn*(W/2+0.005));
        var m=new THREE.Mesh(boltGeo,boltMat); m.position.set(b[0]-L/2,b[1],sgn*(W/2+0.02));
        var n=new THREE.Mesh(tnutGeo,boltMat); n.position.set(b[0]-L/2,b[1],sgn*(inside-0.01));
        bore.userData.label=m.userData.label='Bolt, 3/8 × '+fmt(BOLT_LEN)+' in · its head and washer sit in a counterbore, flush with the wall. It passes through '+b[3];
        n.userData.label='Pronged T-nut, 3/8 in · set flush with '+b[4]+'. The bolt ends flush here';
        [bore,m,n].forEach(function(o){ pick.push(o); b[2].add(o); });
      });
    }); });
    buildTools();
  }

  function viewOf(name){
    if(name==='exploded') return {target:[0,24,0],dist:132,top:15,legLift:8.5,bolts:true};
    if(name==='packed') return {target:[0,5.5,0],dist:84,top:-d.lidDrop,legLift:0,bolts:false};
    return {target:[0,16,0],dist:100,top:0,legLift:0,bolts:true};
  }
  var VIEWS={assembled:1,exploded:1,packed:1};
  var DIRS={low:[0.8,0.06,-0.6], end:[0.95,0.12,-0.28]};
  var controls=new THREE.OrbitControls(camera,canvas);
  controls.enableDamping=true; controls.dampingFactor=0.12; controls.enableZoom=false; controls.enablePan=false;
  controls.maxPolarAngle=Math.PI*0.93;
  var dir=new THREE.Vector3(0.52,0.4,-0.76).normalize();
  controls.target.set(0,16,0); camera.position.copy(dir).multiplyScalar(100).add(controls.target);

  function legGoal(i,view){
    var lg=legs[i];
    if(view==='packed'){
      var y0=(W-(4*LEG_W+3*STOW_GAP))/2;
      return {p:new THREE.Vector3(-d.legLong/2, d.stowTop, y0+i*(LEG_W+STOW_GAP)+LEG_W-W/2), q:flatQ};
    }
    return {p:lg.home.clone().add(new THREE.Vector3(0,viewOf(view).legLift,0)), q:lg.q};
  }
  function rest(){
    if(current!=='packed') return 'Drag to turn the model. Point at a piece to see its name and size.';
    return 'Closed: the top sits over the tray as a lid, and the four legs lie flat on the ground under the box. Turn the model to look in through a cutout.';
  }
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var anim=null, current='assembled';
  function setView(view,instant){
    current=view; var v=viewOf(view);
    var off=camera.position.clone().sub(controls.target).normalize().multiplyScalar(v.dist);
    var items=[{o:topG,p0:topG.position.clone(),p1:new THREE.Vector3(0,v.top,0)}];
    legs.forEach(function(lg,i){ var g=legGoal(i,view); items.push({o:lg.g,p0:lg.g.position.clone(),p1:g.p,q0:lg.g.quaternion.clone(),q1:g.q}); });
    boltG.visible=v.bolts; topBoltG.visible=v.bolts;
    anim={t0:performance.now(),dur:(instant||reduce)?0:700,items:items,
      c0:camera.position.clone().sub(controls.target),c1:off,
      g0:controls.target.clone(),g1:new THREE.Vector3(v.target[0],v.target[1],v.target[2])};
    Array.prototype.forEach.call(document.querySelectorAll('#viewSeg button'),function(b){ b.setAttribute('aria-pressed',b.dataset.view===view?'true':'false'); });
    if(!lit) read.textContent=rest();
  }
  function step(now){
    if(!anim) return;
    var k=anim.dur?Math.min(1,(now-anim.t0)/anim.dur):1, e=k<0.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    anim.items.forEach(function(it){
      it.o.position.lerpVectors(it.p0,it.p1,e);
      if(it.q0){ it.o.quaternion.copy(it.q0).slerp(it.q1,e); }
    });
    controls.target.lerpVectors(anim.g0,anim.g1,e);
    camera.position.copy(anim.c0.clone().lerp(anim.c1,e)).add(controls.target);
    if(k>=1) anim=null;
  }
  Array.prototype.forEach.call(document.querySelectorAll('#viewSeg button'),function(b){ b.addEventListener('click',function(){ setView(b.dataset.view); }); });
  document.getElementById('showPly').addEventListener('change',function(e){ plyMeshes.forEach(function(m){ m.visible=e.target.checked; }); });
  document.getElementById('showTools').addEventListener('change',function(e){ toolG.visible=e.target.checked; });
  function zoom(f){ var off=camera.position.clone().sub(controls.target).multiplyScalar(f); var len=off.length(); if(len<35||len>260) return; camera.position.copy(off).add(controls.target); }
  document.getElementById('zoomIn').addEventListener('click',function(){ zoom(0.85); });
  document.getElementById('zoomOut').addEventListener('click',function(){ zoom(1.18); });

  var ray=new THREE.Raycaster(), mouse=new THREE.Vector2();
  function unlight(){ if(lit&&lit.material!==boltMat&&lit.material!==boreMat) lit.material.emissive.setHex(0); lit=null; }
  function probe(ev){
    var r=canvas.getBoundingClientRect();
    mouse.set(((ev.clientX-r.left)/r.width)*2-1, -((ev.clientY-r.top)/r.height)*2+1);
    ray.setFromCamera(mouse,camera);
    var hits=ray.intersectObjects(pick,false).filter(function(h){ var o=h.object; while(o){ if(!o.visible) return false; o=o.parent; } return true; });
    var m=hits.length?hits[0].object:null;
    if(m===lit) return;
    unlight(); lit=m;
    if(m){ if(m.material!==boltMat&&m.material!==boreMat) m.material.emissive.setHex(0x2a2a2a); read.textContent=m.userData.label; }
    else read.textContent=rest();
  }
  canvas.addEventListener('pointermove',function(ev){ if(ev.buttons===0) probe(ev); });
  canvas.addEventListener('pointerdown',probe);
  canvas.addEventListener('pointerleave',function(){ unlight(); read.textContent=rest(); });

  function fit(){
    var w=stage.clientWidth, h=stage.clientHeight; if(!w||!h) return;
    renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
  }
  if(window.ResizeObserver) new ResizeObserver(fit).observe(stage); else window.addEventListener('resize',fit);
  fit();

  /* the address can name a view, then a camera angle (#packed,low) or a full camera (cam=dx:dy:dz:dist:tx:ty:tz) */
  function fromHash(){
    var bits=(location.hash||'').replace('#','').split(','), out={view:VIEWS[bits[0]]?bits[0]:'assembled',dir:null,cam:null};
    bits.slice(1).forEach(function(b){
      if(DIRS[b]) out.dir=DIRS[b];
      else if(b==='notools') out.notools=true;
      else if(b==='baseonly') out.baseonly=true;
      else if(b.indexOf('cam=')===0){ var n=b.slice(4).split(':').map(Number); if(n.length===7&&n.every(isFinite)) out.cam=n; }
    });
    return out;
  }
  var start=fromHash();
  if(start.dir){ dir.set(start.dir[0],start.dir[1],start.dir[2]).normalize(); camera.position.copy(dir).multiplyScalar(100).add(controls.target); }
  build();
  if(start.notools){ document.getElementById('showTools').checked=false; toolG.visible=false; }
  setView(start.view,true);
  if(start.baseonly){ topG.visible=false; legG.visible=false; }
  if(start.cam){ anim.c1=new THREE.Vector3(start.cam[0],start.cam[1],start.cam[2]).normalize().multiplyScalar(start.cam[3]); anim.g1=new THREE.Vector3(start.cam[4],start.cam[5],start.cam[6]); }
  legs.forEach(function(lg,i){ var g=legGoal(i,current); lg.g.position.copy(g.p); lg.g.quaternion.copy(g.q); });
  window.addEventListener('hashchange',function(){ var h=fromHash(); if(h.view!==current) setView(h.view); });
  (function loop(now){ step(now||performance.now()); controls.update(); renderer.render(scene,camera); requestAnimationFrame(loop); })();
})();
