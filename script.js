/* =====================================================================
   === BAGIAN 1: SUMBER DATA TRANSAKSI (KOSONG) ===
   Fungsi: Wadah penyimpanan data transaksi yang sengaja dikosongkan.
   Nanti saat ada data baru masuk, isi ke dalam kurung siku [ ] ini.
   Contoh format satu data:
   { tanggal: "2026-12-26", keterangan: "Iuran Anggota", kategori: "Iuran", jenis: "Pemasukan", nominal: 500000 }
   ===================================================================== */
const transaksiData = [];

// Penanda bulan berjalan yang dipakai untuk menghitung kartu "Bulan Ini"
const BULAN_INI = "2026-12";

/* =====================================================================
   === BAGIAN 2: FUNGSI BANTU (FORMATTER) ===
   Fungsi: Mengubah angka mentah menjadi format Rupiah & format tanggal rapi.
   ===================================================================== */

// Mengubah angka seperti 1500000 menjadi "Rp 1.500.000" (0 menjadi "Rp 0")
function formatRupiah(angka) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0, // Menghilangkan ",00" di belakang angka
        maximumFractionDigits: 0
    }).format(angka);
}

// Mengubah tanggal "2026-12-26" menjadi "26 Des 2026"
function formatTanggal(tanggalStr) {
    const [tahun, bulan, hari] = tanggalStr.split("-").map(Number);
    const namaBulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    return `${hari} ${namaBulan[bulan - 1]} ${tahun}`;
}

/* =====================================================================
   === BAGIAN 3: PERHITUNGAN 3 KARTU RINGKASAN ===
   Fungsi: Menjumlahkan pemasukan, pengeluaran, dan saldo akhir.
   Saat data masih kosong, ketiga kartu otomatis menampilkan Rp 0.
   ===================================================================== */
function renderKartuRingkasan() {
    let totalMasukSemua = 0;
    let totalKeluarSemua = 0;
    let masukBulanIni = 0;
    let keluarBulanIni = 0;

    transaksiData.forEach((item) => {
        if (item.jenis === "Pemasukan") {
            totalMasukSemua += item.nominal;
            if (item.tanggal.startsWith(BULAN_INI)) masukBulanIni += item.nominal;
        } else {
            totalKeluarSemua += item.nominal;
            if (item.tanggal.startsWith(BULAN_INI)) keluarBulanIni += item.nominal;
        }
    });

    const saldoKas = totalMasukSemua - totalKeluarSemua;

    document.getElementById("total-saldo").textContent = formatRupiah(saldoKas);
    document.getElementById("total-pemasukan").textContent = `+ ${formatRupiah(masukBulanIni)}`;
    document.getElementById("total-pengeluaran").textContent = `- ${formatRupiah(keluarBulanIni)}`;
}

/* =====================================================================
   === BAGIAN 4: GRAFIK BATANG (ARUS KAS 6 BULAN) ===
   Fungsi: Menggambar perbandingan pemasukan & pengeluaran Jul - Des 2026.
   Saat data kosong, sumbu grafik tetap tampil rapi dari Rp 0 - Rp 1 jt.
   ===================================================================== */
function renderGrafikArusKas() {
    const daftarBulan = [
        { key: "2026-07", label: "Jul" },
        { key: "2026-08", label: "Agu" },
        { key: "2026-09", label: "Sep" },
        { key: "2026-10", label: "Okt" },
        { key: "2026-11", label: "Nov" },
        { key: "2026-12", label: "Des" }
    ];

    const dataPemasukan = daftarBulan.map((b) =>
        transaksiData
            .filter((t) => t.tanggal.startsWith(b.key) && t.jenis === "Pemasukan")
            .reduce((total, t) => total + t.nominal, 0)
    );

    const dataPengeluaran = daftarBulan.map((b) =>
        transaksiData
            .filter((t) => t.tanggal.startsWith(b.key) && t.jenis === "Pengeluaran")
            .reduce((total, t) => total + t.nominal, 0)
    );

    const ctx = document.getElementById("grafikArusKas");
    new Chart(ctx, {
        type: "bar",
        data: {
            labels: daftarBulan.map((b) => b.label),
            datasets: [
                {
                    label: "Pemasukan",
                    data: dataPemasukan,
                    backgroundColor: "#10b981", // Hijau zamrud
                    borderRadius: 6
                },
                {
                    label: "Pengeluaran",
                    data: dataPengeluaran,
                    backgroundColor: "#0f172a", // Biru gelap (navy)
                    borderRadius: 6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                tooltip: {
                    callbacks: {
                        label: (context) => `${context.dataset.label}: ${formatRupiah(context.parsed.y)}`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    suggestedMax: 1000000, // Menjaga skala awal rapi saat seluruh data masih 0
                    ticks: {
                        // Format otomatis: ribuan ditulis "rb", jutaan ditulis "jt"
                        callback: (value) => {
                            if (value === 0) return "Rp 0";
                            if (value < 1000000) return `Rp ${(value / 1000).toLocaleString("id-ID")} rb`;
                            return `Rp ${(value / 1000000).toLocaleString("id-ID")} jt`;
                        }
                    }
                }
            }
        }
    });
}

/* =====================================================================
   === BAGIAN 5: GRAFIK DONAT (KOMPOSISI PENGELUARAN) ===
   Fungsi: Menampilkan porsi pengeluaran per kategori.
   Saat data kosong, menampilkan cincin abu-abu agar tidak tampak blank putih.
   ===================================================================== */
function renderGrafikPengeluaran() {
    const perKategori = {};

    transaksiData
        .filter((t) => t.jenis === "Pengeluaran")
        .forEach((t) => {
            perKategori[t.kategori] = (perKategori[t.kategori] || 0) + t.nominal;
        });

    const labels = Object.keys(perKategori);
    const values = Object.values(perKategori);
    const totalPengeluaran = values.reduce((total, val) => total + val, 0);
    const adaData = values.length > 0; // Bernilai false jika belum ada pengeluaran

    // Jika belum ada data, pakai satu irisan abu-abu netral sebagai penanda kosong
    const chartLabels = adaData ? labels : ["Belum ada pengeluaran"];
    const chartValues = adaData ? values : [1];
    const chartColors = adaData
        ? ["#0f172a", "#10b981", "#f59e0b", "#3b82f6", "#ef4444"]
        : ["#e2e8f0"];

    const ctx = document.getElementById("grafikPengeluaran");
    new Chart(ctx, {
        type: "doughnut",
        data: {
            labels: chartLabels,
            datasets: [
                {
                    data: chartValues,
                    backgroundColor: chartColors,
                    borderWidth: 2,
                    borderColor: "#ffffff"
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "62%",
            plugins: {
                legend: {
                    position: "bottom"
                },
                tooltip: {
                    callbacks: {
                        // Mencegah error pembagian dengan 0 (NaN) ketika data masih kosong
                        label: (context) => {
                            if (!adaData) return "Belum ada data pengeluaran";
                            const nilai = context.parsed;
                            const persen = ((nilai / totalPengeluaran) * 100).toFixed(1);
                            return `${context.label}: ${formatRupiah(nilai)} (${persen}%)`;
                        }
                    }
                }
            }
        }
    });
}

/* =====================================================================
   === BAGIAN 6: TABEL RIWAYAT TRANSAKSI & FILTER ===
   Fungsi: Menampilkan baris transaksi sesuai pencarian & filter.
   Membedakan pesan saat data memang masih kosong vs saat filter tidak cocok.
   ===================================================================== */
function renderTabel() {
    const kataKunci = document.getElementById("cari-transaksi").value.trim().toLowerCase();
    const jenisDipilih = document.getElementById("filter-jenis").value;
    const bulanDipilih = document.getElementById("filter-bulan").value;

    const hasilFilter = transaksiData
        .filter((item) => {
            const cocokTeks =
                item.keterangan.toLowerCase().includes(kataKunci) ||
                item.kategori.toLowerCase().includes(kataKunci);
            const cocokJenis = jenisDipilih === "semua" || item.jenis === jenisDipilih;
            const cocokBulan = bulanDipilih === "semua" || item.tanggal.startsWith(bulanDipilih);
            return cocokTeks && cocokJenis && cocokBulan;
        })
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal));

    const tbody = document.getElementById("tabel-transaksi");
    tbody.innerHTML = "";

    // Ubah teks jumlah data sesuai kondisi
    document.getElementById("jumlah-transaksi").textContent =
        transaksiData.length === 0
            ? "Belum ada data transaksi"
            : `Menampilkan ${hasilFilter.length} dari ${transaksiData.length} transaksi`;

    // Jika tidak ada baris untuk ditampilkan
    if (hasilFilter.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 5;
        td.className = "empty-state";
        td.textContent =
            transaksiData.length === 0
                ? "Belum ada transaksi. Data akan muncul di sini setelah ada input."
                : "Tidak ada transaksi yang cocok dengan filter.";
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }

    hasilFilter.forEach((item) => {
        const tr = document.createElement("tr");

        const tdTanggal = document.createElement("td");
        tdTanggal.textContent = formatTanggal(item.tanggal);

        const tdKeterangan = document.createElement("td");
        tdKeterangan.textContent = item.keterangan;

        const tdKategori = document.createElement("td");
        const badgeKategori = document.createElement("span");
        badgeKategori.className = "badge badge-kategori";
        badgeKategori.textContent = item.kategori;
        tdKategori.appendChild(badgeKategori);

        const tdJenis = document.createElement("td");
        const badgeJenis = document.createElement("span");
        badgeJenis.className = item.jenis === "Pemasukan" ? "badge badge-masuk" : "badge badge-keluar";
        badgeJenis.textContent = item.jenis;
        tdJenis.appendChild(badgeJenis);

        const tdNominal = document.createElement("td");
        const isMasuk = item.jenis === "Pemasukan";
        tdNominal.className = `text-right nominal ${isMasuk ? "positif" : "negatif"}`;
        tdNominal.textContent = `${isMasuk ? "+" : "-"} ${formatRupiah(item.nominal)}`;

        tr.append(tdTanggal, tdKeterangan, tdKategori, tdJenis, tdNominal);
        tbody.appendChild(tr);
    });
}

/* =====================================================================
   === BAGIAN 7: MENJALANKAN FUNGSI & MENGAKTIFKAN INTERAKSI ===
   Fungsi: Menjalankan semua bagian di atas saat halaman dibuka.
   ===================================================================== */
renderKartuRingkasan();
renderTabel();

if (typeof Chart !== "undefined") {
    renderGrafikArusKas();
    renderGrafikPengeluaran();
}

document.getElementById("cari-transaksi").addEventListener("input", renderTabel);
document.getElementById("filter-jenis").addEventListener("change", renderTabel);
document.getElementById("filter-bulan").addEventListener("change", renderTabel);