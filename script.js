/* =====================================================================
   === BAGIAN 1: SUMBER DATA TRANSAKSI (localStorage) ===
   Fungsi: Membaca seluruh data masuk & keluar dari "laci" yang sama
           dengan pemasukan.js dan pengeluaran.js (simko_transaksi).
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

let transaksiData = ambilSemuaTransaksi();

// Menyimpan instance Chart agar aman digambar ulang saat data berubah
let chartArusKas = null;
let chartPengeluaran = null;

/* =====================================================================
   === BAGIAN 2: FUNGSI BANTU (FORMATTER) ===
   Fungsi: Mengubah angka mentah menjadi format Rupiah & format tanggal rapi.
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
    if (!tanggalStr || !tanggalStr.includes("-")) return "-";
    const [tahun, bulan, hari] = tanggalStr.split("-").map(Number);
    const namaBulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    if (!tahun || !bulan || !hari || !namaBulan[bulan - 1]) return tanggalStr;
    return `${hari} ${namaBulan[bulan - 1]} ${tahun}`;
}

/* =====================================================================
   === BAGIAN 3: PERHITUNGAN 3 KARTU RINGKASAN ===
   Fungsi: Menjumlahkan pemasukan, pengeluaran, dan saldo akhir.
   ===================================================================== */
function renderKartuRingkasan() {
    let totalMasukSemua = 0;
    let totalKeluarSemua = 0;
    let masukBulanIni = 0;
    let keluarBulanIni = 0;

    transaksiData.forEach((item) => {
        const nominal = Number(item.nominal) || 0;
        const tanggal = item.tanggal || "";

        if (item.jenis === "Pemasukan") {
            totalMasukSemua += nominal;
            if (tanggal.startsWith(BULAN_INI)) masukBulanIni += nominal;
        } else if (item.jenis === "Pengeluaran") {
            totalKeluarSemua += nominal;
            if (tanggal.startsWith(BULAN_INI)) keluarBulanIni += nominal;
        }
    });

    const saldoKas = totalMasukSemua - totalKeluarSemua;

    const elemenSaldo = document.getElementById("total-saldo");
    elemenSaldo.textContent = formatRupiah(saldoKas);
    elemenSaldo.className = saldoKas < 0 ? "card-value negatif" : "card-value";

    const elemenCatatan = document.getElementById("catatan-saldo");
    if (elemenCatatan) {
        if (saldoKas < 0) {
            elemenCatatan.textContent = "Saldo defisit, perlu evaluasi";
            elemenCatatan.className = "card-note negatif";
        } else {
            elemenCatatan.textContent = "Kas aman & terkendali";
            elemenCatatan.className = "card-note positif";
        }
    }

    document.getElementById("total-pemasukan").textContent = `+ ${formatRupiah(masukBulanIni)}`;
    document.getElementById("total-pengeluaran").textContent = `- ${formatRupiah(keluarBulanIni)}`;
}

/* =====================================================================
   === BAGIAN 4: GRAFIK BATANG (ARUS KAS 6 BULAN) ===
   Fungsi: Menggambar perbandingan pemasukan & pengeluaran Jul - Des 2026.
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
            .filter((t) => (t.tanggal || "").startsWith(b.key) && t.jenis === "Pemasukan")
            .reduce((total, t) => total + (Number(t.nominal) || 0), 0)
    );

    const dataPengeluaran = daftarBulan.map((b) =>
        transaksiData
            .filter((t) => (t.tanggal || "").startsWith(b.key) && t.jenis === "Pengeluaran")
            .reduce((total, t) => total + (Number(t.nominal) || 0), 0)
    );

    // Hapus grafik lama sebelum menggambar ulang agar tidak menumpuk
    if (chartArusKas) chartArusKas.destroy();

    const ctx = document.getElementById("grafikArusKas");
    chartArusKas = new Chart(ctx, {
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
                    suggestedMax: 1000000,
                    ticks: {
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
   Fungsi: Menampilkan porsi pengeluaran per kategori (hingga 6 warna berbeda).
   ===================================================================== */
function renderGrafikPengeluaran() {
    const perKategori = {};

    transaksiData
        .filter((t) => t.jenis === "Pengeluaran")
        .forEach((t) => {
            const nominal = Number(t.nominal) || 0;
            if (nominal > 0) {
                const kategori = t.kategori || "Lainnya";
                perKategori[kategori] = (perKategori[kategori] || 0) + nominal;
            }
        });

    const labels = Object.keys(perKategori);
    const values = Object.values(perKategori);
    const totalPengeluaran = values.reduce((total, val) => total + val, 0);
    const adaData = totalPengeluaran > 0;

    const chartLabels = adaData ? labels : ["Belum ada pengeluaran"];
    const chartValues = adaData ? values : [1];
    const chartColors = adaData
        ? ["#0f172a", "#10b981", "#f59e0b", "#3b82f6", "#ef4444", "#8b5cf6"]
        : ["#e2e8f0"];

    if (chartPengeluaran) chartPengeluaran.destroy();

    const ctx = document.getElementById("grafikPengeluaran");
    chartPengeluaran = new Chart(ctx, {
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
   Fungsi: Menampilkan baris transaksi gabungan sesuai pencarian & filter.
   ===================================================================== */
function renderTabel() {
    const kataKunci = document.getElementById("cari-transaksi").value.trim().toLowerCase();
    const jenisDipilih = document.getElementById("filter-jenis").value;
    const bulanDipilih = document.getElementById("filter-bulan").value;

    const hasilFilter = transaksiData
        .filter((item) => {
            const cocokTeks =
                (item.nama || "").toLowerCase().includes(kataKunci) ||
                (item.keterangan || "").toLowerCase().includes(kataKunci) ||
                (item.kategori || "").toLowerCase().includes(kataKunci);
            const cocokJenis = jenisDipilih === "semua" || item.jenis === jenisDipilih;
            const cocokBulan = bulanDipilih === "semua" || (item.tanggal || "").startsWith(bulanDipilih);
            return cocokTeks && cocokJenis && cocokBulan;
        })
        .sort((a, b) => (b.tanggal || "").localeCompare(a.tanggal || ""));

    const tbody = document.getElementById("tabel-transaksi");
    tbody.innerHTML = "";

    document.getElementById("jumlah-transaksi").textContent =
        transaksiData.length === 0
            ? "Belum ada data transaksi"
            : `Menampilkan ${hasilFilter.length} dari ${transaksiData.length} transaksi`;

    if (hasilFilter.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 6; // 6 kolom: Tanggal, Nama, Keterangan, Kategori, Jenis, Nominal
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

        // Menampilkan nama penyetor / pelaku (tanda "-" untuk data lama tanpa nama)
        const tdNama = document.createElement("td");
        tdNama.textContent = item.nama || "-";

        const tdKeterangan = document.createElement("td");
        tdKeterangan.textContent = item.keterangan || "-";

        const tdKategori = document.createElement("td");
        const badgeKategori = document.createElement("span");
        badgeKategori.className = "badge badge-kategori";
        badgeKategori.textContent = item.kategori || "Lainnya";
        tdKategori.appendChild(badgeKategori);

        const tdJenis = document.createElement("td");
        const badgeJenis = document.createElement("span");
        const isMasuk = item.jenis === "Pemasukan";
        badgeJenis.className = isMasuk ? "badge badge-masuk" : "badge badge-keluar";
        badgeJenis.textContent = item.jenis;
        tdJenis.appendChild(badgeJenis);

        const tdNominal = document.createElement("td");
        tdNominal.className = `text-right nominal ${isMasuk ? "positif" : "negatif"}`;
        tdNominal.textContent = `${isMasuk ? "+" : "-"} ${formatRupiah(Number(item.nominal) || 0)}`;

        tr.append(tdTanggal, tdNama, tdKeterangan, tdKategori, tdJenis, tdNominal);
        tbody.appendChild(tr);
    });
}

/* =====================================================================
   === BAGIAN 7: MENJALANKAN FUNGSI & MENGAKTIFKAN INTERAKSI ===
   Fungsi: Memuat seluruh tampilan dan menjaga data tetap sinkron.
   ===================================================================== */
function muatUlangDashboard() {
    transaksiData = ambilSemuaTransaksi();
    renderKartuRingkasan();
    renderTabel();

    if (typeof Chart !== "undefined") {
        renderGrafikArusKas();
        renderGrafikPengeluaran();
    }
}

muatUlangDashboard();

document.getElementById("cari-transaksi").addEventListener("input", renderTabel);
document.getElementById("filter-jenis").addEventListener("change", renderTabel);
document.getElementById("filter-bulan").addEventListener("change", renderTabel);

// Sinkronisasi otomatis saat kembali dari cache browser atau ada input dari tab lain
window.addEventListener("pageshow", (event) => {
    if (event.persisted) muatUlangDashboard();
});
window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) muatUlangDashboard();
});