// app.jsx — root: two ContentPlanApp variants on a DesignCanvas + Tweaks.

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "project":  "Craft Lounge & Chill",
  "month":    "Июнь",
  "year":     2026,
  "fontKey":  "editorial",
  "paletteKey": "ember",
  "density":  "regular",
  "tab":      "cover"
}/*EDITMODE-END*/;

function App() {
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);

  const common = {
    project: t.project, month: t.month, year: t.year,
    density: t.density, fontKey: t.fontKey, paletteKey: t.paletteKey,
    initialTab: t.tab,
  };

  // ContentPlanApp owns its own tab state so we re-key it on tab change to
  // force both variants to the same panel — single source of truth for the
  // comparison view, but each instance still owns its own posts/edits.
  const planKey = `tab=${t.tab}`;

  const W = 1320, H = 820;

  return (
    <>
      <DesignCanvas>
        <DCSection id="variants"
                   title={`Контент-план · ${t.project}`}
                   subtitle={`Editorial system · ${t.month} ${t.year} · 2 направления`}>
          <DCArtboard id="paper" label="A · Paper edition" width={W} height={H}>
            <ContentPlanApp key={'A'+planKey} variant="paper" {...common} />
          </DCArtboard>
          <DCArtboard id="noir"  label="B · Noir edition"  width={W} height={H}>
            <ContentPlanApp key={'B'+planKey} variant="noir"  {...common} />
          </DCArtboard>
        </DCSection>
      </DesignCanvas>

      <TweaksPanel title="Tweaks">
        <TweakSection label="Идентификация">
          <TweakText  label="Проект" value={t.project} onChange={(v) => setTweak('project', v)} />
          <TweakText  label="Месяц"  value={t.month}   onChange={(v) => setTweak('month', v)} />
          <TweakNumber label="Год"   value={t.year}    min={2024} max={2099} step={1}
                       onChange={(v) => setTweak('year', v)} />
        </TweakSection>

        <TweakSection label="Палитра">
          <TweakColor label="Акцент" value={t.paletteKey}
            options={['ember', 'olive', 'azure', 'plum'].map(k => [PALETTES[k].paper, PALETTES[k].noir])}
            onChange={(palArr) => {
              // chip stores the [paper, noir] tuple; map it back to a key.
              const key = Object.keys(PALETTES).find(k => PALETTES[k].paper === palArr[0]) || 'ember';
              setTweak('paletteKey', key);
            }} />
        </TweakSection>

        <TweakSection label="Шрифты">
          <TweakRadio label="Набор" value={t.fontKey}
            options={[
              { value: 'editorial', label: 'Editorial' },
              { value: 'classic',   label: 'Classic' },
              { value: 'modern',    label: 'Modern' },
            ]}
            onChange={(v) => setTweak('fontKey', v)} />
        </TweakSection>

        <TweakSection label="Таблица">
          <TweakRadio label="Плотность" value={t.density}
            options={[
              { value: 'compact', label: 'Compact' },
              { value: 'regular', label: 'Regular' },
              { value: 'comfy',   label: 'Comfy' },
            ]}
            onChange={(v) => setTweak('density', v)} />
        </TweakSection>

        <TweakSection label="Активная страница">
          <TweakSelect label="Вкладка" value={t.tab}
            options={[
              { value: 'cover',    label: '01 · Обложка' },
              { value: 'strategy', label: '02 · Стратегия' },
              { value: 'table',    label: '03 · Таблица' },
              { value: 'calendar', label: '04 · Календарь' },
            ]}
            onChange={(v) => setTweak('tab', v)} />
        </TweakSection>
      </TweaksPanel>
    </>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
