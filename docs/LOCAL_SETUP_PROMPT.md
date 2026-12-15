# Prompt untuk sesi Claude Code lokal

Buka Claude Code di komputer yang sudah login ke Google Cloud (`gcloud`), GitHub (`gh`, hak admin)
dan punya SSH ke server Oracle, lalu ketik: `baca docs/LOCAL_SETUP_PROMPT.md dan kerjakan`.

---

## Tugas

Selesaikan sisa pekerjaan keamanan yang tidak bisa dikerjakan dari repo. Kode sudah selesai dan
hijau. Semua yang dibutuhkan ada di `docs/SECURITY_AUTOMATION.md` dan
`scripts/security/bootstrap-gcp.sh`.

## Aturan keras

- Jangan deploy ke produksi (tidak ada rilis Play, tidak ada `fc-deploy`, tidak ada deploy Firebase manual).
- Jangan mencetak, menyimpan, atau meng-commit rahasia (token, kunci, kata sandi). Tampilkan lokasi
  dan nama variabel saja, bukan nilainya.
- Tanya user dulu sebelum langkah yang tidak bisa dibalik (menghapus, mengubah aturan branch,
  menjalankan `apply`).
- IP server jangan ditulis di file atau commit. Baca dari `~/.ssh/config` (alias `oracle`) atau env.
- Jangan menyentuh proyek lain di server (warunggame, aria, loottrack). FootballClips hanya memakai
  server Oracle untuk deploy; tidak ada hubungan database dengan proyek lain.
- Laporan akhir dalam Bahasa Indonesia sederhana.

## Langkah

1. **Siapkan.** `git fetch && git checkout claude/tender-cannon-wi3395 && git pull`. Cek
   `gcloud auth list`, `gh auth status`, dan `gcloud config get-value project` (harus `highlightdata`).
   Jika salah satu belum login, berhenti dan minta user login.

2. **Kunci API Firebase ke aplikasi.**
   - Kumpulkan SHA-1: keystore upload (`keytool -list -v -keystore <file>`, minta user lokasi file dan
     sandinya, jangan simpan), dan SHA-1 Play app signing (Play Console > App integrity; minta user
     menempelkan).
   - Sebelum mengubah, pastikan aplikasi produksi berjalan (login Google dan notifikasi FCM).
   - Jalankan `SHA1_LIST='AA:..,BB:..' bash scripts/security/bootstrap-gcp.sh`.
   - Simpan hasilnya sebagai variabel GitHub (bukan rahasia):
     `gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT`,
     `ANDROID_SHA1_FINGERPRINTS` (nilai persis seperti yang dicetak skrip).
   - Verifikasi dengan `gcloud services api-keys describe <key> --format=json` bahwa `restrictions`
     memuat package `com.dirzaaulia.footballclips` dan SHA-1 tadi. Cek lagi login dan FCM setelahnya.

3. **Pengaturan GitHub** untuk `dirzaaulia/football-clips-compose`:
   - `gh api -X PUT repos/dirzaaulia/football-clips-compose/automated-security-fixes`
   - `gh api -X PUT repos/dirzaaulia/football-clips-compose/private-vulnerability-reporting`
   - Aktifkan juga Dependabot alerts (`vulnerability-alerts`) dan secret scanning push protection.
   - Branch `main`: tanya user dulu. Usulan: wajib check CI, larang force-push, admin boleh bypass.

4. **Server Oracle** (lewat `ssh oracle`). Layanan `fc-daemon` memakai `/opt/fc/.env`.
   - Cari `FC_INTERNAL_TOKEN` di `/opt/fc/.env` dan file lama `service.env` di direktori
     `footballclips-operations` (hanya nama baris dan nomornya, jangan nilai).
   - Minta konfirmasi user, lalu hapus barisnya. Kode tidak lagi membacanya.
   - Pastikan izin `/opt/fc/.env` dan `service.env` adalah 600.
   - `sudo systemctl restart fc-daemon`, lalu cek `curl -s http://127.0.0.1:8094/readyz` bernilai
     `ready` dan `journalctl -u fc-daemon -n 50` tanpa `SYNC_CYCLE_ERROR`.

5. **Cek drift infrastruktur** (setelah kode ada di `main`):
   `gh workflow run infra-drift.yml` lalu `gh run watch`. Jika ada drift, tampilkan ke user dan
   jalankan ulang dengan `-f apply=true` hanya atas izin user.

6. **Laporan.** Tulis: apa yang berhasil, apa yang gagal, dan keputusan yang masih dibutuhkan dari user.
