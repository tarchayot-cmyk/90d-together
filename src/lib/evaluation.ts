// คำถามแบบประเมินหลังกิจกรรม (ใช้ร่วมกันระหว่างฟอร์มสมาชิกและหน้าสรุปแอดมิน)
export const RATING_QUESTIONS: { key: string; label: string; group: string }[] = [
  { key: "sat_me", label: "ช่วง ME (ดูแลตัวเอง)", group: "ความพึงพอใจแต่ละช่วง" },
  { key: "sat_we", label: "ช่วง WE (ดูแลกันและกัน / Buddy)", group: "ความพึงพอใจแต่ละช่วง" },
  { key: "sat_us", label: "ช่วง US (กิจกรรมกลุ่ม / Big Step)", group: "ความพึงพอใจแต่ละช่วง" },
  { key: "sat_overall", label: "ภาพรวมทั้งโครงการ", group: "ความพึงพอใจแต่ละช่วง" },
  { key: "app_easy", label: "แอปใช้งานง่าย", group: "การใช้แอปและระบบคะแนน" },
  { key: "points_fair", label: "ระบบคะแนนและสติกเกอร์เหมาะสม ยุติธรรม", group: "การใช้แอปและระบบคะแนน" },
];

export const BEHAVIOR_QUESTIONS: { key: string; label: string }[] = [
  { key: "beh_exercise", label: "การออกกำลังกาย / ขยับตัว" },
  { key: "beh_eating", label: "การกินอาหาร" },
  { key: "beh_sleep", label: "การนอนหลับพักผ่อน" },
  { key: "beh_stress", label: "การจัดการความเครียด / อารมณ์" },
  { key: "beh_relation", label: "ความสัมพันธ์กับเพื่อนร่วมงาน" },
];

export const BEHAVIOR_OPTIONS: { value: string; label: string }[] = [
  { value: "much", label: "ดีขึ้นมาก" },
  { value: "little", label: "ดีขึ้นเล็กน้อย" },
  { value: "same", label: "เท่าเดิม" },
  { value: "worse", label: "แย่ลง" },
];

export const YN_QUESTIONS: { key: string; label: string }[] = [
  { key: "continue_habits", label: "หลังจบโครงการ ฉันจะทำพฤติกรรมดีๆ ต่อไป" },
  { key: "join_again", label: "ถ้ามีโครงการแบบนี้อีก ฉันอยากเข้าร่วม" },
];

export const YN_OPTIONS: { value: string; label: string }[] = [
  { value: "yes", label: "แน่นอน" },
  { value: "maybe", label: "อาจจะ" },
  { value: "no", label: "ไม่" },
];

export const TEXT_QUESTIONS: { key: string; label: string }[] = [
  { key: "fav_activity", label: "กิจกรรมที่ชอบ / ประทับใจที่สุด" },
  { key: "improve", label: "สิ่งที่อยากให้ปรับปรุงครั้งหน้า" },
  { key: "comment", label: "ความคิดเห็นหรือข้อเสนอแนะอื่นๆ" },
];
