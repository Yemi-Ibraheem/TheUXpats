import { useEffect, useRef, useState } from 'react'
import { ArrowDown, Pause, Play, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { services } from './services'
import type { SiteContent } from './content'
import { drawProcess } from './processArt'
import './Process.css'
import { BookingArt } from './BookingArt'

export function ProcessScene({ paused, single = false, active = false }: { paused: boolean, single?: boolean, active?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const target = useRef(active)
  const time = useRef(0)
  useEffect(() => { target.current = active }, [active])

  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext('2d')
    if (!ctx) return
    const area = el.parentElement!
    let x = 0, y = 0, pan = 0, tilt = 0
    let hover = 0
    let width = 0, height = 0, spacing = 0
    let frame = 0, last = 0, visible = false
    const paint = () => drawProcess(ctx, width, height, spacing, time.current, pan, tilt, hover, single)
    const animate = (now: number) => {
      if (!visible || paused) return
      frame = requestAnimationFrame(animate)
      if (now - last < 32) return
      time.current += Math.min(64, now - last) / 1000
      last = now
      pan += (x - pan) * .09
      tilt += (y - tilt) * .09
      hover += ((target.current ? 1 : 0) - hover) * .14
      paint()
    }
    const resize = new ResizeObserver(() => {
      width = el.clientWidth
      height = el.clientHeight
      spacing = area.clientWidth / (single ? 1 : 3)
      if (!width || !height) return
      const dpr = Math.min(window.devicePixelRatio, 2)
      el.width = Math.round(width * dpr)
      el.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      paint()
    })
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      cancelAnimationFrame(frame)
      if (visible && !paused) frame = requestAnimationFrame(animate)
    })
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const rect = area.getBoundingClientRect()
      x = ((event.clientX - rect.left) / rect.width - .5) * .52
      y = ((event.clientY - rect.top) / rect.height - .5) * .35
    }
    const reset = () => { x = y = 0 }
    area.addEventListener('pointermove',move)
    area.addEventListener('pointerleave',reset)
    resize.observe(el)
    observer.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      resize.disconnect()
      area.removeEventListener('pointermove',move)
      area.removeEventListener('pointerleave',reset)
    }
  }, [paused, single])
  return <canvas aria-hidden="true" ref={canvas} />
}

type ProcessProps = {
  content: SiteContent
  reel: () => void
  paused: boolean
  toggle: () => void
  covered: boolean
}

export function ProcessHero({content, reel, paused, toggle, covered}: ProcessProps) {
  const {hero, pillars} = content
  const [active, setActive] = useState<number>()
  return <section className="process" aria-labelledby="process-title">
    <div className="process-intro ux-wrap">
      <div className="ux-label"><i/>{hero.badge}</div>
      <h1 id="process-title">{hero.titleLine1} <span>{hero.titleLine2}</span></h1>
      <p>{hero.subtitle}</p>
    </div>
    <div className="process-track ux-wrap" data-paused={paused || covered}>
      <ProcessScene active={active === 2} paused={paused || covered}/>
      <ol>
        {services.map(({outcome, path}, i) => <li key={outcome}>
          <Link to={path}
            onPointerMove={event => {
              if (i !== 0 || paused || event.pointerType !== 'mouse') return
              const box = event.currentTarget.getBoundingClientRect()
              const fraction = (event.clientX - box.left) / box.width
              event.currentTarget.style.setProperty('--lean', (fraction - .5) * 32 + 'px')
            }}
            onPointerEnter={() => setActive(i)}
            onPointerLeave={event => {
              event.currentTarget.style.removeProperty('--lean')
              setActive(undefined)
            }}
            onFocus={() => setActive(i)} onBlur={() => setActive(undefined)}>
            <span className="process-object"><BookingArt index={i}/></span>
            <span className="process-index">0{i+1} <span>{pillars.items[i].title}</span></span>
            <span className="process-outcome">{outcome}<Plus size={15}/></span>
          </Link>
        </li>)}
      </ol>
    </div>
    <div className="process-footer ux-wrap">
      <div className="ux-actions">
        <Link className="ux-btn light" to="/#work">{hero.secondaryButton}<ArrowDown size={18}/></Link>
        <button className="ux-play" onClick={reel}><span><Play fill="currentColor" size={14}/></span>Play showreel</button>
      </div>
      <button className="process-motion" onClick={toggle} aria-label={paused ? 'Play animation' : 'Pause animation'}>
        {paused ? <Play size={15}/> : <Pause size={15}/>}
      </button>
    </div>
  </section>
}
