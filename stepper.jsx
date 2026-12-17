import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { Round } from './ui';

// step: a number, or a function of the current value and the direction (+1 or -1) for coarser steps on big numbers
export function Stepper({label, value, set, min, max, unit, v, step = 1}) {
  const {t} = v;
  const by = dir => typeof step === 'function' ? step(value, dir) : step;
  const to = dir => Math.min(max, Math.max(min, value + dir * by(dir)));
  return <div className="stepper" role="group" aria-label={label}>
    <span className="stepper-label">{label}</span>
    <div className="stepper-row">
      <Round disabled={value <= min} onClick={() => set(to(-1))}
        aria-label={t('Fewer: ','減らす：') + label}><Minus/></Round>
      <output aria-live="polite">{value}<small>{unit}</small></output>
      <Round disabled={value >= max} onClick={() => set(to(1))}
        aria-label={t('More: ','増やす：') + label}><Plus/></Round>
    </div>
  </div>;
}
