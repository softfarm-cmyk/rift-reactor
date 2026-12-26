/* Pure game engine, independent of DOM. */
(function(root){
'use strict';
const C=6,R=8,POOL='EEEEEEEEEEEEAAAAAAAAAIIIIIIIIIOOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUUDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';
const EASY='AEIOURSTLNDMC';
const VALUES={A:1,B:3,C:3,D:2,E:1,F:4,G:2,H:4,I:1,J:8,K:5,L:1,M:3,N:1,O:1,P:3,Q:10,R:1,S:1,T:1,U:1,V:4,W:4,X:8,Y:4,Z:10};
const shuf=(a,rng)=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const count=(a)=>{let m={};for(const x of a)m[x]=(m[x]||0)+1;return m};
function possible(w,available){let n=count(w);return Object.keys(n).every(k=>n[k]<=(available[k]||0))}
function createEngine(vocab,lexicon,random=Math.random){
 let s;
 const entries=Object.keys(vocab), rand=(a)=>a[Math.floor(random()*a.length)], tile=l=>({id:++s.serial,l});
 function available(){return count(s.board.flat().filter(Boolean).map(t=>t.l))}
 function total(){return s.board.flat().filter(Boolean).length}
 function interval(){if(s.mode==='adventure'&&s.riseInterval)return s.riseInterval;return s.mode==='sprint'?Math.max(6500,12500-450*(s.level-1)):Math.max(6500,17000-800*(s.level-1))}
 function accessible(w){return possible(w,available())}
 function candidate(max=12,needed=false){let a=entries.filter(w=>w.length<=max&&!s.used.has(w)&&(!needed||accessible(w)));let tier=Math.min(3,1+Math.floor(s.words.length/3));let b=a.filter(w=>vocab[w].tier===tier);if(!b.length)b=a.filter(w=>vocab[w].tier<=tier);return rand(b.length?b:a)||null}
 function gravity(){for(let c=0;c<C;c++){let col=[];for(let r=R-1;r>=0;r--)if(s.board[r][c])col.push(s.board[r][c]);for(let r=R-1;r>=0;r--)s.board[r][c]=col[R-1-r]||null}}
 function put(l){let cols=[];for(let c=0;c<C;c++){let top=R;for(let r=0;r<R;r++)if(s.board[r][c]){top=r;break}if(top>0)cols.push([c,top-1])}if(!cols.length)return false;let bottom=Math.max(...cols.map(x=>x[1]));let [c,r]=rand(cols.filter(x=>x[1]===bottom));s.board[r][c]=tile(l);return true}
 function seed(word,min){let letters=word?Array.from(word):[];while(letters.length<min)letters.push(rand(POOL));for(let l of shuf(letters,random))put(l)}
 // Adventure clues draw from a curated chapter vocabulary pool. Always keep the
 // active clue achievable, even when another valid word consumes its letters.
 function adventureTarget(force=false){
   if(force||!s.target||s.used.has(s.target)){
     let pending=s.quest.filter(w=>!s.used.has(w));s.target=pending.length?rand(pending):null;s.hints=0;
   }
   if(!s.target)return;
   let have=available(),need=[];for(let l of s.target){if(have[l]>0)have[l]--;else need.push(l)}
   for(let l of need){
     if(total()<32&&put(l))continue;
     let spare=s.board.flat().find(t=>t&&!s.selected.includes(t.id)&&have[t.l]>0);
     if(spare){have[spare.l]--;spare.l=l}
   }
 }
 function chooseTarget(force=false){if(s.mode==='adventure'){adventureTarget(force);return}if(!force&&s.target&&!s.used.has(s.target)&&accessible(s.target))return;
  let w=candidate(s.level===1?5:Math.min(10,s.level+5),true);if(!w)w=candidate(12,true);
  if(!w&&total()<C*R-8){w=candidate(7,false);if(w){let have=available(),need=[];for(let l of w){if(have[l]>0)have[l]--;else need.push(l)}seed(need.join(''),need.length);if(!accessible(w))w=null}}
  s.target=w;s.hints=0
 }
 function refill(){let min=['study','adventure'].includes(s.mode)?21:13;if(total()<min){let w=candidate(6,false)||'GROW';let n=Math.max(min-total(),w.length);seed(w,n)}chooseTarget()}
 function start(mode,options={}){s={mode,riseInterval:mode==='adventure'?Math.max(0,Number(options.rise)||0):0,hintLimit:mode==='adventure'?Math.max(1,Number(options.hints)||12):12,quest:mode==='adventure'?(options.targets||entries).filter(w=>vocab[w]&&lexicon.has(w)&&w.length>=3&&w.length<=12):[],board:Array.from({length:R},()=>Array(C).fill(null)),serial:0,score:0,level:1,combo:1,charge:0,selected:[],used:new Set(),words:[],target:null,hints:0,elapsed:0,rise:0,previous:-Infinity,phase:'playing',reason:null};let w=mode==='adventure'?(rand(s.quest)||'GROW'):(candidate(5)||'GROW');seed(w,24);s.target=w;return s}
 function getTile(id){return s.board.flat().find(t=>t&&t.id===id)}
 function selectedWord(){return s.selected.map(id=>getTile(id)?.l||'').join('')}
 function select(id){if(s.phase!=='playing'||!getTile(id))return false;let i=s.selected.indexOf(id);if(i>=0){s.selected=s.selected.slice(0,i);return true}if(s.selected.length>=12)return false;s.selected.push(id);return true}
 function type(l){if(s.phase!=='playing')return false;let a=s.board.flat().filter(t=>t&&t.l===l&&!s.selected.includes(t.id));return a.length?select(a[0].id):false}
 function clear(){s.selected=[]}
 function undo(){s.selected.pop()}
 function submit(){if(s.phase!=='playing')return {ok:false,reason:'Game is paused.'};let w=selectedWord();if(w.length<3)return{ok:false,reason:'Build a word of at least 3 letters.'};if(!lexicon.has(w))return{ok:false,reason:'Not in our word list. Try a different word.'};if(s.used.has(w))return{ok:false,reason:'You already played that word this round.'};let featured=w===s.target;let isKnown=!!vocab[w];s.combo=(s.elapsed-s.previous<=12000)?Math.min(5,s.combo+1):1;s.previous=s.elapsed;
  const base=w.length*w.length*10+Array.from(w).reduce((a,l)=>a+(VALUES[l]||1)*5,0);
  let points=base*s.combo+(featured?Math.max(100,250-s.hints*25):0);
  s.score+=points;s.used.add(w);s.words.unshift({w,points,featured,known:isKnown});s.level=1+Math.floor(s.words.length/4);s.charge=Math.min(100,s.charge+w.length*5+(featured?20:0));let ids=new Set(s.selected);s.board=s.board.map(row=>row.map(t=>t&&ids.has(t.id)?null:t));s.selected=[];gravity();if(featured)s.target=null;refill();return{ok:true,w,points,featured,known:isKnown,combo:s.combo};
 }
 function addRow(){if(s.board[0].some(Boolean)){s.phase='over';s.reason='The tower reached the top.';return false}let w=candidate(6,false)||'GROW';let letters=[...w];while(letters.length<C)letters.push(rand(POOL));s.board.shift();s.board.push(shuf(letters,random).map(tile));gravity();chooseTarget();return true}
 function tick(ms){if(s.phase!=='playing')return false;s.elapsed+=ms;if(s.mode==='sprint'&&s.elapsed>=120000){s.elapsed=120000;s.phase='over';s.reason='Time is up!';return true}if(s.mode==='study'||(s.mode==='adventure'&&!s.riseInterval))return false;s.rise+=ms;if(s.rise>=interval()){s.rise-=interval();addRow();return true}return false}
 function surge(){if(s.charge<100||s.phase!=='playing')return false;s.charge=0;s.board[R-1]=Array(C).fill(null);s.selected=[];gravity();refill();return true}
 function hint(){if(s.phase!=='playing'||!s.target)return false;if(s.hints>=Math.min(s.target.length,s.hintLimit))return false;s.hints++;return true}
 function pause(){if(s.phase==='playing'){s.phase='paused';return true}return false}
 function resume(){if(s.phase==='paused'){s.phase='playing';return true}return false}
 return {start,get state(){return s},interval,available,total,selectedWord,select,type,clear,undo,submit,tick,surge,hint,pause,resume,accessible};
}
root.WordAscent={createEngine,C,R,VALUES,possible,count};
})(typeof module!=='undefined'?module.exports:window);
