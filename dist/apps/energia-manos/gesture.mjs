const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const cos=(a,b,c)=>{
 const ax=a.x-b.x,ay=a.y-b.y,bx=c.x-b.x,by=c.y-b.y;
 return (ax*bx+ay*by)/(Math.hypot(ax,ay)*Math.hypot(bx,by)+1e-7);
};
export function measure(l){
 if(l?.length!==21)return null;
 const p=[0,5,9,13,17].reduce((a,k)=>({x:a.x+l[k].x/5,y:a.y+l[k].y/5}),{x:0,y:0});
 const span=Math.max(dist(l[0],l[9]),dist(l[5],l[17]),.015);
 let fingers=0;
 for(const [mcp,pip,tip] of [[5,6,8],[9,10,12],[13,14,16],[17,18,20]]){
  const ratio=dist(l[tip],p)/span,angle=cos(l[mcp],l[pip],l[tip]);
  if((ratio>.78&&angle<-.36)||ratio>1.04)fingers++;
 }
 return {p,size:span,fingers,open:fingers>=2&&span>=.038};
}
export function viewport(p, vw,vh,w,h,flip){
 let scale=Math.max(w/vw,h/vh);
 return {x:((flip?1-p.x:p.x)*vw-vw/2)*scale+w/2,y:(p.y*vh-vh/2)*scale+h/2};
}
