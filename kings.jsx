import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { SegmentedControl } from 'glisse';
import { Pill } from './ui';
import { asset } from './venue';
import { useData } from './data';

// Shot Kings: the bar's three boards, as they hang by the counter. This month's race, each month's winner
// this year, and the names that stay on the wall for good. Everything comes from kings.json, which the
// admin edits; nothing here is worked out from anything else, so the page never claims more than the boards.

const fmt = n => n.toLocaleString('en-US');
const MONTHS = [['Jan','1月'],['Feb','2月'],['Mar','3月'],['Apr','4月'],['May','5月'],['Jun','6月'],['Jul','7月'],['Aug','8月'],['Sep','9月'],['Oct','10月'],['Nov','11月'],['Dec','12月']];
const FULL = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const monthOf = iso => Number(iso.slice(5, 7)) - 1;
const dayOf = (iso, ja) => { const [y, m, d] = iso.split('-').map(Number); return ja ? `${m}月${d}日` : `${d} ${FULL[m - 1].slice(0, 3)} ${y}`; };

// 正 is how a Japanese bar keeps count: five strokes, five shots. The leader's count is written out that way.
const STROKES = ['M3 3.5 17 3', 'M10 3.2 10 17', 'M10.2 10 15.5 10.2', 'M5 10.5 5.2 17', 'M2 17.2 18 16.8'];
function Tally({count, label}) {
  const full = Math.floor(count / 5), rest = count % 5;
  const glyphs = Array.from({length: full + (rest ? 1 : 0)}, (_, i) => i < full ? 5 : rest);
  return <svg className="tally-marks" viewBox={`0 0 ${Math.min(glyphs.length, 10) * 22} ${Math.ceil(glyphs.length / 10) * 22}`} role="img" aria-label={label}>
    {glyphs.map((n, i) => <g key={i} transform={`translate(${i % 10 * 22 + 1} ${Math.floor(i / 10) * 22 + 1}) rotate(${(i * 37 % 7) - 3} 10 10)`} style={{'--i': i}}>
      {STROKES.slice(0, n).map((d, k) => <path key={k} d={d} pathLength="1" style={{'--k': k}}/>)}
    </g>)}
  </svg>;
}

// The leader stands on the left with the crown; the board itself on the right.
function Leader({kicker, name, count, unit, note, tally, crown = true}) {
  return <div className="leader">
    {crown && <img className="crown" src={asset('kings/crown.webp')} alt="" width="514" height="452"/>}
    <p className="leader-kicker">{kicker}</p>
    <p className="leader-name">{name}</p>
    <p className="leader-count"><b>{fmt(count)}</b> {unit}</p>
    {tally}
    {note && <p className="leader-note">{note}</p>}
  </div>;
}

function Rows({rows, top, t, unit}) {
  return <ol className="board-rows">
    {rows.map(([place, name, count, extra], i) => <li key={name + i} className={i === 0 ? 'first' : ''}>
      <span className="row-place">{place}</span>
      <span className="row-name">{name}{extra && <small>{extra}</small>}</span>
      <span className="row-count">{count == null ? <span className="none">{t('No record', '記録なし')}</span> : fmt(count)}{count != null && unit && <small>{unit}</small>}</span>
      {count != null && <span className="row-bar" aria-hidden="true"><i style={{'--w': count / top}}/></span>}
    </li>)}
  </ol>;
}

function Month({data, v}) {
  const {t, ja} = v;
  const m = data.month, rows = m.rows;
  const [name, count] = rows[0];
  const month = ja ? MONTHS[monthOf(m.month)][1] : FULL[monthOf(m.month)];
  return <div className="board-body">
    <Leader kicker={t(`${month}’s leader`, `${month}のトップ`)} name={name} count={count} unit={t('shots', '杯')}
      tally={<Tally count={count} label={t(`${count} shots, written as tally marks`, `${count}杯（正の字）`)}/>}
      note={t('Each 正 is five shots, the way the bar keeps count.', '正の字ひとつで5杯。お店の数え方です。')}/>
    <div className="board-list">
      <h3>{t(`This month · ${month}`, `今月 · ${month}`)}</h3>
      <Rows rows={rows.map(([n, c], i) => [i + 1, n, c])} top={count} t={t}/>
      <p className="board-foot">{t(`From the board on ${dayOf(m.updated, ja)}. The count at the bar is the official one.`,
        `${dayOf(m.updated, ja)}時点のボードより。正式な記録はお店のボードです。`)}</p>
    </div>
  </div>;
}

function Year({data, v, toMonth}) {
  const {t, ja} = v;
  const {year, months} = data.year;
  const best = months.reduce((a, b) => b[2] > a[2] ? b : a);
  const ties = months.filter(r => r[2] === best[2]);
  const live = data.month.month.startsWith(String(year)) ? data.month : null;
  const all = MONTHS.map((_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`;
    return months.find(r => r[0] === key) || (live && live.month === key ? [key, live.rows[0][0], live.rows[0][1], true] : [key, null, null]);
  });
  const top = best[2];
  const label = i => ja ? MONTHS[i][1] : MONTHS[i][0];
  return <div className="board-body">
    <Leader kicker={t(`Best month of ${year}`, `${year}年のベスト月`)} name={best[1]} count={best[2]} unit={t('shots', '杯')}
      note={ties.length > 1 ? t(`Level with ${ties.filter(r => r !== best).map(r => r[1]).join(', ')}.`, `${ties.filter(r => r !== best).map(r => r[1]).join('、')}と同数。`)
        : t(`${FULL[monthOf(best[0])]}. The year’s champion is crowned when the year closes.`, `${MONTHS[monthOf(best[0])][1]}の記録。年間チャンピオンは年末に決まります。`)}/>
    <div className="board-list">
      <h3>{t(`Monthly winners · ${year}`, `${year}年の月間チャンピオン`)}</h3>
      <ol className="months">
        {all.map(([key, name, count, running], i) => <li key={key} className={(running ? 'running' : '') + (count === top ? ' best' : '') + (name ? '' : ' empty')} style={{'--h': count ? count / top : 0}}>
          <span className="m-label">{label(i)}</span>
          {running ? <button type="button" className="m-name" onClick={toMonth}>{name}<small>{t('Leading so far · see this month', '集計中 · 今月のボードへ')}</small></button>
            : <span className="m-name">{name || '—'}</span>}
          <span className="m-count">{count ? fmt(count) : ''}</span>
          {count ? <span className="m-bar" aria-hidden="true"><i/></span> : null}
        </li>)}
      </ol>
    </div>
  </div>;
}

function AllTime({data, v}) {
  const {t, ja} = v;
  const {allTime, champions} = data;
  const [name, count] = allTime[0];
  const record = champions.reduce((a, b) => b[2] > a[2] ? b : a);
  const titles = n => champions.filter(c => c[1] === n).length;
  // Every year from the first champion to the last gets a row, so a year the board skips says so.
  const years = [];
  for (let y = champions[0][0]; y >= champions[champions.length - 1][0]; y--) years.push(champions.find(c => c[0] === y) || [y, null, null]);
  return <div className="board-body">
    <Leader kicker={t('All-time number one', '歴代トップ')} name={name} count={count} unit={t('shots in total', '杯（通算）')}
      note={t(`The record for one year: ${fmt(record[2])}, ${record[1]} in ${record[0]}.`, `年間記録は${record[0]}年の${record[1]}、${fmt(record[2])}杯。`)}/>
    <div className="board-list">
      <h3>{t('All-time ranking', '歴代総合ランキング')}</h3>
      <Rows rows={allTime.map(([n, c], i) => [i + 1, n, c])} top={count} t={t}/>
      <h3 className="second">{t('Champions by year', '年間チャンピオン')}</h3>
      <ol className="champions">
        {years.map(([y, n, c]) => <li key={y} className={(c === record[2] ? 'record' : '') + (n ? '' : ' empty')}>
          <span className="row-place">{y}</span>
          <span className="row-name">{n || <span className="none">{t('No record on the board', 'ボードに記録なし')}</span>}
            {n && titles(n) > 1 && <small>{t(`${titles(n)}× champion`, `${titles(n)}度の王者`)}</small>}
            {c === record[2] && <small className="mark">{t('Record', '最高記録')}</small>}</span>
          <span className="row-count">{c ? fmt(c) : ''}</span>
        </li>)}
      </ol>
    </div>
  </div>;
}

const TABS = ['month', 'year', 'all'];
export default function Kings({v}) {
  const {t, link} = v;
  const data = useData('kings');
  const [tab, setTab] = useState(() => TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'month');
  const body = useRef(null);
  const pick = next => { setTab(next); history.replaceState(null, '', '#' + next); };
  useEffect(() => {   // the strokes of the 正 draw once, when the board first comes into view
    const el = body.current; if (!el) return;
    if (typeof IntersectionObserver !== 'function') return void el.classList.add('drawn');
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('drawn'); io.disconnect(); } }, {threshold: .3});
    io.observe(el); return () => io.disconnect();
  }, []);
  const items = [{value: 'month', label: t('This month', '今月')}, {value: 'year', label: t('This year', '今年')}, {value: 'all', label: t('All time', '歴代')}];
  return <section className="shell boards" aria-labelledby="boards-title">
    <div className="boards-head">
      <h2 id="boards-title" className="sr">{t('The three boards', '3つのボード')}</h2>
      <SegmentedControl size="lg" aria-label={t('Choose a board', 'ボードを選ぶ')} items={items} value={tab} onValueChange={pick}/>
    </div>
    <div ref={body} className="board" key={tab} data-board={tab} aria-live="polite">
      {tab === 'month' ? <Month data={data} v={v}/> : tab === 'year' ? <Year data={data} v={v} toMonth={() => pick('month')}/> : <AllTime data={data} v={v}/>}
    </div>
    <div className="kings-foot">
      <p>{t('Want your name up there? Every shot at the bar counts.', 'ボードに名前を載せたい？ お店で飲んだショットはすべてカウントされます。')}</p>
      <Pill href={link('menu', '#shots')}>{t('See the shots menu', 'ショットメニューを見る')}<ArrowRight/></Pill>
    </div>
  </section>;
}
