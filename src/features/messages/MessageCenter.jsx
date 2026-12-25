import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SystemIcon from '../../components/SystemIcon.jsx';
import { subscribeToStudentTeacherMessages } from '../../services/messagingRealtime.js';
import './messages.css';

const MAX_LENGTH = 2000;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_FILE_TYPES = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'text/plain',
  'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'
];
const AUDIO_EXTENSIONS = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/wav': 'wav' };
const POLL_MS = 15000;
// Khi đang mở một cuộc trò chuyện thì hỏi tin mới thường hơn, mỗi lần chỉ lấy phần mới.
const ACTIVE_POLL_MS = 4000;

function messagePreviewText(message) {
  if (message.attachment) return `${message.attachment.type.startsWith('audio/') ? '🎙' : '📎'} ${message.attachment.name}`;
  return message.body || '';
}

// Gộp tin mới vào cuộc trò chuyện (bỏ trùng theo id) và cập nhật "đã xem" cho tin cuối mình gửi.
function mergeUpdates(conversation, update) {
  const known = new Set(conversation.messages.map((message) => message.id));
  const added = update.messages.filter((message) => !known.has(message.id));
  const latestMine = update.latest_mine;
  const needsRead = latestMine?.read_at && conversation.messages.some((message) => message.id === latestMine.id && !message.read_at);
  if (!added.length && !needsRead) return conversation;
  // Tin mình vừa gửi có thể về qua lượt hỏi trước khi lượt gửi trả lời: bỏ bản "Đang gửi" trùng nội dung.
  const arrivedMine = added.filter((message) => message.from_me).map(messagePreviewText);
  const messages = [...conversation.messages.filter((message) => {
    if (!message.pending) return true;
    const index = arrivedMine.indexOf(messagePreviewText(message));
    if (index === -1) return true;
    arrivedMine.splice(index, 1);
    return false;
  }), ...added]
    .map((message) => (needsRead && message.id === latestMine.id ? { ...message, read_at: latestMine.read_at } : message))
    .sort((left, right) => (left.pending ? 1 : 0) - (right.pending ? 1 : 0) || new Date(left.created_at) - new Date(right.created_at));
  return { ...conversation, messages };
}

function initials(name) {
  return (name || '?').trim().split(/\s+/).slice(-2).map((part) => part[0]).join('').toUpperCase();
}

function timeLabel(value) {
  const date = new Date(value);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  return sameDay
    ? date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

function dayLabel(value) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  if (date.toDateString() === today.toDateString()) return 'Hôm nay';
  if (date.toDateString() === yesterday.toDateString()) return 'Hôm qua';
  return date.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatFileSize(size) {
  return size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(reader.error || new Error('Không thể đọc tệp.'));
    reader.readAsDataURL(file);
  });
}

// Hai loại cuộc trò chuyện: 'parent' (phụ huynh ↔ giáo viên) và 'student' (học sinh ↔ giáo viên).
const isStudentThread = (thread) => thread.kind === 'student';

// Người ở phía bên kia, dòng mô tả và màu avatar, tùy loại cuộc trò chuyện và người đang xem.
function describe(thread, viewerRole) {
  const classes = thread.classes.join(', ');
  if (isStudentThread(thread)) {
    return viewerRole === 'student'
      ? { otherId: thread.teacher.id, name: `Cô/Thầy ${thread.teacher.full_name}`, sub: classes, tone: 'teacher', avatarName: thread.teacher.full_name, otherLabel: 'thầy cô này' }
      : { otherId: thread.student.id, name: thread.student.full_name, sub: `Học sinh · ${classes}`, tone: 'student', avatarName: thread.student.full_name, tag: 'Học sinh', otherLabel: 'học sinh này' };
  }
  return viewerRole === 'parent'
    ? { otherId: thread.teacher.id, name: `Cô/Thầy ${thread.teacher.full_name}`, sub: `${classes} · về ${thread.student.full_name}`, tone: 'teacher', avatarName: thread.teacher.full_name, otherLabel: 'giáo viên này' }
    : { otherId: thread.parent.id, name: thread.parent.full_name, sub: `Phụ huynh của ${thread.student.full_name} · ${classes}`, tone: 'parent', avatarName: thread.parent.full_name, tag: 'Phụ huynh', otherLabel: 'phụ huynh này' };
}

// Đường dẫn API của một cuộc trò chuyện.
function threadPath(thread, viewerRole) {
  return isStudentThread(thread)
    ? `/api/messages/student-threads/${thread.student.id}/${thread.teacher.id}`
    : `/api/messages/threads/${thread.student.id}/${describe(thread, viewerRole).otherId}`;
}

const KIND_FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'parent', label: 'Phụ huynh' },
  { id: 'student', label: 'Học sinh' }
];

export default function MessageCenter({ api, viewerRole, onUnreadChange, emptyHint }) {
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState('all');
  const [activeKey, setActiveKey] = useState('');
  const [conversation, setConversation] = useState(null);
  const [conversationLoading, setConversationLoading] = useState(false);
  const [conversationError, setConversationError] = useState('');
  const [draft, setDraft] = useState('');
  const [attachmentFile, setAttachmentFile] = useState(null);
  const [recording, setRecording] = useState(false);
  const [recordingStarting, setRecordingStarting] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const attachmentInputRef = useRef(null);
  const recorderRef = useRef(null);
  const recordingStreamRef = useRef(null);
  const recordingChunksRef = useRef([]);
  const recordingRequestRef = useRef(0);
  const listEndRef = useRef(null);
  const activeKeyRef = useRef('');
  activeKeyRef.current = activeKey;
  const threadsRef = useRef(threads);
  threadsRef.current = threads;
  const conversationRef = useRef(conversation);
  conversationRef.current = conversation;

  const activeThread = threads.find((thread) => thread.key === activeKey) || null;

  useEffect(() => () => {
    recordingRequestRef.current += 1;
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const loadThreads = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api('/api/messages/threads');
      setThreads(data.threads || []);
      setError('');
    } catch (loadError) {
      if (!silent) setError(loadError.message || 'Không thể tải tin nhắn.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [api]);

  const loadConversation = useCallback(async (thread, silent = false) => {
    if (!thread) return;
    if (!silent) { setConversationLoading(true); setConversationError(''); }
    try {
      const data = await api(threadPath(thread, viewerRole));
      if (activeKeyRef.current !== thread.key) return;
      setConversation(data);
      setThreads((current) => current.map((item) => (item.key === thread.key ? { ...item, unread: 0 } : item)));
    } catch (loadError) {
      if (!silent) setConversationError(loadError.message || 'Không thể tải cuộc trò chuyện.');
    } finally {
      if (!silent) setConversationLoading(false);
    }
  }, [api, viewerRole]);

  useEffect(() => { loadThreads(); }, [loadThreads]);

  // Kiểm tra danh sách cuộc trò chuyện định kỳ khi tab đang mở
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) loadThreads(true);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [loadThreads]);

  // Cuộc trò chuyện đang mở: chỉ hỏi những tin từ tin cuối cùng đã có trở đi.
  // Chat học sinh–giáo viên còn nhận Supabase Realtime để hỏi ngay khi có tin mới.
  useEffect(() => {
    if (!activeKey) return undefined;
    let busy = false;
    let again = false;
    let stopped = false;
    // urgent: lượt hỏi do Realtime báo có tin mới; nếu đang bận thì hỏi lại ngay sau lượt hiện tại.
    const poll = async (urgent = false) => {
      if (stopped) return;
      if (busy) { again = again || urgent; return; }
      const thread = threadsRef.current.find((item) => item.key === activeKey);
      const current = conversationRef.current;
      if (busy || document.hidden || !thread || !current) return;
      const last = [...current.messages].reverse().find((message) => !message.pending);
      if (!last) { loadConversation(thread, true); return; }
      busy = true;
      try {
        const update = await api(`${threadPath(thread, viewerRole)}?after=${encodeURIComponent(last.created_at)}`);
        if (activeKeyRef.current !== activeKey) return;
        setConversation((value) => (value ? mergeUpdates(value, update) : value));
        const incoming = update.messages.filter((message) => !message.from_me);
        if (incoming.length) {
          const newest = incoming[incoming.length - 1];
          setThreads((list) => list.map((item) => (item.key === activeKey
            ? { ...item, unread: 0, last_message: { body: messagePreviewText(newest).slice(0, 140), created_at: newest.created_at, from_me: false } }
            : item)));
        }
      } catch {
        // Lần sau hỏi lại; không làm phiền người dùng vì lỗi mạng thoáng qua.
      } finally {
        busy = false;
        if (again) { again = false; poll(true); }
      }
    };
    const timer = window.setInterval(() => poll(), ACTIVE_POLL_MS);
    const thread = threadsRef.current.find((item) => item.key === activeKey);
    const unsubscribe = thread && isStudentThread(thread)
      ? subscribeToStudentTeacherMessages({ studentId: thread.student.id, teacherId: thread.teacher.id, onMessage: () => poll(true) })
      : () => {};
    return () => { stopped = true; window.clearInterval(timer); unsubscribe(); };
  }, [activeKey, api, viewerRole, loadConversation]);

  useEffect(() => {
    onUnreadChange?.(threads.reduce((sum, thread) => sum + thread.unread, 0));
  }, [threads, onUnreadChange]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ block: 'end' });
  }, [conversation?.messages?.length, activeKey]);

  const openThread = (thread) => {
    recordingRequestRef.current += 1;
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
    recorderRef.current = null;
    recordingStreamRef.current = null;
    setRecording(false);
    setRecordingStarting(false);
    setActiveKey(thread.key);
    setConversation(null);
    setDraft('');
    setAttachmentFile(null);
    setSendError('');
    loadConversation(thread);
  };

  const onAttachmentSelected = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size < 1 || file.size > MAX_FILE_SIZE) {
      setAttachmentFile(null);
      setSendError('Mỗi tệp đính kèm phải có dung lượng tối đa 5 MB.');
      return;
    }
    const type = file.type.split(';')[0].toLowerCase();
    if (!ALLOWED_FILE_TYPES.includes(type)) {
      setAttachmentFile(null);
      setSendError('Chỉ nhận ảnh JPG, PNG, WEBP, GIF, PDF, TXT hoặc âm thanh WEBM, OGG, M4A, WAV.');
      return;
    }
    setAttachmentFile(file);
    setSendError('');
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setSendError('Trình duyệt này không hỗ trợ ghi âm. Hãy thử trình duyệt mới hơn.');
      return;
    }
    setSendError('');
    setAttachmentFile(null);
    const requestId = recordingRequestRef.current + 1;
    recordingRequestRef.current = requestId;
    setRecordingStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (recordingRequestRef.current !== requestId) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      recordingStreamRef.current = stream;
      recordingChunksRef.current = [];
      const recorderTypes = [
        'audio/webm;codecs=opus', 'audio/webm',
        'audio/ogg;codecs=opus', 'audio/ogg',
        'audio/mp4', 'audio/wav'
      ];
      const mimeType = typeof window.MediaRecorder.isTypeSupported === 'function'
        ? recorderTypes.find((type) => window.MediaRecorder.isTypeSupported(type))
        : '';
      const recorder = new window.MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (!event.data.size) return;
        recordingChunksRef.current.push(event.data);
        if (recordingChunksRef.current.reduce((size, chunk) => size + chunk.size, 0) > MAX_FILE_SIZE
          && recorder.state === 'recording') recorder.stop();
      };
      recorder.onerror = () => {
        recorder.onstop = null;
        if (recorder.state !== 'inactive') recorder.stop();
        setSendError('Không thể ghi âm. Hãy kiểm tra quyền sử dụng micro rồi thử lại.');
        setRecording(false);
        setRecordingStarting(false);
        stream.getTracks().forEach((track) => track.stop());
        recordingStreamRef.current = null;
        recorderRef.current = null;
      };
      recorder.onstop = () => {
        const blob = new Blob(recordingChunksRef.current, { type: recorder.mimeType });
        const type = blob.type.split(';')[0].toLowerCase();
        if (blob.size < 1) {
          setSendError('Bản ghi âm trống. Hãy ghi lại rồi gửi.');
        } else if (blob.size > MAX_FILE_SIZE) {
          setSendError('Bản ghi âm vượt quá giới hạn 5 MB.');
        } else if (!ALLOWED_FILE_TYPES.includes(type) || !AUDIO_EXTENSIONS[type]) {
          setSendError('Định dạng ghi âm của trình duyệt chưa được hỗ trợ.');
        } else {
          setAttachmentFile(new File([blob], `voice-${Date.now()}.${AUDIO_EXTENSIONS[type]}`, { type }));
          setSendError('');
        }
        setRecording(false);
        setRecordingStarting(false);
        stream.getTracks().forEach((track) => track.stop());
        recordingStreamRef.current = null;
        recorderRef.current = null;
      };
      recorder.start(500);
      setRecording(true);
      setRecordingStarting(false);
    } catch (error) {
      if (recordingRequestRef.current !== requestId) return;
      setRecordingStarting(false);
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        if (recorder.state !== 'inactive') recorder.stop();
      }
      recorderRef.current = null;
      recordingStreamRef.current?.getTracks().forEach((track) => track.stop());
      recordingStreamRef.current = null;
      const message = error.name === 'NotAllowedError'
        ? 'Bạn cần cho phép trang web sử dụng micro để ghi âm.'
        : 'Không thể bật micro. Hãy kiểm tra thiết bị rồi thử lại.';
      setSendError(message);
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  const send = async (event) => {
    event?.preventDefault();
    const body = draft.trim();
    if ((!body && !attachmentFile) || !activeThread || sending || recording) return;
    const thread = activeThread;
    const file = attachmentFile;
    const tempId = `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const createdAt = new Date().toISOString();
    setDraft('');
    setSending(true);
    setSendError('');
    setConversation((current) => (current ? {
      ...current,
      messages: [...current.messages, {
        id: tempId,
        body: body || (file ? `${file.type.startsWith('audio/') ? '🎙' : '📎'} ${file.name}` : ''),
        created_at: createdAt,
        read_at: null,
        from_me: true,
        pending: true,
        ...(file ? { attachment: { name: file.name, type: file.type.split(';')[0].toLowerCase(), size: file.size } } : {})
      }]
    } : current));
    try {
      const attachment = file
        ? {
          name: file.name,
          type: file.type.split(';')[0].toLowerCase(),
          size: file.size,
          base64: await fileToBase64(file)
        }
        : undefined;
      const data = await api(threadPath(thread, viewerRole), {
        method: 'POST',
        body: JSON.stringify({ body, ...(attachment ? { attachment } : {}) })
      });
      setConversation((current) => {
        if (!current || activeKeyRef.current !== thread.key) return current;
        const alreadyHere = current.messages.some((item) => item.id === data.message.id);
        const messages = alreadyHere
          ? current.messages.filter((item) => item.id !== tempId)
          : current.messages.map((item) => (item.id === tempId ? data.message : item));
        return { ...current, messages };
      });
      setAttachmentFile(null);
      if (attachment) await loadConversation(thread, true);
      setThreads((current) => current
        .map((item) => (item.key === thread.key
          ? {
            ...item,
            last_message: {
              body: data.message.attachment
                ? messagePreviewText(data.message)
                : body.slice(0, 140),
              created_at: data.message.created_at,
              from_me: true
            }
          }
          : item))
        .sort((left, right) => new Date(right.last_message?.created_at || 0) - new Date(left.last_message?.created_at || 0)));
    } catch (sendFailure) {
      setConversation((current) => (current ? { ...current, messages: current.messages.filter((item) => item.id !== tempId) } : current));
      if (activeKeyRef.current === thread.key) {
        setDraft((current) => (current ? `${body}\n${current}` : body));
      }
      setSendError(sendFailure.message || 'Không thể gửi tin nhắn.');
    } finally {
      setSending(false);
    }
  };

  const onComposerKey = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) send(event);
  };

  // Giáo viên có cả hai loại cuộc trò chuyện nên được lọc theo phụ huynh / học sinh.
  const showKindFilter = viewerRole === 'teacher' && threads.some(isStudentThread) && threads.some((thread) => !isStudentThread(thread));
  const kindUnread = useMemo(() => threads.reduce((totals, thread) => {
    totals.all += thread.unread;
    totals[isStudentThread(thread) ? 'student' : 'parent'] += thread.unread;
    return totals;
  }, { all: 0, parent: 0, student: 0 }), [threads]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('vi');
    return threads.filter((thread) => {
      if (showKindFilter && kindFilter !== 'all' && (isStudentThread(thread) ? 'student' : 'parent') !== kindFilter) return false;
      if (!needle) return true;
      return [thread.student.full_name, thread.parent?.full_name, thread.teacher.full_name, ...thread.classes]
        .some((text) => text?.toLocaleLowerCase('vi').includes(needle));
    });
  }, [threads, query, kindFilter, showKindFilter]);

  const grouped = useMemo(() => {
    const items = [];
    let lastDay = '';
    (conversation?.messages || []).forEach((message) => {
      const day = new Date(message.created_at).toDateString();
      if (day !== lastDay) { items.push({ type: 'day', key: `day-${day}`, label: dayLabel(message.created_at) }); lastDay = day; }
      items.push({ type: 'message', key: message.id, message });
    });
    return items;
  }, [conversation]);

  const lastMine = [...(conversation?.messages || [])].reverse().find((message) => message.from_me && !message.pending);

  if (loading) return <div className="msg-center msg-state">Đang tải tin nhắn...</div>;
  if (error) return <div className="msg-center msg-state msg-error" role="alert">{error}<button type="button" onClick={() => loadThreads()}>Thử lại</button></div>;
  if (!threads.length) {
    return <div className="msg-center msg-state">
      <span className="msg-empty-icon" aria-hidden="true"><SystemIcon name="messages" className="ui-hero-icon" /></span>
      <strong>{viewerRole === 'student' ? 'Chưa có thầy cô để nhắn tin' : 'Chưa có ai để nhắn tin'}</strong>
      <p>{emptyHint || (viewerRole === 'parent'
        ? 'Khi con được xếp vào lớp có giáo viên, bạn sẽ nhắn tin được với giáo viên của lớp đó tại đây.'
        : viewerRole === 'student'
          ? 'Khi em được xếp vào lớp có giáo viên, em sẽ nhắn tin được với thầy cô của lớp đó tại đây.'
          : 'Khi lớp của bạn có học sinh, bạn sẽ nhắn tin được với học sinh và phụ huynh đã liên kết của các em tại đây.')}</p>
    </div>;
  }

  const other = activeThread ? describe(activeThread, viewerRole) : null;
  const searchPlaceholder = viewerRole === 'parent' ? 'Tìm giáo viên, tên con...'
    : viewerRole === 'student' ? 'Tìm thầy cô, lớp...'
      : 'Tìm phụ huynh, học sinh, lớp...';
  return <div className="msg-wrap"><div className={`msg-center${activeThread ? ' has-active' : ''}`}>
    <aside className="msg-list" aria-label="Danh sách cuộc trò chuyện">
      {showKindFilter && <div className="msg-kind-filter" role="group" aria-label="Lọc theo loại cuộc trò chuyện">
        {KIND_FILTERS.map((filter) => <button key={filter.id} type="button" aria-pressed={kindFilter === filter.id} className={kindFilter === filter.id ? 'active' : ''} onClick={() => setKindFilter(filter.id)}>
          {filter.label}{kindUnread[filter.id] > 0 && <b aria-label={`${kindUnread[filter.id]} tin chưa đọc`}>{kindUnread[filter.id]}</b>}
        </button>)}
      </div>}
      {threads.length > 4 && <input className="msg-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={searchPlaceholder} aria-label="Tìm cuộc trò chuyện" />}
      <ul>
        {filtered.map((thread) => {
          const info = describe(thread, viewerRole);
          return <li key={thread.key}>
            <button type="button" className={`msg-thread${thread.key === activeKey ? ' active' : ''}${thread.unread ? ' unread' : ''}`} onClick={() => openThread(thread)} aria-current={thread.key === activeKey ? 'true' : undefined}>
              <span className={`msg-avatar ${info.tone}`} aria-hidden="true">{initials(info.avatarName)}</span>
              <span className="msg-thread-text">
                <span className="msg-thread-top"><b>{info.tag && <span className={`msg-kind-tag ${info.tone}`}>{info.tag}</span>}{info.name}</b>{thread.last_message && <time>{timeLabel(thread.last_message.created_at)}</time>}</span>
                <small>{info.sub}</small>
                <span className="msg-preview">{thread.last_message ? `${thread.last_message.from_me ? 'Bạn: ' : ''}${thread.last_message.body}` : 'Chưa có tin nhắn — bắt đầu trò chuyện'}</span>
              </span>
              {thread.unread > 0 && <span className="msg-badge" aria-label={`${thread.unread} tin chưa đọc`}>{thread.unread}</span>}
            </button>
          </li>;
        })}
        {!filtered.length && <li className="msg-no-match">Không tìm thấy cuộc trò chuyện phù hợp.</li>}
      </ul>
    </aside>

    <section className="msg-conversation" aria-label="Cuộc trò chuyện">
      {!activeThread ? <div className="msg-placeholder"><span aria-hidden="true"><SystemIcon name="email" className="ui-hero-icon" /></span><p>Chọn một cuộc trò chuyện để xem tin nhắn.</p></div> : <>
        <header className="msg-head">
          <button type="button" className="msg-back" onClick={() => setActiveKey('')} aria-label="Quay lại danh sách">←</button>
          <span className={`msg-avatar ${other.tone}`} aria-hidden="true">{initials(other.avatarName)}</span>
          <div><b>{other.tag && <span className={`msg-kind-tag ${other.tone}`}>{other.tag}</span>}{other.name}</b><small>{other.sub}</small></div>
        </header>
        <div className="msg-scroll" aria-live="polite">
          {conversationLoading ? <p className="msg-hint">Đang tải...</p>
            : conversationError ? <p className="msg-hint msg-error" role="alert">{conversationError}</p>
              : !grouped.length ? <p className="msg-hint">Hãy gửi lời chào đầu tiên! Tin nhắn chỉ {other.otherLabel} và {viewerRole === 'student' ? 'em' : 'bạn'} xem được.</p>
                : <>
                  {conversation?.truncated && <p className="msg-hint">Đang hiện 200 tin nhắn gần nhất.</p>}
                  {grouped.map((item) => item.type === 'day'
                    ? <div className="msg-day" key={item.key}><span>{item.label}</span></div>
                    : <div className={`msg-bubble${item.message.from_me ? ' mine' : ''}${item.message.pending ? ' pending' : ''}${!item.message.body && item.message.attachment?.type.startsWith('image/') ? ' image-only' : ''}`} key={item.key}>
                      {item.message.body && <p>{item.message.body}</p>}
                      {item.message.attachment?.url && (item.message.attachment.type.startsWith('audio/')
                        ? <audio className="msg-audio" controls preload="metadata" src={item.message.attachment.url} aria-label={`Phát ${item.message.attachment.name}`} />
                        : item.message.attachment.type.startsWith('image/')
                          ? <a className="msg-image-attachment" href={item.message.attachment.url} target="_blank" rel="noopener noreferrer" aria-label={`Mở ảnh ${item.message.attachment.name}`}>
                            <img src={item.message.attachment.url} alt={item.message.attachment.name} loading="lazy" />
                          </a>
                          : <a className="msg-attachment" href={item.message.attachment.url} target="_blank" rel="noopener noreferrer">
                            <span className="msg-attachment-file" aria-hidden="true"><SystemIcon name="materials" className="ui-icon-md" /></span>
                            <span><b>{item.message.attachment.name}</b><small>{formatFileSize(item.message.attachment.size)}</small></span>
                          </a>)}
                      <time>{item.message.pending ? 'Đang gửi...' : <>{new Date(item.message.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}{item.message.from_me && item.message.id === lastMine?.id && item.message.read_at ? ' · Đã xem' : ''}</>}</time>
                    </div>)}
                </>}
          <span ref={listEndRef} />
        </div>
        <form className="msg-composer" onSubmit={send}>
          <div className="msg-composer-attachments">
            <input
              ref={attachmentInputRef}
              className="msg-attachment-input"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.txt,.webm,.ogg,.m4a,.mp4,.wav,image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain,audio/webm,audio/ogg,audio/mp4,audio/wav"
              onChange={onAttachmentSelected}
              aria-label="Chọn ảnh, tệp hoặc âm thanh"
            />
            <button type="button" className="msg-attach-button" onClick={() => attachmentInputRef.current?.click()} disabled={sending || recording}>
              ＋ Ảnh / tệp
            </button>
            <button type="button" className={`msg-attach-button${recording ? ' is-recording' : ''}`} onClick={recording ? stopRecording : startRecording} disabled={sending || recordingStarting}>
              {recordingStarting ? 'Đang bật micro...' : recording ? '■ Dừng ghi âm' : '🎙 Ghi âm'}
            </button>
            {attachmentFile && <span className="msg-selected-file">
              <span>{attachmentFile.name} · {formatFileSize(attachmentFile.size)}</span>
              <button type="button" onClick={() => setAttachmentFile(null)} disabled={sending} aria-label="Bỏ tệp đính kèm">×</button>
            </span>}
            <small>{recording ? 'Đang ghi âm — tối đa 5 MB' : recordingStarting ? 'Chờ cấp quyền micro...' : 'Ảnh, PDF, TXT hoặc âm thanh · tối đa 5 MB'}</small>
          </div>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value.slice(0, MAX_LENGTH))}
            onKeyDown={onComposerKey}
            rows={Math.min(5, Math.max(1, draft.split('\n').length))}
            placeholder="Nhập tin nhắn..."
            title="Enter để gửi, Shift+Enter để xuống dòng"
            aria-label="Nội dung tin nhắn"
          />
          <button type="submit" disabled={sending || recording || (!draft.trim() && !attachmentFile)}>{sending ? 'Đang gửi...' : 'Gửi'}</button>
          <div className="msg-composer-meta">
            {sendError ? <span className="msg-error" role="alert">{sendError}</span> : <span />}
            {draft.length > MAX_LENGTH - 200 && <span>{draft.length}/{MAX_LENGTH}</span>}
          </div>
        </form>
      </>}
    </section>
  </div></div>;
}
