import {groups,board,settings,defaults} from './settings.mjs';
import {looks} from './looks.mjs';

const slideSeconds=1.6;

// The look buttons and the settings panel. `apply` receives every setting that
// changed. `present` shows a look's layers and caption, over the same time.
export function tuning(apply,present){
  const values={...defaults};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const panel=document.querySelector('#settings'),strip=document.querySelector('#looks');
  const rows=new Map(settings.map(entry=>[entry[0],settingRow(entry)]));
  const buttons=looks.map(entry=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=entry.name;
    entry.swatch.forEach((color,i)=>button.style.setProperty('--swatch-'+i,color));
    button.onclick=()=>pick(entry);
    strip.append(button);
    return button;
  });
  // The same sliders lead for every look, then its colors. The rest follow in their groups.
  const lead=document.createElement('section'),shared=board.flatMap(({keys})=>keys);
  const heading=name=>{const h=document.createElement('h2');h.textContent=name;return h};
  for(const {name,keys} of board)lead.append(heading(name),...keys.map(key=>rows.get(key).row));
  lead.append(heading('Colors'));
  const folds=groups.map(({name})=>{
    const fold=document.createElement('details'),summary=document.createElement('summary');
    summary.textContent=name;fold.append(summary);
    return fold;
  });
  panel.append(lead,...folds);
  let look,slide=null;
  mark(looks[0]);

  function settingRow([key,label,value,min,max,step,hint]){
    const row=document.createElement('label'),name=document.createElement('span'),output=document.createElement('output');
    const input=document.createElement('input');
    const color=typeof value==='string';
    name.textContent=label;row.title=hint;row.className='setting';
    input.type=color?'color':'range';input.id=key;
    if(!color)Object.assign(input,{min,max,step});
    row.append(name,output,input);
    const digits=color?0:(String(step).split('.')[1]??'').length;
    function sync(){
      const now=values[key];
      input.value=now;
      output.textContent=color?now:now.toFixed(digits);
      if(!color)input.style.setProperty('--fill',(now-min)/(max-min)*100+'%');
    }
    input.oninput=()=>{
      // A setting the reader moves leaves the slide where it is.
      if(slide)slide.moves=slide.moves.filter(move=>move.key!==key);
      values[key]=color?input.value:input.valueAsNumber;
      sync();apply(values,[key]);
    };
    sync();
    return {row,sync};
  }
  function mark(next){
    look=next;
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(looks[i]===look)));
    lead.append(...look.colors.map(key=>rows.get(key).row));
    const first=[...shared,...look.colors];
    groups.forEach((group,i)=>{
      folds[i].append(...group.settings.filter(([key])=>!first.includes(key)).map(([key])=>rows.get(key).row));
    });
  }
  function pick(next){
    mark(next);
    buttons[looks.indexOf(next)].scrollIntoView({block:'nearest',inline:'nearest'});
    // Start from what is on screen, so a look picked mid-slide carries on from there.
    const moves=settings.map(([key])=>({key,from:values[key],to:look.settings[key]??defaults[key]})).filter(({from,to})=>from!==to);
    slide={moves,age:0};
    const seconds=reduced.matches?0:slideSeconds;
    present(look,seconds);
    if(!seconds)advance(slideSeconds);
  }
  function advance(seconds){
    if(!slide)return;
    slide.age+=seconds;
    const t=Math.min(1,slide.age/slideSeconds),eased=t*t*(3-2*t);
    for(const {key,from,to} of slide.moves){
      values[key]=t===1?to:blend(from,to,eased);
      rows.get(key).sync();
    }
    apply(values,slide.moves.map(({key})=>key));
    if(t===1)slide=null;
  }
  // The realistic pond exactly as it started, for the breakdown.
  function natural(){
    if(look!==looks[0]||settings.some(([key])=>values[key]!==defaults[key]))pick(looks[0]);
  }
  return {advance,natural};
}

function blend(from,to,t){
  const mix=(a,b)=>a+(b-a)*t;
  if(typeof from!=='string')return mix(from,to);
  const channel=(color,i)=>parseInt(color.slice(i,i+2),16);
  return '#'+[1,3,5].map(i=>Math.round(mix(channel(from,i),channel(to,i))).toString(16).padStart(2,'0')).join('');
}
