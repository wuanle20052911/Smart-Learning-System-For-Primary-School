// Đổi mọi lỗi thành câu tiếng Việt dễ hiểu trước khi hiện cho người dùng.
// Lỗi kỹ thuật (Failed to fetch, NetworkError, TypeError, JSON, Supabase...) không bao giờ được hiện nguyên văn.

export const NETWORK_ERROR_MESSAGE = 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.';
export const SERVER_BUSY_MESSAGE = 'Hệ thống đang bận, vui lòng thử lại sau.';
export const GENERIC_ERROR_MESSAGE = 'Đã có lỗi xảy ra. Vui lòng thử lại.';

const NETWORK_PATTERN = /fetch failed|failed to fetch|networkerror|network request failed|load failed|ECONN(REFUSED|RESET|ABORTED)|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up|UND_ERR/i;
const TECHNICAL_PATTERN = /\bat .+:\d+:\d+|\b(Type|Reference|Syntax|Range)Error\b|Cannot read propert|is not a function|is not defined|\bundefined\b|\bnull\b|Unexpected token|\bJSON\b|PGRST\d|violates|duplicate key|relation "|column "|permission denied|row-level security|invalid input syntax|\bJWT\b|Internal Server Error|Bad Gateway|Service Unavailable|Gateway Timeout|<html/i;
const VIETNAMESE_PATTERN = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const messageOf = (value) => {
  if (typeof value === 'string') return value;
  if (value && typeof value.message === 'string') return value.message;
  return '';
};

export const isNetworkError = (value) => {
  const message = messageOf(value);
  return NETWORK_PATTERN.test(message) || (value instanceof TypeError && /fetch|network/i.test(message));
};

export const isFriendlyMessage = (message) => {
  const text = String(message || '').trim();
  if (!text || text.length > 400) return false;
  if (NETWORK_PATTERN.test(text) || TECHNICAL_PATTERN.test(text)) return false;
  return VIETNAMESE_PATTERN.test(text);
};

// Câu dùng để hiện: giữ thông báo tiếng Việt có chủ đích, còn lại thay bằng `fallback` hoặc câu chung.
export const friendlyErrorMessage = (error, fallback = GENERIC_ERROR_MESSAGE, status = error?.status) => {
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  const message = messageOf(error);
  if (isFriendlyMessage(message)) return message.trim();
  if (Number(status) >= 500) return SERVER_BUSY_MESSAGE;
  return isFriendlyMessage(fallback) ? fallback : GENERIC_ERROR_MESSAGE;
};
