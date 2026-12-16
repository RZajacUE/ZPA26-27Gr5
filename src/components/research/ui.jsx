import React, { useId, useRef, useState } from 'react';
import { FaCircleCheck, FaCircleXmark, FaTable, FaChartColumn } from 'react-icons/fa6';

/* Kolory kategoryczne (stała kolejność, przypisane do encji – nigdy do rangi) */
export const MODEL_COLORS = {
  M0: '#257de0',
  M1: '#f47230',
  M2: '#00b894',
  M3: '#f2a600',
  M4: '#ee7fac',
};
export const VARIANT_COLORS = { A: '#257de0', B: '#f47230' };
export const DIVERGING = { better: '#257de0', worse: '#ec4647', neutral: '#94A3B8' };
export const FUEL_COLORS = { ON: '#257de0', Pb95: '#f47230', Pb98: '#00b894' };
export const CATEGORY_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'];

export const actualColor = (isDark) => (isDark ? '#E5E7EB' : '#111827');

export function fmt(v, nd = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  return Number(v).toLocaleString('pl-PL', { minimumFractionDigits: nd, maximumFractionDigits: nd });
}

export function fmtPct(v, nd = 1) {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  return `${v > 0 ? '+' : ''}${fmt(v, nd)}%`;
}

/** Domena osi Y obejmująca zero (dla słupków ze zmianami +/-). */
export function zeroDomain(values, pad = 0.12) {
  const nums = values.filter((v) => typeof v === 'number' && !Number.isNaN(v));
  if (!nums.length) return [0, 1];
  const min = Math.min(0, ...nums);
  const max = Math.max(0, ...nums);
  const span = max - min || 1;
  return [min === 0 ? 0 : min - span * pad, max === 0 ? 0 : max + span * pad];
}

export function Section({ id, eyebrow, title, description, children }) {
  return (
    <section id={id} className="portal-section research-section">
      <header className="research-section-header">
        {eyebrow && <span className="research-eyebrow">{eyebrow}</span>}
        <h2 className="research-section-title">{title}</h2>
        {description && <p className="research-section-desc">{description}</p>}
      </header>
      {children}
    </section>
  );
}

const INFO_SECTIONS = [
  { key: 'why', label: 'Dlaczego to pokazujemy' },
  { key: 'how', label: 'Jak to uzyskaliśmy' },
  { key: 'impact', label: 'Co to zmienia w analizie' },
  { key: 'conclusion', label: 'Wniosek' },
];
const INFO_WIDTH = 420;

/**
 * Przycisk „i” z wyjaśnieniem wykresu.
 * Najechanie – podgląd; kliknięcie – przypięcie (zostaje otwarte do ponownego kliknięcia „i”).
 * info: { why, how, impact, conclusion } – teksty (string lub JSX).
 */
export function InfoTip({ info, title }) {
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef(null);
  const popId = useId();
  const open = pinned || hover;

  const measure = () => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setAlignRight(r.left + INFO_WIDTH > window.innerWidth - 16);
  };

  return (
    <span
      className="info-tip"
      ref={ref}
      onMouseEnter={() => { measure(); setHover(true); }}
      onMouseLeave={() => setHover(false)}
    >
      <button
        type="button"
        className={`info-tip-btn ${pinned ? 'pinned' : ''}`}
        aria-expanded={open}
        aria-controls={popId}
        aria-pressed={pinned}
        aria-label={pinned ? `Zamknij wyjaśnienie: ${title}` : `Wyjaśnienie: ${title}`}
        title={pinned ? 'Kliknij, aby zamknąć' : 'Najedź, aby podejrzeć; kliknij, aby przypiąć'}
        onClick={() => {
          measure();
          // odpięcie zamyka od razu (także na ekranach dotykowych, gdzie nie ma „mouseleave”)
          if (pinned) setHover(false);
          setPinned(!pinned);
        }}
        onFocus={() => { measure(); setHover(true); }}
        onBlur={() => setHover(false)}
      >
        i
      </button>
      {open && (
        <div id={popId} role="note" className={`info-tip-pop ${alignRight ? 'align-right' : ''} ${pinned ? 'pinned' : ''}`}>
          <div className="info-tip-head">
            <span className="info-tip-title">{title}</span>
            <span className="info-tip-state">{pinned ? 'Przypięte · kliknij „i”, aby zamknąć' : 'Kliknij „i”, aby przypiąć'}</span>
          </div>
          {INFO_SECTIONS.filter((sec) => info[sec.key]).map((sec) => (
            <div key={sec.key} className={`info-tip-section ${sec.key}`}>
              <span className="info-tip-label">{sec.label}</span>
              <p>{info[sec.key]}</p>
            </div>
          ))}
        </div>
      )}
    </span>
  );
}

export function Card({ title, subtitle, actions, children, className = '', info }) {
  return (
    <div className={`research-card ${className}`}>
      {(title || actions) && (
        <div className="research-card-header">
          <div>
            {title && (
              <div className="research-card-title-row">
                <h3 className="research-card-title">{title}</h3>
                {info && <InfoTip info={info} title={title} />}
              </div>
            )}
            {subtitle && <p className="research-card-subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="research-card-actions">{actions}</div>}
        </div>
      )}
      <div className="research-card-body">{children}</div>
    </div>
  );
}

export function Kpi({ label, value, unit, note, tone }) {
  return (
    <div className={`research-kpi ${tone ? `tone-${tone}` : ''}`}>
      <span className="research-kpi-label">{label}</span>
      <span className="research-kpi-value">
        {value}
        {unit && <span className="research-kpi-unit">{unit}</span>}
      </span>
      {note && <span className="research-kpi-note">{note}</span>}
    </div>
  );
}

export function VerdictBadge({ confirmed, children }) {
  return (
    <span className={`verdict-badge ${confirmed ? 'confirmed' : 'rejected'}`}>
      {confirmed ? <FaCircleCheck size={12} /> : <FaCircleXmark size={12} />}
      <span>{children || (confirmed ? 'Hipoteza potwierdzona' : 'Hipoteza odrzucona')}</span>
    </span>
  );
}

export function Segmented({ options, value, onChange, ariaLabel }) {
  return (
    <div className="research-segmented" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          className={`research-seg-btn ${value === o.id ? 'active' : ''}`}
          onClick={() => onChange(o.id)}
          title={o.title}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Select({ value, onChange, options, label }) {
  return (
    <label className="research-select-wrap">
      {label && <span>{label}</span>}
      <select className="research-select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.id ?? o} value={o.id ?? o}>{o.label ?? o}</option>
        ))}
      </select>
    </label>
  );
}

/** Wykres z przełącznikiem na widok tabeli (dostępność: dane nie tylko kolorem). */
export function ChartWithTable({ chart, columns, rows }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <div className="chart-with-table">
      <div className="chart-with-table-toggle">
        <button type="button" className={`research-icon-btn ${!asTable ? 'active' : ''}`} onClick={() => setAsTable(false)} title="Wykres">
          <FaChartColumn size={12} /> <span>Wykres</span>
        </button>
        <button type="button" className={`research-icon-btn ${asTable ? 'active' : ''}`} onClick={() => setAsTable(true)} title="Tabela danych">
          <FaTable size={12} /> <span>Tabela</span>
        </button>
      </div>
      {asTable ? <SimpleTable columns={columns} rows={rows} /> : chart}
    </div>
  );
}

export function SimpleTable({ columns, rows, highlight }) {
  return (
    <div className="research-table-wrap">
      <table className="research-table">
        <thead>
          <tr>
            {columns.map((c, ci) => (
              <th key={`${c.key}-${ci}`} className={c.align === 'right' ? 'num' : ''}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={highlight && highlight(r) ? 'row-highlight' : ''}>
              {columns.map((c, ci) => (
                <td key={`${c.key}-${ci}`} className={c.align === 'right' ? 'num' : ''}>
                  {c.render ? c.render(r[c.key], r) : r[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Przełączniki serii wykresu – pełnią też rolę legendy (kolor + styl linii).
 * Kliknięcie: pokaż/ukryj serię. Dwuklik: pokaż tylko tę serię.
 * series: [{ id, label, color, dash?, width?, kind?: 'line' | 'area' | 'bar' }]
 * state:  wynik useSeriesToggle()
 */
export function SeriesToggle({ series, state }) {
  return (
    <div className="series-toggle" role="group" aria-label="Widoczne serie (kliknij, aby pokazać lub ukryć; dwuklik – tylko ta seria)">
      {series.map((s) => {
        const on = state.isOn(s.id);
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={on}
            className={`series-chip ${on ? 'on' : ''}`}
            style={{ '--series-color': s.color }}
            onClick={() => state.toggle(s.id)}
            onDoubleClick={() => state.showOnly(s.id)}
            title={on ? `Ukryj: ${s.label}` : `Pokaż: ${s.label}`}
          >
            <svg width="20" height="10" aria-hidden="true">
              {s.kind === 'area' || s.kind === 'bar'
                ? <rect x="2" y="1" width="16" height="8" rx="2" fill={s.color} fillOpacity={s.kind === 'area' ? 0.35 : 1} />
                : <line x1="2" y1="5" x2="18" y2="5" stroke={s.color} strokeWidth={s.width ?? 2.5} strokeDasharray={s.dash} strokeLinecap="round" />}
            </svg>
            {s.label}
          </button>
        );
      })}
      {state.hiddenCount > 0 && (
        <button type="button" className="series-chip-all" onClick={state.showAll}>Pokaż wszystkie</button>
      )}
    </div>
  );
}
