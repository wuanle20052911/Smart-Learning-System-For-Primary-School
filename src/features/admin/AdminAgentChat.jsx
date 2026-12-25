import React, { useEffect, useRef, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import './AdminAgentChat.css';
import { friendlyErrorMessage } from '../../services/errorMessages.js';

const starterPrompts = [
  'Lớp 4A có bao nhiêu học sinh chưa nộp bài tuần này?',
  'Học sinh nào đang có cảnh báo rủi ro?',
  'Tổng quan tình hình học tập lớp 4A',
  'Thống kê số lớp và học sinh trong trường'
];

const toolLabels = {
  list_classes: 'lớp học',
  list_class_students: 'danh sách học sinh',
  find_students: 'tìm học sinh',
  list_assignments: 'bài tập',
  get_submission_status: 'trạng thái nộp bài',
  get_student_scores: 'điểm học tập',
  list_risk_alerts: 'cảnh báo rủi ro',
  get_class_overview: 'tổng quan lớp',
  get_ai_usage_summary: 'thống kê sử dụng AI',
  get_system_counts: 'thống kê hệ thống'
};

export default function AdminAgentChat({ api, aiEnabled }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [volume, setVolume] = useState(1);
  const [speed, setSpeed] = useState(0.95);
  const [ttsError, setTtsError] = useState('');
  const messageListRef = useRef(null);
  const ttsRef = useRef(null);
  const ttsAttachRef = useRef(null);

  useEffect(() => {
    let active = true;
    const initializeTts = () => {
      if (!active || !window.ViTTS) return;
      const tts = window.ViTTS.init({ server: '', speed, volume });
      ttsRef.current = tts;
      tts.on('start', () => setTtsError(''));
      tts.on('error', (error) => setTtsError(friendlyErrorMessage(error, 'Không thể phát giọng AI.')));
      if (messageListRef.current) {
        ttsAttachRef.current = tts.attach({
          container: messageListRef.current,
          messageSelector: '.admin-agent-message.assistant:not(.error):not([role="status"])',
          autoRead: true,
          button: true,
          textOf: (element) => element.querySelector(':scope > p')?.innerText || ''
        });
      }
    };

    if (window.ViTTS) initializeTts();
    else {
      const script = document.createElement('script');
      script.src = '/vi-tts.js';
      script.async = true;
      script.onload = initializeTts;
      document.head.appendChild(script);
    }

    return () => {
      active = false;
      ttsAttachRef.current?.disconnect();
      ttsRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    ttsRef.current?.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    ttsRef.current?.setSpeed(speed);
  }, [speed]);

  useEffect(() => {
    if (messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
    }
  }, [messages, busy]);

  const ask = async (question) => {
    const text = question.trim();
    if (!text || busy || aiEnabled !== true) return;
    const history = [...messages, { role: 'user', content: text }].slice(-10);
    while (history[0]?.role === 'assistant') history.shift();
    setInput('');
    setMessages((current) => [...current, { role: 'user', content: text }]);
    setBusy(true);
    try {
      const result = await api('/api/admin/agent/chat', {
        method: 'POST',
        body: JSON.stringify({ messages: history })
      });
      if (typeof result?.message !== 'string' || !result.message.trim()) {
        throw new Error('Trợ lý chưa trả về câu trả lời hợp lệ.');
      }
      setMessages((current) => [...current, {
        role: 'assistant',
        content: result.message,
        toolCalls: Array.isArray(result.toolCalls) ? result.toolCalls : [],
        model: result.model
      }]);
    } catch (requestError) {
      setMessages((current) => [...current, {
        role: 'assistant',
        content: requestError.status === 404
          ? 'Không tìm thấy API trợ lý trên máy chủ. Hãy kiểm tra backend đã được cập nhật và khởi động lại.'
          : friendlyErrorMessage(requestError, 'Không thể gửi câu hỏi. Vui lòng thử lại.'),
        error: true
      }]);
    } finally {
      setBusy(false);
    }
  };

  return <section className="admin-agent-card" id="admin-agent">
    <header className="admin-agent-header">
      <div className="admin-agent-audio">
        <img src="/img/robot.png" alt="" />
        <label className="admin-agent-volume" title={`Âm lượng đọc: ${Math.round(volume * 100)}%`}>
          <span aria-hidden="true"><SystemIcon name={volume === 0 ? 'bell' : 'bell-yellow'} className={`ui-icon-sm${volume === 0 ? ' ui-muted-icon' : ''}`} /></span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
            aria-label="Âm lượng đọc câu trả lời"
          />
          <output>{Math.round(volume * 100)}%</output>
        </label>
        <span className="admin-agent-voice-mode"></span>
        <label className="admin-agent-speed">
          <span>Tốc độ</span>
          <input type="range" min="0.8" max="1.2" step="0.05" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} aria-label="Tốc độ đọc" />
          <output>{speed.toFixed(2)}×</output>
        </label>
      </div>
      <div><h3>Trợ lý dữ liệu AI</h3><small>Hỏi về học sinh, lớp học, bài tập, điểm số và cảnh báo rủi ro.</small></div>
    </header>
    <div className="admin-agent-panel">
      {ttsError && <p className="admin-agent-tts-error" role="alert">{ttsError}</p>}
      <div className="admin-agent-messages" ref={messageListRef} aria-live="polite">
        {!messages.length && <article className="admin-agent-message assistant">
          <p>Xin chào! Mình có thể giúp tra cứu dữ liệu học tập của nhà trường.</p>
        </article>}
        {messages.map((message, index) => <article
          className={`admin-agent-message ${message.role}${message.error ? ' error' : ''}`}
          key={`${message.role}-${index}`}
          role={message.error ? 'alert' : undefined}
        >
          <p>{message.content}</p>
          {message.role === 'assistant' && message.toolCalls?.length > 0 && <small>
            Đã tra cứu: {[...new Set(message.toolCalls.map((tool) => toolLabels[tool.name] || tool.name))].join(', ')}
          </small>}
          {message.role === 'assistant' && message.model && <small className="admin-agent-model">{message.model}</small>}
        </article>)}
        {busy && <article className="admin-agent-message assistant" role="status"><p>Đang tra cứu dữ liệu...</p></article>}
      </div>
      <div className="admin-agent-starters">
        {starterPrompts.map((prompt) => <button
          key={prompt}
          type="button"
          disabled={aiEnabled !== true || busy}
          onClick={() => ask(prompt)}
        >{prompt}</button>)}
      </div>
      {aiEnabled === false && <p className="admin-agent-disabled" role="status">Chức năng AI đang tắt. Bật AI trong mục Quan sát AI để sử dụng.</p>}
      {aiEnabled === null && <p className="admin-agent-disabled" role="status">Đang kiểm tra trạng thái AI...</p>}
      <form className="admin-agent-composer" onSubmit={(event) => { event.preventDefault(); ask(input); }}>
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Hỏi về học sinh, lớp học, báo cáo..."
          aria-label="Câu hỏi cho trợ lý dữ liệu AI"
          maxLength={1000}
          disabled={aiEnabled !== true || busy}
        />
        <button type="submit" aria-label="Gửi câu hỏi" disabled={aiEnabled !== true || busy || !input.trim()}>➤</button>
      </form>
    </div>
  </section>;
}
