import { memo } from 'react'
import { boundary } from './Ground.jsx'
import { rampRows } from './site.js'

export const stallColors = {
  normal: '#dae4ec', wide: '#dae4ec', parallel: '#dae4ec', family: '#e0ccf3',
  accessible: '#7134bc', charging: '#00965d', electric: '#265ad4',
}
export function parkingColors({ showEV, showAccessible }) {
  return {
    ...stallColors,
    ...(!showEV && {charging:stallColors.normal, electric:stallColors.normal}),
    ...(!showAccessible && {accessible:stallColors.normal}),
  }
}

// Relative to the bay centre, in the same hundredths of a point as the CAD paths.
const parkingSymbols = {
  accessible: 'm-50 -144a31 31 0 1 0 0 62a31 31 0 1 0 0 -62Z' +
    'm-17 77h36l4 24h82v30h-78l3 17h85l39 78 24 -11 13 27 -55 26 -44 -87h-94Z' +
    'm-12 47a84 84 0 1 0 106 87h-31a53 53 0 1 1 -71 -56Z',
  charging: 'm22 -118 -109 139h68l-18 97 124 -146h-71l18 -90Z',
  electric: 'm-55 -104h28v53h54v-53h28v53h25v26h-9v17q0 56 -55 63v49h-32v-49q-55 -7 -55 -63v-17h-9v-26h25Z',
}

// Draw these bays above the simplified tower silhouettes. The ground-floor
// nursery under 207 extends over a full row of basement parking on the plan.
export const ParkingOverlay = memo(function ParkingOverlay({ cad, showEV, showAccessible, showSymbols }) {
  const colors = parkingColors({showEV,showAccessible})
  return <g transform="scale(.01)" strokeWidth="24" pointerEvents="none">
    {Object.entries(cad.parkingCenters).map(([kind, points]) => {
      const active = colors[kind] !== stallColors.normal
      return <g key={kind}>
        <path data-parking={kind} d={cad[kind]} fill={colors[kind]} stroke={active ? '#f5f9ff' : '#8296a8'}/>
        {active && showSymbols && <path data-symbol={kind} fill="white" stroke="none"
          d={points.map(([x,y]) => 'M'+x+' '+y+parkingSymbols[kind]).join('')}/>}
      </g>
    })}
  </g>
})

function PoolAndClub() {
  return <>
    <path fill="#e9f4ef" d="M394 333H463V353H537V382H488V407H394Z"/>
    <path fill="#cde5dc" d="M397 330H428V343H397Z M428 315H444V328H460V343H428Z"/>
    <path fill="#f6e4c7" d="M463 316L483 313H529V331H516V328H463Z M478 347H518V353H478Z"/>
    <path fill="#cce6f6" d="M397 353H417V381H405V385H397Z M433 353H458V381H433Z"/>
    <path fill="#a4d3ea" d="M397 385H449V407H397Z"/>
    <path fill="#5caecd" stroke="#337697" strokeWidth=".23"
      d="M403.4 390.5H434V402H403.4Z M438.6 390.5H446.2V402H438.6Z"/>
    <path fill="none" stroke="#e8fcff" strokeWidth=".22"
      d="M404 393.4H434M404 396.3H434M404 399.2H434"/>
    <path fill="#e3cfba" d="M463 377H487V391H463Z"/>
    <path fill="#bedcaa" d="M495 356H532V382H495Z"/>
    <path fill="#f5f3ed" d="M489 382H527V406H489Z"/>
    <path fill="none" stroke="#92a2ac" strokeWidth=".2" d="M489 382L527 406M527 382L489 406"/>
    <g fill="#c4cdda" stroke="#748490" strokeWidth=".16">
      {Array.from({length:7}, (_,i) => <rect key={i} x={431+i*3.6} y="330.8" width="2.5" height="3" rx=".25"/>)}
      {Array.from({length:4}, (_,i) => <rect key={i} x={465+i*7.8} y="360" width="5.8" height="4" rx=".3"/>)}
    </g>
  </>
}

function SportsClub() {
  return <>
    <path fill="#e3e5ee" d="M394 352H463V385H458V407H394Z"/>
    <path fill="#ecdaf1" d="M433 328H460V352H433Z"/>
    <path fill="#dfefe7" d="M463 347H531V382H488V407H466V391H463Z"/>
    <path fill="#cbe3ad" d="M474 347H527V377H483V369H474Z"/>
    <path fill="#9bc684" d="M477 353H516V357H477ZM523 348H527V373H523Z M493 362H503V376H493Z"/>
    <path fill="#f7e4c1" d="M466 392H487V406H466Z"/>
    <path fill="#b0d8db" d="M489 382H527V407H489Z"/>
    <g stroke="#fff" strokeWidth=".28" fill="none">
      <path d="M492 384H524V404H492ZM508 384V404M492 391H498V397H492M524 391H518V397H524"/>
      <circle cx="508" cy="394" r="3"/>
      <path d="M492 385A10 10 0 0 1 492 403M524 385A10 10 0 0 0 524 403"/>
    </g>
    <g fill="#7da7b5" stroke="#fff" strokeWidth=".2">
      {[0,1,2,3,4,5].map(i=><rect key={i} x={470+(i%3)*5.2} y={393+Math.floor(i/3)*7.6} width="2.3" height="3.2"/>)}
    </g>
  </>
}

export const Basement = memo(function Basement({ floor, cad }) {
  const first = floor === 'B1'
  return <>
    <path d={boundary} fill="#dde4e5"/>
    <path d="M157 447V428H176V381H192V375H214V361H260V309H305V278H337L428 295L441 320H463V313H532V343H550V329H649L736 345V361H788V374H922V445H930V518H917V597H284L244 575Z"
      fill="#fafcfd" stroke="#a6b4bc" strokeWidth=".7"/>
    <g transform="scale(.01)" stroke="#8296a8" strokeWidth="24">
      {Object.entries(stallColors).map(([name, color])=>cad[name] && !parkingSymbols[name] &&
        <path key={name} data-parking={name} d={cad[name]} fill={color}/>)}
      <path d={cad.columns} fill="#708797" stroke="none"/>
    </g>
    {rampRows.map(([,x,y],i)=>
      <g key={i} transform={'translate('+x+' '+y+')'}>
        <rect x="-5" y="-15" width="10" height="30" fill="#a4b8cf" stroke="#516c84" strokeWidth=".5"/>
        <path fill="none" stroke="#fff" strokeWidth=".8" d="M-2.4 13V-12l-1.7 2M2.4-13V12L4 10"/>
      </g>)}
    {first ? <>
      <path d="M439 610V532Q439 528 445 528H490 M949 490H877 M580 303L561 347" fill="none" stroke="#c8d6df" strokeWidth="15"/>
      <path fill="#e5d9f4" stroke="#927cb8" strokeWidth=".48"
        d="M157 430H186V455H164L157 449Z M219 535L243 535L279 567V595L249 582Z M458 545H479V586H505V598H458Z M518 588H578V598H518Z M587 579H620V595H587Z M888 500H906V522H888Z"/>
      <path fill="#f1ddbe" d="M586 330H632V348H586ZM548 337H590V350H548Z M455 538H480V560H455Z M882 474H905V484H882Z"/>
      <PoolAndClub/>
    </> : <>
      <path fill="#e4deed" d="M338 284H406V312H338Z M649 337H735V368H649Z"/>
      <SportsClub/>
    </>}
  </>
})
