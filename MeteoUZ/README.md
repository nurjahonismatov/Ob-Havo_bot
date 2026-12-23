# MeteoUZ — O‘zbekiston ob-havo Telegram boti

O‘zbekistonning barcha **14 ta hududi** (12 viloyat, Qoraqalpog‘iston Respublikasi, Toshkent shahri) va **200+ tuman/shahar**lari uchun **Open-Meteo API** hamda **Air Quality API** bilan ishlovchi professional Telegram bot.

## 1. Windows va Linux'da ishga tushirish

1. Python 3.11+ o‘rnating (`python --version`).
2. Virtual environment yarating va faollashtiring:
   ```bash
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # Linux/macOS:
   source .venv/bin/activate
   ```
3. Kutubxonalarni o‘rnating:
   ```bash
   pip install -r requirements.txt
   ```
4. Telegram'da `@BotFather` orqali yangi bot yarating va `BOT_TOKEN` oling.
5. `@userinfobot` orqali o‘z Telegram ID raqamingizni oling (`ADMIN_IDS`).
6. `.env.example` faylidan nusxa olib `.env` nom bilan saqlang va qiymatlarni to‘ldiring.
7. PostgreSQL ma’lumotlar bazasini ishga tushiring va migratsiyalarni bajaring:
   ```bash
   alembic upgrade head
   ```
8. Botni ishga tushiring:
   ```bash
   python bot.py
   ```

## 2. Docker bilan ishga tushirish (Tavsiya etiladi)

```bash
cp .env.example .env
# .env ichiga BOT_TOKEN va ADMIN_IDS yozing
docker compose up -d --build
```

## 3. Admin panel (`/admin`)

Faqat `.env` faylidagi `ADMIN_IDS` ro‘yxatidagi foydalanuvchilar `/admin` buyrug‘iga kira oladi:
- Umumiy, bugungi va faol foydalanuvchilar statistikasi
- So‘nggi foydalanuvchilar ro‘yxati (ism, @username, Telegram ID, hudud, til)
- Hududlar bo‘yicha statistika
- Open-Meteo Forecast va Air Quality API jonli holat tekshiruvi
- Texnik xatolar logi
- Rate-limit bilan himoyalangan ommaviy xabar yuborish

## 4. Testlar

```bash
pytest -q
```

## 5. Deploy variantlari

- **VPS / Railway / Render / Fly.io**: Doimiy 24/7 polling va APScheduler bildirishnomalari uchun eng barqaror variant.
- *Eslatma*: Bepul tariflardagi hostinglar ba’zan uyqu rejimiga (sleep) o‘tib qoladi — bu esa ertalabki/kechki avtomatik bildirishnomalar kechikishiga olib kelishi mumkin. Production uchun doimiy ishlaydigan PostgreSQL + container muhitidan foydalaning.
