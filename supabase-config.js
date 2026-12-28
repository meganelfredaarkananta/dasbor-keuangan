/* =====================================================================
   === KONFIGURASI KONEKSI SUPABASE ===
   Isi dengan Project URL dan kunci publik (publishable / anon key)
   dari dashboard Supabase: Settings -> API / API Keys.
   PENTING: JANGAN pernah memakai service_role / secret key di sini.
   ===================================================================== */
const SUPABASE_URL = "https://delcvvhqfoksmdupnmll.supabase.co";
const SUPABASE_KEY = "sb_publishable_qVEUpbUZmpfK6R1qFWKVHA_xR7tiS4Y";

const SIK_STATE = {
    authListenerReady: false
};

function isConfigured() {
    return (
        Boolean(SUPABASE_URL) &&
        Boolean(SUPABASE_KEY) &&
        !SUPABASE_URL.includes("GANTI_DENGAN_") &&
        !SUPABASE_KEY.includes("GANTI_DENGAN_") &&
        SUPABASE_URL.trim().startsWith("https://")
    );
}

const sb =
    isConfigured() &&
        typeof window.supabase !== "undefined" &&
        typeof window.supabase.createClient === "function"
        ? window.supabase.createClient(
            SUPABASE_URL.trim().replace(/\/+$/, ""),
            SUPABASE_KEY.trim()
        )
        : null;

function ensureClient() {
    if (!isConfigured()) {
        throw new Error(
            "Isi SUPABASE_URL dan SUPABASE_KEY di file supabase-config.js terlebih dahulu."
        );
    }
    if (!sb) {
        throw new Error(
            "Library Supabase gagal dimuat. Pastikan perangkat terhubung ke internet."
        );
    }
    return sb;
}

/* =====================================================================
   === BAGIAN 1: AUTENTIKASI & TOMBOL KELUAR ===
   ===================================================================== */
async function getSession() {
    if (!sb) return null;
    const { data, error } = await sb.auth.getSession();
    if (error) return null;
    return data.session || null;
}

function terjemahkanErrorAuth(error) {
    const pesan = String(error?.message || "");
    if (pesan.includes("Invalid login credentials")) {
        return "Email atau password salah.";
    }
    if (pesan.includes("Email not confirmed")) {
        return "Email belum dikonfirmasi. Aktifkan auto-confirm pada akun di Authentication -> Users Supabase.";
    }
    if (pesan.includes("Failed to fetch")) {
        return "Tidak bisa terhubung ke server Supabase. Cek koneksi internet dan Project URL.";
    }
    return pesan || "Terjadi kesalahan saat masuk.";
}

async function signIn(email, password) {
    const client = ensureClient();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
        throw new Error(terjemahkanErrorAuth(error));
    }
    return data.session;
}

async function signOut() {
    try {
        if (sb) await sb.auth.signOut();
    } finally {
        window.location.replace("login.html");
    }
}

function injectAuthStyles() {
    if (document.getElementById("sik-auth-style")) return;
    const style = document.createElement("style");
    style.id = "sik-auth-style";
    style.textContent = `
        .sik-topbar-right {
            display: flex;
            align-items: center;
            gap: 10px;
            flex-wrap: wrap;
        }
        .sik-logout-btn {
            background-color: #ffffff;
            color: #dc2626;
            border: 1px solid #fecaca;
            border-radius: 999px;
            padding: 7px 14px;
            font-size: 0.82rem;
            font-weight: 600;
            cursor: pointer;
            transition: background-color 0.2s ease;
        }
        .sik-logout-btn:hover {
            background-color: #fef2f2;
        }
    `;
    document.head.appendChild(style);
}

function mountLogoutButton(email) {
    if (document.getElementById("sik-logout-btn")) return;
    const topbar = document.querySelector(".topbar");
    if (!topbar) return;

    injectAuthStyles();

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "sik-logout-btn";
    btn.className = "sik-logout-btn";
    btn.textContent = "Keluar";
    if (email) btn.title = `Keluar dari ${email}`;
    btn.addEventListener("click", () => {
        if (confirm("Keluar dari akun SIkeuangan?")) {
            signOut();
        }
    });

    const badge = topbar.querySelector(".user-badge");
    if (badge) {
        if (email) badge.title = email;
        const wrapper = document.createElement("div");
        wrapper.className = "sik-topbar-right";
        badge.parentNode.insertBefore(wrapper, badge);
        wrapper.appendChild(badge);
        wrapper.appendChild(btn);
    } else {
        topbar.appendChild(btn);
    }
}

async function requireAuth() {
    if (!isConfigured() || !sb) {
        window.location.replace("login.html");
        return null;
    }

    const session = await getSession();
    if (!session) {
        window.location.replace("login.html");
        return null;
    }

    mountLogoutButton(session.user?.email || "");

    if (!SIK_STATE.authListenerReady) {
        SIK_STATE.authListenerReady = true;
        sb.auth.onAuthStateChange((event) => {
            if (event === "SIGNED_OUT") {
                window.location.replace("login.html");
            }
        });
    }

    return session;
}

/* =====================================================================
   === BAGIAN 2: OPERASI DATABASE (6 TABEL SUPABASE) ===
   ===================================================================== */

// --- 1. Tabel transaksi ---
async function fetchAllTransaksi() {
    const client = ensureClient();
    const { data, error } = await client
        .from("transaksi")
        .select("id, tanggal, nama, keterangan, kategori, jenis, nominal, created_at")
        .order("tanggal", { ascending: false })
        .order("created_at", { ascending: false });

    if (error) throw error;
    return (data || []).map((row) => ({
        id: row.id,
        tanggal: row.tanggal,
        nama: row.nama,
        keterangan: row.keterangan,
        kategori: row.kategori,
        jenis: row.jenis,
        nominal: Number(row.nominal) || 0,
        createdAt: row.created_at || ""
    }));
}

async function insertTransaksi(item) {
    const client = ensureClient();
    const payload = {
        id: item.id,
        tanggal: item.tanggal,
        nama: item.nama,
        keterangan: item.keterangan,
        kategori: item.kategori,
        jenis: item.jenis,
        nominal: Math.round(Number(item.nominal) || 0)
    };
    const { error } = await client.from("transaksi").insert(payload);
    if (error) throw error;
}

async function deleteTransaksi(id) {
    const client = ensureClient();
    const { error } = await client.from("transaksi").delete().eq("id", id);
    if (error) throw error;
}

// --- 2. Tabel anggota ---
async function fetchAnggota() {
    const client = ensureClient();
    const { data, error } = await client
        .from("anggota")
        .select("id, nama, jabatan, kontak")
        .order("nama", { ascending: true });

    if (error) throw error;
    return (data || []).map((row) => ({
        id: row.id,
        nama: row.nama,
        jabatan: row.jabatan || "",
        kontak: row.kontak || ""
    }));
}

async function insertAnggota(item) {
    const client = ensureClient();
    const { error } = await client.from("anggota").insert({
        id: item.id,
        nama: item.nama,
        jabatan: item.jabatan || "",
        kontak: item.kontak || ""
    });
    if (error) throw error;
}

async function deleteAnggota(id) {
    const client = ensureClient();
    const { error } = await client.from("anggota").delete().eq("id", id);
    if (error) throw error;
}

// --- 3. Tabel iuran_bayar ---
async function fetchIuranBayar() {
    const client = ensureClient();
    const { data, error } = await client
        .from("iuran_bayar")
        .select("id, anggota_id, periode, tanggal_bayar, nominal, keterangan, catat_ke_kas, transaksi_id");

    if (error) throw error;
    return (data || []).map((row) => ({
        id: row.id,
        anggotaId: row.anggota_id,
        periode: row.periode,
        tanggalBayar: row.tanggal_bayar,
        nominal: Number(row.nominal) || 0,
        keterangan: row.keterangan,
        catatKeKas: Boolean(row.catat_ke_kas),
        transaksiId: row.transaksi_id || null
    }));
}

async function insertIuranBayar(item) {
    const client = ensureClient();
    const { error } = await client.from("iuran_bayar").insert({
        id: item.id,
        anggota_id: item.anggotaId,
        periode: item.periode,
        tanggal_bayar: item.tanggalBayar,
        nominal: Math.round(Number(item.nominal) || 0),
        keterangan: item.keterangan,
        catat_ke_kas: Boolean(item.catatKeKas),
        transaksi_id: item.transaksiId || null
    });
    if (error) throw error;
}

async function deleteIuranBayar(id) {
    const client = ensureClient();
    const { error } = await client.from("iuran_bayar").delete().eq("id", id);
    if (error) throw error;
}

// --- 4. Tabel pengaturan_iuran ---
async function fetchPengaturanIuran() {
    const client = ensureClient();
    const { data, error } = await client
        .from("pengaturan_iuran")
        .select("nominal_default")
        .eq("id", 1)
        .maybeSingle();

    if (error) throw error;
    return {
        nominalDefault: data ? Number(data.nominal_default) || 0 : 20000
    };
}

async function savePengaturanIuran(nominalDefault) {
    const client = ensureClient();
    const { error } = await client.from("pengaturan_iuran").upsert(
        {
            id: 1,
            nominal_default: Math.round(Number(nominalDefault) || 0),
            updated_at: new Date().toISOString()
        },
        { onConflict: "id" }
    );
    if (error) throw error;
}

// --- 5. Tabel kas_posisi ---
async function fetchKasPosisi() {
    const client = ensureClient();
    const { data, error } = await client
        .from("kas_posisi")
        .select("tunai, bank, catatan, updated_at")
        .eq("id", 1)
        .maybeSingle();

    if (error) throw error;
    return {
        tunai: data ? Number(data.tunai) || 0 : 0,
        bank: data ? Number(data.bank) || 0 : 0,
        catatan: data?.catatan || "",
        updatedAt: data?.updated_at || ""
    };
}

async function saveKasPosisi({ tunai, bank, catatan }) {
    const client = ensureClient();
    const waktu = new Date().toISOString();
    const { error } = await client.from("kas_posisi").upsert(
        {
            id: 1,
            tunai: Math.round(Number(tunai) || 0),
            bank: Math.round(Number(bank) || 0),
            catatan: catatan || "",
            updated_at: waktu
        },
        { onConflict: "id" }
    );
    if (error) throw error;
    return waktu;
}

// --- 6. Tabel kas_target ---
async function fetchKasTarget() {
    const client = ensureClient();
    const { data, error } = await client
        .from("kas_target")
        .select("target_kas, saldo_minimum")
        .eq("id", 1)
        .maybeSingle();

    if (error) throw error;
    return {
        targetKas: data ? Number(data.target_kas) || 0 : 0,
        saldoMinimum: data ? Number(data.saldo_minimum) || 0 : 0
    };
}

async function saveKasTarget({ targetKas, saldoMinimum }) {
    const client = ensureClient();
    const { error } = await client.from("kas_target").upsert(
        {
            id: 1,
            target_kas: Math.round(Number(targetKas) || 0),
            saldo_minimum: Math.round(Number(saldoMinimum) || 0),
            updated_at: new Date().toISOString()
        },
        { onConflict: "id" }
    );
    if (error) throw error;
}

window.SIK = {
    client: sb,
    isConfigured,
    getSession,
    signIn,
    signOut,
    requireAuth,
    fetchAllTransaksi,
    insertTransaksi,
    deleteTransaksi,
    fetchAnggota,
    insertAnggota,
    deleteAnggota,
    fetchIuranBayar,
    insertIuranBayar,
    deleteIuranBayar,
    fetchPengaturanIuran,
    savePengaturanIuran,
    fetchKasPosisi,
    saveKasPosisi,
    fetchKasTarget,
    saveKasTarget
};