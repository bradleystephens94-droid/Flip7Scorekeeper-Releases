import {arr,encounters,compare} from "./model.mjs";
export function period240(date,monthly=true){
 const d=new Date(date);return d.getFullYear()+ (monthly?"-"+String(d.getMonth()+1).padStart(2,"0"):"");
}
export function recap240(s,period="All time",pid="",type=""){
 const full=encounters(s),matches=g=>(!pid||g.players.includes(pid))&&(!type||g.type===type);
 const games=full.filter(g=>matches(g)&&(period==="All time"||period240(g.date,period.length===7)===period)).reverse();
 const people=pid?[pid]:[...new Set(games.flatMap(g=>g.players))],runs={},favorites={},opponents={},monthly={};
 let biggest=null,best=null;const personalBests=[];
 for(const p of people){let run=0,max=0;for(const g of games.filter(g=>g.players.includes(p))){run=g.winners.includes(p)?run+1:0;max=Math.max(max,run)}runs[p]=max}
 for(const g of games){
  favorites[g.type]=(favorites[g.type]||0)+1;
  const m=period240(g.date),r=monthly[m]??={month:m,games:0,wins:0};r.games++;r.wins+=pid?Number(g.winners.includes(pid)):Number(g.winners.length>0);
  if(pid)for(const p of g.players.filter(id=>id!==pid))opponents[p]=(opponents[p]||0)+1;
  if(["FLIP","VENGEANCE"].includes(g.type)&&g.winners.length===1&&g.players.length>1&&g.players.every(p=>Number.isFinite(g.scores[p]))&&(!pid||g.winners[0]===pid)){
   const p=g.winners[0],margin=g.scores[p]-Math.max(...g.players.filter(x=>x!==p).map(x=>g.scores[x]));if(margin>0&&(!biggest||margin>biggest.margin))biggest={p,game:g.type,margin};
  }
  if(pid&&["FLIP","VENGEANCE"].includes(type)&&Number.isFinite(g.scores[pid])&&(best===null||g.scores[pid]>best)){best=g.scores[pid];personalBests.push({date:g.date,score:best})}
 }
 const ordered=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 const windows=[],last=games.slice(-25);if(pid)for(let i=0;i+5<=last.length;i+=5)windows.push(last.slice(i,i+5).filter(g=>g.winners.includes(pid)).length/5);
 const lifetime=full.filter(matches).length,goals=[10,25,50,100,250,500,1000,2500,5000,10000],streak=Math.max(0,...Object.values(runs));
 const rivalries=ordered(opponents).map(([id,shared])=>{const outcomes=games.filter(g=>g.players.includes(id)).map(g=>compare(g,pid,id));return {id,shared,wins:outcomes.filter(x=>x===1).length,losses:outcomes.filter(x=>x===-1).length,ties:outcomes.filter(x=>x===0).length,unknown:outcomes.filter(x=>x===null).length,recent:outcomes.slice(-5)}})
 return {games:games.length,wins:pid?games.filter(g=>g.winners.includes(pid)).length:null,nights:new Set(games.map(g=>g.session).filter(Boolean)).size,favorites:ordered(favorites),streak,bestPlayers:streak?people.filter(p=>runs[p]===streak):[],biggest,opponent:ordered(opponents)[0],trends:Object.values(monthly).sort((a,b)=>a.month.localeCompare(b.month)),stability:windows.length>=2?Math.round((1-Math.max(...windows)+Math.min(...windows))*100):null,personalBests,lifetime,reached:goals.filter(n=>n<=lifetime).at(-1),next:goals.find(n=>n>lifetime),rivalries};
}
