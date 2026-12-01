// =========================================================================
// KONFIGURASI DEPLOYMENT — SIM-LKP RAHMA EDUCATION CENTER
// Arsitektur: Pure REST API + SWR LocalStorage + Optimistic UI + O(1) Index
// =========================================================================
const GAS_URL = 'https://script.google.com/macros/s/AKfycby9aWp9x3LP0j_awBM1PdbFHvYqB30d13vt84yCklIMIkD3OmXQqdr2iq0J65ka1-LI/exec';
const IS_DEMO_MODE = !GAS_URL || GAS_URL.includes('PASTE_URL_WEB_APP_GAS');
const APP_BRAND = 'LKP Rahma Education Center';
const APP_SHORT = 'SIM-LKP Rahma';

const STORAGE_KEYS = {
  TOKEN: 'lkprahma_token',
  USER: 'lkprahma_user',
  THEME: 'lkprahma_theme',
  PUBLIC_CACHE: 'lkprahma_cache_public_v1',
  BOOT_CACHE: 'lkprahma_cache_boot_v1'
};

// =========================================================================
// STATE GLOBAL, INDEKS O(1) & SWR CACHE
// =========================================================================
const state = {
  view: 'catalog',
  shellMounted: '',
  token: localStorage.getItem(STORAGE_KEYS.TOKEN) || '',
  user: safeJsonParse(localStorage.getItem(STORAGE_KEYS.USER), null),
  darkMode: localStorage.getItem(STORAGE_KEYS.THEME) === 'dark',
  searchQuery: '',
  filterStatus: 'Semua',
  attClassId: '',
  attSessionNo: 1,
  attDate: new Date().toISOString().slice(0, 10),
  attDraft: {},
  attUnsaved: false,
  attQrOpen: false,
  attQrToken: '',
  attQrTimer: null,
  lmsClassId: '',
  certTab: 'eligible',
  settingsTab: 'identity',
  verifyCode: '',
  verifyResult: null,
  loginRoleTab: 'Admin',
  data: null,
  idx: { users: new Map(), programs: new Map() },
  charts: []
};

let _searchTimer = null;
let _syncCount = 0;

function safeJsonParse(str, fallback) {
  try { return str ? JSON.parse(str) : fallback; } catch { return fallback; }
}

function saveLocalCache(key, payload) {
  try { localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data: payload })); } catch {}
}

function readLocalCache(key, maxAgeMs = 1000 * 60 * 60 * 12) {
  const raw = safeJsonParse(localStorage.getItem(key), null);
  if (!raw || !raw.data || (Date.now() - raw.ts) > maxAgeMs) return null;
  return raw.data;
}

function rebuildIndexes() {
  state.idx.users.clear();
  state.idx.programs.clear();
  (state.data?.users || []).forEach(u => state.idx.users.set(u.id_user, u));
  (state.data?.programs || []).forEach(p => state.idx.programs.set(p.id_kelas, p));
}

function setAppData(newData, cacheKey) {
  state.data = newData;
  rebuildIndexes();
  initDefaultSelectors();
  if (cacheKey) saveLocalCache(cacheKey, newData);
}

function createDemoDataset() {
  return {
    settings: {
      nama_lkp: APP_BRAND,
      npsn: 'K5661208',
      vin: '2102.3204.0019',
      akreditasi: 'Terakreditasi A (BAN-PAUD & PNF)',
      alamat: 'Jl. Pendidikan Vokasi No. 45, Indonesia',
      no_wa: '6281234567890',
      email: 'admin@lkp-rahma.com',
      rekening: 'BRI 0123-01-004567-50-8 a.n. LKP Rahma Education Center',
      nama_pimpinan: 'Pimpinan LKP Rahma Education Center',
      nip_pimpinan: '19820419.200801.2.004',
      format_no_sertifikat: 'RAHMA-{KODE}-{TAHUN}-{URUT}',
      logo_url: '',
      ttd_url: ''
    },
    users: [
      { id_user: 'USR-0001', nama_lengkap: 'Admin LKP Rahma', username_email: 'admin@lkp-rahma.com', no_wa: '6281234567890', role: 'Admin', status_akun: 'Aktif' },
      { id_user: 'USR-0002', nama_lengkap: 'Bima Arya, S.Ds.', username_email: 'instruktur@lkp-rahma.com', no_wa: '6281234567891', role: 'Instruktur', status_akun: 'Aktif' },
      { id_user: 'USR-0003', nama_lengkap: 'Fajar Ramadhan', username_email: 'siswa@lkp-rahma.com', no_wa: '6281234567892', role: 'Siswa', status_akun: 'Aktif' },
      { id_user: 'USR-0004', nama_lengkap: 'Siti Nurhaliza', username_email: 'siti@lkp-rahma.com', no_wa: '6281234567893', role: 'Siswa', status_akun: 'Aktif' },
      { id_user: 'USR-0005', nama_lengkap: 'Ahmad Baihaqi', username_email: 'ahmad@lkp-rahma.com', no_wa: '6281234567894', role: 'Siswa', status_akun: 'Aktif' },
      { id_user: 'USR-0006', nama_lengkap: 'Dewi Ratnasari', username_email: 'dewi@lkp-rahma.com', no_wa: '6281234567895', role: 'Siswa', status_akun: 'Aktif' }
    ],
    programs: [
      { id_kelas: 'KLS-001', nama_program: 'Desain Grafis Multimedia & Branding', deskripsi: 'Kurikulum berbasis SKKNI: vektor, tipografi modern, dan branding komersial UMKM.', total_jp: 54, biaya: 1500000, id_instruktur: 'USR-0002', nama_instruktur: 'Bima Arya, S.Ds.', jadwal: 'Senin & Kamis, 08:30-11:30 WIB', kuota: 25, status: 'Aktif' },
      { id_kelas: 'KLS-002', nama_program: 'Aplikasi Perkantoran & Administrasi Bisnis', deskripsi: 'Word, Excel Dashboard, PowerPoint, dan korespondensi kantor profesional.', total_jp: 54, biaya: 1250000, id_instruktur: 'USR-0002', nama_instruktur: 'Bima Arya, S.Ds.', jadwal: 'Selasa & Jumat, 13:00-16:00 WIB', kuota: 30, status: 'Aktif' },
      { id_kelas: 'KLS-003', nama_program: 'Teknisi Komputer & Jaringan Fiber Optic', deskripsi: 'Perakitan PC, manajemen MikroTik, troubleshooting, serta jaringan fiber optic.', total_jp: 72, biaya: 1850000, id_instruktur: 'USR-0002', nama_instruktur: 'Bima Arya, S.Ds.', jadwal: 'Rabu & Sabtu, 08:30-11:30 WIB', kuota: 20, status: 'Aktif' },
      { id_kelas: 'KLS-004', nama_program: 'Digital Marketing Specialist & Content', deskripsi: 'Strategi Meta Ads, SEO lokal, copywriting, dan analitik media sosial.', total_jp: 54, biaya: 1650000, id_instruktur: 'USR-0002', nama_instruktur: 'Bima Arya, S.Ds.', jadwal: 'Sabtu & Minggu, 09:00-12:00 WIB', kuota: 25, status: 'Aktif' }
    ],
    registrations: [
      { id_daftar: 'RAHMA-2026-0001', tanggal_daftar: '2026-11-20T08:14:00Z', id_siswa: 'USR-0003', id_kelas: 'KLS-001', bukti_bayar_url: '', nominal: 1500000, status_verifikasi: 'Lunas', catatan_admin: 'Transfer BRI terverifikasi' },
      { id_daftar: 'RAHMA-2026-0002', tanggal_daftar: '2026-11-22T09:30:00Z', id_siswa: 'USR-0004', id_kelas: 'KLS-001', bukti_bayar_url: '', nominal: 1500000, status_verifikasi: 'Lunas', catatan_admin: 'Lunas tunai' },
      { id_daftar: 'RAHMA-2026-0003', tanggal_daftar: '2026-11-25T14:10:00Z', id_siswa: 'USR-0005', id_kelas: 'KLS-003', bukti_bayar_url: '', nominal: 1850000, status_verifikasi: 'Menunggu', catatan_admin: 'Menunggu cek mutasi bank' },
      { id_daftar: 'RAHMA-2026-0004', tanggal_daftar: '2026-11-28T17:45:00Z', id_siswa: 'USR-0006', id_kelas: 'KLS-002', bukti_bayar_url: '', nominal: 1250000, status_verifikasi: 'Lunas', catatan_admin: 'Terverifikasi' }
    ],
    attendance: [
      { id_absen: 'ABS-1', tanggal_waktu: '2026-11-24', id_kelas: 'KLS-001', pertemuan_ke: 1, id_siswa: 'USR-0003', status_hadir: 'Hadir', catatan_instruktur: 'Tepat waktu, tugas lengkap' },
      { id_absen: 'ABS-2', tanggal_waktu: '2026-11-24', id_kelas: 'KLS-001', pertemuan_ke: 1, id_siswa: 'USR-0004', status_hadir: 'Hadir', catatan_instruktur: 'Aktif diskusi' }
    ],
    materials: [
      { id_materi: 'MAT-0001', id_kelas: 'KLS-001', urutan_bab: 1, judul_materi: 'Handbook Prinsip Desain & Tipografi Modern', deskripsi: 'Dokumen pegangan siswa mengenai skala hierarki huruf & grid.', tipe_materi: 'PDF', url_materi: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf' },
      { id_materi: 'MAT-0002', id_kelas: 'KLS-001', urutan_bab: 2, judul_materi: 'Mastering Pen Tool & Konstruksi Grid Logo Vektor', deskripsi: 'Video tutorial interaktif 45 menit praktik logo UMKM.', tipe_materi: 'Video YouTube', url_materi: 'https://www.youtube.com/watch?v=YqQx75OPRa0' },
      { id_materi: 'MAT-0003', id_kelas: 'KLS-002', urutan_bab: 1, judul_materi: 'Rumus Excel Perkantoran & Pivot Table', deskripsi: 'Latihan studi kasus laporan keuangan dan rekap data.', tipe_materi: 'Link', url_materi: 'https://support.microsoft.com/excel' }
    ],
    tasks: [
      { id_tugas: 'TGS-0001', id_kelas: 'KLS-001', id_siswa: 'USR-0003', judul_tugas: 'Proyek 1: Redesign Logo UMKM & Brand Guideline', url_jawaban: 'https://drive.google.com', nilai_angka: 92, predikat: 'Sangat Baik (A)', feedback_instruktur: 'Proporsi grid dan pemilihan palet warna sangat kuat.' },
      { id_tugas: 'TGS-0002', id_kelas: 'KLS-001', id_siswa: 'USR-0004', judul_tugas: 'Proyek 1: Redesign Logo UMKM & Brand Guideline', url_jawaban: 'https://drive.google.com', nilai_angka: 88, predikat: 'Baik (B)', feedback_instruktur: 'Tipografi rapi, tingkatkan kontras pada versi cetak.' }
    ],
    certificates: [
      { no_sertifikat: 'RAHMA-KLS0-2026-001', id_siswa: 'USR-0003', id_kelas: 'KLS-001', tanggal_terbit: '01 Desember 2026', nilai_akhir: 92, predikat_lulus: 'Sangat Baik (A)', url_pdf_sertifikat: '#', kode_verifikasi_qr: 'QR-RAHMA001' }
    ]
  };
}

// =========================================================================
// API HELPER (TIMEOUT, RETRY GET, ANTI-CORS TEXT/PLAIN)
// =========================================================================
async function fetchWithTimeout(url, options = {}, timeoutMs = 25000) {
  if (!navigator.onLine) throw new Error('Perangkat sedang offline.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Koneksi server timeout. Coba ulangi.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function apiGet(action, params = {}, retry = 1) {
  if (IS_DEMO_MODE) return demoApiHandler('GET', action, params);
  const qs = new URLSearchParams(Object.assign({ action }, params)).toString();
  try {
    return await fetchWithTimeout(`${GAS_URL}?${qs}`);
  } catch (err) {
    if (retry > 0 && navigator.onLine) return apiGet(action, params, retry - 1);
    return { success: false, message: err.message || 'Gagal terhubung ke server.' };
  }
}

async function apiPost(action, data = {}) {
  if (IS_DEMO_MODE) return demoApiHandler('POST', action, data);
  try {
    const json = await fetchWithTimeout(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token: state.token, data })
    });
    if (json.unauthorized) {
      logoutLocal();
      showToast('Sesi berakhir, silakan masuk kembali.', 'warning');
    }
    return json;
  } catch (err) {
    return { success: false, message: err.message || 'Gagal mengirim data ke server.' };
  }
}

async function demoApiHandler(method, action, payload) {
  if (!state.data) setAppData(createDemoDataset());
  await new Promise(r => setTimeout(r, 70));

  if (action === 'getPublicData') {
    const programs = state.data.programs.map(p => ({
      ...p,
      terdaftar: state.data.registrations.filter(r => r.id_kelas === p.id_kelas && r.status_verifikasi !== 'Ditolak').length
    }));
    return { success: true, data: { settings: state.data.settings, programs } };
  }
  if (action === 'login') {
    const u = state.data.users.find(x => x.username_email.toLowerCase() === String(payload.email).toLowerCase());
    if (!u) return { success: false, message: 'Gunakan tombol Demo Cepat atau email terdaftar.' };
    return { success: true, token: 'DEMO_RAHMA_' + u.role, user: u };
  }
  if (action === 'getBootstrap') return { success: true, data: state.data };
  if (action === 'registerPublic') {
    const newUid = 'USR-' + String(state.data.users.length + 1).padStart(4, '0');
    state.data.users.push({ id_user: newUid, nama_lengkap: payload.nama_lengkap, username_email: payload.email, no_wa: payload.no_wa, role: 'Siswa', status_akun: 'Aktif' });
    const regId = 'RAHMA-2026-' + String(state.data.registrations.length + 1).padStart(4, '0');
    const prog = getProgramObj(payload.id_kelas);
    state.data.registrations.unshift({
      id_daftar: regId, tanggal_daftar: new Date().toISOString(), id_siswa: newUid, id_kelas: payload.id_kelas,
      bukti_bayar_url: payload.bukti_base64 || '', nominal: prog.biaya || 0, status_verifikasi: 'Menunggu', catatan_admin: 'Pendaftaran online (Demo)'
    });
    rebuildIndexes();
    return { success: true, message: 'Pendaftaran berhasil! No. Registrasi: ' + regId, data: { id_daftar: regId } };
  }
  if (action === 'verifyRegistration') {
    const r = state.data.registrations.find(x => x.id_daftar === payload.id_daftar);
    if (r) { r.status_verifikasi = payload.status_verifikasi; r.catatan_admin = payload.catatan_admin; }
    return { success: true, message: 'Status diperbarui menjadi ' + payload.status_verifikasi };
  }
  if (action === 'saveAttendanceBatch') {
    state.data.attendance = state.data.attendance.filter(a => !(a.id_kelas === payload.id_kelas && Number(a.pertemuan_ke) === Number(payload.pertemuan_ke)));
    payload.entries.forEach(en => {
      state.data.attendance.push({
        id_absen: 'ABS-' + Date.now() + Math.random(), tanggal_waktu: payload.tanggal,
        id_kelas: payload.id_kelas, pertemuan_ke: Number(payload.pertemuan_ke), id_siswa: en.id_siswa,
        status_hadir: en.status_hadir, catatan_instruktur: en.catatan_instruktur
      });
    });
    return { success: true, message: 'Presensi Pertemuan ke-' + payload.pertemuan_ke + ' tersimpan!' };
  }
  if (action === 'saveMaterial') {
    const id = 'MAT-' + String(state.data.materials.length + 1).padStart(4, '0');
    const obj = { ...payload, id_materi: id, url_materi: payload.url_materi || '#' };
    state.data.materials.push(obj);
    return { success: true, message: 'Materi baru ditambahkan.', data: obj };
  }
  if (action === 'deleteMaterial') {
    state.data.materials = state.data.materials.filter(m => m.id_materi !== payload.id_materi);
    return { success: true, message: 'Materi dihapus.' };
  }
  if (action === 'submitTask') {
    const obj = {
      id_tugas: 'TGS-' + Date.now(), id_kelas: payload.id_kelas, id_siswa: state.user.id_user,
      judul_tugas: payload.judul_tugas, url_jawaban: payload.url_jawaban || '#', nilai_angka: '', predikat: 'Belum Dinilai', feedback_instruktur: ''
    };
    state.data.tasks.unshift(obj);
    return { success: true, message: 'Tugas berhasil dikumpulkan!', data: obj };
  }
  if (action === 'saveGradesBatch') {
    payload.items.forEach(it => {
      const t = state.data.tasks.find(x => x.id_tugas === it.id_tugas);
      if (t) {
        const s = Number(it.nilai_angka);
        t.nilai_angka = s;
        t.predikat = s >= 90 ? 'Sangat Baik (A)' : s >= 80 ? 'Baik (B)' : s >= 70 ? 'Cukup (C)' : 'Belum Lulus';
        t.feedback_instruktur = it.feedback_instruktur;
      }
    });
    return { success: true, message: 'Semua nilai tersimpan!' };
  }
  if (action === 'generateCertificate') {
    const seq = String(state.data.certificates.length + 1).padStart(3, '0');
    const no = (state.data.settings.format_no_sertifikat || 'RAHMA-{KODE}-{TAHUN}-{URUT}')
      .replace('{KODE}', payload.id_kelas.replace(/[^A-Z0-9]/gi, '').slice(0, 4))
      .replace('{TAHUN}', new Date().getFullYear())
      .replace('{URUT}', seq);
    const cert = {
      no_sertifikat: no, id_siswa: payload.id_siswa, id_kelas: payload.id_kelas,
      tanggal_terbit: formatDateId(new Date()), nilai_akhir: payload.nilai_akhir,
      predikat_lulus: payload.predikat_lulus, url_pdf_sertifikat: '#', kode_verifikasi_qr: 'QR-' + seq + 'RAHMA'
    };
    state.data.certificates.unshift(cert);
    return { success: true, message: 'Sertifikat ' + no + ' diterbitkan!', data: cert };
  }
  if (action === 'verifyCertificate') {
    const q = String(payload.code || '').trim().toLowerCase();
    const c = state.data.certificates.find(x => x.no_sertifikat.toLowerCase() === q || x.kode_verifikasi_qr.toLowerCase() === q);
    if (!c) return { success: false, message: 'Nomor sertifikat tidak ditemukan di arsip ' + APP_BRAND + '.' };
    const u = getUserObj(c.id_siswa);
    const p = getProgramObj(c.id_kelas);
    return {
      success: true,
      data: {
        ...c, nama_siswa: u.nama_lengkap, nama_program: p.nama_program, total_jp: p.total_jp,
        nama_lkp: state.data.settings.nama_lkp, akreditasi: state.data.settings.akreditasi, nama_pimpinan: state.data.settings.nama_pimpinan
      }
    };
  }
  if (action === 'saveSettings') {
    state.data.settings = { ...state.data.settings, ...payload };
    if (payload.logo_base64) state.data.settings.logo_url = payload.logo_base64;
    if (payload.ttd_base64) state.data.settings.ttd_url = payload.ttd_base64;
    return { success: true, message: 'Profil ' + APP_BRAND + ' disimpan.' };
  }
  if (action === 'saveProgram') {
    const idx = state.data.programs.findIndex(p => p.id_kelas === payload.id_kelas);
    if (idx >= 0) state.data.programs[idx] = { ...state.data.programs[idx], ...payload };
    else state.data.programs.push({ ...payload, id_kelas: 'KLS-' + String(state.data.programs.length + 1).padStart(3, '0') });
    rebuildIndexes();
    return { success: true, message: 'Program pelatihan tersimpan.' };
  }
  if (action === 'deleteProgram') {
    state.data.programs = state.data.programs.filter(p => p.id_kelas !== payload.id_kelas);
    rebuildIndexes();
    return { success: true, message: 'Program dihapus.' };
  }
  if (action === 'saveUser') {
    const { password, new_password, ...safePayload } = payload;
    const cleanEmail = String(safePayload.username_email || '').trim().toLowerCase();
    const dup = state.data.users.find(x => x.id_user !== payload.id_user && String(x.username_email).toLowerCase() === cleanEmail);
    if (dup) return { success: false, message: 'Email sudah digunakan pengguna lain.' };
    safePayload.username_email = cleanEmail;
    const u = state.data.users.find(x => x.id_user === payload.id_user);
    if (u) Object.assign(u, safePayload);
    else state.data.users.push({ ...safePayload, id_user: 'USR-' + String(Date.now()).slice(-4), status_akun: safePayload.status_akun || 'Aktif' });
    rebuildIndexes();
    return { success: true, message: 'Data pengguna tersimpan.' };
  }
  if (action === 'deleteUser') {
    if (state.user && payload.id_user === state.user.id_user) {
      return { success: false, message: 'Tidak dapat menghapus akun yang sedang aktif login.' };
    }
    state.data.users = state.data.users.filter(u => u.id_user !== payload.id_user);
    rebuildIndexes();
    return { success: true, message: 'Pengguna berhasil dihapus.' };
  }
  return { success: true };
}

// =========================================================================
// UTILITIES & UI HELPERS
// =========================================================================
function refreshIcons() {
  if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
}

function showToast(message, type = 'success') {
  const colors = {
    success: 'border-l-4 border-emerald-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100',
    error: 'border-l-4 border-red-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100',
    warning: 'border-l-4 border-amber-500 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100'
  };
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `${colors[type] || colors.success} px-4 py-3 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 text-sm font-medium flex items-center justify-between gap-3 fade-in`;
  el.innerHTML = `<span>${escapeHtml(message)}</span><button type="button" onclick="this.parentElement.remove()" class="text-slate-400 hover:text-slate-600 text-base leading-none">&times;</button>`;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

function setLoading(show, text = 'Memproses data...') {
  const el = document.getElementById('global-loader');
  const txt = document.getElementById('loader-text');
  if (!el) return;
  if (txt) txt.textContent = text;
  el.classList.toggle('hidden', !show);
  el.classList.toggle('flex', show);
}

function setSyncing(show, text = 'Menyinkronkan...') {
  const el = document.getElementById('sync-pill');
  const txt = document.getElementById('sync-pill-text');
  if (!el) return;
  _syncCount = show ? _syncCount + 1 : Math.max(0, _syncCount - 1);
  if (txt && show) txt.textContent = text;
  const visible = _syncCount > 0;
  el.classList.toggle('hidden', !visible);
  el.classList.toggle('flex', visible);
}

function openModal(html, maxWidth = 'max-w-2xl') {
  const root = document.getElementById('modal-root');
  const card = document.getElementById('modal-card');
  if (!root || !card) return;
  card.className = `bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full ${maxWidth} overflow-y-auto my-auto max-h-[92vh] fade-in`;
  card.innerHTML = html;
  root.classList.remove('hidden');
  root.classList.add('flex');
  refreshIcons();
}

function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.classList.add('hidden');
  root.classList.remove('flex');
}

function toggleTheme() {
  state.darkMode = !state.darkMode;
  localStorage.setItem(STORAGE_KEYS.THEME, state.darkMode ? 'dark' : 'light');
  document.documentElement.classList.toggle('dark', state.darkMode);
  document.querySelectorAll('[data-theme-btn]').forEach(btn => {
    btn.innerHTML = `<i data-lucide="${state.darkMode ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
  });
  refreshIcons();
  updateChartThemes();
}

function updateChartThemes() {
  if (!state.charts.length) return;
  const textColor = state.darkMode ? '#cbd5e1' : '#475569';
  const gridColor = state.darkMode ? '#334155' : '#e2e8f0';
  state.charts.forEach(c => {
    if (c.options.scales?.x?.ticks) c.options.scales.x.ticks.color = textColor;
    if (c.options.scales?.y?.ticks) c.options.scales.y.ticks.color = textColor;
    if (c.options.scales?.y?.grid) c.options.scales.y.grid.color = gridColor;
    if (c.options.plugins?.legend?.labels) c.options.plugins.legend.labels.color = textColor;
    c.update('none');
  });
}

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function formatRp(num) { return 'Rp ' + Number(num || 0).toLocaleString('id-ID'); }

function formatDateId(val) {
  if (!val) return '-';
  const d = new Date(val);
  return isNaN(d.getTime()) ? String(val) : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function initials(name) {
  return String(name || 'R').split(' ').slice(0, 2).map(s => s[0] || '').join('').toUpperCase();
}

function getUserObj(id) { return state.idx.users.get(id) || {}; }
function getUserName(id) { return state.idx.users.get(id)?.nama_lengkap || id; }
function getProgramObj(id) { return state.idx.programs.get(id) || {}; }

function statusBadge(status) {
  const map = {
    Lunas: 'badge-green', Aktif: 'badge-green', Hadir: 'badge-green',
    Menunggu: 'badge-amber', Sakit: 'badge-amber', 'Belum Dinilai': 'badge-amber',
    Ditolak: 'badge-red', Nonaktif: 'badge-red', Alpa: 'badge-red', 'Belum Lulus': 'badge-red',
    Izin: 'badge-blue'
  };
  return `<span class="badge ${map[status] || 'badge-slate'}">${escapeHtml(status || '-')}</span>`;
}

function openWhatsApp(phone, message) {
  const clean = String(phone || state.data?.settings?.no_wa || '6281234567890').replace(/[^0-9]/g, '');
  const normalized = clean.startsWith('0') ? '62' + clean.slice(1) : clean;
  window.open(`https://wa.me/${normalized}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
}

function openWhatsAppHelp() {
  const s = state.data?.settings || {};
  openWhatsApp(s.no_wa, `Halo Admin ${s.nama_lkp || APP_BRAND}, saya membutuhkan bantuan terkait portal SIM-LKP.`);
}

function openWhatsAppByReg(idDaftar) {
  const r = (state.data?.registrations || []).find(x => x.id_daftar === idDaftar);
  if (!r) return;
  const u = getUserObj(r.id_siswa);
  const p = getProgramObj(r.id_kelas);
  openWhatsApp(u.no_wa, `Halo ${u.nama_lengkap || 'Peserta'}, status pendaftaran ${r.id_daftar} (${p.nama_program || r.id_kelas}) di ${state.data?.settings?.nama_lkp || APP_BRAND} saat ini: ${r.status_verifikasi}.`);
}

function openProofByReg(idDaftar) {
  const r = (state.data?.registrations || []).find(x => x.id_daftar === idDaftar);
  if (!r || !r.bukti_bayar_url) return;
  openModal(`
    <div class="p-5 space-y-4">
      <div class="flex items-center justify-between"><h3 class="font-bold text-sm">Bukti Transfer — ${escapeHtml(r.id_daftar)}</h3><button onclick="closeModal()" class="text-slate-400 text-lg">&times;</button></div>
      <img src="${escapeHtml(r.bukti_bayar_url)}" alt="Bukti Bayar" class="w-full max-h-[70vh] object-contain rounded-lg border border-slate-200 dark:border-slate-700" />
    </div>
  `, 'max-w-lg');
}

function compressImageFile(file, maxWidth = 960, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      return reader.readAsDataURL(file);
    }
    const reader = new FileReader();
    reader.onload = e => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function exportToExcel(rows, fileName = 'Laporan_LKP_Rahma.xlsx') {
  if (typeof XLSX === 'undefined') return showToast('Modul Excel masih dimuat, coba sesaat lagi.', 'warning');
  if (!rows || !rows.length) return showToast('Tidak ada data untuk diekspor.', 'warning');
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, fileName);
  showToast('File Excel berhasil diunduh!');
}

function printOfficialReport(title, columns, rows) {
  const s = state.data?.settings || {};
  document.getElementById('print-area').innerHTML = `
    <div style="border-bottom: 3px double #1E40AF; padding-bottom: 10px; margin-bottom: 16px; text-align:center;">
      ${s.logo_url ? `<img src="${escapeHtml(s.logo_url)}" style="height:44px;margin:0 auto 6px;" />` : ''}
      <h2 style="margin:0; font-size:18px; color:#1E40AF;">${escapeHtml(s.nama_lkp || APP_BRAND)}</h2>
      <p style="margin:2px 0; font-size:11px; color:#475569;">${escapeHtml(s.akreditasi || '')} • NPSN: ${escapeHtml(s.npsn || '-')} • ${escapeHtml(s.alamat || '')}</p>
    </div>
    <h3 style="margin:0 0 6px; font-size:14px;">${escapeHtml(title)}</h3>
    <p style="margin:0 0 12px; font-size:11px; color:#475569;">Dicetak: ${new Date().toLocaleString('id-ID')}</p>
    <table>
      <thead><tr>${columns.map(c => `<th>${escapeHtml(c.label)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr>${columns.map(c => `<td>${escapeHtml(r[c.key] ?? '-')}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <div style="margin-top:32px; text-align:right; font-size:12px;">
      <div>Kepala Lembaga,</div>
      ${s.ttd_url ? `<img src="${escapeHtml(s.ttd_url)}" style="height:46px;margin:4px 0 4px auto;" />` : `<div style="height:48px;"></div>`}
      <div style="font-weight:700; text-decoration:underline;">${escapeHtml(s.nama_pimpinan || '')}</div>
      <div style="font-size:10px;">NIP/NRP: ${escapeHtml(s.nip_pimpinan || '')}</div>
    </div>
  `;
  window.print();
}

function onSearchDebounced(val, target = 'app') {
  state.searchQuery = val;
  clearTimeout(_searchTimer);
  _searchTimer = setTimeout(() => {
    if (target === 'catalog') {
      const grid = document.getElementById('catalog-grid');
      if (grid) { grid.innerHTML = renderCatalogCards(); refreshIcons(); }
    } else {
      renderActiveOnly();
    }
  }, 150);
}

// =========================================================================
// NAVIGASI SPA & SWR LOADER
// =========================================================================
async function navigate(view) {
  if (state.attQrTimer) { clearInterval(state.attQrTimer); state.attQrTimer = null; }
  state.view = view;
  state.searchQuery = '';
  state.filterStatus = 'Semua';

  const searchBox = document.getElementById('global-search-input');
  if (searchBox) searchBox.value = '';

  const isAppView = ['dashboard', 'registrations', 'attendance', 'lms', 'certificates', 'settings'].includes(view);
  if (isAppView && !state.user) {
    state.view = 'login';
    render();
    return;
  }

  if (isAppView && (!state.data || !state.data.users)) {
    const cached = readLocalCache(STORAGE_KEYS.BOOT_CACHE);
    if (cached) {
      setAppData(cached);
      render();
      loadBootstrap(true);
    } else {
      await loadBootstrap(false);
      render();
    }
  } else if (!isAppView && !state.data) {
    const cachedPub = readLocalCache(STORAGE_KEYS.PUBLIC_CACHE);
    if (cachedPub) {
      setAppData(cachedPub);
      render();
      loadPublic(true);
    } else {
      await loadPublic(false);
      render();
    }
  } else {
    render();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function initDefaultSelectors() {
  const progs = state.data?.programs || [];
  if ((!state.attClassId || !state.idx.programs.has(state.attClassId)) && progs.length) state.attClassId = progs[0].id_kelas;
  if ((!state.lmsClassId || !state.idx.programs.has(state.lmsClassId)) && progs.length) state.lmsClassId = progs[0].id_kelas;
}

async function loadPublic(silent = false) {
  if (silent) setSyncing(true, 'Memperbarui katalog...');
  else setLoading(true, 'Memuat portal ' + APP_BRAND + '...');
  try {
    const res = await apiGet('getPublicData');
    if (res.success) {
      setAppData(Object.assign(state.data || {}, res.data), STORAGE_KEYS.PUBLIC_CACHE);
      if (silent && state.view === 'catalog') {
        const grid = document.getElementById('catalog-grid');
        if (grid) { grid.innerHTML = renderCatalogCards(); refreshIcons(); }
      }
    }
  } finally {
    if (silent) setSyncing(false);
    else setLoading(false);
  }
}

async function loadBootstrap(silent = false) {
  if (silent) setSyncing(true, 'Menyinkronkan data...');
  else setLoading(true, 'Memuat data ' + APP_SHORT + '...');
  try {
    const res = await apiPost('getBootstrap');
    if (res.success) {
      setAppData(res.data, STORAGE_KEYS.BOOT_CACHE);
      if (silent && state.shellMounted === 'app') renderActiveOnly();
    } else if (!silent) {
      showToast(res.message || 'Gagal memuat data.', 'error');
    }
  } finally {
    if (silent) setSyncing(false);
    else setLoading(false);
  }
}

function logoutLocal() {
  if (state.token && !IS_DEMO_MODE) apiPost('logout').catch(() => {});
  state.token = '';
  state.user = null;
  state.shellMounted = '';
  localStorage.removeItem(STORAGE_KEYS.TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER);
  localStorage.removeItem(STORAGE_KEYS.BOOT_CACHE);
  state.view = 'login';
  render();
}

// =========================================================================
// MASTER RENDERER & SHELL
// =========================================================================
function destroyCharts() {
  state.charts.forEach(c => c.destroy());
  state.charts = [];
}

function render() {
  const root = document.getElementById('app');
  const isAppView = ['dashboard', 'registrations', 'attendance', 'lms', 'certificates', 'settings'].includes(state.view);

  if (isAppView) {
    if (state.shellMounted !== 'app') {
      destroyCharts();
      root.innerHTML = renderAppShell(renderActiveModule());
      state.shellMounted = 'app';
      if (state.view === 'dashboard') initDashboardCharts();
      refreshIcons();
    } else {
      updateNavHighlight();
      renderActiveOnly();
    }
    return;
  }

  destroyCharts();
  state.shellMounted = state.view;
  if (state.view === 'login') {
    root.innerHTML = renderLoginView();
  } else if (state.view === 'catalog') {
    root.innerHTML = renderPublicNavbar() + renderCatalogView() + renderPublicFooter();
  } else if (state.view === 'verify') {
    root.innerHTML = renderPublicNavbar() + renderVerifyView() + renderPublicFooter();
  }
  refreshIcons();
}

function updateNavHighlight() {
  document.querySelectorAll('[data-nav-id]').forEach(btn => {
    const active = btn.dataset.navId === state.view;
    if (btn.classList.contains('nav-item')) {
      btn.classList.toggle('active', active);
    } else {
      btn.classList.toggle('text-brand-700', active);
      btn.classList.toggle('dark:text-blue-400', active);
      btn.classList.toggle('font-bold', active);
      btn.classList.toggle('text-slate-500', !active);
    }
  });
}

function renderActiveOnly() {
  destroyCharts();
  const el = document.getElementById('main-content');
  if (!el) { state.shellMounted = ''; return render(); }
  el.innerHTML = `<div class="fade-in">${renderActiveModule()}</div>`;
  if (state.view === 'dashboard') initDashboardCharts();
  refreshIcons();
}

function renderActiveModule() {
  switch (state.view) {
    case 'dashboard': return renderDashboardView();
    case 'registrations': return renderRegistrationsView();
    case 'attendance': return renderAttendanceView();
    case 'lms': return renderLmsView();
    case 'certificates': return renderCertificatesView();
    case 'settings': return renderSettingsView();
    default: return renderDashboardView();
  }
}

function renderBrandLogo(sizeClass = 'w-9 h-9') {
  const logo = state.data?.settings?.logo_url;
  if (logo) return `<img src="${escapeHtml(logo)}" alt="Logo ${APP_BRAND}" class="${sizeClass} rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0" />`;
  return `<div class="${sizeClass} rounded-lg bg-gradient-to-br from-brand-700 to-emerald-600 text-white flex items-center justify-center font-display font-extrabold shadow shrink-0">R</div>`;
}

function renderPublicNavbar() {
  const s = state.data?.settings || { nama_lkp: APP_BRAND };
  return `
    <header class="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
      <div class="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
        <button onclick="navigate('catalog')" class="flex items-center gap-2.5 text-left min-w-0">
          ${renderBrandLogo('w-9 h-9')}
          <div class="min-w-0">
            <div class="font-display font-bold text-sm leading-tight text-brand-700 dark:text-blue-400 truncate">${escapeHtml(s.nama_lkp || APP_BRAND)}</div>
            <div class="text-[11px] text-slate-500 dark:text-slate-400 truncate">Sistem Informasi Manajemen LKP</div>
          </div>
        </button>
        <div class="flex items-center gap-2 shrink-0">
          <button onclick="navigate('catalog')" class="hidden sm:inline-flex btn-outline text-xs py-1.5">Katalog Kursus</button>
          <button onclick="navigate('verify')" class="btn-outline text-xs py-1.5"><i data-lucide="qr-code" class="w-4 h-4"></i> <span class="hidden sm:inline">Verifikasi QR</span></button>
          <button data-theme-btn onclick="toggleTheme()" class="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title="Mode Gelap/Terang">
            <i data-lucide="${state.darkMode ? 'sun' : 'moon'}" class="w-4 h-4"></i>
          </button>
          ${state.user
            ? `<button onclick="navigate('dashboard')" class="btn-primary text-xs py-2">Dashboard</button>`
            : `<button onclick="navigate('login')" class="btn-primary text-xs py-2"><i data-lucide="log-in" class="w-4 h-4"></i> Masuk</button>`
          }
        </div>
      </div>
    </header>
  `;
}

function renderPublicFooter() {
  const s = state.data?.settings || {};
  return `
    <footer class="mt-12 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-5 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
      <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>&copy; ${new Date().getFullYear()} <strong>${escapeHtml(s.nama_lkp || APP_BRAND)}</strong> — Sistem Informasi Manajemen Pelatihan Vokasi.</span>
        <span class="font-semibold text-brand-700 dark:text-blue-400">${escapeHtml(s.akreditasi || 'Terakreditasi BAN-PAUD & PNF')}</span>
      </div>
    </footer>
  `;
}

function renderAppShell(contentHtml) {
  const s = state.data?.settings || {};
  const role = state.user?.role || 'Siswa';
  const menuGroups = [
    { label: 'UTAMA', items: [{ id: 'dashboard', label: 'Dashboard Analitik', icon: 'layout-dashboard', roles: ['Admin', 'Instruktur', 'Siswa'] }] },
    {
      label: 'AKADEMIK & SISWA',
      items: [
        { id: 'registrations', label: 'Pendaftaran & Biaya', icon: 'credit-card', roles: ['Admin', 'Siswa'] },
        { id: 'attendance', label: 'Presensi Digital', icon: 'clipboard-check', roles: ['Admin', 'Instruktur', 'Siswa'] },
        { id: 'lms', label: 'LMS & Modul', icon: 'book-open', roles: ['Admin', 'Instruktur', 'Siswa'] }
      ]
    },
    { label: 'KELULUSAN', items: [{ id: 'certificates', label: 'Sertifikat & Arsip', icon: 'award', roles: ['Admin', 'Instruktur', 'Siswa'] }] },
    { label: 'PENGATURAN', items: [{ id: 'settings', label: 'Profil & Pengguna', icon: 'settings', roles: ['Admin'] }] },
    {
      label: 'PORTAL PUBLIK',
      items: [
        { id: 'catalog', label: 'Katalog Kursus', icon: 'store', roles: ['Admin', 'Instruktur', 'Siswa'] },
        { id: 'verify', label: 'Verifikasi QR', icon: 'qr-code', roles: ['Admin', 'Instruktur', 'Siswa'] }
      ]
    }
  ];

  const mobileTabs = [
    { id: 'dashboard', label: 'Beranda', icon: 'layout-dashboard' },
    ...(role !== 'Instruktur' ? [{ id: 'registrations', label: 'Daftar', icon: 'credit-card' }] : []),
    { id: 'attendance', label: 'Presensi', icon: 'clipboard-check' },
    { id: 'lms', label: 'LMS', icon: 'book-open' },
    { id: 'certificates', label: 'Sertifikat', icon: 'award' },
    ...(role === 'Admin' ? [{ id: 'settings', label: 'Setelan', icon: 'settings' }] : [])
  ].slice(0, 5);

  return `
    <div class="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0F172A]">
      <!-- Sidebar Desktop -->
      <aside class="hidden lg:flex flex-col w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen">
        <div class="h-16 px-4 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800">
          ${renderBrandLogo('w-9 h-9')}
          <div class="min-w-0">
            <div class="font-display font-bold text-sm text-brand-700 dark:text-blue-400 truncate">${escapeHtml(s.nama_lkp || APP_BRAND)}</div>
            <div class="text-[11px] text-slate-500 truncate">${IS_DEMO_MODE ? 'Mode Demo Lokal' : 'Terhubung Cloud'}</div>
          </div>
        </div>
        <nav class="flex-1 overflow-y-auto p-3 space-y-4">
          ${menuGroups.map(g => {
            const items = g.items.filter(i => i.roles.includes(role));
            if (!items.length) return '';
            return `
              <div>
                <div class="px-3 mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">${g.label}</div>
                <div class="space-y-1">
                  ${items.map(it => `
                    <button data-nav-id="${it.id}" onclick="navigate('${it.id}')" class="nav-item ${state.view === it.id ? 'active' : ''}">
                      <i data-lucide="${it.icon}" class="w-4 h-4 shrink-0"></i>
                      <span class="truncate">${it.label}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </nav>
        <div class="p-3 border-t border-slate-200 dark:border-slate-800">
          <div class="flex items-center gap-2.5 px-2 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
            <div class="w-8 h-8 rounded-full bg-brand-700 text-white text-xs font-bold flex items-center justify-center shrink-0">${initials(state.user?.nama_lengkap)}</div>
            <div class="min-w-0 flex-1">
              <div class="text-xs font-semibold truncate">${escapeHtml(state.user?.nama_lengkap)}</div>
              <div class="text-[11px] text-slate-500 truncate">${escapeHtml(role)}</div>
            </div>
            <button onclick="logoutLocal()" class="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20" title="Keluar">
              <i data-lucide="log-out" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      </aside>

      <!-- Main Column -->
      <div class="flex-1 flex flex-col min-w-0 pb-20 lg:pb-6">
        <header class="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 lg:hidden min-w-0">
            ${renderBrandLogo('w-8 h-8')}
            <span class="font-display font-bold text-sm text-brand-700 dark:text-blue-400 truncate">${escapeHtml(s.nama_lkp || APP_BRAND)}</span>
          </div>
          <div class="hidden md:flex items-center flex-1 max-w-md relative">
            <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none"></i>
            <input id="global-search-input" type="search" value="${escapeHtml(state.searchQuery)}" oninput="onSearchDebounced(this.value, 'app')" placeholder="Cari nama siswa, program, nomor registrasi..." class="input-ui pl-9 py-1.5 text-xs" />
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button onclick="loadBootstrap(true)" class="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title="Sinkronkan Data">
              <i data-lucide="refresh-cw" class="w-4 h-4"></i>
            </button>
            <button onclick="openWhatsAppHelp()" class="hidden sm:inline-flex btn-outline text-xs py-1.5 px-3">
              <i data-lucide="message-circle" class="w-4 h-4 text-emerald-600"></i> Bantuan
            </button>
            <button data-theme-btn onclick="toggleTheme()" class="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title="Mode Gelap/Terang">
              <i data-lucide="${state.darkMode ? 'sun' : 'moon'}" class="w-4 h-4"></i>
            </button>
            <button onclick="logoutLocal()" class="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600" title="Keluar">
              <i data-lucide="log-out" class="w-4 h-4"></i>
            </button>
          </div>
        </header>

        <main id="main-content" class="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <div class="fade-in">${contentHtml}</div>
        </main>
      </div>

      <!-- Mobile Bottom Nav -->
      <nav class="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 mobile-safe-nav">
        <div class="grid grid-cols-${mobileTabs.length} px-1 pt-1.5">
          ${mobileTabs.map(t => `
            <button data-nav-id="${t.id}" onclick="navigate('${t.id}')" class="flex flex-col items-center justify-center py-1 gap-0.5 text-[11px] ${state.view === t.id ? 'text-brand-700 dark:text-blue-400 font-bold' : 'text-slate-500'}">
              <i data-lucide="${t.icon}" class="w-5 h-5"></i>
              <span>${t.label}</span>
            </button>
          `).join('')}
        </div>
      </nav>
    </div>
  `;
}

// =========================================================================
// VIEW 1: LOGIN PORTAL
// =========================================================================
function renderLoginView() {
  const s = state.data?.settings || {};
  return `
    <div class="min-h-screen flex flex-col justify-center items-center p-4 bg-gradient-to-br from-brand-50 via-white to-emerald-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div class="w-full max-w-md card-ui p-6 sm:p-8 space-y-6 fade-in">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            ${renderBrandLogo('w-11 h-11')}
            <div>
              <h1 class="font-display font-extrabold text-base text-brand-700 dark:text-blue-400 leading-tight">${escapeHtml(s.nama_lkp || APP_BRAND)}</h1>
              <p class="text-xs text-slate-500">Portal Sistem Informasi Manajemen</p>
            </div>
          </div>
          <button data-theme-btn onclick="toggleTheme()" class="p-2 rounded-lg border border-slate-200 dark:border-slate-700">
            <i data-lucide="${state.darkMode ? 'sun' : 'moon'}" class="w-4 h-4"></i>
          </button>
        </div>

        ${IS_DEMO_MODE ? `
          <div class="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
            <strong>Mode Demo Aktif:</strong> Pilih tombol akses cepat di bawah atau isi email demo.
          </div>
        ` : ''}

        <form onsubmit="handleLoginSubmit(event)" class="space-y-4">
          <div>
            <label class="block text-xs font-semibold mb-1.5">Email Pengguna</label>
            <input id="login-email" type="email" required placeholder="admin@lkp-rahma.com" class="input-ui" />
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1.5">Kata Sandi</label>
            <input id="login-password" type="password" required placeholder="••••••••" class="input-ui" />
          </div>
          <button type="submit" class="btn-primary w-full py-2.5">
            <i data-lucide="log-in" class="w-4 h-4"></i> Masuk ke Portal
          </button>
        </form>

        ${IS_DEMO_MODE ? `
          <div class="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
            <div class="text-[11px] font-semibold text-slate-400 uppercase text-center">Demo Cepat 1-Klik</div>
            <div class="grid grid-cols-3 gap-2">
              <button onclick="quickDemoLogin('admin@lkp-rahma.com')" class="btn-outline text-xs py-1.5 px-2">Admin</button>
              <button onclick="quickDemoLogin('instruktur@lkp-rahma.com')" class="btn-outline text-xs py-1.5 px-2">Instruktur</button>
              <button onclick="quickDemoLogin('siswa@lkp-rahma.com')" class="btn-outline text-xs py-1.5 px-2">Siswa</button>
            </div>
          </div>
        ` : ''}

        <div class="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-700 text-xs">
          <button onclick="navigate('catalog')" class="text-brand-700 dark:text-blue-400 font-semibold hover:underline">&larr; Katalog Kursus</button>
          <button onclick="navigate('verify')" class="text-emerald-600 font-semibold hover:underline">Verifikasi Sertifikat QR &rarr;</button>
        </div>
      </div>
    </div>
  `;
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  await executeLogin(email, password);
}

async function quickDemoLogin(email) {
  await executeLogin(email, 'demo2026');
}

async function executeLogin(email, password) {
  setLoading(true, 'Memverifikasi akun...');
  try {
    const res = await apiPost('login', { email, password });
    if (!res.success) return showToast(res.message || 'Gagal login.', 'error');
    state.token = res.token;
    state.user = res.user;
    localStorage.setItem(STORAGE_KEYS.TOKEN, res.token);
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(res.user));
    showToast(`Selamat datang, ${res.user.nama_lengkap}!`);
    await loadBootstrap(false);
    state.view = 'dashboard';
    state.shellMounted = '';
    render();
  } finally {
    setLoading(false);
  }
}

// =========================================================================
// VIEW 2: KATALOG KURSUS PUBLIK & FORM PENDAFTARAN
// =========================================================================
function renderCatalogView() {
  const s = state.data?.settings || {};
  return `
    <section class="bg-gradient-to-br from-brand-800 via-brand-700 to-emerald-700 text-white py-12 px-4">
      <div class="max-w-7xl mx-auto grid lg:grid-cols-3 gap-6 items-center">
        <div class="lg:col-span-2 space-y-3">
          <span class="inline-flex items-center gap-1.5 bg-white/15 backdrop-blur px-3 py-1 rounded-full text-xs font-semibold">
            <i data-lucide="shield-check" class="w-3.5 h-3.5 text-emerald-300"></i>
            ${escapeHtml(s.akreditasi || 'Terakreditasi BAN-PAUD & PNF')} • NPSN: ${escapeHtml(s.npsn || '-')}
          </span>
          <h1 class="font-display font-extrabold text-2xl sm:text-4xl leading-tight">${escapeHtml(s.nama_lkp || APP_BRAND)}</h1>
          <p class="text-sm sm:text-base text-blue-100 max-w-2xl">Program kursus dan pelatihan vokasi bersertifikat resmi terverifikasi QR, berbasis kurikulum kompetensi industri & praktik langsung.</p>
          <div class="flex flex-wrap gap-2.5 pt-2">
            <a href="#daftar-program" class="btn-emerald">Lihat Program Pelatihan</a>
            <button onclick="navigate('verify')" class="px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-sm font-semibold inline-flex items-center gap-2">
              <i data-lucide="qr-code" class="w-4 h-4"></i> Cek Keaslian Sertifikat
            </button>
          </div>
        </div>
        <div class="bg-white/10 backdrop-blur border border-white/20 rounded-xl p-5 space-y-2 text-xs">
          <div class="font-bold text-sm mb-2">Informasi Lembaga</div>
          <div class="flex items-start gap-2"><i data-lucide="map-pin" class="w-4 h-4 shrink-0 text-emerald-300"></i><span>${escapeHtml(s.alamat || '-')}</span></div>
          <div class="flex items-center gap-2"><i data-lucide="phone" class="w-4 h-4 shrink-0 text-emerald-300"></i><span>${escapeHtml(s.no_wa || '-')}</span></div>
          <div class="flex items-center gap-2"><i data-lucide="mail" class="w-4 h-4 shrink-0 text-emerald-300"></i><span>${escapeHtml(s.email || '-')}</span></div>
          <button onclick="openWhatsAppHelp()" class="mt-2 w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-semibold flex items-center justify-center gap-2">
            <i data-lucide="message-circle" class="w-4 h-4"></i> Konsultasi via WhatsApp
          </button>
        </div>
      </div>
    </section>

    <section id="daftar-program" class="max-w-7xl mx-auto px-4 py-10 space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 class="font-display font-bold text-xl">Katalog Program Pelatihan</h2>
          <p class="text-xs text-slate-500">Pilih kelas sesuai minat karier Anda dan daftar secara online.</p>
        </div>
        <div class="relative w-full sm:w-72">
          <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-2.5"></i>
          <input type="search" value="${escapeHtml(state.searchQuery)}" oninput="onSearchDebounced(this.value, 'catalog')" placeholder="Cari nama kursus..." class="input-ui pl-9" />
        </div>
      </div>
      <div id="catalog-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">${renderCatalogCards()}</div>
    </section>
  `;
}

function renderCatalogCards() {
  const q = state.searchQuery.trim().toLowerCase();
  const progs = (state.data?.programs || []).filter(p =>
    p.status !== 'Nonaktif' && (!q || `${p.nama_program} ${p.deskripsi} ${p.jadwal}`.toLowerCase().includes(q))
  );
  if (!progs.length) {
    return `<div class="sm:col-span-2 lg:col-span-3 card-ui p-10 text-center text-sm text-slate-500">Program pelatihan tidak ditemukan.</div>`;
  }
  return progs.map(p => {
    const terdaftar = Number(p.terdaftar || 0);
    const kuota = Number(p.kuota || 25);
    const pct = Math.min(100, Math.round((terdaftar / Math.max(1, kuota)) * 100));
    const penuh = terdaftar >= kuota;
    return `
      <div class="card-ui card-hover p-5 flex flex-col justify-between gap-4">
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <span class="badge badge-blue font-mono">${escapeHtml(p.id_kelas)}</span>
            <span class="badge badge-slate">${escapeHtml(p.total_jp)} JP</span>
          </div>
          <div>
            <h3 class="font-display font-bold text-base leading-snug">${escapeHtml(p.nama_program)}</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-3">${escapeHtml(p.deskripsi)}</p>
          </div>
          <div class="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-1">
            <div class="flex items-center gap-2"><i data-lucide="calendar" class="w-3.5 h-3.5 text-brand-600"></i><span>${escapeHtml(p.jadwal || '-')}</span></div>
            <div class="flex items-center gap-2"><i data-lucide="user-check" class="w-3.5 h-3.5 text-emerald-600"></i><span>${escapeHtml(p.nama_instruktur || getUserName(p.id_instruktur))}</span></div>
          </div>
          <div class="space-y-1">
            <div class="flex justify-between text-[11px] text-slate-500">
              <span>Kuota Peserta</span><span>${terdaftar} / ${kuota}</span>
            </div>
            <div class="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div class="h-full ${penuh ? 'bg-red-500' : 'bg-emerald-500'}" style="width:${pct}%"></div>
            </div>
          </div>
        </div>
        <div class="pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2">
          <div>
            <div class="text-[10px] uppercase text-slate-400 font-semibold">Biaya Pelatihan</div>
            <div class="font-display font-extrabold text-base text-brand-700 dark:text-blue-400">${formatRp(p.biaya)}</div>
          </div>
          <button onclick="openRegisterModal('${escapeHtml(p.id_kelas)}')" ${penuh ? 'disabled' : ''} class="btn-primary text-xs py-2">
            ${penuh ? 'Kuota Penuh' : 'Daftar Sekarang'}
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function openRegisterModal(idKelas) {
  const p = getProgramObj(idKelas);
  const s = state.data?.settings || {};
  openModal(`
    <div class="p-5 sm:p-6 space-y-4">
      <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
        <div>
          <h3 class="font-display font-bold text-base">Pendaftaran Peserta Baru</h3>
          <p class="text-xs text-slate-500">${escapeHtml(p.nama_program)} — ${formatRp(p.biaya)}</p>
        </div>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-600 text-xl">&times;</button>
      </div>
      <div class="p-3 rounded-lg bg-brand-50 dark:bg-brand-800/20 border border-brand-100 dark:border-brand-800 text-xs">
        <div class="font-semibold text-brand-800 dark:text-blue-300">Rekening Pembayaran Resmi:</div>
        <div class="font-mono mt-0.5">${escapeHtml(s.rekening || 'Hubungi Admin ' + APP_BRAND)}</div>
      </div>
      <form onsubmit="handlePublicRegisterSubmit(event, '${escapeHtml(idKelas)}')" class="space-y-3">
        <div class="grid sm:grid-cols-2 gap-3">
          <div><label class="block text-xs font-semibold mb-1">Nama Lengkap *</label><input name="nama_lengkap" required class="input-ui" value="${escapeHtml(state.user?.nama_lengkap || '')}" /></div>
          <div><label class="block text-xs font-semibold mb-1">No. WhatsApp *</label><input name="no_wa" required placeholder="0812xxxxxxxx" class="input-ui" value="${escapeHtml(state.user?.no_wa || '')}" /></div>
        </div>
        <div class="grid sm:grid-cols-2 gap-3">
          <div><label class="block text-xs font-semibold mb-1">Email Aktif *</label><input name="email" type="email" required class="input-ui" value="${escapeHtml(state.user?.username_email || '')}" /></div>
          <div><label class="block text-xs font-semibold mb-1">Kata Sandi Akun Siswa *</label><input name="password" type="password" minlength="6" required placeholder="Min. 6 karakter" class="input-ui" /></div>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Upload Bukti Transfer (Opsional)</label>
          <input id="reg-proof-file" type="file" accept="image/*" class="input-ui text-xs" />
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Catatan (Opsional)</label>
          <input name="catatan" placeholder="Misal: Transfer a.n. Budi" class="input-ui" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="closeModal()" class="btn-outline">Batal</button>
          <button type="submit" class="btn-emerald">Kirim Pendaftaran</button>
        </div>
      </form>
    </div>
  `);
}

async function handlePublicRegisterSubmit(e, idKelas) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = Object.fromEntries(fd.entries());
  payload.id_kelas = idKelas;
  payload.nominal = getProgramObj(idKelas).biaya || 0;

  const fileInput = document.getElementById('reg-proof-file');
  if (fileInput?.files?.[0]) {
    payload.bukti_base64 = await compressImageFile(fileInput.files[0]);
  }

  setLoading(true, 'Mengirim pendaftaran...');
  try {
    const res = await apiPost('registerPublic', payload);
    if (!res.success) return showToast(res.message || 'Pendaftaran gagal.', 'error');
    closeModal();
    showToast(res.message);
    loadPublic(true);
  } finally {
    setLoading(false);
  }
}

// =========================================================================
// VIEW 3: VERIFIKASI SERTIFIKAT QR PUBLIK
// =========================================================================
function renderVerifyView() {
  const res = state.verifyResult;
  return `
    <section class="max-w-2xl mx-auto px-4 py-12 space-y-6">
      <div class="text-center space-y-2">
        <div class="w-14 h-14 mx-auto rounded-2xl bg-brand-50 dark:bg-brand-800/30 text-brand-700 dark:text-blue-400 flex items-center justify-center">
          <i data-lucide="qr-code" class="w-7 h-7"></i>
        </div>
        <h1 class="font-display font-extrabold text-2xl">Verifikasi Keaslian Sertifikat</h1>
        <p class="text-xs text-slate-500">Masukkan Nomor Sertifikat atau Kode QR yang tertera pada dokumen kelulusan ${escapeHtml(APP_BRAND)}.</p>
      </div>

      <form onsubmit="handleVerifySubmit(event)" class="card-ui p-4 flex flex-col sm:flex-row gap-2.5">
        <input id="verify-input" type="text" value="${escapeHtml(state.verifyCode)}" required placeholder="Contoh: RAHMA-KLS0-2026-001" class="input-ui font-mono flex-1" />
        <button type="submit" class="btn-primary shrink-0"><i data-lucide="search" class="w-4 h-4"></i> Verifikasi</button>
      </form>

      ${res ? (res.success ? `
        <div class="card-ui p-6 border-2 border-emerald-500 space-y-4 fade-in">
          <div class="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-700 pb-3">
            <div class="flex items-center gap-2 text-emerald-600 font-bold text-sm">
              <i data-lucide="check-circle-2" class="w-5 h-5"></i> SERTIFIKAT SAH & TERDAFTAR
            </div>
            <span class="badge badge-green font-mono">${escapeHtml(res.data.no_sertifikat)}</span>
          </div>
          <div class="grid sm:grid-cols-2 gap-3 text-xs">
            <div><span class="text-slate-400 block">Nama Peserta</span><strong class="text-sm">${escapeHtml(res.data.nama_siswa)}</strong></div>
            <div><span class="text-slate-400 block">Program Pelatihan</span><strong class="text-sm">${escapeHtml(res.data.nama_program)} (${escapeHtml(res.data.total_jp)} JP)</strong></div>
            <div><span class="text-slate-400 block">Nilai & Predikat</span><strong>${escapeHtml(res.data.nilai_akhir)} — ${escapeHtml(res.data.predikat_lulus)}</strong></div>
            <div><span class="text-slate-400 block">Tanggal Terbit</span><strong>${escapeHtml(res.data.tanggal_terbit)}</strong></div>
            <div><span class="text-slate-400 block">Lembaga Penerbit</span><strong>${escapeHtml(res.data.nama_lkp)}</strong></div>
            <div><span class="text-slate-400 block">Status Akreditasi</span><strong>${escapeHtml(res.data.akreditasi)}</strong></div>
          </div>
          ${res.data.url_pdf_sertifikat && res.data.url_pdf_sertifikat !== '#' ? `
            <div class="pt-2">
              <a href="${escapeHtml(res.data.url_pdf_sertifikat)}" target="_blank" rel="noopener" class="btn-emerald text-xs">
                <i data-lucide="file-down" class="w-4 h-4"></i> Lihat / Unduh PDF Sertifikat
              </a>
            </div>
          ` : ''}
        </div>
      ` : `
        <div class="card-ui p-6 border-2 border-red-400 text-center space-y-2 fade-in">
          <i data-lucide="x-circle" class="w-8 h-8 text-red-500 mx-auto"></i>
          <div class="font-bold text-sm text-red-600">Dokumen Tidak Ditemukan</div>
          <p class="text-xs text-slate-500">${escapeHtml(res.message)}</p>
        </div>
      `) : ''}
    </section>
  `;
}

async function handleVerifySubmit(e) {
  e.preventDefault();
  const code = document.getElementById('verify-input').value.trim();
  await runVerifyCertificate(code);
}

async function runVerifyCertificate(code) {
  state.verifyCode = code;
  setLoading(true, 'Memeriksa arsip sertifikat...');
  try {
    state.verifyResult = await apiGet('verifyCertificate', { code });
    render();
  } finally {
    setLoading(false);
  }
}

// =========================================================================
// VIEW 4: DASHBOARD ANALITIK
// =========================================================================
function renderDashboardView() {
  const regs = state.data?.registrations || [];
  const progs = state.data?.programs || [];
  const certs = state.data?.certificates || [];
  const lunas = regs.filter(r => r.status_verifikasi === 'Lunas');
  const pending = regs.filter(r => r.status_verifikasi === 'Menunggu');
  const totalRevenue = lunas.reduce((acc, r) => acc + Number(r.nominal || 0), 0);
  const role = state.user?.role || 'Siswa';

  return `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 class="font-display font-extrabold text-xl">Halo, ${escapeHtml(state.user?.nama_lengkap)}</h1>
          <p class="text-xs text-slate-500">Ringkasan operasional ${escapeHtml(state.data?.settings?.nama_lkp || APP_BRAND)} (${escapeHtml(role)}).</p>
        </div>
        <div class="flex flex-wrap gap-2">
          ${role === 'Admin' ? `<button onclick="navigate('registrations')" class="btn-primary text-xs"><i data-lucide="check-square" class="w-4 h-4"></i> Verifikasi (${pending.length})</button>` : ''}
          <button onclick="navigate('lms')" class="btn-outline text-xs"><i data-lucide="book-open" class="w-4 h-4"></i> Buka LMS</button>
        </div>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="card-ui p-4">
          <div class="text-xs text-slate-500">Total Pendaftaran</div>
          <div class="font-display font-extrabold text-2xl mt-1">${regs.length}</div>
          <div class="text-[11px] text-amber-600 mt-1">${pending.length} menunggu verifikasi</div>
        </div>
        <div class="card-ui p-4">
          <div class="text-xs text-slate-500">${role === 'Admin' ? 'Pemasukan Terverifikasi' : 'Kelas Lunas'}</div>
          <div class="font-display font-extrabold text-xl sm:text-2xl mt-1 text-emerald-600">${role === 'Admin' ? formatRp(totalRevenue) : lunas.length}</div>
          <div class="text-[11px] text-slate-400 mt-1">${lunas.length} transaksi lunas</div>
        </div>
        <div class="card-ui p-4">
          <div class="text-xs text-slate-500">Program Aktif</div>
          <div class="font-display font-extrabold text-2xl mt-1 text-brand-700 dark:text-blue-400">${progs.filter(p => p.status !== 'Nonaktif').length}</div>
          <div class="text-[11px] text-slate-400 mt-1">Dari ${progs.length} total program</div>
        </div>
        <div class="card-ui p-4">
          <div class="text-xs text-slate-500">Sertifikat Terbit</div>
          <div class="font-display font-extrabold text-2xl mt-1">${certs.length}</div>
          <div class="text-[11px] text-emerald-600 mt-1">Terverifikasi QR</div>
        </div>
      </div>

      <div class="grid lg:grid-cols-3 gap-5">
        <div class="card-ui p-5 lg:col-span-2">
          <h2 class="font-display font-bold text-sm mb-3">Distribusi Peserta per Program</h2>
          <div class="h-64"><canvas id="chart-programs"></canvas></div>
        </div>
        <div class="card-ui p-5">
          <h2 class="font-display font-bold text-sm mb-3">Status Pendaftaran</h2>
          <div class="h-64"><canvas id="chart-status"></canvas></div>
        </div>
      </div>

      <div class="card-ui overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h2 class="font-display font-bold text-sm">Aktivitas Pendaftaran Terbaru</h2>
          <button onclick="navigate('registrations')" class="text-xs font-semibold text-brand-700 dark:text-blue-400 hover:underline">Lihat Semua &rarr;</button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 dark:bg-slate-800/70 text-slate-500">
              <tr><th class="px-4 py-2.5">No. Daftar</th><th class="px-4 py-2.5">Peserta</th><th class="px-4 py-2.5">Program</th><th class="px-4 py-2.5">Nominal</th><th class="px-4 py-2.5">Status</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              ${regs.slice(0, 5).map(r => `
                <tr>
                  <td class="px-4 py-2.5 font-mono font-semibold">${escapeHtml(r.id_daftar)}</td>
                  <td class="px-4 py-2.5 font-medium">${escapeHtml(getUserName(r.id_siswa))}</td>
                  <td class="px-4 py-2.5">${escapeHtml(getProgramObj(r.id_kelas).nama_program || r.id_kelas)}</td>
                  <td class="px-4 py-2.5">${formatRp(r.nominal)}</td>
                  <td class="px-4 py-2.5">${statusBadge(r.status_verifikasi)}</td>
                </tr>
              `).join('') || `<tr><td colspan="5" class="p-6 text-center text-slate-400">Belum ada data pendaftaran.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function initDashboardCharts() {
  if (typeof Chart === 'undefined') return;
  const textColor = state.darkMode ? '#cbd5e1' : '#475569';
  const gridColor = state.darkMode ? '#334155' : '#e2e8f0';
  const progs = state.data?.programs || [];
  const regs = state.data?.registrations || [];

  const ctx1 = document.getElementById('chart-programs');
  if (ctx1) {
    const labels = progs.map(p => p.nama_program.length > 20 ? p.nama_program.slice(0, 20) + '…' : p.nama_program);
    const counts = progs.map(p => regs.filter(r => r.id_kelas === p.id_kelas && r.status_verifikasi !== 'Ditolak').length);
    state.charts.push(new Chart(ctx1, {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Peserta', data: counts, backgroundColor: '#1E40AF', borderRadius: 6 }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { stepSize: 1, color: textColor }, grid: { color: gridColor } }
        }
      }
    }));
  }

  const ctx2 = document.getElementById('chart-status');
  if (ctx2) {
    const cLunas = regs.filter(r => r.status_verifikasi === 'Lunas').length;
    const cWait = regs.filter(r => r.status_verifikasi === 'Menunggu').length;
    const cRej = regs.filter(r => r.status_verifikasi === 'Ditolak').length;
    state.charts.push(new Chart(ctx2, {
      type: 'doughnut',
      data: {
        labels: ['Lunas', 'Menunggu', 'Ditolak'],
        datasets: [{ data: [cLunas, cWait, cRej], backgroundColor: ['#059669', '#D97706', '#DC2626'], borderWidth: 0 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '65%',
        plugins: { legend: { position: 'bottom', labels: { color: textColor, font: { size: 11 } } } }
      }
    }));
  }
}

// =========================================================================
// VIEW 5: PENDAFTARAN & VERIFIKASI PEMBAYARAN
// =========================================================================
function getFilteredRegistrations() {
  const q = state.searchQuery.trim().toLowerCase();
  return (state.data?.registrations || []).filter(r => {
    if (state.filterStatus !== 'Semua' && r.status_verifikasi !== state.filterStatus) return false;
    if (!q) return true;
    const hay = `${r.id_daftar} ${getUserName(r.id_siswa)} ${getProgramObj(r.id_kelas).nama_program || ''} ${r.status_verifikasi}`.toLowerCase();
    return hay.includes(q);
  });
}

function renderRegistrationsView() {
  const isAdmin = state.user?.role === 'Admin';
  const rows = getFilteredRegistrations();
  const statuses = ['Semua', 'Menunggu', 'Lunas', 'Ditolak'];

  return `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 class="font-display font-extrabold text-xl">Pendaftaran & Pembayaran</h1>
          <p class="text-xs text-slate-500">Kelola verifikasi transfer peserta dan rekap biaya pelatihan.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          ${isAdmin ? `
            <button onclick="exportRegistrationsExcel()" class="btn-outline text-xs"><i data-lucide="file-spreadsheet" class="w-4 h-4 text-emerald-600"></i> Excel</button>
            <button onclick="printRegistrationsReport()" class="btn-outline text-xs"><i data-lucide="printer" class="w-4 h-4"></i> Cetak A4</button>
          ` : `<button onclick="navigate('catalog')" class="btn-primary text-xs"><i data-lucide="plus" class="w-4 h-4"></i> Daftar Kelas Baru</button>`}
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        ${statuses.map(st => `
          <button onclick="state.filterStatus='${st}';renderActiveOnly()" class="px-3 py-1.5 rounded-lg text-xs font-semibold border ${state.filterStatus === st ? 'bg-brand-700 text-white border-brand-700' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'}">${st}</button>
        `).join('')}
      </div>

      <div class="card-ui overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 dark:bg-slate-800/70 text-slate-500">
              <tr>
                <th class="px-4 py-3">No. Daftar & Tgl</th>
                <th class="px-4 py-3">Peserta</th>
                <th class="px-4 py-3">Program</th>
                <th class="px-4 py-3">Nominal</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              ${rows.map(r => `
                <tr>
                  <td class="px-4 py-3"><div class="font-mono font-bold">${escapeHtml(r.id_daftar)}</div><div class="text-[11px] text-slate-400">${formatDateId(r.tanggal_daftar)}</div></td>
                  <td class="px-4 py-3"><div class="font-semibold">${escapeHtml(getUserName(r.id_siswa))}</div><div class="text-[11px] text-slate-400">${escapeHtml(getUserObj(r.id_siswa).no_wa || '-')}</div></td>
                  <td class="px-4 py-3">${escapeHtml(getProgramObj(r.id_kelas).nama_program || r.id_kelas)}</td>
                  <td class="px-4 py-3 font-semibold">${formatRp(r.nominal)}</td>
                  <td class="px-4 py-3"><div>${statusBadge(r.status_verifikasi)}</div><div class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(r.catatan_admin || '')}</div></td>
                  <td class="px-4 py-3">
                    <div class="flex items-center justify-end gap-1.5">
                      ${r.bukti_bayar_url ? `<button onclick="openProofByReg('${escapeHtml(r.id_daftar)}')" class="btn-outline text-[11px] py-1 px-2">Bukti</button>` : ''}
                      ${isAdmin ? `
                        <button onclick="openVerifyRegModal('${escapeHtml(r.id_daftar)}')" class="btn-primary text-[11px] py-1 px-2.5">Verifikasi</button>
                        <button onclick="openWhatsAppByReg('${escapeHtml(r.id_daftar)}')" class="btn-outline text-[11px] py-1 px-2" title="Kirim WhatsApp"><i data-lucide="message-circle" class="w-3.5 h-3.5 text-emerald-600"></i></button>
                      ` : ''}
                    </div>
                  </td>
                </tr>
              `).join('') || `<tr><td colspan="6" class="p-8 text-center text-slate-400">Tidak ada data pendaftaran sesuai filter.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function openVerifyRegModal(idDaftar) {
  const r = (state.data?.registrations || []).find(x => x.id_daftar === idDaftar);
  if (!r) return;
  openModal(`
    <div class="p-5 space-y-4">
      <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
        <h3 class="font-display font-bold text-base">Verifikasi Pembayaran — ${escapeHtml(r.id_daftar)}</h3>
        <button onclick="closeModal()" class="text-slate-400 text-xl">&times;</button>
      </div>
      <div class="text-xs space-y-1 bg-slate-50 dark:bg-slate-900 p-3 rounded-lg">
        <div><strong>Peserta:</strong> ${escapeHtml(getUserName(r.id_siswa))}</div>
        <div><strong>Program:</strong> ${escapeHtml(getProgramObj(r.id_kelas).nama_program)} (${formatRp(r.nominal)})</div>
      </div>
      <form onsubmit="handleVerifyRegSubmit(event, '${escapeHtml(r.id_daftar)}')" class="space-y-3">
        <div>
          <label class="block text-xs font-semibold mb-1">Status Verifikasi</label>
          <select name="status_verifikasi" class="input-ui">
            ${['Menunggu', 'Lunas', 'Ditolak'].map(s => `<option value="${s}" ${r.status_verifikasi === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Catatan Admin</label>
          <input name="catatan_admin" value="${escapeHtml(r.catatan_admin || '')}" placeholder="Keterangan mutasi / verifikasi" class="input-ui" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="closeModal()" class="btn-outline">Batal</button>
          <button type="submit" class="btn-emerald">Simpan Status</button>
        </div>
      </form>
    </div>
  `, 'max-w-md');
}

async function handleVerifyRegSubmit(e, idDaftar) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const status_verifikasi = fd.get('status_verifikasi');
  const catatan_admin = fd.get('catatan_admin');
  const target = (state.data?.registrations || []).find(x => x.id_daftar === idDaftar);
  const prev = target ? { status_verifikasi: target.status_verifikasi, catatan_admin: target.catatan_admin } : null;

  // Optimistic UI
  if (target) { target.status_verifikasi = status_verifikasi; target.catatan_admin = catatan_admin; }
  closeModal();
  renderActiveOnly();

  setSyncing(true, 'Menyimpan verifikasi...');
  try {
    const res = await apiPost('verifyRegistration', { id_daftar: idDaftar, status_verifikasi, catatan_admin });
    if (!res.success) {
      if (target && prev) Object.assign(target, prev);
      renderActiveOnly();
      return showToast(res.message || 'Gagal menyimpan.', 'error');
    }
    saveLocalCache(STORAGE_KEYS.BOOT_CACHE, state.data);
    showToast(res.message);
  } finally {
    setSyncing(false);
  }
}

function exportRegistrationsExcel() {
  const rows = getFilteredRegistrations().map(r => ({
    'No. Daftar': r.id_daftar, Tanggal: formatDateId(r.tanggal_daftar),
    Peserta: getUserName(r.id_siswa), Program: getProgramObj(r.id_kelas).nama_program || r.id_kelas,
    Nominal: r.nominal, Status: r.status_verifikasi, Catatan: r.catatan_admin
  }));
  exportToExcel(rows, 'Rekap_Pendaftaran_LKP_Rahma.xlsx');
}

function printRegistrationsReport() {
  const rows = getFilteredRegistrations().map(r => ({
    id_daftar: r.id_daftar, tanggal: formatDateId(r.tanggal_daftar),
    peserta: getUserName(r.id_siswa), program: getProgramObj(r.id_kelas).nama_program || r.id_kelas,
    nominal: formatRp(r.nominal), status: r.status_verifikasi
  }));
  printOfficialReport('Laporan Rekapitulasi Pendaftaran & Pembayaran', [
    { key: 'id_daftar', label: 'No. Daftar' }, { key: 'tanggal', label: 'Tanggal' },
    { key: 'peserta', label: 'Nama Peserta' }, { key: 'program', label: 'Program' },
    { key: 'nominal', label: 'Nominal' }, { key: 'status', label: 'Status' }
  ], rows);
}

// =========================================================================
// VIEW 6: PRESENSI DIGITAL (BATCH & QR SESI)
// =========================================================================
function getAttendanceStudents(classId) {
  const paidIds = new Set((state.data?.registrations || [])
    .filter(r => r.id_kelas === classId && r.status_verifikasi === 'Lunas')
    .map(r => r.id_siswa));
  return [...paidIds].map(id => ({ id_siswa: id, nama: getUserName(id) }));
}

function getAttendanceEntry(classId, sessionNo, studentId) {
  const key = `${classId}_${sessionNo}_${studentId}`;
  if (state.attDraft[key]) return state.attDraft[key];
  const saved = (state.data?.attendance || []).find(a =>
    a.id_kelas === classId && Number(a.pertemuan_ke) === Number(sessionNo) && a.id_siswa === studentId
  );
  return { status_hadir: saved?.status_hadir || 'Hadir', catatan_instruktur: saved?.catatan_instruktur || '' };
}

function setAttendanceDraft(studentId, field, value) {
  const key = `${state.attClassId}_${state.attSessionNo}_${studentId}`;
  const cur = getAttendanceEntry(state.attClassId, state.attSessionNo, studentId);
  state.attDraft[key] = { ...cur, [field]: value };
  state.attUnsaved = true;
  if (field === 'status_hadir') renderActiveOnly();
}

function markAllPresent() {
  getAttendanceStudents(state.attClassId).forEach(s => {
    const key = `${state.attClassId}_${state.attSessionNo}_${s.id_siswa}`;
    const cur = getAttendanceEntry(state.attClassId, state.attSessionNo, s.id_siswa);
    state.attDraft[key] = { ...cur, status_hadir: 'Hadir' };
  });
  state.attUnsaved = true;
  renderActiveOnly();
}

function renderAttendanceView() {
  const role = state.user?.role || 'Siswa';
  if (role === 'Siswa') return renderStudentAttendanceView();

  const progs = state.data?.programs || [];
  const students = getAttendanceStudents(state.attClassId);
  const statuses = ['Hadir', 'Izin', 'Sakit', 'Alpa'];

  return `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 class="font-display font-extrabold text-xl">Presensi Digital Kelas</h1>
          <p class="text-xs text-slate-500">Catat kehadiran peserta secara batch per pertemuan.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button onclick="openAttendanceQrModal()" class="btn-outline text-xs"><i data-lucide="qr-code" class="w-4 h-4"></i> QR Sesi</button>
          <button onclick="printAttendanceReport()" class="btn-outline text-xs"><i data-lucide="printer" class="w-4 h-4"></i> Cetak A4</button>
          <button onclick="handleSaveAttendanceBatch()" class="btn-emerald text-xs"><i data-lucide="save" class="w-4 h-4"></i> Simpan Presensi</button>
        </div>
      </div>

      <div class="card-ui p-4 grid sm:grid-cols-4 gap-3 items-end">
        <div class="sm:col-span-2">
          <label class="block text-xs font-semibold mb-1">Program Kelas</label>
          <select onchange="state.attClassId=this.value;renderActiveOnly()" class="input-ui">
            ${progs.map(p => `<option value="${escapeHtml(p.id_kelas)}" ${p.id_kelas === state.attClassId ? 'selected' : ''}>${escapeHtml(p.nama_program)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Pertemuan Ke-</label>
          <select onchange="state.attSessionNo=Number(this.value);renderActiveOnly()" class="input-ui">
            ${Array.from({ length: 24 }, (_, i) => i + 1).map(n => `<option value="${n}" ${n === state.attSessionNo ? 'selected' : ''}>Pertemuan ${n}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Tanggal</label>
          <input type="date" value="${escapeHtml(state.attDate)}" onchange="state.attDate=this.value" class="input-ui" />
        </div>
      </div>

      <div class="card-ui overflow-hidden">
        <div class="px-4 py-3 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <span class="text-xs font-semibold">${students.length} Peserta Aktif (Lunas)</span>
          <button onclick="markAllPresent()" class="text-xs font-semibold text-emerald-600 hover:underline">Tandai Semua Hadir</button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 dark:bg-slate-800/70 text-slate-500">
              <tr><th class="px-4 py-2.5">Nama Peserta</th><th class="px-4 py-2.5">Status Kehadiran</th><th class="px-4 py-2.5">Catatan Instruktur</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              ${students.map(s => {
                const entry = getAttendanceEntry(state.attClassId, state.attSessionNo, s.id_siswa);
                return `
                  <tr>
                    <td class="px-4 py-3 font-semibold">${escapeHtml(s.nama)}</td>
                    <td class="px-4 py-3">
                      <div class="flex flex-wrap gap-1">
                        ${statuses.map(st => `
                          <button type="button" onclick="setAttendanceDraft('${escapeHtml(s.id_siswa)}','status_hadir','${st}')" class="att-btn ${entry.status_hadir === st ? 'active-' + st : ''}">${st}</button>
                        `).join('')}
                      </div>
                    </td>
                    <td class="px-4 py-3">
                      <input type="text" value="${escapeHtml(entry.catatan_instruktur)}" oninput="setAttendanceDraft('${escapeHtml(s.id_siswa)}','catatan_instruktur',this.value)" placeholder="Catatan singkat..." class="input-ui py-1 text-xs" />
                    </td>
                  </tr>
                `;
              }).join('') || `<tr><td colspan="3" class="p-8 text-center text-slate-400">Belum ada peserta berstatus Lunas di kelas ini.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function renderStudentAttendanceView() {
  const myAtt = state.data?.attendance || [];
  const hadirCount = myAtt.filter(a => a.status_hadir === 'Hadir').length;
  const pct = myAtt.length ? Math.round((hadirCount / myAtt.length) * 100) : 100;
  return `
    <div class="space-y-5">
      <div class="flex items-center justify-between">
        <div>
          <h1 class="font-display font-extrabold text-xl">Rekap Kehadiran Saya</h1>
          <p class="text-xs text-slate-500">Tingkat kehadiran tercatat: <strong class="text-emerald-600">${pct}%</strong> (${hadirCount}/${myAtt.length} sesi)</p>
        </div>
      </div>
      <div class="card-ui overflow-hidden">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 dark:bg-slate-800/70 text-slate-500">
            <tr><th class="px-4 py-3">Tanggal</th><th class="px-4 py-3">Program</th><th class="px-4 py-3">Pertemuan</th><th class="px-4 py-3">Status</th><th class="px-4 py-3">Catatan</th></tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
            ${myAtt.map(a => `
              <tr>
                <td class="px-4 py-3">${formatDateId(a.tanggal_waktu)}</td>
                <td class="px-4 py-3 font-medium">${escapeHtml(getProgramObj(a.id_kelas).nama_program || a.id_kelas)}</td>
                <td class="px-4 py-3">Pertemuan ${escapeHtml(a.pertemuan_ke)}</td>
                <td class="px-4 py-3">${statusBadge(a.status_hadir)}</td>
                <td class="px-4 py-3 text-slate-500">${escapeHtml(a.catatan_instruktur || '-')}</td>
              </tr>
            `).join('') || `<tr><td colspan="5" class="p-8 text-center text-slate-400">Belum ada riwayat presensi.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function handleSaveAttendanceBatch() {
  const students = getAttendanceStudents(state.attClassId);
  if (!students.length) return showToast('Tidak ada peserta aktif di kelas ini.', 'warning');
  const entries = students.map(s => ({ id_siswa: s.id_siswa, ...getAttendanceEntry(state.attClassId, state.attSessionNo, s.id_siswa) }));

  setSyncing(true, 'Menyimpan presensi...');
  try {
    const res = await apiPost('saveAttendanceBatch', {
      id_kelas: state.attClassId, pertemuan_ke: state.attSessionNo, tanggal: state.attDate, entries
    });
    if (!res.success) return showToast(res.message || 'Gagal menyimpan presensi.', 'error');
    state.data.attendance = (state.data.attendance || []).filter(a => !(a.id_kelas === state.attClassId && Number(a.pertemuan_ke) === Number(state.attSessionNo)));
    entries.forEach(en => state.data.attendance.push({
      id_absen: `ABS-${state.attClassId}-P${state.attSessionNo}-${en.id_siswa}`,
      tanggal_waktu: state.attDate, id_kelas: state.attClassId, pertemuan_ke: state.attSessionNo, ...en
    }));
    state.attUnsaved = false;
    saveLocalCache(STORAGE_KEYS.BOOT_CACHE, state.data);
    showToast(res.message);
  } finally {
    setSyncing(false);
  }
}

function openAttendanceQrModal() {
  const token = `ABS-${state.attClassId}-P${state.attSessionNo}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(token)}`;
  openModal(`
    <div class="p-6 text-center space-y-4">
      <div class="flex items-center justify-between"><h3 class="font-display font-bold text-sm">QR Presensi Pertemuan ${state.attSessionNo}</h3><button onclick="closeModal()" class="text-slate-400 text-xl">&times;</button></div>
      <p class="text-xs text-slate-500">${escapeHtml(getProgramObj(state.attClassId).nama_program)}</p>
      <img src="${qrUrl}" alt="QR Presensi" class="mx-auto rounded-xl border border-slate-200 p-2 bg-white" />
      <div class="font-mono text-xs font-bold text-brand-700 dark:text-blue-400">${token}</div>
      <button onclick="closeModal()" class="btn-outline w-full">Tutup</button>
    </div>
  `, 'max-w-sm');
}

function printAttendanceReport() {
  const students = getAttendanceStudents(state.attClassId);
  const rows = students.map((s, i) => {
    const e = getAttendanceEntry(state.attClassId, state.attSessionNo, s.id_siswa);
    return { no: i + 1, nama: s.nama, status: e.status_hadir, catatan: e.catatan_instruktur || '-' };
  });
  printOfficialReport(`Daftar Hadir — ${getProgramObj(state.attClassId).nama_program} (Pertemuan ${state.attSessionNo})`, [
    { key: 'no', label: 'No' }, { key: 'nama', label: 'Nama Peserta' },
    { key: 'status', label: 'Kehadiran' }, { key: 'catatan', label: 'Catatan' }
  ], rows);
}

// =========================================================================
// VIEW 7: LMS, MATERI, TUGAS & PENILAIAN
// =========================================================================
function renderLmsView() {
  const role = state.user?.role || 'Siswa';
  const canManage = role === 'Admin' || role === 'Instruktur';
  const progs = state.data?.programs || [];
  const materials = (state.data?.materials || [])
    .filter(m => !state.lmsClassId || m.id_kelas === state.lmsClassId)
    .sort((a, b) => Number(a.urutan_bab) - Number(b.urutan_bab));
  const tasks = (state.data?.tasks || []).filter(t => !state.lmsClassId || t.id_kelas === state.lmsClassId);

  return `
    <div class="space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 class="font-display font-extrabold text-xl">LMS, Modul & Penilaian</h1>
          <p class="text-xs text-slate-500">Akses materi pembelajaran, pengumpulan tugas, dan input nilai kompetensi.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <select onchange="state.lmsClassId=this.value;renderActiveOnly()" class="input-ui w-auto text-xs">
            ${progs.map(p => `<option value="${escapeHtml(p.id_kelas)}" ${p.id_kelas === state.lmsClassId ? 'selected' : ''}>${escapeHtml(p.nama_program)}</option>`).join('')}
          </select>
          ${canManage ? `<button onclick="openMaterialModal()" class="btn-primary text-xs"><i data-lucide="plus" class="w-4 h-4"></i> Tambah Materi</button>` : ''}
          ${role === 'Siswa' ? `<button onclick="openSubmitTaskModal()" class="btn-emerald text-xs"><i data-lucide="upload" class="w-4 h-4"></i> Kumpulkan Tugas</button>` : ''}
        </div>
      </div>

      <!-- Daftar Materi -->
      <div class="space-y-3">
        <h2 class="font-display font-bold text-sm">Modul & Materi Pembelajaran (${materials.length})</h2>
        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          ${materials.map(m => `
            <div class="card-ui p-4 flex flex-col justify-between gap-3">
              <div class="space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="badge badge-blue">Bab ${escapeHtml(m.urutan_bab)}</span>
                  <span class="badge badge-slate">${escapeHtml(m.tipe_materi)}</span>
                </div>
                <h3 class="font-bold text-sm">${escapeHtml(m.judul_materi)}</h3>
                <p class="text-xs text-slate-500">${escapeHtml(m.deskripsi || '-')}</p>
              </div>
              <div class="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700">
                <a href="${escapeHtml(m.url_materi)}" target="_blank" rel="noopener" class="text-xs font-semibold text-brand-700 dark:text-blue-400 inline-flex items-center gap-1 hover:underline">
                  <i data-lucide="external-link" class="w-3.5 h-3.5"></i> Buka Materi
                </a>
                ${canManage ? `<button onclick="handleDeleteMaterial('${escapeHtml(m.id_materi)}')" class="text-xs text-red-600 hover:underline">Hapus</button>` : ''}
              </div>
            </div>
          `).join('') || `<div class="sm:col-span-2 lg:col-span-3 card-ui p-8 text-center text-xs text-slate-400">Belum ada materi untuk kelas ini.</div>`}
        </div>
      </div>

      <!-- Tugas & Penilaian -->
      <div class="card-ui overflow-hidden">
        <div class="px-5 py-3.5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h2 class="font-display font-bold text-sm">Tugas & Penilaian Kompetensi (${tasks.length})</h2>
          ${canManage && tasks.length ? `<button onclick="handleSaveGradesBatch()" class="btn-emerald text-xs py-1.5"><i data-lucide="save" class="w-3.5 h-3.5"></i> Simpan Semua Nilai</button>` : ''}
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 dark:bg-slate-800/70 text-slate-500">
              <tr><th class="px-4 py-2.5">Peserta</th><th class="px-4 py-2.5">Judul Tugas & Berkas</th><th class="px-4 py-2.5">Nilai (0-100)</th><th class="px-4 py-2.5">Predikat</th><th class="px-4 py-2.5">Feedback Instruktur</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              ${tasks.map(t => `
                <tr>
                  <td class="px-4 py-3 font-semibold">${escapeHtml(getUserName(t.id_siswa))}</td>
                  <td class="px-4 py-3">
                    <div class="font-medium">${escapeHtml(t.judul_tugas)}</div>
                    <a href="${escapeHtml(t.url_jawaban)}" target="_blank" rel="noopener" class="text-[11px] text-brand-700 dark:text-blue-400 hover:underline">Lihat Jawaban &rarr;</a>
                  </td>
                  <td class="px-4 py-3">
                    ${canManage
                      ? `<input type="number" min="0" max="100" data-grade-score="${escapeHtml(t.id_tugas)}" value="${escapeHtml(t.nilai_angka)}" class="input-ui w-20 py-1 text-xs font-mono" />`
                      : `<span class="font-mono font-bold text-sm">${escapeHtml(t.nilai_angka || '-')}</span>`}
                  </td>
                  <td class="px-4 py-3">${statusBadge(t.predikat)}</td>
                  <td class="px-4 py-3">
                    ${canManage
                      ? `<input type="text" data-grade-feed="${escapeHtml(t.id_tugas)}" value="${escapeHtml(t.feedback_instruktur || '')}" placeholder="Catatan evaluasi..." class="input-ui py-1 text-xs" />`
                      : `<span class="text-slate-500">${escapeHtml(t.feedback_instruktur || '-')}</span>`}
                  </td>
                </tr>
              `).join('') || `<tr><td colspan="5" class="p-8 text-center text-slate-400">Belum ada tugas dikumpulkan di kelas ini.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

function openMaterialModal() {
  openModal(`
    <div class="p-5 space-y-4">
      <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
        <h3 class="font-display font-bold text-base">Tambah Materi Pembelajaran</h3>
        <button onclick="closeModal()" class="text-slate-400 text-xl">&times;</button>
      </div>
      <form onsubmit="handleSaveMaterial(event)" class="space-y-3">
        <div class="grid sm:grid-cols-2 gap-3">
          <div><label class="block text-xs font-semibold mb-1">Urutan Bab</label><input name="urutan_bab" type="number" min="1" value="1" required class="input-ui" /></div>
          <div>
            <label class="block text-xs font-semibold mb-1">Tipe Materi</label>
            <select name="tipe_materi" class="input-ui"><option>PDF</option><option>Video YouTube</option><option>Link</option></select>
          </div>
        </div>
        <div><label class="block text-xs font-semibold mb-1">Judul Materi *</label><input name="judul_materi" required class="input-ui" /></div>
        <div><label class="block text-xs font-semibold mb-1">Deskripsi Singkat</label><textarea name="deskripsi" rows="2" class="input-ui"></textarea></div>
        <div><label class="block text-xs font-semibold mb-1">URL Materi (YouTube / Google Drive / Web)</label><input name="url_materi" type="url" placeholder="https://..." class="input-ui" /></div>
        <div><label class="block text-xs font-semibold mb-1">Atau Upload File PDF/Gambar</label><input id="mat-file" type="file" class="input-ui text-xs" /></div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="closeModal()" class="btn-outline">Batal</button>
          <button type="submit" class="btn-primary">Simpan Materi</button>
        </div>
      </form>
    </div>
  `, 'max-w-lg');
}

async function handleSaveMaterial(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  payload.id_kelas = state.lmsClassId;
  const f = document.getElementById('mat-file')?.files?.[0];
  if (f) {
    payload.file_name = f.name;
    payload.file_base64 = await compressImageFile(f);
  }
  setLoading(true, 'Menyimpan materi...');
  try {
    const res = await apiPost('saveMaterial', payload);
    if (!res.success) return showToast(res.message || 'Gagal menambah materi.', 'error');
    closeModal();
    showToast(res.message);
    await loadBootstrap(true);
    renderActiveOnly();
  } finally {
    setLoading(false);
  }
}

async function handleDeleteMaterial(idMateri) {
  if (!confirm('Hapus materi ini?')) return;
  state.data.materials = state.data.materials.filter(m => m.id_materi !== idMateri);
  renderActiveOnly();
  setSyncing(true, 'Menghapus materi...');
  try {
    const res = await apiPost('deleteMaterial', { id_materi: idMateri });
    if (!res.success) { showToast(res.message, 'error'); return loadBootstrap(true); }
    saveLocalCache(STORAGE_KEYS.BOOT_CACHE, state.data);
    showToast(res.message);
  } finally {
    setSyncing(false);
  }
}

function openSubmitTaskModal() {
  openModal(`
    <div class="p-5 space-y-4">
      <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
        <h3 class="font-display font-bold text-base">Kumpulkan Tugas Proyek</h3>
        <button onclick="closeModal()" class="text-slate-400 text-xl">&times;</button>
      </div>
      <form onsubmit="handleSubmitTask(event)" class="space-y-3">
        <div><label class="block text-xs font-semibold mb-1">Judul Tugas *</label><input name="judul_tugas" required placeholder="Contoh: Proyek 1 - Desain Logo" class="input-ui" /></div>
        <div><label class="block text-xs font-semibold mb-1">Link Jawaban (Drive / Figma / GitHub)</label><input name="url_jawaban" type="url" placeholder="https://..." class="input-ui" /></div>
        <div><label class="block text-xs font-semibold mb-1">Atau Upload File Tugas</label><input id="task-file" type="file" class="input-ui text-xs" /></div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="closeModal()" class="btn-outline">Batal</button>
          <button type="submit" class="btn-emerald">Kirim Tugas</button>
        </div>
      </form>
    </div>
  `, 'max-w-lg');
}

async function handleSubmitTask(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  payload.id_kelas = state.lmsClassId;
  const f = document.getElementById('task-file')?.files?.[0];
  if (f) {
    payload.file_name = f.name;
    payload.file_base64 = await compressImageFile(f);
  }
  setLoading(true, 'Mengunggah tugas...');
  try {
    const res = await apiPost('submitTask', payload);
    if (!res.success) return showToast(res.message || 'Gagal mengumpulkan tugas.', 'error');
    closeModal();
    showToast(res.message);
    await loadBootstrap(true);
    renderActiveOnly();
  } finally {
    setLoading(false);
  }
}

async function handleSaveGradesBatch() {
  const scoreInputs = document.querySelectorAll('[data-grade-score]');
  const items = [];
  scoreInputs.forEach(inp => {
    const id_tugas = inp.dataset.gradeScore;
    if (inp.value === '') return;
    const feed = document.querySelector(`[data-grade-feed="${id_tugas}"]`)?.value || '';
    items.push({ id_tugas, nilai_angka: Number(inp.value), feedback_instruktur: feed });
  });
  if (!items.length) return showToast('Isi minimal satu nilai angka.', 'warning');

  setSyncing(true, 'Menyimpan penilaian...');
  try {
    const res = await apiPost('saveGradesBatch', { items });
    if (!res.success) return showToast(res.message || 'Gagal menyimpan nilai.', 'error');
    items.forEach(it => {
      const t = (state.data?.tasks || []).find(x => x.id_tugas === it.id_tugas);
      if (t) {
        t.nilai_angka = it.nilai_angka;
        t.predikat = it.nilai_angka >= 90 ? 'Sangat Baik (A)' : it.nilai_angka >= 80 ? 'Baik (B)' : it.nilai_angka >= 70 ? 'Cukup (C)' : 'Belum Lulus';
        t.feedback_instruktur = it.feedback_instruktur;
      }
    });
    saveLocalCache(STORAGE_KEYS.BOOT_CACHE, state.data);
    renderActiveOnly();
    showToast(res.message);
  } finally {
    setSyncing(false);
  }
}

// =========================================================================
// VIEW 8: SERTIFIKAT & ARSIP KELULUSAN
// =========================================================================
function renderCertificatesView() {
  const isAdmin = state.user?.role === 'Admin';
  const certs = state.data?.certificates || [];
  const tasks = state.data?.tasks || [];
  const lunasRegs = (state.data?.registrations || []).filter(r => r.status_verifikasi === 'Lunas');

  const candidates = lunasRegs
    .filter(r => !certs.some(c => c.id_siswa === r.id_siswa && c.id_kelas === r.id_kelas))
    .map(r => {
      const sTasks = tasks.filter(t => t.id_siswa === r.id_siswa && t.id_kelas === r.id_kelas && t.nilai_angka !== '');
      const avg = sTasks.length ? Math.round(sTasks.reduce((a, b) => a + Number(b.nilai_angka), 0) / sTasks.length) : 85;
      const pred = avg >= 90 ? 'Sangat Baik (A)' : avg >= 80 ? 'Baik (B)' : 'Cukup (C)';
      return { id_siswa: r.id_siswa, id_kelas: r.id_kelas, nilai_akhir: avg, predikat_lulus: pred };
    });

  return `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 class="font-display font-extrabold text-xl">Sertifikat Kompetensi & Arsip</h1>
          <p class="text-xs text-slate-500">Penerbitan sertifikat PDF resmi ber-QR ${escapeHtml(APP_BRAND)}.</p>
        </div>
        ${isAdmin ? `
          <div class="flex gap-2">
            <button onclick="state.certTab='eligible';renderActiveOnly()" class="px-3 py-1.5 rounded-lg text-xs font-semibold border ${state.certTab === 'eligible' ? 'bg-brand-700 text-white border-brand-700' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'}">Kandidat Lulus (${candidates.length})</button>
            <button onclick="state.certTab='issued';renderActiveOnly()" class="px-3 py-1.5 rounded-lg text-xs font-semibold border ${state.certTab === 'issued' ? 'bg-brand-700 text-white border-brand-700' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'}">Arsip Terbit (${certs.length})</button>
          </div>
        ` : ''}
      </div>

      ${isAdmin && state.certTab === 'eligible' ? `
        <div class="card-ui overflow-hidden">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50 dark:bg-slate-800/70 text-slate-500">
              <tr><th class="px-4 py-3">Peserta</th><th class="px-4 py-3">Program</th><th class="px-4 py-3">Nilai Akhir</th><th class="px-4 py-3">Predikat</th><th class="px-4 py-3 text-right">Aksi</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
              ${candidates.map(c => `
                <tr>
                  <td class="px-4 py-3 font-semibold">${escapeHtml(getUserName(c.id_siswa))}</td>
                  <td class="px-4 py-3">${escapeHtml(getProgramObj(c.id_kelas).nama_program || c.id_kelas)}</td>
                  <td class="px-4 py-3 font-mono font-bold">${c.nilai_akhir}</td>
                  <td class="px-4 py-3"><span class="badge badge-blue">${escapeHtml(c.predikat_lulus)}</span></td>
                  <td class="px-4 py-3 text-right">
                    <button onclick="handleGenerateCertificate('${escapeHtml(c.id_siswa)}','${escapeHtml(c.id_kelas)}',${c.nilai_akhir},'${escapeHtml(c.predikat_lulus)}')" class="btn-emerald text-xs py-1.5">
                      <i data-lucide="award" class="w-3.5 h-3.5"></i> Terbitkan PDF
                    </button>
                  </td>
                </tr>
              `).join('') || `<tr><td colspan="5" class="p-8 text-center text-slate-400">Semua peserta lunas telah menerima sertifikat.</td></tr>`}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          ${certs.map(c => `
            <div class="card-ui p-5 space-y-3 border-t-4 border-t-brand-700">
              <div class="flex items-center justify-between gap-2">
                <span class="badge badge-green font-mono">${escapeHtml(c.no_sertifikat)}</span>
                <span class="text-[11px] text-slate-400">${escapeHtml(c.tanggal_terbit)}</span>
              </div>
              <div>
                <div class="font-display font-bold text-base">${escapeHtml(getUserName(c.id_siswa))}</div>
                <div class="text-xs text-slate-500 mt-0.5">${escapeHtml(getProgramObj(c.id_kelas).nama_program || c.id_kelas)}</div>
              </div>
              <div class="flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-900 p-2.5 rounded-lg">
                <span>Nilai: <strong>${escapeHtml(c.nilai_akhir)}</strong></span>
                <span class="font-semibold text-brand-700 dark:text-blue-400">${escapeHtml(c.predikat_lulus)}</span>
              </div>
              <div class="flex items-center gap-2 pt-1">
                <button onclick="navigate('verify');runVerifyCertificate('${escapeHtml(c.no_sertifikat)}')" class="btn-outline text-xs py-1.5 flex-1">Cek QR</button>
                ${c.url_pdf_sertifikat && c.url_pdf_sertifikat !== '#' ? `
                  <a href="${escapeHtml(c.url_pdf_sertifikat)}" target="_blank" rel="noopener" class="btn-primary text-xs py-1.5 flex-1">Unduh PDF</a>
                ` : ''}
              </div>
            </div>
          `).join('') || `<div class="sm:col-span-2 lg:col-span-3 card-ui p-8 text-center text-xs text-slate-400">Belum ada sertifikat yang diterbitkan.</div>`}
        </div>
      `}
    </div>
  `;
}

async function handleGenerateCertificate(id_siswa, id_kelas, nilai_akhir, predikat_lulus) {
  setLoading(true, 'Menerbitkan Sertifikat PDF & QR...');
  try {
    const verify_base_url = window.location.origin + window.location.pathname;
    const res = await apiPost('generateCertificate', { id_siswa, id_kelas, nilai_akhir, predikat_lulus, verify_base_url });
    if (!res.success) return showToast(res.message || 'Gagal menerbitkan sertifikat.', 'error');
    if (res.data && !(state.data.certificates || []).some(c => c.no_sertifikat === res.data.no_sertifikat)) {
      state.data.certificates.unshift(res.data);
    }
    saveLocalCache(STORAGE_KEYS.BOOT_CACHE, state.data);
    state.certTab = 'issued';
    renderActiveOnly();
    showToast(res.message);
  } finally {
    setLoading(false);
  }
}

// =========================================================================
// VIEW 9: PENGATURAN PROFIL, PROGRAM & PENGGUNA (ADMIN)
// =========================================================================
function renderSettingsView() {
  const s = state.data?.settings || {};
  const progs = state.data?.programs || [];
  const users = state.data?.users || [];
  const tabs = [
    { id: 'identity', label: 'Identitas Lembaga' },
    { id: 'programs', label: `Program Kelas (${progs.length})` },
    { id: 'users', label: `Pengguna (${users.length})` }
  ];

  return `
    <div class="space-y-5">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 class="font-display font-extrabold text-xl">Pengaturan Sistem</h1>
          <p class="text-xs text-slate-500">Konfigurasi profil ${escapeHtml(APP_BRAND)}, katalog kelas, dan akun pengguna.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          ${tabs.map(t => `
            <button onclick="state.settingsTab='${t.id}';renderActiveOnly()" class="px-3 py-1.5 rounded-lg text-xs font-semibold border ${state.settingsTab === t.id ? 'bg-brand-700 text-white border-brand-700' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'}">${t.label}</button>
          `).join('')}
        </div>
      </div>

      ${state.settingsTab === 'identity' ? `
        <form onsubmit="handleSaveSettings(event)" class="card-ui p-5 space-y-4">
          <div class="grid sm:grid-cols-2 gap-4">
            <div><label class="block text-xs font-semibold mb-1">Nama Lembaga</label><input name="nama_lkp" value="${escapeHtml(s.nama_lkp || APP_BRAND)}" required class="input-ui" /></div>
            <div><label class="block text-xs font-semibold mb-1">Akreditasi</label><input name="akreditasi" value="${escapeHtml(s.akreditasi || '')}" class="input-ui" /></div>
            <div><label class="block text-xs font-semibold mb-1">NPSN</label><input name="npsn" value="${escapeHtml(s.npsn || '')}" class="input-ui" /></div>
            <div><label class="block text-xs font-semibold mb-1">VIN</label><input name="vin" value="${escapeHtml(s.vin || '')}" class="input-ui" /></div>
            <div><label class="block text-xs font-semibold mb-1">No. WhatsApp Resmi</label><input name="no_wa" value="${escapeHtml(s.no_wa || '')}" class="input-ui" /></div>
            <div><label class="block text-xs font-semibold mb-1">Email Resmi</label><input name="email" value="${escapeHtml(s.email || '')}" class="input-ui" /></div>
            <div class="sm:col-span-2"><label class="block text-xs font-semibold mb-1">Alamat Lengkap</label><input name="alamat" value="${escapeHtml(s.alamat || '')}" class="input-ui" /></div>
            <div class="sm:col-span-2"><label class="block text-xs font-semibold mb-1">Rekening Pembayaran</label><input name="rekening" value="${escapeHtml(s.rekening || '')}" class="input-ui" /></div>
            <div><label class="block text-xs font-semibold mb-1">Nama Pimpinan</label><input name="nama_pimpinan" value="${escapeHtml(s.nama_pimpinan || '')}" class="input-ui" /></div>
            <div><label class="block text-xs font-semibold mb-1">NIP/NRP Pimpinan</label><input name="nip_pimpinan" value="${escapeHtml(s.nip_pimpinan || '')}" class="input-ui" /></div>
            <div><label class="block text-xs font-semibold mb-1">Format No. Sertifikat</label><input name="format_no_sertifikat" value="${escapeHtml(s.format_no_sertifikat || 'RAHMA-{KODE}-{TAHUN}-{URUT}')}" class="input-ui font-mono text-xs" /></div>
            <div><label class="block text-xs font-semibold mb-1">Upload Logo Lembaga (PNG/JPG)</label><input id="set-logo-file" type="file" accept="image/*" class="input-ui text-xs" /></div>
            <div><label class="block text-xs font-semibold mb-1">Upload TTD Pimpinan (PNG Transparan)</label><input id="set-ttd-file" type="file" accept="image/*" class="input-ui text-xs" /></div>
          </div>
          <div class="flex justify-end pt-2"><button type="submit" class="btn-primary">Simpan Profil Lembaga</button></div>
        </form>
      ` : state.settingsTab === 'programs' ? `
        <div class="space-y-3">
          <div class="flex justify-end"><button onclick="openProgramModal()" class="btn-primary text-xs"><i data-lucide="plus" class="w-4 h-4"></i> Tambah Program</button></div>
          <div class="card-ui overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-xs text-left">
                <thead class="bg-slate-50 dark:bg-slate-800/70 text-slate-500">
                  <tr><th class="px-4 py-3">Kode</th><th class="px-4 py-3">Program & Jadwal</th><th class="px-4 py-3">JP / Kuota</th><th class="px-4 py-3">Biaya</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Aksi</th></tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                  ${progs.map(p => `
                    <tr>
                      <td class="px-4 py-3 font-mono font-bold">${escapeHtml(p.id_kelas)}</td>
                      <td class="px-4 py-3"><div class="font-semibold">${escapeHtml(p.nama_program)}</div><div class="text-[11px] text-slate-400">${escapeHtml(p.jadwal)} • ${escapeHtml(getUserName(p.id_instruktur))}</div></td>
                      <td class="px-4 py-3">${escapeHtml(p.total_jp)} JP / ${escapeHtml(p.kuota)} org</td>
                      <td class="px-4 py-3 font-semibold">${formatRp(p.biaya)}</td>
                      <td class="px-4 py-3">${statusBadge(p.status)}</td>
                      <td class="px-4 py-3 text-right space-x-1">
                        <button onclick="openProgramModal('${escapeHtml(p.id_kelas)}')" class="btn-outline text-[11px] py-1 px-2">Edit</button>
                        <button onclick="handleDeleteProgram('${escapeHtml(p.id_kelas)}')" class="btn-danger text-[11px] py-1 px-2">Hapus</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ` : `
        <div class="space-y-3">
          <div class="flex justify-end"><button onclick="openUserModal()" class="btn-primary text-xs"><i data-lucide="user-plus" class="w-4 h-4"></i> Tambah Pengguna</button></div>
          <div class="card-ui overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-xs text-left">
                <thead class="bg-slate-50 dark:bg-slate-800/70 text-slate-500">
                  <tr><th class="px-4 py-3">Nama</th><th class="px-4 py-3">Email & WA</th><th class="px-4 py-3">Peran</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Aksi</th></tr>
                </thead>
                <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                  ${users.map(u => `
                    <tr>
                      <td class="px-4 py-3 font-semibold">${escapeHtml(u.nama_lengkap)}</td>
                      <td class="px-4 py-3"><div>${escapeHtml(u.username_email)}</div><div class="text-[11px] text-slate-400">${escapeHtml(u.no_wa || '-')}</div></td>
                      <td class="px-4 py-3"><span class="badge badge-blue">${escapeHtml(u.role)}</span></td>
                      <td class="px-4 py-3">${statusBadge(u.status_akun)}</td>
                      <td class="px-4 py-3 text-right space-x-1">
                        <button onclick="openUserModal('${escapeHtml(u.id_user)}')" class="btn-outline text-[11px] py-1 px-2">Edit</button>
                        ${u.id_user !== state.user?.id_user ? `<button onclick="handleDeleteUser('${escapeHtml(u.id_user)}')" class="btn-danger text-[11px] py-1 px-2">Hapus</button>` : ''}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `}
    </div>
  `;
}

async function handleSaveSettings(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  const logoFile = document.getElementById('set-logo-file')?.files?.[0];
  const ttdFile = document.getElementById('set-ttd-file')?.files?.[0];
  if (logoFile) payload.logo_base64 = await compressImageFile(logoFile, 400, 0.85);
  if (ttdFile) payload.ttd_base64 = await compressImageFile(ttdFile, 400, 0.85);

  setLoading(true, 'Menyimpan profil lembaga...');
  try {
    const res = await apiPost('saveSettings', payload);
    if (!res.success) return showToast(res.message || 'Gagal menyimpan.', 'error');
    if (res.data) state.data.settings = res.data;
    else Object.assign(state.data.settings, payload);
    saveLocalCache(STORAGE_KEYS.BOOT_CACHE, state.data);
    state.shellMounted = '';
    render();
    showToast(res.message);
  } finally {
    setLoading(false);
  }
}

function openProgramModal(idKelas = '') {
  const p = idKelas ? getProgramObj(idKelas) : { status: 'Aktif', total_jp: 54, kuota: 25, biaya: 1500000 };
  const instructors = (state.data?.users || []).filter(u => u.role === 'Instruktur' || u.role === 'Admin');
  openModal(`
    <div class="p-5 space-y-4">
      <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
        <h3 class="font-display font-bold text-base">${idKelas ? 'Edit Program Kelas' : 'Tambah Program Kelas'}</h3>
        <button onclick="closeModal()" class="text-slate-400 text-xl">&times;</button>
      </div>
      <form onsubmit="handleSaveProgram(event, '${escapeHtml(idKelas)}')" class="space-y-3">
        <div><label class="block text-xs font-semibold mb-1">Nama Program *</label><input name="nama_program" value="${escapeHtml(p.nama_program || '')}" required class="input-ui" /></div>
        <div><label class="block text-xs font-semibold mb-1">Deskripsi</label><textarea name="deskripsi" rows="2" class="input-ui">${escapeHtml(p.deskripsi || '')}</textarea></div>
        <div class="grid sm:grid-cols-3 gap-3">
          <div><label class="block text-xs font-semibold mb-1">Total JP</label><input name="total_jp" type="number" value="${escapeHtml(p.total_jp)}" class="input-ui" /></div>
          <div><label class="block text-xs font-semibold mb-1">Biaya (Rp)</label><input name="biaya" type="number" value="${escapeHtml(p.biaya)}" class="input-ui" /></div>
          <div><label class="block text-xs font-semibold mb-1">Kuota</label><input name="kuota" type="number" value="${escapeHtml(p.kuota)}" class="input-ui" /></div>
        </div>
        <div class="grid sm:grid-cols-2 gap-3">
          <div><label class="block text-xs font-semibold mb-1">Jadwal</label><input name="jadwal" value="${escapeHtml(p.jadwal || '')}" placeholder="Senin & Kamis, 08:30-11:30 WIB" class="input-ui" /></div>
          <div>
            <label class="block text-xs font-semibold mb-1">Instruktur</label>
            <select name="id_instruktur" class="input-ui">
              ${instructors.map(i => `<option value="${escapeHtml(i.id_user)}" ${p.id_instruktur === i.id_user ? 'selected' : ''}>${escapeHtml(i.nama_lengkap)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Status</label>
          <select name="status" class="input-ui">
            <option value="Aktif" ${p.status !== 'Nonaktif' ? 'selected' : ''}>Aktif</option>
            <option value="Nonaktif" ${p.status === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option>
          </select>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="closeModal()" class="btn-outline">Batal</button>
          <button type="submit" class="btn-primary">Simpan Program</button>
        </div>
      </form>
    </div>
  `, 'max-w-lg');
}

async function handleSaveProgram(e, idKelas) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  if (idKelas) payload.id_kelas = idKelas;
  payload.total_jp = Number(payload.total_jp || 54);
  payload.biaya = Number(payload.biaya || 0);
  payload.kuota = Number(payload.kuota || 25);

  setLoading(true, 'Menyimpan program...');
  try {
    const res = await apiPost('saveProgram', payload);
    if (!res.success) return showToast(res.message || 'Gagal menyimpan.', 'error');
    closeModal();
    showToast(res.message);
    await loadBootstrap(true);
    renderActiveOnly();
  } finally {
    setLoading(false);
  }
}

async function handleDeleteProgram(idKelas) {
  if (!confirm('Hapus program pelatihan ini?')) return;
  setLoading(true, 'Menghapus program...');
  try {
    const res = await apiPost('deleteProgram', { id_kelas: idKelas });
    if (!res.success) return showToast(res.message || 'Gagal menghapus.', 'error');
    state.data.programs = state.data.programs.filter(p => p.id_kelas !== idKelas);
    rebuildIndexes();
    saveLocalCache(STORAGE_KEYS.BOOT_CACHE, state.data);
    renderActiveOnly();
    showToast(res.message);
  } finally {
    setLoading(false);
  }
}

function openUserModal(idUser = '') {
  const u = idUser ? getUserObj(idUser) : { role: 'Siswa', status_akun: 'Aktif' };
  openModal(`
    <div class="p-5 space-y-4">
      <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
        <h3 class="font-display font-bold text-base">${idUser ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}</h3>
        <button onclick="closeModal()" class="text-slate-400 text-xl">&times;</button>
      </div>
      <form onsubmit="handleSaveUser(event, '${escapeHtml(idUser)}')" class="space-y-3">
        <div><label class="block text-xs font-semibold mb-1">Nama Lengkap *</label><input name="nama_lengkap" value="${escapeHtml(u.nama_lengkap || '')}" required class="input-ui" /></div>
        <div class="grid sm:grid-cols-2 gap-3">
          <div><label class="block text-xs font-semibold mb-1">Email *</label><input name="username_email" type="email" value="${escapeHtml(u.username_email || '')}" required class="input-ui" /></div>
          <div><label class="block text-xs font-semibold mb-1">No. WhatsApp</label><input name="no_wa" value="${escapeHtml(u.no_wa || '')}" class="input-ui" /></div>
        </div>
        <div class="grid sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold mb-1">Peran</label>
            <select name="role" class="input-ui">
              ${['Admin', 'Instruktur', 'Siswa'].map(r => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1">Status Akun</label>
            <select name="status_akun" class="input-ui">
              <option value="Aktif" ${u.status_akun !== 'Nonaktif' ? 'selected' : ''}>Aktif</option>
              <option value="Nonaktif" ${u.status_akun === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option>
            </select>
          </div>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">${idUser ? 'Reset Kata Sandi (Kosongkan jika tetap)' : 'Kata Sandi Awal *'}</label>
          <input name="${idUser ? 'new_password' : 'password'}" type="password" ${idUser ? '' : 'required minlength="6"'} placeholder="${idUser ? 'Opsional' : 'Min. 6 karakter'}" class="input-ui" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="closeModal()" class="btn-outline">Batal</button>
          <button type="submit" class="btn-primary">Simpan Pengguna</button>
        </div>
      </form>
    </div>
  `, 'max-w-lg');
}

async function handleSaveUser(e, idUser) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.target).entries());
  if (idUser) payload.id_user = idUser;

  setLoading(true, 'Menyimpan pengguna...');
  try {
    const res = await apiPost('saveUser', payload);
    if (!res.success) return showToast(res.message || 'Gagal menyimpan.', 'error');
    closeModal();
    showToast(res.message);
    await loadBootstrap(true);
    renderActiveOnly();
  } finally {
    setLoading(false);
  }
}

async function handleDeleteUser(idUser) {
  if (!confirm('Hapus pengguna ini secara permanen?')) return;
  setLoading(true, 'Menghapus pengguna...');
  try {
    const res = await apiPost('deleteUser', { id_user: idUser });
    if (!res.success) return showToast(res.message || 'Gagal menghapus.', 'error');
    state.data.users = state.data.users.filter(u => u.id_user !== idUser);
    rebuildIndexes();
    saveLocalCache(STORAGE_KEYS.BOOT_CACHE, state.data);
    renderActiveOnly();
    showToast(res.message);
  } finally {
    setLoading(false);
  }
}

// =========================================================================
// BOOTSTRAP APLIKASI
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
  document.documentElement.classList.toggle('dark', state.darkMode);

  const syncOnline = () => document.getElementById('offline-banner')?.classList.toggle('hidden', navigator.onLine);
  window.addEventListener('online', syncOnline);
  window.addEventListener('offline', syncOnline);
  syncOnline();

  document.getElementById('modal-root')?.addEventListener('click', e => {
    if (e.target.id === 'modal-root') closeModal();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  const urlParams = new URLSearchParams(window.location.search);
  const verifyParam = urlParams.get('verify');
  if (verifyParam) {
    state.view = 'verify';
    loadPublic(true).then(() => runVerifyCertificate(verifyParam));
  } else if (state.user && state.token) {
    navigate('dashboard');
  } else {
    navigate('catalog');
  }
});