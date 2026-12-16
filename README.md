# To Do List Application

เว็บแอปพลิเคชันจัดการงาน (To-Do List) ในรูปแบบ Gamified Green Pixel Art ช่วยสร้างเสริมนิสัยและสมาธิในการทำงาน เชื่อมต่อฐานข้อมูลด้วย **Supabase (PostgreSQL)** และรองรับการ Deploy บน **Vercel**

---

## 📁 โครงสร้างโปรเจกต์ (Project Structure)

```text
green-productivity/
├── 📄 .gitignore                  # กำหนดไฟล์/โฟลเดอร์ที่ไม่ดันขึ้น Git (node_modules, .env)
├── 📄 .env.example                # ตัวอย่างตัวแปร Environment Variables
├── 📄 package.json                # Dependencies หลักสำหรับ Vercel และ Local
├── 📄 vercel.json                 # ตั้งค่า Routing สำหรับ Deploy บน Vercel
├── 📄 README.md                   # เอกสารอธิบายโปรเจกต์ วิธีติดตั้ง และวิธี Deploy
│
├── 📁 api/
│   └── 📄 index.js                # Entry Point ของ Vercel Serverless Function
│
├── 📁 supabase/
│   └── 📄 schema.sql              # คำสั่ง SQL สร้างตาราง users และ tasks ใน Supabase
│
├── 📁 frontend/                   # ระบบฝั่งหน้าจอ (Client-side UI)
│   ├── 📄 index.html              # Entry Point หลัก (เช็ก Token เพื่อ Redirect)
│   ├── 📁 pages/                  # หน้าเว็บ HTML, CSS และ JavaScript
│   └── 📁 assets/                 # ทรัพยากรมัลติมีเดีย (images, icons, fonts)
│
└── 📁 backend/                    # ระบบหลังบ้าน (Server-side API & Database)
    ├── 📄 server.js               # Express Server หลัก (API + Static Local Server)
    ├── 📄 package.json            # Dependencies ฝั่ง Backend
    ├── 📄 .env                    # ตัวแปรความลับสำหรับรันในเครื่อง (ไม่ขึ้น Git)
    ├── 📁 config/                 # การเชื่อมต่อ Supabase (db.js)
    ├── 📁 routes/                 # เส้นทาง API Endpoints (authRoutes.js, taskRoutes.js)
    ├── 📁 controllers/            # Logic จัดการ Auth และ Tasks
    └── 📁 middlewares/            # ด่านตรวจ JWT (authMiddleware.js)
```

---

## 🛠️ วิธีตั้งค่าฐานข้อมูล Supabase

1. สร้างโปรเจกต์ฟรีที่ [supabase.com](https://supabase.com)
2. เปิด **SQL Editor → New query** แล้วคัดลอกโค้ดทั้งหมดจากไฟล์ `supabase/schema.sql` ไปกด **Run**
3. ไปที่ **Project Settings → API** (หรือ **API Keys**) แล้วคัดลอก:
   - **Project URL** → ใช้เป็นค่า `SUPABASE_URL`
   - **service_role** (หรือ **Secret key**) → ใช้เป็นค่า `SUPABASE_SERVICE_ROLE_KEY`

---

## 🚀 วิธีรันในเครื่อง (Local Development)

1. ติดตั้ง Dependencies ที่โฟลเดอร์หลัก:
   ```bash
   npm install
   ```
2. ใส่ค่า `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, และ `JWT_SECRET` ในไฟล์ `backend/.env`
3. รันเซิร์ฟเวอร์:
   ```bash
   npm start
   # หรือโหมดพัฒนา
   npm run dev
   ```
4. เปิดเบราว์เซอร์ไปที่ `http://localhost:5000`

---

## ☁️ วิธี Deploy บน Vercel

1. Push โค้ดขึ้น GitHub และ Import โปรเจกต์ใน [vercel.com](https://vercel.com)
2. ไปที่ **Settings → Environment Variables** แล้วเพิ่ม:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `JWT_SECRET`
3. กด **Deploy / Redeploy** และทดสอบเช็กสถานะที่ `https://<your-domain>.vercel.app/api`
