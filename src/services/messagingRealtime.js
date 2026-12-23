import { createClient } from '@supabase/supabase-js';
import { readSession } from './api.js';

let realtimeClientPromise;

async function getRealtimeClient() {
  if (!realtimeClientPromise) {
    realtimeClientPromise = fetch('/api/auth/config')
      .then(async (response) => {
        const config = await response.json();
        if (!response.ok) throw new Error(config.error || 'Không thể tải cấu hình tin nhắn thời gian thực.');
        if (!config.supabaseUrl || !config.supabaseAnonKey) {
          throw new Error('Cấu hình tin nhắn thời gian thực không hợp lệ.');
        }
        return createClient(config.supabaseUrl, config.supabaseAnonKey, {
          auth: { autoRefreshToken: false, persistSession: false }
        });
      })
      .catch((error) => {
        realtimeClientPromise = null;
        throw error;
      });
  }
  return realtimeClientPromise;
}

// Báo khi có tin mới trong cuộc trò chuyện học sinh–giáo viên (RLS chỉ cho hai người trong cuộc đọc).
export function subscribeToStudentTeacherMessages({ studentId, teacherId, onMessage }) {
  let cancelled = false;
  let client;
  let channel;
  const accessToken = readSession()?.access_token;

  if (!accessToken) return () => {};

  getRealtimeClient()
    .then((realtimeClient) => {
      if (cancelled) return;
      client = realtimeClient;
      client.realtime.setAuth(accessToken);
      channel = client
        .channel(`student-teacher-messages:${studentId}:${teacherId}:${Date.now()}`)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'student_teacher_messages',
          filter: `student_id=eq.${studentId}`
        }, (payload) => {
          const message = payload.new;
          if (message.teacher_id === teacherId) onMessage(message);
        })
        .subscribe((status, error) => {
          if (['CHANNEL_ERROR', 'TIMED_OUT'].includes(status)) {
            console.error('Student-teacher message realtime subscription failed:', error || status);
          }
        });
    })
    .catch((error) => {
      console.error('Could not start student-teacher message realtime subscription:', error);
    });

  return () => {
    cancelled = true;
    if (client && channel) client.removeChannel(channel);
  };
}
