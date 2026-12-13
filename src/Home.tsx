import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Menu, Minus, Pause, Play, Plus, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { defaultContent, normalizeContent } from './content';
import { BriefForm, courses, Lab, Quote } from './StudioTools';
import './Studio.css';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { ProcessHero } from './Process';
import { services } from './services';
import ServicePage from './ServicePage';

const projects = [
  {name:'Cultif', tag:'Product design · Food technology', type:'cultif', summary:'A home for recipes from around the world.', story:'People describe their cooking preferences in different ways. For Cultif, we designed a choice between voice and tap onboarding, followed by an editable summary. People can correct the details before saving them.',url:'https://www.cultif.com/'},
  {name:'Extra Work',tag:'Web app · Freelance tools',type:'extra',summary:'From a last-minute change to a clear quote.', story:'A small change can involve design, testing and a client review. The calculator keeps the working estimate private and gives the client a single fee. Try the basic calculation here.'},
  {name:'TalkAnime',tag:'Browser extension · Community',type:'anime',summary:'Episode discussions alongside the show.',story:'Fans often leave the episode they’re watching to find the right discussion. This browser extension matches the title and episode with its thread, keeping the conversation alongside the player.',url:'https://www.talkanime.com/'},
];
const topics=[
  ['What if the AI gets it wrong?', 'In Cultif, a voice response becomes an editable draft. We show what the app understood and let the user change it before saving. Offering tap input as well means a noisy room or an unfamiliar pronunciation never has to end the journey.'],
  ['How do you measure an automation pilot?', 'Choose one task and time a representative sample. Count the work that happens after the automation too, including checks and corrections. Compare the median time per completed case and track errors. Only count cash savings when actual spending falls.'],
];
function Brand(){
  return <Link className="ux-brand" to="/#top" aria-label="The UXpats home"><img src="/bird.svg" alt="" width="43" height="36"/>theUXpats</Link>
}

function Art({index}:{index:number}) {
  return <div aria-hidden="true" className={'ux-art '+projects[index].type}>
    {index===0 ? <span>Cultif</span> : index===1 ? <div><small>CHANGE REQUEST</small><b>Extra Work</b><span>+ £300</span></div> : <div><span>TalkAnime</span><small>EP. 08 &nbsp; / &nbsp; JOIN THE DISCUSSION</small></div>}
  </div>
}

function Overlay({children,close,label}:{children:ReactNode;close:()=>void;label:string}){
  const ref=useRef<HTMLDialogElement>(null);
  // Close while the dialog is still mounted so focus returns to its opener.
  useLayoutEffect(()=>{
    const el=ref.current!;
    const prev=document.body.style.overflow;
    el.showModal();
    document.body.style.overflow='hidden';
    return ()=>{el.close();document.body.style.overflow=prev};
  },[]);
  return <dialog ref={ref} className="ux-dialog" aria-label={label} onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div className="ux-panel"><button className="ux-close" aria-label="Close" onClick={close}><X/></button>{children}</div>
  </dialog>
}

function Reel({open}:{open:(i:number)=>void}){
  const reduced=useReducedMotion();
  const [i,set]=useState(0);
  const [playing,toggle]=useState(!reduced);
  useEffect(()=>{
    if (!playing) return;
    const tick=window.setTimeout(()=>{if(i===projects.length-1) toggle(false);else set(i+1)},4400);
    return ()=>window.clearTimeout(tick);
  },[playing,i]);
  const go=(step:number)=>set((i+projects.length+step)%projects.length);
  return <div className="ux-reel">
    <div key={i} className={playing?'playing':''}><Art index={i}/></div>
    <div className="ux-label">0{i+1} / 03 &nbsp; {projects[i].tag}</div>
    <h3>{projects[i].summary}</h3>
    <div className="ux-controls">
      <button aria-label="Previous" onClick={()=>go(-1)}><ArrowLeft/></button>
      <button aria-label={playing?'Pause':'Play'} onClick={()=>{if(!playing && i===projects.length-1)set(0);toggle(!playing)}}>{playing?<Pause/>:<Play/>}</button>
      <button aria-label="Next" onClick={()=>go(1)}><ArrowRight/></button>
      <button className="ux-link" onClick={()=>open(i)}>Explore <ArrowUpRight/></button>
    </div>
  </div>
}

const links=[['Work','work'],['Services','services'],['AI Lab','lab'],['Studio','studio'],['Academy','academy']];
type Modal = {kind:'brief';service:string}|{kind:'project';index:number}|{kind:'reel'};
export default function Home({stage}: {stage?: number}){
  const page = stage === undefined ? undefined : services[stage];
  const {pathname,hash,key} = useLocation();
  const navigation = useNavigationType();
  useLayoutEffect(()=>{
    const original = document.title;
    if(page) document.title = page.name + ' — ' + page.service + ' | The UXpats';
    if(hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else if(navigation !== 'POP') {
      window.scrollTo({top:0,behavior:'instant'});
      document.querySelector<HTMLElement>('.stage h1')?.focus({preventScroll:true});
    }
    return ()=>{document.title=original};
  },[page, pathname, hash, key, navigation]);
  const [content,update]=useState(defaultContent);
  const [menu,setMenu]=useState(false);
  const [modal,setModal]=useState<Modal|null>(null);
  const reduced=useReducedMotion();
  const [paused, setPaused] = useState<boolean>();
  const still = paused ?? !!reduced;
  const {hero,pillars,aiSection,footer}=content;
  const close=()=>setModal(null);
  const brief=(service='')=>{setMenu(false);setModal({kind:'brief',service})};
  const show=(index:number)=>setModal({kind:'project',index});
  const active=modal?.kind==='project'?projects[modal.index]:null;
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/content',{signal:controller.signal})
      .then(res=>res.ok?res.json():null)
      .then(data=>{if(data)update(normalizeContent(data))})
      .catch(()=>{/* Bundled defaults keep the site usable offline. */});
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{
    if(!menu)return;
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setMenu(false)};
    window.addEventListener('keydown',key);
    return ()=>window.removeEventListener('keydown',key);
  },[menu]);
  return <div className="ux" id="top">
    <header className="ux-head ux-wrap">
      <Brand/>
      <nav className={(menu?'open ':'')+(page?'stage-nav':'')} id="studio-links" aria-label="Main">
        {page ? <>
          <Link to="/" onClick={()=>setMenu(false)}>Home</Link>
          {services.map((service,i)=><Link key={service.path} to={service.path}
            aria-current={page===service?'page':undefined} onClick={()=>setMenu(false)}>
            <span>0{i+1}</span>{service.name}
          </Link>)}
        </> : links.map(([title,id])=><Link key={id} to={'/#'+id} onClick={()=>setMenu(false)}>{title}</Link>)}
      </nav>
      <button className="ux-btn ux-top-btn" onClick={()=>brief(page?.service)}>{page?'Work with us':hero.primaryButton}<ArrowUpRight size={18}/></button>
      <button className="ux-menu" aria-controls="studio-links" aria-expanded={menu} aria-label="Menu" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
    </header>
    {page && stage !== undefined ?
      <ServicePage key={page.path} index={stage} brief={brief} paused={still || !!modal} toggle={()=>setPaused(!still)}
        examples={page.examples.map(({project,title,text})=>{
          const i=projects.findIndex(p=>p.type===project);
          const item=projects[i];
          return <button key={project} onClick={()=>show(i)} aria-haspopup="dialog">
            <Art index={i}/>
            <span className="ux-label">{item.name}</span>
            <h3>{title}</h3>
            <p>{text}</p>
            <span className="ux-link">{item.url?'Explore '+item.name:'Try the calculator'} <ArrowUpRight size={18}/></span>
          </button>
        })}/> :
    <main>
      <ProcessHero content={content} reel={()=>setModal({kind:'reel'})}
        paused={still} toggle={()=>setPaused(!still)} covered={!!modal}/>
      <div className="ux-credits ux-wrap">
        <span className="ux-label">Founder experience</span>
        <div><b className="asda">ASDA</b><b className="vodafone"><i/>vodafone</b><b className="sky">sky</b><b className="hdr">HDR UK</b></div>
      </div>
      <section className="ux-section ux-wrap" id="work">
        <div className="ux-label">01 / Portfolio</div><h2>Selected work<span>.</span></h2>
        <div className="ux-gallery">{projects.map((p,i)=>
          <motion.button key={p.name} initial={reduced?false:{y:24}} whileInView={{y:0}} viewport={{once:true}} transition={{duration:.65}} className="ux-project" onClick={()=>show(i)}>
            <Art index={i}/><div className="ux-caption"><div><h3>{p.name}</h3><p>{p.tag}</p></div><ArrowUpRight size={27}/></div>
          </motion.button>)}</div>
      </section>
      <section className="ux-section ux-wrap" id="services">
        <div className="ux-label">02 / Services</div>
        <h2>{pillars.title} <span>{pillars.titleHighlight}</span></h2><p>{pillars.subtitle}</p>
        {pillars.items.map((item,i)=><Link key={i} className="ux-service" to={services[i].path}>
          <h3>{item.title}</h3><p>{item.description}</p><ArrowUpRight/>
        </Link>)}
      </section>
      <section className="ux-section ux-wrap" id="lab">
        <div className="ux-label">03 / AI Lab</div><h2>{aiSection.title}</h2>
        <Lab contact={()=>brief('AI implementation')}/>
        <div className="ux-split">
          <div><h3>AI efficiency audit</h3><p>{aiSection.description}</p></div>
          <div>{aiSection.bullets.map(t=><p key={t} className="ux-bullet"><Plus size={17}/>{t}</p>)}
          <button className="ux-link" onClick={()=>brief('Efficiency audit')}>{aiSection.button}<ArrowUpRight/></button></div>
        </div>
      </section>
      <section className="ux-section ux-wrap" id="studio">
        <div className="ux-label">04 / Studio</div>
        <h2>Based in London<span>.</span></h2>
        <div className="ux-split">
          <div><h3>Led by Yemi Aiyeola</h3>
            <p>Before leading product design at Cultif, Yemi led UX work at Asda and HDR UK and designed business tools for Vodafone and Sky. The UXpats brings that experience to product teams, agencies and founders.</p>
            <button className="ux-link" onClick={()=>brief('Agency support')}>Discuss agency support <ArrowUpRight/></button>
          </div>
          <div><h3>Studio notes</h3>{topics.map(([q,a])=><details key={q}><summary>{q}<Plus/><Minus/></summary><p>{a}</p></details>)}</div>
        </div>
      </section>
      <section className="ux-section ux-wrap" id="academy">
        <div className="ux-label">05 / Academy</div>
        <h2>Learn with us<span>.</span></h2>
        <p>Our upcoming course follows a product from a UX brief to a working AI prototype. Enrolment is closed. Join the free list for the next opening.</p>
        <button className="ux-link" onClick={()=>brief(courses)}>Join the waitlist <ArrowUpRight/></button>
      </section>
      <section className="ux-section ux-wrap ux-end">
        <h2>Let’s talk<span>.</span></h2><p>{footer.description}</p>
        <button className="ux-btn" onClick={()=>brief()}>{hero.primaryButton}<ArrowUpRight/></button>
      </section>
    </main>}
    <footer className="ux-wrap"><Brand/><p>{footer.copyright}</p><Link to={pathname+'#top'} aria-label="Back to top"><ArrowUp/></Link></footer>
    {modal && <Overlay key={modal.kind} label={active?.name|| (modal.kind==='reel'?'Studio showreel':'Contact the studio')} close={close}>
      {modal.kind==='brief' && <BriefForm initial={modal.service}/>}
      {modal.kind==='reel' && <Reel open={show}/>}
      {modal.kind==='project' && active && <>
        <Art index={modal.index}/><div className="ux-label">{active.tag}</div><h2>{active.name}</h2><p>{active.story}</p>
        {!active.url && <Quote/>}
        {active.url && <a className="ux-link" href={active.url} target="_blank" rel="noopener noreferrer">Visit {active.name}<ArrowUpRight/></a>}
        <button className="ux-btn" onClick={()=>brief(page?.service || 'Website or app')}>Start a similar project <ArrowUpRight size={18}/></button>
      </>}
    </Overlay>}
  </div>
}
