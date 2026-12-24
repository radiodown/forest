import { memo } from 'react'

export const boundary = 'M117.5 402.5 303 263.5 936 371 936 489 926 547 926 606 285 606 Q246 606 227 574Z'

// The same footprints also bound the ground-floor wall and stair details.
export const groundFacilities = [
  { d: 'M458 545H476V585H505V598H458Z', fill: '#e4d6f6', stroke: '#7769a0', strokeWidth: .65 },
  { d: 'M572 425H617V445H572ZM809 499H848V523H809Z', fill: '#ffe5b0', stroke: '#946647', strokeWidth: .7 },
]

// Simplified centre lines from the published landscape plan.
const walks = [
  'M169 451H285Q294 451 294 443V319H369Q382 319 382 334H548L581 350H670L704 390H918',
  'M190 483Q212 441 253 451Q289 454 309 452T384 454Q408 454 424 470Q440 484 461 470T535 456L922 454',
  'M307 304V317Q307 329 331 329H361Q379 330 392 339H442Q456 339 456 325V293',
  'M212 379H277Q293 379 293 350H323Q356 352 344 394V430Q344 453 314 474Q298 487 306 512L290 547V579',
  'M198 397V425Q207 453 220 452H282V538Q286 560 304 568H409',
  'M206 379V336 M365 324 Q387 372 446 375L489 362',
  'M462 290L443 399Q436 431 424 472V538H401L378 524H320L301 498',
  'M348 452Q375 443 400 457 M416 452Q376 433 372 411Q368 386 391 389L423 395Q454 400 465 388Q476 371 492 371Q528 378 492 424L436 486V596',
  'M450 451Q521 449 503 400Q496 381 523 361L555 345Q565 340 571 303',
  'M455 538Q474 501 527 530H580L586 383Q588 365 576 350 M557 530Q547 493 578 466Q607 442 637 456L661 462',
  'M559 348H658Q663 348 663 379V445L653 478V524L625 543V586',
  'M565 454V390Q565 370 605 379L653 385 M608 457Q658 405 632 394L588 374',
  'M693 358V457L658 526H763L784 454 M570 527H919 M769 381V451 M816 383V447 M865 389V453 M896 386V477',
  'M815 455V521Q799 529 802 542V600 M696 520V570Q695 579 678 579H578 M596 528V599',
  'M470 529V566H547 M801 571Q819 583 846 575L875 565Q886 563 897 568',
  'M297 570H247 M752 574H698 M830 529V496Q834 484 865 490 M681 490Q707 456 746 469',
]
const trails = [
  'M193 362L247 346 261 378 224 387Q205 421 228 445 M270 380L254 403 M272 431L295 420',
  'M234 482Q259 449 266 477L280 494 M305 470Q284 495 321 496T315 480Q308 467 313 457',
  'M335 506L334 524Q388 521 386 551L366 571 M349 561Q373 516 378 553 M315 554L332 534',
  'M313 347L367 376 349 391 M355 341Q409 359 379 386Q361 404 361 447 M340 420L361 397 M378 370L433 367',
  'M445 347Q468 364 466 380 M491 353Q523 373 500 394 M456 449Q472 430 493 422',
  'M502 450L532 453 M540 497Q561 484 548 465 M594 505L627 469 M634 503L646 481',
  'M696 387Q725 420 756 393L780 390 M692 439Q729 385 755 418T724 453Q698 462 705 422',
  'M792 462L811 488 M727 528L696 559 M690 549Q736 562 750 545 M681 536L647 563',
  'M701 501Q666 491 705 467Q763 442 760 487Q759 504 737 507 M786 425L756 446',
  'M808 395Q840 436 888 397 M845 385Q826 415 848 438 M825 439Q860 386 895 424 M884 527L867 552',
  'M812 555Q843 522 875 547Q899 581 900 565 M487 471Q462 485 471 459 M460 563L481 550',
]

const runs = [
  [139,408,300,283],[151,425,247,568],[319,271,918,375],[311,598,914,601],[919,409,918,543],
  [214,365,260,328],[198,394,277,388],[274,394,273,437],[218,412,238,441],[255,444,282,437],
  [237,464,238,513],[283,400,282,441],[306,381,303,424],[325,383,313,403],[296,467,304,500],
  [307,338,357,339],[332,344,383,371],[347,381,351,434],[366,374,357,437],[352,445,416,447],
  [302,558,384,561],[317,511,371,513],[378,470,362,488],[408,468,408,511],[402,391,431,388],
  [394,437,427,445],[447,440,465,426],[456,357,501,361],[532,366,521,404],[497,437,508,403],
  [461,468,462,485],[532,470,527,507],[544,463,618,465],[540,511,580,510],[608,513,616,476],
  [564,382,568,437],[557,367,647,369],[605,382,604,409],[615,443,641,420],[667,391,660,422],
  [706,397,786,395],[738,404,780,423],[739,442,770,429],[694,414,700,458],[686,495,681,461],
  [760,461,762,500],[794,497,822,469],[848,461,864,481],[815,394,894,397],[812,441,899,441],
  [468,536,485,553],[492,563,544,564],[606,536,654,535],[624,563,655,563],[690,538,756,540],
  [717,563,758,562],[811,539,888,536],[824,569,860,563],[879,563,887,540],
]

// Deterministic symbols for tree belts, separate from surveyed geometry.
function treeBelt() {
  let seed = 7381
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const paths = ['', '', '', '']
  for (const [x,y,u,v] of runs) {
    const length = Math.hypot(x-u,y-v)
    for (let i = 0; i < length; i += 2 + random()*3) {
      const cx = Math.round(x+(u-x)*i/length+random()*9-4.5)
      const cy = Math.round(y+(v-y)*i/length+random()*9-4.5)
      const r = (1.5 + random()*2.8).toFixed(1)
      paths[Math.floor(random()*4)] += 'M'+(cx-r).toFixed(1)+' '+cy+'a'+r+' '+r+' 0 1 0 '+(2*r)+' 0a'+r+' '+r+' 0 1 0 -'+(2*r)+' 0'
    }
  }
  return paths
}
const trees = treeBelt()

function Play({x,y,scale=1}) {
  return <g transform={'translate('+x+' '+y+') scale('+scale+')'} stroke="#fff7e6" strokeWidth="1">
    <circle cx="-6" cy="3" r="13" fill="#f7c98f"/>
    <circle cx="6" cy="-2" r="11" fill="#e9986e"/>
    <circle cx="-2" cy="-7" r="8" fill="#f5b779"/>
    <circle cx="6" cy="-2" r="6" fill="none"/>
    <circle cx="-9" cy="5" r="6" fill="none"/>
  </g>
}

export const Ground = memo(function Ground({clip}) {
  const road = 'M70 414L319 226Q342 209 374 225Q490 302 577 278Q785 334 972 304 M965 293L978 485V662 M1020 656H272Q208 656 177 605L53 425 M434 670V602 M573 285L551 341 M931 490H998'
  return <>
    <path fill="#e1ebdd" d="M100 401L317 238L926 348 945 417V639H276Q214 638 188 576Z" />
    <path fill="none" d={road} stroke="#d6ddd9" strokeWidth="18"/>
    <path fill="none" d={road} stroke="#fff" strokeWidth="1.25" strokeDasharray="7 5"/>
    <path d={boundary} fill="#dbeaca" stroke="#fff" strokeWidth="7"/>
    <g clipPath={'url(#'+clip+')'}>
      <path d="M176 419L278 354L354 372L346 445L238 457Z M321 350L344 340L522 355L492 453H372Z M555 453L648 387L688 395L686 454Z M683 463L724 462L779 465L772 521H680Z M805 403H894V438H822Z" fill="#c8e1bc"/>
      <g fill="none" strokeLinejoin="round" strokeLinecap="round">
        <path d={walks.join(' ')} stroke="#c6d7bb" strokeWidth="10"/>
        <path d={walks.join(' ')} stroke="#fffdf3" strokeWidth="8.6"/>
        <path d={trails.join(' ')} stroke="#fffdf3" strokeWidth="3.2"/>
      </g>
      <path d="M377 409Q368 390 389 387C424 389 409 403 442 394Q459 389 475 404Q502 448 467 436C451 430 463 420 434 429Q385 450 377 409Z" fill="#aed788" stroke="#fcfcf0" strokeWidth="3"/>
      <path d="M376 406Q364 384 389 387Q408 390 399 392Q381 389 376 406 M444 428Q479 412 473 432Q489 429 482 417Q497 423 479 439Q470 443 466 435T444 428Z" fill="#70b7cb"/>
      <path d="M706 478C694 458 734 464 732 452C750 454 721 472 721 468S702 469 706 478Q709 497 727 492C740 478 748 487 750 475Q761 487 733 493C710 508 697 486 706 478Z" fill="#75bfd1" stroke="#fff" strokeWidth="1"/>
      <path d="M191 463H220V493H191ZM463 373H487V391H463Z" fill="#e9dbc1" stroke="#fff"/>
      <ellipse cx="250" cy="421" rx="30" ry="21" fill="#bedf85" stroke="#fff" strokeWidth="3"/>
      <ellipse cx="250" cy="421" rx="33" ry="24" fill="none" stroke="#9fbf7e" strokeWidth="1.8"/>
      <g fill="#badacb" stroke="#f9fff5" strokeWidth="2">
        <rect x="314" y="344" width="38" height="17" rx="8"/>
        <rect x="497" y="540" width="42" height="20" rx="8"/>
        <rect x="711" y="540" width="42" height="20" rx="8"/>
      </g>
      <Play x={316} y={532}/><Play x={633} y={407}/><Play x={847} y={551}/><Play x={580} y={404} scale={.64}/>
      {trees.map((d,i)=><path key={i} d={d} fill={['#b6d5ac','#99c5a1','#7cb295','#619d80'][i]} fillOpacity=".78" stroke="#eaf2da" strokeWidth=".38"/>)}
      <path d="M426 613V530Q426 513 439 513T452 530V613 M942 490H904Q892 490 892 477Q892 463 875 463 M576 301L557 345H536V316H472" fill="none" stroke="#fff" strokeWidth="23" strokeLinejoin="round"/>
      <path d="M426 613V530Q426 513 439 513T452 530V613 M942 490H904Q892 490 892 477Q892 463 875 463 M576 301L557 345H536V316H472" fill="none" stroke="#c1caca" strokeWidth="17" strokeLinejoin="round"/>
      <path d="M434 613V530M942 490H905M576 301L557 345" stroke="#fff" strokeDasharray="3 3" strokeWidth="1.4" fill="none" />
      <path d="M904 499H925V521H904Z" fill="#e4e9e8" stroke="#fff" strokeWidth=".8"/>
      {groundFacilities.map(shape => <path key={shape.d} {...shape}/>)}
    </g>
    <g fill="#65796f" fontSize="8.4" fontWeight="600" textAnchor="middle" letterSpacing="1">
      <text transform="translate(186 330) rotate(-37)">심학산로</text>
      <text x="735" y="625">근린공원</text>
      <text x="736" y="298">24m 도로</text>
      <text x="460" y="265" transform="rotate(10 460 265)">경관녹지</text>
      <text transform="translate(177 551) rotate(57)">24m 도로</text>
    </g>
  </>
})
