-- 0150: ดาวน์โหลดคำตอบแบบประเมินเป็น Excel (เฉพาะแอดมิน)
-- คืนคำตอบทุกชุดแบบไม่ระบุชื่อ (ไม่มี member_id) เรียงตามวันที่ตอบ
-- ภายในวันเดียวกันเรียงตาม id แบบสุ่ม เพื่อไม่ให้เดาลำดับการส่งได้
create or replace function public.admin_export_evaluation()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not is_admin() then raise exception 'not_authorized' using errcode = '42501'; end if;
  return coalesce(
    (select jsonb_agg(jsonb_build_object('answered_on', answered_on, 'answers', answers) order by answered_on, id)
       from evaluation_responses),
    '[]'::jsonb);
end $function$;

revoke all on function public.admin_export_evaluation() from public, anon;
grant execute on function public.admin_export_evaluation() to authenticated;
