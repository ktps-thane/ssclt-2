'use strict';
/* =====================================================================
   SSC HR & KPI — core: นโยบาย (ตามคู่มือค่าตอบแทนฯ ฉบับร่าง), ข้อมูล, การคำนวณ
   ===================================================================== */

const STORE_KEY = 'ssc_hr_kpi_v1';
const DATA_VERSION = 1;

/* ---------- นโยบายจากเอกสาร ---------- */
const ROLES = {
  employee: 'พนักงาน',
  head: 'หัวหน้างาน',
  manager: 'ผู้จัดการ',
  hr: 'ฝ่ายบุคคล (HR)',
  exec: 'ผู้บริหาร'
};

const DEPTS = [
  { id: 'cashier',     name: 'แคชเชียร์',        icon: '💰' },
  { id: 'checker',     name: 'เช็คเกอร์',         icon: '📦' },
  { id: 'dispatch',    name: 'จัดรถ',             icon: '🗺️' },
  { id: 'accounting',  name: 'บัญชี',             icon: '📒' },
  { id: 'purchasing',  name: 'จัดซื้อ',            icon: '🛒' },
  { id: 'maintenance', name: 'ซ่อมบำรุง',          icon: '🔧' },
  { id: 'driver',      name: 'พนักงานขับรถ',      icon: '🚚' },
  { id: 'loader',      name: 'พนักงานยกสินค้า',   icon: '🏋️' },
  { id: 'cs',          name: 'บริการลูกค้า',       icon: '☎️' },
  { id: 'admin',       name: 'ธุรการ / บุคคล',     icon: '🗂️' },
  { id: 'management',  name: 'ผู้บริหาร / ผู้จัดการ', icon: '🏢' }
];

// ช่วงเงินเดือนตามระดับ (หมวด 4)
const GRADES = {
  G1: { name: 'ปฏิบัติตามขั้นตอน',              min: 12000, max: 13000 },
  G2: { name: 'รับผิดชอบงานเอง',                min: 13000, max: 15000 },
  G3: { name: 'ชำนาญงาน / สอนงาน',              min: 15000, max: 18000 },
  G4: { name: 'หัวหน้างาน คุมทีม',               min: 18000, max: 23000 },
  G5: { name: 'ผู้ช่วยผู้จัดการ',                 min: 23000, max: 30000 },
  G6: { name: 'ผู้จัดการ รับผิดชอบผลหน่วยงาน',   min: 30000, max: 50000 }
};

// มาตรฐานเงินเดือนแรกเข้า (หมวด 2 + บันทึกลายมือ)
const STARTING_PAY = [
  { edu: 'ม.3 / ม.6 / ปวช.',          before: 'รายวัน 400 บาท/วัน',       payType: 'daily',   rate: 400, after: 12000, afterNote: 'รายเดือน' },
  { edu: 'ปวส.',                       before: 'รายวัน (ฐาน 13,000)',      payType: 'daily',   rate: 435, after: 13000, afterNote: 'รายเดือน' },
  { edu: 'ปริญญาตรี',                  before: 'รายเดือน 14,000',          payType: 'monthly', rate: 14000, after: 15000, afterNote: 'รายเดือน' },
  { edu: 'แคชเชียร์ ม.3–ปวช.',        before: 'รายวัน (ฐาน 12,000)',      payType: 'daily',   rate: 400, after: 12000, afterNote: 'รายเดือน' },
  { edu: 'แคชเชียร์ ปวส. / ป.ตรี',    before: 'รายวัน (ฐาน 13,000)',      payType: 'daily',   rate: 435, after: 13000, afterNote: 'รายเดือน' },
  { edu: 'เช็คเกอร์',                  before: 'รายวัน (ฐาน 12,000)',      payType: 'daily',   rate: 400, after: 13000, afterNote: 'รายเดือน' },
  { edu: 'บริหารงานได้ทันที (หัวหน้างาน)', before: 'รายเดือน 15,000',   payType: 'monthly', rate: 15000, after: 15000, afterNote: '+ ค่าประสบการณ์ที่ใช้ได้จริง ไม่เกิน 1,000 (2 ปี × 500)' }
];

// แบบประเมิน (หมวด 6)
const EVAL_SECTIONS = [
  { id: 'kpi',        name: 'KPI' },
  { id: 'knowledge',  name: 'ความรู้และความสามารถ' },
  { id: 'discipline', name: 'วินัยและความรับผิดชอบ (รวมขาด/ลา/มาสาย)' },
  { id: 'team',       name: 'ทีม / บริหารบุคลากร' },
  { id: 'develop',    name: 'พัฒนาตนเองและงาน' }
];
const EVAL_WEIGHTS = {
  general: [50, 20, 15, 10, 5],   // พนักงานทั่วไป
  lead:    [60, 15, 10, 10, 5]    // หัวหน้างาน/บริหาร G4 ขึ้นไป
};
const GRADE_BANDS = [
  { g: 'A', min: 90, raise: [5, 7], note: '' },
  { g: 'B', min: 80, raise: [3, 5], note: '' },
  { g: 'C', min: 70, raise: [1, 3], note: '' },
  { g: 'D', min: 60, raise: [0, 0], note: 'แผนพัฒนา' },
  { g: 'E', min: 0,  raise: [0, 0], note: 'ประเมินซ้ำ' }
];
const BEHAVIOR_SCALE = [
  { v: 100, t: 'เกินมาตรฐานสม่ำเสมอ' },
  { v: 80,  t: 'ทำได้ดีด้วยตนเอง' },
  { v: 70,  t: 'ผ่านมาตรฐาน' },
  { v: 60,  t: 'ต้องติดตาม' },
  { v: 50,  t: 'ต่ำกว่ามาตรฐาน (0–59)' }
];

// เกณฑ์ทดสอบความสามารถระดับหัวหน้างาน (หมวด 7 / 11)
const SKILL_TEST = [
  { id: 'know',     name: 'ความรู้เฉพาะสายงาน',      max: 20 },
  { id: 'practice', name: 'ปฏิบัติงานจริง (แอคชั่น)', max: 30 },
  { id: 'plan',     name: 'วางแผนและควบคุมต้นทุน',    max: 15 },
  { id: 'people',   name: 'บริหารบุคลากร',             max: 15 },
  { id: 'solve',    name: 'แก้ปัญหาและตัดสินใจ',       max: 15 },
  { id: 'report',   name: 'จัดทำรายงาน',               max: 5 }
];
const SKILL_SCENARIOS = {
  dispatch:    'จัดเที่ยวรถจากรายการสินค้า คำนวณต้นทุน ตรวจข้อจำกัดน้ำหนักและกระจายงาน',
  accounting:  'กระทบยอด ตรวจเอกสารผิดปกติ สรุปต้นทุนและรายการค้าง',
  purchasing:  'เปรียบเทียบใบเสนอราคา ตรวจคุณภาพและเงื่อนไข จัดทำข้อเสนออนุมัติ',
  maintenance: 'วิเคราะห์อาการเสีย วางแผน PM ประเมินค่าซ่อมและความปลอดภัย',
  checker:     'จัดพื้นที่และกำลังคน วางแผนโหลด ตรวจนับและป้องกันเสียหาย (คลัง)',
  loader:      'จัดพื้นที่และกำลังคน วางแผนโหลด ตรวจนับและป้องกันเสียหาย (คลัง)'
};

const ATT_STATUS = {
  present:  { label: 'มาทำงาน',   short: '✓', cls: 'st-present',  paid: true },
  late:     { label: 'มาสาย',     short: 'ส', cls: 'st-late',     paid: true },
  absent:   { label: 'ขาดงาน',    short: 'ข', cls: 'st-absent',   paid: false },
  sick:     { label: 'ลาป่วย',    short: 'ป', cls: 'st-leave',    paid: true, leave: true },
  personal: { label: 'ลากิจ',     short: 'ก', cls: 'st-leave',    paid: true, leave: true },
  vacation: { label: 'ลาพักร้อน', short: 'พ', cls: 'st-leave',    paid: true, leave: true },
  holiday:  { label: 'วันหยุด',    short: 'ห', cls: 'st-off',      paid: true, off: true }
};

/* ---------- KPI รายตำแหน่ง (หมวด 9 + บันทึกลายมือ) ----------
   type: rate  = จำนวนที่ดำเนินการ (a) / จำนวนที่ผิดพลาด (b)  → อัตรา = (a-b)/a×100
         cost  = งบ (a) / ต้นทุนจริง (b)                        → คะแนน = min(100, งบ/ต้นทุน×100)
         value = เป้า (a) / ผลจริง (b)                           → คะแนน = min(100, ผลจริง/เป้า×100)  */
const KPI_TEMPLATES = {
  cashier: [
    { id: 'k1', name: 'ยอดรับชำระถูกต้อง', target: 100, weight: 35, type: 'rate', evidence: 'ใบรับเงิน/ยอดปิด', unit: 'รายการรับชำระ' },
    { id: 'k2', name: 'เอกสารถูกต้อง', target: 99.5, weight: 25, type: 'rate', evidence: 'สุ่มตรวจเอกสาร', unit: 'เอกสาร' },
    { id: 'k3', name: 'ปิดยอดตรงเวลา', target: 100, weight: 20, type: 'rate', evidence: 'เวลาปิดยอด', unit: 'รอบปิดยอด' },
    { id: 'k4', name: 'บริการผ่านเกณฑ์ (รับโทรศัพท์)', target: 90, weight: 10, type: 'rate', evidence: 'แบบตรวจบริการ', unit: 'สาย/ครั้งบริการ' },
    { id: 'k5', name: 'แก้รายการผิดปกติทันเวลา (ภายในวัน)', target: 100, weight: 10, type: 'rate', evidence: 'ทะเบียนปัญหา', unit: 'รายการผิดปกติ' }
  ],
  checker: [
    { id: 'k1', name: 'ตรวจนับถูกต้อง', target: 99.5, weight: 30, type: 'rate', evidence: 'ใบตรวจนับ', unit: 'รายการตรวจนับ' },
    { id: 'k2', name: 'คัดแยกถูกต้อง', target: 99.5, weight: 25, type: 'rate', evidence: 'ใบคัดแยก', unit: 'รายการคัดแยก' },
    { id: 'k3', name: 'โหลดตามแผน', target: 98, weight: 20, type: 'rate', evidence: 'แผนโหลด', unit: 'เที่ยวโหลด' },
    { id: 'k4', name: 'เอกสารถูกต้อง', target: 99, weight: 15, type: 'rate', evidence: 'ใบขนส่ง', unit: 'ใบขนส่ง' },
    { id: 'k5', name: 'ผ่านข้อกำหนดความปลอดภัย', target: 100, weight: 10, type: 'rate', evidence: 'แบบตรวจ', unit: 'ครั้งตรวจ' }
  ],
  dispatch: [
    { id: 'k1', name: 'ปล่อยรถตามแผน (รวมรถพ่วง)', target: 95, weight: 25, type: 'rate', evidence: 'แผน/เวลารถออก', unit: 'คันที่ปล่อย' },
    { id: 'k2', name: 'เที่ยวใช้พื้นที่ตามเกณฑ์ที่อนุมัติ', target: 85, weight: 25, type: 'rate', evidence: 'ข้อมูลโหลด', unit: 'เที่ยว' },
    { id: 'k3', name: 'ต้นทุนเที่ยวเทียบงบ', target: 100, weight: 20, type: 'cost', evidence: 'บัญชีเที่ยว', unit: 'บาท' },
    { id: 'k4', name: 'จัดรถถูกต้อง', target: 99, weight: 15, type: 'rate', evidence: 'ใบจัดรถ', unit: 'ใบจัดรถ' },
    { id: 'k5', name: 'เที่ยวจัดสรรตามกติกา', target: 100, weight: 15, type: 'rate', evidence: 'ทะเบียนจัดงาน', unit: 'เที่ยว' }
  ],
  accounting: [
    { id: 'k1', name: 'บันทึกถูกต้อง', target: 99.5, weight: 30, type: 'rate', evidence: 'สมุดบัญชี', unit: 'รายการบันทึก' },
    { id: 'k2', name: 'รายงานตรงเวลา', target: 100, weight: 25, type: 'rate', evidence: 'ทะเบียนรายงาน', unit: 'รายงาน' },
    { id: 'k3', name: 'กระทบยอดทันเวลา', target: 100, weight: 20, type: 'rate', evidence: 'ใบกระทบยอด', unit: 'บัญชีที่กระทบยอด' },
    { id: 'k4', name: 'เอกสารถูกต้อง', target: 99, weight: 15, type: 'rate', evidence: 'ใบตรวจ', unit: 'เอกสาร' },
    { id: 'k5', name: 'ติดตามรายการค้างทันเวลา', target: 95, weight: 10, type: 'rate', evidence: 'ทะเบียนค้าง', unit: 'รายการค้าง' }
  ],
  purchasing: [
    { id: 'k1', name: 'จัดซื้อทันกำหนด', target: 95, weight: 30, type: 'rate', evidence: 'ใบสั่งซื้อ', unit: 'ใบสั่งซื้อ' },
    { id: 'k2', name: 'เอกสารและอนุมัติครบ (ความถูกต้อง)', target: 100, weight: 30, type: 'rate', evidence: 'แฟ้มจัดซื้อ', unit: 'แฟ้ม' },
    { id: 'k3', name: 'ต้นทุนเทียบงบ', target: 100, weight: 20, type: 'cost', evidence: 'งบ/ใบสั่งซื้อ', unit: 'บาท' },
    { id: 'k4', name: 'รับของตรงสเปก', target: 98, weight: 20, type: 'rate', evidence: 'ใบตรวจรับ', unit: 'รายการรับของ' }
  ],
  maintenance: [
    { id: 'k1', name: 'PM ตรงกำหนด', target: 95, weight: 30, type: 'rate', evidence: 'แผน PM', unit: 'งาน PM' },
    { id: 'k2', name: 'ซ่อมเสร็จตามแผน', target: 90, weight: 25, type: 'rate', evidence: 'ใบงาน', unit: 'ใบงานซ่อม' },
    { id: 'k3', name: 'ต้นทุนเทียบงบ', target: 100, weight: 20, type: 'cost', evidence: 'บัญชีซ่อม', unit: 'บาท' },
    { id: 'k4', name: 'ตรวจความปลอดภัยครบ', target: 100, weight: 25, type: 'rate', evidence: 'ใบตรวจรถ', unit: 'คันที่ตรวจ' }
  ],
  driver: [
    { id: 'k1', name: 'ส่งตรงเวลาตามแผน', target: 95, weight: 30, type: 'rate', evidence: 'GPS/ใบส่ง', unit: 'จุดส่ง' },
    { id: 'k2', name: 'เอกสารส่งครบ', target: 99, weight: 20, type: 'rate', evidence: 'ใบส่ง', unit: 'ใบส่ง' },
    { id: 'k3', name: 'ตรวจรถก่อนวิ่งครบ', target: 100, weight: 25, type: 'rate', evidence: 'Checklist', unit: 'ครั้งออกรถ' },
    { id: 'k4', name: 'ปฏิบัติตามกฎความปลอดภัย', target: 100, weight: 25, type: 'rate', evidence: 'GPS/บันทึกตรวจ', unit: 'เที่ยว' }
  ],
  loader: [
    { id: 'k1', name: 'งานตามแผนเสร็จทัน', target: 95, weight: 30, type: 'rate', evidence: 'ใบงาน', unit: 'งาน' },
    { id: 'k2', name: 'ยก/วางถูกต้อง', target: 99, weight: 30, type: 'rate', evidence: 'ใบตรวจ', unit: 'รายการ' },
    { id: 'k3', name: 'สินค้าไม่เสียหายจากการยก', target: 99.5, weight: 20, type: 'rate', evidence: 'ทะเบียนเสียหาย', unit: 'ชิ้น/รายการ' },
    { id: 'k4', name: 'ผ่านมาตรฐานความปลอดภัย', target: 100, weight: 20, type: 'rate', evidence: 'แบบตรวจ', unit: 'ครั้งตรวจ' }
  ],
  cs: [
    { id: 'k1', name: 'ตอบภายใน SLA (15 นาที)', target: 95, weight: 30, type: 'rate', evidence: 'ระบบแชท', unit: 'ข้อความ/เรื่อง' },
    { id: 'k2', name: 'ข้อมูลถูกต้อง', target: 99, weight: 30, type: 'rate', evidence: 'สุ่มตรวจ', unit: 'เรื่อง' },
    { id: 'k3', name: 'ปิดเรื่องตามกำหนด (ไม่ข้ามวัน)', target: 95, weight: 25, type: 'rate', evidence: 'ทะเบียนเรื่อง', unit: 'เรื่อง' },
    { id: 'k4', name: 'บริการผ่านเกณฑ์ (ไม่มีร้องเรียน)', target: 90, weight: 15, type: 'rate', evidence: 'แบบตรวจ', unit: 'เรื่อง' }
  ],
  admin: [
    { id: 'k1', name: 'งานเสร็จตามกำหนด', target: 95, weight: 40, type: 'rate', evidence: 'ทะเบียนงาน', unit: 'งาน' },
    { id: 'k2', name: 'เอกสารถูกต้อง', target: 99, weight: 40, type: 'rate', evidence: 'สุ่มตรวจ', unit: 'เอกสาร' },
    { id: 'k3', name: 'จัดเก็บค้นคืนได้', target: 98, weight: 20, type: 'rate', evidence: 'แบบตรวจ', unit: 'แฟ้ม/รายการ' }
  ],
  head: [
    { id: 'k1', name: 'งานทีมผ่านแผน', target: 95, weight: 25, type: 'rate', evidence: 'รายงานทีม', unit: 'งานของทีม' },
    { id: 'k2', name: 'งานถูกต้อง', target: 99, weight: 25, type: 'rate', evidence: 'ทะเบียนผิดพลาด', unit: 'งาน' },
    { id: 'k3', name: 'ต้นทุนเทียบงบ (จัดซื้อ)', target: 100, weight: 20, type: 'cost', evidence: 'งบหน่วยงาน', unit: 'บาท' },
    { id: 'k4', name: 'จัดกำลังคนตามแผน', target: 95, weight: 15, type: 'rate', evidence: 'ตารางงาน', unit: 'กะ/ตำแหน่ง' },
    { id: 'k5', name: 'โครงการปรับปรุงเสร็จตามแผน', target: 100, weight: 15, type: 'rate', evidence: 'ทะเบียนโครงการ', unit: 'ขั้นงาน' }
  ],
  manager: [
    { id: 'k1', name: 'รายได้เทียบเป้า', target: 100, weight: 25, type: 'value', evidence: 'รายงานรายได้', unit: 'บาท' },
    { id: 'k2', name: 'กำไรเทียบเป้าบวก', target: 100, weight: 25, type: 'value', evidence: 'งบกำไรขาดทุน', unit: 'บาท' },
    { id: 'k3', name: 'ต้นทุนเทียบงบ', target: 100, weight: 20, type: 'cost', evidence: 'งบหน่วยงาน', unit: 'บาท' },
    { id: 'k4', name: 'บริการผ่านมาตรฐาน', target: 95, weight: 15, type: 'rate', evidence: 'รายงานคุณภาพ', unit: 'งาน' },
    { id: 'k5', name: 'แผนพัฒนาคน/ระบบสำเร็จ', target: 100, weight: 15, type: 'rate', evidence: 'แผนงาน', unit: 'ขั้นงาน' }
  ]
};
const KPI_SET_NAMES = {
  cashier: 'แคชเชียร์', checker: 'เช็คเกอร์', dispatch: 'จัดรถ', accounting: 'บัญชี', purchasing: 'จัดซื้อ',
  maintenance: 'ซ่อมบำรุง', driver: 'พนักงานขับรถ', loader: 'พนักงานยกสินค้า', cs: 'บริการลูกค้า',
  admin: 'ธุรการ', head: 'หัวหน้างาน', manager: 'ผู้จัดการ'
};

const DEFAULT_SETTINGS = {
  company: 'บริษัท ภูเก็ตศรีสุชาติขนส่ง จำกัด',
  workDays: [1, 2, 3, 4, 5, 6],      // จ.–ส.
  holidays: [],
  workStart: '08:00',
  backfillDays: 1,                     // กรอกย้อนหลังได้เองกี่วันทำงาน (เกินนี้ต้องให้หัวหน้ากรอกแทน)
  lateDeduct: 2,                       // หักคะแนนวินัย ต่อการมาสาย 1 ครั้ง
  absentDeduct: 10,                    // ต่อการขาดงาน 1 วัน
  missDeduct: 2,                       // ต่อการไม่กรอกงาน 1 วัน
  ssoRate: 5, ssoMin: 1650, ssoMax: 17500,
  expPerYear: 500, expMaxYears: 2,
  abilityAllowance: 2000,
  deductLateWage: false,
  promoMonths: 36,                     // อายุงานในตำแหน่งเดิม 3 ปี
  promoMinScore: 85,
  skillPass: 80,
  probationDays: 90,
  probationPassGeneral: 70,
  probationPassLead: 80,
  systemStart: ''                      // วันที่เริ่มใช้ระบบ (ก่อนวันนี้ไม่นับว่า "ไม่กรอก")
};

/* ---------- วันที่ ---------- */
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const todayStr = () => ymd(new Date());
const nowLocal = () => { const d = new Date(); return `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const ymOf = s => s.slice(0, 7);
const TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const TH_MONTH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const TH_DOW = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
function thDate(s) { if (!s) return '-'; const d = parseD(s); return `${d.getDate()} ${TH_MON[d.getMonth()]} ${d.getFullYear() + 543}`; }
function thMonth(ym) { const [y, m] = ym.split('-').map(Number); return `${TH_MONTH[m - 1]} ${y + 543}`; }
function monthDates(ym) {
  const [y, m] = ym.split('-').map(Number); const n = new Date(y, m, 0).getDate(); const out = [];
  for (let i = 1; i <= n; i++) out.push(`${ym}-${pad(i)}`);
  return out;
}
function monthEnd(ym) { const ds = monthDates(ym); return ds[ds.length - 1]; }
function addMonths(ym, n) { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
function datesBetween(a, b) { const out = []; let x = a; while (x <= b) { out.push(x); x = addDays(x, 1); } return out; }
function monthsDiff(a, b) { // จำนวนเดือนเต็มจาก a ถึง b
  const A = parseD(a), B = parseD(b);
  let m = (B.getFullYear() - A.getFullYear()) * 12 + (B.getMonth() - A.getMonth());
  if (B.getDate() < A.getDate()) m--;
  return Math.max(0, m);
}
function tenureText(a, b) {
  if (!a) return '-';
  const m = monthsDiff(a, b || todayStr());
  const y = Math.floor(m / 12), mm = m % 12;
  if (y === 0 && mm === 0) { const d = Math.max(0, Math.round((parseD(b || todayStr()) - parseD(a)) / 864e5)); return `${d} วัน`; }
  return (y ? `${y} ปี ` : '') + (mm ? `${mm} เดือน` : '').trim();
}

/* ---------- เก็บข้อมูล ---------- */
let DB = null;
let MEMORY_ONLY = false;
function saveDB() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(DB)); } catch (e) { MEMORY_ONLY = true; }
}
function loadDB() {
  let raw = null;
  try { raw = localStorage.getItem(STORE_KEY); } catch (e) { MEMORY_ONLY = true; }
  if (raw) { try { DB = JSON.parse(raw); } catch (e) { DB = null; } }
  if (!DB || DB.version !== DATA_VERSION) { DB = seedDB(); saveDB(); }
  DB.settings = Object.assign({}, DEFAULT_SETTINGS, DB.settings || {});
}
function audit(action, detail) {
  DB.audit.unshift({ at: nowLocal(), by: (typeof ME !== 'undefined' && ME) ? ME.id : '-', action, detail });
  if (DB.audit.length > 2000) DB.audit.length = 2000;
}
const uid = p => (p || 'id') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- ข้อมูลตัวอย่าง ---------- */
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function seedDB() {
  const t = todayStr();
  const yearsAgo = (y, m = 0) => { const d = parseD(t); d.setFullYear(d.getFullYear() - y); d.setMonth(d.getMonth() - m); return ymd(d); };
  const daysAgo = n => addDays(t, -n);
  const E = (o) => Object.assign({
    pin: '1234', role: 'employee', status: 'active', payType: 'monthly', dailyRate: 0, salary: 0,
    expYears: 0, expAllowance: false, abilityAllowance: false, tripRate: 0, studentLoan: 0, groupInsurance: 150,
    sso: true, probationPassed: true, kpiSet: '', phone: '', email: '', address: '', bank: '', bankAcc: '',
    emergency: '', licenseNo: '', licenseExp: '', birth: '', note: '', history: []
  }, o);
  const emps = [
    E({ id: 'EX01', name: 'คุณสุชาติ ศรีภูเก็ต', nick: 'ผู้บริหาร', dept: 'management', position: 'ผู้บริหาร', grade: 'G6', role: 'exec', pin: '9999', salary: 50000, startDate: yearsAgo(15), positionStart: yearsAgo(15), edu: 'ปริญญาตรี', kpiSet: 'none', groupInsurance: 0 }),
    E({ id: 'MG01', name: 'นายวิชัย มั่นคง', nick: 'ชัย', dept: 'management', position: 'ผู้จัดการทั่วไป', grade: 'G6', role: 'manager', pin: '8888', salary: 38000, startDate: yearsAgo(9), positionStart: yearsAgo(4), edu: 'ปริญญาตรี', kpiSet: 'manager' }),
    E({ id: 'HR01', name: 'นางสาวสมศรี ใจดี', nick: 'ศรี', dept: 'admin', position: 'เจ้าหน้าที่บุคคล', grade: 'G3', role: 'hr', pin: '1111', salary: 16500, startDate: yearsAgo(5, 2), positionStart: yearsAgo(2), edu: 'ปริญญาตรี', expYears: 2, expAllowance: true, kpiSet: 'admin' }),
    E({ id: 'CA01', name: 'นางสาวกนกวรรณ ทองดี', nick: 'กนก', dept: 'cashier', position: 'หัวหน้าแคชเชียร์', grade: 'G4', role: 'head', salary: 18500, startDate: yearsAgo(6), positionStart: yearsAgo(2, 3), edu: 'ปริญญาตรี', abilityAllowance: true, kpiSet: 'head', studentLoan: 1200 }),
    E({ id: 'CA02', name: 'นางสาวปิยะดา สุขใจ', nick: 'ปิ่น', dept: 'cashier', position: 'แคชเชียร์', grade: 'G1', salary: 12000, startDate: yearsAgo(1, 4), positionStart: yearsAgo(1, 4), edu: 'ปวช.', studentLoan: 850 }),
    E({ id: 'CA03', name: 'นายธนพล แก้วมณี', nick: 'ต้น', dept: 'cashier', position: 'แคชเชียร์', grade: 'G2', salary: 13500, startDate: yearsAgo(3, 6), positionStart: yearsAgo(3, 6), edu: 'ปวส.', expYears: 1, expAllowance: true }),
    E({ id: 'CH01', name: 'นายสมชาย ใจกล้า', nick: 'ชาย', dept: 'checker', position: 'เช็คเกอร์', grade: 'G2', salary: 13800, startDate: yearsAgo(4), positionStart: yearsAgo(4), edu: 'ม.6' }),
    E({ id: 'CH02', name: 'นายอนุชา ภูผา', nick: 'นุ', dept: 'checker', position: 'เช็คเกอร์', grade: 'G1', salary: 13000, startDate: yearsAgo(0, 8), positionStart: yearsAgo(0, 8), edu: 'ม.3' }),
    E({ id: 'DP01', name: 'นางสาวจิราพร ศรีสุข', nick: 'จิ', dept: 'dispatch', position: 'เจ้าหน้าที่จัดรถ', grade: 'G3', salary: 16000, startDate: yearsAgo(4, 1), positionStart: yearsAgo(3, 1), edu: 'ปริญญาตรี', expYears: 2, expAllowance: true }),
    E({ id: 'AC01', name: 'นางสาวมาลัย บุญมา', nick: 'มาลัย', dept: 'accounting', position: 'เจ้าหน้าที่บัญชี', grade: 'G2', salary: 15000, startDate: yearsAgo(2, 2), positionStart: yearsAgo(2, 2), edu: 'ปริญญาตรี' }),
    E({ id: 'PU01', name: 'นายประเสริฐ ดีมาก', nick: 'เสริฐ', dept: 'purchasing', position: 'เจ้าหน้าที่จัดซื้อ', grade: 'G2', salary: 14500, startDate: yearsAgo(2, 9), positionStart: yearsAgo(2, 9), edu: 'ปวส.' }),
    E({ id: 'MT01', name: 'นายเกรียงไกร ช่างดี', nick: 'ไกร', dept: 'maintenance', position: 'ช่างซ่อมบำรุง', grade: 'G3', salary: 17000, startDate: yearsAgo(7), positionStart: yearsAgo(3, 4), edu: 'ปวส.', expYears: 2, expAllowance: true }),
    E({ id: 'DR01', name: 'นายบุญเลิศ ขับดี', nick: 'เลิศ', dept: 'driver', position: 'หัวหน้าพนักงานขับรถ', grade: 'G4', role: 'head', salary: 18000, startDate: yearsAgo(8), positionStart: yearsAgo(1, 6), edu: 'ม.6', abilityAllowance: true, tripRate: 150, kpiSet: 'head', licenseNo: 'ท.2 12345678', licenseExp: addDays(t, 21) }),
    E({ id: 'DR02', name: 'นายสุรชัย ทางไกล', nick: 'ชัย', dept: 'driver', position: 'พนักงานขับรถ', grade: 'G2', salary: 14000, startDate: yearsAgo(3, 2), positionStart: yearsAgo(3, 2), edu: 'ม.3', tripRate: 150, licenseNo: 'ท.2 87654321', licenseExp: addDays(t, 400) }),
    E({ id: 'LD01', name: 'นายวีระ แข็งแรง', nick: 'วี', dept: 'loader', position: 'พนักงานยกสินค้า', grade: 'G1', payType: 'daily', dailyRate: 400, salary: 12000, probationPassed: false, startDate: daysAgo(55), positionStart: daysAgo(55), edu: 'ม.3', groupInsurance: 0 }),
    E({ id: 'CS01', name: 'นางสาวอรอุมา ยิ้มแย้ม', nick: 'อร', dept: 'cs', position: 'เจ้าหน้าที่บริการลูกค้า', grade: 'G1', payType: 'daily', dailyRate: 435, salary: 13000, probationPassed: false, startDate: daysAgo(28), positionStart: daysAgo(28), edu: 'ปวส.', groupInsurance: 0 }),
    E({ id: 'AD01', name: 'นางสาวสุดารัตน์ เรียบร้อย', nick: 'ดา', dept: 'admin', position: 'ธุรการ', grade: 'G1', salary: 12500, startDate: yearsAgo(1, 1), positionStart: yearsAgo(1, 1), edu: 'ปวส.' })
  ];
  emps.forEach(e => e.history.push({ date: e.startDate, event: `เริ่มงาน ตำแหน่ง${e.position} (${e.grade})` }));
  emps.find(e => e.id === 'CA01').history.push({ date: yearsAgo(2, 3), event: 'เลื่อนตำแหน่งเป็นหัวหน้าแคชเชียร์ G3 → G4' });

  const db = {
    version: DATA_VERSION,
    settings: Object.assign({}, DEFAULT_SETTINGS, { systemStart: daysAgo(60) }),
    kpiSets: JSON.parse(JSON.stringify(KPI_TEMPLATES)),
    employees: emps,
    daily: {}, attendance: {}, tasks: [], evaluations: [], promotions: [],
    payroll: {}, payrollLock: {}, notices: [], audit: []
  };
  DB = db;

  // ประวัติการกรอกงาน + เวลาทำงาน 60 วันย้อนหลัง
  const R = rng(20261203);
  const from = daysAgo(60);
  const yesterday = prevWorkdayOf(t);
  emps.forEach(e => {
    const set = kpiSetOf(e);
    datesBetween(from < e.startDate ? e.startDate : from, addDays(t, -1)).forEach(d => {
      if (!isWorkdayOf(d)) return;
      const r = R();
      let st = 'present', lateMin = 0;
      if (r < 0.06) { st = 'late'; lateMin = 5 + Math.floor(R() * 35); }
      else if (r < 0.08) st = 'absent';
      else if (r < 0.10) st = 'sick';
      else if (r < 0.11) st = 'personal';
      else if (r < 0.12) st = 'vacation';
      if (d >= prevWorkdayOf(yesterday) && ['CA02', 'LD01', 'CH02'].includes(e.id)) { st = 'present'; lateMin = 0; }
      if (e.id === 'LD01' && d >= addDays(t, -10) && d < addDays(t, -7)) { st = 'late'; lateMin = 25; }
      db.attendance[e.id + '|' + d] = { status: st, lateMin, timeIn: st === 'late' ? addMin('08:00', lateMin) : (st === 'present' ? '07:5' + Math.floor(R() * 9) : ''), by: 'HR01' };
      if (!set.length || ATT_STATUS[st].leave || st === 'absent') return;
      let skip = R() < 0.07;
      if (d === yesterday && (e.id === 'CA02' || e.id === 'LD01' || e.id === 'CH02')) skip = true;
      if (e.id === 'LD01' && d === prevWorkdayOf(yesterday)) skip = true;
      if (d === yesterday && e.id !== 'CA02' && e.id !== 'LD01' && e.id !== 'CH02') skip = false;
      if (skip) return;
      const items = {};
      set.forEach(k => {
        if (k.type === 'rate') {
          const tot = 5 + Math.floor(R() * 40);
          const errRate = Math.max(0, (100 - k.target) / 100 + (R() - 0.55) * 0.05);
          const err = Math.min(tot, Math.round(tot * errRate * (R() < 0.6 ? 0 : 1.6)));
          items[k.id] = { a: tot, b: err };
        } else if (k.type === 'cost') {
          const bud = 1000 + Math.round(R() * 7) * 500;
          items[k.id] = { a: bud, b: Math.round(bud * (0.82 + R() * 0.26)) };
        } else {
          const tg = 60000 + Math.round(R() * 4) * 5000;
          items[k.id] = { a: tg, b: Math.round(tg * (0.85 + R() * 0.25)) };
        }
      });
      db.daily[e.id + '|' + d] = { items, note: '', at: d + 'T17:30:00', by: e.id, late: false };
    });
  });

  // งานที่หัวหน้ามอบหมาย
  db.tasks.push({ id: 'T1', empId: 'CA02', by: 'CA01', date: addDays(t, -2), due: addDays(t, 2), title: 'ตรวจสอบใบเสร็จค้างจ่ายเดือนนี้ทั้งหมด', status: 'pending', note: '' });
  db.tasks.push({ id: 'T2', empId: 'CA03', by: 'CA01', date: addDays(t, -6), due: addDays(t, -3), title: 'สรุปยอดเงินสดย่อยประจำสัปดาห์', status: 'done', note: 'ส่งแล้ว' });
  db.tasks.push({ id: 'T3', empId: 'DR02', by: 'DR01', date: addDays(t, -1), due: addDays(t, 1), title: 'ส่งเอกสาร พ.ร.บ. รถหมายเลข 70-1234', status: 'pending', note: '' });

  // ผลประเมินรอบ H1 ปีนี้ (อนุมัติแล้ว) เพื่อใช้คำนวณค่าเฉลี่ยสองรอบ
  const year = t.slice(0, 4);
  emps.forEach((e, i) => {
    if (e.role === 'exec' || e.startDate > `${year}-06-30`) return;
    const lead = isLead(e);
    const base = e.id === 'DP01' ? 90 : 70 + Math.round(rng(i + 7)() * 25);
    const sc = { kpi: Math.min(100, base + 3), knowledge: base, discipline: Math.min(100, base + 5), team: base - 2, develop: base };
    const w = lead ? EVAL_WEIGHTS.lead : EVAL_WEIGHTS.general;
    const total = EVAL_SECTIONS.reduce((s, sec, j) => s + sc[sec.id] * w[j] / 100, 0);
    const signer = n => ({ name: n, at: `${year}-06-28T10:00:00`, img: '' });
    db.evaluations.push({
      id: 'EV' + e.id + 'H1', empId: e.id, type: 'annual', round: `${year}-H1`, from: `${year}-01-01`, to: `${year}-06-30`,
      lead, self: Object.assign({}, sc), head: sc, total: Math.round(total * 10) / 10, integrity: 'pass',
      strengths: 'ตั้งใจทำงาน', improve: 'ความละเอียดของเอกสาร', plan: 'อบรมการตรวจเอกสาร', status: 'approved',
      signs: { employee: signer(e.name), head: signer('หัวหน้างาน'), manager: signer('นายวิชัย มั่นคง'), exec: signer('คุณสุชาติ ศรีภูเก็ต') }
    });
  });
  db.audit.push({ at: nowLocal(), by: 'system', action: 'สร้างข้อมูลตัวอย่าง', detail: 'ข้อมูลทดลอง 60 วันย้อนหลัง' });
  return db;
}
function addMin(hhmm, m) { const [h, mm] = hhmm.split(':').map(Number); const x = h * 60 + mm + m; return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; }

/* ---------- ปฏิทินทำงาน ---------- */
function isWorkdayOf(s) { const st = (DB && DB.settings) || DEFAULT_SETTINGS; return st.workDays.includes(parseD(s).getDay()) && !(st.holidays || []).includes(s); }
function prevWorkdayOf(s) { let x = addDays(s, -1); for (let i = 0; i < 14 && !isWorkdayOf(x); i++) x = addDays(x, -1); return x; }
function workdaysBetween(a, b) { return datesBetween(a, b).filter(isWorkdayOf); }

/* ---------- พนักงาน ---------- */
const empById = id => DB.employees.find(e => e.id === id);
const deptName = id => (DEPTS.find(d => d.id === id) || { name: id }).name;
function isLead(e) { return ['G4', 'G5', 'G6'].includes(e.grade) || e.role === 'head' || e.role === 'manager'; }
function kpiSetId(e) { if (e.kpiSet === 'none') return 'none'; return e.kpiSet || e.dept; }
function kpiSetOf(e) { const id = kpiSetId(e); return (DB.kpiSets && DB.kpiSets[id]) || []; }
function activeEmps() { return DB.employees.filter(e => e.status === 'active'); }

/* ---------- การกรอกงานรายวัน ---------- */
const dkey = (id, d) => id + '|' + d;
function attOf(id, d) { return DB.attendance[dkey(id, d)] || null; }
function needsEntry(e, d) {
  if (e.status !== 'active' || d < e.startDate || !isWorkdayOf(d) || !kpiSetOf(e).length) return false;
  const a = attOf(e.id, d);
  if (a && (ATT_STATUS[a.status].leave || ATT_STATUS[a.status].off || a.status === 'absent')) return false;
  return true;
}
function trackFrom(e, from) { const ss = (DB.settings && DB.settings.systemStart) || ''; let f = from; if (e.startDate > f) f = e.startDate; if (ss > f) f = ss; return f; }
function missingDays(e, from, to) {
  from = trackFrom(e, from); if (from > to) return [];
  return workdaysBetween(from, to).filter(d => needsEntry(e, d) && !DB.daily[dkey(e.id, d)]);
}

/* ---------- คำนวณ KPI (หมวด 8) ---------- */
function kpiScoreRow(k, a, b, n) {
  let actual = null, score = null;
  if (k.type === 'rate') {
    if (a > 0) { actual = (a - b) / a * 100; score = Math.min(100, actual / k.target * 100); }
  } else if (k.type === 'cost') {
    if (n > 0) {
      if (b === 0) { actual = 0; score = 100; }               // ต้นทุนจริงเป็นศูนย์และงานครบ = 100
      else { actual = a > 0 ? b / a * 100 : null; score = a > 0 ? Math.min(100, a / b * 100) : 0; }
    }
  } else if (k.type === 'value') {
    if (n > 0 && a > 0) { actual = b / a * 100; score = Math.min(100, actual / k.target * 100); }
  }
  return { actual, score: score == null ? null : Math.max(0, score) };
}
function kpiRange(e, from, to) {
  const set = kpiSetOf(e);
  const agg = {}; set.forEach(k => agg[k.id] = { a: 0, b: 0, n: 0 });
  let filled = 0;
  datesBetween(from, to).forEach(d => {
    const r = DB.daily[dkey(e.id, d)]; if (!r) return; filled++;
    set.forEach(k => { const it = r.items[k.id]; if (!it || it.na) return; agg[k.id].a += +it.a || 0; agg[k.id].b += +it.b || 0; agg[k.id].n++; });
  });
  const rows = set.map(k => { const g = agg[k.id]; return Object.assign({ k, a: g.a, b: g.b, n: g.n }, kpiScoreRow(k, g.a, g.b, g.n)); });
  const avail = rows.filter(r => r.score != null);
  const wsum = avail.reduce((s, r) => s + r.k.weight, 0);
  let total = wsum ? avail.reduce((s, r) => s + r.score * r.k.weight, 0) / wsum : null;
  const notDone = DB.tasks.filter(t => t.empId === e.id && t.status === 'notdone' && t.due >= from && t.due <= to);
  let zeroReason = '';
  if (notDone.length && total != null) { total = 0; zeroReason = `มีงานที่หัวหน้ามอบหมายแต่ไม่ทำ ${notDone.length} งาน → KPI = 0`; }
  const capTo = to > todayStr() ? addDays(todayStr(), -1) : to;
  const tf = trackFrom(e, from);
  const wd = tf <= capTo ? workdaysBetween(tf, capTo).filter(d => needsEntry(e, d)).length : 0;
  const miss = from <= capTo ? missingDays(e, from, capTo).length : 0;
  return { rows, total: total == null ? null : Math.round(total * 100) / 100, filled, workdays: wd, missing: miss, reweighted: wsum > 0 && wsum < 100, zeroReason };
}
function kpiMonth(e, ym) { return kpiRange(e, ym + '-01', monthEnd(ym)); }
function gradeOf(score) { if (score == null) return null; return GRADE_BANDS.find(b => score >= b.min); }

/* ---------- วินัย: ขาด ลา มาสาย ---------- */
function attSummary(e, from, to) {
  const c = { present: 0, late: 0, absent: 0, sick: 0, personal: 0, vacation: 0, holiday: 0, lateMin: 0, unrecorded: 0 };
  const capTo = to > todayStr() ? todayStr() : to;
  datesBetween(from < e.startDate ? e.startDate : from, capTo).forEach(d => {
    const a = attOf(e.id, d);
    if (a) { c[a.status]++; c.lateMin += +a.lateMin || 0; }
    else if (isWorkdayOf(d) && d < todayStr() && d >= trackFrom(e, from)) c.unrecorded++;
  });
  const missCap = capTo >= todayStr() ? addDays(todayStr(), -1) : capTo;
  c.missing = from <= missCap ? missingDays(e, from, missCap).length : 0;
  const s = DB.settings;
  c.score = Math.max(0, 100 - c.late * s.lateDeduct - c.absent * s.absentDeduct - c.missing * s.missDeduct);
  return c;
}

/* ---------- ประเมินผล ---------- */
function roundRange(round, e) {
  if (/^\d{4}-H1$/.test(round)) return [round.slice(0, 4) + '-01-01', round.slice(0, 4) + '-06-30'];
  if (/^\d{4}-H2$/.test(round)) return [round.slice(0, 4) + '-07-01', round.slice(0, 4) + '-12-31'];
  const m = /^P(\d+)$/.exec(round);
  if (m && e) { const n = +m[1]; return [addDays(e.startDate, n - 30), addDays(e.startDate, n - 1)]; }
  return [todayStr(), todayStr()];
}
function roundLabel(r) {
  if (/H1$/.test(r)) return `รอบ มิ.ย. ${+r.slice(0, 4) + 543} (ม.ค.–มิ.ย.)`;
  if (/H2$/.test(r)) return `รอบ ธ.ค. ${+r.slice(0, 4) + 543} (ก.ค.–ธ.ค.)`;
  if (/^P/.test(r)) return `ทดลองงาน วันที่ ${r.slice(1)}`;
  return r;
}
function currentRound() { const t = todayStr(); return t.slice(0, 4) + (+t.slice(5, 7) <= 6 ? '-H1' : '-H2'); }
function evalTotal(scores, lead) {
  const w = lead ? EVAL_WEIGHTS.lead : EVAL_WEIGHTS.general;
  let s = 0; for (let i = 0; i < EVAL_SECTIONS.length; i++) { const v = scores[EVAL_SECTIONS[i].id]; if (v === '' || v == null || isNaN(v)) return null; s += (+v) * w[i] / 100; }
  return Math.round(s * 10) / 10;
}
function evalFor(empId, round) { return DB.evaluations.find(v => v.empId === empId && v.round === round); }
function annualScore(empId, year) {
  const a = evalFor(empId, year + '-H1'), b = evalFor(empId, year + '-H2');
  const vals = [a, b].filter(v => v && v.status === 'approved' && v.total != null).map(v => v.total);
  if (!vals.length) return null;
  return { avg: Math.round(vals.reduce((x, y) => x + y, 0) / vals.length * 10) / 10, h1: a && a.status === 'approved' ? a.total : null, h2: b && b.status === 'approved' ? b.total : null, rounds: vals.length };
}

/* ---------- เงินเดือน ---------- */
function estTaxMonthly(grossMonthly, ssoMonthly) {
  const income = grossMonthly * 12;
  const expense = Math.min(income * 0.5, 100000);
  const net = Math.max(0, income - expense - 60000 - ssoMonthly * 12);
  const br = [[150000, 0], [300000, 5], [500000, 10], [750000, 15], [1000000, 20], [2000000, 25], [5000000, 30], [Infinity, 35]];
  let tax = 0, prev = 0;
  for (const [cap, rate] of br) { if (net > prev) tax += (Math.min(net, cap) - prev) * rate / 100; prev = cap; }
  return Math.round(tax / 12);
}
function payrollCalc(e, ym) {
  const s = DB.settings;
  const adj = (DB.payroll[ym] || {})[e.id] || {};
  const end = monthEnd(ym);
  const c = attSummary(e, ym + '-01', end);
  let base = 0, absentDed = 0, paidDays = 0;
  if (e.payType === 'daily') {
    paidDays = c.present + c.late + c.sick + c.personal + c.vacation;
    base = Math.round((+e.dailyRate || 0) * paidDays);
  } else {
    base = +e.salary || 0;
    absentDed = Math.round(base / 30 * c.absent);
  }
  const perMin = (e.payType === 'daily' ? (+e.dailyRate || 0) : (+e.salary || 0) / 30) / 8 / 60;
  const lateDed = s.deductLateWage ? Math.round(perMin * c.lateMin) : 0;
  let expAllow = 0, abilityAllow = 0;
  if (e.abilityAllowance) abilityAllow = +s.abilityAllowance;          // ไม่รับเงินเพิ่มทั้งสองประเภทพร้อมกัน
  else if (e.expAllowance) expAllow = Math.min(+e.expYears || 0, +s.expMaxYears) * +s.expPerYear;
  const trips = +adj.trips || 0;
  const tripPay = Math.round(trips * (+e.tripRate || 0));
  const ot = +adj.ot || 0, otherInc = +adj.otherIncome || 0;
  const gross = base - absentDed - lateDed + expAllow + abilityAllow + tripPay + ot + otherInc;
  const sso = e.sso === false ? 0 : Math.round(Math.min(Math.max(gross, +s.ssoMin), +s.ssoMax) * +s.ssoRate / 100);
  const loan = +e.studentLoan || 0;
  const ins = +e.groupInsurance || 0;
  const tax = (adj.tax !== undefined && adj.tax !== '' && adj.tax !== null) ? +adj.tax : estTaxMonthly(gross, sso);
  const advance = +adj.advance || 0, otherDed = +adj.otherDeduct || 0;
  const totalDed = sso + loan + ins + tax + advance + otherDed;
  return { ym, e, c, paidDays, base, absentDed, lateDed, expAllow, abilityAllow, trips, tripPay, ot, otherInc, gross, sso, loan, ins, tax, taxManual: adj.tax !== undefined && adj.tax !== '' && adj.tax !== null, advance, otherDed, totalDed, net: gross - totalDed };
}

/* ---------- การเลื่อนตำแหน่ง ---------- */
function latestApprovedEval(empId) {
  return DB.evaluations.filter(v => v.empId === empId && v.status === 'approved' && v.type === 'annual').sort((a, b) => a.round < b.round ? 1 : -1)[0] || null;
}
function promoEligibility(e) {
  const s = DB.settings;
  const months = monthsDiff(e.positionStart || e.startDate, todayStr());
  const last = latestApprovedEval(e.id);
  return {
    months, tenureOk: months >= s.promoMonths,
    lastScore: last ? last.total : null, scoreOk: !!last && last.total >= s.promoMinScore
  };
}
function nextGrade(g) { const k = Object.keys(GRADES); const i = k.indexOf(g); return k[Math.min(i + 1, k.length - 1)]; }
function promoSalary(old, toGrade) {
  const G = GRADES[toGrade];
  const raw = Math.max(Math.round(old * 1.05), G.min);
  return { value: Math.min(raw, G.max), overCap: raw > G.max, raw };
}
