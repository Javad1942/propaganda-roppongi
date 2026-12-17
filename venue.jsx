import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Glass, Pill, Round } from './ui';
import { isGliding, startSmooth } from './smooth';
import { ArrowUp, ArrowUpRight, CarTaxiFront, Copy, Globe2, Menu, X } from 'lucide-react';

export const asset = name => '../assets/' + name;
export const maps = 'https://www.google.com/maps?cid=4595415016639323247';
const email = 'propaganda@propaganda6.tokyo';
const languageKey = 'propaganda.language';
const readPreference = () => {
  try { return localStorage.getItem(languageKey); } catch { return null; }
};
function readLanguage() {
  const value = new URL(location.href).searchParams.get('lang');
  if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') {
    const saved = readPreference();
    if (saved) return saved === 'ja';
  }
  return (['en', 'ja'].includes(value) ? value : readPreference()) === 'ja';
}
// page: 'counter' (default), 'studio' (true is accepted for older callers), or a house page: 'menu', 'parties', 'ranking'.
export function useVenue(page = 'counter') {
  if (page === true) page = 'studio';
  if (!page) page = 'counter';
  const studio = page === 'studio';
  const house = !studio && page !== 'counter';
  const [ja, setJa] = useState(readLanguage);
  const [hash, setHash] = useState(location.hash);
  const t = (en, jp) => ja ? jp : en;
  const lang = t('en', 'ja');
  const preview = t('Design preview', 'デザインプレビュー');
  const notice = t('Sample event. Tickets are sold on the bar’s Square page.', 'サンプルイベントです。チケットはお店のSquareページで販売しています。');
  const disclosure = ja ? <><span>サンプルイベントです。</span><span>チケットはお店のSquareページで販売しています。</span></> : notice;
  const entry = t('Tickets', 'チケット');
  const party = !house && (hash === '#party' || hash === '#tickets');
  const sample = party || (!house && hash === '#schedule') || studio;
  const pageTitle = {
    menu: t('Drinks menu', 'ドリンクメニュー'),
    parties: t('Private parties', '貸切パーティー'),
    ranking: t('Shot Kings', 'ショットキング')
  }[page];
  function link(route, anchor = '') {
    return '../' + route + '/?lang=' + lang + anchor;
  }
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    const url = new URL(location.href);
    url.searchParams.set('lang', lang);
    history.replaceState(history.state, '', url);
    try { localStorage.setItem(languageKey, lang); } catch {}
  }, [lang, hash]);
  useEffect(startSmooth, []);
  useLayoutEffect(() => {
    document.title = [
      sample && notice, party && 'Velvet Hours',
      pageTitle,
      studio ? t('Event studio', 'イベントスタジオ') : t('Propaganda Shot Bar, Roppongi', '六本木ショットバー・プロパガンダ'),
      preview
    ].filter(Boolean).join(' | ');
  }, [sample, party, lang, page]);
  useEffect(() => {
    const route = () => setHash(location.hash);
    const restored = e => {
      route();
      const saved = readPreference();
      if (e.persisted && saved) setJa(saved === 'ja');
    };
    window.addEventListener('hashchange', route);
    window.addEventListener('pageshow', restored);
    return () => {
      window.removeEventListener('hashchange', route);
      window.removeEventListener('pageshow', restored);
    };
  }, []);
  useLayoutEffect(() => {
    // Native fragments may resolve before the React tree exists, especially on a cold deep link.
    const aliases = studio ? { '#visit':'access' } : house ? { '#access':'visit' } : { '#access':'visit', '#schedule':'party', '#tickets':'party' };
    const id = aliases[hash] || hash.slice(1);
    if (id && !isGliding()) document.getElementById(id)?.scrollIntoView({ block:'start' });
  }, [hash, studio]);
  return {ja, t, lang, preview, notice, disclosure, entry, party, hash, link, studio, house, page, switchLanguage:() => setJa(!ja)};
}

export function Photo({file, alt, fallback, ...props}) {
  const [failed, setFailed] = useState(null);
  if (failed === file) return <span className="photo-missing" role="img" aria-label={fallback}>{fallback}</span>;
  return <img src={asset(file)} width="900" height="600" alt={alt} onError={() => setFailed(file)} {...props}/>;
}

export function Modal({title, id, close, children, keyboard, t}) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={ref} className={keyboard ? 'instant' : ''} aria-labelledby={id}
    onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.target === ref.current) close(); }}>
    <Glass variant="regular" className="dialog-glass" aria-hidden="true"/>
    <div className="dialog-body">
      <div className="dialog-head">
        <h2 id={id}>{title}</h2>
        <Round autoFocus aria-label={t('Close','閉じる')} onClick={close}><X/></Round>
      </div>
      {children}
    </div>
  </dialog>;
}

function Wordmark({v}) {
  const [failed, setFailed] = useState(false);
  return <a className="wordmark" aria-label={v.t('Propaganda home','プロパガンダのホーム')} href={v.page === 'counter' ? '#home' : v.link('counter')}>
    {failed ? 'Propaganda' : <img src={asset('propaganda-wordmark.webp')} alt="" width="520" height="218" onError={() => setFailed(true)}/>}
  </a>;
}

export function Header({v}) {
  const {t, studio, link, hash, page} = v;
  const [menu, setMenu] = useState(null);
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const sync = () => setSolid(window.scrollY > 32);
    sync();
    window.addEventListener('scroll', sync, {passive:true});
    return () => window.removeEventListener('scroll', sync);
  }, []);
  useEffect(() => { setMenu(null); }, [hash]);
  const items = studio ? [
    [link('counter'), t('The bar','バーの紹介')],
    ['#schedule', t('Sample schedule','日程のサンプル')],
    [link('parties'), t('Private parties','貸切パーティー')],
    ['#access', t('Find us','アクセス')]
  ] : [
    [page === 'menu' ? '#content' : link('menu'), t('Menu','メニュー'), 'menu'],
    [page === 'tables' ? '#content' : link('tables'), t('Tables','お席'), 'tables'],
    [page === 'parties' ? '#content' : link('parties'), t('Private parties','貸切パーティー'), 'parties'],
    [page === 'ranking' ? '#content' : link('ranking'), t('Shot Kings','ショットキング'), 'ranking'],
    ['#visit', t('Find us','アクセス')]
  ];
  const links = items.map(([href,label,id]) => <a key={href} href={href} aria-current={id && id === page ? 'page' : undefined}
    onClick={() => setMenu(null)}>{label}</a>);
  const navName = t('Main navigation','メインナビゲーション');
  return <>
    <a className="skip" href="#content">{t('Skip to content','本文へ移動')}</a>
    <header className={'mast' + (solid || (v.house && v.page !== 'menu') || (studio && v.party) ? ' solid' : '')}>
      <div className="shell mast-row">
        <Wordmark v={v}/>
        <nav aria-label={navName}><Glass className="nav-glass">{links}</Glass></nav>
        <div className="utilities">
          <Button size="lg" className="language" icon={<Globe2/>} onClick={v.switchLanguage}>
            <span lang={t('ja','en')}>{t('日本語','EN')}</span><span className="sr"> {t('Switch to Japanese','英語に切り替える')}</span>
          </Button>
          <Button size="lg" className="menu-toggle" icon={<Menu/>} aria-label={t('Open menu','メニューを開く')} aria-haspopup="dialog"
            onClick={e => setMenu({keyboard:e.detail === 0})}/>
        </div>
      </div>
    </header>
    {menu && <Modal t={t} title={t('Menu','メニュー')} id="menu-title" close={() => setMenu(null)} keyboard={menu.keyboard}>
      <nav className="menu-list" aria-label={navName}>{links}</nav>
      <small>{v.preview}</small>
    </Modal>}
  </>;
}

export function Directions({v}) {
  return <Pill filled href={maps} target="_blank" rel="noreferrer">
    {v.t('Get directions','地図で見る')}<ArrowUpRight size={20}/>
  </Pill>;
}

export function Contact({v}) {
  return <div className="contact">
    <a href={'mailto:' + email} aria-label={v.t('Email the bar at ','メールでのお問い合わせ先 ')+email}>{email}</a>
    <a href="tel:+81334230988" aria-label={v.t('Call the bar at ','電話でのお問い合わせ先 ')+'03-3423-0988'}>03-3423-0988</a>
  </div>;
}

export function Access({v}) {
  const {t} = v;
  const [status,setStatus] = useState('');
  const [taxi,setTaxi] = useState(null);
  const ref = useRef(null);
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(''), 3000);
    return () => clearTimeout(timer);
  }, [status]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(ref.current.innerText.replace(/\n/g, ' '));
      setStatus('copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(ref.current);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      setStatus('selected');
    }
  }
  return <section className="access shell" id={v.studio ? 'access' : 'visit'} aria-labelledby="access-title">
    <div className="access-copy">
      <h2 id="access-title" className="rise">{t('Find the bar','アクセス')}</h2>
      <address ref={ref}>
        {t('Yua Roppongi Building 2F','東京都港区六本木3-14-9')}<br/>
        {t('3-14-9 Roppongi, Minato-ku, Tokyo','ユア六本木 2F')}
      </address>
      <ol className="route">
        <li>{t('Start at Roppongi Crossing, three minutes away on foot.','六本木交差点からスタート。徒歩3分です。')}</li>
        <li>{t('Walk toward Tokyo Tower and pass two traffic lights.','東京タワー方面へ、信号を二つ進みます。')}</li>
        <li>{t('Look for FamilyMart on your left. We’re on the second floor, right above it.','左手にファミリーマートのあるビルが目印。その2階です。')}</li>
      </ol>
      <div className="actions"><Directions v={v}/>
        <Button size="lg" className="copy" icon={<Copy/>} onClick={copy}>{t('Copy address','住所をコピー')}</Button>
        {!v.ja && <Button size="lg" className="taxi" icon={<CarTaxiFront/>} aria-haspopup="dialog" onClick={e => setTaxi({keyboard:e.detail === 0})}>Show a taxi driver</Button>}
      </div>
      <span className="copy-status" role="status">{status === 'copied' ? t('Address copied','住所をコピーしました') :
        status === 'selected' ? t('Address selected. Use Copy on your device.','住所を選択しました。端末のコピー機能をお使いください。') : ''}</span>
      <Contact v={v}/>
      {taxi && <Modal t={t} title="For your driver" id="taxi-title" keyboard={taxi.keyboard} close={() => setTaxi(null)}>
        <div className="taxi-card" lang="ja">
          <p>ここまでお願いします。</p>
          <p className="taxi-address">東京都港区<br/>六本木3-14-9<br/>ユア六本木</p>
          <p>1階にファミリーマートがあるビルです。<br/>電話　03-3423-0988</p>
        </div>
        <small>It says: “Please take me here”, with the address, the FamilyMart on the ground floor and our phone number.</small>
      </Modal>}
    </div>
    <div className="access-photo drift">
      <Photo file="store_photo1.jpg" loading="lazy" alt={t('Propaganda’s wooden sign','プロパガンダの木製看板')} fallback={t('Sign photo unavailable','看板の写真を表示できません')}/>
    </div>
  </section>;
}

export function Sample({v}) {
  const {studio,t} = v;
  return <section className="sample" id={studio?'schedule':'party'} aria-labelledby="sample-title">
    <Glass variant="regular" className="shell sample-row">
      <img className="seal" src={asset('bar-seal.jpg')} loading="lazy" alt="" width="1254" height="1254" onError={e=>e.target.hidden=true}/>
      <div>
        <p className="note">{v.disclosure}</p>
        <h2 id="sample-title">Velvet Hours</h2>
      </div>
      <Pill href={studio ? '#party' : v.link('studio','#party')}>{v.entry}<ArrowUpRight/></Pill>
    </Glass>
  </section>;
}

// Facts republished from the current venue site carry this label until the bar confirms them.
export function Verify({v, className = ''}) {
  return <p className={'verify ' + className}>{v.t('From the bar’s menus, December schedule and website. The venue still has to confirm hours and prices.',
    '店内メニュー、12月の予定表、公式サイトの情報です。営業時間・料金は店舗の確認待ちです。')}</p>;
}

export function Footer({v}) {
  return <footer className="shell bottom">
    <Wordmark v={v}/>
    <small>{v.preview}</small>
    {!v.studio && <a href={v.link('studio','#schedule')}>{v.t('Sample schedule','日程のサンプル')}</a>}
    <a href={v.party && v.studio ? '#party' : '#home'}>{v.t('Back to top','トップへ')}<ArrowUp size={16}/></a>
  </footer>;
}
