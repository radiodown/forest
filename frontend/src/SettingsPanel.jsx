import { Moon, Sun } from 'lucide-react'
import { MapCredit } from './Controls.jsx'

const themes = [
  { id: 'dark', name: '다크', icon: Moon },
  { id: 'light', name: '라이트', icon: Sun },
]

function ThemePreview({ theme }) {
  return (
    <span className="theme-preview" data-theme={theme} aria-hidden="true">
      <span className="preview-title" />
      <span className="preview-nav" />
      <span className="preview-tree"><i /><i /><i /></span>
      <span className="preview-editor"><i /><i /><i /></span>
    </span>
  )
}

export function SettingsPanel({ theme, setTheme, showInfo, setShowInfo, compact, setCompact, iconButtons, setIconButtons,
  highQuality, setHighQuality }) {
  return (
    <div className="settings-panel">
      <h1>화면 설정</h1>
      <fieldset>
        <legend>색상 테마</legend>
        <div className="theme-options">
          {themes.map(({ id, name, icon: Icon }) => (
            <label className="theme-option" key={id}>
              <ThemePreview theme={id} />
              <span className="theme-label">
                <Icon size={17} />{name}
                <input type="radio" name="theme" value={id} checked={theme === id}
                  onChange={() => setTheme(id)} />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <h2>3D 그래픽</h2>
      <label className="setting-row">
        <span>
          <span id="quality-label">고품질 모드</span>
          <small id="quality-description">창으로 드는 햇빛과 바닥 반사, 집꾸미기 조명, 건물 사이의 음영과 나뭇잎을 더 섬세하게 표현해요. 이동 중에는 해상도를 자동으로 조절해요.</small>
        </span>
        <input type="checkbox" role="switch" aria-labelledby="quality-label" aria-describedby="quality-description"
          checked={highQuality} onChange={event => setHighQuality(event.target.checked)} />
      </label>
      <h2>버튼</h2>
      <label className="setting-row">
        <span>아이콘으로 표시</span>
        <input type="checkbox" role="switch" checked={iconButtons} onChange={event => setIconButtons(event.target.checked)} />
      </label>
      <h2>사이드바</h2>
      <label className="setting-row">
        <span>선택 정보 표시</span>
        <input type="checkbox" role="switch" checked={showInfo} onChange={event => setShowInfo(event.target.checked)} />
      </label>
      <label className="setting-row">
        <span>목록 간격 좁게</span>
        <input type="checkbox" role="switch" checked={compact} onChange={event => setCompact(event.target.checked)} />
      </label>
      <h2>데이터 출처</h2>
      <p>주변 건물·도로 <MapCredit /></p>
    </div>
  )
}
