import React, { useEffect, useRef, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import { friendlyErrorMessage } from '../../services/errorMessages.js';

const starterPrompts = ['Nay nên học bài gì?', 'Hôm nay con có bài tập gì không?', 'Hôm nay con nên luyện tập gì?', 'Bài học này nói về nội dung gì?'];

function describeStudyPlan(plan) {
  if (plan.type === 'assignments') {
    if (!plan.assignments.length) return `${plan.title}\n${plan.reason}`;
    return `${plan.title}\n${plan.assignments.map((assignment, index) => {
      const deadline = assignment.dueAt
        ? ` · ${assignment.isOverdue ? 'Đã quá hạn' : 'Hạn'}: ${new Date(assignment.dueAt).toLocaleString('vi-VN')}`
        : ' · Chưa có hạn nộp';
      return `${index + 1}. ${assignment.title}${deadline}`;
    }).join('\n')}`;
  }
  if (plan.type === 'assignment') return `${plan.title}\n${plan.reason}${plan.deadline ? ` Hạn: ${new Date(plan.deadline).toLocaleString('vi-VN')}.` : ''}\nDành khoảng 15 phút để hoàn thành nhé!`;
  if (plan.type === 'review') return `${plan.title}\n${plan.reason}\nMình dành khoảng 8 phút ôn bài, sau đó thử luyện tập thêm nhé!`;
  if (plan.type === 'lesson') return `${plan.title}\n${plan.reason}\nMình dành khoảng 8 phút học bài, rồi thử luyện tập nếu bài có câu hỏi nhé!`;
  return `${plan.title}\n${plan.reason}`;
}

function readReply(payload) {
  if (typeof payload?.message === 'string') return payload;
  const text = (payload.content || []).filter((item) => item.type === 'text').map((item) => item.text).join('').trim();
  try {
    return JSON.parse(text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim());
  } catch {
    return { message: text || 'Mình chưa tìm thấy câu trả lời trong tài liệu.' };
  }
}

export default function AIStudyChat({ api, onOpenLesson, onOpenAssignment, open: controlledOpen, onOpenChange, hideLauncher = false, anchorLeft = false }) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = typeof controlledOpen === 'boolean' ? controlledOpen : internalOpen;
  const setOpen = (next) => {
    const resolved = typeof next === 'function' ? next(open) : next;
    if (typeof onOpenChange === 'function') onOpenChange(resolved);
    else setInternalOpen(resolved);
  };
  const [messages, setMessages] = useState([{ role: 'assistant', text: 'Chào con! Mình có thể giúp con tìm hiểu tài liệu hoặc gợi ý bài học dựa trên kết quả và bài tập của con nhé.' }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showRetrievedChunks, setShowRetrievedChunks] = useState(false);
  const [autoRead, setAutoRead] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [speed, setSpeed] = useState(0.95);
  const [volume, setVolume] = useState(1);
  const [ttsError, setTtsError] = useState('');
  const ttsRef = useRef(null);
  const ttsAttachRef = useRef(null);
  const messageListRef = useRef(null);

  useEffect(() => {
    let active = true;
    const initialize = () => {
      if (!active || !window.ViTTS) return;
      const tts = window.ViTTS.init({
        server: '',
        speed,
        volume,
        autoRead: false
      });
      ttsRef.current = tts;
      tts.on('start', () => { setSpeaking(true); setTtsError(''); });
      tts.on('end', () => setSpeaking(false));
      tts.on('stop', () => setSpeaking(false));
      tts.on('error', (error) => { setSpeaking(false); setTtsError(friendlyErrorMessage(error, 'Không thể phát giọng AI.')); });
    };

    if (window.ViTTS) initialize();
    else {
      const script = document.createElement('script');
      script.src = '/vi-tts.js';
      script.async = true;
      script.onload = initialize;
      document.head.appendChild(script);
    }
    return () => {
      active = false;
      ttsAttachRef.current?.disconnect();
      ttsRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (!open || !ttsRef.current || !messageListRef.current) return;
    ttsAttachRef.current?.disconnect();
    ttsAttachRef.current = ttsRef.current.attach({
      container: messageListRef.current,
      messageSelector: '.study-chat-message.assistant:not([role="status"])',
      autoRead,
      debounceMs: 900,
      button: true,
      textOf: (element) => element.querySelector(':scope > p')?.innerText || ''
    });
  }, [open, autoRead]);

  useEffect(() => {
    if (messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
    }
  }, [messages, busy]);

  const stopSpeaking = () => ttsRef.current?.stop();

  const changeSpeed = (nextSpeed) => {
    setSpeed(nextSpeed);
    ttsRef.current?.setSpeed(nextSpeed);
  };

  const changeVolume = (nextVolume) => {
    setVolume(nextVolume);
    ttsRef.current?.setVolume(nextVolume);
  };

  const ask = async (question) => {
    const text = question.trim();
    if (!text || busy) return;
    setInput('');
    setMessages((current) => [...current, { role: 'user', text }]);
    setBusy(true);
    try {
      const classification = await api('/api/attempts/study-plan', {
        method: 'POST',
        body: JSON.stringify({
          question: text,
          completedLessonIds: JSON.parse(localStorage.getItem('mathjoy-completed-lessons') || '[]')
        })
      });
      if (classification.intent !== 'other') {
        const { plan } = classification;
        if (!plan) throw new Error('Không thể tạo gợi ý học tập lúc này.');
        setMessages((current) => [...current, {
          role: 'assistant',
          text: classification.assistantMessage || describeStudyPlan(plan),
          plan
        }]);
        return;
      }
      const payload = await api('/api/ai-chat', {
        method: 'POST',
        body: JSON.stringify({
          question: text,
          includeChunks: showRetrievedChunks
        })
      });
      const reply = readReply(payload);
      setMessages((current) => [...current, {
        role: 'assistant',
        text: reply.message,
        sources: Array.isArray(reply.sources) ? reply.sources : [],
        chunks: Array.isArray(reply.chunks) ? reply.chunks : []
      }]);
    } catch (error) {
      setMessages((current) => [...current, { role: 'assistant', text: friendlyErrorMessage(error, 'Mình đang bận một chút, con thử lại nhé.') }]);
    } finally {
      setBusy(false);
    }
  };
  return <div className={`study-chat ${open ? 'is-open' : ''} ${anchorLeft ? 'is-left-anchored' : ''}`}>
    {open && <section className="study-chat-panel" aria-label="Trợ lý học tập AI">
      <header><div><span><SystemIcon name="star" className="ui-icon-md" /></span><div><strong>Trợ lý MathJoy</strong><small>Hỏi bài và nhận gợi ý học tập cá nhân</small></div></div><div className="study-chat-header-actions"><button type="button" className={speaking ? 'is-speaking' : ''} onClick={stopSpeaking} aria-label="Dừng đọc" title="Dừng đọc"><SystemIcon name="bell" className="ui-icon-sm ui-muted-icon" /></button><button type="button" onClick={() => setOpen(false)} aria-label="Đóng chat">×</button></div></header>
      <div className="study-chat-tts-controls" aria-label="Cài đặt đọc tiếng Việt">
        <label><input type="checkbox" checked={autoRead} onChange={(event) => setAutoRead(event.target.checked)} /> Tự đọc</label>
        <span className="study-chat-voice-mode"></span>
        <label className="study-chat-speed"><span>Tốc độ</span><input type="range" min="0.8" max="1.2" step="0.05" value={speed} onChange={(event) => changeSpeed(Number(event.target.value))} /></label>
        <label className="study-chat-volume"><span aria-hidden="true"><SystemIcon name={volume === 0 ? 'bell' : 'bell-yellow'} className={`ui-icon-sm${volume === 0 ? ' ui-muted-icon' : ''}`} /></span><input type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => changeVolume(Number(event.target.value))} aria-label="Âm lượng đọc" /></label>
      </div>
      {ttsError && <p className="study-chat-tts-error" role="alert">{ttsError}</p>}
      <div className="study-chat-messages" ref={messageListRef}>{messages.map((message, index) => <div className={`study-chat-message ${message.role}`} key={`${message.role}-${index}`}><p>{message.text}</p>{message.plan?.assignments?.map((assignment) => <button className="study-chat-action ui-inline-btn" type="button" key={assignment.id} onClick={() => onOpenAssignment(assignment.id)}><SystemIcon name="assignment" className="ui-icon-xs" /><span>Mở {assignment.title}</span></button>)}{message.plan?.lesson && <button className="study-chat-action ui-inline-btn" type="button" onClick={() => onOpenLesson(message.plan.lesson.id)}><SystemIcon name="lesson" className="ui-icon-xs" /><span>Mở bài học</span></button>}{message.plan?.assignment && <button className="study-chat-action ui-inline-btn" type="button" onClick={() => onOpenAssignment(message.plan.assignment.id)}><SystemIcon name="assignment" className="ui-icon-xs" /><span>Mở bài tập</span></button>}{message.sources?.length > 0 && <div className="study-chat-sources"><strong>Nguồn:</strong>{message.sources.map((source) => <details key={source.id}><summary>{source.label}</summary><p>{source.excerpt}</p></details>)}</div>}{showRetrievedChunks && message.chunks?.length > 0 && <details className="study-chat-retrieved"><summary>Các đoạn đã truy xuất ({message.chunks.length})</summary>{message.chunks.map((chunk) => <div className="study-chat-retrieved-chunk" key={chunk.id}><strong>{chunk.label}</strong><span>Độ tương đồng: {Number(chunk.similarity).toFixed(3)}</span><p>{chunk.excerpt}</p></div>)}</details>}</div>)}      {busy && <div className="study-chat-message assistant" role="status"><p className="study-chat-typing">Đang đọc câu hỏi và dữ liệu học tập...</p></div>}</div>
      <div className="study-chat-starters">{starterPrompts.map((prompt) => <button type="button" key={prompt} onClick={() => ask(prompt)}>{prompt}</button>)}</div>
      <button className="study-chat-debug-toggle" type="button" aria-pressed={showRetrievedChunks} onClick={() => setShowRetrievedChunks((value) => !value)}>{showRetrievedChunks ? 'Ẩn các đoạn truy xuất' : 'Xem các đoạn truy xuất'}</button>
      <form onSubmit={(event) => { event.preventDefault(); ask(input); }}><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Hỏi trợ lý học tập..." aria-label="Tin nhắn" /><button type="submit" disabled={busy || !input.trim()} aria-label="Gửi tin nhắn">→</button></form>
    </section>}
    {!hideLauncher && <button className="study-chat-launcher" type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
      <span className="study-chat-launcher-icon" aria-hidden="true">{open ? '×' : <img className="study-chat-launcher-robot" src="/img/robot.png" alt="" />}</span>
      <span className="study-chat-launcher-copy"><b>{open ? 'Đóng trợ lý' : 'Hỏi bài trong tài liệu'}</b><small>{open ? 'Hẹn gặp con nhé!' : 'Có trích dẫn nguồn'}</small></span>
      {!open && <svg className="study-chat-santa-hat" viewBox="0 0 72 62" aria-hidden="true">
        <path className="study-chat-santa-hat-cap" d="M12 40C16 22 30 8 47 9c13 1 18 13 16 31-13-8-26-7-38 3L12 40Z" />
        <path className="study-chat-santa-hat-brim" d="M8 39c15-7 37-5 53 2 6 3 6 10 0 12-16-8-36-8-52-1-7 1-8-9-1-13Z" />
        <circle className="study-chat-santa-hat-pom" cx="62" cy="44" r="7" />
      </svg>}
    </button>}
  </div>;
}
