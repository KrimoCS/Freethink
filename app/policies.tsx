'use client';
import {useEffect,useState} from 'react';
import {Cookie,ShieldCheck} from 'lucide-react';
import {Dialog} from './ui';
import {hosted} from '../lib/freethink/storage';
import {readChoice,chooseStorage,STORAGE_KEY,type Choice,type Mode} from '../lib/freethink/consent';
const policies={privacy:'Privacy Policy',terms:'Terms of Service',refunds:'Refund Policy',cookies:'Cookie Policy',preferences:'Cookie settings'};
type Section=keyof typeof policies;
function Privacy(){return <>
 <p>Freethink is a free semester planner. You decide what to save. We don’t sell your data, use it for advertising or train AI models on it.</p>
 <h3>What we use</h3>
 <p>Your classes, deadlines, instructions, study materials, drafts, completion status, time zone and motion settings make up your planner. File reading, text recognition, guide creation and draft preparation run in your browser. Original files stay on your device.</p>
 <p>When you scan a syllabus, only the class and the entries you select, including their instructions, are saved by default. You can opt in to keeping the full extracted text for Study. When adding notes, review the title and text before saving. Remove student IDs, contact details and sensitive information you don’t need.</p>
 <h3>Storage and access</h3>
 {hosted?<p>This private site uses ChatGPT sign-in. The host supplies an account identifier and may provide your account name and email. Freethink uses the identifier to keep planners separate. Your original planner is saved in the site database and is readable by the site operator. OpenAI and its hosting infrastructure, including Cloudflare, process requests to run and protect this site. Their logs and backups follow their own retention practices.</p>:<p>Planners and profiles stay in this browser’s local storage. Anyone with access to this browser can open the original planner. The server delivering this page may receive connection information such as an IP address. Freethink does not send planner content to that server.</p>}
 <p>Profiles are optional. Your browser converts the email or phone number you select into a lookup code, which can still be linked to you. It encrypts your profile and saves the code, encryption parameters, revision number and encrypted contents. These contents include the date and versions of the terms and privacy notice you acknowledged. Freethink does not save your password or the original email or phone number as profile credentials.</p>
 <h3>Optional features</h3>
 <p>Dictation asks first. Your browser or speech provider may process audio remotely. Freethink receives text and does not keep audio. You can stop dictation or revoke microphone access in browser settings. Files you download and calendar events you import remain wherever you save them, even if you delete them here.</p>
 <h3>Control and retention</h3>
 <p>Saved records remain until you remove them or the {hosted?'site':'browser data'} is cleared. Edit deadlines and study materials in their respective sections. Deleting a class removes its materials, deadlines and drafts. Check existing drafts for copied text after deleting a source.</p>
 <p>Open Classes → Planner settings to download or clear the current planner. To delete an entire profile, log in and open Your profile. The original planner and other profiles are separate.</p>
 <p>Send privacy questions privately to the person who provided your access. {hosted&&<>For hosting questions visit the <a href="https://help.openai.com/" rel="noopener noreferrer" target="_blank">OpenAI Help Center</a>. </>}Keep private information out of public issue reports.</p>
</>}
function Terms(){return <>
 <p>Freethink is a free study and planning tool. You can use the original planner without creating a separate profile. By creating a profile, you agree to these terms.</p>
 <h3>Your classes and work</h3>
 <p>Use only material you have permission to use. You keep your rights to your content and allow Freethink to process it to provide the features you choose. Respect your school’s academic integrity rules. Check dates, summaries and draft starters against the originals. Your instructor’s directions take priority.</p>
 <p>Freethink can miss or misread information. It does not submit coursework, contact instructors or keep external calendars in sync. Keep your own copy of important work and verify calendar reminders.</p>
 <h3>Access and security</h3>
 <p>Use your own login details and a unique password. Email and phone serve as identifiers. Freethink does not verify ownership or offer password recovery. Logging out or refreshing closes the profile and returns to the original planner. Keep shared devices secure. Do not try to access another person’s data, upload harmful files or disrupt service.</p>
 <h3>Availability and changes</h3>
 <p>The preview may change or become unavailable. You can stop using it and remove your saved data at any time. Material changes to these terms will be shown here with an updated date. Any future paid option would require a separate, explicit purchase. These terms do not limit your rights under law.</p>
 <p>For questions, contact the person who gave you access to this planner through the same private channel.</p>
</>}
function Refunds(){return <>
 <p>Freethink costs $0. All current features are free. There are no paid plans, trials, automatic renewals, processing fees or cancellation charges. Freethink never asks for card or payment details.</p>
 <h3>Refunds and cancellations</h3>
 <p>Freethink takes no payments, so there is no Freethink transaction to refund or subscription to cancel. You can delete your profile without a fee.</p>
 <h3>If you see a charge</h3>
 <p>Check the merchant on the receipt and contact the provider that billed you. If you don’t recognize a charge, contact your payment provider directly. Never send your card number or password through this app. Independent services you use have their own billing and refund policies.</p>
 <p>Any future purchase would show the full price, billing schedule and refund terms before you choose to pay. This policy does not affect applicable consumer rights.</p>
</>}
function Cookies(){return <>
 <p>Freethink uses browser storage to remember your cookie choice and, only with permission, your last input mode. There are no Freethink advertising cookies, analytics pixels or cross-site trackers.</p>
 <h3>Essential storage</h3>
 <p>{hosted?'The hosting platform manages cookies for sign-in, session security and site access. Your browser controls those cookies. Blocking them may prevent access.':'The standalone planner uses local storage for the classes and profiles you save. Clearing site data will delete these local records.'} Freethink does not set its own HTTP cookies.</p>
 <p>When you choose an option, Freethink stores the choice and its expiration in local storage under <code>freethink.privacy.v1</code>. It expires after 180 days and is cleared on the next visit. Until you choose, optional storage stays off.</p>
 <h3>Optional preferences</h3>
 <p>Allowing preferences adds just your last input mode, Syllabus or Study material, to that record. No filenames, class names or notes are stored in this preference. Essential only removes the mode. All features work with either choice.</p>
 <h3>Changing your mind</h3>
 <p>Open Cookie settings at any time to change your choice. Your browser may also cache static files such as fonts and the document reader, separately from your choice.</p>
 <a href="#preferences">Cookie settings</a>
</>}
function Choices({choose}:{choose:(yes:boolean)=>void}){
 return <div className="choiceActions"><button type="button" className="pill" onClick={()=>choose(false)}>Essential only</button><button type="button" className="pill" onClick={()=>choose(true)}>Allow preferences</button></div>
}
export function Policies({mode,restore,notify}:{mode:Mode;restore:(m:Mode)=>void;notify:(text:string)=>void}){
 const [section,show]=useState<Section|null>(null),[choice,set]=useState<Choice|null|undefined>();
 useEffect(()=>{
   function hash(){const key=window.location.hash.slice(1);show(Object.hasOwn(policies,key)?key as Section:null)}
   function load(){
    try{const item=readChoice(localStorage);set(item);if(item?.mode)restore(item.mode)}catch{set(null)}
   }
   function sync(e:StorageEvent){if(e.key===STORAGE_KEY||!e.key)load()}
   load();hash();window.addEventListener('hashchange',hash);window.addEventListener('storage',sync);
   return()=>{window.removeEventListener('hashchange',hash);window.removeEventListener('storage',sync)}
 },[restore]);
 function close(){history.replaceState(history.state,'',location.pathname+location.search);show(null)}
 function choose(optional:boolean){
  const next=chooseStorage(optional,mode);
  let saved=true;
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify(next))}catch{saved=false}
  set(saved?next:chooseStorage(false,mode));
  if(section)close();
  notify(!saved?'Storage unavailable. Optional preferences are off for this visit.':optional?'Input preference enabled':'Essential storage only');
 }
 const links=(Object.keys(policies) as Section[]).map(k=><a key={k} href={'#'+k}>{policies[k]}</a>);
 return <>
 {choice===null&&<aside className="cookieBar" aria-label="Cookie consent"><Cookie aria-hidden="true"/><div className="cookieCopy"><strong>Cookies &amp; preferences</strong><p>Allow Freethink to remember your last input mode on this device? No ads or analytics. <a href="#cookies">Cookie Policy</a></p></div><Choices choose={choose}/></aside>}
 <footer className="legalFooter"><div className="policies">{links}</div></footer>
 {section&&<Dialog key={section} title={policies[section]} close={close}>
 <div className="fields policy">
 {section==='preferences'?<>
 <div className="actions"><ShieldCheck/>Essential storage is always on.</div><p>Optional storage remembers whether you last chose Syllabus or Study material. Your choice lasts 180 days. You can change it here anytime.</p>
 <p>Preferences are {choice?.optional?'on':'off'}. <a href="#cookies">Read the Cookie Policy</a></p>
 <Choices choose={choose}/></>:<>
 <small>Effective December 19, 2026</small>
 {section==='privacy'?<Privacy/>:section==='terms'?<Terms/>:section==='refunds'?<Refunds/>:<Cookies/>}
 </>}
 </div></Dialog>}
 </>
}
