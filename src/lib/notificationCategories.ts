// Maps each notification_type (from the DB enum) to a user-facing
// category. Purely a display concern — no schema change needed,
// this file is the only place the grouping is defined so the bell
// dropdown and the "View All" page never drift out of sync.
export interface NotificationCategory {
  label: string;
  icon: string;
}

const CATEGORY_BY_TYPE: Record<string, NotificationCategory> = {
  checkin_approved: { label: "อนุมัติ", icon: "✅" },
  checkin_rejected: { label: "อนุมัติ", icon: "❌" },
  proposal_approved: { label: "อนุมัติ", icon: "✅" },
  proposal_rejected: { label: "อนุมัติ", icon: "❌" },
  kindness_received: { label: "Kindness", icon: "🌈" },
  activity_invited: { label: "คำเชิญกิจกรรม", icon: "🤝" },
  activity_accepted: { label: "คำเชิญกิจกรรม", icon: "🤝" },
  activity_declined: { label: "คำเชิญกิจกรรม", icon: "🤝" },
  activity_counter_proposed: { label: "คำเชิญกิจกรรม", icon: "🤝" },
  buddy_assigned: { label: "Buddy", icon: "🤝" },
  buddy_pair_bonus: { label: "Buddy", icon: "🤝" },
  buddy_flame_bonus: { label: "Buddy", icon: "🔥" },
  buddy_flame_nudge: { label: "Buddy", icon: "🔥" },
  buddy_thanks: { label: "Buddy", icon: "💌" },
  buddy_walk_goal: { label: "Buddy", icon: "👟" },
  group_event: { label: "กิจกรรมร่วม", icon: "🎉" },
  points_milestone: { label: "ของรางวัล", icon: "🎉" },
  comeback_bonus: { label: "โบนัส", icon: "👋" },
  weekly_goal_completed: { label: "โบนัส", icon: "🎯" },
  evaluation_open: { label: "แบบประเมิน", icon: "📝" },
  voting_opened: { label: "โพลกิจกรรม", icon: "📢" },
  feedback_submitted: { label: "คำถาม/ข้อเสนอแนะ", icon: "💬" },
  feedback_replied: { label: "คำถาม/ข้อเสนอแนะ", icon: "💬" },
};

const DEFAULT_CATEGORY: NotificationCategory = { label: "ระบบ", icon: "🔔" };

export function getNotificationCategory(type: string): NotificationCategory {
  return CATEGORY_BY_TYPE[type] ?? DEFAULT_CATEGORY;
}
