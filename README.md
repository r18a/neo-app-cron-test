# NEO Cron Test Monitor

Simple callback monitor untuk melihat hasil NEO Cron secara realtime. Aplikasi hanya menerima `GET` pada `/api/cron`, menyimpan 100 run terakhir di memori, lalu mengirim pembaruan ke browser melalui Server-Sent Events.

## Menjalankan

```powershell
$env:HOST="127.0.0.1"
$env:PORT="4400"
node server.js
```

Buka `http://127.0.0.1:4400`.

Tidak ada simulator atau data dummy. Riwayat hanya terisi saat endpoint benar-benar dipanggil, dan akan kosong kembali saat server restart. Run history menampilkan enam item per halaman; data berikutnya tersedia melalui pagination.

Untuk deployment, aplikasi menggunakan `0.0.0.0:80` secara default. `Dockerfile` juga mengekspos port `80`.

## Konfigurasi NEO Cron

| Field | Value |
|---|---|
| Cron name | `cron-every-6-hours` |
| Schedule | `0 */6 * * *` |
| Timezone | `Asia/Jakarta` |
| Concurrency | `Forbid` |
| Timeout seconds | `55` |
| Run mode | `HTTP endpoint` |
| Endpoint URL | `https://YOUR-PUBLIC-HOST/api/cron` |

Contoh callback:

```bash
curl "http://127.0.0.1:4400/api/cron" \
  -H "X-NEO-Cron-Source: NEO Cron"
```

Jika `CRON_TOKEN` diisi, tambahkan:

```bash
-H "Authorization: Bearer YOUR_TOKEN"
```

Schedule `0 */6 * * *` mengikuti format lima field Kubernetes CronJob dan berjalan pada menit ke-0 setiap enam jam: 00:00, 06:00, 12:00, dan 18:00 di timezone `Asia/Jakarta`.

## Docker

```bash
docker build -t neo-app-cron-test .
docker run --rm -p 80:80 neo-app-cron-test
```

Health check:

```text
GET /api/status
```
