// Build-time SVG only. Every figure owns its gradients, including when all sections are visible.
export const icons = {
  split: 'M5 21V14Q5 9 10 9H18M14 5L18 9L14 13M5 4V6M5 11V10M12 9Q17 10 17 16V20M14 17L17 20L20 17',
  scan: 'M3 9V4H8M16 4H21V9M21 15V20H16M8 20H3V15M8 12L11 15L17 9',
  search: 'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L21 21',
  tag: 'M3 4H12L21 13L13 21L3 11ZM8 8H8.5',
  layers: 'M2 8L12 3L22 8L12 13ZM3 12L12 17L21 12M3 16L12 21L21 16',
  balance: 'M12 3V21M5 6H19M5 6L1.5 14Q5 18 8.5 14ZM19 6L15.5 14Q19 18 22.5 14ZM8 21H16',
  report: 'M14 3H5V21H19V8ZM14 3V8H19M8 14L11 17L16 11',
  database: 'M4 6A8 3 0 1 1 20 6A8 3 0 1 1 4 6M4 6V18A8 3 0 0 0 20 18V6M4 12A8 3 0 0 0 20 12',
  shield: 'M12 2L20 6V12Q19 18 12 22Q5 18 4 12V6ZM8 12L11 15L16 9',
  book: 'M12 6Q8 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q16 3 12 6V20',
  branch: 'M7 8V16M17 8Q17 14 7 14M9.5 5.5A2.5 2.5 0 1 1 4.5 5.5A2.5 2.5 0 1 1 9.5 5.5M19.5 5.5A2.5 2.5 0 1 1 14.5 5.5A2.5 2.5 0 1 1 19.5 5.5M9.5 18.5A2.5 2.5 0 1 1 4.5 18.5A2.5 2.5 0 1 1 9.5 18.5',
  doc: 'M14 3H5V21H19V8ZM14 3V8H19M8 12H16M8 16H14',
  globe: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M16 12A4 9 0 1 1 8 12A4 9 0 1 1 16 12M3 12H21',
  clock: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 6V12L16 14',
  flow: 'M8 3H16V8H8ZM12 8V12M5 16V12H19V16M2 16H8V21H2ZM16 16H22V21H16Z',
  chart: 'M3 3V21H22M8 16V11M13 16V5M18 16V8',
  movie: 'M3 8H21V21H3ZM3 8L2 4L20 1L21 5ZM8 4L10 7M14 3L16 6M10 12V17L15 14.5Z',
  term: 'M3 5H21V19H3ZM7 9L10 12L7 15M13 15H17',
  indent: 'M3 5H21M3 19H21M3 10L6 12L3 14M10 10H21M10 14H21',
  code: 'M7 6L1 12L7 18M17 6L23 12L17 18M14 3L10 21',
  route: 'M4 7H16Q21 7 21 12T16 17H5M8 13L4 17L8 21M7 4L4 7L7 10',
  sync: 'M3 10A9 9 0 0 1 19 6L21 9M21 3V9H15M21 14A9 9 0 0 1 5 18L3 15M3 21V15H9',
  blocks: 'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
  upload: 'M12 17V3M6 9L12 3L18 9M3 15V21H21V15',
  phone: 'M7 2H17Q19 2 19 4V20Q19 22 17 22H7Q5 22 5 20V4Q5 2 7 2ZM10 18H14',
  window: 'M2 4H22V20H2ZM2 9H22M7 6.5H8M10 12L15 17M15 12L10 17',
  tray: 'M3 13L6 5H18L21 13V20H3ZM3 13H9L10 16H14L15 13H21',
  restore: 'M9 15H3V4H16V9M9 9H21V20H9ZM9 13H21',
  pen: 'M4 16L16 4L20 8L8 20L3 21ZM13 7L17 11M12 21H21',
};

function draw(id, k, icon) {
 const lit='url(#flow-lit)',edge='url(#flow-edge)',glass='url(#flow-glass)',night='#101e40',white='#e4faff',cyan='var(--active)',purple='var(--violet)';
 const path=(d,fill='none',stroke=cyan,sw=1.15,extra='')=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'" '+extra+'/>';
 const dot=(x,y,r=2,c=white)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const point=(x,y)=>dot(x,y,5,'var(--fog)')+dot(x,y,2,white);
 const ellipse=(x,y,a,b,fill,stroke,w=1)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
 const group=(t,content,opacity=1)=>'<g transform="'+t+'" opacity="'+opacity+'">'+content+'</g>';
 const mark=(x,y,size,c=white)=>group('translate('+x+' '+y+') scale('+size/24+')',path(icon,'none',c,1.75));
 const cube=(x,y,r,bright)=>group('translate('+x+' '+y+') scale('+r/20+')',
   path('M0 -24L20 -14V11L0 22L-20 11V-14Z',glass,bright?white:purple)+
   path('M0 -24L20 -14L0 -4L-20 -14Z',edge,white,0.8,'fill-opacity=".6"')+
   path('M0 -4V22L20 11V-14Z',purple,cyan,.7,'fill-opacity=".32"')+
   path('M-20 11L0 1L20 11M0 1V-24','none','#e2ffff',.6,'stroke-dasharray="2 2" opacity=".6"')+point(0,-4));
 const panel=(x,y,w,h,body,tilt=-.15)=>group('matrix(1 '+tilt+' 0 1 '+x+' '+y+')',
   path('M-3 4H'+(w-2)+'V'+(h+4)+'H-3Z','#24396e',purple,.8)+
   '<rect width="'+w+'" height="'+h+'" rx="4" fill="'+glass+'" stroke="'+white+'" stroke-width="1.1"/>'+
   path('M2 10H'+(w-2),'none',cyan,.7)+dot(6,5,1.25,'#ffba93')+dot(10.4,5,1.25,cyan)+dot(14.8,5,1.25,purple)+body);
 const badge=(x,y,r=13)=>group('translate('+x+' '+y+')',ellipse(0,0,r,r,night,cyan,1.1)+ellipse(0,0,r-2,r-2,'var(--fog)','none')+mark(-r*.64,-r*.64,1.28*r));
 const lines=path('M0 0H21M0 5H16M0 10H23M0 15H12','none',white,1.45);
 if(id==='scli'){
   const signal=k===2
     ? path('M-6 -6L6 6M-6 6L6 -6','none',white,2.8)
     : path('M-11 -2V2M-6 -7V7M0 -11V11M6 -5V5M11 -2V2','none',white,2.5);
   const value=[
     path('M32 23Q32 19 37 19Q44 19 42 25L32 34H43M49 23Q49 19 54 19Q59 19 59 23V30Q59 34 54 34Q49 34 49 30Z','none',white,2.5),
     path('M32 23Q32 19 37 19Q42 19 42 23V30Q42 34 37 34Q32 34 32 30Z','none',white,2.5),
     path('M32 27H39M45 27H52','none',white,2.5),
   ][k];
   return panel(54,39,79,50,path('M10 21L17 27L10 33M17 34H24','none',cyan,2.4)+value)+
     group('translate(132 74)',ellipse(0,0,20,20,night,cyan,1.5)+ellipse(0,0,17,17,glass,purple,.9)+signal);
 }
 if(id==='sdr'){
  const nodes=[[60,45],[139,40],[136,77],[63,81]],p=nodes[k];
  return group('rotate(-12 100 59)',ellipse(100,59,50,22,'none',purple,.6),.55)+
    nodes.map(([x,y],i)=>group('translate(0 0)',path('M100 57L'+x+' '+y,'none',i===k?white:cyan,i===k?2:1.2)+
      ellipse(x,y,6,6,glass,i===k?white:purple)+point(x,y),i===k?1:.64)).join('')+
    path('M100 22L127 38V72L100 89L73 72V38Z',glass,white,1.2)+
    path('M73 38L100 53L127 38L100 22Z',edge,white,1,'fill-opacity=".65"')+
    path('M100 53V89L127 72V38Z',purple,cyan,.9,'fill-opacity=".42"')+
    group('translate(100 53)',ellipse(0,0,17,17,night,cyan,1.5)+mark(-11,-11,22))+point(100,22)+point(p[0],p[1])
 }
 if(id==='sxc')return cube(100,37,14,false)+path('M100 48L67 61M100 48L133 61M65 74H135','none',cyan,1.4)+cube(68,66,20,k===0)+cube(132,66,20,k===1)+badge(100,70,14);
 if(id==='spg'){
   const disk=y=>path('M70 '+y+'v13a30 9 0 0 0 60 0v-13Z',glass,cyan)+ellipse(100,y,30,9,edge,white,.9)+point(80,y+12)+dot(86,y+13,1,white);
   return disk(66)+disk(49)+disk(32)+ellipse(100,32,18,5,'none',white,.75)+
     path('M128 51L146 58V72Q144 86 128 93Q112 86 110 72V58Z',night,white,1.2)+
     path('M128 52L145 59V71Q144 84 128 92Z',edge,'none',1,'opacity=".5"')+mark(117,60,22)
 }
 if(id==='spgt'){
   // A serialized parcel on a forked conveyor, a shipment clock, and a measurement receipt.
   const parcel = path('M64 38L98 22L133 38V73L98 90L64 73Z',glass,white,1.2)+
     path('M64 38L98 54L133 38L98 22Z',edge,white,1,'fill-opacity=".68"')+
     path('M98 54V90L133 73V38Z',purple,cyan,.85,'fill-opacity=".38"')+
     path('M80 30L115 46V57L122 54V43L87 27Z',cyan,white,.65,'fill-opacity=".8"')+
     group('matrix(1 .48 0 1 70 51)',path('M0 0H21V13H0Z',white,white,.6)+
       path('M3 2V11M6 2V11M8 2V11M12 2V11M15 2V11M17 2V11','none',night,1.4));
   if(k===0)return path('M46 71L96 94L154 68M46 65L96 88L154 62','none',cyan,1.1)+
     point(46,71)+point(154,68)+parcel+badge(132,75,15);
   if(k===1)return parcel+path('M124 45A23 23 0 0 1 145 81','none',cyan,1.4,'stroke-dasharray="2 4"')+badge(126,68,19);
   return panel(63,35,69,57,path('M5 34H14L19 24L25 43L32 16L40 34H63','none',cyan,1.6)+
     path('M6 49H42M6 53H29','none',white,1.1))+badge(130,71,17);
 }
 if(id==='sbqa'){
   // Pixel-exact thermal label with quiet zone, angular scan fan, and 0x1D/IME safe input frame.
   const bars=path('M18 19V42M22 19V42M27 19V42M30 19V42M35 19V42M39 19V42M43 19V42M48 19V42M52 19V42M57 19V42M61 19V42','none',white,1.9);
   if(k===0)return panel(59,31,80,57,
     path('M9 17V45M71 17V45','none',cyan,1,'stroke-dasharray="2 2"')+
     path('M13 15H67V47H13Z',night,cyan,.9)+bars+
     path('M24 52H56','none',cyan,1.2))+badge(133,75,15);
   if(k===1)return group('rotate(-6 100 59)',panel(60,31,78,56,
     path('M12 16H66V45H12Z',night,purple,.9)+bars))+
     path('M48 63L152 46M48 56L152 56M48 49L152 66','none',cyan,1.25,'stroke-dasharray="3 2"')+
     point(48,56)+point(152,56)+badge(132,74,15);
   return panel(59,31,80,57,
     path('M10 21H28M34 21H46M52 21H70','none',white,1.7)+
     path('M29 17H33V25H29Z',cyan,white,.7)+
     path('M10 34H24L29 39L38 30M45 35H69','none',cyan,1.5)+
     path('M10 47H54','none',purple,1.3))+badge(133,75,15);
 }
 if(id==='svb6'){
   // The recovered assignment, the missing procedure body and a changed manifest row.
   if(k===0)return panel(60,32,80,57,
     path('M8 18H24M28 18H47M8 49H19M23 49H36','none',white,1.8)+
     path('M14 27H70V42H14Z',night,cyan,.9)+path('M19 35H36M40 33H46M40 37H46','none',white,1.5)+
     path('M55 30L51 36H58M56 32V39M61 31Q67 28 67 33L61 39H68','none',cyan,1.7))+
     badge(133,75,15);
   if(k===1)return panel(60,30,75,58,
     path('M8 19H28M32 19H56M8 49H21M25 49H37','none',white,1.85)+
     path('M14 26H65V42H14Z',night,'#ffc38e',1.3,'stroke-dasharray="3 3"')+
     dot(34,34,1.4,'#ffc38e')+dot(40,34,1.4,'#ffc38e')+dot(46,34,1.4,'#ffc38e'))+
     badge(127,69,19);
   const digest=(x,y,changed)=>panel(x,y,46,55,
     path('M8 17H28M8 23H21M25 23H36M8 38H31M8 44H19M23 44H31','none',white,1.45)+
     path(changed?'M8 30H15M19 30H37':'M8 30H23M27 30H32','none',changed?'#ffc38e':cyan,2.8));
   return digest(54,30,false)+digest(100,38,true)+badge(101,77,14);
 }
 if(id==='sref'){
   const panes=[[68,37],[133,38],[132,73],[66,77],[100,80]];
   return '<circle cx="100" cy="55" r="35" fill="url(#flow-sphere)" stroke="'+cyan+'" stroke-width="1.3"/>'+
     group('rotate(19 100 55)',ellipse(100,55,16,35,'none',white,.8)+ellipse(100,55,29,35,'none',cyan,.7)+ellipse(100,55,35,13,'none',cyan,.7)+path('M65 55H135M100 20V90M70 38Q100 46 130 38M70 72Q100 64 130 72','none',white,.65),.78)+
     group('rotate(-24 100 55)',path('M53 55A47 13 0 0 0 147 55','none',white,1.2)+path('M53 55A47 13 0 0 1 147 55','none',purple,.75,'stroke-dasharray="2 3"'))+
     point(82,50)+point(113,64)+point(105,35)+badge(...panes[k],11)
 }
 if(id==='smv'){
   if(k===0)return panel(68,36,68,52,path('M34 22V30H14V36M34 30H54V36','none',white,1.2)+
    path('M24 15H44V23H24ZM6 36H23V44H6ZM46 36H63V44H46Z',edge,white,.9));
   if(k===2)return panel(82,30,56,44,'',-.06)+panel(74,38,56,44,'',-.08)+panel(66,46,56,44,path('M23 17L38 25L23 33Z',lit,white));
   return [[62,49],[84,34],[106,53],[128,24]].map(([x,y],i)=>path('M'+x+' '+y+'l10 4V'+(81+i%2*5)+'l-10 -4Z',glass,white,.85)+path('M'+(x+10)+' '+(y+4)+'l6 -3V'+(78+i%2*5)+'l-6 3Z',purple,cyan,.85)+path('M'+x+' '+y+'l6 -3 10 4-6 3Z',lit,white,.7)).join('')+path('M58 43L89 23L112 40L142 17','none',white,1.35)+point(58,43)+point(89,23)+point(112,40)+point(142,17)
 }
 if(id==='sbt')return panel(64,37,76,51,path('M11 21L19 28L11 35M23 35H32','none',white,2.6)+path('M40 20H61M40 26H55M40 32H65','none',cyan,1.2)+path('M11 43H60','none',purple,1.2))+badge(132,73,13);
 if(id==='sw7')return panel(62,29,63,43,'',.08)+panel(73,36,67,48,mark(20,14,29),-.04)+badge(65,77,11);
 if(id==='sctt'){
   const h=[25,44,21][k];
   return panel(71,h+6,58,36,path('M7 17H38M7 23H26','none',white,1.3)+mark(38,13,17),-.1)+
     path('M60 79L69 66H131L140 79V88L100 98L60 88Z',glass,cyan,1.2)+path('M60 79L86 84L92 90H108L114 84L140 79','none',white,1.5)+
     (k===2?path('M100 80V60M94 66L100 60L106 66','none',white,2.4):path('M100 57V78M94 72L100 78L106 72','none',white,2.4))
 }
 if(id==='snaver')return path('M57 42L100 54L143 42V81L100 96L57 81Z',glass,purple,1.3)+
   path('M100 50Q86 35 62 35V75Q85 76 100 90Z',edge,white)+path('M100 50Q114 35 138 35V75Q115 76 100 90Z',glass,white)+
   group('matrix(1 .28 0 1 69 47)',lines)+group('matrix(1 -.28 0 1 108 55)',lines)+
   (k===0?path('M111 61L116 48L143 20L152 28L125 56Z',lit,white,1.2)+path('M116 48L125 56M139 26L147 33','none',night):badge(130,47,14))
 throw new Error('Unknown project illustration ' + id);
}

const plinth = `<svg class="av-core-art" viewBox="0 0 200 140" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="round">
        <defs>
          <radialGradient id="flow-aura"><stop stop-color="var(--active)" stop-opacity=".66"/><stop offset=".42" stop-color="var(--active)" stop-opacity=".23"/><stop offset="1" stop-color="var(--violet)" stop-opacity="0"/></radialGradient>
          <radialGradient id="flow-sphere" cx=".35" cy=".32" r=".75"><stop stop-color="var(--active)" stop-opacity=".86"/><stop offset=".5" stop-color="#303f8c" stop-opacity=".73"/><stop offset=".85" stop-color="var(--violet)" stop-opacity=".38"/><stop offset="1" stop-color="var(--active)" stop-opacity=".9"/></radialGradient>
          <linearGradient id="flow-edge" x2=".95" y2=".3"><stop stop-color="var(--active)"/><stop offset=".42" stop-color="#4775b7"/><stop offset=".67" stop-color="#47418b"/><stop offset="1" stop-color="var(--violet)"/></linearGradient>
          <linearGradient id="flow-lit" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".5" stop-color="#ceffff"/><stop offset="1" stop-color="var(--active)"/></linearGradient>
          <linearGradient id="flow-glass" x2=".86" y2="1"><stop stop-color="var(--active)" stop-opacity=".82"/><stop offset=".45" stop-color="#235582"/><stop offset=".71" stop-color="#293565"/><stop offset="1" stop-color="var(--violet)" stop-opacity=".83"/></linearGradient>
        </defs>
        <ellipse class="av-core-halo" cx="100" cy="79" rx="97" ry="59" fill="url(#flow-aura)"/>
        <path d="M100 0V25" stroke="var(--active)" stroke-width="1.1"/>
        <circle cx="100" cy="21" r="3.1" fill="var(--active)" opacity=".38"/><circle cx="100" cy="21" r="1.5" fill="#eeffff"/>
        <g class="av-core-ring" stroke-width=".8">
          <ellipse cx="100" cy="102" rx="86" ry="27" stroke="var(--violet)" opacity=".5"/>
          <path d="M14 102c0 8 12 16 32 21m102 1c19-5 33-12 37-18" stroke="var(--active)"/>
          <ellipse cx="100" cy="102" rx="75" ry="23" stroke="var(--active)" stroke-dasharray="1 6" opacity=".68"/>
        </g>
        <g class="av-core-layer av-core-layer-lower">
          <path d="M100 71L157 95V101L100 125L43 101V95Z" fill="#242b66" stroke="#7884db"/>
          <path d="M43 95L100 119L157 95L100 71Z" fill="url(#flow-edge)" stroke="#b9c9ff"/>
          <path d="M43 96L100 120V125L43 101Z" fill="var(--active)" opacity=".4"/>
          <path d="M47 101L100 123L153 101" stroke="#b2cafe" stroke-width=".75"/>
        </g>
        <g class="av-core-layer av-core-layer-upper">
          <path d="M100 58L157 82V87L100 111L43 87V82Z" fill="#593dab" stroke="var(--violet)"/>
          <path d="M43 82L100 106L157 82L100 58Z" fill="url(#flow-edge)" stroke="#d2fcff"/>
          <path d="M55 82L100 101L145 82L100 63Z" fill="#233867" stroke="var(--active)"/>
          <path d="M48 86L77 98M107 105L151 86" stroke="#ecfaff" stroke-width="1.4"/>
        </g>
        __ART__
        <g class="av-core-sparks"><path d="M49 34L50 39L55 40L50 41L49 46L48 41L43 40L48 39ZM153 57L154 60L157 61L154 62L153 65L152 62L149 61L152 60Z"/></g>
       </svg>`;

export function illustration(id, choices) {
  const variants = choices.map(({ icon }, i) =>
    `<g data-view="${i + 1}" class="map-shape">${draw(id, i, icons[icon])}</g>`);
  return plinth.replace('__ART__', variants.join('\n')).replaceAll('flow-', id + '-flow-');
}

// The connection map of the Reference Atlas. The labels come from the reviewed record, in its order.
// A project of the examples below that leaves the record leaves the map as well.
const ATLAS_LOOK = {
  'agentic-vault': { axis: 'vault', color: '#8ce7ff', mark: 'm-8.4-3.3 8.4-4.2 8.4 4.2-8.4 4.2zm0 0v7.6l8.4 4.2 8.4-4.2v-7.6M0 .9v7.6' },
  'semantic-crosscheck': { axis: 'check', color: '#72efcd', mark: 'M-7.8-5.1h15.6m-15.6 5.1h11.2m-11.2 5.1h6.1m3.4.9 2.6 2.6 6-6.8' },
  'node-pg-defense': { axis: 'pg', color: '#ffbf83', mark: 'M0-8.6 7.3-5.1v4.3c0 4.5-3 7.3-7.3 9.2-4.3-1.9-7.3-4.7-7.3-9.2v-4.3zM-2.9.4l2.1 2.1 4.4-4.5' },
  'decision-router': { axis: 'router', color: '#f5a7d1', mark: 'M-8 0h5c4 0 4-5 8-5h3m-11 5c4 0 4 5 8 5h3m-3-8 3-2-3-2m0 10 3 2-3 2' },
  epcis: { axis: 'trace', color: '#97dfff', mark: 'm-4-6 4-2 4 2v4L0 0l-4-2Zm0 0 4 2 4-2M0-4v7m-6 2V3H6v2M-8 5h4v3h-4zm12 0h4v3H4z' },
  bqa: { axis: 'barcode', color: '#cdb2ff', mark: 'M-8-6V6M-5-6V6M-1.5-6V6M1-6V6M5-6V6M8-6V6' },
};
const ATLAS_EXAMPLES = [
  { route: 'paper', y: 34, beacons: [[92, 50], [126, 86]], projects: ['agentic-vault'] },
  { route: 'code', y: 86, beacons: [[96, 95], [130, 100]], projects: ['semantic-crosscheck'] },
  { route: 'doc', y: 138, beacons: [[96, 130], [130, 124]], projects: ['agentic-vault', 'decision-router'] },
  { route: 'spec', y: 190, beacons: [[92, 174], [128, 137]], projects: ['agentic-vault', 'semantic-crosscheck', 'node-pg-defense', 'decision-router'] },
  { route: 'spec', y: 190, beacons: [[92, 174], [128, 137]], projects: ['epcis'] },
];
const ATLAS_HEIGHT = 224;
const LABEL_GAP = 34; // a label is 30 high, and its border grows when an example selects it

// `projects`: [{ id, name }] with names that are safe in HTML. More labels make the picture taller, never tighter.
export function atlasPicture(projects) {
  const steps = Math.max(1, projects.length - 1);
  const span = Math.max(172, steps * LABEL_GAP);
  const extra = span - 172;
  const labels = projects.map(({ id, name }, i) => {
    const y = Number((projects.length === 1 ? 112 : 112 - span / 2 + i * span / steps).toFixed(1));
    const bend = share => Number((112 + (y - 112) * share).toFixed(1));
    return { id, name, axis: id, color: '#cfd8ef', mark: '', ...ATLAS_LOOK[id], y, bends: [[202, bend(.45)], [234, bend(.72)]] };
  });
  const use = (href, attributes = '') => `<use${attributes && ' ' + attributes} href="#atlas-${href}"/>`;
  const routes = labels.map(({ axis, y, bends }) =>
    `<path id="atlas-to-${axis}" pathLength="1" d="M166 112 ${bends.map(point => point.join(' ')).join(' ')} 268 ${y}"/>`);
  const pills = labels.map(({ id, name, axis, color, mark, y }) =>
    `<g class="atlas-pill" data-axis="${axis}" data-plugin="${id}" transform="translate(0 ${y})" color="${color}">
                <circle cx="282" cy="0" r="14.5" fill="#151c31" stroke="currentColor"/>
                ${mark ? `<path d="${mark}" transform="translate(282 0)" stroke="currentColor" stroke-width="1.6"/>` : '<circle cx="282" cy="0" r="4" fill="currentColor"/>'}
                <rect x="305" y="-15" width="157" height="30" rx="15"/>
                <circle cx="317" cy="0" r="3" fill="currentColor"/><text x="327" y="4.5">${name}</text>
              </g>`);
  const views = ATLAS_EXAMPLES.map(({ route, y, beacons, projects: users }, i) => {
    const targets = labels.filter(({ id }) => users.includes(id));
    // One target lights both bends of its route, several light one each.
    const lights = [...beacons, ...targets.flatMap(({ bends }) => targets.length === 1 ? bends : [bends[1]])];
    return `<g data-view="${i + 1}" stroke="url(#atlas-ribbon)" stroke-width="2">
              ${use(route + '-route')}${targets.map(({ axis, color }) => use('to-' + axis, `stroke="${color}"`)).join('')}
              <g class="atlas-beacons" fill="#ede4ff" stroke="none">${lights.map(([x, top], n) => `<circle cx="${x}" cy="${top}" r="${n % 2 ? 2 : 3}"/>`).join('')}</g>
              <use href="#atlas-in-stars" x="44" y="${y}" stroke="#e8c8ff"/>
              <g class="atlas-stream" stroke="#f4ebff" stroke-width="4.5">${[route + '-route', ...targets.map(({ axis }) => 'to-' + axis)].map(href => use(href, 'class="optical-packet"')).join('')}</g>
              ${targets.map(({ color, y: top }, n) => `<circle class="optical-halo atlas-arrival${['', ' atlas-second'][n] ?? ' atlas-third'}" cx="282" cy="${top}" r="20" stroke="${color}"/>`).join('')}
            </g>`;
  });
  return `<svg viewBox="0 ${-extra / 2} 468 ${ATLAS_HEIGHT + extra}" aria-hidden="true" focusable="false" fill="none" stroke-linecap="round" stroke-linejoin="round">
            <defs>
              <radialGradient id="atlas-sky"><stop stop-color="#6246b6" stop-opacity=".57"/><stop offset="1" stop-color="#3b3380" stop-opacity="0"/></radialGradient>
              <radialGradient id="atlas-sphere" cx=".35" cy=".27" r=".8"><stop stop-color="#b6abef"/><stop offset=".38" stop-color="#6557a4"/><stop offset=".85" stop-color="#232440"/><stop offset="1" stop-color="#837bc1"/></radialGradient>
              <linearGradient id="atlas-ribbon" x2="1" y2="0"><stop stop-color="#e7c7ff"/><stop offset=".56" stop-color="#b5acff"/><stop offset="1" stop-color="#7bdcff"/></linearGradient>
              <path id="atlas-paper-mark" d="M-6-9H3.5l3.5 3.5V9H-6zM3.5-9v4H7M-2.5-1h6m-6 3.5h6m-6 3.5h3.5"/>
              <path id="atlas-code-mark" d="m-4.5-4.5-4.5 4.5 4.5 4.5m9-9 4.5 4.5-4.5 4.5M1.8-7.2l-3.6 14.4"/>
              <path id="atlas-doc-mark" d="M0-6.5c-2.8-1.5-6-1.3-8.5 0v13c2.5-1.3 5.7-1.5 8.5 0 2.8-1.5 6-1.3 8.5 0v-13c-2.5-1.3-5.7-1.5-8.5 0Zm0 0v13"/>
              <path id="atlas-spec-mark" d="m-8-6.2 8-2.8 8 2.8v13.4l-8-2.8-8 2.8Zm8-2.8V4.4"/>
              <g id="atlas-in-stars"><circle r="13" stroke-width="1.1"/><circle r="17.5" stroke-dasharray="1 5.5" opacity=".55"/></g>
              <path id="atlas-paper-route" pathLength="1" d="M58 38 92 50 126 86 166 112"/>
              <path id="atlas-code-route" pathLength="1" d="M58 88 96 95 130 100 166 112"/>
              <path id="atlas-doc-route" pathLength="1" d="M58 136 96 130 130 124 166 112"/>
              <path id="atlas-spec-route" pathLength="1" d="M58 186 92 174 128 137 166 112"/>
              ${routes.join('\n              ')}
            </defs>
            <ellipse cx="166" cy="112" rx="146" ry="102" fill="url(#atlas-sky)"/>
            <g fill="#d4d9ff" opacity=".62"><circle cx="16" cy="64" r="1.2"/><circle cx="78" cy="16" r="1.3"/><circle cx="102" cy="40" r="1.3"/><circle cx="130" cy="24" r="1"/><circle cx="222" cy="26" r="1.4"/><circle cx="246" cy="68" r="1.1"/><circle cx="228" cy="198" r="1.3"/><circle cx="108" cy="196" r="1.3"/><circle cx="14" cy="162" r="1.3"/><circle cx="146" cy="208" r="1"/></g>
            <g stroke="#b5b2ef" stroke-opacity=".22"><path d="m78 16 24 24 28-16m92 2 24 42m-138 128 38 12"/><ellipse cx="166" cy="112" rx="88" ry="62" transform="rotate(-18 166 112)" stroke-dasharray="2 6"/></g>
            <g stroke="#8378b2" stroke-width="1.2" opacity=".48">
              <use href="#atlas-paper-route"/><use href="#atlas-code-route"/><use href="#atlas-doc-route"/><use href="#atlas-spec-route"/>
              ${labels.map(({ axis }) => use('to-' + axis)).join('')}
              <use href="#atlas-in-stars" x="44" y="34"/><use href="#atlas-in-stars" x="44" y="86"/><use href="#atlas-in-stars" x="44" y="138"/><use href="#atlas-in-stars" x="44" y="190"/>
            </g>
            <g stroke="#bcaddd" stroke-width="1.5"><use href="#atlas-paper-mark" x="44" y="34"/><use href="#atlas-code-mark" x="44" y="86"/><use href="#atlas-doc-mark" x="44" y="138"/><use href="#atlas-spec-mark" x="44" y="190"/></g>
            <g class="atlas-labels" font-family="system-ui,sans-serif" font-size="13" font-weight="600">
              ${pills.join('\n              ')}
            </g>
            ${views.join('\n            ')}
            <g transform="rotate(-18 166 112)">
              <circle cx="166" cy="112" r="31" fill="url(#atlas-sphere)" stroke="#d0bfff"/>
              <g class="atlas-meridian" stroke="#c8c0ff" stroke-width=".9" opacity=".58"><ellipse cx="166" cy="112" rx="13.5" ry="31"/><ellipse cx="166" cy="112" rx="31" ry="11"/><path d="M135 112h62m-31-31v62"/></g>
              <g class="atlas-armillary"><path d="M196 102c19-1 21 6 6 13-12 7-44 13-62 12-18 0-18-6-4-13" stroke="#cab2ff" stroke-width="2.1"/>
                <path d="M135 124c11 2 27 0 39-4" stroke="#f4ebff" stroke-width="2.4"/></g>
              <circle class="optical-halo atlas-relay" cx="166" cy="112" r="33" stroke="#e2ccff" stroke-width="1.6"/>
            </g>
          </svg>`;
}
