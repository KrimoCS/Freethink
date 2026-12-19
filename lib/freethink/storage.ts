import {empty,type Planner} from './model'
const key='freethink.planner.v1';
export async function getPlanner():Promise<{data:Planner;version:number}>{
 const raw=localStorage.getItem(key);
 return raw?JSON.parse(raw):{data:empty,version:0}
}
export async function storePlanner(data:Planner,version:number){
 const current=await getPlanner();
 if(current.version!==version)throw new Error('This planner changed in another tab. Please refresh.');
 localStorage.setItem(key,JSON.stringify({data,version:version+1}));
 return version+1
}
