/* ============================================================================
   PENGATURAN GOOGLE SHEETS — HANYA BARIS INI YANG PERLU DIISI PENGURUS
   ----------------------------------------------------------------------------
   Cara mendapatkan link-nya:
   1. Buka Google Sheets -> Extensions -> Apps Script -> tempel isi apps-script.gs
   2. Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone)
   3. Salin Web app URL yang muncul, lalu tempel di dalam tanda kutip di bawah ini.

   CATATAN:
   Selama masih bertuliskan "ISI_LINK_GOOGLE_SCRIPT_DISINI", aplikasi otomatis
   berjalan dalam MODE DEMO LOKAL (data disimpan di browser saja untuk uji coba).
   ============================================================================ */
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyQwmkwXK0crP3AKR-xTP8mV5euWVNnYHhtCKTP7LmVw_TfhI64yqDDsfv12XDjVg7Hog/exec";
/* ===================== AKHIR PENGATURAN GOOGLE SHEETS ======================= */

const IURAN_MINGGUAN = 10000;

const NAMA_AWAL_25 = [
  "Tri Maulid Dyah",
  "Khauro Sofiana Elfirdaus",
  "Vita Rahmatun Nazilah",
  "Utsman Noto Kusumo",
  "Dewi Maulani",
  "Tasiya Delia Ratna Sari",
  "Shela Rahmawati",
  "Kurnia Habibah",
  "Ardina Dwi Yulia Putri",
  "Andan Dewi Sasmita",
  "Sadhita Arfila Zaroh",
  "Tria Fatma Putri",
  "Alysia Aristawati Siswoyo Putri",
  "Habiba Fahmiatul Ilmiyah",
  "Putri Candya Amalia",
  "Lintang Prety Sinar Pemula",
  "Sevia Febry Margareta",
  "Herliani Eka Saputri",
  "Ningsi",
  "Yessica Putri Assidik",
  "Nida Ayu Rizkiyah Rahmah",
  "Erlina Regita Cahyani",
  "Latif Sulistya Halim",
  "Rendy Dwi Andika Putra",
  "Siti Shofiyah"
];

/* ============================================================================
   JADWAL MINGGU KAS (HARI SENIN, DESEMBER 2026 – APRIL 2027)
   ============================================================================ */
const GRUP_BULAN_DEF = [
  { nama: "Desember 2026", singkat: "Des", tahun: 2026, bulanNo: 12, items: [[2, 7], [3, 14], [4, 21], [5, 28]] },
  { nama: "Januari 2027",  singkat: "Jan", tahun: 2027, bulanNo: 1,  items: [[1, 4], [2, 11], [3, 18], [4, 25]] },
  { nama: "Februari 2027", singkat: "Feb", tahun: 2027, bulanNo: 2,  items: [[1, 1], [2, 8], [3, 15], [4, 22]] },
  { nama: "Maret 2027",    singkat: "Mar", tahun: 2027, bulanNo: 3,  items: [[1, 1], [2, 8, true], [3, 15, true], [4, 22], [5, 29]] },
  { nama: "April 2027",    singkat: "Apr", tahun: 2027, bulanNo: 4,  items: [[1, 5], [2, 12], [3, 19], [4, 26, true]] }
];

const pad2 = (n) => String(n).padStart(2, "0");
const DAFTAR_MINGGU = [];
const GRUP_BULAN = GRUP_BULAN_DEF.map((g) => {
  const weeks = g.items.map(([ke, tgl, libur = false]) => {
    const kode = `${g.tahun}-${pad2(g.bulanNo)}-${pad2(tgl)}`;
    const w = {
      kode,
      ke,
      tgl,
      libur: Boolean(libur),
      singkat: g.singkat,
      bulanNama: g.nama,
      labelPendek: `${tgl} ${g.singkat}`,
      labelLengkap: `Minggu ke-${ke} (${tgl} ${g.singkat} ${g.tahun})`
    };
    DAFTAR_MINGGU.push(w);
    return w;
  });
  return { ...g, weeks };
});

const JUMLAH_MINGGU_AKTIF = DAFTAR_MINGGU.filter((w) => !w.libur).length; // 18 minggu aktif
const TARGET_PER_MAHASISWA = JUMLAH_MINGGU_AKTIF * IURAN_MINGGUAN;     // Rp180.000

/* ============================================================================
   UTILITAS TANGGAL, FORMAT & DOM
   ============================================================================ */
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (str) => String(str ?? "").replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

const formatRp = (n) => "Rp" + Math.round(Number(n) || 0).toLocaleString("id-ID");

function localYMD(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function addDaysYMD(ymd, days) {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return localYMD(dt);
}

// Parameter ?today=YYYY-MM-DD hanya dipakai jika ingin mensimulasikan tanggal tertentu saat pengujian
const paramToday = new URLSearchParams(location.search).get("today");
const TODAY = /^\d{4}-\d{2}-\d{2}$/.test(paramToday || "") ? paramToday : localYMD(new Date());

const NAMA_HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const NAMA_BULAN_PENDEK = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const NAMA_BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function formatTanggalIndo(ymd, denganHari = false) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd || "")) return ymd || "-";
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const dasar = `${d} ${NAMA_BULAN_PANJANG[m - 1]} ${y}`;
  return denganHari ? `${NAMA_HARI[dt.getDay()]}, ${dasar}` : dasar;
}

function formatTanggalSingkat(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd || "")) return "";
  const [, m, d] = ymd.split("-");
  return `${d}/${m}`;
}

function formatTanggalDMY(ymd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd || "")) return "-";
  const [y, m, d] = ymd.split("-");
  return `${d}/${m}/${y}`;
}

function formatWaktuCetak() {
  const now = new Date();
  return `${formatTanggalIndo(localYMD(now), true)}, pukul ${pad2(now.getHours())}:${pad2(now.getMinutes())} WIB`;
}

function bersihNama(str) {
  return String(str || "").replace(/^\s*\d+[.)\-:]\s*/, "").replace(/\s+/g, " ").trim();
}

function getMingguBerjalan() {
  return DAFTAR_MINGGU.find((w) => TODAY >= w.kode && TODAY <= addDaysYMD(w.kode, 6)) || null;
}

function getMingguDitagih() {
  return DAFTAR_MINGGU.filter((w) => !w.libur && w.kode <= TODAY);
}

function getInfoBayar(mhs, weekKode) {
  const rec = mhs?.pembayaran?.[weekKode];
  if (!rec) return null;
  if (rec === true) return { lunas: true, tanggal: "" };
  if (rec.lunas) return { lunas: true, tanggal: rec.tanggal || "" };
  return null;
}

function getTunggakanMahasiswa(mhs, dueWeeks = getMingguDitagih()) {
  return dueWeeks.filter((w) => !getInfoBayar(mhs, w.kode));
}

function getTotalBayarMahasiswa(mhs) {
  return DAFTAR_MINGGU.reduce((sum, w) => (!w.libur && getInfoBayar(mhs, w.kode) ? sum + IURAN_MINGGUAN : sum), 0);
}

/* ============================================================================
   LAPISAN DATA: GOOGLE SHEETS (APPS SCRIPT) ATAU MODE DEMO LOKAL
   ============================================================================ */
const MODE_DEMO = !GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL.startsWith("ISI_");

function createGoogleSheetsBackend() {
  const K_CREDS = "kas005_gs_creds_v1";
  const JABATAN_MAP = {
    ketuakelas: "Ketua",
    sekertaris: "Sekertaris",
    bendahara1: "Bendahara 1",
    bendahara2: "Bendahara 2"
  };
  let mhsListeners = [];
  let trxListeners = [];
  let authCb = null;
  let cacheMhs = [];
  let cacheTrx = [];
  let pollTimer = null;
  let inflightGet = null;
  let inflightPost = 0;

  let creds = null;
  try {
    const raw = sessionStorage.getItem(K_CREDS);
    if (raw) creds = JSON.parse(raw);
  } catch {}

  const saveCreds = (c) => {
    creds = c;
    try {
      if (c) sessionStorage.setItem(K_CREDS, JSON.stringify(c));
      else sessionStorage.removeItem(K_CREDS);
    } catch {}
  };

  const emit = (mhs, trx) => {
    cacheMhs = Array.isArray(mhs) ? mhs : [];
    cacheTrx = Array.isArray(trx) ? trx : [];
    mhsListeners.forEach((fn) => fn(structuredClone(cacheMhs)));
    trxListeners.forEach((fn) => fn(structuredClone(cacheTrx)));
  };

  async function fetchGet() {
    if (inflightGet) return inflightGet;
    inflightGet = (async () => {
      const sep = GOOGLE_SCRIPT_URL.includes("?") ? "&" : "?";
      const res = await fetch(`${GOOGLE_SCRIPT_URL}${sep}t=${Date.now()}`, {
        method: "GET",
        redirect: "follow",
        cache: "no-store"
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Gagal membaca Google Sheets.");
      emit(data.mahasiswa, data.transaksi);
      return data;
    })();
    try { return await inflightGet; }
    finally { inflightGet = null; }
  }

  async function postAction(action, payload = {}, customAuth = null) {
    inflightPost++;
    try {
      const res = await fetch(GOOGLE_SCRIPT_URL, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action, auth: customAuth || creds, payload })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data.ok) {
        const err = new Error(data.error || "Gagal menyimpan ke Google Sheets.");
        if (data.code) err.code = data.code;
        throw err;
      }
      if (Array.isArray(data.mahasiswa) && Array.isArray(data.transaksi)) {
        emit(data.mahasiswa, data.transaksi);
      }
      return data;
    } finally {
      inflightPost = Math.max(0, inflightPost - 1);
    }
  }

  const startPolling = () => {
    if (pollTimer) return;
    pollTimer = setInterval(() => {
      if (!document.hidden && inflightPost === 0 && (mhsListeners.length || trxListeners.length)) {
        fetchGet().catch(() => {});
      }
    }, 15000);
  };

  return {
    modeDemo: false,
    onAuthChange(cb) {
      authCb = cb;
      const u = creds?.username?.toLowerCase();
      setTimeout(() => cb(creds ? { email: JABATAN_MAP[u] ? `${JABATAN_MAP[u]} (${u})` : creds.username } : null), 0);
    },
    async loginPengurus(username, password) {
      const clean = username.trim().toLowerCase();
      const authObj = { username: clean, password };
      await postAction("verifyLogin", {}, authObj);
      saveCreds(authObj);
      if (authCb) authCb({ email: JABATAN_MAP[clean] ? `${JABATAN_MAP[clean]} (${clean})` : clean });
    },
    async logoutPengurus() {
      saveCreds(null);
      if (authCb) authCb(null);
    },
    subscribeMahasiswa(onData, onError) {
      mhsListeners.push(onData);
      startPolling();
      fetchGet().catch((e) => onError && onError(e));
      return () => { mhsListeners = mhsListeners.filter((f) => f !== onData); };
    },
    subscribeTransaksi(onData, onError) {
      trxListeners.push(onData);
      startPolling();
      if (cacheTrx.length) setTimeout(() => onData(structuredClone(cacheTrx)), 0);
      else fetchGet().catch((e) => onError && onError(e));
      return () => { trxListeners = trxListeners.filter((f) => f !== onData); };
    },
    muat25Nama: (names, startUrutan = 1) => postAction("muat25Nama", { names, startUrutan }),
    tambahMahasiswa: (names, startUrutan) => postAction("tambahMahasiswa", { names, startUrutan }),
    ubahNamaMahasiswa: (id, nama) => postAction("ubahNamaMahasiswa", { id, nama }),
    hapusMahasiswa: (id) => postAction("hapusMahasiswa", { id }),
    async setBayar(id, weekKode, tanggal) {
      const prev = structuredClone(cacheMhs);
      const item = cacheMhs.find((m) => m.id === id);
      if (item) {
        item.pembayaran = item.pembayaran || {};
        item.pembayaran[weekKode] = { lunas: true, tanggal };
        mhsListeners.forEach((fn) => fn(structuredClone(cacheMhs)));
      }
      try {
        await postAction("setBayar", { id, weekKode, tanggal });
      } catch (e) {
        cacheMhs = prev;
        mhsListeners.forEach((fn) => fn(structuredClone(cacheMhs)));
        throw e;
      }
    },
    async batalBayar(id, weekKode) {
      const prev = structuredClone(cacheMhs);
      const item = cacheMhs.find((m) => m.id === id);
      if (item && item.pembayaran) {
        delete item.pembayaran[weekKode];
        mhsListeners.forEach((fn) => fn(structuredClone(cacheMhs)));
      }
      try {
        await postAction("batalBayar", { id, weekKode });
      } catch (e) {
        cacheMhs = prev;
        mhsListeners.forEach((fn) => fn(structuredClone(cacheMhs)));
        throw e;
      }
    },
    tambahTransaksi: (trx) => postAction("tambahTransaksi", trx),
    ubahTransaksi: (id, trx) => postAction("ubahTransaksi", { id, ...trx }),
    hapusTransaksi: (id) => postAction("hapusTransaksi", { id })
  };
}

function createLocalDemoBackend() {
  const K_MHS = "kas005_demo_mhs_v1";
  const K_TRX = "kas005_demo_trx_v1";
  const K_SEEDED = "kas005_demo_seeded_v1";
  const K_AUTH = "kas005_demo_pengurus_v1";
  let mhsListeners = [];
  let trxListeners = [];
  let authCb = null;

  const mem = {};
  const storageGet = (k) => { try { return localStorage.getItem(k); } catch { return mem[k] ?? null; } };
  const storageSet = (k, v) => { try { localStorage.setItem(k, v); } catch { mem[k] = v; } };
  const sessGet = (k) => { try { return sessionStorage.getItem(k); } catch { return mem[k] ?? null; } };
  const sessSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch { mem[k] = v; } };
  const sessDel = (k) => { try { sessionStorage.removeItem(k); } catch { delete mem[k]; } };

  const readJson = (key) => {
    try { return JSON.parse(storageGet(key)) || []; }
    catch { return []; }
  };

  // Saat uji coba lokal pertama kali (mode demo), isi otomatis 25 nama kelas agar tab Anggota langsung bisa dicoba
  if (!storageGet(K_SEEDED) && !readJson(K_MHS).length) {
    storageSet(K_SEEDED, "1");
    const awal = NAMA_AWAL_25.map((nama, idx) => ({
      id: `m_init_${idx + 1}`,
      urutan: idx + 1,
      nama,
      pembayaran: {}
    }));
    storageSet(K_MHS, JSON.stringify(awal));
  }

  const sortMhs = (arr) => [...arr].sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
  const sortTrx = (arr) => [...arr].sort((a, b) =>
    (b.tanggal || "").localeCompare(a.tanggal || "") || (b.dibuatPada || 0) - (a.dibuatPada || 0)
  );

  const saveMhs = (arr) => {
    const sorted = sortMhs(arr);
    storageSet(K_MHS, JSON.stringify(sorted));
    mhsListeners.forEach((fn) => fn(structuredClone(sorted)));
  };

  const saveTrx = (arr) => {
    const sorted = sortTrx(arr);
    storageSet(K_TRX, JSON.stringify(sorted));
    trxListeners.forEach((fn) => fn(structuredClone(sorted)));
  };

  const DEMO_ACCOUNTS = {
    ketuakelas: { pass: "kelaslimakaya1", label: "Ketua" },
    sekertaris: { pass: "kelaslimakaya2", label: "Sekertaris" },
    bendahara1: { pass: "kelaslimakaya3", label: "Bendahara 1" },
    bendahara2: { pass: "kelaslimakaya4", label: "Bendahara 2" }
  };

  return {
    modeDemo: true,
    onAuthChange(cb) {
      authCb = cb;
      const saved = sessGet(K_AUTH);
      const acc = saved && DEMO_ACCOUNTS[saved];
      setTimeout(() => cb(acc ? { email: `${acc.label} (${saved})` } : null), 0);
    },
    async loginPengurus(username, password) {
      if (!username.trim() || !password) throw new Error("Username dan kata sandi wajib diisi.");
      const clean = username.trim().toLowerCase();
      const acc = Object.prototype.hasOwnProperty.call(DEMO_ACCOUNTS, clean) ? DEMO_ACCOUNTS[clean] : null;
      if (!acc || acc.pass !== password) {
        const err = new Error("Username atau kata sandi salah.");
        err.code = "auth/invalid-credential";
        throw err;
      }
      sessSet(K_AUTH, clean);
      if (authCb) authCb({ email: `${acc.label} (${clean})` });
    },
    async logoutPengurus() {
      sessDel(K_AUTH);
      if (authCb) authCb(null);
    },
    subscribeMahasiswa(onData) {
      mhsListeners.push(onData);
      setTimeout(() => onData(sortMhs(readJson(K_MHS))), 0);
      return () => { mhsListeners = mhsListeners.filter((f) => f !== onData); };
    },
    subscribeTransaksi(onData) {
      trxListeners.push(onData);
      setTimeout(() => onData(sortTrx(readJson(K_TRX))), 0);
      return () => { trxListeners = trxListeners.filter((f) => f !== onData); };
    },
    async muat25Nama(names, startUrutan = 1) {
      const list = readJson(K_MHS);
      names.forEach((nama, idx) => {
        list.push({ id: `m_${Date.now()}_${idx}`, urutan: startUrutan + idx, nama, pembayaran: {} });
      });
      saveMhs(list);
    },
    async tambahMahasiswa(names, startUrutan) {
      const list = readJson(K_MHS);
      names.forEach((nama, idx) => {
        list.push({ id: `m_${Date.now()}_${idx}`, urutan: startUrutan + idx, nama, pembayaran: {} });
      });
      saveMhs(list);
    },
    async ubahNamaMahasiswa(id, nama) {
      const list = readJson(K_MHS);
      const item = list.find((m) => m.id === id);
      if (item) { item.nama = nama; saveMhs(list); }
    },
    async hapusMahasiswa(id) {
      saveMhs(readJson(K_MHS).filter((m) => m.id !== id));
    },
    async setBayar(id, weekKode, tanggal) {
      const list = readJson(K_MHS);
      const item = list.find((m) => m.id === id);
      if (item) {
        item.pembayaran = item.pembayaran || {};
        item.pembayaran[weekKode] = { lunas: true, tanggal };
        saveMhs(list);
      }
    },
    async batalBayar(id, weekKode) {
      const list = readJson(K_MHS);
      const item = list.find((m) => m.id === id);
      if (item && item.pembayaran) {
        delete item.pembayaran[weekKode];
        saveMhs(list);
      }
    },
    async tambahTransaksi(trx) {
      const list = readJson(K_TRX);
      list.push({ id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, ...trx, dibuatPada: Date.now() });
      saveTrx(list);
    },
    async ubahTransaksi(id, trx) {
      const list = readJson(K_TRX);
      const item = list.find((t) => t.id === id);
      if (item) {
        Object.assign(item, trx);
        saveTrx(list);
      }
    },
    async hapusTransaksi(id) {
      saveTrx(readJson(K_TRX).filter((t) => t.id !== id));
    }
  };
}

/* ============================================================================
   STATE APLIKASI
   ============================================================================ */
const STATE = {
  backend: null,
  mahasiswa: [],
  transaksi: [],
  dataSiap: false,
  role: null,             // "pengurus" | "anggota" | null
  pengurusUser: null,
  anggotaId: null,
  filterTrx: "semua",
  lastPopKey: null,
  scrolledAwal: false
};

const SESSION_ANGGOTA_KEY = "kas005_anggota_id";
const safeSessGet = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const safeSessSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch {} };
const safeSessDel = (k) => { try { sessionStorage.removeItem(k); } catch {} };

/* ============================================================================
   TOAST & MODAL DIALOG
   ============================================================================ */
function showToast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("tampil");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.remove("tampil"), 2600);
}

function showModal({ judul, isiHTML, buttons }) {
  return new Promise((resolve) => {
    const dlg = $("#modalDialog");
    dlg.innerHTML = `
      <div class="modal-box">
        <h3 class="modal-title">${esc(judul)}</h3>
        <div class="modal-body">${isiHTML}</div>
        <div class="modal-footer">
          ${buttons.map((b, i) => `<button type="button" class="btn ${b.cls || "btn-outline"}" data-idx="${i}">${esc(b.label)}</button>`).join("")}
        </div>
      </div>`;

    let closed = false;
    const onNativeClose = () => {
      if (closed) return;
      closed = true;
      resolve(null);
    };
    const finish = (val) => {
      if (closed) return;
      closed = true;
      dlg.removeEventListener("close", onNativeClose);
      if (dlg.open) {
        dlg.addEventListener("close", () => resolve(val), { once: true });
        dlg.close();
      } else {
        resolve(val);
      }
    };

    dlg.addEventListener("close", onNativeClose);
    dlg.querySelectorAll("button[data-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const spec = buttons[Number(btn.dataset.idx)];
        const val = typeof spec.onClick === "function" ? spec.onClick(dlg) : spec.value;
        if (val === undefined) return; // tetap buka modal jika validasi gagal
        finish(val);
      });
    });

    dlg.showModal();
    const firstInput = dlg.querySelector("input, select, textarea");
    if (firstInput) firstInput.focus();
  });
}

function confirmModal(judul, pesanHTML, labelYa = "Ya, Lanjutkan", bahaya = true) {
  return showModal({
    judul,
    isiHTML: pesanHTML,
    buttons: [
      { label: "Batal", cls: "btn-outline", value: false },
      { label: labelYa, cls: bahaya ? "btn-danger" : "btn-primary", value: true }
    ]
  });
}

async function runSafe(promise, errMsg = "Gagal menyimpan data. Periksa koneksi internet Anda.") {
  try {
    await promise;
    return true;
  } catch (err) {
    console.error(err);
    showToast(errMsg);
    return false;
  }
}

/* ============================================================================
   PERHITUNGAN KEUANGAN & RINGKASAN
   ============================================================================ */
function hitungKeuangan() {
  const jumlahMhs = STATE.mahasiswa.length;
  const dueWeeks = getMingguDitagih();
  const mingguBerjalan = getMingguBerjalan();
  const targetTotalIuran = jumlahMhs * TARGET_PER_MAHASISWA;
  const targetDueIuran = jumlahMhs * dueWeeks.length * IURAN_MINGGUAN;

  let totalIuranMasuk = 0;
  let totalIuranDueMasuk = 0;

  const totalPerBulan = GRUP_BULAN.map((g) => {
    const aktif = g.weeks.filter((w) => !w.libur);
    let masuk = 0;
    STATE.mahasiswa.forEach((m) => {
      aktif.forEach((w) => {
        if (getInfoBayar(m, w.kode)) masuk += IURAN_MINGGUAN;
      });
    });
    totalIuranMasuk += masuk;
    return {
      bulanNama: g.nama,
      singkat: g.singkat,
      colspan: g.weeks.length,
      masuk,
      target: aktif.length * jumlahMhs * IURAN_MINGGUAN
    };
  });

  STATE.mahasiswa.forEach((m) => {
    dueWeeks.forEach((w) => {
      if (getInfoBayar(m, w.kode)) totalIuranDueMasuk += IURAN_MINGGUAN;
    });
  });

  const persenTotal = targetTotalIuran > 0 ? Math.round((totalIuranMasuk / targetTotalIuran) * 100) : 0;
  const persenDue = targetDueIuran > 0 ? Math.round((totalIuranDueMasuk / targetDueIuran) * 100) : 100;

  let totalPemasukanLain = 0;
  let totalPengeluaran = 0;
  STATE.transaksi.forEach((t) => {
    const nom = Number(t.nominal) || 0;
    if (t.jenis === "pemasukan") totalPemasukanLain += nom;
    else if (t.jenis === "pengeluaran") totalPengeluaran += nom;
  });

  const saldoAkhir = totalIuranMasuk + totalPemasukanLain - totalPengeluaran;
  const penunggak = STATE.mahasiswa
    .map((m) => ({ mhs: m, minggu: getTunggakanMahasiswa(m, dueWeeks) }))
    .filter((x) => x.minggu.length > 0);
  const totalTunggakan = penunggak.reduce((s, x) => s + x.minggu.length * IURAN_MINGGUAN, 0);

  return {
    jumlahMhs,
    dueWeeks,
    mingguBerjalan,
    targetTotalIuran,
    targetDueIuran,
    totalIuranMasuk,
    totalIuranDueMasuk,
    persenTotal,
    persenDue,
    totalPerBulan,
    totalPemasukanLain,
    totalPengeluaran,
    saldoAkhir,
    penunggak,
    totalTunggakan
  };
}

/* ============================================================================
   RENDER OVERLAY LOGIN & AUTOCOMPLETE ANGGOTA
   ============================================================================ */
let saranIndex = -1;

function switchLoginTab(mode) {
  const isAnggota = mode === "anggota";
  $("#tabAnggota").classList.toggle("aktif", isAnggota);
  $("#tabAnggota").setAttribute("aria-selected", String(isAnggota));
  $("#tabPengurus").classList.toggle("aktif", !isAnggota);
  $("#tabPengurus").setAttribute("aria-selected", String(!isAnggota));
  $("#formAnggota").hidden = !isAnggota;
  $("#formPengurus").hidden = isAnggota;
  $("#errorAnggota").textContent = "";
  $("#errorPengurus").textContent = "";
  if (isAnggota) $("#inputNamaAnggota").focus();
  else $("#inputUsername").focus();
}

function getFilteredSaran(query) {
  const q = query.trim().toLowerCase();
  const sumber = STATE.mahasiswa.length
    ? STATE.mahasiswa.map((m) => ({ id: m.id, nama: m.nama, dariDb: true }))
    : [];
  if (!q) return sumber;
  return sumber.filter((s) => s.nama.toLowerCase().includes(q));
}

function renderSaranNama(buka = true) {
  const ul = $("#daftarSaranNama");
  const inp = $("#inputNamaAnggota");
  if (!buka) { ul.hidden = true; return; }
  const daftar = getFilteredSaran(inp.value);

  if (!STATE.dataSiap) {
    ul.innerHTML = `<li style="padding:10px;color:#64748b;font-size:13px;">Memuat daftar nama kelas...</li>`;
    ul.hidden = false;
    return;
  }
  if (!STATE.mahasiswa.length) {
    ul.innerHTML = `<li style="padding:10px;color:#64748b;font-size:13px;">Daftar nama kelas belum dimuat oleh Pengurus.</li>`;
    ul.hidden = false;
    return;
  }
  if (!daftar.length) {
    ul.innerHTML = `<li style="padding:10px;color:#b91c1c;font-size:13px;">Nama tidak ditemukan. Coba ketik sebagian nama.</li>`;
    ul.hidden = false;
    return;
  }

  saranIndex = Math.min(saranIndex, daftar.length - 1);
  ul.innerHTML = daftar.map((item, idx) => `
    <li role="option">
      <button type="button" class="${idx === saranIndex ? "sorot" : ""}" data-pilih-id="${esc(item.id)}" data-pilih-nama="${esc(item.nama)}">
        <span>${esc(item.nama)}</span>
        <small>Pilih</small>
      </button>
    </li>`).join("");
  ul.hidden = false;
}

function masukSebagaiAnggota(mhs) {
  STATE.role = "anggota";
  STATE.anggotaId = mhs.id;
  safeSessSet(SESSION_ANGGOTA_KEY, mhs.id);
  $("#daftarSaranNama").hidden = true;
  $("#errorAnggota").textContent = "";
  renderApp();
}

/* ============================================================================
   RENDER DASHBOARD
   ============================================================================ */
function renderApp() {
  const loginOverlay = $("#loginOverlay");
  const dashboard = $("#dashboard");

  if (!STATE.role) {
    loginOverlay.hidden = false;
    dashboard.hidden = true;
    $("#demoNoticeLogin").hidden = !MODE_DEMO;
    return;
  }

  // Jika anggota masuk namun id-nya terhapus di server
  if (STATE.role === "anggota" && STATE.dataSiap) {
    const masihAda = STATE.mahasiswa.find((m) => m.id === STATE.anggotaId);
    if (!masihAda) {
      STATE.role = null;
      STATE.anggotaId = null;
      safeSessDel(SESSION_ANGGOTA_KEY);
      loginOverlay.hidden = false;
      dashboard.hidden = true;
      $("#errorAnggota").textContent = "Data mahasiswa tersebut tidak ditemukan atau telah dihapus.";
      return;
    }
  }

  loginOverlay.hidden = true;
  dashboard.hidden = false;
  $("#demoBanner").hidden = !MODE_DEMO;

  const isPengurus = STATE.role === "pengurus";
  document.querySelectorAll(".pengurus-only").forEach((el) => {
    el.hidden = !isPengurus;
  });

  const mhsSaya = isPengurus ? null : STATE.mahasiswa.find((m) => m.id === STATE.anggotaId);
  $("#infoSesi").textContent = isPengurus
    ? `Pengurus: ${STATE.pengurusUser?.email || "pengurus"}`
    : `Anggota: ${mhsSaya ? mhsSaya.nama : "..."} (Hanya Lihat)`;
  $("#infoTanggalHeader").textContent = formatTanggalIndo(TODAY, true);

  const fin = hitungKeuangan();
  renderPersonalCard(fin, mhsSaya);
  renderSummary(fin);
  renderKasMatrix(fin, isPengurus, mhsSaya);
  renderTransaksi(isPengurus);
  if (isPengurus) renderPengurusPanel(fin);
}

function renderPersonalCard(fin, mhsSaya) {
  const card = $("#personalCard");
  if (STATE.role !== "anggota" || !mhsSaya) {
    card.hidden = true;
    return;
  }
  card.hidden = false;

  const totalBayar = getTotalBayarMahasiswa(mhsSaya);
  const jumlahLunas = totalBayar / IURAN_MINGGUAN;
  const tunggakanList = getTunggakanMahasiswa(mhsSaya, fin.dueWeeks);
  const nominalTunggak = tunggakanList.length * IURAN_MINGGUAN;
  const lunasSemua18 = jumlahLunas >= JUMLAH_MINGGU_AKTIF;
  const lunasMingguIni = !fin.mingguBerjalan || fin.mingguBerjalan.libur || Boolean(getInfoBayar(mhsSaya, fin.mingguBerjalan.kode));

  card.classList.remove("lunas", "nunggak");
  card.classList.add(tunggakanList.length === 0 ? "lunas" : "nunggak");

  let badgeHTML = "";
  if (lunasSemua18) {
    badgeHTML = `<span class="status-pill pill-emerald">🏆 100% Lunas Semua (18 Minggu)!</span>`;
  } else if (tunggakanList.length === 0) {
    badgeHTML = `<span class="status-pill pill-emerald">✅ ${lunasMingguIni ? "Lunas Minggu Ini!" : "Lancar Sampai Hari Ini!"}</span>`;
  } else {
    badgeHTML = `<span class="status-pill pill-amber">⏳ Ada ${tunggakanList.length} Minggu Belum Dibayar</span>`;
  }

  const tunggakDetail = tunggakanList.length
    ? `<div style="margin-top:10px;">
        <div style="font-size:13px;font-weight:700;color:#92400e;">Daftar minggu menunggak sampai hari ini (bayar CASH ONLY ke Bendahara):</div>
        <div class="tunggak-chips">
          ${tunggakanList.map((w) => `<span class="tunggak-chip">${esc(w.labelLengkap)} • ${formatRp(IURAN_MINGGUAN)}</span>`).join("")}
        </div>
      </div>`
    : `<div style="margin-top:10px;font-size:13.5px;font-weight:600;color:#065f46;">Mantap! Tidak ada tunggakan kas sampai tanggal ${formatTanggalIndo(TODAY)}.</div>`;

  card.innerHTML = `
    <div class="personal-top">
      <div>
        <div style="font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;">Kartu Status Kas Anda</div>
        <h2 class="personal-name">${esc(mhsSaya.nama)}</h2>
      </div>
      ${badgeHTML}
    </div>
    <div class="personal-stats">
      <div class="mini-stat">
        <span>Total Sudah Dibayar</span>
        <strong style="color:#059669;">${formatRp(totalBayar)}</strong>
      </div>
      <div class="mini-stat">
        <span>Progres Mingguan</span>
        <strong style="color:#312e81;">${jumlahLunas} / ${JUMLAH_MINGGU_AKTIF} Minggu</strong>
      </div>
      <div class="mini-stat">
        <span>Tunggakan Sampai Minggu Ini</span>
        <strong style="color:${nominalTunggak > 0 ? "#dc2626" : "#059669"};">${formatRp(nominalTunggak)}</strong>
      </div>
    </div>
    ${tunggakDetail}`;
}

function renderSummary(fin) {
  let badgeKelas = `<span class="status-pill pill-indigo">${fin.persenTotal}% Total</span>`;
  if (fin.jumlahMhs > 0 && fin.persenTotal >= 100) {
    badgeKelas = `<span class="status-pill pill-emerald">🏆 100% Lunas!</span>`;
  } else if (fin.jumlahMhs > 0 && fin.penunggak.length === 0 && fin.dueWeeks.length > 0) {
    badgeKelas = `<span class="status-pill pill-emerald">✅ Lunas Minggu Ini!</span>`;
  }

  $("#summarySection").innerHTML = `
    <div class="sum-card">
      <div class="sum-top">
        <span class="sum-label">Total Iuran Kas Masuk</span>
        ${badgeKelas}
      </div>
      <div class="sum-value emerald">${formatRp(fin.totalIuranMasuk)}</div>
      <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, fin.persenTotal)}%"></div></div>
      <div class="sum-meta">
        Target ${fin.jumlahMhs} mhs × ${JUMLAH_MINGGU_AKTIF} minggu: <strong>${formatRp(fin.targetTotalIuran)}</strong>
        • Lunas s.d. minggu ini: <strong>${fin.persenDue}%</strong>
      </div>
    </div>

    <div class="sum-card">
      <span class="sum-label">Total Pemasukan Lain</span>
      <div class="sum-value emerald">${formatRp(fin.totalPemasukanLain)}</div>
      <div class="sum-meta">Sumber kas non-iuran</div>
    </div>

    <div class="sum-card">
      <span class="sum-label">Total Pengeluaran</span>
      <div class="sum-value red">${formatRp(fin.totalPengeluaran)}</div>
      <div class="sum-meta">Belanja / keperluan kelas</div>
    </div>

    <div class="sum-card highlight">
      <span class="sum-label">Saldo Akhir Kas Kelas</span>
      <div class="sum-value">${formatRp(fin.saldoAkhir)}</div>
      <div class="sum-meta">Iuran + Pemasukan Lain − Pengeluaran</div>
    </div>`;
}

function renderKasMatrix(fin, isPengurus, mhsSaya) {
  const sub = $("#kasSubInfo");
  const mBerjalan = fin.mingguBerjalan;
  if (mBerjalan) {
    sub.innerHTML = `Minggu berjalan: <strong>${esc(mBerjalan.labelLengkap)}</strong>${mBerjalan.libur ? " (LIBUR — tidak ditagih)" : ""} • Ditagih s.d. hari ini: <strong>${fin.dueWeeks.length} minggu</strong> (${formatRp(fin.dueWeeks.length * IURAN_MINGGUAN)}/mhs)`;
  } else {
    sub.textContent = `Periode Desember 2026 – April 2027 • Ditagih s.d. hari ini: ${fin.dueWeeks.length} minggu (${formatRp(fin.dueWeeks.length * IURAN_MINGGUAN)}/mhs)`;
  }

  const kosong = STATE.mahasiswa.length === 0;
  $("#btnMuat25Top").hidden = !(isPengurus && kosong && STATE.dataSiap);

  const wrap = $("#matrixWrap");
  if (!STATE.dataSiap) {
    wrap.innerHTML = `<div class="empty-box">Memuat data kas kelas dari server...</div>`;
    return;
  }

  if (kosong) {
    wrap.innerHTML = `<div class="empty-box">
      Belum ada data mahasiswa di daftar kas.<br><br>
      ${isPengurus ? `<button type="button" class="btn btn-amber" data-action="muat-25">✨ Muat 25 Nama Awal PPG PGSD Kelas 5</button>` : "Silakan hubungi Pengurus Kelas untuk memuat data mahasiswa."}
    </div>`;
    return;
  }

  const prevLeft = wrap.scrollLeft;
  const prevTop = wrap.scrollTop;

  const headBulan = GRUP_BULAN.map((g, gi) =>
    `<th colspan="${g.weeks.length}" class="sep-bulan ${gi % 2 === 1 ? "bulan-alt" : ""}"><span class="bulan-label">${esc(g.nama)}</span></th>`
  ).join("");

  const headMinggu = GRUP_BULAN.map((g) => g.weeks.map((w, wi) => {
    const isKini = mBerjalan && mBerjalan.kode === w.kode;
    const cls = [
      wi === 0 ? "sep-bulan" : "",
      w.libur ? "libur" : "",
      isKini ? "minggu-kini" : ""
    ].filter(Boolean).join(" ");
    return `<th class="${cls}" title="${esc(w.labelLengkap)}">
      ke-${w.ke}${isKini ? '<span class="badge-kini">Kini</span>' : ""}
      <small>${w.libur ? "LIBUR" : esc(w.labelPendek)}</small>
    </th>`;
  }).join("")).join("");

  const rowsHTML = STATE.mahasiswa.map((m, idx) => {
    const totalBayar = getTotalBayarMahasiswa(m);
    const tunggakMinggu = getTunggakanMahasiswa(m, fin.dueWeeks);
    const nominalTunggak = tunggakMinggu.length * IURAN_MINGGUAN;
    const isSaya = mhsSaya && mhsSaya.id === m.id;

    const cellsHTML = GRUP_BULAN.map((g) => g.weeks.map((w, wi) => {
      const sep = wi === 0 ? "sep-bulan" : "";
      const isKini = mBerjalan && mBerjalan.kode === w.kode ? "minggu-kini" : "";
      if (w.libur) {
        return `<td class="libur ${sep}" title="${esc(w.labelLengkap)} — LIBUR">LIBUR</td>`;
      }
      const bayar = getInfoBayar(m, w.kode);
      const isDue = !bayar && w.kode <= TODAY;
      const isPop = STATE.lastPopKey === `${m.id}:${w.kode}`;
      const cls = [
        "sel-bayar",
        sep,
        isKini,
        bayar ? "lunas" : (isDue ? "due" : ""),
        isPop ? "pop" : ""
      ].filter(Boolean).join(" ");

      const tglTampil = bayar && bayar.tanggal ? formatTanggalSingkat(bayar.tanggal) : (bayar ? "Lunas" : "");
      const tooltip = bayar
        ? `Lunas • ${m.nama} • ${w.labelLengkap}${bayar.tanggal ? ` (Tgl bayar: ${formatTanggalDMY(bayar.tanggal)})` : ""}`
        : `${m.nama} • ${w.labelLengkap}${isDue ? " (Belum bayar)" : ""}`;

      return `<td class="${cls}" title="${esc(tooltip)}">
        <button type="button" class="sel-btn"
          ${isPengurus ? `data-action="sel-bayar" data-mid="${esc(m.id)}" data-wk="${esc(w.kode)}"` : "disabled"}
          aria-label="${esc(tooltip)}">
          <span class="box-cek">✓</span>
          ${bayar ? `<span class="sel-tgl">${esc(tglTampil)}</span>` : ""}
        </button>
      </td>`;
    }).join("")).join("");

    return `<tr class="${isSaya ? "baris-saya" : ""}">
      <td class="sticky-no">${idx + 1}</td>
      <th class="sticky-nama" scope="row">
        <span class="nama-teks" title="${esc(m.nama)}">${esc(m.nama)}</span>
        <span class="nama-sub ${nominalTunggak > 0 ? "tg" : "ok"}">${nominalTunggak > 0 ? `Tunggak ${formatRp(nominalTunggak)}` : "✔ Lancar"}</span>
      </th>
      ${cellsHTML}
      <td class="col-kanan col-total-bayar">${formatRp(totalBayar)}</td>
      <td class="col-kanan col-tunggak ${nominalTunggak === 0 ? "nol" : ""}">${formatRp(nominalTunggak)}</td>
    </tr>`;
  }).join("");

  const footerBulanHTML = fin.totalPerBulan.map((b) =>
    `<td colspan="${b.colspan}" class="sep-bulan total-bulan-cell">
      <span class="total-bulan-label">${esc(b.singkat)}: ${formatRp(b.masuk)}<small>Target ${formatRp(b.target)}</small></span>
    </td>`
  ).join("");

  wrap.innerHTML = `
    <table class="kas-table">
      <thead>
        <tr class="row-bulan">
          <th class="sticky-no" rowspan="2">No.</th>
          <th class="sticky-nama" rowspan="2">Nama Mahasiswa</th>
          ${headBulan}
          <th class="col-kanan" rowspan="2">Total Bayar</th>
          <th class="col-kanan" rowspan="2">Tunggakan</th>
        </tr>
        <tr class="row-minggu">${headMinggu}</tr>
      </thead>
      <tbody>${rowsHTML}</tbody>
      <tfoot>
        <tr class="row-total">
          <td class="sticky-no">Σ</td>
          <td class="sticky-nama">TOTAL KAS / BULAN</td>
          ${footerBulanHTML}
          <td class="col-kanan">${formatRp(fin.totalIuranMasuk)}</td>
          <td class="col-kanan">${formatRp(fin.totalTunggakan)}</td>
        </tr>
      </tfoot>
    </table>`;

  wrap.scrollLeft = prevLeft;
  wrap.scrollTop = prevTop;

  // Geser otomatis ke minggu berjalan saat pertama kali dibuka
  if (!STATE.scrolledAwal && mBerjalan) {
    STATE.scrolledAwal = true;
    const thKini = wrap.querySelector("thead th.minggu-kini");
    const thNama = wrap.querySelector("thead th.sticky-nama");
    const thNo = wrap.querySelector("thead th.sticky-no");
    if (thKini && thNama && thNo) {
      const stickyW = thNo.offsetWidth + thNama.offsetWidth;
      wrap.scrollLeft = Math.max(0, thKini.offsetLeft - stickyW - 36);
    }
  }
}

function renderTransaksi(isPengurus) {
  const wrap = $("#trxWrap");
  if (!STATE.dataSiap) {
    wrap.innerHTML = `<div class="empty-box">Memuat riwayat pemasukan &amp; pengeluaran...</div>`;
    return;
  }

  const list = STATE.transaksi.filter((t) => STATE.filterTrx === "semua" || t.jenis === STATE.filterTrx);
  if (!list.length) {
    wrap.innerHTML = `<div class="empty-box">Belum ada catatan ${STATE.filterTrx === "semua" ? "pemasukan lain atau pengeluaran" : STATE.filterTrx}.</div>`;
    return;
  }

  const rows = list.map((t) => {
    const isMasuk = t.jenis === "pemasukan";
    return `<tr>
      <td style="white-space:nowrap;">${esc(formatTanggalDMY(t.tanggal))}</td>
      <td><span class="status-pill ${isMasuk ? "pill-emerald" : "pill-red"}">${isMasuk ? "Pemasukan Lain" : "Pengeluaran"}</span></td>
      <td>${esc(t.keterangan)}</td>
      <td class="num ${isMasuk ? "trx-nominal-masuk" : "trx-nominal-keluar"}">${isMasuk ? "+" : "−"}${formatRp(t.nominal)}</td>
      ${isPengurus ? `<td>
        <div class="trx-aksi">
          <button type="button" class="btn btn-outline btn-sm" data-action="edit-trx" data-tid="${esc(t.id)}">Ubah</button>
          <button type="button" class="btn btn-danger btn-sm" data-action="hapus-trx" data-tid="${esc(t.id)}">Hapus</button>
        </div>
      </td>` : ""}
    </tr>`;
  }).join("");

  wrap.innerHTML = `
    <table class="trx-table">
      <thead>
        <tr>
          <th>Tanggal</th>
          <th>Jenis</th>
          <th>Keterangan</th>
          <th class="num">Nominal</th>
          ${isPengurus ? `<th style="text-align:right;">Aksi</th>` : ""}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function renderPengurusPanel() {
  const mhs = STATE.mahasiswa;
  $("#jumlahMhsLabel").textContent = String(mhs.length);
  $("#btnMuat25Panel").hidden = !(mhs.length === 0 && STATE.dataSiap);

  const ul = $("#listMahasiswa");
  if (!mhs.length) {
    ul.innerHTML = `<li style="color:#64748b;justify-content:center;padding:20px;">Belum ada mahasiswa. Klik "Muat 25 Nama Awal" atau tambahkan manual di atas.</li>`;
    return;
  }

  ul.innerHTML = mhs.map((m, idx) => {
    const lunasCount = Object.values(m.pembayaran || {}).filter((v) => v === true || v?.lunas).length;
    return `<li>
      <div class="mhs-info">
        <strong>${idx + 1}. ${esc(m.nama)}</strong>
        <small>${lunasCount} minggu lunas (${formatRp(lunasCount * IURAN_MINGGUAN)})</small>
      </div>
      <div class="mhs-aksi">
        <button type="button" class="btn btn-outline btn-sm" data-action="ubah-mhs" data-mid="${esc(m.id)}">Ubah</button>
        <button type="button" class="btn btn-danger btn-sm" data-action="hapus-mhs" data-mid="${esc(m.id)}">Hapus</button>
      </div>
    </li>`;
  }).join("");
}

/* ============================================================================
   AKSI PENGURUS: BAYAR, MAHASISWA, TRANSAKSI, WHATSAPP, EKSPOR
   ============================================================================ */
function sparkBurst(el) {
  if (!el || document.body.classList.contains("no-motion")) return;
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  ["✨", "🪙", "💚"].forEach((ikon, i) => {
    const sp = document.createElement("span");
    sp.className = "spark-burst";
    sp.textContent = ikon;
    sp.style.left = `${cx + (i - 1) * 14}px`;
    sp.style.top = `${cy}px`;
    sp.style.setProperty("--dx", `${(i - 1) * 24 - 50}%`);
    document.body.appendChild(sp);
    setTimeout(() => sp.remove(), 800);
  });
}

async function handleKlikSelBayar(mid, weekKode, sourceEl = null) {
  if (STATE.role !== "pengurus") return;
  const mhs = STATE.mahasiswa.find((m) => m.id === mid);
  const week = DAFTAR_MINGGU.find((w) => w.kode === weekKode);
  if (!mhs || !week || week.libur) return;

  const existing = getInfoBayar(mhs, weekKode);
  if (!existing) {
    STATE.lastPopKey = `${mid}:${weekKode}`;
    sparkBurst(sourceEl);
    const ok = await runSafe(STATE.backend.setBayar(mid, weekKode, TODAY));
    if (ok) showToast(`✔ Lunas! ${mhs.nama} — ${week.labelLengkap}`);
    setTimeout(() => { if (STATE.lastPopKey === `${mid}:${weekKode}`) STATE.lastPopKey = null; }, 500);
    return;
  }

  // Sudah lunas -> buka dialog detail (ubah tanggal atau batalkan lunas dengan konfirmasi)
  const tglAwal = existing.tanggal || TODAY;
  const aksi = await showModal({
    judul: "Detail Pembayaran Lunas",
    isiHTML: `
      <div><strong>${esc(mhs.nama)}</strong></div>
      <div style="font-size:13px;color:#64748b;margin-bottom:10px;">${esc(week.labelLengkap)} • Iuran ${formatRp(IURAN_MINGGUAN)}</div>
      <label class="field-label" for="modalTglBayar">Tanggal Bayar Tercatat</label>
      <input type="date" id="modalTglBayar" class="field-input" value="${esc(tglAwal)}">`,
    buttons: [
      { label: "Tutup", cls: "btn-outline", value: { act: "tutup" } },
      { label: "Batalkan Centang Lunas", cls: "btn-danger", value: { act: "batal" } },
      {
        label: "Simpan Tanggal",
        cls: "btn-primary",
        onClick: (dlg) => {
          const tgl = dlg.querySelector("#modalTglBayar").value;
          if (!tgl) { showToast("Pilih tanggal terlebih dahulu."); return undefined; }
          return { act: "simpan", tgl };
        }
      }
    ]
  });

  if (!aksi || aksi.act === "tutup") return;
  if (aksi.act === "simpan") {
    if (aksi.tgl !== tglAwal) {
      if (await runSafe(STATE.backend.setBayar(mid, weekKode, aksi.tgl))) {
        showToast(`Tanggal bayar ${mhs.nama} diperbarui menjadi ${formatTanggalDMY(aksi.tgl)}.`);
      }
    }
    return;
  }

  if (aksi.act === "batal") {
    const yakin = await confirmModal(
      "Konfirmasi Batalkan Lunas",
      `Apakah Anda yakin ingin membatalkan status lunas <strong>${esc(mhs.nama)}</strong> untuk <strong>${esc(week.labelLengkap)}</strong>?`,
      "Ya, Batalkan Lunas",
      true
    );
    if (yakin && await runSafe(STATE.backend.batalBayar(mid, weekKode))) {
      showToast(`Status lunas ${mhs.nama} (${week.labelPendek}) dibatalkan.`);
    }
  }
}

async function handleMuat25Nama() {
  if (STATE.role !== "pengurus") return;
  if (STATE.mahasiswa.length > 0) return showToast("Daftar mahasiswa sudah terisi.");
  const nextUrutan = 1;
  if (await runSafe(STATE.backend.muat25Nama(NAMA_AWAL_25, nextUrutan))) {
    showToast("25 nama mahasiswa PPG PGSD Kelas 5 berhasil dimuat!");
  }
}

async function handleTambahSatuNama(namaRaw) {
  const nama = bersihNama(namaRaw);
  if (!nama) return false;
  if (STATE.mahasiswa.some((m) => m.nama.toLowerCase() === nama.toLowerCase())) {
    showToast("Nama tersebut sudah ada di daftar.");
    return false;
  }
  const maxUrutan = STATE.mahasiswa.reduce((mx, m) => Math.max(mx, Number(m.urutan) || 0), 0);
  if (await runSafe(STATE.backend.tambahMahasiswa([nama], maxUrutan + 1))) {
    showToast(`"${nama}" berhasil ditambahkan.`);
    return true;
  }
  return false;
}

async function handleTempelBanyakNama() {
  const teks = await showModal({
    judul: "Tempel Banyak Nama Sekaligus",
    isiHTML: `Tempel daftar nama mahasiswa di bawah ini (<strong>satu nama per baris</strong>). Nomor urut di depan nama otomatis dibuang.<br><br>
      <textarea id="txtBanyakNama" placeholder="1. Tri Maulid Dyah&#10;2. Khauro Sofiana Elfirdaus"></textarea>`,
    buttons: [
      { label: "Batal", cls: "btn-outline", value: null },
      { label: "Tambahkan Semua", cls: "btn-primary", onClick: (d) => d.querySelector("#txtBanyakNama").value }
    ]
  });
  if (!teks) return;

  const existing = new Set(STATE.mahasiswa.map((m) => m.nama.toLowerCase()));
  const baru = [];
  teks.split(/\r?\n/).map(bersihNama).filter(Boolean).forEach((n) => {
    if (!existing.has(n.toLowerCase())) {
      existing.add(n.toLowerCase());
      baru.push(n);
    }
  });
  if (!baru.length) return showToast("Tidak ada nama baru untuk ditambahkan.");

  const maxUrutan = STATE.mahasiswa.reduce((mx, m) => Math.max(mx, Number(m.urutan) || 0), 0);
  if (await runSafe(STATE.backend.tambahMahasiswa(baru, maxUrutan + 1))) {
    showToast(`${baru.length} nama mahasiswa berhasil ditambahkan.`);
  }
}

async function handleUbahNama(mid) {
  const mhs = STATE.mahasiswa.find((m) => m.id === mid);
  if (!mhs) return;
  const hasil = await showModal({
    judul: "Ubah Nama Mahasiswa",
    isiHTML: `<label class="field-label" for="inpEditNama">Nama Lengkap</label>
      <input type="text" id="inpEditNama" class="field-input" value="${esc(mhs.nama)}" maxlength="70">`,
    buttons: [
      { label: "Batal", cls: "btn-outline", value: null },
      {
        label: "Simpan Perubahan",
        cls: "btn-primary",
        onClick: (d) => {
          const v = bersihNama(d.querySelector("#inpEditNama").value);
          if (!v) { showToast("Nama tidak boleh kosong."); return undefined; }
          return v;
        }
      }
    ]
  });
  if (!hasil || hasil === mhs.nama) return;
  if (STATE.mahasiswa.some((m) => m.id !== mid && m.nama.toLowerCase() === hasil.toLowerCase())) {
    return showToast("Nama tersebut sudah dipakai mahasiswa lain.");
  }
  if (await runSafe(STATE.backend.ubahNamaMahasiswa(mid, hasil))) {
    showToast("Nama mahasiswa berhasil diperbarui.");
  }
}

async function handleHapusNama(mid) {
  const mhs = STATE.mahasiswa.find((m) => m.id === mid);
  if (!mhs) return;
  const lunasCount = Object.values(mhs.pembayaran || {}).filter((v) => v === true || v?.lunas).length;
  const ok = await confirmModal(
    "Hapus Mahasiswa?",
    `Anda akan menghapus <strong>${esc(mhs.nama)}</strong> dari daftar kas kelas.` +
      (lunasCount > 0 ? `<br><br>⚠️ Seluruh riwayat pembayarannya (<strong>${lunasCount} minggu / ${formatRp(lunasCount * IURAN_MINGGUAN)}</strong>) ikut terhapus permanen.` : ""),
    "Ya, Hapus Mahasiswa",
    true
  );
  if (ok && await runSafe(STATE.backend.hapusMahasiswa(mid))) {
    showToast(`${mhs.nama} telah dihapus.`);
  }
}

async function handleEditTransaksi(tid) {
  const t = STATE.transaksi.find((x) => x.id === tid);
  if (!t) return;
  const hasil = await showModal({
    judul: "Ubah Catatan Transaksi",
    isiHTML: `
      <label class="field-label" for="editTrxTgl">Tanggal</label>
      <input type="date" id="editTrxTgl" class="field-input" value="${esc(t.tanggal)}">
      <label class="field-label" for="editTrxJenis">Jenis Transaksi</label>
      <select id="editTrxJenis" class="field-input">
        <option value="pengeluaran" ${t.jenis === "pengeluaran" ? "selected" : ""}>Pengeluaran</option>
        <option value="pemasukan" ${t.jenis === "pemasukan" ? "selected" : ""}>Pemasukan Lain</option>
      </select>
      <label class="field-label" for="editTrxKet">Keterangan</label>
      <input type="text" id="editTrxKet" class="field-input" value="${esc(t.keterangan)}" maxlength="120">
      <label class="field-label" for="editTrxNom">Nominal (Rp)</label>
      <input type="number" id="editTrxNom" class="field-input" value="${esc(t.nominal)}" min="100" step="100">`,
    buttons: [
      { label: "Batal", cls: "btn-outline", value: null },
      {
        label: "Simpan Perubahan",
        cls: "btn-primary",
        onClick: (d) => {
          const tanggal = d.querySelector("#editTrxTgl").value;
          const jenis = d.querySelector("#editTrxJenis").value;
          const keterangan = d.querySelector("#editTrxKet").value.trim();
          const nominal = Number(d.querySelector("#editTrxNom").value);
          if (!tanggal || !keterangan || !(nominal > 0)) {
            showToast("Lengkapi tanggal, keterangan, dan nominal dengan benar.");
            return undefined;
          }
          return { tanggal, jenis, keterangan, nominal };
        }
      }
    ]
  });
  if (!hasil) return;
  if (await runSafe(STATE.backend.ubahTransaksi(tid, hasil))) {
    showToast("Catatan transaksi berhasil diperbarui.");
  }
}

async function handleHapusTransaksi(tid) {
  const t = STATE.transaksi.find((x) => x.id === tid);
  if (!t) return;
  const ok = await confirmModal(
    "Hapus Catatan Transaksi?",
    `Hapus catatan <strong>${t.jenis === "pemasukan" ? "Pemasukan Lain" : "Pengeluaran"}</strong>: "${esc(t.keterangan)}" sebesar <strong>${formatRp(t.nominal)}</strong>?`,
    "Ya, Hapus",
    true
  );
  if (ok && await runSafe(STATE.backend.hapusTransaksi(tid))) {
    showToast("Catatan transaksi dihapus.");
  }
}

/* ---------- Salin Daftar Penunggak ke WhatsApp ---------- */
function buatTeksWhatsApp(fin) {
  const mBerjalan = fin.mingguBerjalan;
  const batasInfo = mBerjalan
    ? `s.d. ${mBerjalan.labelLengkap}`
    : (fin.dueWeeks.length ? `s.d. ${fin.dueWeeks[fin.dueWeeks.length - 1].labelLengkap}` : "belum ada tagihan");

  if (!fin.dueWeeks.length) {
    return `*KAS KELAS PGSD 005 — REKAP TAGIHAN*\nPer ${formatTanggalIndo(TODAY, true)}\n\nBelum ada minggu aktif yang ditagih.`;
  }

  if (!fin.penunggak.length) {
    return `*KAS KELAS PGSD 005 — INFO KAS*\nPer ${formatTanggalIndo(TODAY, true)} (${batasInfo})\n\n🎉 Alhamdulillah, seluruh mahasiswa (${fin.jumlahMhs} orang) *SUDAH LUNAS* sampai minggu berjalan!\n\n⚠️ Pembayaran *CASH ONLY (Tunai Saja)* langsung ke Bendahara Kelas.`;
  }

  const daftar = fin.penunggak.map((x, idx) => {
    const mingguList = x.minggu.map((w) => w.labelPendek).join(", ");
    return `${idx + 1}. *${x.mhs.nama}* — ${formatRp(x.minggu.length * IURAN_MINGGUAN)} (${x.minggu.length} mgg: ${mingguList})`;
  }).join("\n");

  return [
    "*KAS KELAS PGSD 005 — DAFTAR PENUNGGAK*",
    `Rekap per ${formatTanggalIndo(TODAY, true)}`,
    `Tagihan dihitung ${batasInfo} (${fin.dueWeeks.length} minggu aktif × Rp10.000)`,
    "",
    daftar,
    "",
    `*Total Tunggakan: ${formatRp(fin.totalTunggakan)}* (${fin.penunggak.length} mahasiswa)`,
    "",
    "⚠️ *PERHATIAN:* Pembayaran *CASH ONLY (Tunai Saja)* langsung ke Bendahara Kelas. Terima kasih 🙏"
  ].join("\n");
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    ta.remove();
    return ok;
  }
}

async function handleSalinWA() {
  if (!STATE.mahasiswa.length) return showToast("Belum ada data mahasiswa.");
  const fin = hitungKeuangan();
  const teks = buatTeksWhatsApp(fin);
  const copied = await copyToClipboard(teks);
  if (copied) showToast("Daftar penunggak berhasil disalin ke clipboard!");
  await showModal({
    judul: copied ? "✔ Siap Tempel ke WhatsApp" : "Salin Teks Daftar Penunggak",
    isiHTML: `${copied ? "Teks di bawah sudah disalin. Tinggal tempel (Paste) di grup WhatsApp kelas." : "Tekan dan tahan teks di bawah untuk menyalin manual."}<div class="wa-preview">${esc(teks)}</div>`,
    buttons: [{ label: "Tutup", cls: "btn-primary", value: true }]
  });
}

/* ---------- Ekspor Excel (.xlsx) & Word (.doc A4 Landscape) ---------- */
function getSortedTransaksiAsc() {
  return [...STATE.transaksi].sort((a, b) =>
    (a.tanggal || "").localeCompare(b.tanggal || "") || (a.dibuatPada || 0) - (b.dibuatPada || 0)
  );
}

function handleExportExcel() {
  if (typeof XLSX === "undefined") {
    return showToast("Pustaka Excel (SheetJS) belum termuat. Periksa koneksi internet.");
  }
  if (!STATE.mahasiswa.length) return showToast("Belum ada data mahasiswa untuk diekspor.");

  const sertakanLain = $("#chkSertakanLain").checked;
  const fin = hitungKeuangan();
  const wb = XLSX.utils.book_new();

  // Sheet 1: Rekap Iuran
  const headerMinggu = DAFTAR_MINGGU.map((w) => `${w.singkat} ke-${w.ke} (${w.labelPendek})${w.libur ? " [LIBUR]" : ""}`);
  const aoa1 = [
    ["REKAP KAS KELAS PPG PGSD KELAS 5 (KAS KELAS PGSD 005)"],
    [`Tanggal Cetak: ${formatWaktuCetak()}`, "", `Iuran: Rp10.000 / minggu | CASH ONLY ke Bendahara`],
    [],
    ["No.", "Nama Mahasiswa", ...headerMinggu, "Total Bayar (Rp)", "Tunggakan (Rp)"]
  ];

  STATE.mahasiswa.forEach((m, idx) => {
    const row = [idx + 1, m.nama];
    DAFTAR_MINGGU.forEach((w) => {
      if (w.libur) row.push("LIBUR");
      else {
        const b = getInfoBayar(m, w.kode);
        row.push(b ? (b.tanggal ? `Lunas (${formatTanggalDMY(b.tanggal)})` : "Lunas") : "Belum");
      }
    });
    row.push(getTotalBayarMahasiswa(m), getTunggakanMahasiswa(m, fin.dueWeeks).length * IURAN_MINGGUAN);
    aoa1.push(row);
  });

  // Baris Total Kas per Minggu & Per Bulan
  const rowTotalMinggu = ["", "TOTAL PER MINGGU (Rp)"];
  DAFTAR_MINGGU.forEach((w) => {
    if (w.libur) rowTotalMinggu.push("LIBUR");
    else rowTotalMinggu.push(STATE.mahasiswa.filter((m) => getInfoBayar(m, w.kode)).length * IURAN_MINGGUAN);
  });
  rowTotalMinggu.push(fin.totalIuranMasuk, fin.totalTunggakan);
  aoa1.push(rowTotalMinggu);

  const rowTotalBulan = ["", "TOTAL KAS / BULAN (Rp)"];
  fin.totalPerBulan.forEach((b) => {
    rowTotalBulan.push(`${b.singkat}: ${b.masuk}`);
    for (let i = 1; i < b.colspan; i++) rowTotalBulan.push("");
  });
  rowTotalBulan.push(fin.totalIuranMasuk, fin.totalTunggakan);
  aoa1.push(rowTotalBulan);

  const ws1 = XLSX.utils.aoa_to_sheet(aoa1);
  ws1["!cols"] = [
    { wch: 5 },
    { wch: 30 },
    ...DAFTAR_MINGGU.map(() => ({ wch: 16 })),
    { wch: 16 },
    { wch: 16 }
  ];
  ws1["!freeze"] = { xSplit: 2, ySplit: 4 };
  XLSX.utils.book_append_sheet(wb, ws1, "Rekap Iuran");

  // Sheet 2: Pemasukan Lain, Pengeluaran & Saldo Akhir
  if (sertakanLain) {
    const aoa2 = [
      ["PEMASUKAN LAIN, PENGELUARAN & SALDO AKHIR KAS KELAS PGSD 005"],
      [`Tanggal Cetak: ${formatWaktuCetak()}`],
      [],
      ["RINGKASAN SALDO KAS", "Nominal (Rp)"],
      ["Total Iuran Kas Masuk", fin.totalIuranMasuk],
      ["Total Pemasukan Lain", fin.totalPemasukanLain],
      ["Total Pengeluaran", fin.totalPengeluaran],
      ["SALDO AKHIR KAS", fin.saldoAkhir],
      [],
      ["RIWAYAT PEMASUKAN LAIN & PENGELUARAN"],
      ["No.", "Tanggal", "Jenis", "Keterangan", "Nominal (Rp)"]
    ];

    const trxList = getSortedTransaksiAsc();
    if (!trxList.length) {
      aoa2.push(["-", "-", "-", "Belum ada catatan pemasukan lain atau pengeluaran", 0]);
    } else {
      trxList.forEach((t, idx) => {
        aoa2.push([
          idx + 1,
          formatTanggalDMY(t.tanggal),
          t.jenis === "pemasukan" ? "Pemasukan Lain" : "Pengeluaran",
          t.keterangan,
          Number(t.nominal) || 0
        ]);
      });
    }

    const ws2 = XLSX.utils.aoa_to_sheet(aoa2);
    ws2["!cols"] = [{ wch: 6 }, { wch: 14 }, { wch: 18 }, { wch: 42 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, ws2, "Pemasukan & Pengeluaran");
  }

  XLSX.writeFile(wb, `Rekap-Kas-PGSD-005-${TODAY}.xlsx`);
  showToast("File Excel (.xlsx) berhasil diunduh!");
}

function handleExportWord() {
  if (!STATE.mahasiswa.length) return showToast("Belum ada data mahasiswa untuk diekspor.");

  const sertakanLain = $("#chkSertakanLain").checked;
  const fin = hitungKeuangan();
  const waktuCetak = formatWaktuCetak();

  const headBulan = GRUP_BULAN.map((g) =>
    `<th colspan="${g.weeks.length}" style="background:#312e81;color:#ffffff;">${esc(g.nama)}</th>`
  ).join("");

  const headMinggu = GRUP_BULAN.map((g) => g.weeks.map((w) =>
    w.libur
      ? `<th style="background:#dc2626;color:#ffffff;">ke-${w.ke}<br><small>${esc(w.labelPendek)}<br>LIBUR</small></th>`
      : `<th style="background:#eef2ff;color:#1e293b;">ke-${w.ke}<br><small>${esc(w.labelPendek)}</small></th>`
  ).join("")).join("");

  const bodyRows = STATE.mahasiswa.map((m, idx) => {
    const totalBayar = getTotalBayarMahasiswa(m);
    const tunggak = getTunggakanMahasiswa(m, fin.dueWeeks).length * IURAN_MINGGUAN;
    const cols = DAFTAR_MINGGU.map((w) => {
      if (w.libur) return `<td style="background:#fee2e2;color:#991b1b;font-weight:bold;text-align:center;">LIBUR</td>`;
      const b = getInfoBayar(m, w.kode);
      if (b) {
        const dt = b.tanggal ? `<br><span style="font-size:7pt;">${formatTanggalSingkat(b.tanggal)}</span>` : "";
        return `<td style="background:#10b981;color:#ffffff;font-weight:bold;text-align:center;">&#10003;${dt}</td>`;
      }
      return `<td style="text-align:center;color:#94a3b8;">-</td>`;
    }).join("");

    return `<tr>
      <td style="text-align:center;">${idx + 1}</td>
      <td style="text-align:left;font-weight:bold;white-space:nowrap;">${esc(m.nama)}</td>
      ${cols}
      <td style="text-align:right;font-weight:bold;color:#065f46;">${formatRp(totalBayar)}</td>
      <td style="text-align:right;font-weight:bold;color:${tunggak > 0 ? "#dc2626" : "#475569"};">${formatRp(tunggak)}</td>
    </tr>`;
  }).join("");

  const totalBulanCells = fin.totalPerBulan.map((b) =>
    `<td colspan="${b.colspan}" style="text-align:center;font-weight:bold;background:#1e293b;color:#ffffff;">${formatRp(b.masuk)}</td>`
  ).join("");

  const trxList = getSortedTransaksiAsc();
  const bagianLainHTML = sertakanLain ? `
    <h3 style="margin:14pt 0 6pt;font-size:11pt;color:#312e81;">Rincian Pemasukan Lain &amp; Pengeluaran</h3>
    <table class="lap" style="width:100%;">
      <thead>
        <tr>
          <th style="width:32pt;">No.</th>
          <th style="width:76pt;">Tanggal</th>
          <th style="width:105pt;">Jenis</th>
          <th>Keterangan</th>
          <th style="width:95pt;">Nominal</th>
        </tr>
      </thead>
      <tbody>
        ${trxList.length ? trxList.map((t, i) => `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td style="text-align:center;">${esc(formatTanggalDMY(t.tanggal))}</td>
            <td style="text-align:center;">${t.jenis === "pemasukan" ? "Pemasukan Lain" : "Pengeluaran"}</td>
            <td>${esc(t.keterangan)}</td>
            <td style="text-align:right;font-weight:bold;color:${t.jenis === "pemasukan" ? "#065f46" : "#dc2626"};">${t.jenis === "pemasukan" ? "+" : "-"}${formatRp(t.nominal)}</td>
          </tr>`).join("") : `<tr><td colspan="5" style="text-align:center;color:#64748b;">Belum ada catatan pemasukan lain atau pengeluaran.</td></tr>`}
      </tbody>
    </table>` : "";

  const ringkasanHTML = sertakanLain
    ? `<table class="ringkas">
        <tr>
          <td><strong>Total Iuran Kas Masuk:</strong> ${formatRp(fin.totalIuranMasuk)} (dari target ${formatRp(fin.targetTotalIuran)} / ${fin.persenTotal}%)</td>
          <td><strong>Total Pemasukan Lain:</strong> ${formatRp(fin.totalPemasukanLain)}</td>
          <td><strong>Total Pengeluaran:</strong> ${formatRp(fin.totalPengeluaran)}</td>
          <td style="background:#eef2ff;"><strong>Saldo Akhir Kas:</strong> <span style="color:#312e81;font-size:10.5pt;">${formatRp(fin.saldoAkhir)}</span></td>
        </tr>
      </table>`
    : `<table class="ringkas">
        <tr>
          <td><strong>Total Iuran Kas Masuk:</strong> ${formatRp(fin.totalIuranMasuk)} (${fin.persenTotal}% dari target ${formatRp(fin.targetTotalIuran)})</td>
          <td><strong>Total Tunggakan s.d. Minggu Berjalan:</strong> ${formatRp(fin.totalTunggakan)}</td>
        </tr>
      </table>`;

  const docHTML = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8">
<title>Rekap Kas Kelas PPG PGSD Kelas 5</title>
<style>
  @page WordSection1 {
    size: 297mm 210mm;
    mso-page-orientation: landscape;
    margin: 12mm 12mm 12mm 12mm;
  }
  div.WordSection1 { page: WordSection1; }
  body { font-family: Calibri, Arial, sans-serif; font-size: 9pt; color: #0f172a; }
  .kop { text-align: center; border-bottom: 2px solid #312e81; padding-bottom: 6pt; margin-bottom: 8pt; }
  .kop h1 { margin: 0; font-size: 14pt; color: #312e81; }
  .kop p { margin: 2pt 0 0; font-size: 9pt; color: #475569; }
  table.ringkas { width: 100%; border-collapse: collapse; margin-bottom: 8pt; }
  table.ringkas td { border: 1px solid #cbd5e1; padding: 5pt 8pt; font-size: 8.5pt; }
  table.lap { width: 100%; border-collapse: collapse; table-layout: auto; }
  table.lap th, table.lap td { border: 1px solid #cbd5e1; padding: 3pt 3pt; font-size: 7.5pt; }
  table.lap th { background: #312e81; color: #ffffff; text-align: center; }
  .ttd-wrap { width: 100%; margin-top: 18pt; border-collapse: collapse; }
  .ttd-wrap td { border: 0; font-size: 9.5pt; vertical-align: top; }
</style>
</head>
<body>
<div class="WordSection1">
  <div class="kop">
    <h1>REKAP KAS KELAS PPG PGSD KELAS 5</h1>
    <p>KAS KELAS PGSD 005 &bull; Iuran Rp10.000 / Minggu (CASH ONLY ke Bendahara) &bull; Dicetak: ${esc(waktuCetak)}</p>
  </div>

  ${ringkasanHTML}

  <table class="lap">
    <thead>
      <tr>
        <th rowspan="2">No.</th>
        <th rowspan="2">Nama Mahasiswa</th>
        ${headBulan}
        <th rowspan="2">Total Bayar</th>
        <th rowspan="2">Tunggakan</th>
      </tr>
      <tr>${headMinggu}</tr>
    </thead>
    <tbody>${bodyRows}</tbody>
    <tfoot>
      <tr>
        <td colspan="2" style="background:#0f172a;color:#ffffff;font-weight:bold;text-align:center;">TOTAL KAS / BULAN</td>
        ${totalBulanCells}
        <td style="background:#0f172a;color:#ffffff;font-weight:bold;text-align:right;">${formatRp(fin.totalIuranMasuk)}</td>
        <td style="background:#0f172a;color:#ffffff;font-weight:bold;text-align:right;">${formatRp(fin.totalTunggakan)}</td>
      </tr>
    </tfoot>
  </table>

  ${bagianLainHTML}

  <table class="ttd-wrap">
    <tr>
      <td style="width:68%;"></td>
      <td style="width:32%;text-align:center;">
        Mengetahui,<br>
        <strong>Bendahara Kelas PPG PGSD 005</strong>
        <br><br><br><br>
        _______________________________
      </td>
    </tr>
  </table>
</div>
</body>
</html>`;

  const blob = new Blob(["\ufeff", docHTML], { type: "application/msword" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Rekap-Kas-PGSD-005-${TODAY}.doc`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast("File Word (.doc) A4 Landscape berhasil diunduh!");
}

/* ============================================================================
   EVENT LISTENERS
   ============================================================================ */
function bindEvents() {
  // Tab Login
  $("#tabAnggota").addEventListener("click", () => switchLoginTab("anggota"));
  $("#tabPengurus").addEventListener("click", () => switchLoginTab("pengurus"));

  // Autocomplete Anggota
  const inpAnggota = $("#inputNamaAnggota");
  inpAnggota.addEventListener("focus", () => { saranIndex = -1; renderSaranNama(true); });
  inpAnggota.addEventListener("input", () => { saranIndex = 0; $("#errorAnggota").textContent = ""; renderSaranNama(true); });
  inpAnggota.addEventListener("keydown", (e) => {
    const btns = [...$("#daftarSaranNama").querySelectorAll("button[data-pilih-id]")];
    if (!btns.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); saranIndex = (saranIndex + 1) % btns.length; renderSaranNama(true); }
    else if (e.key === "ArrowUp") { e.preventDefault(); saranIndex = (saranIndex - 1 + btns.length) % btns.length; renderSaranNama(true); }
    else if (e.key === "Enter" && !$("#daftarSaranNama").hidden && saranIndex >= 0) {
      e.preventDefault();
      btns[saranIndex].click();
    } else if (e.key === "Escape") {
      $("#daftarSaranNama").hidden = true;
    }
  });

  $("#daftarSaranNama").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-pilih-id]");
    if (!btn) return;
    const mhs = STATE.mahasiswa.find((m) => m.id === btn.dataset.pilihId);
    if (mhs) masukSebagaiAnggota(mhs);
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".autocomplete-wrap")) $("#daftarSaranNama").hidden = true;
  });

  $("#formAnggota").addEventListener("submit", (e) => {
    e.preventDefault();
    const nama = inpAnggota.value.trim().toLowerCase();
    if (!nama) {
      $("#errorAnggota").textContent = "Silakan ketik atau pilih nama lengkap Anda terlebih dahulu.";
      return;
    }
    const exact = STATE.mahasiswa.find((m) => m.nama.trim().toLowerCase() === nama);
    if (!exact) {
      const partial = STATE.mahasiswa.filter((m) => m.nama.toLowerCase().includes(nama));
      if (partial.length === 1) return masukSebagaiAnggota(partial[0]);
      $("#errorAnggota").textContent = "Nama belum cocok. Pilih nama Anda dari daftar saran yang muncul.";
      renderSaranNama(true);
      return;
    }
    masukSebagaiAnggota(exact);
  });

  // Toggle intip sandi Pengurus
  $("#btnTogglePass").addEventListener("click", () => {
    const inp = $("#inputPassword");
    const isHidden = inp.type === "password";
    inp.type = isHidden ? "text" : "password";
    $("#eyeIconOpen").hidden = isHidden;
    $("#eyeIconClosed").hidden = !isHidden;
  });

  // Submit Login Pengurus
  $("#formPengurus").addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = $("#inputUsername").value.trim();
    const password = $("#inputPassword").value;
    const errEl = $("#errorPengurus");
    errEl.textContent = "";

    if (!username || !password) {
      errEl.textContent = "Username dan kata sandi wajib diisi.";
      return;
    }

    const btn = $("#btnMasukPengurus");
    btn.disabled = true;
    btn.textContent = "Memeriksa akses...";
    try {
      await STATE.backend.loginPengurus(username, password);
      $("#inputPassword").value = "";
    } catch (err) {
      const code = err?.code || "";
      if (code !== "auth/invalid-credential") console.error(err);
      if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
        errEl.textContent = "Username atau kata sandi salah.";
      } else if (code === "auth/too-many-requests") {
        errEl.textContent = "Terlalu banyak percobaan gagal. Coba beberapa saat lagi.";
      } else {
        errEl.textContent = `Gagal masuk: ${err?.message || "Periksa koneksi internet."}`;
      }
    } finally {
      btn.disabled = false;
      btn.textContent = "Masuk sebagai Pengurus";
    }
  });

  // Toggle mode gerak (animasi lucu seperti GIF)
  const applyMotion = (off) => {
    document.body.classList.toggle("no-motion", off);
    const b = $("#btnToggleGerak");
    if (b) b.textContent = off ? "⏸️ Gerak: OFF" : "✨ Gerak: ON";
  };
  try { applyMotion(localStorage.getItem("kas005_motion_off") === "1"); } catch {}
  $("#btnToggleGerak").addEventListener("click", () => {
    const nextOff = !document.body.classList.contains("no-motion");
    applyMotion(nextOff);
    try { localStorage.setItem("kas005_motion_off", nextOff ? "1" : "0"); } catch {}
    showToast(nextOff ? "Animasi gerak dimatikan" : "✨ Animasi gerak diaktifkan!");
  });

  // Tombol Keluar / Ganti Akses
  $("#btnKeluar").addEventListener("click", async () => {
    if (STATE.role === "pengurus") {
      await STATE.backend.logoutPengurus();
    }
    STATE.role = null;
    STATE.anggotaId = null;
    STATE.pengurusUser = null;
    STATE.scrolledAwal = false;
    safeSessDel(SESSION_ANGGOTA_KEY);
    $("#inputNamaAnggota").value = "";
    switchLoginTab("anggota");
    renderApp();
  });

  // Klik Matriks Kas (Hanya berfungsi untuk Pengurus)
  $("#matrixWrap").addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    if (el.dataset.action === "sel-bayar") handleKlikSelBayar(el.dataset.mid, el.dataset.wk, el);
    else if (el.dataset.action === "muat-25") handleMuat25Nama();
  });

  // Muat 25 Nama & Salin WA
  $("#btnMuat25Top").addEventListener("click", handleMuat25Nama);
  $("#btnMuat25Panel").addEventListener("click", handleMuat25Nama);
  $("#btnSalinWA").addEventListener("click", handleSalinWA);
  $("#btnSalinWAPanel").addEventListener("click", handleSalinWA);

  // Ekspor Excel & Word
  $("#btnExportExcel").addEventListener("click", handleExportExcel);
  $("#btnExportWord").addEventListener("click", handleExportWord);

  // Filter Transaksi
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      STATE.filterTrx = btn.dataset.filter;
      document.querySelectorAll(".filter-btn").forEach((b) => b.classList.toggle("aktif", b === btn));
      renderTransaksi(STATE.role === "pengurus");
    });
  });

  // Form Tambah Transaksi
  $("#trxTanggal").value = TODAY;
  $("#formTransaksi").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (STATE.role !== "pengurus") return;
    const tanggal = $("#trxTanggal").value;
    const jenis = $("#trxJenis").value;
    const keterangan = $("#trxKet").value.trim();
    const nominal = Number($("#trxNominal").value);
    if (!tanggal || !keterangan || !(nominal > 0)) {
      return showToast("Lengkapi tanggal, keterangan, dan nominal dengan benar.");
    }
    if (await runSafe(STATE.backend.tambahTransaksi({ tanggal, jenis, keterangan, nominal }))) {
      $("#trxKet").value = "";
      $("#trxNominal").value = "";
      showToast(`${jenis === "pemasukan" ? "Pemasukan lain" : "Pengeluaran"} berhasil dicatat!`);
    }
  });

  // Edit/Hapus Transaksi
  $("#trxWrap").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn || STATE.role !== "pengurus") return;
    if (btn.dataset.action === "edit-trx") handleEditTransaksi(btn.dataset.tid);
    else if (btn.dataset.action === "hapus-trx") handleHapusTransaksi(btn.dataset.tid);
  });

  // Kelola Mahasiswa
  $("#formTambahNama").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (STATE.role !== "pengurus") return;
    const inp = $("#inputNamaBaru");
    if (await handleTambahSatuNama(inp.value)) {
      inp.value = "";
      inp.focus();
    }
  });
  $("#btnTempelBanyak").addEventListener("click", handleTempelBanyakNama);
  $("#listMahasiswa").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn || STATE.role !== "pengurus") return;
    if (btn.dataset.action === "ubah-mhs") handleUbahNama(btn.dataset.mid);
    else if (btn.dataset.action === "hapus-mhs") handleHapusNama(btn.dataset.mid);
  });
}

/* ============================================================================
   INISIALISASI APLIKASI
   ============================================================================ */
async function init() {
  bindEvents();

  try {
    STATE.backend = MODE_DEMO ? createLocalDemoBackend() : createGoogleSheetsBackend();
  } catch (err) {
    console.error(err);
    $("#errorPengurus").textContent = "Gagal menghubungkan ke Google Sheets. Periksa link GOOGLE_SCRIPT_URL.";
    $("#demoNoticeLogin").hidden = true;
    renderApp();
    return;
  }

  // Subscribe data (publik boleh baca) agar saran nama Anggota dan data langsung siap
  let mhsReady = false;
  let trxReady = false;
  const checkSiap = () => {
    STATE.dataSiap = mhsReady && trxReady;
    if (!$("#daftarSaranNama").hidden) renderSaranNama(true);
    renderApp();
  };

  STATE.backend.subscribeMahasiswa((list) => {
    STATE.mahasiswa = list;
    mhsReady = true;
    checkSiap();
  }, (err) => {
    console.error("Google Sheets mahasiswa error:", err);
    showToast("Gagal membaca data mahasiswa dari Google Sheets.");
  });

  STATE.backend.subscribeTransaksi((list) => {
    STATE.transaksi = list;
    trxReady = true;
    checkSiap();
  }, (err) => {
    console.error("Google Sheets transaksi error:", err);
    showToast("Gagal membaca data transaksi dari Google Sheets.");
  });

  // Pantau sesi Pengurus
  STATE.backend.onAuthChange((user) => {
    if (user) {
      STATE.role = "pengurus";
      STATE.pengurusUser = user;
      STATE.anggotaId = null;
      safeSessDel(SESSION_ANGGOTA_KEY);
    } else if (STATE.role === "pengurus") {
      STATE.role = null;
      STATE.pengurusUser = null;
    } else {
      const savedId = safeSessGet(SESSION_ANGGOTA_KEY);
      if (savedId) {
        STATE.role = "anggota";
        STATE.anggotaId = savedId;
      }
    }
    renderApp();
  });

  renderApp();
}

init();
