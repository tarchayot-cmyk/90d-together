"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabaseClient";
import { buildZip, type ZipEntry } from "@/lib/zipStore";

interface UsLog {
  id: string;
  title: string;
  round_no: number;
  occurred_on: string;
  video_urls: string[] | null;
  participants: { id: string; name: string; group: string | null }[] | null;
}
interface Item {
  url: string;
  isVideo: boolean;
  label: string;
  name: string;
}
interface Grp {
  key: string;
  round: number;
  items: Item[];
  logs: number;
}

const IMG = /\.(jpe?g|png|webp|gif|heic|heif)$/i;
const VID = /\.(mp4|mov|webm|m4v)$/i;
const safe = (s: string) => s.replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 60);
const clean = (u: string) => u.split("?")[0];

export default function UsPhotos({ query }: { query: string }) {
  const [logs, setLogs] = useState<UsLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [picker, setPicker] = useState<Grp | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await createClient().rpc("admin_list_us_logs", { p_status: "approved" });
      if (error) setErr("โหลดรายการกิจกรรม US ไม่สำเร็จ กรุณาลองใหม่");
      setLogs((data as UsLog[] | null) ?? []);
      setLoading(false);
    })();
  }, []);

  const groups = useMemo<Grp[]>(() => {
    const m = new Map<string, Grp>();
    const seen = new Map<string, Set<string>>();
    const sorted = [...logs].sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));
    for (const l of sorted) {
      const gnames = Array.from(new Set((l.participants ?? []).map((p) => p.group ?? "ไม่ระบุกลุ่ม")));
      if (gnames.length === 0) gnames.push("ไม่ระบุกลุ่ม");
      for (const gn of gnames) {
        const key = `รอบ ${l.round_no} · ${gn}`;
        const g = m.get(key) ?? { key, round: l.round_no, items: [], logs: 0 };
        const set = seen.get(key) ?? new Set<string>();
        let added = false;
        for (const u of l.video_urls ?? []) {
          const c = clean(u);
          const isVideo = VID.test(c);
          if (!isVideo && !IMG.test(c)) continue;
          if (set.has(c)) continue;
          set.add(c);
          added = true;
          const ext = c.match(/\.(\w+)$/)![1].toLowerCase();
          const n = g.items.length + 1;
          g.items.push({
            url: c,
            isVideo,
            label: `${l.occurred_on} · ${l.title}`,
            name: `${l.occurred_on}_${safe(l.title)}_${String(n).padStart(3, "0")}.${ext}`,
          });
        }
        if (added) g.logs += 1;
        seen.set(key, set);
        m.set(key, g);
      }
    }
    const q = query.trim().toLowerCase();
    return Array.from(m.values())
      .filter((g) => g.items.length > 0 && (!q || g.key.toLowerCase().includes(q)))
      .sort((a, b) => b.round - a.round || a.key.localeCompare(b.key, "th"));
  }, [logs, query]);

  function toggle(url: string) {
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(url)) n.delete(url);
      else n.add(url);
      return n;
    });
  }

  async function downloadPicked(g: Grp) {
    if (busy || picked.size === 0) return;
    setBusy(true);
    setMsg(null);
    const chosen = g.items.filter((i) => picked.has(i.url));
    const imgs = chosen.filter((i) => !i.isVideo);
    const vids = chosen.filter((i) => i.isVideo);
    const entries: ZipEntry[] = [];
    let failed = 0;
    for (let i = 0; i < imgs.length; i++) {
      setProgress(`ดึงรูป ${i + 1}/${imgs.length}`);
      try {
        const res = await fetch(imgs[i].url);
        if (!res.ok) throw new Error(String(res.status));
        entries.push({ name: `${safe(g.key)}/${imgs[i].name}`, data: new Uint8Array(await res.arrayBuffer()) });
      } catch {
        failed += 1;
      }
    }
    if (entries.length > 0) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(buildZip(entries));
      a.download = `${safe(g.key)}_เลือก${entries.length}รูป.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      await new Promise((r) => setTimeout(r, 800));
    }
    // วิดีโอไฟล์ใหญ่ ไม่ยัดลง ZIP ในเบราว์เซอร์ — สั่งโหลดทีละไฟล์
    for (let i = 0; i < vids.length; i++) {
      setProgress(`สั่งโหลดวิดีโอ ${i + 1}/${vids.length}`);
      const a = document.createElement("a");
      a.href = vids[i].url + "?download=" + encodeURIComponent(`${safe(g.key)}_${vids[i].name}`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      await new Promise((r) => setTimeout(r, 900));
    }
    setBusy(false);
    setProgress("");
    setMsg(
      failed
        ? `โหลดรูปได้ ${entries.length} รูป พลาด ${failed} รูป — ลองกดใหม่`
        : `เรียบร้อย: รูป ${entries.length} รูป (ZIP)${vids.length ? ` + วิดีโอ ${vids.length} ไฟล์ (ถ้าเบราว์เซอร์ถาม ให้กดอนุญาตดาวน์โหลดทีละไฟล์)` : ""} ✓`,
    );
  }

  if (loading) return <p className="text-sm text-gray-400 text-center py-6">กำลังโหลด...</p>;

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">
        รูปและวิดีโอจากกิจกรรม US ที่อนุมัติแล้ว แยกตามรอบและกลุ่ม (กิจกรรมที่มีสมาชิกหลายกลุ่มจะอยู่ในทุกกลุ่มที่เกี่ยวข้อง) · กด “เลือกรูป” เพื่อติ๊กเฉพาะไฟล์ที่ต้องการ
      </p>
      {err && <p className="text-xs text-red-500">{err}</p>}
      {msg && <p className="text-xs rounded-card bg-white shadow-soft p-3 text-gray-700">{msg}</p>}
      {groups.length === 0 && !err && <p className="text-sm text-gray-400 text-center py-6">ไม่พบรูป/วิดีโอกิจกรรม US</p>}
      {groups.map((g) => {
        const nImg = g.items.filter((i) => !i.isVideo).length;
        return (
          <div key={g.key} className="rounded-card bg-white shadow-soft p-3 space-y-1.5">
            <p className="text-sm font-semibold text-gray-800">{g.key}</p>
            <p className="text-xs text-gray-500">
              {nImg} รูป · {g.items.length - nImg} วิดีโอ · {g.logs} กิจกรรม
            </p>
            <button
              onClick={() => {
                setPicked(new Set());
                setMsg(null);
                setPicker(g);
              }}
              className="rounded-full border border-us text-us text-xs font-semibold px-3 py-2 min-h-[36px]"
            >
              🖼 เลือกรูป/วิดีโอ
            </button>
          </div>
        );
      })}

      {picker && (
        <div className="fixed inset-0 z-50 bg-white overflow-y-auto">
          <div className="sticky top-0 z-10 bg-white border-b border-gray-100 p-3 flex items-center gap-2">
            <button onClick={() => setPicker(null)} disabled={busy} className="text-sm text-gray-500 px-2 min-h-[36px]">✕ ปิด</button>
            <p className="flex-1 text-sm font-semibold text-gray-800 truncate">{picker.key}</p>
            <button
              onClick={() => downloadPicked(picker)}
              disabled={busy || picked.size === 0}
              className="rounded-full bg-us text-white text-xs font-semibold px-3 py-2 min-h-[36px] disabled:opacity-40"
            >
              {busy ? progress || "กำลังโหลด..." : `⬇ โหลดที่เลือก (${picked.size})`}
            </button>
          </div>
          <div className="flex items-center gap-3 px-3 pt-2 text-[11px] text-gray-500">
            <span className="flex-1">แตะเพื่อเลือก/ยกเลิก · 🔍 ดูไฟล์เต็ม · รูปรวมเป็น ZIP, วิดีโอโหลดทีละไฟล์</span>
            <button onClick={() => setPicked(new Set(picker.items.map((i) => i.url)))} disabled={busy} className="underline">เลือกทั้งหมด</button>
            <button onClick={() => setPicked(new Set())} disabled={busy} className="underline">ล้าง</button>
          </div>
          {msg && <p className="mx-3 mt-2 text-xs rounded-card bg-gray-50 p-2 text-gray-700">{msg}</p>}
          <div className="grid grid-cols-3 gap-1.5 p-3">
            {picker.items.map((f) => {
              const on = picked.has(f.url);
              return (
                <div key={f.url} className="relative">
                  <button
                    onClick={() => toggle(f.url)}
                    className={`block w-full aspect-square overflow-hidden rounded-lg border-2 bg-gray-100 ${on ? "border-us" : "border-transparent"}`}
                  >
                    {f.isVideo ? (
                      // eslint-disable-next-line jsx-a11y/media-has-caption
                      <video src={f.url + "#t=0.1"} preload="metadata" muted playsInline className="w-full h-full object-cover" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={f.url} alt="" loading="lazy" className="w-full h-full object-cover" />
                    )}
                    {f.isVideo && <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] rounded px-1">▶ วิดีโอ</span>}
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
