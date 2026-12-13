// Original scalable scenery. Keep the middle quiet for the clock.
let seq=0;
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const hash=i=>(Math.sin(i*767.33+71)*261.6%1+1)%1;
const skies={
  dawn:['#777ba7','#ef9c88','#f4ca95','#67648b','#fff2c7'],
  day:['#6196bd','#a6d3dc','#f7dea5','#466d93','#fff6cc'],
  dusk:['#514876','#cf7281','#ffb974','#554a73','#ffe3af'],
  night:['#161932','#343969','#65638c','#252443','#fce8ac']
};
export function timeOfDay(hour=new Date().getHours()){
  return hour<5||hour>=19?'night':hour<8?'dawn':hour<16?'day':'dusk';
}
const stars=(n,w,h)=>many(n,i=>`<circle cx="${hash(i)*w}" cy="${hash(i+182)*h}" r="${i%11===1?1.8:0.85}" opacity="${hash(i+78)*.62+.28}"/>`);
const pine=(x,y,s,c)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M-3 0V-31H3V0ZM0-117L-23-66L-12-69L-34-32L-20-36L-42-11Q0-1 42-11L20-36L34-32L12-69L23-66Z"/></g>`;
const waves=(n,w,y)=>many(n,i=>`<path d="M${hash(i)*w} ${y+hash(i+68)*66}q7 -2 ${6+hash(i+11)*32} 0" opacity="${.2+hash(i+37)*.55}"/>`);
const building=(x,y,w,c,light)=>`<g transform="translate(${x} ${y})"><rect width="${w}" height="264" rx="2" fill="${c}"/>${many(5,r=>many(3,k=>hash(x+r*7+k)>.56?`<rect x="${4+k*w/3.5}" y="${8+r*18}" width="${w/6}" height="7" rx="1" opacity="${hash(x+r*7+k)}" fill="${light}"/>`:''))}</g>`;
const ocean=()=>`<path d="M30 0L240 0L570 320H390ZM310 0H370L650 320H566ZM700 0H760L650 320H500Z" fill="#b1ffff" opacity=".11"/>
    ${many(13,i=>`<g transform="translate(${hash(i)*1000} ${40+hash(i+5)*192}) scale(${hash(i+74)+.3})"><path fill="#13516a" d="M-20 0Q-5-15 13 0L24-10V10L13 0Q-5 15-20 0"/><circle cx="-12" cy="0" r="1" fill="white"/></g>`)}
    ${many(18,i=>`<circle cx="${hash(i+21)*1000}" cy="${hash(i+4)*290}" r="${hash(i+22)*8+2}" fill="none" stroke="#c6ffff" opacity=".43"/>`)}
    ${many(36,i=>`<path d="M${i*29} 320q-36 -40 0 -${30+hash(i)*100}" fill="none" stroke="${['#277c84','#1d6171','#f59d84','#376282'][i%4]}" stroke-width="${i%3+6}" stroke-linecap="round"/>`)}`;
const tatami=()=>`<path d="M0 0H200V310H0ZM1000 0H800V310H1000Z" fill="#f8d8a4" opacity=".87"/><g stroke="#704233" stroke-width="6">${many(10,i=>`<path d="M${i<5?i*49:804+(i-5)*49} 0V310"/>`)}${many(6,i=>`<path d="M0 ${i*52}H200M800 ${i*52}H1000"/>`)}</g><path d="M200 0V310M800 0V310M0 302H1000" stroke="#482d2c" stroke-width="15"/>`;
export function scenery(scene='stars',phase=timeOfDay()){
  const id='view'+(++seq),[top,mid,low,land,light]=skies[phase],night=phase==='night';
  const sea=scene==='ocean';
  const backdrop=sea?ocean():
    `<g fill="${light}">${night?stars(130,1000,240):''}
    <circle cx="765" cy="99" r="72" opacity=".08"/><circle cx="765" cy="99" r="54" opacity=".14"/>
    ${night?'<path d="M785 60A43 43 0 1 0 803 125A42 42 0 0 1 785 60"/>':'<circle cx="765" cy="99" r="36"/>'}</g>
    <path d="M0 120Q126 140 220 210T457 223Q580 160 696 218T1000 156V320H0" fill="${land}" opacity=".42"/>
    <path d="M0 196Q189 132 325 230T660 231T1000 207V320H0" fill="${land}" opacity=".67"/>
    ${scene==='city'?many(34,i=>building(i*31,125+hash(i)*134,34,land,light))+many(23,i=>building(i*45,164+hash(i+25)*110,48,'#202842',light)):
      scene==='forest'?many(34,i=>pine(i*31,263,hash(i)*1.25+.4,land))+many(19,i=>pine(i*56,294,hash(i)*1.5+.6,'#183b45'))+`<g fill="#fff0a7">${stars(72,1000,300)}</g>`:
      `<path fill="${mid}" d="M0 231H1000V320H0Z"/><path fill="${land}" opacity=".53" d="M0 231H1000V320H0Z"/>
      <path d="M758 231L738 304H796L773 231" fill="${light}" opacity=".14"/><g fill="none" stroke="${light}" stroke-linecap="round">${waves(145,1000,231)}</g>
      <path fill="${land}" d="M112 256L204 256L192 263H126ZM159 250V196L122 250ZM164 250H191L164 214Z"/>
      <path fill="${land}" d="M0 266Q94 299 166 310H0ZM892 255Q928 221 1000 209V300Z"/>
      <path fill="#efe2bd" d="M927 242L933 167H945L953 237Z"/><path fill="#bf7268" d="M929 222L930 207H950L951 222ZM932 188L933 174H946L947 188ZM924 155L939 140L954 155Z"/>
      <rect x="929" y="155" width="20" height="15" fill="#ffe39b"/><path d="M930 161L650 130V191Z" opacity=".11" fill="#fff6aa"/>`}
    ${scene==='tatami'?tatami():''}`;
  return `<svg class="harbor-view" aria-hidden="true" viewBox="0 0 1000 310" preserveAspectRatio="none">
    <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${sea?'#50b9bd':top}"/><stop offset=".65" stop-color="${sea?'#23799d':mid}"/><stop offset="1" stop-color="${sea?'#223f65':low}"/></linearGradient></defs>
    <rect fill="url(#${id})" width="1000" height="310"/>${backdrop}</svg>`;
}

export function islandArt(stage){
  const id='island'+(++seq);
  const palm=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0Q14 -47 -6 -82" fill="none" stroke="#975645" stroke-width="10"/><path d="M-5 -80Q-46 -106 -56 -60Q-38 -78 -5 -80Q-34 -55 -15 -37Q-13 -57 -5 -80Q29 -75 44 -47Q48 -90 -5 -80Q14 -106 34 -100Q7 -123 -5 -80Q-14 -120 -48 -114Q-26 -106 -5 -80" fill="#259283"/></g>`;
  const hut='<path fill="#bb7155" d="M251 190V130H370V190Z"/><path fill="#fff1c7" d="M236 133L310 76L381 133Z"/><path fill="#e99358" d="M227 129L310 63L391 129L382 137L310 79L235 137Z"/><rect x="298" y="145" width="23" height="45" fill="#683e53"/><path stroke="#ffe197" stroke-width="17" d="M269 150V171M347 150V171"/>';
  const tower='<path d="M444 184L451 71H474L487 184Z" fill="#ffecdc"/><path d="M442 64L463 43L484 64ZM449 98H478V118H447ZM445 144H481V161H443Z" fill="#ed765c"/><rect x="449" y="64" width="29" height="15" fill="#ffdb6f"/><path d="M462 71L612 49V91Z" fill="#fff5b0" opacity=".35"/>';
  const boat='<path d="M43 209H118L105 220H54ZM80 136V203H48ZM85 147V203H115Z" fill="#fff1d0"/>'+many(16,i=>`<circle cx="${170+i*17}" cy="${90+Math.sin(i/5)*26}" r="4" fill="${i%2?'#ffec95':'#ffaf84'}"/>`);
  return `<svg class="island-art" role="img" aria-label="共養島嶼第 ${stage+1} 階" viewBox="0 0 640 280">
    <defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="#262c5c"/><stop offset=".53" stop-color="#b87593"/><stop offset=".54" stop-color="#377c9a"/><stop offset="1" stop-color="#1a415e"/></linearGradient></defs>
    <rect width="640" height="280" rx="22" fill="url(#${id})"/><g fill="#ffefb9">${stars(73,640,124)}<circle cx="530" cy="58" r="28"/></g>
    <g fill="none" stroke="#a6dee6">${waves(126,640,155)}${waves(80,640,221)}</g>
    <ellipse cx="315" cy="207" rx="202" ry="38" fill="#6bc2bf"/><ellipse cx="315" cy="201" rx="181" ry="36" fill="#f8d39b"/>
    <ellipse cx="310" cy="187" rx="157" ry="37" fill="#67b887"/>
    ${stage>=1?palm(200,196,.9)+palm(402,172,.7):''}
    ${stage>=2?hut:''}${stage>=3?tower:''}${stage>=4?boat:''}
  </svg>`;
}
