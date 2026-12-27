import { useState } from 'react'
import {
  Box, Building2, ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown,
  DraftingCompass, Folder, FolderOpen, LayoutDashboard, Sofa, Star,
} from 'lucide-react'
import { FavoriteButton, IconButton, TypeIcon } from './Controls.jsx'
import { buildingTree } from './favorites.js'
import { hasModel } from './unit/types.js'
import { categories, floors } from './site/site.js'

export const modes = {
  complex: { label: '단지 탐색', text: '단지', icon: Building2 },
  types: { label: '세대 3D', text: '세대 3D', icon: LayoutDashboard },
  plans: { label: '세대 도면', text: '도면', icon: DraftingCompass },
  favorites: { label: '즐겨찾기', icon: Star },
  decor: { label: '집꾸미기', text: '꾸미기', icon: Sofa },
}

function SelectionInfo({ building, active, unit, onOpen, place }) {
  if (active.typeId) {
    return (
      <details className="selection" open>
        <summary><ChevronRight size={16} />{active.kind === 'plan' ? '도면 정보' : '타입 정보'}</summary>
        <dl>
          <dt>세대 타입</dt><dd>{unit?.name ?? active.typeId}</dd>
          <dt>전용 면적</dt><dd className="measurement">{unit ? unit.area.toFixed(4) + ' m²' : '—'}</dd>
          {unit?.contractArea && <>
            <dt>공급 면적</dt><dd className="measurement">{unit.supplyArea.toFixed(4)} m²</dd>
            <dt>계약 면적</dt><dd className="measurement">{unit.contractArea.toFixed(4)} m²</dd>
          </>}
          <dt>단지 내 세대 수</dt><dd>{unit ? unit.households.toLocaleString('ko-KR') + '세대' : '—'}</dd>
        </dl>
      </details>
    )
  }
  if (place) return (
    <details className="selection" open>
      <summary><ChevronRight size={16} />시설 정보</summary>
      <dl>
        <dt>시설명</dt><dd>{place.name}</dd>
        <dt>층</dt><dd>{floors[place.floor].title}</dd>
        <dt>분류</dt><dd>{categories[place.category][0]}</dd>
      </dl>
    </details>
  )
  return (
    <details className="selection" open>
      <summary><ChevronRight size={16} />선택 정보</summary>
      <dl>
        <dt>선택한 동</dt><dd>{building.name}</dd>
        <dt>최고 층수</dt><dd>{building.floors}층</dd>
        <dt>세대 수</dt><dd>{building.households}세대</dd>
        <dt>세대 타입</dt><dd className="type-tags">{building.typeIds.map(id =>
          <button className="type-tag" key={id} onClick={() => onOpen(id)}>{id}</button>)}</dd>
      </dl>
    </details>
  )
}

function TypeBranch({ entry, building, favorites, favoritesOnly, onView }) {
  const { type, path, views } = entry
  const [expanded, setExpanded] = useState(entry.expanded)
  const name = building.name + ' ' + type.name
  return (
    <>
      <div className="tree-item">
        <button className="row type-row" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? <ChevronDown /> : <ChevronRight />}
          <TypeIcon id={type.id} />{type.name}
        </button>
        <FavoriteButton favorites={favorites} id={path} name={name + ' 타입'} readOnly={favoritesOnly} />
      </div>
      {expanded && (
        <div className="type-views" role="group" aria-label={name}>
          {views.map(kind => {
            const label = kind === 'unit' ? '3D' : '도면'
            return (
              <div className="tree-item" key={kind}>
                <button className="row" onClick={() => onView(type.id, kind)}>
                  {kind === 'unit' ? <Box className="mint" /> : <DraftingCompass className="blue" />}
                  {label}
                </button>
                <FavoriteButton favorites={favorites} id={path + '/' + kind}
                  name={name + ' ' + label} readOnly={favoritesOnly} />
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}

export function Explorer({ mode, complex, building, active, unit, place, onSelect, onOpen, onPlan,
  favorites, showInfo }) {
  const favoritesOnly = mode === 'favorites'
  const typeList = mode === 'types' || mode === 'plans'
  const branches = typeList ? [] : buildingTree(complex, favorites, favoritesOnly)
  const [rootOpen, setRootOpen] = useState(true)
  const [expanded, setExpanded] = useState(() => favoritesOnly
    ? branches.map(branch => branch.building.id)
    : [building.id])

  function toggleGroup(item) {
    const open = expanded.includes(item.id)
    setExpanded(open ? expanded.filter(id => id !== item.id) : [...expanded, item.id])
  }

  const anyOpen = branches.some(branch => expanded.includes(branch.building.id))
  return (
    <aside id="explorer" aria-label={modes[mode].label}>
      <header>
        <h2>{modes[mode].label}</h2>
        {branches.length > 0 &&
          <IconButton text={anyOpen ? '모두 접기' : '모두 펼치기'} label={anyOpen ? '동 목록 모두 접기' : '동 목록 모두 펼치기'}
            icon={anyOpen ? ChevronsDownUp : ChevronsUpDown} size={17}
            onClick={() => {
              setRootOpen(true)
              setExpanded(anyOpen ? [] : branches.map(branch => branch.building.id))
            }} />}
      </header>
      <div className="tree">
        {favoritesOnly && branches.length === 0 &&
          <p>단지 탐색에서 동, 타입, 3D 또는 도면 옆의 별표를 눌러 추가하세요.</p>}
        {typeList && complex.unitTypes.map(type => (
          <button className="row type-row" key={type.id} aria-current={active.typeId === type.id}
            onClick={() => mode === 'plans' ? onPlan(type.id) : onOpen(type.id)}>
            <TypeIcon id={type.id} />{type.name}
                {mode === 'types' && hasModel(type.id) && <Box className="mint" size={14} aria-label="3D 지원" />}
          </button>
        ))}
        {branches.length > 0 && <>
          <button className="row root-row" aria-expanded={rootOpen} onClick={() => setRootOpen(!rootOpen)}>
            {rootOpen ? <ChevronDown /> : <ChevronRight />}
            {rootOpen ? <FolderOpen className="blue" /> : <Folder className="blue" />}
            <span className="root-name" title={complex.name}>{complex.name}</span>
            <span className="root-count">{branches.length}개 동</span>
          </button>
          {rootOpen && branches.map(({ building: item, types }) => {
            const selected = !place && item.id === building.id
            const open = expanded.includes(item.id)
            function openView(id, kind) {
              if (!selected) onSelect(item)
              if (kind === 'plan') onPlan(id, item.id)
              else onOpen(id, item.id)
            }
            return (
              <div className="branch" key={item.id}>
                <div className="tree-item building-row" data-selected={selected && !active.typeId}>
                  <button className="row" aria-expanded={open} aria-current={selected && !active.typeId}
                    onClick={() => {
                      onSelect(item)
                      if (!open || (selected && !active.typeId)) toggleGroup(item)
                    }}>
                    {open ? <ChevronDown /> : <ChevronRight />}
                    <Building2 />{item.name}
                  </button>
                  <FavoriteButton favorites={favorites} id={item.id} name={item.name} readOnly={favoritesOnly} />
                </div>
                {open && <div className="children">
                  {types.map(entry => (
                    <TypeBranch key={entry.path} entry={entry} building={item}
                      favorites={favorites} favoritesOnly={favoritesOnly} onView={openView} />
                  ))}
                </div>}
              </div>
            )
          })}
        </>}
      </div>
      {showInfo && <SelectionInfo {...{ building, active, unit, onOpen, place }} />}
    </aside>
  )
}
