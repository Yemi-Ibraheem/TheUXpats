import { useState, type FormEvent } from 'react';
import { services as stages } from './services';
import { ArrowUpRight, Check, CornerDownRight, Send } from 'lucide-react';

export const courses = 'Academy waitlist';
const fallbackService = 'Exploring options';

export function BriefForm({ initial }: { initial: string }) {
  const course = initial === courses;
  const [choice,setChoice] = useState(initial || fallbackService);
  const selected = stages.find(stage=>stage.service === choice || stage.offers.some(([name])=>name === choice));
  const [status, setStatus] = useState<'idle'|'pending'|'saved'|'preview'|'failed'>('idle');
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setStatus('pending');
    try {
      const response = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(course ? {...data, service: courses, message:'Please let me know when enrolment opens.'} : data),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error();
      setStatus(result.preview ? 'preview' : 'saved');
    } catch {
      setStatus('failed');
    }
  }
  if (status === 'saved' || status === 'preview') return <div className="ux-thanks" role="status">
    <Check size={40}/><h2>{status === 'preview' ? 'Preview saved.' : course ? 'You’re on the list.' : 'Brief received.'}</h2>
    <p>{status === 'preview' ? 'This test is in the local admin inbox until the server restarts. Nothing was sent to the studio.' : course ? 'We’ll email you when enrolment opens.' : 'Thanks for the details. We’ll follow up by email.'}</p>
  </div>;
  return <form className="ux-form" onSubmit={send}>
    <div className="ux-label">The UXpats / {course ? 'Academy' : 'Enquiries'}</div>
    <h2>{course ? 'Join the waitlist.' : 'Start a project.'}</h2>
    <label>Your name<input name="name" autoComplete="name" required pattern=".*\S.*" maxLength={90}/></label>
    <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} pattern=".+@.+\..+"/></label>
    <input name="website" tabIndex={-1} autoComplete="off" hidden/>
    {!course && <>
      <label>What do you need?<select name="service" value={choice} onChange={event=>setChoice(event.target.value)}>
        <option>{fallbackService}</option>
        {stages.map(stage=><optgroup key={stage.path} label={stage.name}>
          <option>{stage.service}</option>
          {stage.offers.map(([name])=><option key={name}>{name}</option>)}
        </optgroup>)}
        <option>Agency support</option>
      </select></label>
      <label>Project brief<textarea name="message" required rows={4} maxLength={2000} placeholder={selected?.prompt || "What’s slowing you down? What would success look like?"}/></label>
    </>}
    <p>{course ? 'Free to join. We’ll use your details to let you know when enrolment opens.' : 'We’ll use your details to respond to this project enquiry.'}</p>
    {status === 'failed' && <p role="alert">We couldn’t confirm receipt. Check your details and try again.</p>}
    <button className="ux-btn" disabled={status==='pending'}>{status==='pending' ? 'Sending…' : course ? 'Join the waitlist' : 'Send brief'} <Send size={17}/></button>
  </form>
}

// Illustrative keyword routing, with a human review fallback for ambiguous requests.
const intents = [
  {team:'Product design', example:'Our checkout is confusing. Can you redesign the mobile payment flow?', training:'design redesign UX interface research journey checkout portal experience users confusing improve prototype usability accessibility',ask:'Could you share the step customers struggle with most and how you measure completion today?'},
  {team:'Development', example:'We need a booking website for a new restaurant opening in April.',training:'website site app build launch develop ecommerce booking web mobile shop store product platform MVP landing page',ask:'Which feature absolutely needs to be ready on launch day, and when would you like to launch?'},
  {team:'AI implementation',example:'Can we automate lead follow-up and log enquiries in our CRM?',training:'AI automate manual automation email leads enquiry enquiries chatbot crm integrate agent assistant support repetitive admin',ask:'How many requests arrive each week, and which tools does your team use to handle them?'},
];
const words = (text: string) => text.toLowerCase().match(/[a-z]+/g) || [];
function route(text: string) {
  const tokens = new Set(words(text));
  const ranked = intents.map(item => {
    const training = new Set(words(item.training + ' ' + item.example).filter(t=>t.length>2));
    const matches = [...tokens].filter(t=>training.has(t) && !['the','can','and','our','you','for','new','need'].includes(t));
    return {...item, matches, score: matches.length};
  }).sort((a,b)=>b.score-a.score);
  if (!ranked[0].score || ranked[0].matches.length === ranked[1].matches.length) {
    return {team:'Needs review', ask:'What is the first task you want to improve, and who carries it out today?',matches:[]};
  }
  return ranked[0];
}

export function Lab({ contact }: {contact:()=>void}) {
  const [text,setText] = useState(intents[2].example);
  const [result,setResult] = useState<ReturnType<typeof route>>();
  function edit(value:string) {setText(value); setResult(undefined)}
  return <div className="ux-lab">
    <div>
      <div className="ux-label">Interactive demo</div>
      <h3>Route an enquiry</h3>
      <p>Try a sample or write your own. This local keyword demo suggests a team and a follow-up question. Nothing leaves your browser.</p>
      <div className="ux-examples">{intents.map(({example},i)=><button key={example} aria-pressed={text===example} onClick={()=>edit(example)}>{['Checkout','Website','CRM'][i]}</button>)}</div>
      <textarea aria-label="Sample enquiry" maxLength={600} rows={3} value={text} onChange={e=>edit(e.target.value)}/>
      <button className="ux-btn" disabled={!text.trim()} onClick={()=>setResult(route(text))}>Prepare reply <CornerDownRight size={17}/></button>
    </div>
    <div className="ux-result" aria-live="polite">
      {result ? <>
        <div className="ux-label">Suggested team</div><h3>{result.team}</h3>
        {result.matches.length>0 && <p>Matched terms · {result.matches.slice(0,6).join(', ')}</p>}
        <div className="ux-label">Draft for review</div>
        <p>Thanks for getting in touch. {result.ask}</p>
        <button className="ux-link" onClick={contact}>Build a workflow like this <ArrowUpRight/></button>
      </> : <><div className="ux-label">Awaiting enquiry</div><p>Your suggested team and draft reply will appear here for a person to review.</p></>}
    </div>
  </div>
}

export function Quote() {
  const [rate,setRate]=useState('60');
  const [hours,setHours]=useState('5');
  return <div className="ux-quote">
    <label>Hours including reviews<input type="number" min="0" step="0.25" value={hours} onChange={e=>setHours(e.target.value)}/></label>
    <label>Hourly rate (£)<input type="number" min="0" value={rate} onChange={e=>setRate(e.target.value)}/></label>
    <output>{rate && hours && +hours>=0 && +rate>=0 && isFinite(+rate*+hours) ? (+hours*+rate).toLocaleString('en-GB',{style:'currency',currency:'GBP'}) : 'Enter valid hours and rate'}</output>
  </div>
}
