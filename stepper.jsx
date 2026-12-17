import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { Round } from './ui';

export function Stepper({label, value, set, min, max, unit, v}) {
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
