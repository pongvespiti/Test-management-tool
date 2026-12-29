import { describe, expect, it } from '@jest/globals';
import { translateApiMessage } from './api-errors';

describe('translateApiMessage', () => {
  it('leaves English as it came', () => {
    expect(translateApiMessage('en', 'Test case not found')).toBe('Test case not found');
  });

  it('words a fixed message in Thai', () => {
    expect(translateApiMessage('th', 'The current password is not correct')).toBe(
      'รหัสผ่านปัจจุบันไม่ถูกต้อง',
    );
  });

  it('words the missing NG step note message in Thai with the step numbers', () => {
    expect(translateApiMessage('th', 'Step 2 is NG: write what was different before saving')).toBe(
      'ขั้นตอนที่ 2 เป็น NG: เขียนสิ่งที่ต่างไปก่อนบันทึก',
    );
    expect(
      translateApiMessage('th', 'Steps 2, 5 are NG: write what was different before saving'),
    ).toBe('ขั้นตอนที่ 2, 5 เป็น NG: เขียนสิ่งที่ต่างไปก่อนบันทึก');
  });

  it('words a "not found" and a taken name in Thai, and keeps the name', () => {
    expect(translateApiMessage('th', 'Test plan not found')).toBe('ไม่พบแผนทดสอบ');
    expect(translateApiMessage('th', 'Username somchai is already used')).toBe(
      'ชื่อผู้ใช้ somchai ถูกใช้แล้ว',
    );
  });

  it('words the refusals of step files and copied files in Thai', () => {
    const th = (m: string) => translateApiMessage('th', m);
    expect(th('A step can only be set for files on a run case')).toBe(
      'กำหนดขั้นตอนได้เฉพาะไฟล์ของเคสในรอบทดสอบ',
    );
    expect(th('The run case has no step 4')).toBe('เคสในรอบนี้ไม่มีขั้นตอนที่ 4');
    expect(th('Only files of the run case or its test case can be copied into the defect')).toBe(
      'คัดลอกเข้า defect ได้เฉพาะไฟล์ของเคสในรอบนี้หรือเคสทดสอบของมัน',
    );
    expect(th('The stored file is missing — ask an administrator to restore it')).toBe(
      'ไฟล์ที่เก็บไว้หายไป — ให้ผู้ดูแลระบบกู้คืน',
    );
    expect(th('The stored file rec.mp4 is missing and cannot be copied')).toBe(
      'ไฟล์ rec.mp4 ที่เก็บไว้หายไปและคัดลอกไม่ได้',
    );
  });

  it('words the refusals of the product catalog in Thai', () => {
    const th = (m: string) => translateApiMessage('th', m);
    expect(th('Model not found')).toBe('ไม่พบรุ่น');
    expect(th('The code ACU25X exists already')).toBe('มีรหัส ACU25X อยู่แล้ว');
    expect(th('Size 71 is already in the list')).toBe('มีขนาด 71 ในรายการแล้ว');
    expect(th('Size 71 is retired: restore it first')).toBe(
      'ขนาด 71 เลิกใช้แล้ว ให้นำกลับมาใช้ก่อน',
    );
    expect(th('Size 71 is used by 3 model(s): retire it instead')).toBe(
      'มี 3 รุ่นใช้อยู่ ให้เลิกใช้แทนการลบ',
    );
    expect(th('Class ACU25X has SW/EEPROM IDs recorded: retire it instead')).toBe(
      'ACU25X มีชุด SW/EEPROM ที่บันทึกไว้ ให้เลิกใช้แทนการลบ',
    );
    expect(th('Model ACU**X has 2 class(es) with SW/EEPROM IDs recorded: retire it instead')).toBe(
      'ACU**X มีชุด SW/EEPROM ที่บันทึกไว้ ให้เลิกใช้แทนการลบ',
    );
    expect(th('Class ACU25X or its model is retired: restore it first')).toBe(
      'คลาส ACU25X หรือรุ่นของคลาสนี้เลิกใช้แล้ว ให้นำกลับมาใช้ก่อน',
    );
    expect(th('Model ACU**X is retired: restore it first')).toBe(
      'รุ่น ACU**X เลิกใช้แล้ว ให้นำกลับมาใช้ก่อน',
    );
    expect(th('Model ACU**X, ACN**F is retired: restore it first')).toBe(
      'รุ่น ACU**X, ACN**F เลิกใช้แล้ว ให้นำกลับมาใช้ก่อน',
    );
    expect(th('Server feature not found')).toBe('ไม่พบฟีเจอร์ฝั่งเซิร์ฟเวอร์');
    expect(th('Server feature Air card exists already')).toBe('มีฟีเจอร์ Air card อยู่แล้ว');
    expect(th('Server feature Air card exists already and is retired: restore it instead')).toBe(
      'ฟีเจอร์ Air card มีอยู่แล้วแต่เลิกใช้อยู่ ให้นำกลับมาใช้แทน',
    );
    expect(th('Server feature Air card is retired: restore it first')).toBe(
      'ฟีเจอร์ Air card เลิกใช้แล้ว ให้นำกลับมาใช้ก่อน',
    );
    expect(th('Not a market of the model: ACU25X in TW')).toBe(
      'ไม่ใช่ตลาดของรุ่นนี้: ACU25X in TW',
    );
    expect(
      th(
        'Only administrators, the server team and the leads and managers of a project can change server features',
      ),
    ).toMatch(/^เฉพาะผู้ดูแลระบบ ทีม Server/);
    expect(th('A cell is changed twice')).toBe('มีช่องเดียวกันถูกแก้ซ้ำในการบันทึกครั้งเดียว');
    expect(th('The start must be 2026-12-01 or earlier')).toBe(
      'วันเริ่มต้องเป็น 2026-12-01 หรือก่อนหน้านั้น',
    );
    expect(th('The start must be from 2026-12-02 to 2026-12-10')).toBe(
      'วันเริ่มต้องอยู่ระหว่าง 2026-12-02 ถึง 2026-12-10',
    );
    expect(
      th('The label of these IDs stays Final: only Change to Final or Back to Develop changes it'),
    ).toMatch(/^ป้ายของเลขชุดนี้ยังเป็น Final /);
    expect(th('Function Eco is named by 2 change point(s): retire it instead')).toBe(
      'มีจุดเปลี่ยน 2 จุดที่ใช้ Eco ให้เลิกใช้แทนการลบ',
    );
    expect(th('At most 50 change points')).toBe('ใส่จุดเปลี่ยนได้ไม่เกิน 50 จุด');
    expect(th('SW/EEPROM set not found')).toBe('ไม่พบชุด SW/EEPROM');
    for (const message of [
      'Only the first set may have an unknown start',
      'The class uses these four IDs already',
      'Neither an ID nor the start date changes',
      'These IDs are Final already',
      'These IDs are Develop already',
      'The change points of these IDs were never reviewed: there is nothing to edit',
      'Test again needs at least one function',
    ])
      expect(th(message)).toMatch(/[ก-๙]/);
    expect(th('Someone else changed this record first')).toBe('มีคนอื่นแก้ข้อมูลนี้ก่อน');
  });

  it('leaves these messages as they came in English', () => {
    expect(translateApiMessage('en', 'The run case has no step 4')).toBe(
      'The run case has no step 4',
    );
  });

  it('keeps a message it does not know', () => {
    expect(translateApiMessage('th', 'Something odd happened')).toBe('Something odd happened');
  });

  it('words the refusals of requests to change model data in Thai', () => {
    const th = (m: string) => translateApiMessage('th', m);
    expect(th('Request not found')).toBe('ไม่พบคำขอ');
    expect(th('Class ACU60X has no SW/EEPROM set to correct')).toBe(
      'คลาส ACU60X ยังไม่มีชุด SW/EEPROM ให้แก้',
    );
    for (const message of [
      'A request for this class and these IDs waits already',
      'The class uses or used these four IDs already',
      'A correction needs a reason',
      'Only the person who sent a request can withdraw it',
    ])
      expect(th(message)).not.toBe(message);
  });
});

describe('messages of the Team page', () => {
  it('are said in Thai', () => {
    for (const message of [
      'A run is listed twice',
      'One request takes at most 200 runs',
      'Rows per page: 25, 50, 100',
    ]) {
      expect(translateApiMessage('th', message)).toMatch(/[\u0E00-\u0E7F]/);
    }
  });
});
