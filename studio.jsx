import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';
import { Access, Footer, Header, Photo, Sample, useVenue } from './venue';

import Party from './party';

const scenes = [
  ['weekly_photo2.jpg','Guests under the red lanterns','赤い提灯の下で過ごす人々'],
  ['weekly_photo1.jpg','A crowded night at the counter','にぎわうカウンター'],
  ['store_photo4.jpg','The bar counter and illuminated bottles','カウンターとボトル棚の明かり']
];

function StudioHome({v}) {
  const {t,ja} = v;
  const [index,setIndex] = useState(0);
  const current = scenes[index];
  return <>
    <section className="studio-intro">
      <Photo key={current[0]} file={current[0]} fetchPriority="high" alt={current[ja?2:1]} fallback={t('Photo unavailable','写真を表示できません')}/>
      <div className="shell studio-body">
        <div>
          <small>{v.preview}</small>
          <h1>{t('Event studio','イベントスタジオ')}</h1>
          <p className="note">{v.disclosure}</p>
          <div className="actions">
            <a className="primary" href="#schedule">{t('Sample schedule','日程のサンプル')}<ArrowDown size={18}/></a>
            <a className="line-link" href="#access">{t('Find us','アクセス')}<ArrowDown/></a>
          </div>
        </div>
        <div className="roll-controls">
          <button className="circle" aria-label={t('Previous photo','前の写真')} onClick={() => setIndex((index+scenes.length-1)%scenes.length)}><ArrowLeft/></button>
          <output aria-live="polite">0{index+1} / 03<span className="sr">{current[ja?2:1]}</span></output>
          <button className="circle" aria-label={t('Next photo','次の写真')} onClick={() => setIndex((index+1)%scenes.length)}><ArrowRight/></button>
        </div>
      </div>
    </section>
    <Sample v={v}/>
  </>;
}

function App() {
  const v = useVenue(true);
  return <div id="home">
    <Header v={v}/>
    <main id="content">
      {v.party ? <Party v={v}/> : <StudioHome v={v}/>}
      <Access v={v}/>
    </main>
    <Footer v={v}/>
  </div>;
}
createRoot(document.getElementById('app')).render(<App/>);
