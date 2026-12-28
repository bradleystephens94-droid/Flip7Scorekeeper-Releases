export const types=["FLIP","VENGEANCE","UNO","MERCY","MACHI","CUSTOM","CLUEDO","KITTENS","JAIPUR","VILLAINOUS"];
export const typeLabel={FLIP:"Flip 7",VENGEANCE:"With a Vengeance",UNO:"UNO Classic",MERCY:"UNO No Mercy",MACHI:"Machi Koro",CUSTOM:"Custom game",CLUEDO:"Cluedo",KITTENS:"Exploding Kittens",JAIPUR:"Jaipur",VILLAINOUS:"Marvel Villainous"};
export const art=t=>"assets/gn_game_"+Math.max(0,types.indexOf(t))+".webp";
export const arr=v=>Array.isArray(v)?v:[];
export const player=(s,id)=>arr(s?.profiles).find(p=>p.id===id);
export const name=(s,id)=>player(s,id)?.nickname||player(s,id)?.name||"Former player";
export function encounters(s){
  return [...arr(s?.games).map(g=>{
    const scores=Object.fromEntries(arr(g.scores).map(x=>[x.profile,x.points]));
    const max=Math.max(...Object.values(scores));const type=g.edition==="CLASSIC"||!g.edition?"FLIP":"VENGEANCE";
    return {id:g.id,date:g.date,type,label:typeLabel[type],players:Object.keys(scores),scores,winners:Object.keys(scores).filter(p=>scores[p]===max),session:g.session,rounds:arr(g.rounds)};
  }),...arr(s?.family?.matches).map(g=>({id:g.id,date:g.date,type:g.type,label:g.label||typeLabel[g.type],players:arr(g.players).map(p=>p.pid),scores:Object.fromEntries(arr(g.players).filter(p=>Number.isFinite(p.points)).map(p=>[p.pid,p.points])),winners:[g.winner],eliminated:arr(g.players).filter(p=>p.eliminated).map(p=>p.pid),session:g.session,rounds:arr(g.rounds),places:g.places||{},durationMinutes:g.durationMinutes,metrics:Object.fromEntries(arr(g.players).map(p=>[p.pid,p.metric||{}])),eliminationOrder:arr(g.eliminationOrder),templateId:g.templateId||"",customMode:g.customMode||"WINNER"}))].sort((a,b)=>b.date-a.date||String(b.id).localeCompare(String(a.id)));
}
export function compare(g,a,b){
  if(!g.players.includes(a)||!g.players.includes(b))return null;
  const aw=g.winners.includes(a),bw=g.winners.includes(b);
  if(aw&&bw)return 0;if(aw)return 1;if(bw)return -1;
  if(Number.isFinite(g.places?.[a])&&Number.isFinite(g.places?.[b]))return Math.sign(g.places[b]-g.places[a]);
  if(Number.isFinite(g.scores[a])&&Number.isFinite(g.scores[b]))return Math.sign(g.scores[a]-g.scores[b]);
  const ae=g.eliminated?.includes(a),be=g.eliminated?.includes(b);
  return ae&&!be?-1:be&&!ae?1:null;
}
export function stats(s,id,type=null){
  const played=encounters(s).filter(g=>g.players.includes(id)&&(!type||g.type===type));
  let run=0,best=0;for(const g of [...played].reverse()){run=g.winners.includes(id)?run+1:0;best=Math.max(best,run)}
  const gameIds=new Set(played.map(g=>g.id));
  let xp=arr(s.progress?.events).filter(e=>e.player===id&&(!type||gameIds.has(e.gameId))).reduce((n,e)=>n+(Number(e.amount)||0),0);
  if(!type)xp+=Number(s.progress?.adjustments?.[id])||0;
  xp=Math.max(0,Math.min(2147483647,xp));
  const wins=played.filter(g=>g.winners.includes(id)).length;
  return {games:played.length,wins,rate:played.length?Math.round(wins/played.length*100):null,best,xp,played};
}
export function level(xp,rules={}){
 const max=Math.max(1,Math.min(100,rules.maxLevel||50));let l=1,remaining=xp;
 const base=Math.max(1,rules.base||100),growth=Math.max(0,rules.growth??10);
 while(l<max&&remaining>=base+(l-1)*growth){remaining-=base+(l-1)*growth;l++}
 return {level:l,into:remaining,needed:base+(l-1)*growth,percent:l===max?100:Math.min(100,remaining/(base+(l-1)*growth)*100)};
}
export function standings(s,nid){return leagueRows(s,encounters(s).filter(g=>g.session===nid),false,arr(s.family?.nightRosters?.[nid]))}
export function live(s){
 const groups=[];
 if(arr(s?.seats).length){const type=s.options?.edition&&s.options.edition!=="CLASSIC"?"VENGEANCE":"FLIP";groups.push({type,label:typeLabel[type],sub:"Round "+(arr(s.rounds).length+1),rows:arr(s.seats).map(p=>({id:p.profile,score:p.total,label:p.bust?"Bust":p.quickFlip7?"Flip 7":""})).sort((a,b)=>b.score-a.score)})}
 const d=s?.family?.draft;if(d){const roundWins=d.type==="JAIPUR"||d.type==="CUSTOM"&&d.customMode==="ROUNDS",scoring=d.target&&(roundWins||d.type==="UNO"||d.type==="CUSTOM"&&d.customMode==="POINTS");const pts=id=>arr(d.rounds).filter(r=>r.winner===id).reduce((n,r)=>n+r.points,0);groups.push({type:d.type,label:d.customName||typeLabel[d.type],sub:scoring?(roundWins?"Round wins · First to ":"Race to ")+d.target:"Physical game",rows:arr(d.players).map(id=>({id,score:scoring?pts(id):d.type==="MACHI"?d.metrics?.[id]?.landmarks:null,label:arr(d.eliminated).includes(id)?"OUT":d.winner===id?"WIN":"Playing"})).sort((a,b)=>(b.score??0)-(a.score??0))})}
 return groups;
}
export function mergeCosmetics(s,overlays){
 if(!s)return null;
 return {...s,profiles:arr(s.profiles).map(p=>{const c=overlays.find(x=>x.profileId===p.id);return c?{...p,nickname:String(c.nickname||"").slice(0,40),avatar:c.avatar||p.avatar,bannerDesign:c.bannerDesign||p.bannerDesign,bannerColor:c.bannerColor||p.bannerColor,personal:c.personal||p.personal}:p})};
}

export const legacyRule={at:0,retro:false,positions:[2,0,0,0,0,0,0,0,0,0],participation:1,weights:[1,1,1,1,1,1,1,1],tie:"full",flipBonus:0,streakBonus:0,nightBonus:0};
export function validRule(r){return r&&Array.isArray(r.positions)&&r.positions.length===10&&r.positions.every(n=>Number.isInteger(n)&&n>=0&&n<=100)&&Array.isArray(r.weights)&&[6,8,9,10].includes(r.weights.length)&&r.weights.every(n=>Number.isInteger(n)&&n>=1&&n<=5)&&[r.participation,r.flipBonus,r.streakBonus,r.nightBonus].every(n=>Number.isInteger(n)&&n>=0&&n<=100)&&["full","split"].includes(r.tie)}
export const ruleAt=(rules,at)=>arr(rules).filter(r=>validRule(r)&&(r.retro||r.at<=at)).sort((a,b)=>b.at-a.at)[0]||legacyRule;
export function ranks(g){
 if(["FLIP","VENGEANCE"].includes(g.type))return Object.fromEntries(g.players.filter(p=>Number.isFinite(g.scores[p])).map(p=>[p,1+Object.values(g.scores).filter(v=>v>g.scores[p]).length]));
 return {...Object.fromEntries(Object.entries(g.places||{}).filter(([p,n])=>g.players.includes(p)&&Number.isInteger(n)&&n>=2&&n<=g.players.length)),...Object.fromEntries(g.winners.map(p=>[p,1]))};
}
export function leagueRows(s,visible=encounters(s),bonus=true,roster=[]){
 const chosen=new Set(visible.map(g=>g.id)),total={},streak={};
 for(const g of [...encounters(s)].reverse()){
   for(const p of g.players)streak[p]=g.winners.includes(p)?(streak[p]||0)+1:0;
   if(!chosen.has(g.id))continue;
   const rule=ruleAt(s.leagueRules,g.date),places=ranks(g);
   for(const p of g.players){
     const rank=places[p],count=Object.values(places).filter(n=>n===rank).length;
     let pts=rank?rule.positions[rank-1]||0:0;
     if(rank&&rule.tie==="split"&&count>1)pts=Math.floor(Array.from({length:count},(_,i)=>rule.positions[rank+i-1]||0).reduce((a,b)=>a+b,0)/count);
     const flips=["FLIP","VENGEANCE"].includes(g.type)?arr(g.rounds).reduce((n,r)=>n+arr(r.results).filter(x=>x.profile===p&&x.flip7===true).length,0):0;
     const add=(rule.participation+pts+flips*rule.flipBonus+(streak[p]>0&&streak[p]%3===0?rule.streakBonus:0))*(rule.weights[types.indexOf(g.type)]||1);
     total[p]=(total[p]||0)+add;
   }
 }
 if(bonus)for(const n of arr(s.nights).filter(n=>arr(s.family?.closedNights).includes(n.id))){
   const games=encounters(s).filter(g=>g.session===n.id),last=games[0];if(!last||!chosen.has(last.id))continue;
   const b=ruleAt(s.leagueRules,last.date).nightBonus,rows=leagueRows(s,games,false).filter(r=>r.played>0);if(b&&rows.length)for(const r of rows.filter(r=>r.points===rows[0].points&&r.wins===rows[0].wins))total[r.id]=(total[r.id]||0)+b;
 }
 return [...new Set([...roster,...visible.flatMap(g=>g.players)])].map(id=>({id,played:visible.filter(g=>g.players.includes(id)).length,wins:visible.filter(g=>g.winners.includes(id)).length,points:total[id]||0})).sort((a,b)=>b.points-a.points||b.wins-a.wins||name(s,a.id).localeCompare(name(s,b.id)));
}
export const seasonOf=(d,monthly=false)=>new Date(d).toISOString().slice(0,monthly?7:4);
export const acceptsSeason=(d,k)=>k==="All time"||seasonOf(d,k.includes("-"))===k;
export function seasons(s){const dates=encounters(s).map(g=>g.date);return ["All time",...[...new Set(dates.map(d=>seasonOf(d)))].sort().reverse(),...[...new Set(dates.map(d=>seasonOf(d,true)))].sort().reverse()]}
export function fameRows(s,category,type="",season="All time"){
 if(!fameCategories320(type).includes(category))return [];
 const gs=encounters(s).filter(g=>(!type||g.type===type)&&acceptsSeason(g.date,season)),points=leagueRows(s,gs,!type),ns=arr(s.nights).filter(n=>acceptsSeason(n.date,season)&&arr(s.family?.closedNights).includes(n.id));
 return arr(s.profiles).map(p=>{const played=gs.filter(g=>g.players.includes(p.id));if(!played.length)return null;let run=0,best=0;for(const g of [...played].reverse()){run=g.winners.includes(p.id)?run+1:0;best=Math.max(best,run)}const wins=played.filter(g=>g.winners.includes(p.id)).length,ids=new Set(played.map(g=>g.id));let n;
 switch(category){
 case "League points":n=points.find(r=>r.id===p.id)?.points||0;break;
 case "Most wins":n=wins;break;case "Win rate":if(played.length<5)return null;n=Math.floor(10000*wins/played.length);break;case "Best streak":n=best;break;
 case "Most games":n=played.length;break;case "Game nights attended":n=new Set(played.map(g=>g.session).filter(Boolean)).size;break;
 case "Game night victories":n=ns.filter(n=>{const r=standings(s,n.id).filter(x=>x.played>0),a=r[0];return a&&r.some(x=>x.id===p.id&&x.points===a.points&&x.wins===a.wins)}).length;break;
 case "Versatility":n=new Set(played.filter(g=>g.winners.includes(p.id)).map(g=>g.type)).size;break;
 case "Highest game":n=Math.max(...played.filter(g=>["FLIP","VENGEANCE","UNO"].includes(g.type)).map(g=>g.scores[p.id]).filter(Number.isFinite));break;
 case "Highest round":n=Math.max(...arr(s.games).filter(g=>ids.has(g.id)).flatMap(g=>arr(g.rounds).flatMap(r=>arr(r.results).filter(x=>x.profile===p.id).map(x=>x.points))));break;
 case "Most Flip 7s":n=arr(s.games).filter(g=>ids.has(g.id)).flatMap(g=>arr(g.rounds).flatMap(r=>arr(r.results))).filter(r=>r.profile===p.id&&r.flip7===true).length;break;
 case "Most UNO hands":n=arr(s.family?.matches).filter(g=>ids.has(g.id)).flatMap(g=>arr(g.rounds)).filter(r=>r.winner===p.id).length;break;
 case "Most survival wins":n=arr(s.family?.matches).filter(g=>ids.has(g.id)&&g.winner===p.id&&arr(g.players).filter(r=>r.eliminated).length===g.players.length-1).length;break;
 case "Most Defuses":n=arr(s.family?.matches).filter(g=>ids.has(g.id)).map(g=>arr(g.players).find(r=>r.pid===p.id)?.metric?.defuses).filter(Number.isFinite).reduce((n,v)=>n+v,0);break;
 case "Recorded incorrect accusations":n=arr(s.family?.matches).filter(g=>ids.has(g.id)).map(g=>arr(g.players).find(r=>r.pid===p.id)?.metric?.accusations).filter(Number.isFinite).reduce((n,v)=>n+v,0);break;
 case "Fastest victory":n=Math.min(...arr(s.family?.matches).filter(g=>ids.has(g.id)&&g.winner===p.id).map(g=>arr(g.players).find(r=>r.pid===p.id)?.metric?.turns).filter(n=>n>0));break;
 default:n=0;
 }
 return Number.isFinite(n)?{p,n,label:category==="Win rate"?(n/100).toFixed(1)+"%":category==="Fastest victory"?n+" turns":String(n)}:null}).filter(Boolean).sort((a,b)=>(category==="Fastest victory"?a.n-b.n:b.n-a.n)||name(s,a.p.id).localeCompare(name(s,b.p.id)));
}

export function nightAwards(s,nid){
 const archived=s.family?.awards231?.[nid];if(Array.isArray(archived))return archived;
 if(!arr(s.family?.closedNights).includes(nid))return [];
 const games=encounters(s).filter(g=>g.session===nid).reverse(),people=[...new Set(games.flatMap(g=>g.players))],results=[];
 if(!games.length)return results;
 const add=(label,values,min,detail)=>{const max=Math.max(0,...Object.values(values));if(max>=min)results.push({label,players:people.filter(p=>values[p]===max),detail:detail(max)})};
 const rows=standings(s,nid).filter(r=>r.played>0),top=rows[0],champions=rows.filter(r=>r.points===top?.points&&r.wins===top.wins).map(r=>r.id);
 if(top)results.push({label:"Night champion",players:champions,detail:top.points+" league points"});
 const mapped=f=>Object.fromEntries(people.map(p=>[p,f(p)]));
 add("On Fire",mapped(p=>{let run=0,max=0;for(const g of games.filter(g=>g.players.includes(p))){run=g.winners.includes(p)?run+1:0;max=Math.max(run,max)}return max}),2,n=>n+" consecutive wins");
 add("Versatile",mapped(p=>new Set(games.filter(g=>g.winners.includes(p)).map(g=>g.type)).size),2,n=>"Won "+n+" different game types");
 add("Wooden Spoon",mapped(p=>games.filter(g=>g.players.length>1&&ranks(g)[p]===g.players.length&&!g.winners.includes(p)).length),1,n=>n+" recorded last places");
 if(games.length>=4){const half=leagueRows(s,games.slice(0,Math.floor(games.length/2)),false),comeback=champions.filter(p=>half.some(r=>r.id===p&&r.points<half[0]?.points));if(comeback.length)results.push({label:"Comeback",players:comeback,detail:"Behind on points at halfway · finished champion"})}
 add("Impressive win",mapped(p=>Math.max(0,...games.filter(g=>["FLIP","VENGEANCE"].includes(g.type)&&g.players.length>=2&&Object.keys(g.scores).length===g.players.length&&g.winners.length===1&&g.winners[0]===p).map(g=>g.scores[p]-Math.max(...Object.entries(g.scores).filter(([id])=>id!==p).map(([,n])=>n))))),1,n=>n+" point winning margin · Flip 7");
 return results;
}
export function datedRecords(s){
 const all=encounters(s),rows=[];
 for(const t of types){const games=all.filter(g=>g.type===t);if(!games.length)continue;
  const scores=games.flatMap(g=>Object.entries(g.scores).map(([p,score])=>({p,score,date:g.date})));
  if(["FLIP","VENGEANCE"].includes(t)&&scores.length){const high=Math.max(...scores.map(r=>r.score)),best=scores.filter(r=>r.score===high);rows.push({title:typeLabel[t]+" · Highest final score",players:[...new Set(best.map(r=>r.p))],score:high,at:Math.max(...best.map(r=>r.date))})}
  const wins=Object.fromEntries([...new Set(games.flatMap(g=>g.winners))].map(p=>[p,games.filter(g=>g.winners.includes(p)).length])),most=Math.max(0,...Object.values(wins)),leaders=Object.keys(wins).filter(p=>wins[p]===most);
  if(most>0)rows.push({title:typeLabel[t]+" · Most wins",players:leaders,score:most,at:Math.max(...games.filter(g=>g.winners.some(p=>leaders.includes(p))).map(g=>g.date))});
 }return rows;
}

export function shelfGames250(s){
 const overrides=new Map(arr(s?.family?.shelf250).map(g=>[g.id,g]));
 const max={FLIP:18,VENGEANCE:18,UNO:10,MERCY:6,MACHI:4,CLUEDO:6,KITTENS:5,JAIPUR:2,VILLAINOUS:5};
 return [...types.filter(t=>t!=="CUSTOM").map(t=>({...{id:"builtin:"+t,type:t,title:typeLabel[t],min:2,max:max[t],minutes:t==="CLUEDO"?45:30,owned:true,favorite:false},...overrides.get("builtin:"+t)})),...arr(s?.family?.shelf250).filter(g=>g.type==="CUSTOM")];
}
export function shelfRecords250(s,g){
 const games=encounters(s).filter(x=>g.type==="CUSTOM"?x.templateId===g.id:x.type===g.type),durations=games.map(x=>x.durationMinutes).filter(n=>Number.isFinite(n)&&n>0);
 return {played:games.length,last:games[0]?.date||null,average:durations.length?Math.floor(durations.reduce((a,b)=>a+b,0)/durations.length):null};
}
export function challenges250(s,now=Date.now()){
 const date=new Date(now),month=new Date(date.getFullYear(),date.getMonth(),1).getTime(),all=encounters(s),night=s?.activeNight||arr(s?.nights).slice().sort((a,b)=>b.date-a.date)[0]?.id,ng=all.filter(g=>night&&g.session===night),mg=all.filter(g=>g.date>=month&&g.date<=now),roster=arr(s?.family?.nightRosters?.[night]),people=roster.length?roster:[...new Set(ng.flatMap(g=>g.players))],key=g=>g.type==="CUSTOM"?g.templateId||g.label:g.type;
 return [{id:"night_variety",title:"Mix It Up",progress:new Set(ng.map(key)).size,target:3,period:"Current or latest night"},{id:"night_all_win",title:"Everyone Wins",progress:people.filter(p=>ng.some(g=>g.winners.includes(p))).length,target:Math.max(2,people.length),period:"Current or latest night"},{id:"month_games",title:"Table Time",progress:mg.length,target:10,period:"This month"},{id:"month_variety",title:"Board Game Explorer",progress:new Set(mg.map(key)).size,target:5,period:"This month"}].filter(c=>arr(s?.family?.challenges250).includes(c.id));
}
export function duo250(s,a,b){
 const games=encounters(s).filter(g=>g.players.length===2&&g.players.includes(a)&&g.players.includes(b));
 let run=0,best=0;for(const g of games.slice().reverse()){run=g.winners.includes(a)&&!g.winners.includes(b)?run+1:0;best=Math.max(best,run)}
 const margins=games.filter(g=>g.type==="JAIPUR").flatMap(g=>g.rounds.map(r=>r.jaipur250?.totals).filter(t=>t&&Number.isFinite(t[a])&&Number.isFinite(t[b])).map(t=>Math.abs(t[a]-t[b])));
 return {games:games.length,wins:games.filter(g=>g.winners.includes(a)&&!g.winners.includes(b)).length,losses:games.filter(g=>g.winners.includes(b)&&!g.winners.includes(a)).length,streak:best,closest:margins.length?Math.min(...margins):null};
}

export const villains310=["Thanos","Hela","Taskmaster","Killmonger","Ultron"];
export function villainStats310(s,pid=null){return villains310.map(name=>{const entries=arr(s.family?.matches).filter(g=>g.type==="VILLAINOUS").flatMap(g=>arr(g.players).filter(p=>(pid===null||p.pid===pid)&&p.metric?.villain===name).map(p=>p.pid===g.winner));const wins=entries.filter(Boolean).length;return {name,games:entries.length,wins,losses:entries.length-wins,rate:entries.length?Math.floor(100*wins/entries.length):0}})}

// All-game records never compare unlike point systems.
export function fameCategories320(type=""){
 const common=["League points","Most wins","Win rate","Best streak","Most games","Game nights attended"];
 if(!type)return [...common,"Game night victories","Versatility"];
 if(["FLIP","VENGEANCE"].includes(type))return [...common,"Highest game","Highest round","Most Flip 7s"];
 if(type==="UNO")return [...common,"Highest game","Most UNO hands"];
 if(type==="MERCY")return [...common,"Most survival wins"];
 if(type==="MACHI")return [...common,"Fastest victory"];
 if(type==="CLUEDO")return [...common,"Fastest victory","Recorded incorrect accusations"];
 if(type==="KITTENS")return [...common,"Most survival wins","Most Defuses"];
 return common;
}
export function statRows320(s,id,type="",season="All time"){
 const games=encounters(s).filter(g=>g.players.includes(id)&&(!type||g.type===type)&&acceptsSeason(g.date,season));
 let run=0,best=0;for(const g of [...games].reverse()){run=g.winners.includes(id)?run+1:0;best=Math.max(best,run)}
 const wins=games.filter(g=>g.winners.includes(id)).length,keys=new Set(games.map(g=>g.id));
 const xp=season==="All time"&&!type?stats(s,id).xp:arr(s.progress?.events).filter(e=>e.player===id&&(type?keys.has(e.gameId):acceptsSeason(e.date,season))).reduce((n,e)=>n+(Number(e.amount)||0),0);
 const out=[["Games",games.length],["Wins",wins],["Win rate",games.length?(100*wins/games.length).toFixed(1)+"%":"—"],["Best streak",best],["XP",xp]];
 const max=values=>values.filter(Number.isFinite).length?Math.max(...values.filter(Number.isFinite)):"—";
 const sum=values=>values.filter(Number.isFinite).length?values.filter(Number.isFinite).reduce((a,b)=>a+b,0):"—";
 const values=k=>games.map(g=>g.metrics?.[id]?.[k]);
 const roundRows=games.flatMap(g=>g.rounds.flatMap(r=>arr(r.results).filter(x=>x.profile===id)));
 if(type==="FLIP"||type==="VENGEANCE"){
   const finals=games.map(g=>g.scores[id]),known=roundRows.filter(r=>typeof r.flip7==="boolean");
   out.push(["Highest game",max(finals)],["Highest round",max(roundRows.map(r=>r.points))],["Flip 7s",known.length?known.filter(r=>r.flip7).length:"—"],["Bust rate",roundRows.length?(100*roundRows.filter(r=>r.bust).length/roundRows.length).toFixed(1)+"%":"—"],["Recorded rounds",roundRows.length],["Average game",finals.length?(finals.reduce((a,b)=>a+b,0)/finals.length).toFixed(1):"—"]);
 }else if(type==="UNO")out.push(["Highest points",max(games.map(g=>g.scores[id]))],["Hands won",games.flatMap(g=>g.rounds).filter(r=>r.winner===id).length],["Cards drawn (recorded)",sum(values("cards"))]);
 else if(type==="MERCY"||type==="KITTENS"){out.push(["Eliminated",games.filter(g=>g.eliminated?.includes(id)).length]);if(type==="KITTENS")out.push(["Defuses (recorded)",sum(values("defuses"))]);}
 else if(type==="MACHI")out.push(["Best coins",max(values("coins"))],["Landmarks (recorded)",sum(values("landmarks"))]);
 else if(type==="CLUEDO")out.push(["Cases solved",wins],["Incorrect accusations (recorded)",sum(values("accusations"))]);
 else if(type==="JAIPUR")out.push(["Best round (rupees)",max(games.flatMap(g=>g.rounds.map(r=>r.jaipur250?.totals?.[id])))],["Round wins",games.flatMap(g=>g.rounds).filter(r=>r.winner===id).length],["2–0 wins",games.filter(g=>g.winners.includes(id)&&g.rounds.length===2).length]);
 else if(type==="VILLAINOUS")for(const v of ["Thanos","Hela","Taskmaster","Killmonger","Ultron"]){const played=games.filter(g=>g.metrics?.[id]?.villain===v);out.push([v,played.length?played.filter(g=>g.winners.includes(id)).length+"/"+played.length+" wins":"—"])}
 else if(!type){const counts={};for(const g of games)counts[g.label]=(counts[g.label]||0)+1;out.push(["Most played",Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]?.[0]||"—"])}
 return out;
}
export function rewardMatches320(id,type=""){
 if(!type)return true;
 if(id.startsWith("jp_"))return type==="JAIPUR";
 if(id.startsWith("mv_"))return type==="VILLAINOUS";
 if(id.startsWith("cl_"))return type==="CLUEDO";
 if(id.startsWith("ek_"))return type==="KITTENS";
 if(id.startsWith("gn_uno"))return type==="UNO";
 if(["gn_mercy","gn_survivor"].includes(id))return type==="MERCY";
 if(["gn_mayor","gn_metro"].includes(id))return type==="MACHI";
 if(id.startsWith("gn_"))return false;
 return ["FLIP","VENGEANCE"].includes(type);
}
