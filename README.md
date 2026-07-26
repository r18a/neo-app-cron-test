# NEO Cron Test Monitor

Simple callback monitor untuk melihat hasil NEO Cron secara realtime. Aplikasi hanya menerima `GET` pada `/api/cron`, menyimpan 100 run terakhir di memori, lalu mengirim pembaruan ke browser melalui Server-Sent Events.

## Menjalankan

```powershell
node server.js
```

Buka `http://127.0.0.1:4400`.

Tidak ada simulator atau data dummy. Riwayat hanya terisi saat endpoint benar-benar dipanggil, dan akan kosong kembali saat server restart. Run history menampilkan enam item per halaman; data berikutnya tersedia melalui pagination.

## Konfigurasi NEO Cron

| Field | Value |
|---|---|
| Cron name | `cron-every-minute` |
| Schedule | `* * * * *` |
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

Schedule `* * * * *` mengikuti format lima field Kubernetes CronJob dan berjalan setiap satu menit.
