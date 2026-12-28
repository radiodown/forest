import { dryer, fridge1, fridge4, purifier, robotStation, styler, washer, washTower } from './products/appliances.js'
import { denton, leak, lintonBody, lintonStand, ls50, ls50Stand } from './products/audio.js'
import { malmBed, stoense } from './products/beds.js'
import { aiCombo, aiDryer, aiWasher } from './products/bespoke.js'
import { bestaDoors, bestaLong, bestaOpen, billy, brimnesNightstand, brimnesWardrobe, kallax, malmDresser, nordkisa, nordli } from './products/cabinets.js'
import { ekenaeset, lisaboChair, markus, pinntorp, poaeng, strandmon, strandmonStool } from './products/chairs.js'
import { alex, lagkaptenAlex, micke } from './products/desks.js'
import { isjakt } from './products/isjakt.js'
import { kivik } from './products/kivik.js'
import { lisabo } from './products/lisabo.js'
import { naevlinge } from './products/naevlinge.js'
import { raskog } from './products/raskog.js'
import { frame, oled, stanbyme } from './products/screens.js'
import { ektorp, jaettebo, landskrona } from './products/sofas.js'
import { borgeby, docksta, gladom, holmerud, lack, moerbylanga, stenared, stockholm } from './products/tables.js'
import { tizio, tizio35 } from './products/tizio.js'
import { tolomeoFloor, tolomeoTable } from './products/tolomeo.js'
import { combo, comboSmall, trom, tromTower } from './products/trom.js'

// The shape of every product in catalog.js, modelled here from its
// published size. None of the makers' own 3D files are used.
export const builds = {
  kivik:kivik(2280), kivik2:kivik(1900), ektorp, landskrona, jaettebo,
  strandmon, strandmonStool, poaeng, ekenaeset, lisaboChair, pinntorp,
  lisabo, stenared, moerbylanga, docksta, stockholm, holmerud,
  lackLarge:lack(1180,780), lackSmall:lack(900,550), borgeby, gladom, bestaDoors, bestaOpen, bestaLong,
  billyTall:billy(800,2020), billyTallNarrow:billy(400,2020), billyLow:billy(800,1060), billyLowNarrow:billy(400,1060),
  kallax14:kallax(1,4), kallax41:kallax(4,1), kallax22:kallax(2,2), kallax23:kallax(2,3), kallax32:kallax(3,2),
  kallax24:kallax(2,4), kallax42:kallax(4,2), kallax33:kallax(3,3), kallax34:kallax(3,4), kallax43:kallax(4,3),
  kallax44:kallax(4,4), kallax55:kallax(5,5), raskog,
  malm150:malmBed(1660,1500), malm120:malmBed(1350,1200), brimnes:brimnesNightstand, nordkisa, brimnesWardrobe, malmDresser,
  nordli3:nordli([800]), nordli6:nordli([800,400]), lagkaptenAlex, micke, alex, markus,
  stoense133:stoense(1330,1950), stoense170:stoense(1700,2400), stoense200:stoense(2000,3000), stoenseRound:stoense(1300),
  tolomeoFloor, tolomeoTable, tizio, tizio35, isjakt, naevlinge,
  // A foot as [width, depth, height], or how far two feet are apart.
  oled55:oled(1222,703,45,[470,230,54]), oled65:oled(1441,826,45,[470,230,54]),
  oled77:oled(1711,982,47,[520,267,53]), oled83:oled(1842,1055,53,[460,297,41]),
  oled55Wall:oled(1222,703,45), oled65Wall:oled(1441,826,45), oled77Wall:oled(1711,982,47), oled83Wall:oled(1842,1055,53),
  frame55:frame(1238,709,28,[902,218,35]), frame65:frame(1457,832,28,[1042,257,35]),
  frame75:frame(1682,960,30,[1244,320,39]), frame85:frame(1904,1085,30,[1410,369,45]),
  frame55Wall:frame(1238,709,28), frame65Wall:frame(1457,832,28), frame75Wall:frame(1682,960,30), frame85Wall:frame(1904,1085,30),
  stanbyme, fridge875:fridge4(912,930), fridge615:fridge4(912,683), fridgeCold:fridge1, fridgeFrozen:fridge1, fridgeKimchi:fridge1,
  washer, dryer, washTower, aiWasher, aiDryer, aiCombo, trom, tromTower, combo, comboSmall, styler, robot:robotStation, purifier,
  denton, linton:lintonStand, lintonBody, ls50, ls50Stand, leak,
}
