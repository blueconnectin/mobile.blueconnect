# Blueconnect Mobile

Repository utama portal perusahaan: https://github.com/blueconnectin/mobile.blueconnect.
Target domain: mobile.blueconnect.id. Frontend Cloudflare Pages dan Firebase Authentication project blue-connect-mobile.

## Portal saat ini

Beranda BCI Mobile merupakan peluncur publik, dengan tujuh aplikasi kerja (Invoice, Project, Finance, Gudang, Administrasi, HR, Follow Up) dan tiga layanan eksternal Starlite. Project yang aktif tetap tersedia; FTTH Project Management System lama bukan bagian dari pengembangan portal ini.

- Ketujuh aplikasi menggunakan rute gateway yang sudah ada. Login dan otorisasi data tetap dikelola backend aplikasi masing-masing; membuka menu portal tidak berarti mendapat akses data.
- Portal menyediakan manifest instalasi dengan identitas dan ikon BCI Mobile. Tidak ada cache offline untuk data perusahaan.
- Gateway meneruskan permintaan ke tujuan tetap, memvalidasi metode dan asal permintaan, membatasi ukuran unggahan, dan membatasi cookie yang diteruskan. Pemisahan path cookie bukan isolasi origin browser.
- API keanggotaan Firebase dan administrasi serta kode integrasi Project tetap tersedia untuk alur yang sudah ada. SSO tidak diaktifkan atau diperluas oleh perubahan portal ini.
- Validasi CI mencakup pengujian gateway, backend sintetis, serta browser desktop dan mobile.

## Struktur

- `public/`: frontend dan Worker Pages.
- `tests/`: pengujian Node tanpa instalasi dependency.
- `docs/cloudflare-setup.md`: langkah deployment dan konfigurasi akun.

## Validasi

Node 22 atau lebih baru:

```sh
npm run check
npm test
```

## Hosting

Cloudflare Pages: repository ini, branch main, framework None, build command kosong, output `public`. Atur binding anggota terlebih dahulu mengikuti [panduan deployment](docs/cloudflare-setup.md).

Konfigurasi web Firebase bukan private key. Jangan commit password, daftar pegawai, service account atau token Cloudflare. Akun Firebase dibuat administrator; tidak ada UI pendaftaran mandiri. Keamanan data tetap bergantung pada membership backend, bukan ketiadaan tombol daftar.

Source awal disalin dari branch codex/mobile-login-foundation di Starlite-Documentation-Apps. Seluruh perubahan portal selanjutnya disimpan di repository ini. Deployment otomatis portal telah dikonfirmasi pengguna pada commit uji b497929. SSO belum diverifikasi pada akun nyata.

## SSO Project

Lihat [panduan aktivasi](docs/project-sso.md). Adapter dan installer berada di `integrations/project/` dan `scripts/install-project-sso.mjs`. Seluruh source integrasi disimpan di repository Mobile; salinan adapter harus dipasang di repository Project agar mengikuti pipeline deployment yang sudah ada.

## Pengaturan pengguna

Menu Manajemen Pengguna dan Hubungkan Akun tersedia setelah binding D1 dan UID administrator dikonfigurasi. Ikuti [panduan aktivasi](docs/user-management.md). Hubungan Project mendukung Verifikasi dan Terapkan untuk akun lama maupun profil baru. Payment tetap menunggu verifikasi konektor. Penonaktifan portal belum mencabut sesi aplikasi lain.

Panduan [Verifikasi dan Terapkan Project](docs/project-account-links.md).
