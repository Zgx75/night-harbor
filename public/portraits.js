// All six portraits share a 160 × 160 coordinate system so the exported card
// can use exactly the same illustration as the on-screen comparison.
const dark='#302c48',cream='#fff1cf',gold='#ffc067',pink='#f19594';
const path=(d,color='none',width=3.5)=>`<path d="${d}" fill="${color}" stroke-width="${width}"/>`;
const oval=(x,y,rx,ry,color,w=0)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" stroke-width="${w}"/>`;
const mirror=shapes=>shapes+`<g transform="translate(160 0) scale(-1 1)">${shapes}</g>`;
const sparkle=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})">${path('M0-12Q1-2 10 0Q1 2 0 12Q-1 2-10 0Q-1-2 0-12',cream,2)}</g>`;
const eyes=(x,y)=>mirror(oval(x,y,4.5,6,dark)+oval(x+1.6,y-2,1.6,1.8,'white')+oval(x-7,y+10,7,3.8,pink));
const nose=()=>path('M72 91Q80 87 88 91Q85 99 80 99Q75 99 72 91Z',dark,1.5)+path('M80 98V102M71 103Q76 108 80 102Q84 108 89 103','none',2.4);
const cheeks=()=>mirror(oval(57,91,7,4,pink));
const scarf=color=>path('M106 117Q135 114 139 131L126 127L130 139Q113 139 102 124Z',color)+path('M41 111Q80 122 119 111Q131 119 119 129Q85 142 41 129Q30 120 41 111Z',color)+path('M48 121Q66 126 84 125',cream,2.5);
const moon=path('M90 32A15 15 0 1 0 104 54Q84 52 90 32Z',gold,2);
const portraits={
  owl:()=>oval(80,94,49,51,'#8a7ab4',4)+oval(80,113,33,29,cream,2)+
    mirror(path('M36 83Q10 123 36 127Q52 127 54 90Z','#686497'))+
    path('M36 55L28 27Q41 27 56 39Q80 28 104 39Q119 27 132 27L124 55Q149 107 80 110Q11 107 36 55Z','#9c8acb',4)+
    mirror(oval(57,72,23,25,cream,3))+eyes(56,69)+path('M71 81L80 76L89 81L80 92Z',gold,2.6)+
    mirror(oval(64,141,11,5,gold,2.5))+sparkle(80,46,.8)+path('M71 117L80 122L89 117M71 128L80 133L89 128','none',2),
  bear:()=>mirror(oval(40,58,20,21,'#b07a63',4)+oval(40,58,11,12,'#f4b690',2))+
    scarf('#73afa4')+path('M28 81C30 20 130 20 132 81Q143 129 80 128Q17 129 28 81Z','#c88b65',4)+
    oval(80,97,23,21,cream)+mirror(path('M48 79Q55 86 62 79'))+cheeks()+nose()+
    path('M47 41Q73 4 110 17L128 38Q90 24 78 40Z','#8aa4d5')+
    path('M39 43Q60 28 93 31L94 41Q63 40 44 54Z','#badeec')+oval(128,39,9,9,cream,3),
  cat:()=>scarf('#d87b83')+
    path('M25 79L30 26Q31 20 38 25L61 42Q80 36 99 42L122 25Q129 20 130 26L135 79C148 146 12 146 25 79Z','#e9a45d',4)+
    mirror(path('M37 38L50 49L36 57Z',pink,2.4)+path('M14 80L36 85M14 98L36 95','none',2.8))+
    path('M54 109C52 76 108 76 106 109Q81 134 54 109Z',cream,0)+eyes(55,77)+nose()+
    path('M70 43L72 53M80 41V56M90 43L88 53','none',4)+sparkle(118,108,.75),
  rabbit:()=>mirror(path('M49 71C18 6 55-14 66 29L74 60Z','#fff3e3',4)+path('M51 55Q35 14 50 21Q59 27 61 49Z',pink,0))+
    scarf('#aa95d8')+path('M35 75C42 32 118 32 125 75Q150 127 80 127Q10 127 35 75Z','#fff3e3',4)+
    eyes(56,82)+path('M76 95L80 98L84 95M80 98V103M73 105Q77 107 80 103Q83 107 87 105','none',2.5)+
    path('M104 53Q79 25 81 53Q83 71 104 56Q123 79 126 55Q128 33 104 53Z','#de7a90')+oval(104,55,7,7,gold,2.5),
  dolphin:()=>path('M114 96Q130 124 147 104Q152 127 133 132Q131 149 113 146Q123 126 103 117Z','#7eaaca',3.5)+
    path('M90 48Q99 23 121 28Q112 38 113 64Z','#6098bc')+
    path('M27 82C29 35 100 22 121 70Q130 91 124 125Q114 111 90 115Q39 132 15 104Q2 88 27 82Z','#82bedd',4)+
    path('M17 101Q45 107 72 96Q97 88 117 114Q103 109 87 114Q43 127 17 101Z','#e1f3e8',0)+
    path('M69 100Q65 137 99 120Q87 115 87 105','#6299c3')+oval(55,78,5,6,dark)+oval(56,76,1.5,1.6,'white')+
    oval(68,87,8,4,pink)+path('M13 96Q32 103 40 93','none',2.8)+oval(29,54,6,6,'#ccf5ff',2)+oval(42,34,9,9,'#e6f7ff',2),
  bird:()=>mirror(path('M67 124V142M57 143L67 140L74 144','none',4)+path('M34 88Q12 80 10 103Q24 123 47 109Z','#64b0a4'))+
    path('M35 91Q27 39 68 39Q55 15 80 28Q97 6 95 39Q127 46 125 91Q129 133 80 133Q31 133 35 91Z','#89cdb8',4)+
    path('M39 77Q56 43 80 69Q105 43 121 77Q133 129 80 129Q27 129 39 77Z',cream,0)+
    eyes(57,81)+path('M69 91L80 85L91 91L80 101Z',gold,2.5)+path('M71 92H89','none',1.5)
};
export function portrait(id){
  if(!Object.hasOwn(portraits,id))return '';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="harbor-portrait" aria-hidden="true" viewBox="0 0 160 160" width="320" height="320" stroke="${dark}" stroke-linejoin="round" stroke-linecap="round">
    ${sparkle(18,62,.66)}${sparkle(143,79,.76)}${sparkle(22,124,.48)}${id==='dolphin'?moon:''}${portraits[id]()}</svg>`;
}
