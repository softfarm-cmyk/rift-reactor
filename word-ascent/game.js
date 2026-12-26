'use strict';
const $=id=>document.getElementById(id);
const {createEngine,C,R,VALUES}=WordAscent;
const engine=createEngine(VOCAB,WORDS);
const J=WordJourney;
const modes={adventure:'ADVENTURE',ascent:'ASCENT',sprint:'2-MIN SPRINT',study:'STUDY'};
const safe=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('word-ascent:'+key))??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage.setItem('word-ascent:'+key,JSON.stringify(value))}catch{}};
let vault=safe('vault',{}),best=safe('best',{}),audioOn=safe('sound',true),lastDiscovery=Object.keys(vault).sort((a,b)=>vault[b]-vault[a])[0],mode='adventure',screen='home',modalPaused=false,last=performance.now(),lastClue=null,clueLabel='',lastIds=new Set(),audioCtx;
let progress=J.clean(safe('journey',{})),world=J.frontier(progress),completedChapter=null;
const chapter=()=>J.WORLDS[world];
const journeyCount=()=>J.count(progress,world);
const isAdventure=()=>mode==='adventure';
const guide=()=>isAdventure()?chapter().speaker.toUpperCase():'MOSI';
const timed=()=>mode==='ascent'||mode==='sprint'||(isAdventure()&&!!chapter().rise);
function scene(el,friendId,w){let a=$(el),f=$(friendId);a.dataset.world=w.id;a.dataset.companion=w.companion||'';f.hidden=!w.companion;f.dataset.friend=w.companion||'';f.setAttribute('aria-label',w.companion?w.speaker+' has joined the adventure':'')}
function difficulty(w){return w.rise?'Rise '+w.rise/1000+'s · '+w.hints+' hint'+(w.hints===1?'':'s')+' per word':'Untimed · unlimited hints'}
const chapterOptions=()=>({targets:J.remaining(progress,world),...J.settings(world)});
function currentSpeaker(name,line){$('speaker').textContent=name;$('guideMessage').textContent=line}
const fmt=(n,len=5)=>String(Math.floor(n)).padStart(len,'0');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function sound(kind){if(!audioOn)return;try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();let o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime;o.type=kind==='invalid'?'triangle':'sine';o.frequency.setValueAtTime(kind==='submit'?640:kind==='invalid'?135:kind==='surge'?330:500,t);o.frequency.exponentialRampToValueAtTime(kind==='submit'?970:kind==='invalid'?85:kind==='surge'?900:410,t+.09);g.gain.setValueAtTime(.045,t);g.gain.exponentialRampToValueAtTime(.0001,t+.13);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+.14)}catch{}}
function note(text,type=''){
 const f=$('feedback');f.textContent=text;f.className='feedback '+type;$('sr').textContent=text;
 if(type==='good'){let line=text.includes('Clue solved')?'Brilliant! Another word discovered.':text.includes('Bottom row')?'A fresh path! Keep climbing.':'Great work! Keep going.';currentSpeaker(isAdventure()&&chapter().companion?guide():text.includes('Clue solved')?'PIP':'MOSI',line);document.querySelector('.companion-art')?.classList.remove('celebrate');void document.querySelector('.companion-art')?.offsetWidth;document.querySelector('.companion-art')?.classList.add('celebrate')}
 else if(type==='bad')currentSpeaker(guide(),'Keep trying. Every attempt helps you learn.');
 else if(text.includes('tower rises'))currentSpeaker(guide(),'The tower is rising! Make room.');
 else if(text.includes('Hint'))currentSpeaker(guide(),'A little clue can go a long way.');
 else if(screen==='playing')currentSpeaker(isAdventure()?chapter().speaker.toUpperCase():'MOSI',isAdventure()?chapter().mission:'You can make any word with the letters.');
 else currentSpeaker(isAdventure()?chapter().speaker.toUpperCase():'MOSI & PIP',isAdventure()?chapter().intro:'Ready for a word adventure?');
}
function renderJourney(){
 const w=chapter(),n=journeyCount(),goal=w.goal,ratio=Math.min(n/goal,1);
 document.body.dataset.world=w.id;document.body.dataset.gameMode=mode;
 scene('companionArt','guideFriend',w);scene('overlayScene','sceneFriend',w);
 $('chapterCard').hidden=!isAdventure();$('chapterLabel').textContent='CHAPTER '+(world+1)+' OF '+J.WORLDS.length;
 $('chapterName').textContent=w.name;$('chapterIcon').textContent=w.icon;$('chapterDifficulty').textContent=difficulty(w);
 $('chapterProgress').setAttribute('aria-valuemax',goal);$('chapterProgress').setAttribute('aria-valuenow',Math.min(n,goal));$('chapterProgress').firstElementChild.style.width=(ratio*100)+'%';
 $('chapterCount').textContent=J.complete(progress,world)?'Completed · '+n+' words':n+' / '+goal+' words';
 $('homeChapter').hidden=!isAdventure()||screen!=='home';$('homeChapterName').textContent=w.name;$('homeChapterCount').textContent=J.complete(progress,world)?'Mastered':n+' / '+goal+' words';
 $('clueQuest').textContent=isAdventure()?'CHAPTER WORD':'WORD TO DISCOVER';
}
function renderMap(){
 $('mapSummary').textContent=J.WORLDS.filter((w,i)=>J.complete(progress,i)).length+' of '+J.WORLDS.length+' chapters completed. Discover unique clue words to unlock the next place.';
 $('mapReward').hidden=!J.WORLDS.every((w,i)=>J.complete(progress,i));
 $('mapWorlds').innerHTML=J.WORLDS.map((w,i)=>{
  let allowed=J.unlocked(progress,i),done=J.complete(progress,i),n=J.count(progress,i),active=i===world;
  return '<button class="map-world'+(allowed?'':' locked')+(active?' current':'')+'" data-chapter="'+i+'" '+(allowed?'':'disabled')+'><div class="map-art world-art" data-world="'+w.id+'"><span class="map-state">'+(done?'✓ Completed':allowed?'Chapter '+(i+1):'Locked')+'</span>'+(allowed&&w.companion?'<span class="map-friend new-friend" data-friend="'+w.companion+'" aria-label="Meet '+w.speaker+'"></span>':'')+'</div><div class="map-info"><h3>'+w.name+'</h3><p>'+w.subtitle+'</p><div class="map-challenge">'+(w.rise?'Rise '+w.rise/1000+'s · '+w.hints+' hint'+(w.hints===1?'':'s'):'Untimed')+'</div><div class="map-mini-meter"><i style="width:'+Math.min(100,n/w.goal*100)+'%"></i></div><span>'+ (allowed?(done?n+' words discovered':n+' / '+w.goal+' discoveries'):'Complete '+J.WORLDS[i-1].name)+'</span>'+(done?'<strong>'+w.reward+'</strong>':'')+'</div></button>';
 }).join('');
}
function exportProgress(){
 const code=JSON.stringify({version:1,journey:progress,vault,best});
 $('saveCode').value=code;$('saveCode').select();
 if(navigator.clipboard?.writeText){navigator.clipboard.writeText(code).then(()=>$('saveFeedback').textContent='Copied! Paste this save code into the game on the new website.').catch(()=>$('saveFeedback').textContent='Save code selected. Copy it to keep a backup.')}
 else $('saveFeedback').textContent='Save code selected. Copy it to keep a backup.';
}
function restoreProgress(){
 try{
  const raw=$('saveCode').value.trim();if(!raw||raw.length>100000)throw Error();
  const x=JSON.parse(raw);if(x.version!==1||!x.journey||typeof x.journey!=='object'||!x.vault||typeof x.vault!=='object')throw Error();
  const incoming=J.clean(x.journey);
  // Merge, never erase a learner's existing discoveries. Only valid vocabulary entries.
  for(const w of J.WORLDS)progress[w.id]=[...new Set([...(progress[w.id]||[]),...incoming[w.id]])];
  for(const [word,date] of Object.entries(x.vault))if(Object.prototype.hasOwnProperty.call(VOCAB,word)&&Number.isFinite(date)&&date>=0)vault[word]=Math.max(Number(vault[word])||0,Math.min(date,Date.now()));
  for(const m of Object.keys(modes)){let v=x.best?.[m];if(Number.isFinite(v)&&v>=0)best[m]=Math.min(999999999,Math.max(best[m]||0,Math.floor(v)))}
  lastDiscovery=Object.keys(vault).sort((a,b)=>vault[b]-vault[a])[0];save('journey',progress);save('vault',vault);save('best',best);
  modalPaused=false;world=J.frontier(progress);mode='adventure';screen='home';setMode('adventure');home();renderMap();$('saveFeedback').textContent='Progress restored. Your discoveries and unlocked worlds are ready.';
 }catch{$('saveFeedback').textContent='That save code could not be read. Copy it again from the game you want to restore.'}
}
$('exportSave').onclick=exportProgress;$('importSave').onclick=restoreProgress;
function setMode(next){mode=next;document.querySelectorAll('.mode-choice').forEach(x=>{x.classList.toggle('active',x.dataset.mode===mode);x.setAttribute('aria-pressed',x.dataset.mode===mode)});renderJourney();renderStats();renderTime();if(screen==='home'){overlay();note('Find any word with at least 3 letters.')}sound('tap')}
function animate(text){const e=$('floating');e.textContent=text;e.classList.remove('show');void e.offsetWidth;e.classList.add('show')}
function timeFmt(ms){let sec=Math.max(0,Math.ceil(ms/1000));return fmt(Math.floor(sec/60),2)+':'+fmt(sec%60,2)}
function board(){const s=engine.state,b=$('board');let old=lastIds;lastIds=new Set();b.textContent='';const fragment=document.createDocumentFragment();for(let r=0;r<R;r++)for(let c=0;c<C;c++){const cell=document.createElement('div');cell.className='cell'+(r===0?' top':'');const t=s?.board[r][c];if(t){let i=s.selected.indexOf(t.id),btn=document.createElement('button');btn.className='tile'+('AEIOU'.includes(t.l)?' vowel':VALUES[t.l]>=4?' rare':'')+(i>=0?' selected':'')+(!old.has(t.id)?' new':'');if(s.target&&s.hints&&s.target.slice(0,s.hints).includes(t.l)&&i<0)btn.classList.add('hint');btn.textContent=t.l;btn.dataset.id=t.id;btn.dataset.value=VALUES[t.l];btn.dataset.order=i+1;btn.setAttribute('aria-label',t.l+' tile'+(i>=0?', selected '+(i+1):''));btn.setAttribute('aria-pressed',i>=0);btn.disabled=s.phase!=='playing';cell.append(btn);lastIds.add(t.id)}fragment.append(cell)}b.append(fragment)}
function renderTray(){let s=engine.state,w=s?engine.selectedWord():'';$('length').textContent=w.length+' '+(w.length===1?'letter':'letters');$('wordDisplay').innerHTML=w?Array.from(w).map(l=>'<span class="selected-letter">'+l+'</span>').join(''):'<span class="placeholder">Tap letters to build a word</span>';const active=screen==='playing';$('undo').disabled=!active||!w.length;$('clear').disabled=!active||!w.length;$('submit').disabled=!active||w.length<3}
function renderClue(){let s=engine.state,w=s?.target;$('bonus').textContent=w&&screen!=='home'?'+'+Math.max(100,250-s.hints*25):'+250';$('hint').disabled=screen!=='playing'||!w||s.hints>=Math.min(w.length,s.hintLimit);if(screen==='home'||!w){$('clueHeading').textContent='Solve the clue';$('clueDefinition').textContent=screen==='home'?'A vocabulary challenge appears when you start. Form the word using the tiles.':'Build another word to unlock a new clue.';$('clueSlots').innerHTML=Array(5).fill('<i>?</i>').join('');$('clueFoot').textContent='Clue words give extra points and unlock a definition.';return}
$('clueHeading').textContent='Find this word';$('clueDefinition').textContent=VOCAB[w].definition;$('clueSlots').innerHTML=Array.from(w).map((l,i)=>'<i class="'+(i<s.hints?'revealed':'')+'">'+(i<s.hints?l:'·')+'</i>').join('');$('clueFoot').textContent=w.length+' letters · '+Math.max(100,250-s.hints*25)+' bonus points';$('hint').textContent=isAdventure()&&chapter().rise?('Hint · '+Math.max(0,Math.min(w.length,s.hintLimit)-s.hints)+' left'):s.hints?'Reveal another letter':'Reveal a letter';}
function renderStats(){let s=engine.state;const score=screen==='home'?0:s?.score||0;$('score').textContent=fmt(score);$('best').textContent=fmt(best[mode]||0);$('level').textContent=fmt(isAdventure()?world+1:screen==='home'?1:s?.level||1,2);$('combo').textContent='×'+(screen==='home'?1:s?.combo||1);const ch=screen==='home'?0:s?.charge||0;$('chargeVal').textContent=ch+'%';$('chargeBar').style.width=ch+'%';$('surge').disabled=screen!=='playing'||ch<100;$('mode').textContent=modes[mode];$('status').textContent=screen==='playing'?'ONLINE':screen==='paused'?'PAUSED':['over','chapter','review'].includes(screen)?'COMPLETE':'STANDBY';$('dot').classList.toggle('online',screen==='playing');$('pause').disabled=!['playing','paused'].includes(screen);$('pause').textContent=screen==='paused'?'▶':'Ⅱ';$('pause').setAttribute('aria-label',screen==='paused'?'Resume':'Pause');}
function renderTime(){let s=engine.state;if(screen==='home'||!s){$('timer').textContent='--:--';$('pressureTime').textContent='—';$('pressureBar').style.width='0%';$('pressureLabel').textContent=isAdventure()?'CHAPTER WORDS':'NEXT RISE';if(isAdventure()){$('pressureTime').textContent=journeyCount()+'/'+chapter().goal;$('pressureBar').style.width=Math.min(100,journeyCount()/chapter().goal*100)+'%'}return}$('timer').textContent=mode==='sprint'?timeFmt(120000-s.elapsed):!timed()?'UNTIMED':timeFmt(s.elapsed);if(!timed()){$('pressureTime').textContent=isAdventure()?journeyCount()+'/'+chapter().goal:'—';$('pressureLabel').textContent=isAdventure()?'CHAPTER WORDS':'STUDY MODE';$('pressureBar').style.width=isAdventure()?Math.min(100,journeyCount()/chapter().goal*100)+'%':'0%';$('pressureBar').classList.remove('danger')}else{let p=s.rise/engine.interval();$('pressureLabel').textContent='NEXT RISE';$('pressureTime').textContent=Math.max(0,Math.ceil((engine.interval()-s.rise)/1000))+'s';$('pressureBar').style.width=Math.min(p*100,100)+'%';$('pressureBar').classList.toggle('danger',p>.78)}}
function renderVault(){const n=Object.keys(vault).length;$('vaultCount').textContent=n;if(lastDiscovery&&VOCAB[lastDiscovery]){let v=VOCAB[lastDiscovery];$('latest').innerHTML='<h3>'+lastDiscovery+'</h3><p>'+esc(v.definition)+'</p><p class="example">'+esc(v.example)+'</p>'}else $('latest').innerHTML='<span class="empty-label">Your next discovery awaits.</span>';$('vaultProgressText').textContent=n+' of '+Object.keys(VOCAB).length+' featured words discovered';$('vaultProgress').style.width=(n/Object.keys(VOCAB).length*100)+'%';let q=$('vaultSearch').value.toUpperCase();let w=Object.keys(vault).filter(x=>VOCAB[x]&&x.includes(q)).sort((a,b)=>vault[b]-vault[a]);$('vaultList').innerHTML=w.length?w.map(x=>'<article class="vault-entry"><h3>'+x+'</h3><p>'+esc(VOCAB[x].definition)+'</p><p class="example">'+esc(VOCAB[x].example)+'</p></article>').join(''):'<p class="empty-label">'+(q?'No matching discoveries.':'Discover a featured word while you play to start your vault.')+'</p>';$('practice').disabled=!n}
function renderRound(){let words=screen==='home'?[]:engine.state?.words||[];$('roundCount').textContent=words.length;$('roundWords').innerHTML=words.length?words.map(x=>'<span class="word-chip'+(x.featured?' featured':'')+'">'+x.w+' <strong>+'+x.points+'</strong></span>').join(''):'<span class="empty-label">No words yet</span>'}
function renderAll(){renderJourney();board();renderTray();renderClue();renderStats();renderTime();renderVault();renderRound()}
function overlay(){
 const o=$('overlay'),s=engine.state;document.body.dataset.screen=screen;o.hidden=screen==='playing';$('modePicker').hidden=screen!=='home';$('homeChapter').hidden=screen!=='home'||!isAdventure();$('overlayScene').hidden=!['home','chapter','review'].includes(screen);
 if(screen==='home'){
   $('overlayTag').textContent=chapter().companion?'ADVENTURE · MEET '+chapter().speaker.toUpperCase():'MOSI & PIP’S WORD ADVENTURE';$('overlayTitle').innerHTML='Word Ascent<span>.</span>';
   $('overlayText').textContent=isAdventure()?(chapter().companion?chapter().speaker+' joins your journey. '+difficulty(chapter())+'.':'Find words with Mosi and Pip. Unlock the next world.'):'Make words. Clear the tower. Reach new heights.';
   $('start').textContent=isAdventure()?(journeyCount()?'Continue adventure':'Explore '+chapter().name):'Let’s climb!';
   $('overlaySecondary').textContent='How to play';
 }else if(screen==='chapter'){
   const i=completedChapter,w=J.WORLDS[i],lastWorld=i===J.WORLDS.length-1;let next=J.WORLDS[Math.min(i+1,J.WORLDS.length-1)];
   scene('overlayScene','sceneFriend',lastWorld?w:next);
   $('overlayTag').textContent=lastWorld?'ADVENTURE COMPLETE':'CHAPTER COMPLETE';
   $('overlayTitle').textContent=lastWorld?'Lantern word master!':next.name+' unlocked!';
   $('overlayText').textContent=w.complete+' '+w.goal+' words discovered · '+w.reward+' earned.'+(next.companion&&!lastWorld?' Meet '+next.speaker+' in the next world.':'');
   $('start').textContent=lastWorld?'Keep exploring':'Enter '+next.name;
   $('overlaySecondary').textContent='World map';
 }else if(screen==='review'){
   $('overlayTag').textContent='CHAPTER WORD COLLECTION COMPLETE';$('overlayTitle').textContent=chapter().name+' explored!';$('overlayText').textContent='You have finished every clue in this round. Revisit the chapter to keep practising, or explore somewhere else.';$('start').textContent='Practise again';$('overlaySecondary').textContent='World map';
 }else if(screen==='paused'){
   $('overlayTag').textContent='A LITTLE REST';$('overlayTitle').textContent='Paused';$('overlayText').textContent=chapter().speaker+' is waiting for you.';$('start').textContent='Resume game';$('overlaySecondary').textContent='Main menu';
 }else if(screen==='over'){
   $('overlayTag').textContent=s.reason||'ROUND COMPLETE';$('overlayTitle').textContent=isAdventure()?'Try the climb again':fmt(s.score,1)+' pts';$('overlayText').textContent=isAdventure()?('Your '+journeyCount()+' chapter words are saved. Continue from your checkpoint with a fresh tower.'):s.words.length+' words created · '+s.words.filter(x=>x.known).length+' vocabulary words discovered. '+(s.score>0&&s.score>=best[mode]?'Personal best!':'Climb higher next time.');$('start').textContent=isAdventure()?'Continue chapter':'Play again';$('overlaySecondary').textContent='Main menu';
 }
}
function start(){lastIds=new Set();completedChapter=null;engine.start(mode,isAdventure()?chapterOptions():{});screen='playing';last=performance.now();note('Build words of 3 letters or more. Solve the clue for a bonus.');overlay();renderAll();sound('submit')}
function home(){screen='home';lastIds=new Set();engine.start(mode,isAdventure()?chapterOptions():{});engine.pause();overlay();renderAll();note('Find any word with at least 3 letters.')}
function chapterComplete(){completedChapter=world;engine.pause();screen='chapter';renderAll();overlay();currentSpeaker(chapter().speaker.toUpperCase(),chapter().complete);$('sr').textContent='Chapter complete! '+chapter().reward+' earned.';sound('surge')}
function reviewComplete(){engine.pause();screen='review';renderAll();overlay();currentSpeaker(guide(),'Wonderful work! Let’s keep practising our discoveries.')}
function pause(){if(screen==='playing'){engine.pause();screen='paused';overlay();renderAll()}else if(screen==='paused'){engine.resume();screen='playing';last=performance.now();overlay();renderAll()}}
function finish(){screen='over';if(engine.state.score>(best[mode]||0)){best[mode]=engine.state.score;save('best',best)}overlay();renderAll();note(engine.state.reason,'good')}
function submit(){let result=engine.submit();if(!result.ok){note(result.reason,'bad');sound('invalid');return}
 if(result.known){if(!vault[result.w])vault[result.w]=Date.now();lastDiscovery=result.w;save('vault',vault)}
 if(engine.state.score>(best[mode]||0)){best[mode]=engine.state.score;save('best',best)}
 let earned=isAdventure()&&result.featured?J.record(progress,world,result.w):{added:false,completed:false};if(earned.added)save('journey',progress);
 note(result.w+' +'+result.points+' points'+(result.featured?' · Clue solved!':result.known?' · Definition unlocked!':'')+(result.combo>1?' · ×'+result.combo+' combo':''),'good');animate('+'+result.points);sound('submit');renderAll();if(earned.completed){chapterComplete()}else if(isAdventure()&&!engine.state.target){reviewComplete()}else if(earned.added){currentSpeaker(chapter().companion?guide():'PIP','Wonderful! '+result.w+' is in your journal. '+(J.complete(progress,world)?'This chapter is mastered. Keep exploring!':(chapter().goal-journeyCount())+' more to unlock the next chapter.'))}
}
function actTile(id){if(screen!=='playing')return;if(engine.select(id)){board();renderTray();sound('tap')}}
$('board').addEventListener('click',e=>{let b=e.target.closest('[data-id]');if(b)actTile(Number(b.dataset.id))});
$('submit').onclick=submit;$('undo').onclick=()=>{engine.undo();board();renderTray()};$('clear').onclick=()=>{engine.clear();board();renderTray()};$('surge').onclick=()=>{if(engine.surge()){sound('surge');animate('CLEAR!');note('Bottom row cleared. Keep climbing!','good');renderAll()}};$('hint').onclick=()=>{if(engine.hint()){renderClue();board();sound('tap');note('Hint revealed. Clue bonus adjusted.')}};
document.querySelectorAll('.mode-choice').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.mode===mode);b.onclick=()=>setMode(b.dataset.mode)});
$('start').onclick=()=>{if(screen==='paused')pause();else if(screen==='chapter'){world=Math.min(completedChapter+1,J.WORLDS.length-1);start()}else start()};$('pause').onclick=pause;$('overlaySecondary').onclick=()=>screen==='home'?openModal('helpDialog'):['chapter','review'].includes(screen)?openModal('mapDialog'):home();
$('sound').setAttribute('aria-pressed',audioOn);$('sound').textContent=audioOn?'♪':'×';$('sound').onclick=()=>{audioOn=!audioOn;save('sound',audioOn);$('sound').setAttribute('aria-pressed',audioOn);$('sound').textContent=audioOn?'♪':'×';if(audioOn)sound('tap')};
function openModal(id){modalPaused=screen==='playing';if(modalPaused)pause();if(id==='mapDialog')renderMap();if(id==='vaultDialog'){renderVault();$('practiceCard').hidden=true;$('vaultList').hidden=false}$(id).showModal()}
function closeModal(d){d.close()}
$('worldMap').onclick=$('chapterMap').onclick=()=>openModal('mapDialog');$('mapWorlds').addEventListener('click',e=>{let b=e.target.closest('[data-chapter]');if(!b||b.disabled)return;let i=Number(b.dataset.chapter);if(!J.unlocked(progress,i))return;modalPaused=false;$('mapDialog').close();world=i;mode='adventure';screen='home';setMode('adventure');start()});$('help').onclick=()=>openModal('helpDialog');$('openVault').onclick=()=>openModal('vaultDialog');document.querySelectorAll('dialog').forEach(d=>{d.querySelectorAll('.close-modal').forEach(b=>b.onclick=()=>closeModal(d));d.addEventListener('close',()=>{if(modalPaused&&screen==='paused')pause();modalPaused=false})});$('vaultSearch').oninput=renderVault;
$('practice').onclick=()=>{let words=Object.keys(vault).filter(w=>VOCAB[w]);if(!words.length)return;let w=words[Math.floor(Math.random()*words.length)],p=$('practiceCard');p.hidden=false;$('vaultList').hidden=true;p.innerHTML='<h3>Recall the word</h3><p>'+esc(VOCAB[w].definition)+' ('+w.length+' letters)</p><button class="outline-btn" id="revealPractice">Reveal answer</button>';p.querySelector('button').onclick=()=>{p.innerHTML='<h3>'+w+'</h3><p>'+esc(VOCAB[w].example)+'</p>';$('vaultList').hidden=false}};
document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||e.target.matches('input,textarea'))return;if(e.key==='Escape'&&screen==='playing'){e.preventDefault();engine.clear();board();renderTray();return}if(screen!=='playing')return;if(e.key==='Enter'){e.preventDefault();submit()}else if(e.key==='Backspace'){e.preventDefault();engine.undo();board();renderTray()}else if(/^[a-zA-Z]$/.test(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();if(engine.type(e.key.toUpperCase())){board();renderTray();sound('tap')}else note('No unused '+e.key.toUpperCase()+' tile available.','bad')}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&screen==='playing')pause()});
setInterval(()=>{let now=performance.now(),dt=Math.min(500,now-last);last=now;if(screen!=='playing')return;let changed=engine.tick(dt);if(engine.state.phase==='over'){finish();return}if(changed){note('The tower rises! Clear words to make space.');renderAll()}else renderTime()},100);
home();
