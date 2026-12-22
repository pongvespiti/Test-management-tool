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
});
