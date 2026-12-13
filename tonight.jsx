import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { SegmentedControl } from 'glisse';
import { Glass, Pill } from './ui';
import { Verify, maps } from './venue';
import { events } from './house-data';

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
  return <li className={(warm ? 'warm' : '') + (now ? ' now' : '')} style={{'--sag':4*x*(1-x)}}>
    <i className="spot" aria-hidden="true"/>
    <span>{label}</span>
  </li>;
}

// The next seven nights, tonight included, in the order of the week. Every date shown is still to come.
const dayMs = 864e5;
const weekday = iso => new Date(iso).getUTCDay();
const weekFrom = tonight => Array.from({length:7}, (_,n) => new Date(Date.parse(tonight) + n * dayMs).toISOString().slice(0,10))
  .sort((a,b) => (weekday(a) + 6) % 7 - (weekday(b) + 6) % 7);
const eventOn = date => events[weekday(date)];
const clockOf = h => (h === 24 ? 24 : Math.floor(h) % 24) + ':' + String(Math.round(h % 1 * 60)).padStart(2,'0');

export function Tonight({v, now}) {
  const {t, ja} = v;
  const [picked,setPicked] = useState(null);
  const week = weekFrom(now.date);
  const date = week.includes(picked) ? picked : now.date;
  const day = weekday(date), tonight = date === now.date;
  const event = eventOn(date);
  const programme = week.filter(eventOn);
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
  const title = tonight ? t('Tonight at the bar','今夜のプロパガンダ') : t(DAYS[day][2] + ' at the bar', DAYS[day][1] + '曜日のプロパガンダ');
  const number = d => Number(d.slice(8));
  const month = d => ja ? Number(d.slice(5,7)) + '月' : new Date(d).toLocaleString('en-GB',{month:'short',timeZone:'UTC'});
  return <section id="tonight" className="tonight" aria-labelledby="tonight-title">
    <div className="shell">
      <div className="tonight-head">
        <div>
          <h2 id="tonight-title">{title}</h2>
          <p className="tonight-mood">{mood}</p>
        </div>
        <p className="tonight-clock"><Status v={v} now={now}/><span>{t('Tokyo time','東京')} <b>{now.time}</b></span></p>
      </div>
      <SegmentedControl className="days" size="lg" aria-label={t('Choose a night','曜日を選ぶ')} value={date} onValueChange={setPicked}
        items={week.map(d => ({value:d, label:<span className={'day' + (eventOn(d) ? ' has-event' : '')}>{DAYS[weekday(d)][ja ? 1 : 0]}{ja && <span className="sr">曜日</span>}
          <span className="sr"> {month(d)}{ja ? '' : ' '}{number(d)}{ja ? '日' : ''}{eventOn(d) ? ', ' + name(eventOn(d)) : ''}</span></span>}))}/>
      <div className="night">
        <div className="string">
          <svg className="cord" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0Q50 200 100 0" vectorEffect="non-scaling-stroke"/></svg>
          <ol aria-label={t('Open from 19:00 to 5:00','営業時間 19:00から翌5:00')}>
            {Array.from({length:SPAN+1},(_,n) => <Lantern key={n} n={n} label={(OPEN+n)%24} now={n === marker}
              warm={golden(n)}/>)}
          </ol>
        </div>
        <ul className="offers">
          {event && <li key={date} style={{'--start':(event.from - OPEN)/SPAN,'--length':(event.to - event.from)/SPAN}}>
            <span className="offer-bar" aria-hidden="true"/>
            <strong>{name(event)}</strong> <span>{span(event)}</span>
          </li>}
        </ul>
      </div>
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
