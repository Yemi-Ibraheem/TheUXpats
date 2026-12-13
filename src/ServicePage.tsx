import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, Check, Pause, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BookingArt } from './BookingArt'
import { ProcessScene } from './Process'
import { Lab } from './StudioTools'
import { services, type Service } from './services'
import './ServicePage.css'

function Journey({ service }: { service: Service }) {
  const [current, setCurrent] = useState(0)
  const [, title, description, result] = service.process[current]
  return <section className="stage-block stage-journey" id="process" aria-labelledby="journey-title">
    <h2 id="journey-title">How we work with you<span>.</span></h2>
    <ol className="stage-track">
      {service.process.map(([name], i) =>
        <li key={name} className={i < current ? 'done' : ''}>
          <button aria-pressed={i === current} aria-controls="step-copy" onClick={() => setCurrent(i)}>
            <span>{i < current ? <Check size={17}/> : '0' + (i+1)}</span>{name}
          </button>
        </li>)}
    </ol>
    <div id="step-copy" aria-live="polite" aria-atomic="true">
      <div className="stage-step" key={title}>
        <div><h3>{title}</h3><p>{description}</p></div>
        <div><div className="ux-label">You get</div><p>{result}</p></div>
      </div>
    </div>
  </section>
}

type Props = {
  index: number
  brief: (service: string) => void
  paused: boolean
  toggle: () => void
  examples: ReactNode
}

export default function ServicePage({index, brief, paused, toggle, examples}: Props) {
  const service = services[index]
  const contact = () => brief(service.service)
  return <main className="stage ux-wrap">
    <section className="stage-hero">
      <div className="stage-intro">
        <div className="ux-label"><i/>0{index+1} / {service.service}</div>
        <h1 tabIndex={-1}>{service.name}<span>.</span></h1>
        <p>{service.intro}</p>
        <div className="ux-actions">
          <button className="ux-btn" onClick={contact}>Work with us <ArrowUpRight size={19}/></button>
          <Link to={service.path+'#examples'}>See examples <ArrowDown size={17}/></Link>
        </div>
      </div>
      <figure>
        <div className="process-model" data-paused={paused}>
          {index===2 && <ProcessScene single active paused={paused}/>}
          <BookingArt index={index}/>
        </div>
        <figcaption>
          <span><strong>Nook concept</strong> · {service.concept}</span>
          <button className="process-motion" aria-label={paused ? 'Play animation' : 'Pause animation'} onClick={toggle}>
            {paused ? <Play size={14}/> : <Pause size={14}/>}
          </button>
        </figcaption>
      </figure>
    </section>
    <Journey service={service}/>
    <section className="stage-block stage-offers" id="offers">
      <div>
        <h2>What we offer<span>.</span></h2>
        <p>Choose a service to start a brief. You can work with us on this stage alone.</p>
      </div>
      <div>{service.offers.map(([name, description]) =>
        <button key={name} onClick={()=>brief(name)} aria-haspopup="dialog">
          <span><strong>{name}</strong><span>{description}</span></span>
          <ArrowUpRight/>
        </button>)}</div>
    </section>
    <section className="stage-block stage-examples" id="examples">
      <h2>{service.name === 'Automate' ? 'Automation' : service.name === 'Build' ? 'Development' : 'Design'} in practice<span>.</span></h2>
      <div className="stage-projects">{examples}</div>
      {service.name === 'Automate' && <Lab contact={contact}/>}
    </section>
    <section className="stage-block stage-close">
      <h2>{service.close}</h2>
      <p>{service.next}</p>
      <button className="ux-btn" onClick={contact}>Work with us <ArrowUpRight size={19}/></button>
    </section>
    <nav className="stage-other" aria-label="More services">
      {services.filter(other => other !== service).map(other =>
        <Link key={other.path} to={other.path}>{other.name}<ArrowRight/></Link>)}
    </nav>
  </main>
}
