# ระบบสรุปอุบัติเหตุและการใช้บริการช่วงเทศกาล — แขวงทางหลวงปัตตานี

หน้าเว็บอยู่บน GitHub Pages ข้อมูลเก็บใน Google Sheets โลโก้และรายงานเก็บใน Google Drive

## โครงสร้างไฟล์

```
index.html              โครงหน้าเว็บ
css/                    สไตล์ (เลขนำหน้า = ลำดับการโหลด ห้ามสลับ)
js/config.js            ใส่ URL ของ Apps Script ที่นี่
js/core/                ค่าคงที่ ข้อมูล การโหลดรูป
js/ui/                  เมนู ธีม หน้าต่างยืนยัน
js/pages/               หน้าภาพรวม KPI
js/report/              สร้างรายงาน Canvas, Excel, PDF, JPG
js/services/            เชื่อม Google (api.js, sync.js)
js/features/            สำรอง/กู้คืน และเอฟเฟกต์
js/app.js               จุดเริ่มทำงาน
assets/                 ฟอนต์และรูปประกอบรายงาน
apps-script/            โค้ดฝั่ง Google (ไม่ได้รันบน GitHub)
```

## ขั้นที่ 1 — ตั้งค่า Google (ทำครั้งเดียว)

1. เปิด Google Sheet ที่จะใช้ แล้วคัดลอก ID จาก URL (ส่วนระหว่าง `/d/` กับ `/edit`)
2. ไปที่ https://script.google.com > **New project**
3. วางเนื้อหา `apps-script/Code.gs` แทนของเดิม แล้วแก้ `SPREADSHEET_ID`
   (ค่าที่ใส่ไว้คือชีตที่ลิงก์อยู่ในโค้ดเดิม ถ้าจะใช้ชีตอื่น ให้แก้ลิงก์ปุ่ม "เปิด Google Sheets" ใน `index.html` ด้วย)
4. Free Access: ไม่ต้องตั้งรหัสเข้าใช้งาน ให้เปิดเฉพาะ API ที่ตรวจสิทธิ์และความปลอดภัยแล้ว
5. เลือกฟังก์ชัน `setup` กด **Run** แล้วอนุญาตสิทธิ์
6. **Deploy > New deployment > Web app** ตั้ง Execute as: **Me**, Who has access: **Anyone**
7. คัดลอก URL ที่ลงท้ายด้วย `/exec` ไปใส่ใน `js/config.js`

แก้ `Code.gs` ภายหลัง ต้องไปที่ **Deploy > Manage deployments > Edit > New version**

## ขั้นที่ 2 — ขึ้น GitHub Pages

1. สร้าง repository ใหม่บน GitHub
2. **Add file > Upload files** แล้วลากไฟล์และโฟลเดอร์ทั้งหมดในโปรเจกต์ขึ้นไป (`index.html` ต้องอยู่ชั้นบนสุด)
3. **Settings > Pages** เลือก Source: **Deploy from a branch**, Branch: `main` / `(root)`
4. รอสักครู่ เว็บจะอยู่ที่ `https://<ชื่อผู้ใช้>.github.io/<ชื่อ repo>/`

## การใช้งาน

- เปิดเว็บได้โดยไม่ต้องล็อกอินหรือกรอกรหัส; การบันทึกออนไลน์จะเปิดเมื่อเชื่อม API ที่ยืนยันแล้ว
- บันทึกลงเครื่องก่อนแล้วส่งขึ้น Sheets ถ้าเน็ตหลุดจะส่งให้เมื่อกลับมาออนไลน์
- ดึงข้อมูลจากเครื่องอื่นตอนเปิดเว็บ ตอนกลับมาที่แท็บ และทุก 1 นาที ถ้าแก้วันเดียวกันพร้อมกัน ค่าที่บันทึกทีหลังชนะทั้งวัน
- ย้ายข้อมูลจากไฟล์ HTML เดิม: กด **สำรอง JSON** ในไฟล์เดิม แล้ว **กู้คืน JSON** ในเว็บใหม่
- ส่งออก JPG/PDF จะเก็บสำเนาลง Drive และบันทึกใน `Export_Log` (Excel บันทึกประวัติอย่างเดียว)

## ทดลองในเครื่อง

ต้องเปิดผ่านเว็บเซิร์ฟเวอร์ (ดับเบิลคลิก `index.html` แล้วรูปในรายงานจะไม่ขึ้น)

```
python3 -m http.server 8000
```

## Static preview boundary
This public preview contains only front-end source; Apps Script stays separate until the existing Google account, data source, and access model are verified. API_URL must remain empty in this preview.
