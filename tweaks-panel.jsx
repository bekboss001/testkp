// plan-tabs.jsx — Table + Calendar panels + ContentPlanApp wrapper
// Uses globals exported from plan-app.jsx (makeTheme, DENSITY, helpers …).

const {
  makeTheme, DENSITY, Header, Cover, Strategy, Rule, Tag, SectionHead,
  parseISO, fmtISO, dowMon, fmtDateLong, buildMonthGrid,
  MONTHS_RU_NOM, DOW_SHORT, DOW_FULL, RUBRIC_BY_ID,
} = window;

// ─── PlanTable ─────────────────────────────────────────────────────────────

function PlanTable({ theme, posts, setPosts, rubrics, density, variant }) {
  const D = DENSITY[density] || DENSITY.regular;
  const rootRef = React.useRef(null);
  const [filter, setFilter] = React.useState('all');
  const [editing, setEditing] = React.useState(null); // {id, field}
  const [drag, setDrag] = React.useState(null); // { id, overId, before }

  const sorted = React.useMemo(() => [...posts].sort((a,b) => a.date.localeCompare(b.date)), [posts]);
  const view = filter === 'all' ? sorted : sorted.filter(p => p.rubric === filter);

  // Reordering. Because rows are date-sorted, "reorder" really means: assign
  // the dragged post the dropped row's date (or one day after). We don't
  // re-rank by index — date is the truth.
  const onGripDown = (e, postId) => {
    e.preventDefault(); e.stopPropagation();
    setDrag({ id: postId, overId: null, before: true });
    const move = (ev) => {
      const root = rootRef.current; if (!root) return;
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      if (!el || !root.contains(el)) { setDrag(d => d && { ...d, overId: null }); return; }
      const row = el.closest('[data-row]'); if (!row) return;
      const targetId = row.dataset.row;
      if (targetId === postId) { setDrag(d => d && { ...d, overId: null }); return; }
      const r = row.getBoundingClientRect();
      const before = ev.clientY < r.top + r.height/2;
      setDrag(d => d && { ...d, overId: targetId, before });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setDrag(d => {
        if (d && d.overId) {
          setPosts(prev => {
            const me = prev.find(p => p.id === d.id);
            const tg = prev.find(p => p.id === d.overId);
            if (!me || !tg) return prev;
            const td = parseISO(tg.date);
            if (!d.before) td.setDate(td.getDate() + 1);
            return prev.map(p => p.id === d.id ? { ...p, date: fmtISO(td) } : p);
          });
        }
        return null;
      });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const addRow = () => {
    const last = sorted[sorted.length - 1];
    const next = last ? parseISO(last.date) : new Date(2026, 5, 1);
    next.setDate(next.getDate() + 2);
    const id = 'p' + Math.random().toString(36).slice(2,7);
    setPosts(p => [...p, { id, date: fmtISO(next), rubric: rubrics[0].id, format: 'Reels', title: 'Новая публикация', cta: 'Заполни CTA' }]);
  };
  const delRow = (id) => setPosts(p => p.filter(x => x.id !== id));
  const update = (id, field, val) => setPosts(p => p.map(x => x.id === id ? { ...x, [field]: val } : x));

  const cellPad = `${Math.max(8, D.row/4)}px ${D.padX}px`;

  // Filter chips: all + each rubric
  const filterOpts = [{ id: 'all', name: 'Все', code: '✦' }, ...rubrics];

  return (
    <div ref={rootRef} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div style={{ padding: '18px 26px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, borderBottom: `0.5px solid ${theme.line}`, flex: '0 0 auto' }}>
        <SectionHead theme={theme} num="03" title="Таблица публикаций" caption={`${view.length} из ${posts.length} · фильтр по рубрике`} />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {filterOpts.map(r => {
            const on = filter === r.id;
            return (
              <button key={r.id} onClick={() => setFilter(r.id)}
                style={{
                  border: `0.5px solid ${on ? theme.accent : theme.line}`,
                  background: on ? theme.accent : 'transparent',
                  color: on ? theme.accentText : theme.fgSoft,
                  fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.14em',
                  textTransform: 'uppercase', padding: '5px 9px', cursor: 'pointer',
                  borderRadius: 2, transition: 'all .12s',
                }}>
                <span style={{ opacity: on ? 1 : 0.55, marginRight: 6 }}>{r.code}</span>{r.name}
              </button>
            );
          })}
        </div>
      </div>
      <div style={{ flex: 1, overflow: 'auto' }}>
        <table style={{
          width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed',
          fontFamily: theme.fBody, fontSize: D.fs, color: theme.fg,
        }}>
          <colgroup>
            <col style={{ width: 28 }} />
            <col style={{ width: 40 }} />
            <col style={{ width: 130 }} />
            <col style={{ width: 200 }} />
            <col style={{ width: 100 }} />
            <col />
            <col style={{ width: 34 }} />
          </colgroup>
          <thead>
            <tr style={{ background: theme.band, borderBottom: `0.5px solid ${theme.lineStrong}` }}>
              {['', '#', 'Дата', 'Тема', 'Формат', 'Заголовок / CTA', ''].map((h,i) => (
                <th key={i} style={{
                  textAlign: 'left', padding: cellPad,
                  fontFamily: theme.fMono, fontSize: 9, fontWeight: 500,
                  letterSpacing: '0.18em', textTransform: 'uppercase',
                  color: theme.muted, borderRight: i < 6 ? `0.5px solid ${theme.line}` : 'none',
                  position: 'sticky', top: 0, background: theme.band, zIndex: 1,
                }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.map((p, i) => {
              const rub = rubrics.find(r => r.id === p.rubric) || rubrics[0];
              const dragging = drag && drag.id === p.id;
              const dropAbove = drag && drag.overId === p.id && drag.before;
              const dropBelow = drag && drag.overId === p.id && !drag.before;
              return (
                <tr key={p.id} data-row={p.id}
                  style={{
                    borderBottom: `0.5px solid ${theme.line}`,
                    background: dragging ? (theme.kind==='noir' ? 'rgba(243,237,224,.05)' : 'rgba(26,20,16,.04)') : 'transparent',
                    boxShadow: dropAbove ? `inset 0 2px 0 ${theme.accent}` : dropBelow ? `inset 0 -2px 0 ${theme.accent}` : 'none',
                    opacity: dragging ? 0.55 : 1,
                    transition: 'background .12s',
                  }}>
                  <td onPointerDown={(e) => onGripDown(e, p.id)}
                      style={{ padding: cellPad, cursor: 'grab', color: theme.muted, textAlign: 'center', userSelect: 'none', touchAction: 'none' }} title="Перетащить">
                    <svg width="9" height="13" viewBox="0 0 9 13" fill="currentColor"><circle cx="2" cy="2" r="1.1"/><circle cx="7" cy="2" r="1.1"/><circle cx="2" cy="6.5" r="1.1"/><circle cx="7" cy="6.5" r="1.1"/><circle cx="2" cy="11" r="1.1"/><circle cx="7" cy="11" r="1.1"/></svg>
                  </td>
                  <td style={{ padding: cellPad, fontFamily: theme.fMono, fontSize: 10, color: theme.muted, letterSpacing: '0.08em', borderRight: `0.5px solid ${theme.line}` }}>{String(i+1).padStart(2,'0')}</td>
                  <td style={{ padding: cellPad, fontFamily: theme.fMono, fontSize: 11, color: theme.fg, borderRight: `0.5px solid ${theme.line}`, whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontWeight: 500, letterSpacing: '0.04em' }}>{fmtDateLong(p.date).toUpperCase()}</span>
                      <span style={{ color: theme.muted, fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase' }}>{DOW_SHORT[dowMon(parseISO(p.date))]}</span>
                    </div>
                  </td>
                  <td style={{ padding: cellPad, borderRight: `0.5px solid ${theme.line}` }}>
                    <select value={p.rubric} onChange={(e) => update(p.id, 'rubric', e.target.value)}
                      style={{
                        appearance: 'none', WebkitAppearance: 'none',
                        background: 'transparent', border: 'none',
                        font: 'inherit', fontFamily: theme.fBody, fontSize: D.fs, color: theme.fg,
                        cursor: 'pointer', padding: 0, width: '100%',
                      }}>
                      {rubrics.map(r => <option key={r.id} value={r.id} style={{ background: theme.bg, color: theme.fg }}>{r.code} · {r.name}</option>)}
                    </select>
                  </td>
                  <td style={{ padding: cellPad, borderRight: `0.5px solid ${theme.line}` }}>
                    <Tag theme={theme} tone="line">{p.format}</Tag>
                  </td>
                  <td style={{ padding: cellPad }}>
                    <CellInput theme={theme} value={p.title} onChange={(v) => update(p.id, 'title', v)} D={D} bold />
                    <CellInput theme={theme} value={p.cta} onChange={(v) => update(p.id, 'cta', v)} D={D} muted />
                  </td>
                  <td style={{ padding: cellPad, textAlign: 'center' }}>
                    <button onClick={() => delRow(p.id)}
                      style={{ border: 'none', background: 'transparent', color: theme.muted, cursor: 'pointer', fontSize: 14, opacity: 0.5, padding: 4 }}
                      onMouseEnter={(e) => { e.currentTarget.style.opacity = 1; e.currentTarget.style.color = theme.accent; }}
                      onMouseLeave={(e) => { e.currentTarget.style.opacity = 0.5; e.currentTarget.style.color = theme.muted; }}
                      title="Удалить строку">×</button>
                  </td>
                </tr>
              );
            })}
            <tr>
              <td colSpan={7} style={{ padding: 0 }}>
                <button onClick={addRow}
                  style={{
                    width: '100%', border: 'none',
                    background: 'transparent', color: theme.muted, cursor: 'pointer',
                    padding: `${D.row/2.5}px ${D.padX}px`, textAlign: 'left',
                    fontFamily: theme.fMono, fontSize: 11, letterSpacing: '0.16em',
                    textTransform: 'uppercase',
                    borderBottom: `0.5px solid ${theme.line}`,
                    transition: 'color .12s, background .12s',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = theme.accent; e.currentTarget.style.background = theme.kind==='noir' ? 'rgba(255,106,61,.06)' : 'rgba(196,69,22,.05)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = theme.muted; e.currentTarget.style.background = 'transparent'; }}>
                  + Добавить публикацию
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div style={{ padding: '10px 26px', borderTop: `0.5px solid ${theme.line}`, display: 'flex', justifyContent: 'space-between', fontFamily: theme.fMono, fontSize: 10, letterSpacing: '0.16em', color: theme.muted, textTransform: 'uppercase', flex: '0 0 auto' }}>
        <span>P. 03 — Calendar</span>
        <span>Drag по «⋮» — поменять дату · клик в текст — редактировать</span>
      </div>
    </div>
  );
}

function CellInput({ theme, value, onChange, D, bold, muted }) {
  return (
    <input value={value} onChange={(e) => onChange(e.target.value)}
      style={{
        width: '100%', border: 'none', background: 'transparent',
        font: 'inherit', fontFamily: theme.fBody,
        fontSize: muted ? D.fs - 1 : D.fs,
        fontWeight: bold ? 500 : 400,
        color: muted ? theme.muted : theme.fg,
        padding: '1px 0', outline: 'none',
      }} />
  );
}

// ─── Calendar ──────────────────────────────────────────────────────────────

function CalendarPanel({ theme, posts, setPosts, rubrics, year, variant }) {
  const cells = React.useMemo(() => buildMonthGrid(year, 5), [year]); // 5 = June
  const rootRef = React.useRef(null);
  const [drag, setDrag] = React.useState(null); // { id, mx, my, overIso }

  const byDate = React.useMemo(() => {
    const m = {};
    posts.forEach(p => { (m[p.date] = m[p.date] || []).push(p); });
    return m;
  }, [posts]);

  const onChipDown = (e, postId) => {
    e.preventDefault(); e.stopPropagation();
    setDrag({ id: postId, mx: e.clientX, my: e.clientY, overIso: null });
    const move = (ev) => {
      const root = rootRef.current;
      let overIso = null;
      if (root) {
        const el = document.elementFromPoint(ev.clientX, ev.clientY);
        if (el && root.contains(el)) {
          const cell = el.closest('[data-day]');
          if (cell) overIso = cell.dataset.day;
        }
      }
      setDrag(d => d && { ...d, mx: ev.clientX, my: ev.clientY, overIso });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setDrag(d => {
        if (d && d.overIso) setPosts(prev => prev.map(p => p.id === d.id ? { ...p, date: d.overIso } : p));
        return null;
      });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const addOnDay = (iso) => {
    const id = 'p' + Math.random().toString(36).slice(2,7);
    setPosts(p => [...p, { id, date: iso, rubric: rubrics[0].id, format: 'Reels', title: 'Новая', cta: '—' }]);
  };

  return (
    <div ref={rootRef} style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', position: 'relative' }}>
      <div style={{ padding: '18px 26px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: `0.5px solid ${theme.line}`, flex: '0 0 auto' }}>
        <SectionHead theme={theme} num="04" title="Календарь" caption={`${MONTHS_RU_NOM[5]} ${year} · перетаскивайте посты`} />
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontFamily: theme.fMono, fontSize: 10, color: theme.muted, letterSpacing: '0.16em', textTransform: 'uppercase' }}>
          <span>{posts.length} reels</span>
          <span style={{ color: theme.faint }}>·</span>
          <span>пн → вс</span>
        </div>
      </div>
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)',
        background: theme.band, borderBottom: `0.5px solid ${theme.line}`,
      }}>
        {DOW_FULL.map((d,i) => (
          <div key={i} style={{
            padding: '8px 10px',
            fontFamily: theme.fMono, fontSize: 9, letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: i >= 5 ? theme.accent : theme.muted,
            borderRight: i < 6 ? `0.5px solid ${theme.line}` : 'none',
          }}>{d}</div>
        ))}
      </div>
      <div style={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: 'repeat(7, 1fr)',
        gridTemplateRows: 'repeat(6, 1fr)',
      }}>
        {cells.map((c, i) => {
          const dayPosts = byDate[c.iso] || [];
          const isWeekend = dowMon(c.d) >= 5;
          const isOver = drag && drag.overIso === c.iso;
          const isMonth = c.inMonth;
          return (
            <div key={i} data-day={c.iso}
              style={{
                borderRight: (i % 7) < 6 ? `0.5px solid ${theme.line}` : 'none',
                borderBottom: i < 35 ? `0.5px solid ${theme.line}` : 'none',
                background: isOver ? theme.accent : (isMonth ? 'transparent' : (theme.kind==='noir' ? 'rgba(0,0,0,.3)' : 'rgba(26,20,16,.04)')),
                padding: '6px 8px',
                display: 'flex', flexDirection: 'column', gap: 4,
                position: 'relative', overflow: 'hidden',
                transition: 'background .12s',
              }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{
                  fontFamily: theme.fDisplay,
                  fontWeight: theme.displayWeight,
                  fontSize: 18, lineHeight: 1,
                  color: !isMonth ? theme.faint : isWeekend ? theme.accent : theme.fg,
                  letterSpacing: theme.titleTracking,
                }}>{c.d.getDate()}</span>
                {isMonth && dayPosts.length === 0 && (
                  <button onClick={() => addOnDay(c.iso)} title="Добавить"
                    style={{
                      border: 'none', background: 'transparent',
                      color: isOver ? theme.accentText : theme.muted,
                      opacity: 0, transition: 'opacity .12s',
                      cursor: 'pointer', fontSize: 13, lineHeight: 1, padding: 0,
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = 0.7}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = 0}>+</button>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, flex: 1, minHeight: 0, overflow: 'hidden' }}>
                {dayPosts.map(p => {
                  const rub = rubrics.find(r => r.id === p.rubric) || rubrics[0];
                  const isDragging = drag && drag.id === p.id;
                  return (
                    <div key={p.id} data-chip={p.id}
                      onPointerDown={(e) => onChipDown(e, p.id)}
                      style={{
                        padding: '4px 6px',
                        background: isDragging ? 'transparent' : (isOver ? theme.accentText : (theme.kind==='noir' ? '#28221c' : '#fff8e7')),
                        borderLeft: `2px solid ${theme.accent}`,
                        cursor: isDragging ? 'grabbing' : 'grab',
                        opacity: isDragging ? 0.35 : 1,
                        userSelect: 'none', touchAction: 'none',
                        boxShadow: `0 0.5px 0 ${theme.line}`,
                      }}>
                      <div style={{ fontFamily: theme.fMono, fontSize: 8, letterSpacing: '0.12em', color: theme.muted, textTransform: 'uppercase' }}>{rub.code} · {rub.name}</div>
                      <div style={{ fontFamily: theme.fBody, fontSize: 11, color: theme.fg, fontWeight: 500, lineHeight: 1.2, marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ padding: '10px 26px', borderTop: `0.5px solid ${theme.line}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: '0 0 auto', fontFamily: theme.fMono, fontSize: 10, color: theme.muted, letterSpacing: '0.16em', textTransform: 'uppercase' }}>
        <span>P. 04</span>
        <div style={{ display: 'flex', gap: 14 }}>
          {rubrics.map(r => (
            <span key={r.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 8, height: 2, background: theme.accent, display: 'inline-block' }} />
              {r.name}
            </span>
          ))}
        </div>
      </div>

      {/* Ghost chip following the cursor while dragging */}
      {drag && (() => {
        const p = posts.find(x => x.id === drag.id);
        if (!p) return null;
        const rub = rubrics.find(r => r.id === p.rubric) || rubrics[0];
        return (
          <div style={{
            position: 'fixed', left: drag.mx + 8, top: drag.my + 8,
            pointerEvents: 'none', zIndex: 100,
            padding: '4px 8px',
            background: theme.kind === 'noir' ? '#28221c' : '#fff8e7',
            borderLeft: `2px solid ${theme.accent}`,
            boxShadow: '0 6px 22px rgba(0,0,0,.3)',
            maxWidth: 220,
          }}>
            <div style={{ fontFamily: theme.fMono, fontSize: 8, letterSpacing: '0.12em', color: theme.muted, textTransform: 'uppercase' }}>{rub.code} · {rub.name}</div>
            <div style={{ fontFamily: theme.fBody, fontSize: 11, color: theme.fg, fontWeight: 500, lineHeight: 1.2, marginTop: 1 }}>{p.title}</div>
          </div>
        );
      })()}
    </div>
  );
}

// ─── ContentPlanApp wrapper ────────────────────────────────────────────────

function ContentPlanApp({ variant, project, month, year, density, fontKey, paletteKey, initialTab = 'cover' }) {
  const theme = React.useMemo(() => makeTheme(variant, fontKey, paletteKey), [variant, fontKey, paletteKey]);
  const [tab, setTab] = React.useState(initialTab);
  const [posts, setPosts] = React.useState(window.INITIAL_POSTS);
  const [rubrics] = React.useState(window.INITIAL_RUBRICS);

  return (
    <div style={{
      width: '100%', height: '100%',
      background: theme.bg, color: theme.fg,
      fontFamily: theme.fBody,
      display: 'flex', flexDirection: 'column',
      overflow: 'hidden',
    }}>
      <Header theme={theme} tab={tab} setTab={setTab} project={project} month={`${month} ${year}`} variant={variant} />
      <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {tab === 'cover'    && <Cover    theme={theme} project={project} month={month} year={year} posts={posts} rubrics={rubrics} variant={variant} />}
        {tab === 'strategy' && <Strategy theme={theme} posts={posts} rubrics={rubrics} variant={variant} />}
        {tab === 'table'    && <PlanTable theme={theme} posts={posts} setPosts={setPosts} rubrics={rubrics} density={density} variant={variant} />}
        {tab === 'calendar' && <CalendarPanel theme={theme} posts={posts} setPosts={setPosts} rubrics={rubrics} year={year} variant={variant} />}
      </div>
    </div>
  );
}

Object.assign(window, { ContentPlanApp, PlanTable, CalendarPanel, CellInput });
