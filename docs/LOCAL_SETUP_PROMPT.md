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

3. **Sudah selesai (jangan diulang):** pengaturan GitHub (Dependabot alerts dan security updates,
   secret scanning dengan push protection, private vulnerability reporting, proteksi branch `main`)
   dan pembersihan server (`FC_INTERNAL_TOKEN` dan `SUPABASE_*` sudah dihapus dari env, kata sandi
   database dirotasi, port 8080/5432/8090 hanya di localhost). Cukup verifikasi dengan
   `gh api repos/dirzaaulia/football-clips-compose/branches/main/protection` dan laporkan hasilnya.

4. **Cek drift infrastruktur** (kode sudah di `main`):
   `gh workflow run infra-drift.yml` lalu `gh run watch`. Jika ada drift, tampilkan ke user dan
   jalankan ulang dengan `-f apply=true` hanya atas izin user.

5. **Laporan.** Tulis: apa yang berhasil, apa yang gagal, dan keputusan yang masih dibutuhkan dari user.
