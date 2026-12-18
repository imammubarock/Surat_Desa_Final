// js/api.js

const API_CACHE = {
  data: {}, // format: { cacheKey: { data, timestamp } }
  staleTime: 5 * 60 * 1000, // 5 menit dalam milidetik

  // Daftar query yang boleh di-cache (Read operations)
  queries: [
    'getPenduduk',
    'getPendudukCount',
    'getPendudukByNik',
    'getSuratSelesai',
    'getSuratSelesaiCount',
    'getPermintaanSurat',
    'getPermintaanSuratCount',
    'getTemplateSurat',

    'getFieldsSurat',
    'getNomorSurat',
    'getPejabat',
    'getFonnteToken',
    'getBypassOtpStatus',
    'getFonnteStatus',
    'getLogHistory',
    'getDashboardStats',
    'getPermintaanSuratByNik',
    'getUsulanPenduduk',
    'getUsulanPendudukByNik'
  ],

  // Pemetaan mutasi (Write operations) ke query yang harus di-invalidate
  invalidations: {
    'simpanPenduduk': ['getPenduduk', 'getPendudukCount', 'getPendudukByNik', 'getDashboardStats'],
    'updatePenduduk': ['getPenduduk', 'getPendudukCount', 'getPendudukByNik', 'getDashboardStats'],
    'updateStatusWarga': ['getPenduduk', 'getPendudukCount', 'getPendudukByNik', 'getDashboardStats'],
    'hapusPenduduk': ['getPenduduk', 'getPendudukCount', 'getPendudukByNik', 'getDashboardStats'],
    'kirimUsulanPendudukWarga': ['getUsulanPenduduk', 'getUsulanPendudukByNik'],
    'setujuiUsulanPenduduk': ['getUsulanPenduduk', 'getUsulanPendudukByNik', 'getPenduduk', 'getPendudukCount', 'getPendudukByNik', 'getDashboardStats'],
    'tolakUsulanPenduduk': ['getUsulanPenduduk', 'getUsulanPendudukByNik'],
    
    'kirimPermintaanSuratWarga': ['getPermintaanSurat', 'getPermintaanSuratCount', 'getDashboardStats', 'getPermintaanSuratByNik'],
    'prosesPermintaanSurat': ['getPermintaanSurat', 'getPermintaanSuratCount', 'getDashboardStats', 'getPermintaanSuratByNik'],
    'buatSuratPDF': [
      'getPermintaanSurat', 'getPermintaanSuratCount',
      'getSuratSelesai', 'getSuratSelesaiCount',
      'getNomorSurat', 'getDashboardStats', 'getPermintaanSuratByNik'
    ],

    
    'updateFileSuratSelesai': ['getSuratSelesai', 'getSuratSelesaiCount', 'getPermintaanSurat', 'getDashboardStats', 'getPermintaanSuratByNik'],
    'setTteApproved': ['getSuratSelesai', 'getSuratSelesaiCount', 'getPermintaanSurat', 'getDashboardStats', 'getPermintaanSuratByNik'],
    
    'simpanTemplateSurat': ['getTemplateSurat', 'getFieldsSurat'],
    'updateTemplateSurat': ['getTemplateSurat', 'getFieldsSurat'],
    'hapusTemplateSurat': ['getTemplateSurat', 'getFieldsSurat'],

    
    'simpanNomorSurat': ['getNomorSurat'],
    'updateNomorSurat': ['getNomorSurat'],
    'hapusNomorSurat': ['getNomorSurat'],
    
    'simpanPejabat': ['getPejabat'],
    'updatePejabat': ['getPejabat'],
    'hapusPejabat': ['getPejabat'],
    
    'simpanFonnteToken': ['getFonnteToken', 'getFonnteStatus'],
    'hapusFonnteToken': ['getFonnteToken', 'getFonnteStatus'],
    'disconnectFonnteDevice': ['getFonnteStatus'],
    'setBypassOtpStatus': ['getBypassOtpStatus'],
    'resetUserTotp': ['getUsers'],
    'simpanUser': ['getUsers'],
    'updateUser': ['getUsers'],
    'hapusUser': ['getUsers'],
    'hapusSuratSelesai': [
      'getPermintaanSurat', 'getPermintaanSuratCount',
      'getSuratSelesai', 'getSuratSelesaiCount',
      'getDashboardStats', 'getPermintaanSuratByNik'
    ]
  },

  getCacheKey: function(fungsiName, args) {
    return `${fungsiName}_${JSON.stringify(args)}`;
  },

  get: function(fungsiName, args) {
    if (!this.queries.includes(fungsiName)) return null;
    const key = this.getCacheKey(fungsiName, args);
    const entry = this.data[key];
    if (entry) {
      const now = Date.now();
      if (now - entry.timestamp < this.staleTime) {
        console.log(`[API CACHE] HIT: Menggunakan cache untuk ${key}`);
        return entry.data;
      }
      console.log(`[API CACHE] EXPIRED: Cache kadaluwarsa untuk ${key}`);
      delete this.data[key];
    }
    return null;
  },

  set: function(fungsiName, args, data) {
    if (!this.queries.includes(fungsiName)) return;
    const key = this.getCacheKey(fungsiName, args);
    this.data[key] = {
      data: data,
      timestamp: Date.now()
    };
    console.log(`[API CACHE] SET: Menyimpan cache baru untuk ${key}`);
  },

  invalidate: function(fungsiName) {
    const queriesToInvalidate = this.invalidations[fungsiName];
    if (queriesToInvalidate) {
      queriesToInvalidate.forEach(qName => {
        Object.keys(this.data).forEach(key => {
          if (key.startsWith(qName + '_') || key === qName) {
            delete this.data[key];
            console.log(`[API CACHE] INVALIDATE: Cache dihapus untuk ${key}`);
          }
        });
      });
    }
  },

  invalidateQuery: function(qName) {
    Object.keys(this.data).forEach(key => {
      if (key.startsWith(qName + '_') || key === qName) {
        delete this.data[key];
        console.log(`[API CACHE] INVALIDATE QUERY: Cache query manual dihapus untuk ${key}`);
      }
    });
  }
};

function getClientDeviceMetadata() {
  try {
    const ua = navigator.userAgent || '';
    const isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
    const isTabletUA = /iPad|Tablet/i.test(ua);

    let deviceType = 'PC / Laptop';
    if (isStandalone && isMobileUA) {
      deviceType = 'HP (Aplikasi APK/PWA)';
    } else if (isTabletUA) {
      deviceType = 'Tablet';
    } else if (isMobileUA) {
      deviceType = 'Smartphone (HP)';
    }

    let osName = 'OS Lainnya';
    if (/Android/i.test(ua)) osName = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) osName = 'iOS (iPhone/iPad)';
    else if (/Windows/i.test(ua)) osName = 'Windows PC';
    else if (/Mac OS X|Macintosh/i.test(ua)) osName = 'macOS';
    else if (/Linux/i.test(ua)) osName = 'Linux';

    let browserName = 'Browser';
    if (isStandalone) browserName = 'Aplikasi Admin';
    else if (/Edg\//i.test(ua)) browserName = 'Microsoft Edge';
    else if (/OPR\/|Opera/i.test(ua)) browserName = 'Opera';
    else if (/Chrome\//i.test(ua)) browserName = 'Google Chrome';
    else if (/Firefox\//i.test(ua)) browserName = 'Mozilla Firefox';
    else if (/Safari\//i.test(ua)) browserName = 'Safari';

    return {
      device_type: deviceType,
      is_mobile: isMobileUA || isTabletUA,
      os_name: osName,
      browser_name: browserName,
      device_label: `${deviceType} • ${osName} (${browserName})`
    };
  } catch (e) {
    return {
      device_type: 'PC / Laptop',
      is_mobile: false,
      os_name: 'Windows',
      browser_name: 'Browser',
      device_label: 'PC / Laptop • Browser'
    };
  }
}
window.getClientDeviceMetadata = getClientDeviceMetadata;

function amankanPanggilanGAS(fungsiName, ...args) {
  // 1. Cek apakah query ada di cache
  const cachedData = API_CACHE.get(fungsiName, args);
  if (cachedData !== null) {
    return Promise.resolve(cachedData);
  }

  // 2. Jika tidak ada di cache, lakukan pemanggilan server/mock
  let fetchPromise;
  if (CONFIG.USE_MOCK_BACKEND) {
    // Jalankan dengan mock backend (localStorage)
    fetchPromise = new Promise((resolve, reject) => {
      if (typeof google !== 'undefined' && google.script && google.script.run) {
        google.script.run
          .withSuccessHandler(resolve)
          .withFailureHandler(reject)[fungsiName](...args);
      } else {
        reject(new Error("Google script run tidak terdefinisi dan mock backend gagal dimuat."));
      }
    });
  } else {
    // Jalankan dengan fetch REST API ke GAS Web App
    fetchPromise = new Promise((resolve, reject) => {
      const token = localStorage.getItem('auth_token') || '';
      
      fetch(`${CONFIG.API_BASE_URL}?action=${fungsiName}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify({
          token: token,
          device_info: getClientDeviceMetadata(),
          args: args
        })
      })
      .then(response => {
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
      })
      .then(res => {
        if (res.status === 'ok') {
          resolve(res.data);
        } else {
          const errMsg = res.message || 'Terjadi kesalahan pada server';
          if (errMsg.indexOf('SESSION_KICKED|') === 0 && typeof window.handleForceKickSession === 'function') {
            window.handleForceKickSession(errMsg.split('|')[1]);
          }
          reject(new Error(errMsg));
        }
      })
      .catch(err => {
        console.error(`API Error calling ${fungsiName}:`, err);
        reject(new Error(`Koneksi ke server gagal: ${err.message}`));
      });
    });
  }

  // 3. Setelah promise selesai, simpan ke cache atau invalidate jika mutasi
  return fetchPromise.then(data => {
    // Simpan ke cache jika ini query read
    API_CACHE.set(fungsiName, args, data);
    
    // Invalidate cache jika ini mutasi write
    API_CACHE.invalidate(fungsiName);
    
    return data;
  });
}

