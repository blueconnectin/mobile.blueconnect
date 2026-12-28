# Login terpusat BCI — tahap pertama

## Batas rilis
- Home portal tetap menampilkan 7 aplikasi dan 3 layanan Starlite seperti sebelumnya. Tombol Akun BCI membuka /account.html. Login/reset memakai proyek Firebase existing, dengan browser session persistence; login dashboard manajemen tetap dibatasi endpoint manajemen sendiri.
- Halaman akun memeriksa kedua jalur otorisasi melalui /api/account/access dalam satu request, satu verifikasi token, dan satu pembacaan D1. Otorisasi individual tetap terpisah dan tidak dicache. Pembaca manajemen yang bukan member portal tidak memperoleh admin, Project, atau akses aplikasi lain. Akun yang belum mendapatkan izin dapat kembali ke menu dan menggunakan formulir publik.
- Tombol Project yang ada memakai pertukaran native melalui /project/api/rpc hanya bila backend portal mengizinkan project.sso untuk pemetaan yang sudah disetujui. Pada klik Project, minta token Firebase baru; pemeriksaan izin ulang otoritatif terjadi di loginWithPortal melalui endpoint identity pada backend, bukan request preflight browser yang berulang. Firebase token tidak berada dalam URL atau localStorage; backend Project mengecek mapping, status AKTIF, dan role dari database Project. Tidak ada akun atau role baru yang dibuat.
- Jika flag tidak aktif, menu Project tetap berfungsi dengan login native. Jika pertukaran gagal, tersedia tautan login native dan sesi lama tidak ditimpa.
- Sesi native yang diterbitkan dari akun BCI menggunakan mekanisme Project saat ini. Marker lokal berupa hash sesi dan UID, bukan kredensial baru. Keluar melalui akun pusat, dashboard manajemen atau legacy-login membersihkan sesi Project yang masih cocok dengan marker dan meminta backend mencabutnya. Sesi native manual tidak dihapus. Ini **bukan** logout global atau pencabutan instan pada perangkat lain; sesi asli masih mengikuti masa berlaku backend jika koneksi logout gagal. Sebelum perluasan, uji perilaku perangkat bersama dan revokasi server.
- Portal saat ini sudah mempunyai Firebase, D1 dan konfigurasi akses, sehingga tidak ada database akun baru atau migrasi di tahap ini. Flag Project tetap tidak diubah oleh rilis halaman akun. Pemilik menyetujui pilot untuk akun yang sudah dipetakan; adapter pada versi berikutnya menggunakan gate pusat bila override lokal tidak disetel. Override lokal false atau nilai tak dikenal tetap memblokir SSO.

## Aktivasi pilot setelah rilis dan pemeriksaan pemilik
1. Pastikan adapter Project yang sudah terpasang menerima panggilan loginWithPortal. Produksi 28 Desember 2026 merespons PORTAL_SSO_DISABLED pada token tidak valid: adapter tersedia tetapi flag backend belum aktif.
2. Periksa daftar pemetaan UID → USER_ID Project yang sudah ada melalui admin resmi, tanpa menyalin kredensial ke GitHub. Jangan menggunakan kecocokan nama/email sebagai persetujuan otomatis.
3. Pastikan izin koneksi eksternal Apps Script Project tersedia dan PROJECT_SSO_ENABLED di Pages Mobile bernilai true. Versi pilot mengikuti flag pusat jika properti lokal belum disetel; jika PORTAL_SSO_ENABLED bernilai false, perubahan eksplisit oleh pemilik tetap diperlukan. Buka hanya untuk akun yang sudah dipetakan dan disetujui. Tidak mengubah hak akses manajemen.
4. Uji akun terpetakan di mobile, lalu ulangi dari menu utama; verifikasi role dan PO. Uji akun tanpa mapping, nonaktif, dan user dengan hak terbatas. Uji logout serta login native fallback. Matikan kedua flag bila gagal.

## Rencana konektor berikutnya
| Aplikasi | Otorisasi saat ini | Persyaratan integrasi |
| --- | --- | --- |
| Project | USER_ID + role native, token | Pilot dengan mapping existing. |
| Finance | Akun dan cookie native | Pemetaan satu-ke-satu UID ke ID akun Finance aktif; role Finance asli dipertahankan. |
| HR | Akun internal / karyawan / atasan / Finance | ID akun asli dan hubungan ke ID karyawan wajib sama; tidak memperluas payroll, slip, atau evaluasi. |
| Gudang | Akun dan cookie native | Hubungkan hanya akun Gudang aktif, transaksi dan akses yang ada tetap sama. |
| Payment Request | Akun Pemohon/Admin/Finance dan cookie native | ID akun asli, pemilik invoice, dan role tidak berubah; jangan auto-link berdasarkan nama. |
| Administrasi | Formulir publik dan akun admin | Jaga formulir publik tanpa login; admin terhubung melalui mapping yang disetujui. |
| Follow-up | Kunci perangkat, bukan identity personal | Rancang identitas per petugas dengan hak eksplisit; jangan memberikan shared device key kepada seluruh member. Pertahankan perangkat lama selama transisi. |

Pola konektor: pemetaan server-side dengan keunikan UID+aplikasi dan aplikasi+ID native, verifikasi identitas/mapping oleh admin sebelum diterapkan, backend aplikasi memeriksa role/status asli setiap pertukaran, sesi cookie scoped yang sudah ada, feature flag per aplikasi. Backend menolak caller anonim, mapping kosong/duplikat/dinonaktifkan, audience keliru, JWT asing/kedaluwarsa dan role yang tidak cocok. Tidak pernah menyimpan/menyalin password pengguna untuk login otomatis. Untuk perubahan tahap lanjut, tambahkan mekanisme pembatalan sesi/epoch server-side dan uji tiap aplikasi dengan akun yang tepat sebelum mengaktifkan flag. Jangan menyuntikkan sesi manajemen khusus ke akun aplikasi atau membagikan agregat tanpa otorisasi sumber.
