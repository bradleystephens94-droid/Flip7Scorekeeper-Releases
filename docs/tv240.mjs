import {initializeApp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {getAuth,setPersistence,inMemoryPersistence,signInAnonymously,signOut} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {getFirestore,doc,getDocFromServer,setDoc,onSnapshot,serverTimestamp,Timestamp} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {drawQR240} from "./qr240.mjs";
import {avatarNames,banners,medals} from "./catalog.mjs";
import {types} from "./model.mjs";
const config={apiKey:"AIzaSyCgF2LcIfa3lraUPy5x4Je-XsyluZ5kP4A",authDomain:"games-night-b35c0.firebaseapp.com",projectId:"games-night-b35c0",storageBucket:"games-night-b35c0.firebasestorage.app",messagingSenderId:"146213709931",appId:"1:146213709931:web:1956a3b199827054e5692e"};
const app=initializeApp(config,"games-night-tv-240"),auth=getAuth(app),db=getFirestore(app);
const $=id=>document.getElementById(id),screen=$("screen"),connection=$("connection"),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
let pair=null,control=null,unsub=null,stopPair=null,expires=0,epoch=0,generation=0,previous=null,checking=false,lastBody="",sound=false,motion=!matchMedia("(prefers-reduced-motion: reduce)").matches,ac=null;
const stateStatus=(value,live=false)=>{connection.textContent=value;connection.classList.toggle("live",live)};
function resetListeners(){unsub?.();stopPair?.();unsub=null;stopPair=null;control=null;pair=null;previous=null;lastBody="";expires=0;epoch=0}
function landing(message=""){
 screen.innerHTML='<section class="pair"><h1>Connect to your TV</h1><p>Open Family → TV in the Android Games Night scorekeeper, start or choose a game night and then scan the QR code.</p>'+(message?'<p role="status">'+esc(message)+'</p>':'')+'<button id="start">Show pairing QR</button><a href="./">Return to Games Night</a></section>';
 $("exit").hidden=true;$("sound").hidden=true;$("motion").hidden=true;stateStatus("Not connected")
}
async function end(message="Screen disconnected. Pair again to reconnect."){
 ++generation;resetListeners();revealId300="";revealUntil300=0;clearTimeout(revealTimeout300);landing(message);try{await signOut(auth)}catch{}
}
async function begin(){
 const gen=++generation;resetListeners();screen.innerHTML='<section class="pair"><h1>Preparing your QR code…</h1><p>Creating a private display request.</p></section>';
 try{
  await setPersistence(auth,inMemoryPersistence);if(auth.currentUser)await signOut(auth);
  const u=(await signInAnonymously(auth)).user;if(gen!==generation)return;
  if(!/^[A-Za-z0-9_-]{20,40}$/.test(u.uid))throw Error("Unsupported pairing identifier");
  pair=doc(db,"tvPairs",u.uid);expires=Date.now()+4*60000;
  await setDoc(pair,{createdAt:serverTimestamp(),expiresAt:Timestamp.fromMillis(expires)});if(gen!==generation)return;
  const code="GN-TV:"+u.uid;
  screen.innerHTML='<section class="pair"><h1>Scan to connect</h1><p>Games Night → Family → TV → Scan TV QR code</p><canvas id="qr" role="img" aria-label="One-time Games Night pairing QR code"></canvas><strong id="timer"></strong><code>'+esc(code)+'</code><button id="cancel">Cancel</button></section>';
  drawQR240($("qr"),code);stateStatus("Waiting for your scorekeeper");
  stopPair=onSnapshot(pair,{includeMetadataChanges:true},s=>{if(gen!==generation||s.metadata.fromCache||s.metadata.hasPendingWrites)return;handlePair(s,gen)},()=>{if(gen===generation)end("Pairing expired or is unavailable.")});
 }catch(e){if(gen!==generation)return;const message=e?.code==="auth/operation-not-allowed"?"TV pairing needs Anonymous authentication enabled by the family app owner.":e?.code==="permission-denied"?"TV pairing needs the updated Firebase rules.":e.message||"Unable to connect.";end(message)}
}
function handlePair(s,gen){
 if(!s.exists()){end("Pairing request unavailable.");return}
 const d=s.data();if(!d.family)return;
 if(control)return;
 if(typeof d.night!=="string"||d.until?.toMillis()<=Date.now()){end("Pairing expired.");return}
 expires=d.until.toMillis();epoch=d.epoch;control=doc(db,"families",d.family,"tv","current");
 stopPair?.();stopPair=null;screen.innerHTML='<section class="pair"><h1>Connected</h1><p>Waiting for the scoreboard…</p></section>';
 $("exit").hidden=false;$("sound").hidden=false;$("motion").hidden=false;$("motion").textContent=motion?"Motion on":"Motion off";
 unsub=onSnapshot(control,{includeMetadataChanges:true},v=>{if(gen!==generation)return;if(v.metadata.fromCache||v.metadata.hasPendingWrites){hideBoard("Checking connection…");return}handleBoard(v)},()=>{if(gen===generation)end("Screen access revoked or expired.")});
}
function hideBoard(message){previous=null;lastBody="";revealId300="";revealUntil300=0;clearTimeout(revealTimeout300);stateStatus("Reconnecting");screen.innerHTML='<section class="pair"><h1>'+esc(message)+'</h1><p>Scores are hidden until the private connection is verified.</p></section>'}
function handleBoard(v){
 if(!v.exists()||v.get("pair")!==auth.currentUser?.uid||v.get("epoch")!==epoch||v.get("until")?.toMillis()<=Date.now()){end("Screen disconnected or expired.");return}
 const body=v.get("body");try{const data=JSON.parse(body);if(data.version!==1||!Array.isArray(data.games)||!Array.isArray(data.standings))throw Error("Invalid display data");stateStatus("LIVE · Private");if(body!==lastBody){render(data,previous);previous=data;lastBody=body}}catch{hideBoard("Waiting for valid scores")}
}
function avatar(p){
 const n=Number(/^gallery:(\d+)$/.exec(p.avatar||"")?.[1]),label=esc(avatarNames[n]||p.name||"Player");
 if(n===66||n===67)return '<span class="avatar"><img alt="'+label+'" src="assets/gn_avatar_'+n+'.webp"></span>';
 let sheet="",i=0,cols=4;
 if(n>=116&&n<120){sheet="gn_avatars_250";i=n-116;cols=2}
 else if(n>=100&&n<116){sheet="gn_avatars_240";i=n-100}
 else if(n>=68&&n<100){sheet=n<84?"gn_avatars_231_a":"gn_avatars_231_b";i=(n-68)%16}
 else if(n>=0&&n<66){sheet=n<16?"avatar_atlas":n<32?"avatar_atlas_133":n<48?"avatar_atlas_140_a":n<64?"avatar_atlas_140_b":"rival_atlas_150";i=n<64?n%16:14+n-64}
 if(sheet)return '<span class="avatar" aria-label="'+label+'" style="background-image:url(assets/'+sheet+'.webp);background-size:'+cols*100+'% '+cols*100+'%;background-position:'+i%cols*100/(cols-1)+'% '+Math.floor(i/cols)*100/(cols-1)+'%"></span>';
 return '<span class="avatar">'+esc((p.name||"?").split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase())+'</span>'
}
function bannerStyle(p){
 const b=banners.indexOf(p.banner),i=b>=29?b-29:b>=25?b-25:b>=9?b-9:b,grid=b>=25?2:b>=9?4:3;
 if(b<=0)return "";
 const sheet=b>=29?"gn_banners_250":b>=25?"gn_banners_240":b>=9?"gn_banners_231":"banners";
 return ' style="background-image:linear-gradient(90deg,#101326e8,#101326bb),url(assets/'+sheet+'.webp);background-size:100% 100%,'+(grid*100)+'% '+(grid*100)+'%;background-position:center,'+(i%grid*100/(grid-1))+'% '+(Math.floor(i/grid)*100/(grid-1))+'%"';
}
const arr=x=>Array.isArray(x)?x:[];
function row(p,g,old){
 const score=Number.isFinite(p.score)?p.score:null,bust=String(p.label).includes("BUST"),flip=String(p.label).includes("FLIP 7"),progress=g.target>0&&score!==null?Math.max(0,Math.min(100,100*score/g.target)):null;
 const oldRow=old?.rows?.find(r=>r.id===p.id),changed=oldRow&&(oldRow.score!==p.score||oldRow.rank!==p.rank||oldRow.label!==p.label);
 return '<div class="row '+(p.rank===1?"leader ":"")+(bust?"bust ":flip?"flip ":p.label==="OUT"?"out ":"")+(changed&&motion?"flash":"")+'"'+bannerStyle(p)+'><span class="rank">'+(p.rank??"—")+'</span>'+avatar(p)+'<div class="who"><b>'+esc(p.name)+'</b><small>'+esc(p.label||"")+'</small>'+(progress!==null?'<div class="bar"><i style="width:'+progress+'%"></i></div>':'')+'</div><div><div class="points">'+(score===null?"—":score)+'</div>'+(p.delta!==null&&Number.isFinite(p.delta)?'<div class="delta">'+(p.delta>0?"+":"")+p.delta+'</div>':'')+'</div></div>'
}
function board(g,old){
 const art=types.indexOf(g.type);
 return '<section class="board '+(arr(g.rows).length>8?"dense":"")+'"><header>'+(art>=0?'<img class="game-art" alt="" src="assets/gn_game_'+art+'.webp">':'')+'<div><h2>'+esc(g.title)+'</h2><small>'+esc(g.detail)+'</small></div></header>'+arr(g.rows).map(p=>row(p,g,old)).join("")+'</section>'
}
function ping(){if(!sound||!ac)return;try{const o=ac.createOscillator(),gain=ac.createGain();o.type="sine";o.frequency.setValueAtTime(530,ac.currentTime);gain.gain.setValueAtTime(.055,ac.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.18);o.connect(gain);gain.connect(ac.destination);o.start();o.stop(ac.currentTime+.2)}catch{}}
let revealId300="",revealUntil300=0,revealTimeout300=null;
function victory300(result){
 const winners=arr(result?.winners),effect=winners[0]?.effect;
 if(!winners.length)return "";
 const cls=motion&&effect!=="None"?effect==="Stars"?"stars300":effect==="Spotlight"?"spotlight300":"confetti300":"";
 return '<div class="victory-reveal300 '+cls+'" role="status"><div class="celebration300" aria-hidden="true">'+(cls==="stars300"?"✦ ★ ✧":cls==="confetti300"?"🎉 ✨ 🎉":"")+'</div><small>'+esc(result.game)+' · Victory</small><div class="avatars">'+winners.map(avatar).join("")+'</div><h1>'+esc(winners.map(p=>p.name).join(" & "))+'</h1>'+winners.filter(p=>p.victory).map(p=>'<p>'+esc(p.victory)+'</p>').join("")+arr(result.medals).slice(0,4).map(m=>'<span class="milestone300">🏅 '+esc(m.name)+'</span>').join("")+'</div>';
}
function partyDisplay300(s){
 const p=s.party300;if(!p)return "";
 const votes=arr(p.votes).map(v=>'<div class="mini"><b>'+esc(v.title)+'</b><strong>'+Number(v.count)+' votes</strong></div>').join("");
 const reactions=arr(p.reactions).map(r=>'<span>'+esc(r.emoji)+' '+Number(r.count)+'</span>').join(" ");
 return '<section class="party-tv300"><h2>Family live</h2><small>'+arr(p.joined).length+' checked in</small><p>'+esc(arr(p.joined).join(" · "))+'</p>'+(reactions?'<div class="reactions300">'+reactions+'</div>':"")+(votes?'<h3>Next game vote</h3>'+votes:"")+'</section>';
}
function podium300(s){
 if(!s.closed)return "";
 const ranks=arr(s.standings).filter(p=>p.played>0),top=ranks.filter(p=>1+ranks.filter(q=>q.points>p.points||q.points===p.points&&q.wins>p.wins).length<=3);
 if(!top.length)return "";
 return '<section class="board podium300"><header><h2>Game night podium</h2></header><div class="podium-grid300">'+top.map(p=>{const rank=1+ranks.filter(q=>q.points>p.points||q.points===p.points&&q.wins>p.wins).length;return '<div class="place300 rank'+rank+'"><span>'+rank+'</span>'+avatar(p)+'<h3>'+esc(p.name)+'</h3><strong>'+p.points+' pts</strong></div>'}).join("")+'</div></section>';
}
function render(s,old){
 const newest=s.latest&&s.latest.id!==old?.latest?.id&&!!old,newEvent=arr(s.games).some(g=>arr(g.rows).some(p=>{const before=old?.games?.find(x=>x.type===g.type)?.rows?.find(x=>x.id===p.id);return before&&p.label!==before.label&&/BUST|FLIP 7/.test(p.label)}));
 if(newest||newEvent)ping();
 if(newest){revealId300=s.latest.id;revealUntil300=Date.now()+6800}
 if(old&&s.party300?.id!==old.party300?.id&&s.party300)revealUntil300=0;
 let middle=arr(s.games).map(g=>board(g,old?.games?.find(x=>x.type===g.type))).join("");
 const result=s.latest;
 const win=result?'<section class="board winner '+(newest&&motion?"celebrate":"")+'"><small>'+esc(result.game)+' · Latest result</small><div class="win-name">'+esc(arr(result.winners).map(x=>x.name).join(" & "))+'</div><div class="avatars">'+arr(result.winners).map(avatar).join("")+'</div>'+arr(result.rows).map(p=>row(p,{target:0})).join("")+'</section>':'';
 if(!middle)middle=win||'<section class="board empty"><div><h2>Ready for your first game</h2><p>The scorekeeper will update this screen as you play.</p></div></section>';
 const awards=arr(s.awards).map(a=>'<div class="award"><strong>🏆 '+esc(a.label)+'</strong><p>'+esc(arr(a.players).map(p=>p.name).join(" & "))+'</p><small>'+esc(a.detail)+'</small></div>').join("");
 const achievements=arr(result?.medals).map(a=>'<div class="award"><strong>🏅 '+esc(medals[a.id]||a.name)+'</strong><p>'+esc(a.player?.name)+'</p></div>').join("");
 const milestones=arr(s.milestones300).map(m=>'<div class="award"><strong>🏆 '+esc(m.title)+'</strong></div>').join("");
 const waiting=(!s.games.length&&!result&&s.party300&&arr(s.party300.joined).length)?'<section class="board"><h2>Welcome to game night</h2><div class="welcome300">'+arr(s.party300.joined).map(n=>'<span>'+esc(n)+'</span>').join("")+'</div></section>':"";
 const sidebar='<aside class="side"><h2>Night standings</h2>'+arr(s.standings).map(p=>'<div class="mini">'+avatar(p)+'<b>'+esc(p.name)+'</b><strong>'+p.points+' pts</strong></div>').join("")+(arr(s.standings).length?"":"<small>No recorded results yet.</small>")+(arr(s.games).length&&result?'<hr><small>Last winner · '+esc(result.game)+'</small><b>'+esc(arr(result.winners).map(p=>p.name).join(" & "))+'</b>':'')+(achievements?'<hr><h2>Achievements</h2>'+achievements:'')+(awards?'<hr><h2>Night awards</h2>'+awards:'')+(milestones?'<hr><h2>Family milestones</h2>'+milestones:'')+partyDisplay300(s)+'</aside>';
 screen.innerHTML='<div class="stage"><div><span class="mode">'+(s.closed?"Game night complete":s.games.length?"Live game":"Between games")+'</span><h1>'+esc(s.night)+'</h1><p>'+s.count+' completed '+(s.count===1?"game":"games")+'</p></div></div><div class="layout"><div class="gameboards">'+podium300(s)+waiting+middle+'</div>'+sidebar+'</div>';
 if(result?.id===revealId300&&Date.now()<revealUntil300){screen.insertAdjacentHTML("beforeend",victory300(result));clearTimeout(revealTimeout300);revealTimeout300=setTimeout(()=>screen.querySelector(".victory-reveal300")?.remove(),Math.max(0,revealUntil300-Date.now()))}
}
document.addEventListener("click",e=>{const id=e.target.closest("button")?.id;if(id==="start")begin();if(id==="exit"||id==="cancel")end();if(id==="fullscreen"){if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>{})}if(id==="motion"){motion=!motion;document.body.classList.toggle("no-motion",!motion);$("motion").textContent=motion?"Motion on":"Motion off"}if(id==="sound"){sound=!sound;$("sound").textContent=sound?"Sound on":"Sound off";if(sound){try{ac??=new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{sound=false;$("sound").textContent="Sound unavailable"}}}})
window.addEventListener("offline",()=>{if(control)hideBoard("Connection lost")});
setInterval(async()=>{
 if(!pair)return;if(expires<=Date.now()){end("Pairing or viewing session expired.");return}
 if($("timer"))$("timer").textContent="Code expires in "+Math.ceil((expires-Date.now())/1000)+"s";
 if(checking)return;checking=true;const gen=generation;
 try{if(control){const snap=await getDocFromServer(control);if(gen===generation)handleBoard(snap)}else{const snap=await getDocFromServer(pair);if(gen===generation)handlePair(snap,gen)}}catch(e){if(gen===generation&&control){if(e?.code==="permission-denied")end("Screen disconnected or access revoked.");else hideBoard("Connection lost")}}finally{checking=false}
},15000);
setInterval(()=>{if(pair&&expires<=Date.now()){end("Pairing or viewing session expired.");return}if($("timer"))$("timer").textContent="Code expires in "+Math.ceil((expires-Date.now())/1000)+"s"},1000);
landing();
