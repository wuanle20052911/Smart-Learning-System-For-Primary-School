const { getSupabaseAdminClient } = require('../models/supabaseAdminClient');

// Lịch nghỉ của trường (Tết, hè, nghỉ lễ...). Trong những ngày này học sinh không học
// trên hệ thống là bình thường, nên đánh giá rủi ro không tính là "nghỉ học".
const SETTING_KEY = 'school_breaks';
const MAX_BREAKS = 30;
const MAX_BREAK_DAYS = 120;
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value) {
  if (typeof value !== 'string' || !datePattern.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Ngày theo giờ Việt Nam (YYYY-MM-DD).
function vietnamDayKey(value) {
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return null;
  return new Date(time + VIETNAM_OFFSET_MS).toISOString().slice(0, 10);
}

function shiftDay(key, delta) {
  return new Date(new Date(`${key}T00:00:00Z`).getTime() + delta * DAY_MS).toISOString().slice(0, 10);
}

// Trả về { breaks } đã chuẩn hoá và sắp xếp, hoặc { error }.
function normalizeSchoolBreaks(input) {
  if (!Array.isArray(input)) return { error: 'Danh sách kỳ nghỉ không hợp lệ.' };
  if (input.length > MAX_BREAKS) return { error: `Chỉ lưu tối đa ${MAX_BREAKS} kỳ nghỉ.` };
  const breaks = [];
  for (const [index, item] of input.entries()) {
    const label = `Kỳ nghỉ ${index + 1}`;
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    if (!name || name.length > 80) return { error: `${label}: tên phải có từ 1 đến 80 ký tự.` };
    if (!isValidDate(item.start) || !isValidDate(item.end)) return { error: `${label}: ngày bắt đầu hoặc kết thúc không hợp lệ.` };
    if (item.end < item.start) return { error: `${label}: ngày kết thúc phải sau ngày bắt đầu.` };
    const days = Math.round((Date.parse(`${item.end}T00:00:00Z`) - Date.parse(`${item.start}T00:00:00Z`)) / DAY_MS) + 1;
    if (days > MAX_BREAK_DAYS) return { error: `${label}: một kỳ nghỉ dài tối đa ${MAX_BREAK_DAYS} ngày.` };
    breaks.push({ name, start: item.start, end: item.end });
  }
  breaks.sort((left, right) => left.start.localeCompare(right.start) || left.end.localeCompare(right.end));
  return { breaks };
}

function isBreakDay(dayKey, breaks = []) {
  return breaks.some((item) => item.start <= dayKey && dayKey <= item.end);
}

// Số ngày học (không nằm trong kỳ nghỉ) từ sau ngày `fromKey` đến hết ngày `toKey`.
function countSchoolDaysAfter(fromKey, toKey, breaks = []) {
  let count = 0;
  for (let cursor = shiftDay(fromKey, 1); cursor <= toKey; cursor = shiftDay(cursor, 1)) {
    if (!isBreakDay(cursor, breaks)) count += 1;
  }
  return count;
}

function hasBreakBetween(fromKey, toKey, breaks = []) {
  return breaks.some((item) => item.start <= toKey && item.end >= fromKey);
}

// Ngày bắt đầu của cửa sổ gồm `schoolDays` ngày học gần nhất (bỏ qua kỳ nghỉ),
// để sau kỳ nghỉ dài vẫn còn thấy lịch sử học trước kỳ nghỉ. Tối đa 365 ngày.
function schoolDaysWindowStart(todayKey, schoolDays, breaks = []) {
  let cursor = todayKey;
  let counted = 0;
  for (let step = 0; step < 365 && counted < schoolDays; step += 1) {
    if (!isBreakDay(cursor, breaks)) counted += 1;
    if (counted < schoolDays) cursor = shiftDay(cursor, -1);
  }
  return cursor;
}

async function getSchoolBreaks(client = getSupabaseAdminClient()) {
  const { data, error } = await client
    .from('app_settings')
    .select('setting_value')
    .eq('setting_key', SETTING_KEY)
    .maybeSingle();
  if (error) throw new Error(`Không thể đọc lịch nghỉ: ${error.message}`);
  const { breaks } = normalizeSchoolBreaks(data?.setting_value?.breaks || []);
  return breaks || [];
}

async function setSchoolBreaks(breaks, updatedBy, client = getSupabaseAdminClient()) {
  const { data, error } = await client
    .from('app_settings')
    .upsert({
      setting_key: SETTING_KEY,
      setting_value: { breaks },
      updated_by: updatedBy,
      updated_at: new Date().toISOString()
    }, { onConflict: 'setting_key' })
    .select('setting_value')
    .single();
  if (error) throw new Error(`Không thể lưu lịch nghỉ: ${error.message}`);
  return data.setting_value.breaks;
}

module.exports = {
  normalizeSchoolBreaks,
  isBreakDay,
  countSchoolDaysAfter,
  hasBreakBetween,
  schoolDaysWindowStart,
  vietnamDayKey,
  shiftDay,
  getSchoolBreaks,
  setSchoolBreaks,
  MAX_BREAKS,
  MAX_BREAK_DAYS
};
