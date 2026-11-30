export class Effects{
 constructor(){this.field=document.querySelector('#eyeField');this.cursor=document.querySelector('#cursorShadow');this.eyes=[];this.reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;this.pointer={x:innerWidth/2,y:innerHeight/2};this.makeEyes();addEventListener('pointermove',e=>{this.pointer={x:e.clientX,y:e.clientY};this.cursor.style.left=e.clientX+'px';this.cursor.style.top=e.clientY+'px'},{passive:true});}
 makeEyes(){if(this.reduced)return;for(let i=0;i<9;i++){const eye=document.createElement('i');eye.className='eye';eye.style.left=(8+Math.random()*84)+'%';eye.style.top=(12+Math.random()*76)+'%';this.field.append(eye);this.eyes.push(eye)}}
 update(progress){if(this.reduced)return;const count=Math.max(0,Math.min(this.eyes.length,Math.floor((progress-.42)*18)));this.eyes.forEach((eye,i)=>{const show=i<count;eye.style.opacity=show?(i%3===0?'.18':'.48'):'0';eye.style.transform=show?'scale(1)':'scale(.5)';});this.cursor.style.opacity=progress>.58?'.55':'0'}
 setReduced(value){this.reduced=value;this.field.style.display=value?'none':'';this.cursor.style.display=value?'none':''}
}
