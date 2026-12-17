import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Box, List, Minus, Plus, RotateCcw } from 'lucide-react';
import { SegmentedControl } from 'glisse';
import { Pill, Round } from './ui';
import { asset } from './venue';
import { Stepper } from './stepper';
import { Reach } from './reach';
import { useTokyo } from './tonight';
import { events } from './house-data';

// Request a table. The guest picks a night, an arrival time and a party size, chooses a place in the 3D room
// (or in the list), checks the request and sends it from their own email, LINE or phone. The page never claims
// to know what is free: every place can be asked for, and the bar replies to confirm.

const AREAS = [
  {id: 'bar', en: 'At the bar', ja: 'カウンター'},
  {id: 'window', en: 'By the window', ja: '窓際'},
  {id: 'wall', en: 'Graffiti wall', ja: 'グラフィティの壁側'},
  {id: 'vip', en: 'VIP platform', ja: 'VIPエリア'}
];
// ids are the parts of the Blender room (blender/room.py). Seat counts are estimated from photos of the room.
const UNITS = [
  {id: 'BAR', parts: ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9'], area: 'bar', seats: 9, en: 'Seats at the counter', ja: 'カウンター席',
    about: ['Side by side at the long counter, facing the bottles and the bartenders.', 'ボトル棚とバーテンダーを正面に、並んで座るカウンター席。']},
  {id: 'A', area: 'bar', seats: 2, en: 'Aquarium corner', ja: '水槽横の2席', about: ['Two seats at the ledge beside the fish tank, near the door.', '入口近く、水槽横のカウンター2席。']},
  {id: 'W1', area: 'window', seats: 2, en: 'Window table 1', ja: '窓際テーブル 1', about: ['A high table for two above the Roppongi street.', '六本木の通りを見下ろす2名様のハイテーブル。']},
  {id: 'W2', area: 'window', seats: 2, en: 'Window table 2', ja: '窓際テーブル 2', about: ['A high table for two above the Roppongi street.', '六本木の通りを見下ろす2名様のハイテーブル。']},
  {id: 'G1', area: 'wall', seats: 4, en: 'Corner booth', ja: 'コーナー席', about: ['Benches on two sides, under the dome lamps.', 'ドームランプの下、2方向にベンチがある角の席。']},
  {id: 'G2', area: 'wall', seats: 2, en: 'Wall table for two', ja: '壁側の2名様テーブル', about: ['A small table by the brick columns.', 'レンガの柱のそばの小さなテーブル。']},
  {id: 'G3', area: 'wall', seats: 4, en: 'Graffiti booth 3', ja: 'グラフィティ席 3', about: ['Bench against the painted wall, stools across.', '絵の描かれた壁沿いのベンチと向かいのスツール。']},
  {id: 'G4', area: 'wall', seats: 4, en: 'Graffiti booth 4', ja: 'グラフィティ席 4', about: ['Bench against the painted wall, stools across.', '絵の描かれた壁沿いのベンチと向かいのスツール。']},
  {id: 'G5', area: 'wall', seats: 3, en: 'Graffiti booth 5', ja: 'グラフィティ席 5', about: ['Closest to the darts and the dance floor.', 'ダーツとフロアにいちばん近い席。']},
  {id: 'V12', area: 'vip', seats: 8, en: 'VIP booth', ja: 'VIPブース', about: ['The raised booth under the VIP sign, for a bigger group.', 'VIPサインの下、一段高いブース。グループ向け。']},
  {id: 'V3', area: 'vip', seats: 3, en: 'VIP side table', ja: 'VIPサイドテーブル', about: ['Beside the booth, next to the DJ.', 'ブースの横、DJのそば。']}
];
const ANY = {id: 'ANY', area: null, seats: 0, en: 'No preference', ja: 'おまかせ', about: ['The bar seats you where it suits your group best.', 'お店が人数に合った席をご用意します。']};
const byId = Object.fromEntries([...UNITS, ANY].map(u => [u.id, u]));
const ownerOf = Object.fromEntries(UNITS.flatMap(u => (u.parts || [u.id]).map(p => [p, u.id])));
const PARTS = Object.keys(ownerOf);

const DAYS = [['Sun', '日'], ['Mon', '月'], ['Tue', '火'], ['Wed', '水'], ['Thu', '木'], ['Fri', '金'], ['Sat', '土']];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const addDays = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const dow = iso => new Date(iso).getUTCDay();
// arrivals every half hour from 19:00; after midnight the clock reads 0:00-4:30 on the next calendar day
const SLOTS = Array.from({length: 20}, (_, i) => i / 2);   // hours after 19:00
const clockOf = s => { const h = (19 + Math.floor(s)) % 24; return h + ':' + (s % 1 ? '30' : '00'); };

export default function TablesPage({v}) {
  const {t, ja} = v;
  const now = useTokyo();
  const nights = useMemo(() => Array.from({length: 7}, (_, i) => addDays(now.date, i)), [now.date]);
  const [night, setNight] = useState(now.date);
  const [slot, setSlot] = useState(2);                  // 21:00
  const [size, setSize] = useState(2);
  const [pick, setPick] = useState(null);
  const [hover, setHover] = useState(null);
  const [step, setStep] = useState('choose');           // choose, review
  const [view, setView] = useState('room');             // room, list
  const [state, setState] = useState('waiting');        // waiting, loading, live, flat
  const [progress, setProgress] = useState(0);
  const canvas = useRef(null), room = useRef(null), side = useRef(null), review = useRef(null);

  // tonight's arrivals that have already passed can't be asked for
  const tonight = night === now.date;
  const passed = s => tonight && now.slot <= 10 && s < now.slot;
  const first = SLOTS.find(s => !passed(s)) ?? 0;
  const arrival = passed(slot) ? first : slot;
  const later = !nights.includes(night);

  // the room, loaded once; three.js only arrives if WebGL is worth trying
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (navigator.connection?.saveData) return void setState('flat');
    let live = true; setState('loading');
    const small = Math.min(screen.width, screen.height) < 700;
    const flat = () => { if (live) { setState('flat'); } };
    import('./room3d.js').then(m => {
      if (!live) return;
      room.current = m.open({canvas: canvas.current, root: asset('room/'), reduced, small, intro: false, bookable: PARTS,
        onProgress: x => live && setProgress(x), onFail: flat, onReady: () => live && setState('live'),
        onPick: id => { if (live && id) choose(ownerOf[id]); }, onHover: id => live && setHover(id ? ownerOf[id] : null)});
      canvas.current.room = room.current;   // for the tests
    }).catch(flat);
    return () => { live = false; room.current?.destroy(); room.current = null; };
  }, []);
  const partsOf = id => id && byId[id]?.parts ? byId[id].parts : id && id !== 'ANY' ? [id] : [];
  useEffect(() => {
    const s = {}; for (const p of PARTS) s[p] = 'idle';
    for (const p of partsOf(hover)) s[p] = 'hover';
    for (const p of partsOf(pick)) s[p] = 'picked';
    room.current?.set(s, Boolean(pick && pick !== 'ANY'));
  }, [pick, hover, state]);
  useEffect(() => { if (state === 'live') room.current?.focus(pick && pick !== 'ANY' ? partsOf(pick) : null); }, [pick, state]);
  useEffect(() => {
    const key = e => { if (e.key === 'Escape' && step === 'choose') setPick(null); };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [step]);

  function choose(id) {
    setPick(id); setStep('choose');
    // on a phone the summary sits under the room: bring it up so the guest sees what they picked
    if (id && matchMedia('(max-width: 900px)').matches) requestAnimationFrame(() => side.current?.scrollIntoView({behavior: 'smooth', block: 'nearest'}));
  }
  function toReview() {
    setStep('review');
    requestAnimationFrame(() => { review.current?.focus({preventScroll: true}); side.current?.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'}); });
  }

  const dayName = iso => ja ? `${Number(iso.slice(5, 7))}月${Number(iso.slice(8))}日（${DAYS[dow(iso)][1]}）` : `${DAYS[dow(iso)][0]} ${Number(iso.slice(8))} ${MON[Number(iso.slice(5, 7)) - 1]}`;
  const arrivalDate = arrival >= 5 ? addDays(night, 1) : night;
  const arrivalText = arrival >= 5 ? t(`${clockOf(arrival)} on ${dayName(arrivalDate)}`, `${dayName(arrivalDate)} ${clockOf(arrival)}`) : clockOf(arrival);
  const u = pick && byId[pick];
  const area = u?.area && AREAS.find(a => a.id === u.area);
  const crowded = u && u.seats && size > u.seats;
  const event = events[dow(night)];

  const subject = t(`Table request · ${dayName(night)} · ${size} ${size === 1 ? 'guest' : 'guests'}`, `席の予約リクエスト・${dayName(night)}・${size}名`);
  const body = u && (ja
    ? `プロパガンダ ご担当者様\n\n以下の内容で席の予約を希望します。\n\n営業日：${dayName(night)}\n来店日時：${dayName(arrivalDate)} ${clockOf(arrival)}\n人数：${size}名\n希望席：${u.ja}${u.id !== 'ANY' ? `（${u.id}）` : ''}\nお名前：\n\n予約可能かご確認をお願いいたします。`
    : `Hello Propaganda,\n\nI'd like to request a table.\n\nNight: ${dayName(night)}\nArrival: ${clockOf(arrival)}${arrival >= 5 ? ` (${dayName(arrivalDate)})` : ''}, Tokyo time\nGuests: ${size}\nPreferred table: ${u.en}${u.id !== 'ANY' ? ` (${u.id})` : ''}\nName:\n\nCould you please confirm the booking?\nThank you.`);
  const seatsText = x => x.seats ? t(`about ${x.seats} seats`, `約${x.seats}席`) : '';
  const stepNo = step === 'review' ? 3 : pick ? 2 : 1;

  return <>
    <section className="page-head shell tables-head" aria-labelledby="page-title">
      <div className="page-copy">
        <p className="kicker">{t('Tables', 'お席')}</p>
        <h1 id="page-title">{t('Request a table', <>お席の<br/>予約リクエスト</>)}</h1>
        <p className="lede">{t('Choose the night and where you’d like to sit. The bar replies to confirm your table.',
          '日にちとお好きな席を選んでください。お店からの返信で予約が確定します。')}</p>
      </div>
      <ol className="book-steps" aria-label={t('Steps', '手順')}>
        {[t('Night and guests', '日時と人数'), t('Table', '席'), t('Review and send', '確認して送信')].map((s, i) =>
          <li key={i} aria-current={stepNo === i + 1 ? 'step' : undefined} className={stepNo > i + 1 ? 'done' : ''}><b>{i + 1}</b>{s}</li>)}
      </ol>
    </section>

    <section className="book shell" aria-labelledby="book-title">
      <h2 id="book-title" className="sr">{t('Your request', 'リクエスト内容')}</h2>
      <div className="book-bar">
        <fieldset className="nights">
          <legend>{t('Night', '日にち')}</legend>
          <div className="nights-row">
            {nights.map(d => <button key={d} type="button" aria-pressed={d === night} className="night" onClick={() => setNight(d)}>
              <span>{d === now.date ? t('Tonight', '今夜') : DAYS[dow(d)][ja ? 1 : 0]}</span>
              <strong>{Number(d.slice(8))}</strong>
              {events[dow(d)] && <i title={ja ? events[dow(d)].ja : events[dow(d)].en}/>}
              <span className="sr">{dayName(d)}{events[dow(d)] ? ', ' + (ja ? events[dow(d)].ja : events[dow(d)].en) : ''}</span>
            </button>)}
            <label className={'night later' + (later ? ' on' : '')}>
              <span>{t('Later', 'それ以降')}</span>
              <input type="date" aria-label={t('A later night', 'それ以降の日にち')} min={addDays(now.date, 7)} max={addDays(now.date, 120)}
                value={later ? night : ''} onChange={e => e.target.value && setNight(e.target.value)}/>
            </label>
          </div>
        </fieldset>
        <label className="field arrival">
          <span>{t('Arrival time', '来店時間')}</span>
          <select value={arrival} onChange={e => setSlot(Number(e.target.value))}>
            {SLOTS.map(s => <option key={s} value={s} disabled={passed(s)}>{clockOf(s)}{s >= 5 ? t(' (next day)', '（翌日）') : ''}</option>)}
          </select>
        </label>
        <Stepper v={v} label={t('Guests', '人数')} value={size} set={setSize} min={1} max={40} unit={t('', '名')}/>
      </div>
      {event && <p className="book-event">{t(`${event.en} that night, ${clockOf(event.from - 19)}–${clockOf(event.to - 19)}. The room fills early.`,
        `この日は${event.ja}（${clockOf(event.from - 19)}–${clockOf(event.to - 19)}）。早めに混み合います。`)}</p>}

      <div className={'book-main step-' + step}>
        <div className="book-stage">
          <div className="stage-tools">
            <SegmentedControl size="sm" aria-label={t('Show the room as', '表示方法')} value={view} onValueChange={setView}
              items={[{value: 'room', label: <><Box size={15}/> {t('3D room', '3D')}</>}, {value: 'list', label: <><List size={15}/> {t('List', 'リスト')}</>}]}/>
            {view === 'room' && state === 'live' && <div className="stage-zoom">
              <Round onClick={() => room.current?.zoom(-1)} aria-label={t('Zoom in', 'ズームイン')}><Plus/></Round>
              <Round onClick={() => room.current?.zoom(1)} aria-label={t('Zoom out', 'ズームアウト')}><Minus/></Round>
              <Round onClick={() => { setPick(p => p); room.current?.home(); }} aria-label={t('Show the whole room', '店内全体を表示')}><RotateCcw/></Round>
            </div>}
          </div>
          <div className={'room-stage room-' + state} hidden={view !== 'room'}>
            <img className="room-poster" src={asset('room/poster.webp')} alt={state === 'flat' ? t('The bar seen from above, with its tables', '上から見た店内と席') : ''}/>
            <canvas ref={canvas} role="img" aria-label={t('3D view of the bar. Drag to look around, tap a table to choose it. The list view has every table.',
              '店内の3D表示。ドラッグで見回し、席をタップして選べます。リスト表示にもすべての席があります。')}/>
            {state === 'loading' && <div className="room-load" role="progressbar" aria-label={t('Loading the room', '店内を読み込み中')} aria-valuemin="0" aria-valuemax="100"
              aria-valuenow={Math.round(progress * 100)}><i style={{transform: `scaleX(${progress})`}}/></div>}
            {state === 'live' && <p className="room-hint" aria-hidden="true">{hover && byId[hover] ? <b>{ja ? byId[hover].ja : byId[hover].en}</b>
              : pick ? null : t('Tap a table to choose it', '席をタップして選択')}</p>}
            {state === 'flat' && <p className="room-hint flat">{t('Pick from the list: the 3D room needs WebGL.', '3D表示が使えないため、リストから選んでください。')}</p>}
          </div>
          {(view === 'list' || state === 'flat') && <div className="room-list">
            {AREAS.map(a => <div key={a.id} className="room-area">
              <h3>{ja ? a.ja : a.en}</h3>
              <ul>{UNITS.filter(x => x.area === a.id).map(x => <li key={x.id}>
                <button type="button" className="unit" aria-pressed={pick === x.id} onClick={() => choose(x.id)}
                  onPointerEnter={() => setHover(x.id)} onPointerLeave={() => setHover(null)}>
                  <span className="unit-name">{ja ? x.ja : x.en}</span>
                  <span className="unit-seats">{seatsText(x)}</span>
                  <span className="unit-about">{ja ? x.about[1] : x.about[0]}</span>
                </button>
              </li>)}</ul>
            </div>)}
          </div>}
        </div>

        <aside ref={side} className="book-side" aria-live="polite">
          {step === 'choose' ? <div className="side-choose" key={pick || 'none'}>
            <p className="side-label">{t('Your table', 'お選びの席')}</p>
            {u ? <>
              {area && <p className="kicker">{ja ? area.ja : area.en}</p>}
              <h3 className="side-title">{ja ? u.ja : u.en}</h3>
              <p className="side-about">{ja ? u.about[1] : u.about[0]}</p>
              {u.seats > 0 && <p className="side-seats">{seatsText(u)}<span>{t(' · estimated from photos', '（写真からの目安）')}</span></p>}
              {crowded ? <p className="side-warn">{t('This group may need more than one table. The bar will suggest an arrangement.', 'この人数では複数の席が必要かもしれません。お店から席のご提案があります。')}</p> : null}
            </> : <>
              <h3 className="side-title muted">{t('Choose a table in the room', '店内の席を選んでください')}</h3>
              <p className="side-about">{t('Every table can be requested. The bar confirms what’s free on the night.', 'どの席もリクエストできます。空き状況はお店が確認します。')}</p>
            </>}
            <dl className="side-when">
              <div><dt>{t('Night', '日にち')}</dt><dd>{dayName(night)}</dd></div>
              <div><dt>{t('Arrival', '来店')}</dt><dd>{arrivalText}</dd></div>
              <div><dt>{t('Guests', '人数')}</dt><dd>{t(`${size}`, `${size}名`)}</dd></div>
            </dl>
            <div className="side-actions">
              <Pill filled disabled={!u} onClick={toReview} aria-disabled={!u}>{t('Review request', '内容を確認')}<ArrowRight/></Pill>
              {pick !== 'ANY' && <button type="button" className="line-link" onClick={() => choose('ANY')}>{t('No preference: let the bar choose', 'おまかせにする')}</button>}
            </div>
          </div> : <div className="side-review">
            <button type="button" className="side-back" onClick={() => { setStep('choose'); room.current?.home(); }}><ArrowLeft size={17}/>{t('Change the table', '席を変える')}</button>
            <h3 className="side-title" tabIndex={-1} ref={review}>{t('Review your request', 'リクエスト内容の確認')}</h3>
            <dl className="side-when review">
              <div><dt>{t('Night', '日にち')}</dt><dd>{dayName(night)}</dd></div>
              <div><dt>{t('Arrival', '来店')}</dt><dd>{arrivalText}{t(', Tokyo time', '（日本時間）')}</dd></div>
              <div><dt>{t('Guests', '人数')}</dt><dd>{t(`${size}`, `${size}名`)}</dd></div>
              <div><dt>{t('Table', '席')}</dt><dd>{ja ? u.ja : u.en}{u.id !== 'ANY' && <small> · {u.id}</small>}</dd></div>
            </dl>
            <p className="side-confirm">{t('Your table is confirmed when the bar replies.', 'お店からの返信をもって予約確定となります。')}</p>
            <Reach v={v} subject={subject} body={body}/>
          </div>}
        </aside>
      </div>
      {pick && step === 'choose' && <div className="book-dock">
        <span>{u && (ja ? u.ja : u.en)}</span>
        <Pill filled onClick={toReview}>{t('Review request', '内容を確認')}<ArrowRight/></Pill>
      </div>}
    </section>
  </>;
}
