// Each costume has a silhouette, a midtone and a highlight on a 16-pixel grid.
const costumes = [
 ['スライム', '#42c8b4','#98f4d2',[
 '       XX','      XhhX','     XhhhmX','    XhhmmmmX','   XhhmmmmmmX','  XhhmmmmmmmmX',' XhhmmmmmmmmmmX',' XhmmXXmmmXXmmX',' XmmmXXmmmXXmmX',' XmmmmmmXmmmmmX',' XmmmmmmmmmmmmX','  XmmmmmmmmmmX','   XXXXXXXXXX']],
 ['プリン', '#edaa48','#ffe394',[
 '       XX','      XRrX','     XRRrX','    XXXXXXXXX','   XrrrrrrrrrX','   XrRrrrrrRrX','   XhhrmmrmmmX','  XhhhmmmmmmmmX','  XhmXXmmmXXmmX','  XhmXXmmmXXmmX','  XmmmmXmmXmmmX',' XmmmmmmXXmmmmmX',' XhhhhmmmmmmmmmX','XXXXXXXXXXXXXXXX']],
 ['タコDJ','#ee798e','#ffafad',[
 '     XXXXXX','   XXhhhhmmXX','  XhhmmmmmmmmX',' XhhmmmmmmmmmmX',' XhXXXXXXXXXXXx','XAXhhmmmmmmmmmXA','XAXmXXmmmmXXmmXA','XAXmXXmmmmXXmmXA',' XmmmXXXXXmmmmX','  XmmmhhhmmmmX','  XmmmmmmmmmmX',' XmmXmmXXmmXmmX',' XmmXmmXXmmXmmX','  XX XX  XX XX']],
 ['ロボット','#83a3d8','#d5e5ef',[
 '       R','       X','   XXXXXXXXXX','  XhhhhhhhhhhX','  XhmmmmmmmmmX',' AXmXXXXXXXXmXA',' AXmXAAxxAAXmXA',' AXmXXXXXXXXmXA','  XmmmmmrrmmmX','   XXXXXXXXXX','  AXmmmmhmmXA','  AXmmAAmhmXA','   XXXXXXXXX','   XX     XX']],
 ['おにぎり','#f0e6d2','#fff8e6',[
 '       XX','      XhhX','     XhhhhX','    XhhhmmmX','   XhhhmmmmmX','  XhhhmmmmmmmX','  XhmXXmmXXmmX',' XhmmXXmmXXmmmX',' XmmmrmXXmrmmmX',' XmmmmmmmmmmmmX','XmmmmXXXXXXmmmmX','XmmmmXxxxxXmmmmX',' XmmmXxxxxXmmmX','  XXXXXXXXXXXX']],
 ['キノコ','#fc7168','#ffb1a2',[
 '     XXXXXX','   XXhmmhhmXX','  XhWmmWWWmmmX',' XhWWWmmWmmWmmX',' XhmWmmmmmWWWmX','XhmmmmmWWmmWmmmX','XmmWWmWWWmmmmmmX',' XXXXXXXXXXXXXX','    XWWWWWWX','    XWXXWXXW','    XWXXWXXW','    XWWxxWWX','    XWWWWWWX','   XXX    XXX']],
 ['ヘッドホン猫','#ac92e5','#ddcafa',[
 '  XX        XX','  XhX      XhX','  XhhXXXXXXhhX','  XhhhhmmmmmmX',' XhhhmmmmmmmmmX',' XXXXXXXXXXXXXX','XAXhhmmmmmmmmXA','XAXmXXmmmXXmmXA','XAXmXXmmmXXmmXA',' XmmrmXXmmrmmmX','  XmmmmXmmmmmX','   XmmmmhmmmX','   XmhhhhhmmX','   XXX   XXXX']]
];
function drawCostume(canvas,type,seat){
 const [,mid,light,rows]=costumes[type],ink={X:'#29223e',x:'#48415d',m:mid,h:light,A:colors[seat],r:'#ae655b',R:'#fa584b',W:'#fff4db'};
 const c=canvas.getContext('2d');c.clearRect(0,0,44,46);
 rows.forEach((row,y)=>Array.from(row).forEach((p,x)=>{if(ink[p]){c.fillStyle=ink[p];c.fillRect(6+x*2,43-rows.length*2+y*2,2,2)}}));
}
