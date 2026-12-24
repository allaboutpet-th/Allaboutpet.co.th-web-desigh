# ปุ่ม "สำรองรายงานร้าน" → Google Drive

ทำครั้งเดียว ใช้บัญชี Google ของร้าน

1. เปิด https://script.google.com → โปรเจกต์ใหม่ → ลบโค้ดเดิม แล้ววางโค้ดจาก `Backup.gs`
2. Project Settings (รูปเฟือง) → Script Properties → เพิ่ม `BACKUP_CODE` เป็นรหัสที่ตั้งเอง อย่างน้อย 12 ตัว
3. เลือกฟังก์ชัน `setup` แล้วกด Run → อนุญาตการเข้าถึง Drive (จะได้โฟลเดอร์ "ALLABOUTPET สำรองรายงาน")
4. Deploy → New deployment → Web app → Execute as: **Me**, Who has access: **Anyone** → คัดลอก URL ที่ลงท้าย `/exec`
5. หลังร้าน → รายงาน → การ์ด "สำรองรายงานร้าน" → วาง URL และรหัส → บันทึก

ไฟล์มีชื่อและเบอร์ลูกค้า อย่าแชร์โฟลเดอร์แบบ "ทุกคนที่มีลิงก์" ระบบนี้ไม่ลบข้อมูลใด ๆ
