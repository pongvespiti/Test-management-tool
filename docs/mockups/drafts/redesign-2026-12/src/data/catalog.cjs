// Fixed lists of the made-up project: people, releases, builds, topics, defect titles.
// Every text a screen shows is { th, en }; codes stay as they are.
const T = (th, en) => ({ th, en });

const TODAY = '2026-12-28';
const PROJECT = { key: 'DEMO', name: 'Smart AC controller (demo)' };

const RELEASES = [
  { id: '1.1.8', state: 'active', target: '2027-02-05', started: '2026-12-01' },
  { id: '1.1.7', state: 'active', target: '2027-01-08', started: '2026-11-09' },
  { id: '1.1.6', state: 'completed', target: '2026-11-06', started: '2026-10-05' },
];
/** Oldest first. */
const BUILDS = [
  { id: '1.1.6.38', release: '1.1.6', date: '2026-10-05' },
  { id: '1.1.6.44', release: '1.1.6', date: '2026-10-22' },
  { id: '1.1.7.21', release: '1.1.7', date: '2026-11-09' },
  { id: '1.1.7.27', release: '1.1.7', date: '2026-11-24' },
  { id: '1.1.7.31', release: '1.1.7', date: '2026-12-08' },
  { id: '1.1.7.36', release: '1.1.7', date: '2026-12-21' },
  { id: '1.1.8.10', release: '1.1.8', date: '2026-12-01' },
  { id: '1.1.8.19', release: '1.1.8', date: '2026-12-14' },
  { id: '1.1.8.28', release: '1.1.8', date: '2026-12-22' },
];

const letters = 'ABCDEFGHIJKLMN'.split('');
/** Tester M is new and has no run at all; Tester N has only finished runs. */
const PEOPLE = [
  { id: 'lead', name: 'Demo Lead', role: 'lead' },
  { id: 'manager', name: 'Demo Manager', role: 'manager' },
  ...letters.map((l) => ({ id: `t${l}`, name: `Tester ${l}`, role: 'tester' })),
  { id: 'dA', name: 'Developer A', role: 'developer', team: 'app' },
  { id: 'dB', name: 'Developer B', role: 'developer', team: 'fw' },
  { id: 'dC', name: 'Developer C', role: 'developer', team: 'server' },
  { id: 'dD', name: 'Developer D', role: 'developer', team: 'app' },
  { id: 'viewer', name: 'Demo Viewer', role: 'viewer' },
];
const TEAMS = [
  { id: 'app', name: T('ทีมแอป', 'App team'), lead: 'dA' },
  { id: 'fw', name: T('ทีมเฟิร์มแวร์', 'Firmware team'), lead: 'dB' },
  { id: 'server', name: T('ทีมเซิร์ฟเวอร์', 'Server team'), lead: 'dC' },
];

/** topic: id, name (as in the test reports, English), team that usually fixes, minutes per case, sub topics, defect titles. */
const TOPICS = [
  {
    id: '01',
    name: 'Unit operation test',
    team: 'app',
    min: 6,
    prefix: 'UO',
    subs: [T('ควบคุมพื้นฐาน', 'Basic control'), T('อุณหภูมิและโหมด', 'Temperature and mode')],
    defects: [
      T(
        'ปิดเครื่องจากแอปแล้วพัดลมยังหมุนเกิน 5 นาที',
        'Fan keeps running over 5 minutes after switching off in the app',
      ),
      T(
        'เปลี่ยนโหมดเร็ว ๆ แล้วแอปแสดงโหมดก่อนหน้า',
        'Changing modes quickly leaves the previous mode on the screen',
      ),
      T('ความเร็วพัดลมอัตโนมัติแสดงเป็นระดับ 1', 'Auto fan speed is shown as level 1'),
      T('ตั้ง 16 °C แล้วเครื่องไม่รับคำสั่งแรก', 'The first command is ignored when 16 °C is set'),
    ],
  },
  {
    id: '02',
    name: 'Modbus system test',
    team: 'fw',
    min: 9,
    prefix: 'MB',
    subs: [
      T('ควบคุมพื้นฐาน', 'Basic control'),
      T('ต่อหลายเครื่อง', 'Several units'),
      T('เกตเวย์สองตัว', 'Two gateways'),
      T('หลังไฟดับ', 'After a power cut'),
    ],
    defects: [
      T(
        'เกตเวย์ตัวที่สองไม่ส่งสถานะหลังเปิดใหม่',
        'The second gateway sends no status after a restart',
      ),
      T(
        'อ่านรีจิสเตอร์อุณหภูมิห้องได้ค่าติดลบ',
        'The room temperature register reads a negative value',
      ),
      T(
        'ต่อ 64 เครื่องแล้วคำสั่งช้าเกิน 10 วินาที',
        'With 64 units a command takes over 10 seconds',
      ),
      T(
        'หลังไฟดับ ที่อยู่ของเครื่องกลับเป็น 1',
        'After a power cut the unit address goes back to 1',
      ),
    ],
  },
  {
    id: '03',
    name: 'Adapter operation test',
    team: 'fw',
    min: 7,
    prefix: 'AD',
    subs: [T('ควบคุมพื้นฐาน', 'Basic control'), T('หลังไฟดับ', 'After a power cut')],
    defects: [
      T('ไฟสถานะของอะแดปเตอร์ค้างสีส้ม', 'The adapter light stays orange'),
      T('อัปเดตเฟิร์มแวร์อะแดปเตอร์ค้างที่ 98%', 'The adapter update stops at 98%'),
      T(
        'อะแดปเตอร์ไม่เชื่อมต่อใหม่หลังเราเตอร์รีสตาร์ต',
        'The adapter does not reconnect after a router restart',
      ),
      T(
        'ถอดอะแดปเตอร์แล้วแอปยังแสดงว่าออนไลน์',
        'The app still shows online after the adapter is removed',
      ),
    ],
  },
  {
    id: '04',
    name: 'Pairing and onboarding',
    team: 'app',
    min: 8,
    prefix: 'PO',
    subs: [
      T('จับคู่ผ่าน Wi-Fi', 'Pairing over Wi-Fi'),
      T('จับคู่ผ่าน Bluetooth', 'Pairing over Bluetooth'),
      T('จับคู่ด้วย QR', 'Pairing with QR'),
    ],
    defects: [
      T(
        'จับคู่ผ่าน Bluetooth ล้มเหลวเมื่อปิดตำแหน่ง',
        'Bluetooth pairing fails when location is off',
      ),
      T('รหัส Wi-Fi ที่มีช่องว่างเชื่อมต่อไม่ได้', 'A Wi-Fi password with a space cannot connect'),
      T('สแกน QR แล้วแอปปิดเอง', 'The app closes after scanning a QR code'),
      T('เครื่องที่จับคู่แล้วไม่ขึ้นในหน้าหลัก', 'A paired unit is missing on the home page'),
    ],
  },
  {
    id: '05',
    name: 'Schedules and timers',
    team: 'app',
    min: 10,
    prefix: 'ST',
    subs: [T('ตารางรายสัปดาห์', 'Weekly schedule'), T('ตั้งเวลาครั้งเดียว', 'One-time timer')],
    defects: [
      T('ตารางวันอาทิตย์ทำงานวันจันทร์', 'The Sunday schedule runs on Monday'),
      T('ตั้งเวลาปิดข้ามเที่ยงคืนแล้วไม่ปิด', 'An off timer across midnight does not switch off'),
      T(
        'คัดลอกตารางไปอีกเครื่องแล้วเวลาคลาดเคลื่อน 1 ชั่วโมง',
        'A schedule copied to another unit is one hour off',
      ),
      T('ลบตารางแล้วยังทำงานอยู่', 'A deleted schedule still runs'),
    ],
  },
  {
    id: '06',
    name: 'Energy report',
    team: 'server',
    min: 5,
    prefix: 'ER',
    subs: [
      T('กราฟรายวันและรายเดือน', 'Daily and monthly charts'),
      T('ส่งออกไฟล์ CSV', 'CSV export'),
    ],
    defects: [
      T('กราฟเดือนไม่รวมวันสุดท้าย', 'The monthly chart leaves out the last day'),
      T('ไฟล์ CSV ภาษาไทยเปิดแล้วอ่านไม่ออก', 'Thai text in the CSV file is unreadable'),
      T('ค่าพลังงานเป็นศูนย์หลังเปลี่ยนเขตเวลา', 'Energy shows zero after a time zone change'),
      T('กราฟรายวันโหลดเกิน 8 วินาที', 'The daily chart takes over 8 seconds to load'),
    ],
  },
  {
    id: '07',
    name: 'Notifications',
    team: 'server',
    min: 5,
    prefix: 'NT',
    subs: [T('แจ้งเตือนรหัสผิดปกติ', 'Error code alerts'), T('แจ้งเตือนแผ่นกรอง', 'Filter alerts')],
    defects: [
      T('แจ้งเตือนรหัสผิดปกติมาซ้ำสองครั้ง', 'An error code alert arrives twice'),
      T('กดแจ้งเตือนแล้วเปิดเครื่องผิดตัว', 'Pressing an alert opens the wrong unit'),
      T('รีเซ็ตแผ่นกรองแล้วแจ้งเตือนยังอยู่', 'The filter alert stays after a reset'),
      T('ไม่มีแจ้งเตือนเมื่อแอปปิดอยู่', 'No alert arrives while the app is closed'),
    ],
  },
  {
    id: '08',
    name: 'User rights and sharing',
    team: 'server',
    min: 6,
    prefix: 'UR',
    subs: [
      T('เชิญสมาชิกในบ้าน', 'Inviting home members'),
      T('สิทธิ์ผู้ดูแลอาคาร', 'Building manager rights'),
    ],
    defects: [
      T('ผู้ใช้ที่ถูกนำออกยังสั่งเครื่องได้', 'A removed user can still control the unit'),
      T('ลิงก์เชิญใช้ได้มากกว่าหนึ่งครั้ง', 'An invitation link works more than once'),
      T('ผู้ดูแลอาคารไม่เห็นชั้นที่เพิ่มใหม่', 'A building manager does not see a new floor'),
      T('ชื่อสมาชิกยาวล้นปุ่ม', 'A long member name runs over the button'),
    ],
  },
  {
    id: '09',
    name: 'Offline behaviour',
    team: 'app',
    min: 9,
    prefix: 'OF',
    subs: [T('คลาวด์ใช้ไม่ได้', 'Cloud not available'), T('เราเตอร์ไฟดับ', 'Router without power')],
    defects: [
      T(
        'ออฟไลน์แล้วแอปยังรับคำสั่งโดยไม่บอก',
        'The app takes commands while offline and says nothing',
      ),
      T('กลับมาออนไลน์แล้วสถานะเก่ายังค้าง', 'The old state stays after coming back online'),
      T('คำสั่งที่ค้างไว้ถูกส่งซ้ำสามครั้ง', 'A waiting command is sent three times'),
      T('หน้าออฟไลน์ไม่มีปุ่มลองใหม่', 'The offline page has no Try again button'),
    ],
  },
  {
    id: '10',
    name: 'OS compatibility',
    team: 'app',
    min: 4,
    prefix: 'OS',
    subs: [T('Android 13 ถึง 16', 'Android 13 to 16'), T('iOS 17 ถึง 26', 'iOS 17 to 26')],
    defects: [
      T('ตัวหนังสือขนาดใหญ่ตัดปุ่มบันทึก', 'Large text cuts the Save button'),
      T('โหมดมืดอ่านอุณหภูมิไม่ออก', 'The temperature is unreadable in dark mode'),
      T('แท็บเล็ตแนวนอนแสดงการ์ดซ้อนกัน', 'Cards overlap on a tablet in landscape'),
      T('ปุ่มย้อนกลับของระบบปิดแอป', 'The system Back button closes the app'),
    ],
  },
  {
    id: '11',
    name: 'Cloud API',
    team: 'server',
    min: 4,
    prefix: 'API',
    subs: [T('สั่งงานเครื่อง', 'Unit commands'), T('สิทธิ์และโทเคน', 'Access and tokens')],
    defects: [
      T('ตั้งค่า 25.5 ผ่าน API ได้คำตอบ 400', 'Setting 25.5 through the API answers 400'),
      T('โทเคนหมดอายุแล้วยังใช้ได้อีก 10 นาที', 'An expired token works for 10 more minutes'),
      T('เรียกรายการเครื่องแล้วได้ลำดับไม่คงที่', 'The unit list comes back in a changing order'),
      T('คำตอบไม่มีหน่วยของอุณหภูมิ', 'The answer has no temperature unit'),
    ],
  },
  {
    id: '12',
    name: 'Smoke test',
    team: 'app',
    min: 3,
    prefix: 'SM',
    subs: [T('ก่อนปล่อยทุก Build', 'Before every build')],
    defects: [
      T('เปิดแอปครั้งแรกแล้วจอขาว 4 วินาที', 'The first start shows a white screen for 4 seconds'),
      T(
        'ข้อความเวอร์ชันในหน้าเกี่ยวกับไม่ตรงกับ Build',
        'The version on the About page does not match the build',
      ),
      T(
        'ออกจากระบบแล้วปุ่มเข้าสู่ระบบไม่ทำงาน',
        'The sign-in button does not work after signing out',
      ),
      T('ไอคอนแอปไม่ชัดบนหน้าหลัก', 'The app icon is blurred on the home screen'),
    ],
  },
];

/** Sections of a suite; every suite uses three of them, the hero run's suite has its own. */
const SECTIONS = [
  T('การใช้งานปกติ', 'Normal use'),
  T('ค่าขอบเขต', 'Limits'),
  T('ใช้งานพร้อมกัน', 'Used together'),
  T('หลังรีสตาร์ต', 'After a restart'),
  T('ข้อความและภาษา', 'Texts and languages'),
  T('สัญญาณอ่อน', 'Weak signal'),
];

const SCENARIOS = [
  T('ACU25X กับ Phone A', 'ACU25X with Phone A'),
  T('ACU35X กับ Phone B', 'ACU35X with Phone B'),
  T('ACU50X กับ Tablet A', 'ACU50X with Tablet A'),
  T(
    'ACU35X สลับ Wi-Fi 2.4 และ 5 GHz กับ Phone C',
    'ACU35X switching Wi-Fi 2.4 and 5 GHz with Phone C',
  ),
  T('ACU70X ต่อคอยล์เย็น 64 เครื่อง กับ Phone A', 'ACU70X with 64 indoor units and Phone A'),
  T('ทดสอบซ้ำหลังแก้ไข', 'Retest after a fix'),
  T(
    'ACU50X กะกลางคืน สัญญาณอ่อน เปิด VPN และโหมดประหยัดแบตเตอรี่ ขณะละลายน้ำแข็ง',
    'ACU50X on the night shift with a weak signal, VPN and battery saver on, while defrosting',
  ),
  T('ACU25X แอปภาษาไทย กับ Phone D', 'ACU25X with the app in Thai on Phone D'),
];

const ROOT_CAUSES = [
  T('โค้ด: ตรรกะ', 'Code: logic'),
  T('สเปก / ข้อกำหนด', 'Spec / requirement'),
  T('การออกแบบ UI', 'UI design'),
  T('ข้อมูล / การตั้งค่า', 'Data / configuration'),
  T('ฮาร์ดแวร์ / เฟิร์มแวร์', 'Hardware / firmware'),
  T('สภาพแวดล้อมการทดสอบ', 'Test environment'),
  T('บุคคลที่สาม', 'Third party'),
  T('อื่น ๆ', 'Other'),
];

module.exports = {
  T,
  TODAY,
  PROJECT,
  RELEASES,
  BUILDS,
  PEOPLE,
  TEAMS,
  TOPICS,
  SECTIONS,
  SCENARIOS,
  ROOT_CAUSES,
};
