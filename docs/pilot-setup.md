# ติดตั้ง TMT สำหรับไพลอต (เริ่ม 4 ม.ค. 2027)

คู่มือนี้ทำทีละขั้นบน server เครื่องเดียวด้วย Docker Compose ครอบคลุม PENDING แถว A7 และ B8–B11
รายละเอียดเชิงเทคนิคเพิ่มเติมอยู่ใน `docs/deployment.md`

> ตรวจแล้วใน sandbox เมื่อ 2026-12-15 (Docker Engine 29.9, Compose 5.7): build image ทั้งสาม, `docker compose up`,
> migrate ผ่านทั้ง 39 migration, `/api/health` ตอบ `ok`, หน้า `/login` ตอบ 200, รหัสผ่านครั้งแรกของ
> admin อยู่ใน log, เข้าระบบและเปลี่ยนรหัสผ่านได้ (ทั้ง curl และเบราว์เซอร์), `scripts/backup.sh` และ
> `scripts/restore.sh` กู้ข้อมูลกลับไปตรงกับเวลาที่สำรองไว้ (ทั้งฐานข้อมูลและไฟล์) และ backup ที่รันแบบ cron
> (PATH สั้น) ใช้ได้ สิ่งที่ sandbox ทดสอบไม่ได้: ขั้นตอน `apt-get` ใน Dockerfile (sandbox ปิด
> deb.debian.org) — บนเครื่องที่ออกอินเทอร์เน็ตได้ปกติไม่มีปัญหา และ GitHub Actions บน `main` ผ่านแล้ว
> ทั้ง 3 job (รวม build image)

## 1. เครื่อง server

| รายการ         | ขั้นต่ำที่แนะนำ                                                                                     |
| -------------- | --------------------------------------------------------------------------------------------------- |
| CPU / RAM      | 2 CPU, 4 GB (ตอนใช้งานจริงวัดได้ API ~190 MB, web ~40 MB, ฐานข้อมูล ~50 MB)                         |
| พื้นที่ดิสก์   | ว่าง 30 GB ขึ้นไป: image ~3.5 GB, cache ตอน build ~7 GB (ลบได้), ข้อมูลแนบ (รูป, วิดีโอ) และ backup |
| ระบบปฏิบัติการ | Linux 64-bit (เช่น Ubuntu Server 22.04 / 24.04)                                                     |
| ซอฟต์แวร์      | Docker Engine และ Docker Compose **v2.24 ขึ้นไป** (`docker compose version`), git, openssl          |
| เครือข่าย      | ผู้ใช้เปิดพอร์ต web ได้ (ค่าเริ่มต้น 3000) ตอน build ต้องออกเน็ตได้ (ดูข้อ 4)                       |

Compose ต้อง v2.24+ เพราะ `docker-compose.yml` ใช้ `env_file` แบบ `required: false`

### ติดตั้ง Docker (Ubuntu, ทำครั้งเดียว)

ใช้ apt repository ของ Docker เอง อย่าใช้แพ็กเกจ `docker.io` / `docker-compose` ของ Ubuntu
(บางรุ่นให้ Compose เก่ากว่า 2.24) ขั้นตอนเต็มอยู่ที่ https://docs.docker.com/engine/install/ubuntu/

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git openssl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"     # ให้บัญชีนี้ใช้ docker ได้โดยไม่ต้อง sudo
```

**ออกจากระบบแล้วเข้าใหม่** (หรือปิด SSH แล้วต่อใหม่) ให้สิทธิ์กลุ่ม `docker` มีผล แล้วตรวจ:

```bash
docker compose version          # ต้องเป็น v2.24 ขึ้นไป
docker run --rm hello-world     # ขึ้น "Hello from Docker!" = ใช้ได้
```

ถ้าขึ้น `permission denied … /var/run/docker.sock` แปลว่ายังไม่ได้ออกแล้วเข้าใหม่หลัง `usermod`
(ผู้ใช้ในกลุ่ม `docker` มีสิทธิ์เท่า root บนเครื่องนี้ ให้เฉพาะคนดูแล server)

## 2. เอาโค้ดจาก GitHub

```bash
sudo mkdir -p /opt/tmt && sudo chown "$USER" /opt/tmt
git clone https://github.com/<บัญชี-GitHub>/Test-management-tool.git /opt/tmt
cd /opt/tmt
git checkout main
git log --oneline -1          # จดเลข commit ไว้ (ใช้ตอนกู้คืนบนเครื่องใหม่)
```

repo เป็น private: ใช้ Personal Access Token (สิทธิ์อ่าน repo) แทนรหัสผ่านตอน `git clone` หรือใช้ SSH key

## 3. ตั้งค่า `.env`

```bash
cd /opt/tmt
cp .env.example .env
chmod 600 .env
openssl rand -hex 24      # ใช้เป็น POSTGRES_PASSWORD
openssl rand -hex 32      # ใช้เป็น APP_SECRET
nano .env
```

### ต้องตั้ง

| ตัวแปร                   | ตัวอย่าง                        | หมายเหตุ                                                                                                                      |
| ------------------------ | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD`      | ผลของ `openssl rand -hex 24`    | ไม่ตั้งแล้ว compose จะไม่ยอมเริ่ม; ใช้ตัวอักษรกับตัวเลขเท่านั้น                                                               |
| `APP_SECRET`             | ผลของ `openssl rand -hex 32`    | อย่างน้อย 32 ตัว เข้ารหัส token ของ Jira **เก็บสำเนาไว้กับ backup** (หายแล้ว token Jira ที่เก็บไว้ใช้ไม่ได้)                  |
| `WEB_ORIGINS`            | `http://tmt-server.local:3000`  | URL ที่ผู้ใช้พิมพ์ในเบราว์เซอร์ **ตรงทุกตัว** (http/https, ชื่อเครื่อง, พอร์ต); หลายชื่อคั่นด้วย `,` ไม่ตรงแล้วเข้าระบบไม่ได้ |
| `PUBLIC_URL`             | `http://tmt-server.local:3000`  | ที่อยู่ที่โทรศัพท์ในแล็บเปิดได้ — QR sticker ของ stand และอุปกรณ์ชี้มาที่นี่ และลิงก์ใน Jira ก็ใช้ค่านี้                      |
| `DEFAULT_DOC_NO_PATTERN` | `{YY}TR-<รหัสแผนก>-{MM}-{SEQ}`  | เลขเอกสารของ test plan ในโปรเจกต์ใหม่ ใส่รหัสแผนกจริงที่ server (ไม่เก็บใน repo); แก้ต่อโปรเจกต์ได้ใน Settings › General      |
| `COOKIE_SECURE`          | `false` (HTTP) / `true` (HTTPS) | เปิดผ่าน HTTP ธรรมดาต้องเป็น `false` ไม่งั้นไม่มีใครเข้าระบบได้                                                               |
| `TRUST_PROXY`            | `false`                         | ตั้ง `true` เฉพาะเมื่อมี reverse proxy ของเราเองอยู่ข้างหน้า (ดู `docs/deployment.md` หัวข้อ HTTPS)                           |

ค่าอื่นใน `.env.example` เช่น `DATABASE_URL`, `NODE_ENV`, `API_PORT`, `DATA_DIR` ปล่อยไว้ได้
compose ใส่ค่าที่ถูกต้องของ container ให้เอง

> **แก้ `.env` ภายหลัง** (เช่น `COOKIE_SECURE`, `WEB_ORIGINS`, `MANUAL_URL`) ต้องรัน
> `cd /opt/tmt && docker compose up -d` เพื่อสร้าง container ใหม่ด้วยค่าใหม่ — **`docker compose restart`
> ไม่อ่าน `.env` ใหม่** ค่าเดิมยังอยู่ (ไม่ต้อง `--build` และข้อมูลไม่หาย)

### ควรตั้ง

| ตัวแปร                   | ค่าเริ่มต้น    | ใช้ทำอะไร                                                                         |
| ------------------------ | -------------- | --------------------------------------------------------------------------------- |
| `MANUAL_URL`             | ว่าง           | ลิงก์คู่มือผู้ใช้ เมนูบัญชีจะมี "User manual" (ต้องขึ้นต้น http:// หรือ https://) |
| `SWAGGER_ENABLED`        | `false`        | ปิดหน้าเอกสาร API สาธารณะ (หน้า REST API docs หลังเข้าระบบยังใช้ได้)              |
| `INITIAL_ADMIN_USERNAME` | `admin`        | ชื่อผู้ดูแลคนแรก                                                                  |
| `INITIAL_ADMIN_PASSWORD` | ว่าง           | ว่าง = สุ่มรหัสครั้งเดียวพิมพ์ไว้ใน log (แนะนำ)                                   |
| `WEB_PORT`               | `3000`         | พอร์ตของหน้าเว็บบน server                                                         |
| `REPORT_TIMEZONE`        | `Asia/Bangkok` | เขตเวลาของวันที่ในรายงาน                                                          |

### เลือกได้ (ไม่ตั้งก็ใช้ค่าเริ่มต้น)

| ตัวแปร                                            | ค่าเริ่มต้น          | ความหมาย                                                               |
| ------------------------------------------------- | -------------------- | ---------------------------------------------------------------------- |
| `REPORT_PERIOD_DAYS` / `REPORT_DEFAULT_DAYS`      | `7,14,30,90` / `30`  | ช่วงวันในหน้า Reports ค่าเริ่มต้นต้องอยู่ในรายการ ไม่งั้น API ไม่เริ่ม |
| `TOKEN_EXPIRY_DAYS` / `TOKEN_DEFAULT_EXPIRY_DAYS` | `30,90,365` / `90`   | อายุ API token (สูงสุด 3650 วัน) ค่าเริ่มต้นต้องอยู่ในรายการ           |
| `NOTIFICATION_POLL_SECONDS`                       | `60`                 | เว็บถามการแจ้งเตือนใหม่ทุกกี่วินาที (10–3600)                          |
| `LIST_PAGE_SIZES` / `LIST_DEFAULT_PAGE_SIZE`      | `25,50,100` / `25`   | จำนวนแถวต่อหน้าของรายการใหญ่                                           |
| `REMINDER_SWEEP_MINUTES`                          | `15`                 | ตรวจกำหนดส่ง การจอง stand และอุปกรณ์ค้างทุกกี่นาที (0 = ปิด)           |
| `DEVICE_HELD_REMINDER_DAYS`                       | `3`                  | ยืมอุปกรณ์เกินกี่วันจึงเตือนผู้ถือ                                     |
| `TIMER_IDLE_MINUTES`                              | `10`                 | ไม่ขยับกี่นาทีตัวจับเวลาเคสหยุดเอง (0 = ไม่หยุด)                       |
| `RESULT_RETRY_SECONDS`                            | `15`                 | ผลที่ยังบันทึกไม่สำเร็จ เบราว์เซอร์ส่งซ้ำทุกกี่วินาที (5–600)          |
| `RESULT_UNDO_SECONDS`                             | `10`                 | ปุ่มเลิกทำหลังบันทึกผลแสดงกี่วินาที (3-60, 0 = ไม่แสดง)                |
| `DATE_YEARS_AHEAD`                                | `10`                 | ปฏิทินในช่องวันที่เลือกล่วงหน้าได้กี่ปี (1–100)                        |
| `MAX_UPLOAD_MB` / `MAX_ATTACHMENT_MB`             | `25` / `500`         | ขนาดไฟล์นำเข้า / ไฟล์หลักฐาน (รูป วิดีโอ)                              |
| `SESSION_IDLE_HOURS` / `SESSION_MAX_DAYS`         | `12` / `7`           | อายุการเข้าระบบ                                                        |
| `LOGIN_MAX_FAILED` / `LOGIN_LOCK_MINUTES`         | `5` / `15`           | ใส่รหัสผิดกี่ครั้งจึงล็อก และล็อกกี่นาที                               |
| `API_BIND` / `API_PUBLISHED_PORT`                 | `127.0.0.1` / `4000` | พอร์ต API เปิดให้เฉพาะตัว server; ผู้ใช้เข้าผ่านเว็บ `/api` อยู่แล้ว   |

## 4. Build และเริ่มระบบ

```bash
cd /opt/tmt
docker compose up -d --build           # ครั้งแรก 3–10 นาที แล้วแต่ความเร็วเน็ต
docker compose ps -a
```

ผลที่ถูกต้อง: `db`, `api`, `web` เป็น `Up … (healthy)` และ `migrate` เป็น `Exited (0)`

ตอน build เครื่องต้องออกไปที่: Docker Hub (image `node`), `deb.debian.org` (แพ็กเกจ openssl),
`registry.npmjs.org` (แพ็กเกจ npm และ pnpm) และ `binaries.prisma.sh` (ตัว migrate ของ Prisma)
ตอน `up` ครั้งแรกดึง image `postgres:16-alpine` จาก Docker Hub และตอน backup / restore ครั้งแรก
(ข้อ 6–7) ดึง image `busybox` (ใช้คัดลอกไฟล์ใน volume) — ถ้า server ออก Docker Hub ไม่ได้ ใช้วิธีย้าย
image ท้ายข้อ 10 ซึ่งรวมสองตัวนี้ไว้แล้ว ถ้าออกเน็ตผ่าน proxy ของบริษัท:

```bash
docker compose build \
  --build-arg HTTPS_PROXY=http://<proxy>:<port> \
  --build-arg HTTP_PROXY=http://<proxy>:<port>
docker compose up -d
```

### migrate (คือ `pnpm db:deploy` ในแบบ Docker)

ทุกครั้งที่ `docker compose up -d` service `migrate` จะรัน `prisma migrate deploy` ก่อน API เริ่ม
ไม่ต้องรัน `pnpm db:deploy` เอง ดูผลได้ด้วย

```bash
docker compose logs migrate | tail -3
# ครั้งแรก: "All migrations have been successfully applied."
# ครั้งต่อไป: "No pending migrations to apply."
```

ถ้า `migrate` ล้ม API จะไม่เริ่ม (ตั้งใจไว้ ป้องกันฐานข้อมูลไม่ตรงกับโค้ด)

## 5. เข้าระบบครั้งแรก

```bash
docker compose logs api | grep "one-time"
# ... Created administrator "admin" with one-time password: XXXXXXXXXXXXXXXX — sign in and change it now.
```

1. เปิด `PUBLIC_URL` (เช่น `http://tmt-server.local:3000`) เข้าด้วย `admin` และรหัสจาก log
2. ระบบบังคับเปลี่ยนรหัสผ่านทันที (อย่างน้อย 8 ตัว) จดไว้ในที่ปลอดภัย
3. รหัสใน log ใช้ไม่ได้อีกหลังเปลี่ยน; API สร้าง admin เฉพาะตอนฐานข้อมูลยังไม่มีผู้ใช้เลย

ตรวจสุขภาพระบบจากตัว server:

```bash
curl -s http://127.0.0.1:4000/api/health      # {"status":"ok","db":"ok","version":"…"}
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/login   # 200
```

## 6. สำรองข้อมูล (B9)

backup หนึ่งครั้งได้สองไฟล์เวลาเดียวกัน: `tmt-db-<เวลา>.sql.gz` (ฐานข้อมูล) และ `tmt-data-<เวลา>.tgz`
(ไฟล์แนบ, template รายงาน, ลายเซ็น) สคริปต์ตรวจว่าไฟล์อ่านได้ และลบ backup ของตัวเองที่เก่ากว่า
`KEEP_DAYS` วัน (ค่าเริ่มต้น 14; `0` = เก็บทั้งหมด)

backup และ restore รันด้วย **root เสมอ** (`sudo` ตอนรันมือ, crontab ของ root ตอนตั้งเวลา) โฟลเดอร์
`/srv/tmt-backups` และ log `/var/log/tmt-backup.log` เป็นของ root คนอื่นอ่านไฟล์ backup ไม่ได้

```bash
sudo mkdir -p /srv/tmt-backups
sudo chmod 700 /srv/tmt-backups
cd /opt/tmt && sudo scripts/backup.sh /srv/tmt-backups      # ลองรันมือครั้งแรก
```

ตั้ง cron ทุกคืน 01:30 ด้วย `sudo crontab -e` (crontab ของ root) ใส่สองบรรทัดนี้:

```cron
PATH=/usr/local/bin:/usr/bin:/bin
30 1 * * * cd /opt/tmt && scripts/backup.sh /srv/tmt-backups >> /var/log/tmt-backup.log 2>&1
```

ตรวจว่าบันทึกแล้วด้วย `sudo crontab -l`

- ต้อง `cd` เข้าโฟลเดอร์ที่มี `docker-compose.yml` และ `.env` ก่อน ไม่งั้นสคริปต์หา stack ไม่เจอ
  และจะฟ้องว่า `set DATABASE_URL`
- คัดลอกโฟลเดอร์ backup ไปอีกเครื่องด้วย (ดิสก์เสียแล้ว backup บนดิสก์เดียวกันก็หาย) เช่นเพิ่มใน crontab
  ของ root: `45 2 * * * rsync -a /srv/tmt-backups/ <ผู้ใช้>@<เครื่องสำรอง>:/backup/tmt/`
- เก็บสำเนา `.env` (มี `APP_SECRET` และ `POSTGRES_PASSWORD`) แยกไว้ที่ปลอดภัย

## 7. กู้คืนข้อมูล

**การกู้คืนจะแทนที่ข้อมูลปัจจุบันทั้งหมด** ระหว่างกู้ API และเว็บจะหยุดประมาณ 10 วินาที

```bash
cd /opt/tmt
ls -lt /srv/tmt-backups | head            # เลือกคู่ไฟล์เวลาเดียวกัน
sudo scripts/restore.sh --yes \
  /srv/tmt-backups/tmt-db-20270104-013000.sql.gz \
  /srv/tmt-backups/tmt-data-20270104-013000.tgz
docker compose ps                          # api, web กลับมา healthy
```

สคริปต์หยุด `api` และ `web`, โหลดฐานข้อมูล, แทนไฟล์ใน volume ข้อมูล, แล้วเริ่มใหม่ (`migrate`
รันก่อนเสมอ จึงกู้ backup ของรุ่นเก่าเข้ารุ่นใหม่ได้)

กู้บนเครื่องใหม่ (เครื่องเดิมเสีย):

1. ทำข้อ 1–2 แล้ว `git checkout <เลข commit ที่จดไว้>` หรือ `main`
2. คัดลอก `.env` เดิม (ต้องเป็น `APP_SECRET` เดิม)
3. `docker compose up -d --build` ให้ stack ขึ้นก่อน (restore ต้องเห็น `db` ทำงานอยู่)
4. `sudo scripts/restore.sh --yes <db.sql.gz> <data.tgz>` แล้วเข้าระบบด้วยบัญชีเดิม

ซ้อมกู้คืนหนึ่งครั้งก่อนไพลอต (บนเครื่องสำรองหรือก่อนมีข้อมูลจริง) และตรวจว่าเห็นข้อมูลล่าสุดก่อน backup

## 8. เริ่มใช้งาน (B11)

ทำตามลำดับ (ผู้ทดลอง 7 คน: admin 1, tester 3, lead 1, manager 1, technician 1)

1. **บัญชีผู้ใช้**: Admin › Users › Create user ใส่ชื่อผู้ใช้ ชื่อที่แสดง และรหัสผ่านเริ่มต้น
   ผู้ใช้จะถูกบังคับเปลี่ยนรหัสตอนเข้าครั้งแรก ช่างติ๊ก **Technician** (จัดการ stand, รับคำขอ
   ติดตั้ง และ "Other work") ผู้ดูแลระบบติ๊ก **Administrator**
2. **โปรเจกต์**: หน้า Projects › New project สร้างโปรเจกต์ (รหัส 2–10 ตัว เช่น `ACU01`) ตรวจเลขเอกสาร
   ใน Settings › General
3. **สมาชิกโปรเจกต์**: ในโปรเจกต์ › Members เพิ่มคนพร้อมบทบาท lead, manager, tester
4. **ตาราง stand**: เมนู Stands › แท็บ Import (admin หรือช่าง) เลือกไฟล์ชีต stand ปัจจุบัน (.xlsx)
   - ชีตชื่อ `Stand` (หรือชีตแรก): แต่ละบล็อกมี Stand No., Model Name, In charge ในคอลัมน์แรก
     และ stand อยู่ทางขวาใต้หัว `Zone …`; Request, Replace, Target เก็บเป็นหมายเหตุ
   - ระบบแสดงตัวอย่างก่อน (ใหม่ / เปลี่ยน / เหมือนเดิม) กดยืนยันจึงบันทึก; นำเข้าซ้ำได้ จับคู่ด้วยรหัส stand
   - ไฟล์จริงของแล็บไม่เก็บใน repo
5. **QR sticker**: เมื่อ `PUBLIC_URL` ถูกแล้ว พิมพ์ sticker ของ stand และอุปกรณ์ ลองสแกนด้วยโทรศัพท์
   ใน Wi-Fi ของแล็บว่าเปิดหน้า stand ได้
6. **ลายเซ็น**: ทุกคนที่ต้องเซ็น Make / Check / Approve เปิดเมนูบัญชี (มุมขวาบน) › **My signature**
   แล้วบันทึกรูปลายเซ็นก่อนวันเซ็นจริง (ยังไม่บันทึก ปุ่มเซ็นจะบอกให้บันทึกก่อน)
7. นำเข้าเคสทดสอบจาก Excel ของทีม (โปรเจกต์ › Import) และสร้าง test plan แรก

## 9. เช็กลิสต์วันไพลอต (smoke test)

- [ ] `docker compose ps -a`: db/api/web healthy, migrate Exited (0)
- [ ] `curl -s http://127.0.0.1:4000/api/health` ได้ `"status":"ok","db":"ok"`
- [ ] เปิดเว็บจากเครื่องผู้ใช้ด้วย URL ใน `WEB_ORIGINS` เข้าระบบได้ทั้ง 7 บัญชี
- [ ] admin เห็น Admin › Users; ช่างเห็น Stands และแก้ stand ได้; viewer/tester แก้ stand ไม่ได้
- [ ] สร้าง test plan → test run → บันทึกผลเคส (Pass / NG) พร้อมแนบรูปหนึ่งรูป
- [ ] สร้าง defect จากเคส NG แล้วเห็นในหน้า Defects
- [ ] ส่งออกรายงาน Excel ของ test plan เปิดใน Excel ได้และตรงฟอร์ม
- [ ] เซ็น Make / Check / Approve ด้วยลายเซ็นที่บันทึกไว้
- [ ] สแกน QR sticker ของ stand ด้วยโทรศัพท์ เปิดหน้า stand ได้
- [ ] การแจ้งเตือน (กระดิ่ง) ขึ้นเมื่อมอบหมายงาน
- [ ] `sudo scripts/backup.sh /srv/tmt-backups` สำเร็จ และ `sudo crontab -l` มีบรรทัดตามข้อ 6
- [ ] เมนูบัญชีมี "User manual" (ถ้าตั้ง `MANUAL_URL`)

## 10. แก้ปัญหา (เจอจริงตอนทดสอบ)

| อาการ                                                                         | สาเหตุ / วิธีแก้                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| build ล้ม `429 Too Many Requests` จาก `registry-1.docker.io`                  | Docker Hub จำกัดจำนวนดึง image แบบไม่ login: รอ 10–60 นาทีแล้วลองใหม่ หรือ `docker login` ด้วยบัญชี Docker Hub ฟรี หรือ `docker pull node:22-bookworm-slim` ไว้ก่อนแล้วค่อย build                                    |
| build ล้ม `self-signed certificate in certificate chain` (ตอน `pnpm install`) | proxy ของบริษัทถอดรหัส HTTPS (TLS inspection) ขอ IT ยกเว้น `registry.npmjs.org`, `binaries.prisma.sh`, Docker Hub ให้เครื่องนี้ หรือ build บนเครื่องอื่นแล้วย้าย image ด้วย `docker save` / `docker load` (ด้านล่าง) |
| build ค้างหรือล้มที่ `apt-get update` (`Ign: http://deb.debian.org …`)        | ออก `deb.debian.org` ไม่ได้: ใส่ `--build-arg HTTP_PROXY=…` (apt ใช้ HTTP) หรือขอ IT เปิดให้                                                                                                                         |
| `docker compose logs api \| grep password` ขึ้นหลายบรรทัด                     | ใช้ `grep "one-time"` จะได้บรรทัดเดียวที่มีรหัส                                                                                                                                                                      |
| เรียก API ด้วย curl ได้ `403 CSRF_REJECTED`                                   | ปกติ: คำขอที่เปลี่ยนข้อมูลต้องมี header `X-Requested-With: tmt` และ `Origin` ที่อยู่ใน `WEB_ORIGINS` (เว็บใส่ให้เอง) สคริปต์อัตโนมัติควรใช้ API token แทน                                                            |
| `scripts/backup.sh` หรือ `restore.sh` ฟ้อง `set DATABASE_URL`                 | ไม่ได้รันในโฟลเดอร์ `/opt/tmt` หรือ stack ไม่ได้รันอยู่: `cd /opt/tmt && docker compose ps` แล้วลองใหม่ (บนเครื่องใหม่ `docker compose up -d` ก่อน)                                                                  |
| cron ไม่สร้างไฟล์ backup                                                      | ดู `/var/log/tmt-backup.log`; ใส่ `PATH=` ใน crontab ตามข้อ 6 และต้องเป็น crontab ของ root (`sudo crontab -e`) ไม่ใช่ของผู้ใช้ทั่วไป                                                                                 |
| เข้าระบบแล้วเด้งกลับหน้า login                                                | เปิดผ่าน HTTP แต่ตั้ง `COOKIE_SECURE=true` → ตั้ง `false`; หรือ URL ที่เปิดไม่อยู่ใน `WEB_ORIGINS` แก้ `.env` แล้วรัน `docker compose up -d` (ไม่ใช่ `restart` ซึ่งไม่อ่าน `.env` ใหม่)                              |
| แก้ `.env` แล้วไม่มีผล                                                        | `docker compose restart` ใช้ค่าเดิม: รัน `cd /opt/tmt && docker compose up -d` ให้สร้าง container ใหม่ ข้อมูลไม่หาย                                                                                                  |
| `permission denied` ที่ `/var/run/docker.sock`                                | บัญชีนี้ยังไม่อยู่กลุ่ม `docker`: `sudo usermod -aG docker "$USER"` แล้วออกจากระบบและเข้าใหม่ (ข้อ 1)                                                                                                                |
| `migrate` เป็น `Exited (1)`                                                   | `docker compose logs migrate` ถ้าพูดถึง schema engine แปลว่าโหลดจาก `binaries.prisma.sh` ไม่ได้ตอน build: build ใหม่พร้อม proxy build-arg                                                                            |
| ดิสก์เต็มหลัง build หลายรอบ                                                   | `docker builder prune -f` ลบ cache ของการ build (ไม่แตะข้อมูลใน volume)                                                                                                                                              |

ย้าย image จากเครื่องที่ build ได้ (โค้ด commit เดียวกัน) ใช้เมื่อ server ออก Docker Hub หรืออินเทอร์เน็ตไม่ได้
ต้องย้ายครบ 5 ตัว: image ของ TMT สามตัว, `postgres:16-alpine` (ฐานข้อมูล) และ `busybox` (ใช้ทุกครั้งที่
backup / restore):

```bash
# เครื่องที่ build ได้
docker compose build
docker pull postgres:16-alpine
docker pull busybox:latest
docker save tmt-api tmt-web tmt-migrate postgres:16-alpine busybox:latest | gzip > tmt-images.tar.gz
# server (คัดลอก tmt-images.tar.gz ไปก่อน)
gunzip -c tmt-images.tar.gz | docker load
docker image ls                 # ต้องเห็นครบ 5 ตัว
docker compose up -d            # ไม่ต้อง --build
```

## 11. อัปเดตรุ่น

```bash
cd /opt/tmt
sudo scripts/backup.sh /srv/tmt-backups   # สำรองก่อนทุกครั้ง
git pull
docker compose up -d --build           # migrate ใส่ migration ใหม่ก่อน API เริ่ม
docker compose logs migrate | tail -3
docker builder prune -f                # คืนพื้นที่ดิสก์ (ไม่บังคับ)
```

ห้ามใช้ `docker compose down -v` บน server จริง: `-v` ลบ volume ฐานข้อมูลและไฟล์แนบทิ้ง
