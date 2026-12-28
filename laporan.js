/* =====================================================================
   === BAGIAN 1: SUMBER DATA & STATUS HALAMAN (Supabase) ===
   Fungsi: Memuat data transaksi, posisi kas fisik, anggota, dan pembayaran
           iuran dari Supabase lewat window.SIK agar laporan saling terhubung.
   ===================================================================== */
const NAMA_BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const NAMA_BULAN_PENUH = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

let semuaTransaksi = [];
let posisiKas = { tunai: 0, bank: 0, catatan: "", updatedAt: "" };
let daftarAnggota = [];
let daftarBayar = [];

let sudahLogin = false;
let sedangMemuat = false;
let timerPesan = null;

/* =====================================================================
   === BAGIAN 2: FUNGSI BANTU (FORMATTER) ===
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
    if (!tahun || !bulan || !hari || !NAMA_BULAN_SINGKAT[bulan - 1]) return tanggalStr;
    return `${hari} ${NAMA_BULAN_SINGKAT[bulan - 1]} ${tahun}`;
}

function formatTanggalPanjang(tanggalStr) {
    if (!tanggalStr || !tanggalStr.includes("-")) return "-";
    const [tahun, bulan, hari] = tanggalStr.split("-").map(Number);
    if (!tahun || !bulan || !hari || !NAMA_BULAN_PENUH[bulan - 1]) return tanggalStr;
    return `${hari} ${NAMA_BULAN_PENUH[bulan - 1]} ${tahun}`;
}

function formatLabelBulan(keyBulan) {
    if (!keyBulan || !keyBulan.includes("-")) return keyBulan || "-";
    const [tahun, bulan] = keyBulan.split("-").map(Number);
    if (!tahun || !bulan || !NAMA_BULAN_PENUH[bulan - 1]) return keyBulan;
    return `${NAMA_BULAN_PENUH[bulan - 1]} ${tahun}`;
}

function formatWaktuUpdate(waktuStr) {
    if (!waktuStr) return "";
    const date = new Date(waktuStr);
    if (Number.isNaN(date.getTime())) return waktuStr;
    const hari = date.getDate();
    const bulan = NAMA_BULAN_SINGKAT[date.getMonth()];
    const tahun = date.getFullYear();
    const jam = String(date.getHours()).padStart(2, "0");
    const menit = String(date.getMinutes()).padStart(2, "0");
    return `${hari} ${bulan} ${tahun}, ${jam}:${menit}`;
}

function ambilTanggalHariIni() {
    const sekarang = new Date();
    const tahun = sekarang.getFullYear();
    const bulan = String(sekarang.getMonth() + 1).padStart(2, "0");
    const hari = String(sekarang.getDate()).padStart(2, "0");
    return `${tahun}-${bulan}-${hari}`;
}

function tampilkanPesan(teks, tipe) {
    const el = document.getElementById("pesan-laporan");
    if (timerPesan) clearTimeout(timerPesan);
    el.textContent = teks;
    el.className = `form-feedback ${tipe}`;
    timerPesan = setTimeout(() => {
        if (el.textContent === teks) {
            el.textContent = "";
            el.className = "form-feedback";
        }
    }, 3500);
}

function tampilkanStatusRincian(teks) {
    const tbody = document.getElementById("tabel-rincian");
    const tfoot = document.getElementById("tfoot-rincian");
    tbody.innerHTML = "";
    tfoot.innerHTML = "";
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.className = "empty-state";
    td.textContent = teks;
    tr.appendChild(td);
    tbody.appendChild(tr);
}

/* =====================================================================
   === BAGIAN 3: PERHITUNGAN DATA LAPORAN SESUAI FILTER ===
   ===================================================================== */
function ambilFilterAktif() {
    return {
        mode: document.getElementById("filter-mode").value,
        bulan: document.getElementById("filter-bulan").value,
        dari: document.getElementById("filter-dari").value,
        sampai: document.getElementById("filter-sampai").value,
        jenis: document.getElementById("filter-jenis").value
    };
}

function buatLabelPeriode(filter) {
    if (filter.mode === "bulan") {
        return filter.bulan ? formatLabelBulan(filter.bulan) : "Bulan belum dipilih";
    }
    if (filter.mode === "rentang") {
        if (filter.dari && filter.sampai) {
            return `${formatTanggal(filter.dari)} s/d ${formatTanggal(filter.sampai)}`;
        }
        if (filter.dari) return `Mulai ${formatTanggal(filter.dari)}`;
        if (filter.sampai) return `Hingga ${formatTanggal(filter.sampai)}`;
        return "Semua Tanggal";
    }
    return "Semua Waktu";
}

function buatSlugPeriode(filter) {
    if (filter.mode === "bulan" && filter.bulan) return filter.bulan;
    if (filter.mode === "rentang" && filter.dari && filter.sampai) return `${filter.dari}_sd_${filter.sampai}`;
    return "semua-waktu";
}

function hitungDataLaporan() {
    const filter = ambilFilterAktif();
    const semua = semuaTransaksi
        .slice()
        .sort((a, b) => {
            const bandingTgl = (a.tanggal || "").localeCompare(b.tanggal || "");
            if (bandingTgl !== 0) return bandingTgl;
            return (a.createdAt || a.id || "").localeCompare(b.createdAt || b.id || "");
        });

    let rentangValid = true;
    if (filter.mode === "rentang" && filter.dari && filter.sampai && filter.dari > filter.sampai) {
        rentangValid = false;
    }

    let saldoAwal = 0;
    const dalamPeriode = [];

    if (rentangValid) {
        semua.forEach((item) => {
            const tgl = item.tanggal || "";
            const nominal = Number(item.nominal) || 0;
            const efek = item.jenis === "Pemasukan" ? nominal : -nominal;

            if (filter.mode === "semua") {
                dalamPeriode.push(item);
            } else if (filter.mode === "bulan" && filter.bulan) {
                const keyItem = tgl.slice(0, 7);
                if (keyItem && keyItem < filter.bulan) {
                    saldoAwal += efek;
                } else if (keyItem === filter.bulan) {
                    dalamPeriode.push(item);
                }
            } else if (filter.mode === "rentang") {
                if (filter.dari && tgl && tgl < filter.dari) {
                    saldoAwal += efek;
                } else if ((!filter.dari || tgl >= filter.dari) && (!filter.sampai || tgl <= filter.sampai)) {
                    dalamPeriode.push(item);
                }
            }
        });
    }

    // Total arus kas keseluruhan dalam periode (untuk kartu & saldo akhir akurat)
    let totalMasuk = 0;
    let totalKeluar = 0;
    let jmlMasuk = 0;
    let jmlKeluar = 0;

    dalamPeriode.forEach((item) => {
        const nominal = Number(item.nominal) || 0;
        if (item.jenis === "Pemasukan") {
            totalMasuk += nominal;
            jmlMasuk += 1;
        } else if (item.jenis === "Pengeluaran") {
            totalKeluar += nominal;
            jmlKeluar += 1;
        }
    });

    const mutasiBersih = totalMasuk - totalKeluar;
    const saldoAkhir = saldoAwal + mutasiBersih;

    // Baris tabel rincian mengikuti dropdown filter jenis
    const rincianTabel = filter.jenis === "semua"
        ? dalamPeriode
        : dalamPeriode.filter((item) => item.jenis === filter.jenis);

    return {
        filter,
        rentangValid,
        labelPeriode: buatLabelPeriode(filter),
        saldoAwal,
        totalMasuk,
        totalKeluar,
        jmlMasuk,
        jmlKeluar,
        mutasiBersih,
        saldoAkhir,
        dalamPeriode,
        rincianTabel
    };
}

/* =====================================================================
   === BAGIAN 4: RENDER TABEL KATEGORI, IKHTISAR, & RINCIAN ===
   ===================================================================== */
function renderTabelKategori(idTbody, daftarTransaksi, jenisTarget, totalJenis) {
    const tbody = document.getElementById(idTbody);
    tbody.innerHTML = "";

    const rekap = {};
    daftarTransaksi
        .filter((item) => item.jenis === jenisTarget)
        .forEach((item) => {
            const kat = item.kategori || "Lainnya";
            if (!rekap[kat]) rekap[kat] = { jumlah: 0, total: 0 };
            rekap[kat].jumlah += 1;
            rekap[kat].total += Number(item.nominal) || 0;
        });

    const baris = Object.entries(rekap).sort((a, b) => b[1].total - a[1].total);

    if (baris.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 4;
        td.className = "empty-state";
        td.textContent = `Belum ada ${jenisTarget.toLowerCase()} pada periode ini.`;
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }

    baris.forEach(([kategori, info]) => {
        const tr = document.createElement("tr");

        const tdKat = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = "badge badge-kategori";
        badge.textContent = kategori;
        tdKat.appendChild(badge);

        const tdJml = document.createElement("td");
        tdJml.className = "text-center";
        tdJml.textContent = String(info.jumlah);

        const tdTotal = document.createElement("td");
        tdTotal.className = `text-right nominal ${jenisTarget === "Pemasukan" ? "positif" : "negatif"}`;
        tdTotal.textContent = formatRupiah(info.total);

        const tdPorsi = document.createElement("td");
        tdPorsi.className = "text-right";
        const persen = totalJenis > 0 ? (info.total / totalJenis) * 100 : 0;
        tdPorsi.textContent = `${persen.toFixed(1)}%`;

        tr.append(tdKat, tdJml, tdTotal, tdPorsi);
        tbody.appendChild(tr);
    });
}

function renderIkhtisarTambahan(data) {
    const elAwal = document.getElementById("info-saldo-awal");
    elAwal.textContent = formatRupiah(data.saldoAwal);
    elAwal.className = `ikhtisar-value ${data.saldoAwal < 0 ? "negatif" : ""}`;

    const elMutasi = document.getElementById("info-mutasi-bersih");
    const tandaMutasi = data.mutasiBersih > 0 ? "+ " : data.mutasiBersih < 0 ? "- " : "";
    elMutasi.textContent = `${tandaMutasi}${formatRupiah(Math.abs(data.mutasiBersih))}`;
    elMutasi.className = `ikhtisar-value ${data.mutasiBersih > 0 ? "positif" : data.mutasiBersih < 0 ? "negatif" : ""}`;

    const elAkhir = document.getElementById("info-saldo-akhir");
    elAkhir.textContent = formatRupiah(data.saldoAkhir);
    elAkhir.className = `ikhtisar-value ${data.saldoAkhir < 0 ? "negatif" : ""}`;

    // Info Iuran Anggota (terhubung bila mode Per Bulan atau menampilkan total anggota)
    const labelIuran = document.getElementById("info-iuran-label");
    const nilaiIuran = document.getElementById("info-iuran-nilai");

    if (data.filter.mode === "bulan" && data.filter.bulan) {
        labelIuran.textContent = `Iuran ${formatLabelBulan(data.filter.bulan)}`;
        if (daftarAnggota.length === 0) {
            nilaiIuran.textContent = "Belum ada anggota";
        } else {
            const setAnggota = new Set(daftarAnggota.map((a) => a.id));
            const lunasBulan = new Set(
                daftarBayar
                    .filter((b) => b.periode === data.filter.bulan && setAnggota.has(b.anggotaId))
                    .map((b) => b.anggotaId)
            ).size;
            nilaiIuran.textContent = `${lunasBulan} / ${daftarAnggota.length} lunas`;
        }
    } else {
        labelIuran.textContent = "Anggota Terdaftar";
        nilaiIuran.textContent = daftarAnggota.length > 0 ? `${daftarAnggota.length} anggota` : "Belum ada";
    }

    // Info Rekonsiliasi Kas Fisik Terakhir
    const elKasFisik = document.getElementById("info-kas-fisik");
    const elKasSub = document.getElementById("info-kas-fisik-sub");

    if (posisiKas.updatedAt) {
        const totalFisik = posisiKas.tunai + posisiKas.bank;
        const waktuRapi = formatWaktuUpdate(posisiKas.updatedAt);
        elKasFisik.textContent = `${formatRupiah(totalFisik)} (Tunai ${formatRupiah(posisiKas.tunai)} + Bank ${formatRupiah(posisiKas.bank)})`;
        elKasSub.textContent = posisiKas.catatan
            ? `Dicek ${waktuRapi} • ${posisiKas.catatan}`
            : `Terakhir dicek: ${waktuRapi}`;
    } else {
        elKasFisik.textContent = "Belum dicatat";
        elKasSub.textContent = "Isi pengecekan kas tunai & rekening di menu Manajemen Kas.";
    }
}

function renderBarisFooter(tfoot, label, teksNilai, kelasNilai, isGrandTotal) {
    const tr = document.createElement("tr");
    if (isGrandTotal) tr.className = "grand-total";

    const tdLabel = document.createElement("td");
    tdLabel.colSpan = 5;
    tdLabel.className = "text-right";
    tdLabel.textContent = label;

    const tdNilai = document.createElement("td");
    tdNilai.className = `text-right nominal ${kelasNilai || ""}`;
    tdNilai.textContent = teksNilai;

    tr.append(tdLabel, tdNilai);
    tfoot.appendChild(tr);
}

function perbaruiTanggalCetak() {
    const sekarang = new Date();
    const tgl = ambilTanggalHariIni();
    const jam = `${String(sekarang.getHours()).padStart(2, "0")}:${String(sekarang.getMinutes()).padStart(2, "0")}`;
    document.getElementById("print-tanggal-cetak").textContent = `Dicetak: ${formatTanggalPanjang(tgl)}, ${jam}`;
    document.getElementById("print-ttd-tanggal").textContent = formatTanggalPanjang(tgl);
}

function renderLaporan() {
    const data = hitungDataLaporan();

    // Header cetak
    document.getElementById("print-periode").textContent =
        data.filter.jenis === "semua"
            ? `Periode: ${data.labelPeriode}`
            : `Periode: ${data.labelPeriode} (Rincian: ${data.filter.jenis})`;
    perbaruiTanggalCetak();

    if (!data.rentangValid) {
        tampilkanPesan("Tanggal 'Dari' tidak boleh lebih besar dari tanggal 'Sampai'.", "error");
    }

    // 3 Kartu ringkasan
    document.getElementById("lap-total-masuk").textContent = formatRupiah(data.totalMasuk);
    document.getElementById("lap-note-masuk").textContent = `${data.jmlMasuk} transaksi masuk`;

    document.getElementById("lap-total-keluar").textContent = formatRupiah(data.totalKeluar);
    document.getElementById("lap-note-keluar").textContent = `${data.jmlKeluar} transaksi keluar`;

    const elSelisih = document.getElementById("lap-selisih");
    const tanda = data.mutasiBersih > 0 ? "+ " : data.mutasiBersih < 0 ? "- " : "";
    elSelisih.textContent = `${tanda}${formatRupiah(Math.abs(data.mutasiBersih))}`;
    elSelisih.className = `card-value ${data.mutasiBersih > 0 ? "positif" : data.mutasiBersih < 0 ? "negatif" : ""}`;
    document.getElementById("lap-note-saldo").textContent =
        data.mutasiBersih > 0
            ? "Surplus pada periode ini"
            : data.mutasiBersih < 0
                ? "Defisit pada periode ini"
                : "Seimbang (Rp 0)";

    // Rekap kategori
    renderTabelKategori("tabel-kat-masuk", data.dalamPeriode, "Pemasukan", data.totalMasuk);
    renderTabelKategori("tabel-kat-keluar", data.dalamPeriode, "Pengeluaran", data.totalKeluar);

    // Ikhtisar saldo & info tambahan
    renderIkhtisarTambahan(data);

    // Tabel rincian transaksi
    document.getElementById("judul-rincian").textContent = `Rincian Transaksi (${data.labelPeriode})`;
    document.getElementById("jumlah-rincian").textContent =
        data.rincianTabel.length === 0
            ? "Tidak ada transaksi untuk ditampilkan"
            : data.filter.jenis === "semua"
                ? `Menampilkan ${data.rincianTabel.length} transaksi (urut kronologis)`
                : `Menampilkan ${data.rincianTabel.length} transaksi ${data.filter.jenis} (kartu & saldo akhir tetap menghitung seluruh arus kas)`;

    const tbody = document.getElementById("tabel-rincian");
    const tfoot = document.getElementById("tfoot-rincian");
    tbody.innerHTML = "";
    tfoot.innerHTML = "";

    if (data.rincianTabel.length === 0) {
        tampilkanStatusRincian(
            data.rentangValid
                ? "Belum ada transaksi pada periode atau filter yang dipilih."
                : "Perbaiki rentang tanggal terlebih dahulu."
        );
    } else {
        let subtotalFilter = 0;
        data.rincianTabel.forEach((item) => {
            const isMasuk = item.jenis === "Pemasukan";
            const nominal = Number(item.nominal) || 0;
            subtotalFilter += nominal;

            const tr = document.createElement("tr");

            const tdTgl = document.createElement("td");
            tdTgl.textContent = formatTanggal(item.tanggal);

            const tdNama = document.createElement("td");
            tdNama.textContent = item.nama || "-";

            const tdKet = document.createElement("td");
            tdKet.textContent = item.keterangan || "-";

            const tdKat = document.createElement("td");
            const badgeKat = document.createElement("span");
            badgeKat.className = "badge badge-kategori";
            badgeKat.textContent = item.kategori || "Lainnya";
            tdKat.appendChild(badgeKat);

            const tdJenis = document.createElement("td");
            const badgeJenis = document.createElement("span");
            badgeJenis.className = isMasuk ? "badge badge-masuk" : "badge badge-keluar";
            badgeJenis.textContent = item.jenis;
            tdJenis.appendChild(badgeJenis);

            const tdNominal = document.createElement("td");
            tdNominal.className = `text-right nominal ${isMasuk ? "positif" : "negatif"}`;
            tdNominal.textContent = `${isMasuk ? "+" : "-"} ${formatRupiah(nominal)}`;

            tr.append(tdTgl, tdNama, tdKet, tdKat, tdJenis, tdNominal);
            tbody.appendChild(tr);
        });

        // Footer total akurat sesuai kondisi filter jenis
        if (data.filter.jenis === "semua") {
            if (data.filter.mode !== "semua") {
                renderBarisFooter(tfoot, "Saldo Awal (Sebelum Periode)", formatRupiah(data.saldoAwal), data.saldoAwal < 0 ? "negatif" : "", false);
            }
            renderBarisFooter(tfoot, "Total Pemasukan Periode", `+ ${formatRupiah(data.totalMasuk)}`, "positif", false);
            renderBarisFooter(tfoot, "Total Pengeluaran Periode", `- ${formatRupiah(data.totalKeluar)}`, "negatif", false);
            renderBarisFooter(tfoot, "Saldo Akhir s/d Periode", formatRupiah(data.saldoAkhir), data.saldoAkhir < 0 ? "negatif" : "", true);
        } else {
            const isMasukFilter = data.filter.jenis === "Pemasukan";
            renderBarisFooter(
                tfoot,
                `Total ${data.filter.jenis} Sesuai Filter`,
                `${isMasukFilter ? "+" : "-"} ${formatRupiah(subtotalFilter)}`,
                isMasukFilter ? "positif" : "negatif",
                true
            );
        }
    }
}

/* =====================================================================
   === BAGIAN 5: EKSPOR CSV & CETAK PDF ===
   ===================================================================== */
function escapeCSV(nilai) {
    const teks = String(nilai ?? "");
    if (teks.includes(",") || teks.includes('"') || teks.includes("\n") || teks.includes("\r")) {
        return `"${teks.replace(/"/g, '""')}"`;
    }
    return teks;
}

function unduhCSV() {
    if (!sudahLogin || sedangMemuat) return;
    const data = hitungDataLaporan();

    if (!data.rentangValid) {
        tampilkanPesan("Perbaiki rentang tanggal sebelum mengunduh CSV.", "error");
        return;
    }

    if (data.rincianTabel.length === 0) {
        tampilkanPesan("Tidak ada transaksi untuk diekspor pada periode ini.", "error");
        return;
    }

    const header = ["Tanggal", "Nama", "Keterangan", "Kategori", "Jenis", "Nominal (Rp)"];
    const barisData = data.rincianTabel.map((item) => [
        item.tanggal || "",
        item.nama || "-",
        item.keterangan || "-",
        item.kategori || "Lainnya",
        item.jenis || "",
        Number(item.nominal) || 0
    ]);

    // Tambahkan baris ringkasan di bawah CSV
    barisData.push([]);
    if (data.filter.jenis === "semua") {
        barisData.push(["", "", "", "", "Saldo Awal", data.saldoAwal]);
        barisData.push(["", "", "", "", "Total Pemasukan", data.totalMasuk]);
        barisData.push(["", "", "", "", "Total Pengeluaran", data.totalKeluar]);
        barisData.push(["", "", "", "", "Saldo Akhir", data.saldoAkhir]);
    } else {
        const totalJenis = data.filter.jenis === "Pemasukan" ? data.totalMasuk : data.totalKeluar;
        barisData.push(["", "", "", "", `Total ${data.filter.jenis}`, totalJenis]);
    }

    const isiCSV = [header, ...barisData]
        .map((baris) => baris.map(escapeCSV).join(","))
        .join("\r\n");

    // Tambahkan BOM UTF-8 (\uFEFF) agar terbaca rapi di Excel
    const blob = new Blob(["\uFEFF" + isiCSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-sikeuangan-${buatSlugPeriode(data.filter)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    tampilkanPesan("File CSV berhasil diunduh!", "sukses");
}

function cetakPDF() {
    if (!sudahLogin || sedangMemuat) return;
    perbaruiTanggalCetak();
    window.print();
}

/* =====================================================================
   === BAGIAN 6: MUAT DATA SUPABASE & INISIALISASI ===
   ===================================================================== */
function perbaruiTampilanFilter() {
    const mode = document.getElementById("filter-mode").value;
    document.getElementById("wrap-bulan").classList.toggle("lap-hidden", mode !== "bulan");
    document.getElementById("wrap-rentang").classList.toggle("lap-hidden", mode !== "rentang");
}

async function muatUlangLaporan() {
    if (!sudahLogin || sedangMemuat) return;
    sedangMemuat = true;

    const infoRincian = document.getElementById("jumlah-rincian");
    infoRincian.textContent = "Memuat data dari Supabase...";
    if (semuaTransaksi.length === 0) {
        tampilkanStatusRincian("Memuat data laporan...");
    }

    try {
        const [transaksi, posisi, anggota, bayar] = await Promise.all([
            window.SIK.fetchAllTransaksi(),
            window.SIK.fetchKasPosisi(),
            window.SIK.fetchAnggota(),
            window.SIK.fetchIuranBayar()
        ]);

        semuaTransaksi = transaksi;
        posisiKas = posisi;
        daftarAnggota = anggota;
        daftarBayar = bayar;

        renderLaporan();
    } catch (error) {
        console.error("Gagal memuat laporan dari Supabase:", error);
        infoRincian.textContent = "Gagal memuat data dari Supabase";
        tampilkanStatusRincian(error?.message || "Tidak bisa mengambil data. Periksa koneksi internet.");
    } finally {
        sedangMemuat = false;
    }
}

async function inisialisasiLaporan() {
    const hariIni = ambilTanggalHariIni();
    document.getElementById("filter-bulan").value = hariIni.slice(0, 7);
    document.getElementById("filter-dari").value = `${hariIni.slice(0, 7)}-01`;
    document.getElementById("filter-sampai").value = hariIni;
    perbaruiTampilanFilter();

    if (typeof window.SIK === "undefined") {
        document.getElementById("jumlah-rincian").textContent = "Konfigurasi Supabase belum dimuat";
        tampilkanStatusRincian("Pastikan file supabase-config.js berada di folder yang sama.");
        return;
    }

    try {
        document.getElementById("jumlah-rincian").textContent = "Memeriksa sesi login...";
        const session = await window.SIK.requireAuth();
        if (!session) return; // Belum login -> otomatis diarahkan ke login.html

        sudahLogin = true;
        await muatUlangLaporan();
    } catch (error) {
        console.error("Gagal memeriksa sesi login:", error);
        document.getElementById("jumlah-rincian").textContent = "Gagal memeriksa sesi login";
        tampilkanStatusRincian(error?.message || "Terjadi kendala saat menghubungkan ke Supabase.");
    }
}

document.getElementById("filter-mode").addEventListener("change", () => {
    perbaruiTampilanFilter();
    if (sudahLogin && !sedangMemuat) renderLaporan();
});
document.getElementById("filter-bulan").addEventListener("change", () => {
    if (sudahLogin && !sedangMemuat) renderLaporan();
});
document.getElementById("filter-dari").addEventListener("change", () => {
    if (sudahLogin && !sedangMemuat) renderLaporan();
});
document.getElementById("filter-sampai").addEventListener("change", () => {
    if (sudahLogin && !sedangMemuat) renderLaporan();
});
document.getElementById("filter-jenis").addEventListener("change", () => {
    if (sudahLogin && !sedangMemuat) renderLaporan();
});
document.getElementById("btn-cetak").addEventListener("click", cetakPDF);
document.getElementById("btn-csv").addEventListener("click", unduhCSV);

// Sinkronisasi ulang saat kembali ke tab ini
window.addEventListener("pageshow", (event) => {
    if (event.persisted && sudahLogin) muatUlangLaporan();
});
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && sudahLogin) muatUlangLaporan();
});

inisialisasiLaporan();