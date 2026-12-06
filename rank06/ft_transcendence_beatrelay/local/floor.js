// Draw the audience on a low-resolution foreground strip in time with the audio clock.
function drawAudience(canvas,combo,beat,still){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,level=floorLevel(combo);
 c.clearRect(0,0,w,h);
 const ink=(color,x,y,width,height)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),width,height)};
 if(level>=2){
  const count=level+1, t=still?0:beat*.32;
  for(let i=0;i<count;i++){
   const x=w*(i+.5)/count, sway=12*Math.sin(t+i);
   c.fillStyle=i%2?'#f9b07526':'#b7adff29';
   c.beginPath();c.moveTo(x+sway-2,h-2);c.lineTo(x+sway-14,0);c.lineTo(x+sway+10,0);c.fill();
  }
 }
 const lights=['#75e0cc','#f8ab85','#e7c47a','#b7a6f7'];
 for(let row=0;row<2;row++){
  const count=15+row*4+level*2,body=row?'#262139':'#4a3852';
  for(let i=0;i<count;i++){
   const x=(i+.45)*w/count+(row?3:-2),phase=beat+(i%3)*.08;
   const jump=still?0:Math.max(0,Math.sin(phase*Math.PI*2))*(level*.85);
   const y=h-(row?7:15)-(i*3%5)-jump;
   ink(body,x-2,y,5,5);ink(body,x-4,y+6,9,15);
   if(level && (i+row)%5<level){
    const hand=y-1-(still?level:Math.round(level*(1+Math.sin(phase*Math.PI))));
    const side=i%2?1:-1;
    ink(body,x+side*4,hand+2,3,Math.ceil(y+9-hand));
    ink(lights[i%4],x+side*4,hand-2,2,5);
    if(level>=3){ink(body,x-side*5,y-1,3,10);ink(lights[(i+1)%4],x-side*5,y-4,2,5)}
   }
  }
 }
 if(level>=3){
  for(let i=0;i<level*3;i++){
   const x=(i*43+17)%w,y=still?i%13:(i*7+beat*3)%17;
   ink(lights[i%4],x,y,2,1);
  }
 }
}

const venues=[
 {name:'夕焼けの屋上',sky:['#211d39','#d38382'],sun:['#ffdaa1','#ffab82','#e87c84'],light:'#ffc18f',land:'city'},
 {name:'月夜の波止場',sky:['#122437','#56868e'],sun:['#fff5cb','#edebbe','#c2d9c8'],light:'#9de6d9',land:'harbor'},
 {name:'薄明の山ステージ',sky:['#262240','#b88ab5'],sun:['#ffefd3','#f5c3d0','#d4a4cd'],light:'#e4aff5',land:'ridge'},
 {name:'青い夜のタワー街',sky:['#171d42','#646eae'],sun:['#d4eaff','#bbcbfb','#91a5ee'],light:'#9cbfff',land:'city'}
];
let venueIndex=-1;
function changeVenue(index,seed=Math.floor(Math.random()*4294967296)){
 const next=index??(venueIndex<0?Math.floor(Math.random()*venues.length):
  (venueIndex+1+Math.floor(Math.random()*(venues.length-1)))%venues.length);
 venueIndex=next;
 const venue=venues[next];
 drawScene($('sky'),{...venue,seed});
 $('venueName').textContent=venue.name;$('stage').style.setProperty('--venue-light',venue.light);
}

function drawStageLights(canvas,combo,position,still){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,heat=floorLevel(combo);
 c.clearRect(0,0,w,h);
 if(!heat)return;
 const beat=still?0:position,light=venues[Math.max(0,venueIndex)].light;
 c.fillStyle=light;c.globalAlpha=.055+heat*.018;
 for(let i=0;i<heat;i++){
  const x=(i+.5)*w/heat,foot=x+Math.sin(beat*Math.PI/4+i)*w*.14;
  c.beginPath();c.moveTo(x-2,0);c.lineTo(x+2,0);c.lineTo(foot+18,h);c.lineTo(foot-18,h);c.fill();
 }
 c.globalAlpha=1;
 if(heat<3)return;
 // Slow bursts over the skyline, alternating sides so the cue stays legible.
 for(let i=0;i<(heat===4?3:1);i++){
  const cycle=beat/4+i*.37,p=still?.6:cycle%1;
  const x=(.14+((i*37+Math.floor(cycle)*19)%73)/100)*w,y=h*(.26+i*.095),radius=4+Math.sqrt(p)*20;
  c.fillStyle=i%2?light:'#ffde9a';c.globalAlpha=(1-p)*.83;
  for(let j=0;j<12;j++){
   const a=Math.PI*2*j/12+i;
   c.fillRect(Math.round(x+Math.cos(a)*radius),Math.round(y+Math.sin(a)*radius+p*p*6),2,2);
  }
 }
 c.globalAlpha=1;
}
