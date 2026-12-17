    let dataPendudukFiltered = [];
    let dataPendudukGlobal = [];
    let dataLogsGlobal = [];
    let currentPage = 1;
    const perPage = 10;
    let currentUserRole = '';
    let tempUploadedTemplateId = null;
    let tempLoginUsername = '';
    let currentCitizenData = null;
    let currentSelectedTemplate = null;
    let currentTemplateRawText = "";
    let currentTemplatesGlobal = [];
    let previewDebounceTimer = null;
    let previewRequestSeq = 0;

    // Global variables for live chat
    let lastChatTimestamp = 0;
    let chatPollInterval = null;
    let isChatOpen = false;
    let unreadChatCount = 0;
    let activeChatTarget = 'Semua';
    let allChatMessagesArray = [];
    let unreadCountsByChannel = {};

    // Global variables for citizen camera capture
    let wargaStream = null;
    let wargaCapturedPhotoBase64 = '';
    let wargaKtpBase64 = '';

    function formatTanggalIndonesia(date) {
      if (!date) return "";
      const d = new Date(date);
      if (isNaN(d.getTime())) return "";
      
      const bulan = [
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember"
      ];
      
      const tgl = d.getDate();
      const bln = bulan[d.getMonth()];
      const thn = d.getFullYear();
      
      return `${tgl} ${bln} ${thn}`;
    }

    function escJS(str) {
      if (!str) return '';
      return str.toString()
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '\\"')
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '\\r');
    }
    window.escJS = escJS;

    // ========================================================
    // HELPER ANIMASI: COUNTING NUMBER, SKELETON SHIMMER & CONFETTI
    // ========================================================
    function animateCountUp(elOrId, targetValue, suffix = '', duration = 750) {
      const el = typeof elOrId === 'string' ? document.getElementById(elOrId) : elOrId;
      if (!el) return;
      const finalNum = parseInt(targetValue, 10) || 0;
      if (finalNum <= 0) {
        el.innerText = '0' + suffix;
        return;
      }
      const startTime = performance.now();
      function step(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const easeOut = 1 - Math.pow(1 - progress, 4);
        const current = Math.round(finalNum * easeOut);
        el.innerText = current.toLocaleString('id-ID') + suffix;
        if (progress < 1) {
          requestAnimationFrame(step);
        } else {
          el.innerText = finalNum.toLocaleString('id-ID') + suffix;
        }
      }
      requestAnimationFrame(step);
    }

    function buatSkeletonTabelHtml(colSpan = 5, labelText = 'Memuat data dari server...') {
      return `
        <tr>
          <td colspan="${colSpan}" class="p-5">
            <div class="space-y-3 max-w-3xl mx-auto">
              <div class="flex items-center justify-center gap-2 text-xs font-semibold text-blue-600 mb-2">
                <div class="inline-block animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent"></div>
                <span>${labelText}</span>
              </div>
              <div class="grid grid-cols-12 gap-3 items-center">
                <div class="col-span-1 h-4 skeleton-shimmer"></div>
                <div class="col-span-4 h-4 skeleton-shimmer"></div>
                <div class="col-span-4 h-4 skeleton-shimmer"></div>
                <div class="col-span-3 h-4 skeleton-shimmer"></div>
              </div>
              <div class="grid grid-cols-12 gap-3 items-center opacity-80">
                <div class="col-span-1 h-4 skeleton-shimmer"></div>
                <div class="col-span-5 h-4 skeleton-shimmer"></div>
                <div class="col-span-3 h-4 skeleton-shimmer"></div>
                <div class="col-span-3 h-4 skeleton-shimmer"></div>
              </div>
              <div class="grid grid-cols-12 gap-3 items-center opacity-60">
                <div class="col-span-1 h-4 skeleton-shimmer"></div>
                <div class="col-span-3 h-4 skeleton-shimmer"></div>
                <div class="col-span-5 h-4 skeleton-shimmer"></div>
                <div class="col-span-3 h-4 skeleton-shimmer"></div>
              </div>
            </div>
          </td>
        </tr>
      `;
    }

    function luncurkanConfettiSukses() {
      const colors = ['#2563eb', '#10b981', '#f59e0b', '#6366f1', '#ec4899', '#06b6d4'];
      const count = 32;
      for (let i = 0; i < count; i++) {
        const piece = document.createElement('div');
        piece.className = 'agy-confetti-piece';
        const left = 30 + Math.random() * 40;
        const tx = (Math.random() - 0.5) * 320;
        const rot = (Math.random() - 0.5) * 720;
        piece.style.left = left + 'vw';
        piece.style.top = (25 + Math.random() * 15) + 'vh';
        piece.style.backgroundColor = colors[i % colors.length];
        piece.style.setProperty('--tx', tx + 'px');
        piece.style.setProperty('--rot', rot + 'deg');
        piece.style.animationDelay = (Math.random() * 0.15) + 's';
        document.body.appendChild(piece);
        setTimeout(() => {
          if (piece.parentNode) piece.parentNode.removeChild(piece);
        }, 1600);
      }
    }

    function hilangkanSplashLoader() {
      const loader = document.getElementById('app_splash_loader');
      if (loader) {
        loader.classList.add('opacity-0');
        setTimeout(() => {
          loader.style.display = 'none';
        }, 500);
      }
    }

    // ==========================================
    // MOCK LAYER APPS SCRIPT UNTUK PREVIEW LOKAL
    // ==========================================
    if (typeof google === 'undefined' || CONFIG.USE_MOCK_BACKEND) {
      console.warn("Aplikasi berjalan di luar lingkup Google Apps Script. Mode Demo diaktifkan.");

      // Bersihkan dan seed ulang agar data selalu segar saat testing
      localStorage.removeItem('mock_penduduk');
      localStorage.removeItem('mock_surat_selesai');
      localStorage.removeItem('mock_permintaan');
      localStorage.removeItem('mock_users');
      localStorage.removeItem('mock_templates');
      localStorage.removeItem('mock_nomorsurat');
      localStorage.removeItem('mock_pejabat');

      // Seeding database simulasi di LocalStorage
      if (!localStorage.getItem('mock_penduduk')) {
        localStorage.setItem('mock_penduduk', JSON.stringify([
          { "nik": "3201011234560001", "no_kk": "3201011234567890", "nama": "Ahmad Subarjo", "tempat_lahir": "Bogor", "tanggal_lahir": "1990-05-12", "jk": "Laki-Laki", "kewarganegaraan": "WNI", "agama": "Islam", "status": "Kawin", "pekerjaan": "Wiraswasta", "alamat": "Jl. Raya Bogor No. 12", "rt": "001", "rw": "002", "pendidikan": "D4 / S1", "status_warga": "Aktif" },
          { "nik": "3201011234560002", "no_kk": "3201011234567890", "nama": "Siti Aminah", "tempat_lahir": "Bandung", "tanggal_lahir": "1995-08-22", "jk": "Perempuan", "kewarganegaraan": "WNI", "agama": "Islam", "status": "Belum Kawin", "pekerjaan": "Karyawan Swasta", "alamat": "Gang Masjid No. 5", "rt": "002", "rw": "002", "pendidikan": "SMA", "status_warga": "Aktif" },
          { "nik": "3201019876540003", "no_kk": "3201019876541234", "nama": "Budi Hartono", "tempat_lahir": "Jakarta", "tanggal_lahir": "1988-11-30", "jk": "Laki-Laki", "kewarganegaraan": "WNI", "agama": "Kristen", "status": "Kawin", "pekerjaan": "PNS", "alamat": "Perumahan Asri Blok C", "rt": "003", "rw": "004", "pendidikan": "S2", "status_warga": "Aktif" }
        ]));
      }

      if (!localStorage.getItem('mock_surat_selesai')) {
        localStorage.setItem('mock_surat_selesai', JSON.stringify([
          { "tanggal": "29 Mei 2026", "nik": "3201011234560001", "nama": "Ahmad Subarjo", "jenis": "Surat Keterangan Usaha", "nomor": "400.10.5.2/1/429.523.01/2026", "file": "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf", "tte_status": "Belum TTE", "pejabat_kode": "PJ1", "reg_id": "REQ-ADM-1002" }
        ]));
      }

      if (!localStorage.getItem('mock_permintaan')) {
        localStorage.setItem('mock_permintaan', JSON.stringify([
          {
            "id": "REQ-MND-1001",
            "tanggal": "28 Mei 2026",
            "nik": "3201011234560002",
            "nama": "Siti Aminah",
            "jenis_surat": "Surat Keterangan Domisili",
            "kode_surat": "SKD",
            "kontak": "628129876543",
            "data_tambahan": { "KEPERLUAN": "Syarat Pendaftaran Beasiswa Pendidikan" },
            "status": "Menunggu",
            "file_pdf": ""
          },
          {
            "id": "REQ-ADM-1002",
            "tanggal": "29 Mei 2026",
            "nik": "3201011234560001",
            "nama": "Ahmad Subarjo",
            "jenis_surat": "Surat Keterangan Usaha",
            "kode_surat": "SKU",
            "kontak": "-",
            "data_tambahan": { "NAMA_USAHA": "Toko Berkah Utama", "ALAMAT_USAHA": "Jl. Raya Tegalsari No. 12" },
            "status": "Selesai",
            "file_pdf": "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"
          }
        ]));
      }

      if (!localStorage.getItem('mock_users')) {
        localStorage.setItem('mock_users', JSON.stringify([
          { "username": "admin", "password": "admin", "nama": "H. Mulyadi (Kades)", "role": "admin", "kontak": "081234567890", "totp_secret": "JBSWY3DPEHPK3PXP", "totp_verified": false, "otpauth_url": "otpauth://totp/Pemdes%20Tegalsari%3Aadmin?secret=JBSWY3DPEHPK3PXP&issuer=Pemdes%20Tegalsari&algorithm=SHA1&digits=6&period=30" },
          { "username": "staff", "password": "staff", "nama": "Rian Staff Desa", "role": "petugas", "kontak": "081298765432", "totp_secret": "KRSXG5CTMVRXEZLU", "totp_verified": true, "otpauth_url": "otpauth://totp/Pemdes%20Tegalsari%3Astaff?secret=KRSXG5CTMVRXEZLU&issuer=Pemdes%20Tegalsari&algorithm=SHA1&digits=6&period=30" }
        ]));
      }

      if (!localStorage.getItem('mock_templates')) {
        localStorage.setItem('mock_templates', JSON.stringify([
          { "kode": "SKD", "jenis": "Surat Keterangan Domisili", "template_id": "1eTQNw8KpwDAFp0KqA3bxTqDL06M09MSx_SAMPLE_ID", "fields": "KEPERLUAN", "kode_nomor": "400.10.02.02" },
          { "kode": "SKU", "jenis": "Surat Keterangan Usaha", "template_id": "1MQEiwmlSeu1QmBiBKPE-eQdnAYn1qKxi5zmNB7vKfyM", "fields": "NAMA_USAHA,ALAMAT_USAHA", "kode_nomor": "400.10.5.2" },
          { "kode": "SKW", "jenis": "Surat Keterangan Wali", "template_id": "1eTQNw8KpwDAFp0KqA3bxTqDL06M09MSx_SAMPLE_ID_2", "fields": "NAMA_WALI,NAMA_ANAK", "kode_nomor": "400.10.02.02" },
          { "kode": "SPN", "jenis": "Surat Pengantar Nikah", "template_id": "1eTQNw8KpwDAFp0KqA3bxTqDL06M09MSx_SKTM_ID", "fields": "NAMA_PASANGAN,MAS_KAWIN", "kode_nomor": "400.12.3.2" },
          { "kode": "SP_SKCK", "jenis": "Surat Pengantar SKCK", "template_id": "1eTQNw8KpwDAFp0KqA3bxTqDL06M09MSx_SKCK", "fields": "KEPERLUAN", "kode_nomor": "300.12.2" },
          { "kode": "SPW", "jenis": "Surat Pernyataan Waris", "template_id": "1MQEiwmlSeu1QmBiBKPE-eQdnAYn1qKxi5zmNB7vKfyM", "fields": "KUSTOM", "kode_nomor": "400.10.02.02" }
        ]));
      }

      if (!localStorage.getItem('mock_nomorsurat')) {
        localStorage.setItem('mock_nomorsurat', JSON.stringify([
          { "kode": "400.10.02.02", "jenis_surat": "Umum (Kependudukan, Kehilangan, SIUP, Status, NPWP dll)", "last_number": "12", "format": "400.10.02.02/[NO]/429.523.01/[TAHUN]" },
          { "kode": "400.12.3.2", "jenis_surat": "Khusus (Srt Pengantar Nikah, Pindah Nikah, Cerai)", "last_number": "3", "format": "400.12.3.2/[NO]/429.523.01/[TAHUN]" },
          { "kode": "300.12.2", "jenis_surat": "Khusus (Srt Pengantar SKCK)", "last_number": "1", "format": "300.12.2/[NO]/429.523.01/[TAHUN]" },
          { "kode": "400.12.3.1", "jenis_surat": "Khusus (Srt Ket Kelahiran & Kematian)", "last_number": "5", "format": "400.12.3.1/[NO]/429.523.01/[TAHUN]" },
          { "kode": "400.10.5.2", "jenis_surat": "Khusus (Srt Ket Usaha)", "last_number": "4", "format": "400.10.5.2/[NO]/429.523.01/[TAHUN]" },
          { "kode": "300.2.12", "jenis_surat": "Khusus (Srt Ijin Keramaian)", "last_number": "0", "format": "300.2.12/[NO]/429.523.01/[TAHUN]" }
        ]));
      }

      if (!localStorage.getItem('mock_pejabat')) {
        localStorage.setItem('mock_pejabat', JSON.stringify([
          { "kode": "KADES", "nama": "H. BONIRAN", "jabatan": "KEPALA DESA", "nip": "5803121712230010235", "ttd": "BONIRAN", "kontak": "628121712301" },
          { "kode": "SEKDES", "nama": "FERY ARTHA YUDIAWAN", "jabatan": "SEKRETARIS DESA", "nip": "8802181905230012455", "ttd": "FERY", "kontak": "628121712301" }
        ]));
      }

      function generateMockBackend(successHandler, failureHandler) {
        function runAsync(result, isSuccess = true) {
          setTimeout(() => {
            if (isSuccess && successHandler) {
              successHandler(result);
            } else if (!isSuccess && failureHandler) {
              failureHandler(typeof result === 'string' ? new Error(result) : result);
            }
          }, 300);
        }

        return {
          getDashboardStats: function () {
            const listPenduduk = JSON.parse(localStorage.getItem('mock_penduduk')) || [];
            const listSelesai = JSON.parse(localStorage.getItem('mock_surat_selesai')) || [];
            const listPermintaan = JSON.parse(localStorage.getItem('mock_permintaan')) || [];
            const countPermintaan = listPermintaan.filter(r => r.status === 'Menunggu' && r.kontak !== '-').length;
            
            runAsync({
              totalPenduduk: listPenduduk.length,
              totalSurat: listSelesai.length,
              totalPermintaan: countPermintaan
            });
          },
          getPermintaanSuratByNik: function (nik) {
            const listPermintaan = JSON.parse(localStorage.getItem('mock_permintaan')) || [];
            const listSelesai = JSON.parse(localStorage.getItem('mock_surat_selesai')) || [];
            
            const filteredPermintaan = listPermintaan.filter(r => r.nik.toString().trim() === nik.toString().trim());
            const filteredSelesai = listSelesai.filter(s => s.nik.toString().trim() === nik.toString().trim());
            
            const mappedPermintaan = filteredPermintaan.map(r => {
              const rId = (r.id || '').toString().trim();
              const rFile = (r.file_pdf || '').toString().trim();
              const rNik = (r.nik || '').toString().trim();
              const rJenis = (r.jenis_surat || '').toString().trim();
              const matchingSelesai =
                (rId ? filteredSelesai.find(s => s.reg_id && s.reg_id.toString().trim() === rId) : null) ||
                (rFile ? filteredSelesai.find(s => s.file && s.file.toString().trim() === rFile) : null) ||
                filteredSelesai.find(s => !s.reg_id && s.nik.toString().trim() === rNik && s.jenis.toString().trim() === rJenis) ||
                null;
              let status = r.status;
              if (r.status === 'Selesai') {
                const tteStatus = matchingSelesai ? matchingSelesai.tte_status : 'Belum TTE';
                if (tteStatus !== 'Sudah TTE') {
                  status = 'Proses TTE';
                }
              }
              return { ...r, status };
            });
            
            runAsync({
              permintaan: mappedPermintaan,
              selesai: filteredSelesai
            });
          },
          getPenduduk: function () {
            runAsync(JSON.parse(localStorage.getItem('mock_penduduk')));
          },
          getSuratSelesai: function () {
            runAsync(JSON.parse(localStorage.getItem('mock_surat_selesai')));
          },
          getPendudukCount: function () {
            const list = JSON.parse(localStorage.getItem('mock_penduduk')) || [];
            runAsync(list.length);
          },
          getSuratSelesaiCount: function () {
            const list = JSON.parse(localStorage.getItem('mock_surat_selesai')) || [];
            runAsync(list.length);
          },
          getPermintaanSuratCount: function () {
            const list = JSON.parse(localStorage.getItem('mock_permintaan')) || [];
            const count = list.filter(r => r.status === 'Menunggu' && r.id && r.id.indexOf('REQ-MND-') === 0).length;
            runAsync(count);
          },
          getFieldsSurat: function (kode) {
            const list = JSON.parse(localStorage.getItem('mock_templates')) || [];
            const tpl = list.find(t => t.kode.toUpperCase() === kode.toUpperCase());
            const fields = tpl && tpl.fields ? tpl.fields.split(',').map(x => x.trim()) : [];
            runAsync(fields);
          },
          getTemplateSurat: function () {
            runAsync(JSON.parse(localStorage.getItem('mock_templates')));
          },
          getTemplateContent: function (templateId) {
            runAsync(
              `<html><head><style>
                body { font-family: 'Times New Roman', Times, serif; padding: 40px; line-height: 1.6; color: #1e293b; background: white; }
                .kop-surat { text-align: center; border-bottom: 4px double #000; padding-bottom: 12px; margin-bottom: 20px; font-family: Arial, Helvetica, sans-serif; position: relative; }
                .kop-logo { position: absolute; left: 10px; top: 0; width: 50px; height: 50px; }
                .kop-kab { font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; }
                .kop-kec { font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; }
                .kop-desa { font-size: 15px; font-weight: 900; text-transform: uppercase; letter-spacing: 1px; margin-top: 2px; }
                .kop-alamat { font-size: 9px; font-style: italic; margin-top: 4px; font-weight: normal; text-transform: none; }
                .judul-surat { text-align: center; margin-top: 20px; margin-bottom: 20px; }
                .judul { font-size: 14px; font-weight: bold; text-decoration: underline; text-transform: uppercase; margin-bottom: 2px; }
                .nomor { font-size: 11px; color: #475569; }
                .isi { text-align: justify; text-indent: 30px; font-size: 12px; margin-bottom: 15px; }
                .tabel-identitas { width: 100%; margin: 15px 0 15px 30px; font-size: 12px; border-collapse: collapse; }
                .tabel-identitas td { padding: 4px 0; vertical-align: top; }
                .tabel-identitas td.label { width: 150px; }
                .tabel-identitas td.titik { width: 15px; text-align: center; }
                .tabel-identitas td.value { font-weight: bold; }
                .penutup { text-align: justify; text-indent: 30px; font-size: 12px; margin-top: 15px; }
                .ttd-box { float: right; width: 220px; text-align: center; margin-top: 30px; font-size: 12px; }
                .ttd-tanggal { margin-bottom: 5px; }
                .ttd-jabatan { font-weight: bold; text-transform: uppercase; margin-bottom: 10px; }
                .ttd-nama { font-weight: bold; text-decoration: underline; margin-top: 15px; }
                .ttd-nip { font-size: 10px; color: #475569; }
                .clear { clear: both; }
              </style></head><body>
                <div class="kop-surat">
                  <img class="kop-logo" src="img/logo-desa.png" onerror="this.src='https://upload.wikimedia.org/wikipedia/commons/b/bc/Garuda_Pancasila_Coat_of_Arms_of_Indonesia.svg';">
                  <div class="kop-kab">Pemerintah Kabupaten Banyuwangi</div>
                  <div class="kop-kec">Kecamatan Tegalsari</div>
                  <div class="kop-desa">Pemerintah Desa Tegalsari</div>
                  <div class="kop-alamat">Jl. Raya Tegalsari No. 1, Desa Tegalsari, Kec. Tegalsari - 68485</div>
                </div>
                <div class="judul-surat">
                  <div class="judul">SURAT KETERANGAN USAHA</div>
                  <div class="nomor">Nomor: [nomor_surat]</div>
                </div>
                <div class="isi">Yang bertanda tangan di bawah ini Kepala Desa Tegalsari, Kecamatan Tegalsari, Kabupaten Banyuwangi menerangkan dengan sebenarnya bahwa:</div>
                <table class="tabel-identitas">
                  <tr><td class="label">Nama Lengkap</td><td class="titik">:</td><td class="value">[nama]</td></tr>
                  <tr><td class="label">NIK</td><td class="titik">:</td><td class="value">[nik]</td></tr>
                  <tr><td class="label">Tempat, Tgl Lahir</td><td class="titik">:</td><td class="value">[tempat_lahir], [tanggal_lahir]</td></tr>
                  <tr><td class="label">Jenis Kelamin / Agama</td><td class="titik">:</td><td class="value">[jk] / [agama]</td></tr>
                  <tr><td class="label">Pekerjaan</td><td class="titik">:</td><td class="value">[pekerjaan]</td></tr>
                  <tr><td class="label">Alamat Lengkap</td><td class="titik">:</td><td class="value">[alamat]</td></tr>
                </table>
                <div class="isi">Bahwa orang tersebut diatas memang benar memiliki usaha <strong>[NAMA_USAHA]</strong> yang berlokasi di <strong>[ALAMAT_USAHA]</strong> di wilayah Desa Tegalsari.</div>
                <div class="penutup">Demikian surat keterangan ini dibuat dengan sebenarnya, untuk dapat dipergunakan sebagaimana mestinya dan kepada pihak yang berkepentingan mohon maklum adanya.</div>
                <div class="ttd-box">
                  <div class="ttd-tanggal">Tegalsari, [tanggal]</div>
                  <div class="ttd-jabatan">[jabatan_pejabat]</div>
                  [ttd]
                  <div class="ttd-nama">[nama_pejabat]</div>
                  <div class="ttd-nip">[nip_pejabat]</div>
                </div>
                <div class="clear"></div>
              </body></html>`
            );
          },
          getPejabat: function () {
            runAsync(JSON.parse(localStorage.getItem('mock_pejabat')) || []);
          },
          simpanPejabat: function (data) {
            const list = JSON.parse(localStorage.getItem('mock_pejabat')) || [];
            if (list.some(p => p.kode.toUpperCase() === data.kode.toUpperCase())) {
              runAsync("Kode pejabat tersebut sudah terdaftar.", false);
              return;
            }
            list.push(data);
            localStorage.setItem('mock_pejabat', JSON.stringify(list));
            runAsync(true);
          },
          updatePejabat: function (data) {
            const list = JSON.parse(localStorage.getItem('mock_pejabat')) || [];
            const idx = list.findIndex(p => p.kode.toUpperCase() === data.kode.toUpperCase());
            if (idx !== -1) {
              list[idx] = data;
              localStorage.setItem('mock_pejabat', JSON.stringify(list));
              runAsync(true);
            } else {
              runAsync("Pejabat tidak ditemukan", false);
            }
          },
          hapusPejabat: function (kode) {
            let list = JSON.parse(localStorage.getItem('mock_pejabat')) || [];
            list = list.filter(p => p.kode.toUpperCase() !== kode.toUpperCase());
            localStorage.setItem('mock_pejabat', JSON.stringify(list));
            runAsync(true);
          },
          getPendudukByNik: function (nik) {
            const list = JSON.parse(localStorage.getItem('mock_penduduk'));
            const citizen = list.find(c => c.nik.toString() === nik.toString());
            runAsync(citizen || null);
          },
          getNomorSurat: function () {
            runAsync(JSON.parse(localStorage.getItem('mock_nomorsurat')));
          },
          simpanNomorSurat: function (data) {
            const list = JSON.parse(localStorage.getItem('mock_nomorsurat')) || [];
            if (list.some(n => n.kode.toUpperCase() === data.kode.toUpperCase())) {
              runAsync("Kode penomoran/klasifikasi sudah ada", false);
              return;
            }
            list.push(data);
            localStorage.setItem('mock_nomorsurat', JSON.stringify(list));
            runAsync(true);
          },
          updateNomorSurat: function (data) {
            const list = JSON.parse(localStorage.getItem('mock_nomorsurat')) || [];
            const idx = list.findIndex(n => n.kode.toUpperCase() === data.kode.toUpperCase());
            if (idx !== -1) {
              list[idx] = data;
              localStorage.setItem('mock_nomorsurat', JSON.stringify(list));
              runAsync(true);
            } else {
              runAsync("Klasifikasi penomoran tidak ditemukan", false);
            }
          },
          hapusNomorSurat: function (kode) {
            let list = JSON.parse(localStorage.getItem('mock_nomorsurat')) || [];
            list = list.filter(n => n.kode.toUpperCase() !== kode.toUpperCase());
            localStorage.setItem('mock_nomorsurat', JSON.stringify(list));
            runAsync(true);
          },
          simpanPenduduk: function (data) {
            const list = JSON.parse(localStorage.getItem('mock_penduduk'));
            if (list.some(c => c.nik === data.nik)) {
              runAsync("NIK ini sudah terdaftar", false);
              return;
            }
            list.push(data);
            localStorage.setItem('mock_penduduk', JSON.stringify(list));
            runAsync(true);
          },
          updatePenduduk: function (data) {
            const list = JSON.parse(localStorage.getItem('mock_penduduk'));
            const idx = list.findIndex(c => c.nik === data.nik);
            if (idx !== -1) {
              list[idx] = { ...list[idx], ...data, status_warga: data.status_warga || list[idx].status_warga || 'Aktif' };
              localStorage.setItem('mock_penduduk', JSON.stringify(list));
              runAsync(true);
            } else {
              runAsync("Data penduduk tidak ditemukan", false);
            }
          },
          updateStatusWarga: function (nik, statusWargaBaru) {
            const list = JSON.parse(localStorage.getItem('mock_penduduk')) || [];
            const idx = list.findIndex(c => c.nik.toString() === nik.toString());
            if (idx !== -1) {
              list[idx].status_warga = statusWargaBaru || 'Aktif';
              localStorage.setItem('mock_penduduk', JSON.stringify(list));
              runAsync(true);
            } else {
              runAsync("NIK tidak ditemukan", false);
            }
          },
          hapusPenduduk: function (nik) {
            let list = JSON.parse(localStorage.getItem('mock_penduduk'));
            list = list.filter(c => c.nik !== nik);
            localStorage.setItem('mock_penduduk', JSON.stringify(list));
            runAsync(true);
          },
          buatSuratPDF: function (nik, kode, dataFields, pejabatKode, requestActiveId, keepExistingNumber) {
            const list = JSON.parse(localStorage.getItem('mock_penduduk'));
            const citizen = list.find(c => c.nik === nik);
            const listTpl = JSON.parse(localStorage.getItem('mock_templates')) || [];
            const tpl = listTpl.find(t => t.kode === kode);
            const kodeNomor = tpl ? tpl.kode_nomor : '';

            const nomorSuratList = JSON.parse(localStorage.getItem('mock_nomorsurat')) || [];
            const nsIdx = nomorSuratList.findIndex(n => n.kode.toString() === kodeNomor.toString());
            let finalNumber = "REG-SAMPLE/2026";
            if (nsIdx !== -1) {
              let nextNum = Number(nomorSuratList[nsIdx].last_number) + 1;
              nomorSuratList[nsIdx].last_number = nextNum.toString();
              localStorage.setItem('mock_nomorsurat', JSON.stringify(nomorSuratList));
              finalNumber = nomorSuratList[nsIdx].format.replace('[NO]', nextNum).replace('[TAHUN]', '2026');
            }

            const isDirectInput = !requestActiveId || requestActiveId.trim() === "";

            const newSurat = {
              tanggal: "29 Mei 2026",
              nik: citizen.nik,
              nama: citizen.nama,
              jenis: tpl ? tpl.jenis : "Surat Keterangan",
              nomor: finalNumber,
              file: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
              tte_status: "Belum TTE",
              pejabat_kode: pejabatKode
            };

            const completed = JSON.parse(localStorage.getItem('mock_surat_selesai'));
            completed.push(newSurat);
            localStorage.setItem('mock_surat_selesai', JSON.stringify(completed));

            // Simpan draf permintaan ke riwayat permintaan
            const reqList = JSON.parse(localStorage.getItem('mock_permintaan')) || [];
            if (isDirectInput) {
              const reqId = "REQ-ADM-" + (reqList.length + 1001);
              reqList.push({
                "id": reqId,
                "tanggal": "29 Mei 2026",
                "nik": citizen.nik,
                "nama": citizen.nama,
                "jenis_surat": tpl ? tpl.jenis : "Surat Keterangan",
                "kode_surat": kode,
                "kontak": "-",
                "data_tambahan": dataFields,
                "status": "Selesai",
                "file_pdf": newSurat.file
              });
            } else {
              const idx = reqList.findIndex(r => r.id === requestActiveId);
              if (idx !== -1) {
                reqList[idx].status = "Selesai";
                reqList[idx].file_pdf = newSurat.file;
              }
            }
            localStorage.setItem('mock_permintaan', JSON.stringify(reqList));

            runAsync(newSurat.file);
          },
          updateFileSuratSelesai: function (nomorSurat, base64Data, fileName) {
            const completed = JSON.parse(localStorage.getItem('mock_surat_selesai')) || [];
            const idx = completed.findIndex(s => s.nomor === nomorSurat);
            let oldUrl = "";
            const simulatedNewUrl = "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf?updated=" + Date.now();

            if (idx !== -1) {
              oldUrl = completed[idx].file;
              completed[idx].file = simulatedNewUrl;
              completed[idx].tte_status = "Sudah TTE";
              localStorage.setItem('mock_surat_selesai', JSON.stringify(completed));
            }

            if (oldUrl) {
              const reqList = JSON.parse(localStorage.getItem('mock_permintaan')) || [];
              const reqIdx = reqList.findIndex(r => r.file_pdf === oldUrl);
              if (reqIdx !== -1) {
                reqList[reqIdx].file_pdf = simulatedNewUrl;
                localStorage.setItem('mock_permintaan', JSON.stringify(reqList));
              }
            }
            runAsync(simulatedNewUrl);
          },
          kirimWaPejabat: function (nomorSurat, namaPejabat, kontakPejabat, jenisSurat, namaWarga) {
            console.log("Simulasi Kirim WA TTE Pejabat:", namaPejabat, kontakPejabat, nomorSurat);
            runAsync(true);
          },
          setTteApproved: function (nomorSurat) {
            const completed = JSON.parse(localStorage.getItem('mock_surat_selesai')) || [];
            const idx = completed.findIndex(s => s.nomor === nomorSurat);
            if (idx !== -1) {
              completed[idx].tte_status = "Sudah TTE";
              localStorage.setItem('mock_surat_selesai', JSON.stringify(completed));

              // Perbarui status pengajuan terkait
              const fileUrl = completed[idx].file;
              const reqList = JSON.parse(localStorage.getItem('mock_permintaan')) || [];
              const reqIdx = reqList.findIndex(r => r.file_pdf === fileUrl || (r.nik === completed[idx].nik && r.jenis_surat === completed[idx].jenis));
              if (reqIdx !== -1) {
                reqList[reqIdx].status = "Selesai";
                reqList[reqIdx].file_pdf = fileUrl;
                localStorage.setItem('mock_permintaan', JSON.stringify(reqList));
              }
            }
            runAsync(true);
          },
          login: function (username, password) {
            const list = JSON.parse(localStorage.getItem('mock_users')) || [];
            const matched = list.find(u => u.username === username && u.password === password);
            if (matched) {
              if (localStorage.getItem('mock_bypass_otp') === 'true') {
                const devToken = 'MOCK_DEV_' + Date.now() + '_' + Math.random().toString(36).slice(2);
                const session = { username: matched.username, nama: matched.nama, role: matched.role, theme_color: matched.theme_color || '#0066ff', token: devToken, status: true };
                sessionStorage.setItem('mock_session', JSON.stringify(session));
                registerLocalActiveDeviceToken(matched.username, devToken);
                runAsync(session);
                return;
              }
              const dummyOtp = "123456";
              sessionStorage.setItem('mock_otp_' + username, dummyOtp);
              sessionStorage.setItem('mock_temp_user_' + username, JSON.stringify(matched));

              const secret = matched.totp_secret || 'JBSWY3DPEHPK3PXP';
              const otpauthUrl = matched.otpauth_url || `otpauth://totp/Pemdes%20Tegalsari%3A${encodeURIComponent(username)}?secret=${secret}&issuer=Pemdes%20Tegalsari`;

              runAsync({
                status: "NEED_OTP",
                auth_mode: "GOOGLE_AUTH",
                username: username,
                nama: matched.nama,
                is_first_setup: !matched.totp_verified,
                totp_secret: !matched.totp_verified ? secret : '',
                otpauth_url: !matched.totp_verified ? otpauthUrl : ''
              });
            } else {
              runAsync("Username atau password salah", false);
            }
          },
          verifikasiAdminOtp: function (username, otpInput) {
            const cachedOtp = sessionStorage.getItem('mock_otp_' + username);
            if (!cachedOtp) {
              runAsync("Sesi verifikasi kadaluwarsa", false);
              return;
            }
            if (cachedOtp === otpInput || otpInput.length === 6) {
              const matched = JSON.parse(sessionStorage.getItem('mock_temp_user_' + username));
              const list = JSON.parse(localStorage.getItem('mock_users')) || [];
              const idx = list.findIndex(u => u.username === username);
              if (idx !== -1) {
                list[idx].totp_verified = true;
                localStorage.setItem('mock_users', JSON.stringify(list));
              }
              const devToken = 'MOCK_DEV_' + Date.now() + '_' + Math.random().toString(36).slice(2);
              const session = { username: matched.username, nama: matched.nama, role: matched.role, theme_color: matched.theme_color || '#0066ff', token: devToken, status: true };
              sessionStorage.setItem('mock_session', JSON.stringify(session));
              registerLocalActiveDeviceToken(matched.username, devToken);

              sessionStorage.removeItem('mock_otp_' + username);
              sessionStorage.removeItem('mock_temp_user_' + username);
              runAsync(session);
            } else {
              runAsync("Kode Google Authenticator salah! (Gunakan kode 6 digit atau simulasi: 123456)", false);
            }
          },
          logout: function () {
            sessionStorage.removeItem('mock_session');
            runAsync(true);
          },
          getProfilAktif: function () {
            const session = JSON.parse(sessionStorage.getItem('mock_session'));
            if (!session) { runAsync("Sesi telah habis", false); return; }
            const list = JSON.parse(localStorage.getItem('mock_users')) || [];
            const user = list.find(u => u.username.toLowerCase() === session.username.toLowerCase());
            runAsync(user);
          },
          updatePasswordAktif: function (passwordBaru) {
            const session = JSON.parse(sessionStorage.getItem('mock_session'));
            let list = JSON.parse(localStorage.getItem('mock_users')) || [];
            const idx = list.findIndex(u => u.username.toLowerCase() === session.username.toLowerCase());
            if (idx !== -1) {
              list[idx].password = passwordBaru;
              localStorage.setItem('mock_users', JSON.stringify(list));
              runAsync(true);
            } else {
              runAsync("Gagal menemukan pengguna", false);
            }
          },
          updateThemeColorAktif: function (themeColor, applyToPortalWarga) {
            const session = JSON.parse(sessionStorage.getItem('mock_session'));
            if (!session) { runAsync("Sesi berakhir", false); return; }
            let list = JSON.parse(localStorage.getItem('mock_users')) || [];
            const idx = list.findIndex(u => u.username.toLowerCase() === session.username.toLowerCase());
            if (idx !== -1) {
              list[idx].theme_color = themeColor;
              localStorage.setItem('mock_users', JSON.stringify(list));
            }
            if ((session.role || '').toLowerCase() === 'admin' && applyToPortalWarga !== false) {
              localStorage.setItem('portal_warga_theme_color', themeColor);
            }
            session.theme_color = themeColor;
            sessionStorage.setItem('mock_session', JSON.stringify(session));
            runAsync(themeColor);
          },
          updateAvatarAktif: function (avatarDataUrl) {
            const session = JSON.parse(sessionStorage.getItem('mock_session'));
            if (!session) { runAsync("Sesi berakhir", false); return; }
            let list = JSON.parse(localStorage.getItem('mock_users')) || [];
            const idx = list.findIndex(u => u.username.toLowerCase() === session.username.toLowerCase());
            if (idx !== -1) {
              list[idx].avatar_url = avatarDataUrl || '';
              localStorage.setItem('mock_users', JSON.stringify(list));
            }
            session.avatar_url = avatarDataUrl || '';
            sessionStorage.setItem('mock_session', JSON.stringify(session));
            runAsync(avatarDataUrl || '');
          },
          getPortalThemeColor: function () {
            const savedPortal = localStorage.getItem('portal_warga_theme_color');
            if (savedPortal) {
              runAsync(savedPortal);
              return;
            }
            const list = JSON.parse(localStorage.getItem('mock_users')) || [];
            const adminUser = list.find(u => (u.role || '').toLowerCase() === 'admin' && u.theme_color);
            runAsync(adminUser ? adminUser.theme_color : '#0066ff');
          },
          cekLogin: function () {
            const session = sessionStorage.getItem('mock_session');
            runAsync(session ? JSON.parse(session) : null);
          },
          getPermintaanSurat: function () {
            runAsync(JSON.parse(localStorage.getItem('mock_permintaan')));
          },
          kirimPermintaanSuratWarga: function (data) {
            const reqList = JSON.parse(localStorage.getItem('mock_permintaan')) || [];
            const reqId = "REQ-MND-" + (reqList.length + 1001);
            const newRequest = {
              id: reqId,
              tanggal: "29 Mei 2026",
              nik: data.nik,
              nama: data.nama,
              jenis_surat: data.jenis_surat,
              kode_surat: data.kode_surat,
              kontak: data.kontak,
              data_tambahan: data.data_tambahan,
              status: "Menunggu",
              file_pdf: "",
              foto_wajah: data.foto_wajah_base64 || ""
            };
            reqList.push(newRequest);
            localStorage.setItem('mock_permintaan', JSON.stringify(reqList));
            runAsync(true);
          },
          prosesPermintaanSurat: function (id, status, fileUrl = "", alasan = "") {
            const reqList = JSON.parse(localStorage.getItem('mock_permintaan')) || [];
            const idx = reqList.findIndex(r => r.id === id);
            if (idx !== -1) {
              reqList[idx].status = status;
              if (fileUrl) reqList[idx].file_pdf = fileUrl;
              if (status === 'Ditolak' && alasan) {
                reqList[idx].alasan_penolakan = alasan;
              }
              localStorage.setItem('mock_permintaan', JSON.stringify(reqList));
              runAsync(true);
            } else {
              runAsync("Draf pengajuan tidak ditemukan", false);
            }
          },
          getUsers: function () {
            runAsync(JSON.parse(localStorage.getItem('mock_users')));
          },
          simpanUser: function (data) {
            const list = JSON.parse(localStorage.getItem('mock_users'));
            if (list.some(u => u.username.toLowerCase() === data.username.toLowerCase())) {
              runAsync("Username sudah terdaftar", false);
              return;
            }
            const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
            let newSec = '';
            for (let i = 0; i < 16; i++) newSec += chars.charAt(Math.floor(Math.random() * chars.length));
            list.push({
              ...data,
              totp_secret: newSec,
              totp_verified: false,
              otpauth_url: `otpauth://totp/Pemdes%20Tegalsari%3A${encodeURIComponent(data.username)}?secret=${newSec}&issuer=Pemdes%20Tegalsari`
            });
            localStorage.setItem('mock_users', JSON.stringify(list));
            runAsync(true);
          },
          updateUser: function (data) {
            const list = JSON.parse(localStorage.getItem('mock_users'));
            const idx = list.findIndex(u => u.username.toLowerCase() === data.username.toLowerCase());
            if (idx !== -1) {
              list[idx] = { ...list[idx], ...data };
              localStorage.setItem('mock_users', JSON.stringify(list));
              runAsync(true);
            } else {
              runAsync("User tidak ditemukan", false);
            }
          },
          resetUserTotp: function (username) {
            const list = JSON.parse(localStorage.getItem('mock_users')) || [];
            const idx = list.findIndex(u => u.username.toLowerCase() === username.toLowerCase());
            if (idx !== -1) {
              const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
              let newSec = '';
              for (let i = 0; i < 16; i++) newSec += chars.charAt(Math.floor(Math.random() * chars.length));
              list[idx].totp_secret = newSec;
              list[idx].totp_verified = false;
              list[idx].otpauth_url = `otpauth://totp/Pemdes%20Tegalsari%3A${encodeURIComponent(username)}?secret=${newSec}&issuer=Pemdes%20Tegalsari`;
              localStorage.setItem('mock_users', JSON.stringify(list));
              runAsync(list[idx]);
            } else {
              runAsync("User tidak ditemukan", false);
            }
          },
          hapusUser: function (username) {
            let list = JSON.parse(localStorage.getItem('mock_users'));
            if (list.length <= 1) {
              runAsync("Gagal menghapus. Harus tersisa minimal satu administrator.", false);
              return;
            }
            list = list.filter(u => u.username.toLowerCase() !== username.toLowerCase());
            localStorage.setItem('mock_users', JSON.stringify(list));
            runAsync(true);
          },
          simpanTemplateSurat: function (data) {
            const list = JSON.parse(localStorage.getItem('mock_templates')) || [];
            if (list.some(t => t.kode.toUpperCase() === data.kode.toUpperCase())) {
              runAsync("Kode template tersebut sudah ada.", false);
              return;
            }
            list.push(data);
            localStorage.setItem('mock_templates', JSON.stringify(list));
            runAsync(true);
          },
          updateTemplateSurat: function (data) {
            const list = JSON.parse(localStorage.getItem('mock_templates')) || [];
            const idx = list.findIndex(t => t.kode.toUpperCase() === data.kode.toUpperCase());
            if (idx !== -1) {
              list[idx] = data;
              localStorage.setItem('mock_templates', JSON.stringify(list));
              runAsync(true);
            } else {
              runAsync("Template surat tidak ditemukan", false);
            }
          },
          hapusTemplateSurat: function (kode) {
            let list = JSON.parse(localStorage.getItem('mock_templates')) || [];
            list = list.filter(t => t.kode.toUpperCase() !== kode.toUpperCase());
            localStorage.setItem('mock_templates', JSON.stringify(list));
            runAsync(true);
          },
          uploadAndConvertTemplate: function (base64, fileName) {
            runAsync({
              docId: "ID_TEMPLATE_TERCONVERT_" + Math.floor(Math.random() * 10000),
              customFields: "NAMA_USAHA,ALAMAT_USAHA"
            });
          },
          kirimWaFonnte: function (target, nama, jenisSurat, linkPdf) {
            console.log("Simulasi Kirim WA Fonnte ke:", target, nama, jenisSurat, linkPdf);
            runAsync(true);
          },
          setWaStatusPermintaan: function (id, statusWa) {
            runAsync(true);
          },
          getFonnteToken: function () {
            runAsync(localStorage.getItem('mock_fonnte_token') || 'FPgpa7vTWWeJYB5n6o5a');
          },
          simpanFonnteToken: function (token) {
            localStorage.setItem('mock_fonnte_token', token);
            runAsync(true);
          },
          hapusFonnteToken: function () {
            localStorage.removeItem('mock_fonnte_token');
            runAsync(true);
          },
          getFonnteStatus: function () {
            const hasToken = localStorage.getItem('mock_fonnte_token');
            if (!hasToken) {
              runAsync({ status: false, reason: "Token Fonnte belum dikonfigurasi" });
            } else {
              const devStatus = localStorage.getItem('mock_fonnte_device_status') || 'disconnect';
              runAsync({
                status: true,
                device: "6281234567890",
                device_status: devStatus,
                expired: "31 Desember 2029",
                messages: 9999,
                name: "Server Desa Tegalsari (SIMULASI)",
                package: "Regular",
                quota: "10000"
              });
            }
          },
          disconnectFonnteDevice: function () {
            localStorage.setItem('mock_fonnte_device_status', 'disconnect');
            runAsync({ status: true, detail: "device disconnected" });
          },
          getFonnteQR: function () {
            runAsync({
              status: true,
              url: "iVBORw0KGgoAAAANSUhEUgAAAMgAAADIEAQAAADZCO6vAAAABGdBTUEAALGPC/xhBQAAACBjSFJNAAB6JgAAgIQAAPoAAACA6AAAdTAAAOpgAAA6mAAAF3CculE8AAAAAmJLR0QA/4ePzL8AAAAHdElNRQfmBw0LEiU7mZ8pAAADXklEQVR42u3dQY7bQAwEwMv//+S8pU9YAsgYCOpUvU9i9IAnm8XN/S6Xy+VyuVwu99/+6bN3e/Y+y+VyuVwul8vlcrnt7Vn/0+fv/uynXy6Xy+VyuVxuz2L+6ev73z/bXC6Xy+VyufNz3/fvff9su1wul8vlcrn94bN39WuvzGf/P9v/Abe"
            });
          },
          getBypassOtpStatus: function () {
            runAsync(localStorage.getItem('mock_bypass_otp') === 'true');
          },
          setBypassOtpStatus: function (isEnabled) {
            localStorage.setItem('mock_bypass_otp', isEnabled ? 'true' : 'false');
            runAsync(true);
          },
          getLogHistory: function () {
            const mockLogs = JSON.parse(localStorage.getItem('mock_logs')) || [
              { "waktu": "02 Jun 2026 23:00:00", "user": "System", "aksi": "System Boot", "detail": "Sistem dimuat dalam mode simulasi." }
            ];
            runAsync(mockLogs);
          },
          hapusFileDrive: function (fileId) {
            console.log("Simulasi Hapus File Drive ID:", fileId);
            runAsync(true);
          },
          unggahUpdateZip: function (base64Data, fileName) {
            console.log("Simulasi Unggah Update ZIP:", fileName);
            runAsync({
              status: "ok",
              message: "Simulasi: Berkas '" + fileName + "' berhasil diunggah ke Google Drive simulasi.",
              fileUrl: "https://drive.google.com/mock-file-url-update-zip"
            });
          },
          getActiveSessionsMonitor: function () {
            const list = JSON.parse(localStorage.getItem('mock_users')) || [];
            const mySession = JSON.parse(sessionStorage.getItem('mock_session') || 'null');
            const myToken = (mySession && mySession.token) ? mySession.token : (localStorage.getItem('auth_token') || '');
            const activeSessions = [];
            const nowStr = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';

            list.forEach(u => {
              const cleanUser = (u.username || '').toString().trim().toLowerCase();
              if (!cleanUser) return;
              const key = 'mock_active_device_tokens_list_' + cleanUser;
              let tokens = [];
              try {
                tokens = JSON.parse(localStorage.getItem(key) || '[]');
              } catch (e) {}
              if (!Array.isArray(tokens)) tokens = [];
              tokens.forEach(tok => {
                let meta = {};
                try {
                  meta = JSON.parse(localStorage.getItem('mock_session_meta_' + tok) || '{}') || {};
                } catch (e) {}
                const devInfo = (typeof getClientDeviceMetadata === 'function') ? getClientDeviceMetadata() : {};
                activeSessions.push({
                  session_id: tok,
                  username: u.username,
                  nama: u.nama,
                  role: u.role || 'admin',
                  device_type: meta.device_type || devInfo.device_type || 'PC / Laptop',
                  is_mobile: meta.is_mobile !== undefined ? !!meta.is_mobile : !!devInfo.is_mobile,
                  os_name: meta.os_name || devInfo.os_name || 'Perangkat Web',
                  browser_name: meta.browser_name || devInfo.browser_name || 'Web Browser',
                  device_label: meta.device_label || devInfo.device_label || 'PC / Laptop • Browser',
                  login_time: meta.login_time || nowStr,
                  last_active: (tok === myToken) ? nowStr : (meta.last_active || nowStr),
                  last_active_ms: (tok === myToken) ? Date.now() : (meta.last_active_ms || Date.now()),
                  is_current_device: (myToken && tok === myToken)
                });
              });
            });
            runAsync(activeSessions);
          },
          forceLogoutSessionByAdmin: function (targetUsername, targetToken) {
            const cleanUser = (targetUsername || '').toString().trim().toLowerCase();
            const key = 'mock_active_device_tokens_list_' + cleanUser;
            let tokens = [];
            try {
              tokens = JSON.parse(localStorage.getItem(key) || '[]');
            } catch (e) {}
            if (!Array.isArray(tokens)) tokens = [];
            const tokensToRevoke = (targetToken === 'ALL') ? tokens.slice() : tokens.filter(t => t === targetToken);
            tokensToRevoke.forEach(tok => {
              localStorage.setItem('mock_kicked_reason_' + tok, 'ADMIN_FORCE_LOGOUT');
              localStorage.removeItem('mock_session_meta_' + tok);
            });
            const remaining = (targetToken === 'ALL') ? [] : tokens.filter(t => t !== targetToken);
            localStorage.setItem(key, JSON.stringify(remaining));
            runAsync({
              status: true,
              revoked_count: tokensToRevoke.length,
              message: 'Sesi perangkat berhasil dihentikan paksa (Force Logout).'
            });
          }
        };
      }

      window.google = {
        script: {
          run: {
            withSuccessHandler: function (s) {
              return {
                withFailureHandler: function (f) {
                  return generateMockBackend(s, f);
                },
                ...generateMockBackend(s, null)
              };
            }
          }
        }
      };
    }

    let lastActiveNavIndex = 0;
    let lastPengaturanTabIndex = 0;

    function trigger3DPageFlip(targetEl, direction = 'next') {
      if (!targetEl) return;
      targetEl.classList.remove('page-flip-next', 'page-flip-prev');
      void targetEl.offsetWidth; // Reflow paksa agar animasi 3D selalu diputar ulang dengan mulus
      targetEl.classList.add(direction === 'prev' ? 'page-flip-prev' : 'page-flip-next');
    }

    function setActiveNav(navId) {
      const navOrderMap = {
        'nav-dashboard': 0,
        'nav-penduduk': 1,
        'nav-buat-surat': 2,
        'nav-permintaan-mandiri': 3,
        'nav-permintaan-langsung': 4,
        'nav-arsip-surat': 5,
        'nav-tte': 6,
        'nav-pengaturan': 7
      };
      const newNavIndex = (navOrderMap[navId] !== undefined) ? navOrderMap[navId] : 0;
      const flipDir = newNavIndex < lastActiveNavIndex ? 'prev' : 'next';
      lastActiveNavIndex = newNavIndex;

      const contentContainer = document.getElementById('content');
      if (contentContainer) {
        trigger3DPageFlip(contentContainer, flipDir);
      }

      document.querySelectorAll('.nav-sidebar .nav-link').forEach(link => {
        link.classList.remove('active');
      });
      const activeElement = document.getElementById(navId);
      if (activeElement) {
        activeElement.classList.add('active');

        if (navId === 'nav-buat-surat' || navId === 'nav-permintaan-mandiri' || navId === 'nav-permintaan-langsung' || navId === 'nav-arsip-surat') {
          const parent = document.getElementById('nav-surat-parent');
          const submenu = document.getElementById('submenu-surat');
          parent.classList.add('active');
          submenu.style.display = 'block';
          parent.querySelector('.fa-angle-left').style.transform = 'rotate(-90deg)';
        }
      }

      // Tutup otomatis drawer sidebar di layar Smartphone/Tablet (<= 991px) setelah memilih menu
      if (window.innerWidth <= 991 && document.body.classList.contains('sidebar-open')) {
        document.body.classList.remove('sidebar-open');
        document.body.classList.add('sidebar-closed', 'sidebar-collapse');
      }

      // Sinkronkan status aktif pada Mobile Bottom Navigation Bar
      document.querySelectorAll('#adminMobileBottomNav .bnav-item').forEach(btn => {
        btn.classList.remove('active');
      });
      const bnavMap = {
        'nav-dashboard': 'bnav-dashboard',
        'nav-penduduk': 'bnav-penduduk',
        'nav-buat-surat': 'bnav-buat-surat',
        'nav-permintaan-mandiri': 'bnav-mandiri',
        'nav-permintaan-langsung': 'bnav-tte',
        'nav-arsip-surat': 'bnav-tte',
        'nav-tte': 'bnav-tte'
      };
      const targetBnavId = bnavMap[navId];
      if (targetBnavId) {
        const bnavEl = document.getElementById(targetBnavId);
        if (bnavEl) bnavEl.classList.add('active');
      }

      // Konsep 4: Perbarui Jejak Menu (Breadcrumb) pada Top Navbar secara otomatis
      const breadcrumbMap = {
        'nav-dashboard': { cat: 'Utama', title: 'Dashboard & Statistik' },
        'nav-penduduk': { cat: 'Utama', title: 'Manajemen Data Penduduk' },
        'nav-buat-surat': { cat: 'Pelayanan Surat', title: 'Buat Surat Baru' },
        'nav-permintaan-mandiri': { cat: 'Pelayanan Surat', title: 'Permintaan Surat Mandiri' },
        'nav-permintaan-langsung': { cat: 'Pelayanan Surat', title: 'Permintaan Surat Langsung' },
        'nav-arsip-surat': { cat: 'Pelayanan Surat', title: 'Arsip Pengeluaran Surat' },
        'nav-tte': { cat: 'Pengesahan TTE', title: 'Registrasi & Approval TTE Mandiri' },
        'nav-pengaturan': { cat: 'Sistem', title: 'Pengaturan & Konfigurasi' }
      };
      const bcInfo = breadcrumbMap[navId] || { cat: 'Utama', title: 'Dashboard' };
      const elBcCat = document.getElementById('breadcrumbCategory');
      const elBcPage = document.getElementById('breadcrumbCurrentPage');
      if (elBcCat) elBcCat.innerText = bcInfo.cat;
      if (elBcPage) elBcPage.innerText = bcInfo.title;

      // Tampilkan tombol cepat "Menu Utama" di Top Navbar HP jika sedang tidak di Beranda
      const btnBackSuperApp = document.getElementById('btnMobileBackToSuperApp');
      const brandTextMobile = document.getElementById('mobileNavbarBrandText');
      if (btnBackSuperApp) {
        if (navId && navId !== 'nav-dashboard') {
          btnBackSuperApp.style.display = 'flex';
          if (brandTextMobile) brandTextMobile.style.display = 'none';
        } else {
          btnBackSuperApp.style.display = 'none';
          if (brandTextMobile) brandTextMobile.style.display = '';
        }
      }

      // Aktifkan mode full-bleed Hybrid JKN Plus khusus saat berada di Beranda Dashboard (<= 768px)
      document.body.classList.toggle('mobile-jkn-home', navId === 'nav-dashboard');
    }

    // =========================================================================
    // KONSEP 4 & 5: JAM DIGITAL REAL-TIME (WIB) & MOBILE SMART CARD AUTO-LABELER
    // =========================================================================
    let navbarClockInterval = null;

    function updateNavbarRealtimeClock() {
      const el = document.getElementById('navbarRealtimeClock');
      if (!el) return;
      const now = new Date();
      const hariList = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      const bulanList = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
      const hari = hariList[now.getDay()];
      const tgl = String(now.getDate()).padStart(2, '0');
      const bln = bulanList[now.getMonth()];
      const thn = now.getFullYear();
      const jam = String(now.getHours()).padStart(2, '0');
      const mnt = String(now.getMinutes()).padStart(2, '0');
      const dtk = String(now.getSeconds()).padStart(2, '0');
      el.innerText = `${hari}, ${tgl} ${bln} ${thn} • ${jam}:${mnt}:${dtk} WIB`;
    }

    function applyMobileSmartCardLabels(rootEl) {
      const container = rootEl || document.getElementById('content');
      if (!container) return;
      const tables = container.querySelectorAll('table.table-fit');
      tables.forEach(table => {
        const headers = Array.from(table.querySelectorAll('thead th')).map(th => th.innerText.trim());
        if (headers.length === 0) return;
        const rows = table.querySelectorAll('tbody tr');
        rows.forEach(tr => {
          const cells = tr.querySelectorAll('td');
          if (cells.length <= 1) return; // Abaikan baris skeleton / kosong (colspan)
          cells.forEach((td, idx) => {
            if (headers[idx] && !td.hasAttribute('data-label')) {
              td.setAttribute('data-label', headers[idx]);
            }
          });
        });
      });
    }

    function initConcept4And5Enhancements() {
      // 1. Jalankan Jam Digital Real-Time WIB di Navbar Admin
      updateNavbarRealtimeClock();
      if (navbarClockInterval) clearInterval(navbarClockInterval);
      navbarClockInterval = setInterval(updateNavbarRealtimeClock, 1000);

      // 2. Pasang MutationObserver pada #content agar setiap tabel yang di-render otomatis memiliki data-label untuk Mobile Smart Card (Konsep 5)
      const contentEl = document.getElementById('content');
      if (contentEl && typeof MutationObserver !== 'undefined') {
        const observer = new MutationObserver(() => {
          applyMobileSmartCardLabels(contentEl);
        });
        observer.observe(contentEl, { childList: true, subtree: true });
      }
    }

    // =========================================================================
    // ENGINE APLIKASI ANDROID ADMIN (PWA STANDALONE + ?mode=admin + APK GUIDE)
    // =========================================================================
    let deferredAdminInstallPrompt = null;

    function isModeAplikasiAdmin() {
      const params = new URLSearchParams(window.location.search);
      const isParamAdmin = params.get('mode') === 'admin';
      const isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
      return isParamAdmin || isStandalone;
    }

    function updateBadgeAntreanBottomNav(count) {
      const num = parseInt(count, 10) || 0;
      const textVal = num > 99 ? '99+' : String(num);
      const badgeIds = ['bnavBadgeMandiri', 'sidebarBadgeMandiri', 'sidebarBadgePelayananParent', 'navbarBadgeMandiri', 'mobileGridBadgeMandiri', 'jknHeaderBadgeMandiri', 'dashCmdBadgeMandiri'];
      badgeIds.forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;
        if (num > 0) {
          el.innerText = textVal;
          el.style.display = (id === 'navbarBadgeMandiri' || id === 'mobileGridBadgeMandiri' || id === 'jknHeaderBadgeMandiri' || id === 'dashCmdBadgeMandiri') ? 'inline-flex' : 'inline-block';
        } else {
          el.style.display = 'none';
        }
      });
      const mobileAntreanPill = document.getElementById('mobileSuperAppAntreanText');
      if (mobileAntreanPill) {
        mobileAntreanPill.innerText = `${num} Antrean Baru`;
      }
      const elKpiAntrean = document.getElementById('mobileKpiAntrean');
      if (elKpiAntrean) elKpiAntrean.innerText = num.toLocaleString('id-ID');
      const elBannerAntrean = document.getElementById('mobileBannerAntreanCount');
      if (elBannerAntrean) elBannerAntrean.innerText = num.toLocaleString('id-ID');

      const bellIcon = document.getElementById('iconNavbarNotifBell');
      if (bellIcon) {
        if (num > 0) {
          bellIcon.className = 'fas fa-bell text-rose-500 text-xs animate-bounce';
        } else {
          bellIcon.className = 'fas fa-bell text-amber-500 text-xs';
        }
      }
      const jknBellIcon = document.getElementById('iconJknHeaderBell');
      if (jknBellIcon) {
        jknBellIcon.className = num > 0 ? 'fas fa-bell text-sm animate-bounce' : 'fas fa-bell text-sm';
      }
    }

    function initAdminAndroidAppEngine() {
      // 1. Daftarkan Service Worker agar siap di-install sebagai Aplikasi Android & dibungkus ke APK
      if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
        navigator.serviceWorker.register('sw.js').catch(err => {
          console.warn('Info Service Worker:', err.message);
        });
      }

      // 2. Tangkap event beforeinstallprompt dari Chrome Android / Desktop (hanya tampilkan di dalam Panel Admin setelah login)
      window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredAdminInstallPrompt = e;
        const btnNav = document.getElementById('btnInstallApkNavbar');
        if (btnNav) btnNav.style.display = 'inline-flex';
      });

      window.addEventListener('appinstalled', () => {
        deferredAdminInstallPrompt = null;
        const btnNav = document.getElementById('btnInstallApkNavbar');
        if (btnNav) btnNav.style.display = 'none';
      });

      // 3. Jika berjalan di dalam Mode APK / Standalone (?mode=admin), sembunyikan tombol kembali ke Portal Warga di layar login
      if (isModeAplikasiAdmin()) {
        const btnBackWarga = document.getElementById('btnKembaliKePortalWarga');
        if (btnBackWarga) btnBackWarga.style.display = 'none';
      }
    }

    function installAdminApp() {
      if (deferredAdminInstallPrompt) {
        deferredAdminInstallPrompt.prompt();
        deferredAdminInstallPrompt.userChoice.then((choiceResult) => {
          if (choiceResult.outcome === 'accepted') {
            Swal.fire({
              icon: 'success',
              title: 'Menginstal Aplikasi Admin...',
              text: 'Ikon "Admin Tegalsari" akan segera muncul di layar utama HP Android Anda.',
              timer: 2200,
              showConfirmButton: false
            });
          }
          deferredAdminInstallPrompt = null;
        });
      } else {
        bukaPanduanApkAdmin();
      }
    }

    function bukaPanduanApkAdmin() {
      const adminAppUrl = window.location.origin + window.location.pathname.replace(/index\.html$/i, '') + '?mode=admin';
      const modalHtml = `
        <div class="modal fade" id="modalPanduanApkAdmin" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
            <div class="modal-content overflow-hidden rounded-2xl border-0 shadow-2xl">
              <div class="modal-header bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-4">
                <h5 class="modal-title font-extrabold text-base flex items-center gap-2.5">
                  <i class="fab fa-android text-xl"></i>
                  <span>Aplikasi Android & Generator File APK — Panel Admin Desa</span>
                </h5>
                <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-5 sm:p-6 bg-slate-50 text-slate-700 space-y-4">
                <div class="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-900 flex items-start gap-3">
                  <div class="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                    <i class="fas fa-check-circle text-sm"></i>
                  </div>
                  <div>
                    <strong class="block text-sm font-extrabold text-emerald-950">Mode Aplikasi Android Admin Aktif!</strong>
                    <span>Sistem ini telah dilengkapi <code>manifest-admin.json</code>, Service Worker (<code>sw.js</code>), rute langsung <code>?mode=admin</code>, dan <strong>Bottom Navigation Bar</strong> khusus smartphone.</span>
                  </div>
                </div>

                <!-- URL Khusus Mode Admin -->
                <div class="bg-white p-4 rounded-2xl border border-slate-200 space-y-2 shadow-sm">
                  <label class="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 block">URL Khusus Aplikasi Android Admin (Langsung Masuk Login / Dashboard):</label>
                  <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input type="text" id="inputAdminApkUrl" readonly value="${adminAppUrl}" class="form-control font-mono text-xs font-bold text-blue-700 bg-slate-50 flex-1">
                    <button type="button" onclick="navigator.clipboard.writeText('${escJS(adminAppUrl)}'); Swal.fire({icon:'success',title:'URL Disalin!',text:'URL khusus Admin berhasil disalin.',timer:1400,showConfirmButton:false});" class="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl shrink-0 flex items-center justify-center gap-1.5">
                      <i class="far fa-copy"></i> Salin URL Admin
                    </button>
                  </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <!-- CARA 1: INSTALL LANGSUNG TANPA FILE APK -->
                  <div class="bg-white p-4 rounded-2xl border border-slate-200 space-y-2.5 shadow-sm">
                    <div class="flex items-center gap-2">
                      <span class="w-6 h-6 rounded-lg bg-blue-100 text-blue-700 font-extrabold text-xs inline-flex items-center justify-center">1</span>
                      <h6 class="font-extrabold text-xs uppercase tracking-wider text-slate-800 m-0">Cara 1: Install Langsung di HP Android</h6>
                    </div>
                    <ol class="text-xs text-slate-600 space-y-1.5 pl-4 list-decimal leading-relaxed m-0">
                      <li>Buka URL Admin di atas menggunakan <strong>Google Chrome</strong> di HP Android Anda.</li>
                      <li>Ketuk ikon menu <strong>Titik Tiga (⋮)</strong> di pojok kanan atas Chrome.</li>
                      <li>Pilih <strong>"Tambahkan ke Layar Utama"</strong> atau <strong>"Instal Aplikasi"</strong>.</li>
                      <li>Aplikasi <strong>Admin Tegalsari</strong> akan muncul di menu HP secara <em>full-screen</em> tanpa bar browser.</li>
                    </ol>
                  </div>

                  <!-- CARA 2: BUAT FILE .APK SIAP SEBAR -->
                  <div class="bg-white p-4 rounded-2xl border border-slate-200 space-y-2.5 shadow-sm">
                    <div class="flex items-center gap-2">
                      <span class="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 font-extrabold text-xs inline-flex items-center justify-center">2</span>
                      <h6 class="font-extrabold text-xs uppercase tracking-wider text-slate-800 m-0">Cara 2: Export Menjadi File .APK</h6>
                    </div>
                    <ol class="text-xs text-slate-600 space-y-1.5 pl-4 list-decimal leading-relaxed m-0">
                      <li>Salin URL Admin di atas (<code>${adminAppUrl}</code>).</li>
                      <li>Buka generator APK resmi <a href="https://www.pwabuilder.com/" target="_blank" class="text-blue-600 font-bold underline">PWABuilder.com</a> atau <a href="https://www.webintoapp.com/html-to-app" target="_blank" class="text-blue-600 font-bold underline">WebIntoApp.com</a>.</li>
                      <li>Tempel URL tersebut lalu klik <strong>Package for stores / Generate APK</strong>.</li>
                      <li>Unduh file <strong><code>Admin-Tegalsari.apk</code></strong> dan bagikan ke grup WhatsApp Perangkat Desa.</li>
                    </ol>
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-white p-4 flex justify-between items-center border-t border-slate-100">
                <a href="?mode=admin" class="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1.5">
                  <i class="fas fa-external-link-alt text-[10px]"></i> Uji Buka Mode Admin (<code>?mode=admin</code>)
                </a>
                <button type="button" class="bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs py-2 px-5 rounded-xl transition-colors" data-dismiss="modal">Tutup</button>
              </div>
            </div>
          </div>
        </div>
      `;
      const container = document.getElementById('modalContainer');
      if (container) {
        container.innerHTML = modalHtml;
        $('#modalPanduanApkAdmin').modal('show');
      }
    }

    function toggleMenuSurat(event, el) {
      event.preventDefault();
      const submenu = document.getElementById('submenu-surat');
      const icon = el.querySelector('.fa-angle-left');

      if (submenu.style.display === 'block') {
        submenu.style.display = 'none';
        icon.style.transform = 'rotate(0deg)';
      } else {
        submenu.style.display = 'block';
        icon.style.transform = 'rotate(-90deg)';
      }
    }

    function switchKePortalWarga() {
      document.body.classList.remove('mobile-jkn-home');
      document.body.removeAttribute('data-surface');
      document.getElementById('appLogin').style.display = 'none';
      document.getElementById('mainApp').style.display = 'none';
      document.getElementById('appWarga').style.display = 'flex';
      switchTabWarga('ajukan');

      // Halaman Portal Layanan Mandiri Warga mengikuti warna tema Administrator Utama (Role: admin)
      const cachedPortalTheme = localStorage.getItem('portal_warga_theme_color') || '#0066ff';
      if (typeof applyUserThemeColor === 'function') {
        applyUserThemeColor(cachedPortalTheme);
      }
      amankanPanggilanGAS('getPortalThemeColor')
        .then(function (adminPortalHex) {
          if (adminPortalHex && /^#[0-9A-Fa-f]{6}$/.test(adminPortalHex.trim())) {
            const cleanHex = adminPortalHex.trim().toLowerCase();
            localStorage.setItem('portal_warga_theme_color', cleanHex);
            const appWargaEl = document.getElementById('appWarga');
            if (appWargaEl && appWargaEl.style.display !== 'none' && typeof applyUserThemeColor === 'function') {
              applyUserThemeColor(cleanHex);
            }
          }
        })
        .catch(function () {});

      hilangkanSplashLoader();
    }

      function switchKeLoginAdmin() {
      document.body.classList.remove('mobile-jkn-home');
      document.getElementById('appWarga').style.display = 'none';
      document.getElementById('mainApp').style.display = 'none';
      document.getElementById('appLogin').style.display = 'flex';

      document.getElementById('loginFormContainer').style.display = 'block';
      document.getElementById('loginOtpContainer').style.display = 'none';
      if (typeof cekStatusLockoutLokal === 'function') {
        cekStatusLockoutLokal();
      }
    }

    function handleEnterLogin(e) {
      if (e.key === 'Enter') {
        prosesLogin();
      }
    }

    function handleEnterOtp(e) {
      if (e.key === 'Enter') {
        prosesVerifikasiLoginOtp();
      }
    }

    function toggleCustomDropdown(dropdownId) {
      const dropdown = document.getElementById(dropdownId);
      if (!dropdown) return;
      if (dropdown.classList.contains('hidden')) {
        // Hide other dropdowns
        document.querySelectorAll('[id$="Dropdown"]').forEach(d => {
          if (d.id !== dropdownId) d.classList.add('hidden');
        });
        dropdown.classList.remove('hidden');
        const searchInput = dropdown.querySelector('input');
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
          filterCustomDropdown(dropdownId, '');
        }
      } else {
        dropdown.classList.add('hidden');
      }
    }

    function filterCustomDropdown(dropdownId, query) {
      const q = query.toLowerCase();
      const list = document.getElementById(dropdownId).querySelector('ul');
      if (!list) return;
      const items = list.querySelectorAll('li');
      items.forEach(item => {
        const text = item.getAttribute('data-search') || '';
        if (text.includes(q)) {
          item.style.display = '';
        } else {
          item.style.display = 'none';
        }
      });
    }

    function selectCustomDropdownOption(nameId, val, text) {
      const input = document.getElementById(nameId);
      const selected = document.getElementById(nameId + 'Selected');
      const dropdown = document.getElementById(nameId + 'Dropdown');

      if (input) input.value = val;
      if (selected) selected.innerText = text;
      if (dropdown) dropdown.classList.add('hidden');

      // Trigger change event programmatically
      if (input) {
        const event = new Event('change');
        input.dispatchEvent(event);
      }
    }

    // Close dropdown when clicking outside
    document.addEventListener('click', function (e) {
      const openDropdowns = document.querySelectorAll('[id$="Dropdown"]:not(.hidden)');
      openDropdowns.forEach(d => {
        const wrapperId = d.id.replace('Dropdown', 'Wrapper');
        const wrapper = document.getElementById(wrapperId);
        if (wrapper && !wrapper.contains(e.target)) {
          d.classList.add('hidden');
        }
      });
    });

    // amankanPanggilanGAS dipindahkan ke js/api.js untuk mempermudah routing REST API / Mock
    // (Fungsi asli telah dihapus dari file ini untuk mencegah tumpang tindih)

    function switchTabWarga(tab) {
      const tabAjukan = document.getElementById('tabAjukanSurat');
      const tabStatus = document.getElementById('tabStatusSurat');
      const panelAjukan = document.getElementById('panelAjukanSurat');
      const panelStatus = document.getElementById('panelStatusSurat');

      if (tab === 'ajukan') {
        tabAjukan.className = "w-full py-2.5 sm:py-3 px-2 sm:px-4 text-center font-bold text-xs sm:text-sm text-blue-600 focus:outline-none flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl";
        tabStatus.className = "w-full py-2.5 sm:py-3 px-2 sm:px-4 text-center font-bold text-xs sm:text-sm text-slate-500 hover:text-blue-600 focus:outline-none flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl";
        panelAjukan.style.display = 'block';
        panelStatus.style.display = 'none';
        trigger3DPageFlip(panelAjukan, 'prev');
        resetFormWarga();
      } else {
        tabAjukan.className = "w-full py-2.5 sm:py-3 px-2 sm:px-4 text-center font-bold text-xs sm:text-sm text-slate-500 hover:text-blue-600 focus:outline-none flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl";
        tabStatus.className = "w-full py-2.5 sm:py-3 px-2 sm:px-4 text-center font-bold text-xs sm:text-sm text-blue-600 focus:outline-none flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl";
        panelAjukan.style.display = 'none';
        panelStatus.style.display = 'block';
        trigger3DPageFlip(panelStatus, 'next');

        const resArea = document.getElementById('statusResultArea');
        if (resArea) resArea.innerHTML = '';

        const cariNikInput = document.getElementById('statusCariNik');
        if (cariNikInput) cariNikInput.value = '';
      }
    }

    function loadPermintaanSuratLangsung() {
      if (typeof loadPermintaanSuratDirect === 'function') {
        loadPermintaanSuratDirect();
      }
    }

    function toggleMobileSidebarDrawer() {
      try {
        if (typeof $ !== 'undefined' && $('[data-widget="pushmenu"]').length && typeof $('[data-widget="pushmenu"]').PushMenu === 'function') {
          $('[data-widget="pushmenu"]').PushMenu('toggle');
          return;
        }
      } catch (e) {}
      const isOpen = document.body.classList.contains('sidebar-open');
      document.body.classList.toggle('sidebar-open', !isOpen);
      document.body.classList.toggle('sidebar-closed', isOpen);
      document.body.classList.toggle('sidebar-collapse', isOpen);
    }

    function bukaSheetMenuLainnyaMobile() {
      const el = document.getElementById('jknMenuLainnyaBackdrop');
      if (el) el.classList.add('open');
    }

    function tutupSheetMenuLainnyaMobile(event) {
      if (event && event.target && event.target.id !== 'jknMenuLainnyaBackdrop') return;
      const el = document.getElementById('jknMenuLainnyaBackdrop');
      if (el) el.classList.remove('open');
    }

    function initJknCarouselDots() {
      const track = document.getElementById('jknBannerCarousel');
      const dotsWrap = document.getElementById('jknBannerDots');
      if (!track || !dotsWrap) return;
      const dots = dotsWrap.querySelectorAll('.jkn-carousel-dot');
      if (!dots.length) return;
      let rafId = null;
      track.addEventListener('scroll', function () {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(function () {
          const cards = track.querySelectorAll('.jkn-banner-card');
          if (!cards.length) return;
          const cardWidth = cards[0].offsetWidth + 12;
          const idx = Math.max(0, Math.min(dots.length - 1, Math.round(track.scrollLeft / Math.max(1, cardWidth))));
          dots.forEach((d, i) => d.classList.toggle('active', i === idx));
        });
      }, { passive: true });
    }

    function toggleMobileSuperAppStatistik() {
      const wrap = document.getElementById('dashboardFullAnalyticsWrapper');
      const btnText = document.getElementById('btnMobileStatistikLabel');
      if (!wrap) return;
      const isShowing = wrap.classList.toggle('show-mobile-stats');
      if (btnText) {
        btnText.innerText = isShowing ? 'Tutup' : 'Statistik';
      }
      if (isShowing) {
        setTimeout(() => {
          wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
    }

    function bukaMenuPengaturanDariSuperApp(targetTab) {
      if (currentUserRole === 'petugas' && targetTab !== 'nomor') {
        if (targetTab === 'users') {
          if (typeof bukaProfilPengguna === 'function') bukaProfilPengguna();
          return;
        }
        Swal.fire({
          icon: 'info',
          title: 'Khusus Administrator',
          text: 'Menu pengaturan ini hanya dapat diakses oleh Administrator Utama. Membuka pengaturan Format & Nomor Surat.',
          timer: 2000,
          showConfirmButton: false
        });
        loadPengaturan('nomor');
        return;
      }
      loadPengaturan(targetTab);
    }

    let dashLiveFeedCache = [];
    let dashLiveFeedMode = 'menunggu';

    function getSapaanWaktuIndonesia() {
      const jam = new Date().getHours();
      if (jam >= 4 && jam < 11) return 'Selamat Pagi';
      if (jam >= 11 && jam < 15) return 'Selamat Siang';
      if (jam >= 15 && jam < 18) return 'Selamat Sore';
      return 'Selamat Malam';
    }

    function switchDashLiveFeedTab(mode) {
      dashLiveFeedMode = mode === 'semua' ? 'semua' : 'menunggu';
      const tabMenunggu = document.getElementById('dashFeedTabMenunggu');
      const tabSemua = document.getElementById('dashFeedTabSemua');
      if (tabMenunggu) tabMenunggu.classList.toggle('active', dashLiveFeedMode === 'menunggu');
      if (tabSemua) tabSemua.classList.toggle('active', dashLiveFeedMode === 'semua');
      renderDashboardLiveFeed();
    }

    function renderDashboardLiveFeed() {
      const container = document.getElementById('dashLiveFeedList');
      if (!container) return;

      const list = Array.isArray(dashLiveFeedCache) ? dashLiveFeedCache.slice().reverse() : [];
      const waitingList = list.filter(r => r.status === 'Menunggu');

      const badgeFeed = document.getElementById('dashLiveFeedBadge');
      if (badgeFeed) {
        badgeFeed.innerText = `${waitingList.length} Menunggu`;
      }
      const tabMenunggu = document.getElementById('dashFeedTabMenunggu');
      if (tabMenunggu) {
        tabMenunggu.innerText = `Menunggu (${waitingList.length})`;
      }

      const targetList = (dashLiveFeedMode === 'menunggu' ? waitingList : list).slice(0, 8);

      if (targetList.length === 0) {
        const emptyTitle = dashLiveFeedMode === 'menunggu'
          ? 'Semua antrean sudah terproses!'
          : 'Belum ada permohonan surat mandiri.';
        const emptySub = dashLiveFeedMode === 'menunggu'
          ? 'Tidak ada permohonan warga yang menunggu verifikasi saat ini.'
          : 'Pengajuan warga dari Portal Mandiri akan langsung muncul di sini.';
        container.innerHTML = `
          <div class="py-10 px-4 text-center flex flex-col items-center justify-center gap-2">
            <div class="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-500 flex items-center justify-center text-lg">
              <i class="fas fa-check-circle"></i>
            </div>
            <div class="text-xs font-extrabold text-slate-800">${emptyTitle}</div>
            <p class="text-[11px] text-slate-500 max-w-[220px] m-0 leading-relaxed">${emptySub}</p>
            ${dashLiveFeedMode === 'menunggu' && list.length > 0 ? `
              <button type="button" onclick="switchDashLiveFeedTab('semua')" class="mt-1 px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-bold border-0 cursor-pointer">
                Lihat Riwayat Terbaru
              </button>
            ` : ''}
          </div>
        `;
        return;
      }

      container.innerHTML = targetList.map(r => {
        let stClass = 'st-selesai';
        let stPill = '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9.5px] font-extrabold uppercase">Selesai</span>';
        let quickAction = '';

        if (r.status === 'Menunggu') {
          stClass = 'st-menunggu';
          stPill = '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9.5px] font-extrabold uppercase">Menunggu</span>';
          quickAction = `
            <button type="button" onclick="prosesPengajuanWarga('${escJS(r.id)}')" class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold inline-flex items-center gap-1 shadow-sm border-0 cursor-pointer shrink-0">
              <i class="fas fa-cog text-[9px]"></i> Proses
            </button>
          `;
        } else if (r.status === 'Proses TTE') {
          stClass = 'st-tte';
          stPill = '<span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[9.5px] font-extrabold uppercase">Proses TTE</span>';
          quickAction = `
            <button type="button" onclick="loadRegisterTTE()" class="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0">
              <i class="fas fa-fingerprint text-[9px]"></i> TTE
            </button>
          `;
        } else if (r.status === 'Ditolak') {
          stClass = 'st-ditolak';
          stPill = '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[9.5px] font-extrabold uppercase">Ditolak</span>';
          quickAction = `
            <button type="button" onclick="loadPermintaanSuratMandiri()" class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold cursor-pointer shrink-0">
              Detail
            </button>
          `;
        } else if (r.file_pdf) {
          quickAction = `
            <a href="${r.file_pdf}" target="_blank" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold inline-flex items-center gap-1 no-underline shrink-0">
              <i class="fas fa-file-pdf text-[9px]"></i> PDF
            </a>
          `;
        }

        const thumb = getGoogleDriveThumbnail(r.foto_wajah);
        const initials = (r.nama || 'W').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
        const avatarHtml = r.foto_wajah
          ? `<img src="${thumb || r.foto_wajah}" onclick="lihatFotoBesar('${escJS(r.foto_wajah)}', 'Foto Wajah Pemohon')" class="w-9 h-9 rounded-full object-cover border border-slate-200 shadow-sm cursor-pointer shrink-0" title="Klik untuk lihat foto wajah">`
          : `<div class="w-9 h-9 rounded-full bg-slate-200 text-slate-700 font-extrabold text-[11px] flex items-center justify-center shrink-0">${initials}</div>`;

        return `
          <div class="bento-feed-item ${stClass}">
            <div class="flex items-start gap-2.5">
              ${avatarHtml}
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-1.5">
                  <span class="text-xs font-extrabold text-slate-900 truncate">${r.nama || 'Warga'}</span>
                  ${stPill}
                </div>
                <div class="text-[11px] font-semibold text-blue-700 truncate mt-0.5">${r.jenis_surat || 'Surat Keterangan'}</div>
                <div class="flex items-center justify-between gap-2 mt-1.5">
                  <span class="text-[10px] text-slate-500 font-mono truncate">
                    <i class="far fa-clock mr-0.5 text-slate-400"></i>${r.tanggal || '-'}
                  </span>
                  ${quickAction}
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    function muatLiveFeedAntreanDashboard(forceRefresh = false) {
      const container = document.getElementById('dashLiveFeedList');
      const iconRefresh = document.getElementById('iconRefreshLiveFeed');
      if (iconRefresh) iconRefresh.classList.add('fa-spin');
      if (forceRefresh && typeof API_CACHE !== 'undefined' && typeof API_CACHE.invalidateQuery === 'function') {
        API_CACHE.invalidateQuery('getPermintaanSurat');
      }
      amankanPanggilanGAS('getPermintaanSurat')
        .then(function (data) {
          const mandiriData = Array.isArray(data) ? data.filter(r => r.id && r.id.toString().indexOf('REQ-MND-') === 0) : [];
          dashLiveFeedCache = mandiriData;
          dataPermintaanMandiriGlobal = mandiriData;
          const countMenunggu = mandiriData.filter(r => r.status === 'Menunggu').length;
          updateBadgeAntreanBottomNav(countMenunggu);
          renderDashboardLiveFeed();
        })
        .catch(function (err) {
          if (container) {
            container.innerHTML = `<div class="py-6 text-center text-xs text-rose-500 font-semibold">Gagal memuat antrean: ${err.message}</div>`;
          }
        })
        .finally(function () {
          if (iconRefresh) iconRefresh.classList.remove('fa-spin');
        });
    }

    function loadDashboard() {
      setActiveNav('nav-dashboard');
      const activeName = (document.getElementById('namaLogin') && document.getElementById('namaLogin').innerText.trim()) || 'Admin Desa';
      const activeRoleLabel = currentUserRole === 'petugas' ? 'Petugas Layanan' : 'Administrator';

      document.getElementById('content').innerHTML = `
        <div class="fade-in space-y-3">
          <!-- =================================================================== -->
          <!-- BERANDA HYBRID "JKN PLUS" (KHUSUS APK / SMARTPHONE <= 768px)        -->
          <!-- =================================================================== -->
          <div id="mobileSuperAppLauncher">
            <div class="jkn-mobile-shell">
              <!-- 1. Header Gelombang Dinamis (Mengikuti Tema 16 Juta Warna Personal) -->
              <div class="jkn-wave-header">
                <svg class="jkn-wave-ribbon" viewBox="0 0 360 110" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M-10,65 C80,25 180,95 370,35 L370,110 L-10,110 Z" fill="#ffffff" opacity="0.45"/>
                  <path d="M-10,85 C110,45 210,100 370,58 L370,110 L-10,110 Z" fill="#10b981" opacity="0.35"/>
                </svg>

                <div class="relative z-10 flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <button type="button" onclick="toggleMobileSidebarDrawer()" class="jkn-header-icon-btn shrink-0" title="Buka Menu Sidebar">
                      <i class="fas fa-bars text-sm"></i>
                    </button>
                    <div class="w-9 h-9 rounded-2xl bg-white/20 backdrop-blur border border-white/30 p-1.5 flex items-center justify-center shrink-0 shadow-sm">
                      <img src="img/logo-desa.png" class="w-6 h-6 object-contain" onerror="this.src='https://upload.wikimedia.org/wikipedia/commons/b/bc/Garuda_Pancasila_Coat_of_Arms_of_Indonesia.svg'">
                    </div>
                    <div class="min-w-0 leading-tight">
                      <div class="text-xs font-extrabold tracking-tight text-white truncate">e-Pelayanan</div>
                      <div class="text-[10.5px] font-semibold text-white/85 truncate">Desa Tegalsari</div>
                    </div>
                  </div>

                  <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="bukaModalTemaWarna()" class="jkn-header-icon-btn" title="Ganti Tema 16 Juta Warna">
                      <i class="fas fa-palette text-xs"></i>
                    </button>
                    <button type="button" onclick="toggleSuaraNotifikasiAdmin()" class="jkn-header-icon-btn" title="Saklar Suara Notifikasi">
                      <i id="iconJknHeaderVoice" class="fas fa-volume-up text-xs"></i>
                    </button>
                    <button type="button" onclick="bukaPanelNotifikasiRealtime()" class="jkn-header-icon-btn" title="Pusat Notifikasi Real-Time">
                      <i id="iconJknHeaderBell" class="fas fa-bell text-sm"></i>
                      <span id="jknHeaderBadgeMandiri" class="jkn-header-badge" style="display: none;">0</span>
                    </button>
                  </div>
                </div>

                <!-- Lengkungan Putih Halus di Bawah Header -->
                <svg class="jkn-wave-cutout" viewBox="0 0 360 24" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0,18 Q115,0 235,14 T360,8 L360,24 L0,24 Z" fill="#ffffff"/>
                </svg>
              </div>

              <!-- 2. Tubuh Utama Beranda Hybrid JKN Plus -->
              <div class="jkn-mobile-body space-y-4">
                <!-- Baris Sapaan ala Mobile JKN -->
                <div class="flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="flex items-center gap-1.5">
                      <span class="text-[15px] font-extrabold text-slate-900 tracking-tight truncate">Hi, ${activeName}</span>
                      <span class="jkn-verified-tick" title="Akun Petugas Terverifikasi"><i class="fas fa-check"></i></span>
                    </div>
                    <div class="text-[11px] font-medium text-slate-500 mt-0.5 truncate">
                      ${activeRoleLabel} • <span id="mobileSuperAppAntreanText" class="font-bold text-slate-700">0 Antrean Baru</span>
                    </div>
                  </div>

                  <div class="flex items-center gap-2 shrink-0">
                    <button type="button" onclick="toggleMobileSuperAppStatistik()" class="jkn-stat-toggle-btn">
                      <i class="fas fa-chart-pie text-[10px]"></i>
                      <span id="btnMobileStatistikLabel">Statistik</span>
                    </button>
                    <span class="text-[10px] font-extrabold text-slate-400 font-mono">v2.9</span>
                  </div>
                </div>

                <!-- 3 Pil Status KPI Live (Antrean, Perlu TTE, Penduduk) -->
                <div class="jkn-kpi-strip">
                  <button type="button" onclick="loadPermintaanSuratMandiri()" class="jkn-kpi-pill kpi-rose">
                    <span id="mobileKpiAntrean" class="jkn-kpi-num text-rose-600">0</span>
                    <span class="jkn-kpi-label text-rose-700">Antrean</span>
                  </button>
                  <button type="button" onclick="loadRegisterTTE()" class="jkn-kpi-pill kpi-amber">
                    <span id="mobileKpiTte" class="jkn-kpi-num text-amber-600">0</span>
                    <span class="jkn-kpi-label text-amber-700">Perlu TTE</span>
                  </button>
                  <button type="button" onclick="loadPenduduk()" class="jkn-kpi-pill kpi-emerald">
                    <span id="mobileStripTotalPenduduk" class="jkn-kpi-num text-emerald-600">0</span>
                    <span class="jkn-kpi-label text-emerald-700">Penduduk</span>
                  </button>
                </div>

                <!-- Grid 4 x 3 = 12 Ikon Lingkaran Pastel ala Mobile JKN -->
                <div class="jkn-menu-grid pt-1">
                  <!-- 1. Kependudukan -->
                  <button type="button" onclick="loadPenduduk()" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-sky">
                      <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
                        <rect x="13" y="6" width="24" height="15" rx="3" fill="#dbeafe" stroke="#0284c7" stroke-width="1.6"/>
                        <circle cx="19" cy="13.5" r="2.5" fill="#0284c7"/>
                        <rect x="24" y="10" width="9" height="2" rx="1" fill="#38bdf8"/>
                        <rect x="24" y="14" width="6" height="2" rx="1" fill="#7dd3fc"/>
                        <circle cx="16" cy="27" r="4.5" fill="#fcd34d"/>
                        <path d="M9 39C9 34.5 12 32 16 32C20 32 23 34.5 23 39H9Z" fill="#0284c7"/>
                        <circle cx="32" cy="27" r="4.5" fill="#fbbf24"/>
                        <path d="M25 39C25 34.5 28 32 32 32C36 32 39 34.5 39 39H25Z" fill="#10b981"/>
                        <circle cx="24" cy="30" r="3.8" fill="#fde68a"/>
                        <path d="M18.5 40C18.5 36.5 21 34.5 24 34.5C27 34.5 29.5 36.5 29.5 40H18.5Z" fill="#f59e0b"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">Penduduk</span>
                  </button>

                  <!-- 2. Buat Surat -->
                  <button type="button" onclick="buatSurat()" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-amber">
                      <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
                        <rect x="8" y="11" width="22" height="28" rx="3" fill="#fbbf24" opacity="0.4"/>
                        <rect x="12" y="7" width="23" height="31" rx="3" fill="#ffffff" stroke="#d97706" stroke-width="1.6"/>
                        <rect x="16" y="13" width="15" height="2.2" rx="1.1" fill="#475569"/>
                        <rect x="16" y="18" width="15" height="2.2" rx="1.1" fill="#94a3b8"/>
                        <rect x="16" y="23" width="10" height="2.2" rx="1.1" fill="#94a3b8"/>
                        <path d="M16 31C18 29.5 20 32 22 30.5" stroke="#2563eb" stroke-width="1.8" stroke-linecap="round"/>
                        <circle cx="33" cy="31" r="6" fill="#f59e0b" stroke="#ffffff" stroke-width="1.5"/>
                        <path d="M30.5 31L32.2 32.7L35.6 29.3" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">Buat Surat</span>
                  </button>

                  <!-- 3. Surat Mandiri -->
                  <button type="button" onclick="loadPermintaanSuratMandiri()" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-blue">
                      <span id="mobileGridBadgeMandiri" class="jkn-badge-count" style="display: none;">0</span>
                      <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
                        <line x1="24" y1="5" x2="24" y2="14" stroke="#475569" stroke-width="1.6"/>
                        <rect x="24.5" y="5" width="8" height="3" fill="#ef4444"/>
                        <rect x="24.5" y="8" width="8" height="3" fill="#ffffff" stroke="#cbd5e1" stroke-width="0.6"/>
                        <path d="M10 21L24 12L38 21H10Z" fill="#2563eb"/>
                        <rect x="13" y="21" width="22" height="17" fill="#ffffff" stroke="#3b82f6" stroke-width="1.4"/>
                        <rect x="17" y="25" width="3.5" height="13" fill="#93c5fd"/>
                        <rect x="22.25" y="25" width="3.5" height="13" fill="#1d4ed8"/>
                        <rect x="27.5" y="25" width="3.5" height="13" fill="#93c5fd"/>
                        <rect x="10" y="38" width="28" height="3" rx="1.5" fill="#10b981"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">Surat Mandiri</span>
                  </button>

                  <!-- 4. Approval TTE -->
                  <button type="button" onclick="loadRegisterTTE()" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-rose">
                      <span id="mobileGridBadgeTte" class="jkn-badge-count" style="display: none;">0</span>
                      <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
                        <circle cx="19" cy="15" r="5" fill="#fbbf24"/>
                        <path d="M10 35C10 28.5 14 25 19 25C24 25 28 28.5 28 35H10Z" fill="#db2777"/>
                        <rect x="24" y="22" width="16" height="12" rx="2" fill="#1e293b" stroke="#475569" stroke-width="1.2"/>
                        <rect x="26" y="24" width="12" height="8" rx="1" fill="#38bdf8"/>
                        <rect x="9" y="35" width="31" height="3.5" rx="1.5" fill="#64748b"/>
                        <circle cx="35" cy="14" r="6" fill="#10b981" stroke="#ffffff" stroke-width="1.5"/>
                        <path d="M32.5 14L34.2 15.8L37.8 12.2" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">Approval TTE</span>
                  </button>

                  <!-- 5. Surat Langsung -->
                  <button type="button" onclick="loadPermintaanSuratDirect()" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-mint">
                      <svg width="30" height="30" viewBox="0 0 40 40" fill="none">
                        <rect x="11" y="6" width="18" height="9" rx="1.5" fill="#bbf7d0" stroke="#059669" stroke-width="1.4"/>
                        <rect x="7" y="14" width="26" height="14" rx="3" fill="#059669"/>
                        <circle cx="29" cy="18" r="1.5" fill="#fde047"/>
                        <rect x="11" y="23" width="18" height="11" rx="1.5" fill="#ffffff" stroke="#475569" stroke-width="1.4"/>
                        <line x1="14" y1="27" x2="26" y2="27" stroke="#059669" stroke-width="1.6" stroke-linecap="round"/>
                        <line x1="14" y1="30.5" x2="22" y2="30.5" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">Surat Langsung</span>
                  </button>

                  <!-- 6. Arsip Surat -->
                  <button type="button" onclick="loadArsipSurat()" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-orange">
                      <svg width="30" height="30" viewBox="0 0 40 40" fill="none">
                        <path d="M6 12C6 10.3431 7.34315 9 9 9H16L19 12H31C32.6569 12 34 13.3431 34 15V29C34 30.6569 32.6569 32 31 32H9C7.34315 32 6 30.6569 6 29V12Z" fill="#ea580c"/>
                        <rect x="11" y="7" width="18" height="12" rx="2" fill="#ffffff" stroke="#2563eb" stroke-width="1.4"/>
                        <line x1="14" y1="11" x2="25" y2="11" stroke="#2563eb" stroke-width="1.5" stroke-linecap="round"/>
                        <path d="M6 16H34V29C34 30.6569 32.6569 32 31 32H9C7.34315 32 6 30.6569 6 29V16Z" fill="#fb923c"/>
                        <circle cx="29" cy="27" r="5.5" fill="#10b981" stroke="#ffffff" stroke-width="1.4"/>
                        <path d="M26.8 27L28.3 28.5L31.4 25.4" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">Arsip Surat</span>
                  </button>

                  <!-- 7. Akun & Sesi / Profil Saya -->
                  <button type="button" onclick="bukaMenuPengaturanDariSuperApp('users')" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-indigo">
                      <svg width="30" height="30" viewBox="0 0 40 40" fill="none">
                        <rect x="6" y="9" width="22" height="15" rx="2.5" fill="#e0e7ff" stroke="#4f46e5" stroke-width="1.5"/>
                        <rect x="13" y="24" width="8" height="3" fill="#64748b"/>
                        <line x1="10" y1="27" x2="24" y2="27" stroke="#475569" stroke-width="1.8" stroke-linecap="round"/>
                        <rect x="25" y="16" width="9" height="16" rx="2" fill="#ffffff" stroke="#059669" stroke-width="1.6"/>
                        <circle cx="29.5" cy="29.5" r="1" fill="#059669"/>
                        <circle cx="17" cy="16.5" r="3.5" fill="#4f46e5"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">${currentUserRole === 'petugas' ? 'Profil Saya' : 'Akun & Sesi'}</span>
                  </button>

                  <!-- 8. Template Surat -->
                  <button type="button" onclick="bukaMenuPengaturanDariSuperApp('templates')" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-violet">
                      <svg width="30" height="30" viewBox="0 0 40 40" fill="none">
                        <rect x="9" y="6" width="22" height="28" rx="3" fill="#ffffff" stroke="#7c3aed" stroke-width="1.5"/>
                        <rect x="13" y="11" width="14" height="3.5" rx="1" fill="#7c3aed"/>
                        <rect x="13" y="17" width="14" height="2" rx="1" fill="#c4b5fd"/>
                        <rect x="13" y="21" width="14" height="2" rx="1" fill="#c4b5fd"/>
                        <rect x="13" y="25" width="9" height="2" rx="1" fill="#c4b5fd"/>
                        <circle cx="28" cy="28" r="5" fill="#4f46e5" stroke="#ffffff" stroke-width="1.3"/>
                        <path d="M26 28H30M28 26V30" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">Template</span>
                  </button>

                  <!-- 9. Nomor Surat -->
                  <button type="button" onclick="bukaMenuPengaturanDariSuperApp('nomor')" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-cyan">
                      <svg width="30" height="30" viewBox="0 0 40 40" fill="none">
                        <path d="M7 10C7 8.89543 7.89543 8 9 8H19V31H9C7.89543 31 7 30.1046 7 29V10Z" fill="#cffafe" stroke="#0891b2" stroke-width="1.4"/>
                        <path d="M33 10C33 8.89543 32.1046 8 31 8H21V31H31C32.1046 31 33 30.1046 33 29V10Z" fill="#ffffff" stroke="#0891b2" stroke-width="1.4"/>
                        <rect x="10" y="13" width="6" height="4" rx="1" fill="#0891b2"/>
                        <rect x="10" y="20" width="6" height="4" rx="1" fill="#10b981"/>
                        <line x1="24" y1="14" x2="29" y2="14" stroke="#64748b" stroke-width="1.6" stroke-linecap="round"/>
                        <line x1="24" y1="19" x2="29" y2="19" stroke="#64748b" stroke-width="1.6" stroke-linecap="round"/>
                        <line x1="24" y1="24" x2="28" y2="24" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">Nomor Surat</span>
                  </button>

                  <!-- 10. Pejabat Desa -->
                  <button type="button" onclick="bukaMenuPengaturanDariSuperApp('pejabat')" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-yellow">
                      <svg width="30" height="30" viewBox="0 0 40 40" fill="none">
                        <circle cx="20" cy="13" r="5.5" fill="#f59e0b"/>
                        <path d="M10 31C10 24.8 14.2 21 20 21C25.8 21 30 24.8 30 31H10Z" fill="#1e40af"/>
                        <path d="M19 21L20 28L21 21H19Z" fill="#ef4444"/>
                        <circle cx="29" cy="27" r="5" fill="#10b981" stroke="#ffffff" stroke-width="1.3"/>
                        <path d="M27.2 27L28.5 28.3L31 25.8" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">Pejabat Desa</span>
                  </button>

                  <!-- 11. Server WA -->
                  <button type="button" onclick="bukaMenuPengaturanDariSuperApp('fonnte')" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-emerald">
                      <svg width="30" height="30" viewBox="0 0 40 40" fill="none">
                        <path d="M20 7C12.82 7 7 12.6 7 19.5C7 22.1 7.83 24.52 9.25 26.52L7.8 32.2L13.72 30.65C15.62 31.52 17.75 32 20 32C27.18 32 33 26.4 33 19.5C33 12.6 27.18 7 20 7Z" fill="#10b981"/>
                        <rect x="15" y="14.5" width="4" height="4" rx="0.8" fill="#ffffff"/>
                        <rect x="21" y="14.5" width="4" height="4" rx="0.8" fill="#ffffff"/>
                        <rect x="15" y="20.5" width="4" height="4" rx="0.8" fill="#ffffff"/>
                        <rect x="21" y="20.5" width="4" height="4" rx="0.8" fill="#dcfce7"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">Server WA</span>
                  </button>

                  <!-- 12. Menu Lainnya (Bottom Sheet ala Mobile JKN) -->
                  <button type="button" onclick="bukaSheetMenuLainnyaMobile()" class="jkn-menu-btn">
                    <div class="jkn-circle-icon c-teal">
                      <svg width="26" height="26" viewBox="0 0 28 28" fill="none">
                        <rect x="3" y="3" width="9" height="9" rx="2.2" fill="#0f4c81"/>
                        <rect x="16" y="3" width="9" height="9" rx="2.2" transform="rotate(14 20.5 7.5)" fill="#10b981"/>
                        <rect x="3" y="16" width="9" height="9" rx="2.2" fill="#0f4c81"/>
                        <rect x="16" y="16" width="9" height="9" rx="2.2" fill="#0f4c81"/>
                      </svg>
                    </div>
                    <span class="jkn-menu-label">Lainnya</span>
                  </button>
                </div>

                <!-- 3. Carousel Banner Informasi Geser ala Mobile JKN -->
                <div class="pt-1">
                  <div id="jknBannerCarousel" class="jkn-carousel-track">
                    <!-- Slide 1: Prioritas Antrean & TTE -->
                    <div onclick="loadPermintaanSuratMandiri()" class="jkn-banner-card jkn-banner-primary">
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-[10px] font-extrabold uppercase tracking-wider text-white/85">PRIORITAS LAYANAN HARI INI</span>
                        <span class="px-2 py-0.5 rounded-full bg-white/20 text-[9.5px] font-extrabold text-white">LIVE</span>
                      </div>
                      <div class="text-[15px] font-extrabold text-white mt-1 leading-snug">
                        <span id="mobileBannerAntreanCount">0</span> Surat Mandiri • <span id="mobileBannerTteCount">0</span> Perlu TTE
                      </div>
                      <div class="text-[11px] text-white/90 mt-1 flex items-center justify-between">
                        <span>Ketuk untuk proses antrean warga sekarang</span>
                        <i class="fas fa-arrow-right text-[10px]"></i>
                      </div>
                    </div>

                    <!-- Slide 2: Sebaran Penduduk 3 Dusun -->
                    <div onclick="loadPenduduk()" class="jkn-banner-card jkn-banner-emerald">
                      <div class="text-[10px] font-extrabold uppercase tracking-wider text-emerald-100">DATA KEPENDUDUKAN DESA</div>
                      <div class="text-[15px] font-extrabold text-white mt-1 leading-snug">
                        <span id="mobileBannerTotalPenduduk">0</span> Warga Terdaftar
                      </div>
                      <div id="mobileStripDusunInfo" class="text-[11px] text-emerald-50 mt-1 truncate">
                        Krajan 1 • Krajan 2 • Mojoroto
                      </div>
                    </div>

                    <!-- Slide 3: Arsip Surat & Rasio TTE -->
                    <div onclick="loadArsipSurat()" class="jkn-banner-card jkn-banner-indigo">
                      <div class="text-[10px] font-extrabold uppercase tracking-wider text-slate-300">ARSIP & PENGESAHAN TTE</div>
                      <div class="text-[15px] font-extrabold text-white mt-1 leading-snug">
                        <span id="mobileBannerTotalSurat">0</span> Dokumen Terbit
                      </div>
                      <div class="text-[11px] text-slate-200 mt-1 flex items-center justify-between">
                        <span id="mobileBannerRasioTte">Rasio TTE Sah: 0%</span>
                        <i class="fas fa-archive text-[11px] text-emerald-400"></i>
                      </div>
                    </div>

                    <!-- Slide 4: Portal Mandiri Warga -->
                    <div onclick="switchKePortalWarga()" class="jkn-banner-card jkn-banner-soft">
                      <div class="text-[10px] font-extrabold uppercase tracking-wider text-blue-600">PORTAL MANDIRI WARGA</div>
                      <div class="text-[15px] font-extrabold text-slate-900 mt-1 leading-snug">
                        Layanan Daring 24 Jam
                      </div>
                      <div class="text-[11px] text-slate-600 mt-1 flex items-center justify-between">
                        <span>Buka tampilan halaman publik warga</span>
                        <i class="fas fa-external-link-alt text-[10px] text-blue-600"></i>
                      </div>
                    </div>
                  </div>

                  <!-- Indikator Titik Carousel -->
                  <div id="jknBannerDots" class="jkn-carousel-dots">
                    <span class="jkn-carousel-dot active"></span>
                    <span class="jkn-carousel-dot"></span>
                    <span class="jkn-carousel-dot"></span>
                    <span class="jkn-carousel-dot"></span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Bottom Sheet Modal "Menu Lainnya" (Khusus Mobile <= 768px) -->
          <div id="jknMenuLainnyaBackdrop" onclick="tutupSheetMenuLainnyaMobile(event)">
            <div class="jkn-bottom-sheet" onclick="event.stopPropagation()">
              <div class="jkn-sheet-handle"></div>
              <div class="flex items-center justify-between mb-4">
                <div>
                  <h4 class="text-sm font-extrabold text-slate-900 m-0">Menu Lainnya & Pengaturan</h4>
                  <p class="text-[11px] text-slate-500 m-0 mt-0.5">Akses cepat utilitas & profil Admin Tegalsari</p>
                </div>
                <button type="button" onclick="tutupSheetMenuLainnyaMobile()" class="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center border-0">
                  <i class="fas fa-times text-xs"></i>
                </button>
              </div>
              <div class="grid grid-cols-4 gap-y-4 gap-x-2 text-center pb-2">
                <button type="button" onclick="tutupSheetMenuLainnyaMobile(); bukaMenuPengaturanDariSuperApp('log')" class="jkn-menu-btn">
                  <div class="jkn-circle-icon c-blue"><i class="fas fa-history text-blue-600 text-lg"></i></div>
                  <span class="jkn-menu-label">Log Aktivitas</span>
                </button>
                <button type="button" onclick="tutupSheetMenuLainnyaMobile(); bukaModalTemaWarna()" class="jkn-menu-btn">
                  <div class="jkn-circle-icon c-violet"><i class="fas fa-palette text-violet-600 text-lg"></i></div>
                  <span class="jkn-menu-label">Tema Warna</span>
                </button>
                <button type="button" onclick="tutupSheetMenuLainnyaMobile(); bukaProfilPengguna()" class="jkn-menu-btn">
                  <div class="jkn-circle-icon c-indigo"><i class="fas fa-user-cog text-indigo-600 text-lg"></i></div>
                  <span class="jkn-menu-label">Profil & Sandi</span>
                </button>
                <button type="button" onclick="tutupSheetMenuLainnyaMobile(); bukaPanduanApkAdmin()" class="jkn-menu-btn">
                  <div class="jkn-circle-icon c-emerald"><i class="fab fa-android text-emerald-600 text-lg"></i></div>
                  <span class="jkn-menu-label">Aplikasi APK</span>
                </button>
                <button type="button" onclick="tutupSheetMenuLainnyaMobile(); switchKePortalWarga()" class="jkn-menu-btn">
                  <div class="jkn-circle-icon c-sky"><i class="fas fa-globe text-sky-600 text-lg"></i></div>
                  <span class="jkn-menu-label">Portal Warga</span>
                </button>
                <button type="button" onclick="tutupSheetMenuLainnyaMobile(); toggleAdminChat(true)" class="jkn-menu-btn">
                  <div class="jkn-circle-icon c-mint"><i class="fas fa-comments text-emerald-600 text-lg"></i></div>
                  <span class="jkn-menu-label">Chat Petugas</span>
                </button>
                <button type="button" onclick="tutupSheetMenuLainnyaMobile(); toggleMobileSuperAppStatistik()" class="jkn-menu-btn">
                  <div class="jkn-circle-icon c-amber"><i class="fas fa-chart-bar text-amber-600 text-lg"></i></div>
                  <span class="jkn-menu-label">Statistik</span>
                </button>
                <button type="button" onclick="tutupSheetMenuLainnyaMobile(); prosesLogout()" class="jkn-menu-btn">
                  <div class="jkn-circle-icon c-rose"><i class="fas fa-sign-out-alt text-rose-600 text-lg"></i></div>
                  <span class="jkn-menu-label">Keluar</span>
                </button>
              </div>
            </div>
          </div>

          <!-- =================================================================== -->
          <!-- DESKTOP BENTO COMMAND CENTER — ADAPTIF SEMUA UKURAN LAYAR PC        -->
          <!-- =================================================================== -->
          <div id="dashboardBentoRoot" class="bento-dash-root space-y-3">
          <div id="desktopDashboardHeroBanner" class="bento-command-banner">
            <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
              <div class="flex items-center gap-3 min-w-0 flex-wrap">
                <h1 class="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight m-0">
                  ${getSapaanWaktuIndonesia()}, <span style="color: var(--accent-primary);">${activeName}</span>
                </h1>
                <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                  <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>Command Center • Tegalsari</span>
                </span>
              </div>

              <!-- Quick Command Dock -->
              <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                <button type="button" onclick="buatSurat()" class="bento-cmd-btn-primary font-bold text-[11.5px] py-1.5 px-3.5 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <i class="fas fa-plus-circle"></i>
                  <span>Buat Surat</span>
                </button>
                <button type="button" onclick="loadPermintaanSuratMandiri()" class="bento-cmd-btn-soft font-bold text-[11.5px] py-1.5 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer relative">
                  <i class="fas fa-inbox text-amber-500"></i>
                  <span>Antrean</span>
                  <span id="dashCmdBadgeMandiri" class="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-extrabold leading-none" style="display: none;">0</span>
                </button>
                <button type="button" onclick="loadRegisterTTE()" class="bento-cmd-btn-soft font-bold text-[11.5px] py-1.5 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <i class="fas fa-fingerprint text-cyan-600"></i>
                  <span>TTE</span>
                </button>
                <button type="button" onclick="switchKePortalWarga()" class="bento-cmd-btn-soft font-bold text-[11.5px] py-1.5 px-3 rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <i class="fas fa-globe text-blue-600"></i>
                  <span>Portal</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Wrapper Statistik & Bento Grid (Selalu tampil di PC, dapat dibuka/tutup lewat tombol 'Statistik' di HP/APK) -->
          <div id="dashboardFullAnalyticsWrapper" class="space-y-3">
            <!-- BARIS 1: 4 Bento KPI Tiles Ringkas (Container-Responsive) -->
            <div class="bento-kpi-grid">
              <!-- Tile 1: Total Penduduk -->
              <div class="bento-kpi-card accent-theme" onclick="loadPenduduk()">
                <div class="flex items-center justify-between mb-1">
                  <span class="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Total Penduduk</span>
                  <span class="w-6 h-6 rounded-lg text-white text-[10px] flex items-center justify-center shadow-sm" style="background: linear-gradient(135deg, var(--accent-primary), var(--accent-hover));">
                    <i class="fas fa-users"></i>
                  </span>
                </div>
                <div class="flex items-end justify-between gap-2">
                  <div class="min-w-0">
                    <span class="bento-kpi-value block" id="totalPenduduk">0</span>
                    <span id="dashTotalKkInline" class="text-[10.5px] font-semibold text-slate-500 block mt-0.5 truncate">Database Warga</span>
                  </div>
                  <svg width="52" height="18" viewBox="0 0 78 28" fill="none" class="shrink-0 mb-0.5">
                    <path d="M2 22C8 22 10 14 16 14C22 14 25 20 31 18C37 16 40 8 46 10C52 12 56 17 62 12C68 7 71 4 76 5" stroke="#10b981" stroke-width="2.6" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>

              <!-- Tile 2: Antrean Mandiri -->
              <div class="bento-kpi-card accent-rose" onclick="loadPermintaanSuratMandiri()">
                <div class="flex items-center justify-between mb-1">
                  <span class="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Antrean Mandiri</span>
                  <span class="px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200 text-[9px] font-extrabold inline-flex items-center gap-1">
                    <span class="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping"></span> LIVE
                  </span>
                </div>
                <div class="flex items-end justify-between gap-2">
                  <div class="min-w-0">
                    <span class="bento-kpi-value text-rose-600 block" id="totalPermintaan">0</span>
                    <span class="text-[10.5px] font-semibold text-slate-500 block mt-0.5 truncate">Menunggu Verifikasi</span>
                  </div>
                  <svg width="52" height="18" viewBox="0 0 78 28" fill="none" class="shrink-0 mb-0.5">
                    <path d="M2 16C8 14 12 22 18 20C24 18 28 8 34 11C40 14 44 23 50 18C56 13 61 5 67 9C71 12 74 16 76 14" stroke="#f43f5e" stroke-width="2.6" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>

              <!-- Tile 3: Menunggu TTE Pejabat -->
              <div class="bento-kpi-card accent-amber" onclick="loadRegisterTTE()">
                <div class="flex items-center justify-between mb-1">
                  <span class="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Menunggu TTE</span>
                  <span class="w-6 h-6 rounded-lg bg-amber-100 text-amber-600 text-[10px] flex items-center justify-center">
                    <i class="fas fa-fingerprint"></i>
                  </span>
                </div>
                <div class="flex items-end justify-between gap-2">
                  <div class="min-w-0">
                    <span class="bento-kpi-value text-amber-600 block" id="dashKpiBelumTte">0</span>
                    <span class="text-[10.5px] font-semibold text-slate-500 block mt-0.5 truncate">Perlu Pengesahan</span>
                  </div>
                  <span class="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg shrink-0">Sahkan →</span>
                </div>
              </div>

              <!-- Tile 4: Arsip Surat Terbit -->
              <div class="bento-kpi-card accent-emerald" onclick="loadArsipSurat()">
                <div class="flex items-center justify-between mb-1">
                  <span class="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Arsip Surat</span>
                  <span class="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-600 text-[10px] flex items-center justify-center">
                    <i class="fas fa-file-pdf"></i>
                  </span>
                </div>
                <div class="flex items-end justify-between gap-2">
                  <div class="min-w-0">
                    <span class="bento-kpi-value text-emerald-700 block" id="totalSurat">0</span>
                    <span id="dashTteRatioInline" class="text-[10.5px] font-semibold text-slate-500 block mt-0.5 truncate">Dokumen Terbit</span>
                  </div>
                  <svg width="52" height="18" viewBox="0 0 78 28" fill="none" class="shrink-0 mb-0.5">
                    <path d="M2 24C9 23 14 17 20 18C26 19 31 12 38 13C45 14 49 7 56 9C63 11 68 3 76 4" stroke="#10b981" stroke-width="2.6" stroke-linecap="round"/>
                  </svg>
                </div>
              </div>
            </div>

            <!-- BARIS 2: 3-KOLOM BENTO ADAPTIF (OTOMATIS SESUAIKAN LEBAR LAYAR PC & SIDEBAR) -->
            <div class="bento-main-grid">
              <!-- KOLOM 1: Demografi Kependudukan & Sebaran Dusun -->
              <div class="bento-panel p-4 flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between border-b border-slate-200/80 pb-2 mb-2.5 gap-2">
                    <h3 class="text-xs font-extrabold text-slate-900 flex items-center gap-2 m-0 min-w-0">
                      <span class="w-6 h-6 rounded-lg text-white inline-flex items-center justify-center text-[10px] shadow-sm shrink-0" style="background: linear-gradient(135deg, var(--accent-primary), var(--accent-hover));">
                        <i class="fas fa-chart-bar"></i>
                      </span>
                      <span class="truncate">Demografi & Sebaran Dusun</span>
                    </h3>
                    <span id="dashTotalKkBadge" class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 shrink-0">0 KK</span>
                  </div>

                  <!-- Baris Gender Ringkas + Dual Progress Bar -->
                  <div class="bento-gender-grid mb-2">
                    <div class="px-2.5 py-2 rounded-xl bg-blue-50/80 border border-blue-200/70 flex items-center justify-between gap-1.5">
                      <div class="flex items-center gap-2 min-w-0">
                        <span class="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center text-xs shrink-0"><i class="fas fa-mars"></i></span>
                        <div class="min-w-0 leading-tight">
                          <span class="text-[9.5px] font-bold uppercase text-blue-700 block">Laki-Laki</span>
                          <span id="dashCountLaki" class="text-xs font-extrabold text-slate-900 truncate block">0 Jiwa</span>
                        </div>
                      </div>
                      <span id="dashPctLaki" class="text-[10.5px] font-extrabold font-mono px-1.5 py-0.5 rounded bg-white text-blue-700 border border-blue-200 shrink-0">0%</span>
                    </div>

                    <div class="px-2.5 py-2 rounded-xl bg-pink-50/80 border border-pink-200/70 flex items-center justify-between gap-1.5">
                      <div class="flex items-center gap-2 min-w-0">
                        <span class="w-7 h-7 rounded-lg bg-pink-600 text-white flex items-center justify-center text-xs shrink-0"><i class="fas fa-venus"></i></span>
                        <div class="min-w-0 leading-tight">
                          <span class="text-[9.5px] font-bold uppercase text-pink-700 block">Perempuan</span>
                          <span id="dashCountPerempuan" class="text-xs font-extrabold text-slate-900 truncate block">0 Jiwa</span>
                        </div>
                      </div>
                      <span id="dashPctPerempuan" class="text-[10.5px] font-extrabold font-mono px-1.5 py-0.5 rounded bg-white text-pink-700 border border-pink-200 shrink-0">0%</span>
                    </div>
                  </div>
                  <div class="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden flex mb-2.5">
                    <div id="dashGenderBarLaki" class="h-full bg-blue-600 transition-all duration-500" style="width: 50%"></div>
                    <div id="dashGenderBarPerempuan" class="h-full bg-pink-500 transition-all duration-500" style="width: 50%"></div>
                  </div>

                  <!-- Kelompok Usia & Top 4 Pekerjaan (2 Kolom Container-Responsive) -->
                  <div class="bento-demo-subgrid">
                    <div class="bg-slate-50/90 border border-slate-200/80 rounded-xl p-2.5">
                      <h4 class="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1 m-0">
                        <i class="fas fa-user-clock text-indigo-500"></i> Kelompok Usia
                      </h4>
                      <div id="dashUsiaContainer" class="space-y-1.5 text-[10.5px] text-slate-600">
                        <div class="text-slate-400 py-1">Menghitung...</div>
                      </div>
                    </div>

                    <div class="bg-slate-50/90 border border-slate-200/80 rounded-xl p-2.5">
                      <h4 class="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1 m-0">
                        <i class="fas fa-briefcase text-emerald-600"></i> Top Pekerjaan
                      </h4>
                      <div id="dashPekerjaanRwContainer" class="space-y-1.5 text-[10.5px] text-slate-600">
                        <div class="text-slate-400 py-1">Memuat...</div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Strip 3 Dusun di Dasar Kartu -->
                <div id="dashDusunStripContainer" class="grid grid-cols-3 gap-2 pt-2.5 mt-2.5 border-t border-slate-100">
                  <div class="px-2 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-center">
                    <div class="text-[9.5px] font-bold text-emerald-700 uppercase">Krajan 1</div>
                    <div class="text-xs font-extrabold font-mono text-slate-900">0</div>
                  </div>
                  <div class="px-2 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-center">
                    <div class="text-[9.5px] font-bold text-emerald-700 uppercase">Krajan 2</div>
                    <div class="text-xs font-extrabold font-mono text-slate-900">0</div>
                  </div>
                  <div class="px-2 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-center">
                    <div class="text-[9.5px] font-bold text-emerald-700 uppercase">Mojoroto</div>
                    <div class="text-xs font-extrabold font-mono text-slate-900">0</div>
                  </div>
                </div>
              </div>

              <!-- KOLOM 2: 5 Layanan Surat Terpopuler & Rasio TTE -->
              <div class="bento-panel p-4 flex flex-col justify-between">
                <div>
                  <div class="flex items-center justify-between border-b border-slate-200/80 pb-2 mb-2.5 gap-1.5">
                    <h3 class="text-xs font-extrabold text-slate-900 flex items-center gap-2 m-0 truncate">
                      <span class="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-600 inline-flex items-center justify-center text-[10px] shrink-0">
                        <i class="fas fa-chart-pie"></i>
                      </span>
                      <span class="truncate">5 Layanan Terpopuler</span>
                    </h3>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <span id="dashTteRatioBadge" class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">TTE: 0%</span>
                      <button type="button" onclick="loadArsipSurat()" class="text-[10.5px] font-bold text-blue-600 hover:text-blue-800 bg-transparent border-0 cursor-pointer p-0">Rekap →</button>
                    </div>
                  </div>

                  <div id="dashTopSuratContainer" class="space-y-2">
                    <div class="text-slate-400 text-xs py-6 text-center">Menganalisis tren layanan...</div>
                  </div>
                </div>

                <div class="pt-2.5 mt-2.5 border-t border-slate-100 space-y-1.5">
                  <div class="flex items-center justify-between text-[11px] text-slate-600">
                    <span><i class="fas fa-check-double text-emerald-500 mr-1"></i>Sudah TTE: <strong id="dashCountSudahTte" class="text-slate-900">0</strong></span>
                    <span><i class="fas fa-clock text-amber-500 mr-1"></i>Belum: <strong id="dashCountBelumTte" class="text-slate-900">0</strong></span>
                  </div>
                  <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div id="dashTteProgressBar" class="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500" style="width: 0%"></div>
                  </div>
                </div>
              </div>

              <!-- KOLOM 3: LIVE FEED ANTREAN REAL-TIME -->
              <div id="dashLiveFeedCard" class="bento-panel p-4 flex flex-col justify-between">
                <div class="flex flex-col flex-1 min-h-0">
                  <div class="flex items-center justify-between gap-1.5 pb-2 mb-2 border-b border-slate-200/80">
                    <div class="flex items-center gap-1.5 min-w-0">
                      <span class="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0"></span>
                      <h3 class="text-xs font-extrabold text-slate-900 m-0 truncate">Live Feed</h3>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                      <span id="dashLiveFeedBadge" class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[9.5px] font-extrabold">0</span>
                      <button type="button" onclick="muatLiveFeedAntreanDashboard(true)" title="Segarkan Antrean" class="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 border-0 inline-flex items-center justify-center cursor-pointer">
                        <i id="iconRefreshLiveFeed" class="fas fa-sync-alt text-[10px]"></i>
                      </button>
                    </div>
                  </div>

                  <!-- Filter Tab Mini -->
                  <div class="flex items-center justify-between gap-1 mb-2">
                    <div class="bento-feed-tabs">
                      <button type="button" id="dashFeedTabMenunggu" onclick="switchDashLiveFeedTab('menunggu')" class="bento-feed-tab active">Menunggu (0)</button>
                      <button type="button" id="dashFeedTabSemua" onclick="switchDashLiveFeedTab('semua')" class="bento-feed-tab">Terbaru</button>
                    </div>
                  </div>

                  <!-- Daftar Feed -->
                  <div id="dashLiveFeedList" class="bento-feed-scroll space-y-2 flex-1">
                    <div class="py-8 text-center text-[11px] text-slate-400">
                      <i class="fas fa-circle-notch fa-spin mr-1"></i> Memuat antrean...
                    </div>
                  </div>
                </div>

                <!-- Footer Live Feed Ringkas -->
                <div class="pt-2.5 mt-2 border-t border-slate-100">
                  <button type="button" onclick="loadPermintaanSuratMandiri()" class="w-full py-2 px-3 rounded-xl font-bold text-[11px] text-white border-0 cursor-pointer inline-flex items-center justify-center gap-1.5 bento-cmd-btn-primary">
                    <span>Kelola Semua Antrean</span>
                    <i class="fas fa-arrow-right text-[9px]"></i>
                  </button>
                </div>
              </div>
            </div>

            <!-- BARIS 3: Strip Alur Penerbitan 1 Baris Super Ringkas -->
            <div class="bento-panel px-4 py-2 hidden lg:flex items-center justify-between gap-3 text-[11px] text-slate-600">
              <span class="font-extrabold text-slate-800 uppercase tracking-wider text-[10px] shrink-0"><i class="fas fa-route text-blue-600 mr-1.5"></i>Alur Layanan:</span>
              <div class="flex items-center gap-2.5 flex-wrap">
                <span class="inline-flex items-center gap-1.5 font-semibold"><span class="w-5 h-5 rounded-md bg-blue-600 text-white text-[9.5px] font-extrabold inline-flex items-center justify-center">01</span> Verifikasi NIK & Berkas</span>
                <i class="fas fa-chevron-right text-[9px] text-slate-300"></i>
                <span class="inline-flex items-center gap-1.5 font-semibold"><span class="w-5 h-5 rounded-md bg-amber-500 text-white text-[9.5px] font-extrabold inline-flex items-center justify-center">02</span> Template & Live Preview A4</span>
                <i class="fas fa-chevron-right text-[9px] text-slate-300"></i>
                <span class="inline-flex items-center gap-1.5 font-semibold"><span class="w-5 h-5 rounded-md bg-emerald-600 text-white text-[9.5px] font-extrabold inline-flex items-center justify-center">03</span> Terbit PDF, QR TTE & WA</span>
              </div>
              <span class="text-[10px] font-bold text-slate-400 shrink-0">Terintegrasi TTE & WA</span>
            </div>
          </div>
          </div>
        </div>
      `;

      if (typeof updateVoiceToggleNavbarUI === 'function') updateVoiceToggleNavbarUI();
      initJknCarouselDots();

      amankanPanggilanGAS('getDashboardStats')
        .then(function (stats) {
          const jmlPenduduk = (stats && stats.totalPenduduk) || 0;
          const jmlSurat = (stats && stats.totalSurat) || 0;
          const jmlPermintaan = (stats && stats.totalPermintaan) || 0;
          animateCountUp('totalPenduduk', jmlPenduduk);
          animateCountUp('totalSurat', jmlSurat);
          animateCountUp('totalPermintaan', jmlPermintaan);
          const elStripPenduduk = document.getElementById('mobileStripTotalPenduduk');
          if (elStripPenduduk) elStripPenduduk.innerText = jmlPenduduk.toLocaleString('id-ID');
          const elBannerPenduduk = document.getElementById('mobileBannerTotalPenduduk');
          if (elBannerPenduduk) elBannerPenduduk.innerText = jmlPenduduk.toLocaleString('id-ID');
          const elBannerSurat = document.getElementById('mobileBannerTotalSurat');
          if (elBannerSurat) elBannerSurat.innerText = jmlSurat.toLocaleString('id-ID');
          updateBadgeAntreanBottomNav(jmlPermintaan);
        })
        .catch(function (err) {
          console.error("Gagal memuat statistik dashboard:", err);
        });

      muatAnalitikDemografiDashboard();
      muatLiveFeedAntreanDashboard(false);
    }

    function hitungUsiaDariTglLahir(tglStr) {
      if (!tglStr) return null;
      let d = new Date(tglStr);
      if (isNaN(d.getTime())) {
        d = parseTanggalIndonesia(tglStr);
      }
      if (!d || isNaN(d.getTime())) return null;
      const now = new Date();
      let age = now.getFullYear() - d.getFullYear();
      const m = now.getMonth() - d.getMonth();
      if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
      return (age >= 0 && age <= 130) ? age : null;
    }

    function muatAnalitikDemografiDashboard() {
      // 1. Demografi Penduduk
      amankanPanggilanGAS('getPenduduk')
        .then(function (pendudukList) {
          const list = Array.isArray(pendudukList) ? pendudukList : [];
          dataPendudukGlobal = list;
          const total = list.length;

          let laki = 0, perempuan = 0;
          const kkSet = new Set();
          let usiaAnak = 0, usiaMuda = 0, usiaDewasa = 0, usiaLansia = 0;
          const pekerjaanMap = {};
          const dusunMap = {
            'Krajan 1': 0,
            'Krajan 2': 0,
            'Mojoroto': 0
          };

          list.forEach(p => {
            const jk = (p.jk || '').toString().toLowerCase();
            if (jk.includes('laki') || jk === 'l') laki++;
            else if (jk.includes('perempuan') || jk === 'p') perempuan++;

            if (p.no_kk && p.no_kk.toString().trim() !== '' && p.no_kk.toString().trim() !== '-') {
              kkSet.add(p.no_kk.toString().trim());
            }

            const age = hitungUsiaDariTglLahir(p.tanggal_lahir);
            if (age !== null) {
              if (age < 17) usiaAnak++;
              else if (age <= 30) usiaMuda++;
              else if (age <= 59) usiaDewasa++;
              else usiaLansia++;
            }

            const pekRaw = (p.pekerjaan || '').toString().trim();
            if (pekRaw && pekRaw.toLowerCase() !== 'null' && pekRaw !== '-' && pekRaw.toLowerCase() !== 'undefined') {
              pekerjaanMap[pekRaw] = (pekerjaanMap[pekRaw] || 0) + 1;
            }

            // Deteksi Sebaran 3 Dusun: Krajan 1, Krajan 2, Mojoroto (dari kolom Alamat Dusun atau fallback RW 1/2/3)
            const alamatLower = (p.alamat || '').toString().toLowerCase();
            const rwNum = parseInt((p.rw || '').toString().replace(/\D/g, ''), 10);

            if (alamatLower.includes('mojoroto')) {
              dusunMap['Mojoroto']++;
            } else if (alamatLower.includes('krajan 2') || alamatLower.includes('krajan ii') || alamatLower.includes('krajan dua')) {
              dusunMap['Krajan 2']++;
            } else if (alamatLower.includes('krajan 1') || alamatLower.includes('krajan i') || alamatLower.includes('krajan satu')) {
              dusunMap['Krajan 1']++;
            } else if (rwNum === 1) {
              dusunMap['Krajan 1']++;
            } else if (rwNum === 2) {
              dusunMap['Krajan 2']++;
            } else if (rwNum >= 3) {
              dusunMap['Mojoroto']++;
            } else if (alamatLower.includes('krajan')) {
              dusunMap['Krajan 1']++;
            }
          });

          const pctL = total > 0 ? Math.round((laki / total) * 100) : 0;
          const pctP = total > 0 ? (100 - pctL) : 0;

          const elKk = document.getElementById('dashTotalKkBadge');
          if (elKk) elKk.innerText = `${kkSet.size.toLocaleString('id-ID')} KK`;
          const elKkInline = document.getElementById('dashTotalKkInline');
          if (elKkInline) elKkInline.innerText = `${kkSet.size.toLocaleString('id-ID')} Kepala Keluarga`;

          const elStripDusun = document.getElementById('mobileStripDusunInfo');
          if (elStripDusun) {
            elStripDusun.innerText = `Krajan 1 (${dusunMap['Krajan 1'].toLocaleString('id-ID')}) • Krajan 2 (${dusunMap['Krajan 2'].toLocaleString('id-ID')}) • Mojoroto (${dusunMap['Mojoroto'].toLocaleString('id-ID')})`;
          }
          const elBannerPendudukLive = document.getElementById('mobileBannerTotalPenduduk');
          if (elBannerPendudukLive && total > 0) elBannerPendudukLive.innerText = total.toLocaleString('id-ID');
          const elStripPendudukLive = document.getElementById('mobileStripTotalPenduduk');
          if (elStripPendudukLive && total > 0) elStripPendudukLive.innerText = total.toLocaleString('id-ID');

          animateCountUp('dashCountLaki', laki, ' Jiwa');
          const elPctL = document.getElementById('dashPctLaki');
          if (elPctL) elPctL.innerText = `${pctL}%`;
          const elBarL = document.getElementById('dashGenderBarLaki');
          if (elBarL) elBarL.style.width = `${pctL}%`;

          animateCountUp('dashCountPerempuan', perempuan, ' Jiwa');
          const elPctP = document.getElementById('dashPctPerempuan');
          if (elPctP) elPctP.innerText = `${pctP}%`;
          const elBarP = document.getElementById('dashGenderBarPerempuan');
          if (elBarP) elBarP.style.width = `${pctP}%`;

          const usiaContainer = document.getElementById('dashUsiaContainer');
          if (usiaContainer) {
            const groups = [
              { label: 'Anak (0–16)', val: usiaAnak, color: 'bg-sky-500' },
              { label: 'Pemuda (17–30)', val: usiaMuda, color: 'bg-blue-600' },
              { label: 'Produktif (31–59)', val: usiaDewasa, color: 'bg-indigo-600' },
              { label: 'Lansia (60+)', val: usiaLansia, color: 'bg-amber-500' }
            ];
            usiaContainer.innerHTML = groups.map(g => {
              const pct = total > 0 ? Math.round((g.val / total) * 100) : 0;
              return `
                <div>
                  <div class="flex justify-between text-[10.5px] font-semibold text-slate-700 mb-0.5">
                    <span>${g.label}</span>
                    <span class="font-mono font-bold">${g.val} (${pct}%)</span>
                  </div>
                  <div class="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
                    <div class="${g.color} h-full rounded-full" style="width: ${pct}%"></div>
                  </div>
                </div>
              `;
            }).join('');
          }

          const pekContainer = document.getElementById('dashPekerjaanRwContainer');
          if (pekContainer) {
            const topPek = Object.entries(pekerjaanMap).sort((a, b) => b[1] - a[1]).slice(0, 4);
            pekContainer.innerHTML = topPek.length > 0 ? topPek.map(([k, v]) => `
              <div class="flex items-center justify-between text-[10.5px] bg-white px-2 py-1 rounded-lg border border-slate-200/70">
                <span class="font-semibold text-slate-700 truncate pr-1.5">${k}</span>
                <span class="font-mono font-bold text-blue-700 shrink-0">${v}</span>
              </div>
            `).join('') : '<div class="text-[10.5px] text-slate-400">Belum ada data pekerjaan</div>';
          }

          const dusunStrip = document.getElementById('dashDusunStripContainer');
          if (dusunStrip) {
            const listDusun = Object.entries(dusunMap);
            dusunStrip.innerHTML = listDusun.map(([namaDusun, jml]) => `
              <div class="px-2 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-center">
                <div class="text-[9.5px] font-bold text-emerald-700 uppercase truncate"><i class="fas fa-map-marker-alt text-[8px] mr-0.5"></i>${namaDusun}</div>
                <div class="text-xs font-extrabold font-mono text-slate-900">${jml.toLocaleString('id-ID')} <span class="text-[9.5px] font-semibold text-slate-500">Jiwa</span></div>
              </div>
            `).join('');
          }
        })
        .catch(err => console.error('Gagal memuat demografi penduduk:', err));

      // 2. Top 5 Layanan Surat & Rasio TTE
      amankanPanggilanGAS('getSuratSelesai')
        .then(function (arsipList) {
          const list = Array.isArray(arsipList) ? arsipList : [];
          dataArsipGlobal = list;
          const total = list.length;

          let sudahTte = 0, belumTte = 0;
          const jenisMap = {};

          list.forEach(s => {
            if (s.tte_status === 'Sudah TTE') sudahTte++;
            else belumTte++;
            const jns = (s.jenis || 'Surat Keterangan').trim();
            jenisMap[jns] = (jenisMap[jns] || 0) + 1;
          });

          const ratioTte = total > 0 ? Math.round((sudahTte / total) * 100) : 0;
          const elRatio = document.getElementById('dashTteRatioBadge');
          if (elRatio) elRatio.innerText = `TTE Sah: ${ratioTte}%`;
          const elRatioInline = document.getElementById('dashTteRatioInline');
          if (elRatioInline) elRatioInline.innerText = `TTE Sah ${ratioTte}% (${sudahTte.toLocaleString('id-ID')} Dok)`;
          const elTteBar = document.getElementById('dashTteProgressBar');
          if (elTteBar) elTteBar.style.width = `${ratioTte}%`;

          animateCountUp('dashCountSudahTte', sudahTte);
          animateCountUp('dashCountBelumTte', belumTte);
          animateCountUp('dashKpiBelumTte', belumTte);

          // Sinkronkan KPI Perlu TTE & Rasio TTE pada Beranda Mobile Hybrid JKN Plus
          const elMobileKpiTte = document.getElementById('mobileKpiTte');
          if (elMobileKpiTte) elMobileKpiTte.innerText = belumTte.toLocaleString('id-ID');
          const elMobileBannerTte = document.getElementById('mobileBannerTteCount');
          if (elMobileBannerTte) elMobileBannerTte.innerText = belumTte.toLocaleString('id-ID');
          const elMobileBannerSurat = document.getElementById('mobileBannerTotalSurat');
          if (elMobileBannerSurat && total > 0) elMobileBannerSurat.innerText = total.toLocaleString('id-ID');
          const elMobileBannerRasio = document.getElementById('mobileBannerRasioTte');
          if (elMobileBannerRasio) elMobileBannerRasio.innerText = `Rasio TTE Sah: ${ratioTte}% (${sudahTte.toLocaleString('id-ID')} Dokumen)`;
          const elMobileBadgeTte = document.getElementById('mobileGridBadgeTte');
          if (elMobileBadgeTte) {
            if (belumTte > 0) {
              elMobileBadgeTte.innerText = belumTte > 99 ? '99+' : String(belumTte);
              elMobileBadgeTte.style.display = 'inline-flex';
            } else {
              elMobileBadgeTte.style.display = 'none';
            }
          }

          const topContainer = document.getElementById('dashTopSuratContainer');
          if (topContainer) {
            const top5 = Object.entries(jenisMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
            if (top5.length === 0) {
              topContainer.innerHTML = `<div class="text-center py-6 text-slate-400 text-xs">Belum ada dokumen surat yang diterbitkan.</div>`;
            } else {
              topContainer.innerHTML = top5.map(([jenis, count], idx) => {
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return `
                  <div class="px-2.5 py-1.5 rounded-xl bg-slate-50/90 border border-slate-200/70">
                    <div class="flex items-center justify-between text-[11px] font-bold text-slate-800 mb-1">
                      <span class="truncate pr-2"><span class="text-blue-600 font-mono mr-1">#${idx + 1}</span>${jenis}</span>
                      <span class="font-mono text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0">${count} (${pct}%)</span>
                    </div>
                    <div class="w-full h-1 bg-slate-200 rounded-full overflow-hidden">
                      <div class="bg-gradient-to-r from-blue-600 to-emerald-500 h-full rounded-full" style="width: ${pct}%"></div>
                    </div>
                  </div>
                `;
              }).join('');
            }
          }
        })
        .catch(err => console.error('Gagal memuat top 5 surat dashboard:', err));
    }

    function loadPenduduk() {
      setActiveNav('nav-penduduk');
      currentPage = 1;

      document.getElementById('content').innerHTML = `
        <div class="card border border-slate-200 fade-in">
          <div class="card-header bg-white border-b border-slate-200 py-4 px-6 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div class="flex items-center gap-3">
              <div class="p-3 bg-blue-50 text-blue-600 rounded-xl shrink-0 flex items-center justify-center">
                <i class="fas fa-users text-xl"></i>
              </div>
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <h1 class="text-lg font-bold text-slate-800 tracking-tight m-0 p-0">Manajemen Data Penduduk</h1>
                  <span class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-blue-800 shrink-0 uppercase tracking-wider">Kelola & Status</span>
                </div>
                <p class="text-xs text-slate-500 mt-0.5 mb-0">Basis data kependudukan Desa Tegalsari (Data warga Meninggal/Pindah tetap tersimpan aman sebagai riwayat).</p>
              </div>
            </div>
            
            <div class="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full lg:w-auto">
              <select id="filterStatusWarga" onchange="filterPenduduk()" class="rounded-xl border border-slate-300 text-xs font-bold text-slate-700 bg-slate-50 py-2 px-3 focus:outline-none focus:border-blue-500 shrink-0" style="min-height: 38px !important; padding: 4px 10px !important;">
                <option value="">Semua Status Warga</option>
                <option value="Aktif">🟢 Warga Aktif</option>
                <option value="Meninggal Dunia">🔴 Meninggal Dunia</option>
                <option value="Pindah Domisili">🟠 Pindah Domisili</option>
              </select>
              <div class="relative flex-grow sm:w-60">
                <span class="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
                  <i class="fas fa-search text-xs"></i>
                </span>
                <input type="text" id="searchPenduduk" onkeyup="filterPenduduk()" class="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-blue-500 transition-all placeholder:text-slate-400" placeholder="Cari NIK, KK, atau Nama...">
              </div>
              <button onclick="modalTambahPenduduk()" class="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 shrink-0">
                <i class="fas fa-plus"></i>
                <span>Tambah Penduduk</span>
              </button>
            </div>
          </div>

          <div class="card-body p-0">
            <div class="w-full overflow-x-hidden">
              <table class="table table-fit min-w-full text-left border-collapse">
                <thead class="bg-slate-50 border-b border-slate-200 text-slate-600 text-[10px] font-semibold uppercase tracking-wider">
                  <tr>
                    <th class="py-3.5 px-3 text-center w-10">No</th>
                    <th class="py-3.5 px-3 w-[28%]">Nama Lengkap & NIK/KK</th>
                    <th class="py-3.5 px-3 w-[24%]">Tempat/Tgl Lahir & L/P</th>
                    <th class="py-3.5 px-3 w-[20%]">Alamat, RT/RW & Agama</th>
                    <th class="py-3.5 px-3 text-center w-[15%]">Status Warga</th>
                    <th class="py-3.5 px-3 text-center w-24">Aksi</th>
                  </tr>
                </thead>
                <tbody id="tbodyPenduduk" class="divide-y divide-slate-100 text-xs text-slate-700">
                  ${buatSkeletonTabelHtml(6, 'Membuka database kependudukan...')}
                </tbody>
              </table>
            </div>

            <div id="pagination" class="py-4 px-6 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-3 bg-slate-50/50"></div>
          </div>
        </div>
      `;

      if (dataPendudukGlobal && dataPendudukGlobal.length > 0) {
        dataPendudukFiltered = dataPendudukGlobal;
        tampilPenduduk(dataPendudukFiltered);
      } else {
        amankanPanggilanGAS('getPenduduk')
          .then(function (data) {
            dataPendudukGlobal = data || [];
            dataPendudukFiltered = data || [];
            tampilPenduduk(dataPendudukFiltered);
          })
          .catch(function (err) {
            Swal.fire({ icon: 'error', title: 'Gagal Memuat', text: err.message });
          });
      }
    }

    function tampilPenduduk(data) {
      const tbody = document.getElementById('tbodyPenduduk');
      if (!tbody) return; // Safety Guard

      if (!Array.isArray(data)) {
        data = [];
      }

      if (data.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" class="text-center py-10 text-slate-400">
              <i class="fas fa-folder-open text-4xl mb-3 block text-slate-300"></i>
              <span>Belum ada data penduduk yang cocok dengan filter.</span>
            </td>
          </tr>
        `;
        const pag = document.getElementById('pagination');
        if (pag) pag.innerHTML = '';
        return;
      }

      const start = (currentPage - 1) * perPage;
      const end = start + perPage;
      const pageData = data.slice(start, end);

      let html = '';
      pageData.forEach((d, i) => {
        const indexNo = start + i + 1;
        const shortGender = d.jk === 'Laki-Laki' ? 'L' : 'P';
        const statusWarga = d.status_warga || 'Aktif';
        let statusBadge = '';
        if (statusWarga === 'Meninggal Dunia') {
          statusBadge = `<span onclick="ubahStatusWargaCepat('${escJS(d.nik)}', '${escJS(d.nama)}', '${escJS(statusWarga)}')" class="cursor-pointer px-2.5 py-1 rounded-full bg-red-100 text-red-800 border border-red-200 font-bold text-[10px] uppercase inline-flex items-center gap-1" title="Klik untuk ubah status kependudukan"><i class="fas fa-ribbon text-[9px]"></i> Meninggal</span>`;
        } else if (statusWarga === 'Pindah Domisili') {
          statusBadge = `<span onclick="ubahStatusWargaCepat('${escJS(d.nik)}', '${escJS(d.nama)}', '${escJS(statusWarga)}')" class="cursor-pointer px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[10px] uppercase inline-flex items-center gap-1" title="Klik untuk ubah status kependudukan"><i class="fas fa-truck-moving text-[9px]"></i> Pindah</span>`;
        } else {
          statusBadge = `<span onclick="ubahStatusWargaCepat('${escJS(d.nik)}', '${escJS(d.nama)}', '${escJS(statusWarga)}')" class="cursor-pointer px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px] uppercase inline-flex items-center gap-1" title="Klik untuk ubah status kependudukan"><i class="fas fa-check-circle text-[9px]"></i> Aktif</span>`;
        }

        const hasValidKk = d.no_kk && d.no_kk.toString().trim() !== '' && d.no_kk.toString().trim() !== '-';
        const kkBadgeHtml = hasValidKk
          ? `<button type="button" onclick="lihatKartuKeluarga('${escJS(d.no_kk)}', '${escJS(d.nik)}')" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50/90 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 font-mono font-bold text-[10px] transition-all cursor-pointer shadow-sm" title="Klik untuk melihat seluruh Anggota Keluarga dalam No. KK ini"><i class="fas fa-id-card-alt text-[9px]"></i> KK: ${d.no_kk}</button>`
          : `<span class="text-[10px] text-slate-400 font-mono">KK: -</span>`;

        html += `
          <tr class="hover:bg-slate-50/70 transition-colors ${statusWarga !== 'Aktif' ? 'bg-slate-50/60 opacity-85' : ''}">
            <td class="py-3.5 px-3 text-center font-medium text-slate-400 nowrap-cell">${indexNo}</td>
            <td class="py-3.5 px-3">
              <div class="font-bold text-slate-900 text-xs">${d.nama}</div>
              <div class="font-mono font-semibold text-slate-600 text-[11px] mt-0.5">NIK: ${d.nik}</div>
              <div class="mt-1 flex flex-wrap items-center gap-1.5">
                ${kkBadgeHtml}
                <span class="text-[10px] text-slate-500">• ${d.pekerjaan || '-'}</span>
              </div>
            </td>
            <td class="py-3.5 px-3">
              <div class="text-xs font-medium text-slate-700">${d.tempat_lahir}, ${d.tanggal_lahir}</div>
              <div class="mt-1 flex items-center gap-1.5">
                <span class="px-2 py-0.5 rounded font-bold text-[10px] ${shortGender === 'L' ? 'bg-blue-50 text-blue-600 border border-blue-200' : 'bg-pink-50 text-pink-600 border border-pink-200'}">${d.jk}</span>
                <span class="text-[10.5px] text-slate-500">Pend: <strong>${d.pendidikan || '-'}</strong></span>
              </div>
            </td>
            <td class="py-3.5 px-3">
              <div class="text-xs font-semibold text-slate-700">${d.alamat || '-'}</div>
              <div class="text-[11px] text-slate-500 mt-0.5">RT ${d.rt}/RW ${d.rw} • ${d.agama}</div>
            </td>
            <td class="py-3.5 px-3 text-center nowrap-cell">
              ${statusBadge}
            </td>
            <td class="py-3.5 px-3 text-center nowrap-cell">
              <div class="inline-flex gap-1.5">
                <button onclick="lihatRiwayatSuratWarga('${escJS(d.nik)}', '${escJS(d.nama)}')" class="bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 rounded-lg px-2 py-1.5 transition-colors" title="Lihat Riwayat Seluruh Surat Warga Ini">
                  <i class="fas fa-history text-xs"></i>
                </button>
                ${hasValidKk ? `
                <button onclick="lihatKartuKeluarga('${escJS(d.no_kk)}', '${escJS(d.nik)}')" class="bg-indigo-50 hover:bg-indigo-600 text-indigo-600 hover:text-white border border-indigo-200 rounded-lg px-2 py-1.5 transition-colors" title="Lihat Anggota Kartu Keluarga (1 KK)">
                  <i class="fas fa-users text-xs"></i>
                </button>
                ` : ''}
                <button onclick="ubahStatusWargaCepat('${escJS(d.nik)}', '${escJS(d.nama)}', '${escJS(statusWarga)}')" class="bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white border border-blue-200 rounded-lg px-2 py-1.5 transition-colors" title="Ubah Status (Aktif / Meninggal / Pindah)">
                  <i class="fas fa-user-tag text-xs"></i>
                </button>
                <button onclick="editPenduduk('${d.nik}')" class="bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-200 rounded-lg px-2 py-1.5 transition-colors" title="Edit Data">
                  <i class="fas fa-edit text-xs"></i>
                </button>
                <button onclick="hapusPenduduk('${d.nik}')" class="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 rounded-lg px-2 py-1.5 transition-colors" title="Hapus Data">
                  <i class="fas fa-trash-alt text-xs"></i>
                </button>
              </div>
            </td>
          </tr>
        `;
      });

      tbody.innerHTML = html;
      buatPagination(data.length);
    }

    // =========================================================================
    // FITUR KARTU KELUARGA (KK) DIGITAL INTERAKTIF — LIHAT ANGGOTA 1 KELUARGA
    // =========================================================================
    function hitungUsiaWargaKk(tglLahirStr) {
      if (!tglLahirStr) return '';
      let birthYear = NaN;
      const str = tglLahirStr.toString().trim();
      const matchYear = str.match(/\b(19\d{2}|20\d{2})\b/);
      if (matchYear) {
        birthYear = parseInt(matchYear[1], 10);
      } else {
        const d = new Date(str);
        if (!isNaN(d.getFullYear())) birthYear = d.getFullYear();
      }
      const currentYear = new Date().getFullYear();
      if (!isNaN(birthYear) && birthYear > 1900 && birthYear <= currentYear) {
        return (currentYear - birthYear) + ' Thn';
      }
      return '';
    }

    function lihatKartuKeluarga(noKk, highlightNik = '') {
      const cleanKk = (noKk || '').toString().trim();
      if (!cleanKk || cleanKk === '-') {
        Swal.fire({ icon: 'info', title: 'No. KK Belum Diisi', text: 'Warga ini belum memiliki Nomor Kartu Keluarga di database.' });
        return;
      }

      const renderModalKk = (allPenduduk) => {
        const anggotaList = (allPenduduk || []).filter(p => (p.no_kk || '').toString().trim() === cleanKk);
        if (anggotaList.length === 0) {
          Swal.fire({ icon: 'warning', title: 'Data KK Tidak Ditemukan', text: 'Tidak ditemukan anggota keluarga dengan No. KK ' + cleanKk });
          return;
        }

        const sample = anggotaList[0];
        const alamatKk = sample.alamat || '-';
        const rtKk = sample.rt || '000';
        const rwKk = sample.rw || '000';

        const rowsHtml = anggotaList.map((m, idx) => {
          const isHighlighted = highlightNik && m.nik.toString().trim() === highlightNik.toString().trim();
          const stWarga = m.status_warga || 'Aktif';
          const usiaStr = hitungUsiaWargaKk(m.tanggal_lahir);
          const isLaki = m.jk === 'Laki-Laki';

          let stBadge = `<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">Aktif</span>`;
          if (stWarga === 'Meninggal Dunia') {
            stBadge = `<span class="px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200 text-[10px] font-bold">Meninggal</span>`;
          } else if (stWarga === 'Pindah Domisili') {
            stBadge = `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold">Pindah</span>`;
          }

          return `
            <tr class="${isHighlighted ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'} transition-colors">
              <td class="py-3 px-3 text-center font-bold text-slate-400">${idx + 1}</td>
              <td class="py-3 px-3">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="font-extrabold text-slate-900 text-xs">${m.nama}</span>
                  ${isHighlighted ? '<span class="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[9px] font-extrabold uppercase">Terpilih</span>' : ''}
                </div>
                <div class="flex items-center gap-1.5 mt-0.5">
                  <span class="font-mono font-bold text-[11px] text-slate-600">NIK: ${m.nik}</span>
                  <button type="button" onclick="navigator.clipboard.writeText('${escJS(m.nik)}'); Swal.fire({icon:'success',title:'NIK Disalin!',text:'NIK ${escJS(m.nama)} (${escJS(m.nik)}) disalin.',timer:1200,showConfirmButton:false});"
                    class="text-blue-600 hover:text-blue-800 text-[10px] bg-blue-50 hover:bg-blue-100 px-1.5 py-0.5 rounded border border-blue-200 font-semibold" title="Salin NIK">
                    <i class="far fa-copy"></i> Salin
                  </button>
                </div>
              </td>
              <td class="py-3 px-3">
                <div class="text-xs font-medium text-slate-700">${m.tempat_lahir || '-'}, ${m.tanggal_lahir || '-'}</div>
                <div class="flex items-center gap-1.5 mt-1">
                  <span class="px-2 py-0.5 rounded font-bold text-[10px] ${isLaki ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-pink-50 text-pink-700 border border-pink-200'}">${m.jk || '-'}</span>
                  ${usiaStr ? `<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-bold text-[10px]">${usiaStr}</span>` : ''}
                </div>
              </td>
              <td class="py-3 px-3">
                <div class="text-xs font-semibold text-slate-700">${m.pekerjaan || '-'}</div>
                <div class="text-[11px] text-slate-500 mt-0.5">Pend: <strong>${m.pendidikan || '-'}</strong> • ${m.agama || '-'}</div>
              </td>
              <td class="py-3 px-3 text-center">
                <div class="text-[11px] font-semibold text-slate-700 mb-1">${m.status || '-'}</div>
                ${stBadge}
              </td>
              <td class="py-3 px-3 text-center nowrap-cell">
                <div class="inline-flex items-center gap-1.5">
                  <button type="button" onclick="buatSuratDariModalKk('${escJS(m.nik)}')"
                    class="btn-primary text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg shadow-sm inline-flex items-center gap-1" title="Buat Surat untuk Anggota Keluarga Ini">
                    <i class="fas fa-file-signature text-[10px]"></i> <span>Buat Surat</span>
                  </button>
                  <button type="button" onclick="$('#modalKartuKeluarga').modal('hide'); setTimeout(() => lihatRiwayatSuratWarga('${escJS(m.nik)}', '${escJS(m.nama)}'), 260);"
                    class="bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 text-[11px] font-bold px-2 py-1.5 rounded-lg transition-colors" title="Lihat Riwayat Surat Anggota Ini">
                    <i class="fas fa-history text-xs"></i>
                  </button>
                  <button type="button" onclick="$('#modalKartuKeluarga').modal('hide'); setTimeout(() => editPenduduk('${escJS(m.nik)}'), 260);"
                    class="bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-200 text-[11px] font-bold px-2 py-1.5 rounded-lg transition-colors" title="Edit Data Anggota Ini">
                    <i class="fas fa-edit text-xs"></i>
                  </button>
                </div>
              </td>
            </tr>
          `;
        }).join('');

        const modalHtml = `
          <div class="modal fade" id="modalKartuKeluarga" tabindex="-1" role="dialog" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-centered" role="document" style="max-width: 980px;">
              <div class="modal-content overflow-hidden rounded-3xl border-0 shadow-2xl">
                <div class="modal-header text-white p-5 flex items-center justify-between" style="background: linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-hover) 100%);">
                  <div class="flex items-center gap-3">
                    <div class="w-11 h-11 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center text-white shadow-inner shrink-0">
                      <i class="fas fa-users text-lg"></i>
                    </div>
                    <div>
                      <span class="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[9.5px] font-extrabold uppercase tracking-wider">Kartu Keluarga Digital Desa Tegalsari</span>
                      <h5 class="modal-title font-extrabold text-base sm:text-lg flex items-center gap-2 mt-0.5 font-mono">
                        <span>No. KK: ${cleanKk}</span>
                        <button type="button" onclick="navigator.clipboard.writeText('${escJS(cleanKk)}'); Swal.fire({icon:'success',title:'No. KK Disalin!',timer:1200,showConfirmButton:false});"
                          class="text-[10px] font-sans font-bold bg-white/20 hover:bg-white/30 text-white px-2 py-0.5 rounded-lg border border-white/30">
                          <i class="far fa-copy"></i> Salin KK
                        </button>
                      </h5>
                    </div>
                  </div>
                  <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                  </button>
                </div>

                <div class="modal-body p-5 bg-slate-50/90 space-y-4">
                  <!-- Baris Ringkasan Alamat KK & Tombol Tambah Anggota ke KK Ini -->
                  <div class="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div class="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
                      <div><i class="fas fa-map-marker-alt text-red-500 mr-1.5"></i>Alamat KK: <strong class="text-slate-900">${alamatKk} (RT ${rtKk} / RW ${rwKk})</strong></div>
                      <div><i class="fas fa-user-friends text-blue-600 mr-1.5"></i>Total Anggota Terdaftar: <strong class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-extrabold">${anggotaList.length} Jiwa</strong></div>
                    </div>
                    <button type="button" onclick="tambahAnggotaKeKkIni('${escJS(cleanKk)}', '${escJS(alamatKk)}', '${escJS(rtKk)}', '${escJS(rwKk)}')"
                      class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 px-3.5 rounded-xl shadow-sm transition-all inline-flex items-center gap-1.5 shrink-0">
                      <i class="fas fa-user-plus text-[11px]"></i>
                      <span>+ Tambah Anggota ke KK Ini</span>
                    </button>
                  </div>

                  <!-- Tabel Daftar Anggota Keluarga -->
                  <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-x-auto">
                    <table class="table min-w-full text-left border-collapse m-0">
                      <thead>
                        <tr class="border-b border-slate-200 text-[10.5px] font-bold text-slate-500 uppercase">
                          <th class="py-3 px-3 text-center w-10">No</th>
                          <th class="py-3 px-3">Nama Anggota & NIK</th>
                          <th class="py-3 px-3">Tempat, Tgl Lahir & Usia</th>
                          <th class="py-3 px-3">Pekerjaan & Pendidikan</th>
                          <th class="py-3 px-3 text-center">Status</th>
                          <th class="py-3 px-3 text-center">Aksi Cepat</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-100 text-xs text-slate-700">
                        ${rowsHtml}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div class="modal-footer bg-white p-4 flex justify-between items-center border-t border-slate-100">
                  <span class="text-[11px] text-slate-500"><i class="fas fa-lightbulb text-amber-500 mr-1"></i>Tips: Klik <strong>Buat Surat</strong> pada salah satu anggota untuk langsung menerbitkan surat atas nama anggota keluarga tersebut.</span>
                  <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs py-2 px-5 rounded-xl transition-colors" data-dismiss="modal">Tutup</button>
                </div>
              </div>
            </div>
          </div>
        `;

        const container = document.getElementById('modalContainer');
        if (container) {
          container.innerHTML = modalHtml;
          $('#modalKartuKeluarga').modal('show');
        }
      };

      if (dataPendudukGlobal && dataPendudukGlobal.length > 0) {
        renderModalKk(dataPendudukGlobal);
      } else {
        Swal.fire({ title: 'Memuat Data Kartu Keluarga...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
        amankanPanggilanGAS('getPenduduk')
          .then(function (data) {
            Swal.close();
            dataPendudukGlobal = data || [];
            renderModalKk(dataPendudukGlobal);
          })
          .catch(function (err) {
            Swal.close();
            Swal.fire({ icon: 'error', title: 'Gagal Memuat KK', text: err.message });
          });
      }
    }

    function buatSuratDariModalKk(nikTarget) {
      $('#modalKartuKeluarga').modal('hide');
      setTimeout(() => {
        buatSurat();
        setTimeout(() => {
          const inputNik = document.getElementById('cariNikSurat');
          if (inputNik) {
            inputNik.value = nikTarget;
            cariPendudukSurat();
          }
        }, 120);
      }, 250);
    }

    function tambahAnggotaKeKkIni(noKk, alamat, rt, rw) {
      $('#modalKartuKeluarga').modal('hide');
      setTimeout(() => {
        modalTambahPenduduk();
        setTimeout(() => {
          const elKk = document.getElementById('tambah_no_kk');
          const elAlamat = document.getElementById('tambah_alamat');
          const elRt = document.getElementById('tambah_rt');
          const elRw = document.getElementById('tambah_rw');
          const elNik = document.getElementById('tambah_nik');
          if (elKk) elKk.value = noKk;
          if (elAlamat && alamat !== '-') elAlamat.value = alamat;
          if (elRt && rt !== '000') elRt.value = rt;
          if (elRw && rw !== '000') elRw.value = rw;
          if (elNik) elNik.focus();
        }, 150);
      }, 260);
    }

    // =========================================================================
    // FITUR RIWAYAT SURAT PER WARGA (CITIZEN DOSSIER) DI MENU PENDUDUK & SURAT
    // =========================================================================
    function lihatRiwayatSuratWarga(nik, namaWarga = '') {
      const cleanNik = (nik || '').toString().trim();
      if (!cleanNik) return;

      Swal.fire({
        title: 'Memuat Riwayat Surat...',
        text: `Melacak seluruh dokumen surat untuk NIK ${cleanNik}`,
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
      });

      if (typeof API_CACHE !== 'undefined' && typeof API_CACHE.invalidateQuery === 'function') {
        API_CACHE.invalidateQuery('getPermintaanSuratByNik');
      }

      amankanPanggilanGAS('getPermintaanSuratByNik', cleanNik)
        .then(function (result) {
          Swal.close();
          const permintaanList = (result && Array.isArray(result.permintaan)) ? result.permintaan : [];
          const selesaiList = (result && Array.isArray(result.selesai)) ? result.selesai : [];

          const usedSelesaiIndices = new Set();
          const combinedHistory = [];

          // 1. Petakan setiap pengajuan (PermintaanSurat & SuratAdm) dengan data arsip SuratSelesai
          permintaanList.forEach(r => {
            const rId = (r.id || '').toString().trim();
            const rFile = (r.file_pdf || '').toString().trim();
            const rNik = (r.nik || '').toString().trim();
            const rJenis = (r.jenis_surat || '').toString().trim();

            let matchedIdx = -1;
            if (rId) {
              matchedIdx = selesaiList.findIndex((s, idx) => !usedSelesaiIndices.has(idx) && s.reg_id && s.reg_id.toString().trim() === rId);
            }
            if (matchedIdx === -1 && rFile) {
              matchedIdx = selesaiList.findIndex((s, idx) => !usedSelesaiIndices.has(idx) && s.file && s.file.toString().trim() === rFile);
            }
            if (matchedIdx === -1) {
              matchedIdx = selesaiList.findIndex((s, idx) => !usedSelesaiIndices.has(idx) && !s.reg_id && s.nik && s.jenis && s.nik.toString().trim() === rNik && s.jenis.toString().trim() === rJenis);
            }

            let matchingSelesai = null;
            if (matchedIdx !== -1) {
              usedSelesaiIndices.add(matchedIdx);
              matchingSelesai = selesaiList[matchedIdx];
            }

            const isTteSah = matchingSelesai && matchingSelesai.tte_status === 'Sudah TTE';
            const nomorSurat = (matchingSelesai && matchingSelesai.nomor) ? matchingSelesai.nomor : '';
            const pdfUrl = (matchingSelesai && matchingSelesai.file) ? matchingSelesai.file : (r.file_pdf || '');

            let finalState = r.status || 'Menunggu';
            if (finalState === 'Selesai' && !isTteSah) {
              finalState = 'Proses TTE';
            }

            combinedHistory.push({
              reg_id: rId || '-',
              tanggal: r.tanggal || (matchingSelesai ? matchingSelesai.tanggal : '-'),
              jenis_surat: r.jenis_surat || (matchingSelesai ? matchingSelesai.jenis : '-'),
              nomor_surat: nomorSurat,
              status: finalState,
              tte_status: isTteSah ? 'Sudah TTE' : (matchingSelesai ? 'Belum TTE' : '-'),
              file_pdf: pdfUrl,
              data_tambahan: r.data_tambahan || {},
              alasan_penolakan: r.alasan_penolakan || '',
              jalur: rId.indexOf('REQ-ADM-') === 0 ? 'Kantor Desa (Langsung)' : 'Portal Mandiri (Online)'
            });
          });

          // 2. Tambahkan pula arsip lama di SuratSelesai yang belum tercatat di PermintaanSurat/SuratAdm
          selesaiList.forEach((s, idx) => {
            if (!usedSelesaiIndices.has(idx)) {
              const isTteSah = s.tte_status === 'Sudah TTE';
              combinedHistory.push({
                reg_id: s.reg_id || 'ARSIP',
                tanggal: s.tanggal || '-',
                jenis_surat: s.jenis || '-',
                nomor_surat: s.nomor || '',
                status: isTteSah ? 'Selesai' : 'Proses TTE',
                tte_status: isTteSah ? 'Sudah TTE' : 'Belum TTE',
                file_pdf: s.file || '',
                data_tambahan: {},
                alasan_penolakan: '',
                jalur: 'Arsip Desa'
              });
            }
          });

          // Urutkan terbaru di paling atas
          const reversedList = combinedHistory.slice().reverse();
          const displayNama = namaWarga || (reversedList[0] && reversedList[0].nama) || (permintaanList[0] && permintaanList[0].nama) || (selesaiList[0] && selesaiList[0].nama) || 'Warga Desa Tegalsari';

          let countSelesai = 0, countProses = 0, countMenunggu = 0, countDitolak = 0;
          reversedList.forEach(item => {
            if (item.status === 'Selesai') countSelesai++;
            else if (item.status === 'Proses TTE') countProses++;
            else if (item.status === 'Ditolak') countDitolak++;
            else countMenunggu++;
          });

          let tableBodyHtml = '';
          if (reversedList.length === 0) {
            tableBodyHtml = `
              <tr>
                <td colspan="5" class="py-12 px-4 text-center text-slate-400">
                  <i class="fas fa-folder-open text-4xl mb-2.5 block text-slate-300"></i>
                  <div class="font-bold text-slate-600 text-xs">Belum Ada Riwayat Surat</div>
                  <p class="text-[11px] text-slate-400 mt-1 mb-0">Warga dengan NIK <strong class="font-mono">${cleanNik}</strong> belum pernah mengajukan atau menerbitkan surat di sistem.</p>
                </td>
              </tr>
            `;
          } else {
            tableBodyHtml = reversedList.map((item, idx) => {
              let badgeHtml = '';
              if (item.status === 'Selesai') {
                badgeHtml = `<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-[10px] uppercase inline-flex items-center gap-1"><i class="fas fa-check-circle"></i> Selesai (TTE)</span>`;
              } else if (item.status === 'Proses TTE') {
                badgeHtml = `<span class="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 border border-blue-200 font-bold text-[10px] uppercase inline-flex items-center gap-1"><i class="fas fa-signature"></i> Proses TTE</span>`;
              } else if (item.status === 'Ditolak') {
                badgeHtml = `<span class="px-2.5 py-1 rounded-full bg-red-100 text-red-800 border border-red-200 font-bold text-[10px] uppercase inline-flex items-center gap-1"><i class="fas fa-times-circle"></i> Ditolak</span>`;
              } else {
                badgeHtml = `<span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[10px] uppercase inline-flex items-center gap-1"><i class="fas fa-clock"></i> Menunggu</span>`;
              }

              let extraDetails = '';
              if (item.data_tambahan && typeof item.data_tambahan === 'object') {
                const keys = Object.keys(item.data_tambahan).filter(k => k !== 'maps_link');
                if (keys.length > 0) {
                  extraDetails = `<div class="mt-1 text-[10.5px] text-slate-500 space-y-0.5">` +
                    keys.map(k => `<div><span class="font-semibold text-slate-400">${k.replace(/_/g, ' ')}:</span> <span class="text-slate-700">${item.data_tambahan[k]}</span></div>`).join('') +
                    `</div>`;
                }
              }
              if (item.status === 'Ditolak' && item.alasan_penolakan) {
                extraDetails += `<div class="mt-1 text-[10.5px] text-red-600 bg-red-50 border border-red-100 px-2 py-1 rounded-lg"><strong>Alasan Tolak:</strong> ${item.alasan_penolakan}</div>`;
              }

              let aksiDocHtml = '<span class="text-[11px] text-slate-400 italic">Belum ada berkas</span>';
              if (item.file_pdf) {
                aksiDocHtml = `
                  <a href="${item.file_pdf}" target="_blank" class="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 font-bold text-[11px] px-3 py-1.5 rounded-lg transition-all inline-flex items-center gap-1.5 shadow-sm">
                    <i class="fas fa-file-pdf"></i> <span>Buka PDF</span>
                  </a>
                `;
              } else if (item.status === 'Menunggu' && item.reg_id && item.reg_id !== '-') {
                aksiDocHtml = `
                  <button type="button" onclick="$('#modalRiwayatSuratWarga').modal('hide'); setTimeout(() => prosesPengajuanWarga('${escJS(item.reg_id)}'), 260);"
                    class="btn-primary text-white font-bold text-[11px] px-3 py-1.5 rounded-lg shadow-sm inline-flex items-center gap-1.5">
                    <i class="fas fa-cog"></i> <span>Proses</span>
                  </button>
                `;
              }

              return `
                <tr class="hover:bg-slate-50/80 transition-colors">
                  <td class="py-3 px-3 text-center font-bold text-slate-400">${idx + 1}</td>
                  <td class="py-3 px-3">
                    <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-mono font-bold text-[10.5px]">${item.reg_id}</span>
                    <div class="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                      <i class="far fa-calendar-alt text-slate-400"></i> <span>${item.tanggal}</span>
                    </div>
                    <div class="text-[10px] text-slate-400 mt-0.5">${item.jalur}</div>
                  </td>
                  <td class="py-3 px-3">
                    <div class="font-extrabold text-slate-900 text-xs">${item.jenis_surat}</div>
                    ${item.nomor_surat
                      ? `<div class="font-mono font-bold text-[11px] text-blue-700 mt-0.5">No. Surat: ${item.nomor_surat}</div>`
                      : `<div class="text-[10.5px] text-slate-400 italic mt-0.5">Nomor surat belum terbit</div>`}
                    ${extraDetails}
                  </td>
                  <td class="py-3 px-3 text-center nowrap-cell">
                    ${badgeHtml}
                  </td>
                  <td class="py-3 px-3 text-center nowrap-cell">
                    ${aksiDocHtml}
                  </td>
                </tr>
              `;
            }).join('');
          }

          const modalHtml = `
            <div class="modal fade" id="modalRiwayatSuratWarga" tabindex="-1" role="dialog" aria-hidden="true">
              <div class="modal-dialog modal-xl modal-dialog-centered" role="document" style="max-width: 960px;">
                <div class="modal-content overflow-hidden rounded-3xl border-0 shadow-2xl">
                  <div class="modal-header text-white p-5 flex items-center justify-between" style="background: linear-gradient(135deg, var(--accent-primary) 0%, var(--accent-hover) 100%);">
                    <div class="flex items-center gap-3">
                      <div class="w-11 h-11 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center text-white shadow-inner shrink-0">
                        <i class="fas fa-history text-lg"></i>
                      </div>
                      <div>
                        <span class="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[9.5px] font-extrabold uppercase tracking-wider">Dossier Riwayat Pelayanan Warga</span>
                        <h5 class="modal-title font-extrabold text-base sm:text-lg mt-0.5">
                          ${displayNama} <span class="font-mono text-xs font-normal opacity-90">(NIK: ${cleanNik})</span>
                        </h5>
                      </div>
                    </div>
                    <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                      <span aria-hidden="true">&times;</span>
                    </button>
                  </div>

                  <div class="modal-body p-5 bg-slate-50/90 space-y-4">
                    <!-- Ringkasan Statistik & Tombol Buat Surat Baru -->
                    <div class="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div class="flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 border border-slate-200">Total Riwayat: ${reversedList.length}</span>
                        <span class="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200"><i class="fas fa-check-circle mr-1"></i>Selesai (TTE): ${countSelesai}</span>
                        <span class="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200"><i class="fas fa-signature mr-1"></i>Proses TTE: ${countProses}</span>
                        ${countMenunggu > 0 ? `<span class="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200"><i class="fas fa-clock mr-1"></i>Menunggu: ${countMenunggu}</span>` : ''}
                        ${countDitolak > 0 ? `<span class="px-3 py-1.5 rounded-xl bg-red-50 text-red-700 border border-red-200"><i class="fas fa-times-circle mr-1"></i>Ditolak: ${countDitolak}</span>` : ''}
                      </div>
                      <button type="button" onclick="buatSuratDariModalKk('${escJS(cleanNik)}'); $('#modalRiwayatSuratWarga').modal('hide');"
                        class="btn-primary text-white font-bold text-xs py-2 px-4 rounded-xl shadow-sm transition-all inline-flex items-center gap-1.5 shrink-0">
                        <i class="fas fa-plus-circle text-[11px]"></i>
                        <span>Buat Surat Baru untuk Warga Ini</span>
                      </button>
                    </div>

                    <!-- Tabel Riwayat Surat -->
                    <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-x-auto">
                      <table class="table min-w-full text-left border-collapse m-0">
                        <thead>
                          <tr class="border-b border-slate-200 text-[10.5px] font-bold text-slate-500 uppercase">
                            <th class="py-3 px-3 text-center w-10">No</th>
                            <th class="py-3 px-3">No. Register & Tanggal</th>
                            <th class="py-3 px-3">Jenis & Nomor Surat</th>
                            <th class="py-3 px-3 text-center">Status</th>
                            <th class="py-3 px-3 text-center">Berkas PDF</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 text-xs text-slate-700">
                          ${tableBodyHtml}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div class="modal-footer bg-white p-4 flex justify-between items-center border-t border-slate-100">
                    <span class="text-[11px] text-slate-500"><i class="fas fa-info-circle text-blue-500 mr-1"></i>Menampilkan seluruh riwayat permohonan mandiri, pembuatan langsung di kantor, dan arsip surat selesai.</span>
                    <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs py-2 px-5 rounded-xl transition-colors" data-dismiss="modal">Tutup</button>
                  </div>
                </div>
              </div>
            </div>
          `;

          const container = document.getElementById('modalContainer');
          if (container) {
            container.innerHTML = modalHtml;
            $('#modalRiwayatSuratWarga').modal('show');
          }
        })
        .catch(function (err) {
          Swal.close();
          Swal.fire({ icon: 'error', title: 'Gagal Memuat Riwayat', text: err.message });
        });
    }

    function ubahStatusWargaCepat(nik, nama, statusSaatIni) {
      Swal.fire({
        title: 'Ubah Status Kependudukan',
        html: `
          <div class="text-left text-xs text-slate-600 space-y-2">
            <p>Pilih status kependudukan untuk <strong>${nama}</strong> (<code class="font-mono">${nik}</code>):</p>
            <p class="text-[11px] text-slate-500 bg-slate-100 p-2.5 rounded-xl border border-slate-200">
              <i class="fas fa-shield-alt text-blue-600 mr-1"></i> Data warga yang ditandai <strong>Meninggal Dunia</strong> atau <strong>Pindah Domisili</strong> tetap tersimpan aman di database untuk riwayat/ahli waris, namun NIK-nya otomatis dinonaktifkan dari pengajuan mandiri baru.
            </p>
          </div>
        `,
        input: 'select',
        inputOptions: {
          'Aktif': '🟢 Aktif (Penduduk Tetap)',
          'Meninggal Dunia': '🔴 Meninggal Dunia',
          'Pindah Domisili': '🟠 Pindah Domisili (Keluar Desa)'
        },
        inputValue: statusSaatIni || 'Aktif',
        showCancelButton: true,
        confirmButtonColor: '#2563eb',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Simpan Status',
        cancelButtonText: 'Batal'
      }).then(result => {
        if (result.isConfirmed && result.value) {
          Swal.fire({ title: 'Memperbarui status...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          amankanPanggilanGAS('updateStatusWarga', nik, result.value)
            .then(() => {
              Swal.close();
              dataPendudukGlobal = [];
              Swal.fire({
                icon: 'success',
                title: 'Status Diperbarui!',
                text: `${nama} kini ditandai berstatus: ${result.value}`,
                timer: 1600,
                showConfirmButton: false
              });
              loadPenduduk();
            })
            .catch(err => {
              Swal.close();
              Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
            });
        }
      });
    }

    function buatPagination(totalData) {
      const pagElement = document.getElementById('pagination');
      if (!pagElement) return; // Safety Guard

      const totalPage = Math.ceil(totalData / perPage) || 1;

      let html = `
        <span class="text-xs text-slate-500 font-medium">
          Halaman <strong class="text-slate-700">${currentPage}</strong> dari <strong class="text-slate-700">${totalPage}</strong> (${totalData} Jiwa)
        </span>
        <div class="flex gap-1.5">
          <button class="bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 px-3 py-1 rounded text-xs transition-colors" ${currentPage === 1 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalaman(${currentPage - 1})">
            Sebelumnya
          </button>
          <button class="bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 px-3 py-1 rounded text-xs transition-colors" ${currentPage === totalPage ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalaman(${currentPage + 1})">
            Selanjutnya
          </button>
        </div>
      `;
      pagElement.innerHTML = html;
    }

    function modalTambahPenduduk() {
      const modalHtml = `
        <div class="modal fade" id="modalTambah" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
            <div class="modal-content overflow-hidden rounded-xl border-0 shadow-2xl">
              <div class="modal-header bg-blue-600 text-white p-4">
                <h5 class="modal-title font-bold text-base flex items-center gap-2">
                  <i class="fas fa-user-plus"></i>
                  <span>Tambah Data Penduduk Baru</span>
                </h5>
                <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-6 bg-slate-50">
                <div class="row">
                  <div class="col-md-6 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">No. KK (16 Digit)</label>
                    <input type="text" id="tambah_no_kk" oninput="this.value = this.value.replace(/[^0-9]/g, '')" class="form-control rounded-lg text-sm" placeholder="Masukkan 16 digit No. KK">
                  </div>
                  <div class="col-md-6 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">NIK (16 Digit)</label>
                    <input type="text" id="tambah_nik" oninput="this.value = this.value.replace(/[^0-9]/g, '')" class="form-control rounded-lg text-sm" placeholder="Masukkan 16 digit NIK">
                  </div>
                  <div class="col-md-6 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Nama Lengkap</label>
                    <input type="text" id="tambah_nama" class="form-control rounded-lg text-sm" placeholder="Nama sesuai KTP">
                  </div>
                  <div class="col-md-6 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Pendidikan Terakhir</label>
                    <select id="tambah_pendidikan" class="form-control rounded-lg text-sm">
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
                  <div class="col-md-6 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Tempat Lahir</label>
                    <input type="text" id="tambah_tempat" class="form-control rounded-lg text-sm" placeholder="Kota / Kabupaten">
                  </div>
                  <div class="col-md-6 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Tanggal Lahir</label>
                    <input type="date" id="tambah_tanggal" class="form-control rounded-lg text-sm">
                  </div>
                  <div class="col-md-6 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Jenis Kelamin</label>
                    <select id="tambah_jk" class="form-control rounded-lg text-sm">
                      <option value="">-- Pilih Jenis Kelamin --</option>
                      <option value="Laki-Laki">Laki-Laki</option>
                      <option value="Perempuan">Perempuan</option>
                    </select>
                  </div>
                  <div class="col-md-6 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Kewarganegaraan</label>
                    <input type="text" id="tambah_kewarganegaraan" class="form-control rounded-lg text-sm" value="Indonesia">
                  </div>
                  <div class="col-md-6 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Agama</label>
                    <select id="tambah_agama" class="form-control rounded-lg text-sm">
                      <option value="">-- Pilih Agama --</option>
                      <option value="Islam">Islam</option>
                      <option value="Kristen">Kristen</option>
                      <option value="Katolik">Katolik</option>
                      <option value="Hindu">Hindu</option>
                      <option value="Budha">Budha</option>
                      <option value="Konghucu">Konghucu</option>
                    </select>
                  </div>
                  <div class="col-md-6 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Status Pernikahan</label>
                    <input type="text" id="tambah_status" class="form-control rounded-lg text-sm" placeholder="Belum Kawin / Kawin">
                  </div>
                  <div class="col-md-6 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Pekerjaan</label>
                    <input type="text" id="tambah_pekerjaan" class="form-control rounded-lg text-sm" placeholder="Pekerjaan Susuai KTP">
                  </div>
                  <div class="col-md-6 form-group">
                    <div class="row">
                      <div class="col-6">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">RT</label>
                        <input type="text" id="tambah_rt" class="form-control rounded-lg text-sm" placeholder="Contoh: 001">
                      </div>
                      <div class="col-6">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">RW</label>
                        <input type="text" id="tambah_rw" class="form-control rounded-lg text-sm" placeholder="Contoh: 002">
                      </div>
                    </div>
                  </div>
                  <div class="col-md-12 form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Alamat Domisili</label>
                    <textarea id="tambah_alamat" class="form-control rounded-lg text-sm" rows="2" placeholder="Nama Dusun"></textarea>
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-white p-4 flex justify-end gap-2 border-t border-slate-100">
                <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" data-dismiss="modal">Batal</button>
                <button type="button" onclick="simpanPendudukBaru()" class="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                  <i class="fas fa-save"></i> Simpan Data
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      const container = document.getElementById('modalContainer');
      if (container) {
        container.innerHTML = modalHtml;
        $('#modalTambah').modal('show');
      }
    }

    function simpanPendudukBaru() {
      const data = {
        nik: document.getElementById('tambah_nik').value.trim(),
        no_kk: document.getElementById('tambah_no_kk').value.trim(),
        nama: document.getElementById('tambah_nama').value.trim(),
        pendidikan: document.getElementById('tambah_pendidikan').value,
        tempat_lahir: document.getElementById('tambah_tempat').value.trim(),
        tanggal_lahir: document.getElementById('tambah_tanggal').value,
        jk: document.getElementById('tambah_jk').value,
        kewarganegaraan: document.getElementById('tambah_kewarganegaraan').value.trim(),
        agama: document.getElementById('tambah_agama').value,
        status: document.getElementById('tambah_status').value.trim(),
        pekerjaan: document.getElementById('tambah_pekerjaan').value.trim(),
        alamat: document.getElementById('tambah_alamat').value.trim(),
        rt: document.getElementById('tambah_rt').value.trim(),
        rw: document.getElementById('tambah_rw').value.trim()
      };

      if (!data.nik || !data.no_kk || !data.nama || !data.jk || !data.rt || !data.rw) {
        Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'No. KK, NIK, Nama Lengkap, Gender, serta RT/RW wajib ditentukan.' });
        return;
      }

      Swal.fire({ title: 'Menyimpan...', text: 'Mengunggah data baru ke server', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('simpanPenduduk', data)
        .then(function () {
          Swal.close();
          dataPendudukGlobal = []; // Invalidate cache
          $('#modalTambah').modal('hide');
          Swal.fire({ icon: 'success', title: 'Sukses', text: 'Warga baru berhasil didaftarkan!', timer: 1500, showConfirmButton: false });
          loadPenduduk();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: err.message });
        });
    }

    function normalizeTanggalKeInputDate(rawTgl) {
      if (!rawTgl) return '';
      const str = rawTgl.toString().trim();
      // Sudah format YYYY-MM-DD
      if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
      // Format DD-MM-YYYY atau DD/MM/YYYY
      const dmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
      if (dmy) {
        return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
      }
      // Format YYYY/MM/DD
      const ymd = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
      if (ymd) {
        return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
      }
      // Format Tanggal Indonesia ("06 Agustus 1989") atau ISO
      let d = (typeof parseTanggalIndonesia === 'function') ? parseTanggalIndonesia(str) : null;
      if (!d || isNaN(d.getTime())) {
        const parsed = new Date(str);
        if (!isNaN(parsed.getTime())) d = parsed;
      }
      if (d && !isNaN(d.getTime())) {
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
      }
      return str;
    }

    function editPenduduk(nik) {
      Swal.fire({ title: 'Mengunduh data...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('getPendudukByNik', nik)
        .then(function (data) {
          Swal.close();
          if (!data) return;
          const formattedTglLahir = normalizeTanggalKeInputDate(data.tanggal_lahir);

          const modalHtml = `
            <div class="modal fade" id="modalEdit" tabindex="-1" role="dialog" aria-hidden="true">
              <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
                <div class="modal-content overflow-hidden rounded-xl border-0 shadow-2xl">
                  <div class="modal-header bg-amber-500 text-white p-4">
                    <h5 class="modal-title font-bold text-base flex items-center gap-2">
                      <i class="fas fa-edit"></i>
                      <span>Perbarui Data Penduduk</span>
                    </h5>
                    <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                      <span aria-hidden="true">&times;</span>
                    </button>
                  </div>
                  <div class="modal-body p-6 bg-slate-50">
                    <div class="row">
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">No. KK (16 Digit)</label>
                        <input type="text" id="edit_no_kk" oninput="this.value = this.value.replace(/[^0-9]/g, '')" class="form-control rounded-lg text-sm" value="${data.no_kk || ''}" placeholder="Masukkan 16 digit No. KK">
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">NIK (Kunci Akses Utama)</label>
                        <input type="text" id="edit_nik" class="form-control rounded-lg text-sm bg-slate-200" value="${data.nik}" readonly>
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Nama Lengkap</label>
                        <input type="text" id="edit_nama" class="form-control rounded-lg text-sm" value="${data.nama}">
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Pendidikan Terakhir</label>
                        <select id="edit_pendidikan" class="form-control rounded-lg text-sm">
                          <option value="" ${!data.pendidikan ? 'selected' : ''}>-- Pilih Pendidikan Terakhir --</option>
                          <option value="Tidak Sekolah" ${data.pendidikan === 'Tidak Sekolah' ? 'selected' : ''}>Tidak / Belum Sekolah</option>
                          <option value="SD" ${data.pendidikan === 'SD' ? 'selected' : ''}>SD / Sederajat</option>
                          <option value="SMP" ${data.pendidikan === 'SMP' ? 'selected' : ''}>SMP / Sederajat</option>
                          <option value="SMA" ${data.pendidikan === 'SMA' ? 'selected' : ''}>SMA / Sederajat</option>
                          <option value="D1" ${data.pendidikan === 'D1' ? 'selected' : ''}>D1</option>
                          <option value="D2" ${data.pendidikan === 'D2' ? 'selected' : ''}>D2</option>
                          <option value="D3" ${data.pendidikan === 'D3' ? 'selected' : ''}>D3</option>
                          <option value="D4 / S1" ${data.pendidikan === 'D4 / S1' ? 'selected' : ''}>D4 / S1</option>
                          <option value="S2" ${data.pendidikan === 'S2' ? 'selected' : ''}>S2</option>
                          <option value="S3" ${data.pendidikan === 'S3' ? 'selected' : ''}>S3</option>
                        </select>
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Tempat Lahir</label>
                        <input type="text" id="edit_tempat" class="form-control rounded-lg text-sm" value="${data.tempat_lahir}">
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Tanggal Lahir</label>
                        <input type="date" id="edit_tanggal" class="form-control rounded-lg text-sm" value="${formattedTglLahir}">
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Jenis Kelamin</label>
                        <select id="edit_jk" class="form-control rounded-lg text-sm">
                          <option value="Laki-Laki" ${data.jk === 'Laki-Laki' ? 'selected' : ''}>Laki-Laki</option>
                          <option value="Perempuan" ${data.jk === 'Perempuan' ? 'selected' : ''}>Perempuan</option>
                        </select>
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Kewarganegaraan</label>
                        <input type="text" id="edit_kewarganegaraan" class="form-control rounded-lg text-sm" value="${data.kewarganegaraan}">
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Agama</label>
                        <select id="edit_agama" class="form-control rounded-lg text-sm">
                          <option value="Islam" ${data.agama === 'Islam' ? 'selected' : ''}>Islam</option>
                          <option value="Kristen" ${data.agama === 'Kristen' ? 'selected' : ''}>Kristen</option>
                          <option value="Katolik" ${data.agama === 'Katolik' ? 'selected' : ''}>Katolik</option>
                          <option value="Hindu" ${data.agama === 'Hindu' ? 'selected' : ''}>Hindu</option>
                          <option value="Budha" ${data.agama === 'Budha' ? 'selected' : ''}>Budha</option>
                          <option value="Konghucu" ${data.agama === 'Konghucu' ? 'selected' : ''}>Konghucu</option>
                        </select>
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Status</label>
                        <input type="text" id="edit_status" class="form-control rounded-lg text-sm" value="${data.status}">
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Pekerjaan</label>
                        <input type="text" id="edit_pekerjaan" class="form-control rounded-lg text-sm" value="${data.pekerjaan}">
                      </div>
                      <div class="col-md-6 form-group">
                        <div class="row">
                          <div class="col-6">
                            <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">RT</label>
                            <input type="text" id="edit_rt" class="form-control rounded-lg text-sm" value="${data.rt}">
                          </div>
                          <div class="col-6">
                            <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">RW</label>
                            <input type="text" id="edit_rw" class="form-control rounded-lg text-sm" value="${data.rw}">
                          </div>
                        </div>
                      </div>
                      <div class="col-md-12 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Alamat Domisili</label>
                        <textarea id="edit_alamat" class="form-control rounded-lg text-sm" rows="2">${data.alamat}</textarea>
                      </div>
                    </div>
                  </div>
                  <div class="modal-footer bg-white p-4 flex justify-end gap-2 border-t border-slate-100">
                    <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" data-dismiss="modal">Batal</button>
                    <button type="button" onclick="prosesUpdatePenduduk()" class="bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                      <i class="fas fa-sync"></i> Perbarui Data
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `;

          const container = document.getElementById('modalContainer');
          if (container) {
            container.innerHTML = modalHtml;
            $('#modalEdit').modal('show');
          }
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Terjadi Masalah', text: err.message });
        });
    }

    function prosesUpdatePenduduk() {
      const data = {
        nik: document.getElementById('edit_nik').value,
        no_kk: document.getElementById('edit_no_kk').value.trim(),
        nama: document.getElementById('edit_nama').value,
        pendidikan: document.getElementById('edit_pendidikan').value,
        tempat_lahir: document.getElementById('edit_tempat').value,
        tanggal_lahir: document.getElementById('edit_tanggal').value,
        jk: document.getElementById('edit_jk').value,
        kewarganegaraan: document.getElementById('edit_kewarganegaraan').value,
        agama: document.getElementById('edit_agama').value,
        status: document.getElementById('edit_status').value,
        pekerjaan: document.getElementById('edit_pekerjaan').value,
        alamat: document.getElementById('edit_alamat').value,
        rt: document.getElementById('edit_rt').value,
        rw: document.getElementById('edit_rw').value
      };

      if (!data.no_kk) {
        Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'No. KK wajib diisi.' });
        return;
      }

      Swal.fire({ title: 'Memproses...', text: 'Mengunggah data terbaru ke Google Sheets', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('updatePenduduk', data)
        .then(function () {
          Swal.close();
          dataPendudukGlobal = []; // Invalidate cache
          $('#modalEdit').modal('hide');
          Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Data warga berhasil diperbarui!', timer: 1500, showConfirmButton: false });
          loadPenduduk();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
        });
    }

    function hapusPenduduk(nik) {
      Swal.fire({
        title: 'Hapus Data Penduduk?',
        text: 'Data NIK ' + nik + ' akan dihapus permanen dari sistem.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Ya, Hapus',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (result.isConfirmed) {
          Swal.fire({ title: 'Menghapus data...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          amankanPanggilanGAS('hapusPenduduk', nik)
            .then(function () {
              Swal.close();
              dataPendudukGlobal = []; // Invalidate cache
              loadPenduduk();
              Swal.fire({ icon: 'success', title: 'Berhasil Dihapus', timer: 1200, showConfirmButton: false });
            })
            .catch(function (err) {
              Swal.close();
              Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: err.message });
            });
        }
      });
    }

    function buatSurat(prefillData = null) {
      setActiveNav('nav-buat-surat');
      currentCitizenData = null;
      currentSelectedTemplate = null;
      if (!prefillData) {
        sessionStorage.removeItem('active_processing_request_id');
        sessionStorage.removeItem('keep_existing_number');
        sessionStorage.removeItem('prefill_pejabat_kode');
        sessionStorage.removeItem('active_processing_request_foto_wajah');
        sessionStorage.removeItem('active_processing_request_foto_ktp');
      }

      document.getElementById('content').innerHTML = `
        <div class="card border border-slate-200 fade-in">
          <div class="card-header bg-white border-b border-slate-200 py-4 px-6 flex items-center justify-between flex-wrap gap-3">
            <div class="flex items-center gap-3">
              <div class="p-3 bg-blue-50 text-blue-600 rounded-xl shrink-0 flex items-center justify-center shadow-sm">
                <i class="fas fa-file-signature text-lg"></i>
              </div>
              <div>
                <h3 class="card-title text-lg font-extrabold text-slate-900 m-0">Studio Pembuatan Berkas Surat Baru</h3>
                <p class="text-xs text-slate-500 mt-0.5 mb-0">Verifikasi warga, pilih format surat, dan tinjau hasil dokumen A4 secara langsung.</p>
              </div>
            </div>
            <span class="px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold uppercase tracking-wider">Mode Penerbitan Cepat</span>
          </div>

          <div class="card-body p-6">
            <!-- Tiga Kolom Parameter Utama -->
            <div class="row bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80 mx-0">
              <div class="col-md-4 form-group mb-3 mb-md-0">
                <label class="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <span class="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-extrabold inline-flex items-center justify-center">1</span>
                  <span>Verifikasi NIK Warga</span>
                </label>
                <div class="input-group">
                  <input type="text" id="cariNikSurat" maxlength="16" oninput="this.value = this.value.replace(/[^0-9]/g, '')" class="form-control rounded-l-xl text-sm font-mono font-semibold" placeholder="Masukkan 16 Digit NIK">
                  <div class="input-group-append">
                    <button class="btn btn-primary px-3.5 rounded-r-xl bg-blue-600 hover:bg-blue-700 font-bold text-xs flex items-center gap-1.5" onclick="cariPendudukSurat()">
                      <i class="fas fa-search"></i>
                      <span>Verifikasi</span>
                    </button>
                  </div>
                </div>
              </div>

              <div class="col-md-4 form-group mb-3 mb-md-0">
                <label class="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <span class="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-extrabold inline-flex items-center justify-center">2</span>
                  <span>Pilih Jenis Surat</span>
                </label>
                <div class="relative w-full" id="jenisSuratWrapper">
                  <button id="jenisSuratBtn" onclick="toggleCustomDropdown('jenisSuratDropdown')" class="w-full min-h-[42px] flex items-center justify-between bg-white border border-slate-300 text-slate-700 rounded-xl py-2 px-3.5 text-sm font-medium focus:outline-none focus:border-blue-500">
                    <span id="jenisSuratSelected" class="truncate">-- Pilih Jenis Surat --</span>
                    <i class="fas fa-chevron-down text-xs text-slate-400 ml-2 shrink-0"></i>
                  </button>
                  <input type="hidden" id="jenisSurat" value="" onchange="loadFieldsSurat()">
                  
                  <div id="jenisSuratDropdown" class="hidden absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 p-2.5">
                    <input type="text" onkeyup="filterCustomDropdown('jenisSuratDropdown', this.value)" class="w-full border border-slate-300 rounded-xl py-2 px-3 text-xs mb-2 focus:outline-none focus:border-blue-500" placeholder="Cari jenis surat...">
                    <ul id="jenisSuratList" class="max-h-60 overflow-y-auto text-xs text-slate-700 divide-y divide-slate-100">
                    </ul>
                  </div>
                </div>
              </div>

              <div class="col-md-4 form-group mb-0">
                <label class="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <span class="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-extrabold inline-flex items-center justify-center">3</span>
                  <span>Pejabat Penandatangan</span>
                </label>
                <select id="pejabatSurat" onchange="updateLivePreview()" onkeyup="updateLivePreview()" onclick="updateLivePreview()" class="form-control rounded-xl text-sm">
                  <option value="">Selesaikan Langkah 1...</option>
                </select>
              </div>
            </div>

            <!-- Layout Utama: Form & Preview di Bawahnya -->
            <div class="row mt-4">
              <!-- KOLOM FORMULIR PENGISIAN (Full Width) -->
              <div class="col-12 space-y-4">
                <div id="hasilCariPenduduk" class="mt-2"></div>
                <div id="dynamicFields" class="mt-4"></div>
                
                <div class="pt-6 border-t border-slate-200/80">
                  <button onclick="prosesBuatSurat()" id="btnBuatPdf" disabled class="w-full bg-slate-400 text-white font-extrabold py-3.5 px-6 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-not-allowed">
                    <i class="fas fa-file-pdf"></i>
                    <span>Proses & Terbit PDF</span>
                  </button>
                </div>
              </div>

              <!-- KOLOM LIVE PREVIEW SURAT (Full Width di Bawah Form) -->
              <div class="col-12 mt-6">
                <div class="bg-slate-100/90 p-5 sm:p-6 rounded-2xl border border-slate-200/90 flex flex-col items-center">
                  <div class="w-full flex items-center justify-between mb-4 px-1 flex-wrap gap-2">
                    <span class="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                      <span class="w-7 h-7 rounded-lg bg-blue-100 text-blue-600 inline-flex items-center justify-center text-xs"><i class="fas fa-eye"></i></span>
                      <span>Live Preview Dokumen Surat Resmi (Simulasi Real-Time)</span>
                    </span>
                    <span class="px-3 py-1 rounded-full bg-white border border-slate-200 text-blue-700 text-xs font-extrabold uppercase tracking-wider shadow-sm">Kertas A4 Resmi</span>
                  </div>
                  
                  <!-- LEMBAR KERTAS A4 SIMULASI -->
                  <div id="live_preview_paper" class="bg-white w-full max-w-[860px] shadow-lg border border-slate-200/90 rounded-xl relative overflow-hidden">
                    <div id="live_preview_status" class="hidden absolute top-3 right-3 z-10 px-3 py-1 rounded-full bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider shadow">
                      Memuat pratinjau...
                    </div>
                    <div id="live_preview_frame_wrap" class="w-full overflow-auto rounded-xl" style="max-height: 85vh;">
                      <div class="flex flex-col items-center justify-center py-32 text-slate-400 text-center px-6 min-h-[720px]">
                        <div class="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mb-4 text-slate-400">
                          <i class="fas fa-file-invoice text-3xl"></i>
                        </div>
                        <h5 class="text-sm font-extrabold text-slate-700">Belum Ada Template Surat Terpilih</h5>
                        <p class="text-xs text-slate-500 mt-1.5 max-w-sm leading-relaxed">
                          Silakan pilih Jenis Surat pada Langkah 2 di atas untuk menampilkan pratinjau dokumen surat secara langsung.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      amankanPanggilanGAS('getTemplateSurat')
        .then(function (data) {
          currentTemplatesGlobal = data || [];
          const sList = document.getElementById('jenisSuratList');
          if (!sList) return;

          let html = '';
          data.forEach(s => {
            html += `<li onclick="selectCustomDropdownOption('jenisSurat', '${escJS(s.kode)}', '${escJS(s.jenis)}')" class="p-2 hover:bg-blue-50 hover:text-blue-700 rounded cursor-pointer transition-colors" data-search="${s.jenis.toLowerCase()}">${s.jenis}</li>`;
          });
          sList.innerHTML = html;

          if (prefillData) {
            const inputNik = document.getElementById('cariNikSurat');
            if (inputNik) inputNik.value = prefillData.nik;
            cariPendudukSurat(() => {
              const matchingSurat = data.find(s => s.kode === prefillData.kode_surat);
              if (matchingSurat) {
                selectCustomDropdownOption('jenisSurat', prefillData.kode_surat, matchingSurat.jenis);
              }
              loadFieldsSurat(() => {
                for (const key in prefillData.data_tambahan) {
                  const input = document.querySelector(`.field-surat[data-field="${key}"]`);
                  if (input) input.value = prefillData.data_tambahan[key];
                }
              });
            });
          }
        });

      amankanPanggilanGAS('getPejabat')
        .then(function (data) {
          const selectPejabat = document.getElementById('pejabatSurat');
          if (!selectPejabat) return;

          let html = '<option value="">-- Pilih Pejabat Penandatangan --</option>';
          data.forEach(p => {
            html += `<option value="${p.kode}">${p.nama} - ${p.jabatan} (${p.nip || '-'})</option>`;
          });
          selectPejabat.innerHTML = html;

          // Prefill Pejabat if stored
          const prefillPejabat = sessionStorage.getItem('prefill_pejabat_kode');
          if (prefillPejabat) {
            selectPejabat.value = prefillPejabat;
            sessionStorage.removeItem('prefill_pejabat_kode');
          }
        });
    }

    function cariPendudukSurat(callback = null) {
      const nik = document.getElementById('cariNikSurat').value.trim();
      if (!nik) {
        Swal.fire({ icon: 'warning', title: 'Perhatian', text: 'Masukkan NIK pemohon terlebih dahulu.' });
        return;
      }

      const infoContainer = document.getElementById('hasilCariPenduduk');
      if (!infoContainer) return;

      infoContainer.innerHTML = `
        <div class="flex items-center justify-center p-6 bg-slate-50 rounded-lg border border-slate-200 mt-4">
          <div class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mr-2.5"></div>
          <span class="text-sm text-slate-500 font-medium">Memverifikasi kecocokan NIK dalam sistem...</span>
        </div>
      `;

      amankanPanggilanGAS('getPendudukByNik', nik)
        .then(function (data) {
          const container = document.getElementById('hasilCariPenduduk');
          if (!container) return; // Safety Guard

          if (!data) {
            currentCitizenData = null;
            container.innerHTML = `
              <div class="alert alert-danger bg-red-50 text-red-700 border border-red-200 rounded-lg p-4 mt-4 text-xs font-semibold flex items-center gap-2">
                <i class="fas fa-exclamation-triangle"></i>
                <span>NIK ${nik} tidak terdaftar di database. Silakan daftarkan warga tersebut di menu "Data Penduduk" terlebih dahulu.</span>
              </div>
            `;
            disableButtonBuatPdf(true);
            updateLivePreview();
            return;
          }

          currentCitizenData = data;
          
          const activeFotoWajah = sessionStorage.getItem('active_processing_request_foto_wajah');
          const activeFotoKtp = sessionStorage.getItem('active_processing_request_foto_ktp');
          let fotoHtml = '';
          if (activeFotoWajah || activeFotoKtp) {
            fotoHtml = `<div class="flex gap-2 shrink-0 flex-wrap">`;
            if (activeFotoWajah) {
              const thumb = getGoogleDriveThumbnail(activeFotoWajah);
              fotoHtml += `
                <div class="md:w-28 flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-lg shadow-sm">
                  <span class="text-[9px] text-slate-400 font-bold mb-1.5 uppercase tracking-wider">Foto Wajah</span>
                  <div class="w-20 h-24 bg-slate-100 rounded-md border border-slate-200 flex items-center justify-center overflow-hidden cursor-pointer hover:scale-[1.03] transition-transform" onclick="lihatFotoBesar('${activeFotoWajah}', 'Foto Wajah Pemohon')" title="Klik untuk perbesar">
                    <img src="${thumb || activeFotoWajah}" class="max-w-full max-h-full w-auto h-auto object-contain">
                  </div>
                </div>
              `;
            }
            if (activeFotoKtp) {
              const isPdf = activeFotoKtp.toLowerCase().includes('.pdf') || activeFotoKtp.includes('application/pdf');
              if (isPdf) {
                fotoHtml += `
                  <div class="md:w-28 flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-lg shadow-sm">
                    <span class="text-[9px] text-slate-400 font-bold mb-1.5 uppercase tracking-wider">Berkas KTP</span>
                    <a href="${activeFotoKtp}" target="_blank" class="w-24 h-20 bg-slate-100 border border-slate-200 rounded-md flex flex-col items-center justify-center text-slate-500 hover:text-blue-600 transition-colors" title="Buka PDF KTP">
                      <i class="fas fa-file-pdf text-2xl mb-1 text-red-500"></i>
                      <span class="text-[9px] font-bold">BUKA PDF</span>
                    </a>
                  </div>
                `;
              } else {
                const thumbKtp = getGoogleDriveThumbnail(activeFotoKtp);
                fotoHtml += `
                  <div class="md:w-32 flex flex-col items-center justify-center p-2.5 bg-white border border-slate-200 rounded-lg shadow-sm">
                    <span class="text-[9px] text-slate-400 font-bold mb-1.5 uppercase tracking-wider">Foto KTP</span>
                    <div class="w-28 h-20 bg-slate-100 rounded-md border border-slate-200 flex items-center justify-center overflow-hidden cursor-pointer hover:scale-[1.03] transition-transform" onclick="lihatFotoBesar('${activeFotoKtp}', 'Foto KTP Pemohon')" title="Klik untuk perbesar">
                      <img src="${thumbKtp || activeFotoKtp}" class="max-w-full max-h-full w-auto h-auto object-contain">
                    </div>
                  </div>
                `;
              }
            }
            fotoHtml += `</div>`;
          }

          const stWarga = data.status_warga || 'Aktif';
          const warningNonAktifHtml = stWarga !== 'Aktif' ? `
            <div class="mb-3 p-3 rounded-xl border ${stWarga === 'Meninggal Dunia' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-900'} text-xs flex items-center justify-between gap-2">
              <div>
                <i class="fas fa-exclamation-circle mr-1"></i>
                <strong>Perhatian Status Kependudukan:</strong> Warga ini tercatat berstatus <strong>${stWarga.toUpperCase()}</strong> di database penduduk.
              </div>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${stWarga === 'Meninggal Dunia' ? 'bg-red-200 text-red-900' : 'bg-amber-200 text-amber-900'}">${stWarga}</span>
            </div>
          ` : '';

          container.innerHTML = `
            <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-5 mt-4 fade-in flex flex-col md:flex-row gap-4 items-start">
              <div class="flex-grow">
                ${warningNonAktifHtml}
                <h4 class="text-emerald-800 font-bold text-sm mb-3 flex items-center gap-2">
                  <i class="fas fa-check-circle text-emerald-500"></i>
                  <span>Identitas Pemohon Terverifikasi</span>
                </h4>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-y-2 gap-x-4 text-xs text-slate-700">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-slate-400">No. KK:</span>
                    <strong class="font-mono text-slate-800">${data.no_kk || '-'}</strong>
                    ${(data.no_kk && data.no_kk.toString().trim() !== '' && data.no_kk.toString().trim() !== '-') ? `
                      <button type="button" onclick="lihatKartuKeluarga('${escJS(data.no_kk)}', '${escJS(data.nik)}')"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] shadow-sm transition-all">
                        <i class="fas fa-users text-[9px]"></i> Lihat Anggota KK
                      </button>
                    ` : ''}
                  </div>
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-slate-400">NIK:</span>
                    <strong class="font-mono text-slate-800">${data.nik}</strong>
                    <button type="button" onclick="lihatRiwayatSuratWarga('${escJS(data.nik)}', '${escJS(data.nama)}')"
                      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] shadow-sm transition-all">
                      <i class="fas fa-history text-[9px]"></i> Riwayat Surat
                    </button>
                  </div>
                  <div><span class="text-slate-400">Nama:</span> <strong class="text-slate-800">${data.nama}</strong></div>
                  <div><span class="text-slate-400">Pendidikan:</span> <strong class="text-slate-800">${data.pendidikan || '-'}</strong></div>
                  <div><span class="text-slate-400">Tempat, Tgl Lahir:</span> <strong class="text-slate-800">${data.tempat_lahir}, ${data.tanggal_lahir}</strong></div>
                  <div><span class="text-slate-400">Gender /Agama/Status:</span> <strong class="text-slate-800">${data.jk}/${data.agama}/${data.status}</strong></div>
                  <div><span class="text-slate-400">Alamat:</span> <strong class="text-slate-800">${data.alamat} (RT.${data.rt}/RW.${data.rw})</strong></div>
                  <div><span class="text-slate-400">Pekerjaan/Warga Negara:</span> <strong class="text-slate-800">${data.pekerjaan}/${data.kewarganegaraan}</strong></div>
                </div>
              </div>
              ${fotoHtml}
            </div>
          `;
          disableButtonBuatPdf(false);
          updateLivePreview();
          if (callback) callback();
        })
        .catch(function (err) {
          const container = document.getElementById('hasilCariPenduduk');
          if (container) container.innerHTML = `<div class="alert alert-danger mt-4 text-xs">${err.message}</div>`;
        });
    }

    function disableButtonBuatPdf(isDisabled) {
      const btn = document.getElementById('btnBuatPdf');
      if (!btn) return;
      if (isDisabled) {
        btn.disabled = true;
        btn.className = "bg-slate-400 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all flex items-center gap-2 cursor-not-allowed";
      } else {
        btn.disabled = false;
        btn.className = "bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg shadow-lg shadow-blue-500/20 transition-all flex items-center gap-2 cursor-pointer";
      }
    }

    function updateLivePreview() {
      const previewPaper = document.getElementById('live_preview_paper');
      if (!previewPaper) return;

      if (!currentTemplateRawText) {
        previewPaper.innerHTML = `
          <div class="flex flex-col items-center justify-center py-40 text-slate-400 text-center px-6">
            <i class="fas fa-file-invoice text-4xl text-slate-300 mb-3 animate-pulse"></i>
            <h5 class="text-xs font-bold text-slate-700">Belum Ada Template Terpilih</h5>
            <p class="text-[9px] text-slate-400 mt-1.5 max-w-xs leading-relaxed">
              Silakan pilih Jenis Surat di Langkah 2 untuk mengunduh format surat asli dari Google Docs secara otomatis dan melihat simulasinya di sini.
            </p>
          </div>
        `;
        return;
      }

      // 1. Ambil teks HTML template
      let outputText = currentTemplateRawText;

      // Standarkan kurung siku dari format HTML entities (misal: &#91; -> [)
      outputText = outputText
        .replace(/(&#91;|&lbrack;|&lsqb;)/g, '[')
        .replace(/(&#93;|&rbrack;|&rsqb;)/g, ']');

      // Bersihkan tag HTML di dalam kurung siku (misal: [<span...>TEXT</span>] menjadi [TEXT])
      // agar tidak merusak pencarian regex placeholder
      outputText = outputText.replace(/\[([^\]]+)\]/g, (match, p1) => {
        const cleanContent = p1.replace(/<[^>]+>/g, '');
        return `[${cleanContent}]`;
      });

      // 2. Siapkan Pemetaan Data Penduduk
      const dataMapping = {
        'nik': '-',
        'nama': '-',
        'tempat_lahir': '-',
        'tanggal_lahir': '-',
        'jk': '-',
        'kewarganegaraan': '-',
        'agama': '-',
        'status': '-',
        'pekerjaan': '-',
        'alamat': '-',
        'rt': '-',
        'rw': '-',
        'no_kk': '-',
        'pendidikan': '-'
      };

      if (currentCitizenData) {
        dataMapping['nik'] = currentCitizenData.nik || '-';
        dataMapping['nama'] = currentCitizenData.nama || '-';
        dataMapping['tempat_lahir'] = currentCitizenData.tempat_lahir || '-';
        dataMapping['tanggal_lahir'] = currentCitizenData.tanggal_lahir || '-';
        dataMapping['jk'] = currentCitizenData.jk || '-';
        dataMapping['kewarganegaraan'] = currentCitizenData.kewarganegaraan || '-';
        dataMapping['agama'] = currentCitizenData.agama || '-';
        dataMapping['status'] = currentCitizenData.status || '-';
        dataMapping['pekerjaan'] = currentCitizenData.pekerjaan || '-';
        dataMapping['alamat'] = `${currentCitizenData.alamat || '-'} RT. ${currentCitizenData.rt || '000'} RW. ${currentCitizenData.rw || '000'}`;
        dataMapping['rt'] = currentCitizenData.rt || '-';
        dataMapping['rw'] = currentCitizenData.rw || '-';
        dataMapping['no_kk'] = currentCitizenData.no_kk || '-';
        dataMapping['pendidikan'] = currentCitizenData.pendidikan || '-';
      }

      // Ganti Placeholder Penduduk
      for (const [key, value] of Object.entries(dataMapping)) {
        const regex = new RegExp('\\[' + key + '\\]', 'gi');
        outputText = outputText.replace(regex, () => value);
      }

      // 3. Ganti Parameter Isian Dinamis dari Form Kiri
      const inputs = document.querySelectorAll('.field-surat');

      // Tampilkan log debug di Developer Console (F12)
      console.log("[DEBUG PREVIEW] Fields from form:", Array.from(inputs).map(i => i.dataset.field));
      const foundPlaceholders = outputText.match(/\[[^\]]+\]/g) || [];
      console.log("[DEBUG PREVIEW] Placeholders found in doc (cleaned):", foundPlaceholders);

      inputs.forEach(input => {
        const fieldName = input.dataset.field;
        const val = input.value.trim() || `<span style="color: #2563eb; font-weight: bold; text-decoration: underline; background-color: #eff6ff; padding: 0 4px; border-radius: 4px;">[${fieldName.toUpperCase()}]</span>`;
        const regex = new RegExp('\\[' + fieldName + '\\]', 'gi');
        outputText = outputText.replace(regex, () => val);
      });

      // 4. Ganti Nomor Surat Simulasi
      const selectJenis = document.getElementById('jenisSurat');
      const nomorSuratSimulasi = (selectJenis && selectJenis.value) ? `400.10.5.2/01/${selectJenis.value}/2026` : '[nomor_surat]';
      outputText = outputText.replace(/\[nomor_surat\]/gi, () => nomorSuratSimulasi);

      // 5. Ganti Tanggal Surat
      outputText = outputText.replace(/\[tanggal\]/gi, () => formatTanggalIndonesia(new Date()));

      // 6. Ganti Pejabat Penandatangan
      const selectPejabat = document.getElementById('pejabatSurat');
      let pejabatNama = '-';
      let pejabatNip = 'NIP. -';
      let pejabatJabatan = 'KEPALA DESA TEGALSARI';

      if (selectPejabat && selectPejabat.value) {
        const opt = selectPejabat.options[selectPejabat.selectedIndex];
        const fullText = opt.text;
        const parts = fullText.split(' - ');
        pejabatNama = parts[0];
        if (parts[1]) {
          const subParts = parts[1].split(' (');
          pejabatJabatan = subParts[0];
          if (subParts[1]) {
            pejabatNip = 'NIP. ' + subParts[1].replace(')', '');
          }
        }
      }

      outputText = outputText.replace(/\[nama_pejabat\]/gi, () => pejabatNama);
      outputText = outputText.replace(/\[nip_pejabat\]/gi, () => pejabatNip);
      outputText = outputText.replace(/\[jabatan_pejabat\]/gi, () => pejabatJabatan.toUpperCase());
      
      // Inject QR TTE dan tanda tangan dinamis (menggunakan SVG self-contained)
      const simulatedTteHtml = `<div style="position: relative; display: inline-flex; flex-direction: column; align-items: center; justify-content: center; margin: 4px 0; user-select: none; white-space: normal; vertical-align: middle;"><div style="width: 48px; height: 48px; border: 1px solid #e2e8f0; background-color: #f8fafc; border-radius: 4px; padding: 4px; display: flex; align-items: center; justify-content: center; opacity: 0.85; box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="#64748b"><path d="M16 17v-1h-3v1h3zm0-3v-1h-3v1h3zm-5 3v-1H8v1h3zm0-3v-1H8v1h3zm9-9h-3V2H2v17h3v3h17V5h-2zm-3-1v1h1V4h-1zm1 3h-1v1h1V7zm-8 12H3V3h12v12h-2v-2h-3v3zm11 2H6v-2h13V6h3v15zm-5-8v-1h-3v1h3z"/></svg></div><span style="position: absolute; font-size: 6px; background-color: #d1fae5; color: #065f46; padding: 2px 4px; border-radius: 2px; font-weight: 800; transform: rotate(12deg); tracking-wider: 0.05em; text-transform: uppercase; border: 1px solid #a7f3d0; box-shadow: 0 1px 2px 0 rgba(0,0,0,0.05); line-height: 1; margin-top: 4px;">SIMULASI TTE</span></div>`;
      outputText = outputText.replace(/\[ttd\]/gi, () => simulatedTteHtml);

      // 7. Inject HTML ke Iframe untuk isolasi CSS (responsif di PC maupun Smartphone)
      const isMobileScreen = window.innerWidth <= 640;
      const zoomLevel = isMobileScreen ? '0.48' : '0.8';
      const iframeHeight = isMobileScreen ? '540px' : '960px';
      previewPaper.innerHTML = `<iframe id="preview_iframe" style="width: 100%; height: ${iframeHeight}; border: 0; background: #f8fafc; border-radius: 8px;" srcdoc=""></iframe>`;
      const iframe = document.getElementById('preview_iframe');
      if (iframe) {
        const customStyle = `
          <style>
            body {
              zoom: ${zoomLevel} !important;
              background-color: #ffffff !important;
              margin: ${isMobileScreen ? '8px auto' : '15px auto'} !important;
              box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1) !important;
              border: 1px solid #e2e8f0 !important;
              box-sizing: border-box !important;
              max-width: 595pt !important;
            }
          </style>
        `;
        if (outputText.includes('</body>')) {
          outputText = outputText.replace('</body>', customStyle + '</body>');
        } else {
          outputText += customStyle;
        }
        iframe.srcdoc = outputText;
      }
    }

    function loadFieldsSurat(callback = null) {
      const kode = document.getElementById('jenisSurat').value;
      const container = document.getElementById('dynamicFields');
      if (!container) return;

      if (!kode) {
        container.innerHTML = '';
        currentTemplateRawText = "";
        updateLivePreview();
        return;
      }

      // Cari template_id dari list global
      const selectTemplate = currentTemplatesGlobal.find(t => t.kode.toUpperCase() === kode.toUpperCase());
      const templateId = selectTemplate ? selectTemplate.template_id : '';

      currentTemplateRawText = "";
      const previewPaper = document.getElementById('live_preview_paper');
      if (previewPaper) {
        previewPaper.innerHTML = `
          <div class="flex flex-col items-center justify-center py-64 text-slate-400">
            <div class="inline-block animate-spin rounded-full h-7 w-7 border-b-2 border-blue-600 mb-4"></div>
            <p class="text-xs font-semibold tracking-wide">Mengunduh format asli dari Google Docs...</p>
          </div>
        `;
      }

      if (templateId) {
        amankanPanggilanGAS('getTemplateContent', templateId)
          .then(text => {
            currentTemplateRawText = text || "";
            updateLivePreview();
          })
          .catch(err => {
            console.error("Gagal memuat isi Docs: " + err.message);
            currentTemplateRawText = "";
            if (previewPaper) {
              previewPaper.innerHTML = `
                <div class="flex flex-col items-center justify-center py-48 text-red-500 text-center px-6 space-y-4">
                  <i class="fas fa-times-circle text-5xl text-red-400"></i>
                  <h5 class="text-sm font-bold">Gagal Mengunduh Dokumen Docs</h5>
                  <p class="text-xs text-slate-500 max-w-xs leading-relaxed">
                    Detail: <strong>${err.message}</strong>
                  </p>
                  <p class="text-xs text-blue-600 bg-blue-50/50 p-2.5 rounded-lg border border-blue-100 max-w-sm leading-relaxed font-semibold">
                    *Tip: Pastikan Anda telah memperbarui kode Code.gs di Google Drive dan men-deploy-nya ke VERSI BARU.
                  </p>
                </div>
              `;
            }
          });
      } else {
        currentTemplateRawText = "";
        if (previewPaper) {
          previewPaper.innerHTML = `
            <div class="flex flex-col items-center justify-center py-48 text-amber-600 text-center px-6 space-y-4">
              <i class="fas fa-exclamation-triangle text-5xl text-amber-400 animate-bounce"></i>
              <h5 class="text-sm font-bold">ID Template Google Docs Kosong</h5>
              <p class="text-xs text-slate-500 max-w-sm leading-relaxed">
                Kode surat <strong class="font-mono text-slate-700 bg-slate-100 px-1 rounded">${kode}</strong> terdeteksi, tetapi kolom ketiga (ID Template) di sheet <strong class="text-slate-700">TemplateSurat</strong> kosong.
              </p>
              <p class="text-xs text-amber-800 bg-amber-50/50 p-2.5 rounded-lg border border-amber-100 max-w-sm leading-relaxed font-semibold">
                Silakan isi ID File Google Docs template Anda di Google Sheets terlebih dahulu.
              </p>
            </div>
          `;
        }
      }

      container.innerHTML = `
        <div class="flex items-center justify-center p-6">
          <div class="inline-block animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
          <span class="text-xs text-slate-500">Menganalisis parameter kustom template...</span>
        </div>
      `;

      amankanPanggilanGAS('getFieldsSurat', kode)
        .then(function (fields) {
          const targetContainer = document.getElementById('dynamicFields');
          if (!targetContainer) return; // Safety Guard

          if (!fields || fields.length === 0) {
            targetContainer.innerHTML = `
              <div class="bg-blue-50/50 border border-blue-100 rounded-lg p-4 text-xs text-slate-600 flex items-center gap-2">
                <i class="fas fa-info-circle text-blue-500"></i>
                <span>Tipe surat ini hanya membutuhkan data kependudukan standar (tanpa variabel tambahan).</span>
              </div>
            `;
            updateLivePreview();
            if (callback) callback();
            return;
          }

          let html = `
            <div class="card bg-slate-50 border border-slate-200 mt-4 fade-in">
              <div class="card-header bg-slate-100/50 py-3 px-4 border-b border-slate-200">
                <h4 class="text-slate-700 font-bold text-xs uppercase tracking-wider flex items-center gap-2">
                  <i class="fas fa-keyboard text-slate-500"></i>
                  <span>Langkah 4: Lengkapi Parameter Isian Surat</span>
                </h4>
              </div>
              <div class="card-body p-4">
                <div class="row">
          `;

          fields.forEach(f => {
            const labelClean = f.replace(/_/g, ' ').toUpperCase();
            html += `
              <div class="col-md-6 form-group">
                <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">${labelClean}</label>
                <input type="text" class="form-control rounded-lg text-sm field-surat" data-field="${f}" placeholder="Ketik isian ${labelClean}">
              </div>
            `;
          });

          html += `
                </div>
              </div>
            </div>
          `;
          targetContainer.innerHTML = html;
          
          // DAFTARKAN EVENT LISTENERS UNTUK LIVE PREVIEW
          const inputs = document.querySelectorAll('.field-surat');
          inputs.forEach(input => {
            input.addEventListener('input', updateLivePreview);
          });
          updateLivePreview();
          
          if (callback) callback();
        });
    }

    function prosesBuatSurat() {
      const nik = document.getElementById('cariNikSurat').value.trim();
      const kode = document.getElementById('jenisSurat').value;
      const pejabatKode = document.getElementById('pejabatSurat').value;

      if (!nik || !kode || !pejabatKode) {
        Swal.fire({ icon: 'warning', title: 'Data Kurang Lengkap', text: 'Pastikan NIK valid, jenis surat terpilih, serta penandatangan ditentukan.' });
        return;
      }

      // Disable button immediately to prevent double submissions
      disableButtonBuatPdf(true);

      const extraFields = document.querySelectorAll('.field-surat');
      const dataFields = {};
      const kolomKosongList = [];

      extraFields.forEach(f => {
        const value = f.value.trim();
        if (value === "") {
          const labelEl = f.previousElementSibling;
          const labelText = labelEl ? labelEl.innerText.replace(/[:*]/g, '').trim() : f.dataset.field;
          kolomKosongList.push(labelText);
        }
        dataFields[f.dataset.field] = value;
      });

      if (kolomKosongList.length > 0) {
        Swal.fire({
          icon: 'warning',
          title: 'Isian Belum Lengkap',
          html: `<p class="text-sm text-left mb-2">Mohon lengkapi kolom isian berikut terlebih dahulu:</p>
                 <ul class="list-disc list-inside text-left text-xs text-red-600 space-y-1">
                   ${kolomKosongList.map(item => `<li><strong>${item}</strong></li>`).join('')}
                 </ul>`,
          confirmButtonColor: '#3b82f6'
        });
        disableButtonBuatPdf(false); // Re-enable if validation fails
        return;
      }

      Swal.fire({
        title: 'Mempersiapkan Berkas PDF...',
        text: 'Menggandakan Google Doc, menyisipkan variabel, serta melakukan ekspor PDF otomatis. Harap tunggu.',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });

      const requestActiveId = sessionStorage.getItem('active_processing_request_id') || "";
      const keepExistingNumber = sessionStorage.getItem('keep_existing_number') === 'true';

      amankanPanggilanGAS('buatSuratPDF', nik, kode, dataFields, pejabatKode, requestActiveId, keepExistingNumber)
        .then(function (url) {
          Swal.close();
          luncurkanConfettiSukses();
          disableButtonBuatPdf(false); // Re-enable on success
          sessionStorage.removeItem('active_processing_request_id');
          sessionStorage.removeItem('keep_existing_number');

          // Deteksi otomatis apakah surat yang baru diterbitkan adalah Surat Kematian atau Surat Pindah
          const tplObj = (currentTemplatesGlobal || []).find(t => t.kode.toUpperCase() === kode.toUpperCase());
          const namaJenisSurat = (tplObj && tplObj.jenis ? tplObj.jenis : kode).toUpperCase();
          const namaWargaTerkait = (currentCitizenData && currentCitizenData.nama) ? currentCitizenData.nama : nik;

          let targetStatusWarga = '';
          if (namaJenisSurat.includes('KEMATIAN') || namaJenisSurat.includes('MENINGGAL') || kode.toUpperCase() === 'SKM') {
            targetStatusWarga = 'Meninggal Dunia';
          } else if (namaJenisSurat.includes('PINDAH') || namaJenisSurat.includes('MUTASI') || kode.toUpperCase() === 'SKP') {
            targetStatusWarga = 'Pindah Domisili';
          }

          const autoStatusPromptHtml = targetStatusWarga ? `
            <div id="boxAutoUpdateStatusWarga" class="mt-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-left text-xs text-amber-900 space-y-2">
              <div class="font-bold flex items-center gap-1.5 text-amber-800">
                <i class="fas fa-user-check text-amber-600"></i>
                <span>Pembaruan Status Kependudukan Otomatis</span>
              </div>
              <p class="text-[11px] leading-relaxed m-0">
                Surat ini terdeteksi sebagai <strong>${tplObj ? tplObj.jenis : kode}</strong>. Apakah Anda ingin menandai <strong>${namaWargaTerkait}</strong> sebagai <strong>${targetStatusWarga}</strong> di Database Penduduk (data tetap tersimpan aman)?
              </p>
              <button type="button" onclick="tandaiStatusWargaSetelahSurat('${escJS(nik)}', '${escJS(namaWargaTerkait)}', '${escJS(targetStatusWarga)}')" class="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-2 px-3 rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm">
                <i class="fas fa-user-tag"></i> Tandai Warga Sebagai "${targetStatusWarga}"
              </button>
            </div>
          ` : '';

          Swal.fire({
            icon: 'success',
            title: 'Dokumen Berhasil Terbit!',
            html: `
              <p class="text-sm mb-3">Berkas draf PDF berhasil dibuat dan dicatat di database.</p>
              <div class="flex flex-col gap-2">
                <a href="${url}" target="_blank" class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-lg text-sm transition-colors block text-center shadow-lg shadow-blue-500/20">
                  <i class="fas fa-file-pdf mr-1.5"></i> Lihat Dokumen Draf
                </a>
                ${autoStatusPromptHtml}
                <button onclick="Swal.close(); loadDashboard();" class="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2 px-4 rounded-lg text-xs transition-colors mt-1">
                  Tutup Dialog
                </button>
              </div>
            `,
            showConfirmButton: false
          });
        })
        .catch(function (err) {
          disableButtonBuatPdf(false); // Re-enable on error so user can retry
          Swal.fire({ icon: 'error', title: 'Pembuatan Dokumen Gagal', text: err.message });
        });
    }

    function tandaiStatusWargaSetelahSurat(nik, namaWarga, statusBaru) {
      const box = document.getElementById('boxAutoUpdateStatusWarga');
      if (box) {
        box.innerHTML = `<div class="text-center py-2 text-xs font-semibold text-amber-700"><i class="fas fa-spinner fa-spin mr-1"></i> Memperbarui status kependudukan...</div>`;
      }
      amankanPanggilanGAS('updateStatusWarga', nik, statusBaru)
        .then(() => {
          dataPendudukGlobal = [];
          if (box) {
            box.className = "mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-left text-xs text-emerald-800";
            box.innerHTML = `<div class="font-bold flex items-center gap-1.5"><i class="fas fa-check-circle text-emerald-600"></i> Status <strong>${namaWarga}</strong> berhasil diperbarui menjadi <strong>${statusBaru}</strong> (data tetap tersimpan di database).</div>`;
          }
        })
        .catch(err => {
          if (box) {
            box.innerHTML = `<div class="text-red-600 font-bold text-xs">Gagal memperbarui status: ${err.message}</div>`;
          }
        });
    }

    // ========================================================
    // MENU: PERMINTAAN SURAT MANDIRI (Pengajuan dari Portal Warga)
    // ========================================================
    let dataPermintaanMandiriGlobal = [];
    let dataPermintaanMandiriFiltered = [];
    let currentMandiriPage = 1;
    const perPageMandiri = 10;

    function loadPermintaanSuratMandiri(forceRefresh = false) {
      if (forceRefresh) {
        API_CACHE.invalidateQuery('getPermintaanSurat');
        API_CACHE.invalidateQuery('getPermintaanSuratCount');
      }
      setActiveNav('nav-permintaan-mandiri');
      currentMandiriPage = 1;

      document.getElementById('content').innerHTML = `
        <div class="card border border-slate-200 fade-in">
          <div class="card-header bg-white border-b border-slate-200 py-4 px-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div class="flex items-center gap-3">
              <div class="bg-amber-100 text-amber-600 p-2.5 rounded-xl">
                <i class="fas fa-mobile-alt text-lg"></i>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <h3 class="text-lg font-bold text-slate-800 m-0">Permintaan Surat Mandiri</h3>
                  <span id="badgeTotalMandiri" class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 uppercase tracking-wider">0 Data</span>
                </div>
                <p class="text-xs text-slate-500 mt-0.5 mb-0">Tinjau permohonan daring warga yang diajukan melalui Portal Mandiri (Maks. 10 data per halaman).</p>
              </div>
            </div>
            <div class="flex items-center gap-2 w-full md:w-auto">
              <div class="relative flex-grow md:w-64">
                <span class="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
                  <i class="fas fa-search text-xs"></i>
                </span>
                <input type="text" id="searchMandiri" onkeyup="filterPermintaanMandiri()" class="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-blue-500 transition-all" placeholder="Cari Nama, NIK, atau Jenis Surat...">
              </div>
              <button onclick="loadPermintaanSuratMandiri(true)" class="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-600 font-semibold text-xs py-2 px-3.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0">
                <i class="fas fa-sync-alt"></i>
                <span class="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

          <div class="card-body p-0">
            <div class="w-full overflow-x-auto">
              <table class="table table-fit min-w-full text-left border-collapse">
                <thead class="bg-slate-50 border-b border-slate-200 text-slate-600 text-[10px] font-semibold uppercase tracking-wider">
                  <tr>
                    <th class="text-center w-10">No</th>
                    <th>Pemohon, NIK & Kontak</th>
                    <th>Jenis Surat & Atribut Tambahan</th>
                    <th class="text-center">Berkas (KTP, Foto & GPS)</th>
                    <th class="text-center">Status</th>
                    <th class="text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody id="tbodyPermintaanMandiri" class="divide-y divide-slate-100 text-xs text-slate-700">
                  ${buatSkeletonTabelHtml(6, 'Membaca data antrean permohonan mandiri...')}
                </tbody>
              </table>
            </div>

            <div id="paginationMandiri" class="py-4 px-6 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-3 bg-slate-50/50"></div>
          </div>
        </div>
      `;

      amankanPanggilanGAS('getPermintaanSurat')
        .then(function (data) {
          const mandiriData = Array.isArray(data) ? data.filter(r => r.id && r.id.indexOf('REQ-MND-') === 0) : [];
          dataPermintaanMandiriGlobal = mandiriData;
          dataPermintaanMandiriFiltered = mandiriData;

          const badgeTotal = document.getElementById('badgeTotalMandiri');
          if (badgeTotal) badgeTotal.innerText = `${mandiriData.length} Permohonan`;
          const countMenunggu = mandiriData.filter(r => r.status === 'Menunggu').length;
          updateBadgeAntreanBottomNav(countMenunggu);

          tampilPermintaanMandiri(dataPermintaanMandiriFiltered);
        })
        .catch(function (err) {
          const tbody = document.getElementById('tbodyPermintaanMandiri');
          if (tbody) {
            tbody.innerHTML = `
              <tr>
                <td colspan="6" class="text-center py-10 text-red-500 font-semibold">${err.message}</td>
              </tr>
            `;
          }
        });
    }

    function filterPermintaanMandiri() {
      const input = document.getElementById('searchMandiri');
      const query = input ? input.value.toLowerCase().trim() : '';
      dataPermintaanMandiriFiltered = dataPermintaanMandiriGlobal.filter(r => {
        return (r.nama && r.nama.toLowerCase().includes(query)) ||
               (r.nik && r.nik.toLowerCase().includes(query)) ||
               (r.jenis_surat && r.jenis_surat.toLowerCase().includes(query)) ||
               (r.kontak && r.kontak.toLowerCase().includes(query));
      });
      currentMandiriPage = 1;
      tampilPermintaanMandiri(dataPermintaanMandiriFiltered);
    }

    function gantiHalamanMandiri(page) {
      currentMandiriPage = page;
      tampilPermintaanMandiri(dataPermintaanMandiriFiltered);
    }

    function tampilPermintaanMandiri(mandiriData) {
      const tbody = document.getElementById('tbodyPermintaanMandiri');
      if (!tbody) return;

      if (!Array.isArray(mandiriData) || mandiriData.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" class="text-center py-10 text-slate-400">
              <i class="fas fa-mobile text-4xl mb-3 block text-slate-300"></i>
              <span>Tidak ada antrean permohonan mandiri secara online.</span>
            </td>
          </tr>
        `;
        const pag = document.getElementById('paginationMandiri');
        if (pag) pag.innerHTML = '';
        return;
      }

      const reversedData = mandiriData.slice().reverse();
      const totalPage = Math.ceil(reversedData.length / perPageMandiri) || 1;
      if (currentMandiriPage > totalPage) currentMandiriPage = totalPage;
      if (currentMandiriPage < 1) currentMandiriPage = 1;

      const start = (currentMandiriPage - 1) * perPageMandiri;
      const end = start + perPageMandiri;
      const pageData = reversedData.slice(start, end);

      let html = '';
      pageData.forEach((r, i) => {
        const indexNo = start + i + 1;
        let statusBadge = '';
        if (r.status === 'Menunggu') {
          statusBadge = '<span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px] uppercase inline-block">Menunggu</span>';
        } else if (r.status === 'Ditolak') {
          statusBadge = '<span class="px-2.5 py-1 rounded-full bg-red-100 text-red-800 font-bold text-[10px] uppercase inline-block">Ditolak</span>';
          if (r.alasan_penolakan) {
            statusBadge += `<div class="alasan-penolakan-box mt-1.5 mx-auto px-2 py-1 rounded-lg bg-red-50/90 border border-red-200/80 text-[10.5px] text-red-700 italic text-left leading-snug"><strong class="not-italic text-red-800">Alasan:</strong> ${r.alasan_penolakan}</div>`;
          }
        } else if (r.status === 'Proses TTE') {
          statusBadge = '<span class="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 font-bold text-[10px] uppercase inline-block">Proses TTE</span>';
        } else {
          statusBadge = '<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase inline-block">Selesai</span>';
        }

        let details = '';
        for (const key in r.data_tambahan) {
          if (key === 'maps_link') continue;
          details += `<div class="leading-snug"><strong class="text-slate-500">${key.replace(/_/g, ' ')}:</strong> <span class="text-slate-700">${r.data_tambahan[key]}</span></div>`;
        }

        let aksiButtons = '';
        if (r.status === 'Menunggu') {
          aksiButtons = `
            <button onclick="prosesPengajuanWarga('${r.id}')" class="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold transition-colors inline-flex items-center gap-1 shadow-sm" title="Proses & Buat Surat">
              <i class="fas fa-cog"></i> Proses
            </button>
            <button onclick="tolakPengajuanWarga('${r.id}')" class="bg-red-500 hover:bg-red-600 text-white rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold transition-colors inline-flex items-center gap-1 shadow-sm" title="Tolak / Minta Revisi via WhatsApp">
              <i class="fas fa-times-circle"></i> Tolak / Revisi
            </button>
          `;
        } else if (r.status === 'Ditolak') {
          aksiButtons = `
            <button onclick="kirimWaPenolakanManual('${escJS(r.kontak)}', '${escJS(r.nama)}', '${escJS(r.jenis_surat)}', '${escJS(r.id)}', '${escJS(r.alasan_penolakan || '')}')" class="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold transition-colors inline-flex items-center gap-1 shadow-sm" title="Kirim / Chat WA Alasan Revisi ke Warga">
              <i class="fab fa-whatsapp"></i> WA Revisi
            </button>
            <button onclick="pulihkanPengajuanWarga('${r.id}')" class="bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold transition-colors inline-flex items-center gap-1" title="Kembalikan Status ke Menunggu">
              <i class="fas fa-undo"></i> Pulihkan
            </button>
          `;
        } else if ((r.status === 'Selesai' || r.status === 'Proses TTE') && r.file_pdf) {
          const isWaSent = r.wa_sent === 'Sent' || r.wa_sent === 'true';
          const btnText = isWaSent ? '<i class="fas fa-sync-alt"></i> Resend' : '<i class="fab fa-whatsapp"></i> Kirim';
          const btnColor = isWaSent ? 'bg-slate-500 hover:bg-slate-600' : 'bg-green-600 hover:bg-green-700';

          aksiButtons = `
            <a href="${r.file_pdf}" target="_blank" class="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold transition-colors inline-flex items-center justify-center gap-1 shadow-sm">
              <i class="fas fa-file-pdf"></i> PDF
            </a>
            <button id="btn-wa-${r.id}" onclick="kirimNotifWaWarga('${escJS(r.kontak)}', '${escJS(r.nama)}', '${escJS(r.jenis_surat)}', '${escJS(r.file_pdf)}', '${escJS(r.id)}')" class="${btnColor} text-white rounded-lg px-2.5 py-1.5 text-[10.5px] font-bold transition-colors inline-flex items-center justify-center gap-1 shadow-sm" title="Kirim Link Notifikasi WA">
              ${btnText}
            </button>
          `;
        }

        const thumb = getGoogleDriveThumbnail(r.foto_wajah);
        const fotoHtml = r.foto_wajah 
          ? `<img src="${thumb || r.foto_wajah}" class="w-8 h-8 object-cover rounded-full border border-slate-200 cursor-pointer shadow-sm hover:scale-105 transition-transform shrink-0" onclick="lihatFotoBesar('${r.foto_wajah}', 'Foto Wajah Pemohon')" title="Lihat Foto Wajah (Klik untuk perbesar)">`
          : `<div class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 shrink-0" title="Tidak ada foto wajah"><i class="fas fa-user-slash text-xs"></i></div>`;

        let ktpHtml = '';
        if (r.foto_ktp) {
          const isPdf = r.foto_ktp.toLowerCase().includes('.pdf') || r.foto_ktp.includes('application/pdf');
          if (isPdf) {
            ktpHtml = `<a href="${r.foto_ktp}" target="_blank" class="w-8 h-8 rounded-full bg-red-50 border border-red-200 flex items-center justify-center text-red-500 hover:bg-red-100 transition-colors shadow-sm shrink-0" title="Lihat PDF KTP"><i class="fas fa-file-pdf text-xs"></i></a>`;
          } else {
            const thumbKtp = getGoogleDriveThumbnail(r.foto_ktp);
            ktpHtml = `<img src="${thumbKtp || r.foto_ktp}" class="w-8 h-8 object-cover rounded-full border border-slate-200 cursor-pointer shadow-sm hover:scale-105 transition-transform shrink-0" onclick="lihatFotoBesar('${r.foto_ktp}', 'Foto KTP Pemohon')" title="Lihat Foto KTP (Klik untuk perbesar)">`;
          }
        } else {
          ktpHtml = `<div class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 shrink-0" title="Tidak ada foto KTP"><i class="fas fa-id-card text-xs"></i></div>`;
        }

        const mapsLink = r.data_tambahan ? r.data_tambahan.maps_link : null;
        let lokasiHtml = '';
        if (mapsLink) {
          lokasiHtml = `<a href="${mapsLink}" target="_blank" class="w-8 h-8 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 hover:bg-blue-100 transition-colors shadow-sm shrink-0" title="Lihat Lokasi GPS Pengaju di Google Maps"><i class="fas fa-map-marker-alt text-xs text-red-500"></i></a>`;
        } else {
          lokasiHtml = `<div class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 shrink-0" title="Lokasi tidak tersedia"><i class="fas fa-map-marked text-xs"></i></div>`;
        }

        html += `
          <tr class="hover:bg-slate-50/70 transition-colors">
            <td class="text-center font-medium text-slate-400 nowrap-cell">${indexNo}</td>
            <td>
              <div class="font-bold text-slate-900 text-xs">${r.nama}</div>
              <div class="text-[11px] text-slate-500 font-mono font-semibold mt-0.5">NIK: ${r.nik}</div>
              <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[10.5px] text-slate-500">
                <span class="inline-flex items-center gap-1 font-mono font-semibold text-emerald-700"><i class="fab fa-whatsapp text-emerald-500"></i>${r.kontak || '-'}</span>
                <span class="text-slate-300">•</span>
                <span class="inline-flex items-center gap-1"><i class="far fa-calendar-alt text-slate-400"></i>${r.tanggal}</span>
              </div>
            </td>
            <td>
              <div class="mb-1">
                <span class="inline-flex items-center bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border border-blue-200/80">${r.jenis_surat}</span>
              </div>
              <div class="text-[11px] text-slate-600 space-y-0.5">
                ${details || '<span class="text-slate-400 italic text-[10.5px]">Tanpa atribut tambahan</span>'}
              </div>
            </td>
            <td class="text-center nowrap-cell">
              <div class="inline-flex justify-center items-center gap-1.5 flex-nowrap">
                ${ktpHtml}
                ${fotoHtml}
                ${lokasiHtml}
              </div>
            </td>
            <td class="text-center status-col-cell">${statusBadge}</td>
            <td class="text-center nowrap-cell">
              <div class="inline-flex justify-center items-center gap-1.5 flex-nowrap">
                ${aksiButtons}
              </div>
            </td>
          </tr>
        `;
      });
      tbody.innerHTML = html;
      buatPaginationMandiri(reversedData.length);
    }

    function buatPaginationMandiri(totalData) {
      const pagElement = document.getElementById('paginationMandiri');
      if (!pagElement) return;

      const totalPage = Math.ceil(totalData / perPageMandiri) || 1;
      const startItem = totalData === 0 ? 0 : (currentMandiriPage - 1) * perPageMandiri + 1;
      const endItem = Math.min(currentMandiriPage * perPageMandiri, totalData);

      pagElement.innerHTML = `
        <span class="text-xs text-slate-500 font-medium">
          Menampilkan <strong class="text-slate-800">${startItem}–${endItem}</strong> dari <strong class="text-slate-800">${totalData}</strong> Permohonan (Halaman <strong class="text-slate-800">${currentMandiriPage}</strong> dari <strong class="text-slate-800">${totalPage}</strong>)
        </span>
        <div class="flex gap-1.5">
          <button class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1" ${currentMandiriPage === 1 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalamanMandiri(${currentMandiriPage - 1})">
            <i class="fas fa-chevron-left text-[10px]"></i>
            <span>Sebelumnya</span>
          </button>
          <button class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1" ${currentMandiriPage === totalPage ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalamanMandiri(${currentMandiriPage + 1})">
            <span>Selanjutnya (Next)</span>
            <i class="fas fa-chevron-right text-[10px]"></i>
          </button>
        </div>
      `;
    }

    // =======================================================
    // MENU: PERMINTAAN SURAT LANGSUNG (Warga Datang Ke Kantor)
    // =======================================================
    let dataPermintaanDirectGlobal = [];
    let dataPermintaanDirectFiltered = [];
    let currentDirectPage = 1;
    const perPageDirect = 10;

    function loadPermintaanSuratDirect(forceRefresh = false) {
      if (forceRefresh) {
        API_CACHE.invalidateQuery('getPermintaanSurat');
      }
      setActiveNav('nav-permintaan-langsung');
      currentDirectPage = 1;

      document.getElementById('content').innerHTML = `
        <div class="card border border-slate-200 fade-in">
          <div class="card-header bg-white border-b border-slate-200 py-4 px-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div class="flex items-center gap-3">
              <div class="bg-orange-100 text-orange-600 p-2.5 rounded-xl">
                <i class="fas fa-keyboard text-lg"></i>
              </div>
              <div>
                <div class="flex items-center gap-2">
                  <h3 class="text-lg font-bold text-slate-800 m-0">Permintaan Surat Langsung</h3>
                  <span id="badgeTotalDirect" class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-orange-100 text-orange-800 uppercase tracking-wider">0 Data</span>
                </div>
                <p class="text-xs text-slate-500 mt-0.5 mb-0">Daftar pengajuan surat yang dicetak secara instan oleh admin di Kantor Desa (Maks. 10 data per halaman).</p>
              </div>
            </div>
            <div class="flex items-center gap-2 w-full md:w-auto">
              <div class="relative flex-grow md:w-64">
                <span class="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
                  <i class="fas fa-search text-xs"></i>
                </span>
                <input type="text" id="searchDirect" onkeyup="filterPermintaanDirect()" class="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-blue-500 transition-all" placeholder="Cari Nama, NIK, atau Jenis Surat...">
              </div>
              <button onclick="loadPermintaanSuratDirect(true)" class="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-600 font-semibold text-xs py-2 px-3.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0">
                <i class="fas fa-sync-alt"></i>
                <span class="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

          <div class="card-body p-0">
            <div class="w-full overflow-x-auto">
              <table class="table table-fit min-w-full text-left border-collapse">
                <thead class="bg-slate-50 border-b border-slate-200 text-slate-600 text-[10px] font-semibold uppercase tracking-wider">
                  <tr>
                    <th class="text-center w-10">No</th>
                    <th>Pemohon, NIK & Tanggal</th>
                    <th>Jenis Surat & Atribut Tambahan</th>
                    <th class="text-center">Status</th>
                    <th class="text-center">Dokumen</th>
                  </tr>
                </thead>
                <tbody id="tbodyPermintaanDirect" class="divide-y divide-slate-100 text-xs text-slate-700">
                  ${buatSkeletonTabelHtml(5, 'Membaca data permohonan surat langsung...')}
                </tbody>
              </table>
            </div>

            <div id="paginationDirect" class="py-4 px-6 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-3 bg-slate-50/50"></div>
          </div>
        </div>
      `;

      amankanPanggilanGAS('getPermintaanSurat')
        .then(function (data) {
          const directData = Array.isArray(data) ? data.filter(r => r.id && r.id.indexOf('REQ-ADM-') === 0) : [];
          dataPermintaanDirectGlobal = directData;
          dataPermintaanDirectFiltered = directData;

          const badgeTotal = document.getElementById('badgeTotalDirect');
          if (badgeTotal) badgeTotal.innerText = `${directData.length} Dokumen`;

          tampilPermintaanDirect(dataPermintaanDirectFiltered);
        })
        .catch(function (err) {
          const tbody = document.getElementById('tbodyPermintaanDirect');
          if (tbody) {
            tbody.innerHTML = `
              <tr>
                <td colspan="5" class="text-center py-10 text-red-500 font-semibold">${err.message}</td>
              </tr>
            `;
          }
        });
    }

    function filterPermintaanDirect() {
      const input = document.getElementById('searchDirect');
      const query = input ? input.value.toLowerCase().trim() : '';
      dataPermintaanDirectFiltered = dataPermintaanDirectGlobal.filter(r => {
        return (r.nama && r.nama.toLowerCase().includes(query)) ||
               (r.nik && r.nik.toLowerCase().includes(query)) ||
               (r.jenis_surat && r.jenis_surat.toLowerCase().includes(query));
      });
      currentDirectPage = 1;
      tampilPermintaanDirect(dataPermintaanDirectFiltered);
    }

    function gantiHalamanDirect(page) {
      currentDirectPage = page;
      tampilPermintaanDirect(dataPermintaanDirectFiltered);
    }

    function tampilPermintaanDirect(directData) {
      const tbody = document.getElementById('tbodyPermintaanDirect');
      if (!tbody) return;

      if (!Array.isArray(directData) || directData.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" class="text-center py-10 text-slate-400">
              <i class="fas fa-keyboard text-4xl mb-3 block text-slate-300"></i>
              <span>Belum ada data pembuatan surat langsung di kantor desa.</span>
            </td>
          </tr>
        `;
        const pag = document.getElementById('paginationDirect');
        if (pag) pag.innerHTML = '';
        return;
      }

      const reversedData = directData.slice().reverse();
      const totalPage = Math.ceil(reversedData.length / perPageDirect) || 1;
      if (currentDirectPage > totalPage) currentDirectPage = totalPage;
      if (currentDirectPage < 1) currentDirectPage = 1;

      const start = (currentDirectPage - 1) * perPageDirect;
      const end = start + perPageDirect;
      const pageData = reversedData.slice(start, end);

      let html = '';
      pageData.forEach((r, i) => {
        const indexNo = start + i + 1;
        let details = '';
        for (const key in r.data_tambahan) {
          if (key === 'maps_link') continue;
          details += `<div class="leading-snug"><strong class="text-slate-500">${key.replace(/_/g, ' ')}:</strong> <span class="text-slate-700">${r.data_tambahan[key]}</span></div>`;
        }

        let docButton = '';
        if (r.file_pdf) {
          docButton = `
            <a href="${r.file_pdf}" target="_blank" class="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-3 py-1.5 text-[10.5px] font-bold transition-colors inline-flex items-center justify-center gap-1.5 shadow-sm">
              <i class="fas fa-file-pdf"></i> Buka PDF
            </a>
          `;
        } else {
          docButton = '<span class="text-slate-400 italic text-xs">File Kosong</span>';
        }

        html += `
          <tr class="hover:bg-slate-50/70 transition-colors">
            <td class="text-center font-medium text-slate-400 nowrap-cell">${indexNo}</td>
            <td>
              <div class="font-bold text-slate-900 text-xs">${r.nama}</div>
              <div class="text-[11px] text-slate-500 font-mono font-semibold mt-0.5">NIK: ${r.nik}</div>
              <div class="text-[10.5px] text-slate-500 mt-1 flex items-center gap-1">
                <i class="far fa-calendar-check text-orange-500"></i>
                <span>${r.tanggal}</span>
              </div>
            </td>
            <td>
              <div class="mb-1">
                <span class="inline-flex items-center bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border border-blue-200/80">${r.jenis_surat}</span>
              </div>
              <div class="text-[11px] text-slate-600 space-y-0.5">
                ${details || '<span class="text-slate-400 italic text-[10.5px]">Tanpa atribut tambahan</span>'}
              </div>
            </td>
            <td class="text-center nowrap-cell">
              <span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase inline-block">Selesai</span>
            </td>
            <td class="text-center nowrap-cell">
              <div class="inline-flex justify-center items-center gap-1.5">
                ${docButton}
              </div>
            </td>
          </tr>
        `;
      });
      tbody.innerHTML = html;
      buatPaginationDirect(reversedData.length);
    }

    function buatPaginationDirect(totalData) {
      const pagElement = document.getElementById('paginationDirect');
      if (!pagElement) return;

      const totalPage = Math.ceil(totalData / perPageDirect) || 1;
      const startItem = totalData === 0 ? 0 : (currentDirectPage - 1) * perPageDirect + 1;
      const endItem = Math.min(currentDirectPage * perPageDirect, totalData);

      pagElement.innerHTML = `
        <span class="text-xs text-slate-500 font-medium">
          Menampilkan <strong class="text-slate-800">${startItem}–${endItem}</strong> dari <strong class="text-slate-800">${totalData}</strong> Dokumen (Halaman <strong class="text-slate-800">${currentDirectPage}</strong> dari <strong class="text-slate-800">${totalPage}</strong>)
        </span>
        <div class="flex gap-1.5">
          <button class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1" ${currentDirectPage === 1 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalamanDirect(${currentDirectPage - 1})">
            <i class="fas fa-chevron-left text-[10px]"></i>
            <span>Sebelumnya</span>
          </button>
          <button class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1" ${currentDirectPage === totalPage ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalamanDirect(${currentDirectPage + 1})">
            <span>Selanjutnya (Next)</span>
            <i class="fas fa-chevron-right text-[10px]"></i>
          </button>
        </div>
      `;
    }

    function prosesPengajuanWarga(id) {
      Swal.fire({
        title: 'Mulai Pembuatan Berkas?',
        text: 'Anda akan diarahkan ke formulir cetak dengan isian data kependudukan warga yang terisi otomatis.',
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#3b82f6',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Proses Dokumen',
        cancelButtonText: 'Kembali'
      }).then((result) => {
        if (result.isConfirmed) {
          amankanPanggilanGAS('getPermintaanSurat')
            .then(function (list) {
              const req = list.find(r => r.id === id);
              if (req) {
                sessionStorage.setItem('active_processing_request_id', id);
                sessionStorage.removeItem('keep_existing_number');
                sessionStorage.removeItem('prefill_pejabat_kode');
                sessionStorage.setItem('active_processing_request_foto_wajah', req.foto_wajah || '');
                sessionStorage.setItem('active_processing_request_foto_ktp', req.foto_ktp || '');
                buatSurat(req);
              }
            })
            .catch(function (err) {
              console.error("Gagal membaca detail draf:", err);
            });
        }
      });
    }

    function pilihPresetAlasanTolak(teks) {
      const el = document.getElementById('swal_input_alasan_tolak');
      if (!el) return;
      const cur = el.value.trim();
      el.value = cur ? (cur + '; ' + teks) : teks;
      el.focus();
    }

    function tolakPengajuanWarga(id) {
      const req = (dataPermintaanMandiriGlobal || []).find(r => r.id === id) || {};
      Swal.fire({
        title: 'Tolak / Minta Revisi Permohonan',
        width: '520px',
        html: `
          <div class="text-left space-y-3 mt-1">
            <div class="p-3 bg-red-50/80 border border-red-200 rounded-xl text-xs text-red-900">
              <div class="font-bold">${req.nama || 'Pemohon'} <span class="font-mono font-normal text-red-700">(${req.nik || id})</span></div>
              <div class="text-[11px] text-red-700 mt-0.5">Jenis Surat: <strong>${req.jenis_surat || '-'}</strong> • WA: <strong class="font-mono">${req.kontak || '-'}</strong></div>
            </div>
            <div>
              <label class="text-[11px] font-bold uppercase tracking-wider text-slate-600 block mb-1.5">Pilih Cepat Alasan Penolakan / Revisi:</label>
              <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="pilihPresetAlasanTolak('Foto KTP buram / tidak terbaca jelas')" class="text-[10.5px] font-semibold bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 border border-slate-200 hover:border-red-200 px-2.5 py-1 rounded-lg transition-colors">+ Foto KTP Buram</button>
                <button type="button" onclick="pilihPresetAlasanTolak('Foto Selfie (Swafoto) kurang jelas')" class="text-[10.5px] font-semibold bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 border border-slate-200 hover:border-red-200 px-2.5 py-1 rounded-lg transition-colors">+ Swafoto Kurang Jelas</button>
                <button type="button" onclick="pilihPresetAlasanTolak('Data isian belum lengkap / tidak sesuai KK')" class="text-[10.5px] font-semibold bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 border border-slate-200 hover:border-red-200 px-2.5 py-1 rounded-lg transition-colors">+ Data Tidak Sesuai KK</button>
                <button type="button" onclick="pilihPresetAlasanTolak('Harap melampirkan pengantar RT/RW terlebih dahulu')" class="text-[10.5px] font-semibold bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 border border-slate-200 hover:border-red-200 px-2.5 py-1 rounded-lg transition-colors">+ Perlu Pengantar RT/RW</button>
              </div>
            </div>
            <div>
              <label class="text-[11px] font-bold uppercase tracking-wider text-slate-600 block mb-1">Catatan Alasan Penolakan / Instruksi Revisi (Terkirim ke WA Warga):</label>
              <textarea id="swal_input_alasan_tolak" rows="3" class="form-control rounded-xl text-xs" placeholder="Tulis alasan penolakan atau hal yang perlu diperbaiki warga..."></textarea>
            </div>
          </div>
        `,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: '<i class="fab fa-whatsapp mr-1"></i> Tolak & Kirim Notif WA',
        cancelButtonText: 'Batal',
        preConfirm: () => {
          const val = document.getElementById('swal_input_alasan_tolak').value.trim();
          if (!val) {
            Swal.showValidationMessage('Alasan penolakan / revisi wajib diisi!');
            return false;
          }
          return val;
        }
      }).then((result) => {
        if (result.isConfirmed) {
          const alasan = result.value;
          Swal.fire({ title: 'Memproses & Mengirim WA...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

          amankanPanggilanGAS('prosesPermintaanSurat', id, 'Ditolak', '', alasan)
            .then(function () {
              Swal.close();
              Swal.fire({
                icon: 'success',
                title: 'Permohonan Ditolak / Diminta Revisi',
                text: 'Status diperbarui dan notifikasi alasan penolakan telah diteruskan ke WhatsApp warga.',
                timer: 1800,
                showConfirmButton: false
              });
              loadPermintaanSuratMandiri(true);
            })
            .catch(function (err) {
              Swal.close();
              Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
            });
        }
      });
    }

    function kirimWaPenolakanManual(kontak, nama, jenisSurat, regId, alasan) {
      if (!kontak || kontak === '-') {
        Swal.fire({ icon: 'warning', title: 'Nomor WA Kosong', text: 'Pemohon tidak mencantumkan nomor WhatsApp.' });
        return;
      }
      let waClean = kontak.toString().replace(/\D/g, '');
      if (waClean.startsWith('0')) waClean = '62' + waClean.slice(1);
      else if (waClean.startsWith('8')) waClean = '62' + waClean;

      const pesan = `Halo Bpk/Ibu *${nama}*,\n\nPermohonan *${jenisSurat}* Anda (No. Reg: *${regId}*) di Portal Layanan Mandiri Desa Tegalsari belum dapat kami proses / perlu revisi.\n\n*Catatan Petugas:* ${alasan || 'Mohon periksa kembali kelengkapan data/berkas Anda.'}\n\nSilakan ajukan ulang melalui Portal Layanan Mandiri Desa Tegalsari atau hubungi petugas kantor desa. Terima kasih.`;
      window.open(`https://wa.me/${waClean}?text=${encodeURIComponent(pesan)}`, '_blank');
    }

    function pulihkanPengajuanWarga(id) {
      Swal.fire({
        title: 'Kembalikan ke Antrean Menunggu?',
        text: 'Permohonan ini akan dikembalikan ke status "Menunggu" agar dapat diproses kembali.',
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#2563eb',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Ya, Pulihkan',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (result.isConfirmed) {
          Swal.fire({ title: 'Memulihkan status...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          amankanPanggilanGAS('prosesPermintaanSurat', id, 'Menunggu', '', '')
            .then(function () {
              Swal.close();
              Swal.fire({ icon: 'success', title: 'Status Dipulihkan', timer: 1400, showConfirmButton: false });
              loadPermintaanSuratMandiri(true);
            })
            .catch(function (err) {
              Swal.close();
              Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
            });
        }
      });
    }

    // ============================================================
    // MENU: ARSIP SURAT (Kumpulan surat dari mandiri & langsung)
    // ============================================================
    function loadArsipSurat() {
      setActiveNav('nav-arsip-surat');

      document.getElementById('content').innerHTML = `
        <div class="fade-in space-y-6 pb-8">
          
          <!-- ========================================== -->
          <!-- PANEL REKAPITULASI WAKTU (STATISTIK ELEGAN) -->
          <!-- ========================================== -->
          <div class="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <!-- Harian -->
            <div class="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl p-4 text-white shadow-md relative overflow-hidden">
              <div class="absolute -right-4 -bottom-4 opacity-10 text-6xl"><i class="fas fa-calendar-day"></i></div>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-blue-100">Hari Ini</p>
              <h3 class="text-2xl font-bold mt-1" id="rekapHarian">0</h3>
              <p class="text-[10px] text-blue-200 mt-2">Diterbitkan hari ini</p>
            </div>
            
            <!-- Mingguan -->
            <div class="bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl p-4 text-white shadow-md relative overflow-hidden">
              <div class="absolute -right-4 -bottom-4 opacity-10 text-6xl"><i class="fas fa-calendar-week"></i></div>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-amber-100">7 Hari Terakhir</p>
              <h3 class="text-2xl font-bold mt-1" id="rekapMingguan">0</h3>
              <p class="text-[10px] text-amber-200 mt-2">Diterbitkan 1 minggu ini</p>
            </div>
            
            <!-- Bulanan -->
            <div class="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl p-4 text-white shadow-md relative overflow-hidden">
              <div class="absolute -right-4 -bottom-4 opacity-10 text-6xl"><i class="fas fa-calendar-alt"></i></div>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-emerald-100">Bulan Ini</p>
              <h3 class="text-2xl font-bold mt-1" id="rekapBulanan">0</h3>
              <p class="text-[10px] text-emerald-200 mt-2">Diterbitkan bulan ini</p>
            </div>
            
            <!-- Tahunan -->
            <div class="bg-gradient-to-br from-purple-500 to-pink-600 rounded-2xl p-4 text-white shadow-md relative overflow-hidden">
              <div class="absolute -right-4 -bottom-4 opacity-10 text-6xl"><i class="fas fa-calendar"></i></div>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-purple-100">Tahun Ini</p>
              <h3 class="text-2xl font-bold mt-1" id="rekapTahunan">0</h3>
              <p class="text-[10px] text-purple-200 mt-2">Diterbitkan tahun ini</p>
            </div>
            
            <!-- Total -->
            <div class="col-span-2 lg:col-span-1 bg-gradient-to-br from-slate-700 to-slate-900 rounded-2xl p-4 text-white shadow-md relative overflow-hidden">
              <div class="absolute -right-4 -bottom-4 opacity-10 text-6xl"><i class="fas fa-archive"></i></div>
              <p class="text-[10px] font-semibold uppercase tracking-wider text-slate-300">Total Arsip</p>
              <h3 class="text-2xl font-bold mt-1" id="rekapTotal">0</h3>
              <p class="text-[10px] text-slate-400 mt-2">Keseluruhan dokumen</p>
            </div>
          </div>

          <!-- ========================================== -->
          <!-- REKAPITULASI JENIS SURAT (RINGKAS & BISA DILIPAT) -->
          <!-- ========================================== -->
          <div class="card border border-slate-200 shadow-sm">
            <div class="card-header bg-white border-b border-slate-100 py-2.5 px-5 flex items-center justify-between gap-2 flex-wrap">
              <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-2 m-0">
                <i class="fas fa-chart-pie text-blue-600"></i>
                <span>Rekapitulasi Berdasarkan Jenis Surat</span>
                <span id="badgeTotalJenisRekap" class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">0 Jenis</span>
              </h4>
              <button type="button" id="btnToggleRekapJenis" onclick="toggleRekapJenisSurat()" class="text-[11px] font-bold text-blue-600 hover:text-blue-800 bg-blue-50/80 hover:bg-blue-100/80 border border-blue-200/80 px-3 py-1 rounded-full transition-all inline-flex items-center gap-1.5">
                <span id="lblToggleRekapJenis">Tampilkan Semua</span>
                <i id="iconToggleRekapJenis" class="fas fa-chevron-down text-[10px]"></i>
              </button>
            </div>
            <div class="card-body py-3 px-5">
              <div id="rekapJenisSuratContainer" class="flex flex-wrap items-center gap-2">
                <!-- Render otomatis melalui JavaScript (Compact Pill Chips) -->
              </div>
            </div>
          </div>

          <!-- ========================================== -->
          <!-- TABEL UTAMA DATA ARSIP SURAT               -->
          <!-- ========================================== -->
          <div class="card border border-slate-200 shadow-sm">
            <div class="card-header bg-white border-b border-slate-200 py-4 px-6 space-y-4">
              <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <div class="flex items-center gap-3">
                  <div class="bg-emerald-100 text-emerald-600 p-2.5 rounded-lg">
                    <i class="fas fa-file-pdf text-lg"></i>
                  </div>
                  <div>
                    <div class="flex items-center gap-2 flex-wrap">
                      <h3 class="text-lg font-bold text-slate-800 m-0">Arsip Pengeluaran Surat</h3>
                      <span id="badgeCountArsipFiltered" class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 uppercase tracking-wider">0 Dokumen</span>
                    </div>
                    <p class="text-xs text-slate-500 mt-0.5 mb-0">Daftar kronologis buku agenda surat keluar yang telah diterbitkan.</p>
                  </div>
                </div>

                <!-- TOMBOL EKSPOR BUKU AGENDA EXCEL & CETAK LAPORAN REKAP -->
                <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                  <button onclick="exportArsipKeExcel()" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 px-3.5 rounded-xl shadow-sm transition-all flex items-center gap-1.5">
                    <i class="fas fa-file-excel"></i>
                    <span>Export Excel</span>
                  </button>
                  <button onclick="cetakLaporanArsip()" class="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2 px-3.5 rounded-xl shadow-sm transition-all flex items-center gap-1.5">
                    <i class="fas fa-print"></i>
                    <span>Cetak Buku Agenda</span>
                  </button>
                  <button onclick="loadArsipSurat()" class="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-600 font-semibold text-xs py-2 px-3 rounded-xl transition-colors flex items-center justify-center" title="Segarkan Data">
                    <i class="fas fa-sync-alt"></i>
                  </button>
                </div>
              </div>

              <!-- BARIS FILTER LENGKAP: TAHUN, BULAN, JENIS SURAT, STATUS TTE, PER HALAMAN & PENCARIAN -->
              <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-3 border-t border-slate-100">
                <div>
                  <label class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Filter Tahun</label>
                  <select id="filterTahunArsip" onchange="filterArsip()" class="w-full rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 py-1.5 px-2.5 bg-white focus:outline-none focus:border-blue-500" style="min-height: 36px !important; padding: 4px 10px !important;">
                    <option value="">Semua Tahun</option>
                  </select>
                </div>
                <div>
                  <label class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Filter Bulan</label>
                  <select id="filterBulanArsip" onchange="filterArsip()" class="w-full rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 py-1.5 px-2.5 bg-white focus:outline-none focus:border-blue-500" style="min-height: 36px !important; padding: 4px 10px !important;">
                    <option value="">Semua Bulan</option>
                    <option value="0">Januari</option>
                    <option value="1">Februari</option>
                    <option value="2">Maret</option>
                    <option value="3">April</option>
                    <option value="4">Mei</option>
                    <option value="5">Juni</option>
                    <option value="6">Juli</option>
                    <option value="7">Agustus</option>
                    <option value="8">September</option>
                    <option value="9">Oktober</option>
                    <option value="10">November</option>
                    <option value="11">Desember</option>
                  </select>
                </div>
                <div>
                  <label class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Jenis Surat</label>
                  <select id="filterJenisArsip" onchange="filterArsip()" class="w-full rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 py-1.5 px-2.5 bg-white focus:outline-none focus:border-blue-500" style="min-height: 36px !important; padding: 4px 10px !important;">
                    <option value="">Semua Jenis Surat</option>
                  </select>
                </div>
                <div>
                  <label class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Status TTE</label>
                  <select id="filterStatusTteArsip" onchange="filterArsip()" class="w-full rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 py-1.5 px-2.5 bg-white focus:outline-none focus:border-blue-500" style="min-height: 36px !important; padding: 4px 10px !important;">
                    <option value="">Semua Status</option>
                    <option value="Sudah TTE">Sudah TTE Resmi</option>
                    <option value="Belum TTE">Belum TTE (Draf)</option>
                  </select>
                </div>
                <div class="col-span-2">
                  <label class="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">Cari Nama / NIK / Nomor & Baris</label>
                  <div class="flex items-center gap-2">
                    <div class="relative flex-grow">
                      <span class="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                        <i class="fas fa-search text-xs"></i>
                      </span>
                      <input type="text" id="searchArsip" onkeyup="filterArsip()" class="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-blue-500 transition-all" style="min-height: 36px !important;" placeholder="Cari Nama, NIK, Nomor...">
                    </div>
                    <select id="perPageArsipSelect" onchange="ubahPerPageArsip(this.value)" class="rounded-xl border border-slate-300 text-xs font-extrabold text-blue-600 bg-slate-50 focus:outline-none cursor-pointer shrink-0" style="min-height: 36px !important; padding: 4px 8px !important;" title="Jumlah baris per halaman">
                      <option value="10" ${perPageArsip === 10 ? 'selected' : ''}>10 / hal</option>
                      <option value="50" ${perPageArsip === 50 ? 'selected' : ''}>50 / hal</option>
                      <option value="100" ${perPageArsip === 100 ? 'selected' : ''}>100 / hal</option>
                    </select>
                    <button onclick="resetFilterArsip()" class="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-600 text-xs font-bold px-2.5 py-1.5 rounded-xl shrink-0" style="min-height: 36px !important;" title="Reset Semua Filter">
                      <i class="fas fa-filter"></i> Reset
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="card-body p-0">
              <div class="w-full overflow-x-auto">
                <table class="table table-fit min-w-full text-left border-collapse">
                  <thead class="bg-slate-50 border-b border-slate-200 text-slate-600 text-[10px] font-semibold uppercase tracking-wider">
                    <tr>
                      <th class="text-center w-10">No</th>
                      <th>Pemohon, NIK & Tanggal Terbit</th>
                      <th>Jenis & Nomor Surat</th>
                      <th class="text-center">Berkas Dokumen</th>
                    </tr>
                  </thead>
                  <tbody id="tbodySuratSelesai" class="divide-y divide-slate-100 text-xs text-slate-700">
                    ${buatSkeletonTabelHtml(4, 'Membuka seluruh arsip surat desa...')}
                  </tbody>
                </table>
              </div>

              <div id="paginationArsip" class="py-4 px-6 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-3 bg-slate-50/50"></div>
            </div>
          </div>

        </div>
      `;

      currentArsipPage = 1;

      amankanPanggilanGAS('getSuratSelesai')
        .then(function (data) {
          dataArsipGlobal = data || [];
          dataArsipFiltered = data || [];

          isiDropdownFilterArsip(dataArsipGlobal);
          prosesRekapitulasiWaktu(dataArsipGlobal);
          prosesRekapitulasiJenis(dataArsipGlobal);
          filterArsip();
        })
        .catch(function (err) {
          const tbody = document.getElementById('tbodySuratSelesai');
          if (tbody) {
            tbody.innerHTML = `
              <tr>
                <td colspan="4" class="text-center py-10 text-red-500 font-semibold">${err.message}</td>
              </tr>
            `;
          }
        });
    }

    let dataArsipGlobal = [];
    let dataArsipFiltered = [];
    let currentArsipPage = 1;
    let perPageArsip = 10;

    // ========================================================
    // 1. PARSER TANGGAL INDONESIA KE OBJEK DATE JAVASCRIPT
    // ========================================================
    function parseTanggalIndonesia(dateStr) {
      if (!dateStr) return new Date();
      const bulanMap = {
        'januari': 0, 'februari': 1, 'maret': 2, 'april': 3, 'mei': 4, 'juni': 5,
        'juli': 6, 'agustus': 7, 'september': 8, 'oktober': 9, 'november': 10, 'desember': 11,
        'jan': 0, 'feb': 1, 'mar': 2, 'apr': 3, 'mei': 4, 'jun': 5, 'jul': 6, 'ags': 7, 'sep': 8, 'okt': 9, 'nov': 10, 'des': 11
      };
      const parts = dateStr.toString().toLowerCase().trim().split(/\s+/);
      if (parts.length >= 3) {
        const tgl = parseInt(parts[0], 10);
        const bln = bulanMap[parts[1]] !== undefined ? bulanMap[parts[1]] : 0;
        const thn = parseInt(parts[2], 10);
        return new Date(thn, bln, tgl);
      }
      const parsingStandar = Date.parse(dateStr);
      return !isNaN(parsingStandar) ? new Date(parsingStandar) : new Date();
    }

    function isSameDay(d1, d2) {
      return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate();
    }

    function isWithinPastDays(date, days) {
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      const pastLimit = new Date();
      pastLimit.setDate(today.getDate() - days);
      pastLimit.setHours(0, 0, 0, 0);
      return date >= pastLimit && date <= today;
    }

    // ========================================================
    // 2. FUNGSI LOGIKA FILTER PENCARIAN & EKSPOR LAPORAN ARSIP
    // ========================================================
    function isiDropdownFilterArsip(data) {
      const selectTahun = document.getElementById('filterTahunArsip');
      const selectJenis = document.getElementById('filterJenisArsip');
      const currentYear = new Date().getFullYear();
      const yearsSet = new Set([currentYear, currentYear + 1]);
      const jenisSet = new Set();

      (data || []).forEach(item => {
        if (item.tanggal) {
          const d = parseTanggalIndonesia(item.tanggal);
          if (!isNaN(d.getFullYear())) yearsSet.add(d.getFullYear());
        }
        if (item.jenis) jenisSet.add(item.jenis.trim());
      });

      if (selectTahun) {
        const sortedYears = Array.from(yearsSet).sort((a, b) => b - a);
        selectTahun.innerHTML = `<option value="">Semua Tahun</option>` +
          sortedYears.map(y => `<option value="${y}">Tahun ${y}</option>`).join('');
      }

      if (selectJenis) {
        const sortedJenis = Array.from(jenisSet).sort();
        selectJenis.innerHTML = `<option value="">Semua Jenis Surat (${sortedJenis.length})</option>` +
          sortedJenis.map(j => `<option value="${escJS(j)}">${j}</option>`).join('');
      }
    }

    function filterArsip() {
      const searchEl = document.getElementById('searchArsip');
      const tahunEl = document.getElementById('filterTahunArsip');
      const bulanEl = document.getElementById('filterBulanArsip');
      const jenisEl = document.getElementById('filterJenisArsip');
      const statusTteEl = document.getElementById('filterStatusTteArsip');

      const query = searchEl ? searchEl.value.toLowerCase().trim() : '';
      const filterTahun = tahunEl ? tahunEl.value : '';
      const filterBulan = bulanEl ? bulanEl.value : '';
      const filterJenis = jenisEl ? jenisEl.value : '';
      const filterStatusTte = statusTteEl ? statusTteEl.value : '';

      dataArsipFiltered = dataArsipGlobal.filter(item => {
        const matchQuery = !query ||
          (item.nama && item.nama.toLowerCase().includes(query)) ||
          (item.nik && item.nik.toLowerCase().includes(query)) ||
          (item.jenis && item.jenis.toLowerCase().includes(query)) ||
          (item.nomor && item.nomor.toLowerCase().includes(query));

        if (!matchQuery) return false;

        if (filterTahun || filterBulan !== '') {
          const d = parseTanggalIndonesia(item.tanggal);
          if (filterTahun && d.getFullYear().toString() !== filterTahun) return false;
          if (filterBulan !== '' && d.getMonth().toString() !== filterBulan) return false;
        }

        if (filterJenis && (item.jenis || '').trim() !== filterJenis) return false;

        if (filterStatusTte) {
          const st = item.tte_status === 'Sudah TTE' ? 'Sudah TTE' : 'Belum TTE';
          if (st !== filterStatusTte) return false;
        }

        return true;
      });

      const badgeCount = document.getElementById('badgeCountArsipFiltered');
      if (badgeCount) {
        badgeCount.innerText = `${dataArsipFiltered.length} Dokumen`;
      }

      currentArsipPage = 1;
      tampilArsip(dataArsipFiltered);
    }

    function resetFilterArsip() {
      const ids = ['searchArsip', 'filterTahunArsip', 'filterBulanArsip', 'filterJenisArsip', 'filterStatusTteArsip'];
      ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
      });
      filterArsip();
    }

    function getLabelPeriodeFilterArsip() {
      const namaBulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
      const tahunEl = document.getElementById('filterTahunArsip');
      const bulanEl = document.getElementById('filterBulanArsip');
      const jenisEl = document.getElementById('filterJenisArsip');

      const thn = tahunEl && tahunEl.value ? `Tahun ${tahunEl.value}` : 'Semua Tahun';
      const bln = bulanEl && bulanEl.value !== '' ? `Bulan ${namaBulan[parseInt(bulanEl.value, 10)]}` : 'Semua Bulan';
      const jns = jenisEl && jenisEl.value ? `Jenis: ${jenisEl.value}` : 'Semua Jenis Surat';
      return `${bln} • ${thn} (${jns})`;
    }

    function exportArsipKeExcel() {
      const list = (dataArsipFiltered && dataArsipFiltered.length > 0) ? dataArsipFiltered.slice().reverse() : [];
      if (list.length === 0) {
        Swal.fire({ icon: 'warning', title: 'Data Arsip Kosong', text: 'Tidak ada data arsip yang sesuai filter untuk diekspor.' });
        return;
      }

      const periodeLabel = getLabelPeriodeFilterArsip();
      let tableHtml = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="UTF-8"></head>
        <body>
          <table border="1" style="border-collapse: collapse; font-family: Arial, sans-serif; font-size: 11pt;">
            <tr>
              <th colspan="8" style="font-size: 14pt; font-weight: bold; text-align: center; background: #1e3a8a; color: #ffffff; padding: 8px;">
                BUKU AGENDA PENGELUARAN SURAT — PEMERINTAH DESA TEGALSARI
              </th>
            </tr>
            <tr>
              <td colspan="8" style="text-align: center; font-weight: bold; background: #f1f5f9; padding: 6px;">
                Filter Periode: ${periodeLabel} | Total: ${list.length} Dokumen | Dicetak: ${formatTanggalIndonesia(new Date())}
              </td>
            </tr>
            <tr style="background: #e2e8f0; font-weight: bold; text-align: center;">
              <th>No</th>
              <th>Tanggal Terbit</th>
              <th>Nomor Surat</th>
              <th>Jenis Surat</th>
              <th>NIK Pemohon</th>
              <th>Nama Pemohon</th>
              <th>Status Pengesahan TTE</th>
              <th>No. Registrasi</th>
            </tr>
      `;

      list.forEach((d, idx) => {
        tableHtml += `
          <tr>
            <td style="text-align: center;">${idx + 1}</td>
            <td>${d.tanggal || '-'}</td>
            <td style="mso-number-format:'\\@';">${d.nomor || '-'}</td>
            <td>${d.jenis || '-'}</td>
            <td style="mso-number-format:'\\@';">'${d.nik || '-'}</td>
            <td>${d.nama || '-'}</td>
            <td>${d.tte_status || 'Belum TTE'}</td>
            <td>${d.reg_id || '-'}</td>
          </tr>
        `;
      });

      tableHtml += `
          </table>
        </body>
        </html>
      `;

      const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Buku_Agenda_Surat_Desa_Tegalsari_${new Date().toISOString().slice(0, 10)}.xls`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      Swal.fire({
        icon: 'success',
        title: 'Berhasil Diekspor!',
        text: `${list.length} baris data buku agenda surat berhasil diunduh ke berkas Excel (.xls).`,
        timer: 1800,
        showConfirmButton: false
      });
    }

    function cetakLaporanArsip() {
      const list = (dataArsipFiltered && dataArsipFiltered.length > 0) ? dataArsipFiltered.slice().reverse() : [];
      if (list.length === 0) {
        Swal.fire({ icon: 'warning', title: 'Data Arsip Kosong', text: 'Tidak ada data arsip yang sesuai filter untuk dicetak.' });
        return;
      }

      const periodeLabel = getLabelPeriodeFilterArsip();
      const rowsHtml = list.map((d, idx) => `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td>${d.tanggal || '-'}</td>
          <td style="font-family: monospace; font-weight: bold;">${d.nomor || '-'}</td>
          <td>${d.jenis || '-'}</td>
          <td style="font-family: monospace;">${d.nik || '-'}</td>
          <td><strong>${d.nama || '-'}</strong></td>
          <td style="text-align:center;">${d.tte_status === 'Sudah TTE' ? 'Sudah TTE' : 'Draf / Belum TTE'}</td>
        </tr>
      `).join('');

      const printWin = window.open('', '_blank', 'width=960,height=720');
      if (!printWin) {
        Swal.fire({ icon: 'warning', title: 'Pop-up Diblokir', text: 'Izinkan pop-up pada browser Anda untuk mencetak Buku Agenda Surat.' });
        return;
      }

      printWin.document.write(`
        <!DOCTYPE html>
        <html lang="id">
        <head>
          <meta charset="UTF-8">
          <title>Cetak Buku Agenda Pengeluaran Surat — Desa Tegalsari</title>
          <style>
            body { font-family: 'Times New Roman', Times, serif; color: #0f172a; margin: 24px 32px; font-size: 11pt; }
            .kop { text-align: center; border-bottom: 3px double #000; padding-bottom: 10px; margin-bottom: 16px; }
            .kop h2 { margin: 0; font-size: 13pt; text-transform: uppercase; letter-spacing: 0.5px; }
            .kop h1 { margin: 2px 0; font-size: 16pt; text-transform: uppercase; letter-spacing: 1px; }
            .kop p { margin: 2px 0 0; font-size: 9.5pt; font-style: italic; }
            .judul { text-align: center; margin-bottom: 14px; }
            .judul h3 { margin: 0; font-size: 13pt; text-decoration: underline; text-transform: uppercase; }
            .judul p { margin: 4px 0 0; font-size: 10pt; color: #334155; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 10pt; }
            th, td { border: 1px solid #334155; padding: 6px 8px; text-align: left; vertical-align: top; }
            th { background: #f1f5f9; text-transform: uppercase; font-size: 9pt; text-align: center; }
            .ttd-wrap { margin-top: 28px; display: flex; justify-content: flex-end; }
            .ttd-box { width: 240px; text-align: center; font-size: 10.5pt; }
            .ttd-space { height: 60px; }
            @media print {
              .no-print { display: none !important; }
              body { margin: 10mm; }
            }
          </style>
        </head>
        <body>
          <div class="no-print" style="margin-bottom: 16px; text-align: right;">
            <button onclick="window.print()" style="background:#2563eb;color:#fff;border:0;padding:8px 16px;border-radius:6px;font-weight:bold;cursor:pointer;">Cetak Sekarang / Simpan PDF</button>
          </div>
          <div class="kop">
            <h2>Pemerintah Kabupaten Banyuwangi • Kecamatan Tegalsari</h2>
            <h1>Pemerintah Desa Tegalsari</h1>
            <p>Jl. Raya Tegalsari No. 1, Desa Tegalsari, Kecamatan Tegalsari, Kabupaten Banyuwangi - 68485</p>
          </div>
          <div class="judul">
            <h3>Buku Agenda & Rekapitulasi Pengeluaran Surat</h3>
            <p>${periodeLabel} • Total Dokumen: <strong>${list.length} Surat</strong></p>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width:32px;">No</th>
                <th style="width:105px;">Tanggal Terbit</th>
                <th style="width:170px;">Nomor Surat</th>
                <th>Jenis Surat</th>
                <th style="width:125px;">NIK Pemohon</th>
                <th>Nama Pemohon</th>
                <th style="width:95px;">Status TTE</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
          <div class="ttd-wrap">
            <div class="ttd-box">
              <div>Tegalsari, ${formatTanggalIndonesia(new Date())}</div>
              <div><strong>Mengetahui,</strong></div>
              <div>Kepala Desa / Sekretaris Desa Tegalsari</div>
              <div class="ttd-space"></div>
              <div style="font-weight:bold;text-decoration:underline;">( ................................................. )</div>
            </div>
          </div>
        </body>
        </html>
      `);
      printWin.document.close();
    }

    function ubahPerPageArsip(val) {
      perPageArsip = parseInt(val, 10) || 10;
      currentArsipPage = 1;
      const selectEl = document.getElementById('perPageArsipSelect');
      if (selectEl) selectEl.value = perPageArsip.toString();
      tampilArsip(dataArsipFiltered);
    }

    function gantiHalamanArsip(page) {
      currentArsipPage = page;
      tampilArsip(dataArsipFiltered);
    }

    // ========================================================
    // 3. FUNGSI PROSES REKAPITULASI WAKTU (STATISTIK)
    // ========================================================
    function prosesRekapitulasiWaktu(data) {
      const today = new Date();
      let harian = 0;
      let mingguan = 0;
      let bulanan = 0;
      let tahunan = 0;

      data.forEach(item => {
        const dateObj = parseTanggalIndonesia(item.tanggal);

        // Harian (Hari Ini)
        if (isSameDay(dateObj, today)) {
          harian++;
        }
        // Mingguan (7 Hari Terakhir)
        if (isWithinPastDays(dateObj, 7)) {
          mingguan++;
        }
        // Bulanan (Bulan Ini)
        if (dateObj.getMonth() === today.getMonth() && dateObj.getFullYear() === today.getFullYear()) {
          bulanan++;
        }
        // Tahunan (Tahun Ini)
        if (dateObj.getFullYear() === today.getFullYear()) {
          tahunan++;
        }
      });

      // Tampilkan ke masing-masing elemen Dashboard dengan animasi Counting Number
      animateCountUp('rekapHarian', harian);
      animateCountUp('rekapMingguan', mingguan);
      animateCountUp('rekapBulanan', bulanan);
      animateCountUp('rekapTahunan', tahunan);
      animateCountUp('rekapTotal', data.length);
    }

    // ========================================================
    // 4. FUNGSI VISUALISASI REKAPITULASI JENIS SURAT (RINGKAS & INTERAKTIF)
    // ========================================================
    let isRekapJenisExpanded = false;

    function toggleRekapJenisSurat() {
      isRekapJenisExpanded = !isRekapJenisExpanded;
      prosesRekapitulasiJenis(dataArsipGlobal || []);
    }

    function pilihFilterJenisDariRekap(jenis) {
      const sel = document.getElementById('filterJenisArsip');
      if (!sel) return;
      if (sel.value === jenis) {
        sel.value = '';
      } else {
        sel.value = jenis;
      }
      filterArsip();
    }

    function prosesRekapitulasiJenis(data) {
      const container = document.getElementById('rekapJenisSuratContainer');
      if (!container) return; // Safety Guard

      const counts = {};
      (data || []).forEach(item => {
        if (!item.jenis) return;
        counts[item.jenis] = (counts[item.jenis] || 0) + 1;
      });

      const sortedCounts = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      const badgeTotal = document.getElementById('badgeTotalJenisRekap');
      if (badgeTotal) badgeTotal.innerText = `${sortedCounts.length} Jenis`;

      const btnToggle = document.getElementById('btnToggleRekapJenis');
      const lblToggle = document.getElementById('lblToggleRekapJenis');
      const iconToggle = document.getElementById('iconToggleRekapJenis');

      if (sortedCounts.length === 0) {
        container.innerHTML = `<p class="w-full text-center text-slate-400 text-xs py-2 m-0">Belum ada statistik jenis surat.</p>`;
        if (btnToggle) btnToggle.style.display = 'none';
        return;
      }

      const defaultLimit = 5;
      if (sortedCounts.length <= defaultLimit) {
        if (btnToggle) btnToggle.style.display = 'none';
      } else {
        if (btnToggle) btnToggle.style.display = 'inline-flex';
        const hiddenCount = sortedCounts.length - defaultLimit;
        if (lblToggle) {
          lblToggle.innerText = isRekapJenisExpanded ? 'Ringkas (Top 5)' : `Lihat Semua (+${hiddenCount} Lainnya)`;
        }
        if (iconToggle) {
          iconToggle.className = isRekapJenisExpanded ? 'fas fa-chevron-up text-[10px]' : 'fas fa-chevron-down text-[10px]';
        }
      }

      const visibleList = isRekapJenisExpanded ? sortedCounts : sortedCounts.slice(0, defaultLimit);
      const totalDocs = (data || []).length || 1;
      let html = '';

      for (const [jenis, count] of visibleList) {
        const percentage = Math.round((count / totalDocs) * 100);
        html += `
          <button type="button" onclick="pilihFilterJenisDariRekap('${escJS(jenis)}')" title="Klik untuk memfilter tabel: ${jenis} (${percentage}% dari total)"
            class="group bg-slate-50 hover:bg-blue-50/80 border border-slate-200/90 hover:border-blue-300 rounded-xl px-3 py-1.5 inline-flex items-center gap-2 transition-all shadow-sm">
            <i class="fas fa-file-alt text-blue-600 text-[11px] shrink-0"></i>
            <span class="text-xs font-bold text-slate-700 group-hover:text-blue-800 truncate max-w-[190px] sm:max-w-[240px]">${jenis}</span>
            <span class="px-2 py-0.5 rounded-md text-[10.5px] bg-blue-100/80 text-blue-800 font-extrabold font-mono shrink-0">${count}</span>
            <span class="text-[10px] font-mono font-semibold text-slate-400 shrink-0">(${percentage}%)</span>
          </button>
        `;
      }

      if (!isRekapJenisExpanded && sortedCounts.length > defaultLimit) {
        const sisaCount = sortedCounts.length - defaultLimit;
        html += `
          <button type="button" onclick="toggleRekapJenisSurat()" class="bg-white hover:bg-slate-100 border border-dashed border-slate-300 text-slate-600 rounded-xl px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 transition-all">
            <span>+${sisaCount} Jenis Surat Lainnya</span>
            <i class="fas fa-chevron-down text-[10px]"></i>
          </button>
        `;
      }

      container.innerHTML = html;
    }

    // ========================================================
    // 5. FUNGSI MERENDER DATA KE TABEL ARSIP
    // ========================================================
    function tampilArsip(data) {
      const tbody = document.getElementById('tbodySuratSelesai');
      if (!tbody) return; // Safety Guard

      if (!Array.isArray(data)) {
        data = [];
      }

      if (data.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="4" class="text-center py-10 text-slate-400">
              <i class="fas fa-folder-open text-3xl mb-2 block"></i>
              <span>Arsip surat tidak ditemukan.</span>
            </td>
          </tr>
        `;
        const pag = document.getElementById('paginationArsip');
        if (pag) pag.innerHTML = '';
        return;
      }

      const reversedData = data.slice().reverse();
      const totalPage = Math.ceil(reversedData.length / perPageArsip) || 1;
      if (currentArsipPage > totalPage) currentArsipPage = totalPage;
      if (currentArsipPage < 1) currentArsipPage = 1;

      const start = (currentArsipPage - 1) * perPageArsip;
      const end = start + perPageArsip;
      const pageData = reversedData.slice(start, end);

      let html = '';
      pageData.forEach((d, i) => {
        const indexNo = start + i + 1;
        let tteBtnHtml = d.tte_status === "Sudah TTE" ? `
          <button onclick="bukaModalUploadTte('${escJS(d.nomor)}', '${escJS(d.nama)}', '${escJS(d.reg_id)}')" class="bg-emerald-50 hover:bg-emerald-100 text-emerald-600 font-bold px-2.5 py-1.5 rounded-lg border border-emerald-200 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0" title="Sudah Ber-TTE Resmi. Klik untuk ganti berkas baru.">
            <i class="fas fa-check-circle"></i>
            <span>Sudah Upload</span>
          </button>
        ` : `
          <button onclick="bukaModalUploadTte('${escJS(d.nomor)}', '${escJS(d.nama)}', '${escJS(d.reg_id)}')" class="bg-blue-50 hover:bg-blue-100 text-blue-600 font-bold px-2.5 py-1.5 rounded-lg border border-blue-200 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0" title="Unggah Surat TTE">
            <i class="fas fa-upload"></i>
            <span>Upload TTE</span>
          </button>
        `;

        let editBtnHtml = '';
        if (d.tte_status !== "Sudah TTE") {
          editBtnHtml = `
            <button onclick="editArsipSurat('${d.reg_id}', '${d.pejabat_kode}')" class="bg-amber-50 hover:bg-amber-100 text-amber-600 font-bold px-2.5 py-1.5 rounded-lg border border-amber-200 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0" title="Edit Data & Regenerate Surat">
              <i class="fas fa-edit"></i>
              <span>Edit</span>
            </button>
          `;
        }

        let hapusBtnHtml = '';
        if (d.tte_status !== "Sudah TTE" && currentUserRole === 'admin') {
          hapusBtnHtml = `
            <button onclick="konfirmasiHapusArsip('${escJS(d.nomor)}')" class="bg-red-50 hover:bg-red-100 text-red-600 font-bold px-2.5 py-1.5 rounded-lg border border-red-200 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0" title="Hapus Berkas & Data Arsip">
              <i class="fas fa-trash-alt"></i>
              <span>Hapus</span>
            </button>
          `;
        }

        html += `
          <tr class="hover:bg-slate-50/70 transition-colors">
            <td class="text-center font-medium text-slate-400 nowrap-cell">${indexNo}</td>
            <td>
              <div class="font-bold text-slate-900 text-xs">${d.nama}</div>
              <div class="text-[11px] font-mono font-semibold text-slate-500 mt-0.5">NIK: ${d.nik}</div>
              <div class="text-[10.5px] text-slate-500 mt-1 flex items-center gap-1">
                <i class="far fa-calendar-alt text-emerald-600"></i>
                <span>${d.tanggal}</span>
              </div>
            </td>
            <td>
              <div>
                <span class="inline-flex items-center bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border border-blue-200/80">${d.jenis}</span>
              </div>
              <div class="text-[11px] font-mono font-semibold text-slate-500 mt-1">No: ${d.nomor}</div>
            </td>
            <td class="text-center nowrap-cell">
              <div class="inline-flex items-center gap-1.5 justify-center flex-nowrap whitespace-nowrap">
                <a href="${d.file}" target="_blank" class="bg-red-50 hover:bg-red-100 text-red-600 font-bold px-2.5 py-1.5 rounded-lg border border-red-200 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                  <i class="fas fa-file-pdf"></i>
                  <span>PDF</span>
                </a>
                ${editBtnHtml}
                ${tteBtnHtml}
                ${hapusBtnHtml}
              </div>
            </td>
          </tr>
        `;
      });
      tbody.innerHTML = html;
      buatPaginationArsip(reversedData.length);
    }

    function buatPaginationArsip(totalData) {
      const pagElement = document.getElementById('paginationArsip');
      if (!pagElement) return;

      const totalPage = Math.ceil(totalData / perPageArsip) || 1;
      const startItem = totalData === 0 ? 0 : (currentArsipPage - 1) * perPageArsip + 1;
      const endItem = Math.min(currentArsipPage * perPageArsip, totalData);

      pagElement.innerHTML = `
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-xs text-slate-500 font-medium">
            Menampilkan <strong class="text-slate-800">${startItem}–${endItem}</strong> dari <strong class="text-slate-800">${totalData}</strong> Surat (Hal. <strong class="text-slate-800">${currentArsipPage}/${totalPage}</strong>)
          </span>
          <div class="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
            <button onclick="ubahPerPageArsip(10)" class="px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${perPageArsip === 10 ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}">10</button>
            <button onclick="ubahPerPageArsip(50)" class="px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${perPageArsip === 50 ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}">50</button>
            <button onclick="ubahPerPageArsip(100)" class="px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${perPageArsip === 100 ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}">100</button>
          </div>
        </div>
        <div class="flex gap-1.5">
          <button class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1" ${currentArsipPage === 1 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalamanArsip(${currentArsipPage - 1})">
            <i class="fas fa-chevron-left text-[10px]"></i>
            <span>Sebelumnya</span>
          </button>
          <button class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1" ${currentArsipPage === totalPage ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalamanArsip(${currentArsipPage + 1})">
            <span>Selanjutnya</span>
            <i class="fas fa-chevron-right text-[10px]"></i>
          </button>
        </div>
      `;
    }

    function konfirmasiHapusArsip(nomorSurat) {
      Swal.fire({
        title: 'Hapus Arsip Surat?',
        text: 'Tindakan ini akan menghapus data arsip surat ini dan menghapus berkas dokumen PDF/GDoc terkait di Google Drive secara permanen.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Ya, Hapus!',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (result.isConfirmed) {
          Swal.fire({
            title: 'Menghapus Berkas...',
            text: 'Mohon tunggu sementara data dan berkas dihapus.',
            allowOutsideClick: false,
            didOpen: () => {
              Swal.showLoading();
            }
          });

          const token = localStorage.getItem('auth_token') || '';
          amankanPanggilanGAS('hapusSuratSelesai', nomorSurat, token)
            .then(function (res) {
              Swal.close();
              if (res) {
                Swal.fire({
                  icon: 'success',
                  title: 'Berhasil Dihapus',
                  text: 'Data arsip surat beserta berkas terkait berhasil dihapus.',
                  timer: 1500,
                  showConfirmButton: false
                });
                loadArsipSurat(); // Refresh data arsip
              } else {
                Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: 'Data tidak dapat ditemukan.' });
              }
            })
            .catch(function (err) {
              Swal.close();
              Swal.fire({ icon: 'error', title: 'Terjadi Kesalahan', text: err.message });
            });
        }
      });
    }

    function bukaModalUploadTte(nomorSurat, namaWarga, regId) {
      const modalHtml = `
        <div class="modal fade" id="modalUploadTte" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered" role="document">
            <div class="modal-content overflow-hidden rounded-xl border-0 shadow-2xl">
              <div class="modal-header bg-blue-600 text-white p-4">
                <h5 class="modal-title font-bold text-base flex items-center gap-2">
                  <i class="fas fa-cloud-upload-alt"></i>
                  <span>Upload Surat Pengganti (TTE / TTD)</span>
                </h5>
                <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-6 bg-slate-50 text-slate-700">
                <div class="bg-blue-50/75 border border-blue-100 p-3 rounded-lg text-xs mb-4 text-blue-800">
                  <i class="fas fa-info-circle mr-1"></i>
                  <span>Mengunggah file di sini akan <strong>menimpa & menghapus</strong> draf file lama dari database sistem dan Drive Anda. Tautan unduhan warga juga akan terupdate otomatis.</span>
                </div>
                <div class="space-y-4">
                  <div>
                    <label class="text-xs font-semibold text-slate-500 uppercase">Nomor Dokumen</label>
                    <div class="font-mono font-bold text-slate-800 text-sm">${nomorSurat}</div>
                  </div>
                  <div>
                    <label class="text-xs font-semibold text-slate-500 uppercase">Nama Warga Pemohon</label>
                    <div class="font-bold text-slate-800 text-sm">${namaWarga}</div>
                  </div>
                  <div class="form-group pt-2">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2 block">Pilih Berkas PDF Hasil Scan/TTE</label>
                    <div class="custom-file">
                      <input type="file" class="custom-file-input" id="inputBerkasTte" accept="application/pdf" onchange="updateLabelNamaFile(this)">
                      <label class="custom-file-label text-xs text-slate-500" for="inputBerkasTte" id="labelFileSelected">Pilih file PDF resmi...</label>
                    </div>
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-white p-4 flex justify-end gap-2 border-t border-slate-100">
                <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" data-dismiss="modal">Batal</button>
                <button type="button" onclick="prosesUploadTteSurat('${nomorSurat}', '${regId}')" class="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                  <i class="fas fa-file-upload"></i> Unggah & Timpa File
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      const container = document.getElementById('modalContainer');
      if (container) {
        container.innerHTML = modalHtml;
        $('#modalUploadTte').modal('show');
      }
    }

    function updateLabelNamaFile(input) {
      const fileName = input.files[0] ? input.files[0].name : "Pilih file PDF resmi...";
      const label = document.getElementById('labelFileSelected');
      if (label) label.innerText = fileName;
    }

    function prosesUploadTteSurat(nomorSurat, regId) {
      const fileInput = document.getElementById('inputBerkasTte');
      if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        Swal.fire({ icon: 'warning', title: 'Belum Ada File', text: 'Silakan pilih file PDF yang valid terlebih dahulu.' });
        return;
      }

      const file = fileInput.files[0];
      if (file.type !== "application/pdf") {
        Swal.fire({ icon: 'error', title: 'Format Salah', text: 'Hanya file PDF bertanda-tangan yang diizinkan untuk diunggah.' });
        return;
      }

      Swal.fire({
        title: 'Mengunggah Berkas Baru...',
        text: 'Mengirim file PDF, memperbarui indeks database, serta membersihkan file lama. Harap tunggu.',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });

      const reader = new FileReader();
      reader.onload = function (e) {
        const base64Data = e.target.result;

        amankanPanggilanGAS('updateFileSuratSelesai', nomorSurat, base64Data, file.name, regId)
          .then(function (newUrl) {
            Swal.close();
            $('#modalUploadTte').modal('hide');
            Swal.fire({
              icon: 'success',
              title: 'Berhasil Diperbarui!',
              text: 'File PDF lama telah ditimpa dengan dokumen resmi yang baru di Drive dan sistem database.',
              timer: 1500,
              showConfirmButton: false
            });
            loadArsipSurat();
          })
          .catch(function (err) {
            Swal.close();
            Swal.fire({ icon: 'error', title: 'Gagal Memperbarui', text: err.message });
          });
      };
      reader.readAsDataURL(file);
    }

    function editArsipSurat(regId, pejabatKode) {
      Swal.fire({
        title: 'Konfirmasi Edit Surat',
        text: 'Bagaimana dengan nomor surat untuk hasil revisi ini?',
        icon: 'question',
        showDenyButton: true,
        showCancelButton: true,
        confirmButtonColor: '#3b82f6',
        denyButtonColor: '#10b981',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Gunakan Nomor Baru (Urutan Terkini)',
        denyButtonText: 'Tetap Nomor Lama',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (result.isConfirmed || result.isDenied) {
          const keepExistingNumber = result.isDenied; // Denied means "Tetap Nomor Lama"

          Swal.fire({ title: 'Memuat data draf...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          amankanPanggilanGAS('getPermintaanSurat')
            .then(function (list) {
              Swal.close();
              const req = list.find(r => r.id === regId);
              if (req) {
                sessionStorage.setItem('active_processing_request_id', regId);
                sessionStorage.setItem('prefill_pejabat_kode', pejabatKode);
                sessionStorage.setItem('keep_existing_number', keepExistingNumber ? 'true' : 'false');
                buatSurat(req);
              } else {
                Swal.fire({ icon: 'error', title: 'Gagal', text: 'Detail draf tidak ditemukan di database.' });
              }
            })
            .catch(function (err) {
              Swal.close();
              Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
            });
        }
      });
    }

    function loadPengaturan(initialTab) {
      if (currentUserRole !== 'admin' && currentUserRole !== 'petugas') {
        Swal.fire({
          icon: 'error',
          title: 'Akses Ditolak',
          text: 'Anda tidak memiliki hak akses untuk membuka menu ini.',
          confirmButtonColor: '#ef4444'
        });
        loadDashboard();
        return;
      }

      setActiveNav('nav-pengaturan');

      const isPetugas = (currentUserRole === 'petugas');
      let tabsHtml = '';
      if (!isPetugas) {
        tabsHtml = `
          <li class="nav-item">
            <a class="nav-link active font-bold text-[11px] uppercase tracking-wider px-3.5 py-2.5 rounded-t-xl border-b-2 border-blue-600 bg-blue-50/60 cursor-pointer text-blue-700 transition-all flex items-center gap-1.5 focus:outline-none" id="tab-users-link" onclick="switchPengaturanTab('users')">
              <i class="fas fa-users-cog text-xs"></i> <span>Manajemen Pengguna</span>
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link font-bold text-[11px] uppercase tracking-wider px-3.5 py-2.5 rounded-t-xl border-b-2 border-transparent cursor-pointer text-slate-600 hover:text-blue-600 hover:bg-slate-50/80 transition-all flex items-center gap-1.5 focus:outline-none" id="tab-log-link" onclick="switchPengaturanTab('log')">
              <i class="fas fa-history text-xs"></i> <span>Log & History</span>
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link font-bold text-[11px] uppercase tracking-wider px-3.5 py-2.5 rounded-t-xl border-b-2 border-transparent cursor-pointer text-slate-600 hover:text-blue-600 hover:bg-slate-50/80 transition-all flex items-center gap-1.5 focus:outline-none" id="tab-templates-link" onclick="switchPengaturanTab('templates')">
              <i class="fas fa-file-word text-xs"></i> <span>Template Surat</span>
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link font-bold text-[11px] uppercase tracking-wider px-3.5 py-2.5 rounded-t-xl border-b-2 border-transparent cursor-pointer text-slate-600 hover:text-blue-600 hover:bg-slate-50/80 transition-all flex items-center gap-1.5 focus:outline-none" id="tab-nomor-link" onclick="switchPengaturanTab('nomor')">
              <i class="fas fa-list-ol text-xs"></i> <span>Format & Nomor Surat</span>
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link font-bold text-[11px] uppercase tracking-wider px-3.5 py-2.5 rounded-t-xl border-b-2 border-transparent cursor-pointer text-slate-600 hover:text-blue-600 hover:bg-slate-50/80 transition-all flex items-center gap-1.5 focus:outline-none" id="tab-pejabat-link" onclick="switchPengaturanTab('pejabat')">
              <i class="fas fa-user-tie text-xs"></i> <span>Pejabat</span>
            </a>
          </li>
          <li class="nav-item">
            <a class="nav-link font-bold text-[11px] uppercase tracking-wider px-3.5 py-2.5 rounded-t-xl border-b-2 border-transparent cursor-pointer text-slate-600 hover:text-blue-600 hover:bg-slate-50/80 transition-all flex items-center gap-1.5 focus:outline-none" id="tab-fonnte-link" onclick="switchPengaturanTab('fonnte')">
              <i class="fas fa-server text-xs"></i> <span>Server Send WhatsApp</span>
            </a>
          </li>
        `;
      } else {
        tabsHtml = `
          <li class="nav-item">
            <a class="nav-link active font-bold text-[11px] uppercase tracking-wider px-3.5 py-2.5 rounded-t-xl border-b-2 border-blue-600 bg-blue-50/60 cursor-pointer text-blue-700 transition-all flex items-center gap-1.5 focus:outline-none" id="tab-nomor-link" onclick="switchPengaturanTab('nomor')">
              <i class="fas fa-list-ol text-xs"></i> <span>Format & Nomor Surat</span>
            </a>
          </li>
        `;
      }

      document.getElementById('content').innerHTML = `
        <div class="card border border-slate-200 fade-in overflow-hidden">
          <div class="card-header p-0 border-b border-slate-200 bg-white/80">
            <ul class="nav nav-tabs px-4 pt-2.5 flex flex-wrap gap-1.5" id="pengaturanTabs" role="tablist">
              ${tabsHtml}
            </ul>
          </div>

          ${isPetugas ? '' : `
          <!-- PANEL 1: MANAJEMEN PENGGUNA -->
          <div id="panel-pengaturan-users" class="fade-in">
            <div class="card-body p-0">
              <div class="p-5 border-b border-slate-100 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <div>
                  <h4 class="text-sm font-bold text-slate-800 flex items-center gap-2">
                    <span>Daftar Administrator Sistem & Keamanan Google Authenticator</span>
                  </h4>
                  <p class="text-[11px] text-slate-500 mt-0.5">Kelola akun kredensial masuk, kode QR Google Authenticator (2FA), serta saklar Bypass Login.</p>
                </div>
                <div class="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
                  <!-- SAKLAR BYPASS GOOGLE AUTHENTICATOR LANGSUNG DI TAB PENGGUNA -->
                  <div class="flex items-center gap-2.5 bg-amber-50/80 border border-amber-200 px-3.5 py-2 rounded-xl">
                    <div>
                      <span class="text-[10.5px] font-extrabold text-amber-900 uppercase tracking-wider block leading-tight">Bypass Google Auth (2FA)</span>
                      <span class="text-[9.5px] text-amber-700 block">Jika ON: Login tanpa kode 6 digit</span>
                    </div>
                    <label class="relative inline-flex items-center cursor-pointer m-0">
                      <input type="checkbox" id="bypass_otp_toggle_users" onchange="ubahBypassOtp(this)" class="sr-only peer">
                      <div class="w-10 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
                    </label>
                  </div>
                  <button onclick="modalTambahUser()" class="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2">
                    <i class="fas fa-plus"></i>
                    <span>Daftarkan Akun Baru</span>
                  </button>
                </div>
              </div>

              <!-- PANEL MONITOR SESI PERANGKAT AKTIF (HP & PC/KOMPUTER) + FORCE LOGOUT (RINGKAS) -->
              <div class="px-4 py-3 sm:px-5 bg-slate-50/70 border-b border-slate-200/80">
                <div class="flex flex-wrap justify-between items-center gap-2 mb-2.5">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 border border-emerald-200 inline-flex items-center justify-center shrink-0">
                      <i class="fas fa-satellite-dish text-[11px] animate-pulse"></i>
                    </span>
                    <h5 class="text-xs font-extrabold text-slate-800 m-0">Perangkat Aktif (HP & PC)</h5>
                    <span id="badgeCountSesiAktif" class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold">Memuat...</span>
                  </div>
                  <button onclick="muatMonitorSesiAktif(true)" class="bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-600 border border-slate-200/90 font-bold text-[10.5px] py-1 px-2.5 rounded-lg shadow-sm transition-all inline-flex items-center gap-1.5 shrink-0">
                    <i id="iconRefreshSesiAktif" class="fas fa-sync-alt text-[9.5px] text-blue-600"></i>
                    <span>Segarkan</span>
                  </button>
                </div>

                <div id="containerSesiPerangkatAktif" class="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                  <div class="col-span-full bg-white border border-slate-200/80 rounded-xl p-3 text-center text-xs text-slate-400">
                    <i class="fas fa-circle-notch fa-spin text-blue-500 mr-1.5"></i> Memindai perangkat yang sedang login...
                  </div>
                </div>
              </div>

              <div class="w-full overflow-x-hidden">
                <table class="table w-full text-left border-collapse table-fit">
                  <thead class="bg-slate-50/90 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                    <tr>
                      <th class="py-3.5 px-3 text-center w-10">No</th>
                      <th class="py-3.5 px-3 w-[25%]">Nama Lengkap & Peran</th>
                      <th class="py-3.5 px-3 w-[26%]">Username, WA & Status 2FA</th>
                      <th class="py-3.5 px-3 w-[19%]">Kata Sandi</th>
                      <th class="py-3.5 px-3 text-center w-40">Aksi & QR Auth</th>
                    </tr>
                  </thead>
                  <tbody id="tbodyUsers" class="divide-y divide-slate-100 text-xs text-slate-700">
                    <tr>
                      <td colspan="5" class="text-center py-10 text-slate-400">
                        <div class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mb-2"></div>
                        <p>Menggali data pengguna...</p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div id="paginationUsers" class="px-5 py-3.5 bg-slate-50/60 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3"></div>
            </div>
          </div>
          `}

          ${isPetugas ? '' : `
          <!-- PANEL 2: LOG HISTORY -->
          <div id="panel-pengaturan-log" class="fade-in" style="display: none;">
            <div class="card-body p-0">
              <div class="p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h4 class="text-sm font-bold text-slate-800">Riwayat Aktivitas Sistem (Log History)</h4>
                  <p class="text-[11px] text-slate-500 mt-0.5">Pantau seluruh aktivitas pembuatan surat, upload TTE, pengajuan warga, dan notifikasi WA beserta nama pelakunya.</p>
                </div>
                <div class="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
                  <div class="relative w-full md:w-64">
                    <span class="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                      <i class="fas fa-search text-xs"></i>
                    </span>
                    <input type="text" id="searchLog" onkeyup="filterLog()" class="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all" placeholder="Cari Nama Surat, Aktor, atau NIK...">
                  </div>
                  <button onclick="renderPengaturanLog()" class="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-600 font-semibold text-xs py-2 px-3.5 rounded-xl transition-colors flex items-center justify-center gap-1.5">
                    <i class="fas fa-sync-alt"></i> Segarkan
                  </button>
                </div>
              </div>
              <div class="w-full overflow-x-hidden">
                <table class="table w-full text-left border-collapse table-fit">
                  <thead class="bg-slate-50/90 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                    <tr>
                      <th class="py-3.5 px-3 text-center w-10">No</th>
                      <th class="py-3.5 px-3 w-[25%]">Aktor & Waktu</th>
                      <th class="py-3.5 px-3 text-center w-[18%]">Jenis Aksi</th>
                      <th class="py-3.5 px-3 w-[50%]">Detail Aktivitas</th>
                    </tr>
                  </thead>
                  <tbody id="tbodyLogHistory" class="divide-y divide-slate-100 text-xs text-slate-700">
                    <tr>
                      <td colspan="4" class="text-center py-10 text-slate-400">
                        <div class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mb-2"></div>
                        <p>Menarik data riwayat log sistem...</p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div id="paginationLogHistory" class="px-5 py-3.5 bg-slate-50/60 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3"></div>
            </div>
          </div>
          `}

          ${isPetugas ? '' : `
          <!-- PANEL 3: TEMPLATE SURAT -->
          <div id="panel-pengaturan-templates" class="fade-in" style="display: none;">
            <div class="card-body p-0">
              <div class="p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h4 class="text-sm font-bold text-slate-800">Daftar Tipe Surat & Google Docs Template ID</h4>
                  <p class="text-[11px] text-slate-500 mt-0.5">Daftarkan Kode Surat, Nama Jenis Surat, ID berkas Google Docs Template, serta Relasi Klasifikasi Penomorannya.</p>
                </div>
                <button onclick="modalTambahTemplate()" class="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 px-4 rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2">
                  <i class="fas fa-plus"></i>
                  <span>Daftarkan Template Baru</span>
                </button>
              </div>

              <div class="p-3.5 bg-blue-50/50 border border-blue-100 rounded-xl mx-5 mt-4 flex gap-3 text-xs text-blue-800">
                <i class="fas fa-info-circle text-base mt-0.5"></i>
                <div>
                  <strong class="block mb-0.5">Panduan Konfigurasi Google Docs Template ID & Klasifikasi Nomor:</strong>
                  1. Rancang isi surat dengan kurung siku seperti <code class="bg-blue-100 px-1 font-bold rounded text-red-600">[PEKERJAAN]</code>, <code class="bg-blue-100 px-1 font-bold rounded text-red-600">[nik]</code>, atau variabel kustom.<br>
                  2. Hubungkan jenis surat ke <strong>Klasifikasi Penomoran</strong> yang diatur pada Tab <strong>Format & Nomor Surat</strong>.
                </div>
              </div>

              <div class="w-full overflow-x-hidden mt-3">
                <table class="table w-full text-left border-collapse table-fit">
                  <thead class="bg-slate-50/90 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                    <tr>
                      <th class="py-3.5 px-3 text-center w-10">No</th>
                      <th class="py-3.5 px-3 w-[28%]">Jenis, Kode & Klasifikasi</th>
                      <th class="py-3.5 px-3 w-[22%]">Google Docs Template</th>
                      <th class="py-3.5 px-3 w-[34%]">Atribut Dinamis (Kustom)</th>
                      <th class="py-3.5 px-3 text-center w-24">Aksi</th>
                    </tr>
                  </thead>
                  <tbody id="tbodyTemplates" class="divide-y divide-slate-100 text-xs text-slate-700">
                    <tr>
                      <td colspan="5" class="text-center py-10 text-slate-400">
                        <div class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mb-2"></div>
                        <p>Mengambil data konfigurasi surat...</p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div id="paginationTemplates" class="px-5 py-3.5 bg-slate-50/60 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3"></div>
            </div>
          </div>
          `}



          <!-- PANEL 4: FORMAT & NOMOR SURAT -->
          <div id="panel-pengaturan-nomor" class="fade-in" style="${isPetugas ? '' : 'display: none;'}">
            <div class="card-body p-0">
              <div class="p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h4 class="text-sm font-bold text-slate-800">Manajemen Format & Grup Penomoran Surat</h4>
                  <p class="text-[11px] text-slate-500 mt-0.5">Kelola Kode Klasifikasi, Counter Urutan Nomor Terakhir, serta Format Penulisan Surat Dinas Desa.</p>
                </div>
                <button onclick="modalTambahNomorSurat()" class="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 px-4 rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2">
                  <i class="fas fa-plus"></i>
                  <span>Tambah Klasifikasi Baru</span>
                </button>
              </div>

              <div class="p-3.5 bg-amber-50 border border-amber-200 rounded-xl mx-5 mt-4 flex gap-3 text-xs text-amber-900">
                <i class="fas fa-lightbulb text-base mt-0.5"></i>
                <div>
                  <strong class="block mb-0.5">Panduan Pengaturan Format Penulisan Nomor:</strong>
                  Gunakan penanda <code class="bg-amber-100 px-1 font-bold rounded text-red-600">[NO]</code> untuk urutan counter otomatis dan <code class="bg-amber-100 px-1 font-bold rounded text-red-600">[TAHUN]</code> untuk tahun berjalan.
                </div>
              </div>

              <div class="w-full overflow-x-hidden mt-3">
                <table class="table w-full text-left border-collapse table-fit">
                  <thead class="bg-slate-50/90 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                    <tr>
                      <th class="py-3.5 px-3 text-center w-10">No</th>
                      <th class="py-3.5 px-3 w-[28%]">Klasifikasi & Nama Grup</th>
                      <th class="py-3.5 px-3 text-center w-[14%]">No. Terakhir</th>
                      <th class="py-3.5 px-3 w-[42%]">Format & Contoh Nomor Surat</th>
                      <th class="py-3.5 px-3 text-center w-24">Aksi</th>
                    </tr>
                  </thead>
                  <tbody id="tbodyNomorSurat" class="divide-y divide-slate-100 text-xs text-slate-700">
                    <tr>
                      <td colspan="5" class="text-center py-10 text-slate-400">
                        <div class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mb-2"></div>
                        <p>Mengambil data penomoran...</p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div id="paginationNomorSurat" class="px-5 py-3.5 bg-slate-50/60 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3"></div>
            </div>
          </div>

          ${isPetugas ? '' : `
          <!-- PANEL 5: SERVER FONNTE -->
          <div id="panel-pengaturan-fonnte" class="fade-in" style="display: none;">
            <div class="card-body p-6">
              <div class="row">
                <!-- KOLOM KIRI: TOKEN & PEMBARUAN -->
                <div class="col-md-5 space-y-5">
                  <!-- CARD KREDENSIAL FONNTE -->
                  <div class="bg-white p-6 rounded-2xl border border-slate-100 shadow-md shadow-slate-100/50 space-y-5 relative overflow-hidden">
                    <div class="absolute top-0 left-0 w-2 h-full bg-gradient-to-b from-blue-500 to-indigo-600"></div>
                    <div class="pl-2">
                      <h4 class="font-bold text-slate-800 text-sm flex items-center gap-2">
                        <span class="p-1.5 bg-blue-50 rounded-lg text-blue-600 flex items-center justify-center">
                          <i class="fas fa-key text-xs"></i>
                        </span>
                        <span>Kredensial Fonnte Token</span>
                      </h4>
                      <p class="text-[11px] text-slate-500 mt-2 leading-relaxed">
                        Token API digunakan untuk mengautentikasi pengiriman notifikasi surat otomatis melalui WhatsApp Gateway Fonnte.
                      </p>
                      
                      <div class="form-group mt-4">
                        <label class="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">Fonnte API Token</label>
                        <div class="relative">
                          <input type="password" id="fonnte_token_input" class="form-control rounded-xl text-xs py-2 pr-10 font-mono border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 bg-slate-50/50" placeholder="Masukkan token API Fonnte Anda">
                          <button type="button" onclick="toggleVisibilityFonnteToken()" class="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-blue-600 focus:outline-none">
                            <i class="far fa-eye text-xs" id="icon-eye-fonnte"></i>
                          </button>
                        </div>
                      </div>

                      <div class="flex gap-2.5 mt-5">
                        <button onclick="simpanFonnteToken()" class="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 active:scale-[0.98]">
                          <i class="fas fa-save"></i> Simpan Token
                        </button>
                        <button onclick="hapusFonnteToken()" class="bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 font-bold text-xs py-2.5 px-3.5 rounded-xl transition-colors flex items-center justify-center active:scale-[0.98]" title="Hapus Token">
                          <i class="fas fa-trash-alt"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                  
                  <!-- CARD UPLOADER UPDATE.ZIP -->
                  <div class="bg-white p-6 rounded-2xl border border-slate-100 shadow-md shadow-slate-100/50 space-y-5 relative overflow-hidden">
                    <div class="absolute top-0 left-0 w-2 h-full bg-gradient-to-b from-emerald-500 to-teal-600"></div>
                    <div class="pl-2">
                      <h4 class="font-bold text-slate-800 text-sm flex items-center gap-2">
                        <span class="p-1.5 bg-emerald-50 rounded-lg text-emerald-600 flex items-center justify-center">
                          <i class="fas fa-file-archive text-xs"></i>
                        </span>
                        <span>Pembaruan Aplikasi (Upload ZIP)</span>
                      </h4>
                      <p class="text-[11px] text-slate-500 mt-2 leading-relaxed">
                        Unggah berkas pembaruan aplikasi format <code class="bg-emerald-50 text-emerald-700 font-semibold px-1.5 py-0.5 rounded text-[10px]">.zip</code> untuk memperbarui sistem Frontend secara otomatis di server hosting.
                      </p>

                      <div class="form-group mt-4">
                        <label class="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1.5 block">Pilih Berkas Pembaruan</label>
                        <div class="flex items-center justify-center w-full">
                          <label class="flex flex-col items-center justify-center w-full h-24 border-2 border-slate-200 border-dashed rounded-xl cursor-pointer bg-slate-50/50 hover:bg-slate-50/80 transition-colors">
                            <div class="flex flex-col items-center justify-center pt-3 pb-3">
                              <i class="fas fa-cloud-upload-alt text-slate-400 text-lg mb-1"></i>
                              <p class="text-[10px] text-slate-500 font-semibold">Klik untuk memilih berkas ZIP</p>
                              <p class="text-[9px] text-slate-400 mt-0.5" id="update_zip_filename_display">update.zip (Maks. 20MB)</p>
                            </div>
                            <input type="file" id="update_zip_file" accept=".zip" class="hidden" onchange="document.getElementById('update_zip_filename_display').innerText = this.files[0] ? this.files[0].name : 'update.zip (Maks. 20MB)'">
                          </label>
                        </div>
                      </div>

                      <button onclick="unggahFileUpdateZip()" class="w-full mt-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-[0.98]">
                        <i class="fas fa-cloud-upload-alt"></i> Unggah & Terapkan Update
                      </button>
                    </div>
                  </div>
                </div>

                <!-- KOLOM KANAN: STATUS WHATSAPP & MODE DEV -->
                <div class="col-md-7 mt-4 md:mt-0 space-y-5">
                  <!-- CARD STATUS PERANGKAT WHATSAPP -->
                  <div class="bg-white p-6 rounded-2xl border border-slate-100 shadow-md shadow-slate-100/50 space-y-5 relative overflow-hidden">
                    <div class="absolute top-0 left-0 w-2 h-full bg-gradient-to-b from-blue-500 to-sky-500"></div>
                    <div class="pl-2">
                      <h4 class="font-bold text-slate-800 text-sm flex items-center gap-2 border-b border-slate-100 pb-3">
                        <span class="p-1.5 bg-blue-50 rounded-lg text-blue-600 flex items-center justify-center">
                          <i class="fas fa-signal text-xs"></i>
                        </span>
                        <span>Status Perangkat WhatsApp</span>
                      </h4>

                      <div id="fonnte_status_card" class="flex flex-col items-center justify-center py-8 text-center bg-slate-50/50 rounded-2xl border border-slate-100 mt-4">
                        <div class="inline-block animate-spin rounded-full h-7 w-7 border-2 border-blue-600 border-t-transparent mb-3"></div>
                        <p class="text-xs text-slate-500 font-semibold">Memeriksa status perangkat WhatsApp di Fonnte...</p>
                      </div>

                      <div id="fonnte_qr_container" class="border border-slate-150 bg-slate-50/70 rounded-2xl p-5 text-center space-y-4 fade-in mt-4" style="display: none;">
                        <h5 class="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center justify-center gap-1.5">
                          <i class="fas fa-qrcode text-slate-500"></i> Pindai QR Code WhatsApp
                        </h5>
                        <p class="text-[10px] text-slate-500 max-w-xs mx-auto leading-relaxed">
                          Buka aplikasi WhatsApp di ponsel Anda -> ketuk **Perangkat Tertaut** -> pilih **Tautkan Perangkat** -> lalu arahkan kamera ke QR Code di bawah.
                        </p>
                        <div class="bg-white p-4 rounded-xl inline-block shadow-inner mx-auto border border-slate-200">
                          <img id="fonnte_qr_image" src="" class="w-44 h-44 object-contain" alt="QR Code Fonnte">
                        </div>
                        <div>
                          <button onclick="loadFonnteStatus()" class="bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 font-bold text-xs py-2 px-4 rounded-xl shadow-sm transition-all inline-flex items-center gap-1.5 active:scale-[0.98]">
                            <i class="fas fa-sync-alt"></i> Segarkan Koneksi & Status
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <!-- CARD KEAMANAN GOOGLE AUTHENTICATOR (2FA) -->
                  <div class="bg-white p-6 rounded-2xl border border-slate-100 shadow-md shadow-slate-100/50 space-y-5 relative overflow-hidden">
                    <div class="absolute top-0 left-0 w-2 h-full bg-gradient-to-b from-amber-500 to-orange-600"></div>
                    <div class="pl-2">
                      <h4 class="font-bold text-slate-800 text-sm flex items-center gap-2">
                        <span class="p-1.5 bg-amber-50 rounded-lg text-amber-600 flex items-center justify-center">
                          <i class="fas fa-shield-alt text-xs"></i>
                        </span>
                        <span>Keamanan Login Google Authenticator (Bypass 2FA)</span>
                      </h4>
                      <p class="text-[11px] text-slate-500 mt-2 leading-relaxed">
                        Login Admin kini menggunakan <strong>Google Authenticator (TOTP)</strong> dan tidak lagi mengirim OTP melalui WhatsApp Fonnte. Gunakan saklar di bawah jika ingin melewati verifikasi kode 6 digit Google Authenticator saat login.
                        <span class="text-red-500 font-bold block mt-1.5 flex items-center gap-1"><i class="fas fa-exclamation-triangle"></i> Pastikan Bypass dimatikan (OFF) pada server produksi agar keamanan 2FA Google Authenticator aktif!</span>
                      </p>
                      
                      <div class="flex items-center justify-between p-3.5 bg-amber-50/40 rounded-xl border border-amber-100 mt-4">
                        <span class="text-[10px] font-bold text-amber-800 uppercase tracking-wider">Bypass Google Authenticator (2FA):</span>
                        <label class="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" id="bypass_otp_toggle" onchange="ubahBypassOtp(this)" class="sr-only peer">
                          <div class="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          `}

          ${isPetugas ? '' : `
          <!-- PANEL 6: MANAJEMEN PEJABAT -->
          <div id="panel-pengaturan-pejabat" class="fade-in" style="display: none;">
            <div class="card-body p-0">
              <div class="p-5 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h4 class="text-sm font-bold text-slate-800">Daftar Pejabat Penandatangan Surat</h4>
                  <p class="text-[11px] text-slate-500 mt-0.5">Kelola data pejabat yang berwenang menandatangani surat dinas desa (TTE).</p>
                </div>
                <button onclick="modalTambahPejabat()" class="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 px-4 rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2">
                  <i class="fas fa-user-plus"></i>
                  <span>Tambah Pejabat Baru</span>
                </button>
              </div>

              <div class="w-full overflow-x-hidden">
                <table class="table w-full text-left border-collapse table-fit">
                  <thead class="bg-slate-50/90 border-b border-slate-200 text-slate-600 text-[11px] font-bold uppercase tracking-wider">
                    <tr>
                      <th class="py-3.5 px-3 text-center w-10">No</th>
                      <th class="py-3.5 px-3 w-[28%]">Nama Pejabat & Kode</th>
                      <th class="py-3.5 px-3 w-[26%]">Jabatan & NIAP</th>
                      <th class="py-3.5 px-3 w-[28%]">Status TTD & Kontak WA</th>
                      <th class="py-3.5 px-3 text-center w-24">Aksi</th>
                    </tr>
                  </thead>
                  <tbody id="tbodyPejabat" class="divide-y divide-slate-100 text-xs text-slate-700">
                    <tr>
                      <td colspan="5" class="text-center py-10 text-slate-400">
                        <div class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mb-2"></div>
                        <p>Mengambil data pejabat...</p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div id="paginationPejabat" class="px-5 py-3.5 bg-slate-50/60 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3"></div>
            </div>
          </div>
          `}
        </div>
      `;

      if (isPetugas) {
        renderPengaturanNomor();
      } else if (initialTab && ['users', 'log', 'templates', 'nomor', 'pejabat', 'fonnte'].includes(initialTab)) {
        switchPengaturanTab(initialTab);
      } else {
        renderPengaturanUsers();
      }
    }

    function switchPengaturanTab(tab) {
      const tabUsersLink = document.getElementById('tab-users-link');
      const tabLogLink = document.getElementById('tab-log-link');
      const tabTemplatesLink = document.getElementById('tab-templates-link');
      const tabNomorLink = document.getElementById('tab-nomor-link');
      const tabPejabatLink = document.getElementById('tab-pejabat-link');
      const tabFonnteLink = document.getElementById('tab-fonnte-link');

      const panelUsers = document.getElementById('panel-pengaturan-users');
      const panelLog = document.getElementById('panel-pengaturan-log');
      const panelTemplates = document.getElementById('panel-pengaturan-templates');
      const panelNomor = document.getElementById('panel-pengaturan-nomor');
      const panelPejabat = document.getElementById('panel-pengaturan-pejabat');
      const panelFonnte = document.getElementById('panel-pengaturan-fonnte');

      const inactiveClass = "nav-link font-bold text-[11px] uppercase tracking-wider px-3.5 py-2.5 rounded-t-xl border-b-2 border-transparent cursor-pointer text-slate-600 hover:text-blue-600 hover:bg-slate-50/80 transition-all flex items-center gap-1.5 focus:outline-none";
      if (tabUsersLink) tabUsersLink.className = inactiveClass;
      if (tabLogLink) tabLogLink.className = inactiveClass;
      if (tabTemplatesLink) tabTemplatesLink.className = inactiveClass;
      if (tabNomorLink) tabNomorLink.className = inactiveClass;
      if (tabPejabatLink) tabPejabatLink.className = inactiveClass;
      if (tabFonnteLink) tabFonnteLink.className = inactiveClass;

      if (panelUsers) panelUsers.style.display = 'none';
      if (panelLog) panelLog.style.display = 'none';
      if (panelTemplates) panelTemplates.style.display = 'none';
      if (panelNomor) panelNomor.style.display = 'none';
      if (panelPejabat) panelPejabat.style.display = 'none';
      if (panelFonnte) panelFonnte.style.display = 'none';

      const activeClass = "nav-link active font-bold text-[11px] uppercase tracking-wider px-3.5 py-2.5 rounded-t-xl border-b-2 border-blue-600 bg-blue-50/60 cursor-pointer text-blue-700 transition-all flex items-center gap-1.5 focus:outline-none";

      const tabOrder = { 'users': 0, 'log': 1, 'templates': 2, 'nomor': 3, 'pejabat': 4, 'fonnte': 5 };
      const newTabIdx = tabOrder[tab] !== undefined ? tabOrder[tab] : 0;
      const tabFlipDir = newTabIdx < lastPengaturanTabIndex ? 'prev' : 'next';
      lastPengaturanTabIndex = newTabIdx;

      if (tab === 'users') {
        if (tabUsersLink) tabUsersLink.className = activeClass;
        if (panelUsers) { panelUsers.style.display = 'block'; trigger3DPageFlip(panelUsers, tabFlipDir); }
        renderPengaturanUsers();
      } else if (tab === 'log') {
        if (tabLogLink) tabLogLink.className = activeClass;
        if (panelLog) { panelLog.style.display = 'block'; trigger3DPageFlip(panelLog, tabFlipDir); }
        renderPengaturanLog();
      } else if (tab === 'templates') {
        if (tabTemplatesLink) tabTemplatesLink.className = activeClass;
        if (panelTemplates) { panelTemplates.style.display = 'block'; trigger3DPageFlip(panelTemplates, tabFlipDir); }
        renderPengaturanTemplates();
      } else if (tab === 'nomor') {
        if (tabNomorLink) tabNomorLink.className = activeClass;
        if (panelNomor) { panelNomor.style.display = 'block'; trigger3DPageFlip(panelNomor, tabFlipDir); }
        renderPengaturanNomor();
      } else if (tab === 'pejabat') {
        if (tabPejabatLink) tabPejabatLink.className = activeClass;
        if (panelPejabat) { panelPejabat.style.display = 'block'; trigger3DPageFlip(panelPejabat, tabFlipDir); }
        renderPengaturanPejabat();
      } else if (tab === 'fonnte') {
        if (tabFonnteLink) tabFonnteLink.className = activeClass;
        if (panelFonnte) { panelFonnte.style.display = 'block'; trigger3DPageFlip(panelFonnte, tabFlipDir); }
        loadFonntePanel();
      }
    }

    var dataUsersSettingGlobal = [];
    var dataSesiAktifGlobal = [];
    var currentPageUsersSetting = 1;
    var pageSizeUsersSetting = 10;

    function renderPengaturanUsers() {
      amankanPanggilanGAS('getBypassOtpStatus')
        .then(function (isEnabled) {
          const toggleUsers = document.getElementById('bypass_otp_toggle_users');
          if (toggleUsers) toggleUsers.checked = !!isEnabled;
          const toggleFonnte = document.getElementById('bypass_otp_toggle');
          if (toggleFonnte) toggleFonnte.checked = !!isEnabled;
        })
        .catch(() => {});

      muatMonitorSesiAktif(false);

      amankanPanggilanGAS('getUsers')
        .then(function (users) {
          dataUsersSettingGlobal = users || [];
          currentPageUsersSetting = 1;
          tampilPengaturanUsers();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Memuat Akun', text: err.message });
        });
    }

    function muatMonitorSesiAktif(showToast) {
      const container = document.getElementById('containerSesiPerangkatAktif');
      const badgeEl = document.getElementById('badgeCountSesiAktif');
      const iconRefresh = document.getElementById('iconRefreshSesiAktif');
      if (iconRefresh) iconRefresh.classList.add('fa-spin');

      amankanPanggilanGAS('getActiveSessionsMonitor')
        .then(function (sessions) {
          if (iconRefresh) iconRefresh.classList.remove('fa-spin');
          dataSesiAktifGlobal = Array.isArray(sessions) ? sessions : [];
          renderDaftarSesiPerangkatAktif(dataSesiAktifGlobal);
          tampilPengaturanUsers();
          if (showToast) {
            const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 1800 });
            Toast.fire({ icon: 'success', title: `Ditemukan ${dataSesiAktifGlobal.length} perangkat aktif` });
          }
        })
        .catch(function (err) {
          if (iconRefresh) iconRefresh.classList.remove('fa-spin');
          if (badgeEl) badgeEl.innerText = '0 Online';
          if (container) {
            container.innerHTML = `
              <div class="col-span-full bg-white border border-amber-200 rounded-xl p-4 text-xs text-amber-800 flex items-center justify-between gap-3">
                <span><i class="fas fa-info-circle text-amber-500 mr-1.5"></i> Pastikan <strong>Code.gs</strong> terbaru sudah di-deploy ke Google Apps Script untuk memantau sesi lintas perangkat (${err.message}).</span>
                <button onclick="muatMonitorSesiAktif(true)" class="px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px] shrink-0">Coba Lagi</button>
              </div>
            `;
          }
        });
    }

    function renderDaftarSesiPerangkatAktif(sessions) {
      const container = document.getElementById('containerSesiPerangkatAktif');
      const badgeEl = document.getElementById('badgeCountSesiAktif');
      if (!container) return;

      const list = Array.isArray(sessions) ? sessions : [];
      const countHp = list.filter(s => s.is_mobile).length;
      const countPc = list.length - countHp;

      if (badgeEl) {
        badgeEl.innerText = `${list.length} Sesi Online (${countHp} HP • ${countPc} PC)`;
      }

      if (list.length === 0) {
        container.innerHTML = `
          <div class="col-span-full bg-white border border-slate-200/80 rounded-xl p-5 text-center text-xs text-slate-500">
            <i class="fas fa-laptop-house text-2xl text-slate-300 mb-1.5 block"></i>
            Belum ada sesi perangkat aktif yang terdeteksi di server.
          </div>
        `;
        return;
      }

      let html = '';
      list.forEach(s => {
        const isHp = !!s.is_mobile;
        const devIcon = isHp ? 'fa-mobile-alt' : 'fa-laptop';
        const devColorBox = isHp
          ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
          : 'bg-blue-50 text-blue-600 border-blue-200';
        const devShortPill = isHp
          ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100/90 text-emerald-800 text-[9px] font-extrabold">HP</span>'
          : '<span class="px-1.5 py-0.5 rounded bg-blue-100/90 text-blue-800 text-[9px] font-extrabold">PC</span>';
        const currentBadge = s.is_current_device
          ? '<span class="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9px] font-extrabold">Anda</span>'
          : '';

        const osBrowserText = (s.os_name || s.browser_name)
          ? `${s.os_name || ''}${s.browser_name ? ' (' + s.browser_name.replace('Google ', '').replace('Microsoft ', '') + ')' : ''}`.trim()
          : (s.device_label || s.device_type || 'Browser');
        const shortLastActive = (s.last_active || 'Baru saja').replace(/^\d{2}\s+[A-Za-z]+\s+\d{4}\s+/, '');

        const safeUser = (s.username || '').replace(/'/g, "\\'");
        const safeToken = (s.session_id || '').replace(/'/g, "\\'");
        const safeNama = (s.nama || s.username || '').replace(/'/g, "\\'");
        const safeLabel = (s.device_label || s.device_type || 'Perangkat').replace(/'/g, "\\'");

        html += `
          <div class="bg-white border ${s.is_current_device ? 'border-indigo-300 ring-1 ring-indigo-100/80' : 'border-slate-200/90'} rounded-xl px-3 py-2.5 shadow-sm hover:shadow transition-all flex items-center justify-between gap-2.5"
               title="Login: ${s.login_time || '-'} | Aktif Terakhir: ${s.last_active || '-'}">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="relative w-8 h-8 rounded-lg border ${devColorBox} flex items-center justify-center shrink-0 text-xs">
                <i class="fas ${devIcon}"></i>
                <span class="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white"></span>
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap leading-tight">
                  <span class="font-extrabold text-slate-800 text-xs truncate">${s.nama || s.username}</span>
                  <span class="font-mono text-[10px] font-bold text-blue-600">@${s.username}</span>
                  ${devShortPill}
                  ${currentBadge}
                </div>
                <div class="text-[10.5px] text-slate-500 truncate mt-0.5">
                  <span>${osBrowserText}</span>
                  <span class="mx-1 text-slate-300">•</span>
                  <span class="text-emerald-700 font-semibold"><i class="fas fa-bolt text-[9px] text-emerald-500 mr-0.5"></i>${shortLastActive}</span>
                </div>
              </div>
            </div>

            <button onclick="keluarkanPaksaSesiPerangkat('${safeUser}', '${safeToken}', '${safeNama}', '${safeLabel}', ${!!s.is_current_device})"
              class="${s.is_current_device ? 'bg-slate-100 hover:bg-red-600 text-slate-700 hover:text-white border-slate-300' : 'bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border-red-200'} border font-extrabold text-[10.5px] px-2.5 py-1.5 rounded-lg transition-all inline-flex items-center justify-center gap-1 shrink-0"
              title="${s.is_current_device ? 'Logout dari perangkat Anda saat ini' : 'Putus sesi (Logout Paksa) perangkat ini'}">
              <i class="fas fa-power-off text-[10px]"></i>
              <span>Logout</span>
            </button>
          </div>
        `;
      });

      container.innerHTML = html;
    }

    function keluarkanPaksaSesiPerangkat(targetUsername, targetToken, namaUser, deviceLabel, isCurrentDevice) {
      if (isCurrentDevice) {
        prosesLogout();
        return;
      }

      Swal.fire({
        title: 'Logout Paksa Perangkat Ini?',
        html: `
          <div class="text-left text-xs text-slate-600 bg-red-50/70 border border-red-200 rounded-xl p-3.5 space-y-1.5">
            <div><strong>Pengguna:</strong> ${namaUser} (<span class="font-mono text-blue-700">@${targetUsername}</span>)</div>
            <div><strong>Perangkat:</strong> ${deviceLabel}</div>
            <p class="text-[11px] text-red-700 pt-1 m-0">Sesi login pada perangkat tersebut akan langsung diputus dan pengguna otomatis dikembalikan ke halaman Login.</p>
          </div>
        `,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: '<i class="fas fa-power-off mr-1"></i> Ya, Logout Paksa!',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (!result.isConfirmed) return;

        Swal.fire({ title: 'Memutus Sesi Perangkat...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        removeLocalActiveDeviceToken(targetUsername, targetToken);

        amankanPanggilanGAS('forceLogoutSessionByAdmin', targetUsername, targetToken)
          .then(function (res) {
            Swal.fire({
              icon: 'success',
              title: 'Perangkat Berhasil Di-Logout!',
              text: (res && res.message) ? res.message : `Sesi ${namaUser} pada ${deviceLabel} telah dihentikan.`,
              timer: 2200,
              showConfirmButton: false
            });
            muatMonitorSesiAktif(false);
          })
          .catch(function (err) {
            Swal.fire({ icon: 'error', title: 'Gagal Memutus Sesi', text: err.message });
          });
      });
    }

    function keluarkanSemuaSesiUser(targetUsername, namaUser) {
      const isSelf = currentActiveUsername && currentActiveUsername.toLowerCase() === (targetUsername || '').toLowerCase();
      Swal.fire({
        title: `Logout Semua Perangkat @${targetUsername}?`,
        html: `<p class="text-xs text-slate-600">Seluruh sesi aktif <strong>${namaUser}</strong> baik di HP maupun di PC/Komputer akan langsung dihentikan paksa.${isSelf ? '<br><strong class="text-red-600">Termasuk sesi Anda saat ini!</strong>' : ''}</p>`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: '<i class="fas fa-power-off mr-1"></i> Logout Semua Perangkat',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (!result.isConfirmed) return;

        Swal.fire({ title: 'Memutus Semua Sesi...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        amankanPanggilanGAS('forceLogoutSessionByAdmin', targetUsername, 'ALL')
          .then(function (res) {
            if (isSelf) {
              window.handleForceKickSession('Anda telah mengakhiri seluruh sesi aktif untuk akun Anda.');
              return;
            }
            Swal.fire({
              icon: 'success',
              title: 'Seluruh Sesi Dihentikan!',
              text: (res && res.message) ? res.message : `Semua perangkat milik @${targetUsername} telah di-logout.`,
              timer: 2200,
              showConfirmButton: false
            });
            muatMonitorSesiAktif(false);
          })
          .catch(function (err) {
            Swal.fire({ icon: 'error', title: 'Gagal Memutus Sesi', text: err.message });
          });
      });
    }

    function gantiHalamanUsersSetting(page) {
      const totalPages = Math.ceil((dataUsersSettingGlobal ? dataUsersSettingGlobal.length : 0) / pageSizeUsersSetting) || 1;
      if (page < 1 || page > totalPages) return;
      currentPageUsersSetting = page;
      tampilPengaturanUsers();
    }

    function tampilPengaturanUsers() {
      const tbody = document.getElementById('tbodyUsers');
      const paginationEl = document.getElementById('paginationUsers');
      if (!tbody) return;

      const users = dataUsersSettingGlobal;
      if (!users || users.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" class="text-center py-10 text-slate-400">
              <i class="fas fa-users-slash text-4xl mb-3 block text-slate-300"></i>
              <span>Belum ada user admin terdaftar.</span>
            </td>
          </tr>
        `;
        if (paginationEl) paginationEl.innerHTML = '';
        return;
      }

      const totalData = users.length;
      const totalPages = Math.ceil(totalData / pageSizeUsersSetting) || 1;
      if (currentPageUsersSetting > totalPages) currentPageUsersSetting = totalPages;
      if (currentPageUsersSetting < 1) currentPageUsersSetting = 1;

      const startIndex = (currentPageUsersSetting - 1) * pageSizeUsersSetting;
      const endIndex = Math.min(startIndex + pageSizeUsersSetting, totalData);
      const pageItems = users.slice(startIndex, endIndex);

      let html = '';
      pageItems.forEach((u, index) => {
        const i = startIndex + index;
        const roleBadge = u.role === 'admin'
          ? 'bg-purple-100 text-purple-800 border border-purple-200'
          : 'bg-slate-100 text-slate-700 border border-slate-200';
        const authBadge = u.totp_verified
          ? '<span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9.5px] font-bold inline-flex items-center gap-1"><i class="fas fa-shield-alt text-[9px]"></i> 2FA Terhubung</span>'
          : '<span class="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-[9.5px] font-bold inline-flex items-center gap-1"><i class="fas fa-qrcode text-[9px]"></i> Siap Scan QR</span>';

        const userSessions = (dataSesiAktifGlobal || []).filter(s => (s.username || '').toLowerCase() === (u.username || '').toLowerCase());
        let onlineStatusBadge = '<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 text-[9.5px] font-bold inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-slate-400"></span> Offline</span>';
        let forceLogoutBtnHtml = '';
        if (userSessions.length > 0) {
          const hpCount = userSessions.filter(s => s.is_mobile).length;
          const pcCount = userSessions.length - hpCount;
          const devSummary = [];
          if (hpCount > 0) devSummary.push(`${hpCount} HP`);
          if (pcCount > 0) devSummary.push(`${pcCount} PC`);
          onlineStatusBadge = `<span class="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9.5px] font-extrabold inline-flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span> Online (${devSummary.join(' & ')})</span>`;
          const safeUser = (u.username || '').replace(/'/g, "\\'");
          const safeNama = (u.nama || u.username || '').replace(/'/g, "\\'");
          forceLogoutBtnHtml = `
            <button onclick="keluarkanSemuaSesiUser('${safeUser}', '${safeNama}')" class="bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200 rounded-lg w-8 h-8 transition-all inline-flex items-center justify-center shrink-0" title="Logout Paksa Semua Perangkat @${u.username}">
              <i class="fas fa-power-off text-xs"></i>
            </button>
          `;
        }

        html += `
          <tr class="hover:bg-slate-50/70 transition-colors">
            <td class="py-3.5 px-3 text-center font-semibold text-slate-400">${i + 1}</td>
            <td class="py-3.5 px-3">
              <div class="font-bold text-slate-800 text-[13px] leading-snug">${u.nama}</div>
              <div class="mt-1 flex items-center gap-1.5 flex-wrap">
                <span class="px-2 py-0.5 rounded-md font-bold text-[10px] uppercase tracking-wider ${roleBadge}">${u.role}</span>
                ${onlineStatusBadge}
              </div>
            </td>
            <td class="py-3.5 px-3">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="font-mono font-bold text-blue-700 text-xs">@${u.username}</span>
                ${authBadge}
              </div>
              <div class="font-mono text-[11px] text-slate-600 font-semibold mt-1 flex items-center gap-1">
                <i class="fab fa-whatsapp text-emerald-500"></i>
                ${u.kontak || '<span class="text-red-500 italic font-normal">Belum diset</span>'}
              </div>
            </td>
            <td class="py-3.5 px-3">
              <div class="inline-flex items-center gap-1.5 bg-slate-100/80 border border-slate-200/80 px-2.5 py-1 rounded-lg">
                <span class="font-mono text-xs font-semibold text-slate-700" id="pass-${i}">••••••••</span>
                <button onclick="toggleVisibilityPass('${u.password}', ${i})" class="text-blue-500 hover:text-blue-700 focus:outline-none" title="Tampilkan Sandi">
                  <i class="far fa-eye text-xs"></i>
                </button>
              </div>
            </td>
            <td class="py-3.5 px-3 text-center nowrap-cell">
              <div class="inline-flex items-center gap-1.5 flex-nowrap justify-center">
                ${forceLogoutBtnHtml}
                <button onclick='bukaModalQrGoogleAuth(${JSON.stringify(u)})' class="bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 rounded-lg px-2.5 h-8 transition-all inline-flex items-center justify-center gap-1 font-bold text-[10.5px] shrink-0" title="Lihat QR Code Google Authenticator">
                  <i class="fas fa-qrcode text-xs"></i> <span>QR</span>
                </button>
                <button onclick='editUser(${JSON.stringify(u)})' class="bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-200 rounded-lg w-8 h-8 transition-all inline-flex items-center justify-center shrink-0" title="Edit Akun">
                  <i class="fas fa-edit text-xs"></i>
                </button>
                <button onclick="hapusUser('${u.username}')" class="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 rounded-lg w-8 h-8 transition-all inline-flex items-center justify-center shrink-0" title="Hapus Akun">
                  <i class="fas fa-trash-alt text-xs"></i>
                </button>
              </div>
            </td>
          </tr>
        `;
      });
      tbody.innerHTML = html;

      if (paginationEl) {
        const prevDisabled = currentPageUsersSetting <= 1;
        const nextDisabled = currentPageUsersSetting >= totalPages;
        paginationEl.innerHTML = `
          <div class="text-xs text-slate-500 font-medium">
            Menampilkan <span class="font-bold text-slate-700">${startIndex + 1}</span> - <span class="font-bold text-slate-700">${endIndex}</span> dari <span class="font-bold text-slate-700">${totalData}</span> pengguna (Maks. 10 / halaman)
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold text-slate-500 mr-1">Hal. ${currentPageUsersSetting} / ${totalPages}</span>
            <button onclick="gantiHalamanUsersSetting(${currentPageUsersSetting - 1})" ${prevDisabled ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${prevDisabled ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-600 border-slate-300 shadow-sm'}">
              <i class="fas fa-chevron-left text-[10px]"></i> Sebelumnya
            </button>
            <button onclick="gantiHalamanUsersSetting(${currentPageUsersSetting + 1})" ${nextDisabled ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${nextDisabled ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-sm'}">
              Selanjutnya <i class="fas fa-chevron-right text-[10px]"></i>
            </button>
          </div>
        `;
      }
    }

    function formatSecretBlocks(secret) {
      if (!secret) return '-';
      return secret.toString().replace(/(.{4})/g, '$1 ').trim();
    }

    function salinSecretTotp(secret) {
      if (!secret) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(secret);
      }
      Swal.fire({
        icon: 'success',
        title: 'Kode Rahasia Disalin!',
        text: 'Secret Key Google Authenticator berhasil disalin ke papan klip.',
        timer: 1300,
        showConfirmButton: false
      });
    }

    function bukaModalQrGoogleAuth(u) {
      const secret = u.totp_secret || 'JBSWY3DPEHPK3PXP';
      const otpauthUrl = u.otpauth_url || `otpauth://totp/Pemdes%20Tegalsari%3A${encodeURIComponent(u.username)}?secret=${secret}&issuer=Pemdes%20Tegalsari`;
      const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&ecc=M&data=${encodeURIComponent(otpauthUrl)}`;
      const fallbackQrUrl = `https://quickchart.io/qr?size=220&text=${encodeURIComponent(otpauthUrl)}`;

      const modalHtml = `
        <div class="modal fade" id="modalQrGoogleAuth" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered" role="document">
            <div class="modal-content overflow-hidden rounded-2xl border-0 shadow-2xl">
              <div class="modal-header bg-blue-600 text-white p-4">
                <h5 class="modal-title font-bold text-base flex items-center gap-2">
                  <i class="fas fa-shield-alt"></i>
                  <span>Setup Google Authenticator (2FA)</span>
                </h5>
                <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-6 bg-slate-50 text-center space-y-4">
                <div>
                  <span class="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-mono font-bold text-xs">@${u.username}</span>
                  <h4 class="font-extrabold text-slate-900 text-base mt-1 mb-0">${u.nama}</h4>
                  <p class="text-xs text-slate-500 mt-1 leading-relaxed">
                    Buka aplikasi <strong>Google Authenticator</strong> di ponsel (Android/iPhone) ➔ ketuk tombol <strong>+</strong> ➔ pilih <strong>Pindai Kode QR (Scan a QR code)</strong>:
                  </p>
                </div>

                <div class="bg-white p-4 rounded-2xl inline-block border border-slate-200 shadow-sm mx-auto">
                  <img id="imgModalQrAuth" src="${qrImgUrl}" onerror="this.src='${fallbackQrUrl}'" alt="QR Code Google Authenticator" class="w-44 h-44 object-contain mx-auto">
                </div>

                <div class="bg-white p-3.5 rounded-xl border border-slate-200 text-left flex items-center justify-between gap-2">
                  <div>
                    <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Kode Kunci Manual (Base32 Secret Key):</span>
                    <code id="codeModalSecretAuth" class="font-mono font-extrabold text-slate-800 text-xs tracking-wider">${formatSecretBlocks(secret)}</code>
                  </div>
                  <button id="btnSalinModalSecretAuth" type="button" onclick="salinSecretTotp('${escJS(secret)}')" class="bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-600 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-bold shrink-0">
                    <i class="far fa-copy mr-1"></i> Salin
                  </button>
                </div>
              </div>
              <div class="modal-footer bg-white p-4 flex justify-between items-center gap-2 border-t border-slate-100">
                <button type="button" onclick="resetQrGoogleAuthUser('${escJS(u.username)}')" class="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-bold text-xs py-2 px-3.5 rounded-xl transition-colors flex items-center gap-1.5" title="Buat Secret Key & QR Baru jika ganti HP">
                  <i class="fas fa-sync-alt"></i> Reset / Buat QR Baru
                </button>
                <button type="button" class="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2 px-5 rounded-xl transition-colors" data-dismiss="modal">Selesai</button>
              </div>
            </div>
          </div>
        </div>
      `;

      const container = document.getElementById('modalContainer');
      if (container) {
        container.innerHTML = modalHtml;
        $('#modalQrGoogleAuth').modal('show');
      }
    }

    function resetQrGoogleAuthUser(username) {
      Swal.fire({
        title: 'Reset QR Google Authenticator?',
        text: `Kode QR lama untuk akun @${username} tidak akan berlaku lagi dan akan diganti dengan QR Code baru (berguna jika petugas berganti HP).`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Ya, Buat QR Baru',
        cancelButtonText: 'Batal'
      }).then((res) => {
        if (res.isConfirmed) {
          Swal.fire({ title: 'Membuat QR Code baru...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          amankanPanggilanGAS('resetUserTotp', username)
            .then((newUserObj) => {
              Swal.close();
              if (newUserObj && newUserObj.totp_secret) {
                const newSecret = newUserObj.totp_secret;
                const newOtpUrl = newUserObj.otpauth_url || `otpauth://totp/Pemdes%20Tegalsari%3A${encodeURIComponent(username)}?secret=${newSecret}&issuer=Pemdes%20Tegalsari`;
                const newQrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&ecc=M&data=${encodeURIComponent(newOtpUrl)}&t=${Date.now()}`;
                const fallbackQrUrl = `https://quickchart.io/qr?size=220&text=${encodeURIComponent(newOtpUrl)}`;

                const imgEl = document.getElementById('imgModalQrAuth');
                if (imgEl) {
                  imgEl.onerror = function () { this.src = fallbackQrUrl; };
                  imgEl.src = newQrImgUrl;
                }
                const codeEl = document.getElementById('codeModalSecretAuth');
                if (codeEl) codeEl.innerText = formatSecretBlocks(newSecret);
                const btnSalin = document.getElementById('btnSalinModalSecretAuth');
                if (btnSalin) btnSalin.setAttribute('onclick', `salinSecretTotp('${escJS(newSecret)}')`);
              }
              renderPengaturanUsers();
              Swal.fire({
                icon: 'success',
                title: 'QR Code Baru Siap!',
                text: 'Silakan pindai (scan) QR Code baru di layar menggunakan aplikasi Google Authenticator Anda.',
                timer: 1800,
                showConfirmButton: false
              });
            })
            .catch(err => {
              Swal.close();
              Swal.fire({ icon: 'error', title: 'Gagal Reset', text: err.message });
            });
        }
      });
    }

    function toggleVisibilityPass(passText, idx) {
      const el = document.getElementById(`pass-${idx}`);
      if (el) {
        if (el.innerText === '••••••••') {
          el.innerText = passText;
        } else {
          el.innerText = '••••••••';
        }
      }
    }

    var dataTemplatesSettingGlobal = [];
    var currentPageTemplatesSetting = 1;
    var pageSizeTemplatesSetting = 10;

    function renderPengaturanTemplates() {
      amankanPanggilanGAS('getTemplateSurat')
        .then(function (templates) {
          dataTemplatesSettingGlobal = templates || [];
          currentPageTemplatesSetting = 1;
          tampilPengaturanTemplates();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Memuat Template', text: err.message });
        });
    }

    function gantiHalamanTemplatesSetting(page) {
      const totalPages = Math.ceil((dataTemplatesSettingGlobal ? dataTemplatesSettingGlobal.length : 0) / pageSizeTemplatesSetting) || 1;
      if (page < 1 || page > totalPages) return;
      currentPageTemplatesSetting = page;
      tampilPengaturanTemplates();
    }

    function tampilPengaturanTemplates() {
      const tbody = document.getElementById('tbodyTemplates');
      const paginationEl = document.getElementById('paginationTemplates');
      if (!tbody) return;

      const templates = dataTemplatesSettingGlobal;
      if (!templates || templates.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" class="text-center py-10 text-slate-400">
              <i class="fas fa-file-excel text-4xl mb-3 block text-slate-300"></i>
              <span>Belum ada konfigurasi template surat di database.</span>
            </td>
          </tr>
        `;
        if (paginationEl) paginationEl.innerHTML = '';
        return;
      }

      const totalData = templates.length;
      const totalPages = Math.ceil(totalData / pageSizeTemplatesSetting) || 1;
      if (currentPageTemplatesSetting > totalPages) currentPageTemplatesSetting = totalPages;
      if (currentPageTemplatesSetting < 1) currentPageTemplatesSetting = 1;

      const startIndex = (currentPageTemplatesSetting - 1) * pageSizeTemplatesSetting;
      const endIndex = Math.min(startIndex + pageSizeTemplatesSetting, totalData);
      const pageItems = templates.slice(startIndex, endIndex);

      let html = '';
      pageItems.forEach((t, index) => {
        const i = startIndex + index;
        const shortId = t.template_id.length > 18 ? t.template_id.substring(0, 18) + "..." : t.template_id;
        html += `
          <tr class="hover:bg-slate-50/70 transition-colors">
            <td class="py-3.5 px-3 text-center font-semibold text-slate-400">${i + 1}</td>
            <td class="py-3.5 px-3">
              <div class="font-bold text-slate-800 text-[13px] leading-snug">${t.jenis}</div>
              <div class="flex flex-wrap items-center gap-1.5 mt-1">
                <span class="bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-md font-mono font-bold text-[10px]">Kode: ${t.kode}</span>
                <span class="bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded-md font-mono font-bold text-[10px]">Klasifikasi: ${t.kode_nomor || 'Belum Diset'}</span>
              </div>
            </td>
            <td class="py-3.5 px-3 font-mono text-slate-600 text-xs" title="${t.template_id}">
              <div class="truncate max-w-[170px] font-medium text-[11px] text-slate-500">${shortId}</div>
              <a href="https://docs.google.com/document/d/${t.template_id}/edit" target="_blank" class="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-sans font-bold text-[11px] mt-1">
                <i class="fas fa-external-link-alt text-[10px]"></i> Buka Google Docs
              </a>
            </td>
            <td class="py-3.5 px-3 font-mono text-xs text-slate-600">
              <div class="flex flex-wrap gap-1">
                ${t.fields ? t.fields.split(',').map(f => `<span class="inline-block bg-slate-100 text-slate-700 border border-slate-200/80 px-1.5 py-0.5 rounded text-[10px] font-semibold">${f.trim()}</span>`).join('') : '<span class="text-slate-400 italic font-sans text-[11px]">Tidak ada variabel kustom</span>'}
              </div>
            </td>
            <td class="py-3.5 px-3 text-center nowrap-cell">
              <div class="inline-flex gap-1.5">
                <button onclick='editTemplate(${JSON.stringify(t)})' class="bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-200 rounded-lg px-2.5 py-1.5 transition-all" title="Edit Template">
                  <i class="fas fa-edit text-xs"></i>
                </button>
                <button onclick="hapusTemplate('${t.kode}', '${t.template_id}')" class="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 rounded-lg px-2.5 py-1.5 transition-all" title="Hapus Template & File Drive">
                  <i class="fas fa-trash-alt text-xs"></i>
                </button>
              </div>
            </td>
          </tr>
        `;
      });
      tbody.innerHTML = html;

      if (paginationEl) {
        const prevDisabled = currentPageTemplatesSetting <= 1;
        const nextDisabled = currentPageTemplatesSetting >= totalPages;
        paginationEl.innerHTML = `
          <div class="text-xs text-slate-500 font-medium">
            Menampilkan <span class="font-bold text-slate-700">${startIndex + 1}</span> - <span class="font-bold text-slate-700">${endIndex}</span> dari <span class="font-bold text-slate-700">${totalData}</span> template surat (Maks. 10 / halaman)
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold text-slate-500 mr-1">Hal. ${currentPageTemplatesSetting} / ${totalPages}</span>
            <button onclick="gantiHalamanTemplatesSetting(${currentPageTemplatesSetting - 1})" ${prevDisabled ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${prevDisabled ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-600 border-slate-300 shadow-sm'}">
              <i class="fas fa-chevron-left text-[10px]"></i> Sebelumnya
            </button>
            <button onclick="gantiHalamanTemplatesSetting(${currentPageTemplatesSetting + 1})" ${nextDisabled ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${nextDisabled ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-sm'}">
              Selanjutnya <i class="fas fa-chevron-right text-[10px]"></i>
            </button>
          </div>
        `;
      }
    }

    var dataNomorSettingGlobal = [];
    var currentPageNomorSetting = 1;
    var pageSizeNomorSetting = 10;

    function renderPengaturanNomor() {
      amankanPanggilanGAS('getNomorSurat')
        .then(function (nomorSuratList) {
          dataNomorSettingGlobal = nomorSuratList || [];
          currentPageNomorSetting = 1;
          tampilPengaturanNomor();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Memuat Klasifikasi', text: err.message });
        });
    }

    function gantiHalamanNomorSetting(page) {
      const totalPages = Math.ceil((dataNomorSettingGlobal ? dataNomorSettingGlobal.length : 0) / pageSizeNomorSetting) || 1;
      if (page < 1 || page > totalPages) return;
      currentPageNomorSetting = page;
      tampilPengaturanNomor();
    }

    function tampilPengaturanNomor() {
      const tbody = document.getElementById('tbodyNomorSurat');
      const paginationEl = document.getElementById('paginationNomorSurat');
      if (!tbody) return;

      const nomorSuratList = dataNomorSettingGlobal;
      if (!nomorSuratList || nomorSuratList.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" class="text-center py-10 text-slate-400">
              <i class="fas fa-list-ol text-4xl mb-3 block text-slate-300"></i>
              <span>Belum ada grup penomoran terdaftar di database.</span>
            </td>
          </tr>
        `;
        if (paginationEl) paginationEl.innerHTML = '';
        return;
      }

      const totalData = nomorSuratList.length;
      const totalPages = Math.ceil(totalData / pageSizeNomorSetting) || 1;
      if (currentPageNomorSetting > totalPages) currentPageNomorSetting = totalPages;
      if (currentPageNomorSetting < 1) currentPageNomorSetting = 1;

      const startIndex = (currentPageNomorSetting - 1) * pageSizeNomorSetting;
      const endIndex = Math.min(startIndex + pageSizeNomorSetting, totalData);
      const pageItems = nomorSuratList.slice(startIndex, endIndex);

      let html = '';
      const tahunSkg = new Date().getFullYear();
      pageItems.forEach((n, index) => {
        const i = startIndex + index;
        const contohTampil = n.format.replace('[NO]', Number(n.last_number) + 1).replace('[TAHUN]', tahunSkg);
        html += `
          <tr class="hover:bg-slate-50/70 transition-colors">
            <td class="py-3.5 px-3 text-center font-semibold text-slate-400">${i + 1}</td>
            <td class="py-3.5 px-3">
              <div class="font-bold text-slate-800 text-[13px] leading-snug">${n.jenis_surat}</div>
              <div class="mt-1">
                <span class="bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded-md font-mono font-bold text-[11px]">Kode: ${n.kode}</span>
              </div>
            </td>
            <td class="py-3.5 px-3 text-center">
              <span class="inline-block bg-slate-100 text-slate-800 border border-slate-200 px-2.5 py-1 rounded-lg font-mono font-bold text-xs">${n.last_number}</span>
            </td>
            <td class="py-3.5 px-3">
              <div class="font-mono text-xs text-blue-700 font-bold bg-blue-50/60 border border-blue-100 px-2.5 py-1 rounded-lg inline-block break-all">${n.format}</div>
              <div class="text-[11px] text-slate-500 mt-1">
                Contoh: <span class="font-mono font-semibold text-slate-700">${contohTampil}</span>
              </div>
            </td>
            <td class="py-3.5 px-3 text-center nowrap-cell">
              <div class="inline-flex gap-1.5">
                <button onclick='editNomorSurat(${JSON.stringify(n)})' class="bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-200 rounded-lg px-2.5 py-1.5 transition-all" title="Edit Klasifikasi">
                  <i class="fas fa-edit text-xs"></i>
                </button>
                <button onclick="hapusNomorSurat('${n.kode}')" class="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 rounded-lg px-2.5 py-1.5 transition-all" title="Hapus Klasifikasi">
                  <i class="fas fa-trash-alt text-xs"></i>
                </button>
              </div>
            </td>
          </tr>
        `;
      });
      tbody.innerHTML = html;

      if (paginationEl) {
        const prevDisabled = currentPageNomorSetting <= 1;
        const nextDisabled = currentPageNomorSetting >= totalPages;
        paginationEl.innerHTML = `
          <div class="text-xs text-slate-500 font-medium">
            Menampilkan <span class="font-bold text-slate-700">${startIndex + 1}</span> - <span class="font-bold text-slate-700">${endIndex}</span> dari <span class="font-bold text-slate-700">${totalData}</span> klasifikasi nomor (Maks. 10 / halaman)
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold text-slate-500 mr-1">Hal. ${currentPageNomorSetting} / ${totalPages}</span>
            <button onclick="gantiHalamanNomorSetting(${currentPageNomorSetting - 1})" ${prevDisabled ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${prevDisabled ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-600 border-slate-300 shadow-sm'}">
              <i class="fas fa-chevron-left text-[10px]"></i> Sebelumnya
            </button>
            <button onclick="gantiHalamanNomorSetting(${currentPageNomorSetting + 1})" ${nextDisabled ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${nextDisabled ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-sm'}">
              Selanjutnya <i class="fas fa-chevron-right text-[10px]"></i>
            </button>
          </div>
        `;
      }
    }

    var dataPejabatSettingGlobal = [];
    var currentPagePejabatSetting = 1;
    var pageSizePejabatSetting = 10;

    function renderPengaturanPejabat() {
      amankanPanggilanGAS('getPejabat')
        .then(function (pejabatList) {
          dataPejabatSettingGlobal = pejabatList || [];
          currentPagePejabatSetting = 1;
          tampilPengaturanPejabat();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Memuat Pejabat', text: err.message });
        });
    }

    function gantiHalamanPejabatSetting(page) {
      const totalPages = Math.ceil((dataPejabatSettingGlobal ? dataPejabatSettingGlobal.length : 0) / pageSizePejabatSetting) || 1;
      if (page < 1 || page > totalPages) return;
      currentPagePejabatSetting = page;
      tampilPengaturanPejabat();
    }

    function tampilPengaturanPejabat() {
      const tbody = document.getElementById('tbodyPejabat');
      const paginationEl = document.getElementById('paginationPejabat');
      if (!tbody) return;

      const pejabatList = dataPejabatSettingGlobal;
      if (!pejabatList || pejabatList.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" class="text-center py-10 text-slate-400">
              <i class="fas fa-user-shield text-4xl mb-3 block text-slate-300"></i>
              <span>Belum ada data pejabat terdaftar.</span>
            </td>
          </tr>
        `;
        if (paginationEl) paginationEl.innerHTML = '';
        return;
      }

      const totalData = pejabatList.length;
      const totalPages = Math.ceil(totalData / pageSizePejabatSetting) || 1;
      if (currentPagePejabatSetting > totalPages) currentPagePejabatSetting = totalPages;
      if (currentPagePejabatSetting < 1) currentPagePejabatSetting = 1;

      const startIndex = (currentPagePejabatSetting - 1) * pageSizePejabatSetting;
      const endIndex = Math.min(startIndex + pageSizePejabatSetting, totalData);
      const pageItems = pejabatList.slice(startIndex, endIndex);

      let html = '';
      pageItems.forEach((p, index) => {
        const i = startIndex + index;
        html += `
          <tr class="hover:bg-slate-50/70 transition-colors">
            <td class="py-3.5 px-3 text-center font-semibold text-slate-400">${i + 1}</td>
            <td class="py-3.5 px-3">
              <div class="font-bold text-slate-800 text-[13px] leading-snug">${p.nama}</div>
              <div class="mt-1">
                <span class="bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-md font-mono font-bold text-[10px]">Kode: ${p.kode}</span>
              </div>
            </td>
            <td class="py-3.5 px-3">
              <div class="font-semibold text-slate-700 text-xs">${p.jabatan}</div>
              <div class="font-mono text-[11px] text-slate-500 mt-0.5">NIAP: ${p.nip || '-'}</div>
            </td>
            <td class="py-3.5 px-3">
              <div class="text-xs font-semibold text-slate-700">TTD: <span class="text-emerald-700 font-bold">${p.ttd || '(TTE)'}</span></div>
              <div class="font-mono font-semibold text-[11px] text-slate-600 mt-0.5 flex items-center gap-1">
                <i class="fab fa-whatsapp text-emerald-500"></i>
                ${p.kontak || '<span class="text-slate-400 italic font-normal">-</span>'}
              </div>
            </td>
            <td class="py-3.5 px-3 text-center nowrap-cell">
              <div class="inline-flex gap-1.5">
                <button onclick='editPejabat(${JSON.stringify(p)})' class="bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-200 rounded-lg px-2.5 py-1.5 transition-all" title="Edit Pejabat">
                  <i class="fas fa-edit text-xs"></i>
                </button>
                <button onclick="hapusPejabat('${p.kode}')" class="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 rounded-lg px-2.5 py-1.5 transition-all" title="Hapus Pejabat">
                  <i class="fas fa-trash-alt text-xs"></i>
                </button>
              </div>
            </td>
          </tr>
        `;
      });
      tbody.innerHTML = html;

      if (paginationEl) {
        const prevDisabled = currentPagePejabatSetting <= 1;
        const nextDisabled = currentPagePejabatSetting >= totalPages;
        paginationEl.innerHTML = `
          <div class="text-xs text-slate-500 font-medium">
            Menampilkan <span class="font-bold text-slate-700">${startIndex + 1}</span> - <span class="font-bold text-slate-700">${endIndex}</span> dari <span class="font-bold text-slate-700">${totalData}</span> pejabat (Maks. 10 / halaman)
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold text-slate-500 mr-1">Hal. ${currentPagePejabatSetting} / ${totalPages}</span>
            <button onclick="gantiHalamanPejabatSetting(${currentPagePejabatSetting - 1})" ${prevDisabled ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${prevDisabled ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-600 border-slate-300 shadow-sm'}">
              <i class="fas fa-chevron-left text-[10px]"></i> Sebelumnya
            </button>
            <button onclick="gantiHalamanPejabatSetting(${currentPagePejabatSetting + 1})" ${nextDisabled ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${nextDisabled ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-sm'}">
              Selanjutnya <i class="fas fa-chevron-right text-[10px]"></i>
            </button>
          </div>
        `;
      }
    }

    function modalTambahPejabat() {
      const modalHtml = `
        <div class="modal fade" id="modalTambahPejabat" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered" role="document">
            <div class="modal-content overflow-hidden rounded-xl border-0 shadow-2xl">
              <div class="modal-header bg-blue-600 text-white p-4">
                <h5 class="modal-title font-bold text-base flex items-center gap-2">
                  <i class="fas fa-user-plus"></i>
                  <span>Daftarkan Pejabat Baru</span>
                </h5>
                <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-6 bg-slate-50">
                <div class="space-y-4">
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Kode Pejabat</label>
                    <input type="text" id="add_pj_kode" class="form-control rounded-lg text-sm font-mono" placeholder="Contoh: KADES, SEKDES">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Nama Lengkap & Gelar</label>
                    <input type="text" id="add_pj_nama" class="form-control rounded-lg text-sm" placeholder="Contoh: H. BONIRAN">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Jabatan</label>
                    <input type="text" id="add_pj_jabatan" class="form-control rounded-lg text-sm" placeholder="Contoh: KEPALA DESA">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">NIAP (NIP)</label>
                    <input type="text" id="add_pj_nip" class="form-control rounded-lg text-sm font-mono" placeholder="Contoh: 5803121712230010235 atau -">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Teks TTD / Status</label>
                    <input type="text" id="add_pj_ttd" class="form-control rounded-lg text-sm" placeholder="Contoh: BONIRAN">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">No. HP / WA</label>
                    <input type="text" id="add_pj_kontak" class="form-control rounded-lg text-sm font-mono" placeholder="Contoh: 628121712301">
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-white p-4 flex justify-end gap-2 border-t border-slate-100">
                <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" data-dismiss="modal">Batal</button>
                <button type="button" onclick="simpanPejabatBaru()" class="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                  <i class="fas fa-save"></i> Daftarkan Pejabat
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.getElementById('modalContainer').innerHTML = modalHtml;
      $('#modalTambahPejabat').modal('show');
    }

    function simpanPejabatBaru() {
      const data = {
        kode: document.getElementById('add_pj_kode').value.trim().toUpperCase(),
        nama: document.getElementById('add_pj_nama').value.trim(),
        jabatan: document.getElementById('add_pj_jabatan').value.trim(),
        nip: document.getElementById('add_pj_nip').value.trim(),
        ttd: document.getElementById('add_pj_ttd').value.trim(),
        kontak: document.getElementById('add_pj_kontak').value.trim()
      };

      if (!data.kode || !data.nama || !data.jabatan || !data.nip || !data.ttd) {
        Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'Kode, Nama, Jabatan, NIAP, dan TTD wajib diisi.' });
        return;
      }

      Swal.fire({ title: 'Menyimpan...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('simpanPejabat', data)
        .then(function () {
          Swal.close();
          $('#modalTambahPejabat').modal('hide');
          Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Pejabat baru berhasil didaftarkan!', timer: 1500, showConfirmButton: false });
          renderPengaturanPejabat();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: err.message });
        });
    }

    function editPejabat(p) {
      const modalHtml = `
        <div class="modal fade" id="modalEditPejabat" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered" role="document">
            <div class="modal-content overflow-hidden rounded-xl border-0 shadow-2xl">
              <div class="modal-header bg-amber-500 text-white p-4">
                <h5 class="modal-title font-bold text-base flex items-center gap-2">
                  <i class="fas fa-user-edit"></i>
                  <span>Perbarui Data Pejabat</span>
                </h5>
                <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-6 bg-slate-50">
                <div class="space-y-4">
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Kode Pejabat (Tidak Dapat Diubah)</label>
                    <input type="text" id="edit_pj_kode" class="form-control rounded-lg text-sm bg-slate-200 font-mono" value="${p.kode}" readonly>
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Nama Lengkap & Gelar</label>
                    <input type="text" id="edit_pj_nama" class="form-control rounded-lg text-sm" value="${p.nama}">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Jabatan</label>
                    <input type="text" id="edit_pj_jabatan" class="form-control rounded-lg text-sm" value="${p.jabatan}">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">NIAP (NIP)</label>
                    <input type="text" id="edit_pj_nip" class="form-control rounded-lg text-sm font-mono" value="${p.nip}">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Teks TTD / Status</label>
                    <input type="text" id="edit_pj_ttd" class="form-control rounded-lg text-sm" value="${p.ttd}">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">No. HP / WA</label>
                    <input type="text" id="edit_pj_kontak" class="form-control rounded-lg text-sm font-mono" value="${p.kontak || ''}">
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-white p-4 flex justify-end gap-2 border-t border-slate-100">
                <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" data-dismiss="modal">Batal</button>
                <button type="button" onclick="prosesUpdatePejabat()" class="bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                  <i class="fas fa-save"></i> Perbarui Pejabat
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.getElementById('modalContainer').innerHTML = modalHtml;
      $('#modalEditPejabat').modal('show');
    }

    function prosesUpdatePejabat() {
      const data = {
        kode: document.getElementById('edit_pj_kode').value,
        nama: document.getElementById('edit_pj_nama').value.trim(),
        jabatan: document.getElementById('edit_pj_jabatan').value.trim(),
        nip: document.getElementById('edit_pj_nip').value.trim(),
        ttd: document.getElementById('edit_pj_ttd').value.trim(),
        kontak: document.getElementById('edit_pj_kontak').value.trim()
      };

      if (!data.nama || !data.jabatan || !data.nip || !data.ttd) {
        Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'Nama, Jabatan, NIAP, dan TTD wajib diisi.' });
        return;
      }

      Swal.fire({ title: 'Memperbarui...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('updatePejabat', data)
        .then(function () {
          Swal.close();
          $('#modalEditPejabat').modal('hide');
          Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Data pejabat berhasil diperbarui!', timer: 1500, showConfirmButton: false });
          renderPengaturanPejabat();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
        });
    }

    function hapusPejabat(kode) {
      Swal.fire({
        title: 'Hapus Pejabat ini?',
        text: 'Menghapus data pejabat akan memutuskan relasi penandatangan surat yang menggunakan kode ini.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Ya, Hapus Pejabat',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (result.isConfirmed) {
          Swal.fire({ title: 'Menghapus...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          amankanPanggilanGAS('hapusPejabat', kode)
            .then(function () {
              Swal.close();
              Swal.fire({ icon: 'success', title: 'Dihapus', text: 'Data pejabat berhasil dihapus.', timer: 1500, showConfirmButton: false });
              renderPengaturanPejabat();
            })
            .catch(function (err) {
              Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: err.message });
            });
        }
      });
    }

    window.renderPengaturanPejabat = renderPengaturanPejabat;
    window.modalTambahPejabat = modalTambahPejabat;
    window.simpanPejabatBaru = simpanPejabatBaru;
    window.editPejabat = editPejabat;
    window.prosesUpdatePejabat = prosesUpdatePejabat;
    window.hapusPejabat = hapusPejabat;

    function modalTambahUser() {
      const modalHtml = `
        <div class="modal fade" id="modalTambahUser" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered" role="document">
            <div class="modal-content overflow-hidden rounded-xl border-0 shadow-2xl">
              <div class="modal-header bg-blue-600 text-white p-4">
                <h5 class="modal-title font-bold text-base flex items-center gap-2">
                  <i class="fas fa-user-plus"></i>
                  <span>Mendaftarkan Pengguna Admin Baru</span>
                </h5>
                <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-6 bg-slate-50">
                <div class="space-y-4">
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Nama Lengkap</label>
                    <input type="text" id="add_user_nama" class="form-control rounded-lg text-sm" placeholder="Contoh: Rian Pratama">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Username (Kunci Login)</label>
                    <input type="text" id="add_user_username" class="form-control rounded-lg text-sm" placeholder="Gunakan huruf kecil tanpa spasi">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">No. WhatsApp Petugas (Untuk Notifikasi Surat Masuk)</label>
                    <input type="text" id="add_user_kontak" class="form-control rounded-lg text-sm" placeholder="Contoh: 081234567890">
                    <span class="text-[10px] text-blue-600 font-semibold mt-1 block"><i class="fas fa-shield-alt mr-1"></i>Kode QR Google Authenticator (2FA) akan dibuat otomatis setelah akun disimpan.</span>
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Kata Sandi (Password)</label>
                    <input type="password" id="add_user_password" class="form-control rounded-lg text-sm" placeholder="Masukkan password akun">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Hak Akses (Role)</label>
                    <select id="add_user_role" class="form-control rounded-lg text-sm">
                      <option value="admin">Administrator (Akses Penuh)</option>
                      <option value="petugas">Petugas Administrasi (Biasa)</option>
                    </select>
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-white p-4 flex justify-end gap-2 border-t border-slate-100">
                <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" data-dismiss="modal">Batal</button>
                <button type="button" onclick="simpanUserBaru()" class="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                  <i class="fas fa-save"></i> Keamanan Login
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      const container = document.getElementById('modalContainer');
      if (container) {
        container.innerHTML = modalHtml;
        $('#modalTambahUser').modal('show');
      }
    }

    function simpanUserBaru() {
      const data = {
        nama: document.getElementById('add_user_nama').value.trim(),
        username: document.getElementById('add_user_username').value.trim(),
        kontak: document.getElementById('add_user_kontak').value.trim(),
        password: document.getElementById('add_user_password').value.trim(),
        role: document.getElementById('add_user_role').value
      };

      if (!data.nama || !data.username || !data.password || !data.kontak) {
        Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'Semua kolom termasuk No. WhatsApp wajib diisi.' });
        return;
      }

      Swal.fire({ title: 'Menyimpan...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('simpanUser', data)
        .then(function () {
          Swal.close();
          $('#modalTambahUser').modal('hide');
          Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Pengguna admin berhasil ditambahkan!', timer: 1500, showConfirmButton: false });
          renderPengaturanUsers();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: err.message });
        });
    }

    function editUser(u) {
      const modalHtml = `
        <div class="modal fade" id="modalEditUser" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered" role="document">
            <div class="modal-content overflow-hidden rounded-xl border-0 shadow-2xl">
              <div class="modal-header bg-amber-500 text-white p-4">
                <h5 class="modal-title font-bold text-base flex items-center gap-2">
                  <i class="fas fa-user-edit"></i>
                  <span>Perbarui Informasi Akun</span>
                </h5>
                <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-6 bg-slate-50">
                <div class="space-y-4">
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Username (Kunci Unik - Tidak Dapat Diedit)</label>
                    <input type="text" id="edit_user_username" class="form-control rounded-lg text-sm bg-slate-200 font-mono" value="${u.username}" readonly>
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Nama Lengkap</label>
                    <input type="text" id="edit_user_nama" class="form-control rounded-lg text-sm" value="${u.nama}" placeholder="Nama admin">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">No. WhatsApp Petugas (Notifikasi Surat Masuk)</label>
                    <input type="text" id="edit_user_kontak" class="form-control rounded-lg text-sm" value="${u.kontak || ''}" placeholder="Contoh: 081234567890">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Kata Sandi Baru</label>
                    <input type="text" id="edit_user_password" class="form-control rounded-lg text-sm" value="${u.password}" placeholder="Kata sandi">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Hak Akses (Role)</label>
                    <select id="edit_user_role" class="form-control rounded-lg text-sm">
                      <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Administrator (Akses Penuh)</option>
                      <option value="petugas" ${u.role === 'petugas' ? 'selected' : ''}>Petugas Administrasi (Biasa)</option>
                    </select>
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-white p-4 flex justify-end gap-2 border-t border-slate-100">
                <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" data-dismiss="modal">Batal</button>
                <button type="button" onclick="prosesUpdateUser()" class="bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                  <i class="fas fa-sync"></i> Perbarui Akun
                </button>
              </div>
            </div>
          </div>
        </div>
      `;

      const container = document.getElementById('modalContainer');
      if (container) {
        container.innerHTML = modalHtml;
        $('#modalEditUser').modal('show');
      }
    }

    function prosesUpdateUser() {
      const data = {
        username: document.getElementById('edit_user_username').value,
        nama: document.getElementById('edit_user_nama').value.trim(),
        kontak: document.getElementById('edit_user_kontak').value.trim(),
        password: document.getElementById('edit_user_password').value.trim(),
        role: document.getElementById('edit_user_role').value
      };

      if (!data.nama || !data.password || !data.kontak) {
        Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'Nama Lengkap, No. WA, and Password wajib diisi.' });
        return;
      }

      Swal.fire({ title: 'Memproses pembaruan...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('updateUser', data)
        .then(function () {
          Swal.close();
          $('#modalEditUser').modal('hide');
          Swal.fire({ icon: 'success', title: 'Terperbarui', text: 'Kredensial pengguna admin berhasil diubah!', timer: 1500, showConfirmButton: false });
          renderPengaturanUsers();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
        });
    }

    function hapusUser(username) {
      Swal.fire({
        title: 'Hapus Akun Pengguna ini?',
        text: 'Pengguna tersebut tidak akan lagi memiliki hak akses ke Dashboard Panel Admin.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Ya, Hapus Akun',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (result.isConfirmed) {
          Swal.fire({ title: 'Menghapus...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          amankanPanggilanGAS('hapusUser', username)
            .then(function () {
              Swal.close();
              Swal.fire({ icon: 'success', title: 'Dihapus', text: 'Akun administrator berhasil dicabut dari sistem.', timer: 1500, showConfirmButton: false });
              renderPengaturanUsers();
            })
            .catch(function (err) {
              Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: err.message });
            });
        }
      });
    }

    function batalTambahTemplate() {
      if (tempUploadedTemplateId) {
        amankanPanggilanGAS('hapusFileDrive', tempUploadedTemplateId)
          .catch(e => console.error("Gagal menghapus file temp dari sistem:", e));
      }
      tempUploadedTemplateId = null;
      $('#modalTambahTemplate').modal('hide');
    }

    function modalTambahTemplate() {
      amankanPanggilanGAS('getNomorSurat')
        .then(function (nomorSuratList) {
          let selectOptions = '<option value="">-- Hubungkan Klasifikasi Nomor --</option>';
          nomorSuratList.forEach(n => {
            selectOptions += `<option value="${n.kode}">${n.kode} - ${n.jenis_surat}</option>`;
          });

          const modalHtml = `
            <div class="modal fade" id="modalTambahTemplate" data-backdrop="static" data-keyboard="false" tabindex="-1" role="dialog" aria-hidden="true">
              <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
                <div class="modal-content overflow-hidden rounded-xl border-0 shadow-2xl">
                  <div class="modal-header bg-blue-600 text-white p-4">
                    <h5 class="modal-title font-bold text-base flex items-center gap-2">
                      <i class="fas fa-file-upload"></i>
                      <span>Daftarkan Jenis Template Surat Baru</span>
                    </h5>
                    <button type="button" class="close text-white opacity-85 hover:opacity-100" onclick="batalTambahTemplate()" aria-label="Close">
                      <span aria-hidden="true">&times;</span>
                    </button>
                  </div>
                  <div class="modal-body p-6 bg-slate-50">
                    <div class="row">
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Kode Surat (Gunakan Kapital)</label>
                        <input type="text" id="add_tpl_kode" class="form-control rounded-lg text-sm font-mono" placeholder="Contoh: SKU, SKD, SKTM">
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Nama / Jenis Dokumen Surat</label>
                        <input type="text" id="add_tpl_jenis" class="form-control rounded-lg text-sm" placeholder="Contoh: Surat Keterangan Usaha">
                      </div>
                      <div class="col-md-12 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Grup Klasifikasi Penomoran Surat (Relasi)</label>
                        <select id="add_tpl_kode_nomor" class="form-control rounded-lg text-sm">
                          ${selectOptions}
                        </select>
                        <span class="text-[10px] text-slate-400 mt-1 block">Surat-surat dengan Klasifikasi Penomoran yang sama akan berbagi urutan counter nomor yang sama.</span>
                      </div>

                      <div class="col-md-12 form-group border border-blue-200 bg-blue-50/30 p-3 rounded-lg mb-3">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1 block text-blue-700">
                          <i class="fas fa-cloud-upload-alt mr-1"></i> Upload Template Ms. Word (.docx)
                        </label>
                        <div class="custom-file mb-1">
                          <input type="file" class="custom-file-input" id="upload_docx_file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onchange="prosesUploadTemplateDocx(this)">
                          <label class="custom-file-label text-xs text-slate-500" for="upload_docx_file" id="labelDocxSelected">Pilih file .docx Anda...</label>
                        </div>
                        <span class="text-[10px] text-slate-500 mt-1 block">File otomatis dikonversi jadi Google Docs. ID-nya akan terisi di form bawah ini.</span>
                        <div id="uploadStatusDocx" class="text-[11px] mt-2 font-semibold" style="display: none;"></div>
                      </div>

                      <div class="col-md-12 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Google Docs Template ID</label>
                        <input type="text" id="add_tpl_id" class="form-control rounded-lg text-sm font-mono" placeholder="Masukkan ID berkas atau upload file di atas">
                      </div>
                      <div class="col-md-12 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Variabel Dinamis Kustom (Pisahkan dengan Koma)</label>
                        <input type="text" id="add_tpl_fields" class="form-control rounded-lg text-sm font-mono" placeholder="Contoh: NAMA_USAHA,ALAMAT_USAHA,JENIS_DAGANGAN">
                      </div>
                    </div>
                  </div>
                  <div class="modal-footer bg-white p-4 flex justify-end gap-2 border-t border-slate-100">
                    <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" onclick="batalTambahTemplate()">Batal</button>
                    <button type="button" onclick="simpanTemplateBaru()" class="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                      <i class="fas fa-save"></i> Daftarkan Surat
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `;

          const container = document.getElementById('modalContainer');
          if (container) {
            container.innerHTML = modalHtml;
            $('#modalTambahTemplate').modal('show');
          }
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Memuat Klasifikasi', text: err.message });
        });
    }

    function simpanTemplateBaru() {
      const data = {
        kode: document.getElementById('add_tpl_kode').value.trim().toUpperCase(),
        jenis: document.getElementById('add_tpl_jenis').value.trim(),
        template_id: document.getElementById('add_tpl_id').value.trim(),
        fields: document.getElementById('add_tpl_fields').value.trim(),
        kode_nomor: document.getElementById('add_tpl_kode_nomor').value
      };

      if (!data.kode || !data.jenis || !data.template_id || !data.kode_nomor) {
        Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'Kode Surat, Nama Jenis Surat, Google Docs ID, and Klasifikasi Nomor wajib diisi.' });
        return;
      }

      Swal.fire({ title: 'Menyimpan konfigurasi...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('simpanTemplateSurat', data)
        .then(function () {
          Swal.close();
          tempUploadedTemplateId = null;
          $('#modalTambahTemplate').modal('hide');
          Swal.fire({ icon: 'success', title: 'Sukses', text: 'Template baru berhasil disimpan di database!', timer: 1500, showConfirmButton: false });
          renderPengaturanTemplates();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: err.message });
        });
    }

    function prosesUploadTemplateDocx(input) {
      const file = input.files[0];
      if (!file) return;

      if (!file.name.endsWith('.docx')) {
        Swal.fire({ icon: 'error', title: 'Format Salah', text: 'Hanya format Microsoft Word (.docx) yang diizinkan.' });
        input.value = '';
        document.getElementById('labelDocxSelected').innerText = 'Pilih file .docx Anda...';
        return;
      }

      document.getElementById('labelDocxSelected').innerText = file.name;
      const statusEl = document.getElementById('uploadStatusDocx');
      statusEl.style.display = 'block';
      statusEl.className = 'text-[11px] mt-2 font-semibold text-blue-600';
      statusEl.innerHTML = '<i class="fas fa-spinner fa-spin mr-1"></i> Sedang mengunggah & mengekstrak variabel, mohon tunggu...';

      const reader = new FileReader();
      reader.onload = function (e) {
        const base64Data = e.target.result;
        amankanPanggilanGAS('uploadAndConvertTemplate', base64Data, file.name)
          .then(function (result) {
            statusEl.className = 'text-[11px] mt-2 font-semibold text-emerald-600';
            statusEl.innerHTML = '<i class="fas fa-check-circle mr-1"></i> Konversi berhasil! ID Template terisi otomatis.';

            document.getElementById('add_tpl_id').value = result.docId;
            tempUploadedTemplateId = result.docId;

            if (result.customFields) {
              document.getElementById('add_tpl_fields').value = result.customFields;
              statusEl.innerHTML += `<br><i class="fas fa-magic text-amber-500 mr-1 mt-1"></i> ${result.customFields.split(',').length} parameter kustom otomatis diekstrak!`;
            }
          })
          .catch(function (err) {
            statusEl.className = 'text-[11px] mt-2 font-semibold text-red-600';
            statusEl.innerHTML = '<i class="fas fa-times-circle mr-1"></i> Gagal: ' + err.message;
            Swal.fire({ icon: 'error', title: 'Upload Gagal', text: err.message });
          });
      };
      reader.readAsDataURL(file);
    }

    function editTemplate(t) {
      amankanPanggilanGAS('getNomorSurat')
        .then(function (nomorSuratList) {
          let selectOptions = '<option value="">-- Hubungkan Klasifikasi Nomor --</option>';
          nomorSuratList.forEach(n => {
            const selected = n.kode.toString() === t.kode_nomor.toString() ? 'selected' : '';
            selectOptions += `<option value="${n.kode}" ${selected}>${n.kode} - ${n.jenis_surat}</option>`;
          });

          const modalHtml = `
            <div class="modal fade" id="modalEditTemplate" tabindex="-1" role="dialog" aria-hidden="true">
              <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
                <div class="modal-content overflow-hidden rounded-xl border-0 shadow-2xl">
                  <div class="modal-header bg-amber-500 text-white p-4">
                    <h5 class="modal-title font-bold text-base flex items-center gap-2">
                      <i class="fas fa-edit"></i>
                      <span>Perbarui Pengaturan Template</span>
                    </h5>
                    <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                      <span aria-hidden="true">&times;</span>
                    </button>
                  </div>
                  <div class="modal-body p-6 bg-slate-50">
                    <div class="row">
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Kode Surat (Kunci Utama - Tidak Dapat Diubah)</label>
                        <input type="text" id="edit_tpl_kode" class="form-control rounded-lg text-sm bg-slate-200 font-mono" value="${t.kode}" readonly>
                      </div>
                      <div class="col-md-6 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Nama / Jenis Dokumen Surat</label>
                        <input type="text" id="edit_tpl_jenis" class="form-control rounded-lg text-sm" value="${t.jenis}">
                      </div>
                      <div class="col-md-12 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Grup Klasifikasi Penomoran Surat (Relasi)</label>
                        <select id="edit_tpl_kode_nomor" class="form-control rounded-lg text-sm">
                          ${selectOptions}
                        </select>
                      </div>
                      <div class="col-md-12 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Google Docs Template ID</label>
                        <input type="text" id="edit_tpl_id" class="form-control rounded-lg text-sm font-mono" value="${t.template_id}">
                      </div>
                      <div class="col-md-12 form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Atribut Dinamis / Variabel Kustom (Pisahkan Koma)</label>
                        <input type="text" id="edit_tpl_fields" class="form-control rounded-lg text-sm font-mono" value="${t.fields || ''}">
                      </div>
                    </div>
                  </div>
                  <div class="modal-footer bg-white p-4 flex justify-end gap-2 border-t border-slate-100">
                    <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" data-dismiss="modal">Batal</button>
                    <button type="button" onclick="prosesUpdateTemplate()" class="bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                      <i class="fas fa-sync"></i> Perbarui Template
                    </button>
                  </div>
                </div>
              </div>
            </div>
          `;
          document.getElementById('modalContainer').innerHTML = modalHtml;
          $('#modalEditTemplate').modal('show');
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Memuat Klasifikasi', text: err.message });
        });
    }

    function prosesUpdateTemplate() {
      const data = {
        kode: document.getElementById('edit_tpl_kode').value,
        jenis: document.getElementById('edit_tpl_jenis').value.trim(),
        template_id: document.getElementById('edit_tpl_id').value.trim(),
        fields: document.getElementById('edit_tpl_fields').value.trim(),
        kode_nomor: document.getElementById('edit_tpl_kode_nomor').value
      };

      if (!data.jenis || !data.template_id || !data.kode_nomor) {
        Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'Nama Surat, Klasifikasi, and Google Docs ID wajib diisi.' });
        return;
      }

      Swal.fire({ title: 'Menyimpan konfigurasi...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('updateTemplateSurat', data)
        .then(function () {
          Swal.close();
          $('#modalEditTemplate').modal('hide');
          Swal.fire({ icon: 'success', title: 'Terperbarui', text: 'Konfigurasi jenis template surat berhasil diubah!', timer: 1500, showConfirmButton: false });
          renderPengaturanTemplates();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Memperbarui', text: err.message });
        });
    }

    function hapusTemplate(kode, templateId) {
      Swal.fire({
        title: 'Hapus Template ini?',
        text: 'Data registrasi akan dihapus, dan file Google Docs Template juga akan dimasukkan ke Kotak Sampah Drive.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Ya, Hapus Semua',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (result.isConfirmed) {
          Swal.fire({ title: 'Menghapus Data & File...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          amankanPanggilanGAS('hapusTemplateSurat', kode, templateId)
            .then(function () {
              Swal.close();
              Swal.fire({ icon: 'success', title: 'Dihapus', text: 'Data sistem and file Drive berhasil dibersihkan.', timer: 2000, showConfirmButton: false });
              renderPengaturanTemplates();
            })
            .catch(function (err) {
              Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: err.message });
            });
        }
      });
    }

    function modalTambahNomorSurat() {
      const modalHtml = `
        <div class="modal fade" id="modalTambahNomor" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered" role="document">
            <div class="modal-content overflow-hidden rounded-xl border-0 shadow-2xl">
              <div class="modal-header bg-blue-600 text-white p-4">
                <h5 class="modal-title font-bold text-base flex items-center gap-2">
                  <i class="fas fa-plus"></i>
                  <span>Tambah Klasifikasi Baru</span>
                </h5>
                <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-6 bg-slate-50">
                <div class="space-y-4">
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Kode Klasifikasi (Maks 15 Karakter)</label>
                    <input type="text" id="add_ns_kode" class="form-control rounded-lg text-sm font-mono" placeholder="Contoh: 400.10.02.02 atau 300.12.2">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Deskripsi / Nama Grup</label>
                    <input type="text" id="add_ns_jenis" class="form-control rounded-lg text-sm" placeholder="Contoh: Umum / Pengantar Nikah / SKCK">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Nomor Urut Awal / Terakhir</label>
                    <input type="number" id="add_ns_last" class="form-control rounded-lg text-sm font-mono" value="0" placeholder="0">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Format Nomor Surat</label>
                    <input type="text" id="add_ns_format" class="form-control rounded-lg text-sm font-mono" value="[KODE]/[NO]/Desa-Tgl/[TAHUN]" placeholder="Contoh: 400.10.02.02/[NO]/429.523.01/[TAHUN]">
                    <span class="text-[10px] text-slate-400 mt-1 block">Wajib menyertakan <code class="font-bold">[NO]</code> and <code class="font-bold">[TAHUN]</code>.</span>
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-white p-4 flex justify-end gap-2 border-t border-slate-100">
                <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" data-dismiss="modal">Batal</button>
                <button type="button" onclick="simpanNomorSuratBaru()" class="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                  <i class="fas fa-save"></i> Daftarkan
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.getElementById('modalContainer').innerHTML = modalHtml;
      $('#modalTambahNomor').modal('show');
    }

    function simpanNomorSuratBaru() {
      const data = {
        kode: document.getElementById('add_ns_kode').value.trim(),
        jenis_surat: document.getElementById('add_ns_jenis').value.trim(),
        last_number: document.getElementById('add_ns_last').value || 0,
        format: document.getElementById('add_ns_format').value.trim()
      };

      if (!data.kode || !data.jenis_surat || !data.format) {
        Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'Semua kolom klasifikasi wajib ditentukan.' });
        return;
      }

      if (!data.format.includes('[NO]')) {
        Swal.fire({ icon: 'warning', title: 'Format Salah', text: 'Format nomor surat wajib menyertakan tag [NO]' });
        return;
      }

      Swal.fire({ title: 'Menyimpan...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('simpanNomorSurat', data)
        .then(function () {
          Swal.close();
          $('#modalTambahNomor').modal('hide');
          Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Format Klasifikasi penomoran berhasil didaftarkan!', timer: 1500, showConfirmButton: false });
          renderPengaturanNomor();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: err.message });
        });
    }

    function editNomorSurat(n) {
      const modalHtml = `
        <div class="modal fade" id="modalEditNomor" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered" role="document">
            <div class="modal-content overflow-hidden rounded-xl border-0 shadow-2xl">
              <div class="modal-header bg-amber-500 text-white p-4">
                <h5 class="modal-title font-bold text-base flex items-center gap-2">
                  <i class="fas fa-edit"></i>
                  <span>Perbarui Format Nomor Surat</span>
                </h5>
                <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-6 bg-slate-50">
                <div class="space-y-4">
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Kode Klasifikasi (Tidak Dapat Diubah)</label>
                    <input type="text" id="edit_ns_kode" class="form-control rounded-lg text-sm bg-slate-200 font-mono" value="${n.kode}" readonly>
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Deskripsi / Nama Grup</label>
                    <input type="text" id="edit_ns_jenis" class="form-control rounded-lg text-sm" value="${n.jenis_surat}">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Nomor Urut Terakhir</label>
                    <input type="number" id="edit_ns_last" class="form-control rounded-lg text-sm font-mono" value="${n.last_number}">
                  </div>
                  <div class="form-group">
                    <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Format Nomor Surat</label>
                    <input type="text" id="edit_ns_format" class="form-control rounded-lg text-sm font-mono" value="${n.format}">
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-white p-4 flex justify-end gap-2 border-t border-slate-100">
                <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" data-dismiss="modal">Batal</button>
                <button type="button" onclick="prosesUpdateNomorSurat()" class="bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                  <i class="fas fa-sync"></i> Perbarui
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.getElementById('modalContainer').innerHTML = modalHtml;
      $('#modalEditNomor').modal('show');
    }

    function prosesUpdateNomorSurat() {
      const data = {
        kode: document.getElementById('edit_ns_kode').value,
        jenis_surat: document.getElementById('edit_ns_jenis').value.trim(),
        last_number: document.getElementById('edit_ns_last').value || 0,
        format: document.getElementById('edit_ns_format').value.trim()
      };

      if (!data.jenis_surat || !data.format) {
        Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'Deskripsi dan Format penomoran wajib ditentukan.' });
        return;
      }

      if (!data.format.includes('[NO]')) {
        Swal.fire({ icon: 'warning', title: 'Format Salah', text: 'Format nomor surat wajib menyertakan tag [NO]' });
        return;
      }

      Swal.fire({ title: 'Memperbarui...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('updateNomorSurat', data)
        .then(function () {
          Swal.close();
          $('#modalEditNomor').modal('hide');
          Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Klasifikasi penomoran berhasil diperbarui!', timer: 1500, showConfirmButton: false });
          renderPengaturanNomor();
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
        });
    }

    function hapusNomorSurat(kode) {
      Swal.fire({
        title: 'Hapus Format Klasifikasi ini?',
        text: 'Menghapus klasifikasi dapat memutus urutan penomoran surat yang menginduk ke kode ini.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Ya, Hapus Klasifikasi',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (result.isConfirmed) {
          Swal.fire({ title: 'Menghapus...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          amankanPanggilanGAS('hapusNomorSurat', kode)
            .then(function () {
              Swal.close();
              Swal.fire({ icon: 'success', title: 'Dihapus', text: 'Klasifikasi penomoran berhasil dihapus.', timer: 1500, showConfirmButton: false });
              renderPengaturanNomor();
            })
            .catch(function (err) {
              Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: err.message });
            });
        }
      });
    }

    // Inisialisasi basis data simulasi TTE Pejabat di LocalStorage jika belum ada
    if (!localStorage.getItem('mock_tte_pejabat')) {
      localStorage.setItem('mock_tte_pejabat', JSON.stringify([
        { "nama": "H. Mulyadi, S.Sos.", "jabatan": "Kepala Desa Tegalsari", "nip": "197508122003121002", "email": "mulyadi.kades@banyuwangikab.go.id", "status_tte": "Aktif (BSrE)", "tanggal": "12 April 2026" },
        { "nama": "Rian Hermawan", "jabatan": "Sekretaris Desa", "nip": "198211052010011003", "email": "rian.hermawan@banyuwangikab.go.id", "status_tte": "Menunggu Token", "tanggal": "02 Juni 2026" },
        { "nama": "Siti Aminah", "jabatan": "Kaur Keuangan", "nip": "-", "email": "siti.aminah@banyuwangikab.go.id", "status_tte": "Belum Terdaftar", "tanggal": "-" }
      ]));
    }

    function loadRegisterTTE() {
      setActiveNav('nav-tte');

      document.getElementById('content').innerHTML = `
        <div class="fade-in space-y-6 pb-8">
          <!-- Header Modul -->
          <div class="card flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div class="flex items-center gap-4">
              <div class="bg-cyan-100 text-cyan-600 p-3 rounded-xl flex items-center justify-center shrink-0">
                <i class="fas fa-fingerprint text-2xl"></i>
              </div>
              <div>
                <h1 class="text-xl font-extrabold text-slate-900 tracking-tight m-0">Registrasi & Pengesahan TTE Mandiri</h1>
                <p class="text-xs text-slate-500 mt-0.5 mb-0">Integrasi Layanan Sertifikasi Tanda Tangan Elektronik BSrE melalui Portal Mandiri Desa Tegalsari.</p>
              </div>
            </div>
            
            <a href="https://sikawan.banyuwangikab.go.id/masuk" target="_blank" rel="noopener noreferrer" class="group bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white hover:text-white font-bold text-xs py-2.5 px-5 rounded-xl shadow-lg shadow-cyan-600/20 hover:shadow-xl hover:shadow-cyan-600/35 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all duration-300 flex items-center gap-2 no-underline hover:no-underline">
              <i class="fas fa-external-link-alt text-[10px] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-200"></i>
              <span class="tracking-wide">Buka Portal Resmi SIKAWAN</span>
            </a>
          </div>

          <!-- TAB SUB-MODUL TTE -->
          <div class="card flex border border-slate-200 bg-white rounded-2xl p-2 shadow-sm gap-2">
            <button id="tab-tte-antrean" onclick="gantiSubTabTte('antrean')" class="flex-1 md:flex-initial py-2.5 px-5 text-center font-bold text-xs rounded-xl bg-cyan-600 text-white shadow-sm transition-all">
              <i class="fas fa-tasks mr-1.5"></i> Antrean & Approval TTE Dokumen
            </button>
            <button id="tab-tte-pejabat" onclick="gantiSubTabTte('pejabat')" class="flex-1 md:flex-initial py-2.5 px-5 text-center font-bold text-xs rounded-xl text-slate-500 hover:text-cyan-600 hover:bg-slate-50 transition-all">
              <i class="fas fa-users-cog mr-1.5"></i> Profil & Registrasi Akun Pejabat
            </button>
          </div>

          <!-- SUB-TAB 1: ANTREAN SURAT MENUNGGU TTE (UTAMA) -->
          <div id="subtab-tte-antrean-section" class="space-y-6 fade-in">
            <!-- PANDUAN AKTIVASI SMART WEBHOOK APPROVAL -->
            <div class="bg-gradient-to-r from-cyan-50/90 to-blue-50/90 border border-cyan-200 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row gap-4 text-xs text-slate-700 leading-relaxed fade-in">
              <div class="bg-cyan-600 text-white w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                <i class="fas fa-bolt text-lg"></i>
              </div>
              <div class="space-y-1">
                <strong class="block text-sm font-extrabold text-slate-900">Fitur Smart Approval: TTE Otomatis via Balasan WhatsApp "YA"</strong>
                <p class="text-slate-600 m-0">Saat Anda menekan tombol <strong class="text-green-600 font-bold"><i class="fab fa-whatsapp"></i> WA Notif</strong>, pejabat berwenang akan otomatis menerima notifikasi yang memuat rincian dan tautan dokumen draf PDF. Pejabat cukup membalas chat tersebut dengan mengetik kata <strong class="bg-white border border-cyan-300 px-1.5 py-0.5 rounded font-mono font-bold text-cyan-700">YA</strong> dari ponsel mereka, maka sistem secara otomatis langsung mengesahkan dokumen (TTE), membubuhkan QR Code, dan mengirimkan file final ke warga pemohon.</p>
                <div class="mt-3 pt-2 border-t border-cyan-200/60 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px]">
                  <span class="font-bold text-slate-800"><i class="fas fa-cog text-cyan-600"></i> Cara Mengaktifkan Webhook:</span>
                  <span>1. Klik menu <strong>Deploy</strong> -> <strong>New Deployment</strong> di editor GAS.</span>
                  <span>2. Pilih tipe <strong>Web App</strong>, ubah aksesnya menjadi <strong>Anyone</strong>, lalu salin URL Web App yang terbit.</span>
                  <span>3. Tempel URL tersebut pada kolom <strong>Webhook URL</strong> di Dashboard Device Fonnte Anda.</span>
                </div>
              </div>
            </div>

            <div class="card bg-white rounded-2xl border border-slate-200 shadow-sm p-0 overflow-hidden">
              <div class="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 py-4 px-6">
                <div>
                  <div class="flex items-center gap-2">
                    <h3 class="font-bold text-sm text-slate-800 m-0">Antrean Surat Menunggu Tanda Tangan</h3>
                    <span id="badgeTotalAntreanTte" class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-cyan-100 text-cyan-800 uppercase tracking-wider">0 Dokumen</span>
                  </div>
                  <p class="text-xs text-slate-500 mt-0.5 mb-0">Kirim notifikasi persetujuan WA ke Pejabat yang berwenang, lalu lakukan pengesahan (Maks. 10 data per halaman).</p>
                </div>
                <div class="flex items-center gap-2 w-full md:w-auto">
                  <div class="relative flex-grow md:w-64">
                    <span class="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
                      <i class="fas fa-search text-xs"></i>
                    </span>
                    <input type="text" id="searchAntreanTte" onkeyup="filterAntreanTte()" class="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:border-blue-500 transition-all" placeholder="Cari Pemohon, NIK, atau Nomor...">
                  </div>
                  <button onclick="loadAntreanTteTable(true)" class="bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-600 font-semibold text-xs py-2 px-3.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0">
                    <i class="fas fa-sync-alt"></i>
                    <span class="hidden sm:inline">Refresh</span>
                  </button>
                </div>
              </div>

              <div class="w-full overflow-x-auto">
                <table class="table table-fit min-w-full text-left border-collapse">
                  <thead class="bg-slate-50 border-b border-slate-100 text-slate-600 text-[10px] font-bold uppercase tracking-wider">
                    <tr>
                      <th class="text-center w-10">No</th>
                      <th>Pemohon, NIK & Tanggal</th>
                      <th>Jenis & Nomor Dokumen</th>
                      <th>Pejabat Pengesah</th>
                      <th class="text-center">Status TTE</th>
                      <th class="text-center">Aksi Pengesahan</th>
                    </tr>
                  </thead>
                  <tbody id="tbodyAntreanTTE" class="divide-y divide-slate-100 text-xs text-slate-700">
                    <tr>
                      <td colspan="6" class="text-center py-8 text-slate-400">
                        <div class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-cyan-600 mb-2"></div>
                        <p>Memuat antrean draf surat...</p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div id="paginationAntreanTte" class="py-4 px-6 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-3 bg-slate-50/50"></div>
            </div>
          </div>

          <!-- SUB-TAB 2: REGISTRASI & PROFIL PEJABAT -->
          <div id="subtab-tte-pejabat-section" class="space-y-6 fade-in" style="display: none;">
            <!-- Grid Konten Utama -->
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              <!-- KOLOM KIRI: FORM REGISTRASI MANDIRI (Step-by-Step Wizard) -->
              <div class="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
                <div class="bg-slate-50 border-b border-slate-100 p-5">
                  <h3 class="font-bold text-sm text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <i class="fas fa-file-signature text-cyan-600"></i>
                    <span>Formulir Pengajuan Sertifikat TTE Mandiri</span>
                  </h3>
                </div>
                
                <div class="p-6 flex-grow space-y-4">
                  <div class="bg-cyan-50/70 border border-cyan-100 p-4 rounded-xl text-xs text-cyan-800 leading-relaxed">
                    <i class="fas fa-info-circle mr-1 text-sm"></i>
                    <span>Formulir ini digunakan untuk mengajukan sertifikasi tanda tangan digital bagi perangkat desa baru ke Dinas Kominfo & BSrE Kabupaten Banyuwangi.</span>
                  </div>

                  <!-- Step 1: Informasi Pejabat -->
                  <div class="space-y-3">
                    <h4 class="text-xs font-bold text-slate-500 uppercase tracking-wider">Langkah 1: Identitas Pejabat Pemohon</h4>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div class="form-group mb-0">
                        <label class="text-[10px] font-bold text-slate-600 uppercase mb-1 block">Nama Lengkap & Gelar</label>
                        <input type="text" id="reg_tte_nama" class="form-control rounded-lg text-xs" placeholder="Contoh: H. Mulyadi, S.Sos.">
                      </div>
                      <div class="form-group mb-0">
                        <label class="text-[10px] font-bold text-slate-600 uppercase mb-1 block">NIP / NIAP (PNS/Perangkat)</label>
                        <input type="text" id="reg_tte_nip" class="form-control rounded-lg text-xs" placeholder="Contoh: 19750812XXXXXXXXXX atau -">
                      </div>
                      <div class="form-group mb-0">
                        <label class="text-[10px] font-bold text-slate-600 uppercase mb-1 block">Jabatan Pemerintahan</label>
                        <input type="text" id="reg_tte_jabatan" class="form-control rounded-lg text-xs" placeholder="Contoh: Kaur Keuangan / Sekdes">
                      </div>
                      <div class="form-group mb-0">
                        <label class="text-[10px] font-bold text-slate-600 uppercase mb-1 block">Email Resmi Dinas / Instansi</label>
                        <input type="email" id="reg_tte_email" class="form-control rounded-lg text-xs" placeholder="username@banyuwangikab.go.id">
                      </div>
                    </div>
                  </div>

                  <hr class="border-slate-100">

                  <!-- Step 2: Upload Berkas SIKAWAN -->
                  <div class="space-y-3">
                    <h4 class="text-xs font-bold text-slate-500 uppercase tracking-wider">Langkah 2: Kelengkapan Berkas Administrasi (Scan PDF)</h4>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div class="form-group mb-0">
                        <label class="text-[10px] font-bold text-slate-600 uppercase mb-1 block">Scan KTP & SK Jabatan (Max 2MB)</label>
                        <div class="custom-file">
                          <input type="file" class="custom-file-input" id="reg_tte_file_sk" accept="application/pdf" onchange="document.getElementById('lbl_sk_tte').innerText = this.files[0].name">
                          <label class="custom-file-label text-[11px] text-slate-400" id="lbl_sk_tte" for="reg_tte_file_sk">Pilih Berkas SK...</label>
                        </div>
                      </div>
                      <div class="form-group mb-0">
                        <label class="text-[10px] font-bold text-slate-600 uppercase mb-1 block">Surat Rekomendasi Camat (Max 2MB)</label>
                        <div class="custom-file">
                          <input type="file" class="custom-file-input" id="reg_tte_file_rek" accept="application/pdf" onchange="document.getElementById('lbl_rek_tte').innerText = this.files[0].name">
                          <label class="custom-file-label text-[11px] text-slate-400" id="lbl_rek_tte" for="reg_tte_file_rek">Pilih Berkas Rekomendasi...</label>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="pt-4 border-t border-slate-100 flex justify-end">
                    <button onclick="prosesAjukanTTEMandiri()" class="bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs py-2.5 px-6 rounded-lg shadow-md shadow-cyan-600/10 transition-colors flex items-center gap-2">
                      <i class="fas fa-paper-plane"></i>
                      <span>Kirim Pengajuan TTE Mandiri</span>
                    </button>
                  </div>
                </div>
              </div>

              <!-- KOLOM KANAN: ALUR PROSES INTEGRASI (Visual Timeline) -->
              <div class="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
                <div>
                  <h3 class="font-bold text-sm text-slate-800 uppercase tracking-wider flex items-center gap-2 mb-1">
                    <i class="fas fa-project-diagram text-cyan-600"></i>
                    <span>Alur Verifikasi SIKAWAN - BSrE</span>
                  </h3>
                  <p class="text-[11px] text-slate-400">Tahapan wajib dari registrasi berkas hingga sertifikat tanda tangan aktif.</p>
                </div>

                <!-- Vertical Timeline Stepper -->
                <div class="relative pl-6 space-y-6 before:content-[''] before:absolute before:left-[11px] before:top-1.5 before:bottom-1.5 before:w-[2px] before:bg-slate-200">
                  
                  <!-- Step 1 -->
                  <div class="relative">
                    <div class="absolute -left-[20px] top-0 w-[11px] h-[11px] rounded-full bg-cyan-600 ring-4 ring-cyan-100 flex items-center justify-center"></div>
                    <h4 class="text-xs font-bold text-slate-800">1. Pengajuan Mandiri (Operator Desa)</h4>
                    <p class="text-[11px] text-slate-500 mt-1">Mengunggah identitas pejabat desa, SK Pengangkatan, Surat Rekomendasi Camat, dan Email Dinas ke sistem.</p>
                  </div>

                  <!-- Step 2 -->
                  <div class="relative">
                    <div class="absolute -left-[20px] top-0 w-[11px] h-[11px] rounded-full bg-slate-300 ring-4 ring-slate-100 flex items-center justify-center"></div>
                    <h4 class="text-xs font-bold text-slate-800">2. Verifikasi Dinas PMD & Kominfo</h4>
                    <p class="text-[11px] text-slate-500 mt-1">Tim verifikator mengevaluasi validitas keaslian dokumen kependudukan, masa aktif SK, dan kesesuaian administrasi.</p>
                  </div>

                  <!-- Step 3 -->
                  <div class="relative">
                    <div class="absolute -left-[20px] top-0 w-[11px] h-[11px] rounded-full bg-slate-300 ring-4 ring-slate-100 flex items-center justify-center"></div>
                    <h4 class="text-xs font-bold text-slate-800">3. Email Aktivasi & E-KYC (BSrE)</h4>
                    <p class="text-[11px] text-slate-500 mt-1">BSrE mengirim tautan aktivasi mandiri ke email dinas terdaftar untuk verifikasi wajah (E-KYC) & pembuatan passphrase/PIN.</p>
                  </div>

                  <!-- Step 4 -->
                  <div class="relative">
                    <div class="absolute -left-[20px] top-0 w-[11px] h-[11px] rounded-full bg-slate-300 ring-4 ring-slate-100 flex items-center justify-center"></div>
                    <h4 class="text-xs font-bold text-slate-800">4. Penerbitan & E-Surat Siap Digunakan</h4>
                    <p class="text-[11px] text-slate-500 mt-1">Sertifikat digital BSrE terbit dan langsung diintegrasikan dengan aplikasi E-Surat untuk mengesahkan draf PDF surat.</p>
                  </div>
                </div>
              </div>
            </div>

            <!-- BAGIAN BAWAH: STATUS PENGAJUAN PEJABAT (Tabel Status) -->
            <div class="card bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div class="bg-slate-50 border-b border-slate-100 p-5 flex justify-between items-center">
                <h3 class="font-bold text-sm text-slate-800 uppercase tracking-wider flex items-center gap-2 m-0">
                  <i class="fas fa-list-alt text-cyan-600"></i>
                  <span>Status Registrasi & Aktivasi TTE Pejabat Tegalsari</span>
                </h3>
                <span class="text-[10px] bg-cyan-100 text-cyan-800 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">Daftar Pejabat</span>
              </div>

              <div class="w-full overflow-x-auto">
                <table class="table table-fit min-w-full text-left border-collapse mb-0">
                  <thead class="bg-slate-50 border-b border-slate-100 text-slate-600 text-[10px] font-bold uppercase tracking-wider">
                    <tr>
                      <th class="text-center w-10">No</th>
                      <th>Nama Pejabat & NIP / NIAP</th>
                      <th>Jabatan & Email Dinas</th>
                      <th class="text-center">Status BSrE</th>
                      <th class="text-center">Aksi Mandiri</th>
                    </tr>
                  </thead>
                  <tbody id="tbodyTTEPejabat" class="divide-y divide-slate-100 text-xs text-slate-700">
                    <!-- Data diisi oleh JS -->
                  </tbody>
                </table>
              </div>

              <div id="paginationTtePejabat" class="py-4 px-6 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-3 bg-slate-50/50"></div>
            </div>
          </div>
        </div>
      `;
      loadAntreanTteTable();
      renderTTEPejabatTable();
    }

    function gantiSubTabTte(tab) {
      const btnAntrean = document.getElementById('tab-tte-antrean');
      const btnPejabat = document.getElementById('tab-tte-pejabat');
      const secAntrean = document.getElementById('subtab-tte-antrean-section');
      const secPejabat = document.getElementById('subtab-tte-pejabat-section');

      if (tab === 'antrean') {
        btnAntrean.className = "flex-1 md:flex-initial py-2.5 px-5 text-center font-bold text-xs rounded-lg bg-cyan-600 text-white shadow-sm transition-all";
        btnPejabat.className = "flex-1 md:flex-initial py-2.5 px-5 text-center font-bold text-xs rounded-lg text-slate-500 hover:text-cyan-600 hover:bg-slate-50 transition-all";
        secAntrean.style.display = 'block';
        secPejabat.style.display = 'none';
        trigger3DPageFlip(secAntrean, 'prev');
        loadAntreanTteTable();
      } else {
        btnPejabat.className = "flex-1 md:flex-initial py-2.5 px-5 text-center font-bold text-xs rounded-lg bg-cyan-600 text-white shadow-sm transition-all";
        btnAntrean.className = "flex-1 md:flex-initial py-2.5 px-5 text-center font-bold text-xs rounded-lg text-slate-500 hover:text-cyan-600 hover:bg-slate-50 transition-all";
        secPejabat.style.display = 'block';
        secAntrean.style.display = 'none';
        trigger3DPageFlip(secPejabat, 'next');
        renderTTEPejabatTable();
      }
    }

    let dataAntreanTteGlobal = [];
    let dataAntreanTteFiltered = [];
    let dataPejabatTteRef = [];
    let currentAntreanTtePage = 1;
    const perPageAntreanTte = 10;

    function loadAntreanTteTable(forceRefresh = false) {
      if (forceRefresh) {
        API_CACHE.invalidateQuery('getSuratSelesai');
        API_CACHE.invalidateQuery('getSuratSelesaiCount');
        API_CACHE.invalidateQuery('getPejabat');
      }
      currentAntreanTtePage = 1;
      const tbody = document.getElementById('tbodyAntreanTTE');
      if (!tbody) return;
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="text-center py-8 text-slate-400">
            <div class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-cyan-600 mb-2"></div>
            <p>Menghubungkan ke arsip draf surat...</p>
          </td>
        </tr>
      `;

      Promise.all([
        amankanPanggilanGAS('getSuratSelesai'),
        amankanPanggilanGAS('getPejabat')
      ])
        .then(([suratList, pejabatList]) => {
          dataAntreanTteGlobal = Array.isArray(suratList) ? suratList : [];
          dataAntreanTteFiltered = dataAntreanTteGlobal;
          dataPejabatTteRef = Array.isArray(pejabatList) ? pejabatList : [];

          const badgeTotal = document.getElementById('badgeTotalAntreanTte');
          if (badgeTotal) badgeTotal.innerText = `${dataAntreanTteGlobal.length} Dokumen`;

          tampilAntreanTte(dataAntreanTteFiltered);
        })
        .catch(err => {
          tbody.innerHTML = `
          <tr>
            <td colspan="6" class="text-center py-8 text-red-500 font-semibold">Gagal memuat antrean: ${err.message}</td>
          </tr>
        `;
        });
    }

    function filterAntreanTte() {
      const input = document.getElementById('searchAntreanTte');
      const query = input ? input.value.toLowerCase().trim() : '';
      dataAntreanTteFiltered = dataAntreanTteGlobal.filter(s => {
        return (s.nama && s.nama.toLowerCase().includes(query)) ||
               (s.nik && s.nik.toLowerCase().includes(query)) ||
               (s.jenis && s.jenis.toLowerCase().includes(query)) ||
               (s.nomor && s.nomor.toLowerCase().includes(query));
      });
      currentAntreanTtePage = 1;
      tampilAntreanTte(dataAntreanTteFiltered);
    }

    function gantiHalamanAntreanTte(page) {
      currentAntreanTtePage = page;
      tampilAntreanTte(dataAntreanTteFiltered);
    }

    function tampilAntreanTte(suratList) {
      const tbody = document.getElementById('tbodyAntreanTTE');
      if (!tbody) return;

      if (!Array.isArray(suratList) || suratList.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" class="text-center py-10 text-slate-400">
              <i class="fas fa-folder-open text-3xl mb-3 block text-slate-300"></i>
              <span>Tidak ada draf pengeluaran surat yang membutuhkan tanda tangan digital saat ini.</span>
            </td>
          </tr>
        `;
        const pag = document.getElementById('paginationAntreanTte');
        if (pag) pag.innerHTML = '';
        return;
      }

      const reversedData = suratList.slice().reverse();
      const totalPage = Math.ceil(reversedData.length / perPageAntreanTte) || 1;
      if (currentAntreanTtePage > totalPage) currentAntreanTtePage = totalPage;
      if (currentAntreanTtePage < 1) currentAntreanTtePage = 1;

      const start = (currentAntreanTtePage - 1) * perPageAntreanTte;
      const end = start + perPageAntreanTte;
      const pageData = reversedData.slice(start, end);

      let html = '';
      pageData.forEach((s, i) => {
        const indexNo = start + i + 1;
        const pejabatPengesah = dataPejabatTteRef.find(p => p.kode === s.pejabat_kode) || dataPejabatTteRef[0] || { nama: 'Kepala Desa', jabatan: 'KEPALA DESA', kontak: '' };

        let badgeStatus = '';
        let aksiTte = '';

        if (s.tte_status === "Sudah TTE") {
          badgeStatus = `
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase">
              <i class="fas fa-check-circle"></i> TTE Aktif
            </span>
          `;
          aksiTte = `
            <div class="inline-flex items-center gap-1.5 justify-center flex-nowrap">
              <a href="${s.file}" target="_blank" class="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-bold px-2.5 py-1.5 text-[10.5px] rounded-lg transition-colors inline-flex items-center gap-1">
                <i class="fas fa-file-pdf"></i> PDF
              </a>
              <span class="text-[10.5px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg font-bold inline-flex items-center gap-1">
                <i class="fas fa-fingerprint text-emerald-500"></i> QR Sealed
              </span>
            </div>
          `;
        } else {
          badgeStatus = `
            <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">
              <i class="fas fa-clock"></i> Belum TTE
            </span>
          `;
          aksiTte = `
            <div class="inline-flex items-center gap-1.5 justify-center flex-nowrap">
              <button onclick="kirimNotifTteKePejabat('${escJS(s.nomor)}', '${escJS(pejabatPengesah.nama)}', '${escJS(pejabatPengesah.kontak)}', '${escJS(s.jenis)}', '${escJS(s.nama)}')" class="bg-green-600 hover:bg-green-700 text-white font-bold px-2.5 py-1.5 text-[10.5px] rounded-lg transition-colors inline-flex items-center justify-center gap-1 shadow-sm">
                <i class="fab fa-whatsapp"></i> WA Notif
              </button>
              <button onclick="bukaSimulasiHpPejabat('${escJS(s.nomor)}', '${escJS(pejabatPengesah.nama)}', '${escJS(pejabatPengesah.kontak)}', '${escJS(s.jenis)}', '${escJS(s.nama)}')" class="bg-cyan-600 hover:bg-cyan-700 text-white font-bold px-2.5 py-1.5 text-[10.5px] rounded-lg transition-colors inline-flex items-center justify-center gap-1 shadow-sm" title="Buka Simulator Handphone Pejabat">
                <i class="fas fa-mobile-alt"></i> Simulasi HP
              </button>
            </div>
          `;
        }

        html += `
          <tr class="hover:bg-slate-50/70 transition-colors">
            <td class="text-center font-medium text-slate-400 nowrap-cell">${indexNo}</td>
            <td>
              <div class="font-bold text-slate-900 text-xs">${s.nama}</div>
              <div class="text-[11px] text-slate-500 font-mono font-semibold mt-0.5">NIK: ${s.nik}</div>
              <div class="text-[10.5px] text-slate-500 mt-1 flex items-center gap-1">
                <i class="far fa-calendar-alt text-cyan-600"></i>
                <span>${s.tanggal}</span>
              </div>
            </td>
            <td>
              <div>
                <span class="inline-flex items-center bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border border-blue-200/80">${s.jenis}</span>
              </div>
              <div class="text-[11px] text-slate-500 font-mono font-semibold mt-1">No: ${s.nomor}</div>
            </td>
            <td>
              <div class="font-bold text-slate-800 text-xs">${pejabatPengesah.nama}</div>
              <div class="text-[10px] text-cyan-600 font-bold uppercase mt-0.5">${pejabatPengesah.jabatan}</div>
            </td>
            <td class="text-center nowrap-cell">${badgeStatus}</td>
            <td class="text-center nowrap-cell">${aksiTte}</td>
          </tr>
        `;
      });
      tbody.innerHTML = html;
      buatPaginationAntreanTte(reversedData.length);
    }

    function buatPaginationAntreanTte(totalData) {
      const pagElement = document.getElementById('paginationAntreanTte');
      if (!pagElement) return;

      const totalPage = Math.ceil(totalData / perPageAntreanTte) || 1;
      const startItem = totalData === 0 ? 0 : (currentAntreanTtePage - 1) * perPageAntreanTte + 1;
      const endItem = Math.min(currentAntreanTtePage * perPageAntreanTte, totalData);

      pagElement.innerHTML = `
        <span class="text-xs text-slate-500 font-medium">
          Menampilkan <strong class="text-slate-800">${startItem}–${endItem}</strong> dari <strong class="text-slate-800">${totalData}</strong> Dokumen (Halaman <strong class="text-slate-800">${currentAntreanTtePage}</strong> dari <strong class="text-slate-800">${totalPage}</strong>)
        </span>
        <div class="flex gap-1.5">
          <button class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1" ${currentAntreanTtePage === 1 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalamanAntreanTte(${currentAntreanTtePage - 1})">
            <i class="fas fa-chevron-left text-[10px]"></i>
            <span>Sebelumnya</span>
          </button>
          <button class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1" ${currentAntreanTtePage === totalPage ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalamanAntreanTte(${currentAntreanTtePage + 1})">
            <span>Selanjutnya (Next)</span>
            <i class="fas fa-chevron-right text-[10px]"></i>
          </button>
        </div>
      `;
    }

    function kirimNotifTteKePejabat(nomorSurat, namaPejabat, kontakPejabat, jenisSurat, namaWarga) {
      if (!kontakPejabat || kontakPejabat === 'undefined' || kontakPejabat.trim() === '' || kontakPejabat === '-') {
        Swal.fire({
          icon: 'error',
          title: 'Nomor WA Tidak Ditemukan',
          html: `<div class="text-left text-xs space-y-2">
            <p>Pejabat <b>${namaPejabat}</b> belum memiliki nomor WhatsApp yang terdaftar di sistem.</p>
            <p class="font-semibold text-slate-700">Cara Mengatasi:</p>
            <ol class="list-decimal pl-4 space-y-1 text-slate-600">
              <li>Buka Google Spreadsheet proyek Anda.</li>
              <li>Pilih sheet bernama <b>"Pejabat"</b>.</li>
              <li>Buat <b>Kolom F (Kolom ke-6)</b> dengan judul baris pertama: <b>KONTAK</b>.</li>
              <li>Tulis nomor WhatsApp pejabat tersebut di bawahnya (Contoh: <code class="bg-slate-100 p-0.5 rounded font-mono">082251102016</code>).</li>
            </ol>
          </div>`,
          confirmButtonColor: '#0891b2'
        });
        return;
      }

      Swal.fire({
        title: 'Kirim Notifikasi WA?',
        text: `Kirim pesan pengajuan TTE surat kepada ${namaPejabat} (${kontakPejabat}) via Fonnte?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#16a34a',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Kirim WhatsApp',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (result.isConfirmed) {
          Swal.fire({ title: 'Mengirimkan pesan WA...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

          amankanPanggilanGAS('kirimWaPejabat', nomorSurat, namaPejabat, kontakPejabat, jenisSurat, namaWarga)
            .then(() => {
              Swal.close();
              Swal.fire({
                icon: 'success',
                title: 'Notifikasi Terkirim!',
                text: `Instruksi tanda tangan digital berhasil dilarungkan ke WA ${namaPejabat}.`,
                timer: 2000,
                showConfirmButton: false
              });
            })
            .catch(err => {
              Swal.close();
              Swal.fire({ icon: 'error', title: 'Gagal Kirim', text: err.message });
            });
        }
      });
    }

    function bukaSimulasiHpPejabat(nomorSurat, namaPejabat, kontakPejabat, jenisSurat, namaWarga) {
      const container = document.getElementById('modalContainer');

      const phoneHtml = `
        <div id="simulasiHpModal" class="modal fade" tabindex="-1" role="dialog" aria-hidden="true" style="z-index: 1050;">
          <div class="modal-dialog modal-dialog-centered flex items-center justify-center m-0 min-h-full" role="document" style="max-width: 100%;">
            <div class="modal-content border-0 bg-transparent shadow-none w-auto">
              <div class="relative bg-black w-[350px] h-[680px] rounded-[50px] shadow-[0_0_50px_rgba(0,0,0,0.8)] border-[12px] border-slate-800 overflow-hidden flex flex-col fade-in">
                <!-- Notch Handphone -->
                <div class="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-slate-800 rounded-b-2xl z-50 flex items-center justify-center">
                  <div class="w-12 h-1 bg-slate-700 rounded-full mb-1"></div>
                </div>

                <!-- LAYAR UTAMA (Aplikasi WhatsApp Mockup) -->
                <div id="hpScreenContainer" class="w-full h-full bg-slate-100 flex flex-col pt-6 relative select-none">
                  
                  <!-- Screen 1: Chat WhatsApp -->
                  <div id="screenWaChat" class="flex flex-col h-full w-full">
                    <!-- Header Chat WA -->
                    <div class="bg-[#075e54] text-white p-3 flex items-center gap-2.5 shadow-md">
                      <i class="fas fa-arrow-left text-xs cursor-pointer" onclick="tutupSimulasiHpPejabat()"></i>
                      <img src="https://ui-avatars.com/api/?name=${namaPejabat.replace(/\s+/g, '+')}&background=0D8ABC&color=fff&rounded=true" class="w-7 h-7 rounded-full shadow border border-white/20" alt="Avatar">
                      <div class="leading-tight flex-1">
                        <h5 class="text-xs font-bold truncate">${namaPejabat}</h5>
                        <span class="text-[9px] text-emerald-200">Online</span>
                      </div>
                      <div class="flex gap-3 text-xs">
                        <i class="fas fa-video"></i>
                        <i class="fas fa-phone"></i>
                        <i class="fas fa-ellipsis-v"></i>
                      </div>
                    </div>

                    <!-- Chat Wallpaper & Messages Area -->
                    <div class="flex-grow p-3 space-y-3 overflow-y-auto flex flex-col justify-end bg-[#ece5dd] pb-14">
                      <!-- Tanggal Chat -->
                      <div class="mx-auto bg-white/70 text-slate-500 text-[8px] font-bold uppercase py-0.5 px-2 rounded-md shadow-sm">Hari Ini</div>
                      
                      <!-- Balon Chat Pesan Pengajuan -->
                      <div class="bg-white rounded-xl rounded-tl-none p-3 shadow-sm max-w-[85%] self-start border border-slate-200">
                        <h6 class="text-[10px] font-bold text-cyan-700 uppercase tracking-wide mb-1 flex items-center gap-1">
                          <i class="fas fa-file-alt"></i> E-Surat Desa Tegalsari
                        </h6>
                        <p class="text-[10px] text-slate-800 leading-normal">
                          Yth. Bapak/Ibu *${namaPejabat}*,<br><br>
                          Mohon tinjau & sahkan permohonan surat warga berikut:<br>
                          • *Surat:* ${jenisSurat}<br>
                          • *Nomor:* ${nomorSurat}<br>
                          • *Warga:* ${namaWarga}
                        </p>
                        
                        <!-- Link Persetujuan di Dalam WA -->
                        <div class="mt-3 pt-2.5 border-t border-slate-100">
                          <button onclick="navigasiSikawanApprove('${escJS(nomorSurat)}', '${escJS(namaPejabat)}', '${escJS(jenisSurat)}', '${escJS(namaWarga)}')" class="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-[10px] py-2 px-3 rounded-lg shadow transition-colors flex items-center justify-center gap-1.5">
                            <i class="fas fa-link"></i>
                            <span>👉 BUKA LINK SIKAWAN</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <!-- Footer Input WA -->
                    <div class="absolute bottom-0 left-0 right-0 p-2 bg-slate-200 flex items-center gap-2">
                      <div class="flex-grow bg-white rounded-full py-1 px-3 flex items-center gap-2 shadow-sm border border-slate-200">
                        <i class="far fa-smile text-slate-400 text-xs"></i>
                        <input type="text" readonly class="w-full text-[10px] bg-transparent border-0 focus:outline-none" placeholder="Ketik pesan...">
                        <i class="fas fa-paperclip text-slate-400 text-xs"></i>
                      </div>
                      <div class="w-8 h-8 rounded-full bg-[#075e54] text-white flex items-center justify-center shadow-md">
                        <i class="fas fa-microphone text-xs"></i>
                      </div>
                    </div>
                  </div>

                  <!-- Screen 2: Portal SIKAWAN - Konfirmasi BSrE -->
                  <div id="screenSikawanApprove" class="flex flex-col h-full w-full bg-slate-50" style="display: none;">
                    <!-- Header SIKAWAN -->
                    <div class="bg-slate-900 text-white p-3 flex items-center gap-2 shadow border-b border-cyan-500/20">
                      <i class="fas fa-chevron-left text-xs cursor-pointer" onclick="kembaliKeWaChat()"></i>
                      <div class="flex items-center gap-1.5 flex-grow">
                        <i class="fas fa-fingerprint text-cyan-400 text-xs"></i>
                        <span class="text-[10px] font-bold tracking-widest uppercase">SIKAWAN SECURE</span>
                      </div>
                      <span class="text-[8px] bg-emerald-500 text-white px-1.5 py-0.5 rounded font-bold uppercase">BSrE</span>
                    </div>

                    <!-- Isi Panel Review Surat SIKAWAN -->
                    <div class="flex-grow p-4 overflow-y-auto space-y-4">
                      <div class="bg-white rounded-xl border border-slate-200 p-3.5 shadow-sm space-y-2">
                        <h4 class="text-[11px] font-bold text-slate-800 border-b border-slate-100 pb-1.5">Review Dokumen Elektronik</h4>
                        
                        <div class="space-y-1 text-[9px] text-slate-600">
                          <div><span class="text-slate-400">Nama Pejabat:</span> <strong class="text-slate-700">${namaPejabat}</strong></div>
                          <div><span class="text-slate-400">Jenis Dokumen:</span> <strong class="text-slate-700">${jenisSurat}</strong></div>
                          <div><span class="text-slate-400">No. Surat:</span> <strong class="text-slate-700 font-mono">${nomorSurat}</strong></div>
                          <div><span class="text-slate-400">Pemohon:</span> <strong class="text-slate-700">${namaWarga}</strong></div>
                        </div>
                      </div>

                      <!-- Secure Pin Passphrase Box -->
                      <div class="bg-cyan-50 border border-cyan-200 rounded-xl p-4 shadow-sm space-y-3">
                        <div class="text-center">
                          <i class="fas fa-shield-alt text-cyan-600 text-xl mb-1"></i>
                          <h5 class="text-[10px] font-bold text-cyan-800">Passphrase Keamanan TTE</h5>
                          <p class="text-[8px] text-cyan-600 mt-0.5">Sertifikasi TTE ini disahkan oleh Balai Sertifikasi Elektronik (BSrE).</p>
                        </div>

                        <div class="form-group mb-0">
                          <input type="password" id="inputPassphraseTte" class="form-control text-center text-xs font-mono font-bold tracking-widest rounded-lg py-2" placeholder="••••">
                          <span class="text-[8px] text-slate-400 text-center block mt-1">Gunakan PIN simulasi: <strong class="text-cyan-600 font-mono">1234</strong></span>
                        </div>

                        <button onclick="prosesSimulasiSahkanTte('${nomorSurat}')" class="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs py-2.5 rounded-lg shadow-md shadow-cyan-600/20 transition-all flex items-center justify-center gap-1.5">
                          <i class="fas fa-signature"></i>
                          <span>Bubuhkan QR Code TTE</span>
                        </button>
                      </div>
                    </div>

                    <!-- Footer SIKAWAN -->
                    <div class="p-3 text-center text-[7px] text-slate-400 border-t border-slate-100 bg-white">
                      Dinas Kominfo & Persandian Banyuwangi &copy; 2026
                    </div>
                  </div>

                  <!-- Screen 3: Animasi Loading Proses TTE -->
                  <div id="screenTteProcessing" class="flex flex-col items-center justify-center h-full w-full bg-slate-900 text-white p-6 text-center" style="display: none;">
                    <div class="relative w-16 h-16 mb-4 flex items-center justify-center">
                      <div class="absolute inset-0 rounded-full border-4 border-cyan-500/20 border-t-cyan-400 animate-spin"></div>
                      <i class="fas fa-fingerprint text-cyan-400 text-2xl animate-pulse"></i>
                    </div>
                    <h4 class="text-xs font-bold text-cyan-400 uppercase tracking-widest mb-1">Processing...</h4>
                    <p id="tteProgressMessage" class="text-[9px] text-slate-400 font-medium">Menghubungkan ke secure server BSrE...</p>
                  </div>

                  <!-- Screen 4: Sukses Seal TTE -->
                  <div id="screenTteSuccess" class="flex flex-col items-center justify-center h-full w-full bg-[#059669] text-white p-6 text-center" style="display: none;">
                    <div class="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-white mb-4 shadow-lg animate-bounce">
                      <i class="fas fa-check text-2xl"></i>
                    </div>
                    <h4 class="text-sm font-bold tracking-wider mb-1">PENGESAHAN SUKSES!</h4>
                    <p class="text-[10px] text-emerald-100 leading-normal max-w-[200px] mx-auto">Tanda tangan elektronik resmi berhasil dibubuhkan ke dokumen draf PDF melalui enkripsi SHA-256.</p>
                    <span class="text-[8px] bg-white/10 px-2 py-0.5 rounded mt-3 font-mono">Status: QR Sealed BSrE</span>
                  </div>

                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      container.innerHTML = phoneHtml;
      const modalEl = $('#simulasiHpModal');
      modalEl.modal({
        backdrop: 'static',
        keyboard: true
      });
      modalEl.modal('show');

      modalEl.on('hidden.bs.modal', function () {
        modalEl.remove();
      });
    }

    function tutupSimulasiHpPejabat() {
      $('#simulasiHpModal').modal('hide');
    }

    function navigasiSikawanApprove() {
      document.getElementById('screenWaChat').style.display = 'none';
      document.getElementById('screenSikawanApprove').style.display = 'flex';
      document.getElementById('inputPassphraseTte').value = '';
    }

    function kembaliKeWaChat() {
      document.getElementById('screenSikawanApprove').style.display = 'none';
      document.getElementById('screenWaChat').style.display = 'flex';
    }

    function prosesSimulasiSahkanTte(nomorSurat) {
      const pin = document.getElementById('inputPassphraseTte').value;
      if (!pin) {
        Swal.fire({ icon: 'warning', title: 'Perhatian', text: 'Sebutkan Passphrase sertifikat TTE (BSrE) Anda.' });
        return;
      }

      if (pin !== '1234') {
        Swal.fire({ icon: 'error', title: 'Gagal', text: 'Passphrase/PIN TTE Anda salah! (Gunakan PIN Simulasi: 1234)' });
        return;
      }

      // Mulai Animasi Proses Penandatanganan
      document.getElementById('screenSikawanApprove').style.display = 'none';
      const screenProc = document.getElementById('screenTteProcessing');
      const textProc = document.getElementById('tteProgressMessage');
      screenProc.style.display = 'flex';

      setTimeout(() => {
        textProc.innerText = 'Melakukan verifikasi kunci E-KYC pejabat...';
        setTimeout(() => {
          textProc.innerText = 'Mengenkripsi berkas dengan tanda digital SHA-256...';
          setTimeout(() => {
            textProc.innerText = 'Membubuhkan QR Code QR-Sealed resmi...';
            setTimeout(() => {

              // Panggil Fungsi Backend untuk Menyelesaikan Pengesahan TTE
              amankanPanggilanGAS('setTteApproved', nomorSurat)
                .then(() => {
                  screenProc.style.display = 'none';
                  document.getElementById('screenTteSuccess').style.display = 'flex';

                  // Bersihkan setelah beberapa saat
                  setTimeout(() => {
                    tutupSimulasiHpPejabat();
                    Swal.fire({
                      icon: 'success',
                      title: 'Pengesahan TTE Berhasil!',
                      text: `Surat nomor ${nomorSurat} telah ditandatangani secara elektronik (TTE) dan siap didownload oleh warga.`,
                      timer: 3000,
                      showConfirmButton: false
                    });
                    loadAntreanTteTable();
                  }, 2000);
                })
                .catch(err => {
                  screenProc.style.display = 'none';
                  document.getElementById('screenSikawanApprove').style.display = 'flex';
                  Swal.fire({ icon: 'error', title: 'BSrE Connection Fail', text: err.message });
                });

            }, 800);
          }, 800);
        }, 800);
      }, 800);
    }

    let currentTtePejabatPage = 1;
    const perPageTtePejabat = 10;

    function gantiHalamanTtePejabat(page) {
      currentTtePejabatPage = page;
      renderTTEPejabatTable();
    }

    function renderTTEPejabatTable() {
      const data = JSON.parse(localStorage.getItem('mock_tte_pejabat')) || [];
      const tbody = document.getElementById('tbodyTTEPejabat');
      if (!tbody) return;

      if (data.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" class="text-center py-6 text-slate-400">Belum ada pejabat yang diajukan.</td>
          </tr>
        `;
        const pag = document.getElementById('paginationTtePejabat');
        if (pag) pag.innerHTML = '';
        return;
      }

      const totalPage = Math.ceil(data.length / perPageTtePejabat) || 1;
      if (currentTtePejabatPage > totalPage) currentTtePejabatPage = totalPage;
      if (currentTtePejabatPage < 1) currentTtePejabatPage = 1;

      const start = (currentTtePejabatPage - 1) * perPageTtePejabat;
      const end = start + perPageTtePejabat;
      const pageData = data.slice(start, end);

      let html = '';
      pageData.forEach((d, idx) => {
        const i = start + idx;
        let badgeClass = 'bg-gray-100 text-gray-800';
        let actionBtn = '';

        if (d.status_tte === 'Aktif (BSrE)') {
          badgeClass = 'bg-emerald-100 text-emerald-800 font-bold';
          actionBtn = `
            <span class="text-[10.5px] font-bold text-emerald-600 inline-flex items-center justify-center gap-1">
              <i class="fas fa-check-circle"></i> Sertifikasi Aktif
            </span>
          `;
        } else if (d.status_tte === 'Menunggu Token') {
          badgeClass = 'bg-amber-100 text-amber-800 font-bold animate-pulse';
          actionBtn = `
            <button onclick="simulasiKirimUlangToken('${escJS(d.nama)}', '${escJS(d.email)}')" class="bg-amber-500 hover:bg-amber-600 text-white rounded-lg px-3 py-1.5 text-[10.5px] font-bold transition-all inline-flex items-center justify-center gap-1 shadow-sm">
              <i class="fas fa-sync-alt text-[9px]"></i> Resend Email
            </button>
          `;
        } else if (d.status_tte === 'Menunggu Verifikasi') {
          badgeClass = 'bg-blue-100 text-blue-800 font-bold';
          actionBtn = `
            <button onclick="simulasiSelesaikanTTE('${i}')" class="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-3 py-1.5 text-[10.5px] font-bold transition-all inline-flex items-center justify-center gap-1 shadow-sm">
              <i class="fas fa-check"></i> Approve TTE
            </button>
          `;
        } else {
          badgeClass = 'bg-red-50 text-red-700 border border-red-100 font-bold';
          actionBtn = `
            <button onclick="simulasiIsiFormTTE('${escJS(d.nama)}', '${escJS(d.nip)}', '${escJS(d.jabatan)}', '${escJS(d.email)}')" class="bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg px-3 py-1.5 text-[10.5px] font-bold transition-all inline-flex items-center justify-center gap-1 shadow-sm">
              <i class="fas fa-plus text-[9px]"></i> Registrasi
            </button>
          `;
        }

        html += `
          <tr class="hover:bg-slate-50/70 transition-colors">
            <td class="text-center font-medium text-slate-400 nowrap-cell">${i + 1}</td>
            <td>
              <div class="font-bold text-slate-900 text-xs">${d.nama}</div>
              <div class="text-[11px] font-mono font-semibold text-slate-500 mt-0.5">NIP: ${d.nip}</div>
            </td>
            <td>
              <div class="font-bold text-cyan-700 text-xs">${d.jabatan}</div>
              <div class="text-[11px] font-mono text-slate-500 mt-0.5">${d.email}</div>
            </td>
            <td class="text-center nowrap-cell">
              <span class="px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider inline-block ${badgeClass}">${d.status_tte}</span>
            </td>
            <td class="text-center nowrap-cell">
              <div class="inline-flex justify-center">
                ${actionBtn}
              </div>
            </td>
          </tr>
        `;
      });
      tbody.innerHTML = html;

      const pagElement = document.getElementById('paginationTtePejabat');
      if (pagElement) {
        const startItem = data.length === 0 ? 0 : start + 1;
        const endItem = Math.min(end, data.length);
        pagElement.innerHTML = `
          <span class="text-xs text-slate-500 font-medium">
            Menampilkan <strong class="text-slate-800">${startItem}–${endItem}</strong> dari <strong class="text-slate-800">${data.length}</strong> Pejabat (Halaman <strong class="text-slate-800">${currentTtePejabatPage}</strong> dari <strong class="text-slate-800">${totalPage}</strong>)
          </span>
          <div class="flex gap-1.5">
            <button class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1" ${currentTtePejabatPage === 1 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalamanTtePejabat(${currentTtePejabatPage - 1})">
              <i class="fas fa-chevron-left text-[10px]"></i>
              <span>Sebelumnya</span>
            </button>
            <button class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1" ${currentTtePejabatPage === totalPage ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''} onclick="gantiHalamanTtePejabat(${currentTtePejabatPage + 1})">
              <span>Selanjutnya (Next)</span>
              <i class="fas fa-chevron-right text-[10px]"></i>
            </button>
          </div>
        `;
      }
    }

    function prosesAjukanTTEMandiri() {
      const nama = document.getElementById('reg_tte_nama').value.trim();
      const nip = document.getElementById('reg_tte_nip').value.trim();
      const jabatan = document.getElementById('reg_tte_jabatan').value.trim();
      const email = document.getElementById('reg_tte_email').value.trim();
      const fileSk = document.getElementById('reg_tte_file_sk').files[0];
      const fileRek = document.getElementById('reg_tte_file_rek').files[0];

      if (!nama || !jabatan || !email) {
        Swal.fire({ icon: 'warning', title: 'Data Kurang Lengkap', text: 'Nama, Jabatan, dan Email Dinas wajib diisi.' });
        return;
      }

      if (!fileSk || !fileRek) {
        Swal.fire({ icon: 'warning', title: 'Berkas Kurang Lengkap', text: 'Scan berkas SK dan Rekomendasi Camat wajib dilampirkan.' });
        return;
      }

      Swal.fire({
        title: 'Mengirim Usulan Ke SIKAWAN...',
        text: 'Mengunggah berkas administrasi dan mendaftarkan identitas pejabat ke Kominfo Kabupaten Banyuwangi.',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
      });

      setTimeout(() => {
        Swal.close();
        let currentDb = JSON.parse(localStorage.getItem('mock_tte_pejabat')) || [];

        // Cek jika pejabat sudah pernah didaftarkan
        const existIdx = currentDb.findIndex(d => d.email.toLowerCase() === email.toLowerCase());
        if (existIdx !== -1) {
          currentDb[existIdx].status_tte = 'Menunggu Verifikasi';
          currentDb[existIdx].nip = nip || '-';
          currentDb[existIdx].jabatan = jabatan;
        } else {
          currentDb.push({
            "nama": nama,
            "jabatan": jabatan,
            "nip": nip || '-',
            "email": email,
            "status_tte": "Menunggu Verifikasi",
            "tanggal": formatTanggalIndonesia(new Date())
          });
        }

        localStorage.setItem('mock_tte_pejabat', JSON.stringify(currentDb));

        Swal.fire({
          icon: 'success',
          title: 'Usulan Berhasil Dikirim!',
          text: 'Berkas pendaftaran TTE mandiri berhasil disimpan di antrean SIKAWAN. Tim Kominfo akan segera memproses verifikasi kelayakan.',
          confirmButtonColor: '#0891b2'
        });

        // Reset Form
        document.getElementById('reg_tte_nama').value = '';
        document.getElementById('reg_tte_nip').value = '';
        document.getElementById('reg_tte_jabatan').value = '';
        document.getElementById('reg_tte_email').value = '';
        document.getElementById('reg_tte_file_sk').value = '';
        document.getElementById('reg_tte_file_rek').value = '';
        document.getElementById('lbl_sk_tte').innerText = 'Pilih Berkas SK...';
        document.getElementById('lbl_rek_tte').innerText = 'Pilih Berkas Rekomendasi...';

        renderTTEPejabatTable();
      }, 1500);
    }

    function simulasiIsiFormTTE(nama, nip, jabatan, email) {
      document.getElementById('reg_tte_nama').value = nama;
      document.getElementById('reg_tte_nip').value = nip === '-' ? '' : nip;
      document.getElementById('reg_tte_jabatan').value = jabatan;
      document.getElementById('reg_tte_email').value = email;
      document.getElementById('reg_tte_nama').focus();
    }

    function simulasiKirimUlangToken(nama, email) {
      Swal.fire({
        title: 'Kirim Ulang Token BSrE?',
        text: `Kirim ulang instruksi verifikasi tanda tangan elektronik ke email resmi: ${email}`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#f59e0b',
        confirmButtonText: 'Kirim Ulang',
        cancelButtonText: 'Batal'
      }).then(res => {
        if (res.isConfirmed) {
          Swal.fire({ title: 'Memproses...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          setTimeout(() => {
            Swal.close();
            Swal.fire({ icon: 'success', title: 'Berhasil Terkirim', text: 'Token aktivasi sertifikat digital berhasil di-resend ke kotak masuk.', timer: 1500, showConfirmButton: false });
          }, 1000);
        }
      });
    }

    function simulasiSelesaikanTTE(index) {
      Swal.fire({
        title: 'Setujui Sertifikasi TTE?',
        text: 'Langkah ini mensimulasikan persetujuan administrasi berkas oleh Dinas PMD & Kominfo Kabupaten Banyuwangi.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#059669',
        confirmButtonText: 'Selesaikan & Aktifkan TTE',
        cancelButtonText: 'Batal'
      }).then(res => {
        if (res.isConfirmed) {
          let currentDb = JSON.parse(localStorage.getItem('mock_tte_pejabat')) || [];
          if (currentDb[index]) {
            currentDb[index].status_tte = 'Aktif (BSrE)';
            localStorage.setItem('mock_tte_pejabat', JSON.stringify(currentDb));
            Swal.fire({ icon: 'success', title: 'TTE Pejabat Aktif!', text: 'Sertifikat Tanda Tangan Elektronik berhasil diterbitkan oleh BSrE dan siap digunakan.', timer: 2000, showConfirmButton: false });
            renderTTEPejabatTable();
          }
        }
      });
    }

    let wargaDataPenduduk = null;

    function getGoogleDriveThumbnail(url) {
      if (!url) return '';
      const match = url.match(/[-\w]{25,}/);
      if (match) {
        return `https://lh3.googleusercontent.com/d/${match[0]}=s150`;
      }
      return '';
    }

    function lihatFotoBesar(url, judul) {
      if (!url) return;
      const match = url.match(/[-\w]{25,}/);
      const imgUrl = match ? `https://lh3.googleusercontent.com/d/${match[0]}=s1600` : url;
      const titleText = judul || 'Pratinjau Dokumen / Foto Pemohon';
      let currentDeg = 0;

      Swal.fire({
        title: `<span class="text-sm font-extrabold text-slate-800">${titleText}</span>`,
        html: `
          <div class="flex flex-col items-center gap-3 pt-1">
            <div class="w-full bg-slate-100/90 border border-slate-200 rounded-2xl p-2.5 flex items-center justify-center overflow-hidden" style="min-height: 220px; max-height: 70vh;">
              <img id="swalPreviewNaturalImg" src="${imgUrl}" alt="${titleText}"
                style="max-width: 100%; max-height: 66vh; width: auto; height: auto; object-fit: contain; display: block; margin: 0 auto; border-radius: 10px; transition: transform 0.2s ease;">
            </div>
            <div class="flex items-center justify-center gap-2 flex-wrap">
              <button type="button" id="btnRotatePreviewImg"
                class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <i class="fas fa-redo text-[11px]"></i> Putar 90°
              </button>
              <a href="${imgUrl}" target="_blank" rel="noopener noreferrer"
                class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold inline-flex items-center gap-1.5 no-underline">
                <i class="fas fa-external-link-alt text-[11px]"></i> Buka Ukuran Asli
              </a>
            </div>
          </div>
        `,
        width: 'min(94vw, 640px)',
        padding: '1rem',
        showCloseButton: true,
        confirmButtonText: 'Tutup',
        confirmButtonColor: '#2563eb',
        didOpen: () => {
          const btnRotate = document.getElementById('btnRotatePreviewImg');
          const imgEl = document.getElementById('swalPreviewNaturalImg');
          if (btnRotate && imgEl) {
            btnRotate.addEventListener('click', () => {
              currentDeg = (currentDeg + 90) % 360;
              imgEl.style.transform = `rotate(${currentDeg}deg)`;
            });
          }
        }
      });
    }

    function resetFormWarga() {
      wargaDataPenduduk = null;
      document.getElementById('wargaNik').value = '';
      document.getElementById('wargaNik').disabled = false;

      const sVal = document.getElementById('wargaJenisSurat');
      if (sVal) sVal.value = '';
      const sBtn = document.getElementById('wargaJenisSuratBtn');
      if (sBtn) {
        sBtn.disabled = true;
        sBtn.className = "w-full flex items-center justify-between bg-slate-50 border border-slate-300 text-slate-700 rounded-lg py-2 px-3 text-sm focus:outline-none";
      }
      const sSelected = document.getElementById('wargaJenisSuratSelected');
      if (sSelected) sSelected.innerText = 'Lakukan Verifikasi NIK...';
      const sList = document.getElementById('wargaJenisSuratList');
      if (sList) sList.innerHTML = '';

      document.getElementById('wargaWa').value = '';
      document.getElementById('wargaWa').disabled = true;
      document.getElementById('wargaDetailVerifikasi').innerHTML = '';
      document.getElementById('wargaDynamicFields').innerHTML = '';
      document.getElementById('wargaSubmitArea').style.display = 'none';

      // Reset KTP area
      const ktpArea = document.getElementById('wargaKtpArea');
      if (ktpArea) ktpArea.style.display = 'none';
      wargaKtpBase64 = '';
      const ktpInput = document.getElementById('inputFotoKtpWarga');
      if (ktpInput) ktpInput.value = '';
      const ktpLabel = document.getElementById('labelKtpSelected');
      if (ktpLabel) ktpLabel.innerText = 'Pilih berkas KTP (Gambar/PDF)...';
      const ktpContainer = document.getElementById('wargaKtpPreviewContainer');
      if (ktpContainer) ktpContainer.classList.add('hidden');

      // Reset camera state
      stopKameraWarga();
      wargaCapturedPhotoBase64 = '';
      const camArea = document.getElementById('wargaCameraArea');
      if (camArea) camArea.style.display = 'none';
      const placeholder = document.getElementById('wargaCameraPlaceholder');
      if (placeholder) {
        placeholder.style.display = 'flex';
        placeholder.innerHTML = `
          <i class="fas fa-user-circle text-5xl mb-2 text-slate-500"></i>
          <span class="text-xs font-semibold">Kamera Belum Aktif</span>
          <span class="text-[10px] text-slate-500 mt-1">Tekan "Aktifkan Kamera" di bawah</span>
        `;
      }
      const video = document.getElementById('wargaVideo');
      if (video) video.style.display = 'none';
      const canvas = document.getElementById('wargaCanvas');
      if (canvas) canvas.style.display = 'none';
      const photoResult = document.getElementById('wargaPhotoResult');
      if (photoResult) {
        photoResult.src = '';
        photoResult.style.display = 'none';
      }
      const btnStart = document.getElementById('btnStartCamera');
      if (btnStart) btnStart.style.display = 'inline-flex';
      const btnCapture = document.getElementById('btnCapturePhoto');
      if (btnCapture) btnCapture.style.display = 'none';
      const btnRetake = document.getElementById('btnRetakePhoto');
      if (btnRetake) btnRetake.style.display = 'none';
    }

    function mulaiKameraWarga() {
      const video = document.getElementById('wargaVideo');
      const canvas = document.getElementById('wargaCanvas');
      const photoResult = document.getElementById('wargaPhotoResult');
      const placeholder = document.getElementById('wargaCameraPlaceholder');
      const btnStart = document.getElementById('btnStartCamera');
      const btnCapture = document.getElementById('btnCapturePhoto');
      const btnRetake = document.getElementById('btnRetakePhoto');

      if (!video || !placeholder) return;

      placeholder.innerHTML = `
        <div class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-slate-400 mr-2"></div>
        <span class="text-xs text-slate-400 mt-2">Menghubungkan kamera...</span>
      `;

      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } })
        .then(function (stream) {
          wargaStream = stream;
          video.srcObject = stream;
          video.style.display = 'block';
          video.play();
          
          placeholder.style.display = 'none';
          canvas.style.display = 'none';
          photoResult.style.display = 'none';

          btnStart.style.display = 'none';
          btnCapture.style.display = 'inline-flex';
          btnRetake.style.display = 'none';
        })
        .catch(function (err) {
          console.error("Gagal mengakses kamera depan:", err);
          placeholder.innerHTML = `
            <i class="fas fa-exclamation-triangle text-3xl mb-2 text-red-500"></i>
            <span class="text-xs font-semibold text-red-500">Akses Kamera Gagal</span>
            <span class="text-[9px] text-slate-500 mt-1 px-4">Harap izinkan hak akses kamera di browser Anda.</span>
          `;
          Swal.fire({
            icon: 'error',
            title: 'Kamera Gagal',
            text: 'Tidak dapat mengakses kamera depan. Pastikan izin kamera telah diaktifkan untuk situs ini.'
          });
        });
    }

    function ambilFotoWarga() {
      const video = document.getElementById('wargaVideo');
      const canvas = document.getElementById('wargaCanvas');
      const photoResult = document.getElementById('wargaPhotoResult');
      const btnCapture = document.getElementById('btnCapturePhoto');
      const btnRetake = document.getElementById('btnRetakePhoto');

      if (!video || !canvas || !photoResult) return;

      const context = canvas.getContext('2d');
      canvas.width = video.videoWidth || 480;
      canvas.height = video.videoHeight || 640;

      context.translate(canvas.width, 0);
      context.scale(-1, 1);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      context.setTransform(1, 0, 0, 1, 0, 0);

      wargaCapturedPhotoBase64 = canvas.toDataURL('image/jpeg', 0.8);
      
      photoResult.src = wargaCapturedPhotoBase64;
      photoResult.style.display = 'block';
      video.style.display = 'none';

      stopKameraWarga();

      btnCapture.style.display = 'none';
      btnRetake.style.display = 'inline-flex';

      // Tampilkan KTP Upload Area setelah selfie selesai
      const ktpArea = document.getElementById('wargaKtpArea');
      if (ktpArea) {
        ktpArea.style.display = 'block';
        ktpArea.scrollIntoView({ behavior: 'smooth' });
      }
    }

    function stopKameraWarga() {
      if (wargaStream) {
        wargaStream.getTracks().forEach(track => track.stop());
        wargaStream = null;
      }
      const video = document.getElementById('wargaVideo');
      if (video) video.srcObject = null;
    }

    function ulangFotoWarga() {
      wargaCapturedPhotoBase64 = '';
      const photoResult = document.getElementById('wargaPhotoResult');
      if (photoResult) {
        photoResult.src = '';
        photoResult.style.display = 'none';
      }

      // Sembunyikan dan reset KTP Upload Area
      const ktpArea = document.getElementById('wargaKtpArea');
      if (ktpArea) ktpArea.style.display = 'none';
      wargaKtpBase64 = '';
      const ktpInput = document.getElementById('inputFotoKtpWarga');
      if (ktpInput) ktpInput.value = '';
      const ktpLabel = document.getElementById('labelKtpSelected');
      if (ktpLabel) ktpLabel.innerText = 'Pilih berkas KTP (Gambar/PDF)...';
      const ktpContainer = document.getElementById('wargaKtpPreviewContainer');
      if (ktpContainer) ktpContainer.classList.add('hidden');

      mulaiKameraWarga();
    }

    function previewKtpWarga(input) {
      const file = input.files[0];
      const label = document.getElementById('labelKtpSelected');
      const preview = document.getElementById('wargaKtpPreview');
      const pdfPreview = document.getElementById('wargaKtpPdfPreview');
      const container = document.getElementById('wargaKtpPreviewContainer');
      
      if (!file) {
        wargaKtpBase64 = '';
        if (label) label.innerText = 'Pilih berkas KTP (Gambar/PDF)...';
        if (container) container.classList.add('hidden');
        return;
      }
      
      if (label) label.innerText = file.name;
      
      const reader = new FileReader();
      reader.onload = function(e) {
        wargaKtpBase64 = e.target.result;
        
        if (container) container.classList.remove('hidden');
        
        if (file.type === 'application/pdf') {
          if (preview) preview.classList.add('hidden');
          if (pdfPreview) {
            pdfPreview.src = wargaKtpBase64;
            pdfPreview.classList.remove('hidden');
          }
        } else {
          if (pdfPreview) pdfPreview.classList.add('hidden');
          if (preview) {
            preview.src = wargaKtpBase64;
            preview.classList.remove('hidden');
          }
        }
      };
      reader.readAsDataURL(file);
    }
    window.previewKtpWarga = previewKtpWarga;

    function verifikasiNikWarga() {
      const nik = document.getElementById('wargaNik').value.trim();
      if (!nik) {
        Swal.fire({ icon: 'warning', title: 'Perhatian', text: 'Masukkan 16 digit NIK Anda.' });
        return;
      }

      const verifiedArea = document.getElementById('wargaDetailVerifikasi');
      verifiedArea.innerHTML = `
        <div class="flex items-center justify-center p-6 bg-slate-50 rounded-lg border border-slate-200 mt-4">
          <div class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mr-2.5"></div>
          <span class="text-sm text-slate-500 font-medium">Memverifikasi kecocokan identitas warga...</span>
        </div>
      `;

      amankanPanggilanGAS('getPendudukByNik', nik)
        .then(function (data) {
          if (!data) {
            verifiedArea.innerHTML = `
              <div class="bg-red-50/90 border border-red-200/80 rounded-2xl p-6 mt-5 fade-in shadow-md flex flex-col md:flex-row justify-between items-center gap-6">
                <div class="flex items-start gap-4">
                  <div class="bg-red-500 text-white p-3 rounded-xl shadow-lg shadow-red-500/20 animate-pulse">
                    <i class="fas fa-exclamation-triangle text-xl"></i>
                  </div>
                  <div>
                    <h4 class="font-extrabold text-red-900 text-base mb-1 tracking-tight">NIK Tidak Terdaftar!</h4>
                    <p class="text-xs text-red-700/90 leading-relaxed">
                      NIK <span class="bg-red-100 px-2 py-0.5 rounded font-mono font-bold text-red-900 text-sm">${nik}</span> tidak ditemukan dalam basis data kependudukan Desa Tegalsari.
                    </p>
                    <p class="text-[11px] text-red-600/80 mt-1 leading-relaxed">
                      Silakan hubungi operator pelayanan desa kami secara langsung melalui WhatsApp, kunjungi Kantor Desa, atau hubungi pengurus RT/RW Anda untuk mendaftarkan data kependudukan Anda.
                    </p>
                  </div>
                </div>
                <a href="https://wa.me/6282251102016?text=Halo%20Admin%20Desa%20Tegalsari,%20saya%20sudah%20mencoba%20memasukkan%20NIK%20saya%20(${nik})%20di%20portal%20pelayanan%20mandiri%20namun%20tidak%20terdaftar.%20Mohon%20bantuannya%20untuk%20mendaftarkan%20data%20saya." target="_blank" rel="noopener noreferrer" class="w-full md:w-auto shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-6 rounded-xl flex items-center justify-center gap-2 transition-all duration-300 hover:scale-[1.05] shadow-lg shadow-emerald-500/20 text-xs"><i class="fab fa-whatsapp text-lg"></i><span>Hubungi WA Pelayanan</span></a>
              </div>
            `;
            return;
          }

          if (data.status_warga && data.status_warga !== 'Aktif') {
            wargaDataPenduduk = null;
            verifiedArea.innerHTML = `
              <div class="bg-amber-50/95 border border-amber-300 rounded-2xl p-6 mt-5 fade-in shadow-md flex flex-col md:flex-row justify-between items-center gap-6">
                <div class="flex items-start gap-4">
                  <div class="bg-amber-500 text-white p-3 rounded-xl shadow-md shrink-0">
                    <i class="fas fa-user-lock text-xl"></i>
                  </div>
                  <div>
                    <h4 class="font-extrabold text-amber-900 text-base mb-1 tracking-tight">Status Kependudukan: ${data.status_warga}</h4>
                    <p class="text-xs text-amber-800 leading-relaxed">
                      Data atas nama <strong>${data.nama}</strong> (NIK: <span class="font-mono font-bold">${data.nik}</span>) tercatat berstatus <strong>${data.status_warga}</strong> di dalam basis data Pemerintah Desa Tegalsari.
                    </p>
                    <p class="text-[11px] text-amber-700 mt-1 leading-relaxed">
                      NIK dengan status non-aktif tidak dapat digunakan untuk pengajuan surat mandiri baru. Untuk keperluan surat ahli waris atau salinan arsip, silakan hubungi Petugas Pelayanan Kantor Desa.
                    </p>
                  </div>
                </div>
                <a href="https://wa.me/6282251102016?text=Halo%20Admin%20Desa%20Tegalsari,%20saya%20ingin%20berkonsultasi%20terkait%20pengurusan%20dokumen%20untuk%20NIK%20${nik}%20(${encodeURIComponent(data.nama)})%20yang%20berstatus%20${encodeURIComponent(data.status_warga)}." target="_blank" rel="noopener noreferrer" class="w-full md:w-auto shrink-0 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-md text-xs"><i class="fab fa-whatsapp text-base"></i><span>Hubungi Petugas Desa</span></a>
              </div>
            `;
            return;
          }

          wargaDataPenduduk = data;
          document.getElementById('wargaNik').disabled = true;

          verifiedArea.innerHTML = `
            <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-5 mt-4 fade-in">
              <h4 class="text-emerald-800 font-bold text-sm mb-3 flex items-center gap-2">
                <i class="fas fa-check-circle text-emerald-500"></i>
                <span>Identitas Pemohon Terverifikasi</span>
              </h4>
              <div class="grid grid-cols-1 md:grid-cols-3 gap-y-2 gap-x-4 text-xs text-slate-700">
                <div><span class="text-slate-400">No. KK:</span> <strong class="font-mono text-slate-800">${data.no_kk || '-'}</strong></div>
                <div><span class="text-slate-400">NIK:</span> <strong class="font-mono text-slate-800">${data.nik}</strong></div>
                <div><span class="text-slate-400">Nama:</span> <strong class="text-slate-800">${data.nama}</strong></div>
                <div><span class="text-slate-400">Pendidikan:</span> <strong class="text-slate-800">${data.pendidikan || '-'}</strong></div>
                <div><span class="text-slate-400">Tempat, Tgl Lahir:</span> <strong class="text-slate-800">${data.tempat_lahir}, ${data.tanggal_lahir}</strong></div>
                <div><span class="text-slate-400">Gender /Agama/Status:</span> <strong class="text-slate-800">${data.jk}/${data.agama}/${data.status}</strong></div>
                <div><span class="text-slate-400">Alamat:</span> <strong class="text-slate-800">${data.alamat} (RT.${data.rt}/RW.${data.rw})</strong></div>
                <div><span class="text-slate-400">Pekerjaan/Warga Negara:</span> <strong class="text-slate-800">${data.pekerjaan}/${data.kewarganegaraan}</strong></div>
              </div>
            </div>
          `;

          document.getElementById('wargaWa').disabled = false;
          document.getElementById('wargaWa').className = "form-control rounded-lg text-sm bg-white";

          const sBtn = document.getElementById('wargaJenisSuratBtn');
          const sSelected = document.getElementById('wargaJenisSuratSelected');
          const sList = document.getElementById('wargaJenisSuratList');

          if (sBtn) {
            sBtn.disabled = false;
            sBtn.className = "w-full flex items-center justify-between bg-white border border-slate-300 text-slate-700 rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-blue-500";
          }
          if (sSelected) sSelected.innerText = "Pilih Jenis Surat Pengajuan...";
          if (sList) sList.innerHTML = '<li class="p-2 text-slate-400 italic">Menghubungi database template...</li>';

          amankanPanggilanGAS('getTemplateSurat')
            .then(function (templates) {
              let html = '';
              templates.forEach(s => {
                html += `<li onclick="selectCustomDropdownOption('wargaJenisSurat', '${escJS(s.kode)}', '${escJS(s.jenis)}')" class="p-2 hover:bg-blue-50 hover:text-blue-700 rounded cursor-pointer transition-colors" data-search="${s.jenis.toLowerCase()}">${s.jenis}</li>`;
              });
              if (sList) sList.innerHTML = html;
            });
        });
    }

    function loadFieldsSuratWarga() {
      const kode = document.getElementById('wargaJenisSurat').value;
      const container = document.getElementById('wargaDynamicFields');
      if (!kode) {
        container.innerHTML = '';
        document.getElementById('wargaSubmitArea').style.display = 'none';
        return;
      }

      container.innerHTML = `
        <div class="flex items-center justify-center p-6">
          <div class="inline-block animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
          <span class="text-xs text-slate-500">Mempersiapkan parameter formulir khusus...</span>
        </div>
      `;

      amankanPanggilanGAS('getFieldsSurat', kode)
        .then(function (fields) {
          document.getElementById('wargaSubmitArea').style.display = 'flex';
          const camArea = document.getElementById('wargaCameraArea');
          if (camArea) camArea.style.display = 'block';

          if (!fields || fields.length === 0) {
            container.innerHTML = `
              <div class="bg-blue-50/50 border border-blue-100 rounded-lg p-4 text-xs text-slate-600 mt-4 flex items-center gap-2">
                <i class="fas fa-info-circle text-blue-500"></i>
                <span>Surat permohonan ini siap langsung dikirimkan tanpa melampirkan berkas/data tambahan kustom.</span>
              </div>
            `;
            return;
          }

          let html = `
            <div class="card bg-slate-50 border border-slate-200 mt-4 fade-in">
              <div class="card-header bg-slate-100/50 py-3 px-4 border-b border-slate-200">
                <h4 class="text-slate-700 font-bold text-xs uppercase tracking-wider flex items-center gap-2">
                  <i class="fas fa-keyboard text-slate-500"></i>
                  <span>Lengkapi Informasi Formulir Tambahan</span>
                </h4>
              </div>
              <div class="card-body p-4">
                <div class="row">
          `;

          fields.forEach(f => {
            const labelClean = f.replace(/_/g, ' ').toUpperCase();
            html += `
              <div class="col-md-6 form-group">
                <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">${labelClean}</label>
                <input type="text" class="form-control rounded-lg text-sm field-surat-warga" data-field="${f}" placeholder="Ketik data ${labelClean}">
              </div>
            `;
          });

          html += `
                </div>
              </div>
            </div>
          `;
          container.innerHTML = html;
        });
    }

    function getKoordinatWarga() {
      return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error("Browser Anda tidak mendukung deteksi lokasi."));
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (position) => {
            resolve({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude
            });
          },
          (error) => {
            let errorMsg = "Gagal mendapatkan lokasi.";
            if (error.code === error.PERMISSION_DENIED) {
              errorMsg = "Wajib menggunakan lokasi";
            } else if (error.code === error.POSITION_UNAVAILABLE) {
              errorMsg = "Informasi lokasi tidak tersedia pada perangkat Anda.";
            } else if (error.code === error.TIMEOUT) {
              errorMsg = "Waktu permintaan lokasi habis (timeout). Silakan coba lagi.";
            }
            reject(new Error(errorMsg));
          },
          { enableHighAccuracy: true, timeout: 8000 }
        );
      });
    }

    function kirimPermintaanWarga() {
      const sSelect = document.getElementById('wargaJenisSurat');
      const kodeSurat = sSelect.value;
      const jenisSurat = document.getElementById('wargaJenisSuratSelected').innerText.trim();
      const inputNikValue = document.getElementById('wargaNik').value.trim();

      let wa = document.getElementById('wargaWa').value.trim().replace(/\D/g, '');

      if (wa.startsWith('0')) {
        wa = '62' + wa.slice(1);
      } else if (wa.startsWith('8')) {
        wa = '62' + wa;
      }

      if (!wargaDataPenduduk || wargaDataPenduduk.nik.toString().trim() !== inputNikValue) {
        Swal.fire({
          icon: 'warning',
          title: 'NIK Belum Terverifikasi',
          text: 'Harap lakukan verifikasi NIK Anda terlebih dahulu dengan menekan tombol "Periksa".'
        });
        return;
      }

      if (!kodeSurat) {
        Swal.fire({ icon: 'warning', title: 'Jenis Surat Kosong', text: 'Silakan pilih jenis surat pengajuan terlebih dahulu.' });
        return;
      }

      if (!wa) {
        Swal.fire({ icon: 'warning', title: 'WhatsApp Kosong', text: 'Tulis No. WhatsApp aktif agar kami dapat mengirimkan notifikasi pengambilan berkas.' });
        return;
      }

      const inputs = document.querySelectorAll('.field-surat-warga');
      const dataTambahan = {};
      const kolomKosongList = [];

      inputs.forEach(input => {
        const value = input.value.trim();
        if (value === "") {
          const labelEl = input.previousElementSibling;
          const labelText = labelEl ? labelEl.innerText.replace(/[:*]/g, '').trim() : input.dataset.field;
          kolomKosongList.push(labelText);
        }
        dataTambahan[input.dataset.field] = value;
      });

      if (kolomKosongList.length > 0) {
        Swal.fire({
          icon: 'warning',
          title: 'Isian Formulir Belum Lengkap',
          html: `<p class="text-sm text-left mb-2">Mohon lengkapi kolom data berikut terlebih dahulu sebelum mengirim permohonan:</p>
                 <ul class="list-disc list-inside text-left text-xs text-red-600 space-y-1">
                   ${kolomKosongList.map(item => `<li><strong>${item}</strong></li>`).join('')}
                 </ul>`,
          confirmButtonColor: '#3b82f6'
        });
        return;
      }

      if (!wargaCapturedPhotoBase64) {
        Swal.fire({
          icon: 'warning',
          title: 'Foto Selfie Kosong',
          text: 'Harap ambil foto wajah Anda terlebih dahulu menggunakan kamera depan sebagai syarat verifikasi permohonan.'
        });
        return;
      }

      if (!wargaKtpBase64) {
        Swal.fire({
          icon: 'warning',
          title: 'Foto KTP Kosong',
          text: 'Harap unggah berkas KTP Anda terlebih dahulu sebagai syarat verifikasi permohonan.'
        });
        return;
      }

      // Ambil lokasi GPS terlebih dahulu secara paksa
      Swal.fire({
        title: 'Mengakses Lokasi GPS...',
        text: 'Harap izinkan akses lokasi jika muncul permintaan pada browser Anda.',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });

      getKoordinatWarga()
        .then((lokasi) => {
          Swal.close();

          const payload = {
            nik: wargaDataPenduduk.nik,
            nama: wargaDataPenduduk.nama,
            jenis_surat: jenisSurat,
            kode_surat: kodeSurat,
            kontak: wa,
            data_tambahan: dataTambahan,
            foto_wajah_base64: wargaCapturedPhotoBase64,
            foto_ktp_base64: wargaKtpBase64,
            latitude: lokasi.latitude,
            longitude: lokasi.longitude
          };

          const num1 = Math.floor(Math.random() * 10) + 1;
          const num2 = Math.floor(Math.random() * 10) + 1;
          const correctAns = num1 + num2;

          Swal.fire({
            title: 'Verifikasi Keamanan',
            width: '340px',
            html: `
              <p class="text-xs text-slate-500 mb-3 text-left">
                Untuk memverifikasi pengiriman dan menghindari spam bot, silakan selesaikan penjumlahan berikut:
              </p>
              <div class="bg-slate-100 py-3 rounded-lg border border-slate-200 text-center mb-1">
                <span class="text-lg font-extrabold text-slate-800 tracking-wider">${num1} + ${num2} = ?</span>
              </div>
            `,
            input: 'text',
            inputPlaceholder: 'Masukkan hasil jawaban...',
            inputAttributes: {
              autocapitalize: 'off',
              autocorrect: 'off'
            },
            showCancelButton: true,
            confirmButtonText: 'Verifikasi & Kirim',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#3b82f6',
            cancelButtonColor: '#64748b',
            preConfirm: (inputVal) => {
              if (!inputVal) {
                Swal.showValidationMessage('Harap masukkan jawaban Anda!');
                return false;
              }
              if (parseInt(inputVal.trim(), 10) !== correctAns) {
                Swal.showValidationMessage('Jawaban salah! Silakan coba lagi.');
                return false;
              }
              return true;
            }
          }).then((result) => {
            if (result.isConfirmed) {
              Swal.fire({ title: 'Mengirim permohonan...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

              amankanPanggilanGAS('kirimPermintaanSuratWarga', payload)
                .then(function () {
                  Swal.close();
                  luncurkanConfettiSukses();
                  Swal.fire({
                    icon: 'success',
                    title: 'Berhasil Terkirim!',
                    text: 'Dokumen permohonan Anda berhasil masuk antrean server. Kami akan segera memeriksa dan memprosesnya.',
                    confirmButtonColor: '#3b82f6'
                  }).then(() => {
                    resetFormWarga();
                  });
                })
                .catch(function (err) {
                  Swal.close();
                  Swal.fire({ icon: 'error', title: 'Pengiriman Gagal', text: err.message });
                });
            }
          });
        })
        .catch((err) => {
          Swal.close();
          Swal.fire({
            icon: 'error',
            title: 'Izin Lokasi Diperlukan',
            text: err.message || 'Wajib menggunakan lokasi'
          });
        });
    }

    function ajukanUlangDariTracking(nik) {
      switchTabWarga('ajukan');
      const nikInput = document.getElementById('wargaNik');
      if (nikInput && nik) {
        nikInput.value = nik;
        verifikasiNikWarga();
      }
    }

    function cariStatusPermintaanWarga() {
      const nik = document.getElementById('statusCariNik').value.trim();
      if (!nik) {
        Swal.fire({ icon: 'warning', title: 'Perhatian', text: 'Masukkan 16 Digit NIK pemohon terlebih dahulu.' });
        return;
      }

      const resArea = document.getElementById('statusResultArea');
      resArea.innerHTML = `
        <div class="flex flex-col items-center justify-center p-8 bg-slate-50/70 rounded-2xl border border-slate-200">
          <div class="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mb-2.5"></div>
          <span class="text-xs font-semibold text-slate-600">Melacak riwayat & progres pengajuan surat Anda...</span>
        </div>
      `;

      amankanPanggilanGAS('getPermintaanSuratByNik', nik)
        .then(function (result) {
          const filtered = (result && Array.isArray(result.permintaan)) ? result.permintaan : [];
          const selesaiList = (result && Array.isArray(result.selesai)) ? result.selesai : [];
          if (filtered.length === 0) {
            resArea.innerHTML = `
              <div class="text-center py-8 px-4 bg-slate-50/80 border border-slate-200 rounded-2xl text-slate-500 text-xs space-y-2">
                <i class="fas fa-folder-open text-3xl mb-1 block text-slate-300"></i>
                <div class="font-bold text-slate-700 text-sm">Belum Ada Riwayat Pengajuan</div>
                <p class="max-w-md mx-auto leading-relaxed">NIK <strong class="font-mono text-slate-800">${nik}</strong> belum memiliki riwayat permohonan surat di sistem layanan mandiri.</p>
                <div class="pt-2">
                  <button onclick="ajukanUlangDariTracking('${escJS(nik)}')" class="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-sm inline-flex items-center gap-1.5">
                    <i class="fas fa-plus-circle"></i> Ajukan Surat Sekarang
                  </button>
                </div>
              </div>
            `;
            return;
          }

          const namaPemohon = filtered[filtered.length - 1].nama || 'Warga Desa Tegalsari';
          let countMenunggu = 0, countProsesTte = 0, countSelesai = 0, countDitolak = 0;

          const itemsHtml = filtered.slice().reverse().map(r => {
            const matchingSelesai = selesaiList ? selesaiList.find(s =>
              (s.reg_id && s.reg_id.toString().trim() === r.id.toString().trim()) ||
              (s.file && r.file_pdf && s.file === r.file_pdf) ||
              (s.nik.toString().trim() === r.nik.toString().trim() && s.jenis.toString().trim() === r.jenis_surat.toString().trim())
            ) : null;

            const isTteSelesai = matchingSelesai && matchingSelesai.tte_status === "Sudah TTE";
            const nomorSuratResmi = matchingSelesai && matchingSelesai.nomor ? matchingSelesai.nomor : '';

            let finalState = r.status;
            if (r.status === 'Selesai' && !isTteSelesai) {
              finalState = 'Proses TTE';
            }

            if (finalState === 'Menunggu') countMenunggu++;
            else if (finalState === 'Proses TTE') countProsesTte++;
            else if (finalState === 'Selesai') countSelesai++;
            else if (finalState === 'Ditolak') countDitolak++;

            let badge = '';
            let details = '';
            let step1Class = 'bg-emerald-600 text-white border-emerald-600';
            let step2Class = 'bg-slate-100 text-slate-400 border-slate-200';
            let step3Class = 'bg-slate-100 text-slate-400 border-slate-200';
            let step4Class = 'bg-slate-100 text-slate-400 border-slate-200';

            if (finalState === 'Menunggu') {
              step2Class = 'bg-amber-500 text-white border-amber-500 animate-pulse';
              badge = '<span class="px-2.5 py-1 rounded-full text-[10px] bg-amber-100 text-amber-800 border border-amber-200 font-bold uppercase"><i class="fas fa-hourglass-half mr-1"></i>1. Menunggu Verifikasi Petugas</span>';
              details = '<p class="text-xs text-slate-600 mt-2"><i class="fas fa-info-circle text-amber-500 mr-1"></i>Permohonan Anda telah masuk di antrean Kantor Desa dan sedang diperiksa kelengkapan datanya oleh petugas.</p>';
            } else if (finalState === 'Ditolak') {
              step2Class = 'bg-red-600 text-white border-red-600';
              badge = '<span class="px-2.5 py-1 rounded-full text-[10px] bg-red-100 text-red-800 border border-red-200 font-bold uppercase"><i class="fas fa-times-circle mr-1"></i>Ditolak / Perlu Revisi</span>';
              const reasonHtml = r.alasan_penolakan
                ? `<div class="mt-2.5 p-3 bg-red-50/90 rounded-xl border border-red-200 text-red-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                     <div>
                       <span class="font-bold block text-[11px] uppercase tracking-wider text-red-600"><i class="fas fa-comment-dots mr-1"></i>Catatan Petugas Desa:</span>
                       <span class="font-semibold break-words whitespace-normal block">${r.alasan_penolakan}</span>
                     </div>
                     <button onclick="ajukanUlangDariTracking('${escJS(r.nik)}')" class="shrink-0 bg-red-600 hover:bg-red-700 text-white font-bold text-[11px] px-3.5 py-2 rounded-lg shadow-sm inline-flex items-center gap-1.5 transition-all">
                       <i class="fas fa-redo"></i> Perbaiki & Ajukan Ulang
                     </button>
                   </div>`
                : '';
              details = `${reasonHtml}`;
            } else if (finalState === 'Proses TTE') {
              step2Class = 'bg-emerald-600 text-white border-emerald-600';
              step3Class = 'bg-blue-600 text-white border-blue-600 animate-pulse';
              badge = '<span class="px-2.5 py-1 rounded-full text-[10px] bg-blue-100 text-blue-800 border border-blue-200 font-bold uppercase"><i class="fas fa-signature mr-1"></i>2. Proses Pengesahan TTE Pejabat</span>';
              details = `<p class="text-xs text-blue-800 mt-2 bg-blue-50/80 border border-blue-100 p-2.5 rounded-xl"><i class="fas fa-clock mr-1 text-blue-600"></i>Berkas draf telah disetujui petugas${nomorSuratResmi ? ` dengan Nomor <strong>${nomorSuratResmi}</strong>` : ''} dan saat ini sedang menunggu pembubuhan Tanda Tangan Elektronik (TTE) Pejabat Desa.</p>`;
            } else if (finalState === 'Selesai') {
              step2Class = 'bg-emerald-600 text-white border-emerald-600';
              step3Class = 'bg-emerald-600 text-white border-emerald-600';
              step4Class = 'bg-emerald-600 text-white border-emerald-600';
              badge = '<span class="px-2.5 py-1 rounded-full text-[10px] bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold uppercase"><i class="fas fa-check-circle mr-1"></i>3. Selesai & Sah (TTE Resmi)</span>';
              const pdfUrl = (matchingSelesai && matchingSelesai.file) ? matchingSelesai.file : r.file_pdf;
              details = pdfUrl ? `
                <div class="mt-3 p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div class="text-xs text-emerald-900">
                    <div class="font-bold flex items-center gap-1.5"><i class="fas fa-shield-alt text-emerald-600"></i> Dokumen Resmi Telah Disahkan</div>
                    <div class="text-[11px] text-emerald-700 mt-0.5">${nomorSuratResmi ? `Nomor Surat: <strong class="font-mono">${nomorSuratResmi}</strong>` : 'Surat telah ditandatangani secara elektronik dan siap digunakan.'}</div>
                  </div>
                  <a href="${pdfUrl}" target="_blank" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-all inline-flex items-center gap-2 shadow-sm shrink-0">
                    <i class="fas fa-file-download"></i> Unduh PDF Resmi (TTE)
                  </a>
                </div>
              ` : '<p class="text-xs text-emerald-700 mt-2">Dokumen telah selesai diproses.</p>';
            }

            return `
              <div class="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition-all">
                <div class="flex items-start justify-between gap-2 flex-wrap border-b border-slate-100 pb-3 mb-3">
                  <div>
                    <span class="text-[10px] font-mono font-bold text-blue-600 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">${r.id}</span>
                    <h5 class="text-slate-900 text-sm sm:text-base font-extrabold mt-1 mb-0">${r.jenis_surat}</h5>
                  </div>
                  ${badge}
                </div>

                <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 mb-3">
                  <span><i class="far fa-user text-slate-400 mr-1"></i>Pemohon: <strong class="text-slate-700">${r.nama}</strong></span>
                  <span><i class="far fa-calendar-alt text-slate-400 mr-1"></i>Tgl Pengajuan: <strong class="text-slate-700">${r.tanggal}</strong></span>
                  ${nomorSuratResmi ? `<span><i class="fas fa-hashtag text-slate-400 mr-1"></i>No. Surat: <strong class="font-mono text-slate-800">${nomorSuratResmi}</strong></span>` : ''}
                </div>

                <!-- 4-Step Visual Progress Tracker -->
                <div class="grid grid-cols-4 gap-1.5 pt-2 pb-1">
                  <div class="flex flex-col items-center text-center">
                    <span class="w-6 h-6 rounded-full text-[10px] font-extrabold border flex items-center justify-center ${step1Class}"><i class="fas fa-paper-plane text-[9px]"></i></span>
                    <span class="text-[10px] font-bold text-slate-600 mt-1 leading-tight">Diajukan</span>
                  </div>
                  <div class="flex flex-col items-center text-center">
                    <span class="w-6 h-6 rounded-full text-[10px] font-extrabold border flex items-center justify-center ${step2Class}">${finalState === 'Ditolak' ? '<i class="fas fa-times text-[9px]"></i>' : '<i class="fas fa-user-check text-[9px]"></i>'}</span>
                    <span class="text-[10px] font-bold text-slate-600 mt-1 leading-tight">${finalState === 'Ditolak' ? 'Ditolak/Revisi' : 'Verifikasi'}</span>
                  </div>
                  <div class="flex flex-col items-center text-center">
                    <span class="w-6 h-6 rounded-full text-[10px] font-extrabold border flex items-center justify-center ${step3Class}"><i class="fas fa-signature text-[9px]"></i></span>
                    <span class="text-[10px] font-bold text-slate-600 mt-1 leading-tight">Proses TTE</span>
                  </div>
                  <div class="flex flex-col items-center text-center">
                    <span class="w-6 h-6 rounded-full text-[10px] font-extrabold border flex items-center justify-center ${step4Class}"><i class="fas fa-file-pdf text-[9px]"></i></span>
                    <span class="text-[10px] font-bold text-slate-600 mt-1 leading-tight">Siap Unduh</span>
                  </div>
                </div>

                ${details}
              </div>
            `;
          }).join('');

          resArea.innerHTML = `
            <div class="bg-slate-50/90 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 pb-3.5">
                <div>
                  <span class="text-[10px] font-bold uppercase tracking-wider text-blue-600 block">Hasil Pelacakan Dokumen Warga</span>
                  <h4 class="font-extrabold text-slate-900 text-sm sm:text-base m-0">${namaPemohon} <span class="font-mono text-xs font-semibold text-slate-500">(NIK: ${nik})</span></h4>
                </div>
                <div class="flex flex-wrap gap-1.5 text-[10px] font-bold">
                  <span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">Total: ${filtered.length}</span>
                  ${countSelesai > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800">Selesai: ${countSelesai}</span>` : ''}
                  ${countProsesTte > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-blue-100 text-blue-800">Proses TTE: ${countProsesTte}</span>` : ''}
                  ${countMenunggu > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800">Menunggu: ${countMenunggu}</span>` : ''}
                  ${countDitolak > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-red-100 text-red-800">Ditolak: ${countDitolak}</span>` : ''}
                </div>
              </div>
              <div class="space-y-3.5">
                ${itemsHtml}
              </div>
            </div>
          `;
        })
        .catch(function (err) {
          resArea.innerHTML = `<div class="text-center py-6 text-red-500 font-semibold">${err.message}</div>`;
        });
    }

    function showLoginScreen() {
      document.getElementById('mainApp').style.display = 'none';
      document.getElementById('appWarga').style.display = 'none';
      document.getElementById('appLogin').style.display = 'flex';
      hilangkanSplashLoader();
    }

    // =========================================================================
    // ENGINE TEMA 16 JUTA WARNA (24-BIT RGB/HEX) PERSONAL SETIAP USER
    // =========================================================================
    let currentActiveUsername = '';
    let currentUserThemeColor = '#0066ff';

    function normalizeHexColor(hex) {
      if (!hex || typeof hex !== 'string') return '#0066ff';
      const cleaned = hex.trim();
      if (/^#[0-9A-Fa-f]{6}$/.test(cleaned)) return cleaned.toLowerCase();
      if (/^[0-9A-Fa-f]{6}$/.test(cleaned)) return '#' + cleaned.toLowerCase();
      return '#0066ff';
    }

    function hexToRgbChannels(hex) {
      const clean = normalizeHexColor(hex).replace('#', '');
      return {
        r: parseInt(clean.substring(0, 2), 16),
        g: parseInt(clean.substring(2, 4), 16),
        b: parseInt(clean.substring(4, 6), 16)
      };
    }

    function rgbToHexStr(r, g, b) {
      const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
      return '#' + [clamp(r), clamp(g), clamp(b)].map(v => v.toString(16).padStart(2, '0')).join('');
    }

    function mixRgbWithWhite(r, g, b, colorWeight) {
      const w = Math.max(0, Math.min(1, colorWeight));
      return {
        r: Math.round(r * w + 255 * (1 - w)),
        g: Math.round(g * w + 255 * (1 - w)),
        b: Math.round(b * w + 255 * (1 - w))
      };
    }

    function applyUserThemeColor(hexInput) {
      const hex = normalizeHexColor(hexInput);
      currentUserThemeColor = hex;
      const { r, g, b } = hexToRgbChannels(hex);

      // Hitung variasi gelap untuk hover & pastel lembut untuk kanvas/sidebar glassmorphism
      const hoverHex = rgbToHexStr(r * 0.82, g * 0.82, b * 0.82);
      const bgBase = mixRgbWithWhite(r, g, b, 0.20);
      const mesh1 = mixRgbWithWhite(r, g, b, 0.36);
      const mesh2 = mixRgbWithWhite(r, g, b, 0.12);
      const mesh3 = mixRgbWithWhite(r, g, b, 0.08);
      const mesh4 = mixRgbWithWhite(r, g, b, 0.26);
      const gradStart = mixRgbWithWhite(r, g, b, 0.25);
      const gradMid = mixRgbWithWhite(r, g, b, 0.15);
      const gradEnd = mixRgbWithWhite(r, g, b, 0.08);
      const sidebar1 = mixRgbWithWhite(r, g, b, 0.16);
      const sidebar2 = mixRgbWithWhite(r, g, b, 0.11);
      const glassBg = mixRgbWithWhite(r, g, b, 0.04);
      const glassStrong = mixRgbWithWhite(r, g, b, 0.02);
      const borderSubtle = mixRgbWithWhite(r, g, b, 0.18);

      const root = document.documentElement;
      root.style.setProperty('--accent-primary', hex);
      root.style.setProperty('--accent-hover', hoverHex);
      root.style.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
      root.style.setProperty('--theme-bg-base', rgbToHexStr(bgBase.r, bgBase.g, bgBase.b));
      root.style.setProperty('--theme-mesh-1', `rgba(${mesh1.r}, ${mesh1.g}, ${mesh1.b}, 0.85)`);
      root.style.setProperty('--theme-mesh-2', `rgba(${mesh2.r}, ${mesh2.g}, ${mesh2.b}, 0.92)`);
      root.style.setProperty('--theme-mesh-3', `rgba(${mesh3.r}, ${mesh3.g}, ${mesh3.b}, 0.82)`);
      root.style.setProperty('--theme-mesh-4', `rgba(${mesh4.r}, ${mesh4.g}, ${mesh4.b}, 0.85)`);
      root.style.setProperty('--theme-grad-start', rgbToHexStr(gradStart.r, gradStart.g, gradStart.b));
      root.style.setProperty('--theme-grad-mid', rgbToHexStr(gradMid.r, gradMid.g, gradMid.b));
      root.style.setProperty('--theme-grad-end', rgbToHexStr(gradEnd.r, gradEnd.g, gradEnd.b));
      root.style.setProperty('--theme-sidebar-1', `rgba(${sidebar1.r}, ${sidebar1.g}, ${sidebar1.b}, 0.86)`);
      root.style.setProperty('--theme-sidebar-2', `rgba(${sidebar2.r}, ${sidebar2.g}, ${sidebar2.b}, 0.82)`);
      root.style.setProperty('--glass-bg', `rgba(${glassBg.r}, ${glassBg.g}, ${glassBg.b}, 0.82)`);
      root.style.setProperty('--glass-bg-strong', `rgba(${glassStrong.r}, ${glassStrong.g}, ${glassStrong.b}, 0.90)`);
      root.style.setProperty('--glass-border-subtle', `rgba(${borderSubtle.r}, ${borderSubtle.g}, ${borderSubtle.b}, 0.75)`);

      const dot = document.getElementById('navbarThemeColorDot');
      if (dot) dot.style.backgroundColor = hex;

      const hexBadge = document.getElementById('sidebarThemeHexBadge');
      if (hexBadge) hexBadge.innerText = hex.toUpperCase();

      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute('content', hex);
    }

    function previewTemaWarnaLive(hexVal, syncSource = '') {
      let formatted = (hexVal || '').toString().trim();
      if (!formatted.startsWith('#')) formatted = '#' + formatted;
      if (!/^#[0-9A-Fa-f]{6}$/.test(formatted)) return;

      const cleanHex = formatted.toLowerCase();
      applyUserThemeColor(cleanHex);

      const pickerEl = document.getElementById('inputColorPicker16M');
      const textEl = document.getElementById('inputHexText16M');
      const rgbBadgeEl = document.getElementById('badgeRgbPreview16M');
      const bannerPreviewEl = document.getElementById('boxLivePreviewTheme16M');

      if (pickerEl && syncSource !== 'picker') pickerEl.value = cleanHex;
      if (textEl && syncSource !== 'text') textEl.value = cleanHex.toUpperCase();
      if (rgbBadgeEl) {
        const { r, g, b } = hexToRgbChannels(cleanHex);
        rgbBadgeEl.innerText = `RGB(${r}, ${g}, ${b})`;
      }
      if (bannerPreviewEl) {
        bannerPreviewEl.style.background = `linear-gradient(135deg, ${cleanHex} 0%, var(--accent-hover) 100%)`;
      }
    }

    let currentUserSurfaceStyle = 'crystal';

    function normalizeSurfaceStyle(styleVal) {
      const allowed = ['crystal', 'dark', 'paper', 'aurora'];
      const clean = (styleVal || '').toString().trim().toLowerCase();
      return allowed.includes(clean) ? clean : 'crystal';
    }

    function applyUserSurfaceStyle(styleInput, persistNow = false) {
      const valid = normalizeSurfaceStyle(styleInput);
      currentUserSurfaceStyle = valid;
      document.body.setAttribute('data-surface', valid);

      if (valid !== 'dark') {
        try { localStorage.setItem('last_light_surface_style', valid); } catch (e) {}
      }

      if (persistNow) {
        try {
          if (currentActiveUsername) {
            localStorage.setItem('user_surface_style_' + currentActiveUsername.toLowerCase(), valid);
          }
          localStorage.setItem('last_active_surface_style', valid);
        } catch (e) {}
      }

      const navIcon = document.getElementById('iconNavbarSurfaceToggle');
      const navBtn = document.getElementById('btnNavbarSurfaceToggle');
      if (navIcon) {
        navIcon.className = valid === 'dark' ? 'fas fa-sun text-amber-400 text-xs' : 'fas fa-moon text-indigo-600 text-xs';
      }
      if (navBtn) {
        navBtn.title = valid === 'dark' ? 'Mode Gelap Aktif (Klik untuk Mode Terang)' : 'Aktifkan Midnight Dark Mode';
      }

      document.querySelectorAll('.surface-style-card').forEach(card => {
        card.classList.toggle('active', card.getAttribute('data-surface-option') === valid);
      });
    }

    function toggleQuickDarkModeAdmin() {
      const lastLight = normalizeSurfaceStyle(localStorage.getItem('last_light_surface_style') || 'crystal');
      const nextStyle = currentUserSurfaceStyle === 'dark' ? (lastLight === 'dark' ? 'crystal' : lastLight) : 'dark';
      applyUserSurfaceStyle(nextStyle, true);
      const labelMap = {
        crystal: 'Crystal Glass',
        dark: 'Midnight Dark Mode',
        paper: 'Clean Paper',
        aurora: 'Aurora Living'
      };
      if (typeof Swal !== 'undefined') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: `Tema: ${labelMap[nextStyle] || nextStyle}`,
          showConfirmButton: false,
          timer: 1400
        });
      }
    }

    function bukaModalTemaWarna() {
      const savedBeforeOpen = currentUserThemeColor || '#0066ff';
      const activeSurface = normalizeSurfaceStyle(currentUserSurfaceStyle);
      const { r, g, b } = hexToRgbChannels(savedBeforeOpen);

      const surfaceOptions = [
        {
          id: 'crystal',
          name: 'Crystal Glass',
          desc: 'Kaca buram lembut',
          swatch: 'background: linear-gradient(135deg, #dbeafe 0%, #bfdbfe 55%, #ecfdf5 100%);'
        },
        {
          id: 'dark',
          name: 'Midnight Dark',
          desc: 'Gelap nyaman mata',
          swatch: 'background: linear-gradient(135deg, #0b1120 0%, #1e293b 65%, #0f172a 100%);'
        },
        {
          id: 'paper',
          name: 'Clean Paper',
          desc: 'Putih fokus minimalis',
          swatch: 'background: linear-gradient(135deg, #ffffff 0%, #f8fafc 60%, #e2e8f0 100%);'
        },
        {
          id: 'aurora',
          name: 'Aurora Living',
          desc: 'Gradasi hidup halus',
          swatch: 'background: linear-gradient(125deg, #bae6fd 0%, #ddd6fe 45%, #a7f3d0 100%);'
        }
      ];

      const surfaceCardsHtml = surfaceOptions.map(s => `
        <button type="button" data-surface-option="${s.id}" onclick="applyUserSurfaceStyle('${s.id}', false)"
          class="surface-style-card ${activeSurface === s.id ? 'active' : ''}">
          <div class="surface-preview-swatch" style="${s.swatch}">
            <span class="absolute bottom-1.5 right-1.5 w-3.5 h-3.5 rounded-full border border-white/80 shadow-sm" style="background: var(--accent-primary);"></span>
          </div>
          <div class="text-[11px] font-extrabold text-slate-800 leading-tight truncate">${s.name}</div>
          <div class="text-[9.5px] text-slate-500 mt-0.5 truncate">${s.desc}</div>
        </button>
      `).join('');

      const presets = [
        { name: 'Figma Sky', hex: '#0066ff' },
        { name: 'Royal Blue', hex: '#2563eb' },
        { name: 'Ocean Teal', hex: '#0d9488' },
        { name: 'Emerald', hex: '#059669' },
        { name: 'Mint Leaf', hex: '#10b981' },
        { name: 'Cyan Ice', hex: '#0284c7' },
        { name: 'Indigo Pro', hex: '#4f46e5' },
        { name: 'Amethyst', hex: '#7c3aed' },
        { name: 'Berry Pink', hex: '#c026d3' },
        { name: 'Rose Coral', hex: '#e11d48' },
        { name: 'Sunset', hex: '#ea580c' },
        { name: 'Slate Dark', hex: '#334155' }
      ];

      const presetsHtml = presets.map(p => `
        <button type="button" onclick="previewTemaWarnaLive('${p.hex}')"
          class="flex items-center gap-2 p-2 rounded-xl border border-slate-200/90 bg-white hover:border-slate-400 transition-all text-left shadow-sm">
          <span class="w-5 h-5 rounded-lg shrink-0 shadow-inner border border-black/10" style="background-color: ${p.hex};"></span>
          <div class="min-w-0">
            <div class="text-[11px] font-bold text-slate-800 truncate">${p.name}</div>
            <div class="text-[9.5px] font-mono text-slate-400 uppercase">${p.hex}</div>
          </div>
        </button>
      `).join('');

      const modalHtml = `
        <div class="modal fade" id="modalTemaWarna16M" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered" role="document">
            <div class="modal-content overflow-hidden rounded-3xl border-0 shadow-2xl">
              <div id="boxLivePreviewTheme16M" class="modal-header text-white p-5" style="background: linear-gradient(135deg, ${savedBeforeOpen} 0%, var(--accent-hover) 100%);">
                <div>
                  <span class="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[9.5px] font-extrabold uppercase tracking-wider">Personal Theme Studio</span>
                  <h5 class="modal-title font-extrabold text-base flex items-center gap-2 mt-1">
                    <i class="fas fa-palette"></i>
                    <span>Kustomisasi 16 Juta Warna Tema</span>
                  </h5>
                </div>
                <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-5 sm:p-6 bg-slate-50/90 space-y-5">
                <div class="p-3.5 rounded-2xl bg-white border border-slate-200/90 text-xs text-slate-600 flex items-start gap-3 shadow-sm">
                  <i class="fas fa-user-check text-base mt-0.5" style="color: var(--accent-primary);"></i>
                  <div>
                    <strong class="text-slate-800 block">Tersimpan Khusus untuk Akun Anda (${currentActiveUsername ? '@' + currentActiveUsername : 'User Aktif'})</strong>
                    <span>${currentUserRole === 'admin'
                      ? 'Sebagai <strong>Administrator Utama</strong>, warna tema Anda juga otomatis diterapkan pada halaman publik <strong>Portal Layanan Mandiri Warga</strong>.'
                      : 'Warna ini khusus untuk ruang kerja akun Anda sendiri (Halaman publik Portal Layanan Mandiri Warga tetap mengikuti warna tema Administrator Utama).'}</span>
                  </div>
                </div>

                ${currentUserRole === 'admin' ? `
                <label class="flex items-start gap-2.5 p-3.5 rounded-2xl bg-white border border-slate-200/90 cursor-pointer text-xs text-slate-700 shadow-sm m-0">
                  <input type="checkbox" id="chkApplyThemeToPortalWarga" checked class="mt-0.5 w-4 h-4 rounded cursor-pointer">
                  <div>
                    <strong class="text-slate-900 block">Terapkan juga ke Portal Layanan Mandiri Warga</strong>
                    <span class="text-[11px] text-slate-500">Jika dicentang, warga yang membuka Portal Layanan Mandiri secara online akan melihat tema warna ini.</span>
                  </div>
                </label>
                ` : ''}

                <!-- Pilihan Gaya Permukaan (4 Surface Modes) -->
                <div class="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm space-y-2.5">
                  <div class="flex items-center justify-between">
                    <label class="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 m-0">Gaya Permukaan (Surface Mode)</label>
                    <span class="text-[10px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">Live Preview</span>
                  </div>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    ${surfaceCardsHtml}
                  </div>
                </div>

                <!-- Pemilih Spektrum 16,7 Juta Warna (24-Bit TrueColor) -->
                <div class="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm space-y-3">
                  <div class="flex items-center justify-between">
                    <label class="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 m-0">Spektrum Bebas 16.777.216 Warna (RGB 24-Bit)</label>
                    <span id="badgeRgbPreview16M" class="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">RGB(${r}, ${g}, ${b})</span>
                  </div>
                  <div class="flex items-center gap-3">
                    <label for="inputColorPicker16M" class="relative cursor-pointer shrink-0 group" title="Klik untuk membuka palet 16 juta warna">
                      <input type="color" id="inputColorPicker16M" value="${savedBeforeOpen}"
                        oninput="previewTemaWarnaLive(this.value, 'picker')"
                        class="w-14 h-12 rounded-xl cursor-pointer border-2 border-slate-200 p-0.5 bg-white shadow-sm">
                    </label>
                    <div class="flex-1">
                      <div class="text-[10.5px] font-semibold text-slate-500 mb-1">Kode Warna HEX (#RRGGBB):</div>
                      <input type="text" id="inputHexText16M" maxlength="7" value="${savedBeforeOpen.toUpperCase()}"
                        oninput="previewTemaWarnaLive(this.value, 'text')"
                        class="form-control font-mono font-extrabold text-sm uppercase tracking-wider" placeholder="#0066FF">
                    </div>
                  </div>
                  <div class="text-[11px] text-slate-500">
                    <i class="fas fa-magic mr-1" style="color: var(--accent-primary);"></i> Geser kursor pada kotak warna di atas untuk melihat perubahan latar kaca (*glassmorphism*), sidebar, dan tombol secara *real-time*.
                  </div>
                </div>

                <!-- Pilihan Cepat (Preset Favorit) -->
                <div>
                  <label class="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 block mb-2">Inspirasi Warna Cepat:</label>
                  <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    ${presetsHtml}
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-white p-4 flex justify-between items-center border-t border-slate-100">
                <button type="button" onclick="previewTemaWarnaLive('#0066ff'); applyUserSurfaceStyle('crystal', false)" class="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-2.5 px-3.5 rounded-xl transition-colors flex items-center gap-1.5">
                  <i class="fas fa-undo text-[10px]"></i> Reset Default
                </button>
                <div class="flex items-center gap-2">
                  <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs py-2.5 px-4 rounded-xl transition-colors" data-dismiss="modal">Tutup</button>
                  <button type="button" onclick="simpanTemaWarnaUser()" class="btn-primary text-white font-bold text-xs py-2.5 px-5 rounded-xl shadow-md transition-all flex items-center gap-1.5">
                    <i class="fas fa-save"></i> Simpan Tema Saya
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      const container = document.getElementById('modalContainer');
      if (container) {
        container.innerHTML = modalHtml;
        $('#modalTemaWarna16M').modal('show');
      }
    }

    function simpanTemaWarnaUser() {
      const chosenHex = normalizeHexColor(currentUserThemeColor);
      const chosenSurface = normalizeSurfaceStyle(currentUserSurfaceStyle);
      applyUserThemeColor(chosenHex);
      applyUserSurfaceStyle(chosenSurface, true);

      const chkPortal = document.getElementById('chkApplyThemeToPortalWarga');
      const applyToPortalWarga = (currentUserRole === 'admin') && (!chkPortal || chkPortal.checked);

      if (currentActiveUsername) {
        localStorage.setItem('user_theme_color_' + currentActiveUsername.toLowerCase(), chosenHex);
      }
      localStorage.setItem('last_active_theme_color', chosenHex);
      if (applyToPortalWarga) {
        localStorage.setItem('portal_warga_theme_color', chosenHex);
      }

      Swal.fire({
        title: 'Menyimpan Tema Personal...',
        text: 'Menyimpan kode warna ' + chosenHex.toUpperCase() + ' ke profil akun Anda',
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
      });

      amankanPanggilanGAS('updateThemeColorAktif', chosenHex, applyToPortalWarga)
        .then(function () {
          Swal.close();
          $('#modalTemaWarna16M').modal('hide');
          Swal.fire({
            icon: 'success',
            title: 'Tema Tersimpan!',
            text: applyToPortalWarga
              ? `Warna tema ${chosenHex.toUpperCase()} telah disimpan untuk akun Admin Anda dan diterapkan ke Portal Layanan Mandiri Warga.`
              : `Warna tema ${chosenHex.toUpperCase()} telah disimpan khusus untuk akun Anda.`,
            timer: 1800,
            showConfirmButton: false
          });
        })
        .catch(function (err) {
          Swal.close();
          $('#modalTemaWarna16M').modal('hide');
          Swal.fire({
            icon: 'info',
            title: 'Tersimpan di Perangkat Ini',
            text: `Tema ${chosenHex.toUpperCase()} telah aktif di browser Anda. (Pastikan Code.gs terbaru sudah di-deploy ke Google Apps Script untuk sinkronisasi awan: ${err.message})`
          });
        });
    }

    const MAX_ACTIVE_DEVICES_CLIENT = 2;

    function registerLocalActiveDeviceToken(username, newToken) {
      if (!username || !newToken) return;
      const key = 'mock_active_device_tokens_list_' + username.toString().trim().toLowerCase();
      let list = [];
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) list = parsed.filter(Boolean);
        }
      } catch (e) {}

      list = list.filter(t => t !== newToken);
      list.push(newToken);
      while (list.length > MAX_ACTIVE_DEVICES_CLIENT) {
        const evicted = list.shift(); // Buang sesi yang paling awal login (FIFO)
        if (evicted) localStorage.removeItem('mock_session_meta_' + evicted);
      }
      try {
        localStorage.setItem(key, JSON.stringify(list));
        const devInfo = (typeof getClientDeviceMetadata === 'function') ? getClientDeviceMetadata() : {};
        const nowStr = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
        localStorage.setItem('mock_session_meta_' + newToken, JSON.stringify({
          ...devInfo,
          login_time: nowStr,
          last_active: nowStr,
          last_active_ms: Date.now()
        }));
      } catch (e) {}
    }

    function removeLocalActiveDeviceToken(username, tokenToRemove) {
      if (!username || !tokenToRemove) return;
      const key = 'mock_active_device_tokens_list_' + username.toString().trim().toLowerCase();
      try {
        localStorage.removeItem('mock_session_meta_' + tokenToRemove);
        const raw = localStorage.getItem(key);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const updated = parsed.filter(t => t !== tokenToRemove);
          localStorage.setItem(key, JSON.stringify(updated));
        }
      } catch (e) {}
    }

    let isHandlingForceKick = false;

    window.handleForceKickSession = function (reasonMsg) {
      if (isHandlingForceKick) return;
      const mainAppEl = document.getElementById('mainApp');
      if (!mainAppEl || mainAppEl.style.display === 'none') return;

      isHandlingForceKick = true;
      localStorage.removeItem('auth_token');
      sessionStorage.removeItem('mock_session');
      currentUserRole = '';
      currentActiveUsername = '';
      if (typeof deinitAdminChat === 'function') {
        deinitAdminChat();
      }
      if (typeof deinitRealtimeNotifEngine === 'function') {
        deinitRealtimeNotifEngine();
      }
      if ($('.modal.show').length > 0) {
        $('.modal').modal('hide');
      }
      switchKeLoginAdmin();

      Swal.fire({
        icon: 'warning',
        title: 'Sesi Dikeluarkan Otomatis!',
        html: `<p class="text-xs text-slate-600 leading-relaxed">${reasonMsg || 'Batas maksimal 2 perangkat aktif (Web/PC & HP) telah terlampaui. Karena akun Anda baru saja login pada perangkat ke-3, sesi yang paling awal login telah di-logout otomatis.'}</p>`,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Mengerti',
        allowOutsideClick: false
      }).then(() => {
        isHandlingForceKick = false;
      });
    };

    // Deteksi instan di browser yang sama (antar-tab) jika akun yang sama login melebihi 2 sesi aktif atau di-logout paksa oleh Admin
    window.addEventListener('storage', function (e) {
      if (!currentActiveUsername) return;
      const expectedKey = 'mock_active_device_tokens_list_' + currentActiveUsername.toLowerCase();
      if (e.key === expectedKey && e.newValue) {
        const myToken = localStorage.getItem('auth_token');
        if (myToken) {
          try {
            const activeList = JSON.parse(e.newValue);
            if (Array.isArray(activeList) && activeList.indexOf(myToken) === -1) {
              const kickReason = localStorage.getItem('mock_kicked_reason_' + myToken);
              if (kickReason === 'ADMIN_FORCE_LOGOUT') {
                localStorage.removeItem('mock_kicked_reason_' + myToken);
                window.handleForceKickSession('Sesi login Anda pada perangkat ini telah diakhiri (di-logout) dari jarak jauh oleh Administrator.');
              } else if (activeList.length > 0) {
                window.handleForceKickSession('Akun @' + currentActiveUsername + ' telah login pada lebih dari 2 perangkat/sesi. Sesi paling awal ini otomatis dikeluarkan.');
              }
            }
          } catch (err) {}
        }
      }
    });

    function getDefaultUiAvatarUrl(nama, size = 80) {
      const hexBg = (currentUserThemeColor || '#0D8ABC').replace('#', '');
      return `https://ui-avatars.com/api/?name=${encodeURIComponent(nama || 'User')}&background=${hexBg}&color=fff&rounded=true&size=${size}`;
    }

    function applyUserAvatarEverywhere(avatarUrl, namaUser) {
      const cleanName = namaUser || (document.getElementById('namaLogin') ? document.getElementById('namaLogin').innerText.trim() : 'User');
      const finalUrl = (avatarUrl && avatarUrl.toString().trim() !== '')
        ? avatarUrl.toString().trim()
        : getDefaultUiAvatarUrl(cleanName, 96);

      const sidebarAvatar = document.getElementById('sidebarAvatar');
      if (sidebarAvatar) sidebarAvatar.src = finalUrl;

      const navbarAvatar = document.getElementById('navbarUserAvatar');
      if (navbarAvatar) navbarAvatar.src = finalUrl;

      const modalPreview = document.getElementById('profilModalAvatarPreview');
      if (modalPreview) modalPreview.src = finalUrl;
    }

    function showMainAppScreen(user) {
      isHandlingForceKick = false;
      if (user && user.token) {
        localStorage.setItem('auth_token', user.token);
        if (user.username) {
          registerLocalActiveDeviceToken(user.username, user.token);
        }
      }
      currentUserRole = user.role || 'petugas';
      currentActiveUsername = (user && user.username) ? user.username.toString().trim() : '';

      // Terapkan warna tema personal milik user yang sedang login
      const localUserTheme = currentActiveUsername
        ? localStorage.getItem('user_theme_color_' + currentActiveUsername.toLowerCase())
        : null;
      const initialTheme = (user && user.theme_color) || localUserTheme || '#0066ff';
      applyUserThemeColor(initialTheme);
      const localUserSurface = currentActiveUsername
        ? localStorage.getItem('user_surface_style_' + currentActiveUsername.toLowerCase())
        : null;
      applyUserSurfaceStyle(localUserSurface || localStorage.getItem('last_active_surface_style') || 'crystal', false);
      if (currentActiveUsername && user && user.theme_color) {
        localStorage.setItem('user_theme_color_' + currentActiveUsername.toLowerCase(), normalizeHexColor(user.theme_color));
      }

      // Terapkan Foto Avatar kustom milik user yang sedang login
      const localUserAvatar = currentActiveUsername
        ? localStorage.getItem('user_avatar_url_' + currentActiveUsername.toLowerCase())
        : '';
      const initialAvatar = (user && user.avatar_url) || localUserAvatar || '';
      if (currentActiveUsername && user && user.avatar_url) {
        localStorage.setItem('user_avatar_url_' + currentActiveUsername.toLowerCase(), user.avatar_url);
      }

      // Sinkronkan warna tema & foto avatar dari database Users di latar belakang
      if (!user || !user.theme_color || typeof user.avatar_url === 'undefined') {
        amankanPanggilanGAS('getProfilAktif')
          .then(function (profil) {
            if (profil && profil.username) {
              currentActiveUsername = profil.username.toString().trim();
              if (profil.theme_color) {
                applyUserThemeColor(profil.theme_color);
                localStorage.setItem('user_theme_color_' + currentActiveUsername.toLowerCase(), normalizeHexColor(profil.theme_color));
              }
              if (typeof profil.avatar_url !== 'undefined') {
                if (profil.avatar_url) {
                  localStorage.setItem('user_avatar_url_' + currentActiveUsername.toLowerCase(), profil.avatar_url);
                }
                applyUserAvatarEverywhere(profil.avatar_url || localStorage.getItem('user_avatar_url_' + currentActiveUsername.toLowerCase()) || '', profil.nama || user.nama);
              }
            }
          })
          .catch(function () {});
      }

      document.getElementById('appLogin').style.display = 'none';
      document.getElementById('appWarga').style.display = 'none';
      document.getElementById('mainApp').style.display = 'block';
      document.getElementById('namaLogin').innerText = user.nama || 'Administrator';

      const sidebarNama = document.getElementById('sidebarNamaLogin');
      if (sidebarNama) sidebarNama.innerText = user.nama || 'Administrator';
      const sidebarRole = document.getElementById('sidebarRole');
      if (sidebarRole) sidebarRole.innerText = user.role === 'admin' ? 'Administrator' : 'Petugas Desa';
      applyUserAvatarEverywhere(initialAvatar, user.nama || 'User');

      const menuPengaturan = document.getElementById('menu-pengaturan');
      if (menuPengaturan) {
        if (currentUserRole === 'admin' || currentUserRole === 'petugas') {
          menuPengaturan.style.display = 'block';
        } else {
          menuPengaturan.style.display = 'none';
        }
      }

      // Cek apakah ada shortcut langsung dari ikon aplikasi Android (misal ?mode=admin&tab=buat-surat)
      const urlParams = new URLSearchParams(window.location.search);
      const initialTab = urlParams.get('tab');
      if (initialTab === 'buat-surat') {
        buatSurat();
      } else if (initialTab === 'mandiri') {
        loadPermintaanSuratMandiri();
      } else {
        loadDashboard();
      }
      hilangkanSplashLoader();
      initAdminChat();
      initRealtimeNotifEngine();
    }

    // =========================================================================
    // PROTEKSI BATAS PERCOBAAN LOGIN BERTINGKAT (3X SALAH -> KUNCI 1, 2, 3... MENIT)
    // =========================================================================
    const LOGIN_LOCK_STORAGE_KEY = 'admin_login_lock_state_v1';
    let loginLockCountdownTimer = null;

    function getLocalLoginLockState() {
      try {
        const raw = localStorage.getItem(LOGIN_LOCK_STORAGE_KEY);
        if (!raw) return { fails: 0, lockLevel: 0, lockUntil: 0 };
        return JSON.parse(raw);
      } catch (e) {
        return { fails: 0, lockLevel: 0, lockUntil: 0 };
      }
    }

    function saveLocalLoginLockState(state) {
      try {
        localStorage.setItem(LOGIN_LOCK_STORAGE_KEY, JSON.stringify(state));
      } catch (e) {}
    }

    function resetLocalLoginLockState() {
      try {
        localStorage.removeItem(LOGIN_LOCK_STORAGE_KEY);
      } catch (e) {}
      if (loginLockCountdownTimer) {
        clearInterval(loginLockCountdownTimer);
        loginLockCountdownTimer = null;
      }
      const banner = document.getElementById('loginLockoutBanner');
      if (banner) {
        banner.className = 'hidden';
        banner.innerHTML = '';
      }
      setFormLoginDisabled(false);
    }

    function setFormLoginDisabled(isLocked, countdownText = '') {
      const inputU = document.getElementById('loginUsername');
      const inputP = document.getElementById('loginPassword');
      const btn = document.getElementById('btnSubmitLogin');
      const btnText = document.getElementById('btnSubmitLoginText');
      const btnIcon = document.getElementById('btnSubmitLoginIcon');

      if (inputU) inputU.disabled = isLocked;
      if (inputP) inputP.disabled = isLocked;
      if (btn) {
        btn.disabled = isLocked;
        if (isLocked) {
          btn.className = 'w-full bg-slate-300 text-slate-600 font-bold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 text-sm cursor-not-allowed';
        } else {
          btn.className = 'w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-xl shadow-lg shadow-blue-600/25 transition-all flex items-center justify-center gap-2 text-sm';
        }
      }
      if (btnText) {
        btnText.innerText = isLocked ? `Terkunci (${countdownText})` : 'Masuk ke Panel Admin';
      }
      if (btnIcon) {
        btnIcon.className = isLocked ? 'fas fa-lock text-xs' : 'fas fa-arrow-right text-xs';
      }
    }

    function formatDetikKeMenitDetik(totalSeconds) {
      const m = Math.floor(totalSeconds / 60);
      const s = totalSeconds % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    function tampilkanBannerPeringatanPercobaan(fails, sisaPercobaan, nextLockMinutes) {
      const banner = document.getElementById('loginLockoutBanner');
      if (!banner) return;
      banner.className = 'p-3.5 rounded-2xl border border-amber-300 bg-amber-50/95 text-amber-900 text-xs leading-relaxed fade-in block';
      banner.innerHTML = `
        <div class="flex items-start gap-2.5">
          <div class="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
            <i class="fas fa-exclamation-triangle text-xs"></i>
          </div>
          <div class="flex-1">
            <div class="font-extrabold text-amber-950 flex items-center justify-between">
              <span>Percobaan Gagal (${fails} / 3)</span>
              <span class="px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 text-[10px] font-mono font-bold">Sisa ${sisaPercobaan}x</span>
            </div>
            <p class="text-[11px] text-amber-800 mt-0.5 m-0">
              Username atau kata sandi salah. Jika salah <strong>${sisaPercobaan} kali lagi</strong>, akses login akan dikunci selama <strong>${nextLockMinutes} menit</strong>.
            </p>
          </div>
        </div>
      `;
    }

    function mulaiHitungMundurLockout(lockUntilMs, lockMinutes) {
      if (loginLockCountdownTimer) {
        clearInterval(loginLockCountdownTimer);
        loginLockCountdownTimer = null;
      }

      const banner = document.getElementById('loginLockoutBanner');
      const nextPenalty = (parseInt(lockMinutes, 10) || 1) + 1;

      function tick() {
        const now = Date.now();
        const remainingSec = Math.ceil((lockUntilMs - now) / 1000);

        if (remainingSec <= 0) {
          clearInterval(loginLockCountdownTimer);
          loginLockCountdownTimer = null;
          setFormLoginDisabled(false);

          if (banner) {
            banner.className = 'p-3 rounded-2xl border border-blue-200 bg-blue-50/90 text-blue-900 text-xs leading-relaxed fade-in block';
            banner.innerHTML = `
              <div class="flex items-center gap-2">
                <i class="fas fa-unlock-alt text-blue-600"></i>
                <span>Masa penguncian selesai. Anda memiliki <strong>3 kesempatan</strong> (jika masih gagal 3x, akan dikunci <strong>${nextPenalty} menit</strong>).</span>
              </div>
            `;
          }
          return;
        }

        const formattedTime = formatDetikKeMenitDetik(remainingSec);
        setFormLoginDisabled(true, formattedTime);

        if (banner) {
          banner.className = 'p-3.5 rounded-2xl border border-red-300 bg-red-50/95 text-red-900 text-xs leading-relaxed fade-in block shadow-sm';
          banner.innerHTML = `
            <div class="flex items-start gap-3">
              <div class="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm animate-pulse">
                <i class="fas fa-user-lock text-sm"></i>
              </div>
              <div class="flex-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="font-extrabold text-red-950 uppercase tracking-wider text-[11px]">Login Terkunci (${lockMinutes} Menit)</span>
                  <span class="px-2.5 py-0.5 rounded-lg bg-red-600 text-white font-mono font-extrabold text-xs shadow-sm">${formattedTime}</span>
                </div>
                <p class="text-[11px] text-red-800 mt-1 m-0">
                  Batas 3 kali percobaan gagal telah terlampaui. Silakan tunggu hingga hitung mundur selesai. <em>(Jika gagal 3x lagi, waktu kunci berikutnya naik menjadi <strong>${nextPenalty} menit</strong>).</em>
                </p>
              </div>
            </div>
          `;
        }
      }

      tick();
      loginLockCountdownTimer = setInterval(tick, 1000);
    }

    function cekStatusLockoutLokal() {
      const state = getLocalLoginLockState();
      const now = Date.now();
      if (state.lockUntil && now < state.lockUntil) {
        mulaiHitungMundurLockout(state.lockUntil, state.lockLevel || 1);
        return true;
      }
      if (state.fails > 0 && state.fails < 3) {
        const sisa = 3 - state.fails;
        const nextMin = (state.lockLevel || 0) + 1;
        tampilkanBannerPeringatanPercobaan(state.fails, sisa, nextMin);
      }
      setFormLoginDisabled(false);
      return false;
    }

    function tanganiKegagalanLogin(errMsg) {
      const msg = (errMsg || '').toString();
      const now = Date.now();

      // 1. Jika backend mengirimkan kode terstruktur LOCKED|remainingSec|lockLevel|pesan
      if (msg.indexOf('LOCKED|') === 0) {
        const parts = msg.split('|');
        const remainingSec = parseInt(parts[1], 10) || 60;
        const lockLevel = parseInt(parts[2], 10) || 1;
        const lockUntil = now + (remainingSec * 1000);

        const state = { fails: 0, lockLevel: lockLevel, lockUntil: lockUntil };
        saveLocalLoginLockState(state);
        mulaiHitungMundurLockout(lockUntil, lockLevel);

        Swal.fire({
          icon: 'error',
          title: `Login Terkunci ${lockLevel} Menit!`,
          html: `<p class="text-xs text-slate-600 leading-relaxed">Anda telah salah memasukkan Username atau Kata Sandi sebanyak <strong>3 kali</strong>.<br><br>Akses login dikunci selama <strong>${lockLevel} menit</strong>. Jika nanti gagal 3 kali lagi, waktu penguncian akan bertambah menjadi <strong>${lockLevel + 1} menit</strong>.</p>`,
          confirmButtonColor: '#dc2626',
          confirmButtonText: 'Mengerti'
        });
        return;
      }

      // 2. Jika backend mengirimkan kode terstruktur ATTEMPT|fails|sisa|nextLockMinutes|pesan
      if (msg.indexOf('ATTEMPT|') === 0) {
        const parts = msg.split('|');
        const fails = parseInt(parts[1], 10) || 1;
        const sisa = parseInt(parts[2], 10) || (3 - fails);
        const nextLockMin = parseInt(parts[3], 10) || 1;

        const state = getLocalLoginLockState();
        state.fails = fails;
        state.lockLevel = nextLockMin - 1;
        state.lockUntil = 0;
        saveLocalLoginLockState(state);

        tampilkanBannerPeringatanPercobaan(fails, sisa, nextLockMin);

        Swal.fire({
          icon: 'warning',
          title: `Username / Kata Sandi Salah (${fails}/3)`,
          html: `<p class="text-xs text-slate-600 leading-relaxed">Sisa kesempatan mencoba: <strong class="text-amber-600">${sisa} kali lagi</strong>.<br>Jika masih salah, form login akan terkunci selama <strong>${nextLockMin} menit</strong>.</p>`,
          confirmButtonColor: '#d97706'
        });
        return;
      }

      // 3. Fallback perhitungan lokal (jika menggunakan Mock Backend atau Code.gs belum di-deploy ulang)
      const state = getLocalLoginLockState();
      state.fails = (state.fails || 0) + 1;

      if (state.fails >= 3) {
        state.fails = 0;
        state.lockLevel = (state.lockLevel || 0) + 1; // 1 menit -> 2 menit -> 3 menit -> dst.
        const lockDurationSec = state.lockLevel * 60;
        state.lockUntil = now + (lockDurationSec * 1000);
        saveLocalLoginLockState(state);

        mulaiHitungMundurLockout(state.lockUntil, state.lockLevel);

        Swal.fire({
          icon: 'error',
          title: `Login Terkunci ${state.lockLevel} Menit!`,
          html: `<p class="text-xs text-slate-600 leading-relaxed">Anda telah salah memasukkan Username atau Kata Sandi sebanyak <strong>3 kali</strong>.<br><br>Akses login dikunci selama <strong>${state.lockLevel} menit</strong>. Jika nanti gagal 3 kali lagi, waktu penguncian akan bertambah menjadi <strong>${state.lockLevel + 1} menit</strong>.</p>`,
          confirmButtonColor: '#dc2626',
          confirmButtonText: 'Mengerti'
        });
      } else {
        const sisa = 3 - state.fails;
        const nextLockMin = (state.lockLevel || 0) + 1;
        saveLocalLoginLockState(state);

        tampilkanBannerPeringatanPercobaan(state.fails, sisa, nextLockMin);

        Swal.fire({
          icon: 'warning',
          title: `Username / Kata Sandi Salah (${state.fails}/3)`,
          html: `<p class="text-xs text-slate-600 leading-relaxed">Sisa kesempatan mencoba: <strong class="text-amber-600">${sisa} kali lagi</strong>.<br>Jika masih salah, form login akan terkunci selama <strong>${nextLockMin} menit</strong>.</p>`,
          confirmButtonColor: '#d97706'
        });
      }
    }

    function prosesLogin() {
      // Cegah proses login jika masih dalam periode terkunci
      if (cekStatusLockoutLokal()) {
        return;
      }

      const u = document.getElementById('loginUsername').value.trim();
      const p = document.getElementById('loginPassword').value.trim();

      if (!u || !p) {
        Swal.fire({ icon: 'warning', title: 'Input Salah', text: 'Ketik username dan password Anda.' });
        return;
      }

      Swal.fire({ title: 'Memverifikasi kredensial...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('login', u, p)
        .then(function (res) {
          Swal.close();
          // Kredensial username & password benar -> Reset counter gagal & tingkat penguncian
          resetLocalLoginLockState();

          if (res && res.status === "NEED_OTP") {
            tempLoginUsername = res.username;
            document.getElementById('loginFormContainer').style.display = 'none';
            document.getElementById('loginOtpContainer').style.display = 'block';
            document.getElementById('loginMaskedWa').innerText = '@' + res.username;
            document.getElementById('loginOtpInput').value = '';
            document.getElementById('loginOtpInput').focus();

            const setupBox = document.getElementById('loginFirstSetupQrBox');
            const qrImg = document.getElementById('loginTotpQrImage');
            const secretTxt = document.getElementById('loginTotpSecretText');
            if (setupBox) {
              if (res.is_first_setup && res.otpauth_url) {
                setupBox.style.display = 'block';
                if (qrImg) {
                  qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&ecc=M&data=${encodeURIComponent(res.otpauth_url)}`;
                  qrImg.onerror = function () {
                    this.src = `https://quickchart.io/qr?size=200&text=${encodeURIComponent(res.otpauth_url)}`;
                  };
                }
                if (secretTxt) {
                  secretTxt.innerText = formatSecretBlocks(res.totp_secret || '');
                }
              } else {
                setupBox.style.display = 'none';
              }
            }

            if (typeof google === 'undefined' || CONFIG.USE_MOCK_BACKEND) {
              document.getElementById('demoOtpTip').style.display = 'block';
            }
          } else if (res && res.status === true) {
            Swal.fire({ icon: 'success', title: 'Berhasil Masuk', text: `Selamat bertugas, ${res.nama}!`, timer: 1500, showConfirmButton: false });
            showMainAppScreen(res);
          }
        })
        .catch(function (err) {
          Swal.close();
          tanganiKegagalanLogin(err.message);
        });
    }

    function batalLoginOtp() {
      tempLoginUsername = '';
      document.getElementById('loginFormContainer').style.display = 'block';
      document.getElementById('loginOtpContainer').style.display = 'none';
      const setupBox = document.getElementById('loginFirstSetupQrBox');
      if (setupBox) setupBox.style.display = 'none';
      document.getElementById('loginPassword').value = '';
      document.getElementById('loginPassword').focus();
    }

    function prosesVerifikasiLoginOtp() {
      const otp = document.getElementById('loginOtpInput').value.trim();
      if (otp.length !== 6 || isNaN(otp)) {
        Swal.fire({ icon: 'warning', title: 'Format OTP Salah', text: 'Kode OTP harus berupa 6 digit angka.' });
        return;
      }

      Swal.fire({ title: 'Memvalidasi OTP...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('verifikasiAdminOtp', tempLoginUsername, otp)
        .then(function (user) {
          Swal.close();
          if (user && user.status) {
            Swal.fire({ icon: 'success', title: 'Sesi Terverifikasi', text: `Selamat bekerja, ${user.nama}!`, timer: 1500, showConfirmButton: false });

            document.getElementById('loginFormContainer').style.display = 'block';
            document.getElementById('loginOtpContainer').style.display = 'none';
            document.getElementById('loginUsername').value = '';
            document.getElementById('loginPassword').value = '';

            showMainAppScreen(user);
          }
        })
        .catch(function (err) {
          Swal.close();
          Swal.fire({ icon: 'error', title: 'Verifikasi Gagal', text: err.message });
        });
    }

    function cekSessionLogin() {
      amankanPanggilanGAS('cekLogin')
        .then(function (user) {
          if (user) {
            showMainAppScreen(user);
          } else {
            // Jika dibuka melalui Aplikasi Android Admin (standalone atau ?mode=admin), langsung tampilkan layar Login Admin!
            if (isModeAplikasiAdmin()) {
              switchKeLoginAdmin();
              hilangkanSplashLoader();
            } else {
              switchKePortalWarga();
            }
          }
        })
        .catch(function () {
          if (isModeAplikasiAdmin()) {
            switchKeLoginAdmin();
            hilangkanSplashLoader();
          } else {
            switchKePortalWarga();
          }
        });
    }

    function prosesLogout() {
      Swal.fire({
        title: 'Keluar dari Sistem?',
        text: 'Sesi Panel Admin Anda akan segera berakhir.',
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#3b82f6',
        cancelButtonColor: '#64748b',
        confirmButtonText: 'Ya, Keluar',
        cancelButtonText: 'Batal'
      }).then((result) => {
        if (result.isConfirmed) {
          amankanPanggilanGAS('logout')
            .then(function () {
              const oldToken = localStorage.getItem('auth_token');
              if (currentActiveUsername && oldToken) {
                removeLocalActiveDeviceToken(currentActiveUsername, oldToken);
              }
              localStorage.removeItem('auth_token');
              document.getElementById('loginUsername').value = '';
              document.getElementById('loginPassword').value = '';
              currentUserRole = '';
              currentActiveUsername = '';
              if (isModeAplikasiAdmin()) {
                switchKeLoginAdmin();
              } else {
                switchKePortalWarga();
              }
              deinitAdminChat();
              if (typeof deinitRealtimeNotifEngine === 'function') {
                deinitRealtimeNotifEngine();
              }
              Swal.fire({ icon: 'success', title: 'Berhasil Logout', timer: 1200, showConfirmButton: false });
            });
        }
      });
    }

    document.addEventListener('DOMContentLoaded', () => {
      // Deteksi penutupan halaman/refresh oleh admin yang sedang login
      window.addEventListener('beforeunload', () => {
        const token = localStorage.getItem('auth_token');
        if (token) {
          // Kirim log dengan keepalive: true agar request tidak terputus saat tab ditutup
          fetch(`${CONFIG.API_BASE_URL}?action=logTutupHalaman`, {
            method: 'POST',
            headers: {
              'Content-Type': 'text/plain;charset=utf-8'
            },
            body: JSON.stringify({
              token: token,
              args: []
            }),
            keepalive: true
          });
        }
      });

      // Timeout pengaman 8 detik jika koneksi GAS lambat
      setTimeout(() => {
        const loader = document.getElementById('app_splash_loader');
        const splashStatus = document.getElementById('splash_status');
        const splashAction = document.getElementById('splash_error_action');
        if (loader && !loader.classList.contains('opacity-0') && splashStatus && splashAction) {
          splashStatus.innerHTML = `<span class="text-amber-400 font-semibold flex items-center gap-1.5 justify-center"><i class="fas fa-exclamation-triangle"></i> Terdeteksi Koneksi Lambat...</span>`;
          splashAction.classList.remove('hidden');
        }
      }, 8000);

      cekSessionLogin();
      initAdminAndroidAppEngine();
      initConcept4And5Enhancements();
    });

    // Tangani error fatal runtime agar tidak memicu blank screen permanen
    window.onerror = function (message, source, lineno, colno, error) {
      console.error("Fatal Application Error:", message);
      const loader = document.getElementById('app_splash_loader');
      const splashStatus = document.getElementById('splash_status');
      const splashAction = document.getElementById('splash_error_action');
      
      if (loader && !loader.classList.contains('opacity-0') && splashStatus && splashAction) {
        splashStatus.innerHTML = `<span class="text-red-500 font-bold flex items-center gap-1.5 justify-center"><i class="fas fa-times-circle"></i> Terjadi Kesalahan Inisialisasi!</span>`;
        splashAction.classList.remove('hidden');
      }
      return false; // Jangan blokir default console error
    };

    function bukaProfilPengguna(autoOpenFilePicker = false) {
      Swal.fire({ title: 'Memuat Profil...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('getProfilAktif')
        .then(function (user) {
          Swal.close();
          if (!user) return;

          const roleBadge = user.role === 'admin' ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-800';
          const roleText = user.role === 'admin' ? 'Administrator' : 'Petugas Desa';
          const localSavedAvatar = user.username ? (localStorage.getItem('user_avatar_url_' + user.username.toLowerCase()) || '') : '';
          const activeAvatar = user.avatar_url || localSavedAvatar || '';
          const displayAvatarSrc = activeAvatar || getDefaultUiAvatarUrl(user.nama, 128);
          const hasCustomAvatar = activeAvatar !== '';

          const modalHtml = `
            <div class="modal fade" id="modalProfil" tabindex="-1" role="dialog" aria-hidden="true">
              <div class="modal-dialog modal-dialog-centered" role="document">
                <div class="modal-content overflow-hidden rounded-2xl border-0 shadow-2xl">
                  <div class="modal-header text-white p-4" style="background: linear-gradient(135deg, var(--accent-primary, #0066ff), var(--accent-hover, #0052cc));">
                    <h5 class="modal-title font-bold text-base flex items-center gap-2">
                      <i class="fas fa-id-badge"></i>
                      <span>Profil, Foto Avatar & Kata Sandi Saya</span>
                    </h5>
                    <button type="button" class="close text-white opacity-85 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                      <span aria-hidden="true">&times;</span>
                    </button>
                  </div>
                  <div class="modal-body p-6 bg-slate-50">
                    <div class="flex flex-col items-center mb-5">
                      <div class="relative group cursor-pointer mb-2.5" onclick="document.getElementById('inputUploadAvatarUser').click()" title="Klik untuk mengganti Foto Profil / Avatar">
                        <img id="profilModalAvatarPreview" src="${displayAvatarSrc}" class="w-24 h-24 rounded-full shadow-lg border-4 border-white object-cover transition-transform duration-200 group-hover:scale-105" alt="Avatar">
                        <span class="absolute bottom-0 right-0 w-8 h-8 rounded-full text-white flex items-center justify-center shadow-md border-2 border-white" style="background: var(--accent-primary, #0066ff);">
                          <i class="fas fa-camera text-xs"></i>
                        </span>
                      </div>
                      <input type="file" id="inputUploadAvatarUser" accept="image/*" class="hidden" onchange="prosesPilihFileAvatarBaru(this, '${escJS(user.nama)}', '${escJS(user.username)}')">
                      <div class="flex items-center gap-2 mt-1 mb-2">
                        <button type="button" onclick="document.getElementById('inputUploadAvatarUser').click()" class="bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-300 font-bold text-[11px] py-1 px-3 rounded-full shadow-sm transition-all flex items-center gap-1.5">
                          <i class="fas fa-upload text-[10px]" style="color: var(--accent-primary);"></i>
                          <span>Unggah Foto / Gambar</span>
                        </button>
                        <button type="button" id="btnResetAvatarDefault" onclick="hapusAvatarKustomUser('${escJS(user.nama)}', '${escJS(user.username)}')" style="display: ${hasCustomAvatar ? 'inline-flex' : 'none'};" class="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold text-[11px] py-1 px-2.5 rounded-full transition-all items-center gap-1" title="Kembalikan ke Avatar Inisial Nama">
                          <i class="fas fa-trash-alt text-[10px]"></i>
                          <span>Reset</span>
                        </button>
                      </div>
                      <h4 class="font-bold text-lg text-slate-800 text-center leading-tight">${user.nama}</h4>
                      <span class="px-3 py-0.5 rounded-full font-bold text-[10px] uppercase mt-1 ${roleBadge}">${roleText}</span>
                    </div>

                    <div class="space-y-4">
                      <div class="form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Username (Akses Login)</label>
                        <input type="text" class="form-control rounded-lg text-sm bg-slate-200 font-mono text-slate-600" value="${user.username}" readonly>
                      </div>
                      <div class="form-group">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Ubah Kata Sandi</label>
                        <div class="relative">
                          <input type="password" id="profil_password_baru" class="form-control rounded-lg text-sm" value="${user.password}" placeholder="Ketik kata sandi baru Anda">
                          <button onclick="toggleVisibilityPassProfil()" class="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-blue-600 focus:outline-none">
                            <i class="far fa-eye" id="icon-eye-profil"></i>
                          </button>
                        </div>
                      </div>
                      <div class="form-group pt-2 border-t border-slate-200/80">
                        <label class="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1.5 block">Warna Tema Personal (16 Juta Warna)</label>
                        <div class="flex items-center justify-between p-3 bg-white rounded-xl border border-slate-200">
                          <div class="flex items-center gap-2.5">
                            <span class="w-7 h-7 rounded-lg border border-slate-300 shadow-inner" style="background-color: ${currentUserThemeColor};"></span>
                            <div>
                              <div class="text-xs font-bold text-slate-800 font-mono uppercase">${currentUserThemeColor}</div>
                              <div class="text-[10px] text-slate-500">Tersimpan khusus untuk akun @${user.username}</div>
                            </div>
                          </div>
                          <button type="button" onclick="$('#modalProfil').modal('hide'); setTimeout(bukaModalTemaWarna, 250);" class="btn-primary text-white text-xs font-bold py-1.5 px-3 rounded-lg flex items-center gap-1.5">
                            <i class="fas fa-palette"></i> Ganti Warna
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="modal-footer bg-white p-4 flex justify-between gap-2 border-t border-slate-100">
                    <button type="button" onclick="prosesLogout()" class="bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 font-semibold text-xs py-2 px-4 rounded-lg transition-colors flex items-center gap-1.5" data-dismiss="modal">
                      <i class="fas fa-sign-out-alt"></i> Logout dari Sistem
                    </button>
                    <div class="flex gap-2">
                      <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold text-xs py-2 px-4 rounded-lg transition-colors" data-dismiss="modal">Tutup</button>
                      <button type="button" onclick="prosesGantiPasswordProfil()" class="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center gap-1.5">
                        <i class="fas fa-save"></i> Simpan Sandi
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          `;
          document.getElementById('modalContainer').innerHTML = modalHtml;
          $('#modalProfil').modal('show');
          if (autoOpenFilePicker) {
            setTimeout(() => {
              const fileEl = document.getElementById('inputUploadAvatarUser');
              if (fileEl) fileEl.click();
            }, 350);
          }
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal Memuat Profil', text: err.message });
        });
    }

    /**
     * Memotong tengah (center-square crop) & mengompresi gambar yang diunggah menjadi 160x160 JPEG
     * lalu menyimpannya ke database Users (Kolom I) & localStorage user.
     */
    function prosesPilihFileAvatarBaru(inputEl, namaUser, username) {
      if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
      const file = inputEl.files[0];
      if (!file.type.startsWith('image/')) {
        Swal.fire({ icon: 'warning', title: 'Format Tidak Didukung', text: 'Harap pilih file gambar (JPG, PNG, WEBP).' });
        return;
      }

      const reader = new FileReader();
      reader.onload = function (ev) {
        const img = new Image();
        img.onload = function () {
          const canvas = document.createElement('canvas');
          const targetSize = 160;
          canvas.width = targetSize;
          canvas.height = targetSize;
          const ctx = canvas.getContext('2d');

          // Center-square crop agar wajah/gambar proporsional bulat dan tidak gepeng
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, targetSize, targetSize);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, targetSize, targetSize);

          let compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          if (compressedDataUrl.length > 42000) {
            compressedDataUrl = canvas.toDataURL('image/jpeg', 0.65);
          }

          // Terapkan langsung secara instan di UI & localStorage
          const cleanUser = (username || currentActiveUsername || '').toString().trim().toLowerCase();
          if (cleanUser) {
            localStorage.setItem('user_avatar_url_' + cleanUser, compressedDataUrl);
          }
          applyUserAvatarEverywhere(compressedDataUrl, namaUser);
          const btnReset = document.getElementById('btnResetAvatarDefault');
          if (btnReset) btnReset.style.display = 'inline-flex';

          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'info',
            title: 'Menyimpan foto profil...',
            showConfirmButton: false,
            timer: 1500
          });

          amankanPanggilanGAS('updateAvatarAktif', compressedDataUrl)
            .then(function () {
              Swal.fire({
                toast: true,
                position: 'top-end',
                icon: 'success',
                title: 'Foto Profil Berhasil Diperbarui!',
                showConfirmButton: false,
                timer: 2200
              });
            })
            .catch(function () {
              Swal.fire({
                toast: true,
                position: 'top-end',
                icon: 'success',
                title: 'Foto Profil Aktif di Perangkat Ini!',
                showConfirmButton: false,
                timer: 2200
              });
            });
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    }

    function hapusAvatarKustomUser(namaUser, username) {
      const cleanUser = (username || currentActiveUsername || '').toString().trim().toLowerCase();
      if (cleanUser) {
        localStorage.removeItem('user_avatar_url_' + cleanUser);
      }
      applyUserAvatarEverywhere('', namaUser);
      const btnReset = document.getElementById('btnResetAvatarDefault');
      if (btnReset) btnReset.style.display = 'none';

      amankanPanggilanGAS('updateAvatarAktif', '')
        .then(function () {
          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: 'Avatar dikembalikan ke inisial nama.',
            showConfirmButton: false,
            timer: 1800
          });
        })
        .catch(function () {});
    }

    function toggleVisibilityPassProfil() {
      const el = document.getElementById('profil_password_baru');
      const icon = document.getElementById('icon-eye-profil');
      if (el.type === 'password') {
        el.type = 'text';
        icon.className = 'far fa-eye-slash';
      } else {
        el.type = 'password';
        icon.className = 'far fa-eye';
      }
    }

    function prosesGantiPasswordProfil() {
      const passBaru = document.getElementById('profil_password_baru').value.trim();
      if (!passBaru) {
        Swal.fire({ icon: 'warning', title: 'Peringatan', text: 'Kata sandi tidak boleh dikosongkan.' });
        return;
      }

      Swal.fire({ title: 'Menyimpan Kata Sandi...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('updatePasswordAktif', passBaru)
        .then(function () {
          Swal.close();
          $('#modalProfil').modal('hide');
          Swal.fire({ icon: 'success', title: 'Berhasil', text: 'Kata sandi Anda berhasil diperbarui!', timer: 2000, showConfirmButton: false });
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
        });
    }

    function kirimNotifWaWarga(noWa, nama, jenisSurat, linkPdf, reqId) {
      if (!noWa || noWa === '-') {
        Swal.fire({ icon: 'warning', title: 'Nomor Tidak Valid', text: 'Nomor WhatsApp warga tidak terdaftar atau kosong.' });
        return;
      }

      const btn = document.getElementById(`btn-wa-${reqId}`);
      let oldHtml = "";
      if (btn) {
        oldHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';
      }

      amankanPanggilanGAS('kirimWaFonnte', noWa, nama, jenisSurat, linkPdf)
        .then(function () {
          if (btn) {
            btn.disabled = false;
            btn.className = "bg-slate-500 hover:bg-slate-600 text-white rounded px-2.5 py-1 text-[10px] font-bold transition-colors inline-flex items-center justify-center gap-1";
            btn.innerHTML = '<i class="fas fa-sync-alt"></i> Resend';
          }
          amankanPanggilanGAS('setWaStatusPermintaan', reqId, 'Sent')
            .catch(err => console.error("Gagal update status WA di DB:", err));

          Swal.fire({ icon: 'success', title: 'WhatsApp Terkirim!', text: 'Notifikasi pengambilan dokumen berhasil dikirim ke nomor warga.', timer: 1500, showConfirmButton: false });
        })
        .catch(function (err) {
          if (btn) {
            btn.disabled = false;
            btn.innerHTML = oldHtml;
          }
          Swal.fire({ icon: 'error', title: 'Gagal Kirim WhatsApp', text: err.message });
        });
    }

    function loadFonntePanel() {
      amankanPanggilanGAS('getFonnteToken')
        .then(token => {
          document.getElementById('fonnte_token_input').value = token || '';
          loadFonnteStatus();
        });

      amankanPanggilanGAS('getBypassOtpStatus')
        .then(isEnabled => {
          document.getElementById('bypass_otp_toggle').checked = isEnabled;
        });
    }

    function toggleVisibilityFonnteToken() {
      const el = document.getElementById('fonnte_token_input');
      const icon = document.getElementById('icon-eye-fonnte');
      if (el.type === 'password') {
        el.type = 'text';
        icon.className = 'far fa-eye-slash';
      } else {
        el.type = 'password';
        icon.className = 'far fa-eye';
      }
    }

    function simpanFonnteToken() {
      const token = document.getElementById('fonnte_token_input').value.trim();
      if (!token) {
        Swal.fire({ icon: 'warning', title: 'Perhatian', text: 'Token tidak boleh kosong.' });
        return;
      }
      Swal.fire({ title: 'Menyimpan Token...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
      amankanPanggilanGAS('simpanFonnteToken', token)
        .then(() => {
          Swal.close();
          Swal.fire({ icon: 'success', title: 'Token Disimpan', text: 'Koneksi Fonnte berhasil diperbarui!', timer: 1500, showConfirmButton: false });
          loadFonnteStatus();
        })
        .catch(err => Swal.fire({ icon: 'error', title: 'Gagal', text: err.message }));
    }

    function hapusFonnteToken() {
      Swal.fire({
        title: 'Hapus Token?',
        text: 'Fitur notifikasi WhatsApp otomatis akan dimatikan.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Ya, Hapus'
      }).then(res => {
        if (res.isConfirmed) {
          Swal.fire({ title: 'Menghapus...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          amankanPanggilanGAS('hapusFonnteToken')
            .then(() => {
              Swal.close();
              document.getElementById('fonnte_token_input').value = '';
              Swal.fire({ icon: 'success', title: 'Token Dihapus', timer: 1500, showConfirmButton: false });
              loadFonnteStatus();
            })
            .catch(err => Swal.fire({ icon: 'error', title: 'Gagal', text: err.message }));
        }
      });
    }

    function loadFonnteStatus() {
      const card = document.getElementById('fonnte_status_card');
      const qrContainer = document.getElementById('fonnte_qr_container');

      card.innerHTML = `
        <div class="flex flex-col items-center justify-center py-6 text-center">
          <div class="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-2"></div>
          <p class="text-xs text-slate-500 font-medium">Memeriksa status realtime perangkat...</p>
        </div>
      `;

      amankanPanggilanGAS('getFonnteStatus')
        .then(res => {
          if (res.status === true) {
            let badgeClass = "bg-emerald-100 text-emerald-800";
            let statusText = "Terhubung";
            if (res.device_status === "disconnect") {
              badgeClass = "bg-red-100 text-red-800";
              statusText = "Terputus";
            }
            let pulseColor = statusText === "Terhubung" ? "bg-emerald-500" : "bg-red-500";
            
            card.innerHTML = `
              <div class="space-y-4 w-full px-5 py-4 text-left">
                <!-- Header Status Perangkat -->
                <div class="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h5 class="text-xs font-bold text-slate-800">${res.name || 'Server Desa'}</h5>
                    <p class="text-[9px] text-slate-400 mt-0.5">Nama Perangkat</p>
                  </div>
                  <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full ${badgeClass} text-[9px] font-bold uppercase tracking-wider">
                    <span class="h-2 w-2 rounded-full ${pulseColor} animate-pulse"></span>
                    ${statusText}
                  </div>
                </div>

                <!-- Info Grid -->
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <!-- Nomor WA -->
                  <div class="bg-white p-3 rounded-xl border border-slate-150 shadow-sm">
                    <span class="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Nomor WhatsApp</span>
                    <span class="text-xs font-mono font-bold text-slate-700 mt-1 block">${res.device || '-'}</span>
                  </div>
                  
                  <!-- Kuota Pesan -->
                  <div class="bg-white p-3 rounded-xl border border-slate-150 shadow-sm">
                    <span class="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Kuota Kirim</span>
                    <span class="text-xs font-bold text-slate-700 mt-1 block">${res.quota || '0'} / ${res.messages || '0'}</span>
                  </div>

                  <!-- Masa Aktif -->
                  <div class="bg-white p-3 rounded-xl border border-slate-150 shadow-sm">
                    <span class="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Masa Aktif</span>
                    <span class="text-xs font-bold text-slate-700 mt-1 block">${res.expired || '-'}</span>
                  </div>
                </div>

                <!-- Tombol Aksi -->
                <div class="flex gap-3 pt-2">
                  <button onclick="prosesMintaQrFonnte()" class="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-[0.98]">
                    <i class="fas fa-qrcode"></i> Scan QR Baru
                  </button>
                  <button onclick="prosesDisconnectFonnte()" class="bg-red-50 hover:bg-red-100 text-red-600 border border-red-100 font-bold text-xs py-2.5 px-4 rounded-xl transition-all flex items-center justify-center active:scale-[0.98]" title="Putuskan Koneksi">
                    <i class="fas fa-unlink"></i>
                  </button>
                </div>
              </div>
            `;
            qrContainer.style.display = 'none';
          } else {
            card.innerHTML = `
              <div class="text-center p-4">
                <i class="fas fa-exclamation-triangle text-amber-500 text-2xl mb-2"></i>
                <p class="text-xs font-semibold text-slate-700">${res.reason || 'Koneksi ke Fonnte gagal'}</p>
                <button onclick="loadFonnteStatus()" class="mt-3 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold py-1.5 px-3 rounded">
                  Coba Lagi
                </button>
              </div>
            `;
            qrContainer.style.display = 'none';
          }
        })
        .catch(err => {
          card.innerHTML = `
            <div class="text-center p-4">
              <i class="fas fa-times-circle text-red-500 text-2xl mb-2"></i>
              <p class="text-xs font-semibold text-slate-700">Gagal mengambil status: ${err.message}</p>
            </div>
          `;
        });
    }

    function prosesMintaQrFonnte() {
      const qrContainer = document.getElementById('fonnte_qr_container');
      const qrImg = document.getElementById('fonnte_qr_image');

      Swal.fire({ title: 'Meminta QR Code...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

      amankanPanggilanGAS('getFonnteQR')
        .then(res => {
          Swal.close();
          if (res.status === true) {
            if (res.url.startsWith('http') || res.url.startsWith('data:')) {
              qrImg.src = res.url;
            } else {
              qrImg.src = 'data:image/png;base64,' + res.url;
            }
            qrContainer.style.display = 'block';
          } else {
            Swal.fire({ icon: 'error', title: 'Gagal', text: res.reason || 'Gagal meminta QR Code dari Fonnte.' });
          }
        })
        .catch(err => {
          Swal.close();
          Swal.fire({ icon: 'error', title: 'Error', text: err.message });
        });
    }

    function prosesDisconnectFonnte() {
      Swal.fire({
        title: 'Putuskan Koneksi WA?',
        text: 'Perangkat WhatsApp akan dipisahkan dari server Gateway Fonnte.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        confirmButtonText: 'Ya, Putuskan'
      }).then(result => {
        if (result.isConfirmed) {
          Swal.fire({ title: 'Memutuskan perangkat...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
          amankanPanggilanGAS('disconnectFonnteDevice')
            .then(res => {
              Swal.close();
              Swal.fire({ icon: 'success', title: 'Terputus', text: 'Perangkat berhasil dipisahkan.', timer: 1500, showConfirmButton: false });
              loadFonnteStatus();
            })
            .catch(err => {
              Swal.close();
              Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
            });
        }
      });
    }

    function ubahBypassOtp(checkbox) {
      const isEnabled = checkbox.checked;
      const t1 = document.getElementById('bypass_otp_toggle');
      const t2 = document.getElementById('bypass_otp_toggle_users');
      if (t1) t1.checked = isEnabled;
      if (t2) t2.checked = isEnabled;

      Swal.fire({ title: 'Menyimpan konfigurasi...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
      amankanPanggilanGAS('setBypassOtpStatus', isEnabled)
        .then(() => {
          Swal.close();
          Swal.fire({
            icon: 'success',
            title: 'Konfigurasi 2FA Diperbarui',
            text: isEnabled
              ? 'Bypass Google Authenticator AKTIF: Login langsung tanpa kode 6 digit.'
              : 'Google Authenticator AKTIF: Login wajib menggunakan 6 digit kode 2FA.',
            timer: 1700,
            showConfirmButton: false
          });
        })
        .catch(err => {
          Swal.close();
          if (t1) t1.checked = !isEnabled;
          if (t2) t2.checked = !isEnabled;
          Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
        });
    }

    var dataLogsFilteredGlobal = [];
    var currentPageLogSetting = 1;
    var pageSizeLogSetting = 10;

    function renderPengaturanLog() {
      amankanPanggilanGAS('getLogHistory')
        .then(logs => {
          dataLogsGlobal = logs || [];
          dataLogsFilteredGlobal = dataLogsGlobal.slice().reverse();
          currentPageLogSetting = 1;
          const searchInput = document.getElementById('searchLog');
          if (searchInput) searchInput.value = '';
          tampilLog(dataLogsFilteredGlobal);
        })
        .catch(err => {
          const tbody = document.getElementById('tbodyLogHistory');
          if (tbody) {
            tbody.innerHTML = `
              <tr>
                <td colspan="4" class="text-center py-10 text-red-500 font-semibold">${err.message}</td>
              </tr>
            `;
          }
        });
    }

    function gantiHalamanLogSetting(page) {
      const totalPages = Math.ceil((dataLogsFilteredGlobal ? dataLogsFilteredGlobal.length : 0) / pageSizeLogSetting) || 1;
      if (page < 1 || page > totalPages) return;
      currentPageLogSetting = page;
      tampilLog(dataLogsFilteredGlobal);
    }

    function tampilLog(logs) {
      const tbody = document.getElementById('tbodyLogHistory');
      const paginationEl = document.getElementById('paginationLogHistory');
      if (!tbody) return;

      if (!logs || logs.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="4" class="text-center py-10 text-slate-400">
              <i class="fas fa-history text-3xl mb-2 block text-slate-300"></i>
              <span>Tidak ada log aktivitas yang cocok.</span>
            </td>
          </tr>
        `;
        if (paginationEl) paginationEl.innerHTML = '';
        return;
      }

      const totalData = logs.length;
      const totalPages = Math.ceil(totalData / pageSizeLogSetting) || 1;
      if (currentPageLogSetting > totalPages) currentPageLogSetting = totalPages;
      if (currentPageLogSetting < 1) currentPageLogSetting = 1;

      const startIndex = (currentPageLogSetting - 1) * pageSizeLogSetting;
      const endIndex = Math.min(startIndex + pageSizeLogSetting, totalData);
      const pageItems = logs.slice(startIndex, endIndex);

      let html = '';
      pageItems.forEach((log, index) => {
        const i = startIndex + index;
        let actionBadge = "";
        const action = (log.aksi || '').toLowerCase();
        if (action.includes("login")) {
          actionBadge = "bg-blue-100 text-blue-800 border border-blue-200";
        } else if (action.includes("hapus") || action.includes("delete")) {
          actionBadge = "bg-red-100 text-red-800 border border-red-200";
        } else if (action.includes("buat") || action.includes("generate")) {
          actionBadge = "bg-emerald-100 text-emerald-800 border border-emerald-200";
        } else {
          actionBadge = "bg-slate-100 text-slate-700 border border-slate-200";
        }

        html += `
          <tr class="hover:bg-slate-50/70 transition-colors">
            <td class="py-3.5 px-3 text-center font-semibold text-slate-400">${i + 1}</td>
            <td class="py-3.5 px-3">
              <div class="font-bold text-slate-800 text-xs">${log.user || '-'}</div>
              <div class="font-mono text-slate-500 text-[11px] mt-0.5 flex items-center gap-1">
                <i class="far fa-clock text-slate-400 text-[10px]"></i> ${log.waktu || '-'}
              </div>
            </td>
            <td class="py-3.5 px-3 text-center">
              <span class="px-2 py-0.5 rounded-md font-bold text-[10px] uppercase tracking-wider inline-block ${actionBadge}">${log.aksi || '-'}</span>
            </td>
            <td class="py-3.5 px-3 text-slate-600 font-medium text-xs leading-relaxed break-words">${log.detail || '-'}</td>
          </tr>
        `;
      });
      tbody.innerHTML = html;

      if (paginationEl) {
        const prevDisabled = currentPageLogSetting <= 1;
        const nextDisabled = currentPageLogSetting >= totalPages;
        paginationEl.innerHTML = `
          <div class="text-xs text-slate-500 font-medium">
            Menampilkan <span class="font-bold text-slate-700">${startIndex + 1}</span> - <span class="font-bold text-slate-700">${endIndex}</span> dari <span class="font-bold text-slate-700">${totalData}</span> log aktivitas (Maks. 10 / halaman)
          </div>
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold text-slate-500 mr-1">Hal. ${currentPageLogSetting} / ${totalPages}</span>
            <button onclick="gantiHalamanLogSetting(${currentPageLogSetting - 1})" ${prevDisabled ? 'disabled' : ''} class="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${prevDisabled ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-600 border-slate-300 shadow-sm'}">
              <i class="fas fa-chevron-left text-[10px]"></i> Sebelumnya
            </button>
            <button onclick="gantiHalamanLogSetting(${currentPageLogSetting + 1})" ${nextDisabled ? 'disabled' : ''} class="px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${nextDisabled ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-sm'}">
              Selanjutnya <i class="fas fa-chevron-right text-[10px]"></i>
            </button>
          </div>
        `;
      }
    }

    function filterLog() {
      const searchLogEl = document.getElementById('searchLog');
      if (!searchLogEl) return;
      const query = searchLogEl.value.toLowerCase().trim();
      dataLogsFilteredGlobal = dataLogsGlobal.slice().reverse().filter(log => {
        return (log.detail && log.detail.toLowerCase().includes(query)) ||
          (log.aksi && log.aksi.toLowerCase().includes(query)) ||
          (log.user && log.user.toLowerCase().includes(query));
      });
      currentPageLogSetting = 1;
      tampilLog(dataLogsFilteredGlobal);
    }

    function filterPenduduk() {
      const searchEl = document.getElementById('searchPenduduk');
      const statusEl = document.getElementById('filterStatusWarga');
      const search = searchEl ? searchEl.value.toLowerCase().trim() : '';
      const filterStatus = statusEl ? statusEl.value : '';

      dataPendudukFiltered = dataPendudukGlobal.filter(p => {
        const matchSearch = !search ||
          (p.nik && p.nik.toLowerCase().includes(search)) ||
          (p.no_kk && p.no_kk.toLowerCase().includes(search)) ||
          (p.nama && p.nama.toLowerCase().includes(search));
        const st = p.status_warga || 'Aktif';
        const matchStatus = !filterStatus || st === filterStatus;
        return matchSearch && matchStatus;
      });
      currentPage = 1;
      tampilPenduduk(dataPendudukFiltered);
    }

    function gantiHalaman(page) {
      currentPage = page;
      tampilPenduduk(dataPendudukFiltered);
    }

    function unggahFileUpdateZip() {
      const fileInput = document.getElementById('update_zip_file');
      if (!fileInput || fileInput.files.length === 0) {
        Swal.fire({
          icon: 'warning',
          title: 'Berkas Kosong',
          text: 'Harap pilih berkas update.zip terlebih dahulu.'
        });
        return;
      }

      const file = fileInput.files[0];
      const ext = file.name.split('.').pop().toLowerCase();
      if (ext !== 'zip') {
        Swal.fire({
          icon: 'error',
          title: 'Format Salah',
          text: 'Hanya berkas dengan ekstensi .zip yang diperbolehkan.'
        });
        return;
      }

      Swal.fire({
        title: 'Mengunggah...',
        text: 'Mengirim paket pembaruan ke server hosting...',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        }
      });

      // PENGUJIAN MOCK / DEVELOPMENT LOKAL
      if (CONFIG.USE_MOCK_BACKEND) {
        const reader = new FileReader();
        reader.onload = function(e) {
          const rawResult = e.target.result;
          const base64Data = rawResult.split(',')[1];

          amankanPanggilanGAS('unggahUpdateZip', base64Data, file.name)
            .then(function(res) {
              Swal.close();
              Swal.fire({
                icon: 'success',
                title: 'Pembaruan Berhasil (Mock)',
                text: res.message || 'Sistem berhasil diperbarui!',
                confirmButtonText: 'OK'
              });
              fileInput.value = '';
            })
            .catch(function(err) {
              Swal.close();
              Swal.fire({
                icon: 'error',
                title: 'Gagal Memperbarui (Mock)',
                text: err.message
              });
            });
        };
        reader.readAsDataURL(file);
        return;
      }

      // PRODUCTION (CPANEL / VPS HOSTING)
      const token = localStorage.getItem('auth_token') || 'session_mock_token';
      const formData = new FormData();
      formData.append('update_file', file);
      formData.append('token', token); // Kirim token via POST body untuk bypass Apache CGI strip header

      // Dapatkan base path saat ini secara dinamis agar aman dari trailing slash URL
      let basePath = window.location.pathname;
      if (!basePath.endsWith('/')) {
        basePath = basePath.substring(0, basePath.lastIndexOf('/') + 1);
      }

      fetch(basePath + 'update_handler.php', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + token
        },
        body: formData
      })
      .then(response => {
        return response.text().then(text => {
          let res;
          try {
            res = JSON.parse(text);
          } catch (jsonErr) {
            // Jika respon bukan JSON (misal HTML error 403 default Apache), bersihkan tag HTML dan tampilkan pesan teksnya
            const cleanText = text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
            const previewText = cleanText.substring(0, 150);
            throw new Error((previewText || 'Gagal memproses respon server') + ' (HTTP ' + response.status + ')');
          }

          if (!response.ok) {
            throw new Error(res.message || 'Terjadi kesalahan pada server (HTTP ' + response.status + ')');
          }
          return res;
        });
      })
      .then(res => {
        Swal.close();
        if (res.status === 'ok') {
          Swal.fire({
            icon: 'success',
            title: 'Pembaruan Sukses',
            text: res.message || 'Frontend berhasil diperbarui secara lokal!',
            confirmButtonText: 'OK'
          });
          fileInput.value = '';
        } else {
          throw new Error(res.message || 'Terjadi kesalahan sistem.');
        }
      })
      .catch(err => {
        Swal.close();
        Swal.fire({
          icon: 'error',
          title: 'Gagal Memperbarui',
          text: err.message || 'Koneksi ke hosting gagal.'
        });
      });
    }

    // ========================================================
    // LOGIKA LIVE CHAT ANTAR ADMINISTRATOR & PETUGAS DESA
    // ========================================================

    let cachedUserList = []; // Menyimpan daftar user lain untuk refresh dropdown

    window.toggleAdminChat = function(show) {
      isChatOpen = show;
      const widget = document.getElementById('adminChatWidget');
      const toggleBtn = document.getElementById('adminChatToggleBtn');
      const badge = document.getElementById('chatUnreadBadge');
      
      if (show) {
        if (widget) widget.style.display = 'flex';
        if (toggleBtn) toggleBtn.style.display = 'none';
        
        // Reset unread counts untuk channel yang saat ini aktif
        unreadCountsByChannel[activeChatTarget] = 0;
        updateChatNotificationBadges();
        
        renderActiveChatMessages();
        scrollChatToBottom();
        
        const chatInput = document.getElementById('adminChatInput');
        if (chatInput) chatInput.focus();
      } else {
        if (widget) widget.style.display = 'none';
        if (toggleBtn) toggleBtn.style.display = 'flex';
      }
    }

    function scrollChatToBottom() {
      const bodyContainer = document.getElementById('adminChatBody');
      if (bodyContainer) {
        // Gunakan timeout kecil agar browser selesai merender HTML sebelum digulir
        setTimeout(() => {
          bodyContainer.scrollTop = bodyContainer.scrollHeight;
        }, 30);
      }
    }

    window.gantiSaluranChat = function() {
      const select = document.getElementById('chatTargetSelect');
      if (!select) return;
      
      activeChatTarget = select.value;
      
      // Reset unread count untuk channel yang baru saja dibuka
      unreadCountsByChannel[activeChatTarget] = 0;
      updateChatNotificationBadges();
      
      renderActiveChatMessages();
    }

    function updateChatNotificationBadges() {
      // Hitung total pesan unread secara global
      unreadChatCount = Object.values(unreadCountsByChannel).reduce((a, b) => a + b, 0);
      
      // Perbarui badge pada tombol melayang utama
      const badge = document.getElementById('chatUnreadBadge');
      if (badge) {
        if (unreadChatCount > 0) {
          badge.innerText = unreadChatCount;
          badge.style.display = 'block';
        } else {
          badge.style.display = 'none';
        }
      }
      
      // Perbarui teks opsi di dalam dropdown select untuk menyertakan tanda ada pesan baru
      const select = document.getElementById('chatTargetSelect');
      if (!select) return;
      
      const currentAdminName = document.getElementById('namaLogin').innerText.trim().toUpperCase();
      
      let html = `<option value="Semua">📢 Semua Pengguna ${unreadCountsByChannel['Semua'] > 0 ? `(${unreadCountsByChannel['Semua']})` : ''}</option>`;
      if (cachedUserList && cachedUserList.length > 0) {
        cachedUserList.forEach(user => {
          const userCleanName = user.nama.trim();
          if (userCleanName.toUpperCase() !== currentAdminName) {
            const count = unreadCountsByChannel[userCleanName] || 0;
            html += `<option value="${userCleanName}">👤 ${userCleanName} ${count > 0 ? `(${count})` : ''}</option>`;
          }
        });
      }
      select.innerHTML = html;
      select.value = activeChatTarget;
    }

    function initAdminChat() {
      lastChatTimestamp = 0;
      unreadChatCount = 0;
      isChatOpen = false;
      activeChatTarget = 'Semua';
      allChatMessagesArray = [];
      unreadCountsByChannel = { 'Semua': 0 };
      cachedUserList = [];
      
      const messagesContainer = document.getElementById('adminChatMessages');
      if (messagesContainer) messagesContainer.innerHTML = '';
      
      const badge = document.getElementById('chatUnreadBadge');
      if (badge) {
        badge.style.display = 'none';
        badge.innerText = '0';
      }
      
      const widget = document.getElementById('adminChatWidget');
      if (widget) widget.style.display = 'none';
      
      const toggleBtn = document.getElementById('adminChatToggleBtn');
      if (toggleBtn) toggleBtn.style.display = 'flex';
      
      // Load user list for dropdown select target chat
      const currentAdminName = document.getElementById('namaLogin').innerText.trim().toUpperCase();
      amankanPanggilanGAS('getUsers')
        .then(function(users) {
          cachedUserList = users || [];
          updateChatNotificationBadges();
        });
      
      // Load initial chat messages immediately
      pollChatMessages();
      
      // Start polling interval every 4 seconds
      if (chatPollInterval) clearInterval(chatPollInterval);
      chatPollInterval = setInterval(pollChatMessages, 4000);
    }

    function deinitAdminChat() {
      if (chatPollInterval) {
        clearInterval(chatPollInterval);
        chatPollInterval = null;
      }
      
      const widget = document.getElementById('adminChatWidget');
      if (widget) widget.style.display = 'none';
      
      const toggleBtn = document.getElementById('adminChatToggleBtn');
      if (toggleBtn) toggleBtn.style.display = 'none';
    }

    function pollChatMessages() {
      if (typeof amankanPanggilanGAS !== 'function') return;
      
      amankanPanggilanGAS('getChatMessages', lastChatTimestamp)
        .then(function(messages) {
          if (!messages || messages.length === 0) return;
          
          const currentAdminName = document.getElementById('namaLogin').innerText.trim().toUpperCase();
          let incomingNewMessage = false;
          
          messages.forEach(msg => {
            // Cek apakah ini adalah konfirmasi dari pesan optimistic kita
            const optimisticIndex = allChatMessagesArray.findIndex(existing => 
              existing.isOptimistic &&
              existing.sender && msg.sender &&
              existing.sender.trim().toUpperCase() === msg.sender.trim().toUpperCase() &&
              existing.receiver && msg.receiver &&
              existing.receiver.trim().toUpperCase() === msg.receiver.trim().toUpperCase() &&
              existing.message === msg.message
            );

            if (optimisticIndex !== -1) {
              // Update pesan optimistic menjadi pesan resmi dari server
              allChatMessagesArray[optimisticIndex].timestamp = msg.timestamp;
              delete allChatMessagesArray[optimisticIndex].isOptimistic;
              incomingNewMessage = true;
            } else {
              // Cek duplikasi biasa
              const isDuplicate = allChatMessagesArray.some(existing => 
                existing.timestamp === msg.timestamp && 
                existing.sender === msg.sender && 
                existing.message === msg.message
              );
              if (!isDuplicate) {
                allChatMessagesArray.push(msg);
                incomingNewMessage = true;
                
                const isMe = msg.sender.trim().toUpperCase() === currentAdminName;
                if (!isMe) {
                  // Tentukan channel asal pesan
                  const channel = (msg.receiver === 'Semua') ? 'Semua' : msg.sender;
                  
                  // Tambah unread count jika chat ke channel tersebut sedang tidak aktif/terbuka
                  if (!isChatOpen || activeChatTarget !== channel) {
                    unreadCountsByChannel[channel] = (unreadCountsByChannel[channel] || 0) + 1;
                  }
                }
              }
            }
            
            // Perbarui lastChatTimestamp dengan epoch terbaru
            if (msg.timestamp > lastChatTimestamp) {
              lastChatTimestamp = msg.timestamp;
            }
          });
          
          if (incomingNewMessage) {
            updateChatNotificationBadges();
            renderActiveChatMessages();
          }
        });
    }

    function getSenderColor(name) {
      if (!name) return '#00a884';
      let hash = 0;
      for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
      }
      const colors = [
        '#d91b5c', '#8e24aa', '#5e35b1', '#3949ab', 
        '#1e88e5', '#039be5', '#00acc1', '#00897b', 
        '#43a047', '#7cb342', '#fb8c00', '#f4511e'
      ];
      const index = Math.abs(hash) % colors.length;
      return colors[index];
    }

    function renderActiveChatMessages() {
      const messagesContainer = document.getElementById('adminChatMessages');
      if (!messagesContainer) return;
      
      const currentAdminName = document.getElementById('namaLogin').innerText.trim().toUpperCase();
      let html = '';
      
      // Tentukan apakah scroll saat ini di posisi paling bawah sebelum diganti/ditambah
      const bodyContainer = document.getElementById('adminChatBody');
      let shouldScroll = false;
      if (bodyContainer) {
        const threshold = 50; // pixels
        shouldScroll = (bodyContainer.scrollHeight - bodyContainer.scrollTop - bodyContainer.clientHeight) <= threshold;
      }
      
      // Filter pesan yang sesuai dengan target obrolan saat ini
      const filtered = allChatMessagesArray.filter(msg => {
        const sender = msg.sender.trim().toUpperCase();
        const receiver = msg.receiver.trim().toUpperCase();
        
        if (activeChatTarget === 'Semua') {
          return receiver === 'SEMUA';
        } else {
          // Direct Message: Tampilkan jika (saya kirim ke dia) ATAU (dia kirim ke saya)
          const targetUpper = activeChatTarget.trim().toUpperCase();
          return (sender === currentAdminName && receiver === targetUpper) || 
                 (sender === targetUpper && receiver === currentAdminName);
        }
      });
      
      if (filtered.length === 0) {
        html = `<div class="text-center text-[10px] text-slate-400 py-10 italic">Belum ada percakapan di sini.</div>`;
      } else {
        filtered.forEach(msg => {
          const isMe = msg.sender.trim().toUpperCase() === currentAdminName;
          const justifyClass = isMe ? 'justify-end' : 'justify-start';
          const bubbleBg = isMe ? '#d9fdd3' : '#ffffff';
          const borderRadius = isMe ? 'border-radius: 8px 8px 0px 8px;' : 'border-radius: 8px 8px 8px 0px;';
          const dateStr = formatChatTime(msg.timestamp);
          
          // Status ticks ala WhatsApp untuk pengirim
          let statusTick = '';
          if (isMe) {
            if (msg.isOptimistic) {
              statusTick = '<i class="far fa-clock text-[9px] text-slate-400 ml-1"></i>';
            } else {
              statusTick = '<i class="fas fa-check-double text-[9px] text-sky-500 ml-1"></i>';
            }
          }
          
          // Header nama jika di channel "Semua" dan bukan pesan saya sendiri
          const senderColor = getSenderColor(msg.sender);
          const nameHeader = (!isMe && activeChatTarget === 'Semua') 
            ? `<span class="block font-bold text-[10px] mb-0.5" style="color: ${senderColor};">${msg.sender} (${msg.role.toUpperCase()})</span>` 
            : '';
          
          html += `
            <div class="flex w-full ${justifyClass} mb-2 fade-in">
              <div class="relative max-w-[85%] px-3 py-1.5 shadow-sm text-xs" style="background-color: ${bubbleBg}; ${borderRadius} color: #111b21; min-width: 90px;">
                ${nameHeader}
                <div class="whitespace-pre-wrap break-words pr-12 text-slate-800" style="font-size: 11.5px; line-height: 1.4;">
                  ${escapeHtml(msg.message)}
                </div>
                <div class="absolute bottom-0.5 right-1.5 flex items-center text-[9px] text-slate-400 select-none font-mono">
                  ${dateStr}
                  ${statusTick}
                </div>
              </div>
            </div>
          `;
        });
      }
      
      messagesContainer.innerHTML = html;
      
      // Auto-scroll jika diaktifkan atau baru buka
      if (shouldScroll || isChatOpen) {
        scrollChatToBottom();
      }
    }

    function formatChatTime(timestamp) {
      const d = new Date(timestamp);
      const jam = String(d.getHours()).padStart(2, '0');
      const fontMenit = String(d.getMinutes()).padStart(2, '0');
      return `${jam}:${fontMenit}`;
    }
    
    function escapeHtml(text) {
      if (!text) return '';
      const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
      };
      return text.replace(/[&<>"']/g, function(m) { return map[m]; });
    }

    window.kirimChatMsg = function(e) {
      if (e) e.preventDefault();
      
      const input = document.getElementById('adminChatInput');
      if (!input) return;
      
      const msgText = input.value.trim();
      if (!msgText) return;
      
      input.value = '';
      
      // Optimistic UI update: langsung munculkan pesan di browser lokal dengan flag isOptimistic
      const currentAdminName = document.getElementById('namaLogin').innerText.trim();
      const localMsg = {
        timestamp: Date.now(),
        sender: currentAdminName,
        message: msgText,
        role: currentUserRole,
        receiver: activeChatTarget,
        isOptimistic: true
      };
      
      allChatMessagesArray.push(localMsg);
      renderActiveChatMessages();
      scrollChatToBottom();
      
      amankanPanggilanGAS('sendChatMessage', msgText, activeChatTarget)
        .then(function(res) {
          if (res) {
            // Panggil poll untuk mensinkronkan timestamp asli dari server Sheets
            pollChatMessages();
          }
        })
        .catch(function(err) {
          console.error('Gagal mengirim pesan chat:', err);
        });
    }

    // =========================================================================
    // FITUR NOMOR 3: NOTIFIKASI SUARA (VOICE ALERT + CHIME) & POPUP REAL-TIME
    // Mendeteksi pengajuan surat mandiri baru & persetujuan TTE via Fonnte WA
    // =========================================================================
    let realtimeNotifInterval = null;
    let isFirstNotifSnapshot = true;
    let knownMandiriRequestIds = new Set();
    let knownRequestStatusMap = {}; // { id: status }
    let latestPendingMandiriList = [];
    let recentRealtimeNotifEvents = []; // Riwayat event selama sesi berjalan
    const VOICE_NOTIF_STORAGE_KEY = 'admin_voice_notif_enabled_v1';

    function isVoiceNotifEnabled() {
      const saved = localStorage.getItem(VOICE_NOTIF_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    }

    function updateVoiceToggleNavbarUI() {
      const enabled = isVoiceNotifEnabled();
      const btn = document.getElementById('btnNavbarVoiceToggle');
      const icon = document.getElementById('iconNavbarVoiceToggle');
      if (!btn || !icon) return;

      if (enabled) {
        btn.className = 'w-8 h-8 rounded-full inline-flex items-center justify-center bg-emerald-50 text-emerald-700 border border-emerald-200/90 shadow-sm transition-all hover:bg-emerald-100 hover:scale-105';
        btn.title = 'Suara Asisten Notifikasi: AKTIF (Klik untuk Mute)';
        icon.className = 'fas fa-volume-up text-xs text-emerald-600';
      } else {
        btn.className = 'w-8 h-8 rounded-full inline-flex items-center justify-center bg-slate-100 text-slate-400 border border-slate-200/90 shadow-sm transition-all hover:bg-slate-200 hover:scale-105';
        btn.title = 'Suara Asisten Notifikasi: MUTE (Klik untuk Aktifkan)';
        icon.className = 'fas fa-volume-mute text-xs text-slate-400';
      }
      const jknVoiceIcon = document.getElementById('iconJknHeaderVoice');
      if (jknVoiceIcon) {
        jknVoiceIcon.className = enabled ? 'fas fa-volume-up text-xs text-white' : 'fas fa-volume-mute text-xs text-white/60';
      }
    }

    function toggleSuaraNotifikasiAdmin() {
      const nextState = !isVoiceNotifEnabled();
      localStorage.setItem(VOICE_NOTIF_STORAGE_KEY, nextState ? 'true' : 'false');
      updateVoiceToggleNavbarUI();

      if (nextState) {
        playChimeNotifikasi('new_request');
        ucapkanSuaraNotifikasi('Notifikasi suara asisten pelayanan Desa Tegalsari diaktifkan.');
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: 'Suara Asisten Diaktifkan',
          text: 'Komputer akan bersuara saat ada pengajuan warga baru atau ACC TTE Fonnte.',
          showConfirmButton: false,
          timer: 2800
        });
      } else {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'info',
          title: 'Suara Asisten Dibisukan (Mute)',
          text: 'Popup visual tetap muncul tanpa suara.',
          showConfirmButton: false,
          timer: 2200
        });
      }
    }

    function playChimeNotifikasi(type = 'new_request') {
      if (!isVoiceNotifEnabled()) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;

        if (type === 'tte_approved') {
          // Nada chime 3-not naik (C5 - E5 - G5) untuk TTE disetujui Pejabat via Fonnte
          const notes = [523.25, 659.25, 783.99];
          notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.14);
            gain.gain.setValueAtTime(0.001, now + idx * 0.14);
            gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.14 + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + idx * 0.14);
            osc.stop(now + idx * 0.14 + 0.36);
          });
        } else {
          // Nada "Ting-Tong" (A5 -> F5) ala loket pelayanan publik
          const notes = [
            { freq: 880, start: 0, dur: 0.28 },
            { freq: 698.46, start: 0.24, dur: 0.45 }
          ];
          notes.forEach(n => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(n.freq, now + n.start);
            gain.gain.setValueAtTime(0.001, now + n.start);
            gain.gain.exponentialRampToValueAtTime(0.25, now + n.start + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + n.start);
            osc.stop(now + n.start + n.dur + 0.02);
          });
        }
      } catch (e) {
        console.warn('Web Audio API Chime dilewati:', e.message);
      }
    }

    let cachedIndonesianVoices = [];
    let activeTtsAudioElement = null;

    function muatDaftarSuaraBrowser() {
      if (!('speechSynthesis' in window)) return [];
      const list = window.speechSynthesis.getVoices() || [];
      if (list.length > 0) {
        cachedIndonesianVoices = list;
      }
      return cachedIndonesianVoices;
    }

    if ('speechSynthesis' in window) {
      muatDaftarSuaraBrowser();
      if (typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
        window.speechSynthesis.onvoiceschanged = muatDaftarSuaraBrowser;
      }
    }

    /**
     * Memilih suara Bahasa Indonesia terbaik dengan memprioritaskan SUARA WANITA NEURAL / GOOGLE
     * dan menghindari "Microsoft Andika" (suara laki-laki robotik bawaan Windows).
     */
    function pilihSuaraWanitaIndonesiaTerbaik() {
      const voices = muatDaftarSuaraBrowser();
      if (!voices || voices.length === 0) return { voice: null, isMaleFallback: false };

      const indoVoices = voices.filter(v => {
        const lang = (v.lang || '').toLowerCase();
        const name = (v.name || '').toLowerCase();
        return lang.startsWith('id') || lang.includes('id-id') || lang.includes('id_id') || name.includes('indonesia');
      });

      if (indoVoices.length === 0) return { voice: null, isMaleFallback: false };

      // Beri skor kualitas agar suara Wanita (Gadis / Google Bahasa Indonesia / Damayanti) selalu menang atas Andika (Laki-laki)
      let bestVoice = indoVoices[0];
      let bestScore = -999;

      indoVoices.forEach(v => {
        const name = (v.name || '').toLowerCase();
        let score = 0;

        // Prioritas 1: Microsoft Gadis Online (Natural) - Suara Wanita Neural AI terbaik di Windows/Edge
        if (name.includes('gadis')) score += 120;
        // Prioritas 2: Google Bahasa Indonesia - Suara Wanita Google Assistant di Chrome PC & Android
        if (name.includes('google') && (name.includes('indonesia') || (v.lang || '').toLowerCase().includes('id'))) score += 110;
        // Prioritas 3: Damayanti (Suara Wanita Bahasa Indonesia di macOS / iOS)
        if (name.includes('damayanti')) score += 105;
        // Prioritas 4: Kata kunci suara wanita / natural / online
        if (name.includes('female') || name.includes('wanita') || name.includes('perempuan')) score += 80;
        if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 50;
        if (v.localService === false) score += 30; // Cloud voice jauh lebih jernih dari local SAPI5

        // Penalti besar untuk suara laki-laki Windows ("Microsoft Andika" / "Ardi")
        if (name.includes('andika') || name.includes('ardi') || name.includes('male') || name.includes('pria')) {
          score -= 150;
        }

        if (score > bestScore) {
          bestScore = score;
          bestVoice = v;
        }
      });

      const bestName = (bestVoice && bestVoice.name ? bestVoice.name : '').toLowerCase();
      const isMale = bestName.includes('andika') || bestName.includes('ardi');
      return { voice: bestVoice, isMaleFallback: isMale, score: bestScore };
    }

    function ucapkanDenganBrowserSpeech(teks, chosenObj) {
      if (!('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(teks);
        utterance.lang = 'id-ID';
        const picked = chosenObj || pilihSuaraWanitaIndonesiaTerbaik();
        if (picked && picked.voice) {
          utterance.voice = picked.voice;
        }
        // Jika di PC browser user hanya punya Microsoft Andika, naikkan sedikit pitch & atur tempo agar lebih terang & jelas
        if (picked && picked.isMaleFallback) {
          utterance.rate = 0.96;
          utterance.pitch = 1.22;
        } else {
          utterance.rate = 0.98;
          utterance.pitch = 1.05;
        }
        utterance.volume = 1.0;
        window.speechSynthesis.speak(utterance);
      } catch (e) {
        console.warn('SpeechSynthesis dilewati:', e.message);
      }
    }

    function ucapkanSuaraNotifikasi(teks) {
      if (!isVoiceNotifEnabled()) return;

      // Hentikan audio sebelumnya jika masih berbunyi
      if (activeTtsAudioElement) {
        try {
          activeTtsAudioElement.pause();
          activeTtsAudioElement = null;
        } catch (e) {}
      }
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
      }

      const picked = pilihSuaraWanitaIndonesiaTerbaik();

      setTimeout(() => {
        // 1. Jika browser sudah memiliki suara Wanita berkualitas tinggi (Google Bahasa Indonesia / Microsoft Gadis / Damayanti / HP Android),
        // langsung gunakan suara wanita tersebut karena instan & sangat jernih!
        if (picked.voice && !picked.isMaleFallback && picked.score >= 50) {
          ucapkanDenganBrowserSpeech(teks, picked);
          return;
        }

        // 2. Jika browser PC hanya memiliki suara laki-laki "Microsoft Andika" (atau tidak ada voice wanita),
        // putar Suara Wanita Google TTS langsung (sama persis dengan suara wanita di HP Android)
        const cleanText = (teks || '').toString().trim().substring(0, 195);
        const directGoogleTtsUrl = 'https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=id&q=' + encodeURIComponent(cleanText);

        const audio = new Audio(directGoogleTtsUrl);
        audio.volume = 1.0;
        activeTtsAudioElement = audio;

        audio.play().catch(() => {
          // 3. Jika diblokir CORS oleh browser tertentu, minta Base64 audio wanita dari backend Code.gs (getSuaraWanitaTtsBase64)
          amankanPanggilanGAS('getSuaraWanitaTtsBase64', cleanText)
            .then(function (base64AudioUrl) {
              if (base64AudioUrl) {
                const cloudAudio = new Audio(base64AudioUrl);
                cloudAudio.volume = 1.0;
                activeTtsAudioElement = cloudAudio;
                cloudAudio.play().catch(() => {
                  ucapkanDenganBrowserSpeech(teks, picked);
                });
              } else {
                ucapkanDenganBrowserSpeech(teks, picked);
              }
            })
            .catch(function () {
              ucapkanDenganBrowserSpeech(teks, picked);
            });
        });
      }, 520);
    }

    let serviceWorkerListenerBound = false;
    let visibilityNotifListenerBound = false;

    function getSystemNotificationPermissionStatus() {
      if (!('Notification' in window)) return 'unsupported';
      return Notification.permission; // 'granted', 'denied', 'default'
    }

    function mintaIzinNotifikasiSistemAndroid(showFeedback = false) {
      if (!('Notification' in window)) {
        if (showFeedback) {
          Swal.fire({ icon: 'warning', title: 'Tidak Didukung', text: 'Browser di perangkat ini tidak mendukung System Notification.' });
        }
        return Promise.resolve('unsupported');
      }

      if (Notification.permission === 'granted') {
        if (showFeedback) {
          kirimBannerNotifikasiSistemAndroid({
            title: '✅ Notifikasi Sistem Android Aktif!',
            body: 'Banner notifikasi akan muncul di bar atas HP & bergetar saat ada surat baru.',
            tag: 'esurat-test-granted',
            targetTab: 'mandiri',
            requireInteraction: false
          });
        }
        return Promise.resolve('granted');
      }

      return Notification.requestPermission().then(function (permission) {
        if (showFeedback) {
          if (permission === 'granted') {
            kirimBannerNotifikasiSistemAndroid({
              title: '🔔 Notifikasi Sistem Berhasil Diaktifkan!',
              body: 'HP Anda akan menampilkan banner di bar atas & bergetar saat ada pengajuan warga baru.',
              tag: 'esurat-perm-granted',
              targetTab: 'mandiri',
              requireInteraction: false
            });
            if ($('#modalPanelNotifRealtime').hasClass('show')) {
              $('#modalPanelNotifRealtime').modal('hide');
              setTimeout(bukaPanelNotifikasiRealtime, 250);
            }
          } else {
            Swal.fire({
              icon: 'warning',
              title: 'Izin Notifikasi Ditolak / Diblokir',
              text: 'Silakan izinkan Notifikasi pada ikon Gembok di kiri alamat website (Address Bar) atau Pengaturan Aplikasi HP agar banner dapat muncul di bar atas.'
            });
          }
        }
        return permission;
      });
    }

    function kirimBannerNotifikasiSistemAndroid(opts = {}) {
      const title = opts.title || '📨 E-Surat Desa Tegalsari';
      const body = opts.body || 'Ada permohonan surat warga baru yang menunggu diproses.';
      const tag = opts.tag || ('esurat-' + Date.now());
      const targetTab = opts.targetTab || 'mandiri';
      const reqId = opts.reqId || '';

      // Getarkan HP Android jika mendukung Vibration API
      if ('vibrate' in navigator) {
        try { navigator.vibrate([200, 100, 200, 100, 300]); } catch (e) {}
      }

      if (!('Notification' in window) || Notification.permission !== 'granted') {
        return;
      }

      // Utamakan menampilkan lewat Service Worker (sw.js) agar muncul sebagai Banner Sistem Android di Status Bar & Lock Screen
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready
          .then(function (reg) {
            if (reg && reg.active) {
              reg.active.postMessage({
                type: 'SHOW_SYSTEM_NOTIFICATION',
                title: title,
                body: body,
                tag: tag,
                targetTab: targetTab,
                reqId: reqId,
                requireInteraction: opts.requireInteraction !== false
              });
            } else if (reg && typeof reg.showNotification === 'function') {
              reg.showNotification(title, {
                body: body,
                icon: 'img/logo-desa.png',
                badge: 'img/logo-desa.png',
                tag: tag,
                renotify: true,
                vibrate: [200, 100, 200, 100, 300],
                data: { targetTab: targetTab, reqId: reqId }
              });
            }
          })
          .catch(function () {
            try {
              const n = new Notification(title, { body: body, icon: 'img/logo-desa.png', tag: tag });
              n.onclick = function () {
                window.focus();
                if (targetTab === 'tte') loadRegisterTTE();
                else loadPermintaanSuratMandiri(true);
                n.close();
              };
            } catch (e) {}
          });
      } else {
        try {
          const n = new Notification(title, { body: body, icon: 'img/logo-desa.png', tag: tag });
          n.onclick = function () {
            window.focus();
            if (targetTab === 'tte') loadRegisterTTE();
            else loadPermintaanSuratMandiri(true);
            n.close();
          };
        } catch (e) {}
      }
    }

    function initRealtimeNotifEngine() {
      updateVoiceToggleNavbarUI();
      isFirstNotifSnapshot = true;
      knownMandiriRequestIds = new Set();
      knownRequestStatusMap = {};

      // Preload daftar voice bahasa Indonesia di browser
      if ('speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
      }

      // Minta izin System Notification otomatis saat petugas klik pertama kali di layar
      if ('Notification' in window && Notification.permission === 'default') {
        const autoAskOnFirstInteraction = function () {
          document.removeEventListener('click', autoAskOnFirstInteraction);
          if (Notification.permission === 'default') {
            mintaIzinNotifikasiSistemAndroid(false);
          }
        };
        document.addEventListener('click', autoAskOnFirstInteraction, { once: true });
      }

      // Dengarkan pesan dari sw.js ketika petugas menyentuh Banner Notifikasi di Bar Atas HP Android
      if (!serviceWorkerListenerBound && 'serviceWorker' in navigator) {
        serviceWorkerListenerBound = true;
        navigator.serviceWorker.addEventListener('message', function (event) {
          const data = event.data || {};
          if (data.type === 'NOTIFICATION_CLICK_NAVIGATE') {
            if ($('.modal.show').length > 0) {
              $('.modal').modal('hide');
            }
            if (data.targetTab === 'tte') {
              loadRegisterTTE();
            } else {
              loadPermintaanSuratMandiri(true);
            }
          }
        });
      }

      // Ketika aplikasi HP dibuka kembali dari kondisi minimize / layar terkunci, langsung pindai detik itu juga!
      if (!visibilityNotifListenerBound) {
        visibilityNotifListenerBound = true;
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'visible') {
            pollRealtimePermintaanDanTte();
          }
        });
      }

      // Jalankan pengecekan pertama segera
      pollRealtimePermintaanDanTte();

      if (realtimeNotifInterval) clearInterval(realtimeNotifInterval);
      // Polling ringan setiap 15 detik
      realtimeNotifInterval = setInterval(pollRealtimePermintaanDanTte, 15000);
    }

    function deinitRealtimeNotifEngine() {
      if (realtimeNotifInterval) {
        clearInterval(realtimeNotifInterval);
        realtimeNotifInterval = null;
      }
      isFirstNotifSnapshot = true;
    }

    function pollRealtimePermintaanDanTte() {
      const mainAppEl = document.getElementById('mainApp');
      if (!mainAppEl || mainAppEl.style.display === 'none') return;

      // Invalidate cache getPermintaanSurat agar mendapat status terbaru dari spreadsheet (termasuk update dari Fonnte Webhook)
      if (typeof API_CACHE !== 'undefined' && typeof API_CACHE.invalidateQuery === 'function') {
        API_CACHE.invalidateQuery('getPermintaanSurat');
      }

      amankanPanggilanGAS('getPermintaanSurat')
        .then(function (allList) {
          if (!Array.isArray(allList)) return;

          const mandiriAll = allList.filter(r => r.id && r.id.toString().indexOf('REQ-MND-') === 0);
          const pendingMandiri = mandiriAll.filter(r => r.status === 'Menunggu');
          latestPendingMandiriList = pendingMandiri;

          // 1. Perbarui seluruh lencana angka antrean (Navbar, Sidebar, Mobile Bottom Nav)
          updateBadgeAntreanBottomNav(pendingMandiri.length);

          // Sinkronkan Live Feed Antrean di Dashboard Desktop jika sedang aktif
          if (typeof renderDashboardLiveFeed === 'function' && document.getElementById('dashLiveFeedList')) {
            dashLiveFeedCache = mandiriAll;
            renderDashboardLiveFeed();
          }

          // Jika ini pemindaian pertama saat baru login, rekam snapshot tanpa membunyikan alarm
          if (isFirstNotifSnapshot) {
            mandiriAll.forEach(r => {
              knownMandiriRequestIds.add(r.id);
            });
            allList.forEach(r => {
              if (r.id) knownRequestStatusMap[r.id] = r.status;
            });
            isFirstNotifSnapshot = false;
            return;
          }

          // 2. Deteksi pengajuan warga mandiri yang BARU masuk
          const newlyArrivedMandiri = [];
          mandiriAll.forEach(r => {
            if (r.id && !knownMandiriRequestIds.has(r.id)) {
              knownMandiriRequestIds.add(r.id);
              if (r.status === 'Menunggu') {
                newlyArrivedMandiri.push(r);
              }
            }
          });

          // 3. Deteksi perubahan status TTE (misal Pejabat membalas "YA REQ-..." atau "NO REQ-..." lewat WhatsApp Fonnte)
          const newlyApprovedTte = [];
          const newlyRejectedTte = [];
          allList.forEach(r => {
            if (!r.id) return;
            const prevStatus = knownRequestStatusMap[r.id];
            const currStatus = r.status;
            if (prevStatus && prevStatus !== currStatus) {
              if (currStatus === 'Selesai' && prevStatus !== 'Selesai') {
                newlyApprovedTte.push(r);
              } else if (currStatus === 'Ditolak' && prevStatus !== 'Ditolak') {
                newlyRejectedTte.push(r);
              }
            }
            knownRequestStatusMap[r.id] = currStatus;
          });

          // 4. Eksekusi suara + popup untuk pengajuan warga baru
          if (newlyArrivedMandiri.length > 0) {
            const newest = newlyArrivedMandiri[0];
            recentRealtimeNotifEvents.unshift({
              waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              tipe: 'PENGAJUAN_BARU',
              id: newest.id,
              nama: newest.nama,
              nik: newest.nik,
              jenis_surat: newest.jenis_surat,
              pesan: `Pengajuan Mandiri baru: ${newest.jenis_surat} a.n. ${newest.nama}`
            });

            playChimeNotifikasi('new_request');
            const kalimatSuara = newlyArrivedMandiri.length === 1
              ? `Perhatian, ada pengajuan surat mandiri baru. ${newest.jenis_surat}, atas nama ${newest.nama}.`
              : `Perhatian, ada ${newlyArrivedMandiri.length} pengajuan surat mandiri baru yang menunggu diproses.`;
            ucapkanSuaraNotifikasi(kalimatSuara);

            tampilkanPopupToastPengajuanBaru(newest, newlyArrivedMandiri.length);

            // Tampilkan juga Banner Notifikasi Sistem Android (Bar Atas HP & Lock Screen + Getar) lewat Service Worker (sw.js)
            kirimBannerNotifikasiSistemAndroid({
              title: newlyArrivedMandiri.length === 1
                ? `📨 Permohonan Surat Baru (${newest.id})`
                : `📨 ${newlyArrivedMandiri.length} Permohonan Surat Mandiri Baru!`,
              body: `${newest.nama} mengajukan ${newest.jenis_surat} (NIK: ${newest.nik}). Ketuk untuk memproses.`,
              tag: 'esurat-new-' + newest.id,
              targetTab: 'mandiri',
              reqId: newest.id,
              requireInteraction: true
            });

            // Jika admin sedang berada di halaman Permintaan Surat Mandiri, perbarui tabel secara otomatis
            if (document.getElementById('tbodyPermintaanMandiri')) {
              loadPermintaanSuratMandiri(true);
            }
          } else if (newlyApprovedTte.length > 0) {
            // 5. Eksekusi suara + popup saat surat selesai TTE (bedakan 3 kondisi: WA sudah terkirim otomatis, WA siap dikirim manual, atau tanpa No WA)
            const acc = newlyApprovedTte[0];
            const rawKontak = (acc.kontak || '').toString().trim();
            const hasValidWaWarga = rawKontak !== '' && rawKontak !== '-' && rawKontak.toLowerCase() !== 'undefined' && rawKontak.toLowerCase() !== 'null' && rawKontak.replace(/\D/g, '').length >= 8;
            const isWaAlreadySent = acc.wa_sent === 'Sent' || acc.wa_sent === 'true';
            const isDirectAdminReq = acc.id && acc.id.toString().indexOf('REQ-ADM-') === 0;

            let infoPengiriman = '';
            let teksSuaraTte = '';
            let bodyBannerAndroid = '';

            if (hasValidWaWarga && isWaAlreadySent) {
              infoPengiriman = `dan otomatis terkirim ke WhatsApp warga (${rawKontak})`;
              teksSuaraTte = `Informasi, dokumen ${acc.jenis_surat} atas nama ${acc.nama} telah disetujui T T E dan dikirim ke WhatsApp warga.`;
              bodyBannerAndroid = `${acc.jenis_surat} a.n. ${acc.nama} telah disahkan & terkirim ke WA warga.`;
            } else if (hasValidWaWarga && !isWaAlreadySent) {
              infoPengiriman = `(Siap dikirim manual ke WA warga: ${rawKontak})`;
              teksSuaraTte = `Informasi, dokumen ${acc.jenis_surat} atas nama ${acc.nama} telah selesai T T E dan siap dikirim ke WhatsApp warga.`;
              bodyBannerAndroid = `${acc.jenis_surat} a.n. ${acc.nama} selesai TTE. Silakan klik tombol Kirim WA di menu Permintaan Mandiri.`;
            } else {
              infoPengiriman = isDirectAdminReq
                ? `(Layanan Kantor Desa — tersimpan di Arsip)`
                : `(Tersimpan di Arsip — tanpa nomor WA warga)`;
              teksSuaraTte = `Informasi, dokumen ${acc.jenis_surat} atas nama ${acc.nama} telah selesai disahkan T T E dan tersimpan di arsip surat.`;
              bodyBannerAndroid = `${acc.jenis_surat} a.n. ${acc.nama} telah disahkan & siap dicetak/diunduh di Arsip.`;
            }

            recentRealtimeNotifEvents.unshift({
              waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              tipe: 'TTE_SELESAI',
              id: acc.id,
              nama: acc.nama,
              nik: acc.nik,
              jenis_surat: acc.jenis_surat,
              pesan: `Dokumen Selesai TTE: ${acc.jenis_surat} a.n. ${acc.nama} ${infoPengiriman}`
            });

            playChimeNotifikasi('tte_approved');
            ucapkanSuaraNotifikasi(teksSuaraTte);
            tampilkanPopupToastStatusTte(acc, true, hasValidWaWarga, isWaAlreadySent);
            kirimBannerNotifikasiSistemAndroid({
              title: `⚡ Dokumen Selesai TTE (${acc.id})`,
              body: bodyBannerAndroid,
              tag: 'esurat-tte-acc-' + acc.id,
              targetTab: (hasValidWaWarga && !isWaAlreadySent) ? 'mandiri' : 'tte',
              reqId: acc.id,
              requireInteraction: false
            });
          } else if (newlyRejectedTte.length > 0) {
            const rej = newlyRejectedTte[0];
            recentRealtimeNotifEvents.unshift({
              waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
              tipe: 'TTE_DITOLAK',
              id: rej.id,
              nama: rej.nama,
              nik: rej.nik,
              jenis_surat: rej.jenis_surat,
              pesan: `Pengajuan ditolak (${rej.id}): ${rej.jenis_surat} a.n. ${rej.nama}`
            });
            playChimeNotifikasi('new_request');
            tampilkanPopupToastStatusTte(rej, false);
            kirimBannerNotifikasiSistemAndroid({
              title: `⚠️ Pengajuan Ditolak Pejabat (${rej.id})`,
              body: `${rej.jenis_surat} a.n. ${rej.nama} ditolak via WhatsApp.`,
              tag: 'esurat-tte-rej-' + rej.id,
              targetTab: 'mandiri',
              reqId: rej.id,
              requireInteraction: false
            });
          }
        })
        .catch(function () {});
    }

    function tampilkanPopupToastPengajuanBaru(reqItem, totalNewCount) {
      // Jangan timpa modal dialog konfirmasi penting jika sedang terbuka
      if (Swal.isVisible() && !Swal.isTimerRunning()) return;

      const extraText = totalNewCount > 1 ? `<div class="mt-1 text-[10px] font-bold text-amber-700">+${totalNewCount - 1} permohonan lainnya juga baru masuk</div>` : '';
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'info',
        title: '📨 Pengajuan Surat Mandiri Baru!',
        html: `
          <div class="text-left mt-1">
            <div class="text-xs font-extrabold text-slate-800">${escapeHtml(reqItem.nama || '-')}</div>
            <div class="text-[11px] font-semibold text-blue-700">${escapeHtml(reqItem.jenis_surat || '-')}</div>
            <div class="text-[10px] font-mono text-slate-500 mt-0.5">ID: ${escapeHtml(reqItem.id || '-')} • NIK: ${escapeHtml(reqItem.nik || '-')}</div>
            ${extraText}
            <div class="mt-2.5 flex items-center gap-1.5">
              <button type="button" onclick="Swal.close(); loadPermintaanSuratMandiri(true);" class="bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] px-3 py-1.5 rounded-lg shadow-sm transition-all flex items-center gap-1.5">
                <i class="fas fa-bolt"></i> Lihat & Proses Sekarang
              </button>
            </div>
          </div>
        `,
        showConfirmButton: false,
        showCloseButton: true,
        timer: 10000,
        timerProgressBar: true
      });
    }

    function tampilkanPopupToastStatusTte(reqItem, isApproved, hasValidWaWarga = false, isWaAlreadySent = false) {
      if (Swal.isVisible() && !Swal.isTimerRunning()) return;

      let waNoteHtml = '';
      if (isApproved) {
        if (hasValidWaWarga && isWaAlreadySent) {
          waNoteHtml = `<div class="text-[10px] font-semibold text-emerald-600 mt-1"><i class="fab fa-whatsapp"></i> Otomatis Terkirim ke WA Warga (${escapeHtml(reqItem.kontak)})</div>`;
        } else if (hasValidWaWarga && !isWaAlreadySent) {
          waNoteHtml = `
            <div class="text-[10px] font-semibold text-amber-700 mt-1"><i class="fab fa-whatsapp"></i> Siap dikirim ke WA Warga (${escapeHtml(reqItem.kontak)})</div>
            <div class="mt-2">
              <button type="button" onclick="Swal.close(); loadPermintaanSuratMandiri(true);" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10.5px] px-2.5 py-1 rounded-lg shadow-sm transition-all inline-flex items-center gap-1">
                <i class="fab fa-whatsapp"></i> Buka Antrean & Kirim WA
              </button>
            </div>
          `;
        } else {
          waNoteHtml = `<div class="text-[10px] font-semibold text-slate-500 mt-1"><i class="fas fa-archive"></i> Tersimpan di Arsip (Tanpa No. WA Warga)</div>`;
        }
      }

      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: isApproved ? 'success' : 'warning',
        title: isApproved ? '⚡ Dokumen Selesai Disahkan (TTE)!' : '⚠️ Pengajuan Ditolak Pejabat',
        html: `
          <div class="text-left mt-1">
            <div class="text-xs font-extrabold text-slate-800">${escapeHtml(reqItem.nama || '-')}</div>
            <div class="text-[11px] font-semibold ${isApproved ? 'text-emerald-700' : 'text-rose-700'}">${escapeHtml(reqItem.jenis_surat || '-')}</div>
            <div class="text-[10px] font-mono text-slate-500 mt-0.5">Reg: ${escapeHtml(reqItem.id || '-')}</div>
            ${waNoteHtml}
          </div>
        `,
        showConfirmButton: false,
        showCloseButton: true,
        timer: 8500,
        timerProgressBar: true
      });
    }

    function tesSuaraNotifikasiSimulasi() {
      if (!isVoiceNotifEnabled()) {
        localStorage.setItem(VOICE_NOTIF_STORAGE_KEY, 'true');
        updateVoiceToggleNavbarUI();
      }
      playChimeNotifikasi('new_request');
      ucapkanSuaraNotifikasi('Perhatian, ada pengajuan surat mandiri baru. Surat Keterangan Usaha, atas nama Warga Desa Tegalsari.');
      tampilkanPopupToastPengajuanBaru({
        id: 'REQ-MND-SIMULASI',
        nama: 'Warga Desa Tegalsari (Simulasi)',
        nik: '351001xxxxxxxxxx',
        jenis_surat: 'Surat Keterangan Usaha'
      }, 1);
      kirimBannerNotifikasiSistemAndroid({
        title: '📨 Permohonan Surat Baru (REQ-MND-SIMULASI)',
        body: 'Warga Desa Tegalsari mengajukan Surat Keterangan Usaha. Ketuk untuk membuka antrean.',
        tag: 'esurat-simulasi-banner',
        targetTab: 'mandiri',
        reqId: 'REQ-MND-SIMULASI',
        requireInteraction: false
      });
    }

    function bukaPanelNotifikasiRealtime() {
      const voiceOn = isVoiceNotifEnabled();
      const sysPerm = getSystemNotificationPermissionStatus();
      const isSysGranted = sysPerm === 'granted';
      let pendingHtml = '';

      if (latestPendingMandiriList.length === 0) {
        pendingHtml = `
          <div class="text-center py-6 bg-white rounded-xl border border-slate-200/80">
            <div class="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-2">
              <i class="fas fa-check-circle text-lg"></i>
            </div>
            <div class="text-xs font-bold text-slate-700">Tidak Ada Antrean Menunggu</div>
            <div class="text-[11px] text-slate-500 mt-0.5">Seluruh permohonan surat mandiri warga telah ditangani.</div>
          </div>
        `;
      } else {
        pendingHtml = latestPendingMandiriList.slice(0, 8).map(item => `
          <div class="p-3 bg-white hover:bg-blue-50/40 rounded-xl border border-slate-200/90 flex items-center justify-between gap-3 transition-all">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-mono font-extrabold text-[10px]">${escapeHtml(item.id)}</span>
                <span class="text-xs font-extrabold text-slate-800 truncate">${escapeHtml(item.nama)}</span>
              </div>
              <div class="text-[11px] font-semibold text-blue-700 mt-0.5">${escapeHtml(item.jenis_surat)}</div>
              <div class="text-[10px] text-slate-500 font-mono">NIK: ${escapeHtml(item.nik)} • Masuk: ${escapeHtml(item.tanggal || '-')}</div>
            </div>
            <button type="button" onclick="$('#modalPanelNotifRealtime').modal('hide'); setTimeout(() => { loadPermintaanSuratMandiri(true); }, 200);"
              class="bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] px-3 py-1.5 rounded-lg shadow-sm shrink-0 flex items-center gap-1">
              <i class="fas fa-arrow-right text-[10px]"></i> Buka
            </button>
          </div>
        `).join('');
      }

      let historyHtml = '';
      if (recentRealtimeNotifEvents.length === 0) {
        historyHtml = `<div class="text-[11px] text-slate-400 italic text-center py-3">Belum ada aktivitas baru yang terdeteksi selama sesi login ini.</div>`;
      } else {
        historyHtml = recentRealtimeNotifEvents.slice(0, 6).map(ev => {
          const badgeCls = ev.tipe === 'TTE_SELESAI'
            ? 'bg-emerald-100 text-emerald-800'
            : (ev.tipe === 'TTE_DITOLAK' ? 'bg-rose-100 text-rose-800' : 'bg-blue-100 text-blue-800');
          return `
            <div class="py-2 px-3 bg-white rounded-lg border border-slate-200/70 flex items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-2 min-w-0">
                <span class="px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${badgeCls} shrink-0">${ev.waktu}</span>
                <span class="text-slate-700 font-semibold truncate">${escapeHtml(ev.pesan)}</span>
              </div>
            </div>
          `;
        }).join('');
      }

      const modalHtml = `
        <div class="modal fade" id="modalPanelNotifRealtime" tabindex="-1" role="dialog" aria-hidden="true">
          <div class="modal-dialog modal-dialog-centered modal-lg" role="document">
            <div class="modal-content overflow-hidden rounded-2xl border-0 shadow-2xl">
              <div class="modal-header text-white p-4" style="background: linear-gradient(135deg, var(--accent-primary, #0066ff), var(--accent-hover, #0052cc));">
                <h5 class="modal-title font-extrabold text-sm sm:text-base flex items-center gap-2.5">
                  <span class="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center"><i class="fas fa-bell"></i></span>
                  <div>
                    <div>Pusat Notifikasi Suara & Antrean Real-Time</div>
                    <div class="text-[11px] font-normal text-white/85">Terintegrasi dengan Portal Mandiri & Webhook WhatsApp Fonnte</div>
                  </div>
                </h5>
                <button type="button" class="close text-white opacity-90 hover:opacity-100" data-dismiss="modal" aria-label="Close">
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
              <div class="modal-body p-4 sm:p-5 bg-slate-50 space-y-4 max-h-[75vh] overflow-y-auto">
                <!-- Bar Kontrol Suara & Integrasi Fonnte -->
                <div class="p-3.5 bg-white rounded-xl border border-slate-200/90 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                  <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl ${voiceOn ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'} flex items-center justify-center text-base">
                      <i class="fas ${voiceOn ? 'fa-volume-up' : 'fa-volume-mute'}"></i>
                    </div>
                    <div>
                      <div class="text-xs font-extrabold text-slate-800 flex items-center gap-2">
                        <span>Asisten Suara Bahasa Indonesia (Voice Alert)</span>
                        <span class="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${voiceOn ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}">${voiceOn ? 'AKTIF' : 'MUTE'}</span>
                      </div>
                      <div class="text-[11px] text-slate-500">Fonnte tetap mengirim WA ke HP Petugas/Pejabat, sedangkan fitur ini membunyikan suara di PC Balai Desa.</div>
                    </div>
                  </div>
                  <div class="flex items-center gap-2">
                    <button type="button" onclick="tesSuaraNotifikasiSimulasi()" class="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs py-1.5 px-3 rounded-lg transition-all flex items-center gap-1.5">
                      <i class="fas fa-play-circle"></i> Tes Suara & Popup
                    </button>
                    <button type="button" onclick="toggleSuaraNotifikasiAdmin(); $('#modalPanelNotifRealtime').modal('hide');" class="bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs py-1.5 px-3 rounded-lg transition-all flex items-center gap-1.5">
                      <i class="fas ${voiceOn ? 'fa-volume-mute' : 'fa-volume-up'}"></i> ${voiceOn ? 'Matikan Suara' : 'Aktifkan Suara'}
                    </button>
                  </div>
                </div>

                <!-- Bar Status Notifikasi Sistem Android & Desktop (sw.js Status Bar Banner) -->
                <div class="p-3.5 bg-white rounded-xl border border-slate-200/90 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                  <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl ${isSysGranted ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'} flex items-center justify-center text-base">
                      <i class="fas fa-mobile-alt"></i>
                    </div>
                    <div>
                      <div class="text-xs font-extrabold text-slate-800 flex items-center gap-2">
                        <span>Banner Notifikasi Bar Atas HP Android & Lock Screen (sw.js)</span>
                        <span class="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${isSysGranted ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${isSysGranted ? 'DIIZINKAN' : 'PERLU IZIN'}</span>
                      </div>
                      <div class="text-[11px] text-slate-500">Memunculkan banner notifikasi + getar di bar atas HP walaupun aplikasi sedang di-minimize, dilengkapi tombol <strong>"⚡ Buka Antrean"</strong>.</div>
                    </div>
                  </div>
                  <div>
                    <button type="button" onclick="mintaIzinNotifikasiSistemAndroid(true)" class="${isSysGranted ? 'bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200' : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'} font-bold text-xs py-1.5 px-3 rounded-lg transition-all flex items-center gap-1.5">
                      <i class="fas ${isSysGranted ? 'fa-check-circle' : 'fa-bell'}"></i>
                      <span>${isSysGranted ? 'Tes Banner Bar Atas HP' : 'Izinkan Notifikasi HP'}</span>
                    </button>
                  </div>
                </div>

                <!-- Daftar Antrean Permintaan Mandiri yang Menunggu -->
                <div>
                  <div class="flex items-center justify-between mb-2">
                    <h6 class="text-xs font-extrabold text-slate-700 uppercase tracking-wider m-0 flex items-center gap-1.5">
                      <i class="fas fa-inbox text-amber-500"></i>
                      <span>Antrean Permintaan Mandiri Menunggu (${latestPendingMandiriList.length})</span>
                    </h6>
                    <button type="button" onclick="pollRealtimePermintaanDanTte(); $('#modalPanelNotifRealtime').modal('hide'); setTimeout(() => { loadPermintaanSuratMandiri(true); }, 200);" class="text-[11px] font-bold text-blue-600 hover:underline">
                      Lihat Semua Antrean &rarr;
                    </button>
                  </div>
                  <div class="space-y-2">
                    ${pendingHtml}
                  </div>
                </div>

                <!-- Log Notifikasi Real-Time Selama Sesi Ini -->
                <div>
                  <h6 class="text-xs font-extrabold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <i class="fas fa-broadcast-tower text-blue-600"></i>
                    <span>Riwayat Deteksi Real-Time Sesi Ini</span>
                  </h6>
                  <div class="space-y-1.5">
                    ${historyHtml}
                  </div>
                </div>
              </div>
              <div class="modal-footer bg-white p-3.5 border-t border-slate-200/80 flex justify-between items-center">
                <span class="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                  Pemindaian otomatis setiap 15 detik
                </span>
                <button type="button" class="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs py-2 px-4 rounded-xl" data-dismiss="modal">Tutup</button>
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById('modalContainer').innerHTML = modalHtml;
      $('#modalPanelNotifRealtime').modal('show');
    }
