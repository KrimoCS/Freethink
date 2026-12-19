import type {Deadline,Planner} from './model';
function utc(day:string,time:string,zone:string){
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const wall=Date.parse(day+'T'+time+':00Z');
 let target=wall;
 for(let i=0;i<4;i++){
   const curr=fmt.formatToParts(new Date(target));const v=(key:string)=>curr.find(p=>p.type===key)!.value;
   const actual=Date.parse(v('year')+'-'+v('month')+'-'+v('day')+'T'+v('hour')+':'+v('minute')+':00Z');
   if(actual===wall)return new Date(target);
   target+=wall-actual
 }
 throw new Error('The time '+time+' on '+day+' falls in a clock change. Edit this deadline first.')
}
const stamp=(d:Date)=>d.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
const escaped=(v:string)=>v.replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/([;,])/g,'\\$1');
function fold(v:string){
 const encode=new TextEncoder();let result='',count=0;
 for(const ch of v){const size=encode.encode(ch).length;if(count+size>75){result+='\r\n ';count=1}result+=ch;count+=size}
 return result
}
export function calendar(plan:Planner,items:Deadline[],alarm=true){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Freethink//Semester Planner//EN','CALSCALE:GREGORIAN','X-WR-CALNAME:Freethink'];
 const now=stamp(new Date());
 for(const item of items){
  const name=plan.courses.find(c=>c.id===item.course)?.name||'';
  lines.push('BEGIN:VEVENT','UID:'+escaped(item.id)+'@freethink','DTSTAMP:'+now,'SUMMARY:'+escaped(item.title+' · '+name));
  if(item.time){
   const date=utc(item.date,item.time,plan.timezone);
   lines.push('DTSTART:'+stamp(date),'DTEND:'+stamp(new Date(+date+(item.kind==='Assignment'?15:60)*60000)))
  }else{
   lines.push('DTSTART;VALUE=DATE:'+item.date.replace(/-/g,''),'DTEND;VALUE=DATE:'+new Date(Date.parse(item.date)+864e5).toISOString().slice(0,10).replace(/-/g,''))
  }
  lines.push('DESCRIPTION:'+escaped([name,item.kind,item.details].filter(Boolean).join('\n')),'TRANSP:TRANSPARENT');
  if(alarm)lines.push('BEGIN:VALARM','TRIGGER:-P1D','ACTION:DISPLAY','DESCRIPTION:'+escaped(item.title+' · '+name),'END:VALARM');
  lines.push('END:VEVENT')
 }
 lines.push('END:VCALENDAR');
 return lines.map(fold).join('\r\n')+'\r\n'
}
