/* =====================================================================
   === BAGIAN 1: DATA PEMASUKAN & STATUS HALAMAN (Supabase) ===
   Fungsi: Menyimpan sementara daftar transaksi berjenis "Pemasukan"
           yang diambil dari tabel "transaksi" di Supabase lewat window.SIK.
   ===================================================================== */
const BULAN_INI = "2026-12";

let semuaPemasukan = [];
let sudahLogin = false;
let sedangMemuat = false;
let sedangMenyimpan = false;
let timerPesan = null;

/* =====================================================================
   === BAGIAN 2: FUNGSI BANTU (FORMATTER & STATUS TABEL) ===
   Fungsi: Mengubah angka mentah menjadi Rupiah, format tanggal rapi,
           mengisi tanggal hari ini, dan menampilkan pesan status.
   ===================================================================== */
function formatRupiah(angka) {
    const nilaiBersih = !Number.isFinite(angka) || angka === 0 ? 0 : angka;
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(nilaiBersih);
}

function formatTanggal(tanggalStr) {
    if (!tanggalStr || !tanggalStr.includes("-")) return "-";
    const [tahun, bulan, hari] = tanggalStr.split("-").map(Number);
    const namaBulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    if (!tahun || !bulan || !hari || !namaBulan[bulan - 1]) return tanggalStr;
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
    if (timerPesan) clearTimeout(timerPesan);
    elemen.textContent = teks;
    elemen.className = `form-feedback ${tipe}`;
    // Kosongkan pesan otomatis setelah 4 detik
    timerPesan = setTimeout(() => {
        if (elemen.textContent === teks) {
            elemen.textContent = "";
            elemen.className = "form-feedback";
        }
    }, 4000);
}

function tampilkanStatusTabel(teks) {
    const tbody = document.getElementById("tabel-pemasukan");
    tbody.innerHTML = "";
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6; // 6 kolom: Tanggal, Nama, Keterangan, Kategori, Nominal, Aksi
    td.className = "empty-state";
    td.textContent = teks;
    tr.appendChild(td);
    tbody.appendChild(tr);
}

/* =====================================================================
   === BAGIAN 3: PERHITUNGAN KARTU & TABEL PEMASUKAN ===
   Fungsi: Merender 3 kartu ringkasan dan tabel riwayat pemasukan
           dari data yang sudah diambil dari Supabase.
   ===================================================================== */
function renderHalamanPemasukan() {
    // --- Hitung 3 kartu ringkasan ---
    let totalSemua = 0;
    let totalBulanIni = 0;

    semuaPemasukan.forEach((item) => {
        const nominal = Number(item.nominal) || 0;
        const tanggal = item.tanggal || "";
        totalSemua += nominal;
        if (tanggal.startsWith(BULAN_INI)) totalBulanIni += nominal;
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
        // Urutkan dari tanggal terbaru ke terlama, lalu waktu input terbaru
        .sort((a, b) => {
            const bandingTgl = (b.tanggal || "").localeCompare(a.tanggal || "");
            if (bandingTgl !== 0) return bandingTgl;
            return (b.createdAt || "").localeCompare(a.createdAt || "");
        });

    const tbody = document.getElementById("tabel-pemasukan");
    tbody.innerHTML = "";

    // Perbarui teks keterangan jumlah data
    document.getElementById("jumlah-pemasukan").textContent =
        semuaPemasukan.length === 0
            ? "Belum ada data pemasukan"
            : `Menampilkan ${hasilFilter.length} dari ${semuaPemasukan.length} pemasukan`;

    // Tampilkan pesan jika belum ada data atau hasil pencarian kosong
    if (hasilFilter.length === 0) {
        tampilkanStatusTabel(
            semuaPemasukan.length === 0
                ? "Belum ada catatan pemasukan di database. Silakan isi form di atas."
                : "Tidak ada pemasukan yang cocok dengan pencarian."
        );
        return;
    }

    // Bangun satu baris tabel untuk setiap catatan pemasukan
    hasilFilter.forEach((item) => {
        const tr = document.createElement("tr");

        const tdTanggal = document.createElement("td");
        tdTanggal.textContent = formatTanggal(item.tanggal);

        // Nama penyetor / sumber
        const tdNama = document.createElement("td");
        tdNama.textContent = item.nama || "-";

        const tdKeterangan = document.createElement("td");
        tdKeterangan.textContent = item.keterangan || "-";

        const tdKategori = document.createElement("td");
        const badgeKategori = document.createElement("span");
        badgeKategori.className = "badge badge-kategori";
        badgeKategori.textContent = item.kategori || "Lainnya";
        tdKategori.appendChild(badgeKategori);

        const tdNominal = document.createElement("td");
        tdNominal.className = "text-right nominal positif";
        tdNominal.textContent = `+ ${formatRupiah(Number(item.nominal) || 0)}`;

        // Kolom Aksi berisi tombol Hapus untuk menghapus catatan dari Supabase berdasarkan ID
        const tdAksi = document.createElement("td");
        tdAksi.className = "text-center";
        const btnHapus = document.createElement("button");
        btnHapus.type = "button";
        btnHapus.className = "btn-danger";
        btnHapus.textContent = "Hapus";
        btnHapus.addEventListener("click", () => hapusTransaksi(item.id, btnHapus));
        tdAksi.appendChild(btnHapus);

        tr.append(tdTanggal, tdNama, tdKeterangan, tdKategori, tdNominal, tdAksi);
        tbody.appendChild(tr);
    });
}

/* =====================================================================
   === BAGIAN 4: AMBIL, TAMBAH & HAPUS DATA KE SUPABASE ===
   Fungsi: Menjalankan operasi async ke tabel "transaksi" Supabase.
   ===================================================================== */
async function muatUlangPemasukan() {
    if (!sudahLogin || sedangMemuat || sedangMenyimpan) return;
    sedangMemuat = true;

    const infoJumlah = document.getElementById("jumlah-pemasukan");
    infoJumlah.textContent = "Memuat data dari Supabase...";
    if (semuaPemasukan.length === 0) {
        tampilkanStatusTabel("Memuat data pemasukan...");
    }

    try {
        const semuaTransaksi = await window.SIK.fetchAllTransaksi();
        semuaPemasukan = semuaTransaksi.filter((item) => item.jenis === "Pemasukan");
        renderHalamanPemasukan();
    } catch (error) {
        console.error("Gagal memuat pemasukan dari Supabase:", error);
        infoJumlah.textContent = "Gagal memuat data dari Supabase";
        tampilkanStatusTabel(error?.message || "Tidak bisa mengambil data. Periksa koneksi internet.");
    } finally {
        sedangMemuat = false;
    }
}

async function tambahPemasukan(event) {
    event.preventDefault(); // Mencegah halaman me-reload sendiri saat tombol submit diklik
    if (!sudahLogin || sedangMenyimpan) return;

    const tanggal = document.getElementById("input-tanggal").value;
    const nominal = Number(document.getElementById("input-nominal").value);
    const nominalBulat = Math.round(nominal);
    const kategori = document.getElementById("input-kategori").value;
    const nama = document.getElementById("input-nama").value.trim();
    const keterangan = document.getElementById("input-keterangan").value.trim();

    // Validasi sederhana agar tidak ada data kosong atau nominal minus/nol
    if (!tanggal || !nama || !keterangan || !Number.isFinite(nominal) || nominalBulat <= 0) {
        tampilkanPesan("Lengkapi semua kolom dengan nominal lebih dari 0.", "error");
        return;
    }

    // Bentuk satu objek transaksi baru (formatnya seragam dengan Pengeluaran & Dashboard)
    const transaksiBaru = {
        id: `TRX-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tanggal,
        nama,
        keterangan,
        kategori,
        jenis: "Pemasukan",
        nominal: nominalBulat
    };

    const btnSimpan =
        document.getElementById("btn-simpan-pemasukan") ||
        document.querySelector("#form-pemasukan button[type='submit']");

    sedangMenyimpan = true;
    if (btnSimpan) {
        btnSimpan.disabled = true;
        btnSimpan.textContent = "Menyimpan...";
    }

    try {
        await window.SIK.insertTransaksi(transaksiBaru);

        // Tambahkan langsung ke daftar di layar agar langsung tampil tanpa tunggu fetch ulang
        semuaPemasukan.unshift({
            ...transaksiBaru,
            createdAt: new Date().toISOString()
        });

        // Kosongkan nama, keterangan, dan nominal agar siap input berikutnya
        document.getElementById("input-nama").value = "";
        document.getElementById("input-keterangan").value = "";
        document.getElementById("input-nominal").value = "";

        renderHalamanPemasukan();
        tampilkanPesan("Pemasukan berhasil disimpan ke Supabase!", "sukses");
    } catch (error) {
        console.error("Gagal menyimpan pemasukan ke Supabase:", error);
        tampilkanPesan(error?.message || "Gagal menyimpan ke Supabase. Coba lagi.", "error");
    } finally {
        sedangMenyimpan = false;
        if (btnSimpan) {
            btnSimpan.disabled = false;
            btnSimpan.textContent = "Simpan Pemasukan";
        }
    }
}

async function hapusTransaksi(idTarget, btnHapus) {
    if (!sudahLogin || !btnHapus || btnHapus.disabled) return;
    const yakin = confirm("Yakin ingin menghapus catatan pemasukan ini dari database?");
    if (!yakin) return;

    btnHapus.disabled = true;
    btnHapus.textContent = "Menghapus...";

    try {
        await window.SIK.deleteTransaksi(idTarget);
        semuaPemasukan = semuaPemasukan.filter((item) => item.id !== idTarget);
        renderHalamanPemasukan();
        tampilkanPesan("Catatan pemasukan berhasil dihapus.", "sukses");
    } catch (error) {
        console.error("Gagal menghapus pemasukan di Supabase:", error);
        btnHapus.disabled = false;
        btnHapus.textContent = "Hapus";
        alert(`Gagal menghapus data: ${error?.message || "Periksa koneksi internet."}`);
    }
}

/* =====================================================================
   === BAGIAN 5: INISIALISASI & EVENT LISTENER ===
   ===================================================================== */
async function inisialisasiPemasukan() {
    isiTanggalHariIni();

    if (typeof window.SIK === "undefined") {
        document.getElementById("jumlah-pemasukan").textContent = "Konfigurasi Supabase belum dimuat";
        tampilkanStatusTabel("Pastikan file supabase-config.js berada di folder yang sama.");
        return;
    }

    try {
        const session = await window.SIK.requireAuth();
        if (!session) return; // Belum login -> otomatis diarahkan ke login.html

        sudahLogin = true;
        await muatUlangPemasukan();
    } catch (error) {
        console.error("Gagal memeriksa sesi login:", error);
        document.getElementById("jumlah-pemasukan").textContent = "Gagal memeriksa sesi login";
        tampilkanStatusTabel(error?.message || "Terjadi kendala saat menghubungkan ke Supabase.");
    }
}

document.getElementById("form-pemasukan").addEventListener("submit", tambahPemasukan);
document.getElementById("cari-pemasukan").addEventListener("input", () => {
    if (sudahLogin && !sedangMemuat) renderHalamanPemasukan();
});

// Sinkronisasi ulang saat kembali dari cache browser atau berpindah tab
window.addEventListener("pageshow", (event) => {
    if (event.persisted && sudahLogin) muatUlangPemasukan();
});
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && sudahLogin) muatUlangPemasukan();
});

inisialisasiPemasukan();