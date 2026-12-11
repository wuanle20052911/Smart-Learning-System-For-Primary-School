// Chuẩn hóa thông báo lỗi trước khi gửi cho người dùng: chỉ giữ thông báo tiếng Việt viết có chủ đích,
// còn lỗi kỹ thuật (fetch failed, lỗi Supabase/Postgres, stack...) thay bằng câu chung, chi tiết chỉ ghi ở log server.

const { noteHiddenError, noteResponseMessage } = require('./errorLog');

const SERVER_BUSY_MESSAGE = 'Hệ thống đang bận, vui lòng thử lại sau.';
const REQUEST_FAILED_MESSAGE = 'Không thể thực hiện yêu cầu. Vui lòng kiểm tra lại thông tin và thử lại.';

const NETWORK_PATTERN = /fetch failed|failed to fetch|networkerror|network request failed|load failed|ECONN(REFUSED|RESET|ABORTED)|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE|socket hang up|UND_ERR|other side closed|connect timeout/i;
const TECHNICAL_PATTERN = /\bat .+:\d+:\d+|\b(Type|Reference|Syntax|Range)Error\b|Cannot read propert|is not a function|is not defined|\bundefined\b|\bnull\b|Unexpected token|\bJSON\b|PGRST\d|violates|duplicate key|relation "|column "|permission denied|row-level security|invalid input syntax|\bJWT\b|\bSQLSTATE\b|Internal Server Error|Bad Gateway|Service Unavailable|Gateway Timeout|<html/i;
const VIETNAMESE_PATTERN = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

function messageOf(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value.message === 'string') return value.message;
  return '';
}

function isNetworkError(value) {
  const message = messageOf(value);
  const cause = value && typeof value === 'object' ? messageOf(value.cause) || value.cause?.code || '' : '';
  return NETWORK_PATTERN.test(message) || NETWORK_PATTERN.test(String(cause))
    || (value instanceof TypeError && /fetch/i.test(message));
}

// Thông báo "thân thiện" là câu tiếng Việt, không chứa dấu vết kỹ thuật.
function isFriendlyMessage(message) {
  const text = String(message || '').trim();
  if (!text || text.length > 400) return false;
  if (NETWORK_PATTERN.test(text) || TECHNICAL_PATTERN.test(text)) return false;
  return VIETNAMESE_PATTERN.test(text);
}

// Trả về câu có thể hiện cho người dùng; lỗi kỹ thuật bị thay thế thì ghi chi tiết vào log server.
function publicErrorMessage(error, fallback = REQUEST_FAILED_MESSAGE) {
  const message = messageOf(error);
  if (!isNetworkError(error) && isFriendlyMessage(message)) return message.trim();
  if (error) console.error(`[Lỗi đã ẩn với người dùng] ${fallback}:`, error);
  noteHiddenError(error);
  if (isNetworkError(error)) return SERVER_BUSY_MESSAGE;
  return isFriendlyMessage(fallback) ? fallback : REQUEST_FAILED_MESSAGE;
}

// Lưới an toàn cho mọi route: nếu body lỗi chứa thông báo kỹ thuật thì ghi log rồi thay bằng câu chung.
function sanitizeErrorResponses(req, res, next) {
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 400 && body && typeof body === 'object' && !Array.isArray(body)) {
      const { details, stack, hint, ...rest } = body;
      if (typeof rest.error === 'string' && !isFriendlyMessage(rest.error)) {
        console.error(`[API ${res.statusCode}] ${req.method} ${req.originalUrl}: ${rest.error}${details ? ` | ${details}` : ''}`);
        noteHiddenError(rest.error);
        rest.error = res.statusCode >= 500 || isNetworkError(rest.error) ? SERVER_BUSY_MESSAGE : REQUEST_FAILED_MESSAGE;
      } else if (details || stack || hint) {
        console.error(`[API ${res.statusCode}] ${req.method} ${req.originalUrl}: ${details || stack || hint}`);
        noteHiddenError(details || stack || hint);
      }
      if (typeof rest.error === 'string') noteResponseMessage(rest.error);
      return json(rest);
    }
    return json(body);
  };
  next();
}

module.exports = {
  SERVER_BUSY_MESSAGE,
  REQUEST_FAILED_MESSAGE,
  isNetworkError,
  isFriendlyMessage,
  publicErrorMessage,
  sanitizeErrorResponses
};
