import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Building2, DraftingCompass, MapPin, Search as SearchIcon, X } from 'lucide-react'
import { IconButton, TypeIcon } from './Controls.jsx'
import { categories, facilities } from './site/site.js'

export function Search({ inputRef, complex, onSelect, onOpen, onPlan, onPlace }) {
  const container = useRef(null)
  const [query, setQuery] = useState(null)
  const [index, setIndex] = useState(0)
  const open = query !== null
  const normalize = text => text.toLowerCase().replace(/[\s·.]/g, '')
  const terms = (query??'').trim().split(/\s+/).flatMap(s=>normalize(s).split(/(?<=동)(?=\D)/))
  const results = open ? [
    ...complex.unitTypes.flatMap(type => [
      { id: type.id, label: type.name + ' 3D' },
      { id: type.id, label: type.name + ' 도면', plan: true },
    ]),
    ...complex.buildings.map(building => ({ building, label: building.name })),
    ...facilities.map(place => ({
      place, label: (place.floor === 'G' ? '지상층' : place.floor) + ' · ' + place.name,
    })),
  ].filter(({label,place}) => {
    const searchable = normalize(label + (place ? categories[place.category][0]+(place.keywords??'') : ''))
    return terms.every(term => searchable.includes(term))
  }) : []

  function close() {
    setQuery(null)
    setIndex(0)
  }

  useEffect(() => {
    if (!open) return
    function outsideClick(event) {
      if (!container.current.contains(event.target)) close()
    }
    document.addEventListener('click', outsideClick, true)
    return () => document.removeEventListener('click', outsideClick, true)
  }, [open])

  useLayoutEffect(() => {
    if (open) document.getElementById('result-' + index)?.scrollIntoView({ block: 'nearest' })
  }, [query, index, open])

  function choose({ building, id, plan, place }) {
    if (building) onSelect(building)
    else if (place) onPlace(place)
    else if (plan) onPlan(id)
    else onOpen(id)
    close()
    inputRef.current.blur()
  }

  function navigate(event) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Tab') return close()
    if (event.key === 'Escape') {
      event.stopPropagation()
      close()
      return event.currentTarget.blur()
    }
    if (!results.length) return
    if (event.key === 'Enter') return choose(results[index])
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
    setIndex(next)
  }

  return (
    <div className="search" ref={container} role="search" aria-label="빠른 검색">
      <div className="search-field">
        <label>
          <SearchIcon size={16} />
          <input ref={inputRef} disabled={!complex} role="combobox" aria-expanded={open}
            aria-controls={open ? 'results' : undefined} autoComplete="off"
            aria-activedescendant={results.length ? 'result-' + index : undefined}
            aria-label="동, 시설 또는 세대 타입 검색" placeholder="동, 시설 또는 세대 타입 검색"
            value={query ?? ''} onFocus={() => setQuery(value => value ?? '')} onKeyDown={navigate}
            onChange={event => { setQuery(event.target.value); setIndex(0) }} />
          {!open && <kbd>Ctrl K</kbd>}
        </label>
        {open && <IconButton label="검색 닫기" text="닫기" icon={X} size={16} tabIndex={-1} onClick={close} />}
      </div>
      {open && <div className="results">
        <div role="listbox" aria-label="검색 결과" id="results">
          {results.map(({ plan, id, label, place }, i) => (
            <button role="option" tabIndex={-1} id={'result-' + i} key={label}
              aria-selected={i === index} className="row" onMouseDown={event => event.preventDefault()}
              onClick={() => choose(results[i])}>
              {plan ? <DraftingCompass size={16} className="blue" />
                : place ? <MapPin size={16} className="mint"/>
                : id ? <TypeIcon id={id} /> : <Building2 size={16} />}
              {label}
            </button>
          ))}
        </div>
        {!results.length && <p role="status">검색 결과가 없습니다.</p>}
      </div>}
    </div>
  )
}
