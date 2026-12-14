"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabaseClient";
import { buildZip, type ZipEntry } from "@/lib/zipStore";
import UsPhotos from "./UsPhotos";

interface Row {
  id: string;
  proof_status: string;
  proof_urls: string[] | null;
  created_at: string;
  member: { full_name: string; employee_code: string } | { full_name: string; employee_code: string }[] | null;
  mission: { name: string } | { name: string }[] | null;
}
const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
const IMG = /\.(jpe?g|png|webp|gif|heic|heif)$/i;
const PART_SIZE = 150;
const MARK = "/storage/v1/object/public/proofs/";
const safe = (s: string) => s.replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 60);

interface Group {
  name: string;
  rows: Row[];
  files: number;
  pending: number;
}

export default function AdminPhotosPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const [done, setDone] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<string | null>(null);
  const [scriptDone, setScriptDone] = useState(false);
  const [mode, setMode] = useState<"mission" | "person" | "us">("mission");
  const [query, setQuery] = useState("");
  const [picker, setPicker] = useState<Group | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  async function load() {
    setLoading(true);
    const supabase = createClient();
    const all: Row[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("check_ins")
        .select("id, proof_status, proof_urls, created_at, member:members!check_ins_member_id_fkey(full_name, employee_code), mission:missions(name)")
        .not("proof_urls", "is", null)
        .order("created_at", { ascending: true })
        .range(from, from + 999);
      if (error) {
        setMsg("โหลดรายการไม่สำเร็จ กรุณาลองใหม่");
        break;
      }
      all.push(...((data as unknown as Row[]) ?? []));
      if (!data || data.length < 1000) break;
    }
    setRows(all.filter((r) => (r.proof_urls ?? []).some((u) => IMG.test(u.split("?")[0]))));
    setLoading(false);
  }
  useEffect(() => {
    load();
  }, []);

  const groups = useMemo<Group[]>(() => {
    const m = new Map<string, Group>();
    for (const r of rows) {
      const mem = one(r.member);
      const name =
        mode === "person"
          ? `${mem?.employee_code ?? "x"} ${mem?.full_name ?? "(ไม่ทราบชื่อ)"}`
          : one(r.mission)?.name ?? "(ไม่ทราบภารกิจ)";
      const g = m.get(name) ?? { name, rows: [], files: 0, pending: 0 };
      g.rows.push(r);
      g.files += (r.proof_urls ?? []).filter((u) => IMG.test(u.split("?")[0])).length;
      if (r.proof_status === "pending") g.pending += 1;
      m.set(name, g);
    }
    const q = query.trim().toLowerCase();
    return Array.from(m.values())
      .filter((g) => !q || g.name.toLowerCase().includes(q))
      .sort((a, b) => (mode === "person" ? a.name.localeCompare(b.name, "th") : b.files - a.files));
  }, [rows, mode, query]);

  function listFiles(g: Group) {
    const out: { url: string; name: string; label: string }[] = [];
    let n = 0;
    for (const r of g.rows) {
      const mem = one(r.member);
      const day = new Date(r.created_at).toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });
      for (const u of r.proof_urls ?? []) {
        const clean = u.split("?")[0];
        if (!IMG.test(clean)) continue;
        n += 1;
        const ext = clean.match(/\.(\w+)$/)![1].toLowerCase();
        const tag = mode === "person" ? safe(one(r.mission)?.name ?? "") : safe(mem?.full_name ?? "");
        out.push({
          url: clean,
          name:
            mode === "person"
              ? `${safe(g.name)}/${day}_${tag}_${String(n).padStart(4, "0")}.${ext}`
              : `${safe(g.name)}/${day}_${mem?.employee_code ?? "x"}_${tag}_${String(n).padStart(4, "0")}.${ext}`,
          label: `${day} · ${one(r.mission)?.name ?? ""}`,
        });
      }
    }
    return out;
  }

  async function download(g: Group) {
    if (busy) return;
    setBusy(g.name);
    setMsg(null);
    const files = listFiles(g);
    const parts = Math.ceil(files.length / PART_SIZE);
    let failed = 0;
    let missing = 0;
    try {
      for (let p = 0; p < parts; p++) {
        const slice = files.slice(p * PART_SIZE, (p + 1) * PART_SIZE);
        const entries: ZipEntry[] = [];
        for (let i = 0; i < slice.length; i++) {
          setProgress(`ส่วนที่ ${p + 1}/${parts} · ดึงรูป ${i + 1}/${slice.length}`);
          try {
            const res = await fetch(slice[i].url);
            if (res.status === 400 || res.status === 404) {
              missing += 1; // ไฟล์ไม่อยู่ในระบบแล้ว (ลบไปก่อนหน้านี้) ไม่นับเป็นความผิดพลาด
              continue;
            }
            if (!res.ok) throw new Error(String(res.status));
            entries.push({ name: slice[i].name, data: new Uint8Array(await res.arrayBuffer()) });
          } catch {
            failed += 1;
          }
        }
        const blob = buildZip(entries);
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${safe(g.name)}${parts > 1 ? `_part${p + 1}` : ""}.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
        await new Promise((r) => setTimeout(r, 800));
      }
    } finally {
      setBusy(null);
      setProgress("");
    }
    if (failed === 0) {
      setDone((s) => new Set(s).add(g.name));
      setMsg(`ดาวน์โหลด “${g.name}” ครบ ${files.length} รูป (${parts} ไฟล์ ZIP${missing ? ` · ไม่มีในระบบแล้ว ${missing} รูป` : ""}) — ตรวจไฟล์ในเครื่องก่อน แล้วค่อยกดลบ`);
    } else {
      setMsg(`ดาวน์โหลด “${g.name}” ไม่ครบ (พลาด ${failed} รูป) จึงยังไม่เปิดให้ลบ — กดดาวน์โหลดใหม่`);
    }
  }

  // ดาวน์โหลดทีละไฟล์แบบเดียวกับหน้าคลิป (?download=ชื่อไฟล์) ไม่ต้องสร้าง ZIP
  async function downloadEach(g: Group) {
    if (busy) return;
    setBusy(g.name);
    setMsg(null);
    const files = listFiles(g);
    for (let i = 0; i < files.length; i++) {
      setProgress(`สั่งดาวน์โหลด ${i + 1}/${files.length}`);
      const a = document.createElement("a");
      a.href = files[i].url + "?download=" + encodeURIComponent(files[i].name.replace("/", "_"));
      document.body.appendChild(a);
      a.click();
      a.remove();
      await new Promise((r) => setTimeout(r, 400));
    }
    setBusy(null);
    setProgress("");
    setDone((d) => new Set(d).add(g.name));
    setMsg(`สั่งดาวน์โหลด “${g.name}” ${files.length} รูปแล้ว — ถ้าเบราว์เซอร์ถามอนุญาตดาวน์โหลดหลายไฟล์ให้กดอนุญาต และตรวจจำนวนไฟล์ในโฟลเดอร์ดาวน์โหลดให้ครบก่อนกดลบ`);
  }

  async function downloadPicked(g: Group) {
    if (busy || picked.size === 0) return;
    setBusy(g.name);
    setMsg(null);
    const files = listFiles(g).filter((f) => picked.has(f.url));
    const entries: ZipEntry[] = [];
    let failed = 0;
    for (let i = 0; i < files.length; i++) {
      setProgress(`ดึงรูป ${i + 1}/${files.length}`);
      try {
        const res = await fetch(files[i].url);
        if (!res.ok) throw new Error(String(res.status));
        entries.push({ name: files[i].name, data: new Uint8Array(await res.arrayBuffer()) });
      } catch {
        failed += 1;
      }
    }
    if (entries.length > 0) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(buildZip(entries));
      a.download = `${safe(g.name)}_เลือก${entries.length}รูป.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    }
    setBusy(null);
    setProgress("");
    setMsg(failed ? `ดาวน์โหลดได้ ${entries.length} รูป พลาด ${failed} รูป — ลองกดใหม่` : `ดาวน์โหลดรูปที่เลือก ${entries.length} รูปเรียบร้อย ✓`);
  }

  async function remove(g: Group) {
    if (busy || !(done.has(g.name) || scriptDone)) return;
    const targets = g.rows.filter((r) => r.proof_status !== "pending");
    const paths = targets.flatMap((r) => r.proof_urls ?? []).filter((u) => IMG.test(u.split("?")[0])).map((u) => u.split(MARK)[1]?.split("?")[0]).filter(Boolean) as string[];
    if (!window.confirm(`ลบรูปของ “${g.name}” จำนวน ${paths.length} รูปออกจากระบบถาวร?\n(คะแนนและสติ๊กเกอร์ไม่กระทบ · รายการที่ยังรอตรวจจะไม่ถูกลบ)\n\nดาวน์โหลดและตรวจไฟล์ในเครื่องแล้วใช่ไหม?`)) return;
    setBusy(g.name);
    setMsg(null);
    const supabase = createClient();
    for (let i = 0; i < paths.length; i += 200) {
      setProgress(`กำลังลบ ${Math.min(i + 200, paths.length)}/${paths.length}`);
      const { error } = await supabase.storage.from("proofs").remove(paths.slice(i, i + 200));
      if (error) {
        setBusy(null);
        setProgress("");
        setMsg("ลบไฟล์ไม่สำเร็จ (บางไฟล์อาจถูกลบไปแล้ว) กรุณาลองใหม่");
        return;
      }
    }
    const { error: rpcErr } = await supabase.rpc("admin_clear_proof_urls", { p_checkin_ids: targets.map((r) => r.id) });
    setBusy(null);
    setProgress("");
    setMsg(rpcErr ? "ลบไฟล์แล้ว แต่ล้างลิงก์ในฐานข้อมูลไม่สำเร็จ — แจ้งผมได้เลย" : `ลบรูปของ “${g.name}” เรียบร้อย ${paths.length} รูป ✓`);
    load();
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-gray-800">🖼 ดาวน์โหลดรูป{mode === "person" ? "แยกตามคน" : mode === "us" ? "กิจกรรม US แยกตามกลุ่ม" : "แยกตามภารกิจ"}</h1>
        <p className="text-xs text-gray-500">
          กดดาวน์โหลดเป็น ZIP ต่อภารกิจ (แบ่งไฟล์ละ {PART_SIZE} รูป) ชื่อไฟล์ = วันที่_รหัส_ชื่อ · ปุ่มลบจะเปิดให้หลังดาวน์โหลดครบเท่านั้น · ไม่รวมคลิปวิดีโอ
        </p>
      </div>
      <div className="flex gap-2">
        {(["mission", "person", "us"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setMode(k)}
            disabled={!!busy}
            className={`rounded-full text-xs px-3 py-2 min-h-[36px] ${mode === k ? "bg-us text-white font-semibold" : "border border-gray-200 text-gray-600"}`}
          >
            {k === "mission" ? "แยกตามภารกิจ" : k === "person" ? "แยกตามคน" : "กิจกรรม US (ตามกลุ่ม)"}
          </button>
        ))}
      </div>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={mode === "person" ? "ค้นหาชื่อหรือรหัสพนักงาน" : mode === "us" ? "ค้นหารอบ/กลุ่ม เช่น รอบ 6 หรือ Buddy 1" : "ค้นหาชื่อภารกิจ"}
        className="w-full rounded-card bg-white shadow-soft px-3 py-2 text-sm"
      />
      {mode === "us" ? (
        <UsPhotos query={query} />
      ) : (
        <>
      <label className="flex items-start gap-2 text-xs text-gray-600 rounded-card bg-white shadow-soft p-3">
        <input type="checkbox" checked={scriptDone} onChange={(e) => setScriptDone(e.target.checked)} className="mt-0.5" />
        <span>ฉันโหลดรูปด้วยสคริปต์ในคอมครบแล้ว (ตรวจจำนวนไฟล์แล้ว) — เปิดปุ่มลบให้ทุกภารกิจ</span>
      </label>
      {msg && <p className="text-xs rounded-card bg-white shadow-soft p-3 text-gray-700">{msg}</p>}
      {busy && <p className="text-xs text-us">⏳ {busy} · {progress} (อย่าปิดหน้านี้)</p>}
      {loading && <p className="text-sm text-gray-400 text-center py-6">กำลังโหลด...</p>}
      {groups.map((g) => (
        <div key={g.name} className="rounded-card bg-white shadow-soft p-3 space-y-1.5">
          <p className="text-sm font-semibold text-gray-800">{g.name}</p>
          <p className="text-xs text-gray-500">
            {g.files} รูป ({g.rows.length} รายการ){g.pending > 0 ? ` · รอตรวจ ${g.pending} (จะไม่ถูกลบ)` : ""}
          </p>
          <div className="flex gap-2">
            <button onClick={() => download(g)} disabled={!!busy} className="rounded-full bg-us text-white text-xs font-semibold px-3 py-2 min-h-[36px] disabled:opacity-50">
              {done.has(g.name) ? "ดาวน์โหลดอีกครั้ง" : "⬇ ดาวน์โหลด ZIP"}
            </button>
            {mode === "person" ? (
              <button
                onClick={() => {
                  setPicked(new Set());
                  setPicker(g);
                }}
                disabled={!!busy}
                className="rounded-full border border-us text-us text-xs font-semibold px-3 py-2 min-h-[36px] disabled:opacity-50"
              >
                🖼 เลือกรูป
              </button>
            ) : (
              <button onClick={() => downloadEach(g)} disabled={!!busy} className="rounded-full border border-gray-200 text-gray-600 text-xs px-3 py-2 min-h-[36px] disabled:opacity-50">
                ⬇ ทีละไฟล์
              </button>
            )}
            {mode === "mission" && (
            <button onClick={() => remove(g)} disabled={!!busy || !(done.has(g.name) || scriptDone)} className="rounded-full border border-red-200 text-red-400 text-xs px-3 py-2 min-h-[36px] disabled:opacity-40">
              🗑 ลบรูปภารกิจนี้
            </button>
            )}
          </div>
        </div>
      ))}
        </>
      )}
      {picker && (
        <div className="fixed inset-0 z-50 bg-white overflow-y-auto">
          <div className="sticky top-0 z-10 bg-white border-b border-gray-100 p-3 flex items-center gap-2">
            <button onClick={() => setPicker(null)} disabled={!!busy} className="text-sm text-gray-500 px-2 min-h-[36px]">✕ ปิด</button>
            <p className="flex-1 text-sm font-semibold text-gray-800 truncate">{picker.name}</p>
            <button
              onClick={() => downloadPicked(picker)}
              disabled={!!busy || picked.size === 0}
              className="rounded-full bg-us text-white text-xs font-semibold px-3 py-2 min-h-[36px] disabled:opacity-40"
            >
              {busy ? progress || "กำลังโหลด..." : `⬇ โหลดที่เลือก (${picked.size})`}
            </button>
          </div>
          <p className="text-[11px] text-gray-500 px-3 pt-2">แตะรูปเพื่อเลือก/ยกเลิก · แตะ 🔍 มุมรูปเพื่อดูภาพเต็ม · ได้ไฟล์ ZIP เดียว</p>
          <div className="grid grid-cols-3 gap-1.5 p-3">
            {listFiles(picker).map((f) => {
              const on = picked.has(f.url);
              return (
                <div key={f.url} className="relative">
                  <button
                    onClick={() =>
                      setPicked((s) => {
                        const n = new Set(s);
                        if (n.has(f.url)) n.delete(f.url);
                        else n.add(f.url);
                        return n;
                      })
                    }
                    className={`block w-full aspect-square overflow-hidden rounded-lg border-2 ${on ? "border-us" : "border-transparent"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={f.url} alt="" loading="lazy" className="w-full h-full object-cover" />
                    {on && <span className="absolute top-1 left-1 bg-us text-white text-[11px] rounded-full w-5 h-5 flex items-center justify-center">✓</span>}
                  </button>
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className="absolute top-1 right-1 bg-white/80 rounded-full w-6 h-6 flex items-center justify-center text-xs">🔍</a>
                  <p className="text-[9px] text-gray-500 leading-tight mt-0.5 line-clamp-2">{f.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
