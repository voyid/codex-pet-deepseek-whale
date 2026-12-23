import sharp from "sharp";
import {execFileSync} from "node:child_process";
// Always start from the unmodified v1.1.0 atlas to avoid cumulative sharpening.
const [input,out="pets/deepseek/spritesheet.png"]=process.argv.slice(2);
const src=input??execFileSync("git",["show","v1.1.0:pets/deepseek/spritesheet.png"],{maxBuffer:8000000});
const W=1536,H=2288,w=192,h=208;
const {data,info}=await sharp(src).ensureAlpha().raw().toBuffer({resolveWithObject:true});
if(info.width!==W||info.height!==H)throw Error('wrong atlas');
const dst=Buffer.from(data);
const clamp=t=>Math.min(1,Math.max(0,t));
function ramp(a,b,x){let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const bell=(x,y,a,b)=>Math.exp(-((x/a)**2+(y/b)**2));
function kernel(x){
  x=Math.abs(x);
  return x<1 ? 1+x*x*(1.5*x-2.5) : x<2 ? -.5*(x-1)*(x-2)**2 : 0;
}
const byte=x=>Math.min(255,Math.max(0,Math.round(x)));
function paint(r,c,phase,gx=0,gy=0){
 const look=r>=9, full=!look&&c===1, half=!look&&c===2;
 const breath=look?0:Math.sin(phase);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const head=ramp(135,88,y), side=ramp(19,37,Math.abs(x-79));
  const hair=side*ramp(68,108,y)*ramp(139,125,y);
  const skirt=ramp(119,153,y)*ramp(169,161,y)*ramp(48,34,Math.abs(x-80));
  const tail=ramp(106,140,x)*ramp(119,144,y);
  const eye=bell(Math.min(Math.abs(x-66-gx*2),Math.abs(x-90-gx*2)),y-80-gy*2,6.5,5);
  let dx=head*gx*2.1+gx*1.25*eye;
  let dy=head*gy*1.65+gy*.85*eye+gx*(x-80)*.025*head;
  if(!look){
   dx+=hair*(2.8*Math.sin(phase-.95+(x<79?.35:0))+.035*(x-79)*breath)
      +skirt*(1.65*Math.sin(phase-1.65)+.023*(x-80)*breath)
      +ramp(40,18,y)*1.45*Math.sin(phase-.7);
   dy-=breath*(1.55*ramp(155,108,y)+.75*bell(x-79,y-109,21,14));
   dy+=tail*3.2*Math.sin(phase-1.4)+skirt*.85*Math.sin(phase-1+x*.06)+hair*.8*Math.sin(phase-.85);
  } else dx+=hair*gx*1.1;
  let u=x-dx,v=y-dy;
  const inEye=ramp(10,6,Math.min(Math.abs(u-66),Math.abs(u-90)))*ramp(9,6,Math.abs(v-80));
  if(half && v<82) v-=inEye*3.1*bell(0,v-77,1,3.3);
  let i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  if(i<0||j<0||i>=191||j>=207)continue;
  let p=4*(j*W+i+(full&&inEye>0?192:0)),q=4*((r*h+y)*W+c*w+x);
  let A=0,R=0,G=0,B=0;
  for(let yy=-1;yy<=2;yy++)for(let xx=-1;xx<=2;xx++){
    if(i+xx<0||j+yy<0||i+xx>=w||j+yy>=h)continue;
    const t=p+4*(xx+yy*W),m=kernel(xx-a)*kernel(yy-b)*data[t+3];
    A+=m;R+=m*data[t];G+=m*data[t+1];B+=m*data[t+2];
  }
  dst[q+3]=byte(A); if(!dst[q+3]){dst.fill(0,q,q+3);continue;}
  dst[q]=byte(R/A)||0;dst[q+1]=byte(G/A)||0;dst[q+2]=byte(B/A)||0;
 }
}
for(let c=0;c<6;c++)paint(0,c,[0,.93,1.56,2.3,3.45,4.95][c]);
for(let i=0;i<16;i++){let t=i*Math.PI/8;paint(9+(i>>3),i%8,0,Math.sin(t),-Math.cos(t))}
// Limit contrast recovery to opaque interiors; preserve transparent edges.
const base=Buffer.from(dst);
for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
 const p=4*(y*W+x);
 if(base[p+3]<200||x%w===0||x%w===w-1||y%h===0||y%h===h-1)continue;
 for(let c=p;c<p+3;c++){
   let diff=0;
   for(const d of [-4,4,-4*W,4*W])diff+=(base[c]-base[c+d])*base[p+d+3]/255;
   dst[c]=byte(base[c]+Math.max(-20,Math.min(20,.21*diff)));
 }
}
await sharp(dst,{raw:{width:W,height:H,channels:4}}).png().toFile(out);
