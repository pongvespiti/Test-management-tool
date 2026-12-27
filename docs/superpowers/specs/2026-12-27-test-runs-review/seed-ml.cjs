/* Seeds projects M (300 runs) and L (3000 runs) of the review copy with made-up data.
 * Structure (project, releases, suites, cases, plans, template runs) goes through the REST API;
 * the volume (runs, results, defects) is bulk SQL cloned from the template runs.
 * Usage: source env.sh; node seed-ml.cjs M|L    (refuses a project that already exists) */
const { createRequire } = require('node:module');
const { Client } = createRequire(`${process.env.RR}/app/packages/database/package.json`)('pg');
const API = `${process.env.API_URL}/api/v1`;
const KEY = process.argv[2];
const CFG = {
  M: {
    name: 'Remote controller app, mid-size review project',
    topics: 12,
    plansPer: { done: 2, a: 3, b: 3, next: 1 },
    releases: [
      ['1.1.6', 'done', 88],
      ['1.1.7', 'a', 108],
      ['1.1.8', 'b', 94],
      ['1.2.0', 'next', 10],
    ],
    big: 0,
    casesPer: [6, 20],
  },
  L: {
    name: 'Remote controller app, large review project',
    topics: 25,
    plansPer: { done: 5, a: 12, b: 10, next: 2 },
    releases: [
      ['1.1.0', 'done', 210],
      ['1.1.1', 'done', 240],
      ['1.1.2', 'done', 260],
      ['1.1.3', 'done', 250],
      ['1.1.4', 'done', 270],
      ['1.1.5', 'done', 260],
      ['1.1.6', 'done', 280],
      ['1.1.7', 'a', 640],
      ['1.1.8', 'b', 550],
      ['1.2.0', 'next', 39],
    ],
    big: 1,
    casesPer: [6, 28],
  },
}[KEY];
if (!CFG) throw new Error('M or L');

let s = KEY === 'M' ? 11 : 77; // repeatable random numbers
const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (l) => l[Math.floor(rnd() * l.length)];
const weighted = (o) => {
  let r = rnd() * Object.values(o).reduce((a, b) => a + b);
  for (const [k, v] of Object.entries(o)) if ((r -= v) < 0) return k;
  return Object.keys(o)[0];
};
const DAY = 86400000,
  NOW = Date.now();
const day = (n) => new Date(NOW + n * DAY).toISOString().slice(0, 10);

const TOPICS = [
  // [topic, sub topics...]; order = weight (the first gets most runs)
  [
    'Remote control from the app / การสั่งงานจากแอปผ่านคลาวด์',
    'Power, mode and fan speed – wall mounted unit',
    'Power, mode and fan speed – ceiling cassette',
    'ตั้งอุณหภูมิแบบละเอียด 0.5 องศา ผ่านแอปขณะเครื่องกำลังละลายน้ำแข็ง',
    'Louver and airflow direction',
    'Group control of up to 64 units in one building',
    'Command conflict between app, wired remote and gateway',
  ],
  [
    'Pairing and onboarding',
    'First pairing over Bluetooth',
    'First pairing over Wi-Fi access point',
    'จับคู่ใหม่หลังเปลี่ยนเราเตอร์หรือเปลี่ยนรหัสผ่าน Wi-Fi',
    'Pairing by QR code',
  ],
  [
    'Schedules and timers',
    'Weekly schedule',
    'Holiday calendar and exception days',
    'ตัวตั้งเวลาเปิด/ปิดครั้งเดียว',
  ],
  [
    'Notifications',
    'Error code push notification',
    'Filter cleaning reminder',
    'แจ้งเตือนเมื่อออกจากพื้นที่ (Geofence)',
  ],
  [
    'Energy report',
    'Hourly, daily and monthly energy chart',
    'Energy limit and peak cut',
    'ส่งออกรายงานพลังงานเป็นไฟล์ CSV',
  ],
  [
    'Account and sign-in',
    'Registration and e-mail verification',
    'Password reset',
    'Session time-out and sign-out on all devices',
  ],
  [
    'User rights and sharing',
    'Invite a family member',
    'สิทธิ์ผู้ดูแลอาคารและผู้เช่า',
    'Transfer ownership of a site',
  ],
  [
    'Gateway compatibility',
    'Gateway A with firmware 3.x',
    'Gateway B with firmware 4.x',
    'Gateway C – long cable and high electrical noise',
    'Mixed gateways on one site',
  ],
  ['Offline behaviour', 'Router power loss', 'Cloud not reachable'],
  ['Voice assistants', 'Voice assistant A', 'Voice assistant B'],
  ['Operating system compatibility', 'Android 13 to 16', 'iOS 17 to 26'],
  ['ความปลอดภัยของข้อมูล', 'TLS and certificate pinning', 'การลบบัญชีและข้อมูลส่วนบุคคล'],
  ['Installation and trial run', 'Trial run checklist', 'Address setting'],
  ['Indoor air quality', 'CO2 display', 'PM2.5 display'],
  [
    'Firmware update over the air',
    'Normal update',
    'Update interrupted by power loss',
    'อัปเดตพร้อมกันหลายเครื่อง',
  ],
  ['Error history', 'Error list and detail'],
  ['Widgets and shortcuts', 'Home screen widget'],
  ['Tablet layout', 'Tablet landscape'],
  ['Accessibility', 'Large text and screen reader'],
  ['Localisation', 'Thai, English and right-to-left languages'],
  ['Performance', 'Start time and memory', 'List with 500 units'],
  ['Backup and restore of settings', 'Move to a new phone'],
  [
    'Multi-site management for building owners with many branches in different time zones',
    'Site switch and time zones',
  ],
  ['Demo mode', 'Demo mode without an account'],
  [null, 'Smoke test before each build'],
]
  .filter((_, i, all) => i < CFG.topics - 1 || i === all.length - 1)
  .slice(0, CFG.topics);

const VERBS = ['Change', 'Check', 'Open', 'Set', 'Cancel', 'Repeat', 'Restore'];
const OBJ = [
  'the target temperature while the unit is defrosting',
  'fan speed from auto to quiet',
  'the unit list with 30 units',
  'the operation mode during a schedule',
  'the setting after the app was in the background for 30 minutes',
  'the display after the router restarts',
  'the lock of the wired remote',
];
const TH_T = [
  'ตรวจสอบว่าหน้าจอแอปแสดงสถานะตรงกับรีโมตมีสายภายใน 3 วินาที',
  'เปลี่ยนโหมดทำความเย็นเป็นลดความชื้นขณะตั้งเวลาอยู่',
  'เปิดเครื่องพร้อมกันหลายห้องแล้วยกเลิกกลางคัน',
  'กรอกชื่อห้องเป็นภาษาไทยยาวที่สุดเท่าที่ระบบรับได้ แล้วตรวจการตัดคำในทุกหน้าจอ',
];
const LONG =
  ' and confirm that the wired remote, the indoor unit display and the app show the same value after 3 seconds, after a pull to refresh and after the app is closed and opened again';
const title = (i) =>
  (rnd() < 0.35 ? pick(TH_T) : `${pick(VERBS)} ${pick(OBJ)}`) +
  (rnd() < 0.12 ? LONG : '') +
  (i % 5 === 4 ? ` (variation ${i})` : '');
const step = (long) =>
  rnd() < 0.4
    ? {
        action: `แตะที่การ์ดของเครื่องปรับอากาศ เลือก “ตั้งค่าขั้นสูง” แล้วเปลี่ยนอุณหภูมิเป็น ${int(16, 30)}.5 °C${long ? ' จากนั้นรอจนไฟแสดงสถานะหยุดกะพริบ สลับแอปไปอยู่เบื้องหลัง 30 วินาที กลับเข้าแอปอีกครั้ง แล้วเทียบค่าที่แสดงบนรีโมตมีสายกับค่าบนแอป ทำซ้ำอย่างน้อย 3 รอบและบันทึกเวลาที่ใช้ในแต่ละรอบ' : ''}`,
        expected: `ค่าบนแอปและรีโมตตรงกันภายใน 3 วินาที${long ? ' ไม่มีข้อความผิดพลาด ไม่มีค่ากระพริบกลับไปเป็นค่าเดิม และประวัติการสั่งงานแสดงผู้สั่งและเวลาอย่างถูกต้อง' : ''}`,
      }
    : {
        action: `Set the unit to ${pick(['cool', 'heat', 'dry', 'fan only'])} at ${int(16, 30)} °C from the app${long ? '. While the command is on its way, press the up button of the wired remote twice, wait until the status light stops blinking, put the app in the background for 30 seconds, open it again and compare the value on the wired remote, on the indoor unit and in the app. Repeat at least 3 times and write down the time each round takes.' : ''}`,
        expected: `The unit follows the last command within 3 s${long ? '. The app never jumps back to the older value, no error message appears, and the operation history lists who sent each command with the right time.' : ''}`,
      };
const ENV = [
  'Platform',
  'OS ver',
  'Mobile model',
  'App version',
  'Unit model',
  'FW version',
  'Gateway',
  'Router',
  'Outdoor temperature',
];
const PLAT = [
  ['Android', '15', 'Phone A'],
  ['Android', '16', 'Phone C (6.9 inch, dual SIM)'],
  ['iOS', '26.1', 'Phone D'],
  ['iOS', '18.6', 'Phone E'],
  ['Android', '13', 'Tablet F'],
];
function env(rel, build) {
  const p = pick(PLAT);
  const v = [
    ...p,
    `${rel} (${build || 'build not set'})`,
    pick(['ACU-01', 'ACU-02', 'ACU-25', 'ACU-35X']),
    pick(['1.0.0', '1.2.4-rc2', '2.0.1']),
    pick(['Gateway A', 'Gateway B', 'Gateway C']),
    pick(['Router X, 2.4 GHz', 'Router Y, 5 GHz with mesh and guest network turned on']),
    `${int(18, 41)} °C`,
  ];
  const e = ENV.map((label, i) => ({ label, value: v[i] })).slice(0, pick([4, 6, 7, 9, 9]));
  if (rnd() < 0.03)
    for (let i = 1; i <= 14; i++)
      e.push({ label: `Indoor unit ${i}`, value: `ACU-${pick(['01', '02', '25'])}, address ${i}` });
  return e;
}
const SCEN = [
  'Regression',
  'New function check',
  'Phone C on 5 GHz',
  'ทดสอบซ้ำหลังแก้ defect',
  'เครื่องรุ่น ACU-35X ต่อผ่าน Gateway B บนเครือข่ายที่มีเมช และเปิดโหมดประหยัดพลังงาน',
  'Night shift: long idle, low signal (−82 dBm), dual SIM phone with roaming on, VPN on and battery saver on, unit in defrost while the schedule starts',
  'Smoke',
];
const REMARK = [
  'ค่าบนแอปค้างที่ค่าเดิมประมาณ 12 วินาทีก่อนอัปเดต ทำซ้ำได้ 3 ใน 5 ครั้ง',
  'The app shows the old value for about 12 s, then follows. 3 of 5 tries.',
  'Error E-204 on the wired remote',
];
const BLOCK = ['Gateway B is in repair', 'รอเครื่องทดสอบจากช่าง', 'Waiting for the next build'];

const db = new Client({ connectionString: process.env.PSQL_URL });
let cookie = '';
async function call(method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', 'x-requested-with': 'tmt', cookie },
    body: body && JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${path} ${r.status} ${t.slice(0, 400)}`);
  const c = r.headers
    .getSetCookie?.()
    .map((x) => x.split(';')[0])
    .join('; ');
  if (c && path === '/auth/login') cookie = c;
  return t ? JSON.parse(t) : null;
}
const login = (username, password) => call('POST', '/auth/login', { username, password });
async function insert(table, rows) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0])
    .map((c) => `"${c}"`)
    .join(',');
  for (let i = 0; i < rows.length; i += 2000)
    await db.query(
      `insert into ${table}(${cols}) select ${cols} from jsonb_populate_recordset(null::${table}, $1::jsonb)`,
      [JSON.stringify(rows.slice(i, i + 2000))],
    );
}
const idBlock = async (table, n) => {
  // reserves n ids of the table's own sequence
  const { rows } = await db.query(
    `select nextval(pg_get_serial_sequence($1,'id'))::int id from generate_series(1,$2)`,
    [table, n],
  );
  return rows.map((r) => r.id);
};

/** 30 people in all: the demo accounts plus invented labels (never real names). */
async function people() {
  await db.query(`update users set must_change_password=false where username='admin'`);
  const NAMES = [
    'Tester Alpha',
    'Tester Bravo (Gateway group, evening shift)',
    'ผู้ทดสอบ หนึ่ง',
    'ผู้ทดสอบ สอง (ทีมทดสอบความเข้ากันได้ของเราเตอร์)',
    'Tester Echo',
    'Tester Foxtrot',
    'Tester Golf',
    'ผู้ทดสอบ สาม',
    'Tester India',
    'Tester Juliett',
    'Tester Kilo',
    'Tester Lima',
    'Tester Mike-November Hyphenated-Longname',
    'ผู้ทดสอบ สี่',
    'Tester Oscar',
    'Tester Papa',
    'Tester Quebec',
    'Tester Romeo',
  ];
  const list = NAMES.map((n, i) => [`rev.tester${i + 1}`, n, 'tester']).concat([
    ['rev.lead2', 'Lead Sierra', 'lead'],
    ['rev.manager2', 'Manager Tango', 'manager'],
    ['rev.dev3', 'Developer Uniform', 'developer'],
    ['rev.viewer2', 'Executive Victor', 'viewer'],
    ['rev.viewer3', 'ผู้บริหาร ห้า', 'viewer'],
  ]);
  for (const [u, n] of list)
    await db.query(
      `insert into users(username,display_name,password_hash,must_change_password,updated_at) select $1,$2,password_hash,false,now() from users where username='demo.tester' on conflict (username) do nothing`,
      [u, n],
    );
  const roles = new Map([
    ['admin', 'lead'],
    ['demo.lead', 'lead'],
    ['demo.manager', 'manager'],
    ['demo.tester', 'tester'],
    ['demo.dev1', 'developer'],
    ['demo.dev2', 'developer'],
    ['demo.viewer', 'viewer'],
    ...list.map(([u, , r]) => [u, r]),
  ]);
  const { rows } = await db.query('select id,username from users where username = any($1)', [
    [...roles.keys()],
  ]);
  return rows.map((r) => ({ userId: r.id, username: r.username, role: roles.get(r.username) }));
}

async function main() {
  await db.connect();
  if (
    (await db.query('select 1 from projects where key=$1', [KEY === 'M' ? 'MID' : 'LARGE']))
      .rowCount
  )
    throw new Error('project exists');
  const ppl = await people();
  await login('admin', process.env.INITIAL_ADMIN_PASSWORD);
  const project = await call('POST', '/projects', {
    key: KEY === 'M' ? 'MID' : 'LARGE',
    name: CFG.name,
    description: 'Made-up data for the Test runs review',
  });
  const P = `/projects/${project.id}`;
  await call('PUT', `${P}/members`, { members: ppl.map(({ userId, role }) => ({ userId, role })) });
  await login('demo.lead', process.env.SEED_USER_PASSWORD);
  const byRole = (r) => ppl.filter((p) => p.role === r).map((p) => p.userId);
  const testers = byRole('tester'),
    devs = byRole('developer'),
    lead = ppl.find((p) => p.username === 'demo.lead').userId,
    demoTester = ppl.find((p) => p.username === 'demo.tester').userId;
  const tester = () =>
    rnd() < 0.12 ? demoTester : testers[Math.floor(testers.length * rnd() ** 1.6)]; // uneven load
  const teams = [];
  for (const [i, n] of ['App team', 'Firmware team'].entries())
    teams.push(
      (await call('POST', `${P}/defect-teams`, { name: n, leadId: devs[i], memberIds: devs })).id,
    );

  // releases: older ones end 30 days before the next; 1.1.7 and 1.1.8 are active together
  const releases = [];
  const done = CFG.releases.filter((r) => r[1] === 'done').length;
  for (const [i, [name, phase, runs]] of CFG.releases.entries()) {
    const [from, to] =
      phase === 'done'
        ? [-60 - (done - i) * 30, -30 - (done - i) * 30]
        : phase === 'a'
          ? [-24, 5]
          : phase === 'b'
            ? [-9, 30]
            : [35, 70];
    const rel = await call('POST', `${P}/releases`, {
      name,
      status: phase === 'done' ? 'completed' : phase === 'next' ? 'planned' : 'active',
      startDate: day(from),
      endDate: day(to),
    });
    const builds = [];
    for (let b = 1; b <= (phase === 'next' ? 1 : phase === 'b' ? 3 : 5); b++)
      builds.push({
        name: `${name}.${b * 10 + i}`,
        id: (
          await call('POST', `${P}/releases/${rel.id}/builds`, {
            name: `${name}.${b * 10 + i}`,
            builtDate: day(from + b * 3),
          })
        ).id,
      });
    releases.push({ id: rel.id, name, phase, runs, from, to, builds });
  }

  // suites with cases, one template run each (deleted at the end)
  const tplPlan = await call('POST', `${P}/plans`, {
    docNo: 'TEMPLATE-REMOVED',
    title: 'template',
  });
  const topics = [],
    suites = [];
  let n = 0;
  async function suite(topic, name, count, long) {
    n++;
    const prefix = `${String.fromCharCode(65 + (n % 26))}${String.fromCharCode(65 + ((n * 7) % 26))}${n}`;
    const steps = long || rnd() < 0.4;
    const created = await call('POST', `${P}/suites`, {
      name,
      prefix,
      topic,
      envTemplate: ENV,
      defaultTemplate: steps ? 'steps' : 'text',
    });
    const secs = [];
    for (let k = 0; k < (long ? 12 : int(2, 4)); k++) {
      const parent = await call('POST', `${P}/suites/${created.id}/sections`, {
        name: long
          ? pick([`Area ${k + 1}: ${name}`, `หมวดที่ ${k + 1} การแสดงผลและการสั่งงาน`])
          : pick(['Normal operation', 'Abnormal operation', 'ค่าขอบเขต', 'Recovery']) + ` ${k + 1}`,
      });
      if (long)
        for (const c of ['Normal', 'Abnormal'])
          secs.push(
            (
              await call('POST', `${P}/suites/${created.id}/sections`, {
                name: c,
                parentId: parent.id,
              })
            ).id,
          );
      else secs.push(parent.id);
    }
    for (let c = 0; c < count; c++) {
      const t = title(c);
      await call('POST', `${P}/suites/${created.id}/cases`, {
        sectionId: secs[Math.floor((c / count) * secs.length)],
        title: t,
        caseType: pick(['Normal', 'Normal', 'Abnormal', 'Boundary']),
        priority: pick(['critical', 'high', 'medium', 'medium', 'low']),
        estimateMinutes: int(1, 8) * 5,
        tags: rnd() < 0.3 ? [pick(['smoke', 'regression', 'gateway'])] : [],
        references: rnd() < 0.3 ? `REQ-${int(100, 399)}` : null,
        precondition: long
          ? 'The unit is installed and paired, the wired remote is connected, the room is at 25 °C.\nแอปลงชื่อเข้าใช้ด้วยบัญชีเจ้าของบ้าน และเปิดสิทธิ์การแจ้งเตือนแล้ว\nThe schedule of the unit is empty.'
          : 'Unit installed, app signed in',
        ...(steps
          ? {
              template: 'steps',
              steps: Array.from({ length: long ? int(6, 14) : int(3, 6) }, () => ({
                kind: 'step',
                ...step(long && rnd() < 0.7),
              })),
            }
          : {
              template: 'text',
              procedure: `1. ${step().action}\n2. ${t}\n3. Watch the unit and the app`,
              expected: step().expected,
            }),
      });
    }
    const run = await call('POST', `${P}/plans/${tplPlan.id}/runs`, {
      suiteId: created.id,
      code: `T-${n}`,
    });
    const { rows } = await db.query('select * from run_cases where run_id=$1 order by sort_order', [
      run.id,
    ]);
    const u = { id: created.id, name, cases: rows, big: !!long };
    suites.push(u);
    return u;
  }
  for (const [i, [topic, ...subs]] of TOPICS.entries()) {
    const t = { w: i === 0 ? 9 : i < 4 ? 4 : i < 12 ? 2 : 0.6, suites: [] };
    for (const [k, name] of subs.entries())
      t.suites.push({ ...(await suite(topic, name, int(...CFG.casesPer), false)), w: 1 / (k + 1) });
    topics.push(t);
  }
  const bigSuite = CFG.big
    ? await suite(
        'Full regression',
        'Full regression of the app before release, all functions (400 cases)',
        400,
        true,
      )
    : null;

  const runs = [],
    cases = [],
    results = [],
    defects = [],
    links = [],
    time = [],
    ngRuns = [];
  const total = releases.reduce((a, r) => a + r.runs, 0),
    runIds = await idBlock('test_runs', total);
  const MIX = {
    done: { ok: 74, ng: 14, cond: 9, blockedEnd: 3 },
    a: { ok: 44, ng: 13, cond: 5, blocked: 6, part: 14, partNg: 7, none: 11 },
    b: { ok: 13, ng: 4, cond: 1, blocked: 5, part: 15, partNg: 5, none: 57 },
    next: { none: 1 },
  };
  const FILL = {
    ok: { ok: 1 },
    ng: { ok: 80, ng: 12, ok_cond: 4, na: 4 },
    cond: { ok: 85, ok_cond: 12, nt: 3 },
    blockedEnd: { ok: 88, blocked: 8, nt: 4 },
    blocked: { blocked: 60, untested: 40 },
    part: { ok: 55, untested: 45 },
    partNg: { ok: 45, ng: 12, blocked: 4, untested: 39 },
    none: { untested: 1 },
    big: { ok: 40, ng: 4, ok_cond: 3, blocked: 3, na: 2, untested: 48 },
  };
  const pickW = (l) => l[Number(weighted(Object.fromEntries(l.map((x, i) => [i, x.w]))))];
  let r = 0,
    docs = 0;
  const planUpdates = [];
  const topicLabel = (i) => TOPICS[i % TOPICS.length][0] ?? 'Smoke test';
  for (const rel of releases) {
    const plans = [];
    for (let k = 0; k < CFG.plansPer[rel.phase]; k++) {
      const plan = await call('POST', `${P}/plans`, {
        releaseId: rel.id,
        docNo: `26TR-TEAM-${String((docs % 12) + 1).padStart(2, '0')}-${String(++docs).padStart(3, '0')}`,
        title:
          k % 4 === 3
            ? `แผนทดสอบ ${rel.name}: ${topicLabel(k)} ร่วมกับเกตเวย์ทุกรุ่นและโทรศัพท์ทุกขนาดหน้าจอ รอบที่ ${k + 1}`
            : `${rel.name} ${pick(['system test', 'regression', 'compatibility test'])}, ${topicLabel(k)}`,
        purpose: `Confirm the functions of app ${rel.name}`,
        testMethod: 'Manual test on the bench',
        judgementCriteria: 'All critical and high cases are OK',
        startDate: day(rel.from),
        dueDate: day(rel.to),
      });
      plans.push({ id: plan.id, w: k === 0 ? 3 : 1, seq: 0 });
      planUpdates.push([plan.id, rel]);
    }
    const planned = [];
    for (let i = 0; i < rel.runs; i++) {
      const big = bigSuite && rel.phase === 'b' && i === 0;
      const su = big ? bigSuite : pickW(pickW(topics).suites),
        plan = pickW(plans);
      const kind = big ? 'big' : weighted(MIX[rel.phase]);
      const complete = ['ok', 'ng', 'cond', 'blockedEnd'].includes(kind);
      const who = big ? demoTester : rnd() < (kind === 'none' ? 0.3 : 0.01) ? null : tester();
      const id = runIds[r++],
        buildIdx = Math.min(rel.builds.length - 1, Math.floor(rnd() * rel.builds.length)),
        build = rnd() < 0.08 ? null : rel.builds[buildIdx];
      const end = Math.min(-0.2, rel.to),
        at = rel.from + (end - rel.from) * rnd(); // day of the last result
      // due: open runs of 1.1.7 are often late, those of 1.1.8 sometimes
      const due = big
        ? 9
        : rnd() < 0.07
          ? null
          : rel.phase === 'done'
            ? int(rel.from + 5, rel.to)
            : complete
              ? int(rel.from + 5, rel.to)
              : rnd() < { a: 0.4, b: 0.1, next: 0 }[rel.phase]
                ? int(Math.max(rel.from, -14), -2)
                : int(rel.phase === 'next' ? 40 : 1, rel.to);
      const created = NOW + (rel.phase === 'next' ? -2 : rel.from - 1) * DAY - i * 60000;
      const doneAt = NOW + at * DAY;
      const ids = await idBlock('run_cases', su.cases.length);
      let ng = [],
        secs = 0,
        any = false;
      su.cases.forEach((c, k) => {
        let st = weighted(FILL[kind]);
        if (k === 0 && kind === 'ng') st = 'ng';
        if (k === 0 && kind === 'cond') st = 'ok_cond';
        if (k === 0 && kind === 'blocked') st = 'blocked';
        if (k === 0 && kind === 'blockedEnd') st = 'blocked';
        if (kind === 'partNg' && k === 0) st = 'ng';
        if (kind === 'part' && k === 0) st = 'ok';
        if (['part', 'partNg'].includes(kind) && k === su.cases.length - 1) st = 'untested';
        const ex = st !== 'untested',
          by = ex ? (who ?? lead) : null,
          when = ex ? new Date(doneAt - (su.cases.length - k) * 240000).toISOString() : null;
        const note =
          st === 'ng'
            ? pick(REMARK)
            : st === 'blocked'
              ? pick(BLOCK)
              : st === 'ok_cond'
                ? 'OK after a second try'
                : null;
        const sec = ex && st !== 'na' && st !== 'nt' ? int(60, 1500) : null;
        if (sec) secs += sec;
        any ||= ex;
        let sr = null;
        if (ex && c.steps.length && st !== 'na' && st !== 'nt') {
          const bad = int(0, c.steps.length - 1);
          sr = c.steps.map((_, j) => ({
            status:
              st === 'ok' || j < bad
                ? 'ok'
                : j === bad
                  ? st
                  : st === 'ng' || st === 'blocked'
                    ? 'untested'
                    : 'ok',
            actual: j === bad && note ? note : '',
          }));
        }
        const res = {
          status: st,
          actual_result: st === 'ng' || st === 'ok_cond' ? note : null,
          step_results: sr,
          executed_by_id: by,
          executed_at: when,
          elapsed_sec: sec,
        };
        cases.push({
          ...c,
          id: ids[k],
          run_id: id,
          ...res,
          result_remark: st === 'blocked' ? note : null,
          waiting_sec: null,
          assignee_id: big && k % 9 === 0 ? testers[3] : null,
          created_at: new Date(created).toISOString(),
          updated_at: when ?? new Date(created).toISOString(),
        });
        if (ex) {
          if (st === 'ok' && rnd() < 0.03)
            results.push({
              run_case_id: ids[k],
              ...res,
              status: 'ng',
              actual_result: pick(REMARK),
              step_results: null,
              remark: null,
              source: 'ui',
              executed_at: new Date(new Date(when) - 2 * 3600000).toISOString(),
            });
          results.push({
            run_case_id: ids[k],
            ...res,
            remark: st === 'blocked' ? note : null,
            source: rnd() < 0.2 ? 'bulk' : 'ui',
          });
        }
        if (st === 'ng') ng.push(ids[k]);
      });
      plan.seq++;
      const bad = ng.length > 0,
        finished = complete && rel.phase === 'done';
      runs.push({
        id,
        plan_id: plan.id,
        suite_id: su.id,
        code: rnd() < 0.04 ? `RUN-${plan.seq}-REGRESSION-ANDROID-16-DUAL-BAND` : `RUN-${plan.seq}`,
        scenario: big
          ? 'Full regression, all functions, Phone C on 5 GHz / ทดสอบถดถอยทั้งแอปก่อนปล่อยรุ่น'
          : rnd() < 0.15
            ? null
            : pick(SCEN),
        environment: env(rel.name, build?.name),
        tester_id: who,
        tested_date: complete ? new Date(doneAt).toISOString().slice(0, 10) : null,
        due_date: due === null ? null : day(due),
        judgement: finished ? (bad ? pick(['not_pass', 'pass_with_condition']) : 'pass') : null,
        judgement_note: null,
        remark: null,
        report_doc_no: finished || rnd() < 0.1 ? `26TR-TEAM-R-${1000 + r}` : '',
        sort_order: plan.seq,
        source_run_id: bad
          ? null
          : ngRuns.length && ngRuns.at(-1).planId === plan.id && ngRuns.at(-1).suiteId === su.id
            ? ngRuns.at(-1).id
            : null,
        build_id: build?.id ?? null,
        created_by_id: lead,
        created_at: new Date(created).toISOString(),
        updated_at: new Date(complete ? doneAt : created).toISOString(),
      });
      if (big) console.log('big run', id);
      if (rnd() < 0.15 && any)
        time.push({
          run_id: id,
          user_id: who ?? lead,
          kind: pick(['setup', 'other']),
          seconds: int(5, 60) * 60,
          note: pick(['Set up the bench', 'รอเครื่องเข้าสู่สภาวะคงที่']),
          worked_on: new Date(doneAt).toISOString().slice(0, 10),
          created_at: new Date(doneAt).toISOString(),
        });
      if (bad) {
        ngRuns.push({ id, planId: plan.id, suiteId: su.id });
        if (big || rnd() < 0.7)
          planned.push({
            ng: ng.slice(0, big ? 8 : 1),
            rel,
            build: build ?? rel.builds[0],
            at: doneAt,
            big,
            who: who ?? lead,
          });
      }
    }
    for (const d of planned) for (const rc of d.ng) defects.push({ ...d, rc });
  }
  const dIds = await idBlock('defects', defects.length);
  const dRows = defects.map((d, i) => {
    const old = d.rel.phase === 'done',
      st = weighted(
        old
          ? { closed: 88, rejected: 8, open: 4 }
          : {
              new: 18,
              open: 14,
              assigned: 14,
              in_progress: 18,
              resolved: 8,
              ready_for_verification: 10,
              closed: 12,
              reopened: 6,
            },
      );
    const fixed = ['ready_for_verification', 'closed'].includes(st),
      has = !['new', 'open', 'rejected'].includes(st);
    const later = new Date(Math.min(NOW, d.at + int(1, 6) * DAY)).toISOString();
    links.push({
      defect_id: dIds[i],
      run_case_id: d.rc,
      test_case_id: null,
      created_at: new Date(d.at).toISOString(),
    });
    return {
      id: dIds[i],
      project_id: project.id,
      seq: i + 1,
      title: pick([
        'App shows the old temperature for about 12 seconds after a change from the wired remote',
        'แอปแสดงสถานะออฟไลน์ทั้งที่เครื่องยังทำงานอยู่',
        'Schedule is lost after pairing again',
        'Push notification arrives twice',
        'ข้อความภาษาไทยล้นปุ่มบนหน้าจอขนาดเล็ก',
      ]),
      steps: '1. Open the app\n2. Change the value on the wired remote',
      expected: 'Same value within 3 s',
      actual: pick(REMARK),
      severity: pick(['critical', 'major', 'major', 'minor', 'trivial']),
      priority: pick(['high', 'medium', 'low']),
      status: st,
      assignee_id: has ? pick(devs) : null,
      fixing_team_id: has ? pick(teams) : null,
      reporter_id: d.who,
      release_id: d.rel.id,
      found_in_build_id: d.build.id,
      fixed_in_build_id: fixed ? d.rel.builds.at(-1).id : null,
      created_at: new Date(d.at).toISOString(),
      updated_at: later,
      resolved_at: ['resolved', 'ready_for_verification', 'closed'].includes(st) ? later : null,
      closed_at: st === 'closed' ? later : null,
    };
  });

  console.log({
    runs: runs.length,
    cases: cases.length,
    results: results.length,
    defects: dRows.length,
  });
  await db.query('begin');
  await db.query('delete from test_plans where id=$1', [tplPlan.id]); // the template runs go with it
  runs.sort((a, b) => a.id - b.id);
  await insert('test_runs', runs);
  await insert('run_cases', cases);
  results.sort((a, b) => (a.executed_at < b.executed_at ? -1 : 1));
  await insert('run_case_results', results);
  await insert('run_time_entries', time);
  await insert('defects', dRows);
  await insert('defect_links', links);
  await db.query('update projects set next_defect_seq=$1 where id=$2', [
    dRows.length + 1,
    project.id,
  ]);
  const mgr = ppl.find((p) => p.username === 'demo.manager').userId;
  for (const [id, rel] of planUpdates) {
    if (rel.phase === 'done')
      await db.query(
        `update test_plans set status='completed', completed_at=$2, completed_by_id=$3, overall_judgement='pass', created_at=$4, updated_at=$2 where id=$1`,
        [id, day(rel.to), mgr, day(rel.from - 2)],
      );
    else
      await db.query(
        `update test_plans p set status=(case when exists(select 1 from run_cases c join test_runs r on r.id=c.run_id where r.plan_id=p.id and c.status<>'untested') then 'in_progress' else 'draft' end)::plan_status, created_at=$2 where id=$1`,
        [id, day(Math.min(-2, rel.from - 2))],
      );
  }
  await db.query(
    `insert into activity_log(project_id,user_id,entity_type,entity_id,action,summary,created_at) select $1, r.created_by_id,'run',r.id,'created','Created run '||r.code,r.created_at from test_runs r join test_plans p on p.id=r.plan_id where p.project_id=$1`,
    [project.id],
  );
  await db.query('commit');
  await db.query('analyze');
  console.log('project', project.id);
  await db.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
