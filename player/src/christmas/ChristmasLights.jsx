import React from 'react'
import { Bell, CandyCane, Gift, Snowflake, Star, TreePine } from 'lucide-react'

// Cada figura forma parte de una guirnalda luminosa original, no es un
// adorno superpuesto que bloquee la navegación.
const BULBS = Object.freeze(['#ffd05d', '#69d7ff', '#a0e5ae', '#ffa5a4', '#eed4ff', '#fff2ae'])
const SHAPES = Object.freeze(['bulb', 'star', 'pine', 'snowflake', 'bell', 'gift', 'candy'])

function LightSymbol({ shape }) {
  if (shape === 'star') return <Star size={17} strokeWidth={1.6} fill="currentColor" />
  if (shape === 'pine') return <TreePine size={18} strokeWidth={1.4} fill="currentColor" />
  if (shape === 'snowflake') return <Snowflake size={18} strokeWidth={2.2} />
  if (shape === 'bell') return <Bell size={17} strokeWidth={1.5} fill="currentColor" />
  if (shape === 'gift') return <Gift size={17} strokeWidth={2} />
  return <CandyCane size={17} strokeWidth={2.4} />
}

function Strand({ mobile = false }) {
  const count = mobile ? 15 : 36
  return <div className={'aula-xmas-lights-strand' + (mobile ? ' is-mobile' : ' is-desktop')}>
    {Array.from({ length: count }, (_, index) => {
      const shape = SHAPES[index % SHAPES.length]
      const phase = index % 6
      return <span key={index}
        className={'aula-xmas-light-node is-' + shape}
        style={{
          '--bulb-color': BULBS[(index * 2 + Math.floor(index / 6)) % BULBS.length],
          '--bulb-delay': '-' + (phase * .65).toFixed(2) + 's',
        }}>
        {shape === 'bulb'
          ? <span className="aula-xmas-light-drop" />
          : <span className="aula-xmas-light-symbol"><LightSymbol shape={shape} /></span>}
      </span>
    })}
  </div>
}

export default function ChristmasLights() {
  return <div className="aula-xmas-festoon" aria-hidden="true">
    <Strand />
    <Strand mobile />
  </div>
}
