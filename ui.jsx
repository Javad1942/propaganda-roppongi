import React from 'react';
import { Button, Glass } from 'glisse';

export { Button, Glass };

// Glisse's Button is only ever a <button> and stops at 40px. Links and the large calls to action
// are the same pressable glass, shaped here.
export function Pill({href, filled, className = '', children, ...props}) {
  const face = <Glass interactive className="pill-face" tint={filled ? '#f6c367' : undefined}>{children}</Glass>;
  const name = 'pill ' + (filled ? 'primary ' : 'line-link ') + className;
  return href ? <a href={href} className={name} {...props}>{face}</a> : <button type="button" className={name} {...props}>{face}</button>;
}
export const Round = ({className = '', children, ...props}) =>
  <Button size="lg" className={'circle ' + className} icon={children} {...props}/>;
