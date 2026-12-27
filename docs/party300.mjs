import {arr,encounters} from "./model.mjs";
export const reactions300=["👏","🎉","🔥","😂","😮","❤️"];
export const effects300=["Confetti","Stars","Spotlight","None"];
export const layouts300=["Spotlight","Compact"];
export const activeParty300=(l,g)=>l&&g&&l.epoch===g.epoch&&l.device===g.device?l:null;
export const partyInputs300=(inputs,members)=>arr(inputs).filter(i=>arr(members).some(m=>m.uid===i.uid&&m.profileId===i.pid));
export function inputFields300(l,old,uid,pid,patch={}){
 if(!l||!uid||!pid)throw Error("Join your family first.");
 const canScore=l.mode!=="NONE"&&arr(l.players).includes(pid);
 const value=patch.score===undefined?(canScore&&old?.round===l.round?old.score:-1):patch.score;
 if(!Number.isInteger(value)||value< -1||value>10000||value>=0&&!canScore)throw Error("This round does not accept your score.");
 const vote=patch.vote??old?.vote??"",reaction=patch.reaction??old?.reaction??"";
 return {session:l.id,uid,pid,round:value>=0?l.round:"",score:value,vote:arr(l.choices).includes(vote)?vote:"",reaction:reactions300.includes(reaction)?reaction:""};
}
export function accepted300(s,l,i){
 if(!i||i.score<0||i.round!==l.round||!arr(l.players).includes(i.pid))return false;
 return l.mode==="FLIP"?arr(s?.seats).some(p=>p.profile===i.pid&&!p.bust&&p.entry!==""&&Number(p.entry)===i.score):l.mode==="JAIPUR"&&s?.family?.draft?.jaipurEntries?.[i.pid]?.total===i.score;
}
export function milestones300(s){
 const games=encounters(s).slice().sort((a,b)=>a.date-b.date||String(a.id).localeCompare(String(b.id))),nights=arr(s?.nights).filter(n=>arr(s?.family?.closedNights).includes(n.id)).slice().sort((a,b)=>a.date-b.date||String(a.id).localeCompare(String(b.id))),wins=games.flatMap(g=>g.winners.map(()=>g));
 return [...[10,25,50,100,250,500].map(goal=>({title:goal+" games together",kind:"games",count:games.length,goal,at:games[goal-1]?.date??null})),...[5,10,25,50].map(goal=>({title:goal+" games nights",kind:"nights",count:nights.length,goal,at:nights[goal-1]?.date??null})),...[25,100,250].map(goal=>({title:goal+" family victories",kind:"wins",count:wins.length,goal,at:wins[goal-1]?.date??null}))];
}
export async function memoryPhoto300(file){
 if(!file||!file.type.startsWith("image/")||file.size>25*1024*1024)throw Error("Choose an image smaller than 25 MB.");
 const bmp=await createImageBitmap(file);
 try{
  const canvas=document.createElement("canvas"),g=canvas.getContext("2d");
  let scale=Math.min(1,900/Math.max(bmp.width,bmp.height));
  for(let i=0;i<4;i++,scale*=.7){
   canvas.width=Math.max(1,Math.round(bmp.width*scale));canvas.height=Math.max(1,Math.round(bmp.height*scale));
   g.fillStyle="#fff";g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(bmp,0,0,canvas.width,canvas.height);
   for(const q of [.82,.68,.52,.38]){const photo=canvas.toDataURL("image/jpeg",q).split(",")[1];if(photo?.startsWith("/9j/")&&photo.length<=220000)return photo}
  }
  throw Error("Photo could not be compressed.");
 }finally{bmp.close()}
}
