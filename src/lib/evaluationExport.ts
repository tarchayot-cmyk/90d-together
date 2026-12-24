// สร้างไฟล์ Excel คำตอบแบบประเมิน (ไม่ระบุชื่อ) สำหรับแอดมิน
import {
  BEHAVIOR_OPTIONS,
  BEHAVIOR_QUESTIONS,
  RATING_QUESTIONS,
  TEXT_QUESTIONS,
  YN_OPTIONS,
  YN_QUESTIONS,
} from "@/lib/evaluation";
import type { XlsxCell, XlsxSheet } from "@/lib/xlsx";

export interface EvaluationRow {
  answered_on: string; // YYYY-MM-DD
  answers: Record<string, string | number | undefined>;
}

const behLabel = (v: unknown) => BEHAVIOR_OPTIONS.find((o) => o.value === v)?.label ?? (v == null ? null : String(v));
const ynLabel = (v: unknown) => YN_OPTIONS.find((o) => o.value === v)?.label ?? (v == null ? null : String(v));

function thaiDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y + 543}`;
}

function mean(xs: number[]) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}
function sd(xs: number[]) {
  if (xs.length < 2) return null;
  const m = mean(xs)!;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
}

export function buildEvaluationSheets(rows: EvaluationRow[], participants: number | null, exportedAt: string): XlsxSheet[] {
  const n = rows.length;
  const H = (v: string): XlsxCell => ({ v, style: "head" });
  const B = (v: string | number | null): XlsxCell => ({ v, style: "bold" });
  const W = (v: string | number | null | undefined): XlsxCell => ({ v: v ?? null, style: "wrap" });
  const D2 = (v: number | null): XlsxCell => ({ v, style: "dec2" });
  const PCT = (v: number | null): XlsxCell => ({ v, style: "pct" });

  // ---- sheet 1: every response ----
  const header: XlsxCell[] = [
    H("ลำดับ"),
    H("วันที่ตอบ"),
    ...RATING_QUESTIONS.map((q) => H(`${q.label} (1-5)`)),
    ...BEHAVIOR_QUESTIONS.map((q) => H(`พฤติกรรม: ${q.label}`)),
    ...YN_QUESTIONS.map((q) => H(q.label)),
    ...TEXT_QUESTIONS.map((q) => H(q.label)),
  ];
  const body: XlsxCell[][] = rows.map((r, i) => [
    i + 1,
    thaiDate(r.answered_on),
    ...RATING_QUESTIONS.map((q) => (r.answers[q.key] == null ? null : Number(r.answers[q.key]))),
    ...BEHAVIOR_QUESTIONS.map((q) => behLabel(r.answers[q.key])),
    ...YN_QUESTIONS.map((q) => ynLabel(r.answers[q.key])),
    ...TEXT_QUESTIONS.map((q) => W(r.answers[q.key] as string | undefined)),
  ]);
  const responses: XlsxSheet = {
    name: "คำตอบรายคน",
    rows: [header, ...body],
    colWidths: [7, 12, ...RATING_QUESTIONS.map(() => 14), ...BEHAVIOR_QUESTIONS.map(() => 15), ...YN_QUESTIONS.map(() => 16), ...TEXT_QUESTIONS.map(() => 45)],
    freezeHeader: true,
  };

  // ---- sheet 2: summary ----
  const s: XlsxCell[][] = [];
  s.push([{ v: "สรุปผลแบบประเมินหลังกิจกรรม 90 Days Together", style: "title" }]);
  s.push(["ผู้ตอบแบบประเมิน (คน)", null, n]);
  if (participants) {
    s.push(["ผู้เข้าร่วมโครงการ (คน)", null, participants]);
    s.push(["อัตราการตอบ", null, PCT(n / participants)]);
  }
  s.push([`ดาวน์โหลดเมื่อ ${exportedAt}`]);
  s.push([]);
  s.push([B("1. คะแนนความพึงพอใจ (1 = น้อยที่สุด, 5 = มากที่สุด)")]);
  s.push([H("ข้อ"), H("จำนวนผู้ตอบ"), H("ค่าเฉลี่ย"), H("SD"), H("5"), H("4"), H("3"), H("2"), H("1"), H("% ให้ 4-5")]);
  const all: number[] = [];
  for (const q of RATING_QUESTIONS) {
    const xs = rows.map((r) => Number(r.answers[q.key])).filter((x) => Number.isFinite(x));
    all.push(...xs);
    const c = (v: number) => xs.filter((x) => x === v).length;
    s.push([q.label, xs.length, D2(mean(xs)), D2(sd(xs)), c(5), c(4), c(3), c(2), c(1), PCT(xs.length ? (c(5) + c(4)) / xs.length : null)]);
  }
  {
    const c = (v: number) => all.filter((x) => x === v).length;
    s.push([B("ภาพรวมทั้ง 6 ข้อ"), all.length, D2(mean(all)), D2(sd(all)), c(5), c(4), c(3), c(2), c(1), PCT(all.length ? (c(5) + c(4)) / all.length : null)]);
  }
  s.push([]);
  s.push([B("2. การเปลี่ยนแปลงพฤติกรรมหลังเข้าร่วม (จำนวนคน)")]);
  s.push([H("ด้าน"), ...BEHAVIOR_OPTIONS.map((o) => H(o.label)), H("% ดีขึ้น")]);
  for (const q of BEHAVIOR_QUESTIONS) {
    const cs = BEHAVIOR_OPTIONS.map((o) => rows.filter((r) => r.answers[q.key] === o.value).length);
    const tot = cs.reduce((a, b) => a + b, 0);
    s.push([q.label, ...cs, PCT(tot ? (cs[0] + cs[1]) / tot : null)]);
  }
  s.push([]);
  s.push([B("3. ความตั้งใจหลังจบโครงการ (จำนวนคน)")]);
  s.push([H("ข้อ"), ...YN_OPTIONS.map((o) => H(o.label)), H(`% ${YN_OPTIONS[0].label}`)]);
  for (const q of YN_QUESTIONS) {
    const cs = YN_OPTIONS.map((o) => rows.filter((r) => r.answers[q.key] === o.value).length);
    const tot = cs.reduce((a, b) => a + b, 0);
    s.push([q.label, ...cs, PCT(tot ? cs[0] / tot : null)]);
  }
  s.push([]);
  s.push([B("4. คำตอบปลายเปิด")]);
  s.push([H("ข้อ"), H("จำนวนที่ตอบ")]);
  for (const q of TEXT_QUESTIONS) s.push([q.label, rows.filter((r) => r.answers[q.key]).length]);
  s.push([]);
  s.push(["หมายเหตุ: แบบประเมินไม่ระบุชื่อ ระบบไม่เก็บว่าใครตอบอะไร จึงไม่มีชื่อผู้ตอบในไฟล์นี้"]);
  const summary: XlsxSheet = { name: "สรุปผล", rows: s, colWidths: [40, 13, 13, 13, 13, 13, 13, 13, 13, 13] };

  // ---- sheet 3: free text grouped by question ----
  const t: XlsxCell[][] = [];
  for (const q of TEXT_QUESTIONS) {
    t.push([{ v: q.label, style: "title" }]);
    t.push([H("ลำดับผู้ตอบ"), H("ข้อความ")]);
    rows.forEach((r, i) => {
      const v = r.answers[q.key];
      if (v) t.push([i + 1, W(String(v))]);
    });
    t.push([]);
  }
  const texts: XlsxSheet = { name: "ข้อความปลายเปิด", rows: t, colWidths: [12, 110] };

  return [summary, responses, texts];
}
