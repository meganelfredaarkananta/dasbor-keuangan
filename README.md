# SIkeuangan — SIMKO (Sistem Informasi Manajemen Keuangan Organisasi)

Dasbor web sederhana untuk memantau kondisi keuangan organisasi secara ringkas, mulai dari saldo kas, pemasukan, pengeluaran, grafik arus kas, hingga riwayat transaksi.

## Fitur Saat Ini
- **3 Kartu Ringkasan Otomatis:** Menghitung Total Saldo Kas, Pemasukan Bulan Ini, dan Pengeluaran Bulan Ini langsung dari sumber data transaksi.
- **Grafik Arus Kas 6 Bulan:** Perbandingan pemasukan vs pengeluaran (Jul – Des 2026) menggunakan grafik batang interaktif.
- **Grafik Komposisi Pengeluaran:** Proporsi pengeluaran berdasarkan kategori dalam bentuk grafik donat.
- **Tabel Riwayat Transaksi:** Dilengkapi kolom pencarian langsung serta filter berdasarkan jenis (Pemasukan/Pengeluaran) dan bulan.
- **Tampilan Responsif:** Menyesuaikan ukuran layar laptop, tablet, maupun HP.

> **Catatan:** Data transaksi (`transaksiData` di dalam `script.js`) saat ini sengaja dikosongkan agar dasbor siap diisi data asli saat fitur input ditambahkan.

## Teknologi yang Digunakan
- HTML5
- CSS3
- JavaScript (Vanilla)
- Chart.js (melalui CDN)

## Struktur File
- `index.html` — Struktur halaman utama dasbor (sidebar, kartu ringkasan, kanvas grafik, dan tabel).
- `style.css` — Pengaturan tata letak, warna, tipografi, dan desain responsif.
- `script.js` — Logika perhitungan saldo, grafik Chart.js, serta pencarian & filter tabel.
- `LOGO SIkeuangan.jpeg` — Gambar logo aplikasi pada sidebar.
- `README.md` — Dokumentasi singkat proyek ini.

## Cara Menjalankan
1. Unduh atau *clone* repositori ini.
2. Buka file `index.html` menggunakan browser (pastikan terhubung ke internet agar grafik dari Chart.js dapat dimuat).
3. Setelah GitHub Pages aktif, dasbor juga dapat diakses langsung lewat tautan:
   `https://meganelfredaarkananta.github.io/dasbor-keuangan/`
