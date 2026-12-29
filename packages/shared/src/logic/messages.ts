/**
 * Notification texts as message keys + values, written in English and Thai. The API stores the
 * key and values with each notification (and the English text as its title and body), and the
 * web app shows them in the reader's language. A value can itself be a message (`what` below).
 */

export type MessageLocale = 'en' | 'th';

export interface Message {
  key: MessageKey;
  vars?: Record<string, string | number | Message>;
}

/** Title and optional body of a notification. */
export interface NotificationMessage {
  title: Message;
  body?: Message | null;
}

const T = <K extends string>(t: Record<K, { en: string; th: string }>) => t;

export const MESSAGES = T({
  run_assigned: {
    en: 'Run {code} · {suite} was given to you',
    th: 'คุณได้รับมอบหมายรอบ {code} · {suite}',
  },
  run_assigned_plain: { en: 'Run {code} was given to you', th: 'คุณได้รับมอบหมายรอบ {code}' },
  runs_given_many: {
    en: '{n} runs were given to you',
    th: 'คุณได้รับมอบหมาย {n} รอบการทดสอบ',
  },
  run_moved_plain: {
    en: 'Run {code} was given to somebody else',
    th: 'รอบ {code} ถูกมอบหมายให้คนอื่นแล้ว',
  },
  runs_moved_many: {
    en: '{n} of your runs were given to somebody else',
    th: 'รอบการทดสอบของคุณ {n} รอบถูกมอบหมายให้คนอื่นแล้ว',
  },
  run_taken_back_plain: { en: 'Run {code} was taken back', th: 'รอบ {code} ถูกเรียกคืน' },
  runs_taken_back_many: {
    en: '{n} of your runs were taken back',
    th: 'รอบการทดสอบของคุณ {n} รอบถูกเรียกคืน',
  },
  runs_removed_many: {
    en: '{n} runs are no longer yours',
    th: 'มี {n} รอบการทดสอบที่ไม่ใช่ของคุณแล้ว',
  },
  run_handed_back: {
    en: '{actor} handed back run {code} · {suite}',
    th: '{actor} ส่งคืนรอบการทดสอบ {code} · {suite}',
  },
  runs_handed_one: {
    en: '1 run handed to you in {release}',
    th: 'คุณได้รับมอบหมาย 1 รอบใน {release}',
  },
  runs_handed_many: {
    en: '{n} runs handed to you in {release}',
    th: 'คุณได้รับมอบหมาย {n} รอบใน {release}',
  },
  run_due_soon: { en: '{code} · {suite} is due soon', th: '{code} · {suite} ใกล้ถึงกำหนดส่ง' },
  run_overdue: { en: '{code} · {suite} is overdue', th: '{code} · {suite} เลยกำหนดส่งแล้ว' },
  run_due_body: { en: '{docNo}, due {due}', th: '{docNo} กำหนดส่ง {due}' },
  release_due_soon: { en: 'Release {name} ends soon', th: 'Release {name} ใกล้สิ้นสุด' },
  release_overdue: {
    en: 'Release {name} is past its end date',
    th: 'Release {name} เลยวันสิ้นสุดแล้ว',
  },
  release_due_body: {
    en: '{open} plan(s) not completed, ends {due}',
    th: 'ยังมี {open} แผนที่ไม่เสร็จ สิ้นสุด {due}',
  },
  booking_soon: {
    en: '{code} is booked for you from {date}',
    th: 'สแตนด์ {code} ถูกจองให้คุณตั้งแต่ {date}',
  },
  booking_soon_body: { en: '{model}, until {end}', th: '{model} ถึง {end}' },
  device_held: {
    en: '{name} has been with you for {days} days',
    th: 'คุณถือ {name} มาแล้ว {days} วัน',
  },
  device_held_body: { en: 'Return it if you are done', th: 'คืนอุปกรณ์ถ้าใช้งานเสร็จแล้ว' },
  defect_retest: {
    en: '{key} is ready for verification — retest it',
    th: '{key} แก้ไขแล้ว พร้อมให้ทดสอบซ้ำ',
  },
  requirement_changed: {
    en: '{key} changed — check its cases',
    th: '{key} มีการเปลี่ยนแปลง ตรวจเคสที่เกี่ยวข้อง',
  },
  requirement_cases_one: { en: '1 case tests it', th: 'มี 1 เคสที่ทดสอบข้อนี้' },
  requirement_cases_many: { en: '{n} cases test it', th: 'มี {n} เคสที่ทดสอบข้อนี้' },
  stand_what_install: { en: 'Install {model} at {code}', th: 'ติดตั้ง {model} ที่ {code}' },
  stand_what_replace: { en: 'Replace {model} at {code}', th: 'เปลี่ยนเป็นรุ่น {model} ที่ {code}' },
  stand_what_uninstall: { en: 'Uninstall at {code}', th: 'ถอดแอร์ที่ {code}' },
  stand_what_other: { en: 'Other work: {title}', th: 'งานอื่นๆ: {title}' },
  stand_what_other_at: { en: 'Other work: {title} at {code}', th: 'งานอื่นๆ: {title} ที่ {code}' },
  stand_request: { en: '{actor}: {what} on {date}', th: '{actor} ขอ: {what} วันที่ {date}' },
  stand_accepted: {
    en: '{what} accepted for {date} by {actor}',
    th: '{actor} รับงาน {what} วันที่ {date}',
  },
  stand_rejected: { en: '{what} rejected by {actor}', th: '{actor} ปฏิเสธงาน {what}' },
  stand_done: { en: '{what} done by {actor}', th: '{actor} ทำงาน {what} เสร็จแล้ว' },
  stand_cancelled: { en: '{what} cancelled by {actor}', th: '{actor} ยกเลิกคำขอ {what}' },
  stand_issue: { en: '{actor} reported a problem at {code}', th: '{actor} แจ้งปัญหาที่ {code}' },
  report_commented: { en: '{actor} commented on {report}', th: '{actor} คอมเมนต์ใน {report}' },
  report_approved: { en: '{report} approved by {actor}', th: '{actor} อนุมัติ {report} แล้ว' },
  report_changed: {
    en: '{report} changed after your approval',
    th: '{report} มีการแก้ไขหลังคุณอนุมัติ รอรีวิวอีกครั้ง',
  },
  report_name_topic: { en: '{topic} report · {docNo}', th: 'รายงาน {topic} · {docNo}' },
  report_name_plan: { en: 'Test plan {docNo}', th: 'Test plan {docNo}' },
  catalog_kind_correction: { en: 'correct an ID', th: 'แก้เลขที่ผิด' },
  catalog_kind_new_set: { en: 'new SW/EEPROM set', th: 'เลขชุดใหม่' },
  catalog_proposal: {
    en: '{actor} asks for approval: {class}, {kind}',
    th: '{actor} ส่งขออนุมัติ: {class} {kind}',
  },
  catalog_proposal_approved: {
    en: '{actor} approved the request for {class}: {kind}',
    th: '{actor} อนุมัติคำขอของ {class} แล้ว: {kind}',
  },
  catalog_proposal_rejected: {
    en: '{actor} rejected the request for {class}: {kind}',
    th: '{actor} ปฏิเสธคำขอของ {class}: {kind}',
  },
  text: { en: '{text}', th: '{text}' },
});

export type MessageKey = keyof typeof MESSAGES;

/** The message in `locale`; unknown keys fall back to an empty string. */
export function renderMessage(m: Message, locale: MessageLocale = 'en'): string {
  const template = MESSAGES[m.key]?.[locale] ?? MESSAGES[m.key]?.en ?? '';
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const v = m.vars?.[name];
    if (v === undefined || v === null) return whole;
    return typeof v === 'object' ? renderMessage(v, locale) : String(v);
  });
}

/** A plain text (user-written body such as a defect title) as a message. */
export const textMessage = (text: string): Message => ({ key: 'text', vars: { text } });
