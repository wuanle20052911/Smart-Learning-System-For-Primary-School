const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

const MIME_EXTENSIONS = new Map([
  ['image/jpeg', ['jpg', 'jpeg']],
  ['image/png', ['png']],
  ['image/webp', ['webp']],
  ['image/gif', ['gif']],
  ['application/pdf', ['pdf']],
  ['text/plain', ['txt']],
  ['audio/webm', ['webm']],
  ['audio/ogg', ['ogg']],
  ['audio/mp4', ['m4a', 'mp4']],
  ['audio/wav', ['wav']]
]);

function invalidAttachment(message) {
  const error = new Error(message);
  error.code = 'INVALID_ATTACHMENT';
  return error;
}

function hasExpectedSignature(buffer, mimeType) {
  if (mimeType === 'image/jpeg') return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === 'image/gif') return ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6));
  if (mimeType === 'image/webp') return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  if (mimeType === 'application/pdf') return buffer.subarray(0, 1024).includes(Buffer.from('%PDF-'));
  if (mimeType === 'audio/webm') return buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  if (mimeType === 'audio/ogg') return buffer.toString('ascii', 0, 4) === 'OggS';
  if (mimeType === 'audio/mp4') return buffer.toString('ascii', 4, 8) === 'ftyp';
  if (mimeType === 'audio/wav') return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WAVE';
  if (mimeType === 'text/plain') {
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      return !buffer.some((byte) => byte === 0 || (byte < 9) || (byte > 13 && byte < 32));
    } catch {
      return false;
    }
  }
  return false;
}

function parseMessageAttachment(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw invalidAttachment('Tệp đính kèm không hợp lệ.');
  }
  const { name, type, size, base64 } = value;
  if (typeof name !== 'string' || typeof type !== 'string' || typeof base64 !== 'string'
    || !Number.isInteger(size) || size < 1 || size > MAX_ATTACHMENT_BYTES) {
    throw invalidAttachment('Tệp phải có dung lượng từ 1 byte đến 5 MB.');
  }
  const safeName = name.normalize('NFKC').replace(/[\/\\\x00-\x1f\x7f]/g, '_').trim().slice(0, 160);
  const extension = safeName.split('.').pop()?.toLowerCase();
  const allowedExtensions = MIME_EXTENSIONS.get(type);
  if (!safeName || !allowedExtensions?.includes(extension)) {
    throw invalidAttachment('Chỉ nhận ảnh JPG, PNG, WEBP, GIF, tệp PDF, TXT hoặc âm thanh WEBM, OGG, M4A, WAV.');
  }
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)) {
    throw invalidAttachment('Không đọc được dữ liệu tệp.');
  }
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length !== size || buffer.length > MAX_ATTACHMENT_BYTES || !hasExpectedSignature(buffer, type)) {
    throw invalidAttachment('Định dạng tệp không khớp hoặc tệp bị hỏng.');
  }
  return { buffer, name: safeName, type, size: buffer.length };
}

module.exports = { MAX_ATTACHMENT_BYTES, parseMessageAttachment };
