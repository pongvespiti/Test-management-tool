/** Results that are not saved yet, a result somebody else recorded, and bulk results. */
export const TH_UNSENT: Readonly<Record<string, string>> = {
  'This computer could not keep the result. Do not close this page until it is saved.':
    'เครื่องนี้เก็บผลไว้ไม่ได้ อย่าปิดหน้านี้จนกว่าจะบันทึกสำเร็จ',
  '{results} not saved yet': 'ยังไม่ได้บันทึก {results}',
  Hide: 'ซ่อน',
  Show: 'แสดง',
  'Waiting to save': 'รอบันทึก',
  'Choose a result first, or press J to skip': 'เลือกผลก่อนบันทึก หรือกด J เพื่อข้าม',
  'Step {n} is {step} but the case result is {result}':
    'ขั้นตอนที่ {n} เป็น {step} แต่ผลเคสเป็น {result}',
  '{n} more steps not judged yet': 'อีก {n} ขั้นตอนยังไม่ตัดสิน',
  'Suggested result: {status}': 'ผลที่แนะนำ: {status}',
  'Save as {status} and next': 'บันทึกเป็น {status} และถัดไป',
  'Saving {displayId}…': 'กำลังบันทึก {displayId}…',
  'Saved {displayId} at {time}': 'บันทึก {displayId} แล้ว {time}',
  '{results} need your choice': '{results} ต้องให้คุณเลือก',
  Choose: 'เลือก',
  'cannot be saved. What you typed is still on this computer.':
    'บันทึกไม่ได้ ผลที่พิมพ์ไว้ยังอยู่ในเครื่องนี้',
  'Copy what you typed': 'คัดลอกที่พิมพ์ไว้',
  'Delete what you typed for {displayId}?': 'ลบผลที่พิมพ์ไว้ของ {displayId} หรือไม่?',
  Somebody: 'มีคน',
  '{name} already recorded {displayId}': '{name} บันทึก {displayId} แล้ว',
  '{name} already recorded {status} for {displayId}.':
    '{name} บันทึก {status} ให้ {displayId} ไว้แล้ว',
  'The replaced result stays in the case history. Keeping theirs saves nothing: yours stays a draft on this computer until you save or delete it.':
    'ผลที่ถูกแทนยังอยู่ในประวัติของเคส ถ้าเก็บผลเดิมจะไม่มีการบันทึก ผลของคุณเป็นร่างอยู่ในเครื่องนี้จนกว่าจะบันทึกหรือลบ',
  'Result now': 'ผลตอนนี้',
  'Your result': 'ผลของคุณ',
  'No text': 'ไม่มีข้อความ',
  'Use my {status}': 'ใช้ผล {status} ของฉัน',
  'Keep {status} of {name}': 'เก็บผล {status} ของ {name}',
  'There is a draft on this computer': 'มีร่างในเครื่องนี้',
  'Use the draft': 'ใช้ร่าง',
  'Delete the draft': 'ลบร่าง',
  '{cases} were recorded by somebody else': 'มีคนบันทึก {cases} ไปแล้ว',
  'Replace theirs': 'แทนด้วยผลของฉัน',
  'Keep theirs': 'เก็บผลเดิม',
  'Results typed on this computer are not saved yet ({count}). They are saved when the person who typed them signs in again.':
    'มีผลที่พิมพ์ไว้ในเครื่องนี้ยังไม่ได้บันทึก ({count} ผล) จะบันทึกให้เมื่อคนที่พิมพ์เข้าสู่ระบบอีกครั้ง',
};
