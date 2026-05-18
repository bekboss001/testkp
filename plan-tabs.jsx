// plan-app.jsx
// Content-plan editor with two editorial variants (paper / noir).
// Tabs: Обложка · Стратегия · Таблица · Календарь.
// Drag rows in the table, drag chips between days in calendar.
// Add/delete rows. Filters by rubric. State is per-instance so the two
// variants on the design canvas stay independent.

const { useState, useRef, useMemo, useEffect, useCallback } = React;

// ─── Theme builders ────────────────────────────────────────────────────────

const FONT_SETS = {
  editorial: {
    fDisplay: '"DM Serif Display", Georgia, serif',
    fBody:    'Inter, system-ui, sans-serif',
    fMono:    '"JetBrains Mono", ui-monospace, Menlo, monospace',
    displayWeight: 400,
    displayStyle:  'normal',
    titleTracking: '-0.02em',
  },
  classic: {
    fDisplay: '"Playfair Display", Georgia, serif',
    fBody:    '"Source Serif 4", Georgia, serif',
    fMono:    '"IBM Plex Mono", ui-monospace, Menlo, monospace',
    displayWeight: 700,
    displayStyle:  'normal',
    titleTracking: '-0.01em',
  },
  modern: {
    fDisplay: '"Space Grotesk", Inter, sans-serif',
    fBody:    'Inter, system-ui, sans-serif',
    fMono:    '"JetBrains Mono", ui-monospace, Menlo, monospace',
    displayWeight: 600,
    displayStyle:  'normal',
    titleTracking: '-0.03em',
  },
};

const PALETTES = {
  // each entry has both a paper-friendly accent and a brighter noir version
  ember:  { paper: '#c44516', noir: '#ff6a3d', name: 'Ember' },
  olive:  { paper: '#5b6b2c', noir: '#c1d35a', name: 'Olive' },
  azure:  { paper: '#1f5fbf', noir: '#6ec5ff', name: 'Azure' },
  plum:   { paper: '#6f3aa8', noir: '#d09dff', name: 'Plum' },
};

function makeTheme(variant, fontKey, paletteKey) {
  const fonts = FONT_SETS[fontKey] || FONT_SETS.editorial;
  const pal   = PALETTES[paletteKey] || PALETTES.ember;
  const accent = variant === 'noir' ? pal.noir : pal.paper;
  if (variant === 'noir') {
    return {
      kind: 'noir',
      bg:   '#141210',
      panel:'#1a1714',
      band: '#0d0b09',
      fg:   '#f3ede0',
      fgSoft: '#e6dfd0',
      muted:'#8a8170',
      faint:'rgba(243,237,224,.42)',
      line: 'rgba(243,237,224,0.16)',
      lineStrong: 'rgba(243,237,224,0.36)',
      accent,
      accentText: '#141210',
      tickerBg: '#1a1714',
      ...fonts,
    };
  }
  return {
    kind: 'paper',
    bg:   '#f1ead8',
    panel:'#f8f2e1',
    band: '#ebe2cb',
    fg:   '#1a1410',
    fgSoft: '#2a2218',
    muted:'#74684f',
    faint:'rgba(26,20,16,.45)',
    line: 'rgba(26,20,16,0.16)',
    lineStrong: 'rgba(26,20,16,0.4)',
    accent,
    accentText: '#fffaf0',
    tickerBg: '#1a1410',
    ...fonts,
  };
}

const DENSITY = {
  compact: { row: 34, fs: 12, padX: 10, gap: 6 },
  regular: { row: 44, fs: 13, padX: 14, gap: 10 },
  comfy:   { row: 56, fs: 14, padX: 18, gap: 14 },
};

// ─── Date helpers ──────────────────────────────────────────────────────────

const MONTHS_RU = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const MONTHS_RU_NOM = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const DOW_SHORT = ['пн','вт','ср','чт','пт','сб','вс'];
const DOW_FULL  = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];

function parseISO(s) { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); }
function fmtISO(d)   { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function dowMon(d)   { return (d.getDay() + 6) % 7; } // mon=0 .. sun=6
function fmtDateLong(s) {
  const d = parseISO(s);
  return `${d.getDate()} ${MONTHS_RU[d.getMonth()]}`;
}
function buildMonthGrid(year, monthIdx) {
  // 6 rows × 7 cols, monday-first
  const first = new Date(year, monthIdx, 1);
  const start = new Date(year, monthIdx, 1 - dowMon(first));
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    cells.push({ d, iso: fmtISO(d), inMonth: d.getMonth() === monthIdx });
  }
  return cells;
}

// ─── Drag manager ──────────────────────────────────────────────────────────
// Two flavours used here: reorder rows in the table, move chips between days.
// Both rely on elementFromPoint + a root scope so dragging in one artboard
// can't accidentally drop into the other one.

function usePointerDrag() {
  return useCallback(({ onMove, onEnd, onStart }) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    onStart && onStart(e);
    const move = (ev) => onMove && onMove(ev);
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      onEnd && onEnd(ev);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }, []);
}

// ─── Tiny atoms ────────────────────────────────────────────────────────────

function Tag({ theme, children, tone = 'soft', style }) {
  const base = {
    display: 'inline-flex', alignItems: 'center', gap: 4,
    fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.08em',
    textTransform: 'uppercase', padding: '3px 7px', borderRadius: 2,
    lineHeight: 1, whiteSpace: 'nowrap',
  };
  const tones = {
    soft: { background: theme.kind === 'noir' ? 'rgba(243,237,224,.08)' : 'rgba(26,20,16,.06)', color: theme.fgSoft },
    line: { border: `0.5px solid ${theme.lineStrong}`, color: theme.fgSoft },
    accent: { background: theme.accent, color: theme.accentText },
  };
  return <span style={{ ...base, ...tones[tone], ...style }}>{children}</span>;
}

function Rule({ theme, style }) {
  return <div style={{ height: 1, background: theme.line, ...style }} />;
}

// Ribbed reel placeholder
function ReelStill({ theme, label, big }) {
  const stripes = theme.kind === 'noir'
    ? 'repeating-linear-gradient(135deg, rgba(243,237,224,.05) 0 6px, transparent 6px 12px)'
    : 'repeating-linear-gradient(135deg, rgba(26,20,16,.06) 0 6px, transparent 6px 12px)';
  return (
    <div style={{
      aspectRatio: '9/16',
      background: theme.kind === 'noir' ? '#221d18' : '#e2d6b6',
      backgroundImage: stripes,
      border: `0.5px solid ${theme.line}`,
      position: 'relative',
      overflow: 'hidden',
      fontFamily: theme.fMono, fontSize: big ? 11 : 9,
      color: theme.muted,
    }}>
      <div style={{ position: 'absolute', top: 6, left: 8, letterSpacing: '0.1em' }}>{label}</div>
      <div style={{ position: 'absolute', bottom: 6, right: 8, letterSpacing: '0.1em' }}>9:16</div>
    </div>
  );
}

// ─── Header tab bar ────────────────────────────────────────────────────────

const TABS = [
  { key: 'cover',    label: 'Обложка',  num: '01' },
  { key: 'strategy', label: 'Стратегия', num: '02' },
  { key: 'table',    label: 'Таблица',   num: '03' },
  { key: 'calendar', label: 'Календарь', num: '04' },
];

function Header({ theme, tab, setTab, project, month, variant }) {
  const isNoir = variant === 'noir';
  return (
    <div style={{
      display: 'flex', alignItems: 'stretch',
      borderBottom: `0.5px solid ${theme.line}`,
      background: theme.panel,
      flex: '0 0 auto',
    }}>
      <div style={{
        padding: '14px 22px', borderRight: `0.5px solid ${theme.line}`,
        minWidth: 230, display: 'flex', flexDirection: 'column', justifyContent: 'center',
      }}>
        <div style={{
          fontFamily: theme.fMono, fontSize: 9, letterSpacing: '0.18em',
          textTransform: 'uppercase', color: theme.muted,
        }}>{isNoir ? 'Edition · Noir' : 'Edition · Paper'}</div>
        <div style={{
          fontFamily: theme.fDisplay, fontSize: 17,
          fontWeight: theme.displayWeight, color: theme.fg,
          letterSpacing: theme.titleTracking, marginTop: 1,
        }}>{project}</div>
      </div>
      <div style={{ flex: 1, display: 'flex' }}>
        {TABS.map(t => {
          const active = t.key === tab;
          return (
            <button key={t.key} onClick={() => setTab(t.key)}
              style={{
                flex: 1, border: 'none', background: 'transparent',
                color: active ? theme.fg : theme.muted, cursor: 'pointer',
                padding: '14px 16px', textAlign: 'left',
                borderRight: `0.5px solid ${theme.line}`,
                fontFamily: theme.fBody,
                position: 'relative',
                transition: 'color .15s, background .15s',
                background: active ? (theme.kind==='noir' ? 'rgba(243,237,224,.04)' : 'rgba(26,20,16,.04)') : 'transparent',
              }}>
              <div style={{ fontFamily: theme.fMono, fontSize: 9, letterSpacing: '0.18em', color: active ? theme.accent : theme.muted }}>{t.num}</div>
              <div style={{ fontSize: 14, fontWeight: 500, marginTop: 2 }}>{t.label}</div>
              {active && <div style={{ position: 'absolute', left: 0, right: 0, bottom: -1, height: 2, background: theme.accent }} />}
            </button>
          );
        })}
      </div>
      <div style={{
        padding: '14px 22px', display: 'flex', alignItems: 'center', gap: 10,
        fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.14em',
        color: theme.muted, textTransform: 'uppercase',
      }}>
        <span>{month}</span>
        <span style={{ color: theme.accent }}>●</span>
        <span>Instagram · Reels</span>
      </div>
    </div>
  );
}

// ─── Cover panel ───────────────────────────────────────────────────────────

function Cover({ theme, project, month, year, posts, rubrics, variant }) {
  return variant === 'noir'
    ? <CoverNoir theme={theme} project={project} month={month} year={year} posts={posts} rubrics={rubrics} />
    : <CoverPaper theme={theme} project={project} month={month} year={year} posts={posts} rubrics={rubrics} />;
}

function CoverPaper({ theme, project, month, year, posts, rubrics }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 0, height: '100%' }}>
      <div style={{ padding: '36px 40px 28px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderRight: `0.5px solid ${theme.line}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.22em', color: theme.muted, textTransform: 'uppercase' }}>Craft Lounge & Chill</div>
            <Rule theme={theme} style={{ width: 36, marginTop: 8 }} />
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.18em', color: theme.muted }}>{`ISSUE 06 — VOL. ${String(year).slice(-2)}`}</div>
            <div style={{ fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.18em', color: theme.muted, marginTop: 3 }}>Internal · Content Plan</div>
          </div>
        </div>
        <div>
          <div style={{
            fontFamily: theme.fDisplay,
            fontWeight: theme.displayWeight,
            fontSize: 116,
            lineHeight: 0.88,
            letterSpacing: theme.titleTracking,
            color: theme.fg,
          }}>
            Контент-<br/>план<br/>
            <span style={{ color: theme.accent, fontStyle: 'italic' }}>{month}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 24, fontFamily: theme.fMono, fontSize: 11, letterSpacing: '0.12em', color: theme.fgSoft, textTransform: 'uppercase' }}>
            <span><span style={{ color: theme.accent, fontWeight: 600 }}>{posts.length}</span> reels</span>
            <span style={{ color: theme.faint }}>·</span>
            <span><span style={{ color: theme.accent, fontWeight: 600 }}>{rubrics.length}</span> рубрик</span>
            <span style={{ color: theme.faint }}>·</span>
            <span>1 канал</span>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontFamily: theme.fMono, fontSize: 9, letterSpacing: '0.18em', color: theme.muted, textTransform: 'uppercase' }}>
          <span>Craft-lounge-and-chill</span>
          <span>P. 01</span>
        </div>
      </div>
      <div style={{ padding: '28px 30px 28px 30px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: theme.muted }}>Editorial snapshot</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10 }}>
          <ReelStill theme={theme} label="01 · ATMOSFERA" />
          <ReelStill theme={theme} label="02 · BARISTA" big />
          <ReelStill theme={theme} label="03 · MENU" />
        </div>
        <Rule theme={theme} />
        <div style={{ fontFamily: theme.fBody, fontSize: 13, lineHeight: 1.55, color: theme.fgSoft }}>
          Лаунж-бар в формате <em>«ужин, который не торопится»</em>. Контент — про свет, текстуру, крафт и людей. Тихий тон, медленные движения, длинные смены света.
        </div>
        <Rule theme={theme} />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.14em', color: theme.muted, textTransform: 'uppercase' }}>
          <span>Tone</span><span style={{ color: theme.fg }}>Slow · Warm · Tactile</span>
        </div>
      </div>
    </div>
  );
}

function CoverNoir({ theme, project, month, year, posts, rubrics }) {
  const tickerText = `${project.toUpperCase()} — ${month.toUpperCase()} ${year} — REELS — INSTAGRAM — `;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Ticker theme={theme} text={tickerText} />
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 0 }}>
        <div style={{ padding: '32px 40px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', borderRight: `0.5px solid ${theme.line}` }}>
          <div style={{ fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.22em', color: theme.accent, textTransform: 'uppercase' }}>Внутренний документ / №06</div>
          <div>
            <div style={{
              fontFamily: theme.fDisplay,
              fontWeight: theme.displayWeight,
              fontSize: 130, lineHeight: 0.86,
              letterSpacing: theme.titleTracking,
              color: theme.fg,
            }}>
              CONTENT<br/>
              <span style={{ color: theme.accent }}>PLAN /</span><br/>
              06.{String(year).slice(-2)}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 32 }}>
            <Stat theme={theme} num={posts.length}  label="Reels" />
            <Stat theme={theme} num={rubrics.length} label="Рубрик" />
            <Stat theme={theme} num="4"               label="Pillars" />
            <Stat theme={theme} num="∞"               label="Вечеров" />
          </div>
        </div>
        <div style={{ padding: '32px 30px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.22em', color: theme.muted, textTransform: 'uppercase' }}>Snapshot</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <ReelStill theme={theme} label="01 · ATMOSFERA" big />
            <ReelStill theme={theme} label="02 · BARISTA" big />
          </div>
          <Rule theme={theme} />
          <div style={{ fontFamily: theme.fBody, fontSize: 13, lineHeight: 1.55, color: theme.fgSoft }}>
            Контент работает после захода солнца. Кадр должен пахнуть дымом, виски и Sade.
          </div>
          <Rule theme={theme} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.14em', color: theme.muted, textTransform: 'uppercase' }}>
            <span>Tone</span><span style={{ color: theme.accent }}>Smoky · Slow · Loud</span>
          </div>
        </div>
      </div>
      <Ticker theme={theme} text={tickerText} reverse />
    </div>
  );
}

function Stat({ theme, num, label }) {
  return (
    <div>
      <div style={{ fontFamily: theme.fDisplay, fontSize: 56, lineHeight: 1, color: theme.fg }}>{num}</div>
      <div style={{ fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.22em', color: theme.muted, textTransform: 'uppercase', marginTop: 4 }}>{label}</div>
    </div>
  );
}

function Ticker({ theme, text, reverse }) {
  const phrase = (text + '★ ').repeat(8);
  return (
    <div style={{
      background: theme.accent,
      color: theme.accentText,
      padding: '8px 0',
      overflow: 'hidden',
      whiteSpace: 'nowrap',
      fontFamily: theme.fMono, fontSize: 11, letterSpacing: '0.18em', fontWeight: 600,
      borderTop: `0.5px solid ${theme.line}`, borderBottom: `0.5px solid ${theme.line}`,
    }}>
      <div style={{
        display: 'inline-block',
        animation: `${reverse ? 'tickerR' : 'tickerL'} 90s linear infinite`,
      }}>
        {phrase}
      </div>
      <style>{`
        @keyframes tickerL { from { transform: translateX(0) } to { transform: translateX(-50%) } }
        @keyframes tickerR { from { transform: translateX(-50%) } to { transform: translateX(0) } }
      `}</style>
    </div>
  );
}

// ─── Strategy panel ────────────────────────────────────────────────────────

function Strategy({ theme, posts, rubrics, variant }) {
  const pillars = window.INITIAL_PILLARS;
  const isNoir = variant === 'noir';
  const counts = useMemo(() => {
    const m = {};
    rubrics.forEach(r => m[r.id] = 0);
    posts.forEach(p => { if (m[p.rubric] != null) m[p.rubric]++; });
    return m;
  }, [posts, rubrics]);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0, height: '100%' }}>
      <div style={{ padding: '28px 32px', borderRight: `0.5px solid ${theme.line}`, display: 'flex', flexDirection: 'column', gap: 16, overflow: 'hidden' }}>
        <SectionHead theme={theme} num="01" title="Направления" caption="Content pillars · доля в месяце" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {pillars.map((p, i) => (
            <div key={p.tag}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span style={{ fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.18em', color: theme.muted }}>{String(i+1).padStart(2,'0')}</span>
                  <span style={{ fontFamily: theme.fDisplay, fontSize: 26, color: theme.fg, fontWeight: theme.displayWeight, letterSpacing: theme.titleTracking }}>{p.tag}</span>
                </div>
                <span style={{ fontFamily: theme.fMono, fontSize: 14, color: theme.accent, fontWeight: 600 }}>{p.pct}%</span>
              </div>
              <div style={{ marginTop: 6, height: isNoir ? 2 : 1, background: theme.line, position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${p.pct}%`, background: theme.accent }} />
              </div>
              <div style={{ fontFamily: theme.fBody, fontSize: 12, color: theme.muted, marginTop: 5 }}>{p.blurb}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 'auto', fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.16em', color: theme.faint, textTransform: 'uppercase' }}>
          Каждая публикация ↦ один pillar
        </div>
      </div>
      <div style={{ padding: '28px 32px', display: 'flex', flexDirection: 'column', gap: 16, overflow: 'hidden' }}>
        <SectionHead theme={theme} num="02" title="Типы контента" caption="Только Reels · 5 рубрик" />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {rubrics.map((r, i) => (
            <div key={r.id} style={{
              display: 'grid', gridTemplateColumns: '40px 1fr 60px',
              gap: 14, alignItems: 'center',
              padding: '14px 0',
              borderTop: i === 0 ? `0.5px solid ${theme.lineStrong}` : `0.5px solid ${theme.line}`,
              borderBottom: i === rubrics.length-1 ? `0.5px solid ${theme.lineStrong}` : 'none',
            }}>
              <div style={{ fontFamily: theme.fDisplay, fontSize: 32, color: theme.accent, fontWeight: theme.displayWeight, letterSpacing: theme.titleTracking, lineHeight: 1 }}>{r.code}</div>
              <div>
                <div style={{ fontFamily: theme.fDisplay, fontSize: 22, color: theme.fg, fontWeight: theme.displayWeight, letterSpacing: theme.titleTracking, lineHeight: 1.05 }}>{r.name}</div>
                <div style={{ fontFamily: theme.fBody, fontSize: 12, color: theme.muted, marginTop: 3 }}>{r.desc}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontFamily: theme.fMono, fontSize: 11, color: theme.muted, letterSpacing: '0.12em' }}>×</div>
                <div style={{ fontFamily: theme.fDisplay, fontSize: 28, color: theme.fg, fontWeight: theme.displayWeight, lineHeight: 1 }}>{counts[r.id]}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.16em', color: theme.muted, textTransform: 'uppercase' }}>
          <span>Всего</span>
          <span style={{ color: theme.accent }}>{posts.length} reels / мес.</span>
        </div>
      </div>
    </div>
  );
}

function SectionHead({ theme, num, title, caption }) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <span style={{ fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.22em', color: theme.muted }}>{num}</span>
        <span style={{ fontFamily: theme.fDisplay, fontSize: 30, color: theme.fg, fontWeight: theme.displayWeight, letterSpacing: theme.titleTracking, lineHeight: 1 }}>{title}</span>
      </div>
      <div style={{ fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.18em', color: theme.muted, textTransform: 'uppercase', marginTop: 4 }}>{caption}</div>
    </div>
  );
}

Object.assign(window, {
  makeTheme, FONT_SETS, PALETTES, DENSITY,
  Header, Cover, Strategy, SectionHead, Rule, Tag, ReelStill, Ticker,
  parseISO, fmtISO, dowMon, fmtDateLong, buildMonthGrid,
  MONTHS_RU, MONTHS_RU_NOM, DOW_SHORT, DOW_FULL,
  usePointerDrag, TABS,
});
