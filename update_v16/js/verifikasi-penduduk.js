/**
 * ============================================================================
 * MODUL KONFIRMASI VERIFIKASI DATA PENDUDUK (BUAT SURAT & PERMINTAAN MANDIRI)
 * Menampilkan dialog konfirmasi (Ya / Edit Data Penduduk / Batal) setiap kali
 * petugas memasukkan NIK saat membuat surat baru atau memproses surat mandiri.
 * ============================================================================
 */

(function () {
  if (typeof window === 'undefined') return;

  let pendingEditFromSurat = null;
  let editWasSavedFromSurat = false;
  let confirmedDuplicateKeys = new Set();
  let skipNextCitizenConfirmNik = '';

  function normalizeNikDigits(nik) {
    return String(nik == null ? '' : nik).replace(/\D/g, '');
  }

  function normalizeTextLower(txt) {
    return String(txt == null ? '' : txt).trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function parseTanggalSuratCerdas(dateStr) {
    if (!dateStr) return null;
    const raw = String(dateStr).trim();
    // 1. Format Indonesia: "17 Desember 2026" atau "17 Des 2026, 10:30"
    const bulanMap = {
      'januari': 0, 'jan': 0,
      'februari': 1, 'feb': 1, 'pebruari': 1,
      'maret': 2, 'mar': 2,
      'april': 3, 'apr': 3,
      'mei': 4,
      'juni': 5, 'jun': 5,
      'juli': 6, 'jul': 6,
      'agustus': 7, 'ags': 7, 'agu': 7, 'aug': 7,
      'september': 8, 'sep': 8, 'sept': 8,
      'oktober': 9, 'okt': 9, 'oct': 9,
      'november': 10, 'nov': 10, 'nopember': 10, 'nop': 10,
      'desember': 11, 'des': 11, 'dec': 11
    };
    const indoMatch = raw.toLowerCase().match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/);
    if (indoMatch && bulanMap[indoMatch[2]] !== undefined) {
      const d = new Date(parseInt(indoMatch[3], 10), bulanMap[indoMatch[2]], parseInt(indoMatch[1], 10));
      if (!isNaN(d.getTime())) return d;
    }
    // 2. Format DD/MM/YYYY atau DD-MM-YYYY
    const dmyMatch = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmyMatch) {
      const d = new Date(parseInt(dmyMatch[3], 10), parseInt(dmyMatch[2], 10) - 1, parseInt(dmyMatch[1], 10));
      if (!isNaN(d.getTime())) return d;
    }
    // 3. Format ISO YYYY-MM-DD
    const ymdMatch = raw.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (ymdMatch) {
      const d = new Date(parseInt(ymdMatch[1], 10), parseInt(ymdMatch[2], 10) - 1, parseInt(ymdMatch[3], 10));
      if (!isNaN(d.getTime())) return d;
    }
    // 4. Fallback native parser
    const parsed = Date.parse(raw);
    return !isNaN(parsed) ? new Date(parsed) : null;
  }

  function hitungSelisihHariKeHariIni(tglObj) {
    if (!tglObj || isNaN(tglObj.getTime())) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(tglObj.getFullYear(), tglObj.getMonth(), tglObj.getDate());
    const diffMs = today.getTime() - target.getTime();
    return Math.round(diffMs / (1000 * 60 * 60 * 24));
  }

  function cariDuplikatSurat7Hari(nik, kodeSurat) {
    const cleanNik = normalizeNikDigits(nik);
    if (!cleanNik || !kodeSurat) return Promise.resolve(null);

    const templates = (typeof currentTemplatesGlobal !== 'undefined' && Array.isArray(currentTemplatesGlobal))
      ? currentTemplatesGlobal
      : [];
    const matchedTpl = templates.find(t => t && t.kode && t.kode.toUpperCase() === kodeSurat.toUpperCase());
    const targetJenis = normalizeTextLower(matchedTpl ? matchedTpl.jenis : kodeSurat);
    const targetKode = normalizeTextLower(kodeSurat);
    const activeRegId = sessionStorage.getItem('active_processing_request_id') || '';

    return amankanPanggilanGAS('getSuratSelesai')
      .then(function (arsipList) {
        const list = Array.isArray(arsipList) ? arsipList : [];
        let terbaru = null;
        let terbaruTime = -1;

        list.forEach(function (item) {
          if (!item) return;
          if (activeRegId && item.reg_id && String(item.reg_id) === String(activeRegId)) return;
          if (normalizeNikDigits(item.nik) !== cleanNik) return;

          const itemJenis = normalizeTextLower(item.jenis);
          const isSameType = (itemJenis === targetJenis) || (itemJenis === targetKode) ||
            (targetJenis && itemJenis && (itemJenis.includes(targetJenis) || targetJenis.includes(itemJenis)));
          if (!isSameType) return;

          const tglObj = parseTanggalSuratCerdas(item.tanggal);
          const diffDays = hitungSelisihHariKeHariIni(tglObj);
          if (diffDays !== null && diffDays >= 0 && diffDays <= 7) {
            const tMs = tglObj.getTime();
            if (tMs >= terbaruTime) {
              terbaruTime = tMs;
              terbaru = { item: item, diffDays: diffDays };
            }
          }
        });

        return terbaru;
      })
      .catch(function () {
        return null;
      });
  }

  function resetPilihanJenisSurat() {
    const hiddenJenis = document.getElementById('jenisSurat');
    if (hiddenJenis) hiddenJenis.value = '';
    const selectedLabel = document.getElementById('jenisSuratSelected');
    if (selectedLabel) selectedLabel.innerText = '-- Pilih Jenis Surat --';
    const dyn = document.getElementById('dynamicFields');
    if (dyn) dyn.innerHTML = '';
    if (typeof currentTemplateRawText !== 'undefined') currentTemplateRawText = '';
    if (typeof updateLivePreview === 'function') updateLivePreview();
  }

  function pastikanTombolSwalAktif(popup) {
    if (typeof Swal === 'undefined') return;
    if (typeof Swal.hideLoading === 'function') Swal.hideLoading();
    setTimeout(function () {
      if (Swal.isVisible() && (!popup || Swal.getPopup() === popup) && typeof Swal.hideLoading === 'function') {
        Swal.hideLoading();
      }
    }, 60);
  }

  function cekDanKonfirmasiDuplikat7Hari(nik, kodeSurat, onLanjutBaru) {
    const cleanNik = normalizeNikDigits(nik);
    // Jika sedang dalam mode Edit/Buat Ulang Surat dari arsip, jangan tampilkan peringatan duplikat lagi
    if (!cleanNik || !kodeSurat || sessionStorage.getItem('keep_existing_number') !== null) {
      if (typeof onLanjutBaru === 'function') onLanjutBaru();
      return;
    }

    const activeRegId = sessionStorage.getItem('active_processing_request_id') || '';
    const dedupKey = `${cleanNik}|${String(kodeSurat).toUpperCase()}|${activeRegId}`;
    if (confirmedDuplicateKeys.has(dedupKey)) {
      if (typeof onLanjutBaru === 'function') onLanjutBaru();
      return;
    }

    cariDuplikatSurat7Hari(cleanNik, kodeSurat).then(function (found) {
      if (!found || !found.item) {
        if (typeof onLanjutBaru === 'function') onLanjutBaru();
        return;
      }

      const d = found.item;
      const isSudahTte = d.tte_status === 'Sudah TTE';
      const hariLabel = found.diffDays === 0
        ? 'Hari ini'
        : `${found.diffDays} hari yang lalu`;
      const namaWarga = d.nama || (typeof currentCitizenData !== 'undefined' && currentCitizenData ? currentCitizenData.nama : '');
      const pdfLinkHtml = d.file
        ? `<a href="${escapeHtmlSafe(d.file)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold no-underline"><i class="fas fa-file-pdf"></i> Lihat PDF Lalu</a>`
        : '';

      const actionPromptHtml = isSudahTte
        ? `<p class="text-[11.5px] text-slate-600 m-0 text-center leading-relaxed">
             Surat tersebut sudah berstatus <strong class="text-emerald-700">Sudah TTE</strong> sehingga terkunci dan <strong>tidak dapat diedit</strong>. Apakah tetap ingin melanjutkan membuat <strong>surat baru</strong>?
           </p>`
        : `<p class="text-[11.5px] font-semibold text-slate-600 m-0 text-center">
             Apakah akan tetap melanjutkan membuat <strong>surat baru</strong>, atau <strong>edit surat yang lalu</strong>?
           </p>`;

      Swal.fire({
        icon: 'warning',
        title: '<span class="text-base font-extrabold text-slate-900">Peringatan Surat Sama (≤ 7 Hari)</span>',
        html: `
          <div class="text-left text-xs text-slate-700 space-y-3 pt-1">
            <p class="text-xs text-slate-700 leading-relaxed m-0">
              NIK <strong class="font-mono text-slate-900">${escapeHtmlSafe(cleanNik)}</strong>${namaWarga ? ` (<strong>${escapeHtmlSafe(namaWarga)}</strong>)` : ''} sudah pernah membuat surat yang sama yaitu
              <strong class="text-blue-700">${escapeHtmlSafe(d.jenis || kodeSurat)}</strong> pada tanggal
              <strong class="text-rose-600">${escapeHtmlSafe(d.tanggal || '-')}</strong>
              <span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold ml-1">${hariLabel}</span>.
            </p>
            <div class="bg-amber-50/80 border border-amber-200 rounded-2xl p-3 space-y-1.5 text-[11.5px]">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <span><span class="text-slate-500">Nomor Surat Lalu:</span> <strong class="font-mono text-slate-900">${escapeHtmlSafe(d.nomor || '-')}</strong></span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${isSudahTte ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}">${escapeHtmlSafe(d.tte_status || 'Belum TTE')}</span>
              </div>
              ${pdfLinkHtml ? `<div class="pt-1">${pdfLinkHtml}</div>` : ''}
            </div>
            ${actionPromptHtml}
          </div>
        `,
        width: 'min(95vw, 540px)',
        showConfirmButton: true,
        showDenyButton: !isSudahTte,
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-plus-circle mr-1"></i> Tetap Lanjutkan Surat Baru',
        denyButtonText: '<i class="fas fa-edit mr-1"></i> Edit Surat yang Lalu',
        cancelButtonText: 'Batal',
        confirmButtonColor: '#2563eb',
        denyButtonColor: '#f59e0b',
        cancelButtonColor: '#64748b',
        allowOutsideClick: false,
        allowEscapeKey: true,
        didOpen: function (popup) {
          pastikanTombolSwalAktif(popup);
        }
      }).then(function (res) {
        if (res.isConfirmed) {
          confirmedDuplicateKeys.add(dedupKey);
          if (typeof onLanjutBaru === 'function') onLanjutBaru();
        } else if (res.isDenied && !isSudahTte) {
          skipNextCitizenConfirmNik = cleanNik;
          if (d.reg_id && typeof window.editArsipSurat === 'function') {
            window.editArsipSurat(d.reg_id, d.pejabat_kode || '');
          } else if (typeof window.loadArsipSurat === 'function') {
            Swal.fire({
              icon: 'info',
              title: 'Membuka Arsip Surat',
              text: 'ID draf surat lama tidak tercatat otomatis. Membuka halaman Arsip Surat agar Anda dapat meninjau dokumen terkait.',
              timer: 2000,
              showConfirmButton: false
            });
            window.loadArsipSurat();
          }
        } else {
          resetPilihanJenisSurat();
        }
      });
    });
  }

  function escapeHtmlSafe(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sisipkanTombolEditDiKartuIdentitas(nikTarget) {
    const container = document.getElementById('hasilCariPenduduk');
    if (!container || !nikTarget) return;
    if (container.querySelector('#btnQuickEditPendudukDariSurat')) return;

    const headerTitle = container.querySelector('h4');
    if (!headerTitle) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btnQuickEditPendudukDariSurat';
    btn.className = 'ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[10.5px] shadow-sm transition-colors cursor-pointer border-0';
    btn.title = 'Edit data penduduk ini tanpa meninggalkan halaman Buat Surat';
    btn.innerHTML = '<i class="fas fa-user-edit text-[10px]"></i><span>Edit Data Penduduk</span>';
    btn.onclick = function () {
      bukaEditPendudukDariSurat(nikTarget, null);
    };
    headerTitle.appendChild(btn);
  }

  function bukaEditPendudukDariSurat(nik, savedCallback) {
    pendingEditFromSurat = {
      nik: nik,
      callback: typeof savedCallback === 'function' ? savedCallback : null
    };
    editWasSavedFromSurat = false;

    if (typeof window.editPenduduk === 'function') {
      window.editPenduduk(nik);
    }

    // Pasang listener sekali saat modal #modalEdit ditutup tanpa menyimpan (Batal / X)
    const attachCloseWatcher = function () {
      const modalEl = document.getElementById('modalEdit');
      if (!modalEl) return false;
      if (typeof $ !== 'undefined') {
        $(modalEl).off('hidden.bs.modal.verifSurat').on('hidden.bs.modal.verifSurat', function () {
          if (pendingEditFromSurat && !editWasSavedFromSurat) {
            const canceledNik = pendingEditFromSurat.nik;
            pendingEditFromSurat = null;
            const infoContainer = document.getElementById('hasilCariPenduduk');
            if (infoContainer && !currentCitizenData) {
              infoContainer.innerHTML = `
                <div class="bg-amber-50 border border-amber-200 rounded-xl p-4 mt-4 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <i class="fas fa-info-circle text-amber-600"></i>
                    <span>Perubahan data penduduk dibatalkan. Klik <strong>Periksa Ulang NIK</strong> untuk melanjutkan.</span>
                  </div>
                  <button type="button" onclick="cariPendudukSurat()" class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] border-0 cursor-pointer">
                    <i class="fas fa-search mr-1"></i>Periksa Ulang NIK
                  </button>
                </div>
              `;
            } else if (canceledNik) {
              sisipkanTombolEditDiKartuIdentitas(canceledNik);
            }
          }
        });
      }
      return true;
    };

    let tries = 0;
    const timer = setInterval(function () {
      tries++;
      if (attachCloseWatcher() || tries >= 25) {
        clearInterval(timer);
      }
    }, 120);
  }

  // Simpan referensi fungsi asli dari app.js
  const _origCariPendudukSurat = window.cariPendudukSurat;
  const _origProsesUpdatePenduduk = window.prosesUpdatePenduduk;
  const _origLoadFieldsSurat = window.loadFieldsSurat;
  const _origBuatSurat = window.buatSurat;
  const _origEditArsipSurat = window.editArsipSurat;

  // Guard editArsipSurat: blokir edit jika sudah "Sudah TTE", serta cegah race-condition loading SweetAlert2
  if (typeof _origEditArsipSurat === 'function') {
    window.editArsipSurat = function (regId, pejabatKode) {
      let arsipMatch = null;
      if (typeof dataArsipGlobal !== 'undefined' && Array.isArray(dataArsipGlobal)) {
        arsipMatch = dataArsipGlobal.find(x => x && String(x.reg_id) === String(regId));
      }
      if (arsipMatch && arsipMatch.tte_status === 'Sudah TTE') {
        Swal.fire({
          icon: 'info',
          title: 'Surat Sudah Ber-TTE (Terkunci)',
          text: 'Surat yang sudah disahkan atau diunggah TTE tidak dapat diedit. Silakan buat surat baru.',
          confirmButtonColor: '#2563eb',
          didOpen: function (popup) { pastikanTombolSwalAktif(popup); }
        });
        return;
      }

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
        cancelButtonText: 'Batal',
        didOpen: function (popup) {
          pastikanTombolSwalAktif(popup);
        }
      }).then(function (result) {
        if (!result.isConfirmed && !result.isDenied) return;
        const keepExistingNumber = result.isDenied;

        let masihMemuatDraf = true;
        Swal.fire({
          title: 'Memuat data draf...',
          allowOutsideClick: false,
          didOpen: () => { if (masihMemuatDraf) Swal.showLoading(); }
        });

        amankanPanggilanGAS('getPermintaanSurat')
          .then(function (list) {
            masihMemuatDraf = false;
            Swal.close();
            const req = Array.isArray(list) ? list.find(r => r && String(r.id) === String(regId)) : null;
            if (req) {
              sessionStorage.setItem('active_processing_request_id', regId);
              sessionStorage.setItem('prefill_pejabat_kode', pejabatKode || '');
              sessionStorage.setItem('keep_existing_number', keepExistingNumber ? 'true' : 'false');
              buatSurat(req);
            } else {
              Swal.fire({ icon: 'error', title: 'Gagal', text: 'Detail draf tidak ditemukan di database.' });
            }
          })
          .catch(function (err) {
            masihMemuatDraf = false;
            Swal.close();
            Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
          });
      });
    };
  }

  if (typeof _origBuatSurat === 'function') {
    window.buatSurat = function (prefillData = null) {
      confirmedDuplicateKeys.clear();
      return _origBuatSurat(prefillData);
    };
  }

  if (typeof _origLoadFieldsSurat === 'function') {
    window.loadFieldsSurat = function (callback = null) {
      const kodeEl = document.getElementById('jenisSurat');
      const kode = kodeEl ? kodeEl.value : '';
      const nikEl = document.getElementById('cariNikSurat');
      const nik = (typeof currentCitizenData !== 'undefined' && currentCitizenData && currentCitizenData.nik)
        ? currentCitizenData.nik
        : (nikEl ? nikEl.value.trim() : '');

      if (!kode || !nik) {
        return _origLoadFieldsSurat(callback);
      }

      cekDanKonfirmasiDuplikat7Hari(nik, kode, function () {
        _origLoadFieldsSurat(callback);
      });
    };
  }

  if (typeof _origCariPendudukSurat === 'function') {
    window.cariPendudukSurat = function (callback = null, options = null) {
      const inputNikEl = document.getElementById('cariNikSurat');
      const nik = inputNikEl ? inputNikEl.value.trim() : '';
      const skipConfirm = Boolean(options && options.skipConfirm) ||
        (skipNextCitizenConfirmNik && normalizeNikDigits(nik) === skipNextCitizenConfirmNik);

      if (!nik) {
        return _origCariPendudukSurat(callback);
      }

      if (skipConfirm) {
        if (skipNextCitizenConfirmNik && normalizeNikDigits(nik) === skipNextCitizenConfirmNik) {
          skipNextCitizenConfirmNik = '';
        }
        return _origCariPendudukSurat(function () {
          sisipkanTombolEditDiKartuIdentitas(nik);
          if (typeof callback === 'function') callback();
        });
      }

      const infoContainer = document.getElementById('hasilCariPenduduk');
      if (!infoContainer) {
        return _origCariPendudukSurat(callback);
      }

      infoContainer.innerHTML = `
        <div class="flex items-center justify-center p-6 bg-slate-50 rounded-lg border border-slate-200 mt-4">
          <div class="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mr-2.5"></div>
          <span class="text-sm text-slate-500 font-medium">Memverifikasi kecocokan NIK dalam sistem...</span>
        </div>
      `;

      if (typeof disableButtonBuatPdf === 'function') {
        disableButtonBuatPdf(true);
      }

      amankanPanggilanGAS('getPendudukByNik', nik)
        .then(function (data) {
          if (!data) {
            return _origCariPendudukSurat(callback);
          }

          const stWarga = data.status_warga || 'Aktif';
          const statusWarningHtml = stWarga !== 'Aktif'
            ? `<div class="mb-2.5 px-3 py-2 rounded-xl border ${stWarga === 'Meninggal Dunia' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-900'} text-[11px] font-bold text-left">
                 <i class="fas fa-exclamation-triangle mr-1"></i>Status Kependudukan: ${escapeHtmlSafe(stWarga).toUpperCase()}
               </div>`
            : '';

          const activeFotoKtp = sessionStorage.getItem('active_processing_request_foto_ktp') || '';
          const activeFotoWajah = sessionStorage.getItem('active_processing_request_foto_wajah') || '';
          const toDirectImgUrl = function (u) {
            if (!u) return '';
            const m = u.match(/[-\w]{25,}/);
            return m ? `https://lh3.googleusercontent.com/d/${m[0]}=s1600` : u;
          };
          let berkasStripHtml = '';
          if (activeFotoKtp || activeFotoWajah) {
            const isPdfKtp = activeFotoKtp && (activeFotoKtp.toLowerCase().includes('.pdf') || activeFotoKtp.includes('application/pdf'));
            const ktpBtn = activeFotoKtp
              ? (isPdfKtp
                  ? `<a href="${escapeHtmlSafe(activeFotoKtp)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[10.5px] font-bold inline-flex items-center gap-1 no-underline"><i class="fas fa-file-pdf"></i> Lihat PDF KTP</a>`
                  : `<a href="${escapeHtmlSafe(toDirectImgUrl(activeFotoKtp))}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-[10.5px] font-bold inline-flex items-center gap-1 no-underline"><i class="fas fa-id-card"></i> Buka Foto KTP</a>`)
              : '';
            const wajahBtn = activeFotoWajah
              ? `<a href="${escapeHtmlSafe(toDirectImgUrl(activeFotoWajah))}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold inline-flex items-center gap-1 no-underline"><i class="fas fa-user-check"></i> Buka Swafoto</a>`
              : '';
            berkasStripHtml = `
              <div class="mt-2.5 pt-2.5 border-t border-slate-200/80 flex items-center justify-between gap-2 flex-wrap">
                <span class="text-[10.5px] font-bold text-slate-500">Lampiran Pengajuan Warga:</span>
                <div class="flex items-center gap-1.5 flex-wrap">${ktpBtn}${wajahBtn}</div>
              </div>
            `;
          }

          Swal.fire({
            icon: 'question',
            title: '<span class="text-base font-extrabold text-slate-900">Apakah Data Penduduk Sudah Benar?</span>',
            html: `
              <div class="text-left text-xs text-slate-700 space-y-2 pt-1">
                ${statusWarningHtml}
                <p class="text-[11.5px] text-slate-500 m-0 text-center">
                  Periksa kembali data kependudukan berikut sebelum melanjutkan pembuatan surat:
                </p>
                <div class="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-1.5">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[11.5px]">
                    <div><span class="text-slate-400 block text-[10px] uppercase font-bold">NIK</span><strong class="font-mono text-slate-900">${escapeHtmlSafe(data.nik || '-')}</strong></div>
                    <div><span class="text-slate-400 block text-[10px] uppercase font-bold">No. KK</span><strong class="font-mono text-slate-900">${escapeHtmlSafe(data.no_kk || '-')}</strong></div>
                    <div><span class="text-slate-400 block text-[10px] uppercase font-bold">Nama Lengkap</span><strong class="text-slate-900">${escapeHtmlSafe(data.nama || '-')}</strong></div>
                    <div><span class="text-slate-400 block text-[10px] uppercase font-bold">Tempat, Tgl Lahir</span><strong class="text-slate-900">${escapeHtmlSafe(data.tempat_lahir || '-')}, ${escapeHtmlSafe(data.tanggal_lahir || '-')}</strong></div>
                    <div><span class="text-slate-400 block text-[10px] uppercase font-bold">JK / Agama / Status</span><strong class="text-slate-900">${escapeHtmlSafe(data.jk || '-')} / ${escapeHtmlSafe(data.agama || '-')} / ${escapeHtmlSafe(data.status || '-')}</strong></div>
                    <div><span class="text-slate-400 block text-[10px] uppercase font-bold">Pekerjaan / Pendidikan</span><strong class="text-slate-900">${escapeHtmlSafe(data.pekerjaan || '-')} (${escapeHtmlSafe(data.pendidikan || '-')})</strong></div>
                    <div class="sm:col-span-2"><span class="text-slate-400 block text-[10px] uppercase font-bold">Alamat Domisili</span><strong class="text-slate-900">${escapeHtmlSafe(data.alamat || '-')} (RT ${escapeHtmlSafe(data.rt || '-')} / RW ${escapeHtmlSafe(data.rw || '-')})</strong></div>
                  </div>
                  ${berkasStripHtml}
                </div>
              </div>
            `,
            width: 'min(95vw, 560px)',
            showConfirmButton: true,
            showDenyButton: true,
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-check-circle mr-1"></i> Ya, Sudah Benar',
            denyButtonText: '<i class="fas fa-user-edit mr-1"></i> Edit Data Penduduk',
            cancelButtonText: 'Batal',
            confirmButtonColor: '#10b981',
            denyButtonColor: '#f59e0b',
            cancelButtonColor: '#64748b',
            allowOutsideClick: false,
            allowEscapeKey: true,
            didOpen: function (popup) {
              pastikanTombolSwalAktif(popup);
            }
          }).then(function (result) {
            if (result.isConfirmed) {
              // YA -> Lanjutkan tampilkan kartu identitas, aktifkan PDF, dan jalankan callback prefill
              _origCariPendudukSurat(function () {
                sisipkanTombolEditDiKartuIdentitas(data.nik);
                if (typeof callback === 'function') {
                  callback();
                } else {
                  const kodeEl = document.getElementById('jenisSurat');
                  if (kodeEl && kodeEl.value) {
                    cekDanKonfirmasiDuplikat7Hari(data.nik, kodeEl.value, null);
                  }
                }
              });
            } else if (result.isDenied) {
              // EDIT DATA PENDUDUK -> Buka modal Edit Penduduk lalu otomatis kembali & refresh di Buat Surat
              infoContainer.innerHTML = `
                <div class="bg-amber-50 border border-amber-200 rounded-xl p-4 mt-4 text-xs text-amber-900 flex items-center gap-2">
                  <i class="fas fa-user-edit text-amber-600"></i>
                  <span>Sedang memperbarui data penduduk <strong>${escapeHtmlSafe(data.nama)}</strong> (${escapeHtmlSafe(data.nik)})... Setelah disimpan, formulir surat akan otomatis diperbarui.</span>
                </div>
              `;
              bukaEditPendudukDariSurat(data.nik, callback);
            } else {
              // BATAL -> Kosongkan pilihan pemohon dan fokuskan kembali input NIK
              if (typeof currentCitizenData !== 'undefined') {
                currentCitizenData = null;
              }
              infoContainer.innerHTML = `
                <div class="bg-slate-50 border border-slate-200 rounded-xl p-4 mt-4 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2">
                    <i class="fas fa-times-circle text-slate-400"></i>
                    <span>Verifikasi data penduduk dibatalkan. Silakan periksa kembali NIK atau cari ulang.</span>
                  </div>
                  <button type="button" onclick="cariPendudukSurat()" class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] border-0 cursor-pointer">
                    <i class="fas fa-search mr-1"></i>Cari Ulang
                  </button>
                </div>
              `;
              if (typeof disableButtonBuatPdf === 'function') disableButtonBuatPdf(true);
              if (typeof updateLivePreview === 'function') updateLivePreview();
              if (inputNikEl) {
                inputNikEl.focus();
                inputNikEl.select();
              }
            }
          });
        })
        .catch(function (err) {
          const container = document.getElementById('hasilCariPenduduk');
          if (container) container.innerHTML = `<div class="alert alert-danger mt-4 text-xs">${escapeHtmlSafe(err.message)}</div>`;
        });
    };
  }

  // Override prosesUpdatePenduduk agar jika dipicu dari halaman Buat Surat,
  // tidak keluar ke halaman Data Penduduk melainkan langsung me-refresh data surat!
  if (typeof _origProsesUpdatePenduduk === 'function') {
    window.prosesUpdatePenduduk = function () {
      if (!pendingEditFromSurat) {
        return _origProsesUpdatePenduduk();
      }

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

      let masihSimpanPenduduk = true;
      Swal.fire({
        title: 'Memperbarui Data Penduduk...',
        text: 'Menyimpan perubahan ke Google Sheets & menyegarkan draf surat',
        allowOutsideClick: false,
        didOpen: () => { if (masihSimpanPenduduk) Swal.showLoading(); }
      });

      amankanPanggilanGAS('updatePenduduk', data)
        .then(function () {
          masihSimpanPenduduk = false;
          Swal.close();
          editWasSavedFromSurat = true;
          if (typeof dataPendudukGlobal !== 'undefined') dataPendudukGlobal = [];
          if (typeof API_CACHE !== 'undefined' && typeof API_CACHE.invalidate === 'function') {
            API_CACHE.invalidate('updatePenduduk');
          }

          const savedCtx = pendingEditFromSurat;
          pendingEditFromSurat = null;

          if (typeof $ !== 'undefined') {
            $('#modalEdit').modal('hide');
          }

          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: 'Data penduduk diperbarui & dimuat ke surat!',
            timer: 2000,
            showConfirmButton: false
          });

          // Pastikan input NIK tetap terisi lalu muat ulang data terbaru tanpa keluar dari Buat Surat
          const inputNikEl = document.getElementById('cariNikSurat');
          if (inputNikEl && savedCtx && savedCtx.nik) {
            inputNikEl.value = savedCtx.nik;
          }
          window.cariPendudukSurat(savedCtx ? savedCtx.callback : null, { skipConfirm: true });
        })
        .catch(function (err) {
          Swal.fire({ icon: 'error', title: 'Gagal', text: err.message });
        });
    };
  }
})();
