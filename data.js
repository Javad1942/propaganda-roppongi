// Content the bar will edit from an admin later: each piece is a JSON file in preview/assets/data/.
// Pages render the copy bundled at build time at once, then swap in the live file if it has changed.
import { useEffect, useState } from 'react';
import site from './preview/assets/data/site.json';
import kings from './preview/assets/data/kings.json';
import shot from './preview/assets/data/shot-of-the-day.json';
import sports from './preview/assets/data/sports.json';

const bundled = {site, kings, 'shot-of-the-day': shot, sports};
const live = {}, asked = {};

export function useData(name) {
  const [data, setData] = useState(live[name] || bundled[name]);
  useEffect(() => {
    let on = true;
    asked[name] ||= fetch('../assets/data/' + name + '.json', {cache: 'no-cache'})
      .then(r => r.ok ? r.json() : null).catch(() => null)
      .then(d => { if (d) live[name] = d; return d; });
    asked[name].then(d => { if (on && d) setData(d); });
    return () => { on = false; };
  }, [name]);
  return data;
}
export const bundledData = bundled;
