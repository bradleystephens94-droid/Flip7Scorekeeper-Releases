export const types=["FLIP","VENGEANCE","UNO","MERCY","MACHI","CUSTOM"];
export const typeLabel={FLIP:"Flip 7",VENGEANCE:"With a Vengeance",UNO:"UNO Classic",MERCY:"UNO No Mercy",MACHI:"Machi Koro",CUSTOM:"Custom game"};
export const art=t=>"assets/gn_game_"+Math.max(0,types.indexOf(t))+".webp";
export const arr=v=>Array.isArray(v)?v:[];
export const player=(s,id)=>arr(s?.profiles).find(p=>p.id===id);
export const name=(s,id)=>player(s,id)?.nickname||player(s,id)?.name||"Former player";
export function encounters(s){
  return [...arr(s?.games).map(g=>{
    const scores=Object.fromEntries(arr(g.scores).map(x=>[x.profile,x.points]));
    const max=Math.max(...Object.values(scores));const type=g.edition==="CLASSIC"||!g.edition?"FLIP":"VENGEANCE";
    return {id:g.id,date:g.date,type,label:typeLabel[type],players:Object.keys(scores),scores,winners:Object.keys(scores).filter(p=>scores[p]===max),session:g.session,rounds:arr(g.rounds)};
  }),...arr(s?.family?.matches).map(g=>({id:g.id,date:g.date,type:g.type,label:g.label||typeLabel[g.type],players:arr(g.players).map(p=>p.pid),scores:Object.fromEntries(arr(g.players).filter(p=>Number.isFinite(p.points)).map(p=>[p.pid,p.points])),winners:[g.winner],eliminated:arr(g.players).filter(p=>p.eliminated).map(p=>p.pid),session:g.session,rounds:arr(g.rounds)}))].sort((a,b)=>b.date-a.date||String(b.id).localeCompare(String(a.id)));
}
export function compare(g,a,b){
  if(!g.players.includes(a)||!g.players.includes(b))return null;
  const aw=g.winners.includes(a),bw=g.winners.includes(b);
  if(aw&&bw)return 0;if(aw)return 1;if(bw)return -1;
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
export function standings(s,nid){
 const games=encounters(s).filter(g=>g.session===nid);
 const ids=[...new Set([...arr(s.family?.nightRosters?.[nid]),...games.flatMap(g=>g.players)])];
 return ids.map(id=>{const played=games.filter(g=>g.players.includes(id)).length,wins=games.filter(g=>g.winners.includes(id)).length;return {id,played,wins,points:played+2*wins}}).sort((a,b)=>b.points-a.points||b.wins-a.wins||name(s,a.id).localeCompare(name(s,b.id)));
}
export function live(s){
 const groups=[];
 if(arr(s?.seats).length){const type=s.options?.edition&&s.options.edition!=="CLASSIC"?"VENGEANCE":"FLIP";groups.push({type,label:typeLabel[type],sub:"Round "+(arr(s.rounds).length+1),rows:arr(s.seats).map(p=>({id:p.profile,score:p.total,label:p.bust?"Bust":p.quickFlip7?"Flip 7":""})).sort((a,b)=>b.score-a.score)})}
 const d=s?.family?.draft;if(d){const pts=id=>arr(d.rounds).filter(r=>r.winner===id).reduce((n,r)=>n+r.points,0);groups.push({type:d.type,label:d.customName||typeLabel[d.type],sub:d.target?"Race to "+d.target:"Physical game",rows:arr(d.players).map(id=>({id,score:d.type==="UNO"&&d.target?pts(id):d.type==="MACHI"?d.metrics?.[id]?.landmarks:null,label:arr(d.eliminated).includes(id)?"OUT":d.winner===id?"WIN":"Playing"})).sort((a,b)=>(b.score??0)-(a.score??0))})}
 return groups;
}
export function mergeCosmetics(s,overlays){
 if(!s)return null;
 return {...s,profiles:arr(s.profiles).map(p=>{const c=overlays.find(x=>x.profileId===p.id);return c?{...p,nickname:String(c.nickname||"").slice(0,40),avatar:c.avatar||p.avatar,bannerDesign:c.bannerDesign||p.bannerDesign,bannerColor:c.bannerColor||p.bannerColor}:p})};
}
