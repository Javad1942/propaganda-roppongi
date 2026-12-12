import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Verify, maps } from './venue';

// A bar night runs 19:00–5:00, so 02:00 on Saturday still belongs to Friday's night.
const OPEN = 19, CLOSE = 5, SPAN = 10, HAPPY = 2;
const DAYS = [['Sun','日','Sunday'],['Mon','月','Monday'],['Tue','火','Tuesday'],['Wed','水','Wednesday'],
  ['Thu','木','Thursday'],['Fri','金','Friday'],['Sat','土','Saturday']];
const WEEK = [1,2,3,4,5,6,0];
const clock = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Tokyo', weekday:'short', hour:'2-digit', minute:'2-digit', hourCycle:'h23'});

function readTokyo() {
  const part = Object.fromEntries(clock.formatToParts(new Date()).map(p => [p.type,p.value]));
  const hour = Number(part.hour), minute = Number(part.minute);
  const today = DAYS.findIndex(d => d[0] === part.weekday);
  return {
    time:part.hour + ':' + part.minute,
    open:hour >= OPEN || hour < CLOSE,
    day:hour < CLOSE ? (today + 6) % 7 : today,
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
  // Same curve as the cord: a parabola through both ends of the string.
  const x = n / SPAN;
  return <li className={(warm ? 'warm' : '') + (now ? ' now' : '')} style={{'--sag':4*x*(1-x), '--wait':Math.round(420*(1-Math.pow(1-x,1.7)))+'ms'}}>
    <svg viewBox="0 0 48 66" aria-hidden="true">
      <path className="lantern-hook" d="M24 0v9"/>
      <rect className="lantern-cap" x="15" y="8" width="18" height="5" rx="1"/>
      <ellipse className="lantern-off" cx="24" cy="34" rx="21" ry="22"/>
      <g className="lantern-lit"><circle className="lantern-halo" cx="24" cy="34" r="46"/><ellipse cx="24" cy="34" rx="21" ry="22"/></g>
      <path className="lantern-rib" d="M6.5 22q17.5 6 35 0M3.2 31q20.800 6 41.600 0M4 40q20 6 40 0M9.500 48.500q14.500 4.500 29 0"/>
      <rect className="lantern-cap" x="15" y="55" width="18" height="5" rx="1"/>
    </svg>
    <span>{label}</span>
  </li>;
}

export function Tonight({v, now}) {
  const {t, ja} = v;
  const [picked,setPicked] = useState(null);
  const [lit,setLit] = useState(typeof IntersectionObserver !== 'function');
  const string = useRef(null);
  useEffect(() => {
    if (lit) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setLit(true); watch.disconnect(); } }, {threshold:.5});
    watch.observe(string.current);
    return () => watch.disconnect();
  }, []);
  const day = picked ?? now.day;
  const tonight = day === now.day;
  const marker = tonight && now.open ? Math.floor(now.slot) : -1;
  const lively = day === 5 || day === 6;
  const offers = [
    [t('Happy hour','ハッピーアワー'), t('Every drink ¥500 until 21:00','21:00まで ドリンク500円'), HAPPY, 'happy'],
    day === 3 && [t('Ladies’ night','レディースナイト'), t('Drinks ¥500 for women, all night','女性はドリンク500円、オールナイト'), 10, 'ladies'],
    day === 6 && [t('Ladies’ night','レディースナイト'), t('Drinks ¥500 for women until 23:00','女性はドリンク500円、23:00まで'), 4, 'ladies']
  ].filter(Boolean);
  const mood = lively
    ? t('Friday and Saturday feel like a club: house, hip hop, R&B, disco, rock and pop.','金・土はクラブのような賑わい。House、Hip Hop、R&B、Disco、Rock、Popが流れます。')
    : day === 0 ? t('Open through to 5:00. Ask for a song at the bar.','日曜も朝5:00まで。聴きたい曲はカウンターでリクエストを。')
    : t('Weeknights are calm: a stool, a good drink, time to talk.','平日は落ち着いたバーの雰囲気。カウンターでゆっくり一杯。');
  const title = tonight ? t('Tonight at the bar','今夜のプロパガンダ') : t(DAYS[day][2] + ' at the bar', DAYS[day][1] + '曜日のプロパガンダ');
  return <section id="tonight" className={'tonight' + (lit ? ' lit' : '')} aria-labelledby="tonight-title">
    <div className="shell">
      <div className="tonight-head">
        <div>
          <h2 id="tonight-title">{title}</h2>
          <p className="tonight-mood">{mood}</p>
        </div>
        <p className="tonight-clock"><Status v={v} now={now}/><span>{t('Tokyo time','東京')} <b>{now.time}</b></span></p>
      </div>
      <div className="days" role="group" aria-label={t('Choose a night','曜日を選ぶ')}>
        {WEEK.map(d => <button key={d} type="button" aria-pressed={d === day} onClick={() => setPicked(d)}>
          {DAYS[d][ja ? 1 : 0]}{ja && <span className="sr">曜日</span>}</button>)}
      </div>
      <div className="night" ref={string}>
        <div className="string">
          <svg className="paints" width="0" height="0" aria-hidden="true"><defs>
            <radialGradient id="lantern-red" cx=".5" cy=".58" r=".62"><stop offset="0" stopColor="#ffb061"/><stop offset=".38" stopColor="#ee4f2b"/><stop offset="1" stopColor="#a31d14"/></radialGradient>
            <radialGradient id="lantern-gold" cx=".5" cy=".58" r=".62"><stop offset="0" stopColor="#fff3c4"/><stop offset=".42" stopColor="#ffc94f"/><stop offset="1" stopColor="#d98a1c"/></radialGradient>
            <radialGradient id="lantern-glow"><stop offset="0" stopColor="#ff6a35" stopOpacity=".42"/><stop offset="1" stopColor="#ff6a35" stopOpacity="0"/></radialGradient>
          </defs></svg>
          <svg className="cord" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0Q50 200 100 0" vectorEffect="non-scaling-stroke"/></svg>
          <ol aria-label={t('Open from 19:00 to 5:00','営業時間 19:00から翌5:00')}>
            {Array.from({length:SPAN+1},(_,n) => <Lantern key={n} n={n} label={(OPEN+n)%24} now={n === marker}
              warm={n < HAPPY}/>)}
          </ol>
        </div>
        <ul className="offers">
          {offers.map(([name,detail,length,kind]) => <li key={kind}>
            <span className={'offer-bar ' + kind} style={{'--length':length/SPAN}} aria-hidden="true"/>
            <strong>{name}</strong> <span>{detail}</span>
          </li>)}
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
    <Status v={v} now={now}/>
    <a className="primary" href={maps} target="_blank" rel="noreferrer">{v.t('Get directions','地図で見る')}<ArrowUpRight size={18}/></a>
  </aside>;
}
