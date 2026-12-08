import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Glass} from 'glisse';
import useEmblaCarousel from 'embla-carousel-react';
import {ArrowLeft, ArrowRight, ArrowUpRight, ArrowUp} from 'lucide-react';
const img=n=>'../assets/'+n;
const scenes = [
  ['lantern-set-flash.webp', '54% 46%'],
  ['song-request.webp', '65% 47%'],
  ['lantern-dance.webp', '65% 48%'],
  ['store_photo2.jpg', '55% 52%'],
  ['backbar-toast-flash.webp', '66% 52%'],
  ['backbar-order-flash.webp', '70% 53%'],
  ['weekly_photo2.jpg', '56% 48%'],
  ['store_photo4.jpg', '58% 50%'],
  ['house-select-flash.webp', '39% 47%'],
  ['two-step-flash.webp', '64% 46%'],
  ['blue-hour-dance.webp', '63% 46%'],
  ['weekly_photo3.jpg', '60% 48%']
];
function BarScenes(){
 const [{current, previous}, setFrame] = useState({current:0, previous:null});
 const [available, setAvailable] = useState([]);
 const [requested, setRequested] = useState(1);
 const [canPlay, setCanPlay] = useState(false);
 const container = React.useRef(null);
 React.useEffect(()=>{
   const reduce = matchMedia('(prefers-reduced-motion: reduce)');
   let inView = true;
   const update = () => setCanPlay(inView && !document.hidden && !reduce.matches);
   const observer = new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;update()});
   observer.observe(container.current); update();
   reduce.addEventListener('change',update);document.addEventListener('visibilitychange',update);
   return ()=>{observer.disconnect();reduce.removeEventListener('change',update);document.removeEventListener('visibilitychange',update)};
 },[]);
 React.useEffect(()=>{
   if(!canPlay) return;
   setRequested(count => Math.max(count, Math.min(current + 2, scenes.length)));
 },[canPlay,current]);
 function skipUnavailable(index){
   if(index === current) setFrame({current:available[0] ?? Math.min(index+1,scenes.length-1),previous:null});
   setRequested(count => Math.min(scenes.length, Math.max(count, index + 2)));
 }
 React.useEffect(()=>{
   if(!canPlay || available.length<2) return;
   const ordered=available.slice().sort((a,b)=>a-b);
   const timer = setInterval(() => setFrame(({current}) => ({
     previous: current, current: ordered[(ordered.indexOf(current) + 1) % ordered.length]
   })), 7000);
   return ()=>clearInterval(timer);
 },[available,canPlay]);
 return <div ref={container} data-glisse-backdrop="" className="panorama" aria-hidden="true">
 {scenes.slice(0,requested).map(([src,position],i)=><img key={src} style={{objectPosition:position}} className={i===current ? (previous===null ? 'scene-first' : 'scene-active') : i===previous ? 'scene-previous' : ''} alt="" src={img(src)} fetchPriority={i===0?'high':'low'} onError={()=>skipUnavailable(i)} onLoad={()=>setAvailable(ids=>ids.includes(i)?ids:[...ids,i])}/>)}
 </div>;
}
function CopyAddress({ja}){
 const address = ja ? '東京都港区六本木3-14-9 ユア六本木2F' : 'Your Roppongi 2F, 3-14-9 Roppongi, Minato-ku, Tokyo';
 const [status,setStatus] = useState('');
 React.useEffect(()=>{if(status){const id=setTimeout(()=>setStatus(''),2600);return ()=>clearTimeout(id)}},[status]);
 async function copy(){
   try{
     if(navigator.clipboard?.writeText) await navigator.clipboard.writeText(address);
     else {
       const field=document.createElement('textarea');
       field.value=address;field.style.cssText='position:fixed;opacity:0;top:0';
       document.body.appendChild(field);
       const trigger=document.activeElement;
       try{field.select();if(!document.execCommand('copy')) throw Error()}finally{field.remove();trigger?.focus({preventScroll:true})}
     }
     setStatus('copied');
   }catch{setStatus('failed')}
 }
 return <div className="copy-address"><button onClick={copy}>{ja?'住所をコピー':'Copy address'}</button><span role="status">{status==='copied'?(ja?'コピーしました':'Copied ✓'):status==='failed'?(ja?'上の住所を選択してください':'Select the address above to copy it.'):''}</span></div>;
}
const nightRoll = [
 ['backbar-order','At the counter','カウンターにて'],
 ['two-step','Two steps into the set','曲に合わせて'],
 ['house-select','The next track','次の一曲'],
 ['backbar-toast','A toast at the bar','カウンターで乾杯'],
 ['ruby-profile','Over the music','音楽の合間に'],
 ['vinyl-cue','On cue','キューを合わせて'],
 ['last-pour','One more round','もう一杯'],
 ['floor-level','From the floor','フロアの足元'],
 ['lantern-set','Under the lanterns','提灯の下で'],
 ['backbar-wide','The last stools','夜更けのカウンター']
];
function NightRoll({ja}){
 const [viewport, api]=useEmblaCarousel({
   align:'start', duration:28,
   breakpoints:{'(prefers-reduced-motion: reduce)':{duration:0}}
 });
 const [index,setIndex]=useState(0);
 const thumbs=React.useRef(null);
 React.useEffect(()=>{
   if(!api) return;
   const sync=()=>setIndex(api.selectedScrollSnap());
   sync();api.on('select',sync).on('reInit',sync);
   return ()=>{api.off('select',sync).off('reInit',sync)};
 },[api]);
 React.useEffect(()=>{
   const strip=thumbs.current;
   if(strip.scrollWidth<=strip.clientWidth) return;
   const item=strip.children[index];
   strip.scrollTo({left:item.offsetLeft-(strip.clientWidth-item.clientWidth)/2,
     behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 },[index]);
 function onKey(event){
   if(!api || event.altKey || event.ctrlKey || event.metaKey) return;
   if(event.key==='ArrowRight') api.scrollNext(true);
   else if(event.key==='ArrowLeft') api.scrollPrev(true);
   else if(event.key==='Home') api.scrollTo(0,true);
   else if(event.key==='End') api.scrollTo(nightRoll.length-1,true);
   else return;
   event.preventDefault();
 }
 const title=ja?'深夜の風景':'After hours';
 const caption=nightRoll[index][ja?2:1];
 return <section className="night-roll" aria-labelledby="roll-title" aria-roledescription={ja?'カルーセル':'carousel'}>
   <div className="roll-head"><h2 id="roll-title">{title}</h2></div>
   <div className="album-layout">
     <div className="album-stage">
       <div ref={viewport} id="roll-track" className="album-viewport" tabIndex={0} role="group" aria-label={title} onKeyDown={onKey}>
         <div className="album-track">{nightRoll.map(([file,en,jp],n)=>
           <div className="album-slide" key={file} aria-hidden={n!==index}>
             <img width="1536" height="1024" draggable={false} loading={index>0 && Math.abs(n-index)<=1 ? "eager" : "lazy"} decoding="async" src={img(file+'-flash.webp')} alt={ja?jp:en}/>
           </div>)}</div>
       </div>
       <div className="album-foot">
         <div className="album-label" role="status"><span>{String(index+1).padStart(2,'0')} / {nightRoll.length}</span><strong>{caption}</strong></div>
         <div className="roll-controls">
           <button type="button" aria-controls="roll-track" aria-label={ja?'前の写真':'Previous photo'} disabled={index===0} onClick={()=>api?.scrollPrev()}><ArrowLeft/></button>
           <button type="button" aria-controls="roll-track" aria-label={ja?'次の写真':'Next photo'} disabled={index===nightRoll.length-1} onClick={()=>api?.scrollNext()}><ArrowRight/></button>
         </div>
       </div>
     </div>
     <div ref={thumbs} className="album-thumbs" role="group" aria-label={ja?'写真を選ぶ':'Choose a photo'}>
       {nightRoll.map(([file,en,jp],n)=><button type="button" key={file} aria-current={index===n?'true':undefined} aria-label={ja?jp:en} aria-controls="roll-track" onClick={()=>api?.scrollTo(n)}>
         <img width="192" height="128" src={img(file+'-thumb.webp')} loading="lazy" alt=""/>
       </button>)}
     </div>
   </div>
 </section>;
}
function Landing(){
 const [ja,setJa]=useState(()=>new URLSearchParams(location.search).get('lang')==='ja');
 const t=(a,b)=>ja?b:a;
 React.useEffect(()=>{document.documentElement.lang=ja?'ja':'en'},[ja]);
 const menu=ja?'https://propaganda6.tokyo/menu.html':'https://propaganda6.tokyo/english/menu.html';
 const photo=(file,alt,cl='')=><img data-layer="photo" className={cl} data-glisse-backdrop="" src={img(file)} alt={alt}/>;
 const link=(href,label,Icon)=><a href={href} data-layer="text">{label}{Icon && <Icon className="link-icon" size={16} aria-hidden="true"/>}</a>;
 return <><header><Glass className="navglass" variant="clear" tint="rgba(18,14,12,.43)" style={{borderRadius:32,"--lg-blur":"10px"}} data-layer="glass">
 <a className="brand" href="#" aria-label="Propaganda">{photo('propaganda-wordmark.png','Propaganda Shot Bar')}</a><nav>{link('#bar',t('Drinks','ドリンク'))}{link('#party',t('Party','イベント'))}{link('#visit',t('Find us','アクセス'))}</nav><button className="lang-toggle" aria-label={t("Switch to Japanese","英語に切り替える")} onClick={()=>setJa(!ja)} data-layer="text">{t('日本語','EN')}</button></Glass></header><section className="hero"><BarScenes/><div className="shade" data-layer="shade"/><div className="ambient-light" aria-hidden="true"/>
 
 <div className="heroBody"><div className="intro"><div className="hero-identity"><img src={img('bar-seal.jpg')} alt={t("Propaganda Shot Bar","プロパガンダ・ショットバー")}/><span className="meta">{t('ROPPONGI, TOKYO','東京・六本木')}<br/>{t('SHOT BAR · EST. 1997','ショットバー · 1997年創業')}</span></div><h1><span data-layer="text">{t('Meet at','六本木の')}</span><em data-layer="text">{t('the bar.','夜へ。')}</em></h1><p data-layer="text">{t('Drinks and late sets in Roppongi since 1997.','1997年から六本木で、ドリンクと音楽を。')}</p></div>
 <Glass id="party" data-layer="glass" className="ticket" variant="clear" tint="rgba(20,14,9,.31)" style={{borderRadius:22,"--lg-blur":"3px"}}><div className="ticketline"><span data-layer="text" className="gold meta">{t('NEXT PARTY','次のイベント')}</span><small data-layer="text">{t('Preview','プレビュー')}</small></div><div className="event-details"><time className="event-date" dateTime="2026-12-18"><span>{t('DEC','12月')}</span><strong>18</strong></time><div><h2 data-layer="text">Velvet Hours</h2><p data-layer="text">{t('Fri · 22:00 JST · Disco / House','金 · 22:00 · Disco / House')}</p></div></div><div className="action"><span data-layer="text">¥2,500</span><a className="ticket-cta" data-layer="button" href={ja ? '../studio/?lang=ja#party' : '../studio/#party'}>{t('View tickets','チケット詳細')}<ArrowRight size={20} aria-hidden="true"/></a></div></Glass></div></section>
 <div className="after-hero"><section className="bar" id="bar" aria-labelledby="nights-heading">
   <div className="barhead"><div><span className="meta gold">{t('WEEKLY PROGRAMME','週間プログラム')}</span><h2 id="nights-heading">{t('Nights at the bar','バーの夜')}</h2></div>{link(menu,t('Drinks menu','ドリンクメニュー'),ArrowUpRight)}</div>
   <div className="night-grid">
     {[
       {file:'last-pour-flash.webp',pos:'54% 48%',label:t('AT THE COUNTER','カウンターにて'),title:t('Happy Hour','ハッピーアワー'),hours:'19:00 — 21:00',description:t('Start the evening with ¥500 drinks.','21時まで、ドリンクを500円で。')},
       {file:'blue-hour-dance.webp',pos:'64% 40%',label:t('ON THE FLOOR','ダンスフロアにて'),title:t('Ladies’ Night','レディースナイト'),hours:t('WED / SAT','水曜 / 土曜'),description:t('¥500 drinks for women all night Wednesday and until 23:00 Saturday.','水曜は終日、土曜は23時まで女性のドリンクは500円。')}
     ].map(night=><article className="night-feature" key={night.file}>
       <img data-glisse-backdrop="" src={img(night.file)} style={{objectPosition:night.pos}} loading="lazy" alt=""/>
       <Glass className="night-caption" variant="clear" tint="rgba(23,14,12,.51)" style={{borderRadius:18,'--lg-blur':'7px'}}>
         <div className="night-meta"><span className="meta gold">{night.label}</span><span>{night.hours}</span></div>
         <h3>{night.title}</h3><p>{night.description}</p>
       </Glass>
     </article>)}
   </div>
 </section>
 <NightRoll ja={ja}/>
 <section className="selection" aria-labelledby="drinks-title">
   <div><span className="meta gold">{t('FROM THE MENU','メニューより')}</span><h2 id="drinks-title">{t('House pours','バーのおすすめ')}</h2></div>
   <dl className="drink-list">{[
     [t('Kamikaze Blue','カミカゼ・ブルー'),t('Blueberry shooter','ブルーベリーフレーバー'), '¥900'],
     [t('Lemon Drop','レモンドロップ'),t('Propaganda style','プロパガンダスタイル'),'¥1,000'],
     [t('Fresh Mojito','フレッシュモヒート'),t('Cocktail','カクテル'),'¥1,200'],
     [t('Kirin Ichiban','キリン一番搾り'),t('On draft','生ビール'),'¥900']
   ].map(([name,note,price])=><div key={name}><dt>{name}<small>{note}</small></dt><dd>{price}</dd></div>)}</dl>
 </section>
 <section className="story"><div className="story-photo">{photo('store_photo4.jpg',t('The counter at The Prop','プロパガンダのカウンター'))}</div><article><span className="meta gold">{t('ROPPONGI · SINCE 1997','六本木 · 1997年創業')}</span><h2>{t('Locals call it The Prop.','愛称は「The Prop」。')}</h2><p>{t('Pull up a stool for an after-work drink, ask the DJ for a track, or stay on the floor until the last set. The Prop has been bringing Roppongi regulars and first-time visitors together since 1997.','仕事帰りにカウンターで一杯。好きな曲をリクエストしたら、そのまま夜明けまでダンスフロアへ。1997年から、常連も旅の途中の人も六本木で迎えてきました。')}</p><dl className="night-notes"><div><dt>{t('Opening hours','営業時間')}</dt><dd>19:00 — 05:00</dd></div></dl></article></section>
 <section className="book"><div><span className="meta gold">{t('PRIVATE PARTIES','貸切パーティー')}</span><h2>{t('Make a night of it.','集まるなら、ここで。')}</h2><p>{t('Birthdays, wedding after-parties and farewell nights. The room holds 45 seated or 120 standing. Tell the bar your date and group size.','誕生日、結婚式の二次会、送別会に。着席45名、立食120名。ご希望の日程と人数をお知らせください。')}</p></div><div className="book-links">{link('mailto:propaganda@propaganda6.tokyo',t('Enquire by email','メールで問い合わせ'),ArrowUpRight)}{link('tel:+81334230988','03-3423-0988')}</div></section>
 <section className="visit" id="visit">{photo('store_photo1.jpg','Propaganda entrance')}<Glass variant="clear" tint="rgba(18,12,9,.36)" data-layer="glass" className="directions" style={{borderRadius:18}}><div><span className="meta" data-layer="text">{t('FIND THE BAR','アクセス')}</span><h2 data-layer="text">{t('Roppongi Station · 3 min walk','六本木駅から徒歩3分')}</h2><p data-layer="text">{t('Your Roppongi 2F, 3-14-9 Roppongi','東京都港区六本木3-14-9 ユア六本木2F')}</p></div><div className="visit-actions">{link('https://www.google.com/maps?cid=4595415016639323247',t('Open map','地図を開く'),ArrowUpRight)}<CopyAddress ja={ja}/></div></Glass></section></div><footer className="colophon"><img src={img('propaganda-wordmark.png')} alt="Propaganda"/><span>SHOT BAR　/　六本木</span>{link('#',t('Back to top','トップへ'),ArrowUp)}</footer></>;
}
createRoot(document.getElementById('root')).render(<Landing/>);


