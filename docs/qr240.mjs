// Self-contained QR version 3-L, byte mode, mask 0, Reed-Solomon ECC (ISO QR layout).
// This deliberately encodes only the short opaque Games Night TV identifier.
const N=29,DATA=55,ECC=15;
function mul(x,y){let z=0;while(y){if(y&1)z^=x;y>>>=1;x=(x<<1)^((x&128)?0x11d:0)}return z}
function parity(data){
 let gen=[1],root=1;
 for(let i=0;i<ECC;i++){const next=Array(gen.length+1).fill(0);gen.forEach((v,j)=>{next[j]^=v;next[j+1]^=mul(v,root)});gen=next;root=mul(root,2)}
 const out=[...data,...Array(ECC).fill(0)];
 for(let i=0;i<data.length;i++){const lead=out[i];for(let j=0;j<gen.length;j++)out[i+j]^=mul(gen[j],lead)}
 return out.slice(-ECC)
}
export function qr240(value){
 const bytes=new TextEncoder().encode(value);if(bytes.length>53)throw Error("QR code exceeds pairing capacity");
 const bits=[];const add=(n,k)=>{for(let i=k-1;i>=0;i--)bits.push((n>>>i)&1)}
 add(4,4);add(bytes.length,8);for(const b of bytes)add(b,8);
 add(0,Math.min(4,DATA*8-bits.length));while(bits.length%8)add(0,1);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((n,v)=>n*2+v,0));
 while(data.length<DATA)data.push((data.length-bits.length/8)%2===0?0xec:0x11)
 const all=[...data,...parity(data)],m=Array.from({length:N},()=>Array(N).fill(null));
 const set=(x,y,v)=>{if(x>=0&&x<N&&y>=0&&y<N)m[y][x]=!!v};
 for(let i=0;i<N;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
 for(const [x,y] of [[3,3],[N-4,3],[3,N-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(x+dx,y+dy,d!==2&&d!==4)}
 for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(22+dx,22+dy,d!==1)}
 const format=0x77c4;const bit=i=>(format>>>i)&1;
 for(let i=0;i<=5;i++)set(8,i,bit(i));set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));for(let i=9;i<15;i++)set(14-i,8,bit(i));
 for(let i=0;i<8;i++)set(N-1-i,8,bit(i));for(let i=8;i<15;i++)set(8,N-15+i,bit(i));set(8,N-8,true);
 let k=0;for(let right=N-1;right>=1;right-=2){if(right===6)right=5;for(let v=0;v<N;v++){const y=((right+1)&2)===0?N-1-v:v;for(let j=0;j<2;j++){const x=right-j;if(m[y][x]!==null)continue;const b=k<all.length*8?(all[k>>3]>>>(7-(k&7)))&1:0;set(x,y,!!(b^((x+y)%2===0?1:0)));k++}}}
 if(k!==567||m.some(r=>r.some(v=>v===null)))throw Error("QR layout error");
 return m;
}
export function drawQR240(canvas,value){
 const m=qr240(value),n=m.length+8,cell=10;canvas.width=n*cell;canvas.height=n*cell;
 const c=canvas.getContext("2d");c.fillStyle="#fff";c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle="#000";
 m.forEach((row,y)=>row.forEach((v,x)=>{if(v)c.fillRect((x+4)*cell,(y+4)*cell,cell,cell)}));
}
