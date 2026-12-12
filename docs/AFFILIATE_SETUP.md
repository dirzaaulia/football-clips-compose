# FootballClips Plug-and-Play Affiliate Setup Guide

Backend Go (`core-go/adapters/httpapi/affiliate_builders.go`) sudah mendukung integrasi langsung tanpa Involve Asia. Anda cukup mengisi environment variables berikut di `/home/ubuntu/footballclips-operations/service.env` pada Oracle VM lalu me-restart `fc-daemon.service`.

## 1. Shopee Affiliate Program (Indonesia & SEA) — Paling Disarankan
- **Daftar**: https://affiliate.shopee.co.id (atau via Aplikasi Shopee → **Saya** → **Shopee Affiliate Program**, tanpa minimal followers).
- **Platform yang didaftarkan**: Website `https://fc.dirzaaulia.com` dan link Play Store FootballClips.
- **Yang dimasukkan ke `service.env`**:
  ```env
  SHOPEE_AFFILIATE_ID=12345678901
  # Opsional untuk negara SEA lain:
  # SHOPEE_AFFILIATE_ID_MY=...
  # SHOPEE_AFFILIATE_ID_PH=...
  ```
- **Cara kerja**: Backend otomatis membungkus setiap pencarian klub/jersey menjadi link resmi `https://s.shopee.co.id/an_redir?origin_link=...&affiliate_id=...&sub_id=fc_<club>` yang langsung deep-link ke aplikasi Shopee Android.

## 2. Tokopedia Affiliate Program (Indonesia)
- **Daftar**: https://affiliate.tokopedia.com (atau cari **"Tokopedia Affiliate"** di aplikasi Tokopedia, tanpa minimal followers).
- **Catatan Penting**: Tokopedia **tidak** punya format `affiliate_id` URL wrapper untuk halaman pencarian bebas (`tokopedia.com/search`). Komisi (cookie 14 hari) hanya tercatat dari link resmi **`https://tokopedia.link/...`** (produk/toko **Official Store** / **Power Merchant Pro**).
- **Cara pasang ke `service.env`**:
  1. Buka Aplikasi Tokopedia → buka **Official Store** jersey/apparel (mis. Official Store Adidas / Nike / Puma / Mills) → tap **Share** → **Salin Tautan Tokopedia Affiliate** (`https://tokopedia.link/...`).
  2. Isi di `service.env`:
     ```env
     TOKOPEDIA_AFFILIATE_STORE_URL=https://tokopedia.link/xxxxxxxx
     # Opsional jika ingin utamakan Tokopedia di ID di atas Shopee:
     # ID_DEFAULT_STORE=tokopedia
     ```
  3. Untuk link spesifik per klub (arsenal, chelsea, dll.), simpan link `https://tokopedia.link/...` ke tabel PostgreSQL `public.affiliate_offers` (`country_code = 'ID'`).

## 3. Affiliate Bola Global (Selain Amazon `drzfc-20`)
Amazon Associates (`AMAZON_ASSOCIATE_TAG=drzfc-20`) **sudah aktif otomatis** sebagai fallback global. Untuk komisi jersey 8–10%:

### A. Awin (`Classic Football Shirts`, `Subside Sports`, `JD Sports`)
- **Daftar**: https://www.awin.com (masukkan `https://fc.dirzaaulia.com` + Android App).
- **Isi di `service.env`**:
  ```env
  AWIN_PUBLISHER_ID=your_publisher_id
  AWIN_MERCHANT_ID=your_merchant_id
  AWIN_STORE_NAME=Classic Football Shirts
  AWIN_STORE_SEARCH_BASE=https://www.classicfootballshirts.co.uk/catalogsearch/result/?q=
  ```

### B. Impact.com (`Fanatics`, `Kitbag`, `UEFA Store`, `MLS Store`)
- **Daftar**: https://impact.com (sebagai Media Partner dengan `https://fc.dirzaaulia.com`).
- **Isi di `service.env`**:
  ```env
  IMPACT_TRACKING_BASE_URL=https://your-impact-tracking-domain.net/c/123456/789012/3456
  IMPACT_STORE_NAME=Kitbag Official Store
  IMPACT_STORE_SEARCH_BASE=https://www.kitbag.com/en/?query=
  ```
