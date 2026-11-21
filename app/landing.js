const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const stages=[...document.querySelectorAll('[data-stage]')];
const series=[{minute:0,status:'READ THE REQUEST'},{minute:2,status:'RETRIEVE THE POLICY'},{minute:5,status:'MAKE THE COUNTER'},{minute:8,status:'VERIFY THE CLAIMS'},{minute:10,status:'CLOSE THE LOOP'}];
// Keep original text nodes and semantic elements intact; animate only word spans.
for(const el of document.querySelectorAll('[data-words]')){
 let n=0;const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 for(const text of nodes){const fragment=document.createDocumentFragment();for(const part of text.textContent.split(/(\s+)/)){if(!part)continue;if(/^\s+$/.test(part)){fragment.append(document.createTextNode(part));continue}const span=document.createElement('span');span.className='word';span.style.setProperty('--d',`${n++*36}ms`);span.textContent=part;fragment.append(span)}text.replaceWith(fragment)}
}
const reveal=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add(entry.target.hasAttribute('data-words')?'words-seen':'seen');reveal.unobserve(entry.target)}},{threshold:.12});
let n=0;for(const el of document.querySelectorAll('[data-rev],[data-words]')){if(el.hasAttribute('data-rev'))el.style.setProperty('--d',`${(n++%5)*55}ms`);reveal.observe(el)}
const canvas=document.querySelector('#lattice'),ctx=canvas.getContext('2d');let nodes=[],width=0,height=0,raf=0,lastIndex=-1;const route=[0,4,12,18,25];
function resize(){const box=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);width=box.width;height=box.height;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);nodes=Array.from({length:26},(_,i)=>{const angle=i*2.399,radius=Math.sqrt(i/26)*Math.min(width,height)*.43;return{x:width*.52+Math.cos(angle)*radius,y:height*.43+Math.sin(angle)*radius}});schedule()}
function draw(p,stamp){
 ctx.clearRect(0,0,width,height);ctx.lineWidth=1;ctx.strokeStyle='rgba(17,16,16,.16)';const threshold=Math.min(width,height)*.26;
 for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++)if(Math.hypot(nodes[i].x-nodes[j].x,nodes[i].y-nodes[j].y)<threshold){ctx.beginPath();ctx.moveTo(nodes[i].x,nodes[i].y);ctx.lineTo(nodes[j].x,nodes[j].y);ctx.stroke()}
 ctx.fillStyle='#111010';for(const point of nodes){ctx.beginPath();ctx.arc(point.x,point.y,2,0,Math.PI*2);ctx.fill()}
 const points=route.map(i=>nodes[i]),lengths=points.slice(1).map((b,i)=>Math.hypot(b.x-points[i].x,b.y-points[i].y));let left=lengths.reduce((a,b)=>a+b,0)*p;let head=points[0];ctx.beginPath();ctx.moveTo(head.x,head.y);
 for(let i=0;i<lengths.length;i++){const a=points[i],b=points[i+1],t=Math.min(1,left/lengths[i]);head={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};ctx.lineTo(head.x,head.y);left-=lengths[i];if(left<=0)break}
 ctx.strokeStyle='#DC201E';ctx.lineWidth=2.6;ctx.stroke();if(p>0){ctx.beginPath();ctx.arc(head.x,head.y,4,0,Math.PI*2);ctx.fillStyle='#DC201E';ctx.fill();ctx.beginPath();ctx.arc(head.x,head.y,reduced.matches?8:8+Math.sin(stamp/450)*3,0,Math.PI*2);ctx.fillStyle='rgba(220,32,30,.13)';ctx.fill()}
}
function update(stamp=0){raf=0;let mapVisible=false,mapProgress=0;
 for(const stage of stages){const rect=stage.getBoundingClientRect(),distance=stage.offsetHeight-innerHeight;const p=reduced.matches?1:Math.max(0,Math.min(1,-rect.top/Math.max(1,distance)));stage.style.setProperty('--p',p.toFixed(5));
  if(stage.dataset.stage==='timeline'){
   const position=p*(series.length-1),i=Math.min(series.length-1,Math.floor(position)),next=Math.min(series.length-1,i+1),minutes=series[i].minute+(series[next].minute-series[i].minute)*(position-i),seconds=Math.floor(minutes*60);
   document.querySelector('#clock').textContent=`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
   if(i!==lastIndex){lastIndex=i;document.querySelector('#clock-status').textContent=series[i].status;document.querySelector('#workflow-position').textContent=`${String(i+1).padStart(2,'0')} / 05`;document.querySelectorAll('[data-row]').forEach(row=>row.classList.toggle('active',reduced.matches||Number(row.dataset.row)<=i))}
  }
  if(stage.dataset.stage==='map'){mapVisible=rect.top<innerHeight&&rect.bottom>0;mapProgress=p}
 }
 if(mapVisible||reduced.matches)draw(mapProgress,stamp);
 // A single animation loop handles scroll properties and the map's visible pulse.
 if(mapVisible&&!reduced.matches)raf=requestAnimationFrame(update);
}
function schedule(){if(!raf)raf=requestAnimationFrame(update)}
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',resize);reduced.addEventListener('change',()=>{lastIndex=-1;resize()});resize();schedule();
