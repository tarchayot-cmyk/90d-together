-- 0150: ดาวน์โหลดคะแนนแบบประเมินเป็น Excel (เฉพาะแอดมิน)
-- คืนเฉพาะคำตอบแบบเลือก (คะแนน 1-5 และตัวเลือก) ไม่มีวันที่ตอบ ไม่มีข้อความปลายเปิด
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
    (select jsonb_agg(answers - array['fav_activity', 'improve', 'comment'] order by id)
       from evaluation_responses),
    '[]'::jsonb);
end $function$;

revoke all on function public.admin_export_evaluation() from public, anon;
grant execute on function public.admin_export_evaluation() to authenticated;
