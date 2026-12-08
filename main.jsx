import React, {useEffect,useMemo,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import {createUserWithEmailAndPassword,onAuthStateChanged,signInAnonymously,signInWithEmailAndPassword,signOut} from "firebase/auth";
import {addDoc,collection,deleteDoc,doc,getDoc,getDocs,onSnapshot,limit,orderBy,query,serverTimestamp,setDoc,updateDoc,writeBatch,runTransaction} from "firebase/firestore";
import {accountAuth,auth,db} from "./firebase";
import {Search,Plus,Download,Package,RefreshCw,Edit3,Trash2,X,Wifi,WifiOff,Upload,Minus,Boxes,Filter,Users,ShieldCheck,UserPlus,UserCog,Mic,MicOff,Hourglass,Camera,Image as ImageIcon,ScanLine} from "lucide-react";
import "./style.css";

async function readXlsx(buf){
 const u=new Uint8Array(buf),dv=new DataView(buf),td=new TextDecoder(),files={};
 let e=u.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw new Error("bukan file xlsx");
 const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);
 for(let i=0;i<n;i++){
  const method=dv.getUint16(p+10,true),csz=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),el=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
  const name=td.decode(u.subarray(p+46,p+46+nl));p+=46+nl+el+cl;
  if(!/^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(name))continue;
  const ls=off+30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true);let data=u.subarray(ls,ls+csz);
  if(method===8)data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
  files[name]=td.decode(data);
 }
 const dec=x=>x.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(_,c)=>String.fromCharCode(c)).replace(/&amp;/g,"&");
 const txt=x=>[...x.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(m=>dec(m[1])).join("");
 const ss=[...(files["xl/sharedStrings.xml"]||"").matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m=>txt(m[1]));
 const sn=Object.keys(files).filter(k=>k.includes("worksheets")).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}))[0];
 if(!sn)throw new Error("lembar tidak ditemukan");
 return [...files[sn].matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map(r=>{
  const cells=[];
  for(const m of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
   const ref=/\br="([A-Z]+)\d+"/.exec(m[1]);if(!ref)continue;
   let col=0;for(const ch of ref[1])col=col*26+ch.charCodeAt(0)-64;
   const t=(/\bt="(\w+)"/.exec(m[1])||[])[1],body=m[2]||"",v=(/<v>([\s\S]*?)<\/v>/.exec(body)||[])[1];
   const val=t==="inlineStr"?txt(body):v===undefined?"":t==="s"?(ss[+v]||""):dec(v);
   cells[col-1]=val.replace(/[\t\r\n]+/g," ");
  }
  return Array.from(cells,x=>x||"").join("\t");
 }).join("\n");
}
function splitLine(l,d){const o=[];let c="",q=false;for(let i=0;i<l.length;i++){const ch=l[i];if(ch==='"'){if(q&&l[i+1]==='"'){c+='"';i++}else q=!q}else if(ch===d&&!q){o.push(c);c=""}else c+=ch}o.push(c);return o.map(x=>x.trim())}
function lotCmp(x,y){x=String(x||"").trim().toUpperCase();y=String(y||"").trim().toUpperCase();const ex=x===""||x==="0",ey=y===""||y==="0";if(ex||ey)return ex===ey?0:ex?1:-1;return x.localeCompare(y,"id",{numeric:true,sensitivity:"base"})}
const LIM={so:40,lot:30,style:60,ket:200,qty:10000000};
const CRC_T=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC_T[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zipStore(files){
 const enc=new TextEncoder(),parts=[],cd=[];let off=0;
 files.forEach(f=>{const nm=enc.encode(f.name),data=enc.encode(f.text),crc=crc32(data),sz=data.length;
  const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,sz,true);h.setUint32(22,sz,true);h.setUint16(26,nm.length,true);
  parts.push(new Uint8Array(h.buffer),nm,data);
  const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,sz,true);c.setUint32(24,sz,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
  cd.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+sz});
 const cdSize=cd.reduce((t,x)=>t+x.length,0),e=new DataView(new ArrayBuffer(22));
 e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cdSize,true);e.setUint32(16,off,true);
 return new Blob([...parts,...cd,new Uint8Array(e.buffer)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})
}
const xEsc=v=>String(v==null?"":v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
function sheetXml(list){
 const H=["SO","QTY","LOT","STYLE","KET"],W=[18,10,12,22,34];
 const rowsX=[H,...list.map(r=>[r.so,r.qty,r.lot,r.style||"",r.ket||""])];
 let x='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+W.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join("")+'</cols><sheetData>';
 rowsX.forEach((row,ri)=>{x+='<row r="'+(ri+1)+'">';row.forEach((v,ci)=>{const ref="ABCDE"[ci]+(ri+1);const n=Number(v);
  if(ri>0&&ci===1&&String(v).trim()!==""&&Number.isFinite(n))x+='<c r="'+ref+'"><v>'+n+'</v></c>';
  else x+='<c r="'+ref+'"'+(ri===0?' s="1"':'')+' t="inlineStr"><is><t xml:space="preserve">'+xEsc(v)+'</t></is></c>'});x+='</row>'});
 return x+'</sheetData></worksheet>'
}
function buildXlsx(sheetsIn){
 const used=new Set(),sh=sheetsIn.map(s=>{let nm=String(s.name||"Lembar").replace(/[\\\/\?\*\[\]:]/g," ").trim().slice(0,31)||"Lembar",k=nm,i=2;while(used.has(k.toLowerCase())){const suf=" ("+i++ +")";k=nm.slice(0,31-suf.length)+suf}used.add(k.toLowerCase());return{name:k,rows:s.rows}});
 const files=[
  {name:"[Content_Types].xml",text:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sh.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("")+'</Types>'},
  {name:"_rels/.rels",text:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'},
  {name:"xl/workbook.xml",text:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sh.map((s,i)=>'<sheet name="'+xEsc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join("")+'</sheets></workbook>'},
  {name:"xl/_rels/workbook.xml.rels",text:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sh.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join("")+'<Relationship Id="rId'+(sh.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
  {name:"xl/styles.xml",text:'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF5C518"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'},
  ...sh.map((s,i)=>({name:"xl/worksheets/sheet"+(i+1)+".xml",text:sheetXml(s.rows)}))
 ];
 return zipStore(files)
}
function orderRows(list,mode){
 const todo=r=>{const l=String(r.lot||"").trim();return /\bbaru\b/i.test(l)||l===""||l==="0"||(Number(String(r.qty).replace(/[^0-9.-]/g,""))||0)===0?0:1};
 return list.map((r,i)=>[r,i]).sort((a,b)=>todo(a[0])-todo(b[0])||(mode==="lot"?lotCmp(a[0].lot,b[0].lot):0)||a[1]-b[1]).map(x=>x[0])
}
const LOGIN_DOMAIN="@finishgood.app";
const toLoginEmail=v=>{v=String(v||"").trim();return v.includes("@")?v:v.toLowerCase().replace(/[^a-z0-9._-]/g,"")+LOGIN_DOMAIN};
const showLogin=e=>String(e||"").endsWith(LOGIN_DOMAIN)?String(e).slice(0,-LOGIN_DOMAIN.length):String(e||"");
function fixDig(x){return String(x).replace(/[Oo]/g,"0").replace(/[Il|]/g,"1")}
function digFix(x){return String(x).replace(/[Oo]/g,"0").replace(/[Il|]/g,"1").replace(/S/g,"5").replace(/B/g,"8").replace(/Z/g,"2")}
function letFix(x){return String(x).replace(/0/g,"O").replace(/1/g,"I").replace(/5/g,"S").replace(/8/g,"B").replace(/2/g,"Z")}
function canonStyle(raw){
 const x=String(raw||"").toUpperCase().replace(/[\u2013\u2014_.]/g,"-").replace(/\s+/g,"");
 const m=x.match(/^([A-Z0-9]{2})([0-9OIL|SBZ]{4})-?([0-9OIL|SBZ]{3})$/);
 return m&&/[A-Z]/.test(m[1])?letFix(m[1])+digFix(m[2])+"-"+digFix(m[3]):""
}
function beep(ok){
 try{if(navigator.vibrate)navigator.vibrate(ok?120:[80,60,80])}catch(e){}
 try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const a=new C(),o=a.createOscillator(),g=a.createGain();o.frequency.value=ok?880:300;g.gain.value=.08;o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+.12);setTimeout(()=>{a.close().catch(()=>{})},400)}catch(e){}
}
let ocrW=null,ocrIdle=null,ocrProg=null;
function getOcr(){
 clearTimeout(ocrIdle);
 if(!ocrW)ocrW=import("tesseract.js").then(({createWorker})=>createWorker("eng",1,{logger:m=>{if(ocrProg)ocrProg(m)}})).catch(e=>{ocrW=null;throw e});
 return ocrW
}
function releaseOcr(){clearTimeout(ocrIdle);ocrIdle=setTimeout(()=>{const p=ocrW;ocrW=null;if(p)p.then(w=>w.terminate()).catch(()=>{})},120000)}
function parseLabel(text){
 const t=String(text||"").replace(/\r/g,"");
 let so="",style="",styleOk=false,soStrict=false;
 let m=t.match(/(?:LOT|OT)\s*[:.\-]?\s*([0-9OoIl|]{8,10})(?![0-9])/i);
 if(m){so=fixDig(m[1]);soStrict=true}
 if(!so){m=t.match(/(?<![0-9])(10[0-9]{6,8})(?![0-9])/);if(m)so=m[1]}
 let loose="";
 m=t.match(/(?:style|tyle|yle|vle|ile)\s*[:.\-]?\s*([^\n]{4,40})/i);
 if(m){const cand=m[1].split(/\s+(?:AFS|Cat|Ship|PO|Qty|Doc|Size|Season)\b/i)[0];const c=canonStyle(cand);if(c){style=c;styleOk=true}else{const z=cand.toUpperCase().replace(/\s+/g,"").replace(/[^A-Z0-9-]/g,"");if(z.length>=6&&z.length<=14&&/[A-Z]/.test(z)&&/[0-9]/.test(z))loose=z}}
 if(!styleOk){m=t.match(/(?<![A-Za-z0-9])([A-Za-z0-9]{2})\s?([0-9OIlSB]{4})\s?[-\u2013\u2014_.\s]?\s?([0-9OIlSB]{3})(?![0-9])/);if(m){const c=canonStyle(m[1]+m[2]+"-"+m[3]);if(c){style=c;styleOk=true}}}
 if(!styleOk&&loose)style=loose;
 return{so,style,styleOk,soStrict}
}
function binarize(src){
 const w=src.width,h=src.height,g=src.getContext("2d",{willReadFrequently:true}),img=g.getImageData(0,0,w,h),d=img.data,hist=new Array(256).fill(0);
 for(let i=0;i<d.length;i+=4)hist[d[i]]++;
 const total=w*h;let sum=0;for(let i=0;i<256;i++)sum+=i*hist[i];
 let sB=0,wB=0,max=0,th=128;
 for(let i=0;i<256;i++){wB+=hist[i];if(!wB)continue;const wF=total-wB;if(!wF)break;sB+=i*hist[i];const mB=sB/wB,mF=(sum-sB)/wF,v=wB*wF*(mB-mF)*(mB-mF);if(v>max){max=v;th=i}}
 for(let i=0;i<d.length;i+=4){const v=d[i]>th?255:0;d[i]=d[i+1]=d[i+2]=v}
 const c=document.createElement("canvas");c.width=w;c.height=h;const cg=c.getContext("2d");cg.putImageData(img,0,0);return c
}
function enhance(c){
 const w=c.width,h=c.height,g=c.getContext("2d",{willReadFrequently:true});
 const img=g.getImageData(0,0,w,h),d=img.data;let lo=255,hi=0;const gray=new Uint8Array(w*h);
 for(let i=0,j=0;i<d.length;i+=4,j++){const v=Math.round(d[i]*0.299+d[i+1]*0.587+d[i+2]*0.114);gray[j]=v;if(v<lo)lo=v;if(v>hi)hi=v}
 const lo2=lo+(hi-lo)*0.02,hi2=hi-(hi-lo)*0.02,k=255/Math.max(1,hi2-lo2);
 for(let i=0,j=0;i<d.length;i+=4,j++){let v=(gray[j]-lo2)*k;v=v<0?0:v>255?255:v;d[i]=d[i+1]=d[i+2]=v}
 g.putImageData(img,0,0);
 try{const ang=skewAngle(c);return Math.abs(ang)>=1?rotateCanvas(c,ang):c}catch(e){return c}
}
function skewAngle(c){
 const w=c.width,h=c.height,sw=400,sh=Math.max(8,Math.round(h*sw/w)),t=document.createElement("canvas");t.width=sw;t.height=sh;
 const g=t.getContext("2d",{willReadFrequently:true});g.drawImage(c,0,0,sw,sh);
 const d=g.getImageData(0,0,sw,sh).data,xs=[],ys=[];
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)if(d[(y*sw+x)*4]<140){xs.push(x-sw/2);ys.push(y-sh/2)}
 if(xs.length<200)return 0;
 const n=xs.length,off=sh+sw,prof=new Float32Array(2*(sh+sw));let best=0,bs=-1;
 for(let a=-15;a<=15.01;a+=0.5){const r=a*Math.PI/180,co=Math.cos(r),si=Math.sin(r);prof.fill(0);
  for(let i=0;i<n;i++)prof[Math.round(ys[i]*co+xs[i]*si)+off]++;
  let sc=0;for(let k=1;k<prof.length;k++){const df=prof[k]-prof[k-1];sc+=df*df}
  if(sc>bs){bs=sc;best=a}}
 return best
}
function rotateCanvas(c,deg){
 const r=deg*Math.PI/180,co=Math.abs(Math.cos(r)),si=Math.abs(Math.sin(r)),w=c.width,h=c.height,nw=Math.ceil(w*co+h*si),nh=Math.ceil(w*si+h*co),o=document.createElement("canvas");
 o.width=nw;o.height=nh;const g=o.getContext("2d",{willReadFrequently:true});g.fillStyle="#fff";g.fillRect(0,0,nw,nh);g.translate(nw/2,nh/2);g.rotate(r);g.drawImage(c,-w/2,-h/2);return o
}
function prepCanvas(src,sw,sh){
 const target=2400,sc=Math.min(2.2,Math.max(1,target/sw)),w=Math.round(sw*sc),h=Math.round(sh*sc);
 const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d",{willReadFrequently:true}).drawImage(src,0,0,w,h);
 return enhance(c)
}
function prepFull(v,maxW){
 const vw=v.videoWidth,vh=v.videoHeight,sc=Math.min(1.5,maxW/vw),w=Math.round(vw*sc),h=Math.round(vh*sc);
 const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d",{willReadFrequently:true}).drawImage(v,0,0,w,h);
 return enhance(c)
}
function prepCrop(v,box,maxW=1200){
 const vw=v.videoWidth,vh=v.videoHeight,r=box.getBoundingClientRect(),cw=r.width||1,ch=r.height||1,sc=Math.max(cw/vw,ch/vh);
 const sx=(vw-cw/sc)/2+0.05*cw/sc,sy=(vh-ch/sc)/2+0.28*ch/sc,sw=0.90*cw/sc,sh=0.28*ch/sc;
 const tw=Math.min(maxW,Math.max(700,Math.round(sw*1.5))),th=Math.max(1,Math.round(tw*sh/sw));
 const c=document.createElement("canvas");c.width=tw;c.height=th;c.getContext("2d",{willReadFrequently:true}).drawImage(v,sx,sy,sw,sh,0,0,tw,th);
 return enhance(c)
}
async function prepLabel(file){
 const bmp=await createImageBitmap(file,{imageOrientation:"from-image"}).catch(()=>createImageBitmap(file));
 return prepCanvas(bmp,bmp.width,bmp.height)
}
function parseImport(text,existing){
 const lines=text.replace(/\r/g,"").split("\n").filter(l=>l.trim());
 const d=lines.some(l=>l.includes("\t"))?"\t":lines.some(l=>l.includes(";"))?";":",";
 const seen=new Set(existing),ok=[];let skip=0,map=null;
 lines.forEach(l=>{
  const c=splitLine(l,d);
  if(c.some(x=>/^so$/i.test(x))){map={};c.forEach((h,j)=>{const k=h.toLowerCase();if(["so","qty","lot","style","ket"].includes(k))map[k]=j});return}
  const m=map||(c.length>=5?{so:0,qty:1,lot:2,style:3,ket:4}:{so:0,qty:1,lot:2,ket:3});
  const g=k=>m[k]===undefined?"":(c[m[k]]||"");
  const so=g("so");if(!so){skip++;return}
  const key=so.toLowerCase();if(seen.has(key)){skip++;return}seen.add(key);
  const q=Number(g("qty"));ok.push({so:so.slice(0,LIM.so),qty:Number.isFinite(q)&&q>=0&&q<=LIM.qty?q:0,lot:g("lot").toUpperCase().slice(0,LIM.lot),style:g("style").slice(0,LIM.style),ket:g("ket").slice(0,LIM.ket)});
 });
 return {ok,skip};
}
const COLS=["chk","so","qty","lot","style","ket","act"],HEAD={so:"SO",qty:"QTY",lot:"LOT",style:"STYLE",ket:"KET",act:"Aksi"},DEF={chk:34,so:104,qty:58,lot:62,style:104,ket:120,act:72};
function App(){
 const [user,setUser]=useState(null),[profile,setProfile]=useState(null),[authLoading,setAuthLoading]=useState(true),[authError,setAuthError]=useState(""),[loginEmail,setLoginEmail]=useState(""),[loginPassword,setLoginPassword]=useState(""),[loginBusy,setLoginBusy]=useState(false),[adminLoginOpen,setAdminLoginOpen]=useState(false);
 const defaultControl={active:true,allowAddSheet:true,allowDeleteSheet:true,allowAddStock:true,allowEditStock:true,allowDeleteStock:true,sheetNumbers:[1,2,3]};
 const [control,setControl]=useState(defaultControl),[controlReady,setControlReady]=useState(false),[controlExists,setControlExists]=useState(false),[controlModal,setControlModal]=useState(false),[controlError,setControlError]=useState("");
 const [accounts,setAccounts]=useState([]),[accountModal,setAccountModal]=useState(false),[accountBusy,setAccountBusy]=useState(false),[accountError,setAccountError]=useState("");
 const [accountForm,setAccountForm]=useState({name:"",email:"",password:"",role:"operator"});
 const [rows,setRows]=useState([]),[status,setStatus]=useState("Menghubungkan...");
 const [search,setSearch]=useState(""),[lotFilter,setLotFilter]=useState("Semua LOT");
 const [listening,setListening]=useState(false),recRef=useRef(null);
 const [sortMode,setSortMode]=useState(()=>{try{return localStorage.getItem("sm-sort")==="terbaru"?"terbaru":"lot"}catch(e){return"lot"}});
 const [grouped,setGrouped]=useState(()=>{try{return localStorage.getItem("sm-group")==="1"}catch(e){return false}}),[openMap,setOpenMap]=useState({});
 function toggleGroupMode(){const v=!grouped;setGrouped(v);try{localStorage.setItem("sm-group",v?"1":"0")}catch(e){}}
 const [sortMenu,setSortMenu]=useState(null);
 const [picked,setPicked]=useState(()=>{try{return !!localStorage.getItem("sm-sheet")}catch(e){return false}});
 const [liveOpen,setLiveOpen]=useState(false),[liveMsg,setLiveMsg]=useState(""),liveVideo=useRef(null),liveBox=useRef(null),liveTrack=useRef(null),[torchOk,setTorchOk]=useState(false),[torchOn,setTorchOn]=useState(false),[liveSaved,setLiveSaved]=useState(0),shotRef=useRef(false),[shotUi,setShotUi]=useState(false),[shotReady,setShotReady]=useState(false),[shotBusy,setShotBusy]=useState(false);
 const [scanBusy,setScanBusy]=useState(false),[scanPct,setScanPct]=useState(0),[scanInfo,setScanInfo]=useState(null),scanCam=useRef(null),scanGal=useRef(null),scanTimer=useRef(null);
 const [msgs,setMsgs]=useState([]),[msgOpen,setMsgOpen]=useState(false),[msgName,setMsgName]=useState(""),[msgText,setMsgText]=useState(""),[msgBusy,setMsgBusy]=useState(false),[msgErr,setMsgErr]=useState(""),[msgDone,setMsgDone]=useState(false);
 const [nowTs,setNowTs]=useState(Date.now()),[expN,setExpN]=useState(null),[expU,setExpU]=useState(null);
 useEffect(()=>{const t=setInterval(()=>setNowTs(Date.now()),30000);return()=>clearInterval(t)},[]);
 function openSortMenu(e){e.stopPropagation();const r=e.currentTarget.getBoundingClientRect();setSortMenu(v=>v?null:{x:Math.max(8,Math.min(r.left-10,window.innerWidth-200)),y:r.bottom+6})}
 function pickSort(m){setSortMode(m);try{localStorage.setItem("sm-sort",m)}catch(e){}}
 function voiceToSO(t){const W={nol:"0",kosong:"0",satu:"1",se:"1",dua:"2",tiga:"3",empat:"4",lima:"5",enam:"6",tujuh:"7",delapan:"8",sembilan:"9",zero:"0",one:"1",two:"2",three:"3",four:"4",five:"5",six:"6",seven:"7",eight:"8",nine:"9"};let x=String(t||"").toLowerCase().replace(/[.,!?]/g," ").split(/\s+/).filter(w=>w&&!["so","s.o","nomor","no","cari"].includes(w)).map(w=>W[w]!==undefined?W[w]:w);let out="";x.forEach((w,i)=>{const prev=x[i-1];out+=(i&&!(/^\d+$/.test(w)&&/^\d+$/.test(prev))?" ":"")+w});return out.trim()}
 function startVoice(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){alert("Pencarian suara tidak didukung di browser ini. Gunakan Chrome.");return}if(listening&&recRef.current){recRef.current.stop();return}const r=new SR();r.lang="id-ID";r.interimResults=true;r.maxAlternatives=1;r.continuous=false;r.onstart=()=>setListening(true);r.onend=()=>{setListening(false);recRef.current=null};r.onerror=e=>{setListening(false);if(e.error==="not-allowed"||e.error==="service-not-allowed")alert("Izin mikrofon ditolak. Aktifkan izin mikrofon untuk aplikasi ini.")};r.onresult=e=>{let t="";for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript;setSearch(voiceToSO(t))};recRef.current=r;try{r.start()}catch(err){setListening(false)}}
 const [modal,setModal]=useState(false),[editing,setEditing]=useState(null);
 const [form,setForm]=useState({so:"",qty:"",lot:"",style:"",ket:""}),[error,setError]=useState("");
 const [imp,setImp]=useState(null),[online,setOnline]=useState(navigator.onLine);
 const [cw,setCw]=useState(()=>{try{return {...DEF,...JSON.parse(localStorage.getItem("sm-cw")||"{}")}}catch(e){return DEF}});
 const saveCw=v=>{try{localStorage.setItem("sm-cw",JSON.stringify(v))}catch(e){}return v};
 function startRz(e,c){e.preventDefault();const x0=e.clientX,w0=cw[c],el=e.currentTarget;el.setPointerCapture(e.pointerId);
  const mv=ev=>setCw(v=>({...v,[c]:Math.max(36,Math.min(420,Math.round(w0+(ev.clientX-x0)/z)))}));
  const up=()=>{el.removeEventListener("pointermove",mv);el.removeEventListener("pointerup",up);el.removeEventListener("pointercancel",up);setCw(saveCw)};
  el.addEventListener("pointermove",mv);el.addEventListener("pointerup",up);el.addEventListener("pointercancel",up)}
 const resetRz=c=>setCw(v=>saveCw({...v,[c]:DEF[c]}));
 const [z,setZ]=useState(()=>{try{return Number(localStorage.getItem("sm-z"))||1}catch(e){return 1}});
 const zoom=d=>setZ(v=>{const n=Math.min(1.6,Math.max(.4,Math.round((v+d)*10)/10));try{localStorage.setItem("sm-z",n)}catch(e){}return n});
 const [fs,setFs]=useState(()=>{try{return Number(localStorage.getItem("sm-fs"))||1}catch(e){return 1}});
 const fsize=d=>setFs(v=>{const n=Math.min(2,Math.max(.6,Math.round((v+d)*10)/10));try{localStorage.setItem("sm-fs",n)}catch(e){}return n});
 const zRef=useRef(z);zRef.current=z;
 useEffect(()=>{
  let d0=0,z0=1;const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
  const ts=e=>{if(e.touches.length===2&&e.target.closest&&e.target.closest(".tablewrap")){d0=dist(e.touches);z0=zRef.current}else d0=0};
  const tm=e=>{if(d0&&e.touches.length===2){e.preventDefault();setZ(Math.min(1.6,Math.max(.4,Math.round(z0*dist(e.touches)/d0*20)/20)))}};
  const te=e=>{if(d0&&e.touches.length<2){d0=0;try{localStorage.setItem("sm-z",zRef.current)}catch(_){}}};
  document.addEventListener("touchstart",ts,{passive:true});document.addEventListener("touchmove",tm,{passive:false});document.addEventListener("touchend",te);
  return()=>{document.removeEventListener("touchstart",ts);document.removeEventListener("touchmove",tm);document.removeEventListener("touchend",te)};
 },[]);
 const totalW=Math.round(COLS.reduce((a,c)=>a+cw[c],0)*z);
 const [sel,setSel]=useState(()=>{try{const v=JSON.parse(localStorage.getItem("sm-sel")||"[]");return Array.isArray(v)?v:[]}catch(e){return []}}),[undo,setUndo]=useState(null),timer=useRef(null);
 const [sheet,setSheet]=useState(()=>{try{return Number(localStorage.getItem("sm-sheet"))||1}catch(e){return 1}}),[names,setNames]=useState({});
 useEffect(()=>onAuthStateChanged(auth,u=>{
  if(!u){setUser(null);setProfile(null);setControlReady(false);setRows([]);setStatus("Menghubungkan...");signInAnonymously(auth).catch(e=>{setAuthError("Tidak dapat membuka akses publik: "+e.message);setAuthLoading(false)});return}
  setUser(u);
  if(u.isAnonymous){setProfile({uid:u.uid,role:"public",name:"Pengguna"});setAuthError("");setAuthLoading(false);return}
  setProfile(null);setAuthLoading(true);
  getDoc(doc(db,"users",u.uid)).then(s=>{
   if(s.exists()&&s.data().active!==false&&s.data().role==="admin")setProfile({uid:u.uid,...s.data()});
   else {setAuthError("Akun ini bukan Admin yang terdaftar.");signOut(auth)}
  }).catch(e=>{setAuthError("Gagal memeriksa Admin: "+e.message);signOut(auth)}).finally(()=>setAuthLoading(false));
 }),[]);
 async function login(e){e.preventDefault();setAuthError("");setLoginBusy(true);try{await signInWithEmailAndPassword(auth,toLoginEmail(loginEmail),loginPassword);setAdminLoginOpen(false);setLoginPassword("")}catch(e){setAuthError(e.code==="auth/invalid-credential"?"Nama login/email atau kata sandi salah.":e.message)}finally{setLoginBusy(false)}}
 async function logout(){await signOut(auth);setProfile(null);setRows([]);setAuthError("")}
 const isAdmin=profile?.role==="admin";
 useEffect(()=>{
  if(!user)return;
  return onSnapshot(doc(db,"appControl","main"),snap=>{setControl({...defaultControl,...(snap.exists()?snap.data():{})});setControlExists(snap.exists());setControlReady(true);setStatus(v=>/^Gagal membaca/.test(v)?"Online • Data tersinkron":v)},e=>{setControlReady(true);setStatus("Gagal membaca pengaturan: "+e.message)});
 },[user]);
 useEffect(()=>{
  if(!user||!profile||!controlReady||(!control.active&&!isAdmin))return;
  const q=query(collection(db,"stockItems"),orderBy("updatedAt","desc"));
  return onSnapshot(q,s=>{const all=s.docs.map(d=>({id:d.id,...d.data()}));setRows(all.filter(r=>r.id!=="_meta"));setNames((all.find(r=>r.id==="_meta")||{}).names||{});setStatus("Online • Data tersinkron");},e=>setStatus("Gagal memuat: "+e.message));
 },[user,profile,controlReady,control.active,isAdmin]);
 useEffect(()=>{
  if(!user||!isAdmin)return;
  return onSnapshot(collection(db,"users"),snap=>setAccounts(snap.docs.map(d=>({uid:d.id,...d.data()}))),e=>setAccountError("Gagal memuat akun: "+e.message));
 },[user,profile?.role]);
 useEffect(()=>{const on=()=>setOnline(true),off=()=>setOnline(false);window.addEventListener("online",on);window.addEventListener("offline",off);return()=>{window.removeEventListener("online",on);window.removeEventListener("offline",off)}},[]);
 const commit=p=>navigator.onLine?p:(p.catch(()=>{}),null);
 useEffect(()=>{try{localStorage.setItem("sm-sel",JSON.stringify(sel))}catch(e){}},[sel]);
 useEffect(()=>{if(!rows.length)return;const ids=new Set(rows.map(r=>r.id));setSel(v=>{const n=v.filter(x=>ids.has(x));return n.length===v.length?v:n})},[rows]);
 useEffect(()=>{
  if(!modal)return;const vv=window.visualViewport;if(!vv)return;const r=document.documentElement.style;
  const set=()=>{r.setProperty("--vvh",vv.height+"px");r.setProperty("--vvt",vv.offsetTop+"px")};
  set();vv.addEventListener("resize",set);vv.addEventListener("scroll",set);
  return()=>{vv.removeEventListener("resize",set);vv.removeEventListener("scroll",set);r.removeProperty("--vvh");r.removeProperty("--vvt")};
 },[modal]);
 const sheetOf=r=>Number(r.sheet)||1;
 const label=n=>(names[n]&&String(names[n]).trim())||"Lembar "+n;
 function openAccounts(){setAccountError("");setAccountForm({name:"",email:"",password:"",role:"operator"});setAccountModal(true)}
 async function createAccount(e){
  e.preventDefault();if(!isAdmin)return;setAccountError("");
  if(accountForm.password.length<6){setAccountError("Kata sandi minimal 6 karakter.");return}
  setAccountBusy(true);let created=null;
  try{
   const credential=await createUserWithEmailAndPassword(accountAuth,toLoginEmail(accountForm.email),accountForm.password);
   created=credential.user;
   await setDoc(doc(db,"users",created.uid),{name:accountForm.name.trim(),email:toLoginEmail(accountForm.email),role:accountForm.role,active:true,createdAt:serverTimestamp(),createdBy:user.uid});
   await signOut(accountAuth);setAccountModal(false);setAccountForm({name:"",email:"",password:"",role:"operator"});
   alert("Akun "+accountForm.role+" berhasil dibuat.");
  }catch(err){
   try{await signOut(accountAuth)}catch(_){}
   setAccountError(created?"Akun Authentication dibuat, tetapi profil akses gagal disimpan. Buat dokumen users/"+created.uid+" secara manual. Detail: "+err.message:(err.code==="auth/email-already-in-use"?"Email sudah terdaftar.":err.message));
  }finally{setAccountBusy(false)}
 }
 async function changeRole(a,nextRole){
  if(!isAdmin||a.uid===user.uid||a.role===nextRole)return;
  if(a.role==="admin"&&nextRole!=="admin"&&accounts.filter(x=>x.role==="admin"&&x.active!==false).length<=1){alert("Tidak bisa menurunkan admin terakhir.");return}
  if(!window.confirm("Ubah peran "+(a.name||showLogin(a.email))+" menjadi "+nextRole.toUpperCase()+"?"))return;
  try{await updateDoc(doc(db,"users",a.uid),{role:nextRole,updatedAt:serverTimestamp(),updatedBy:user.uid})}catch(e){alert("Gagal mengubah peran: "+e.message)}
 }
 async function toggleAccount(a){
  if(!isAdmin||a.uid===user.uid)return;
  if(a.role==="admin"&&a.active!==false&&accounts.filter(x=>x.role==="admin"&&x.active!==false).length<=1){alert("Tidak bisa menonaktifkan admin terakhir.");return}
  const next=a.active===false;
  if(!window.confirm((next?"Aktifkan kembali ":"Nonaktifkan ")+(a.name||showLogin(a.email))+"?"))return;
  try{await updateDoc(doc(db,"users",a.uid),{active:next,updatedAt:serverTimestamp(),updatedBy:user.uid})}catch(e){alert("Gagal mengubah status: "+e.message)}
 }
 const canAddSheet=isAdmin||control.allowAddSheet===true;
 const canDeleteSheet=isAdmin||control.allowDeleteSheet===true;
 const canAddStock=isAdmin||control.allowAddStock===true;
 const canEditStock=isAdmin||control.allowEditStock===true;
 const canDeleteStock=isAdmin||control.allowDeleteStock===true;
 async function saveControl(patch){if(!isAdmin)return false;setControlError("");try{await setDoc(doc(db,"appControl","main"),{...(controlExists?{}:defaultControl),...patch,updatedAt:serverTimestamp(),updatedBy:user.uid},{merge:true});setControlExists(true);return true}catch(e){setControlError("Gagal menyimpan pengaturan: "+e.message);return false}}
 async function initializeControl(){if(!isAdmin)return;try{const sheetNumbers=[...new Set([...defaultControl.sheetNumbers,...rows.map(sheetOf)])].sort((a,b)=>a-b);await setDoc(doc(db,"appControl","main"),{...defaultControl,sheetNumbers,updatedAt:serverTimestamp(),updatedBy:user.uid},{merge:true});setControlError("")}catch(e){setControlError("Gagal menyiapkan pengaturan: "+e.message)}}
 async function addSheet(){if(!canAddSheet)return;const nums=[...new Set([...(control.sheetNumbers||[1,2,3]),...rows.map(sheetOf)])],n=Math.max(0,...nums)+1;if(!await saveControl({sheetNumbers:[...nums,n]}))return;setSheet(n);setLotFilter("Semua LOT");setSearch("")}
 async function deleteSheet(){if(!canDeleteSheet)return;if((control.sheetNumbers||[1,2,3]).length<=1){alert("Minimal harus ada satu lembar.");return}if(!window.confirm("Hapus "+label(sheet)+" beserta seluruh data di dalamnya? Tindakan ini tidak bisa dibatalkan."))return;
  try{const currentNums=[...new Set([...(control.sheetNumbers||[1,2,3]),...rows.map(sheetOf)])];const nums=currentNums.filter(n=>n!==sheet);if(!await saveControl({sheetNumbers:nums}))return;const qSnap=await getDocs(query(collection(db,"stockItems")));const targets=qSnap.docs.filter(d=>d.id!=="_meta"&&Number(d.data().sheet||1)===sheet);for(let i=0;i<targets.length;i+=400){const b=writeBatch(db);targets.slice(i,i+400).forEach(d=>b.delete(d.ref));await b.commit()}setSheet(nums[0]||1);setSel([]);alert("Lembar dan data di dalamnya berhasil dihapus.")}catch(e){alert("Gagal menghapus lembar: "+e.message)}}
 async function renameSheet(){
  if(!isAdmin)return;
  const nm=window.prompt("Nama lembar (kosongkan untuk kembali ke nama awal):",names[sheet]||"Lembar "+sheet);
  if(nm===null)return;
  try{await commit(setDoc(doc(db,"stockItems","_meta"),{names:{[sheet]:nm.trim().slice(0,30)},updatedAt:serverTimestamp(),updatedBy:user?.uid||"anon"},{merge:true}))}catch(e){alert("Gagal mengubah nama: "+e.message)}
 }
 const sheets=[...new Set([...(control.sheetNumbers||[1,2,3]),...rows.map(sheetOf)])].sort((a,b)=>a-b);
 const hiddenSheets=Array.isArray(control.hiddenSheets)?control.hiddenSheets.map(Number):[];
 const sheetOff=n=>hiddenSheets.includes(n);
 const expAt=Number(control.expiresAt)||0,expired=expAt>0&&nowTs>=expAt;
 useEffect(()=>{if(!isAdmin)return;const q=query(collection(db,"adminMessages"),orderBy("createdAt","desc"),limit(100));return onSnapshot(q,sn=>setMsgs(sn.docs.map(d=>({id:d.id,...d.data()}))),()=>{})},[isAdmin]);
 const unreadMsgs=msgs.filter(m=>!m.read).length;
 function openMsg(){setMsgErr("");setMsgDone(false);setMsgOpen(true)}
 async function sendMsg(e){e.preventDefault();const text=msgText.trim(),name=msgName.trim();setMsgErr("");
  if(!text){setMsgErr("Tulis pesannya dulu.");return}
  if(text.length>300){setMsgErr("Pesan maksimal 300 karakter.");return}
  if(name.length>40){setMsgErr("Nama maksimal 40 karakter.");return}
  if(!user){setMsgErr("Belum terhubung. Coba lagi sebentar.");return}
  let last=0;try{last=Number(localStorage.getItem("sm-lastmsg"))||0}catch(e2){}
  if(Date.now()-last<30000){setMsgErr("Tunggu sebentar sebelum mengirim pesan lagi.");return}
  setMsgBusy(true);
  try{await addDoc(collection(db,"adminMessages"),{name,text,uid:user.uid,read:false,createdAt:serverTimestamp()});try{localStorage.setItem("sm-lastmsg",String(Date.now()))}catch(e3){}setMsgText("");setMsgDone(true)}
  catch(err){setMsgErr("Gagal mengirim pesan: "+err.message)}
  setMsgBusy(false)}
 async function markMsg(m){try{await updateDoc(doc(db,"adminMessages",m.id),{read:!m.read})}catch(e){setControlError("Gagal: "+e.message)}}
 async function deleteMsg(m){if(!window.confirm("Hapus pesan ini?"))return;try{await deleteDoc(doc(db,"adminMessages",m.id))}catch(e){setControlError("Gagal: "+e.message)}}
 const fmtDate=t=>new Date(t).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"});
 function fmtLeft(ms){const d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5),m=Math.floor(ms%36e5/6e4);return d>0?d+" hari "+h+" jam":h>0?h+" jam "+m+" menit":Math.max(1,m)+" menit"}
 function setExpiry(){const n=Math.min(999,Math.max(1,Math.floor(Number(expN===null?(control.expiryN||1):expN))||1)),u=expU===null?(control.expiryUnit||"bulan"):expU,d=new Date();if(u==="menit")d.setMinutes(d.getMinutes()+n);else if(u==="jam")d.setHours(d.getHours()+n);else if(u==="hari")d.setDate(d.getDate()+n);else if(u==="minggu")d.setDate(d.getDate()+7*n);else if(u==="bulan")d.setMonth(d.getMonth()+n);else d.setFullYear(d.getFullYear()+n);saveControl({expiresAt:Math.round(d.getTime()),expiryN:n,expiryUnit:u}).then(ok=>{if(ok){setExpN(null);setExpU(null)}})}
 function clearExpiry(){saveControl({expiresAt:null})}
 const visibleSheets=isAdmin?sheets:sheets.filter(n=>!sheetOff(n));
 useEffect(()=>{if(!controlReady)return;if(visibleSheets.length&&!visibleSheets.includes(sheet)){setSheet(visibleSheets[0]);setLotFilter("Semua LOT");setSearch("")}},[visibleSheets.join(","),sheet,controlReady]);
 useEffect(()=>{if(picked&&controlReady&&visibleSheets.includes(sheet)){try{localStorage.setItem("sm-sheet",String(sheet))}catch(e){}}},[sheet,picked,controlReady]);
 function toggleSheetActive(n){const off=sheetOff(n);if(!off&&sheets.filter(x=>!sheetOff(x)).length<=1){setControlError("Minimal satu lembar harus tetap aktif.");return}saveControl({hiddenSheets:off?hiddenSheets.filter(x=>x!==n):[...hiddenSheets,n]})}
 const sheetRows=useMemo(()=>(isAdmin||!sheetOff(sheet))?rows.filter(r=>sheetOf(r)===sheet):[],[rows,sheet,isAdmin,control.hiddenSheets]);
 const lots=useMemo(()=>["Semua LOT",...new Set(sheetRows.map(r=>r.lot).filter(Boolean).sort())],[sheetRows]);
 const filtered=useMemo(()=>sheetRows.filter(r=>(String(r.so).toLowerCase().includes(search.toLowerCase())||String(r.ket||"").toLowerCase().includes(search.toLowerCase())||String(r.style||"").toLowerCase().includes(search.toLowerCase()))&&(lotFilter==="Semua LOT"||r.lot===lotFilter)).map((r,i)=>[r,i]).sort((a,b)=>{const todo=r=>{const l=String(r.lot||"").trim();return /\bbaru\b/i.test(l)||l===""||l==="0"||(Number(String(r.qty).replace(/[^0-9.-]/g,""))||0)===0?0:1},za=todo(a[0]),zb=todo(b[0]);return za-zb||(sortMode==="lot"?lotCmp(a[0].lot,b[0].lot):0)||a[1]-b[1]}).map(x=>x[0]),[sheetRows,search,lotFilter,sortMode]);
 const grpKey=r=>{const l=String(r.lot||"").trim().toUpperCase();return l===""||l==="0"?"TANPA LOT":/\bBARU\b/.test(l)?"BARU":l};
 const isOpen=(k)=>openMap[k]!==undefined?openMap[k]:(search.trim()!==""||k==="BARU"||k==="TANPA LOT");
 function toggleGrp(k){setOpenMap(v=>({...v,[k]:!isOpen(k)}))}
 const renderRow=r=><tr key={r.id} className={sel.includes(r.id)?"picked":""}><td className="chk">{<input type="checkbox" checked={sel.includes(r.id)} onChange={()=>toggle(r.id)}/>}</td><td className="so">{r.so}</td><td className="qty">{Number(r.qty).toLocaleString("id-ID")}</td><td className="lotc"><span className="lot">{r.lot}</span></td><td className="sty">{r.style||""}</td><td className="ket">{r.ket||""}</td><td className="act"><div className="actions">{canEditStock&&<button title="Edit" onClick={()=>openEdit(r)}><Edit3 size={16}/></button>}{canDeleteStock&&<button title="Hapus" className="danger" onClick={()=>removeRow(r)}><Trash2 size={16}/></button>}</div></td></tr>;
 const shown=useMemo(()=>{if(!grouped)return filtered;const g=new Map();filtered.forEach(r=>{const k=grpKey(r);if(!g.has(k))g.set(k,[]);g.get(k).push(r)});const rank=k=>k==="BARU"?0:k==="TANPA LOT"?1:2;const keys=[...g.keys()].sort((x,y)=>rank(x)-rank(y)||lotCmp(x,y));const out=[];keys.forEach(k=>{const list=g.get(k),open=isOpen(k);out.push({g:true,key:k,n:list.length,q:list.reduce((t,r)=>t+(Number(r.qty)||0),0),open});if(open)out.push(...list)});return out},[filtered,grouped,openMap,search]);
 const selRows=filtered.filter(r=>sel.includes(r.id));
 const allSel=filtered.length>0&&selRows.length===filtered.length;
 const toggle=id=>setSel(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
 const totalQty=filtered.reduce((a,r)=>a+(Number(r.qty)||0),0);
 function openNew(){if(!canAddStock){alert("Admin sedang menonaktifkan izin tambah data.");return}setEditing(null);setForm({so:"",qty:"",lot:"",style:"",ket:""});setError("");setModal(true)}
 function openEdit(r){if(!canEditStock){alert("Izin edit data sedang OFF.");return}setEditing(r);setForm({so:r.so||"",qty:String(r.qty??""),lot:r.lot||"",style:r.style||"",ket:r.ket||""});setError("");setModal(true)}
const sameSo=(a,b)=>String(a).trim().toLowerCase()===String(b).trim().toLowerCase();
 const findDup=(so,exceptId)=>rows.find(r=>sameSo(r.so,so)&&r.id!==exceptId);
 const dupText=(so,d)=>"SO "+so+" sudah ada di "+label(sheetOf(d))+" (LOT: "+(d.lot||"-")+", STYLE: "+(d.style||"-")+", QTY: "+(Number(d.qty)||0).toLocaleString("id-ID")+").";
 const soKey=so=>"so_"+String(so).trim().toLowerCase().replace(/[^a-z0-9]/g,"_");
 const idFor=so=>{const k=soKey(so),x=rows.find(r=>r.id===k);return !x||sameSo(x.so,so)?k:doc(collection(db,"stockItems")).id};
 async function createItem(data){
  const ref=doc(db,"stockItems",idFor(data.so));
  if(!navigator.onLine){commit(setDoc(ref,data));return ref.id}
  return runTransaction(db,async tx=>{const sn=await tx.get(ref);if(sn.exists()){if(sameSo(sn.data().so,data.so))return null;const r2=doc(collection(db,"stockItems"));tx.set(r2,data);return r2.id}tx.set(ref,data);return ref.id})
 }
 async function save(e){
  e.preventDefault();setError("");
  const so=form.so.trim(),lot=form.lot.trim();
  if(!so||form.qty===""){setError("SO dan QTY wajib diisi. LOT boleh kosong.");return}
  const qty=Number(form.qty);if(!Number.isFinite(qty)||qty<0){setError("QTY harus berupa angka 0 atau lebih.");return}
  if(qty>LIM.qty){setError("QTY terlalu besar (maksimal "+LIM.qty.toLocaleString("id-ID")+").");return}
  if(so.length>LIM.so||lot.length>LIM.lot||form.style.trim().length>LIM.style||form.ket.trim().length>LIM.ket){setError("Isian terlalu panjang. Maksimal SO "+LIM.so+", LOT "+LIM.lot+", STYLE "+LIM.style+", KET "+LIM.ket+" karakter.");return}
  try{
   const duplicate=findDup(so,editing?.id);
   if(duplicate){setError(dupText(so,duplicate)+" Gunakan SO yang berbeda atau edit data tersebut.");alert(dupText(so,duplicate)+"\nData gagal disimpan.");return}
   const payload={so,qty,lot,style:form.style.trim(),ket:form.ket.trim(),updatedAt:serverTimestamp(),updatedBy:user?.uid||"anon"};
   if(editing&&!canEditStock){setError("Izin edit data sedang OFF.");return}
   if(!editing&&!canAddStock){setError("Izin tambah data sedang OFF.");return}
   if(editing) await commit(updateDoc(doc(db,"stockItems",editing.id),payload));
   else{const nid=await createItem({...payload,sheet,createdAt:serverTimestamp()});if(!nid){setError("SO "+so+" baru saja disimpan oleh pengguna lain. Data tidak disimpan ganda.");alert("SO "+so+" sudah ada.\nData gagal disimpan.");return}}
   setModal(false);
  }catch(e){setError("Gagal menyimpan: "+e.message)}
 }
 const finishRef=useRef(null),failRef=useRef("");
 async function finishScan(so,style){
  failRef.current="";
  if(!so){setForm(f=>({...f,style:style||f.style}));setError(style?"STYLE terbaca ("+style+"), tapi baris LOT tidak ikut terfoto. Geser HP sampai baris LOT (di atas Fty PO) dan Style sama-sama masuk kotak kuning, lalu ulangi.":"Nomor SO di label tidak terbaca. Foto ulang lebih dekat dan terang, atau isi manual.");return false}
  const so2=so.trim();
  const duplicate=findDup(so2);
  if(duplicate){failRef.current=dupText(so2,duplicate);setForm({so:so2,qty:"0",lot:"",style:style||"",ket:""});setError(dupText(so2,duplicate)+" Data tidak disimpan ganda.");return false}
  if(!canAddStock){setError("Izin tambah data sedang OFF.");return false}
  if(!style){setForm({so:so2,qty:"0",lot:"",style:"",ket:""});setError("STYLE di label tidak terbaca, jadi belum disimpan. SO dan QTY 0 sudah terisi: ketik STYLE lalu tekan Simpan, atau scan ulang lebih dekat dan terang.");return false}
  const nid=await createItem({so:so2,qty:0,lot:"",style:style||"",ket:"",sheet,updatedAt:serverTimestamp(),updatedBy:user?.uid||"anon",createdAt:serverTimestamp()});
  if(!nid){failRef.current="SO "+so2+" baru saja disimpan pengguna lain.";setForm({so:so2,qty:"0",lot:"",style:style||"",ket:""});setError("SO "+so2+" baru saja disimpan oleh pengguna lain. Data tidak disimpan ganda.");return false}
  setModal(false);clearTimeout(scanTimer.current);setScanInfo({id:nid,so:so2,style:style||""});scanTimer.current=setTimeout(()=>setScanInfo(null),15000);
  return true
 }
 finishRef.current=finishScan;
 function startShot(){setError("");if(!navigator.onLine){setError("Scan label butuh internet. Isi manual atau coba lagi saat online.");return}if(!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)){setError("Kamera tidak didukung di browser ini.");return}shotRef.current=true;setShotUi(true);setLiveMsg("Membuka kamera...");setLiveOpen(true)}
 function startLive(){shotRef.current=false;setShotUi(false);setError("");if(!navigator.onLine){setError("Scan langsung butuh internet. Gunakan tambah manual atau coba lagi saat online.");return}if(!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)){setError("Kamera langsung tidak didukung di browser ini. Pakai Scan label (foto).");return}setLiveMsg("Membuka kamera...");setLiveOpen(true)}
 useEffect(()=>{
  if(!liveOpen)return;
  setTorchOk(false);setTorchOn(false);setLiveSaved(0);setShotReady(false);setShotBusy(false);liveTrack.current=null;
  let stop=false,stream=null;
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const wp=getOcr();wp.catch(()=>{});
  (async()=>{
   try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:shotRef.current?2560:1920},height:{ideal:shotRef.current?1440:1080}},audio:false});
    if(stop){stream.getTracks().forEach(t=>t.stop());return}
    const v=liveVideo.current;if(!v)return;v.srcObject=stream;await v.play().catch(()=>{});
    try{const tr=stream.getVideoTracks()[0];liveTrack.current=tr;setTorchOk(!!(tr&&tr.getCapabilities&&tr.getCapabilities().torch))}catch(e){}
    setLiveMsg("Menyiapkan pembaca teks...");
    const worker=await wp;
    if(stop)return;
    await worker.setParameters({tessedit_pageseg_mode:"6",tessedit_char_whitelist:"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-:. "});
    if(shotRef.current){setLiveMsg("Posisikan baris LOT dan Style di kotak kuning, lalu tekan Ambil foto");setShotReady(true);return}
    setLiveMsg("Masukkan baris LOT dan Style ke dalam kotak kuning");
    let last=null,soCount=0,soKey="",frameN=0,t0=Date.now(),savedN=0,ignoreSo="";
    while(!stop){
     if(v.readyState<2||!v.videoWidth){await sleep(200);continue}
     const canvas=liveBox.current?prepCrop(v,liveBox.current):prepCanvas(v,v.videoWidth,v.videoHeight);
     await worker.setParameters({tessedit_pageseg_mode:(frameN++%2)?"11":"6"});
     const r=parseLabel((await worker.recognize(canvas)).data.text);
     if(stop)break;
     if(r.so&&r.so===ignoreSo){setLiveMsg("Sudah diproses: "+ignoreSo+". Arahkan ke label berikutnya");last=null;soKey="";soCount=0;await sleep(150);continue}
     if(r.so){
      if(soKey===r.so)soCount++;else{soKey=r.so;soCount=1}
      setLiveMsg("Terbaca: "+r.so+" \u2022 "+(r.style||"STYLE belum terbaca")+" ... tahan");
      const confirmed=(r.soStrict&&r.styleOk)||(last&&last.so===r.so&&r.styleOk&&last.styleOk&&last.style===r.style);
      const giveUp=soCount>=6&&Date.now()-t0>15000;
      if(confirmed||giveUp){
       const style=confirmed?r.style:"";let ok=false;
       try{ok=await finishRef.current(r.so,style)}catch(err){setError("Scan gagal: "+err.message)}
       if(stop)break;
       if(ok){savedN++;setLiveSaved(savedN);beep(true);ignoreSo=r.so;last=null;soKey="";soCount=0;t0=Date.now();setLiveMsg("Tersimpan: "+r.so+" \u2713 Arahkan ke label berikutnya");await sleep(900);continue}
       if(savedN===0){stop=true;setLiveOpen(false);break}
       beep(false);ignoreSo=r.so;last=null;soKey="";soCount=0;t0=Date.now();setLiveMsg((failRef.current||"Tidak disimpan: "+r.so+" (STYLE tidak terbaca).")+" Lanjut label lain");await sleep(1400);continue
      }
      last=r
     }else{last=null;soKey="";soCount=0;ignoreSo="";setLiveMsg(r.styleOk?"Style "+r.style+" terbaca, tapi baris LOT belum terlihat. Geser HP agar LOT ikut masuk kotak":"Masukkan baris LOT dan Style ke dalam kotak kuning")}
     await sleep(40)
    }
   }catch(err){
    if(!stop){setError(err&&err.name==="NotAllowedError"?"Izin kamera ditolak. Aktifkan izin kamera untuk aplikasi ini.":"Kamera/scan gagal: "+(err&&err.message||err));setLiveOpen(false)}
   }
  })();
  return()=>{stop=true;if(stream)stream.getTracks().forEach(t=>t.stop());releaseOcr()}
 },[liveOpen]);
async function takeShot(){
  const v=liveVideo.current;if(!v||!v.videoWidth||!liveBox.current||shotBusy)return;
  setShotBusy(true);setLiveMsg("Membaca label...");setScanBusy(true);setScanPct(0);
  let canvas;try{canvas=prepCrop(v,liveBox.current,1800)}catch(err){setShotBusy(false);setScanBusy(false);setError("Scan gagal: "+err.message);setLiveOpen(false);return}
  setLiveOpen(false);
  try{
   const wk=getOcr(),all=[];wk.catch(()=>{});const worker=await wk;
   ocrProg=m=>{if(m.status==="recognizing text")setScanPct(p=>Math.max(p,Math.round(m.progress*50)))};
   await worker.setParameters({tessedit_pageseg_mode:"6",tessedit_char_whitelist:"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-:. "});all.push(parseLabel((await worker.recognize(canvas)).data.text));
   setScanPct(55);
   if(!(all[0].soStrict&&all[0].styleOk)){
    await worker.setParameters({tessedit_pageseg_mode:"11"});all.push(parseLabel((await worker.recognize(canvas)).data.text));
    if(!all.some(a=>a.styleOk)){await worker.setParameters({tessedit_pageseg_mode:"6"});all.push(parseLabel((await worker.recognize(binarize(canvas))).data.text))}
   }
   const so=all.map(a=>a.so).find(Boolean)||"",good=all.find(a=>a.styleOk),style=good?good.style:(all.map(a=>a.style).find(Boolean)||"");
   const ok=await finishScan(so,style);beep(!!ok)
  }catch(err){setError("Scan gagal: "+err.message)}
  finally{ocrProg=null;releaseOcr();setShotBusy(false);setScanBusy(false)}
 }
 async function onScanFile(e){
  const file=e.target.files&&e.target.files[0];e.target.value="";if(!file)return;
  setError("");setScanBusy(true);setScanPct(0);
  try{
   if(!navigator.onLine)throw new Error("Scan label butuh internet. Isi manual atau coba lagi saat online.");
   const wp=getOcr();wp.catch(()=>{});
   const canvas=await prepLabel(file);
   const worker=await wp;
   ocrProg=m=>{if(m.status==="recognizing text")setScanPct(p=>Math.max(p,Math.round(m.progress*50)))};
   const all=[];
   try{
    await worker.setParameters({tessedit_pageseg_mode:"6",tessedit_char_whitelist:""});all.push(parseLabel((await worker.recognize(canvas)).data.text));
    setScanPct(55);
    if(!(all[0].soStrict&&all[0].styleOk)){
     await worker.setParameters({tessedit_pageseg_mode:"11"});all.push(parseLabel((await worker.recognize(canvas)).data.text));
     if(!all.some(a=>a.styleOk)){
      setScanPct(80);
      await worker.setParameters({tessedit_pageseg_mode:"6"});all.push(parseLabel((await worker.recognize(binarize(canvas))).data.text));
     }
    }
   }finally{ocrProg=null;releaseOcr()}
   const so=all.map(a=>a.so).find(Boolean)||"",good=all.find(a=>a.styleOk),style=good?good.style:(all.map(a=>a.style).find(Boolean)||"");
   if(await finishScan(so,style))beep(true);
  }catch(err){setError("Scan gagal: "+err.message)}
  finally{setScanBusy(false)}
 }
 async function deleteRows(list){
  if(!canDeleteStock){alert("Izin hapus data sedang OFF. Hanya Admin yang bisa menghapus.");return}
  if(!list.length)return;
  const msg=list.length===1?"Hapus data SO "+list[0].so+" (QTY "+list[0].qty+", LOT "+list[0].lot+")?\nBerlaku untuk semua pengguna.":"Hapus "+list.length+" data terpilih?\nBerlaku untuk semua pengguna.";
  if(list.length>=5){const t=window.prompt(msg+"\n\nKetik HAPUS (huruf besar) untuk melanjutkan:");if(String(t||"").trim()!=="HAPUS")return}else if(!window.confirm(msg))return;
  try{
   for(let i=0;i<list.length;i+=400){const b=writeBatch(db);list.slice(i,i+400).forEach(r=>b.delete(doc(db,"stockItems",r.id)));await commit(b.commit())}
   setSel(v=>v.filter(x=>!list.some(r=>r.id===x)));clearTimeout(timer.current);setUndo(list);timer.current=setTimeout(()=>setUndo(null),10000);
  }catch(e){alert("Gagal menghapus: "+e.message)}
 }
 async function undoDelete(){
  if(!canAddStock){alert("Izin tambah data sedang OFF; data tidak dapat dipulihkan oleh pengguna umum.");return}
  const list0=undo;if(!list0)return;
  const list=list0.filter(r=>!rows.some(x=>x.id!==r.id&&sameSo(x.so,r.so)));
  if(list.length<list0.length)alert((list0.length-list.length)+" data tidak dipulihkan karena nomor SO-nya sudah dipakai data lain.");
  clearTimeout(timer.current);setUndo(null);if(!list.length)return;
  try{
   for(let i=0;i<list.length;i+=400){const b=writeBatch(db);list.slice(i,i+400).forEach(({id,...data})=>b.set(doc(db,"stockItems",id),data));await commit(b.commit())}
  }catch(e){alert("Gagal mengurungkan: "+e.message)}
 }
 const removeRow=r=>deleteRows([r]);
 const parsed=useMemo(()=>imp?parseImport(imp.text,rows.map(r=>String(r.so).trim().toLowerCase())):{ok:[],skip:0},[imp,rows]);
 async function readFile(e){const f=e.target.files[0];if(!f)return;try{const t=/\.xlsx$/i.test(f.name)?await readXlsx(await f.arrayBuffer()):(await f.text()).replace(/^\ufeff/,"");setImp({text:t})}catch(x){alert("File tidak bisa dibaca ("+x.message+"). Coba salin-tempel atau simpan sebagai CSV.")}e.target.value=""}
 async function doImport(){
  const list=parsed.ok;if(!canAddStock){alert("Izin tambah data sedang OFF.");return}if(!list.length)return;setImp(v=>({...v,busy:true}));
  try{
   const usedIds=new Set();
   for(let i=0;i<list.length;i+=400){const b=writeBatch(db);list.slice(i,i+400).forEach(x=>{let nid=idFor(x.so);if(usedIds.has(nid))nid=doc(collection(db,"stockItems")).id;usedIds.add(nid);b.set(doc(db,"stockItems",nid),{...x,sheet,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),updatedBy:user?.uid||"anon"})});await commit(b.commit())}
   setImp(null);
  }catch(e){alert("Gagal impor: "+e.message);setImp(v=>v&&{...v,busy:false})}
 }
 const [dlMenu,setDlMenu]=useState(null);
 function openDlMenu(e){e.stopPropagation();const r=e.currentTarget.getBoundingClientRect();setDlMenu(v=>v?null:{x:Math.max(8,Math.min(r.left-120,window.innerWidth-260)),y:r.bottom+6})}
 function saveBlob(blob,name){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
 function exportXlsx(all){
  try{
   const tgl=new Date().toISOString().slice(0,10);
   if(all){const list=visibleSheets.map(n=>({name:label(n),rows:orderRows(rows.filter(r=>sheetOf(r)===n),sortMode)}));saveBlob(buildXlsx(list),"stock-master-semua-lembar-"+tgl+".xlsx")}
   else saveBlob(buildXlsx([{name:label(sheet),rows:filtered}]),"stock-master-"+label(sheet).replace(/[^\w\-]+/g,"-")+".xlsx");
  }catch(e){alert("Gagal membuat file Excel: "+e.message)}
 }
 function exportCSV(){
  const data=[["SO","QTY","LOT","STYLE","KET"],...filtered.map(r=>[r.so,r.qty,r.lot,r.style||"",r.ket||""])];
  const csv=data.map(row=>row.map(v=>`"${String(v??"").replaceAll('"','""')}"`).join(",")).join("\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));a.download="stock-master-"+label(sheet).replace(/[^\w\-]+/g,"-")+".csv";a.click();URL.revokeObjectURL(a.href);
 }
 const msgModalJsx=msgOpen&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setMsgOpen(false)}}><form className="modal" onSubmit={sendMsg}><div className="modalhead"><h2>Pesan ke Admin</h2><button type="button" className="close" onClick={()=>setMsgOpen(false)}><X/></button></div>{msgDone?<><p className="login-desc">Pesan terkirim. Admin akan membacanya di aplikasi.</p><div className="modalbuttons"><button type="button" className="primary" onClick={()=>setMsgOpen(false)}>Tutup</button></div></>:<><label>Nama (boleh dikosongkan)<input value={msgName} maxLength={40} onChange={e=>setMsgName(e.target.value)} placeholder="Nama kamu"/></label><label>Pesan<textarea value={msgText} maxLength={300} onChange={e=>setMsgText(e.target.value)} placeholder="Tulis pesan untuk Admin"/></label><small className="msg-count">{msgText.length}/300</small>{msgErr&&<div className="error">{msgErr}</div>}<div className="modalbuttons"><button type="button" className="secondary" onClick={()=>setMsgOpen(false)}>Batal</button><button className="primary" disabled={msgBusy}>{msgBusy?"Mengirim...":"Kirim"}</button></div></>}</form></div>;
 if(authLoading||!controlReady)return <main className="login-shell"><section className="login-card"><div className="login-logo"><Boxes size={30}/></div><h1>FINISH GOOD</h1><p>Membuka aplikasi...</p></section></main>;
 if((!control.active||expired)&&!isAdmin)return <main className="login-shell"><section className="login-card"><div className={"login-logo"+(expired?" warn":"")}>{expired?<Hourglass size={30}/>:<Boxes size={30}/>}</div>{!expired&&<div className="login-kicker">PEMELIHARAAN</div>}<h1>{expired?"MASA BERLAKU HABIS":"APLIKASI SEMENTARA OFF"}</h1>{expired&&<p className="login-date">Berakhir pada {new Date(expAt).toLocaleDateString("id-ID",{dateStyle:"long"})}</p>}<p className="login-desc">{expired?"Masa berlaku aplikasi sudah berakhir. Hubungi Admin untuk memperpanjang.":"Aplikasi sedang dinonaktifkan oleh Admin. Silakan coba lagi nanti."}</p><button type="button" className="primary login-submit" onClick={openMsg}>Kirim pesan ke Admin</button><button className="secondary login-submit" onClick={()=>window.location.reload()}>Coba lagi</button><button type="button" className="link-btn" onClick={()=>setAdminLoginOpen(true)}>Login Admin</button></section>{msgModalJsx}{adminLoginOpen&&<div className="overlay"><form className="modal" onSubmit={login}><div className="modalhead"><h2>Login Admin</h2><button type="button" className="close" onClick={()=>setAdminLoginOpen(false)}><X/></button></div><label>Nama login atau email<input type="text" autoCapitalize="none" autoCorrect="off" autoComplete="username" required value={loginEmail} onChange={e=>setLoginEmail(e.target.value)}/></label><label>Password Admin<input type="password" required value={loginPassword} onChange={e=>setLoginPassword(e.target.value)}/></label>{authError&&<div className="error">{authError}</div>}<div className="modalbuttons"><button type="button" className="secondary" onClick={()=>setAdminLoginOpen(false)}>Batal</button><button className="primary" disabled={loginBusy}>Masuk Admin</button></div></form></div>}</main>;
 return <main className="app">
  <header><div className="brand"><div className="logo"><Boxes size={25}/></div><div><b>FINISH GOOD</b><small>Stok gudang bersama</small></div></div><div className="user-tools">{isAdmin?<><span className="role-pill admin">ADMIN</span><button className="manage-users-btn" onClick={()=>{setControlError("");setControlModal(true)}}><ShieldCheck size={16}/> Kontrol aplikasi{unreadMsgs>0&&<span className="badge">{unreadMsgs}</span>}</button><button className="manage-users-btn" onClick={openAccounts}><Users size={16}/> Kelola akun</button><button className="logout-btn" onClick={logout}>Keluar Admin</button></>:<><span className="role-pill">AKSES PUBLIK</span><button className="manage-users-btn" onClick={()=>{setAuthError("");setAdminLoginOpen(true)}}><ShieldCheck size={16}/> Admin</button></>}<span className={"live"+(online?"":" off")}>{online?<Wifi size={16}/>:<WifiOff size={16}/>}<span>{online?status:"Offline • Tidak tersinkron"}</span></span></div></header>
    {((picked&&visibleSheets.length>0)||visibleSheets.length===1)?<>
    <section className="stats"><div className="stat"><span>Total data</span><strong>{filtered.length}</strong><small>baris ditampilkan</small></div><div className="stat"><span>Total QTY</span><strong>{totalQty.toLocaleString("id-ID")}</strong><small>jumlah stok terfilter</small></div><div className="stat"><span>Status</span><strong className={online?"online":"offline"}>{online?"Live":"Offline"}</strong><small>{!online?"Tanpa sinyal":user?"Terhubung":"Menunggu akun"}</small></div></section>
  <section className="panel">
   <div className="tabs">{visibleSheets.map(n=><button key={n} className={"tab"+(n===sheet?" active":"")+(sheetOff(n)?" off":"")} title={sheetOff(n)?"Lembar nonaktif (hanya terlihat oleh Admin)":""} onClick={()=>{setSheet(n);setLotFilter("Semua LOT");setSearch("")}}>{label(n)}{sheetOff(n)?" • off":""}</button>)}{canAddSheet&&<button className="tab add" title="Tambah lembar" onClick={addSheet}><Plus size={16}/></button>}</div>
   <div className="toolbar"><div><h2>Daftar barang • {label(sheet)} {isAdmin&&<button className="rename" title="Ubah nama lembar" onClick={renameSheet}><Edit3 size={15}/></button>} {canDeleteSheet&&<button className="rename" title="Hapus lembar" onClick={deleteSheet}><Trash2 size={15}/></button>}</h2><p>Data SO, jumlah, lot, dan keterangan</p></div></div>
   <div className="filters">{canAddStock&&<button className="primary" onClick={openNew}><Plus size={18}/> Tambah</button>}<label className="search"><Search size={18}/><input placeholder="Cari SO" value={search} onChange={e=>setSearch(e.target.value)}/>{search&&<button type="button" className="vbtn" aria-label="Hapus pencarian" onClick={()=>setSearch("")}><X size={16}/></button>}<button type="button" className={"vbtn"+(listening?" on":"")} title="Cari dengan suara" aria-label="Cari dengan suara" onClick={startVoice}>{listening?<MicOff size={18}/>:<Mic size={18}/>}</button></label>{canAddStock&&<button className="secondary" title="Impor dari Excel" aria-label="Impor dari Excel" onClick={()=>setImp({text:""})}><Upload size={17}/><span className="lbl">Impor</span></button>}<button className="secondary" title="Unduh Excel/CSV" aria-label="Unduh Excel/CSV" onClick={openDlMenu}><Download size={17}/><span className="lbl">Excel/CSV</span></button></div>
   {canDeleteStock&&selRows.length>0&&<div className="bulk"><span>{selRows.length} data dipilih{sel.length>selRows.length?" (+"+(sel.length-selRows.length)+" di lembar/filter lain)":""}</span><div><button className="secondary" onClick={()=>setSel([])}>Batal pilih</button><button className="dangerbtn" onClick={()=>deleteRows(selRows)}><Trash2 size={16}/> Hapus terpilih</button></div></div>}
   <div className="zooms"><div className="zoom"><span>Tabel</span><button type="button" aria-label="Perkecil tabel" onClick={()=>zoom(-.1)}><Minus size={15}/></button><b title="Ketuk untuk kembali 100%" onClick={()=>zoom(1-z)}>{Math.round(z*100)}%</b><button type="button" aria-label="Perbesar tabel" onClick={()=>zoom(.1)}><Plus size={15}/></button></div>
   <div className="zoom"><span>Huruf</span><button type="button" aria-label="Perkecil huruf" onClick={()=>fsize(-.1)}><span style={{fontSize:12,fontWeight:700}}>A</span></button><b title="Ketuk untuk kembali 100%" onClick={()=>fsize(1-fs)}>{Math.round(fs*100)}%</b><button type="button" aria-label="Perbesar huruf" onClick={()=>fsize(.1)}><span style={{fontSize:19,fontWeight:700}}>A</span></button></div></div>
   {dlMenu&&<><div className="sortback" onClick={()=>setDlMenu(null)}/><div className="sortmenu dl" style={{left:dlMenu.x,top:dlMenu.y}}><button type="button" onClick={()=>{setDlMenu(null);exportXlsx(false)}}><i>📄</i><span>Excel (.xlsx)<small>Lembar ini, sesuai tampilan</small></span></button><button type="button" onClick={()=>{setDlMenu(null);exportXlsx(true)}}><i>📚</i><span>Excel semua lembar<small>Satu file, satu tab per lembar</small></span></button><button type="button" onClick={()=>{setDlMenu(null);exportCSV()}}><i>🧾</i><span>CSV<small>Lembar ini, sesuai tampilan</small></span></button></div></>}
   {sortMenu&&<><div className="sortback" onClick={()=>setSortMenu(null)}/><div className="sortmenu" style={{left:sortMenu.x,top:sortMenu.y}}><button type="button" className={sortMode==="lot"?"on":""} onClick={()=>{pickSort("lot");setSortMenu(null)}}><i>{sortMode==="lot"?"●":"○"}</i>LOT (A→Z)</button><button type="button" className={sortMode==="terbaru"?"on":""} onClick={()=>{pickSort("terbaru");setSortMenu(null)}}><i>{sortMode==="terbaru"?"●":"○"}</i>Terbaru</button><button type="button" className={grouped?"on":""} onClick={()=>{toggleGroupMode();setSortMenu(null)}}><i>{grouped?"☑":"☐"}</i>Per LOT (ringkas)</button></div></>}
   <div className="tablewrap" style={{"--z":z,"--f":fs}}><table style={{width:totalW,minWidth:"100%"}}><colgroup>{COLS.map(c=><col key={c} style={{width:Math.round(cw[c]*z)}}/>)}</colgroup><thead><tr>{COLS.map(c=>c==="chk"?<th key={c} className="chk">{<input type="checkbox" title="Pilih semua" checked={allSel} onChange={()=>setSel(allSel?[]:filtered.map(r=>r.id))}/>}</th>:<th key={c}>{HEAD[c]}{c==="lot"&&<button type="button" className="sortarrow" title="Urutkan LOT" aria-label="Urutkan LOT" onClick={openSortMenu}>▾</button>}<span className="rz" title="Geser untuk ubah lebar (ketuk 2x untuk reset)" onPointerDown={e=>startRz(e,c)} onDoubleClick={()=>resetRz(c)}/></th>)}</tr></thead><tbody>
    {shown.map(it=>it.g?<tr key={"g"+it.key} className="grp" onClick={()=>toggleGrp(it.key)}><td colSpan="7"><span className="car">{it.open?"▾":"▸"}</span><b>{it.key}</b><small>{it.n} data • QTY {it.q.toLocaleString("id-ID")}</small></td></tr>:renderRow(it))}
    {!filtered.length&&<tr><td colSpan="7" className="empty"><Package size={28}/><b>Belum ada data</b><span>Tambahkan data pertama atau ubah pencarian.</span></td></tr>}
   </tbody></table></div>
   <div className="foot"><span><RefreshCw size={14}/> Sinkronisasi otomatis aktif</span><span>{filtered.length} dari {sheetRows.length} data</span></div>
  </section>
   </>:<section className="panel picker"><h2>Pilih lembar</h2>{visibleSheets.length===0&&<div className="empty"><b>Belum ada lembar aktif</b><span>Hubungi Admin.</span></div>}<div className="pick-grid">{visibleSheets.map(n=>{return <button type="button" key={n} className={"pick-card"+(sheetOff(n)?" off":"")} onClick={()=>{setSheet(n);setLotFilter("Semua LOT");setSearch("");setPicked(true)}}><b>{label(n)}{sheetOff(n)?" • off":""}</b><span className="go">›</span></button>})}</div></section>}
  {liveOpen&&<div className="live-ov" ref={liveBox}><video ref={liveVideo} playsInline muted autoPlay/><div className="live-frame"/><div className="live-bar"><b>{shotUi?"Scan label":"Scan langsung"}{!shotUi&&liveSaved>0?" \u2022 "+liveSaved+" tersimpan":""}</b><span>{liveMsg}</span><div className="live-btns">{shotUi&&<button type="button" disabled={!shotReady||shotBusy} onClick={takeShot}>{shotBusy?"Membaca...":"Ambil foto"}</button>}{torchOk&&<button type="button" onClick={()=>{const on=!torchOn;setTorchOn(on);try{liveTrack.current.applyConstraints({advanced:[{torch:on}]}).catch(()=>{})}catch(e){}}}>{torchOn?"Senter mati":"Senter"}</button>}<button type="button" onClick={()=>setLiveOpen(false)}>{liveSaved>0?"Selesai":"Tutup"}</button></div></div></div>}
  {msgModalJsx}
  <footer>FINISH GOOD <span>•</span> {isAdmin?"Admin: kontrol aplikasi dan seluruh data":"Akses publik sesuai izin Admin"}{!isAdmin&&<> <span>•</span> <button type="button" className="foot-link" onClick={openMsg}>Pesan ke Admin</button></>}</footer>
  {scanInfo&&<div className="toast"><span>Tersimpan: SO {scanInfo.so} • {scanInfo.style||"tanpa style"} • QTY 0</span><button onClick={()=>{const r=scanInfo;setScanInfo(null);openEdit({id:r.id,so:r.so,qty:0,lot:"",style:r.style,ket:""})}}>Edit QTY</button></div>}
  {undo&&<div className="toast"><span>{undo.length} data dihapus</span><button onClick={undoDelete}>Urungkan</button></div>}
  {adminLoginOpen&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setAdminLoginOpen(false)}}><form className="modal" onSubmit={login}><div className="modalhead"><div><span className="eyebrow">AKSES KHUSUS</span><h2>Login Admin</h2></div><button type="button" className="close" onClick={()=>setAdminLoginOpen(false)}><X/></button></div><p className="hint">Pengguna umum tetap bisa langsung memakai aplikasi. Email dan password hanya diperlukan untuk membuka kontrol Admin.</p><label>Nama login atau email<input type="text" autoCapitalize="none" autoCorrect="off" autoComplete="username" required value={loginEmail} onChange={e=>setLoginEmail(e.target.value)} placeholder="email admin"/></label><label>Password Admin<input type="password" required value={loginPassword} onChange={e=>setLoginPassword(e.target.value)} placeholder="Password Admin"/></label>{authError&&<div className="error">{authError}</div>}<div className="modalbuttons"><button type="button" className="secondary" onClick={()=>setAdminLoginOpen(false)}>Batal</button><button className="primary" disabled={loginBusy}>{loginBusy?"Memeriksa...":"Masuk Admin"}</button></div></form></div>}
  {controlModal&&<div className="overlay control-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setControlModal(false)}}><section className="modal account-modal control-modal"><div className="modalhead"><div><span className="eyebrow">ADMINISTRATOR</span><h2>Kontrol Aplikasi</h2></div><button type="button" className="close" onClick={()=>setControlModal(false)}><X/></button></div><p className="hint">Atur izin pengguna umum. ON berarti semua orang boleh melakukan tindakan tersebut; OFF berarti hanya Admin.</p>
   {!controlReady&&<p>Memuat pengaturan...</p>}
   {[["allowAddSheet","Tambah lembar"],["allowDeleteSheet","Hapus lembar"],["allowAddStock","Tambah data stok"],["allowEditStock","Edit data stok"],["allowDeleteStock","Hapus data stok"]].map(([key,label])=><div className="control-row" key={key}><div><b>{label}</b><small>{control[key]===true?"Pengguna umum diizinkan":"Hanya Admin yang diizinkan"}</small></div><button type="button" className={"switch "+(control[key]===true?"on":"")} onClick={()=>saveControl({[key]:control[key]!==true})}>{control[key]===true?"ON":"OFF"}</button></div>)}
   <div className="sheet-ctl"><b>Pesan dari pengguna{unreadMsgs>0&&<span className="badge">{unreadMsgs} baru</span>}</b>{msgs.length===0&&<small>Belum ada pesan.</small>}<div className="msg-list">{msgs.map(m=><div key={m.id} className={"msg"+(m.read?"":" unread")}><small>{m.name||"Tanpa nama"} • {m.createdAt&&m.createdAt.toMillis?fmtDate(m.createdAt.toMillis()):"baru saja"}</small><p>{m.text}</p><div className="msg-actions"><button type="button" className="secondary" onClick={()=>markMsg(m)}>{m.read?"Tandai belum dibaca":"Tandai dibaca"}</button><button type="button" className="secondary" onClick={()=>deleteMsg(m)}>Hapus</button></div></div>)}</div></div>
   <div className="sheet-ctl"><b>Lembar aktif</b><small>Lembar OFF disembunyikan dari pengguna umum. Admin tetap melihatnya (ditandai "off").</small>{sheets.map(n=><div className="control-row" key={n}><div><b>{label(n)}</b><small>{sheetOff(n)?"Nonaktif: disembunyikan dari pengguna umum":"Aktif: terlihat oleh semua pengguna"}</small></div><button type="button" className={"switch "+(!sheetOff(n)?"on":"")} onClick={()=>toggleSheetActive(n)}>{sheetOff(n)?"OFF":"ON"}</button></div>)}</div>
   <div className="sheet-ctl"><div className="control-row"><div><b>Pakai masa berlaku</b><small>{expAt?(expired?"Sudah habis sejak "+fmtDate(expAt)+". Pengguna umum tidak bisa membuka aplikasi.":"Berlaku sampai "+fmtDate(expAt)+" (sisa "+fmtLeft(expAt-nowTs)+")"):"OFF: aplikasi tanpa batas waktu"}</small></div><button type="button" className={"switch "+(expAt>0?"on":"")} onClick={()=>expAt>0?clearExpiry():setExpiry()}>{expAt>0?"ON":"OFF"}</button></div><div className="exp-row"><input type="number" inputMode="numeric" min="1" max="999" value={expN===null?(control.expiryN||1):expN} onChange={e=>setExpN(e.target.value)} aria-label="Jumlah"/><select value={expU===null?(control.expiryUnit||"bulan"):expU} onChange={e=>setExpU(e.target.value)} aria-label="Satuan"><option value="menit">Menit (uji coba)</option><option value="jam">Jam</option><option value="hari">Hari</option><option value="minggu">Minggu</option><option value="bulan">Bulan</option><option value="tahun">Tahun</option></select>{expAt>0&&<button type="button" className="primary" onClick={setExpiry}>Atur ulang dari sekarang</button>}</div>{!expAt&&<small className="exp-hint">Pilih jumlah dan satuan, lalu nyalakan ON. Masa berlaku dihitung dari saat dinyalakan.</small>}</div>
   <div className="control-row app-switch-row"><div><b>Aktifkan aplikasi</b><small>{control.active===false?"Aplikasi ditutup untuk pengguna umum":"Aplikasi bisa diakses semua orang"}</small></div><button type="button" className={"switch "+(control.active!==false?"on":"")} onClick={()=>saveControl({active:control.active===false})}>{control.active===false?"OFF":"ON"}</button></div>
   {controlError&&<div className="error">{controlError}</div>}{!controlExists&&<button type="button" className="secondary" onClick={initializeControl}>Siapkan pengaturan awal</button>}<div className="modalbuttons"><button type="button" className="secondary" onClick={()=>setControlModal(false)}>Tutup</button></div></section></div>}
  {accountModal&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setAccountModal(false)}}><section className="modal account-modal">
   <div className="modalhead"><div><span className="eyebrow">ADMINISTRATOR</span><h2>Kelola akun</h2></div><button type="button" className="close" onClick={()=>setAccountModal(false)}><X/></button></div>
   <p className="hint">Admin dan Operator sama-sama dapat mengelola stok. Admin dapat mengatur peran dan akses pengguna.</p>
   <form className="account-create" onSubmit={createAccount}>
    <h3><UserPlus size={17}/> Tambah pengguna</h3>
    <label>Nama pengguna<input required value={accountForm.name} onChange={e=>setAccountForm(v=>({...v,name:e.target.value}))} placeholder="Nama lengkap"/></label>
    <label>Nama login atau email<input type="text" autoCapitalize="none" autoCorrect="off" required value={accountForm.email} onChange={e=>setAccountForm(v=>({...v,email:e.target.value}))} placeholder="Contoh: udin  (atau nama@perusahaan.com)"/></label>
    <label>Kata sandi sementara<input type="password" minLength="6" required value={accountForm.password} onChange={e=>setAccountForm(v=>({...v,password:e.target.value}))} placeholder="Minimal 6 karakter"/></label>
    <label>Peran<select value={accountForm.role} onChange={e=>setAccountForm(v=>({...v,role:e.target.value}))}><option value="operator">Operator</option><option value="admin">Admin</option></select></label>
    {accountError&&<div className="error">{accountError}</div>}
    <button className="primary" disabled={accountBusy}><UserPlus size={16}/>{accountBusy?"Membuat akun...":"Buat akun"}</button>
   </form>
   <div className="account-list-head"><h3><UserCog size={17}/> Daftar pengguna</h3><span>{accounts.length} akun</span></div>
   <div className="account-list">{accounts.map(a=><div className="account-row" key={a.uid}>
    <div className="account-info"><b>{a.name||showLogin(a.email)||a.uid}</b><small>Login: {showLogin(a.email)||a.uid}</small><span className={"role-pill "+(a.role||"")}>{(a.role||"tanpa peran").toUpperCase()} • {a.active===false?"NONAKTIF":"AKTIF"}</span></div>
    <div className="account-actions">{a.uid!==user.uid&&<><select aria-label={"Peran "+(a.email||a.uid)} value={a.role||"operator"} onChange={e=>changeRole(a,e.target.value)}><option value="operator">Operator</option><option value="admin">Admin</option></select><button type="button" className={a.active===false?"primary":"secondary"} onClick={()=>toggleAccount(a)}>{a.active===false?"Aktifkan":"Nonaktifkan"}</button></>}</div>
   </div>)}</div>
   <div className="modalbuttons"><button type="button" className="secondary" onClick={()=>setAccountModal(false)}>Tutup</button></div>
  </section></div>}
  {imp&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setImp(null)}}><div className="modal"><div className="modalhead"><div><span className="eyebrow">Ke {label(sheet)}</span><h2>Impor dari Excel</h2></div><button type="button" className="close" onClick={()=>setImp(null)}><X/></button></div>
   <p className="hint">Pilih file Excel (.xlsx) atau CSV, atau salin kolom SO, QTY, LOT, STYLE, KET lalu tempel di bawah. Lembar pertama yang dibaca.</p>
   <label>File Excel / CSV<input type="file" accept=".xlsx,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/plain" onChange={readFile}/></label>
   <label>Atau tempel di sini<textarea value={imp.text} onChange={e=>setImp({text:e.target.value})} placeholder={"SO\tQTY\tLOT\tKET\n10270687\t17\tD01"}/></label>
   {imp.text.trim()&&<div className="sum">{parsed.ok.length} data siap diimpor (pratinjau 3 baris pertama){parsed.skip?" • "+parsed.skip+" dilewati (SO kosong atau sudah ada)":""}</div>}
   {parsed.ok.length>0&&<div className="tablewrap pv"><table><thead><tr><th>SO</th><th>QTY</th><th>LOT</th><th>STYLE</th><th>KET</th></tr></thead><tbody>{parsed.ok.slice(0,3).map(x=><tr key={x.so}><td>{x.so}</td><td>{x.qty}</td><td>{x.lot}</td><td>{x.style}</td><td>{x.ket}</td></tr>)}</tbody></table></div>}
   <div className="modalbuttons"><button type="button" className="secondary" onClick={()=>setImp(null)}>Batal</button><button type="button" className="primary" disabled={!parsed.ok.length||imp.busy} onClick={doImport}>Impor {parsed.ok.length||""} data</button></div></div></div>}
  {modal&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false)}}><form className="modal" onSubmit={save}><div className="modalhead"><div><span className="eyebrow">{editing?"Perbarui":"Input"} data</span><h2>{editing?"Edit barang":"Tambah barang"}</h2></div><button type="button" className="close" onClick={()=>setModal(false)}><X/></button></div>{!editing&&<div className="scan-box"><div className="scan-btns"><button type="button" className="secondary" disabled={scanBusy} onClick={startShot}><Camera size={17}/> {scanBusy?"Membaca... "+scanPct+"%":"Scan label"}</button><button type="button" className="secondary" disabled={scanBusy} onClick={startLive}><ScanLine size={17}/> Scan langsung</button></div><small>SO dan STYLE terisi otomatis, QTY 0, LOT dan KET kosong, lalu langsung tersimpan.</small></div>}
   <label>SO / Nomor barang<input autoFocus value={form.so} onChange={e=>setForm({...form,so:e.target.value})} placeholder="Contoh: 10270687"/></label>
   <div className="twocol"><label>QTY<input type="number" min="0" step="1" value={form.qty} onChange={e=>setForm({...form,qty:e.target.value})} placeholder="0"/></label><label>LOT<input value={form.lot} onChange={e=>setForm({...form,lot:e.target.value.toUpperCase()})} placeholder="Contoh: D01"/></label></div>
   <label>STYLE <span className="optional">(opsional)</span><input value={form.style} onChange={e=>setForm({...form,style:e.target.value})} placeholder="Contoh: AB1234"/></label>
   <label>KET / Keterangan <span className="optional">(opsional)</span><input value={form.ket} onChange={e=>setForm({...form,ket:e.target.value})} placeholder="Catatan barang..."/></label>
   {error&&<div className="error">{error}</div>}<div className="modalbuttons"><button type="button" className="secondary" onClick={()=>setModal(false)}>Batal</button><button className="primary" type="submit">{editing?"Simpan perubahan":"Simpan data"}</button></div>
  </form></div>}
 </main>
}
createRoot(document.getElementById("root")).render(<App/>);
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));