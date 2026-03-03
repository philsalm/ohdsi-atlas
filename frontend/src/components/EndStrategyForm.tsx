import type { EndStrategy, CollapseSettings } from '../types/circe'

interface Props {
  endStrategy?: EndStrategy
  collapseSettings: CollapseSettings
  onChange: (es: EndStrategy | undefined, cs: CollapseSettings) => void
}

export default function EndStrategyForm({ endStrategy, collapseSettings, onChange }: Props) {
  const strategyType = endStrategy?.DateOffset ? 'DateOffset' : 'ObservationPeriodEnd'

  function setStrategyType(t: string) {
    if (t === 'DateOffset') {
      onChange({ DateOffset: { DateField: 'EndDate', Offset: 0 } }, collapseSettings)
    } else {
      onChange(undefined, collapseSettings)
    }
  }

  function updateDateOffset(field: string, val: unknown) {
    onChange({
      DateOffset: { ...(endStrategy?.DateOffset ?? { DateField: 'EndDate', Offset: 0 }), [field]: val },
    }, collapseSettings)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <label style={{ fontSize: 13, fontWeight: 500 }}>Exit Strategy:</label>
        <select
          value={strategyType}
          onChange={e => setStrategyType(e.target.value)}
          style={{ fontSize: 13, border: '1px solid #d0d5dd', borderRadius: 6, padding: '6px 10px' }}
        >
          <option value="ObservationPeriodEnd">End of observation period</option>
          <option value="DateOffset">Date offset from event</option>
        </select>
      </div>

      {strategyType === 'DateOffset' && endStrategy?.DateOffset && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginLeft: 16 }}>
          <label style={{ fontSize: 13 }}>Offset</label>
          <input
            type="number"
            value={endStrategy.DateOffset.Offset}
            onChange={e => updateDateOffset('Offset', Number(e.target.value))}
            style={{ width: 80, fontSize: 13, border: '1px solid #d0d5dd', borderRadius: 6, padding: '6px 8px' }}
          />
          <span style={{ fontSize: 13 }}>days from</span>
          <select
            value={endStrategy.DateOffset.DateField}
            onChange={e => updateDateOffset('DateField', e.target.value)}
            style={{ fontSize: 13, border: '1px solid #d0d5dd', borderRadius: 6, padding: '6px 8px' }}
          >
            <option value="StartDate">entry start date</option>
            <option value="EndDate">entry end date</option>
          </select>
        </div>
      )}

      <div style={{ display: 'flex', gap: 14, alignItems: 'center', paddingTop: 8, borderTop: '1px solid #f1f5f9' }}>
        <label style={{ fontSize: 13, fontWeight: 500 }}>Collapse ERA gap:</label>
        <select
          value={collapseSettings.CollapseType}
          onChange={e => onChange(endStrategy, { ...collapseSettings, CollapseType: e.target.value as 'ERA' | 'NONE' })}
          style={{ fontSize: 13, border: '1px solid #d0d5dd', borderRadius: 6, padding: '6px 8px' }}
        >
          <option value="ERA">Collapse into eras</option>
          <option value="NONE">No collapse</option>
        </select>
        {collapseSettings.CollapseType === 'ERA' && (
          <>
            <label style={{ fontSize: 13 }}>Gap (days):</label>
            <input
              type="number" min="0"
              value={collapseSettings.EraPad}
              onChange={e => onChange(endStrategy, { ...collapseSettings, EraPad: Number(e.target.value) })}
              style={{ width: 70, fontSize: 13, border: '1px solid #d0d5dd', borderRadius: 6, padding: '6px 8px' }}
            />
          </>
        )}
      </div>
    </div>
  )
}
