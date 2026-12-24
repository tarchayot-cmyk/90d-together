"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabaseClient";
import { EvaluationModal } from "@/components/EvaluationCard";
import {
  BEHAVIOR_OPTIONS,
  BEHAVIOR_QUESTIONS,
  RATING_QUESTIONS,
  TEXT_QUESTIONS,
  YN_OPTIONS,
  YN_QUESTIONS,
} from "@/lib/evaluation";
import { buildEvaluationSheets, type EvaluationRow } from "@/lib/evaluationExport";
import { downloadXlsx } from "@/lib/xlsx";

type Dist = Record<string, number>;
interface Summary {
  open: boolean;
  responses: number;
  participants: number;
  pending_names: string[];
  [key: string]: unknown;
}

function Bar({ label, value, total }: { label: string; value: number; total: number }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="space-y-0.5">
      <div className="flex justify-between text-xs text-gray-500">
        <span>{label}</span>
        <span>
          {value} คน ({pct}%)
        </span>
      </div>
      <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
        <div className="h-full bg-us rounded-full" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function AdminEvaluationPage() {
  const [data, setData] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: d, error: err } = await createClient().rpc("admin_get_evaluation_summary");
    if (err) setError("โหลดไม่สำเร็จ");
    else setData(d as Summary);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(next: boolean) {
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc("admin_set_evaluation_open", { p_open: next });
    setBusy(false);
    if (err) {
      setError("เปลี่ยนสถานะไม่สำเร็จ");
      return;
    }
    load();
  }

  async function exportExcel() {
    setExporting(true);
    setExportError(null);
    const { data: rows, error: err } = await createClient().rpc("admin_export_evaluation");
    setExporting(false);
    if (err) {
      setExportError("ดาวน์โหลดไม่สำเร็จ กรุณาลองใหม่");
      return;
    }
    const now = new Date();
    const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" });
    const stamp = fmt.format(now); // YYYY-MM-DD
    const shown = now.toLocaleString("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" });
    const sheets = buildEvaluationSheets((rows ?? []) as EvaluationRow[], data?.participants ?? null, shown);
    downloadXlsx(`แบบประเมิน90Days_${stamp}.xlsx`, sheets);
  }

  if (!data) return <p className="text-sm text-gray-400 text-center py-10">{error ?? "กำลังโหลด..."}</p>;

  const n = data.responses;
  const groups = Array.from(new Set(RATING_QUESTIONS.map((q) => q.group)));

  return (
    <div className="space-y-4">
      {previewing && <EvaluationModal preview onClose={() => setPreviewing(false)} onDone={() => setPreviewing(false)} />}
      <div>
        <p className="text-sm text-gray-400">📝 แบบประเมินหลังกิจกรรม</p>
        <h1 className="text-xl font-bold text-gray-800">สรุปผลการประเมิน</h1>
        <p className="text-xs text-gray-400 mt-0.5">คำตอบไม่ระบุชื่อ ระบบเก็บแค่ว่าใครตอบแล้ว ไม่เก็บว่าตอบอะไร</p>
      </div>

      <div className="rounded-card bg-white shadow-soft p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-gray-800">
              สถานะ: {data.open ? "🟢 เปิดให้สมาชิกตอบ" : "⚪ ยังปิดอยู่ (สมาชิกยังไม่เห็น)"}
            </p>
            <p className="text-xs text-gray-500">
              ตอบแล้ว {n} / {data.participants} คน
            </p>
          </div>
          <button
            onClick={() => toggle(!data.open)}
            disabled={busy}
            className="shrink-0 rounded-full bg-us text-white px-4 py-2 text-sm font-semibold disabled:opacity-50 min-h-[44px]"
          >
            {data.open ? "ปิดรับ" : "เปิดให้ตอบ"}
          </button>
        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
        <button
          onClick={exportExcel}
          disabled={exporting || n === 0}
          className="w-full rounded-full border-2 border-us text-us px-4 py-2 text-sm font-semibold disabled:opacity-50 min-h-[44px]"
        >
          {exporting ? "กำลังเตรียมไฟล์..." : "⬇️ ดาวน์โหลดคำตอบทั้งหมดเป็น Excel"}
        </button>
        {exportError && <p className="text-xs text-red-500">{exportError}</p>}
        <button onClick={() => setPreviewing(true)} className="text-xs underline text-us">
          👀 ดูตัวอย่างฟอร์มที่สมาชิกจะเห็น (ลองกดได้ ไม่บันทึกคำตอบ)
        </button>
        {data.pending_names.length > 0 && (
          <details className="text-xs text-gray-500">
            <summary className="cursor-pointer">ยังไม่ได้ตอบ {data.pending_names.length} คน (ดูรายชื่อเพื่อตามได้)</summary>
            <p className="mt-1 leading-relaxed">{data.pending_names.join(", ")}</p>
          </details>
        )}
      </div>

      {n === 0 ? (
        <p className="text-sm text-gray-400 text-center py-6">ยังไม่มีคำตอบ</p>
      ) : (
        <>
          {groups.map((g) => (
            <div key={g} className="rounded-card bg-white shadow-soft p-4 space-y-3">
              <h2 className="text-sm font-semibold text-gray-800">{g} (เต็ม 5)</h2>
              {RATING_QUESTIONS.filter((q) => q.group === g).map((q) => {
                const r = data[q.key] as { avg: number | string | null; dist: Dist };
                const avg = Number(r?.avg ?? 0);
                return (
                  <div key={q.key} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-700">{q.label}</span>
                      <span className="font-bold text-us">{avg.toFixed(2)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full bg-us rounded-full" style={{ width: `${(avg / 5) * 100}%` }} />
                    </div>
                    <p className="text-[11px] text-gray-400">
                      {[5, 4, 3, 2, 1].map((s) => `${s}★ ${r?.dist?.[String(s)] ?? 0}`).join(" · ")}
                    </p>
                  </div>
                );
              })}
            </div>
          ))}

          <div className="rounded-card bg-white shadow-soft p-4 space-y-4">
            <h2 className="text-sm font-semibold text-gray-800">พฤติกรรมสุขภาพที่เปลี่ยนไป</h2>
            {BEHAVIOR_QUESTIONS.map((q) => {
              const d = (data[q.key] ?? {}) as Dist;
              return (
                <div key={q.key} className="space-y-1.5">
                  <p className="text-sm text-gray-700">{q.label}</p>
                  {BEHAVIOR_OPTIONS.map((o) => (
                    <Bar key={o.value} label={o.label} value={d[o.value] ?? 0} total={n} />
                  ))}
                </div>
              );
            })}
          </div>

          <div className="rounded-card bg-white shadow-soft p-4 space-y-4">
            <h2 className="text-sm font-semibold text-gray-800">หลังจบโครงการ</h2>
            {YN_QUESTIONS.map((q) => {
              const d = (data[q.key] ?? {}) as Dist;
              return (
                <div key={q.key} className="space-y-1.5">
                  <p className="text-sm text-gray-700">{q.label}</p>
                  {YN_OPTIONS.map((o) => (
                    <Bar key={o.value} label={o.label} value={d[o.value] ?? 0} total={n} />
                  ))}
                </div>
              );
            })}
          </div>

          {TEXT_QUESTIONS.map((q) => {
            const list = (data[q.key] ?? []) as string[];
            return (
              <div key={q.key} className="rounded-card bg-white shadow-soft p-4 space-y-2">
                <h2 className="text-sm font-semibold text-gray-800">
                  {q.label} <span className="text-xs font-normal text-gray-400">({list.length} คำตอบ)</span>
                </h2>
                {list.length === 0 ? (
                  <p className="text-xs text-gray-400">ไม่มี</p>
                ) : (
                  <ul className="space-y-1.5">
                    {list.map((t, i) => (
                      <li key={i} className="text-sm text-gray-700 bg-bg rounded-xl px-3 py-2 whitespace-pre-line">
                        {t}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
