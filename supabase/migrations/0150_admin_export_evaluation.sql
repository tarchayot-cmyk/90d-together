-- 0150: ดาวน์โหลดคำตอบแบบประเมินเป็น Excel (เฉพาะแอดมิน)
-- คืนคำตอบทุกชุด (คะแนน ตัวเลือก และข้อความ) ไม่มีชื่อ ไม่มีวันที่ตอบ
-- และไม่มี member_id เรียงตาม id แบบสุ่ม เพื่อไม่ให้โยงกลับไปหาผู้ตอบได้
create or replace function public.admin_export_evaluation()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not is_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  return coalesce(
    (select jsonb_agg(answers order by id)
       from evaluation_responses),
    '[]'::jsonb);
end $function$;

revoke all on function public.admin_export_evaluation() from public, anon;
grant execute on function public.admin_export_evaluation() to authenticated;
