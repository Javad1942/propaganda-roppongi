import React from 'react';
import { CreditCard, Mail, MessageCircle, Phone } from 'lucide-react';
import { Pill } from './ui';
import { useData } from './data';

// How a guest reaches the bar about a party or a table. The page only composes the message:
// it opens the guest's own email or LINE with the details filled in, and nothing is stored or sent from here.
export function mailto(email, subject, body) {
  return 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}
// LINE opens a chat with an official account and can carry the message: https://line.me/R/oaMessage/{id}/?{text}
const lineLink = (id, text) => 'https://line.me/R/oaMessage/' + encodeURIComponent(id) + '/?' + encodeURIComponent(text);

export function Reach({v, subject, body, deposit = true, className = ''}) {
  const {t} = v;
  const {contact, square} = useData('site');
  return <div className={'reach ' + className}>
    <div className="actions">
      <Pill filled href={mailto(contact.email, subject, body)}><Mail size={18}/>{t('Send by email','メールで送る')}</Pill>
      {contact.line && <Pill href={lineLink(contact.line, subject + '\n' + body)} target="_blank" rel="noreferrer"><MessageCircle size={18}/>{t('Send on LINE','LINEで送る')}</Pill>}
      <Pill href={'tel:' + contact.phone} className="call" aria-label={t('Call the bar, ' + contact.phoneLabel, 'お店に電話する ' + contact.phoneLabel)}><Phone size={17}/><span>{contact.phoneLabel}</span></Pill>
    </div>
    <p className="reach-note">{t('Opens your own app with the message written. Nothing is sent or kept by this page; the bar replies to confirm.',
      'お使いのアプリが開き、メッセージが入力された状態になります。このページから送信・保存はされません。お店から確認の返信があります。')}</p>
    {deposit && square?.deposit && <p className="reach-deposit">
      <span>{t('When the bar confirms, you can pay the deposit on Square.', 'お店から確認が届いたら、デポジットはSquareでお支払いいただけます。')}</span>
      <a href={square.deposit} target="_blank" rel="noreferrer"><CreditCard size={16}/>{t('Deposit on Square', 'Squareでデポジット')}</a>
    </p>}
  </div>;
}
