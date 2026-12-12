"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabaseClient";
import {
  BEHAVIOR_OPTIONS,
  BEHAVIOR_QUESTIONS,
  RATING_QUESTIONS,
  TEXT_QUESTIONS,
  YN_OPTIONS,
  YN_QUESTIONS,
} from "@/lib/evaluation";

const FACES = ["😞", "🙁", "😐", "🙂", "😄"];

export default function EvaluationCard() {
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    createClient()
      .rpc("get_my_evaluation_status")
      .then(({ data }) => {
        if (data?.open) {
          setShow(true);
          setSubmitted(!!data.submitted);
        }
      });
  }, []);

  if (!show) return null;

  if (submitted) {
    return (
      <div className="rounded-card bg-pastel-green border border-us/20 p-3 text-sm text-gray-700">
        💚 ขอบคุณที่ตอบแบบประเมินแล้วนะ
      </div>
    );
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="relative w-full text-left rounded-card bg-gradient-to-r from-orange-50 to-amber-100 border-2 border-orange-400 shadow-lg shadow-orange-200/70 p-4 flex items-center gap-3 animate-pulse-soft"
      >
        <span className="absolute -top-2.5 left-4 rounded-full bg-orange-500 text-white text-[11px] font-bold px-2.5 py-0.5">
          สำคัญ · ช่วยตอบหน่อยนะ
        </span>
        <span className="text-4xl">📝</span>
        <span className="flex-1">
          <span className="block font-bold text-gray-900 text-base">แบบประเมินหลังกิจกรรม</span>
          <span className="block text-xs text-gray-600 mt-0.5">ใช้เวลาประมาณ 3 นาที · ไม่ระบุชื่อ ไม่มีใครรู้ว่าคุณตอบอะไร</span>
        </span>
        <span className="shrink-0 rounded-full bg-orange-500 text-white text-sm font-bold px-4 py-2">ตอบเลย</span>
      </button>
      {open && (
        <EvaluationModal
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            setSubmitted(true);
          }}
        />
      )}
    </>
  );
}

export function EvaluationModal({ onClose, onDone, preview = false }: { onClose: () => void; onDone: () => void; preview?: boolean }) {
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requiredKeys = [
    ...RATING_QUESTIONS.map((q) => q.key),
    ...BEHAVIOR_QUESTIONS.map((q) => q.key),
    ...YN_QUESTIONS.map((q) => q.key),
  ];
  const answered = requiredKeys.filter((k) => answers[k] !== undefined).length;
  const complete = answered === requiredKeys.length;

  function set(key: string, value: string | number) {
    setAnswers((a) => ({ ...a, [key]: value }));
  }

  async function submit() {
    if (!complete || busy) return;
    if (preview) {
      onDone();
      return;
    }
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc("submit_evaluation", { p_answers: answers });
    setBusy(false);
    if (err) {
      if (err.message.includes("already_submitted")) {
        onDone();
        return;
      }
      setError(err.message.includes("evaluation_closed") ? "แบบประเมินปิดรับแล้ว" : "ส่งไม่สำเร็จ กรุณาลองใหม่");
      return;
    }
    onDone();
  }

  const groups = Array.from(new Set(RATING_QUESTIONS.map((q) => q.group)));

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center">
      <div className="bg-bg w-full sm:max-w-lg max-h-[92vh] rounded-t-2xl sm:rounded-2xl flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <div>
            <h2 className="font-bold text-gray-800">📝 แบบประเมินหลังกิจกรรม{preview ? " (ตัวอย่าง)" : ""}</h2>
            <p className="text-[11px] text-gray-400">ไม่ระบุชื่อ · ตอบแล้ว {answered}/{requiredKeys.length} ข้อ</p>
          </div>
          <button onClick={onClose} className="p-1 text-gray-400" aria-label="ปิด">
            <X size={20} />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-5 flex-1">
          {groups.map((g) => (
            <section key={g} className="space-y-3">
              <h3 className="text-sm font-semibold text-gray-800">{g}</h3>
              <p className="text-[11px] text-gray-400 -mt-2">1 = น้อยที่สุด · 5 = มากที่สุด</p>
              {RATING_QUESTIONS.filter((q) => q.group === g).map((q) => (
                <div key={q.key} className="rounded-card bg-white shadow-soft p-3 space-y-2">
                  <p className="text-sm text-gray-700">{q.label}</p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        onClick={() => set(q.key, n)}
                        className={clsx(
                          "rounded-xl py-2 text-center min-h-[44px] border",
                          answers[q.key] === n ? "bg-us text-white border-us" : "bg-white text-gray-600 border-gray-200"
                        )}
                        aria-label={`${n} คะแนน`}
                      >
                        <span className="block text-lg leading-none">{FACES[n - 1]}</span>
                        <span className="block text-[11px] mt-0.5">{n}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))}

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-gray-800">พฤติกรรมสุขภาพ เทียบกับก่อนเริ่มโครงการ</h3>
            {BEHAVIOR_QUESTIONS.map((q) => (
              <div key={q.key} className="rounded-card bg-white shadow-soft p-3 space-y-2">
                <p className="text-sm text-gray-700">{q.label}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {BEHAVIOR_OPTIONS.map((o) => (
                    <button
                      key={o.value}
                      onClick={() => set(q.key, o.value)}
                      className={clsx(
                        "rounded-xl py-2 text-xs min-h-[40px] border",
                        answers[q.key] === o.value ? "bg-us text-white border-us" : "bg-white text-gray-600 border-gray-200"
                      )}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-gray-800">หลังจบโครงการ</h3>
            {YN_QUESTIONS.map((q) => (
              <div key={q.key} className="rounded-card bg-white shadow-soft p-3 space-y-2">
                <p className="text-sm text-gray-700">{q.label}</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {YN_OPTIONS.map((o) => (
                    <button
                      key={o.value}
                      onClick={() => set(q.key, o.value)}
                      className={clsx(
                        "rounded-xl py-2 text-xs min-h-[40px] border",
                        answers[q.key] === o.value ? "bg-us text-white border-us" : "bg-white text-gray-600 border-gray-200"
                      )}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-gray-800">เล่าให้ฟังหน่อย (ไม่บังคับ)</h3>
            {TEXT_QUESTIONS.map((q) => (
              <label key={q.key} className="block space-y-1">
                <span className="text-sm text-gray-700">{q.label}</span>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={(answers[q.key] as string) ?? ""}
                  onChange={(e) => set(q.key, e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white p-2 text-sm"
                />
              </label>
            ))}
          </section>

          {error && <p className="text-sm text-red-500 text-center">{error}</p>}
        </div>

        <div className="p-4 border-t border-gray-100">
          <button
            onClick={submit}
            disabled={!complete || busy}
            className="w-full rounded-full bg-us text-white py-3 text-sm font-semibold disabled:opacity-40 min-h-[44px]"
          >
            {complete ? (busy ? "กำลังส่ง..." : preview ? "ปิดตัวอย่าง (ไม่บันทึก)" : "ส่งแบบประเมิน") : `ตอบให้ครบทุกข้อบังคับ (${answered}/${requiredKeys.length})`}
          </button>
        </div>
      </div>
    </div>
  );
}
