const $=id=>document.getElementById(id)
function landscape(){
 const c=$('sky'),g=c.getContext('2d'),h=c.height=320,w=c.width=Math.ceil(innerWidth/innerHeight*h)
 let seed=782
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const grad=g.createLinearGradient(0,0,0,h)
 ;['#777ee2','#94bafa','#ffc6cd','#feaaaf','#554781'].forEach((s,i)=>grad.addColorStop(i/4,s))
 g.fillStyle=grad;g.fillRect(0,0,w,h)
 function rect(x,y,a,b,color){g.fillStyle=color;g.fillRect(Math.floor(x),Math.floor(y),a,b)}
 for(let i=0;i<w/3;i++){
  let x=rand()*w,y=rand()*150
  rect(x,y,1,1,'#fff9')
  if(i%10===0){rect(x-1,y,3,1,'white');rect(x,y-2,1,5,'white')}
 }
 for(let i=0;i<w/47;i++){
  let x=rand()*w,y=45+rand()*119
  for(let j=-25;j<=25;j++){
   let a=Math.round(2+Math.max(0,...[-15,0,13].map((p,k)=>Math.sqrt(Math.max(0,[60,212,104][k]-(j-p)**2))))*(1-Math.abs(j)/45))
   rect(x+j*2,y-a,2,a+3,'#ffdfed');rect(x+j*2,y-a,2,2,'#fff1e9')
   rect(x+j*2,y-a*.36,2,Math.floor(a*.36)+4,'#efc6e4')
  }
  rect(x+12,y+6,29,1,'#ffe2ef')
 }
 for(let layer=0;layer<4;layer++){
  const col=['#bb93cf','#8e79bf','#64569c','#39366b'][layer]
  let drift=0
  for(let x=0;x<w;x++){
   drift=drift*.96+rand()*2-1
   const y=189+layer*30+Math.sin(x*.031+layer*4)*16+Math.cos(x*.073+layer)*6+drift
   rect(x,y,1,h,col)
   if(layer>0&&rand()<.24){
    let size=Math.floor((3+rand()*layer*4)*layer)
    rect(x,y-size,1,size+5,col)
    for(let j=1;j<size;j++){
     let r=Math.floor((j+3)*.21*(.6+(j%6)/10))
     rect(x-r,y-size+j,2*r+1,1,col)
    }
   }
  }
 }
}
landscape();addEventListener('resize',landscape)
function title(){
 const g=$('logo').getContext('2d')
 const letters=[[31,16,16,31,1,1,31],[17,18,20,24,20,18,17],[17,17,10,4,4,4,4],[31,16,16,30,16,16,16],[14,17,17,31,17,17,17],[16,16,16,16,16,16,31]]
 for(let [pad,dy,color] of [[5,5,'#282044'],[5,0,'#282044'],[1,5,'#a18bdc'],[0,0,'#fffdf0']]){
  ;[0,1,2,3,4,5,5].forEach((n,i)=>letters[n].forEach((row,j)=>{
   for(let k=0;k<5;k++)if(row&(16>>k)){
    g.fillStyle=color;g.fillRect(30+i*42+k*7-pad,6+j*7+dy-pad,7+pad*2,7+pad*2)
   }
  }))
 }
 for(let x of [12,335]){
  g.fillStyle='#ffe37e'
  for(let j=-5;j<=5;j++){let r=Math.round(4*(1-Math.abs(j)/5)**2);g.fillRect(x-r*2,31+j*2,r*4+2,2)}
 }
}
title()
const palette=['','56dcdf','ff829f','ffca54','a38afa','73df9e','629ffe','ff9865','e58eea']
function tile(g,x,y,id,star=false,ghost=false){
 const color='#'+palette[id]
 g.save();g.translate(x,y);g.scale(3,3)
 function box(a,b,w,h,c){g.fillStyle=c;g.fillRect(a,b,w,h)}
 if(ghost){
  box(1,1,18,18,color+'22');g.strokeStyle=color+'ac';g.lineWidth=1;g.strokeRect(1.5,1.5,17,17)
 }else{
  box(1,1,18,18,color);box(1,16,18,3,'#33164644');box(16,3,3,13,'#33164622')
  box(1,1,18,2,'#ffffff66');box(1,3,2,13,'#ffffff40');box(3,3,3,2,'#ffffffaa')
  if(star){
   g.fillStyle='#fffce0';g.strokeStyle='#54335488';g.lineWidth=1
   g.beginPath()
   for(let i=0;i<10;i++){let t=i*Math.PI/5,r=i%2?3:7;g.lineTo(10+r*Math.sin(t),10-r*Math.cos(t))}
   g.closePath();g.stroke();g.fill()
  }
 }
 g.restore()
}
