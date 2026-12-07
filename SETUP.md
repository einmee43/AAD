# คู่มือติดตั้ง AA Drop Tracker (Supabase + Discord Login + Vercel)

## ขั้นตอนที่ 1: สร้างและตั้งค่า Database บน Supabase
1. ไปที่ [supabase.com](https://supabase.com) -> **New Project**
2. เข้าเมนู **SQL Editor**:
   * สำหรับโปรเจกต์ใหม่: เปิดไฟล์ `supabase/schema.sql` แล้วก๊อปวางทั้งหมดกด **Run**
   * สำหรับฐานข้อมูลเดิมที่เคยรัน schema รุ่นเก่าแล้ว: เปิดไฟล์ `supabase/migrations/0002_production_hardening.sql` แล้วก๊อปวางกด **Run** เพื่ออัปเดตสิทธิ์ RLS, ตาราง `user_share_settings`, `run_id` deduplication, indexes และ RPC functions
3. ไปที่ **Project Settings -> API** เก็บค่า 3 ตัวนี้ไว้:
   * `Project URL` -> `NEXT_PUBLIC_SUPABASE_URL`
   * `anon public` -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   * `service_role` (กด Reveal) -> `SUPABASE_SERVICE_ROLE_KEY`

---

## ขั้นตอนที่ 2: เปิด Login ด้วย Discord
1. ไปที่ [Discord Developer Portal](https://discord.com/developers/applications) -> **New Application**
2. เข้าเมนู **OAuth2**:
   * ก๊อป **Client ID** และ **Client Secret**
   * ในช่อง **Redirects** ให้เพิ่ม URL จาก Supabase:
     `https://<PROJECT_ID>.supabase.co/auth/v1/callback`
3. กลับมาที่ **Supabase -> Authentication -> Providers -> Discord**:
   * เปิด **Enable Discord**
   * ใส่ `Client ID` และ `Client Secret` ที่ก๊อปมา แล้วกด **Save**
4. ที่ **Supabase -> Authentication -> URL Configuration**:
   * ใส่ **Site URL** เป็นเว็บ Vercel ของพี่ (เช่น `https://aa-tracker.vercel.app`)
   * ใส่ **Redirect URLs** เพิ่ม `https://aa-tracker.vercel.app/auth/callback` และ `http://localhost:3000/auth/callback`

---

## ขั้นตอนที่ 3: Deploy ขึ้น Vercel
1. อัปโหลดโฟลเดอร์ `aa_tracker` ขึ้น GitHub หรือใช้ `vercel` CLI ในโฟลเดอร์ `aa_tracker`
2. สร้างค่า Secret สำหรับลิงก์แชร์ (`SHARE_TOKEN_SECRET`) อย่างน้อย 32 ตัวอักษร เช่น รันคำสั่ง:
   ```bash
   openssl rand -hex 32
   ```
3. ใน Vercel **Settings -> Environment Variables** ใส่ค่าตัวแปรทั้งหมด (ดูตัวอย่างใน `.env.example`):
   * `NEXT_PUBLIC_SUPABASE_URL` *(จำเป็น)*
   * `NEXT_PUBLIC_SUPABASE_ANON_KEY` *(จำเป็น)*
   * `SUPABASE_SERVICE_ROLE_KEY` *(จำเป็น)*
   * `SHARE_TOKEN_SECRET` *(จำเป็น — ความยาวอย่างน้อย 32 ตัวอักษร สำหรับเซ็นและตรวจสอบ Share Link)*
   * `ROBLOX_OPEN_CLOUD_KEY` *(ไม่บังคับ — สำหรับดึงข้อมูล 3D Avatar ผ่าน Roblox Open Cloud)*
   * `UPSTASH_REDIS_REST_URL` และ `UPSTASH_REDIS_REST_TOKEN` *(ไม่บังคับ — สำหรับ Distributed Rate Limiting บน Production)*
4. กด **Deploy** แล้วตรวจสอบสุขภาพระบบได้ที่ `https://<YOUR_VERCEL_DOMAIN>/api/health`

---

## ขั้นตอนที่ 4: ใช้งานจริงใน MuMu
1. เปิดเว็บที่ Deploy เสร็จ -> กด **Login with Discord**
2. เข้าแท็บ **API Keys** -> กด **Create API Key** (ใส่ Discord Webhook URL ด้วยถ้าอยากให้แจ้งเตือน Rare Drop)
3. ก๊อปโค้ด Config / `loadstring` จากแท็บ **API Keys** (ซึ่งชี้ไปที่ `/api/script` บนเว็บ Vercel ของตัวเอง) ไปวางแล้วรันใน MuMu ได้เลย!
