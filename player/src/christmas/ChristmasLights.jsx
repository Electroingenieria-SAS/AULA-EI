import React from 'react'
import { assetUrl } from '../navigation.js'

const BULBS = Object.freeze(['#f3c46c','#89cff5','#f6e4ba','#aad3af','#f3a996'])

// DOM-based bulbs: the glow is CSS-animated in the parent document, unlike
// SVG-in-img animations, which are unreliable across embedded browser engines.
function Strand({ mobile = false }) {
  const count = mobile ? 15 : 48
  return <div className={'aula-xmas-lights-strand' + (mobile ? ' is-mobile' : ' is-desktop')}>
    {Array.from({ length: count }, (_, index) => <span key={index}
      className={'aula-xmas-light-node' + (index % 8 === 5 ? ' has-pine' : '')}
      style={{ '--bulb-color': BULBS[index % BULBS.length], '--bulb-delay': '-' + (index * .19).toFixed(2) + 's' }}>
      {index % 8 === 5 && <img className="aula-xmas-light-pine"
        src={assetUrl('christmas/2026/mini-pine.svg')} alt=""
        aria-hidden="true" width={60} height={48} decoding="async"/>}
      <span className="aula-xmas-light-drop"/>
    </span>)}
  </div>
}

export default function ChristmasLights() {
  return <div className="aula-xmas-festoon" aria-hidden="true">
    <Strand/>
    <Strand mobile/>
  </div>
}
