export const sessionKey = 'learnhub-session';

export const readSession = () => {
  try {
    return JSON.parse(localStorage.getItem(sessionKey) || 'null');
  } catch {
    return null;
  }
};

// Báo cho các thành phần (như Header) biết hồ sơ trong phiên đã đổi để vẽ lại.
export const PROFILE_UPDATED_EVENT = 'session-profile-updated';

export const updateStoredProfile = (profile) => {
  const session = readSession();
  if (!session || !profile) return;
  localStorage.setItem(sessionKey, JSON.stringify({ ...session, profile: { ...session.profile, ...profile } }));
  window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT));
};

const PROFILE_REFRESH_MS = 30 * 1000;
let lastProfileRefresh = 0;
let profileRefresh = null;

// Hồ sơ (avatar, tên...) lưu trên server; bản trong localStorage chỉ là bản sao lúc đăng nhập.
// Tải lại từ server để thay đổi làm trên máy khác cũng hiện ở máy này.
export const refreshProfile = ({ force = false } = {}) => {
  const session = readSession();
  if (!session?.access_token) return Promise.resolve(null);
  if (profileRefresh) return profileRefresh;
  if (!force && Date.now() - lastProfileRefresh < PROFILE_REFRESH_MS) return Promise.resolve(session.profile);
  lastProfileRefresh = Date.now();
  profileRefresh = fetch('/api/auth/profile', { headers: authHeaders(), cache: 'no-store' })
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => {
      const profile = data?.profile;
      const current = readSession();
      // Bỏ qua nếu đã đăng xuất hoặc đổi tài khoản trong lúc chờ.
      if (!profile || current?.access_token !== session.access_token) return null;
      const changed = Object.keys(profile).some((key) => profile[key] !== current.profile?.[key]);
      if (changed) updateStoredProfile(profile);
      return profile;
    })
    .catch(() => null)
    .finally(() => { profileRefresh = null; });
  return profileRefresh;
};

export const authHeaders = (json = false) => {
  const session = readSession();
  return {
    Authorization: `Bearer ${session?.access_token || ''}`,
    ...(json ? { 'Content-Type': 'application/json' } : {})
  };
};

export const api = async (url, options = {}) => {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        ...authHeaders(Boolean(options.body)),
        ...(options.headers || {})
      }
    });
  } catch (error) {
    if (window.location.pathname === '/admin') {
      window.dispatchEvent(new CustomEvent('admin-api-error', {
        detail: {
          title: 'Không thể kết nối máy chủ',
          text: error.message || 'Mất kết nối mạng hoặc máy chủ không phản hồi.',
          url,
          status: 0,
          code: null
        }
      }));
    }
    throw new Error('Không thể kết nối máy chủ. Kiểm tra mạng hoặc trạng thái dịch vụ.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Đã xảy ra lỗi.');
    error.status = response.status;
    error.url = url;
    error.databaseCode = data.code || data.errorCode || null;
    if (window.location.pathname === '/admin') {
      window.dispatchEvent(new CustomEvent('admin-api-error', {
        detail: {
          title: 'Lỗi khi truy cập cơ sở dữ liệu',
          text: `${error.message}${error.status ? ` (HTTP ${error.status})` : ''}${error.databaseCode ? ` · Mã ${error.databaseCode}` : ''}`,
          url,
          status: response.status,
          code: error.databaseCode
        }
      }));
    }
    throw error;
  }
  return data;
};
