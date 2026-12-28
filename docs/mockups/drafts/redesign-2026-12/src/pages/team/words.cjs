// Words that only the Team page uses: [Thai, English].
module.exports = {
  sub: [
    'ใครถือรอบทดสอบไหน เหลือเท่าไร และรอบไหนยังไม่มีคนทำ',
    'Who has which test runs, what is left, and which runs still need someone',
  ],
  byTopic: ['ตามหัวข้อ', 'By topic'],
  byPerson: ['ตามคน', 'By person'],
  searchTeam: ['ค้นหารอบ หัวข้อ คน', 'Search run, topic, person'],
  colTree: ['หัวข้อ › หัวข้อย่อย › รอบ', 'Topic › Sub topic › Run'],
  runsDone: ['{n} รอบ · เสร็จ {d}', ['{n} run · {d} done', '{n} runs · {d} done']],
  late: ['เลย {n} รอบ', '{n} late'],
  lateShort: ['เลย {n}', '{n} late'],
  missing: ['ยังไม่มี {n}', '{n} missing'],
  openAllRows: ['ขยายทั้งหมด', 'Expand all'],
  // panel, resting
  people: ['คนในทีม', 'People'],
  leastFirst: ['งานเหลือน้อยก่อน', 'Least left first'],
  mostFirst: ['เหลือมากก่อน', 'Most left first'],
  colPerson: ['คน', 'Person'],
  colRuns: ['ค้าง/ทั้งหมด', 'Open/all'],
  colLeft: ['เคสที่เหลือ', 'Cases left'],
  colLate: ['เลย', 'Late'],
  hintTick: [
    'ติ๊กรอบในตารางเพื่อแจก หรือกดชื่อเพื่อดูงานของคนนั้น',
    'Tick runs in the table to hand them out, or press a name to see their work',
  ],
  hintPhone: [
    'ติ๊กรอบแล้วเลือกคนที่จะให้ เปิดหัวข้อเพื่อดูรอบ',
    'Tick runs, then choose who gets them. Open a topic to see its runs',
  ],
  wholeTeam: ['ทั้งทีม', 'Whole team'],
  plusOther: [
    '+ คือเคสที่เหลือในรุ่นอื่นที่กำลังทดสอบ',
    '+ means cases left in other releases being tested',
  ],
  otherRel: ['รุ่นอื่น', 'other releases'],
  // panel, runs ticked
  giveTitle: ['ให้ใครทำ', 'Who gets them'],
  picked: [
    'เลือก {n} รอบ · เหลือ {c} เคส · ราว {m}',
    ['{n} run · {c} cases left · about {m}', '{n} runs · {c} cases left · about {m}'],
  ],
  lateGoes: [
    'มี {n} รอบที่เลยกำหนด จะไปอยู่กับคนรับด้วย',
    [
      '{n} of them is overdue and stays overdue with the new person',
      '{n} of them are overdue and stay overdue with the new person',
    ],
  ],
  keepDueShort: ['คงเดิม', 'Keep'],
  colAfter: ['เหลือตอนนี้ → หลังให้', 'Left now → after'],
  give: ['ให้', 'Give'],
  givesAway: ['ให้ออก', 'gives away'],
  takeBackShort: ['เอาคืน', 'Take back'],
  nowAssign: ['มอบหมาย', 'Assign'],
  // after a hand-out
  givenToast: [
    'ให้ {who} {n} รอบแล้ว ({list})',
    ['Gave {who} {n} run ({list})', 'Gave {who} {n} runs ({list})'],
  ],
  givenRow: ['เพิ่งให้', 'Just given'],
  staysHere: [
    'รอบที่เพิ่งให้ยังอยู่ที่เดิมจนกว่าจะเปลี่ยนมุมมอง',
    'Runs you just gave stay here until you change the view',
  ],
  partToast: [
    'ให้ {who} ได้ {n} จาก {of} รอบ อีก 1 รอบ {other} เพิ่งได้ไปจากหัวหน้าอีกคน',
    'Gave {who} {n} of {of} runs. Another lead has just given one to {other}',
  ],
  takenRow: ['หัวหน้าอีกคนให้ไปก่อน', 'Given by another lead first'],
  // one person
  allPeople: ['ทุกคน', 'Everyone'],
  prevPerson: ['คนก่อนหน้า', 'Previous person'],
  nextPerson: ['คนถัดไป', 'Next person'],
  openWork: ['เปิดงานของเขา', 'Open their work'],
  stillOpen: ['ค้าง', 'Open'],
  closedPlan: [
    'รอบทั้งหมดรวม {n} รอบที่ยังไม่เสร็จในแผนที่เสร็จแล้ว รอบเหล่านี้แจกไม่ได้ และไม่นับเป็นงานที่เหลือ',
    [
      'All runs include {n} unfinished run of a completed plan. It cannot be handed out and is not counted as work left',
      'All runs include {n} unfinished runs of completed plans. They cannot be handed out and are not counted as work left',
    ],
  ],
  runsHeld: ['รอบทั้งหมด', 'All runs'],
  openRuns: ['ยังไม่เสร็จ', 'Not finished'],
  casesLeftT: ['เคสที่เหลือ', 'Cases left'],
  timeLeft: ['เวลาที่เหลือ', 'Time left'],
  last7: ['7 วันล่าสุด', 'Last 7 days'],
  last7Long: ['ทดสอบใน 7 วัน', 'Tested in 7 days'],
  sortDue: ['กำหนดส่งใกล้ก่อน', 'Nearest due first'],
  colRun: ['รอบทดสอบ', 'Test run'],
  finishedFold: ['เสร็จแล้ว {n} รอบ', ['{n} finished run', '{n} finished runs']],
  nobodyRow: ['ยังไม่มี Tester', 'No tester'],
  quickEveryone: ['ทุกคน', 'Everyone'],
  quickLate: ['มีงานเลยกำหนด', 'Has overdue work'],
  quickFree: ['ไม่มีงานค้าง', 'Nothing left'],
  searchPerson: ['ค้นหาคน', 'Find a person'],
  // nothing to show
  allGivenTitle: ['ทุกรอบมี Tester แล้ว', 'Every run has a tester'],
  allGivenText: [
    'เหลือรอบที่เลยกำหนด {n} รอบ ดูว่าใครต้องการคนช่วย',
    ['{n} run is overdue. See who needs help', '{n} runs are overdue. See who needs help'],
  ],
  showLate: ['ดูรอบที่เลยกำหนด', 'Show overdue runs'],
  noneTitle: ['ยังไม่มีรอบทดสอบในรุ่นที่กำลังทดสอบ', 'No test runs in the releases being tested'],
  noneText: [
    'สร้างรอบทดสอบในแผนก่อน แล้วกลับมาแจกให้คนในทีมที่หน้านี้',
    'Create test runs in a plan first, then hand them out here',
  ],
  toPlans: ['ไปที่แผนการทดสอบ', 'Go to test plans'],
  subsWithout: [
    'หัวข้อย่อย {n} หัวข้อยังไม่มีรอบทดสอบ',
    ['{n} sub topic has no test run', '{n} sub topics have no test run'],
  ],
  showList: ['ดูรายการ', 'Show list'],
  // a run opened in the list
  sumAll: ['ผลทดสอบรวม', 'All results'],
  sections: ['หมวด', 'Sections'],
  shownRuns: ['{n} รอบ', ['{n} run', '{n} runs']],
  phonePick: ['เลือก {n} รอบ · {c} เคส', ['{n} run · {c} cases', '{n} runs · {c} cases']],
  choosePerson: ['เลือกคน', 'Choose a person'],
};
