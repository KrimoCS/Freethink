import type { Planner } from './model'
export async function getPlanner():Promise<{data:Planner;version:number}>{
 const res=await fetch('/api/workspace',{cache:'no-store'});
 if(!res.ok)throw new Error('Couldn’t open the planner. Please refresh to try again.');
 return res.json()
}
export async function storePlanner(data:Planner, version:number){
 const res=await fetch('/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({data,version})});
 const result=await res.json() as {version:number;error?:string};
 if(!res.ok)throw new Error(result.error||'Couldn’t save your work. Try again.');
 return result.version as number
}
