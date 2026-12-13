import { useId, type ReactNode } from 'react'
import {
  ArrowLeft, ArrowUpRight, BatteryFull, Bell, CalendarCheck, CalendarDays, Check,
  ChevronDown, ChevronLeft, ChevronRight, Heart, House, LockKeyhole, Mail, MapPin,
  Menu, MousePointer2, Search, Send, Signal, Star, Trees, UserRound, Users, Wifi,
} from 'lucide-react'
import './BookingArt.css'

// Nook is a fictional booking flow. The three views of the cabin are by Clay Banks.
// https://unsplash.com/photos/DS2rtg-Nbgk • /photos/STB9w0fjxxc • /photos/kIOMj6L7EAo
function Phone({ children, dark = false }: { children: ReactNode, dark?: boolean }) {
  const id = useId()
  return <>
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2=".35">
        <stop stopColor="#fafaf5"/><stop offset=".22" stopColor="#616360"/>
        <stop offset=".63" stopColor="#252625"/><stop offset="1" stopColor="#b4b6b1"/>
      </linearGradient>
      <clipPath id={id+'-screen'}><rect x="5" y="5" width="110" height="230" rx="15"/></clipPath>
    </defs>
    <rect x=".8" y=".8" width="118.4" height="238.4" rx="19" fill="#100f0f" stroke={`url(#${id})`} strokeWidth="1.6"/>
    <g clipPath={`url(#${id}-screen)`} fill="#1c332b">
      <rect width="120" height="240" fill="#faf9f3"/>
      {children}
      <g color={dark ? 'white' : '#14231e'} fill="currentColor">
        <text x="17" y="16" fontSize="6" fontWeight="600">9:41</text>
        <rect x="44" y="8.5" width="32" height="8" rx="4" fill="#080808"/>
        <Signal x="83" y="10" size="7"/><Wifi x="91" y="10" size="7"/><BatteryFull x="99" y="9" size="9"/>
        <rect x="42" y="231" width="36" height="1.4" rx="1" fill="#16271f"/>
      </g>
    </g>
  </>
}

function Prototype() {
  return <>
    <g transform="translate(102 158)"><g className="nook-left"><g transform="translate(-60 -120)">
      <Phone>
        <text x="12" y="42" className="nook-title" fontSize="20">Explore</text>
        <Menu x="92" y="31" size="12"/>
        <rect x="12" y="50" width="96" height="17" rx="8.5" fill="#e6e9dc"/>
        <Search x="18" y="54" size="8"/><text x="30" y="61" fontSize="6">Where to?</text>
        <image href="/nook-woods.webp" x="12" y="75" width="96" height="67" preserveAspectRatio="xMidYMid slice"/>
        <text x="12" y="155" fontSize="9" fontWeight="600">Woodland stays</text>
        <text x="12" y="165" fontSize="6">From £145 / night</text>
        <image href="/nook-deck.webp" x="12" y="173" width="96" height="37" preserveAspectRatio="xMidYMid slice"/>
        <House x="18" y="215" size="10"/><Heart x="54" y="215" size="10"/><UserRound x="91" y="215" size="10"/>
      </Phone>
    </g></g></g>
    <g transform="translate(298 158)"><g className="nook-right"><g transform="translate(-60 -120)">
      <Phone>
        <ChevronLeft x="12" y="26" size="10"/><text x="29" y="34" fontSize="8">Select dates</text>
        <text x="13" y="58" className="nook-title" fontSize="13">August</text>
        <ChevronLeft x="79" y="49" size="9"/><ChevronRight x="94" y="49" size="9"/>
        <g textAnchor="middle" fontSize="6.7">
          {Array.from('MTWTFSS').map((day,i) => <text key={i} x={18+i*14} y="75" opacity=".62">{day}</text>)}
          {Array.from({length:31},(_,i) => {
            const day = i + 1
            const selected = day >= 14 && day <= 16
            return <g key={day} transform={`translate(${18+(i+3)%7*14} ${89+Math.floor((i+3)/7)*14})`}>
              {selected && <circle r="7" fill="#214e38"/>}
              <text y="2" fill={selected ? 'white' : '#25382d'}>{day}</text>
            </g>
          })}
        </g>
        <path d="M12 163H108" stroke="#d5d8cf"/>
        <Users x="14" y="174" size="10"/><text x="29" y="182" fontSize="8">Guests</text>
        <text x="75" y="182" fontSize="9">−   2   +</text>
        <rect x="12" y="199" width="96" height="22" rx="11" fill="#1e4633"/>
        <text x="60" y="213" fontSize="8" fill="white" textAnchor="middle">Confirm dates</text>
      </Phone>
    </g></g></g>
    <g transform="translate(200 142)"><g className="nook-front"><g transform="translate(-60 -120)">
      <Phone dark>
        <image href="/nook-cabin.webp" x="5" y="4" width="110" height="123" preserveAspectRatio="xMidYMid slice"/>
        <circle cx="20" cy="33" r="8" fill="#fff"/><ArrowLeft x="15" y="28" size="10"/>
        <circle cx="100" cy="33" r="8" fill="#fff"/><Heart x="95" y="28" size="10"/>
        <rect x="5" y="117" width="110" height="110" rx="11" fill="#faf9f3"/>
        <text x="13" y="137" fontSize="14" className="nook-title">The A-Frame</text>
        <MapPin x="13" y="143" size="7"/><text x="22" y="149" fontSize="6.3">Catskills, NY</text>
        <Star x="81" y="142" size="7" fill="#173b27"/><text x="90" y="149" fontSize="6.3">4.98</text>
        <path d="M13 158H107" stroke="#d9dacf"/>
        <text x="13" y="171" fontSize="7.2">2 guests · 1 bed · 1 bath</text>
        <text x="13" y="188" fontSize="10" fontWeight="600">£145 <tspan fontWeight="400" fontSize="7">/ night</tspan></text>
        <rect x="12" y="199" width="96" height="22" rx="11" fill="#1e4633"/>
        <text x="60" y="213" textAnchor="middle" fontSize="8" fill="white">Check availability</text>
      </Phone>
    </g></g></g>
  </>
}

function Website() {
  const id = useId()
  return <g className="nook-site">
    <defs>
      <linearGradient id={id}>
        <stop stopColor="#06170c" stopOpacity=".79"/><stop offset=".75" stopColor="#06170c" stopOpacity="0"/>
      </linearGradient>
      <clipPath id={id+'-window'}><rect x="20" y="32" width="360" height="236" rx="11"/></clipPath>
    </defs>
    <g clipPath={`url(#${id}-window)`}>
      <rect x="20" y="32" width="360" height="236" fill="#faf9f3"/>
      <rect x="20" y="32" width="360" height="25" fill="#343635"/>
      <circle cx="34" cy="44" r="3" fill="#fe786b"/><circle cx="44" cy="44" r="3" fill="#ffca5c"/><circle cx="54" cy="44" r="3" fill="#6cd679"/>
      <rect x="115" y="37" width="170" height="15" rx="4" fill="#1d201e"/>
      <LockKeyhole x="175" y="40" size="8" color="white"/>
      <text x="187" y="47" fontSize="8" fill="#efefef">nook.stays</text>
      <image href="/nook-deck.webp" x="20" y="57" width="360" height="164" preserveAspectRatio="xMidYMid slice"/>
      <rect x="20" y="57" width="360" height="164" fill={`url(#${id})`}/>
      <g fill="white" color="white">
        <Trees x="37" y="69" size="17"/>
        <text x="57" y="83" className="nook-title" fontSize="18">Nook</text>
        <text y="80" fontSize="8">
          <tspan x="221">Cabins</tspan><tspan x="262">Our story</tspan><tspan x="312">FAQs</tspan>
        </text>
        <Menu x="349" y="70" size="13"/>
        <text x="37" y="132" className="nook-title" fontSize="34">A quiet place</text>
        <text x="37" y="164" className="nook-title" fontSize="34" fontStyle="italic">to stay.</text>
        <text x="39" y="197" fontSize="8">Explore the cabin</text>
        <ArrowUpRight x="110" y="189" size="10"/>
      </g>
      <g fill="#162c23">
        <CalendarDays x="38" y="237" size="15"/><text x="59" y="248" fontSize="11">14 – 16 Aug</text>
        <path d="M137 233V255" stroke="#cacbc4"/>
        <Users x="153" y="237" size="15"/><text x="174" y="248" fontSize="11">2 guests</text>
        <ChevronDown x="227" y="239" size="11"/>
        <rect x="258" y="230" width="105" height="29" rx="15" fill="#204732"/>
        <text x="281" y="248" fontSize="11" fill="white">Book stay</text>
        <ArrowUpRight x="340" y="238" size="12" color="white"/>
      </g>
      <g className="nook-confirm">
        <rect x="20" y="221" width="360" height="47" fill="#dff6dc"/>
        <circle cx="75" cy="244" r="11" fill="#1a4d2e"/>
        <Check x="68" y="237" size="14" color="white"/>
        <text x="96" y="249" fontSize="13" fontWeight="600" fill="#173723">Stay confirmed · 14 – 16 August</text>
      </g>
    </g>
    <rect x="20" y="32" width="360" height="236" rx="11" stroke="#cccfc9" strokeWidth="1.5" fill="none"/>
    <circle className="nook-ripple" cx="320" cy="244" r="18" stroke="#9dffad" strokeWidth="2" fill="none"/>
    <g className="nook-cursor">
      <MousePointer2 x="0" y="0" size="40" stroke="#18291d" fill="white" strokeWidth="1.4"/>
    </g>
  </g>
}

const actions = [
  { icon: CalendarDays, label: 'Block dates', x: 80, y: 73 },
  { icon: Mail, label: 'Email guest', x: 320, y: 73 },
  { icon: Bell, label: 'Set reminder', x: 80, y: 227 },
  { icon: Send, label: 'Notify host', x: 320, y: 227 },
]

function Workflow() {
  return <g className="nook-network">
    {actions.map(({icon: Icon, label, x, y}, i) => {
      const side = Math.sign(x-200)
      const vertical = Math.sign(y-150)
      const path = `M${200+side*40} ${150+vertical*15}
        C${200+side*100} ${150+vertical*15}, ${x} 150, ${x} ${y-vertical*36}`
      return <g key={label}>
        <g fill="none" strokeLinejoin="round" strokeLinecap="round">
          <path d={path} stroke="#061a11" strokeWidth="6"/>
          <path d={path} stroke="#74e89e" strokeWidth="1.8"/>
          <path className="nook-signal" d={path} pathLength="100" stroke="#fff" strokeWidth="5" strokeDasharray="1 99" style={{animationDelay: i*.16+'s'}}/>
        </g>
        <g transform={`translate(${x} ${y})`}>
          <rect x="-55" y="-36" width="110" height="72" rx="15" fill="#101b17" stroke="#628677" strokeWidth="1.3"/>
          <Icon x="-14" y="-25" size="28" strokeWidth="1.65" color="#80f9ae"/>
          <text y="22" fill="white" textAnchor="middle" fontSize="13" fontWeight="500">{label}</text>
        </g>
      </g>
    })}
    <g className="nook-trigger">
      <rect x="151" y="106" width="98" height="88" rx="19" fill="#73f99e" stroke="#bbffd0" strokeWidth="2"/>
      <CalendarCheck x="182" y="119" size="36" color="#0a321c"/>
      <text x="200" y="178" fill="#0a321c" textAnchor="middle" fontWeight="600" fontSize="15">Booking</text>
    </g>
  </g>
}

export function BookingArt({index}: {index: number}) {
  return <svg aria-hidden="true" className="booking-art" viewBox="0 0 400 300">
    {index === 0 ? <Prototype/> : index === 1 ? <Website/> : <Workflow/>}
  </svg>
}
