import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Glass } from './ui';
import { Access, Footer, Header, Photo, Verify, useVenue } from './venue';
import { Reach } from './reach';
import { useData } from './data';
import MenuPage from './menu';
import TablesPage from './tables';
import Kings from './kings';
import { Stepper } from './stepper';

function PageHead({v, kicker, title, lede, children, className = '', verify = true}) {
  return <section className={'page-head shell ' + className} aria-labelledby="page-title">
    <div className="page-copy">
      <p className="kicker">{kicker}</p>
      <h1 id="page-title">{title}</h1>
      {lede && <p className="lede">{lede}</p>}
      {verify && <Verify v={v}/>}
    </div>
    {children}
  </section>;
}

/* ---------- Private parties ---------- */

function PartiesPage({v}) {
  const {t,ja} = v;
  const [guests,setGuests] = useState(20);
  const [occasion,setOccasion] = useState(null);
  const [date,setDate] = useState('');
  const [note,setNote] = useState('');
  const today = new Date().toISOString().slice(0,10);
  const occasions = [['Birthday','誕生日会'],['Wedding after-party (nijikai)','結婚式の二次会'],['Year-end party','忘年会'],
    ['Welcome or farewell','歓迎会・送別会'],['Team social','懇親会'],['Bachelor or bachelorette','バチェラー・パーティー'],['Something else','その他']];
  const day = date ? new Date(date + 'T12:00').toLocaleDateString(ja ? 'ja-JP' : 'en-GB', {weekday:'short', day:'numeric', month:'long', year:'numeric'}) : '';
  const subject = t('Private party enquiry','貸切パーティーのお問い合わせ');
  const body = ja
    ? `ご希望日：${day || '未定'}\n人数：約${guests}名\n内容：${occasion !== null ? occasions[occasion][1] : ''}\n${note ? 'ご要望：' + note + '\n' : ''}お名前：\nご連絡先：\n`
    : `Date: ${day || 'not fixed yet'}\nGuests: about ${guests}\nOccasion: ${occasion !== null ? occasions[occasion][0] : ''}\n${note ? 'Notes: ' + note + '\n' : ''}Name:\nBest way to reach me:\n`;

  return <>
    <PageHead v={v} className="with-photo" kicker={t('Private parties','貸切パーティー')}
      title={t(<>Bring <em>everyone.</em></>,<>みんなで、<br/>二階へ。</>)}
      lede={t('Book the whole bar for your group: up to 120 standing or 45 seated, with music on request. Tell us your night and the bar puts the plan and price together with you.',
        '最大で立食120名・着席45名まで、お店を貸し切ってご利用いただけます。音楽のリクエストも可能です。ご希望の日と人数をお知らせいただければ、プランと料金をご相談のうえご案内します。')}>
      <div className="page-photo">
        <Photo file="night-cheers.jpg" fetchPriority="high" alt={t('A packed counter raising their glasses while the bartender pours','バーテンダーが注ぐなか、満員のカウンターでグラスを掲げる人たち')}
          fallback={t('Photo unavailable','写真を表示できません')}/>
      </div>
    </PageHead>

    <section className="shell enquiry" aria-labelledby="enquiry-title">
      <div className="enquiry-copy">
        <h2 id="enquiry-title">{t(<>Tell us <em>your night</em></>,'ご希望をお聞かせください')}</h2>
        <p>{t('Prices depend on the night, the group and the plan, so the bar quotes each party itself. Fill in what you know; it goes into a message you send from your own email or phone.',
          '料金は日程・人数・プランによって異なるため、パーティーごとにお店からご案内します。分かる範囲で入力すると、ご自身のメールやアプリから送れるメッセージになります。')}</p>
        <ul className="enquiry-facts">
          <li><b>120</b>{t('standing','立食（名）')}</li>
          <li><b>45</b>{t('seated','着席（名）')}</li>
          <li><b>19:00–5:00</b>{t('the bar’s hours','営業時間')}</li>
        </ul>
      </div>
      <Glass variant="regular" className="enquiry-card">
        <div className="enquiry-row">
          <label className="field">
            <span>{t('Date','ご希望日')}</span>
            <input type="date" min={today} value={date} onChange={e => setDate(e.target.value)}/>
          </label>
          <Stepper v={v} label={t('Guests, about','人数（目安）')} value={guests} set={setGuests} min={2} max={120} unit={t('','名')}
            step={(n, dir) => n + dir > 10 ? 5 : 1}/>
        </div>
        <fieldset className="occasion">
          <legend>{t('Occasion','内容')}</legend>
          <div>{occasions.map((o,i) => <button key={o[0]} type="button" aria-pressed={occasion === i} onClick={() => setOccasion(occasion === i ? null : i)}>{ja ? o[1] : o[0]}</button>)}</div>
        </fieldset>
        <label className="field">
          <span>{t('Anything else (optional)','その他のご要望（任意）')}</span>
          <textarea rows={3} maxLength={600} value={note} onChange={e => setNote(e.target.value)}
            placeholder={t('Music, a cake, a speech, a budget…','音楽、ケーキ、スピーチ、ご予算など')}/>
        </label>
        <Reach v={v} subject={subject} body={body}/>
      </Glass>
    </section>

    <section className="shell made-for" aria-labelledby="occasions-title">
      <h2 id="occasions-title" className="small-title">{t('Made for','こんな集まりに')}</h2>
      <ul aria-labelledby="occasions-title">{occasions.slice(0,6).map(o => <li key={o[0]}>{ja ? o[1] : o[0]}</li>)}</ul>
      <p className="organisers">{t('Event organisers: the bar is always open to new nights. Get in touch the same way.',
        'パーティー・イベントのオーガナイザーも随時募集しています。上記からお気軽にご相談ください。')}</p>
    </section>
  </>;
}

/* ---------- Shot Kings ---------- */

function RankingPage({v}) {
  const {t} = v;
  return <>
    <PageHead v={v} className="kings-head" verify={false} kicker={t('Shot ranking', 'ショットランキング')}
      title={t(<>Shot <em>Kings</em></>,<>ショット<br/>キング</>)}
      lede={t('Three boards hang by the counter: this month’s race, every month’s winner this year, and the names that stay on the wall for good.',
        'カウンター横の3つのボード。今月の争い、今年の月間チャンピオン、そしてずっと残る歴代の名前。')}/>
    <Kings v={v}/>
  </>;
}

const pages = {menu: MenuPage, parties: PartiesPage, ranking: RankingPage, tables: TablesPage};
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
