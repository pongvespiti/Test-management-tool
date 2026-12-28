// Words that only the Team page uses: [Thai, English].
module.exports = {
  noAccessTitle: [
    'หน้านี้สำหรับหัวหน้าทีมและผู้จัดการ',
    'This page is for the lead and the manager',
  ],
  noAccessText: ['งานของคุณอยู่ที่หน้า งานของฉัน', 'Your own work is on the My work page'],
  toMyWork: ['ไปที่ งานของฉัน', 'Go to My work'],
  ...require('../handout/words.cjs'),
  hiddenRuns: ['อีก {n} รอบอยู่ในรุ่น {rel} ที่เสร็จแล้ว', '{n} more runs are in {rel}, completed'],
  allReleases: ['ดูทุกรุ่น', 'Show all releases'],
  notInLeft: [
    'ในยังไม่ทดสอบมี {n} เคสของแผนที่เสร็จแล้ว ไม่นับเป็นเคสที่เหลือ',
    'Untested includes {n} cases of completed plans; they are not counted as cases left',
  ],
  plusClosed: ['ปิดแผนแล้ว {n}', '{n} in closed plans'],
  doneFold: ['เสร็จแล้ว {n} รอบ', ['{n} finished run', '{n} finished runs']],
  messageGiven: [
    'มอบหมาย {n} รอบให้ {who} แล้ว ({list})',
    ['Assigned {n} run to {who} ({list})', 'Assigned {n} runs to {who} ({list})'],
  ],
  undoAll: ['เลิกทำทั้ง {n} รอบ', 'Undo all {n}'],
  byTopic: ['ตามหัวข้อ', 'By topic'],
  byPerson: ['ตามคน', 'By person'],
  searchTeam: ['ค้นหารอบ หัวข้อ คน', 'Search run, topic, person'],
  colTree: ['หัวข้อ › หัวข้อย่อย › รอบ', 'Topic › Sub topic › Run'],
  runsDone: ['{n} รอบ · เสร็จ {d}', ['{n} run · {d} done', '{n} runs · {d} done']],
  openAllRows: ['ขยายทั้งหมด', 'Expand all'],
  // panel, resting
  people: ['คนในทีม', 'People'],
  leastFirst: ['งานเหลือน้อยก่อน', 'Least left first'],
  mostFirst: ['เหลือมากก่อน', 'Most left first'],
  colPerson: ['คน', 'Person'],
  colRuns: ['ค้าง/รวม', 'Open/all'],
  colLeft: ['เคสที่เหลือ', 'Cases left'],
  hintTick: [
    'ติ๊กรอบในตารางเพื่อมอบหมาย หรือกดชื่อเพื่อดูงานของคนนั้น',
    'Tick runs in the table to assign them, or press a name to see their work',
  ],
  hintPhone: [
    'ติ๊กรอบแล้วเลือกคนที่จะมอบหมาย เปิดหัวข้อเพื่อดูรอบ',
    'Tick runs, then choose who gets them. Open a topic to see its runs',
  ],
  wholeTeam: ['ทั้งทีม', 'Whole team'],
  plusOther: [
    '+ คือเคสที่เหลือในรุ่นอื่นที่กำลังทดสอบ',
    '+ means cases left in other releases being tested',
  ],
  otherRel: ['รุ่นอื่น', 'other releases'],
  // panel, runs ticked
  nowAssign: ['มอบหมาย', 'Assign'],
  // after a hand-out
  givenRow: ['เพิ่งมอบหมาย', 'Just assigned'],
  staysHere: [
    'รอบที่เพิ่งมอบหมายยังอยู่ที่เดิมจนกว่าจะเปลี่ยนมุมมอง',
    'Runs you just assigned stay here until you change the view',
  ],
  partMessage: [
    'มอบหมายให้ {who} ได้ {n} จาก {of} รอบ · {run} ของแผน {doc} หัวหน้าอีกคนเพิ่งมอบหมายให้ {other}',
    'Assigned {n} of {of} runs to {who}. Another lead has just given {run} of plan {doc} to {other}',
  ],
  takenRow: ['หัวหน้าอีกคนมอบหมายไปก่อน', 'Assigned by another lead first'],
  // one person
  allPeople: ['ทุกคน', 'Everyone'],
  prevPerson: ['คนก่อนหน้า', 'Previous person'],
  nextPerson: ['คนถัดไป', 'Next person'],
  openWork: ['เปิดงานของเขา', 'Open their work'],
  stillOpen: ['ค้าง', 'Open'],
  closedPlan: [
    'รอบทั้งหมดรวม {n} รอบที่ยังไม่เสร็จในแผนที่เสร็จแล้ว รอบเหล่านี้มอบหมายไม่ได้ และไม่นับเป็นงานที่เหลือ',
    [
      'All runs include {n} unfinished run of a completed plan. It cannot be assigned and is not counted as work left',
      'All runs include {n} unfinished runs of completed plans. They cannot be assigned and are not counted as work left',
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
    'สร้างรอบทดสอบในแผนก่อน แล้วกลับมามอบหมายให้คนในทีมที่หน้านี้',
    'Create test runs in a plan first, then assign them here',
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
