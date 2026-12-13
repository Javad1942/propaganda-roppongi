import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { SearchField, SegmentedControl } from 'glisse';
import { Glass, Pill } from './ui';
import { Verify, asset } from './venue';
import { goTo } from './smooth';
import { bottleService, menu, shisha } from './house-data';
import { glasses, makeCounter, makeTable } from './pour';

const yen = n => '¥' + n.toLocaleString('en-US');
// The printed menu prices a run of drinks once. On the page every drink carries its own price.
const rowsOf = group => [...(group.tiers || []).flatMap(tier => tier.items.map(item => ({item, price:tier.price}))),
  ...(group.bottles || []).map(([en,ja,glass,bottle]) => ({item:[en,ja], price:glass, bottle}))];
const sections = menu.map(s => ({...s, groups:s.groups.map(g => ({...g, rows:rowsOf(g)}))}));
const bottles = [...bottleService.groups].sort((a,b) => (b.en === 'Champagne') - (a.en === 'Champagne')).map(g => ({...g, rows:g.bottles.map(([en,ja,price]) => ({item:[en,ja], price}))}));
// What the search looks through: the seven glasses, then the bottles and the shisha
const searched = [...sections, {id:'table', en:'For the table', ja:'テーブルで楽しむ', groups:[...bottles, {en:'Shisha', ja:'シーシャ', rows:shisha.flavours.map(item => ({item, price:shisha.price}))}]}];
const sectionAt = hash => sections.findIndex(s => '#' + s.id === hash);
const prices = list => { const all = list.map(r => r.price); return [Math.min(...all), Math.max(...all)]; };
const top = node => node.getBoundingClientRect().top + scrollY;

// Runs one of the two lit scenes and says when the still picture has to stand in for it.
function useScene(make, options, active) {
  const canvas = useRef(null), scene = useRef(null);
  const [state,setState] = useState('waiting');
  useEffect(() => {
    let live = true;
    const flat = () => { if (!live) return; scene.current?.destroy(); scene.current = null; setState('flat'); };
    if (navigator.connection?.saveData) return void flat();
    const begin = () => { try { scene.current = make({canvas:canvas.current, root:asset('counter/'), first:active, onFail:flat, onReady:() => live && setState('lit'), ...options()}); } catch { flat(); } };
    // The second scene waits until it is nearly on screen
    const near = typeof IntersectionObserver === 'function' ? new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { near.disconnect(); begin(); } }, {rootMargin:'700px'}) : null;
    if (near) near.observe(canvas.current); else begin();
    return () => { live = false; near?.disconnect(); scene.current?.destroy(); scene.current = null; };
  }, []);
  useEffect(() => { scene.current?.select(active); }, [active]);
  return {canvas, scene, state};
}

function Row({v, row}) {
  const {t,ja} = v, {item,price,bottle} = row;
  return <li>
    <span className="drink">{ja ? item[1] : item[0]}{item[2] && <small>{ja ? item[3] : item[2]}</small>}</span>
    <span className="cost">{bottle && <small>{t('Glass','グラス')}</small>}{yen(price)}{bottle && <><small>{t('Bottle','ボトル')}</small>{yen(bottle)}</>}</span>
  </li>;
}
function Groups({v, groups}) {
  return <div className="menu-groups">
    {groups.map((g,n) => <div className="menu-group" key={g.en} style={{'--wait':Math.round(130 * (1 - Math.pow(.62, n))) + 'ms'}}>
      <h3>{v.ja ? g.ja : g.en}</h3>
      <ul>{g.rows.map(row => <Row key={row.item[0]} v={v} row={row}/>)}</ul>
    </div>)}
  </div>;
}

function TableService({v}) {
  const {t,ja} = v;
  const [pick,setPick] = useState(() => location.hash === '#shisha' ? 1 : 0);
  const {canvas,state} = useScene(makeTable, () => ({}), pick);
  useEffect(() => {
    const route = () => { if (location.hash === '#shisha') setPick(1); if (location.hash === '#table') setPick(0); };
    addEventListener('hashchange', route);
    return () => removeEventListener('hashchange', route);
  }, []);
  return <section id="table" className="table-service" aria-labelledby="table-title">
    <div className={'table-stage scene-' + state} data-pick={pick}>
      {state === 'flat' && <img src={asset('counter/table-full.webp')} alt="" width="2000" height="1120" loading="lazy"/>}
      <canvas ref={canvas} aria-hidden="true"/>
    </div>
    <div className="shell table-copy">
      <h2 id="table-title">{t('For the table','テーブルで楽しむ')}</h2>
      <SegmentedControl size="lg" className="table-pick" aria-label={t('Bottles or shisha','ボトルまたはシーシャ')} value={String(pick)} onValueChange={x => setPick(Number(x))}
        items={[{value:'0', label:t('Bottles','ボトル')}, {value:'1', label:t('Shisha','シーシャ')}]}/>
    </div>
    <div className="shell table-body" key={pick}>
      {pick === 0 ? <>
        <p className="table-note">{t(`Bottles for your table. A ${bottleService.service}% service charge is added to the price.`,`ボトルの料金には、別途サービス料${bottleService.service}%がかかります。`)}</p>
        <Groups v={v} groups={bottles}/>
      </> : <>
        <p className="table-note"><b>{yen(shisha.price)}</b> {t(`Pick one of ${shisha.flavours.length} flavours.`,`${shisha.flavours.length}種類のフレーバーからお選びください。`)}</p>
        <ul className="flavours">{shisha.flavours.map(([en,jp,what,whatJa]) => <li key={en}>{ja ? jp : en}{what && <small>{ja ? whatJa : what}</small>}</li>)}</ul>
      </>}
      <Verify v={v}/>
    </div>
  </section>;
}

export default function MenuPage({v}) {
  const {t,ja} = v;
  const name = s => ja ? s.ja : s.en;
  const [active,setActive] = useState(() => Math.max(0, sectionAt(location.hash)));
  const [moved,setMoved] = useState(false);
  const [query,setQuery] = useState('');
  const [stuck,setStuck] = useState(false), [atTable,setAtTable] = useState(false);
  const stage = useRef(null), rail = useRef(null), bar = useRef(null), body = useRef(null), chips = useRef(null);
  const {canvas,scene,state} = useScene(makeCounter, () => ({rail:rail.current}), active);
  const section = sections[active], list = section.groups.flatMap(g => g.rows), [low,high] = prices(list), next = sections[active + 1];

  function choose(i, how) {
    if (i < 0) return;
    setActive(i); setMoved(true); setQuery('');
    history.replaceState(history.state, '', '#' + sections[i].id);
    if (how === 'stage') goTo(0);
    if (how === 'list') requestAnimationFrame(() => goTo(top(body.current) - bar.current.getBoundingClientRect().height - parseFloat(getComputedStyle(bar.current).top) + 2));
  }
  useEffect(() => {
    const route = () => { const i = sectionAt(location.hash); if (i >= 0) { setActive(i); setMoved(true); } };
    const swipe = e => choose(e.detail);
    const sync = () => {
      setStuck(bar.current.getBoundingClientRect().top <= parseFloat(getComputedStyle(bar.current).top) + 1);
      setAtTable(document.getElementById('table').getBoundingClientRect().top < innerHeight * .4);
    };
    const node = stage.current;
    addEventListener('hashchange', route); addEventListener('scroll', sync, {passive:true}); addEventListener('resize', sync); node.addEventListener('glass', swipe); sync();
    return () => { removeEventListener('hashchange', route); removeEventListener('scroll', sync); removeEventListener('resize', sync); node.removeEventListener('glass', swipe); };
  }, []);
  useLayoutEffect(() => {   // keep the current chip in sight
    const track = chips.current, chip = track?.children[atTable ? sections.length : active];
    if (chip) track.scrollTo({left:chip.offsetLeft - (track.clientWidth - chip.offsetWidth) / 2, behavior:'auto'});
  }, [active, atTable, ja]);

  // Further down the page (and on phones, where the field slides under the header) searching starts back at the bar
  function toBar() {
    const at = top(stage.current) + stage.current.offsetHeight - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--mast'));
    if (scrollY > at + 4) goTo(at, true);
  }
  function search(text) { setQuery(text); if (text) toBar(); }

  const q = query.trim().toLowerCase();
  const hit = ({item}) => item.some(x => typeof x === 'string' && x.toLowerCase().includes(q));
  const results = q ? searched.map(s => ({...s, groups:s.groups.map(g => ({...g, rows:g.rows.filter(hit)})).filter(g => g.rows.length)})).filter(s => s.groups.length) : [];
  const found = results.reduce((n,s) => n + s.groups.reduce((m,g) => m + g.rows.length, 0), 0);
  const pick = (e,i,how) => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); choose(i, how); };

  return <>
    <section className="counter" aria-labelledby="page-title">
      <div ref={stage} className={'counter-stage scene-' + state} style={{'--at':glasses[active]}}>
        {state === 'flat' && <img className="counter-still" src={asset('counter/full.webp')} alt="" width="2400" height="1008"/>}
        <canvas ref={canvas} aria-hidden="true"/>
        <nav className="glass-rail" aria-label={t('Choose a glass','グラスを選ぶ')}><div ref={rail} className="glass-track">
          {sections.map((s,i) => <a key={s.id} href={'#' + s.id} draggable="false" style={{left:glasses[i] * 100 + '%'}} aria-current={i === active ? 'true' : undefined} onClick={e => pick(e, i)}
            onPointerEnter={e => e.pointerType === 'mouse' && scene.current?.hover(i)} onPointerLeave={() => scene.current?.hover(-1)} onFocus={e => { if (e.target.matches(':focus-visible')) scene.current?.hover(i); }} onBlur={() => scene.current?.hover(-1)}><span>{name(s)}</span></a>)}
        </div></nav>
      </div>
      <div className="shell counter-title">
        <h1 id="page-title">{t('What are you having?','今夜は何を飲む？')}</h1>
        <p>{t('Pick a glass and see what goes in it.','グラスを選ぶとメニューが開きます。')}</p>
      </div>
    </section>
    <div ref={bar} className={'menu-bar' + (stuck ? ' stuck' : '')}>
      <div className="shell menu-bar-row">
        <nav className="chips" aria-label={t('Menu sections','メニューの分類')}>
          <Glass className="chips-glass"><div ref={chips} className="chips-track">
            {sections.map((s,i) => <a key={s.id} href={'#' + s.id} aria-current={!q && !atTable && i === active ? 'true' : undefined} onClick={e => pick(e, i, 'list')}>{name(s)}</a>)}
            <a href="#table" aria-current={!q && atTable ? 'true' : undefined}>{t('For the table','テーブルで楽しむ')}</a>
          </div></Glass>
        </nav>
        <a className="line-link to-table" href="#table">{t('Champagne, bottles and shisha','シャンパン・ボトル・シーシャ')}<ArrowDown/></a>
        <SearchField className="search" size="lg" clearable={false} value={query} onValueChange={search} onFocus={() => innerWidth <= 700 && toBar()} enterKeyHint="search"
          aria-label={t('Find a drink','ドリンクを探す')} placeholder={t('Find a drink','ドリンクを探す')} autoComplete="off" spellCheck={false}/>
      </div>
    </div>
    <p className="sr" role="status" aria-live="polite">{q ? t(found + ' found', found + '件見つかりました') : moved ? t(`${section.en}, ${list.length} drinks`,`${section.ja}、${list.length}種類`) : ''}</p>
    <div ref={body} className="shell menu-body">
      {!q && <section key={section.id} className={'menu-section' + (moved ? ' served' : '')} aria-labelledby="section-title">
        <header>
          <h2 id="section-title">{name(section)}</h2>
          <p>{t(`${list.length} drinks`,`${list.length}種類`)}<br/>{low === high ? yen(low) : t(`${yen(low)} to ${yen(high)}`,`${yen(low)}〜${yen(high)}`)}</p>
        </header>
        <Groups v={v} groups={section.groups}/>
      </section>}
      {results.map(s => <section key={s.id} className="menu-section" aria-labelledby={s.id + '-found'}>
        <header><h2 id={s.id + '-found'}>{name(s)}</h2></header>
        <Groups v={v} groups={s.groups}/>
      </section>)}
      {q && !found && <div className="empty">
        <p>{t('No drink by that name on the printed menu. Ask at the bar.','メニューに該当するドリンクがありません。お気軽にスタッフにお尋ねください。')}</p>
        <Pill onClick={() => search('')}>{t('Back to the counter','カウンターに戻る')}</Pill>
      </div>}
      {!q && <footer className="menu-next">
        {next ? <Pill onClick={() => choose(active + 1, 'stage')}>{t('Next glass: ','次のグラス: ')}{name(next)}<ArrowRight/></Pill>
          : <Pill href="#table">{t('For the table','テーブルで楽しむ')}<ArrowRight/></Pill>}
        <Verify v={v}/>
      </footer>}
    </div>
    <TableService v={v}/>
  </>;
}
