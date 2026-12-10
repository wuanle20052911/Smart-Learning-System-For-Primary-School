-- Enable private file and recorded voice attachments in both message systems.
alter table public.parent_teacher_messages
  add column if not exists attachment_path text,
  add column if not exists attachment_name text,
  add column if not exists attachment_type text,
  add column if not exists attachment_size integer;

alter table public.parent_teacher_messages
  drop constraint if exists parent_teacher_messages_body_check,
  drop constraint if exists parent_teacher_messages_body_or_attachment_check,
  drop constraint if exists parent_teacher_messages_attachment_fields_check;

alter table public.parent_teacher_messages
  add constraint parent_teacher_messages_body_check
    check (char_length(btrim(body)) between 0 and 2000),
  add constraint parent_teacher_messages_body_or_attachment_check
    check (char_length(btrim(body)) > 0 or attachment_path is not null),
  add constraint parent_teacher_messages_attachment_fields_check
    check (
      (attachment_path is null and attachment_name is null and attachment_type is null and attachment_size is null)
      or (
        attachment_path is not null
        and attachment_name is not null
        and attachment_type is not null
        and attachment_type in (
          'image/jpeg', 'image/png', 'image/webp', 'image/gif',
          'application/pdf', 'text/plain',
          'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'
        )
        and attachment_size is not null
        and attachment_size between 1 and 5242880
      )
    );

alter table public.parent_student_messages
  drop constraint if exists parent_student_messages_body_check,
  drop constraint if exists parent_student_messages_body_or_attachment_check,
  drop constraint if exists parent_student_messages_attachment_fields_check;

alter table public.parent_student_messages
  add constraint parent_student_messages_body_check
    check (char_length(btrim(body)) between 0 and 2000),
  add constraint parent_student_messages_body_or_attachment_check
    check (char_length(btrim(body)) > 0 or attachment_path is not null),
  add constraint parent_student_messages_attachment_fields_check
    check (
      (attachment_path is null and attachment_name is null and attachment_type is null and attachment_size is null)
      or (
        attachment_path is not null
        and attachment_name is not null
        and attachment_type is not null
        and attachment_type in (
          'image/jpeg', 'image/png', 'image/webp', 'image/gif',
          'application/pdf', 'text/plain',
          'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'
        )
        and attachment_size is not null
        and attachment_size between 1 and 5242880
      )
    );

update storage.buckets
set allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'application/pdf', 'text/plain',
      'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'
    ],
    file_size_limit = 5242880,
    public = false
where id = 'family-chat-attachments';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'parent-teacher-chat-attachments',
  'parent-teacher-chat-attachments',
  false,
  5242880,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'application/pdf', 'text/plain',
    'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/wav'
  ]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
