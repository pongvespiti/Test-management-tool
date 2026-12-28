// Words of the one "assign runs" chooser, used by the Team page (panel) and by Test runs (side sheet).
module.exports = {
  chColPerson: ['คน', 'Person'],
  chTitle: ['มอบหมาย {n} รอบ', ['Assign {n} run', 'Assign {n} runs']],
  chTitleNone: ['มอบหมาย', 'Assign'],
  chSum: ['เหลือ {c} เคส · ราว {m}', '{c} cases left · about {m}'],
  chFree: ['ยังไม่มี Tester {n} รอบ', '{n} without a tester'],
  chFrom: ['เอามาจาก {who} {n} รอบ', '{n} taken from {who}'],
  chLate: [
    'เลยกำหนด {n} รอบ ย้ายไปก็ยังเลยกำหนด',
    ['{n} is overdue and stays overdue', '{n} are overdue and stay overdue'],
  ],
  chMore: ['รวมอีก {n} รอบที่มีคนทำอยู่', 'Also take {n} that somebody is testing'],
  chMoreRuns: ['อีก {n} รอบที่เลือก', '{n} more chosen'],
  chRemove: ['เอาออกจากที่เลือก', 'Remove from the choice'],
  chDueKeep: ['คงเดิม', 'Keep'],
  chColAfter: ['ก่อน → หลัง', 'Left → after'],
  chLateMove: ['เลยกำหนด {a} → {b}', 'overdue {a} → {b}'],
  chLateNow: ['เลยกำหนด {a}', '{a} overdue'],
  chLess: ['งานลดลง', 'Less work'],
  chBack: ['เอารอบคืน', 'Take back'],
  chLoadFail: ['โหลดงานของแต่ละคนไม่ได้', 'The load of each person could not be read'],
  chLoadFailHint: [
    'ยังมอบหมายได้ แต่ไม่เห็นยอดก่อนและหลัง',
    'You can still assign, without the numbers before and after',
  ],
};
