import React, { useEffect, useRef, useState } from 'react';
import MessageCenter from './MessageCenter.jsx';

// Cửa sổ tin nhắn bật ra từ nút trên header. Đóng bằng ✕, phím Esc hoặc bấm ra ngoài.
export default function MessagePopup({ api, viewerRole, title, subtitle, onClose, onUnreadChange, returnFocusRef }) {
  const closeRef = useRef(null);
  const [familyChat, setFamilyChat] = useState(true);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    if (window.matchMedia('(max-width: 640px)').matches) document.body.style.overflow = 'hidden';
    const returnTarget = returnFocusRef?.current;
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      returnTarget?.focus();
    };
  }, [onClose, returnFocusRef]);

  return <div className="msg-popup-backdrop" onClick={onClose}>
    <section className="msg-popup" role="dialog" aria-modal="true" aria-labelledby="msg-popup-title" onClick={(event) => event.stopPropagation()}>
      <header className="msg-popup-head">
        <div>
          <h2 id="msg-popup-title">{familyChat ? (viewerRole === 'parent' ? 'Trò chuyện gia đình' : title) : title}</h2>
          <small>{familyChat ? (viewerRole === 'parent' ? 'Nhắn tin riêng với con đã liên kết' : 'Nhắn tin riêng với phụ huynh đã liên kết') : subtitle}</small>
          {viewerRole === 'parent' && <div className="msg-popup-tabs" role="group" aria-label="Chọn loại cuộc trò chuyện">
            <button type="button" aria-pressed={familyChat} className={familyChat ? 'active' : ''} onClick={() => setFamilyChat(true)}>Con của tôi</button>
            <button type="button" aria-pressed={!familyChat} className={!familyChat ? 'active' : ''} onClick={() => setFamilyChat(false)}>Thầy cô</button>
          </div>}
        </div>
        <button ref={closeRef} type="button" className="msg-popup-close" onClick={onClose} aria-label="Đóng cửa sổ tin nhắn">✕</button>
      </header>
      <MessageCenter key={familyChat ? 'family' : 'teachers'} api={api} viewerRole={viewerRole} onUnreadChange={onUnreadChange} familyChat={familyChat} />
    </section>
  </div>;
}
