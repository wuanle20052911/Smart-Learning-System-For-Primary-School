-- Ghi nhận cảnh báo học tập nào đã được gửi email cho phụ huynh, để job hằng ngày
-- chỉ báo khi có cảnh báo mới hoặc mức tăng từ "Theo dõi" lên "Cao".
alter table public.risk_alerts
  add column if not exists parent_notified_level text
    check (parent_notified_level in ('Cao', 'Theo dõi')),
  add column if not exists parent_notified_at timestamptz;

create index if not exists risk_alerts_active_parent_notify_idx
  on public.risk_alerts (status, parent_notified_level)
  where status = 'active';
