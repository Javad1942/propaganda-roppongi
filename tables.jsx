import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Mail, Phone, SkipForward } from 'lucide-react';
import { SegmentedControl } from 'glisse';
import { Glass, Pill, Round } from './ui';
import { asset } from './venue';
import { Stepper } from './stepper';
import { events } from './house-data';

const email = 'propaganda@propaganda6.tokyo';

// The bookable places, as they stand in the Blender model (blender/room.py). Seat counts are worked out from
// Meysam's photos of the room, not from the bar: the page says so.
const AREAS = [
  {id: 'bar', en: 'At the bar', ja: 'カウンター'},
  {id: 'window', en: 'By the window', ja: '窓際'},
  {id: 'wall', en: 'Graffiti wall', ja: 'グラフィティの壁側'},
  {id: 'vip', en: 'VIP', ja: 'VIP'}
];
const UNITS = [
  ...Array.from({length: 9}, (_, i) => ({id: 'B' + (i + 1), area: 'bar', seats: 1, en: `Bar seat ${i + 1}`, ja: `カウンター席 ${i + 1}`,
    about: ['Right at the counter, facing the bottles.', 'ボトル棚を正面に見るカウンター席。']})),
  {id: 'A', area: 'bar', seats: 2, en: 'Aquarium corner', ja: '水槽横の2席', about: ['Two seats at the ledge beside the fish tank, by the door.', '入口近く、水槽横のカウンター2席。']},
  {id: 'W1', area: 'window', seats: 2, en: 'Window table 1', ja: '窓際テーブル 1', about: ['A table for two above the Roppongi street.', '六本木の通りを見下ろす2名様テーブル。']},
  {id: 'W2', area: 'window', seats: 2, en: 'Window table 2', ja: '窓際テーブル 2', about: ['A table for two above the Roppongi street.', '六本木の通りを見下ろす2名様テーブル。']},
  {id: 'G1', area: 'wall', seats: 4, en: 'Corner booth', ja: 'コーナー席', about: ['Benches on two sides, under the dome lamps.', '2方向にベンチがある角の席。']},
  {id: 'G2', area: 'wall', seats: 2, en: 'Wall table for two', ja: '壁側の2名様テーブル', about: ['A small table by the brick columns.', 'レンガの柱のそばの小さなテーブル。']},
  {id: 'G3', area: 'wall', seats: 4, en: 'Graffiti booth 3', ja: 'グラフィティ席 3', about: ['Bench against the painted wall, stools across.', '絵の描かれた壁沿いのベンチとスツール。']},
  {id: 'G4', area: 'wall', seats: 4, en: 'Graffiti booth 4', ja: 'グラフィティ席 4', about: ['Bench against the painted wall, stools across.', '絵の描かれた壁沿いのベンチとスツール。']},
  {id: 'G5', area: 'wall', seats: 3, en: 'Graffiti booth 5', ja: 'グラフィティ席 5', about: ['Closest to the darts and the dance floor.', 'ダーツとフロアにいちばん近い席。']},
  {id: 'V12', area: 'vip', seats: 8, en: 'VIP booth', ja: 'VIPブース', about: ['The raised booth under the VIP sign, for up to eight.', 'VIPサインの下、一段高いブース。最大8名様。']},
  {id: 'V3', area: 'vip', seats: 3, en: 'VIP side table', ja: 'VIPサイドテーブル', about: ['Beside the booth, on the platform.', 'ブースの横、ステージ上のテーブル。']},
  {id: 'J1', area: 'vip', seats: 0, en: 'DJ table', ja: 'DJテーブル', about: ['Kept for the DJ. Not bookable.', 'DJ用のため予約できません。']}
];
const byId = Object.fromEntries(UNITS.map(u => [u.id, u]));
const TIMES = ['19:00', '21:00', '23:00', '1:00'];

// Sample availability: the same for everyone on the same night and hour, busier late and at the weekend.
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
function sample(night, time) {
  const busy = [.25, .2, .25, .35, .35, .55, .6][night.getDay()] + [0, .1, .2, .1][TIMES.indexOf(time)];
  const key = night.toISOString().slice(0, 10) + time;
  return Object.fromEntries(UNITS.map(u => [u.id, u.seats === 0 ? 'none' : hash(key + u.id) < busy ? 'taken' : 'free']));
}
// Bar seats side by side for a pair or three at the counter
function barRun(states, start, size) {
  const n = +start.slice(1), run = [];
  for (let k = n; k <= 9 && run.length < size; k++) { if (states['B' + k] !== 'free') break; run.push('B' + k); }
  for (let k = n - 1; k >= 1 && run.length < size; k--) { if (states['B' + k] !== 'free') break; run.unshift('B' + k); }
  return run.length === size ? run : null;
}

function nightsFrom(today) {
  // the bar's night starts in the evening; before 5:00 it is still last night
  const d = new Date(today); if (d.getHours() < 5) d.setDate(d.getDate() - 1); d.setHours(12, 0, 0, 0);
  return Array.from({length: 7}, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return x; });
}

export default function TablesPage({v}) {
  const {t, ja} = v;
  const nights = useMemo(() => nightsFrom(new Date()), []);
  const [night, setNight] = useState(0);
  const [time, setTime] = useState('21:00');
  const [size, setSize] = useState(2);
  const [pick, setPick] = useState(null);
  const [hover, setHover] = useState(null);
  const [state, setState] = useState('waiting');   // waiting, loading, intro, live, flat
  const [progress, setProgress] = useState(0);
  const canvas = useRef(null), room = useRef(null), stage = useRef(null);

  const base = useMemo(() => sample(nights[night], time), [night, time]);
  // what the room shows: free places that fit the party, everything else dimmed
  const fits = u => u.seats > 0 && (u.area === 'bar' && u.seats === 1 ? size <= 3 : u.seats >= size && u.seats <= size + 5);
  const shown = useMemo(() => {
    const s = {};
    for (const u of UNITS) s[u.id] = base[u.id] === 'none' ? 'none' : base[u.id] === 'taken' ? 'taken' : fits(u) && (u.id[0] !== 'B' || barRun(base, u.id, size)) ? 'free' : 'small';
    return s;
  }, [base, size]);
  const group = pick ? (pick[0] === 'B' && size > 1 ? barRun(base, pick, size) || [pick] : [pick]) : null;
  const freeCount = UNITS.filter(u => shown[u.id] === 'free').length;

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (navigator.connection?.saveData) return void setState('flat');
    let live = true; setState('loading');
    const small = Math.min(screen.width, screen.height) < 700;
    const flat = () => live && setState('flat');
    import('./room3d.js').then(m => {
      if (!live) return;
      room.current = m.open({canvas: canvas.current, root: asset('room/'), reduced, small,
        onProgress: x => live && setProgress(x), onFail: flat,
        onReady: phase => { if (!live) return; setState(phase === 'intro-done' || reduced ? 'live' : 'intro'); },
        onPick: id => live && setPick(id), onHover: id => live && setHover(id)});
      room.current.set(shown);
      canvas.current.room = room.current;   // for the tests
    }).catch(flat);
    return () => { live = false; room.current?.destroy(); room.current = null; };
  }, []);
  useEffect(() => { room.current?.set(Object.fromEntries(Object.entries(shown).map(([k, s]) => [k, group?.includes(k) ? 'picked' : s]))); }, [shown, pick, size]);
  useEffect(() => { room.current?.focus(group); }, [pick, size]);
  // on a wide stage the panel covers the right; the picked table moves into the open left part
  useEffect(() => {
    const fit = () => {
      const w = stage.current?.clientWidth || 0, panel = stage.current?.querySelector('.room-panel');
      if (!pick) return room.current?.inset(0, 0);
      if (w > 760) room.current?.inset(Math.min(380, w - 32) / 2 + 8, 0);
      else room.current?.inset(0, (panel?.offsetHeight || 0) / 2 + 6);
    };
    fit(); addEventListener('resize', fit); return () => removeEventListener('resize', fit);
  }, [pick, size]);
  useEffect(() => {
    const key = e => { if (e.key === 'Escape') setPick(null); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);

  const choose = id => { setPick(id); if (id) stage.current?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center'}); };
  const day = d => d.toLocaleDateString(ja ? 'ja-JP' : 'en-GB', {weekday: 'short', day: 'numeric', month: 'short'});
  const status = s => s === 'free' ? t('Free in this sample', 'このサンプルでは空席') : s === 'taken' ? t('Taken in this sample', 'このサンプルでは予約済み')
    : s === 'small' ? t('Doesn’t fit your party', '人数に合いません') : t('Not bookable', '予約不可');
  const u = pick && byId[pick];
  const seatsText = u => u.seats ? t(`${u.seats} ${u.seats === 1 ? 'seat' : 'seats'}`, `${u.seats}席`) : '';

  const when = `${day(nights[night])} ${time}`;
  const placeName = u && (group.length > 1 ? group.map(g => ja ? byId[g].ja : byId[g].en).join(', ') : ja ? u.ja : u.en);
  const subject = t('Table request', '席のリクエスト');
  const body = u && (ja
    ? `ご希望日時：${when}\n人数：${size}名\nご希望の席：${placeName}（${u.id}）\nお名前：\n`
    : `Night and time: ${when}\nGuests: ${size}\nTable I'd like: ${placeName} (${u.id})\nName:\n`);
  const mailto = u && 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  const event = events[nights[night].getDay()];

  return <>
    <section className="page-head shell tables-head" aria-labelledby="page-title">
      <div className="page-copy">
        <p className="kicker">{t('Tables', 'お席')}</p>
        <h1 id="page-title">{t(<>Find your <em>seat.</em></>, <>お好きな<br/>席へ。</>)}</h1>
        <p className="lede">{t('Walk into the bar in 3D, see which tables are free on the night, and ask for the one you like.',
          '3Dで店内を歩き、その夜の空席を見て、気になる席をリクエストできます。')}</p>
      </div>
    </section>

    <section className="room" aria-labelledby="room-title">
      <h2 id="room-title" className="sr">{t('The room', '店内')}</h2>
      <div className="shell room-controls">
        <div className="nights" role="radiogroup" aria-label={t('Night', '日付')}>
          {nights.map((d, i) => <button key={i} type="button" role="radio" aria-checked={i === night} className={'night' + (i === night ? ' on' : '')}
            onClick={() => { setNight(i); setPick(null); }}>
            <span>{i === 0 ? t('Tonight', '今夜') : d.toLocaleDateString(ja ? 'ja-JP' : 'en-GB', {weekday: 'short'})}</span>
            <strong>{d.getDate()}</strong>
            {events[d.getDay()] && <i aria-label={ja ? events[d.getDay()].ja : events[d.getDay()].en}/>}
          </button>)}
        </div>
        <SegmentedControl size="lg" className="times" aria-label={t('Time', '時間')} value={time}
          onValueChange={x => { setTime(x); setPick(null); }} items={TIMES.map(x => ({value: x, label: x}))}/>
        <Stepper v={v} label={t('Guests', '人数')} value={size} set={x => { setSize(x); }} min={1} max={11} unit={t('', '名')}/>
      </div>

      <div ref={stage} className={'room-stage room-' + state + (pick ? ' picked' : '')}>
        <canvas ref={canvas} aria-label={t('3D view of the bar. Drag to look around, tap a lit table to pick it. The list below has every table.',
          '店内の3D表示。ドラッグで見回し、光っている席をタップして選べます。すべての席は下の一覧にもあります。')} role="img"/>
        {state === 'flat' && <img className="room-poster" src={asset('room/poster.webp')} alt={t('The bar seen from above, with its tables', '上から見た店内と席')}/>}
        {state === 'loading' && <div className="room-load" role="progressbar" aria-label={t('Loading the room', '店内を読み込み中')} aria-valuemin="0" aria-valuemax="100"
          aria-valuenow={Math.round(progress * 100)}><i style={{transform: `scaleX(${progress})`}}/></div>}
        {state === 'intro' && <button type="button" className="room-skip" onClick={() => { room.current?.skip(); setState('live'); }}>
          <SkipForward size={16}/>{t('Skip', 'スキップ')}</button>}
        <p className="room-legend" aria-hidden="true">
          <span className="free">{t(`${freeCount} free for ${size}`, `${size}名様で空席 ${freeCount}`)}</span>
          <span className="sample">{t('Sample availability', '空席はサンプル表示')}</span>
          {hover && byId[hover] && !pick && <span className="hover">{ja ? byId[hover].ja : byId[hover].en} · {status(shown[hover])}</span>}
        </p>
        {u && <Glass variant="regular" className="room-panel" role="dialog" aria-labelledby="pick-title">
          <Round className="room-back" onClick={() => setPick(null)} aria-label={t('Back to the whole room', '店内全体に戻る')}><ArrowLeft/></Round>
          <p className="kicker">{ja ? AREAS.find(a => a.id === u.area).ja : AREAS.find(a => a.id === u.area).en}</p>
          <h3 id="pick-title">{placeName}</h3>
          <p className="pick-about">{ja ? u.about[1] : u.about[0]}</p>
          <p className={'pick-status ' + shown[pick]}><span>{status(shown[pick])}</span>{seatsText(u) && <span>{group.length > 1 ? t(`${group.length} seats side by side`, `並び${group.length}席`) : seatsText(u)}</span>}<span>{when}</span></p>
          {shown[pick] === 'free' ? <>
            <div className="actions">
              <Pill filled href={mailto}><Mail size={18}/>{t('Ask for this table', 'この席をリクエスト')}</Pill>
              <Pill href="tel:+81334230988" className="call" aria-label={t('Call the bar, 03-3423-0988','お店に電話する 03-3423-0988')}><Phone size={17}/><span>03-3423-0988</span></Pill>
            </div>
            <p className="pick-note">{t('Opens your email app with the night, time and table filled in. The bar replies to confirm. Nothing is sent from this page.',
              'メールアプリが開き、日時と席が入力されます。お店から確認の返信があります。このページから送信されることはありません。')}</p>
          </> : <p className="pick-note">{shown[pick] === 'small'
            ? t(`This spot doesn’t suit ${size === 1 ? 'one guest' : size + ' guests'}. The lit places do.`, `${size}名様には合わない席です。光っている席をお選びください。`)
            : t('Pick another lit place, or change the night or time.', 'ほかの光っている席を選ぶか、日付や時間を変えてください。')}</p>}
        </Glass>}
      </div>
      <p className="shell room-note">{t('Availability here is a sample, made up for this preview, and the seat counts are worked out from photos. The bar confirms every table itself.',
        'このプレビューの空席はサンプルで、席数は写真から割り出したものです。実際の席はお店が確認します。')}
        {event && <> {t(`On ${event.en} nights the room fills early.`, `${event.ja}の夜は早めに混み合います。`)}</>}</p>
    </section>

    <section className="shell room-list" aria-labelledby="list-title">
      <h2 id="list-title">{t('Every table', 'すべての席')}</h2>
      {AREAS.map(a => <div key={a.id} className="room-area">
        <h3>{ja ? a.ja : a.en}</h3>
        <ul>{UNITS.filter(x => x.area === a.id).map(x => <li key={x.id}>
          <button type="button" className={'unit ' + shown[x.id]} aria-pressed={pick === x.id} onClick={() => choose(x.id)}>
            <span className="unit-name">{ja ? x.ja : x.en}</span>
            <span className="unit-seats">{seatsText(x)}</span>
            <span className="unit-state">{status(shown[x.id])}</span>
          </button>
        </li>)}</ul>
      </div>)}
    </section>
  </>;
}
