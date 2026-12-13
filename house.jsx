import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, Mail, Minus, Phone, Plus } from 'lucide-react';
import { Glass, Pill, Round } from './ui';
import { Access, Footer, Header, Photo, Verify, asset, useVenue } from './venue';
import { kings, party } from './house-data';
import MenuPage from './menu';

const yen = n => '¥' + n.toLocaleString('en-US');
const email = 'propaganda@propaganda6.tokyo';

function PageHead({v, kicker, title, lede, children, className = ''}) {
  return <section className={'page-head shell ' + className} aria-labelledby="page-title">
    <div className="page-copy">
      <p className="kicker">{kicker}</p>
      <h1 id="page-title">{title}</h1>
      {lede && <p className="lede">{lede}</p>}
      <Verify v={v}/>
    </div>
    {children}
  </section>;
}

/* ---------- Private parties ---------- */

function Stepper({label, value, set, min, max, unit, v}) {
  const {t} = v;
  return <div className="stepper" role="group" aria-label={label}>
    <span className="stepper-label">{label}</span>
    <div className="stepper-row">
      <Round disabled={value <= min} onClick={() => set(value - 1)}
        aria-label={t('Fewer: ','減らす：') + label}><Minus/></Round>
      <output aria-live="polite">{value}<small>{unit}</small></output>
      <Round disabled={value >= max} onClick={() => set(value + 1)}
        aria-label={t('More: ','増やす：') + label}><Plus/></Round>
    </div>
  </div>;
}

function PartiesPage({v}) {
  const {t,ja} = v;
  const [men,setMen] = useState(6);
  const [women,setWomen] = useState(6);
  const [hours,setHours] = useState(party.hours);
  const guests = men + women;
  const extra = hours - party.hours;
  const total = men * party.men + women * party.women + guests * extra * party.extension;
  const short = guests < party.minimum;
  const crowded = guests > party.standing;
  const people = n => t(n + (n === 1 ? ' guest' : ' guests'), n + '名');

  const subject = t('Private party enquiry','貸切パーティーのお問い合わせ');
  const body = ja
    ? `ご希望日：\nお名前：\n人数：男性${men}名・女性${women}名（計${guests}名）\n時間：${hours}時間\n目安の金額：${yen(total)}\n内容（誕生日・二次会など）：\n`
    : `Date:\nName:\nGuests: ${men} men, ${women} women (${guests} total)\nLength: ${hours} hours\nEstimate shown on the preview: ${yen(total)}\nOccasion:\n`;
  const mailto = 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);

  const occasions = ja
    ? ['誕生日会','結婚式の二次会','忘年会','歓迎会・送別会','懇親会','バチェラー・パーティー']
    : ['Birthdays','Wedding after-parties (nijikai)','Year-end parties','Welcome and farewell parties','Team socials','Bachelor and bachelorette nights'];

  return <>
    <PageHead v={v} className="with-photo" kicker={t('Private parties','貸切パーティー')}
      title={t(<>Bring <em>everyone.</em></>,<>みんなで、<br/>二階へ。</>)}
      lede={t('Book the bar for groups of ten or more. Two hours of free-flow drinks, music on request and room for up to 120.',
        '10名様から貸切でご利用いただけます。2時間飲み放題、リクエストできる音楽、最大120名様まで。')}>
      <div className="page-photo">
        <Photo file="weekly_photo3.jpg" fetchPriority="high" alt={t('Friends raising their glasses at the bar','グラスを合わせて乾杯する様子')}
          fallback={t('Photo unavailable','写真を表示できません')}/>
      </div>
    </PageHead>

    <section className="shell plan" aria-labelledby="plan-title">
      <Glass variant="regular" className="plan-card">
        <p className="kicker">{t('The plan','プラン')}</p>
        <h2 id="plan-title">{t(<>Two hours, <em>free flow</em></>,'2時間飲み放題')}</h2>
        <dl className="plan-prices">
          <div><dt>{t('Men','男性')}</dt><dd>{yen(party.men)}</dd></div>
          <div><dt>{t('Women','女性')}</dt><dd>{yen(party.women)}</dd></div>
        </dl>
        <ul className="plan-terms">
          <li>{t('Per person, for groups of 10 or more','お一人様あたり・10名様から')}</li>
          <li>{t('Extend by the hour: ' + yen(party.extension) + ' per person','延長は1時間につきお一人様' + yen(party.extension))}</li>
          <li>{t(`Up to ${party.standing} standing or ${party.seated} seated`,`立食${party.standing}名・着席${party.seated}名まで`)}</li>
        </ul>
      </Glass>
      <div className="occasions">
        <h2 id="occasions-title" className="small-title">{t('Made for','こんな集まりに')}</h2>
        <ul aria-labelledby="occasions-title">{occasions.map(o => <li key={o}>{o}</li>)}</ul>
        <p className="organisers">{t('Event organisers: the bar is always open to new nights. Get in touch.',
          'パーティー・イベントのオーガナイザーも随時募集しています。お気軽にご相談ください。')}</p>
      </div>
    </section>

    <section className="shell estimate" aria-labelledby="estimate-title">
      <div className="estimate-copy">
        <h2 id="estimate-title">{t(<>Rough <em>estimate</em></>,'料金の目安')}</h2>
        <p>{t('Set your group and length. The bar confirms the final price when you book.',
          '人数と時間を選ぶと目安が分かります。正式な金額はご予約時にお店が確認します。')}</p>
      </div>
      <Glass variant="regular" className="estimate-card">
        <div className="steppers">
          <Stepper v={v} label={t('Men','男性')} value={men} set={setMen} min={0} max={party.standing} unit={t('','名')}/>
          <Stepper v={v} label={t('Women','女性')} value={women} set={setWomen} min={0} max={party.standing} unit={t('','名')}/>
          <Stepper v={v} label={t('Hours','時間')} value={hours} set={setHours} min={party.hours} max={5} unit={t(' h','時間')}/>
        </div>
        <div className="estimate-total" role="status" aria-live="polite">
          <span>{people(guests)} · {t(hours + ' hours', hours + '時間')}</span>
          <strong>{yen(total)}</strong>
        </div>
        {short && <p className="estimate-warn">{t(`Plans start at ${party.minimum} guests. Add ${party.minimum - guests} more, or call the bar about smaller groups.`,
          `プランは${party.minimum}名様からです。あと${party.minimum - guests}名様、または少人数の場合はお電話でご相談ください。`)}</p>}
        {crowded && <p className="estimate-warn">{t(`That is over the ${party.standing}-guest capacity. Call the bar to talk it through.`,
          `定員${party.standing}名を超えています。お電話でご相談ください。`)}</p>}
        {!short && !crowded && guests > party.seated && <p className="estimate-note">{t(`Over ${party.seated} guests, most of the room will be standing.`,
          `${party.seated}名様を超える場合は立食が中心になります。`)}</p>}
        <div className="actions">
          <Pill filled href={mailto}><Mail size={18}/>{t('Email the bar','メールで問い合わせる')}</Pill>
          <Pill href="tel:+81334230988"><Phone size={17}/>03-3423-0988</Pill>
        </div>
        <p className="estimate-note">{t('Opens your own email app with these details filled in. Nothing is sent from this page.',
          'お使いのメールアプリが開き、内容が入力されます。このページから送信されることはありません。')}</p>
      </Glass>
    </section>
  </>;
}

/* ---------- Shot Kings ---------- */

function RankingPage({v}) {
  const {t,link} = v;
  const record = Math.max(...kings.map(k => k[2]));
  const total = kings.reduce((sum,k) => sum + k[2], 0);
  const titles = name => kings.filter(k => k[1] === name).length;
  const champion = kings.find(k => k[2] === record);
  return <>
    <PageHead v={v} className="kings-head" kicker={t('Shot ranking · 2009–2016','ショットランキング　2009–2016')}
      title={t(<>Shot <em>Kings</em></>,<>ショット<br/>キング</>)}
      lede={t('Every year the bar counted who drank the most shots. These are the winners, from the bar’s own archive.',
        '1年間で最も多くショットを飲んだお客様を、お店が毎年記録してきました。歴代の王者たちです。')}>
      <Glass variant="regular" className="record">
        <span className="record-number">{record.toLocaleString('en-US')}</span>
        <span>{t(`shots in one year · ${champion[1]}, ${champion[0]}`,`杯（1年間）· ${champion[1]}、${champion[0]}年`)}</span>
      </Glass>
    </PageHead>
    <section className="shell kings" aria-labelledby="kings-list-title">
      <h2 id="kings-list-title" className="sr">{t('Winners by year','年度別の王者')}</h2>
      <ol className="kings-list">
        {kings.map(([year,name,shots]) => <li key={year} className={shots === record ? 'top' : ''}>
          <span className="king-year">{year}</span>
          <span className="king-name">{name}{titles(name) > 1 && <small>{t(`${titles(name)}-time king`,`${titles(name)}度の王者`)}</small>}</span>
          <span className="king-count">{shots.toLocaleString('en-US')}<small>{t(' shots','杯')}</small></span>
          <span className="king-bar" aria-hidden="true"><i style={{width: (shots / record * 100).toFixed(1) + '%'}}/></span>
        </li>)}
      </ol>
      <div className="kings-foot">
        <p>{t(`${total.toLocaleString('en-US')} shots between eight champions.`,`8人の王者で合計${total.toLocaleString('en-US')}杯。`)}</p>
        <Pill href={link('menu', '#shots')}>{t('See the shots menu','ショットメニューを見る')}<ArrowRight/></Pill>
      </div>
    </section>
  </>;
}

const pages = {menu: MenuPage, parties: PartiesPage, ranking: RankingPage};
const page = pages[document.body.dataset.page] ? document.body.dataset.page : 'menu';

function App() {
  const v = useVenue(page);
  const Page = pages[page];
  return <div id="home">
    <Header v={v}/>
    <main id="content" className={'house house-' + page}>
      <Page v={v}/>
      <Access v={v}/>
    </main>
    <Footer v={v}/>
  </div>;
}
createRoot(document.getElementById('app')).render(<App/>);
