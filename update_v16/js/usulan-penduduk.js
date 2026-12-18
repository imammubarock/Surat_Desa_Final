/**
 * ============================================================================
 * MODUL USULAN PERBAIKAN & TAMBAH DATA PENDUDUK MANDIRI WARGA
 * - Portal Warga: Tab Usulan Data, pintu otomatis dari Cek NIK, & Lacak Status
 * - Panel Admin: Daftar Verifikasi + Perbandingan Data Lama vs Usulan Baru
 *   + Rapikan Sebelum Setujui + Tombol Kirim WA Manual
 * ============================================================================
 */

(function () {
  if (typeof window === 'undefined') return;

  let usulanModeAktif = 'Perbaikan Data';
  let usulanBuktiBase64 = '';
  let usulanDataLamaSnapshot = null;
  let dataUsulanAdminGlobal = [];
  let filterStatusUsulanAdmin = 'Semua';

  const FIELD_META = [
    { key: 'no_kk', label: 'No. KK (16 Digit)' },
    { key: 'nik', label: 'NIK (16 Digit)' },
    { key: 'nama', label: 'Nama Lengkap' },
    { key: 'tempat_lahir', label: 'Tempat Lahir' },
    { key: 'tanggal_lahir', label: 'Tanggal Lahir' },
    { key: 'jk', label: 'Jenis Kelamin' },
    { key: 'kewarganegaraan', label: 'Kewarganegaraan' },
    { key: 'agama', label: 'Agama' },
    { key: 'status', label: 'Status Perkawinan' },
    { key: 'pendidikan', label: 'Pendidikan Terakhir' },
    { key: 'pekerjaan', label: 'Pekerjaan' },
    { key: 'alamat', label: 'Alamat / Dusun' },
    { key: 'rt', label: 'RT' },
    { key: 'rw', label: 'RW' }
  ];

  const DUSUN_OPTIONS = ['Krajan 1', 'Krajan 2', 'Mojoroto'];

  function normalizeDusunTegalsari(val) {
    const raw = String(val || '').trim();
    const low = raw.toLowerCase();
    if (low.includes('mojoroto')) return 'Mojoroto';
    if (low.includes('krajan 2') || low.includes('krajan ii') || low.includes('krajan dua')) return 'Krajan 2';
    if (low.includes('krajan 1') || low.includes('krajan i') || low.includes('krajan satu') || low === 'krajan') return 'Krajan 1';
    return DUSUN_OPTIONS.includes(raw) ? raw : '';
  }

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatWaNumber(raw) {
    let digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) digits = '62' + digits.slice(1);
    else if (!digits.startsWith('62')) digits = '62' + digits;
    return digits;
  }

  function buildWaLink(kontak, pesan) {
    const waNum = formatWaNumber(kontak);
    if (!waNum) return '';
    return `https://wa.me/${waNum}?text=${encodeURIComponent(pesan)}`;
  }

  function toInputDateSafe(val) {
    if (typeof normalizeTanggalKeInputDate === 'function') {
      return normalizeTanggalKeInputDate(val);
    }
    if (!val) return '';
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
    return '';
  }

  // =========================================================================
  // 1. PORTAL WARGA: TAB SWITCHER 3 TAB (AJUKAN SURAT | USULAN DATA | STATUS)
  // =========================================================================
  const _origSwitchTabWarga = window.switchTabWarga;

  window.switchTabWarga = function (tab) {
    const tabAjukan = document.getElementById('tabAjukanSurat');
    const tabUsulan = document.getElementById('tabUsulanPenduduk');
    const tabStatus = document.getElementById('tabStatusSurat');
    const panelAjukan = document.getElementById('panelAjukanSurat');
    const panelUsulan = document.getElementById('panelUsulanPenduduk');
    const panelStatus = document.getElementById('panelStatusSurat');

    if (!tabUsulan || !panelUsulan) {
      return typeof _origSwitchTabWarga === 'function' ? _origSwitchTabWarga(tab) : undefined;
    }

    const activeCls = 'w-full py-2.5 sm:py-3 px-2 sm:px-4 text-center font-bold text-[11px] sm:text-sm text-blue-600 focus:outline-none flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl bg-white shadow-sm';
    const idleCls = 'w-full py-2.5 sm:py-3 px-2 sm:px-4 text-center font-bold text-[11px] sm:text-sm text-slate-500 hover:text-blue-600 focus:outline-none flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl';

    tabAjukan.className = tab === 'ajukan' ? activeCls : idleCls;
    tabUsulan.className = tab === 'usulan' ? activeCls : idleCls;
    tabStatus.className = tab === 'status' ? activeCls : idleCls;

    panelAjukan.style.display = tab === 'ajukan' ? 'block' : 'none';
    panelUsulan.style.display = tab === 'usulan' ? 'block' : 'none';
    panelStatus.style.display = tab === 'status' ? 'block' : 'none';

    if (tab === 'ajukan') {
      if (typeof trigger3DPageFlip === 'function') trigger3DPageFlip(panelAjukan, 'prev');
      if (typeof resetFormWarga === 'function') resetFormWarga();
    } else if (tab === 'usulan') {
      if (typeof trigger3DPageFlip === 'function') trigger3DPageFlip(panelUsulan, 'next');
      if (!panelUsulan.dataset.rendered) {
        renderFormUsulanWarga();
      }
    } else {
      if (typeof trigger3DPageFlip === 'function') trigger3DPageFlip(panelStatus, 'next');
      const resArea = document.getElementById('statusResultArea');
      if (resArea) resArea.innerHTML = '';
      const cariNikInput = document.getElementById('statusCariNik');
      if (cariNikInput) cariNikInput.value = '';
    }
  };

  window.bukaFormUsulanDariWarga = function (mode, prefillNik, prefillDataObj) {
    usulanModeAktif = mode === 'Tambah Baru' ? 'Tambah Baru' : 'Perbaikan Data';
    window.switchTabWarga('usulan');
    renderFormUsulanWarga(usulanModeAktif, prefillNik || '', prefillDataObj || null);
    const panel = document.getElementById('panelUsulanPenduduk');
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // =========================================================================
  // 2. PORTAL WARGA: FORM USULAN PERBAIKAN / TAMBAH DATA PENDUDUK
  // =========================================================================
  function renderFormUsulanWarga(forceMode, prefillNik, prefillData) {
    const panel = document.getElementById('panelUsulanPenduduk');
    if (!panel) return;
    panel.dataset.rendered = 'true';

    if (forceMode) usulanModeAktif = forceMode;
    usulanBuktiBase64 = '';
    usulanDataLamaSnapshot = prefillData || null;

    const isPerbaikan = usulanModeAktif === 'Perbaikan Data';

    panel.innerHTML = `
      <div class="space-y-5 fade-in">
        <!-- Info Banner -->
        <div class="bg-gradient-to-r from-indigo-50/90 via-blue-50/80 to-emerald-50/70 border border-blue-200/80 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between shadow-sm">
          <div class="flex gap-3 items-start">
            <div class="bg-blue-600 text-white w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-md">
              <i class="fas fa-user-edit text-sm"></i>
            </div>
            <div class="space-y-0.5">
              <span class="font-extrabold text-slate-900 text-xs sm:text-sm block">Usulan Perbaikan & Pendaftaran Data Penduduk Mandiri</span>
              <span class="text-[11.5px] text-slate-600 leading-relaxed block">
                Ajukan pendaftaran NIK baru atau pembaruan data KK/KTP (status kawin, pekerjaan, pendidikan, alamat, dll.). Usulan akan diverifikasi petugas desa terlebih dahulu.
              </span>
            </div>
          </div>
          <div class="inline-flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm shrink-0 w-full sm:w-auto">
            <button type="button" id="btnModeUsulanPerbaikan" onclick="gantiModeUsulanWarga('Perbaikan Data')"
              class="flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold border-0 cursor-pointer transition-all ${isPerbaikan ? 'bg-blue-600 text-white shadow-sm' : 'bg-transparent text-slate-600'}">
              <i class="fas fa-edit mr-1"></i>Perbaikan Data
            </button>
            <button type="button" id="btnModeUsulanTambah" onclick="gantiModeUsulanWarga('Tambah Baru')"
              class="flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold border-0 cursor-pointer transition-all ${!isPerbaikan ? 'bg-emerald-600 text-white shadow-sm' : 'bg-transparent text-slate-600'}">
              <i class="fas fa-user-plus mr-1"></i>Tambah Baru
            </button>
          </div>
        </div>

        <!-- Langkah 1: Cek NIK -->
        <div class="bg-slate-50/85 border border-slate-200/90 rounded-2xl p-4 space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-end gap-3">
            <div class="flex-1">
              <label class="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <span class="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-extrabold inline-flex items-center justify-center">1</span>
                <span>Masukkan 16 Digit NIK yang Diusulkan</span>
              </label>
              <div class="flex items-stretch">
                <input type="text" id="usulanNikInput" maxlength="16" inputmode="numeric"
                  value="${escHtml(prefillNik || '')}"
                  oninput="this.value = this.value.replace(/[^0-9]/g, '')"
                  onkeydown="if(event.key==='Enter') cekNikUntukUsulanWarga()"
                  style="border-top-right-radius: 0 !important; border-bottom-right-radius: 0 !important;"
                  class="form-control flex-1 min-w-0 rounded-l-xl text-sm font-mono font-bold"
                  placeholder="Ketik 16 digit NIK...">
                <button type="button" onclick="cekNikUntukUsulanWarga()"
                  style="border-top-left-radius: 0 !important; border-bottom-left-radius: 0 !important;"
                  class="btn btn-primary bg-blue-600 hover:bg-blue-700 text-xs font-bold px-4 rounded-r-xl shrink-0 inline-flex items-center gap-1.5">
                  <i class="fas fa-search"></i><span>Cek NIK</span>
                </button>
              </div>
            </div>
            <div class="text-[11px] text-slate-500 sm:max-w-xs leading-snug">
              <i class="fas fa-info-circle text-blue-500 mr-1"></i>
              ${isPerbaikan
                ? 'Tekan <strong>Cek NIK</strong> untuk menarik data lama Anda agar cukup mengubah bagian yang perlu diperbaiki.'
                : 'Tekan <strong>Cek NIK</strong> untuk memastikan NIK belum terdaftar, lalu lengkapi biodata sesuai KK/KTP.'}
            </div>
          </div>
          <div id="usulanNikStatusBox"></div>
        </div>

        <!-- Langkah 2: Formulir Biodata Lengkap -->
        <div id="usulanFormFieldsArea" class="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm" style="display: none;">
          <div class="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
            <h4 class="text-xs sm:text-sm font-extrabold text-slate-900 m-0 flex items-center gap-2">
              <span class="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-extrabold inline-flex items-center justify-center">2</span>
              <span id="usulanFormHeading">Lengkapi Data Kependudukan Sesuai KK / KTP</span>
            </h4>
            <span id="usulanModeBadge" class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${isPerbaikan ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}">${usulanModeAktif}</span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">No. Kartu Keluarga (16 Digit) <span class="text-red-500">*</span></label>
              <input type="text" id="usl_no_kk" maxlength="16" inputmode="numeric" oninput="this.value=this.value.replace(/[^0-9]/g,'')" class="form-control rounded-xl text-sm font-mono font-semibold" placeholder="16 digit No. KK">
            </div>
            <div>
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">No. WhatsApp Aktif (Untuk Kabar Hasil) <span class="text-red-500">*</span></label>
              <input type="text" id="usl_kontak" inputmode="numeric" oninput="this.value=this.value.replace(/[^0-9]/g,'')" class="form-control rounded-xl text-sm font-mono font-semibold" placeholder="Contoh: 081234567890">
            </div>
            <div>
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">Nama Lengkap (Sesuai KTP/KK) <span class="text-red-500">*</span></label>
              <input type="text" id="usl_nama" class="form-control rounded-xl text-sm font-semibold" placeholder="Nama lengkap tanpa gelar">
            </div>
            <div>
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">Pendidikan Terakhir</label>
              <select id="usl_pendidikan" class="form-control rounded-xl text-sm">
                <option value="">-- Pilih Pendidikan Terakhir --</option>
                <option value="Tidak Sekolah">Tidak / Belum Sekolah</option>
                <option value="SD">SD / Sederajat</option>
                <option value="SMP">SMP / Sederajat</option>
                <option value="SMA">SMA / Sederajat</option>
                <option value="D1">D1</option>
                <option value="D2">D2</option>
                <option value="D3">D3</option>
                <option value="D4 / S1">D4 / S1</option>
                <option value="S2">S2</option>
                <option value="S3">S3</option>
              </select>
            </div>
            <div>
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">Tempat Lahir <span class="text-red-500">*</span></label>
              <input type="text" id="usl_tempat_lahir" class="form-control rounded-xl text-sm" placeholder="Contoh: Banyuwangi">
            </div>
            <div>
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">Tanggal Lahir <span class="text-red-500">*</span></label>
              <input type="date" id="usl_tanggal_lahir" class="form-control rounded-xl text-sm">
            </div>
            <div>
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">Jenis Kelamin</label>
              <select id="usl_jk" class="form-control rounded-xl text-sm">
                <option value="Laki-Laki">Laki-Laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div>
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">Agama</label>
              <select id="usl_agama" class="form-control rounded-xl text-sm">
                <option value="Islam">Islam</option>
                <option value="Kristen">Kristen</option>
                <option value="Katolik">Katolik</option>
                <option value="Hindu">Hindu</option>
                <option value="Budha">Budha</option>
                <option value="Konghucu">Konghucu</option>
              </select>
            </div>
            <div>
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">Status Perkawinan</label>
              <select id="usl_status" class="form-control rounded-xl text-sm">
                <option value="Belum Kawin">Belum Kawin</option>
                <option value="Kawin">Kawin</option>
                <option value="Cerai Hidup">Cerai Hidup</option>
                <option value="Cerai Mati">Cerai Mati</option>
              </select>
            </div>
            <div>
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">Pekerjaan</label>
              <input type="text" id="usl_pekerjaan" class="form-control rounded-xl text-sm" placeholder="Contoh: Petani, Wiraswasta, Pelajar...">
            </div>
            <div>
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">Kewarganegaraan</label>
              <input type="text" id="usl_kewarganegaraan" class="form-control rounded-xl text-sm" value="WNI">
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">RT <span class="text-red-500">*</span></label>
                <input type="text" id="usl_rt" maxlength="3" inputmode="numeric" oninput="this.value=this.value.replace(/[^0-9]/g,'')" class="form-control rounded-xl text-sm font-mono" placeholder="001">
              </div>
              <div>
                <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">RW <span class="text-red-500">*</span></label>
                <input type="text" id="usl_rw" maxlength="3" inputmode="numeric" oninput="this.value=this.value.replace(/[^0-9]/g,'')" class="form-control rounded-xl text-sm font-mono" placeholder="001">
              </div>
            </div>
            <div class="md:col-span-2">
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">Dusun (Desa Tegalsari) <span class="text-red-500">*</span></label>
              <select id="usl_alamat" class="form-control rounded-xl text-sm font-semibold">
                <option value="">-- Pilih Dusun --</option>
                <option value="Krajan 1">Krajan 1</option>
                <option value="Krajan 2">Krajan 2</option>
                <option value="Mojoroto">Mojoroto</option>
              </select>
            </div>
            <div class="md:col-span-2">
              <label class="font-bold text-slate-700 uppercase text-[10.5px] mb-1 block">Catatan / Keterangan Perubahan (Opsional)</label>
              <textarea id="usl_catatan" rows="2" class="form-control rounded-xl text-sm" placeholder="Contoh: Pembaruan status kawin dan pekerjaan sesuai KK terbaru tahun 2026"></textarea>
            </div>
          </div>

          <!-- Langkah 3: Unggah Bukti KK / KTP Wajib -->
          <div class="bg-slate-50/90 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div class="flex items-center justify-between flex-wrap gap-2">
              <h5 class="text-xs font-extrabold text-slate-800 uppercase tracking-wider m-0 flex items-center gap-2">
                <span class="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold inline-flex items-center justify-center">3</span>
                <span>Unggah Foto / Scan Bukti KK atau KTP Terbaru</span>
              </h5>
              <span class="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">Syarat Wajib (JPG / PNG / PDF)</span>
            </div>
            <div class="custom-file">
              <input type="file" class="custom-file-input" id="inputBuktiUsulanWarga" accept="image/*,application/pdf" onchange="previewBuktiUsulanWarga(this)">
              <label class="custom-file-label text-xs font-medium text-slate-600 rounded-xl" for="inputBuktiUsulanWarga" id="labelBuktiUsulanWarga">Pilih foto/scan KK atau KTP yang jelas...</label>
            </div>
            <div id="usulanBuktiPreviewWrap" class="hidden w-full max-w-sm mx-auto bg-slate-900/95 rounded-xl overflow-hidden border border-slate-200 p-2 flex items-center justify-center" style="min-height: 150px; max-height: 260px;">
              <img id="usulanBuktiPreviewImg" class="hidden max-w-full max-h-[240px] w-auto h-auto object-contain rounded-lg" alt="Pratinjau Bukti KK/KTP">
              <div id="usulanBuktiPreviewPdf" class="hidden text-center text-white p-4">
                <i class="fas fa-file-pdf text-3xl text-red-400 mb-2"></i>
                <div class="text-xs font-bold">Berkas PDF siap diunggah</div>
              </div>
            </div>
          </div>

          <div class="pt-2 flex flex-col sm:flex-row justify-end gap-2.5">
            <button type="button" onclick="resetFormUsulanWarga()" class="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-3 px-5 rounded-xl border border-slate-200 cursor-pointer">
              <i class="fas fa-undo mr-1"></i>Reset Formulir
            </button>
            <button type="button" id="btnKirimUsulanWarga" onclick="kirimUsulanPendudukDariWarga()" class="bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs sm:text-sm py-3 px-7 rounded-xl shadow-lg inline-flex items-center justify-center gap-2 cursor-pointer border-0">
              <i class="fas fa-paper-plane"></i><span>Kirim Usulan ke Petugas Desa</span>
            </button>
          </div>
        </div>
      </div>
    `;

    if (prefillData) {
      isiFormUsulanDenganData(prefillData, true);
    } else if (prefillNik && prefillNik.length === 16) {
      cekNikUntukUsulanWarga();
    }
  }

  window.gantiModeUsulanWarga = function (mode) {
    const currentNik = (document.getElementById('usulanNikInput') && document.getElementById('usulanNikInput').value.trim()) || '';
    usulanModeAktif = mode === 'Tambah Baru' ? 'Tambah Baru' : 'Perbaikan Data';
    renderFormUsulanWarga(usulanModeAktif, currentNik, null);
  };

  function isiFormUsulanDenganData(data, isExisting) {
    const area = document.getElementById('usulanFormFieldsArea');
    const statusBox = document.getElementById('usulanNikStatusBox');
    if (area) area.style.display = 'block';

    usulanDataLamaSnapshot = isExisting ? data : null;
    if (isExisting) {
      usulanModeAktif = 'Perbaikan Data';
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
      setVal('usl_no_kk', data.no_kk);
      setVal('usl_nama', data.nama);
      setVal('usl_tempat_lahir', data.tempat_lahir);
      setVal('usl_tanggal_lahir', toInputDateSafe(data.tanggal_lahir));
      setVal('usl_jk', data.jk || 'Laki-Laki');
      setVal('usl_kewarganegaraan', data.kewarganegaraan || 'WNI');
      setVal('usl_agama', data.agama || 'Islam');
      setVal('usl_status', data.status || 'Belum Kawin');
      setVal('usl_pendidikan', data.pendidikan || '');
      setVal('usl_pekerjaan', data.pekerjaan);
      setVal('usl_alamat', normalizeDusunTegalsari(data.alamat));
      setVal('usl_rt', data.rt);
      setVal('usl_rw', data.rw);

      if (statusBox) {
        statusBox.innerHTML = `
          <div class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-center gap-2">
            <i class="fas fa-check-circle text-blue-600"></i>
            <span>Data lama atas nama <strong>${escHtml(data.nama)}</strong> ditemukan. Silakan ubah bagian yang perlu diperbaiki lalu unggah foto/scan KK atau KTP terbaru.</span>
          </div>
        `;
      }
    } else {
      usulanModeAktif = 'Tambah Baru';
      if (statusBox) {
        statusBox.innerHTML = `
          <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
            <i class="fas fa-user-plus text-emerald-600"></i>
            <span>NIK belum terdaftar di database desa. Silakan lengkapi seluruh biodata baru di bawah ini dan unggah foto/scan KK/KTP.</span>
          </div>
        `;
      }
    }

    const modeBadge = document.getElementById('usulanModeBadge');
    if (modeBadge) {
      modeBadge.innerText = usulanModeAktif;
      modeBadge.className = `px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${usulanModeAktif === 'Perbaikan Data' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`;
    }
    const btnPerb = document.getElementById('btnModeUsulanPerbaikan');
    const btnTmb = document.getElementById('btnModeUsulanTambah');
    if (btnPerb && btnTmb) {
      btnPerb.className = `flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold border-0 cursor-pointer transition-all ${usulanModeAktif === 'Perbaikan Data' ? 'bg-blue-600 text-white shadow-sm' : 'bg-transparent text-slate-600'}`;
      btnTmb.className = `flex-1 sm:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold border-0 cursor-pointer transition-all ${usulanModeAktif === 'Tambah Baru' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-transparent text-slate-600'}`;
    }
  }

  function resetIsianFormUsulan() {
    usulanBuktiBase64 = '';
    usulanDataLamaSnapshot = null;

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setVal('usl_no_kk', '');
    setVal('usl_kontak', '');
    setVal('usl_nama', '');
    setVal('usl_pendidikan', '');
    setVal('usl_tempat_lahir', '');
    setVal('usl_tanggal_lahir', '');
    setVal('usl_jk', 'Laki-Laki');
    setVal('usl_agama', 'Islam');
    setVal('usl_status', 'Belum Kawin');
    setVal('usl_pekerjaan', '');
    setVal('usl_kewarganegaraan', 'WNI');
    setVal('usl_rt', '');
    setVal('usl_rw', '');
    setVal('usl_alamat', '');
    setVal('usl_catatan', '');

    const fileInput = document.getElementById('inputBuktiUsulanWarga');
    if (fileInput) fileInput.value = '';
    const labelBukti = document.getElementById('labelBuktiUsulanWarga');
    if (labelBukti) labelBukti.innerText = 'Pilih foto/scan KK atau KTP yang jelas...';
    const previewWrap = document.getElementById('usulanBuktiPreviewWrap');
    if (previewWrap) previewWrap.classList.add('hidden');
    const previewImg = document.getElementById('usulanBuktiPreviewImg');
    if (previewImg) { previewImg.src = ''; previewImg.classList.add('hidden'); }
    const previewPdf = document.getElementById('usulanBuktiPreviewPdf');
    if (previewPdf) previewPdf.classList.add('hidden');
  }

  window.resetFormUsulanWarga = function () {
    resetIsianFormUsulan();
    const nikEl = document.getElementById('usulanNikInput');
    if (nikEl) {
      nikEl.value = '';
      nikEl.focus();
    }
    const statusBox = document.getElementById('usulanNikStatusBox');
    if (statusBox) statusBox.innerHTML = '';
    const formArea = document.getElementById('usulanFormFieldsArea');
    if (formArea) formArea.style.display = 'none';
    const panel = document.getElementById('panelUsulanPenduduk');
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  window.cekNikUntukUsulanWarga = function () {
    const nikEl = document.getElementById('usulanNikInput');
    const nik = nikEl ? nikEl.value.replace(/\D/g, '').trim() : '';
    if (nik.length !== 16) {
      Swal.fire({ icon: 'warning', title: 'NIK Belum Valid', text: 'Masukkan tepat 16 digit angka NIK Anda.' });
      return;
    }

    // Reset seluruh isian biodata & lampiran bukti setiap kali cek NIK baru
    resetIsianFormUsulan();
    const formArea = document.getElementById('usulanFormFieldsArea');
    if (formArea) formArea.style.display = 'none';

    const statusBox = document.getElementById('usulanNikStatusBox');
    if (statusBox) {
      statusBox.innerHTML = `<div class="text-xs text-slate-500 py-2"><i class="fas fa-circle-notch fa-spin mr-1.5 text-blue-600"></i>Memeriksa NIK di database desa...</div>`;
    }

    amankanPanggilanGAS('getPendudukByNik', nik)
      .then(function (data) {
        if (data) {
          isiFormUsulanDenganData(data, true);
        } else {
          isiFormUsulanDenganData(null, false);
        }
      })
      .catch(function (err) {
        if (statusBox) {
          statusBox.innerHTML = `<div class="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">${escHtml(err.message)}</div>`;
        }
      });
  };

  window.previewBuktiUsulanWarga = function (input) {
    const file = input.files && input.files[0];
    const label = document.getElementById('labelBuktiUsulanWarga');
    const wrap = document.getElementById('usulanBuktiPreviewWrap');
    const img = document.getElementById('usulanBuktiPreviewImg');
    const pdf = document.getElementById('usulanBuktiPreviewPdf');

    if (!file) {
      usulanBuktiBase64 = '';
      if (label) label.innerText = 'Pilih foto/scan KK atau KTP yang jelas...';
      if (wrap) wrap.classList.add('hidden');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      Swal.fire({ icon: 'warning', title: 'Ukuran File Terlalu Besar', text: 'Maksimal ukuran berkas bukti KK/KTP adalah 5 MB.' });
      input.value = '';
      return;
    }

    if (label) label.innerText = file.name;
    const reader = new FileReader();
    reader.onload = function (e) {
      usulanBuktiBase64 = e.target.result;
      if (wrap) wrap.classList.remove('hidden');
      if (file.type === 'application/pdf') {
        if (img) img.classList.add('hidden');
        if (pdf) pdf.classList.remove('hidden');
      } else {
        if (pdf) pdf.classList.add('hidden');
        if (img) {
          img.src = usulanBuktiBase64;
          img.classList.remove('hidden');
        }
      }
    };
    reader.readAsDataURL(file);
  };

  window.kirimUsulanPendudukDariWarga = function () {
    const getV = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
    const nik = getV('usulanNikInput').replace(/\D/g, '');
    const noKk = getV('usl_no_kk').replace(/\D/g, '');
    const kontak = getV('usl_kontak').replace(/\D/g, '');
    const nama = getV('usl_nama');
    const tempatLahir = getV('usl_tempat_lahir');
    const tglLahir = getV('usl_tanggal_lahir');
    const alamat = getV('usl_alamat');
    const rt = getV('usl_rt');
    const rw = getV('usl_rw');

    if (nik.length !== 16) return Swal.fire({ icon: 'warning', title: 'NIK Belum Valid', text: 'NIK wajib 16 digit angka.' });
    if (noKk.length !== 16) return Swal.fire({ icon: 'warning', title: 'No. KK Belum Valid', text: 'No. KK wajib 16 digit angka.' });
    if (!kontak || kontak.length < 9) return Swal.fire({ icon: 'warning', title: 'Nomor WA Wajib', text: 'Masukkan nomor WhatsApp aktif Anda.' });
    if (!nama || !tempatLahir || !tglLahir || !alamat || !rt || !rw) {
      return Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'Mohon lengkapi seluruh kolom bertanda bintang (*).' });
    }
    if (!DUSUN_OPTIONS.includes(alamat)) {
      return Swal.fire({ icon: 'warning', title: 'Dusun Tidak Valid', text: 'Silakan pilih Dusun resmi Desa Tegalsari: Krajan 1, Krajan 2, atau Mojoroto.' });
    }
    if (!usulanBuktiBase64) {
      return Swal.fire({ icon: 'warning', title: 'Bukti KK / KTP Wajib', text: 'Mohon unggah foto atau scan KK/KTP terbaru sebagai bukti verifikasi.' });
    }

    const payload = {
      jenis_usulan: usulanModeAktif,
      nik: nik,
      no_kk: noKk,
      kontak: kontak,
      nama: nama,
      tempat_lahir: tempatLahir,
      tanggal_lahir: tglLahir,
      jk: getV('usl_jk') || 'Laki-Laki',
      kewarganegaraan: getV('usl_kewarganegaraan') || 'WNI',
      agama: getV('usl_agama') || 'Islam',
      status: getV('usl_status') || 'Belum Kawin',
      pendidikan: getV('usl_pendidikan'),
      pekerjaan: getV('usl_pekerjaan'),
      alamat: alamat,
      rt: rt,
      rw: rw,
      catatan_warga: getV('usl_catatan'),
      bukti_base64: usulanBuktiBase64
    };

    let loadingActive = true;
    Swal.fire({
      title: 'Mengirim Usulan Data...',
      text: 'Mengunggah bukti KK/KTP & mencatat usulan ke antrean verifikasi desa',
      allowOutsideClick: false,
      didOpen: () => { if (loadingActive) Swal.showLoading(); }
    });

    amankanPanggilanGAS('kirimUsulanPendudukWarga', payload)
      .then(function (res) {
        loadingActive = false;
        Swal.close();
        Swal.fire({
          icon: 'success',
          title: 'Usulan Berhasil Dikirim!',
          html: `
            <div class="text-xs text-slate-600 space-y-2">
              <p class="m-0">Usulan <strong>${escHtml(res && res.jenis_usulan ? res.jenis_usulan : usulanModeAktif)}</strong> Anda telah tercatat dengan nomor registrasi <strong class="font-mono text-blue-700">${escHtml(res && res.id ? res.id : 'USL')}</strong>.</p>
              <p class="m-0">Petugas Desa Tegalsari akan memeriksa kesesuaian bukti KK/KTP Anda. Anda dapat memantau perkembangannya di tab <strong>Cek Status</strong>.</p>
            </div>
          `,
          confirmButtonText: 'Pantau di Cek Status',
          confirmButtonColor: '#2563eb'
        }).then(function () {
          renderFormUsulanWarga(usulanModeAktif);
          window.switchTabWarga('status');
          const statusInput = document.getElementById('statusCariNik');
          if (statusInput) {
            statusInput.value = nik;
            if (typeof window.cariStatusPermintaanWarga === 'function') {
              window.cariStatusPermintaanWarga();
            }
          }
        });
      })
      .catch(function (err) {
        loadingActive = false;
        Swal.close();
        Swal.fire({ icon: 'error', title: 'Gagal Mengirim Usulan', text: err.message });
      });
  };

  // =========================================================================
  // 3. AUTO-INJECT TOMBOL PINTASAN DI HASIL CEK NIK PORTAL WARGA & CEK STATUS
  // =========================================================================
  function pasangObserverPortalWarga() {
    const verifBox = document.getElementById('wargaDetailVerifikasi');
    if (verifBox && !verifBox.dataset.usulanObs) {
      verifBox.dataset.usulanObs = '1';
      const obs = new MutationObserver(function () {
        if (verifBox.querySelector('.btn-shortcut-usulan-warga')) return;
        const nikVal = (document.getElementById('wargaNik') && document.getElementById('wargaNik').value.replace(/\D/g, '').trim()) || '';

        if (verifBox.textContent.includes('NIK Tidak Terdaftar')) {
          const wrap = verifBox.firstElementChild;
          if (wrap) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn-shortcut-usulan-warga w-full md:w-auto shrink-0 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-5 rounded-xl flex items-center justify-center gap-2 shadow-lg text-xs border-0 cursor-pointer';
            btn.innerHTML = '<i class="fas fa-user-plus text-sm"></i><span>Usulkan Tambah Data Baru</span>';
            btn.onclick = function () { window.bukaFormUsulanDariWarga('Tambah Baru', nikVal, null); };
            wrap.appendChild(btn);
          }
        } else if (typeof wargaDataPenduduk !== 'undefined' && wargaDataPenduduk && wargaDataPenduduk.nik) {
          const holder = document.createElement('div');
          holder.className = 'btn-shortcut-usulan-warga mt-2.5 flex justify-end';
          holder.innerHTML = `
            <button type="button" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold cursor-pointer">
              <i class="fas fa-user-edit text-amber-600"></i>
              <span>Ada data kependudukan yang salah? Ajukan Perbaikan Data</span>
            </button>
          `;
          holder.querySelector('button').onclick = function () {
            window.bukaFormUsulanDariWarga('Perbaikan Data', wargaDataPenduduk.nik, wargaDataPenduduk);
          };
          verifBox.appendChild(holder);
        }
      });
      obs.observe(verifBox, { childList: true, subtree: true });
    }
  }

  // Wrap cariStatusPermintaanWarga agar sekaligus menampilkan status Usulan Data Penduduk
  const _origCariStatusWarga = window.cariStatusPermintaanWarga;
  if (typeof _origCariStatusWarga === 'function') {
    window.cariStatusPermintaanWarga = function () {
      const res = _origCariStatusWarga.apply(this, arguments);
      const nikInput = document.getElementById('statusCariNik');
      const nik = nikInput ? nikInput.value.replace(/\D/g, '').trim() : '';
      if (nik.length === 16) {
        setTimeout(function () { muatStatusUsulanDiPortalWarga(nik); }, 350);
      }
      return res;
    };
  }

  function muatStatusUsulanDiPortalWarga(nik) {
    const area = document.getElementById('statusResultArea');
    if (!area) return;
    amankanPanggilanGAS('getUsulanPendudukByNik', nik)
      .then(function (list) {
        if (!Array.isArray(list) || list.length === 0) return;
        const oldBox = document.getElementById('statusUsulanPendudukBox');
        if (oldBox) oldBox.remove();

        const box = document.createElement('div');
        box.id = 'statusUsulanPendudukBox';
        box.className = 'mt-5 space-y-3';
        const cardsHtml = list.slice().reverse().map(u => {
          let badgeCls = 'bg-amber-100 text-amber-800 border-amber-200';
          let badgeIcon = 'fa-hourglass-half';
          if (u.status === 'Disetujui') {
            badgeCls = 'bg-emerald-100 text-emerald-800 border-emerald-200';
            badgeIcon = 'fa-check-circle';
          } else if (u.status === 'Ditolak') {
            badgeCls = 'bg-red-100 text-red-800 border-red-200';
            badgeIcon = 'fa-times-circle';
          }
          return `
            <div class="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-2">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span class="text-[10px] font-mono font-bold text-slate-400">${escHtml(u.id)} • ${escHtml(u.tanggal)}</span>
                  <div class="text-xs sm:text-sm font-extrabold text-slate-900">${escHtml(u.jenis_usulan)} — ${escHtml(u.nama)}</div>
                </div>
                <span class="px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase inline-flex items-center gap-1 ${badgeCls}">
                  <i class="fas ${badgeIcon}"></i>${escHtml(u.status)}
                </span>
              </div>
              ${u.catatan_petugas ? `
                <div class="p-2.5 rounded-xl text-xs ${u.status === 'Ditolak' ? 'bg-red-50 border border-red-200 text-red-800' : 'bg-emerald-50 border border-emerald-200 text-emerald-800'}">
                  <strong class="block text-[10.5px] uppercase mb-0.5">Catatan Petugas Desa:</strong>
                  <span class="break-words">${escHtml(u.catatan_petugas)}</span>
                </div>
              ` : ''}
              ${u.status === 'Ditolak' ? `
                <div class="flex justify-end">
                  <button type="button" onclick="bukaFormUsulanDariWarga('${escHtml(u.jenis_usulan)}', '${escHtml(u.nik)}')" class="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold border-0 cursor-pointer">
                    <i class="fas fa-redo mr-1"></i>Ajukan Ulang Usulan Data
                  </button>
                </div>
              ` : ''}
            </div>
          `;
        }).join('');

        box.innerHTML = `
          <div class="flex items-center gap-2 pt-2 border-t border-slate-200">
            <span class="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-600 inline-flex items-center justify-center text-xs"><i class="fas fa-user-check"></i></span>
            <h4 class="text-xs sm:text-sm font-extrabold text-slate-800 m-0">Riwayat Usulan Perbaikan / Pendaftaran Data Penduduk</h4>
          </div>
          ${cardsHtml}
        `;
        area.appendChild(box);
      })
      .catch(function () {});
  }

  // =========================================================================
  // 4. PANEL ADMIN: VERIFIKASI USULAN DATA WARGA (PERBANDINGAN LAMA vs BARU)
  // =========================================================================
  function updateBadgeUsulanSidebar(count) {
    const el = document.getElementById('sidebarBadgeUsulanPenduduk');
    if (!el) return;
    const n = parseInt(count, 10) || 0;
    if (n > 0) {
      el.innerText = n > 99 ? '99+' : String(n);
      el.style.display = 'inline-block';
    } else {
      el.style.display = 'none';
    }
  }

  window.segarkanBadgeUsulanPenduduk = function () {
    const mainApp = document.getElementById('mainApp');
    if (!mainApp || mainApp.style.display === 'none') return;
    amankanPanggilanGAS('getUsulanPenduduk')
      .then(function (list) {
        const arr = Array.isArray(list) ? list : [];
        dataUsulanAdminGlobal = arr;
        const menunggu = arr.filter(x => x.status === 'Menunggu').length;
        updateBadgeUsulanSidebar(menunggu);
      })
      .catch(function () {});
  };

  window.loadUsulanPenduduk = function (forceRefresh) {
    if (typeof setActiveNav === 'function') {
      setActiveNav('nav-usulan-penduduk');
    }
    const bcCat = document.getElementById('breadcrumbCategory');
    const bcPage = document.getElementById('breadcrumbCurrentPage');
    if (bcCat) bcCat.innerText = 'Utama';
    if (bcPage) bcPage.innerText = 'Verifikasi Usulan Data Warga';

    const content = document.getElementById('content');
    if (!content) return;

    content.innerHTML = `
      <div class="card border border-slate-200 fade-in">
        <div class="card-header bg-white border-b border-slate-200 py-4 px-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 shadow-sm">
              <i class="fas fa-user-check text-lg"></i>
            </div>
            <div>
              <h3 class="card-title text-base sm:text-lg font-extrabold text-slate-900 m-0">Verifikasi Usulan Data Penduduk Mandiri</h3>
              <p class="text-xs text-slate-500 mt-0.5 mb-0">Bandingkan data lama vs usulan baru warga dengan bukti KK/KTP sebelum diterapkan ke database utama.</p>
            </div>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            <span id="badgeUsulanMenungguCount" class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-extrabold">0 Menunggu</span>
            <button type="button" onclick="muatDaftarUsulanAdmin(true)" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <i class="fas fa-sync-alt text-[11px]"></i><span>Segarkan</span>
            </button>
          </div>
        </div>

        <div class="card-body p-4 sm:p-5 space-y-4">
          <!-- Toolbar Filter Chips & Search -->
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div class="flex flex-wrap gap-1.5" id="usulanFilterChips">
              <button type="button" onclick="setFilterUsulanAdmin('Semua')" data-filter="Semua" class="usl-chip px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer bg-blue-600 text-white border-blue-600">Semua</button>
              <button type="button" onclick="setFilterUsulanAdmin('Menunggu')" data-filter="Menunggu" class="usl-chip px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer bg-white text-slate-600 border-slate-200">Menunggu</button>
              <button type="button" onclick="setFilterUsulanAdmin('Disetujui')" data-filter="Disetujui" class="usl-chip px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer bg-white text-slate-600 border-slate-200">Disetujui</button>
              <button type="button" onclick="setFilterUsulanAdmin('Ditolak')" data-filter="Ditolak" class="usl-chip px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer bg-white text-slate-600 border-slate-200">Ditolak</button>
            </div>
            <div class="relative w-full md:w-72">
              <i class="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
              <input type="text" id="searchUsulanAdmin" oninput="renderDaftarUsulanAdmin()" placeholder="Cari NIK, nama, atau ID usulan..." class="form-control !pl-9 rounded-xl text-xs w-full">
            </div>
          </div>

          <!-- Daftar Usulan -->
          <div id="daftarUsulanAdminContainer" class="space-y-3">
            <div class="py-12 text-center text-xs text-slate-400">
              <i class="fas fa-circle-notch fa-spin mr-1.5 text-blue-600"></i>Memuat daftar usulan data warga...
            </div>
          </div>
        </div>
      </div>
    `;

    filterStatusUsulanAdmin = 'Semua';
    muatDaftarUsulanAdmin(Boolean(forceRefresh));
  };

  window.setFilterUsulanAdmin = function (status) {
    filterStatusUsulanAdmin = status;
    document.querySelectorAll('#usulanFilterChips .usl-chip').forEach(btn => {
      const active = btn.getAttribute('data-filter') === status;
      btn.className = active
        ? 'usl-chip px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer bg-blue-600 text-white border-blue-600'
        : 'usl-chip px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer bg-white text-slate-600 border-slate-200';
    });
    renderDaftarUsulanAdmin();
  };

  window.muatDaftarUsulanAdmin = function (forceRefresh) {
    if (forceRefresh && typeof API_CACHE !== 'undefined' && typeof API_CACHE.invalidateQuery === 'function') {
      API_CACHE.invalidateQuery('getUsulanPenduduk');
    }
    amankanPanggilanGAS('getUsulanPenduduk')
      .then(function (list) {
        dataUsulanAdminGlobal = Array.isArray(list) ? list : [];
        const jmlMenunggu = dataUsulanAdminGlobal.filter(x => x.status === 'Menunggu').length;
        updateBadgeUsulanSidebar(jmlMenunggu);
        const badge = document.getElementById('badgeUsulanMenungguCount');
        if (badge) badge.innerText = `${jmlMenunggu} Menunggu`;
        renderDaftarUsulanAdmin();
      })
      .catch(function (err) {
        const box = document.getElementById('daftarUsulanAdminContainer');
        if (box) {
          box.innerHTML = `<div class="p-6 text-center text-xs text-red-600 bg-red-50 border border-red-200 rounded-2xl font-semibold">Gagal memuat data usulan: ${escHtml(err.message)}</div>`;
        }
      });
  };

  function hitungDaftarPerubahan(lama, baru) {
    const diffs = [];
    FIELD_META.forEach(f => {
      const oldV = String((lama && lama[f.key]) || '').trim();
      const newV = String((baru && baru[f.key]) || '').trim();
      if (oldV !== newV) {
        diffs.push({ label: f.label, key: f.key, oldV: oldV || '-', newV: newV || '-' });
      }
    });
    return diffs;
  }

  window.renderDaftarUsulanAdmin = function () {
    const box = document.getElementById('daftarUsulanAdminContainer');
    if (!box) return;

    const q = ((document.getElementById('searchUsulanAdmin') && document.getElementById('searchUsulanAdmin').value) || '').toLowerCase().trim();
    const filtered = dataUsulanAdminGlobal.slice().reverse().filter(u => {
      if (filterStatusUsulanAdmin !== 'Semua' && u.status !== filterStatusUsulanAdmin) return false;
      if (!q) return true;
      return (u.nik && u.nik.toLowerCase().includes(q)) ||
        (u.nama && u.nama.toLowerCase().includes(q)) ||
        (u.id && u.id.toLowerCase().includes(q)) ||
        (u.jenis_usulan && u.jenis_usulan.toLowerCase().includes(q));
    });

    if (filtered.length === 0) {
      box.innerHTML = `
        <div class="py-12 text-center text-slate-400 text-xs bg-slate-50/70 rounded-2xl border border-dashed border-slate-200">
          <i class="fas fa-inbox text-3xl mb-2 block text-slate-300"></i>
          <span>Belum ada usulan data penduduk pada filter ini.</span>
        </div>
      `;
      return;
    }

    box.innerHTML = filtered.map(u => {
      const isPerbaikan = u.jenis_usulan === 'Perbaikan Data';
      const diffs = isPerbaikan ? hitungDaftarPerubahan(u.data_lama, u.data_usulan) : [];
      let statusPill = '<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-extrabold uppercase">Menunggu</span>';
      let accentBorder = 'border-l-4 border-l-amber-400';
      if (u.status === 'Disetujui') {
        statusPill = '<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold uppercase">Disetujui</span>';
        accentBorder = 'border-l-4 border-l-emerald-500';
      } else if (u.status === 'Ditolak') {
        statusPill = '<span class="px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200 text-[10px] font-extrabold uppercase">Ditolak</span>';
        accentBorder = 'border-l-4 border-l-red-500';
      }

      const isPdfBukti = u.bukti_url && (u.bukti_url.toLowerCase().includes('.pdf') || u.bukti_url.includes('application/pdf'));
      const buktiBtn = u.bukti_url
        ? (isPdfBukti
            ? `<a href="${escHtml(u.bukti_url)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold inline-flex items-center gap-1 no-underline"><i class="fas fa-file-pdf"></i> PDF KK/KTP</a>`
            : `<button type="button" onclick="lihatFotoBesar('${escHtml(u.bukti_url)}', 'Bukti KK / KTP — ${escHtml(u.nama)}')" class="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"><i class="fas fa-id-card"></i> Lihat Bukti KK/KTP</button>`)
        : '';

      const diffPreviewHtml = isPerbaikan
        ? (diffs.length > 0
            ? `<div class="flex flex-wrap gap-1.5 pt-1">
                 ${diffs.slice(0, 5).map(df => `
                   <span class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200/80 text-[10.5px] text-slate-700">
                     <strong class="text-slate-800">${escHtml(df.label)}:</strong>
                     <span class="line-through text-rose-500">${escHtml(df.oldV)}</span>
                     <i class="fas fa-arrow-right text-[9px] text-slate-400"></i>
                     <strong class="text-emerald-700">${escHtml(df.newV)}</strong>
                   </span>
                 `).join('')}
                 ${diffs.length > 5 ? `<span class="text-[10.5px] font-bold text-blue-600 self-center">+${diffs.length - 5} kolom lainnya</span>` : ''}
               </div>`
            : `<div class="text-[11px] text-slate-400 italic">Tidak terdeteksi perubahan kolom dibandingkan data lama.</div>`)
        : `<div class="text-[11px] text-slate-600">Calon warga baru — No. KK: <strong class="font-mono">${escHtml((u.data_usulan && u.data_usulan.no_kk) || '-')}</strong> • Alamat: <strong>${escHtml((u.data_usulan && u.data_usulan.alamat) || '-')} (RT ${escHtml((u.data_usulan && u.data_usulan.rt) || '-')}/RW ${escHtml((u.data_usulan && u.data_usulan.rw) || '-')})</strong></div>`;

      const waApprovedMsg = `Halo Bapak/Ibu ${u.nama}, usulan ${u.jenis_usulan} kependudukan Anda (NIK ${u.nik}, Reg ${u.id}) telah DISETUJUI dan aktif di database Pemerintah Desa Tegalsari. Kini Anda sudah dapat mengajukan layanan surat mandiri di Portal Warga. Terima kasih.`;
      const waRejectedMsg = `Halo Bapak/Ibu ${u.nama}, mohon maaf usulan ${u.jenis_usulan} kependudukan Anda (NIK ${u.nik}, Reg ${u.id}) belum dapat disetujui dengan alasan: "${u.catatan_petugas || 'Bukti dokumen belum sesuai'}". Silakan perbaiki dan ajukan ulang melalui Portal Mandiri Desa Tegalsari.`;

      let aksiHtml = '';
      if (u.status === 'Menunggu') {
        aksiHtml = `
          <button type="button" onclick="bukaModalVerifikasiUsulan('${escHtml(u.id)}')" class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-sm border-0 cursor-pointer">
            <i class="fas fa-balance-scale"></i><span>Periksa & Setujui</span>
          </button>
          <button type="button" onclick="konfirmasiTolakUsulanAdmin('${escHtml(u.id)}')" class="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
            <i class="fas fa-times-circle"></i><span>Tolak</span>
          </button>
        `;
      } else if (u.status === 'Disetujui') {
        const waUrl = buildWaLink(u.kontak, waApprovedMsg);
        aksiHtml = `
          <button type="button" onclick="bukaModalVerifikasiUsulan('${escHtml(u.id)}')" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer">
            <i class="fas fa-eye mr-1"></i>Detail
          </button>
          ${waUrl ? `<a href="${escHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-sm no-underline"><i class="fab fa-whatsapp"></i><span>Kabar WA (Manual)</span></a>` : ''}
        `;
      } else {
        const waUrl = buildWaLink(u.kontak, waRejectedMsg);
        aksiHtml = `
          <button type="button" onclick="bukaModalVerifikasiUsulan('${escHtml(u.id)}')" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold border border-slate-200 cursor-pointer">
            <i class="fas fa-eye mr-1"></i>Detail
          </button>
          ${waUrl ? `<a href="${escHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shadow-sm no-underline"><i class="fab fa-whatsapp"></i><span>WA Revisi</span></a>` : ''}
        `;
      }

      return `
        <div class="bg-white border border-slate-200 ${accentBorder} rounded-2xl p-4 shadow-sm space-y-2.5">
          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
            <div class="space-y-1 min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${isPerbaikan ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-purple-50 text-purple-700 border border-purple-200'}">${escHtml(u.jenis_usulan)}</span>
                <span class="text-[10.5px] font-mono font-bold text-slate-400">${escHtml(u.id)}</span>
                <span class="text-[10.5px] text-slate-400">• ${escHtml(u.tanggal)}</span>
                ${statusPill}
              </div>
              <div class="text-sm font-extrabold text-slate-900">${escHtml(u.nama)} <span class="font-mono text-xs font-semibold text-slate-500 ml-1">(${escHtml(u.nik)})</span></div>
              <div class="text-[11px] text-slate-500 flex items-center gap-3 flex-wrap">
                <span><i class="fab fa-whatsapp text-emerald-500 mr-1"></i><strong class="font-mono text-slate-700">${escHtml(u.kontak || '-')}</strong></span>
                ${u.catatan_warga ? `<span class="italic text-slate-600"><i class="fas fa-comment-alt text-slate-400 mr-1"></i>"${escHtml(u.catatan_warga)}"</span>` : ''}
              </div>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap shrink-0">
              ${buktiBtn}
              ${aksiHtml}
            </div>
          </div>

          ${diffPreviewHtml}

          ${u.status === 'Ditolak' && u.catatan_petugas ? `
            <div class="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 break-words">
              <strong>Alasan Penolakan:</strong> ${escHtml(u.catatan_petugas)}
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  };

  // Modal Perbandingan Lengkap: Data Lama vs Usulan Baru (Bisa Dirapikan Petugas)
  window.bukaModalVerifikasiUsulan = function (usulanId) {
    const u = dataUsulanAdminGlobal.find(x => String(x.id) === String(usulanId));
    if (!u) return;

    const isPerbaikan = u.jenis_usulan === 'Perbaikan Data';
    const isReadOnly = u.status !== 'Menunggu';
    const lama = u.data_lama || {};
    const baru = u.data_usulan || {};
    const isPdfBukti = u.bukti_url && (u.bukti_url.toLowerCase().includes('.pdf') || u.bukti_url.includes('application/pdf'));

    const rowsHtml = FIELD_META.map(f => {
      const oldV = String(lama[f.key] || '').trim();
      const newV = String(baru[f.key] || '').trim();
      const changed = isPerbaikan && oldV !== newV;
      const inputVal = f.key === 'tanggal_lahir' ? toInputDateSafe(newV) : newV;
      const inputType = f.key === 'tanggal_lahir' ? 'date' : 'text';
      const roAttr = (isReadOnly || f.key === 'nik') ? 'readonly' : '';
      let fieldInputHtml = '';
      if (f.key === 'alamat') {
        const normDusun = normalizeDusunTegalsari(newV);
        fieldInputHtml = `
          <select id="verif_usl_alamat" ${isReadOnly ? 'disabled' : ''} class="form-control form-control-sm rounded-lg text-xs font-semibold ${changed ? 'border-emerald-400 bg-emerald-50/40' : ''} ${isReadOnly ? 'bg-slate-100' : ''}">
            <option value="">-- Pilih Dusun --</option>
            ${DUSUN_OPTIONS.map(dName => `<option value="${dName}" ${normDusun === dName ? 'selected' : ''}>${dName}</option>`).join('')}
          </select>
        `;
      } else {
        fieldInputHtml = `
          <input type="${inputType}" id="verif_usl_${f.key}" value="${escHtml(inputVal)}" ${roAttr}
            class="form-control form-control-sm rounded-lg text-xs font-semibold ${changed ? 'border-emerald-400 bg-emerald-50/40' : ''} ${(isReadOnly || f.key === 'nik') ? 'bg-slate-100' : ''}">
        `;
      }

      return `
        <tr class="${changed ? 'bg-amber-50/80' : ''}">
          <td class="py-2 px-3 text-[11px] font-bold text-slate-700 align-middle" style="white-space: normal !important; width: 24%;">
            ${escHtml(f.label)}
            ${changed ? '<span class="ml-1 px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 text-[9px] font-extrabold">UBAH</span>' : ''}
          </td>
          ${isPerbaikan ? `
            <td class="py-2 px-3 text-xs align-middle ${changed ? 'text-rose-600 line-through font-semibold' : 'text-slate-500'}" style="white-space: normal !important; width: 32%;">
              ${escHtml(oldV || '-')}
            </td>
          ` : ''}
          <td class="py-2 px-3 align-middle" style="white-space: normal !important;">
            ${fieldInputHtml}
          </td>
        </tr>
      `;
    }).join('');

    const modalHtml = `
      <div class="modal fade" id="modalVerifikasiUsulanPenduduk" tabindex="-1" role="dialog" aria-hidden="true">
        <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable" role="document">
          <div class="modal-content rounded-2xl border-0 shadow-2xl overflow-hidden">
            <div class="modal-header ${isPerbaikan ? 'bg-blue-600' : 'bg-emerald-600'} text-white p-4">
              <div>
                <span class="px-2 py-0.5 rounded-full bg-white/20 text-[9.5px] font-extrabold uppercase tracking-wider">${escHtml(u.id)} • ${escHtml(u.jenis_usulan)}</span>
                <h5 class="modal-title font-extrabold text-base mt-1 flex items-center gap-2">
                  <i class="fas fa-balance-scale"></i>
                  <span>${isPerbaikan ? 'Perbandingan Data Lama vs Usulan Baru' : 'Verifikasi Calon Data Penduduk Baru'}</span>
                </h5>
              </div>
              <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal"><span>&times;</span></button>
            </div>
            <div class="modal-body p-4 sm:p-5 bg-slate-50 space-y-4">
              <div class="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="text-xs text-slate-600 space-y-0.5">
                  <div>Pemohon: <strong class="text-slate-900">${escHtml(u.nama)}</strong> (<span class="font-mono font-bold">${escHtml(u.nik)}</span>) • WA: <strong class="font-mono text-emerald-700">${escHtml(u.kontak || '-')}</strong></div>
                  ${u.catatan_warga ? `<div class="italic text-slate-500">Catatan Warga: "${escHtml(u.catatan_warga)}"</div>` : ''}
                </div>
                ${u.bukti_url ? (isPdfBukti
                  ? `<a href="${escHtml(u.bukti_url)}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 no-underline"><i class="fas fa-file-pdf"></i> Buka PDF Bukti KK/KTP</a>`
                  : `<button type="button" onclick="lihatFotoBesar('${escHtml(u.bukti_url)}', 'Bukti KK / KTP — ${escHtml(u.nama)}')" class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 border-0 cursor-pointer"><i class="fas fa-id-card"></i> Buka Foto Bukti KK/KTP</button>`)
                : ''}
              </div>

              ${!isReadOnly ? `
                <div class="text-[11px] text-slate-600 bg-blue-50 border border-blue-200 rounded-xl px-3.5 py-2">
                  <i class="fas fa-magic text-blue-600 mr-1"></i>
                  Petugas dapat langsung <strong>merapikan ejaan / huruf kapital</strong> pada kolom Usulan Baru di bawah ini sebelum menekan tombol <strong>Setujui & Terapkan</strong>.
                </div>
              ` : ''}

              <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div class="table-responsive">
                  <table class="table table-sm mb-0">
                    <thead class="bg-slate-100">
                      <tr>
                        <th class="text-[10.5px] font-extrabold text-slate-600 uppercase py-2.5 px-3">Kolom Data</th>
                        ${isPerbaikan ? '<th class="text-[10.5px] font-extrabold text-rose-600 uppercase py-2.5 px-3">Data Lama (Database)</th>' : ''}
                        <th class="text-[10.5px] font-extrabold text-emerald-700 uppercase py-2.5 px-3">Usulan Baru (Diterapkan)</th>
                      </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                  </table>
                </div>
              </div>
            </div>
            <div class="modal-footer bg-white p-4 flex flex-wrap justify-between items-center gap-2 border-t border-slate-200">
              <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs py-2.5 px-4 rounded-xl border-0 cursor-pointer" data-dismiss="modal">Tutup</button>
              ${!isReadOnly ? `
                <div class="flex items-center gap-2 flex-wrap">
                  <button type="button" onclick="$('#modalVerifikasiUsulanPenduduk').modal('hide'); konfirmasiTolakUsulanAdmin('${escHtml(u.id)}')" class="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-xs py-2.5 px-4 rounded-xl cursor-pointer">
                    <i class="fas fa-times-circle mr-1"></i>Tolak Usulan
                  </button>
                  <button type="button" onclick="prosesSetujuiUsulanAdmin('${escHtml(u.id)}')" class="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs py-2.5 px-5 rounded-xl shadow-md border-0 cursor-pointer inline-flex items-center gap-1.5">
                    <i class="fas fa-check-circle"></i><span>Setujui & Terapkan ke Database</span>
                  </button>
                </div>
              ` : ''}
            </div>
          </div>
        </div>
      </div>
    `;

    const container = document.getElementById('modalContainer');
    if (container) {
      container.innerHTML = modalHtml;
      if (typeof $ !== 'undefined') $('#modalVerifikasiUsulanPenduduk').modal('show');
    }
  };

  window.prosesSetujuiUsulanAdmin = function (usulanId) {
    const edited = {};
    FIELD_META.forEach(f => {
      const el = document.getElementById('verif_usl_' + f.key);
      if (el) edited[f.key] = el.value.trim();
    });

    let loadingActive = true;
    Swal.fire({
      title: 'Menerapkan Data Penduduk...',
      text: 'Menyimpan perubahan ke sheet Penduduk utama',
      allowOutsideClick: false,
      didOpen: () => { if (loadingActive) Swal.showLoading(); }
    });

    amankanPanggilanGAS('setujuiUsulanPenduduk', usulanId, edited, 'Disetujui dan diterapkan oleh petugas desa.')
      .then(function (res) {
        loadingActive = false;
        Swal.close();
        if (typeof $ !== 'undefined') $('#modalVerifikasiUsulanPenduduk').modal('hide');
        if (typeof dataPendudukGlobal !== 'undefined') dataPendudukGlobal = [];
        muatDaftarUsulanAdmin(true);

        const waMsg = `Halo Bapak/Ibu ${(res && res.nama) || edited.nama}, usulan ${(res && res.jenis_usulan) || 'pembaruan data'} kependudukan Anda (NIK ${(res && res.nik) || edited.nik}) telah DISETUJUI dan aktif di database Pemerintah Desa Tegalsari. Kini Anda sudah dapat mengajukan layanan surat mandiri di Portal Warga. Terima kasih.`;
        const waUrl = buildWaLink(res && res.kontak, waMsg);

        Swal.fire({
          icon: 'success',
          title: 'Usulan Disetujui & Diterapkan!',
          html: `
            <p class="text-xs text-slate-600 m-0">Data kependudukan atas nama <strong>${escHtml((res && res.nama) || edited.nama)}</strong> telah diperbarui di database utama.</p>
          `,
          showCancelButton: Boolean(waUrl),
          confirmButtonText: waUrl ? '<i class="fab fa-whatsapp mr-1"></i> Kabari Warga via WA (Manual)' : 'Tutup',
          cancelButtonText: 'Tutup',
          confirmButtonColor: waUrl ? '#059669' : '#2563eb'
        }).then(function (r) {
          if (r.isConfirmed && waUrl) {
            window.open(waUrl, '_blank', 'noopener,noreferrer');
          }
        });
      })
      .catch(function (err) {
        loadingActive = false;
        Swal.close();
        Swal.fire({ icon: 'error', title: 'Gagal Menyetujui', text: err.message });
      });
  };

  window.konfirmasiTolakUsulanAdmin = function (usulanId) {
    const u = dataUsulanAdminGlobal.find(x => String(x.id) === String(usulanId));
    Swal.fire({
      icon: 'warning',
      title: 'Tolak Usulan Data Warga?',
      html: `
        <p class="text-xs text-slate-600 mb-2">Tuliskan alasan penolakan untuk <strong>${escHtml(u ? u.nama : usulanId)}</strong> agar warga tahu apa yang perlu diperbaiki:</p>
        <textarea id="inputAlasanTolakUsulan" rows="3" class="form-control rounded-xl text-xs" placeholder="Contoh: Foto KK buram / tidak terbaca, mohon unggah ulang foto KK asli dengan pencahayaan jelas."></textarea>
      `,
      showCancelButton: true,
      confirmButtonText: 'Tolak Usulan',
      cancelButtonText: 'Batal',
      confirmButtonColor: '#dc2626',
      preConfirm: () => {
        const val = (document.getElementById('inputAlasanTolakUsulan') && document.getElementById('inputAlasanTolakUsulan').value.trim()) || '';
        if (!val) {
          Swal.showValidationMessage('Alasan penolakan wajib diisi.');
          return false;
        }
        return val;
      }
    }).then(function (res) {
      if (!res.isConfirmed) return;
      const alasan = res.value;
      let loadingActive = true;
      Swal.fire({
        title: 'Menyimpan Penolakan...',
        allowOutsideClick: false,
        didOpen: () => { if (loadingActive) Swal.showLoading(); }
      });

      amankanPanggilanGAS('tolakUsulanPenduduk', usulanId, alasan)
        .then(function (out) {
          loadingActive = false;
          Swal.close();
          muatDaftarUsulanAdmin(true);

          const waMsg = `Halo Bapak/Ibu ${(out && out.nama) || (u && u.nama) || ''}, mohon maaf usulan ${(out && out.jenis_usulan) || 'data penduduk'} Anda (NIK ${(out && out.nik) || (u && u.nik) || ''}) belum dapat disetujui dengan alasan: "${alasan}". Silakan perbaiki dan ajukan ulang melalui Portal Mandiri Desa Tegalsari.`;
          const waUrl = buildWaLink((out && out.kontak) || (u && u.kontak), waMsg);

          Swal.fire({
            icon: 'info',
            title: 'Usulan Ditolak',
            text: 'Status usulan telah diperbarui menjadi Ditolak.',
            showCancelButton: Boolean(waUrl),
            confirmButtonText: waUrl ? '<i class="fab fa-whatsapp mr-1"></i> Kirim Alasan via WA (Manual)' : 'Tutup',
            cancelButtonText: 'Tutup',
            confirmButtonColor: '#059669'
          }).then(function (r2) {
            if (r2.isConfirmed && waUrl) {
              window.open(waUrl, '_blank', 'noopener,noreferrer');
            }
          });
        })
        .catch(function (err) {
          loadingActive = false;
          Swal.close();
          Swal.fire({ icon: 'error', title: 'Gagal Menolak', text: err.message });
        });
    });
  };

  // Inisialisasi observer Portal Warga & refresh badge Usulan saat Dashboard Admin terbuka
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', pasangObserverPortalWarga);
  } else {
    pasangObserverPortalWarga();
  }

  const _origLoadDashboardForUsulan = window.loadDashboard;
  if (typeof _origLoadDashboardForUsulan === 'function') {
    window.loadDashboard = function () {
      const r = _origLoadDashboardForUsulan.apply(this, arguments);
      setTimeout(function () { window.segarkanBadgeUsulanPenduduk(); }, 600);
      return r;
    };
  }
})();
