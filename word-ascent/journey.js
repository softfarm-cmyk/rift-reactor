/* Word Ascent adventure: original characters, themed vocabulary and local mastery. */
(function(root){
'use strict';
const WORLDS=[
 {id:'meadow',name:'Acacia Meadow',subtitle:'First steps',goal:4,icon:'✿',speaker:'Mosi',intro:'Hello, explorer! I’m Mosi, and this is Pip. Help us find the hidden words in the meadow.',mission:'Discover 4 nature and everyday words to find the river crossing.',complete:'The meadow is blooming with words! Pip has spotted a sparkling river beyond the trees.',reward:'Meadow explorer',words:'SEED ROOT STEM GROW PATH DAWN RAIN SOIL VELD FLORA GRAIN FRESH KIND HOPE PLAN'.split(' ')},
 {id:'river',name:'Riverbend',subtitle:'Follow the water',goal:5,icon:'≈',speaker:'Pip',intro:'Pip here! The river has a story. Read the clues and help us build a bridge of words.',mission:'Discover 5 words about water, movement and the natural world.',complete:'The bridge is ready! We can cross the river and follow the winding trail to the golden hills.',reward:'River trailblazer',words:'RAFT LAKE WAVE TIDE DELTA BASIN OASIS RIVER LIQUID ABSORB CURRENT VAPOUR MIGRATE IRRIGATE RENEW'.split(' ')},
 {id:'koppie',name:'Golden Koppie',subtitle:'Climb with courage',goal:6,icon:'▲',speaker:'Mosi',intro:'The path is steep, but we can do it. Strong words will carry us to the top.',mission:'Discover 6 words about landscapes, direction and perseverance.',complete:'We made it to the ridge! Look, Pip: the stars are beginning to appear above the summit.',reward:'Koppie climber',words:'KOPPIE VALLEY RIDGE ASCENT SUMMIT CLIMB COMPASS HORIZON COURAGE PERSIST RESILIENT PATIENT ASPIRE THRIVE EXPLORE'.split(' ')},
 {id:'stars',name:'Starlight Peak',subtitle:'Reach for the stars',goal:7,icon:'✦',speaker:'Pip',intro:'Look at that sky! Our final challenge is to discover brilliant words about science, ideas and possibility.',mission:'Discover 7 advanced words to light the constellation.',complete:'Every star is shining! Mosi and Pip have reached Starlight Peak with you. Keep exploring to discover even more words.',reward:'Starlight word master',words:'ORBIT GRAVITY PRISM SPECTRUM LUMINOUS FUSION ELEMENT EVIDENCE INSIGHT HYPOTHESIS VISION INGENIOUS TENACIOUS DILIGENT COHERENT'.split(' ')}
];
function clean(raw){const p={};for(const w of WORLDS){let a=Array.isArray(raw?.[w.id])?raw[w.id]:[];p[w.id]=[...new Set(a.filter(x=>w.words.includes(x)))]}return p}
const count=(p,i)=>p[WORLDS[i].id]?.length||0;
const complete=(p,i)=>count(p,i)>=WORLDS[i].goal;
function frontier(p){let i=0;while(i<WORLDS.length-1&&complete(p,i))i++;return i}
const unlocked=(p,i)=>i<=frontier(p);
const remaining=(p,i)=>{let w=WORLDS[i],a=w.words.filter(x=>!(p[w.id]||[]).includes(x));return a.length?a:w.words.slice()};
function record(p,i,word){let w=WORLDS[i];if(!unlocked(p,i)||!w.words.includes(word))return {added:false,completed:false};let a=p[w.id]||(p[w.id]=[]);if(a.includes(word))return {added:false,completed:false};let before=complete(p,i);a.push(word);return {added:true,completed:!before&&complete(p,i)}}
root.WordJourney={WORLDS,clean,count,complete,frontier,unlocked,remaining,record};
})(typeof module!=='undefined'?module.exports:window);
