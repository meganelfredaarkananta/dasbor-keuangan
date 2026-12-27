/* =====================================================================
   === BAGIAN 1: PENGATURAN PENYIMPANAN (localStorage) ===
   Fungsi: Memakai "nama laci" yang sama persis dengan pemasukan.js
           agar semua transaksi masuk & keluar tersimpan di satu tempat.
   ===================================================================== */
const STORAGE_KEY = "simko_transaksi";
const BULAN_INI = "2026-12";

// Membaca seluruh daftar transaksi dari localStorage
function ambilSemuaTransaksi() {
    try {
        const dataTersimpan = localStorage.getItem(STORAGE_KEY);
        if (!dataTersimpan) return [];
        const hasil = JSON.parse(dataTersimpan);
        return Array.isArray(hasil) ? hasil : [];
    } catch (error) {
        return [];
    }
}

// Menyimpan kembali seluruh daftar transaksi ke localStorage
function simpanSemuaTransaksi(daftar) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(daftar));
}

/* =====================================================================
   === BAGIAN 2: FUNGSI BANTU (FORMATTER) ===
   Fungsi: Mengubah angka menjadi format Rupiah, format tanggal rapi,
           dan mengisi tanggal hari ini otomatis pada form.
   ===================================================================== */
function formatRupiah(angka) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(angka);
}

function formatTanggal(tanggalStr) {
    const [tahun, bulan, hari] = tanggalStr.split("-").map(Number);
    const namaBulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    return `${hari} ${namaBulan[bulan - 1]} ${tahun}`;
}

// Mengatur default kotak tanggal ke hari ini sesuai jam perangkat
function isiTanggalHariIni() {
    const sekarang = new Date();
    const tahun = sekarang.getFullYear();
    const bulan = String(sekarang.getMonth() + 1).padStart(2, "0");
    const hari = String(sekarang.getDate()).padStart(2, "0");
    document.getElementById("input-tanggal").value = `${tahun}-${bulan}-${hari}`;
}

// Menampilkan pesan singkat di sebelah tombol "Simpan Pengeluaran"
function tampilkanPesan(teks, tipe) {
    const elemen = document.getElementById("pesan-form");
    elemen.textContent = teks;
    elemen.className = `form-feedback ${tipe}`;
    setTimeout(() => {
        if (elemen.textContent === teks) {
            elemen.textContent = "";
            elemen.className = "form-feedback";
        }
    }, 3000);
}

/* =====================================================================
   === BAGIAN 3: PERHITUNGAN KARTU & TABEL PENGELUARAN ===
   Fungsi: Menyaring khusus data berjenis "Pengeluaran", lalu menghitung
           kartu ringkasan dan membangun baris tabel riwayat pengeluaran.
   ===================================================================== */
function renderHalamanPengeluaran() {
    // Ambil seluruh transaksi, lalu saring hanya yang jenisnya "Pengeluaran"
    const semuaPengeluaran = ambilSemuaTransaksi().filter((item) => item.jenis === "Pengeluaran");

    // --- Hitung 3 kartu ringkasan ---
    let totalSemua = 0;
    let totalBulanIni = 0;

    semuaPengeluaran.forEach((item) => {
        totalSemua += item.nominal;
        if (item.tanggal.startsWith(BULAN_INI)) totalBulanIni += item.nominal;
    });

    document.getElementById("pengeluaran-total-semua").textContent = formatRupiah(totalSemua);
    document.getElementById("pengeluaran-bulan-ini").textContent = `- ${formatRupiah(totalBulanIni)}`;
    document.getElementById("pengeluaran-jumlah").textContent = semuaPengeluaran.length;

    // --- Saring tabel berdasarkan kotak pencarian (nama, keterangan, atau kategori) ---
    const kataKunci = document.getElementById("cari-pengeluaran").value.trim().toLowerCase();
    const hasilFilter = semuaPengeluaran
        .filter((item) =>
            (item.nama || "").toLowerCase().includes(kataKunci) ||
            (item.keterangan || "").toLowerCase().includes(kataKunci) ||
            (item.kategori || "").toLowerCase().includes(kataKunci)
        )
        // Urutkan dari tanggal terbaru ke terlama
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

    const tbody = document.getElementById("tabel-pengeluaran");
    tbody.innerHTML = "";

    // Perbarui teks keterangan jumlah data
    document.getElementById("jumlah-pengeluaran").textContent =
        semuaPengeluaran.length === 0
            ? "Belum ada data pengeluaran"
            : `Menampilkan ${hasilFilter.length} dari ${semuaPengeluaran.length} pengeluaran`;

    // Tampilkan pesan jika belum ada data atau hasil pencarian kosong
    if (hasilFilter.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 6; // Sekarang ada 6 kolom (Tanggal, Nama, Keterangan, Kategori, Nominal, Aksi)
        td.className = "empty-state";
        td.textContent =
            semuaPengeluaran.length === 0
                ? "Belum ada catatan pengeluaran. Silakan isi form di atas."
                : "Tidak ada pengeluaran yang cocok dengan pencarian.";
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }

    // Bangun satu baris tabel untuk setiap catatan pengeluaran
    hasilFilter.forEach((item) => {
        const tr = document.createElement("tr");

        const tdTanggal = document.createElement("td");
        tdTanggal.textContent = formatTanggal(item.tanggal);

        // Kolom baru: Nama pelaku pengeluaran (tampilkan "-" untuk data lama tanpa nama)
        const tdNama = document.createElement("td");
        tdNama.textContent = item.nama || "-";

        const tdKeterangan = document.createElement("td");
        tdKeterangan.textContent = item.keterangan;

        const tdKategori = document.createElement("td");
        const badgeKategori = document.createElement("span");
        badgeKategori.className = "badge badge-kategori";
        badgeKategori.textContent = item.kategori;
        tdKategori.appendChild(badgeKategori);

        const tdNominal = document.createElement("td");
        tdNominal.className = "text-right nominal negatif";
        tdNominal.textContent = `- ${formatRupiah(item.nominal)}`;

        // Kolom Aksi berisi tombol Hapus untuk menghapus catatan berdasarkan ID unik
        const tdAksi = document.createElement("td");
        tdAksi.className = "text-center";
        const btnHapus = document.createElement("button");
        btnHapus.type = "button";
        btnHapus.className = "btn-danger";
        btnHapus.textContent = "Hapus";
        btnHapus.addEventListener("click", () => hapusTransaksi(item.id));
        tdAksi.appendChild(btnHapus);

        tr.append(tdTanggal, tdNama, tdKeterangan, tdKategori, tdNominal, tdAksi);
        tbody.appendChild(tr);
    });
}

/* =====================================================================
   === BAGIAN 4: TAMBAH & HAPUS DATA ===
   Fungsi: Menyimpan pengeluaran baru (beserta nama pelaku) dan menghapus
           satu baris data tanpa mengganggu catatan Pemasukan yang sudah ada.
   ===================================================================== */
function tambahPengeluaran(event) {
    event.preventDefault(); // Mencegah halaman me-reload saat form dikirim

    const tanggal = document.getElementById("input-tanggal").value;
    const nominal = Number(document.getElementById("input-nominal").value);
    const kategori = document.getElementById("input-kategori").value;
    const nama = document.getElementById("input-nama").value.trim();
    const keterangan = document.getElementById("input-keterangan").value.trim();

    if (!tanggal || !nama || !keterangan || !Number.isFinite(nominal) || nominal <= 0) {
        tampilkanPesan("Lengkapi semua kolom dengan nominal lebih dari 0.", "error");
        return;
    }

    const transaksiBaru = {
        id: `TRX-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tanggal,
        nama, // Menyimpan nama pelaku pengeluaran ke localStorage
        keterangan,
        kategori,
        jenis: "Pengeluaran",
        nominal
    };

    const daftar = ambilSemuaTransaksi();
    daftar.push(transaksiBaru);
    simpanSemuaTransaksi(daftar);

    // Kosongkan nama, keterangan, dan nominal agar siap untuk input berikutnya
    document.getElementById("input-nama").value = "";
    document.getElementById("input-keterangan").value = "";
    document.getElementById("input-nominal").value = "";

    renderHalamanPengeluaran();
    tampilkanPesan("Pengeluaran berhasil disimpan!", "sukses");
}

function hapusTransaksi(idTarget) {
    const yakin = confirm("Yakin ingin menghapus catatan pengeluaran ini?");
    if (!yakin) return;

    // Sisakan semua data selain ID target (catatan Pemasukan tetap aman)
    const daftarBaru = ambilSemuaTransaksi().filter((item) => item.id !== idTarget);
    simpanSemuaTransaksi(daftarBaru);
    renderHalamanPengeluaran();
}

/* =====================================================================
   === BAGIAN 5: JALANKAN SAAT HALAMAN DIBUKA ===
   ===================================================================== */
isiTanggalHariIni();
renderHalamanPengeluaran();

document.getElementById("form-pengeluaran").addEventListener("submit", tambahPengeluaran);
document.getElementById("cari-pengeluaran").addEventListener("input", renderHalamanPengeluaran);