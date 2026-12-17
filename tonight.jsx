import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Tv } from 'lucide-react';
import { SegmentedControl } from 'glisse';
import { Glass, Pill } from './ui';
import { Verify, maps } from './venue';
import { events } from './house-data';
import { useData } from './data';
import { Bell } from './bell';

// A bar night runs 19:00–5:00, so 02:00 on Saturday still belongs to Friday's night.
const OPEN = 19, CLOSE = 5, SPAN = 10;
const DAYS = [['Sun','日','Sunday'],['Mon','月','Monday'],['Tue','火','Tuesday'],['Wed','水','Wednesday'],
  ['Thu','木','Thursday'],['Fri','金','Friday'],['Sat','土','Saturday']];
const clock = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Tokyo', year:'numeric', month:'2-digit', day:'2-digit', weekday:'short', hour:'2-digit', minute:'2-digit', hourCycle:'h23'});

function readTokyo() {
  const part = Object.fromEntries(clock.formatToParts(new Date()).map(p => [p.type,p.value]));
  const hour = Number(part.hour), minute = Number(part.minute);
  const today = `${part.year}-${part.month}-${part.day}`;
  return {
    time:part.hour + ':' + part.minute,
    open:hour >= OPEN || hour < CLOSE,
    date:hour < CLOSE ? new Date(Date.parse(today) - 864e5).toISOString().slice(0,10) : today,
    slot:(hour - OPEN + 24) % 24 + minute / 60
  };
}
export function useTokyo() {
  const [now,setNow] = useState(readTokyo);
  useEffect(() => {
    const sync = () => setNow(old => { const next = readTokyo(); return next.time === old.time ? old : next; });
    const timer = setInterval(sync, 5000);
    document.addEventListener('visibilitychange', sync);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', sync); };
  }, []);
  return now;
}
export function Status({v, now}) {
  return <span className={'status' + (now.open ? ' is-open' : '')}>
    {now.open ? v.t('Open now, until 5:00','営業中　朝5:00まで') : v.t('Opens tonight at 19:00','今夜19:00オープン')}
  </span>;
}

function Lantern({n, warm, label, now}) {
  // The 3D lantern hangs on .spot (see scene.js). Where there is no WebGL, CSS shows a Blender render instead.
  const x = n / SPAN;
  // When the bell rings, a shot fills where the hour is written, the one nearest the bell first.
  return <li className={(warm ? 'warm' : '') + (now ? ' now' : '')} style={{'--sag':4*x*(1-x), '--d':(SPAN - n) * 60 + 'ms'}}>
    <i className="spot" aria-hidden="true"/>
    <span>{label}</span>
    <i className="shot" aria-hidden="true"/>
  </li>;
}

// The next seven nights, tonight included, in the order of the week. Every date shown is still to come.
const dayMs = 864e5;
const weekday = iso => new Date(iso).getUTCDay();
const weekFrom = tonight => Array.from({length:7}, (_,n) => new Date(Date.parse(tonight) + n * dayMs).toISOString().slice(0,10))
  .sort((a,b) => (weekday(a) + 6) % 7 - (weekday(b) + 6) % 7);
const eventOn = date => events[weekday(date)];
// A match belongs to the bar night it falls in: 01:30 on Sunday is Saturday night.
const nightOf = iso => Number(iso.slice(11, 13)) < CLOSE ? new Date(Date.parse(iso.slice(0, 10)) - dayMs).toISOString().slice(0, 10) : iso.slice(0, 10);
const hoursIn = iso => (Number(iso.slice(11, 13)) - OPEN + 24) % 24 + Number(iso.slice(14, 16)) / 60;
const hhmm = iso => Number(iso.slice(11, 13)) + ':' + iso.slice(14, 16);
const clockOf = h => (h === 24 ? 24 : Math.floor(h) % 24) + ':' + String(Math.round(h % 1 * 60)).padStart(2,'0');

export function Tonight({v, now}) {
  const {t, ja} = v;
  const [picked,setPicked] = useState(null);
  const [more,setMore] = useState(false);
  const [cheering,setCheering] = useState(false);
  const cheer = () => {
    setCheering(true); setTimeout(() => setCheering(false), 2100);
    window.dispatchEvent(new CustomEvent('bell:ring'));
  };
  const sport = useData('sports');
  const screensOn = d => sport.matches.filter(m => !m.hidden && nightOf(m.starts) === d);
  const week = weekFrom(now.date);
  const date = week.includes(picked) ? picked : now.date;
  const day = weekday(date), tonight = date === now.date;
  const event = eventOn(date);
  const programme = week.filter(eventOn);
  const screens = screensOn(date);
  const sportName = m => (sport.sports[m.sport] || [m.sport, m.sport])[ja ? 1 : 0];
  const title = m => ja ? m.title.ja : m.title.en;
  const marker = tonight && now.open ? Math.floor(now.slot) : -1;
  const name = e => ja ? e.ja : e.en;
  const span = e => clockOf(e.from) + '–' + clockOf(e.to);
  // The lanterns burn gold for as long as the event runs.
  const golden = n => Boolean(event) && OPEN + n < event.to && OPEN + n + 1 > event.from;
  const mood = event ? (tonight ? t(`${event.en} tonight, ${span(event)}.`,`今夜は${event.ja}。${span(event)}`) : t(`${event.en}, ${span(event)}.`,`${event.ja}　${span(event)}`))
    : day === 5 || day === 6
    ? t('Friday and Saturday feel like a club: house, hip hop, R&B, disco, rock and pop.','金・土はクラブのような賑わい。House、Hip Hop、R&B、Disco、Rock、Popが流れます。')
    : day === 0 ? t('Open through to 5:00. Ask for a song at the bar.','日曜も朝5:00まで。聴きたい曲はカウンターでリクエストを。')
    : t('Weeknights are calm: a stool, a good drink, time to talk.','平日は落ち着いたバーの雰囲気。カウンターでゆっくり一杯。');
  const heading = tonight ? t('Tonight at the bar','今夜のプロパガンダ') : t(DAYS[day][2] + ' at the bar', DAYS[day][1] + '曜日のプロパガンダ');
  const number = d => Number(d.slice(8));
  const month = d => ja ? Number(d.slice(5,7)) + '月' : new Date(d).toLocaleString('en-GB',{month:'short',timeZone:'UTC'});
  return <section id="tonight" className="tonight" aria-labelledby="tonight-title">
    <div className="shell">
      <div className="tonight-head">
        <div>
          <h2 id="tonight-title">{heading}</h2>
          <p className="tonight-mood">{mood}</p>
        </div>
        <p className="tonight-clock"><Status v={v} now={now}/><span>{t('Tokyo time','東京')} <b>{now.time}</b></span></p>
      </div>
      <SegmentedControl className="days" size="lg" aria-label={t('Choose a night','曜日を選ぶ')} value={date} onValueChange={d => { setPicked(d); setMore(false); }}
        items={week.map(d => ({value:d, label:<span className={'day' + (eventOn(d) ? ' has-event' : '') + (screensOn(d).length ? ' has-sport' : '')}>{DAYS[weekday(d)][ja ? 1 : 0]}{ja && <span className="sr">曜日</span>}
          <span className="sr"> {month(d)}{ja ? '' : ' '}{number(d)}{ja ? '日' : ''}{eventOn(d) ? ', ' + name(eventOn(d)) : ''}</span></span>}))}/>
      <div className={'night' + (cheering ? ' cheers' : '')}>
        <div className="string">
          <svg className="cord" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0Q50 200 100 0" vectorEffect="non-scaling-stroke"/></svg>
          <ol aria-label={t('Open from 19:00 to 5:00','営業時間 19:00から翌5:00')}>
            {Array.from({length:SPAN+1},(_,n) => <Lantern key={n} n={n} label={(OPEN+n)%24} now={n === marker}
              warm={golden(n)}/>)}
          </ol>
        </div>
        <Bell v={v} cheering={cheering} onRing={cheer}/>
        <ul className="offers">
          {event && <li key={date} style={{'--start':(event.from - OPEN)/SPAN,'--length':(event.to - event.from)/SPAN}}>
            <span className="offer-bar" aria-hidden="true"/>
            <strong>{name(event)}</strong> <span>{span(event)}</span>
          </li>}
        </ul>
        {screens.length > 0 && <div className="screens" key={date}>
          <h3 className="sr">{t('Live sport on the screens','スポーツ中継')}</h3>
          <ul>
            {(more ? screens : screens.slice(0, 2)).map(m => <li key={m.starts + m.title.en} style={{'--start': hoursIn(m.starts) / SPAN}}>
              <span className="kick" aria-hidden="true"><Tv size={14}/></span>
              <span className="screen-text"><span className="screen-when"><b>{sportName(m)}</b> · <time dateTime={m.starts}>{hhmm(m.starts)}</time>{m.kickoff ? '' : t(', coverage starts', '　中継開始')}</span>
                <span className="screen-title">{title(m)}</span><small>{m.competition[ja ? 'ja' : 'en']} · {m.on.join(' / ')}</small></span>
            </li>)}
          </ul>
          {screens.length > 2 && <button type="button" className="screens-more" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? t('Show fewer','閉じる') : t(`+${screens.length - 2} more ${screens.length - 2 === 1 ? 'match' : 'matches'}`, `ほか${screens.length - 2}試合`)}</button>}
          <p className="screens-note">{t('On U-NEXT and DAZN. The bar picks what’s on the big screens; schedules can change.','U-NEXT・DAZNで放映。大画面で流す試合はお店が選びます。放映予定は変更になる場合があります。')}</p>
        </div>}
      </div>
      {week.some(d => screensOn(d).length) && <div className="programme sports-week">
        <h3>{t('Live sport this week','今週のスポーツ中継')}</h3>
        <ul>
          {week.filter(d => screensOn(d).length).map(d => { const list = screensOn(d); return <li key={d}><button type="button" aria-pressed={d === date} onClick={() => { setPicked(d); setMore(false); }}>
            <span className="programme-date"><b>{DAYS[weekday(d)][ja ? 1 : 0]}</b><span>{d === now.date ? t('Tonight','今夜') : ja ? month(d) + number(d) + '日' : number(d) + ' ' + month(d)}</span></span>
            <strong>{title(list[0])}</strong>
            <span className="programme-time">{sportName(list[0])} · {hhmm(list[0].starts)}{list.length > 1 ? t(` · +${list.length - 1} more`, ` · ほか${list.length - 1}試合`) : ''}</span>
          </button></li>; })}
        </ul>
      </div>}
      <div className="programme">
        <h3>{t('Every week','毎週のイベント')}</h3>
        <ul>
          {programme.map(d => <li key={d}><button type="button" aria-pressed={d === date} onClick={() => setPicked(d)}>
            <span className="programme-date"><b>{DAYS[weekday(d)][ja ? 1 : 0]}</b><span>{d === now.date ? t('Tonight','今夜') : <>{t('Next','次回')}<br/>{ja ? month(d) + number(d) + '日' : number(d) + ' ' + month(d)}</>}</span></span>
            <strong>{name(eventOn(d))}</strong>
            <span className="programme-time">{span(eventOn(d))}</span>
          </button></li>)}
        </ul>
      </div>
      <Verify v={v}/>
    </div>
  </section>;
}

// Phone shortcut: present between the hero and the address, where no directions button is on screen.
export function QuickBar({v, now}) {
  const [on,setOn] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver !== 'function') return;
    const seen = new Map();
    const watch = new IntersectionObserver(entries => {
      entries.forEach(e => seen.set(e.target, e.isIntersecting));
      setOn(![...seen.values()].some(Boolean));
    });
    document.querySelectorAll('.hero .actions, .access, .bottom').forEach(node => watch.observe(node));
    return () => watch.disconnect();
  }, []);
  return <aside className={'quick' + (on ? ' on' : '')} aria-label={v.t('Quick directions','すぐに地図を見る')}>
    <Glass className="quick-glass">
      <Status v={v} now={now}/>
      <a className="primary" href={maps} target="_blank" rel="noreferrer">{v.t('Get directions','地図で見る')}<ArrowUpRight size={18}/></a>
    </Glass>
  </aside>;
}
