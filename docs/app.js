import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut,reload,getIdToken } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getFirestore,doc,collection,onSnapshot,getDocFromServer,writeBatch,setDoc,deleteDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {types,typeLabel,art,arr,player,name,encounters,stats,level,standings,live,compare,mergeCosmetics} from "./model.mjs";
import {avatarNames,medals,banners} from "./catalog.mjs";
const config={apiKey:"AIzaSyCgF2LcIfa3lraUPy5x4Je-XsyluZ5kP4A",authDomain:"games-night-b35c0.firebaseapp.com",projectId:"games-night-b35c0",storageBucket:"games-night-b35c0.firebasestorage.app",messagingSenderId:"146213709931",appId:"1:146213709931:web:1956a3b199827054e5692e"};
const app=initializeApp(config),auth=getAuth(app),db=getFirestore(app);
const main=document.querySelector("#main"),nav=document.querySelector("#nav"),notice=document.querySelector("#notice"),title=document.querySelector("#group-title");
let user=null,groupId="",group=null,members=[],overlays=[],raw=null,state=null,unsubs=[],accountUnsub=null,view="Live",selected="",filter="",register=false,busy=false,connected=false,edit=false,noticeTimer;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const button=(label,action,cls="quiet",id="")=>'<button class="'+cls+'" data-action="'+action+'" data-id="'+esc(id)+'">'+esc(label)+'</button>';
const panel=(h,content)=>'<section class="panel"><h2>'+esc(h)+'</h2>'+content+'</section>';
const date=t=>Number.isFinite(t)?new Date(t).toLocaleDateString("en-GB"):"";
const myMember=()=>members.find(m=>m.uid===user?.uid), myProfile=()=>player(state,myMember()?.profileId);
const avatar=p=>{
 if(!p)return '<span class="avatar">?</span>';
 const ix=/^gallery:(\d+)$/.exec(p.avatar||"");if(ix&&Number(ix[1])<66){let n=+ix[1],sheet=n<16?"avatar_atlas":n<32?"avatar_atlas_133":n<48?"avatar_atlas_140_a":n<64?"avatar_atlas_140_b":"rival_atlas_150",i=n<64?n%16:14+n-64;return '<span class="avatar" aria-label="'+esc(avatarNames[n])+'" style="background-image:url(assets/'+sheet+'.webp);background-size:400% 400%;background-position:'+(i%4)*100/3+'% '+Math.floor(i/4)*100/3+'%"></span>'}
 const initials=p.avatar&&p.avatar!=="Initials"?p.avatar.slice(0,3):String(p.nickname||p.name||"?").split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
 return '<span class="avatar">'+esc(initials)+'</span>';
};
const tile=(label,value)=>'<div class="tile"><span class="muted">'+esc(label)+'</span><span class="big">'+esc(value)+'</span></div>';
const bar=n=>'<div class="bar"><div style="width:'+Math.max(0,Math.min(100,n))+'%"></div></div>';
const msg=(text)=>{notice.textContent=text;notice.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.hidden=true,7000)};
const error=e=>{busy=false;msg(e?.code==="permission-denied"||e?.code==="firestore/permission-denied"?"Access denied. Check the invitation email or ask the family owner.":(e?.message||"Something went wrong").slice(0,220));};
function detach(){for(const fn of unsubs)fn();unsubs=[];groupId="";group=null;members=[];overlays=[];raw=null;state=null;connected=false;selected="";edit=false;}
function rerender(){state=mergeCosmetics(raw,overlays);render()}
function attach(gid){
 detach();groupId=gid;
 const base=doc(db,"families",gid);
 unsubs.push(onSnapshot(base,{includeMetadataChanges:true},s=>{if(!s.exists()){group=null;raw=null;state=null;render();return}group={id:gid,...s.data()};connected=!s.metadata.fromCache;render()},()=>{group=null;raw=null;state=null;connected=false;render();msg("Family access unavailable.")}));
 unsubs.push(onSnapshot(collection(base,"members"),s=>{members=s.docs.map(x=>({...x.data(),uid:x.id}));render()},()=>{}));
 unsubs.push(onSnapshot(doc(base,"shared","current"),{includeMetadataChanges:true},s=>{try{if(s.exists()){const body=s.get("body");if(typeof body!=="string"||body.length>750000)throw Error("Invalid shared data");raw=JSON.parse(body);if(raw.schema!==10)throw Error("Update Games Night to view this family.");connected=!s.metadata.fromCache;rerender()}}catch(e){raw=null;state=null;error(e);render()}},()=>{raw=null;state=null;connected=false;render()}));
 unsubs.push(onSnapshot(collection(base,"cosmetics"),s=>{overlays=s.docs.map(x=>x.data());rerender()},()=>{}));
}
function connectAccount(){accountUnsub?.();accountUnsub=null;detach();if(user?.emailVerified){accountUnsub=onSnapshot(doc(db,"accounts",user.uid),s=>{const g=s.data()?.familyId||"";if(g!==groupId){if(g)attach(g);else detach()}render()},()=>msg("Could not check your family account."))}render()}
onAuthStateChanged(auth,u=>{user=u;connectAccount()});
function authScreen(){
 return '<section class="hero auth"><h1>Your family, one table.</h1><p>Live scores, game history and player progression from every family game night.</p></section><section class="panel auth"><h2>'+(register?"Create account":"Sign in")+'</h2><form id="authform" class="fields"><label>Email<input type="email" name="email" required autocomplete="email"></label><label>Password<input type="password" name="password" required minlength="6" autocomplete="'+(register?"new-password":"current-password")+'"></label><button type="submit">'+(register?"Create account":"Sign in")+'</button>'+button(register?"Already have an account?":"Create an account","toggle","quiet")+'</form>'+button("Forgot password?","reset","quiet full")+'</section><section class="panel auth"><h3>Install on iPhone</h3><p>Open this page in Safari, tap Share, then Add to Home Screen.</p><small>Android is the scorekeeper host in this version. This web companion follows the live game, records and profiles.</small></section>';
}
function headerStats(p){const st=stats(state,p.id),lv=level(st.xp,state.progress?.rules);return '<div class="group">'+tile("Games",st.games)+tile("Wins",st.wins)+tile("Win rate",st.rate===null?"—":st.rate+"%")+tile("Level",lv.level)+tile("Lifetime XP",st.xp)+tile("Best streak",st.best)+'</div>'+bar(lv.percent)}
function scoreboard(){
 const groups=live(state),me=myProfile();
 let out='<section class="hero"><span class="status '+(connected?"":"offline")+'">'+(connected?"Connected to family":"Last received scores · reconnecting")+'</span><h1>Live scoreboard</h1><p>Host: '+esc(name(state,members.find(m=>m.uid===group.host)?.profileId))+'</p></section>';
 out+=groups.length?groups.map(g=>panel(g.label,'<p>'+esc(g.sub)+'</p>'+g.rows.map(r=>'<div class="row listrow">'+avatar(player(state,r.id))+'<div class="grow"><strong>'+esc(name(state,r.id))+'</strong><div class="muted">'+esc(r.label)+'</div></div><span class="score">'+esc(r.score??(r.label==="OUT"?"OUT":"—"))+'</span></div>').join(""))).join(""):panel("Waiting for a game","<p>The host will select players and start a game on Android. Scores appear here automatically.</p>");
 const night=arr(state.nights).find(n=>n.id===state.activeNight);if(night)out+=nightPanel(night);
 if(me)out+=panel("My profile",'<div class="row">'+avatar(me)+'<strong>'+esc(name(state,me.id))+'</strong>'+button("View","profile","quiet",me.id)+'</div>'+headerStats(me));
 return out;
}
function nightPanel(n){return panel(n.name,'<p>3 points for a win · 1 for playing</p>'+standings(state,n.id).map((r,i)=>'<div class="row listrow"><span class="muted">#'+(i+1)+'</span>'+avatar(player(state,r.id))+'<div class="grow"><strong>'+esc(name(state,r.id))+'</strong><div class="muted">'+r.wins+'W · '+r.played+' games</div></div><span class="score">'+r.points+'</span></div>').join(""))}
function filters(){return '<div class="filters">'+["",...types].map(t=>button(t?typeLabel[t]:"All games","filter",filter===t?"":"quiet",t)).join("")+'</div>'}
function history(){const all=encounters(state).filter(g=>!filter||g.type===filter);return '<section class="hero"><h1>Game history</h1><p>'+all.length+' completed games</p></section>'+filters()+all.map(g=>panel(g.label,'<div class="row"><img class="gameart" src="'+art(g.type)+'" alt=""><div><strong>'+esc(g.winners.map(p=>name(state,p)).join(" & "))+' wins</strong><p>'+esc(date(g.date))+'</p></div></div>'+g.players.map(p=>'<div class="row listrow"><div class="grow">'+esc(name(state,p))+'</div><span class="'+(g.winners.includes(p)?"win":"muted")+'">'+esc((g.winners.includes(p)?"W · ":"")+(g.scores[p]??(g.eliminated?.includes(p)?"OUT":"Played")))+'</span></div>').join(""))).join("")}
function playerList(){return '<section class="hero"><h1>Players</h1><p>'+arr(state.profiles).length+' family profiles</p></section>'+arr(state.profiles).map(p=>{const s=stats(state,p.id),l=level(s.xp,state.progress?.rules);return '<section class="panel row">'+avatar(p)+'<div class="grow"><strong>'+esc(name(state,p.id))+'</strong><div class="muted">Level '+l.level+' · '+s.wins+' wins</div></div>'+button("View","profile","quiet",p.id)+'</section>'}).join("")}
const badge1=["first","fresh","lucky","unlucky","fire","untouchable","comeback","disaster","golden","diamond","immortal","nemesis","landing","spoon","close"];
const badge2=["big","club200","double","veteran25","vengeance10","seeing","inferno","machine","odds","cosmic","sevenheaven","chosen"];
const badge3=["gn_first","gn_variety","gn_jack","gn_sweep","gn_nightowl","gn_champ","gn_uno","gn_uno25","gn_mercy","gn_survivor","gn_mayor","gn_metro"];
function badge(k){let pos=badge1.indexOf(k),sheet="badges_one",rows=4;if(pos<0){pos=badge2.indexOf(k);sheet="badges_two";rows=3}if(pos<0){pos=badge3.indexOf(k);sheet="gn_medals";rows=3}return '<div class="medal">'+(pos<0?"<span>🏆</span>":'<div style="width:54px;height:54px;margin:0 auto 7px;background-image:url(assets/'+sheet+'.webp);background-size:400% '+rows*100+'%;background-position:'+(pos%4)*100/3+'% '+(Math.floor(pos/4)*100/(rows-1))+'%;border-radius:10px"></div>')+esc(medals[k]||k)+'</div>'}
function profile(p){
 const st=stats(state,p.id),isMe=p.id===myMember()?.profileId,b=Math.max(0,banners.indexOf(p.bannerDesign)),earned=Object.keys(p.earned||{});
 const rivals=arr(state.profiles).filter(x=>x.id!==p.id).map(other=>{const games=st.played.filter(g=>g.players.includes(other.id));const outcomes=games.map(g=>compare(g,p.id,other.id));return {other,shared:games.length,w:outcomes.filter(x=>x===1).length,l:outcomes.filter(x=>x===-1).length,t:outcomes.filter(x=>x===0).length}}).filter(x=>x.shared).sort((a,b)=>b.shared-a.shared);
 return button("‹ All players","players","quiet")+'<section class="profile-hero" style="background-image:linear-gradient(#0d102344,#0d1023db),url(assets/banners.webp);background-size:100% 100%,300% 300%;background-position:center,'+(b%3)*50+'% '+Math.floor(b/3)*50+'%">'+avatar(p)+'<h1>'+esc(name(state,p.id))+'</h1>'+(p.title?'<span class="pill">'+esc(p.title)+'</span>':"")+'</section>'+(isMe?button("Edit my appearance","edit","full"):"")+panel("Player statistics",headerStats(p))+panel("Game mastery",types.map(t=>{const a=stats(state,p.id,t),l=level(a.xp,state.progress?.rules);return '<div class="row listrow"><img src="'+art(t)+'" class="gameart" alt=""><div class="grow"><strong>'+esc(typeLabel[t])+'</strong><div class="muted">'+a.games+' games · '+a.wins+' wins · '+a.xp+' XP</div>'+bar(l.percent)+'</div><strong>Lv '+l.level+'</strong></div>'}).join(""))+panel("Earned medals",earned.length?'<div class="medalgrid">'+earned.map(badge).join("")+'</div>':"<p>No recorded medals yet.</p>")+panel("Rivals",rivals.length?rivals.map(r=>'<div class="row listrow">'+avatar(r.other)+'<div class="grow"><strong>'+esc(name(state,r.other.id))+'</strong><div class="muted">'+r.shared+' shared games</div></div><span class="win">'+r.w+'W</span><span class="loss">'+r.l+'L</span><span>'+r.t+'T</span>'+button("View","profile","quiet",r.other.id)+'</div>').join(""):"<p>Play a game together to start a rivalry.</p>");
}
function fame(){const rank=arr(state.profiles).map(p=>({p,s:stats(state,p.id,filter||null)})).sort((a,b)=>b.s.wins-a.s.wins||b.s.xp-a.s.xp);return '<section class="hero"><h1>Hall of Fame</h1><p>Family champions</p></section>'+filters()+panel("Most wins",rank.map(({p,s},i)=>'<div class="row listrow"><strong>#'+(i+1)+'</strong>'+avatar(p)+'<div class="grow"><strong>'+esc(name(state,p.id))+'</strong><p>'+s.games+' games · '+s.xp+' XP</p></div><span class="score">'+s.wins+' W</span></div>').join(""))+arr(state.nights).slice().sort((a,b)=>b.date-a.date).slice(0,10).map(nightPanel).join("")}
function family(){return panel(group.name,'<span class="pill">Private group</span><p>'+members.length+' linked members</p>'+members.map(m=>'<div class="row listrow">'+avatar(player(state,m.profileId))+'<div class="grow"><strong>'+esc(name(state,m.profileId))+'</strong><div class="muted">'+esc(m.role)+(m.uid===group.host?" · Host":"")+'</div></div></div>').join(""))+panel("Your account",'<p>'+esc(user.email)+'</p><p>Invitations, shared game recording and host management are available in the Android app.</p>'+button("Sign out","signout","quiet full"))}
function editScreen(p){const free=avatarNames.slice(0,56).map((a,i)=>({a,i})).filter(x=>![10,12,14,15].includes(x.i));let opts='<option value="Initials">Initials</option>'+free.map(x=>'<option value="gallery:'+x.i+'" '+(p.avatar==="gallery:"+x.i?"selected":"")+'>'+esc(x.a)+'</option>').join("");if(p.avatar&&!free.some(x=>p.avatar==="gallery:"+x.i)&&p.avatar!=="Initials")opts+='<option value="'+esc(p.avatar)+'" selected>Current avatar</option>';return panel("My shared appearance",'<form id="cosmetic" class="fields"><label>Nickname<input name="nickname" maxlength="40" value="'+esc(p.nickname||"")+'"></label><label>Avatar<select name="avatar">'+opts+'</select></label><label>Banner<select name="banner">'+[...new Set([...banners,p.bannerDesign||"Original"])].map(b=>'<option '+(p.bannerDesign===b?"selected":"")+'>'+esc(b)+'</option>').join("")+'</select></label><label>Accent<select name="accent">'+["Theme","Rose","Emerald","Gold","Midnight","Ice","Crimson","Lavender","Peach","Mint","Silver"].map(a=>'<option '+(p.bannerColor===a?"selected":"")+'>'+a+'</option>').join("")+'</select></label><button type="submit">Save appearance</button>'+button("Cancel","cancelEdit","quiet")+'</form>')}
const icons={Live:"<path d='M3 12h3l3-8 4 16 3-8h5'/>",History:"<circle cx='12' cy='12' r='9'/><path d='M12 7v5l3 2'/>",Players:"<circle cx='9' cy='7' r='3'/><path d='M3 21v-4a6 6 0 0 1 12 0v4M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5'/>",Fame:"<path d='M8 3h8v8a4 4 0 0 1-8 0zM8 5H4v3a4 4 0 0 0 4 4M16 5h4v3a4 4 0 0 1-4 4M12 15v5M8 21h8'/>",Family:"<path d='M3 11 12 3l9 8v10H3zM10 21v-6h4v6'/>"};
function render(){
 document.querySelector("#signout").hidden=!user;title.textContent=group?.name||"Your family, one table.";
 const ready=!!(user?.emailVerified&&state&&group&&myMember());nav.hidden=!ready;
 if(!user){main.innerHTML=authScreen();return}
 if(!user.emailVerified){main.innerHTML=panel("Verify your email","<p>Open your verification email, then return here.</p>"+button("I've verified my email","verify","full")+button("Resend email","resend","quiet full"));return}
 if(!groupId){if(main.querySelector("#join"))return;main.innerHTML=panel("Join your family",'<p>Ask your family owner for a one-time invitation code for your verified email address.</p><form id="join" class="fields"><label>Invitation code<input name="code" autocomplete="off" required minlength="32" maxlength="50"></label><button>Join family</button></form>');return}
 if(!ready){main.innerHTML=panel("Connecting","<p>Waiting for your family and shared records. If your invitation was revoked, contact the owner.</p>"+button("Unlink revoked membership","unlink","quiet full"));return}
 nav.innerHTML=Object.keys(icons).map(v=>'<button data-action="nav" data-id="'+v+'" class="'+(view===v?"active":"")+'"><svg viewBox="0 0 24 24" aria-hidden="true">'+icons[v]+'</svg>'+v+'</button>').join("");
 const p=player(state,selected);
 if(view==="Players"&&edit&&myProfile()&&main.querySelector("#cosmetic"))return;
 main.innerHTML=view==="Live"?scoreboard():view==="History"?history():view==="Players"?(edit&&myProfile()?editScreen(myProfile()):p?profile(p):playerList()):view==="Fame"?fame():family();
}
document.addEventListener("click",async e=>{
 const b=e.target.closest("button");if(!b)return;
 const a=b.id==="signout"?"signout":b.dataset.action;if(!a)return;
 e.preventDefault();
 if(a==="nav"){view=b.dataset.id;selected="";edit=false;filter="";render();window.scrollTo(0,0)}
 else if(a==="filter"){filter=b.dataset.id;render()}
 else if(a==="profile"){view="Players";selected=b.dataset.id;edit=false;render();window.scrollTo(0,0)}
 else if(a==="players"){view="Players";selected="";edit=false;render()}
 else if(a==="edit"){edit=true;view="Players";render()}
 else if(a==="cancelEdit"){edit=false;render()}
 else if(a==="toggle"){register=!register;render()}
 else if(a==="reset"){const em=document.querySelector('input[name="email"]')?.value;if(!em){msg("Enter your email address first.");return}try{await sendPasswordResetEmail(auth,em.trim().toLowerCase());msg("If that account exists, check your email.")}catch(e){error(e)}}
 else if(a==="verify"){try{await reload(user);await getIdToken(user,true);user=auth.currentUser;connectAccount();if(!user.emailVerified)msg("Email is not verified yet.")}catch(e){error(e)}}
 else if(a==="resend"){try{await sendEmailVerification(user);msg("Verification email sent.")}catch(e){error(e)}}
 else if(a==="signout"){try{await signOut(auth)}catch(e){error(e)}}
 else if(a==="unlink"&&confirm("Unlink only a revoked membership? Shared data is not deleted.")){try{await deleteDoc(doc(db,"accounts",user.uid));msg("Account link removed")}catch(e){error(e)}}
});
document.addEventListener("submit",async e=>{
 const form=e.target;if(!["authform","join","cosmetic"].includes(form.id))return;e.preventDefault();if(busy)return;busy=true;
 const data=new FormData(form);form.querySelectorAll("button").forEach(b=>b.disabled=true);
 try{
   if(form.id==="authform"){const email=String(data.get("email")).trim().toLowerCase(),pass=String(data.get("password"));if(register){const cred=await createUserWithEmailAndPassword(auth,email,pass);await sendEmailVerification(cred.user);msg("Check your inbox to verify your email.")}else await signInWithEmailAndPassword(auth,email,pass)}
   else if(form.id==="join"){
     const code=String(data.get("code")).trim().toLowerCase().replaceAll("-","");if(!/^[a-f0-9]{32}$/.test(code))throw Error("Enter the complete invitation code");
     const invite=doc(db,"invites",code),snap=await getDocFromServer(invite),v=snap.data();if(!v||v.usedBy||v.expiresAt.toMillis()<=Date.now())throw Error("Invitation expired or unavailable");
     const base=doc(db,"families",v.familyId),batch=writeBatch(db);batch.set(doc(base,"members",user.uid),{uid:user.uid,profileId:v.profileId,role:"member",email:user.email.toLowerCase(),invite:code});batch.set(doc(base,"claims",v.profileId),{uid:user.uid});batch.set(doc(db,"accounts",user.uid),{familyId:v.familyId});batch.update(invite,{usedBy:user.uid});await batch.commit();msg("Joined family!");
   }else if(form.id==="cosmetic"){const p=myProfile();if(!p)throw Error("Profile unavailable");await setDoc(doc(db,"families",groupId,"cosmetics",user.uid),{profileId:p.id,nickname:String(data.get("nickname")).slice(0,40),avatar:String(data.get("avatar")),bannerDesign:String(data.get("banner")),bannerColor:String(data.get("accent"))});edit=false;selected=p.id;render();msg("Appearance saved.")}
 }catch(e){error(e)}finally{busy=false;form.querySelectorAll("button").forEach(b=>b.disabled=false)}
});
window.addEventListener("offline",()=>{connected=false;render()});
if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});
