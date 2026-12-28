/* =====================================================================
   === BAGIAN 1: DATA & STATUS HALAMAN (Supabase) ===
   ===================================================================== */
const NAMA_BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const NAMA_BULAN_PENUH = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

let semuaTransaksi = [];
let daftarAnggota = [];
let daftarBayar = [];
let pengaturanIuran = { nominalDefault: 20000 };

let sudahLogin = false;
let sedangMemuat = false;
let sedangMenyimpan = false;
const timerPesanMap = {};

let modalBayarState = { anggotaId: null, periode: null };

/* =====================================================================
   === BAGIAN 2: FUNGSI BANTU ===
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

function formatLabelPeriode(periodeStr) {
    if (!periodeStr || !periodeStr.includes("-")) return periodeStr || "-";
    const [tahun, bulan] = periodeStr.split("-").map(Number);
    if (!tahun || !bulan || !NAMA_BULAN_PENUH[bulan - 1]) return periodeStr;
    return `${NAMA_BULAN_PENUH[bulan - 1]} ${tahun}`;
}

function ambilTanggalHariIni() {
    const sekarang = new Date();
    const tahun = sekarang.getFullYear();
    const bulan = String(sekarang.getMonth() + 1).padStart(2, "0");
    const hari = String(sekarang.getDate()).padStart(2, "0");
    return `${tahun}-${bulan}-${hari}`;
}

function ambilPeriodeBulanIni() {
    return ambilTanggalHariIni().slice(0, 7);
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
    }, 3500);
}

function tampilkanStatusTabel(teks) {
    const tbody = document.getElementById("tabel-iuran");
    tbody.innerHTML = "";
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.className = "empty-state";
    td.textContent = teks;
    tr.appendChild(td);
    tbody.appendChild(tr);
}

function buatId(awalan) {
    return `${awalan}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/* =====================================================================
   === BAGIAN 3: RENDER KARTU RINGKASAN & TABEL CHECKLIST ===
   ===================================================================== */
function renderHalamanIuran() {
    const periodeAktif = document.getElementById("pilih-periode").value || ambilPeriodeBulanIni();
    const kataKunci = document.getElementById("cari-anggota").value.trim().toLowerCase();
    const statusFilter = document.getElementById("filter-status-iuran").value;

    const anggotaUrut = daftarAnggota
        .slice()
        .sort((a, b) => (a.nama || "").localeCompare(b.nama || "", "id"));
    const idTransaksiAda = new Set(semuaTransaksi.map((t) => t.id));

    const bayarPerAnggota = new Map();
    daftarBayar.forEach((b) => {
        if (b.periode === periodeAktif) {
            bayarPerAnggota.set(b.anggotaId, b);
        }
    });

    const totalAnggota = anggotaUrut.length;
    const nominalDefault = Number(pengaturanIuran.nominalDefault) || 0;
    let jumlahLunas = 0;
    let totalTerkumpul = 0;

    anggotaUrut.forEach((anggota) => {
        const catatanBayar = bayarPerAnggota.get(anggota.id);
        if (catatanBayar) {
            jumlahLunas += 1;
            totalTerkumpul += Number(catatanBayar.nominal) || 0;
        }
    });

    const jumlahBelum = Math.max(0, totalAnggota - jumlahLunas);
    const targetBulan = totalAnggota * nominalDefault;
    const sisaTunggakan = jumlahBelum * nominalDefault;
    const persenLunas = totalAnggota > 0 ? (jumlahLunas / totalAnggota) * 100 : 0;

    document.getElementById("iuran-terkumpul").textContent = formatRupiah(totalTerkumpul);
    document.getElementById("iuran-terkumpul-note").textContent =
        `Target ${formatLabelPeriode(periodeAktif)}: ${formatRupiah(targetBulan)}`;

    document.getElementById("iuran-lunas-count").textContent = `${jumlahLunas} / ${totalAnggota}`;
    document.getElementById("iuran-lunas-note").textContent =
        totalAnggota === 0
            ? "Belum ada anggota terdaftar"
            : `${persenLunas.toFixed(0)}% anggota sudah lunas`;

    document.getElementById("iuran-tunggakan").textContent = formatRupiah(sisaTunggakan);
    document.getElementById("iuran-tunggakan-note").textContent =
        `${jumlahBelum} anggota belum lunas`;

    document.getElementById("judul-periode-aktif").textContent =
        `Checklist Iuran (${formatLabelPeriode(periodeAktif)})`;
    document.getElementById("progress-iuran-label").textContent =
        `${persenLunas.toFixed(0)}% (${jumlahLunas} dari ${totalAnggota} anggota)`;
    document.getElementById("progress-iuran-fill").style.width = `${Math.min(100, persenLunas)}%`;

    const hasilFilter = anggotaUrut.filter((anggota) => {
        const sudahBayar = bayarPerAnggota.has(anggota.id);
        const cocokStatus =
            statusFilter === "semua" ||
            (statusFilter === "lunas" && sudahBayar) ||
            (statusFilter === "belum" && !sudahBayar);

        const cocokTeks =
            !kataKunci ||
            (anggota.nama || "").toLowerCase().includes(kataKunci) ||
            (anggota.jabatan || "").toLowerCase().includes(kataKunci) ||
            (anggota.kontak || "").toLowerCase().includes(kataKunci);

        return cocokStatus && cocokTeks;
    });

    document.getElementById("jumlah-iuran-info").textContent =
        totalAnggota === 0
            ? "Belum ada anggota terdaftar. Tambahkan lewat form di atas."
            : `Menampilkan ${hasilFilter.length} dari ${totalAnggota} anggota`;

    const tbody = document.getElementById("tabel-iuran");
    tbody.innerHTML = "";

    if (hasilFilter.length === 0) {
        tampilkanStatusTabel(
            totalAnggota === 0
                ? "Daftar anggota di database masih kosong. Silakan tambahkan anggota baru di atas."
                : "Tidak ada anggota yang cocok dengan pencarian atau filter status."
        );
        return;
    }

    hasilFilter.forEach((anggota) => {
        const catatanBayar = bayarPerAnggota.get(anggota.id);
        const isLunas = Boolean(catatanBayar);

        const tr = document.createElement("tr");

        const tdAnggota = document.createElement("td");
        const elNama = document.createElement("span");
        elNama.className = "member-name";
        elNama.textContent = anggota.nama;
        tdAnggota.appendChild(elNama);

        const infoTambahan = [anggota.jabatan, anggota.kontak].filter(Boolean).join(" • ");
        if (infoTambahan) {
            const elSub = document.createElement("span");
            elSub.className = "member-sub";
            elSub.textContent = infoTambahan;
            tdAnggota.appendChild(elSub);
        }

        const tdNominal = document.createElement("td");
        if (isLunas) {
            tdNominal.className = "text-right nominal positif";
            tdNominal.textContent = formatRupiah(Number(catatanBayar.nominal) || 0);
        } else {
            tdNominal.className = "text-right nominal";
            tdNominal.textContent = formatRupiah(nominalDefault);
        }

        const tdStatus = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = isLunas ? "badge badge-masuk" : "badge badge-keluar";
        badge.textContent = isLunas ? "Lunas" : "Belum Lunas";
        tdStatus.appendChild(badge);

        if (isLunas) {
            if (!catatanBayar.transaksiId) {
                const infoLokal = document.createElement("span");
                infoLokal.className = "status-note-muted";
                infoLokal.textContent = "Tanpa transaksi kas";
                tdStatus.appendChild(infoLokal);
            } else if (!idTransaksiAda.has(catatanBayar.transaksiId)) {
                const infoHilang = document.createElement("span");
                infoHilang.className = "status-note-warn";
                infoHilang.textContent = "Transaksi kas dihapus";
                tdStatus.appendChild(infoHilang);
            }
        }

        const tdTgl = document.createElement("td");
        tdTgl.textContent = isLunas ? formatTanggal(catatanBayar.tanggalBayar) : "-";

        const tdCatatan = document.createElement("td");
        tdCatatan.textContent = isLunas ? (catatanBayar.keterangan || "-") : "-";

        const tdAksi = document.createElement("td");
        tdAksi.className = "text-center";
        const grupAksi = document.createElement("div");
        grupAksi.className = "aksi-group";

        if (!isLunas) {
            const btnBayar = document.createElement("button");
            btnBayar.type = "button";
            btnBayar.className = "btn-primary btn-small";
            btnBayar.textContent = "Catat Bayar";
            btnBayar.addEventListener("click", () => bukaModalBayar(anggota.id, periodeAktif));
            grupAksi.appendChild(btnBayar);
        } else {
            const btnBatal = document.createElement("button");
            btnBatal.type = "button";
            btnBatal.className = "btn-secondary btn-small";
            btnBatal.textContent = "Batalkan";
            btnBatal.addEventListener("click", () => batalPembayaran(catatanBayar.id, btnBatal));
            grupAksi.appendChild(btnBatal);
        }

        const btnHapus = document.createElement("button");
        btnHapus.type = "button";
        btnHapus.className = "btn-outline-danger";
        btnHapus.textContent = "Hapus";
        btnHapus.title = "Hapus anggota dari daftar";
        btnHapus.addEventListener("click", () => hapusAnggota(anggota.id, btnHapus));
        grupAksi.appendChild(btnHapus);

        tdAksi.appendChild(grupAksi);
        tr.append(tdAnggota, tdNominal, tdStatus, tdTgl, tdCatatan, tdAksi);
        tbody.appendChild(tr);
    });
}

/* =====================================================================
   === BAGIAN 4: AMBIL DATA, PENGATURAN NOMINAL, & KELOLA ANGGOTA ===
   ===================================================================== */
function muatFormPengaturan() {
    document.getElementById("input-nominal-default").value = pengaturanIuran.nominalDefault;
}

async function muatUlangIuran(isiFormPengaturan = false) {
    if (!sudahLogin || sedangMemuat || sedangMenyimpan) return;
    sedangMemuat = true;

    const infoJumlah = document.getElementById("jumlah-iuran-info");
    infoJumlah.textContent = "Memuat data dari Supabase...";
    if (daftarAnggota.length === 0) {
        tampilkanStatusTabel("Memuat data anggota & iuran...");
    }

    try {
        const [transaksi, anggota, bayar, pengaturan] = await Promise.all([
            window.SIK.fetchAllTransaksi(),
            window.SIK.fetchAnggota(),
            window.SIK.fetchIuranBayar(),
            window.SIK.fetchPengaturanIuran()
        ]);

        semuaTransaksi = transaksi;
        daftarAnggota = anggota;
        daftarBayar = bayar;
        pengaturanIuran = pengaturan;

        if (isiFormPengaturan) {
            muatFormPengaturan();
        }
        renderHalamanIuran();
    } catch (error) {
        console.error("Gagal memuat Iuran Anggota dari Supabase:", error);
        infoJumlah.textContent = "Gagal memuat data dari Supabase";
        tampilkanStatusTabel(error?.message || "Tidak bisa mengambil data. Periksa koneksi internet.");
    } finally {
        sedangMemuat = false;
    }
}

async function prosesSimpanPengaturan(event) {
    event.preventDefault();
    if (!sudahLogin || sedangMenyimpan) return;

    const rawNominal = document.getElementById("input-nominal-default").value;
    const nominal = Number(rawNominal);

    if (rawNominal === "" || !Number.isFinite(nominal) || nominal < 0) {
        tampilkanPesan("pesan-pengaturan", "Nominal minimal 0.", "error");
        return;
    }

    const btn = document.querySelector("#form-pengaturan-iuran button[type='submit']");
    sedangMenyimpan = true;
    if (btn) {
        btn.disabled = true;
        btn.textContent = "Menyimpan...";
    }

    try {
        const nominalBulat = Math.round(nominal);
        await window.SIK.savePengaturanIuran(nominalBulat);
        pengaturanIuran = { nominalDefault: nominalBulat };
        renderHalamanIuran();
        tampilkanPesan("pesan-pengaturan", "Nominal iuran disimpan ke Supabase!", "sukses");
    } catch (error) {
        console.error("Gagal menyimpan pengaturan iuran:", error);
        tampilkanPesan("pesan-pengaturan", error?.message || "Gagal menyimpan nominal iuran.", "error");
    } finally {
        sedangMenyimpan = false;
        if (btn) {
            btn.disabled = false;
            btn.textContent = "Simpan Nominal";
        }
    }
}

async function prosesTambahAnggota(event) {
    event.preventDefault();
    if (!sudahLogin || sedangMenyimpan) return;

    const nama = document.getElementById("input-nama-anggota").value.trim();
    const jabatan = document.getElementById("input-jabatan-anggota").value.trim();
    const kontak = document.getElementById("input-kontak-anggota").value.trim();

    if (!nama) {
        tampilkanPesan("pesan-anggota", "Nama anggota wajib diisi.", "error");
        return;
    }

    const sudahAda = daftarAnggota.some((a) => (a.nama || "").toLowerCase() === nama.toLowerCase());
    if (sudahAda) {
        const tetapTambah = confirm(`Nama "${nama}" sudah ada di daftar. Tetap tambahkan sebagai anggota baru?`);
        if (!tetapTambah) return;
    }

    const anggotaBaru = {
        id: buatId("AGT"),
        nama,
        jabatan,
        kontak
    };

    const btn = document.querySelector("#form-anggota button[type='submit']");
    sedangMenyimpan = true;
    if (btn) {
        btn.disabled = true;
        btn.textContent = "Menyimpan...";
    }

    try {
        await window.SIK.insertAnggota(anggotaBaru);
        daftarAnggota.push(anggotaBaru);

        document.getElementById("input-nama-anggota").value = "";
        document.getElementById("input-jabatan-anggota").value = "";
        document.getElementById("input-kontak-anggota").value = "";

        renderHalamanIuran();
        tampilkanPesan("pesan-anggota", `${nama} ditambahkan ke Supabase!`, "sukses");
    } catch (error) {
        console.error("Gagal menambahkan anggota:", error);
        tampilkanPesan("pesan-anggota", error?.message || "Gagal menambahkan anggota.", "error");
    } finally {
        sedangMenyimpan = false;
        if (btn) {
            btn.disabled = false;
            btn.textContent = "Tambah Anggota";
        }
    }
}

async function hapusAnggota(anggotaId, btnHapus) {
    if (!sudahLogin || sedangMenyimpan || !btnHapus || btnHapus.disabled) return;
    const target = daftarAnggota.find((a) => a.id === anggotaId);
    if (!target) return;

    const yakin = confirm(
        `Hapus "${target.nama}" dari daftar anggota?\n\nRiwayat transaksi yang sudah tercatat di Pemasukan / Dashboard tetap aman dan tidak ikut dihapus.`
    );
    if (!yakin) return;

    sedangMenyimpan = true;
    btnHapus.disabled = true;
    btnHapus.textContent = "Menghapus...";

    try {
        const bayarTerkait = daftarBayar.filter((b) => b.anggotaId === anggotaId);
        if (bayarTerkait.length > 0) {
            await Promise.all(bayarTerkait.map((b) => window.SIK.deleteIuranBayar(b.id)));
        }

        await window.SIK.deleteAnggota(anggotaId);

        daftarAnggota = daftarAnggota.filter((a) => a.id !== anggotaId);
        daftarBayar = daftarBayar.filter((b) => b.anggotaId !== anggotaId);

        renderHalamanIuran();
        tampilkanPesan("pesan-tabel-iuran", `${target.nama} dihapus dari daftar anggota.`, "sukses");
    } catch (error) {
        console.error("Gagal menghapus anggota:", error);
        btnHapus.disabled = false;
        btnHapus.textContent = "Hapus";
        alert(`Gagal menghapus anggota: ${error?.message || "Periksa koneksi internet."}`);
    } finally {
        sedangMenyimpan = false;
    }
}

/* =====================================================================
   === BAGIAN 5: MODAL CATAT & BATAL PEMBAYARAN IURAN ===
   ===================================================================== */
function bukaModalBayar(anggotaId, periode) {
    if (!sudahLogin || sedangMenyimpan) return;
    const anggota = daftarAnggota.find((a) => a.id === anggotaId);
    if (!anggota) return;

    modalBayarState = { anggotaId, periode };

    document.getElementById("bayar-info-anggota").textContent = anggota.nama;
    document.getElementById("bayar-info-periode").textContent = formatLabelPeriode(periode);
    document.getElementById("bayar-tanggal").value = ambilTanggalHariIni();
    document.getElementById("bayar-nominal").value =
        pengaturanIuran.nominalDefault > 0 ? pengaturanIuran.nominalDefault : "";
    document.getElementById("bayar-keterangan").value =
        `Iuran Bulan ${formatLabelPeriode(periode)}`;
    document.getElementById("bayar-sinkron").checked = true;
    document.getElementById("pesan-bayar").textContent = "";
    document.getElementById("pesan-bayar").className = "form-feedback";

    document.getElementById("modal-bayar").classList.add("open");
    document.getElementById("bayar-nominal").focus();
}

function tutupModalBayar() {
    if (sedangMenyimpan) return;
    document.getElementById("modal-bayar").classList.remove("open");
    modalBayarState = { anggotaId: null, periode: null };
}

async function prosesSimpanPembayaran(event) {
    event.preventDefault();
    if (!sudahLogin || sedangMenyimpan) return;

    const { anggotaId, periode } = modalBayarState;
    const anggota = daftarAnggota.find((a) => a.id === anggotaId);
    if (!anggota || !periode) {
        tampilkanPesan("pesan-bayar", "Data anggota tidak ditemukan.", "error");
        return;
    }

    const tanggalBayar = document.getElementById("bayar-tanggal").value;
    const nominal = Number(document.getElementById("bayar-nominal").value);
    const nominalBulat = Math.round(nominal);
    const keterangan = document.getElementById("bayar-keterangan").value.trim();
    const catatKeKas = document.getElementById("bayar-sinkron").checked;

    if (!tanggalBayar || !keterangan || !Number.isFinite(nominal) || nominalBulat <= 0) {
        tampilkanPesan("pesan-bayar", "Lengkapi semua kolom dengan nominal lebih dari 0.", "error");
        return;
    }

    const duplikat = daftarBayar.some((b) => b.anggotaId === anggotaId && b.periode === periode);
    if (duplikat) {
        tampilkanPesan("pesan-bayar", "Anggota ini sudah tercatat lunas di periode tersebut.", "error");
        return;
    }

    const btnSimpan = document.querySelector("#form-bayar button[type='submit']");
    sedangMenyimpan = true;
    if (btnSimpan) {
        btnSimpan.disabled = true;
        btnSimpan.textContent = "Menyimpan...";
    }

    let transaksiBaru = null;
    try {
        if (catatKeKas) {
            transaksiBaru = {
                id: buatId("TRX"),
                tanggal: tanggalBayar,
                nama: anggota.nama,
                keterangan,
                kategori: "Iuran",
                jenis: "Pemasukan",
                nominal: nominalBulat
            };
            await window.SIK.insertTransaksi(transaksiBaru);
        }

        const bayarBaru = {
            id: buatId("IUR"),
            anggotaId,
            periode,
            tanggalBayar,
            nominal: nominalBulat,
            keterangan,
            catatKeKas,
            transaksiId: transaksiBaru ? transaksiBaru.id : null
        };

        try {
            await window.SIK.insertIuranBayar(bayarBaru);
        } catch (errBayar) {
            if (transaksiBaru) {
                try {
                    await window.SIK.deleteTransaksi(transaksiBaru.id);
                } catch (errRollback) {
                    console.error("Rollback transaksi gagal:", errRollback);
                }
            }
            throw errBayar;
        }

        if (transaksiBaru) {
            semuaTransaksi.unshift({
                ...transaksiBaru,
                createdAt: new Date().toISOString()
            });
        }
        daftarBayar.push(bayarBaru);

        sedangMenyimpan = false;
        tutupModalBayar();
        renderHalamanIuran();
        tampilkanPesan(
            "pesan-tabel-iuran",
            catatKeKas
                ? `Iuran ${anggota.nama} tercatat & masuk ke Dashboard!`
                : `Iuran ${anggota.nama} ditandai lunas.`,
            "sukses"
        );
    } catch (error) {
        console.error("Gagal mencatat pembayaran iuran:", error);
        tampilkanPesan("pesan-bayar", error?.message || "Gagal menyimpan pembayaran ke Supabase.", "error");
    } finally {
        sedangMenyimpan = false;
        if (btnSimpan) {
            btnSimpan.disabled = false;
            btnSimpan.textContent = "Simpan Pembayaran";
        }
    }
}

async function batalPembayaran(bayarId, btnBatal) {
    if (!sudahLogin || sedangMenyimpan || !btnBatal || btnBatal.disabled) return;
    const target = daftarBayar.find((b) => b.id === bayarId);
    if (!target) return;

    const pesanKonfirmasi = target.transaksiId
        ? "Batalkan status lunas ini?\n\nTransaksi Pemasukan yang terhubung di Dashboard & Buku Kas juga akan ikut dihapus."
        : "Batalkan status lunas ini?";

    if (!confirm(pesanKonfirmasi)) return;

    sedangMenyimpan = true;
    btnBatal.disabled = true;
    btnBatal.textContent = "Membatalkan...";

    try {
        await window.SIK.deleteIuranBayar(bayarId);

        if (target.transaksiId) {
            await window.SIK.deleteTransaksi(target.transaksiId);
            semuaTransaksi = semuaTransaksi.filter((t) => t.id !== target.transaksiId);
        }

        daftarBayar = daftarBayar.filter((b) => b.id !== bayarId);
        renderHalamanIuran();
        tampilkanPesan("pesan-tabel-iuran", "Status pembayaran berhasil dibatalkan.", "sukses");
    } catch (error) {
        console.error("Gagal membatalkan pembayaran iuran:", error);
        btnBatal.disabled = false;
        btnBatal.textContent = "Batalkan";
        alert(`Gagal membatalkan pembayaran: ${error?.message || "Periksa koneksi internet."}`);
    } finally {
        sedangMenyimpan = false;
    }
}

/* =====================================================================
   === BAGIAN 6: INISIALISASI & EVENT LISTENER ===
   ===================================================================== */
async function inisialisasiIuran() {
    document.getElementById("pilih-periode").value = ambilPeriodeBulanIni();

    if (typeof window.SIK === "undefined") {
        document.getElementById("jumlah-iuran-info").textContent = "Konfigurasi Supabase belum dimuat";
        tampilkanStatusTabel("Pastikan file supabase-config.js berada di folder yang sama.");
        return;
    }

    try {
        document.getElementById("jumlah-iuran-info").textContent = "Memeriksa sesi login...";
        const session = await window.SIK.requireAuth();
        if (!session) return;

        sudahLogin = true;
        await muatUlangIuran(true);
    } catch (error) {
        console.error("Gagal memeriksa sesi login:", error);
        document.getElementById("jumlah-iuran-info").textContent = "Gagal memeriksa sesi login";
        tampilkanStatusTabel(error?.message || "Terjadi kendala saat menghubungkan ke Supabase.");
    }
}

document.getElementById("form-pengaturan-iuran").addEventListener("submit", prosesSimpanPengaturan);
document.getElementById("form-anggota").addEventListener("submit", prosesTambahAnggota);
document.getElementById("pilih-periode").addEventListener("change", () => {
    if (sudahLogin && !sedangMemuat) renderHalamanIuran();
});
document.getElementById("cari-anggota").addEventListener("input", () => {
    if (sudahLogin && !sedangMemuat) renderHalamanIuran();
});
document.getElementById("filter-status-iuran").addEventListener("change", () => {
    if (sudahLogin && !sedangMemuat) renderHalamanIuran();
});

document.getElementById("form-bayar").addEventListener("submit", prosesSimpanPembayaran);
document.getElementById("tutup-modal-x").addEventListener("click", tutupModalBayar);
document.getElementById("btn-batal-modal").addEventListener("click", tutupModalBayar);
document.getElementById("modal-bayar").addEventListener("click", (event) => {
    if (event.target.id === "modal-bayar") tutupModalBayar();
});
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") tutupModalBayar();
});

window.addEventListener("pageshow", (event) => {
    if (event.persisted && sudahLogin) muatUlangIuran(false);
});
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && sudahLogin) muatUlangIuran(false);
});

inisialisasiIuran();