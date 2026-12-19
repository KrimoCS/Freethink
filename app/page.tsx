import {useEffect,useState} from 'react'
import {Header,Home,Sky,Dialog,type Entry,type Page} from './ui'
import {Import} from './imports'
import {empty,saveFile,showDate,today,addDays,type Planner} from '../lib/freethink/model'
import {prepare,makeGuide} from '../lib/freethink/study'
import {calendar} from '../lib/freethink/calendar'
import {getPlanner,storePlanner} from '../lib/freethink/storage'
export default function Freethink(){
 const [p,set]=useState(empty),[version,v]=useState(0),[page,go]=useState<Page>('Home'),[show,pop]=useState(''),[entry,change]=useState<Entry>({mode:'Syllabus',text:'',name:''});
 const [selected,select]=useState('');
 useEffect(()=>{getPlanner().then(a=>{set(a.data);v(a.version)})},[]);
 async function save(next:Planner){const data=prepare(next,p);const ver=await storePlanner(data,version);v(ver);set(data);return true}
 const courseItems=p.items.filter(d=>!selected||d.course===selected);
 return <div className={'shell '+(p.paused?'paused':'')}>
 <Sky/><Header page={page} courses={p.courses} go={go} choose={s=>{select(s);go('Classes')}} open={s=>{if(s==='add')change({mode:'Syllabus',text:'',name:''});pop(s)}} paused={p.paused} toggle={()=>save({...p,paused:!p.paused})}/>
 {page==='Home'?<Home start={e=>{change(e);pop('import')}} entry={entry} change={change} busy={false}/>:<main style={{width:'min(90%,760px)',margin:'60px auto',padding:28,borderRadius:28,background:'#fff'}}>
 <h1>{page}</h1>{p.courses.map(c=><button className="pill" key={c.id} onClick={()=>select(c.id)}>{c.name}</button>)}
 {page==='Study guides'?p.courses.filter(c=>!selected||selected===c.id).map(c=><section key={c.id}><h2>{c.name}</h2>{makeGuide(c.materials).points.map((x,i)=><p key={i}>{x.text}</p>)}</section>):courseItems.filter(d=>page!=='Drafts'||d.kind==='Assignment').map(d=><div key={d.id}><h3>{d.title}</h3><p>{showDate(d.date)} {d.time}</p>{page==='Drafts'&&<p style={{whiteSpace:'pre-wrap'}}>{today(p.timezone)>=addDays(d.date,-7)?d.starter:'Opens '+showDate(addDays(d.date,-7))}</p>}</div>)}
 <button className="pill dark" onClick={()=>go('Home')}>Import materials</button></main>}
 {(show==='import'||show==='add')&&<Import entry={entry} selected={show==='add'?'':selected} adding={show==='add'} plan={p} save={save} close={()=>pop('')} busy={false} finish={(s,study)=>{select(s);pop('');change({mode:'Syllabus',text:'',name:''});go(study?'Study guides':'Deadlines')}}/>}
 {show==='settings'&&<Dialog title="Planner settings" close={()=>pop('')}><button className="pill" onClick={()=>save({...p,paused:!p.paused})}>{p.paused?'Play':'Pause'} background</button></Dialog>}
 {show==='calendar'&&<Dialog title="Apple Calendar" close={()=>pop('')}><button className="pill" disabled={!p.items.length} onClick={()=>saveFile(calendar(p,p.items),'Freethink.ics','text/calendar')}>Export all deadlines</button></Dialog>}
 </div>
}
