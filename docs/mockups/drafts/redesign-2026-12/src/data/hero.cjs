// One run with every case written out, the defect that came from it, and one sample of each kind of case.
const { T } = require('./catalog.cjs');

/** 8 sections of 15 cases = 120. */
const temps = [16, 18, 20, 22, 24, 25, 26, 28, 30, 31, 32];
const rows = (list) => list.map((x) => (Array.isArray(x) ? T(x[0], x[1]) : x));
const SECTIONS = [
  {
    name: T('เปิดและปิดเครื่อง', 'Power on and off'),
    cases: rows([
      ['เปิดเครื่องจากแอป', 'Switch on from the app'],
      ['ปิดเครื่องจากแอป', 'Switch off from the app'],
      [
        'เปิดเครื่องจากรีโมต แล้วดูสถานะในแอป',
        'Switch on with the remote and read the state in the app',
      ],
      [
        'ปิดเครื่องจากรีโมต แล้วดูสถานะในแอป',
        'Switch off with the remote and read the state in the app',
      ],
      ['กดเปิดและปิดสลับกัน 10 ครั้ง', 'Switch on and off 10 times in a row'],
      ['เปิดเครื่องขณะประตูเบรกเกอร์เพิ่งต่อไฟ', 'Switch on right after the breaker is closed'],
      ['เปิดเครื่องตอนแอปอยู่เบื้องหลัง', 'Switch on while the app is in the background'],
      ['ปิดเครื่องขณะเปลี่ยนโหมด', 'Switch off while the mode is changing'],
      ['เปิดสองเครื่องพร้อมกัน', 'Switch on two units together'],
      ['เปิดเครื่องหลังไฟดับ 1 นาที', 'Switch on after a power cut of 1 minute'],
      ['ปุ่มเปิดปิดบนวิดเจ็ต', 'Power button on the widget'],
      ['สถานะเครื่องหลังปิดแอปแล้วเปิดใหม่', 'State of the unit after the app is restarted'],
      ['ปิดเครื่องแล้วพัดลมหยุดภายใน 5 นาที', 'The fan stops within 5 minutes after switching off'],
      ['เปิดเครื่องจากมือถือสองเครื่อง', 'Switch on from two phones'],
      ['เสียงตอบรับเมื่อรับคำสั่ง', 'The unit beeps when it takes a command'],
    ]),
  },
  {
    name: T('อุณหภูมิ', 'Temperature'),
    cases: [
      ...temps.map((t) => T(`ตั้งอุณหภูมิ ${t} °C จากแอป`, `Set ${t} °C from the app`)),
      ...rows([
        ['ลดอุณหภูมิต่ำกว่า 16 °C ต้องไม่ได้', 'Going below 16 °C is not possible'],
        ['เพิ่มอุณหภูมิเกิน 32 °C ต้องไม่ได้', 'Going above 32 °C is not possible'],
        [
          'ตั้งอุณหภูมิจากรีโมต แล้วดูค่าในแอป',
          'Set the temperature with the remote and read it in the app',
        ],
        ['ลากวงล้ออุณหภูมิเร็ว ๆ', 'Turn the temperature dial quickly'],
      ]),
    ],
  },
  {
    name: T('อุณหภูมิทีละครึ่งองศา', 'Half-degree steps'),
    cases: rows([
      ['ตั้ง 25.5 °C ขณะเครื่องกำลังละลายน้ำแข็ง', 'Set 25.5 °C while the unit is defrosting'],
      ['ตั้ง 16.5 °C ในโหมดเย็น', 'Set 16.5 °C in Cool mode'],
      ['ตั้ง 31.5 °C ในโหมดร้อน', 'Set 31.5 °C in Heat mode'],
      ['กดเพิ่มครั้งละครึ่งองศา 5 ครั้ง', 'Press up 5 times, half a degree each'],
      ['สลับหน่วย °C และ °F ที่ 25.5', 'Switch between °C and °F at 25.5'],
      ['ค่า 25.5 ในรายการเครื่อง', '25.5 in the list of units'],
      ['ค่า 25.5 บนวิดเจ็ต', '25.5 on the widget'],
      ['ค่า 25.5 หลังปิดแอปแล้วเปิดใหม่', '25.5 after the app is restarted'],
      ['ค่า 25.5 ในการแจ้งเตือน', '25.5 in a notification'],
      ['ค่า 25.5 บนแท็บเล็ตแนวนอน', '25.5 on a tablet in landscape'],
      ['ค่า 25.5 ในตารางรายสัปดาห์', '25.5 in the weekly schedule'],
      ['ค่า 25.5 เมื่อสั่งจากรีโมตมีสาย', '25.5 set with the wired remote'],
      ['ค่า 25.5 เมื่อควบคุมเป็นกลุ่ม', '25.5 for a group of units'],
      ['ค่า 25.5 ในประวัติการใช้งาน', '25.5 in the usage history'],
      ['ค่า 25.5 ในภาษาไทย', '25.5 with the app in Thai'],
    ]),
  },
  {
    name: T('โหมดทำงาน', 'Operation mode'),
    cases: rows([
      ['เย็น ร้อน ลดความชื้น พัดลม ตามลำดับ', 'Cool, Heat, Dry and Fan in turn'],
      ['โหมดอัตโนมัติแสดงอุณหภูมิเดียว', 'Auto mode shows one temperature'],
      ['โหมดลดความชื้นตั้งความเร็วพัดลมไม่ได้', 'Fan speed is locked in Dry mode'],
      ['เปลี่ยนโหมดขณะละลายน้ำแข็ง', 'Change the mode while defrosting'],
      ['เปลี่ยนโหมดจากรีโมต', 'Change the mode with the remote'],
      ['จำอุณหภูมิของแต่ละโหมด', 'Each mode keeps its temperature'],
      ['โหมดที่เครื่องไม่มีต้องไม่แสดง', 'Modes the unit does not have are hidden'],
      ['โหมดพัดลมไม่แสดงอุณหภูมิ', 'Fan mode shows no temperature'],
      ['เปลี่ยนโหมดสองมือถือพร้อมกัน', 'Change the mode from two phones together'],
      ['โหมดเงียบตอนกลางคืน', 'Quiet mode at night'],
      ['โหมดแรงสูงหยุดเองหลัง 20 นาที', 'Powerful mode stops by itself after 20 minutes'],
      ['โหมดประหยัดพลังงาน', 'Energy saving mode'],
      ['โหมดหลังไฟดับต้องเหมือนเดิม', 'The mode is the same after a power cut'],
      ['ไอคอนโหมดในโหมดมืด', 'Mode icons in dark mode'],
      ['ชื่อโหมดในภาษาไทย', 'Mode names in Thai'],
    ]),
  },
  {
    name: T('ความเร็วพัดลม', 'Fan speed'),
    cases: rows(
      [1, 2, 3, 4, 5]
        .map((n) => [`ตั้งความเร็วพัดลมระดับ ${n}`, `Set fan speed ${n}`])
        .concat([
          ['ตั้งความเร็วพัดลมอัตโนมัติ', 'Set fan speed to Auto'],
          ['ความเร็วพัดลมเงียบ', 'Set fan speed to Quiet'],
          ['เปลี่ยนความเร็วจากรีโมต', 'Change the speed with the remote'],
          ['ความเร็วพัดลมในโหมดเย็น', 'Fan speed in Cool mode'],
          ['ความเร็วพัดลมในโหมดร้อน', 'Fan speed in Heat mode'],
          ['ความเร็วพัดลมหลังเปลี่ยนโหมด', 'Fan speed after a mode change'],
          ['ความเร็วพัดลมของคอยล์เย็นสองเครื่อง', 'Fan speed of two indoor units'],
          ['ความเร็วพัดลมบนวิดเจ็ต', 'Fan speed on the widget'],
          ['ความเร็วพัดลมหลังไฟดับ', 'Fan speed after a power cut'],
          ['เสียงพัดลมไม่เกินค่าที่กำหนด', 'Fan noise stays under the limit'],
        ]),
    ),
  },
  {
    name: T('ทิศทางลม', 'Air direction'),
    cases: rows([
      ['สวิงขึ้นลง', 'Swing up and down'],
      ['สวิงซ้ายขวา', 'Swing left and right'],
      ['หยุดสวิงที่ตำแหน่งที่ต้องการ', 'Stop the swing at the wanted position'],
      ['ตั้งบานลม 5 ตำแหน่ง', 'Set the louver to 5 positions'],
      ['ลมไม่โดนตัว', 'Indirect airflow'],
      ['ทิศทางลมหลังปิดเปิดเครื่อง', 'Air direction after switching off and on'],
      ['ทิศทางลมในโหมดร้อน', 'Air direction in Heat mode'],
      ['เปลี่ยนทิศทางลมจากรีโมต', 'Change the direction with the remote'],
      ['เครื่องที่ไม่มีบานซ้ายขวา', 'Unit without a left and right louver'],
      ['สวิงพร้อมกันสองทิศ', 'Swing both ways together'],
      ['ทิศทางลมบนแท็บเล็ต', 'Air direction on a tablet'],
      ['ทิศทางลมหลังไฟดับ', 'Air direction after a power cut'],
      ['ภาพบานลมตรงกับเครื่องจริง', 'The louver picture matches the unit'],
      ['เซนเซอร์คนปรับทิศทางลม', 'The people sensor moves the airflow'],
      ['ข้อความช่วยเหลือของทิศทางลม', 'Help text of the air direction'],
    ]),
  },
  {
    name: T('ตั้งเวลา', 'Timer'),
    cases: rows([
      ['ตั้งเวลาเปิด 1 ชั่วโมง', 'On timer, 1 hour'],
      ['ตั้งเวลาปิด 1 ชั่วโมง', 'Off timer, 1 hour'],
      ['ตั้งเวลาปิดข้ามเที่ยงคืน', 'Off timer across midnight'],
      ['ยกเลิกเวลาที่ตั้งไว้', 'Cancel a timer'],
      ['ตั้งเวลาเปิดและปิดพร้อมกัน', 'On and off timer together'],
      ['เวลาที่ตั้งไว้หลังไฟดับ', 'Timer after a power cut'],
      ['เปลี่ยนเขตเวลาของมือถือ', 'Change the time zone of the phone'],
      ['ตั้งเวลาจากมือถือสองเครื่อง', 'Set a timer from two phones'],
      ['ตั้งเวลาสูงสุด 24 ชั่วโมง', 'The longest timer, 24 hours'],
      ['แก้เวลาที่ตั้งไว้', 'Change a timer'],
      ['การแจ้งเตือนเมื่อครบเวลา', 'Notification when the time is up'],
      ['ตั้งเวลาขณะออฟไลน์', 'Set a timer while offline'],
      ['เวลาแบบ 12 และ 24 ชั่วโมง', '12 and 24 hour clock'],
      ['ตั้งเวลาเมื่อเครื่องปิดอยู่', 'Set a timer while the unit is off'],
      ['ตั้งเวลาให้หลายเครื่อง', 'Set a timer for several units'],
    ]),
  },
  {
    name: T('แสดงผลและภาษา', 'Display and language'),
    cases: rows([
      ['อุณหภูมิห้องอัปเดตทุก 1 นาที', 'Room temperature updates every minute'],
      ['หน่วย °F ทุกหน้า', '°F on every page'],
      ['ภาษาไทยทุกหน้า', 'Thai on every page'],
      ['ตัวหนังสือขนาดใหญ่', 'Large text size'],
      ['โหมดมืด', 'Dark mode'],
      ['ชื่อเครื่องยาว 30 ตัวอักษร', 'Unit name of 30 characters'],
      ['ลำดับเครื่องในหน้าหลัก', 'Order of units on the home page'],
      ['หน้าจอเล็ก 5.4 นิ้ว', 'Small screen, 5.4 inch'],
      ['แท็บเล็ตแนวนอน', 'Tablet in landscape'],
      ['รหัสผิดปกติแสดงข้อความ', 'An error code shows a text'],
      ['ไอคอนสัญญาณอ่อน', 'Weak signal icon'],
      ['สถานะออฟไลน์', 'Offline state'],
      ['ข้อความเมื่อมีการอัปเดต', 'Text when an update is ready'],
      ['หน้าว่างเมื่อไม่มีเครื่อง', 'Empty page without units'],
      ['โปรแกรมอ่านหน้าจออ่านปุ่มได้', 'A screen reader reads the buttons'],
    ]),
  },
];

const CURRENT = 58; // UO-058, the case that is open on the run page
const FAILED = 31; // UO-031, the case the hero defect comes from
/** The last 20 cases are given to Tester C, who works in the same run at the same time. */
const SHARE = [101, 120];
const NOT_OK = {
  ng: [31, 38, 52],
  blocked: [40, 54],
  ok_cond: [12, 45, 107],
  nt: [30],
  na: [47, 53],
};
const SKIPPED = [43, 49]; // left untested on the way
const statusOf = (n) => {
  for (const [s, list] of Object.entries(NOT_OK)) if (list.includes(n)) return s;
  if (SKIPPED.includes(n)) return 'untested';
  return n < CURRENT || (n >= SHARE[0] && n <= SHARE[0] + 11) ? 'ok' : 'untested';
};

const cases = [];
SECTIONS.forEach((s, si) =>
  s.cases.forEach((title) => {
    const no = cases.length + 1;
    const status = statusOf(no);
    const share = no >= SHARE[0] && no <= SHARE[1];
    cases.push({
      no,
      code: `UO-${String(no).padStart(3, '0')}`,
      section: si,
      title,
      status,
      priority: no % 9 === 1 ? 'high' : no % 4 === 0 ? 'low' : 'medium',
      type: no % 5 === 0 ? 'boundary' : 'normal',
      assignee: share ? 'tC' : 'tA',
      minutes: 6,
      defects: [31, 38].includes(no) ? 1 : 0,
      by: status === 'untested' ? null : share ? 'tC' : 'tA',
    });
  }),
);

const step = (th, en, eth, een, extra = {}) => ({
  action: T(th, en),
  expected: T(eth, een),
  status: 'untested',
  ...extra,
});

/** What opens in the case panel: steps 1 and 2 are judged, step 3 is the current one. */
const currentCase = {
  code: 'UO-058',
  kind: 'steps',
  author: 'lead',
  owner: 'tB',
  lastTested: { at: '2026-12-16', by: 'tB', result: 'ok', build: '1.1.8.19' },
  tags: ['mode', 'power'],
  precondition: T(
    'ติดตั้งและจับคู่แล้ว ต่อรีโมตมีสาย ห้อง 25 °C',
    'Installed and paired, wired remote connected, room at 25 °C',
  ),
  references: 1,
  steps: [
    step(
      'เปิดเครื่องในโหมดร้อน ตั้ง 24 °C',
      'Switch on in Heat mode at 24 °C',
      'แอปและรีโมตแสดงโหมดร้อน 24 °C',
      'App and remote show Heat, 24 °C',
      { status: 'ok' },
    ),
    step(
      'ปิดเครื่องแล้วเปิดใหม่ใน 10 วินาที',
      'Switch off and on again within 10 seconds',
      'เครื่องกลับมาในโหมดร้อน',
      'The unit comes back in Heat mode',
      { status: 'ok' },
    ),
    step(
      'อ่านอุณหภูมิบนการ์ดห้องในแอป',
      'Read the temperature on the room card in the app',
      'การ์ดแสดง 24.0 °C ภายใน 3 วินาที',
      'The card shows 24.0 °C within 3 seconds',
      { current: true, picture: 'expected' },
    ),
    step(
      'ปิดเบรกเกอร์ 1 นาทีแล้วเปิดใหม่',
      'Cut the power for 1 minute and restore it',
      'เครื่องกลับมาในโหมดเดิม',
      'The unit comes back in the same mode',
    ),
    step(
      'รอ 1 นาทีแล้วเทียบรีโมตกับแอป',
      'Wait 1 minute and compare the remote with the app',
      'ทั้งสองแสดงค่าเดียวกัน',
      'Both show the same value',
    ),
  ],
};

const failedCase = {
  code: 'UO-031',
  kind: 'steps',
  precondition: T(
    'Phone A เข้าสู่ระบบแล้ว เครื่อง ACU35X ออนไลน์ ห้อง 27 °C',
    'Phone A signed in, unit ACU35X online, room at 27 °C',
  ),
  steps: [
    step(
      'รอจนเครื่องเริ่มละลายน้ำแข็ง',
      'Wait until the unit starts to defrost',
      'รีโมตแสดงสัญลักษณ์ละลายน้ำแข็ง',
      'The remote shows the defrost sign',
      { status: 'ok' },
    ),
    step(
      'ตั้งอุณหภูมิ 25.5 °C จากแอป',
      'Set 25.5 °C from the app',
      'รีโมตแสดง 25.5 °C',
      'The remote shows 25.5 °C',
      { status: 'ok' },
    ),
    step(
      'ดูการ์ดห้องในแอป',
      'Look at the room card in the app',
      'การ์ดแสดง 25.5 °C',
      'The card shows 25.5 °C',
      {
        status: 'ng',
        picture: 'expected',
        note: T('การ์ดแสดง 25 °C ไม่มีทศนิยม', 'The card shows 25 °C without the decimal'),
      },
    ),
    step(
      'เปิดหน้ารายละเอียดเครื่อง',
      'Open the page of the unit',
      'หน้าเครื่องแสดง 25.5 °C',
      'The page shows 25.5 °C',
      { status: 'ok' },
    ),
  ],
};

/** Samples of the other kinds of case (A25). They are not cases of the hero run. */
const textCase = {
  code: 'NT-014',
  kind: 'text',
  title: T('แจ้งเตือนเมื่อถึงเวลาล้างแผ่นกรอง', 'Alert when the filter needs cleaning'),
  topic: '07',
  precondition: T(
    'ตั้งชั่วโมงแผ่นกรองเหลือ 0 ในเมนูช่าง',
    'Set the filter hours to 0 in the service menu',
  ),
  procedure: T(
    '1) เปิดเครื่องทิ้งไว้ 5 นาที\n2) ปิดแอปแล้วล็อกหน้าจอ\n3) รอการแจ้งเตือน แล้วกดเปิด\n4) กดรีเซ็ตแผ่นกรอง',
    '1) Leave the unit on for 5 minutes\n2) Close the app and lock the phone\n3) Wait for the alert and open it\n4) Press Reset filter',
  ),
  expected: T(
    'มีแจ้งเตือนภายใน 2 นาที ข้อความบอกชื่อเครื่อง กดแล้วเปิดหน้าของเครื่องนั้น และแจ้งเตือนหายหลังรีเซ็ต',
    'An alert arrives within 2 minutes and names the unit. Pressing it opens that unit, and it is gone after the reset.',
  ),
};
const apiCase = {
  code: 'API-012',
  kind: 'api',
  title: T('ตั้งอุณหภูมิเป้าหมายผ่าน REST', 'Set the target temperature over REST'),
  topic: '11',
  precondition: T('เครื่อง ACU35X ออนไลน์ มีบัญชีทดสอบ', 'Unit ACU35X online, a test account'),
  variables: [
    { name: 'base_url', value: 'https://acu-demo.example.test' },
    { name: 'token', value: null },
  ],
  steps: [
    { method: 'POST', path: '/api/v1/auth/login', expectStatus: 200, status: 'ok' },
    {
      method: 'PUT',
      path: '/api/v1/units/ACU35X/setpoint',
      expectStatus: 200,
      status: 'ng',
      gotStatus: 400,
      request: '{\n  "value": 25.5\n}',
      expected: '{\n  "unit": "ACU35X",\n  "setpoint": 25.5,\n  "applied": true\n}',
      actual:
        'HTTP/1.1 400 Bad Request\n{"error":"VALIDATION","message":"setpoint must be a whole number"}',
    },
    {
      method: 'GET',
      path: '/api/v1/units/ACU35X/setpoint',
      expectStatus: 200,
      status: 'blocked',
      note: T('ข้ามไป ยังไม่ได้ตั้งค่าเป้าหมาย', 'Skipped, the target is not set'),
    },
  ],
};

/** The unit of the run (catalog round 7) and what each state says. */
const unit = {
  cls: 'ACU35X',
  model: 'ACU-W',
  read: { swIn: 'SW-4120', swOut: 'SW-5210', eeIn: 'EE-2241', eeOut: 'EE-3301' },
  recorded: { swIn: 'SW-4120', swOut: 'SW-5210', eeIn: 'EE-2214', eeOut: 'EE-3301' },
  label: 'develop',
  state: 'waiting',
  sentBy: 'tA',
  sentAt: '2026-12-22',
};
const functions = { tested: 20, total: 74, differs: 2, server: { tested: 0, total: 4 } }; // round 8, reserved

/** A27: 12 values in groups, four pinned. Build is a field of the run, not a value here. */
const environment = [
  {
    group: 'Unit',
    values: [
      ['Unit type', 'Wall'],
      ['Unit model', 'ACU35X', 1],
      ['Software ID', 'SW-4120', 1],
      ['EEPROM ID', 'EE-2241'],
      ['Software OD', 'SW-5210'],
      ['EEPROM OD', 'EE-3301'],
    ],
  },
  {
    group: 'Adapter',
    values: [
      ['Adapter', 'ADP-02'],
      ['Adapter firmware', '3.6.0'],
    ],
  },
  {
    group: 'Phone',
    values: [
      ['Platform', 'iOS'],
      ['OS version', '26', 1],
      ['Brand', 'Brand A'],
      ['Mobile model', 'Phone A', 1],
    ],
  },
].map((g) => ({
  group: g.group,
  values: g.values.map(([label, value, pin]) => ({ label, value, pinned: !!pin })),
}));

/** Minutes. handsOn + waiting + logged = spent. */
const time = {
  handsOn: 408,
  waiting: 36,
  logged: 25,
  spent: 469,
  remaining: 53 * 6,
  planned: 720,
  current: '0:42',
};

const defect = {
  title: T(
    'การ์ดห้องแสดง 25 °C เมื่อตั้ง 25.5 °C',
    'The room card shows 25 °C when 25.5 °C is set',
  ),
  step: 3,
  severity: 'major',
  priority: 'high',
  team: 'app',
  reporter: 'tA',
  assignee: 'dA',
  createdAt: '2026-12-22 10:44',
  changedAt: '2026-12-26 16:20',
  resolvedAt: '2026-12-26 16:20',
  actual: T(
    'การ์ดแสดง 25 °C ไม่มีทศนิยม รีโมตแสดง 25.5 °C ถูกต้อง เกิด 3 จาก 3 ครั้ง',
    'The card shows 25 °C without the decimal. The remote shows 25.5 °C correctly. Seen 3 of 3 times.',
  ),
  rootCauseType: 0,
  rootCause: T(
    'ตัวจัดรูปแบบของการ์ดปัดค่าเป็นจำนวนเต็มก่อนแสดง',
    'The formatter of the card rounds the value to a whole number before it is shown',
  ),
  modifyPoint: T(
    'แอป: ตัวจัดรูปแบบของการ์ดห้องเก็บทศนิยม 1 ตำแหน่ง และเพิ่ม unit test ของ 25.5',
    'App: the formatter of the room card keeps one decimal, and a unit test for 25.5 was added',
  ),
  evidence: [
    {
      kind: 'picture',
      role: 'expected',
      name: 'room-card-expected.png',
      from: 'case',
      step: 3,
      by: 'lead',
      at: '2026-12-02 09:15',
    },
    {
      kind: 'picture',
      role: 'actual',
      name: 'room-card-actual.png',
      from: 'run',
      step: 3,
      by: 'tA',
      at: '2026-12-22 10:42',
    },
    {
      kind: 'video',
      role: null,
      name: 'step3-recording.mp4',
      from: 'run',
      step: 3,
      by: 'tA',
      at: '2026-12-22 10:43',
      length: '0:18',
    },
  ],
  comments: [
    {
      by: 'dA',
      at: '2026-12-23 13:20',
      text: T(
        'ค่า 25.5 ในรายการเครื่องเป็นแบบเดียวกันไหม',
        'Is 25.5 in the list of units the same?',
      ),
    },
    {
      by: 'tA',
      at: '2026-12-23 14:05',
      text: T(
        'ในรายการเครื่องแสดง 25.5 ถูกต้อง เป็นเฉพาะการ์ดห้อง',
        'The list shows 25.5 correctly. It is only the room card.',
      ),
    },
  ],
  history: [
    { by: 'tA', at: '2026-12-22 10:44', what: 'created' },
    { by: 'lead', at: '2026-12-22 11:02', what: 'status', to: 'open' },
    { by: 'lead', at: '2026-12-22 11:03', what: 'assigned', to: 'assigned', who: 'dA' },
    { by: 'dA', at: '2026-12-23 13:15', what: 'status', to: 'in_progress' },
    { by: 'dA', at: '2026-12-26 16:20', what: 'status', to: 'resolved' },
  ],
};

/** What happens after today's state. Only the defect page may show it: no total anywhere counts it, and the build is not in BUILDS. */
const defectLater = {
  build: '1.1.8.31',
  ready: { by: 'dA', at: '2026-12-28 09:10', what: 'status', to: 'ready_for_verification' },
  closed: { by: 'tA', at: '2026-12-28 14:20', what: 'status', to: 'closed', result: 'ok' },
  reopened: {
    by: 'tA',
    at: '2026-12-28 14:20',
    what: 'status',
    to: 'reopened',
    result: 'ng',
    note: T(
      'การ์ดแสดง 25.5 °C แล้ว แต่กลับเป็น 25 °C เมื่อปิดแอปแล้วเปิดใหม่',
      'The card shows 25.5 °C now, but goes back to 25 °C after the app is restarted',
    ),
  },
};

module.exports = {
  SECTIONS,
  cases,
  CURRENT,
  FAILED,
  currentCase,
  failedCase,
  textCase,
  apiCase,
  unit,
  functions,
  environment,
  time,
  defect,
  defectLater,
};
