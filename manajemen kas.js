/* =====================================================================
   === BAGIAN 1: DATA & STATUS HALAMAN (Supabase) ===
   Fungsi: Menyimpan sementara data transaksi, posisi kas, dan target kas
           yang diambil dari Supabase lewat window.SIK.
   ===================================================================== */
const NAMA_BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const NAMA_BULAN_PENUH = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

let semuaTransaksi = [];
let posisiKas = { tunai: 0, bank: 0, catatan: "", updatedAt: "" };
let targetKasData = { targetKas: 0, saldoMinimum: 0 };

let sudahLogin = false;
let sedangMemuat = false;
let sedangMenyimpan = false;
const timerPesanMap = {};

/* =====================================================================
   === BAGIAN 2: FUNGSI BANTU (FORMATTER & STATUS TABEL) ===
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

function formatLabelBulan(keyBulan) {
    if (!keyBulan || !keyBulan.includes("-")) return keyBulan;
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

function isiTanggalHariIni() {
    const sekarang = new Date();
    const tahun = sekarang.getFullYear();
    const bulan = String(sekarang.getMonth() + 1).padStart(2, "0");
    const hari = String(sekarang.getDate()).padStart(2, "0");
    document.getElementById("input-tanggal").value = `${tahun}-${bulan}-${hari}`;
}

function tampilkanPesan(idElemen, teks, tipe) {
    const elemen = document.getElementById(idElemen);
    if (!elemen) return;
    if (timerPesanMap[idElemen]) clearTimeout(timerPesanMap[idElemen]);
    elemen.textContent = teks;
    elemen.className = `form-feedback ${tipe}`;
    timerPesanMap[idElemen] = setTimeout(() => {
        if (elemen.textContent === teks) {
            elemen.textContent = "";
            elemen.className = "form-feedback";
        }
    }, 4000);
}

function tampilkanStatusBukuKas(teks) {
    const tbody = document.getElementById("tabel-buku-kas");
    tbody.innerHTML = "";
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.className = "empty-state";
    td.textContent = teks;
    tr.appendChild(td);
    tbody.appendChild(tr);
}

function hitungSaldoSistem(daftarTransaksi) {
    return daftarTransaksi.reduce((saldo, item) => {
        const nominal = Number(item.nominal) || 0;
        return item.jenis === "Pemasukan" ? saldo + nominal : saldo - nominal;
    }, 0);
}

/* =====================================================================
   === BAGIAN 3: RENDER KARTU, REKONSILIASI, DAN TARGET ===
   ===================================================================== */
function perbaruiPreviewRekonsiliasi(saldoSistem, sudahTersimpan) {
    const rawTunai = document.getElementById("input-tunai").value;
    const rawBank = document.getElementById("input-bank").value;
    const tunai = Number(rawTunai) || 0;
    const bank = Number(rawBank) || 0;
    const totalFisik = tunai + bank;
    const selisih = totalFisik - saldoSistem;

    document.getElementById("rekon-sistem").textContent = formatRupiah(saldoSistem);
    document.getElementById("rekon-fisik").textContent = formatRupiah(totalFisik);

    const elemenSelisih = document.getElementById("rekon-selisih");
    const kartuFisik = document.getElementById("kas-total-fisik");
    const labelSelisih = document.getElementById("kas-selisih-label");

    if (!sudahTersimpan && rawTunai === "" && rawBank === "") {
        elemenSelisih.textContent = formatRupiah(selisih);
        elemenSelisih.className = "";
        kartuFisik.textContent = "Rp 0";
        labelSelisih.textContent = "Belum dilakukan pengecekan";
        labelSelisih.className = "card-note";
        return;
    }

    kartuFisik.textContent = formatRupiah(totalFisik);

    if (selisih === 0) {
        elemenSelisih.textContent = "Rp 0 (Sesuai)";
        elemenSelisih.className = "status-ok";
        labelSelisih.textContent = "Cocok dengan catatan sistem";
        labelSelisih.className = "card-note positif";
    } else if (selisih > 0) {
        elemenSelisih.textContent = `+ ${formatRupiah(selisih)} (Lebih)`;
        elemenSelisih.className = "status-warn";
        labelSelisih.textContent = `Lebih ${formatRupiah(selisih)} dari sistem`;
        labelSelisih.className = "card-note status-warn";
    } else {
        elemenSelisih.textContent = `- ${formatRupiah(Math.abs(selisih))} (Kurang)`;
        elemenSelisih.className = "status-danger";
        labelSelisih.textContent = `Kurang ${formatRupiah(Math.abs(selisih))} dari sistem`;
        labelSelisih.className = "card-note negatif";
    }
}

function renderKartuDanPengaturan(saldoSistem) {
    const posisi = posisiKas;
    const target = targetKasData;

    // Kartu 1: Saldo Sistem
    const elSaldo = document.getElementById("kas-saldo-sistem");
    const elStatus = document.getElementById("kas-status-sistem");
    elSaldo.textContent = formatRupiah(saldoSistem);

    if (saldoSistem < 0) {
        elSaldo.className = "card-value negatif";
        elStatus.textContent = "Saldo defisit, segera evaluasi";
        elStatus.className = "card-note negatif";
    } else if (target.saldoMinimum > 0 && saldoSistem < target.saldoMinimum) {
        elSaldo.className = "card-value negatif";
        elStatus.textContent = `Di bawah batas minimum (${formatRupiah(target.saldoMinimum)})`;
        elStatus.className = "card-note negatif";
    } else {
        elSaldo.className = "card-value";
        elStatus.textContent = "Sinkron dengan Dashboard";
        elStatus.className = "card-note positif";
    }

    // Kartu 2 & Panel Rekonsiliasi
    document.getElementById("info-update-posisi").textContent = posisi.updatedAt
        ? `Terakhir dicek: ${formatWaktuUpdate(posisi.updatedAt)}`
        : "Belum pernah disimpan.";
    perbaruiPreviewRekonsiliasi(saldoSistem, Boolean(posisi.updatedAt));

    // Kartu 3 & Panel Target
    const elPersen = document.getElementById("kas-persen-target");
    const elTargetNote = document.getElementById("kas-target-note");
    const elProgressLabel = document.getElementById("progress-label");
    const elProgressFill = document.getElementById("progress-fill");
    const elTargetStatus = document.getElementById("target-status-note");

    if (target.targetKas > 0) {
        const persenMentah = (saldoSistem / target.targetKas) * 100;
        const persenTampil = Math.max(0, persenMentah);
        const lebarBar = Math.min(100, persenTampil);

        elPersen.textContent = `${persenTampil.toFixed(1)}%`;
        elProgressLabel.textContent = `${persenTampil.toFixed(1)}% (${formatRupiah(saldoSistem)} / ${formatRupiah(target.targetKas)})`;
        elProgressFill.style.width = `${lebarBar}%`;

        if (saldoSistem >= target.targetKas) {
            elPersen.className = "card-value positif";
            elTargetNote.textContent = `Target ${formatRupiah(target.targetKas)} tercapai`;
            elProgressFill.className = "progress-fill";
            elTargetStatus.textContent = "Dana cadangan sudah mencapai atau melampaui target.";
            elTargetStatus.className = "kas-meta status-ok";
        } else if (target.saldoMinimum > 0 && saldoSistem < target.saldoMinimum) {
            elPersen.className = "card-value negatif";
            elTargetNote.textContent = `Kurang ${formatRupiah(target.targetKas - saldoSistem)} dari target`;
            elProgressFill.className = "progress-fill danger";
            elTargetStatus.textContent = `Peringatan: saldo di bawah batas minimum (${formatRupiah(target.saldoMinimum)}).`;
            elTargetStatus.className = "kas-meta status-danger";
        } else {
            elPersen.className = "card-value";
            elTargetNote.textContent = `Kurang ${formatRupiah(target.targetKas - saldoSistem)} dari target`;
            elProgressFill.className = "progress-fill warn";
            elTargetStatus.textContent = target.saldoMinimum > 0
                ? `Saldo masih di atas batas minimum (${formatRupiah(target.saldoMinimum)}).`
                : "Target aktif. Tambahkan batas saldo minimum bila diperlukan.";
            elTargetStatus.className = "kas-meta";
        }
    } else {
        elPersen.textContent = "-";
        elPersen.className = "card-value";
        elTargetNote.textContent = "Target belum diatur";
        elProgressLabel.textContent = "0%";
        elProgressFill.style.width = "0%";
        elProgressFill.className = "progress-fill";
        elTargetStatus.textContent = target.saldoMinimum > 0
            ? `Batas saldo minimum aktif: ${formatRupiah(target.saldoMinimum)}.`
            : "Isi nominal target untuk mulai memantau progres.";
        elTargetStatus.className = "kas-meta";
    }
}

/* =====================================================================
   === BAGIAN 4: RENDER DROPDOWN BULAN & BUKU KAS UMUM ===
   Fungsi: Mengurutkan mutasi dari terlama ke terbaru untuk menghitung
           saldo berjalan (running balance) yang akurat per transaksi.
   ===================================================================== */
function isiOpsiBulan(daftarTransaksi) {
    const select = document.getElementById("filter-bulan-kas");
    const pilihanLama = select.value || "semua";

    const kumpulanBulan = new Set([
        "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"
    ]);
    daftarTransaksi.forEach((item) => {
        if (item.tanggal && item.tanggal.length >= 7) {
            kumpulanBulan.add(item.tanggal.slice(0, 7));
        }
    });

    const bulanUrut = Array.from(kumpulanBulan).sort((a, b) => b.localeCompare(a));

    select.innerHTML = "";
    const optSemua = document.createElement("option");
    optSemua.value = "semua";
    optSemua.textContent = "Semua Bulan";
    select.appendChild(optSemua);

    bulanUrut.forEach((key) => {
        const opt = document.createElement("option");
        opt.value = key;
        opt.textContent = formatLabelBulan(key);
        select.appendChild(opt);
    });

    select.value = kumpulanBulan.has(pilihanLama) ? pilihanLama : "semua";
}

function renderBukuKas(daftarTransaksi) {
    const kataKunci = document.getElementById("cari-buku-kas").value.trim().toLowerCase();
    const bulanDipilih = document.getElementById("filter-bulan-kas").value;

    // Urutkan kronologis (lama -> baru) agar saldo berjalan akurat
    const urutKronologis = daftarTransaksi
        .slice()
        .sort((a, b) => {
            const bandingTgl = (a.tanggal || "").localeCompare(b.tanggal || "");
            if (bandingTgl !== 0) return bandingTgl;
            return (a.createdAt || a.id || "").localeCompare(b.createdAt || b.id || "");
        });

    let saldoBerjalan = 0;
    let saldoSebelumBulan = 0;

    const semuaDenganSaldo = urutKronologis.map((item) => {
        const nominal = Number(item.nominal) || 0;
        const isMasuk = item.jenis === "Pemasukan";

        if (bulanDipilih !== "semua" && item.tanggal && item.tanggal.slice(0, 7) < bulanDipilih) {
            saldoSebelumBulan += isMasuk ? nominal : -nominal;
        }

        saldoBerjalan += isMasuk ? nominal : -nominal;
        return { ...item, nominalAngka: nominal, isMasuk, saldoSesudah: saldoBerjalan };
    });

    const dalamBulan = bulanDipilih === "semua"
        ? semuaDenganSaldo
        : semuaDenganSaldo.filter((item) => (item.tanggal || "").startsWith(bulanDipilih));

    const hasilFilter = dalamBulan.filter((item) => {
        if (!kataKunci) return true;
        return (
            (item.nama || "").toLowerCase().includes(kataKunci) ||
            (item.keterangan || "").toLowerCase().includes(kataKunci) ||
            (item.kategori || "").toLowerCase().includes(kataKunci)
        );
    });

    document.getElementById("jumlah-buku-kas").textContent =
        daftarTransaksi.length === 0
            ? "Belum ada mutasi kas"
            : `Menampilkan ${hasilFilter.length} dari ${dalamBulan.length} mutasi`;

    const tbody = document.getElementById("tabel-buku-kas");
    tbody.innerHTML = "";

    // Baris saldo bawaan saat memfilter satu bulan tertentu
    if (bulanDipilih !== "semua") {
        const trAwal = document.createElement("tr");
        trAwal.className = "saldo-row-awal";

        const tdTgl = document.createElement("td");
        tdTgl.textContent = "-";

        const tdNama = document.createElement("td");
        tdNama.textContent = "-";

        const tdKet = document.createElement("td");
        tdKet.textContent = `Saldo bawaan sebelum ${formatLabelBulan(bulanDipilih)}`;

        const tdMasuk = document.createElement("td");
        tdMasuk.className = "text-right";
        tdMasuk.textContent = "-";

        const tdKeluar = document.createElement("td");
        tdKeluar.className = "text-right";
        tdKeluar.textContent = "-";

        const tdSaldo = document.createElement("td");
        tdSaldo.className = `text-right nominal ${saldoSebelumBulan < 0 ? "negatif" : ""}`;
        tdSaldo.textContent = formatRupiah(saldoSebelumBulan);

        trAwal.append(tdTgl, tdNama, tdKet, tdMasuk, tdKeluar, tdSaldo);
        tbody.appendChild(trAwal);
    }

    if (hasilFilter.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 6;
        td.className = "empty-state";
        td.textContent =
            daftarTransaksi.length === 0
                ? "Belum ada mutasi kas di database. Catat saldo awal di atas atau input dari Pemasukan/Pengeluaran."
                : "Tidak ada mutasi kas yang cocok dengan filter.";
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
    }

    hasilFilter.forEach((item) => {
        const tr = document.createElement("tr");

        const tdTgl = document.createElement("td");
        tdTgl.textContent = formatTanggal(item.tanggal);

        const tdNama = document.createElement("td");
        tdNama.textContent = item.nama || "-";

        const tdKet = document.createElement("td");
        tdKet.textContent = item.keterangan || "-";

        const tdMasuk = document.createElement("td");
        tdMasuk.className = item.isMasuk ? "text-right nominal positif" : "text-right";
        tdMasuk.textContent = item.isMasuk ? formatRupiah(item.nominalAngka) : "-";

        const tdKeluar = document.createElement("td");
        tdKeluar.className = !item.isMasuk ? "text-right nominal negatif" : "text-right";
        tdKeluar.textContent = !item.isMasuk ? formatRupiah(item.nominalAngka) : "-";

        const tdSaldo = document.createElement("td");
        tdSaldo.className = `text-right nominal ${item.saldoSesudah < 0 ? "negatif" : ""}`;
        tdSaldo.textContent = formatRupiah(item.saldoSesudah);

        tr.append(tdTgl, tdNama, tdKet, tdMasuk, tdKeluar, tdSaldo);
        tbody.appendChild(tr);
    });
}

function renderSeluruhHalaman() {
    const saldoSistem = hitungSaldoSistem(semuaTransaksi);
    renderKartuDanPengaturan(saldoSistem);
    isiOpsiBulan(semuaTransaksi);
    renderBukuKas(semuaTransaksi);
}

/* =====================================================================
   === BAGIAN 5: AMBIL & SIMPAN DATA KE SUPABASE ===
   ===================================================================== */
function muatIsiFormPengaturan() {
    document.getElementById("input-tunai").value = posisiKas.updatedAt ? posisiKas.tunai : "";
    document.getElementById("input-bank").value = posisiKas.updatedAt ? posisiKas.bank : "";
    document.getElementById("input-catatan-posisi").value = posisiKas.catatan || "";

    document.getElementById("input-target-kas").value = targetKasData.targetKas > 0 ? targetKasData.targetKas : "";
    document.getElementById("input-saldo-minimum").value = targetKasData.saldoMinimum > 0 ? targetKasData.saldoMinimum : "";
}

async function muatUlangManajemenKas(isiFormInput = false) {
    if (!sudahLogin || sedangMemuat || sedangMenyimpan) return;
    sedangMemuat = true;

    const infoBukuKas = document.getElementById("jumlah-buku-kas");
    infoBukuKas.textContent = "Memuat data dari Supabase...";
    if (semuaTransaksi.length === 0) {
        tampilkanStatusBukuKas("Memuat mutasi kas...");
    }

    try {
        const [daftarTransaksi, posisi, target] = await Promise.all([
            window.SIK.fetchAllTransaksi(),
            window.SIK.fetchKasPosisi(),
            window.SIK.fetchKasTarget()
        ]);

        semuaTransaksi = daftarTransaksi;
        posisiKas = posisi;
        targetKasData = target;

        if (isiFormInput) {
            muatIsiFormPengaturan();
        }

        renderSeluruhHalaman();
    } catch (error) {
        console.error("Gagal memuat Manajemen Kas dari Supabase:", error);
        infoBukuKas.textContent = "Gagal memuat data dari Supabase";
        tampilkanStatusBukuKas(error?.message || "Tidak bisa mengambil data. Periksa koneksi internet.");
    } finally {
        sedangMemuat = false;
    }
}

async function simpanPosisiKas(event) {
    event.preventDefault();
    if (!sudahLogin || sedangMenyimpan) return;

    const rawTunai = document.getElementById("input-tunai").value;
    const rawBank = document.getElementById("input-bank").value;
    const tunai = Number(rawTunai);
    const bank = Number(rawBank);
    const catatan = document.getElementById("input-catatan-posisi").value.trim();

    if (
        rawTunai === "" || rawBank === "" ||
        !Number.isFinite(tunai) || tunai < 0 ||
        !Number.isFinite(bank) || bank < 0
    ) {
        tampilkanPesan("pesan-posisi", "Isi nominal tunai dan rekening dengan angka 0 atau lebih.", "error");
        return;
    }

    const btn =
        document.getElementById("btn-simpan-posisi") ||
        document.querySelector("#form-posisi-kas button[type='submit']");

    sedangMenyimpan = true;
    if (btn) {
        btn.disabled = true;
        btn.textContent = "Menyimpan...";
    }

    try {
        const tunaiBulat = Math.round(tunai);
        const bankBulat = Math.round(bank);
        const waktuUpdate = await window.SIK.saveKasPosisi({
            tunai: tunaiBulat,
            bank: bankBulat,
            catatan
        });

        posisiKas = {
            tunai: tunaiBulat,
            bank: bankBulat,
            catatan,
            updatedAt: waktuUpdate
        };

        renderKartuDanPengaturan(hitungSaldoSistem(semuaTransaksi));
        tampilkanPesan("pesan-posisi", "Posisi kas berhasil disimpan ke Supabase!", "sukses");
    } catch (error) {
        console.error("Gagal menyimpan posisi kas:", error);
        tampilkanPesan("pesan-posisi", error?.message || "Gagal menyimpan posisi kas.", "error");
    } finally {
        sedangMenyimpan = false;
        if (btn) {
            btn.disabled = false;
            btn.textContent = "Simpan Posisi Kas";
        }
    }
}

async function simpanTargetKas(event) {
    event.preventDefault();
    if (!sudahLogin || sedangMenyimpan) return;

    const rawTarget = document.getElementById("input-target-kas").value;
    const rawMin = document.getElementById("input-saldo-minimum").value;
    const targetKas = Number(rawTarget);
    const saldoMinimum = Number(rawMin);

    if (
        rawTarget === "" || rawMin === "" ||
        !Number.isFinite(targetKas) || targetKas < 0 ||
        !Number.isFinite(saldoMinimum) || saldoMinimum < 0
    ) {
        tampilkanPesan("pesan-target", "Isi target kas dan batas minimum dengan angka 0 atau lebih.", "error");
        return;
    }

    const btn =
        document.getElementById("btn-simpan-target") ||
        document.querySelector("#form-target-kas button[type='submit']");

    sedangMenyimpan = true;
    if (btn) {
        btn.disabled = true;
        btn.textContent = "Menyimpan...";
    }

    try {
        const targetBulat = Math.round(targetKas);
        const minimumBulat = Math.round(saldoMinimum);
        await window.SIK.saveKasTarget({
            targetKas: targetBulat,
            saldoMinimum: minimumBulat
        });

        targetKasData = {
            targetKas: targetBulat,
            saldoMinimum: minimumBulat
        };

        renderKartuDanPengaturan(hitungSaldoSistem(semuaTransaksi));
        tampilkanPesan("pesan-target", "Target kas berhasil disimpan ke Supabase!", "sukses");
    } catch (error) {
        console.error("Gagal menyimpan target kas:", error);
        tampilkanPesan("pesan-target", error?.message || "Gagal menyimpan target kas.", "error");
    } finally {
        sedangMenyimpan = false;
        if (btn) {
            btn.disabled = false;
            btn.textContent = "Simpan Target";
        }
    }
}

async function simpanPenyesuaianKas(event) {
    event.preventDefault();
    if (!sudahLogin || sedangMenyimpan) return;

    const tanggal = document.getElementById("input-tanggal").value;
    const jenis = document.getElementById("input-jenis-kas").value;
    const kategori = document.getElementById("input-kategori-kas").value;
    const nominal = Number(document.getElementById("input-nominal-kas").value);
    const nominalBulat = Math.round(nominal);
    const nama = document.getElementById("input-nama-kas").value.trim();
    const keterangan = document.getElementById("input-keterangan-kas").value.trim();

    if (!tanggal || !nama || !keterangan || !Number.isFinite(nominal) || nominalBulat <= 0) {
        tampilkanPesan("pesan-penyesuaian", "Lengkapi semua kolom dengan nominal lebih dari 0.", "error");
        return;
    }

    const transaksiBaru = {
        id: `TRX-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tanggal,
        nama,
        keterangan,
        kategori,
        jenis,
        nominal: nominalBulat
    };

    const btn =
        document.getElementById("btn-simpan-penyesuaian") ||
        document.querySelector("#form-penyesuaian button[type='submit']");

    sedangMenyimpan = true;
    if (btn) {
        btn.disabled = true;
        btn.textContent = "Menyimpan...";
    }

    try {
        await window.SIK.insertTransaksi(transaksiBaru);

        semuaTransaksi.unshift({
            ...transaksiBaru,
            createdAt: new Date().toISOString()
        });

        document.getElementById("input-nominal-kas").value = "";
        document.getElementById("input-nama-kas").value = "";
        document.getElementById("input-keterangan-kas").value = "";

        renderSeluruhHalaman();
        tampilkanPesan("pesan-penyesuaian", "Penyesuaian kas berhasil dicatat ke Supabase!", "sukses");
    } catch (error) {
        console.error("Gagal mencatat penyesuaian kas:", error);
        tampilkanPesan("pesan-penyesuaian", error?.message || "Gagal mencatat ke Supabase.", "error");
    } finally {
        sedangMenyimpan = false;
        if (btn) {
            btn.disabled = false;
            btn.textContent = "Catat ke Buku Kas";
        }
    }
}

/* =====================================================================
   === BAGIAN 6: INISIALISASI & EVENT LISTENER ===
   ===================================================================== */
async function inisialisasiManajemenKas() {
    isiTanggalHariIni();

    if (typeof window.SIK === "undefined") {
        document.getElementById("jumlah-buku-kas").textContent = "Konfigurasi Supabase belum dimuat";
        tampilkanStatusBukuKas("Pastikan file supabase-config.js berada di folder yang sama.");
        return;
    }

    try {
        const session = await window.SIK.requireAuth();
        if (!session) return; // Belum login -> otomatis diarahkan ke login.html

        sudahLogin = true;
        await muatUlangManajemenKas(true);
    } catch (error) {
        console.error("Gagal memeriksa sesi login:", error);
        document.getElementById("jumlah-buku-kas").textContent = "Gagal memeriksa sesi login";
        tampilkanStatusBukuKas(error?.message || "Terjadi kendala saat menghubungkan ke Supabase.");
    }
}

// Form simpan
document.getElementById("form-posisi-kas").addEventListener("submit", simpanPosisiKas);
document.getElementById("form-target-kas").addEventListener("submit", simpanTargetKas);
document.getElementById("form-penyesuaian").addEventListener("submit", simpanPenyesuaianKas);

// Preview rekonsiliasi langsung saat mengetik tunai / bank
function updatePreviewLangsung() {
    if (!sudahLogin) return;
    perbaruiPreviewRekonsiliasi(hitungSaldoSistem(semuaTransaksi), Boolean(posisiKas.updatedAt));
}
document.getElementById("input-tunai").addEventListener("input", updatePreviewLangsung);
document.getElementById("input-bank").addEventListener("input", updatePreviewLangsung);

// Filter Buku Kas Umum
document.getElementById("cari-buku-kas").addEventListener("input", () => {
    if (sudahLogin && !sedangMemuat) renderBukuKas(semuaTransaksi);
});
document.getElementById("filter-bulan-kas").addEventListener("change", () => {
    if (sudahLogin && !sedangMemuat) renderBukuKas(semuaTransaksi);
});

// Sinkronisasi ulang saat kembali ke tab ini
window.addEventListener("pageshow", (event) => {
    if (event.persisted && sudahLogin) muatUlangManajemenKas(false);
});
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && sudahLogin) muatUlangManajemenKas(false);
});

inisialisasiManajemenKas();