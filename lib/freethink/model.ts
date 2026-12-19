export type Kind='Assignment'|'Exam'|'Quiz';
export type Material={id:string; title:string; text:string; syllabus:boolean};
export type Course={id:string;name:string;color:string;materials:Material[]};
export type Deadline={id:string;course:string;title:string;date:string;time:string;kind:Kind;details:string;done:boolean;draft?:string;starter?:string};
export type Planner={courses:Course[];items:Deadline[];timezone:string;paused:boolean};
export const empty:Planner={courses:[],items:[],timezone:'America/New_York',paused:false};
export const colors=['#e75738','#ad4d92','#7563cf','#2e81b6','#198573','#aa7823'];
export const id=()=>crypto.randomUUID();
export const iso=(d:Date)=>d.toISOString().slice(0,10);
export function addDays(date:string,n:number){return iso(new Date(Date.parse(date+'T12:00:00Z')+n*864e5))}
export function today(timezone:string,at=new Date()){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(at)
}
export function showDate(date:string,year=true){
  return date?new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',weekday:'short',year:year?'numeric':undefined}):'Date needed'
}
export const showTime=(t:string)=>t?((+t.slice(0,2))%12||12)+t.slice(2)+(+t.slice(0,2)>=12?' PM':' AM'):'';
export const order=(a:Deadline,b:Deadline)=>(a.date+(a.time||'23:59')).localeCompare(b.date+(b.time||'23:59'));
export function saveFile(body:string,name:string,type='text/plain'){
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}));
  a.href=url;a.download=name;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
