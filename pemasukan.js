/* =====================================================================
   === BAGIAN 1: PENGATURAN PENYIMPANAN (localStorage) ===
   Fungsi: Menentukan "nama laci" di browser agar Dashboard, Pemasukan,
           dan Pengeluaran membaca serta menulis ke tempat yang sama.
   ===================================================================== */
const STORAGE_KEY = "simko_transaksi";
const BULAN_INI = "2026-12";

// Membaca seluruh daftar transaksi dari localStorage
function ambilSemuaTransaksi() {
    try {
        const dataTersimpan = localStorage.getItem(STORAGE_KEY);
        if (!dataTersimpan) return []; // Jika laci masih kosong, kembalikan daftar kosong
        const hasil = JSON.parse(dataTersimpan);
        return Array.isArray(hasil) ? hasil : [];
    } catch (error) {
        return [];
    }
}

// Menyimpan kembali seluruh daftar transaksi ke localStorage dalam bentuk teks JSON
function simpanSemuaTransaksi(daftar) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(daftar));
}

/* =====================================================================
   === BAGIAN 2: FUNGSI BANTU (FORMATTER) ===
   Fungsi: Mengubah angka mentah menjadi Rupiah, format tanggal rapi,
           serta mengisi tanggal hari ini otomatis di kotak tanggal.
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

// Mengatur default kotak tanggal ke hari ini sesuai jam lokal laptop/HP
function isiTanggalHariIni() {
    const sekarang = new Date();
    const tahun = sekarang.getFullYear();
    const bulan = String(sekarang.getMonth() + 1).padStart(2, "0");
    const hari = String(sekarang.getDate()).padStart(2, "0");
    document.getElementById("input-tanggal").value = `${tahun}-${bulan}-${hari}`;
}

// Menampilkan pesan singkat di sebelah tombol "Simpan Pemasukan"
function tampilkanPesan(teks, tipe) {
    const elemen = document.getElementById("pesan-form");
    elemen.textContent = teks;
    elemen.className = `form-feedback ${tipe}`;
    // Kosongkan pesan otomatis setelah 3 detik
    setTimeout(() => {
        if (elemen.textContent === teks) {
            elemen.textContent = "";
            elemen.className = "form-feedback";
        }
    }, 3000);
}

/* =====================================================================
   === BAGIAN 3: PERHITUNGAN KARTU & TABEL PEMASUKAN ===
   Fungsi: Mengambil khusus data berjenis "Pemasukan", lalu menampilkannya
           di 3 kartu ringkasan dan tabel riwayat pemasukan.
   ===================================================================== */
function renderHalamanPemasukan() {
    // Ambil semua transaksi, lalu saring hanya yang jenisnya "Pemasukan"
    const semuaPemasukan = ambilSemuaTransaksi().filter((item) => item.jenis === "Pemasukan");

    // --- Hitung 3 kartu ringkasan ---
    let totalSemua = 0;
    let totalBulanIni = 0;

    semuaPemasukan.forEach((item) => {
        totalSemua += item.nominal;
        if (item.tanggal.startsWith(BULAN_INI)) totalBulanIni += item.nominal;
    });

    document.getElementById("pemasukan-total-semua").textContent = formatRupiah(totalSemua);
    document.getElementById("pemasukan-bulan-ini").textContent = `+ ${formatRupiah(totalBulanIni)}`;
    document.getElementById("pemasukan-jumlah").textContent = semuaPemasukan.length;

    // --- Saring tabel berdasarkan kotak pencarian (nama, keterangan, atau kategori) ---
    const kataKunci = document.getElementById("cari-pemasukan").value.trim().toLowerCase();
    const hasilFilter = semuaPemasukan
        .filter((item) =>
            (item.nama || "").toLowerCase().includes(kataKunci) ||
            (item.keterangan || "").toLowerCase().includes(kataKunci) ||
            (item.kategori || "").toLowerCase().includes(kataKunci)
        )
        // Urutkan dari tanggal terbaru ke terlama
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

    const tbody = document.getElementById("tabel-pemasukan");
    tbody.innerHTML = "";

    // Perbarui teks keterangan jumlah data
    document.getElementById("jumlah-pemasukan").textContent =
        semuaPemasukan.length === 0
            ? "Belum ada data pemasukan"
            : `Menampilkan ${hasilFilter.length} dari ${semuaPemasukan.length} pemasukan`;

    // Tampilkan pesan jika belum ada data atau hasil pencarian kosong
    if (hasilFilter.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 6; // Sekarang ada 6 kolom (Tanggal, Nama, Keterangan, Kategori, Nominal, Aksi)
        td.className = "empty-state";
        td.textContent =
            semuaPemasukan.length === 0
                ? "Belum ada catatan pemasukan. Silakan isi form di atas."
                : "Tidak ada pemasukan yang cocok dengan pencarian.";
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }

    // Bangun satu baris tabel untuk setiap catatan pemasukan
    hasilFilter.forEach((item) => {
        const tr = document.createElement("tr");

        const tdTanggal = document.createElement("td");
        tdTanggal.textContent = formatTanggal(item.tanggal);

        // Kolom baru: Nama penyetor / sumber (tampilkan "-" untuk data lama tanpa nama)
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
        tdNominal.className = "text-right nominal positif";
        tdNominal.textContent = `+ ${formatRupiah(item.nominal)}`;

        // Kolom Aksi berisi tombol Hapus untuk menghapus catatan berdasarkan ID uniknya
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
   Fungsi: Memproses pengiriman form (beserta nama penyetor) dan penghapusan baris.
   ===================================================================== */
function tambahPemasukan(event) {
    event.preventDefault(); // Mencegah halaman me-reload sendiri saat tombol submit diklik

    const tanggal = document.getElementById("input-tanggal").value;
    const nominal = Number(document.getElementById("input-nominal").value);
    const kategori = document.getElementById("input-kategori").value;
    const nama = document.getElementById("input-nama").value.trim();
    const keterangan = document.getElementById("input-keterangan").value.trim();

    // Validasi sederhana agar tidak ada data kosong atau nominal minus/nol
    if (!tanggal || !nama || !keterangan || !Number.isFinite(nominal) || nominal <= 0) {
        tampilkanPesan("Lengkapi semua kolom dengan nominal lebih dari 0.", "error");
        return;
    }

    // Bentuk satu objek transaksi baru (formatnya seragam dengan Pengeluaran & Dashboard)
    const transaksiBaru = {
        id: `TRX-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tanggal,
        nama, // Menyimpan nama penyetor / sumber ke localStorage
        keterangan,
        kategori,
        jenis: "Pemasukan",
        nominal
    };

    // Tambahkan ke daftar yang sudah ada lalu simpan kembali ke localStorage
    const daftar = ambilSemuaTransaksi();
    daftar.push(transaksiBaru);
    simpanSemuaTransaksi(daftar);

    // Kosongkan nama, keterangan, dan nominal agar siap input berikutnya
    document.getElementById("input-nama").value = "";
    document.getElementById("input-keterangan").value = "";
    document.getElementById("input-nominal").value = "";

    // Perbarui tampilan kartu & tabel, lalu beri pesan sukses
    renderHalamanPemasukan();
    tampilkanPesan("Pemasukan berhasil disimpan!", "sukses");
}

function hapusTransaksi(idTarget) {
    const yakin = confirm("Yakin ingin menghapus catatan pemasukan ini?");
    if (!yakin) return;

    // Sisakan semua data selain ID yang ingin dihapus (data Pengeluaran tetap aman)
    const daftarBaru = ambilSemuaTransaksi().filter((item) => item.id !== idTarget);
    simpanSemuaTransaksi(daftarBaru);
    renderHalamanPemasukan();
}

/* =====================================================================
   === BAGIAN 5: JALANKAN SAAT HALAMAN DIBUKA ===
   ===================================================================== */
isiTanggalHariIni();
renderHalamanPemasukan();

document.getElementById("form-pemasukan").addEventListener("submit", tambahPemasukan);
document.getElementById("cari-pemasukan").addEventListener("input", renderHalamanPemasukan);