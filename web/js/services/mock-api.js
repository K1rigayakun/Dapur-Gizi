/**
 * DapurGizi — Demo Mode Mock API Layer (js/services/mock-api.js)
 *
 * Provides realistic Indonesian SPPG (Satuan Pelayanan Pemenuhan Gizi) sample data,
 * full CRUD persistence in localStorage (strictly labeled as DEMO), dynamic KPI calculations,
 * budget/incentive modeling, distribution tracking, hygiene checklists, and report generation.
 *
 * SECURITY NOTE:
 * Never stores real passwords, JWT secrets, or Supabase keys in localStorage.
 */

import { canPerformAction, ROLES } from '../utils/permissions.js';

const DEMO_DB_KEY = 'dapurgizi_demo_db_v1';
const DEMO_SESSION_KEY = 'dapurgizi_demo_session_v1';

function createInitialDemoDataset() {
  return {
    meta: {
      isDemoData: true,
      sppgUnitName: 'SPPG Kota Medan Baru — Unit 04',
      sppgCode: 'SPPG-SUMUT-MDN-004',
      province: 'Sumatera Utara',
      city: 'Kota Medan',
      address: 'Jl. Iskandar Muda No. 118, Kec. Medan Baru, Kota Medan',
      effectiveDate: '2026-11-12'
    },
    users: [
      {
        id: 'USR-001',
        name: 'Dr. Hendra Wijaya, M.Gz',
        email: 'kepala@dapurgizi.id',
        role: 'Kepala SPPG',
        status: 'Aktif',
        phone: '0812-6501-4410',
        unit: 'SPPG Kota Medan Baru — Unit 04',
        lastLogin: '2026-11-12T05:05:00+07:00'
      },
      {
        id: 'USR-002',
        name: 'Siti Rahmawati, S.Gz, RD',
        email: 'gizi@dapurgizi.id',
        role: 'Pengawas Gizi',
        status: 'Aktif',
        phone: '0813-7720-1988',
        unit: 'SPPG Kota Medan Baru — Unit 04',
        lastLogin: '2026-11-12T04:50:00+07:00'
      },
      {
        id: 'USR-003',
        name: 'Budi Santoso, S.E., Ak.',
        email: 'keuangan@dapurgizi.id',
        role: 'Pengawas Keuangan',
        status: 'Aktif',
        phone: '0811-6091-3321',
        unit: 'SPPG Kota Medan Baru — Unit 04',
        lastLogin: '2026-11-11T17:15:00+07:00'
      },
      {
        id: 'USR-004',
        name: 'Rina Kartika, S.KM',
        email: 'sanitasi@dapurgizi.id',
        role: 'Pengawas Sanitasi',
        status: 'Aktif',
        phone: '0852-9604-8812',
        unit: 'SPPG Kota Medan Baru — Unit 04',
        lastLogin: '2026-11-12T04:30:00+07:00'
      },
      {
        id: 'USR-005',
        name: 'Ahmad Fauzi, S.Tr.Gz',
        email: 'ahmad.fauzi@dapurgizi.id',
        role: 'Pengawas Gizi',
        status: 'Nonaktif',
        phone: '0821-6400-5199',
        unit: 'SPPG Kota Medan Baru — Unit 04',
        lastLogin: '2026-10-28T09:12:00+07:00'
      }
    ],
    beneficiaries: [
      {
        id: 'BNF-1001',
        nik: '1271042105160001',
        name: 'Aditya Pratama Putra',
        category: 'Siswa SD',
        institution: 'SDN 060812 Medan Baru',
        gradeOrGroup: 'Kelas 4A',
        status: 'Aktif',
        notes: 'Tidak ada alergi',
        registeredAt: '2026-09-01'
      },
      {
        id: 'BNF-1002',
        nik: '1271045508170002',
        name: 'Nabila Azzahra Lubis',
        category: 'Siswa SD',
        institution: 'SDN 060812 Medan Baru',
        gradeOrGroup: 'Kelas 3B',
        status: 'Aktif',
        notes: 'Alergi udang / seafood bercangkang',
        registeredAt: '2026-09-01'
      },
      {
        id: 'BNF-1003',
        nik: '1271041203120003',
        name: 'Rizky Ramadhan Siregar',
        category: 'Siswa SMP',
        institution: 'SMP Negeri 1 Medan',
        gradeOrGroup: 'Kelas 8C',
        status: 'Aktif',
        notes: 'Tidak ada alergi',
        registeredAt: '2026-09-03'
      },
      {
        id: 'BNF-1004',
        nik: '1271046211110004',
        name: 'Putri Maharani Nasution',
        category: 'Siswa SMP',
        institution: 'SMP Negeri 1 Medan',
        gradeOrGroup: 'Kelas 9A',
        status: 'Aktif',
        notes: 'Intoleransi laktosa ringan',
        registeredAt: '2026-09-03'
      },
      {
        id: 'BNF-1005',
        nik: '1271040907090005',
        name: 'Fajar Siddiq Harahap',
        category: 'Siswa SMA',
        institution: 'SMA Negeri 1 Medan',
        gradeOrGroup: 'Kelas 11 IPA 2',
        status: 'Aktif',
        notes: 'Tidak ada alergi',
        registeredAt: '2026-09-05'
      },
      {
        id: 'BNF-1006',
        nik: '1271044402960006',
        name: 'Ny. Dewi Sartika Sembiring',
        category: 'Ibu Hamil',
        institution: 'Posyandu Melati Putih IV',
        gradeOrGroup: 'Trimester 2 (24 Minggu)',
        status: 'Aktif',
        notes: 'Butuh tambahan zat besi & protein tinggi',
        registeredAt: '2026-09-10'
      },
      {
        id: 'BNF-1007',
        nik: '1271045109980007',
        name: 'Ny. Lestari Handayani Ginting',
        category: 'Ibu Menyusui',
        institution: 'Posyandu Melati Putih IV',
        gradeOrGroup: 'ASI Eksklusif (Bayi 4 bln)',
        status: 'Aktif',
        notes: 'Tidak ada alergi',
        registeredAt: '2026-09-12'
      },
      {
        id: 'BNF-1008',
        nik: '1271041901230008',
        name: 'Arkaiyan Alvaro Tarigan',
        category: 'Balita',
        institution: 'Posyandu Anggrek Bulan II',
        gradeOrGroup: 'Usia 38 Bulan',
        status: 'Aktif',
        notes: 'Tekstur makanan lunak / cincang halus',
        registeredAt: '2026-09-14'
      },
      {
        id: 'BNF-1009',
        nik: '1271042904150009',
        name: 'Kevin Immanuel Sinaga',
        category: 'Siswa SD',
        institution: 'SDN 060815 Padang Bulan',
        gradeOrGroup: 'Kelas 5A',
        status: 'Aktif',
        notes: 'Tidak ada alergi',
        registeredAt: '2026-09-15'
      },
      {
        id: 'BNF-1010',
        nik: '1271046712080010',
        name: 'Alya Zahra Hasibuan',
        category: 'Siswa SMA',
        institution: 'SMA Negeri 1 Medan',
        gradeOrGroup: 'Kelas 12 IPS 1',
        status: 'Nonaktif',
        notes: 'Pindah domisili sekolah',
        registeredAt: '2026-09-05'
      }
    ],
    menus: [
      {
        id: 'MNU-W46-01',
        weekLabel: 'Minggu 46 (09–13 Nov 2026)',
        dayName: 'Senin',
        date: '2026-11-09',
        orderIndex: 1,
        name: 'Nasi Putih, Ayam Bumbu Kuning Lengkuas, Sayur Bening Bayam Jagung & Pisang Barangan',
        targetCategory: 'Semua Kategori (Disesuaikan Gramasi)',
        plannedPortions: 2850,
        caloriesKcal: 645,
        proteinGram: 28.4,
        carbsGram: 84.0,
        fatGram: 19.2,
        costEstimatePerPortion: 11800,
        status: 'Disetujui',
        reviewedBy: 'Dr. Hendra Wijaya, M.Gz',
        reviewNotes: 'Komposisi protein hewani dan mikronutrien seimbang.',
        ingredients: [
          { name: 'Beras Medium Segar', amountGr: 150, role: 'Karbohidrat Utama' },
          { name: 'Dada & Paha Ayam Tanpa Tulang', amountGr: 85, role: 'Protein Hewani' },
          { name: 'Tahu Putih Kukus', amountGr: 40, role: 'Protein Nabati' },
          { name: 'Bayam Hijau & Jagung Manis', amountGr: 85, role: 'Sayuran & Serat' },
          { name: 'Pisang Barangan Medan', amountGr: 100, role: 'Buah Segar' }
        ]
      },
      {
        id: 'MNU-W46-02',
        weekLabel: 'Minggu 46 (09–13 Nov 2026)',
        dayName: 'Selasa',
        date: '2026-11-10',
        orderIndex: 2,
        name: 'Nasi Putih, Ikan Dori Fillet Asam Manis, Tempe Bacem, Capcay Sayur Segar & Jeruk Berastagi',
        targetCategory: 'Semua Kategori (Disesuaikan Gramasi)',
        plannedPortions: 2900,
        caloriesKcal: 630,
        proteinGram: 27.6,
        carbsGram: 82.5,
        fatGram: 18.0,
        costEstimatePerPortion: 12100,
        status: 'Disetujui',
        reviewedBy: 'Dr. Hendra Wijaya, M.Gz',
        reviewNotes: 'Pastikan fillet ikan bebas duri untuk Siswa SD dan Balita.',
        ingredients: [
          { name: 'Beras Medium Segar', amountGr: 150, role: 'Karbohidrat Utama' },
          { name: 'Fillet Ikan Dori Tanpa Duri', amountGr: 80, role: 'Protein Hewani' },
          { name: 'Tempe Kedelai Lokal', amountGr: 45, role: 'Protein Nabati' },
          { name: 'Wortel, Brokoli & Sawi Putih', amountGr: 90, role: 'Sayuran & Serat' },
          { name: 'Jeruk Manis Berastagi', amountGr: 110, role: 'Buah Segar' }
        ]
      },
      {
        id: 'MNU-W46-03',
        weekLabel: 'Minggu 46 (09–13 Nov 2026)',
        dayName: 'Rabu',
        date: '2026-11-11',
        orderIndex: 3,
        name: 'Nasi Putih, Daging Sapi Semur Nusantara, Perkedel Tahu, Tumis Buncis Wortel & Pepaya Kalifornia',
        targetCategory: 'Semua Kategori (Disesuaikan Gramasi)',
        plannedPortions: 2920,
        caloriesKcal: 670,
        proteinGram: 30.2,
        carbsGram: 85.0,
        fatGram: 21.4,
        costEstimatePerPortion: 12650,
        status: 'Disetujui',
        reviewedBy: 'Dr. Hendra Wijaya, M.Gz',
        reviewNotes: 'Tinggi zat besi untuk Ibu Hamil & Remaja Putri.',
        ingredients: [
          { name: 'Beras Medium Segar', amountGr: 150, role: 'Karbohidrat Utama' },
          { name: 'Daging Sapi Has Dalam', amountGr: 75, role: 'Protein Hewani' },
          { name: 'Tahu & Telur Ayam', amountGr: 50, role: 'Protein Campuran' },
          { name: 'Buncis Muda & Wortel', amountGr: 85, role: 'Sayuran & Serat' },
          { name: 'Pepaya Kalifornia Potong', amountGr: 110, role: 'Buah Segar' }
        ]
      },
      {
        id: 'MNU-W46-04',
        weekLabel: 'Minggu 46 (09–13 Nov 2026)',
        dayName: 'Kamis',
        date: '2026-11-12',
        orderIndex: 4,
        name: 'Nasi Putih, Ayam Panggang Kecap Rempah, Telur Rebus Utuh, Sup Kimlo Sayur & Semangka Merah',
        targetCategory: 'Semua Kategori (Disesuaikan Gramasi)',
        plannedPortions: 2960,
        caloriesKcal: 655,
        proteinGram: 29.5,
        carbsGram: 83.0,
        fatGram: 19.8,
        costEstimatePerPortion: 11950,
        status: 'Disetujui',
        reviewedBy: 'Dr. Hendra Wijaya, M.Gz',
        reviewNotes: 'Menu aktif produksi hari ini (Kamis, 12 Nov 2026).',
        ingredients: [
          { name: 'Beras Medium Segar', amountGr: 150, role: 'Karbohidrat Utama' },
          { name: 'Ayam Potong Segar', amountGr: 80, role: 'Protein Hewani' },
          { name: 'Telur Ayam Negeri', amountGr: 55, role: 'Protein Hewani Tambahan' },
          { name: 'Wortel, Jamur Kuping & Kembang Kol', amountGr: 90, role: 'Sayuran & Serat' },
          { name: 'Semangka Merah Tanpa Biji', amountGr: 120, role: 'Buah Segar' }
        ]
      },
      {
        id: 'MNU-W46-05',
        weekLabel: 'Minggu 46 (09–13 Nov 2026)',
        dayName: 'Jumat',
        date: '2026-11-13',
        orderIndex: 5,
        name: 'Nasi Putih, Ikan Kembung Pesmol Kuning, Tempe Orek Manis, Sayur Lodeh Labu Siam & Melon Hijau',
        targetCategory: 'Semua Kategori (Disesuaikan Gramasi)',
        plannedPortions: 2960,
        caloriesKcal: 640,
        proteinGram: 28.8,
        carbsGram: 81.5,
        fatGram: 19.0,
        costEstimatePerPortion: 11750,
        status: 'Menunggu Persetujuan',
        reviewedBy: '-',
        reviewNotes: 'Diajukan oleh Pengawas Gizi untuk verifikasi Kepala SPPG.',
        ingredients: [
          { name: 'Beras Medium Segar', amountGr: 150, role: 'Karbohidrat Utama' },
          { name: 'Ikan Kembung Segar Fillet', amountGr: 85, role: 'Protein Hewani Omega-3' },
          { name: 'Tempe Kedelai', amountGr: 45, role: 'Protein Nabati' },
          { name: 'Labu Siam & Kacang Panjang', amountGr: 90, role: 'Sayuran & Serat' },
          { name: 'Melon Hijau Segar', amountGr: 110, role: 'Buah Segar' }
        ]
      }
    ],
    productions: [
      {
        id: 'PRD-20261106',
        date: '2026-11-06',
        dayLabel: 'Jumat',
        isEffectiveServiceDay: true,
        menuId: 'MNU-W45-05',
        menuName: 'Nasi Putih, Ayam Teriyaki, Tahu Kukus, Tumis Brokoli & Pisang',
        batchCode: 'BATCH-MDN04-1106',
        plannedPortions: 2800,
        actualPortions: 2800,
        qcPassedPortions: 2796,
        rejectedPortions: 4,
        foodCostTotal: 27160000,
        operationalCostTotal: 5880000,
        status: 'Selesai',
        leadChef: 'Chef Surya Darma',
        notes: '4 porsi dikarantina karena kemasan penyok saat penyegelan.',
        timeline: [
          { time: '03:00 WIB', stage: 'Penerimaan & QC Bahan Baku Segar', done: true },
          { time: '04:00 WIB', stage: 'Pengolahan & Pemasakan Utama', done: true },
          { time: '05:45 WIB', stage: 'Uji Organoleptik & Suhu Inti (>75°C)', done: true },
          { time: '06:30 WIB', stage: 'Pemorsian & Penyegelan Ompreng Stainless', done: true },
          { time: '07:15 WIB', stage: 'Serah Terima ke Armada Distribusi', done: true }
        ]
      },
      {
        id: 'PRD-20261109',
        date: '2026-11-09',
        dayLabel: 'Senin',
        isEffectiveServiceDay: true,
        menuId: 'MNU-W46-01',
        menuName: 'Nasi Putih, Ayam Bumbu Kuning Lengkuas, Sayur Bening Bayam Jagung & Pisang Barangan',
        batchCode: 'BATCH-MDN04-1109',
        plannedPortions: 2850,
        actualPortions: 2850,
        qcPassedPortions: 2850,
        rejectedPortions: 0,
        foodCostTotal: 27930000,
        operationalCostTotal: 5985000,
        status: 'Selesai',
        leadChef: 'Chef Surya Darma',
        notes: 'Seluruh batch memenuhi standar suhu dan gramasi.',
        timeline: [
          { time: '03:00 WIB', stage: 'Penerimaan & QC Bahan Baku Segar', done: true },
          { time: '04:00 WIB', stage: 'Pengolahan & Pemasakan Utama', done: true },
          { time: '05:45 WIB', stage: 'Uji Organoleptik & Suhu Inti (>75°C)', done: true },
          { time: '06:30 WIB', stage: 'Pemorsian & Penyegelan Ompreng Stainless', done: true },
          { time: '07:15 WIB', stage: 'Serah Terima ke Armada Distribusi', done: true }
        ]
      },
      {
        id: 'PRD-20261110',
        date: '2026-11-10',
        dayLabel: 'Selasa',
        isEffectiveServiceDay: true,
        menuId: 'MNU-W46-02',
        menuName: 'Nasi Putih, Ikan Dori Fillet Asam Manis, Tempe Bacem, Capcay Sayur Segar & Jeruk Berastagi',
        batchCode: 'BATCH-MDN04-1110',
        plannedPortions: 2900,
        actualPortions: 2890,
        qcPassedPortions: 2888,
        rejectedPortions: 2,
        foodCostTotal: 28900000,
        operationalCostTotal: 6069000,
        status: 'Selesai',
        leadChef: 'Chef Surya Darma',
        notes: 'Selisih 10 porsi dari rencana karena absensi siswa kelas 6 kegiatan luar sekolah.',
        timeline: [
          { time: '03:00 WIB', stage: 'Penerimaan & QC Bahan Baku Segar', done: true },
          { time: '04:00 WIB', stage: 'Pengolahan & Pemasakan Utama', done: true },
          { time: '05:45 WIB', stage: 'Uji Organoleptik & Suhu Inti (>75°C)', done: true },
          { time: '06:30 WIB', stage: 'Pemorsian & Penyegelan Ompreng Stainless', done: true },
          { time: '07:15 WIB', stage: 'Serah Terima ke Armada Distribusi', done: true }
        ]
      },
      {
        id: 'PRD-20261111',
        date: '2026-11-11',
        dayLabel: 'Rabu',
        isEffectiveServiceDay: true,
        menuId: 'MNU-W46-03',
        menuName: 'Nasi Putih, Daging Sapi Semur Nusantara, Perkedel Tahu, Tumis Buncis Wortel & Pepaya Kalifornia',
        batchCode: 'BATCH-MDN04-1111',
        plannedPortions: 2920,
        actualPortions: 2920,
        qcPassedPortions: 2918,
        rejectedPortions: 2,
        foodCostTotal: 30660000,
        operationalCostTotal: 6132000,
        status: 'Selesai',
        leadChef: 'Chef Surya Darma',
        notes: 'Produksi lancar 100% sesuai target rencana.',
        timeline: [
          { time: '03:00 WIB', stage: 'Penerimaan & QC Bahan Baku Segar', done: true },
          { time: '04:00 WIB', stage: 'Pengolahan & Pemasakan Utama', done: true },
          { time: '05:45 WIB', stage: 'Uji Organoleptik & Suhu Inti (>75°C)', done: true },
          { time: '06:30 WIB', stage: 'Pemorsian & Penyegelan Ompreng Stainless', done: true },
          { time: '07:15 WIB', stage: 'Serah Terima ke Armada Distribusi', done: true }
        ]
      },
      {
        id: 'PRD-20261112',
        date: '2026-11-12',
        dayLabel: 'Kamis',
        isEffectiveServiceDay: true,
        menuId: 'MNU-W46-04',
        menuName: 'Nasi Putih, Ayam Panggang Kecap Rempah, Telur Rebus Utuh, Sup Kimlo Sayur & Semangka Merah',
        batchCode: 'BATCH-MDN04-1112',
        plannedPortions: 2960,
        actualPortions: 2945,
        qcPassedPortions: 2945,
        rejectedPortions: 0,
        foodCostTotal: 29155500,
        operationalCostTotal: 6184500,
        status: 'Sedang Berjalan',
        leadChef: 'Chef Surya Darma',
        notes: 'Batch pagi telah selesai diporsikan (2.945 porsi). Selisih 15 porsi menunggu konfirmasi kloter Posyandu siang.',
        timeline: [
          { time: '03:00 WIB', stage: 'Penerimaan & QC Bahan Baku Segar', done: true },
          { time: '04:00 WIB', stage: 'Pengolahan & Pemasakan Utama', done: true },
          { time: '05:30 WIB', stage: 'Uji Organoleptik & Suhu Inti (>75°C)', done: true },
          { time: '06:15 WIB', stage: 'Pemorsian & Penyegelan Ompreng Stainless', done: true },
          { time: '07:00 WIB', stage: 'Serah Terima ke Armada Distribusi', done: false }
        ]
      }
    ],
    budgetParameters: {
      isDemoConfig: true,
      configLabel: 'DEMO — Parameter Simulasi Internal SPPG',
      referenceSource: 'Simulasi Konfigurasi Akademik DapurGizi (Dapat Disesuaikan Sesuai Juknis Resmi BGN)',
      effectiveDate: '2026-11-01',
      monthlyAllocationCeiling: 1150000000,
      standardFoodCostCeilingPerPortion: 10000,
      standardOperationalCostCeilingPerPortion: 2100,
      dailyFacilityIncentiveRate: 6000000,
      targetDailyPortionsBaseline: 3000,
      effectiveServiceDaysInMonth: 22,
      warningThresholdPercent: 92
    },
    distributions: [
      {
        id: 'DST-20261112-01',
        date: '2026-11-12',
        routeCode: 'RUTE-A1',
        destinationName: 'SDN 060812 Medan Baru',
        destinationType: 'Sekolah Dasar',
        address: 'Jl. Sei Babura No. 14, Medan Baru',
        driverName: 'Rahmat Hidayat (BK 8821 MN)',
        departureTime: '06:45 WIB',
        etaTime: '07:15 WIB',
        receivedTime: '07:12 WIB',
        dispatchedPortions: 820,
        receivedPortions: 820,
        status: 'Diterima',
        receiverName: 'Dra. Hj. Nurhayati (Kepala Sekolah)',
        notes: 'Seluruh ompreng diterima dalam keadaan tersegel hangat.'
      },
      {
        id: 'DST-20261112-02',
        date: '2026-11-12',
        routeCode: 'RUTE-A2',
        destinationName: 'SMP Negeri 1 Medan',
        destinationType: 'Sekolah Menengah Pertama',
        address: 'Jl. Bunga Asoka No. 6, Medan',
        driverName: 'Dedi Kurniawan (BK 8824 MN)',
        departureTime: '06:50 WIB',
        etaTime: '07:25 WIB',
        receivedTime: '07:22 WIB',
        dispatchedPortions: 940,
        receivedPortions: 938,
        status: 'Diterima',
        receiverName: 'Drs. Taufik Lubis, M.Pd (Wakasek Kesiswaan)',
        notes: 'Selisih 2 porsi karena tutup ompreng longgar saat bongkar muat (diganti cadangan).'
      },
      {
        id: 'DST-20261112-03',
        date: '2026-11-12',
        routeCode: 'RUTE-B1',
        destinationName: 'SMA Negeri 1 Medan',
        destinationType: 'Sekolah Menengah Atas',
        address: 'Jl. Teuku Cik Ditiro No. 1, Medan',
        driverName: 'Heri Syahputra (BK 8829 MN)',
        departureTime: '07:05 WIB',
        etaTime: '07:40 WIB',
        receivedTime: '-',
        dispatchedPortions: 760,
        receivedPortions: 0,
        status: 'Dalam Perjalanan',
        receiverName: '-',
        notes: 'Armada sedang menuju titik serah terima sekolah.'
      },
      {
        id: 'DST-20261112-04',
        date: '2026-11-12',
        routeCode: 'RUTE-C1',
        destinationName: 'Posyandu Melati Putih IV & Anggrek Bulan II',
        destinationType: 'Posyandu (Ibu Hamil, Menyusui & Balita)',
        address: 'Kelurahan Babura, Kec. Medan Baru',
        driverName: 'Rahmat Hidayat (BK 8821 MN)',
        departureTime: '08:00 WIB',
        etaTime: '08:30 WIB',
        receivedTime: '-',
        dispatchedPortions: 425,
        receivedPortions: 0,
        status: 'Siap Kirim',
        receiverName: '-',
        notes: 'Menunggu pemuatan kloter khusus porsi Ibu Hamil & Balita.'
      }
    ],
    hygieneChecklist: {
      date: '2026-11-12',
      inspectorName: 'Rina Kartika, S.KM',
      lastUpdated: '2026-11-12T05:00:00+07:00',
      items: [
        {
          id: 'HYG-01',
          area: 'Personel Penjamah Makanan',
          parameter: 'Penggunaan APD lengkap (celemek bersih, hairnet, masker, sarung tangan food-grade & sepatu anti-slip)',
          checked: true,
          notes: '18 juru masak & asisten telah diperiksa pukul 03:00 WIB.'
        },
        {
          id: 'HYG-02',
          area: 'Penerimaan Bahan Baku',
          parameter: 'Pemeriksaan suhu bahan pangan dingin (<5°C) dan kesegaran organoleptik daging/ikan/sayur',
          checked: true,
          notes: 'Ayam segar diterima pada suhu 3.4°C.'
        },
        {
          id: 'HYG-03',
          area: 'Pengolahan Termal',
          parameter: 'Verifikasi suhu inti pemasakan protein hewani mencapai minimal 75°C selama ≥2 menit',
          checked: true,
          notes: 'Suhu inti ayam panggang tercatat 81.2°C.'
        },
        {
          id: 'HYG-04',
          area: 'Penyimpanan Sampel Bank Makanan (Food Sample)',
          parameter: 'Pengambilan dan pelabelan sampel arsip setiap menu (2x24 jam pada chiller 0–4°C)',
          checked: true,
          notes: 'Sampel BATCH-MDN04-1112 tersimpan di rak Chiller B-02.'
        },
        {
          id: 'HYG-05',
          area: 'Sanitasi Ompreng & Peralatan Makan',
          parameter: 'Pencucian ompreng stainless steel dengan air panas (>80°C) dan pengeringan steril',
          checked: true,
          notes: 'Mesin dishwasher industri beroperasi normal.'
        },
        {
          id: 'HYG-06',
          area: 'Armada & Boks Distribusi',
          parameter: 'Desinfeksi kabin pengangkut makanan dan pengecekan segel termal sebelum keberangkatan',
          checked: false,
          notes: 'Menunggu verifikasi akhir untuk armada RUTE-C1 pukul 07:45 WIB.'
        }
      ],
      history: [
        { date: '2026-11-11', inspector: 'Rina Kartika, S.KM', scorePercent: 100, status: 'Memenuhi Syarat' },
        { date: '2026-11-10', inspector: 'Rina Kartika, S.KM', scorePercent: 100, status: 'Memenuhi Syarat' },
        { date: '2026-11-09', inspector: 'Rina Kartika, S.KM', scorePercent: 100, status: 'Memenuhi Syarat' }
      ]
    },
    slhsCertificates: [
      {
        id: 'SLHS-01',
        certificateNumber: 'SLHS/440.12/DINKES-MDN/II/2026',
        documentName: 'Sertifikat Laik Higiene Sanitasi (SLHS) Dapur Utama SPPG',
        issuedBy: 'Dinas Kesehatan Kota Medan',
        issueDate: '2026-02-15',
        expiryDate: '2027-02-15',
        status: 'Aktif'
      },
      {
        id: 'SLHS-02',
        certificateNumber: 'LAB-AIR/089/BTKLPP/X/2026',
        documentName: 'Sertifikat Uji Kualitas Air Bersih & Air Minum Produksi',
        issuedBy: 'Balai Lab Kesehatan Masyarakat Medan',
        issueDate: '2026-05-20',
        expiryDate: '2026-11-28',
        status: 'Segera Berakhir (16 Hari)'
      }
    ],
    incidents: [
      {
        id: 'INC-20261110-01',
        date: '2026-11-10',
        title: 'Segel Termal Boks Pengiriman Longgar pada 2 Ompreng',
        severity: 'Rendah',
        location: 'Titik Bongkar Muat SMP Negeri 1 Medan',
        reportedBy: 'Rina Kartika, S.KM',
        status: 'Terselesaikan',
        actionTaken: '2 ompreng langsung diganti dengan porsi cadangan bersegel penuh; pengunci boks diganti baru.'
      }
    ],
    foodWaste: [
      {
        id: 'WST-20261111',
        date: '2026-11-11',
        category: 'Sisa Konsumsi Sekolah (Plate Waste)',
        weightKg: 14.2,
        percentageOfBatch: 1.1,
        handlingMethod: 'Pengolahan Kompos Organik Mitra Bank Sampah Medan',
        notes: 'Mayoritas sisa berupa kulit buah pepaya dan sedikit sayur buncis.'
      },
      {
        id: 'WST-20261110',
        date: '2026-11-10',
        category: 'Sisa Konsumsi Sekolah (Plate Waste)',
        weightKg: 16.8,
        percentageOfBatch: 1.3,
        handlingMethod: 'Pengolahan Kompos Organik Mitra Bank Sampah Medan',
        notes: 'Sisa nasi dari siswa kelas 1 SD.'
      }
    ],
    notifications: [
      {
        id: 'NTF-001',
        title: 'Menu Jumat (13 Nov) Menunggu Persetujuan',
        message: 'Pengawas Gizi telah mengajukan siklus menu Jumat (Ikan Kembung Pesmol Kuning) untuk 2.960 porsi.',
        category: 'Menu & Gizi',
        relatedRoute: 'menus',
        timestamp: '2026-11-12T04:55:00+07:00',
        read: false
      },
      {
        id: 'NTF-002',
        title: 'Pengingat Masa Berlaku Uji Kualitas Air (SLHS)',
        message: 'Sertifikat Uji Kualitas Air Bersih (LAB-AIR/089) akan berakhir pada 28 Nov 2026 (16 hari lagi).',
        category: 'Keamanan Pangan',
        relatedRoute: 'food-safety',
        timestamp: '2026-11-12T04:30:00+07:00',
        read: false
      },
      {
        id: 'NTF-003',
        title: 'Armada RUTE-A1 & RUTE-A2 Tiba di Tujuan',
        message: 'Pengiriman 1.758 porsi ke SDN 060812 dan SMPN 1 Medan telah dikonfirmasi diterima tepat waktu.',
        category: 'Distribusi',
        relatedRoute: 'distribution',
        timestamp: '2026-11-12T07:24:00+07:00',
        read: false
      },
      {
        id: 'NTF-004',
        title: 'Daftar Periksa Sanitasi Kloter Posyandu Belum Lengkap',
        message: 'Item HYG-06 (Verifikasi akhir armada RUTE-C1) menunggu tanda tangan Pengawas Sanitasi.',
        category: 'Keamanan Pangan',
        relatedRoute: 'food-safety',
        timestamp: '2026-11-12T05:05:00+07:00',
        read: true
      }
    ],
    settings: {
      unitName: 'SPPG Kota Medan Baru — Unit 04',
      unitCode: 'SPPG-SUMUT-MDN-004',
      headName: 'Dr. Hendra Wijaya, M.Gz',
      city: 'Kota Medan, Sumatera Utara',
      enableSoundAlerts: true,
      enableDesktopToast: true,
      autoRefreshIntervalSec: 60,
      defaultShiftStart: '03:00 WIB'
    }
  };
}

let inMemoryDbCache = null;

export function getDemoDatabase() {
  try {
    const raw = localStorage.getItem(DEMO_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.meta && parsed.beneficiaries) {
        inMemoryDbCache = parsed;
        return parsed;
      }
    }
  } catch (_) {
    if (inMemoryDbCache) return inMemoryDbCache;
  }
  if (!inMemoryDbCache) {
    inMemoryDbCache = createInitialDemoDataset();
    saveDemoDatabase(inMemoryDbCache);
  }
  return inMemoryDbCache;
}

export function saveDemoDatabase(db) {
  inMemoryDbCache = db;
  try {
    localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
  } catch (_) {
    // In-memory cache already updated for sandboxed/about:blank environments
  }
}

export function resetDemoDatabase() {
  const fresh = createInitialDemoDataset();
  inMemoryDbCache = fresh;
  saveDemoDatabase(fresh);
  return fresh;
}

function ok(data) {
  return {
    success: true,
    data,
    error: null,
    meta: { source: 'DEMO_MODE', timestamp: new Date().toISOString() }
  };
}

function fail(errorMsg) {
  return {
    success: false,
    data: null,
    error: errorMsg,
    meta: { source: 'DEMO_MODE', timestamp: new Date().toISOString() }
  };
}

const STRICT_ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidIsoDate(value) {
  const s = String(value || '').trim();
  if (!STRICT_ISO_DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function getValidDemoSession() {
  try {
    const raw = localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.user) return null;
    if (parsed.expiresAt) {
      const exp = Date.parse(parsed.expiresAt);
      if (Number.isNaN(exp) || exp <= Date.now()) {
        localStorage.removeItem(DEMO_SESSION_KEY);
        return null;
      }
    }
    return parsed;
  } catch (_) {
    return null;
  }
}

function requireDemoSession() {
  const session = getValidDemoSession();
  if (!session) {
    return { error: fail('Sesi aktif tidak ditemukan atau telah berakhir. Silakan login kembali.') };
  }
  return { session };
}

function requireDemoAccess(actionKey) {
  const auth = requireDemoSession();
  if (auth.error) return auth;
  if (actionKey && !canPerformAction(auth.session.user.role, actionKey)) {
    return {
      error: fail(`Peran '${auth.session.user.role}' tidak memiliki izin untuk aksi ini (${actionKey}).`)
    };
  }
  return auth;
}

const UNIT_TO_GRAM_FACTORS = {
  g: 1.0,
  gr: 1.0,
  gram: 1.0,
  grams: 1.0,
  kg: 1000.0,
  kilogram: 1000.0,
  mg: 0.001,
  miligram: 0.001,
  ons: 100.0
};

const TKPI_STOPWORDS = new Set([
  'segar', 'tanpa', 'lokal', 'potong', 'murni', 'ras', 'varietas', 'giling',
  'medium', 'putih', 'merah', 'kuning', 'dan', 'dengan', 'di', 'ke', 'dari',
  'untuk', 'yg', 'yang', 'mentah', 'masak', 'rebus', 'goreng', 'asli'
]);

const TKPI_2019_ITEMS = [
  { code: 'TKPI-A001', name: 'Beras giling medium', aliases: ['beras medium', 'beras', 'nasi', 'nasi putih', 'beras medium segar'], energyKcal: 360.0, proteinG: 6.8, fatG: 0.7, carbsG: 78.9, bddPct: 100.0 },
  { code: 'TKPI-B001', name: 'Daging ayam ras fillet segar', aliases: ['daging ayam', 'ayam potong', 'ayam', 'ayam potong segar', 'dada ayam', 'fillet ayam'], energyKcal: 298.0, proteinG: 18.2, fatG: 25.0, carbsG: 0.0, bddPct: 100.0 },
  { code: 'TKPI-B002', name: 'Telur ayam ras segar', aliases: ['telur ayam', 'telur', 'telur rebus', 'telur ayam negeri', 'telur ceplok'], energyKcal: 154.0, proteinG: 12.4, fatG: 10.8, carbsG: 0.7, bddPct: 90.0 },
  { code: 'TKPI-B003', name: 'Daging sapi segar has dalam', aliases: ['daging sapi', 'daging sapi segar', 'daging sapi has dalam', 'semur sapi'], energyKcal: 201.0, proteinG: 18.8, fatG: 14.0, carbsG: 0.0, bddPct: 100.0 },
  { code: 'TKPI-C001', name: 'Ikan kembung segar', aliases: ['ikan kembung', 'ikan kembung segar fillet', 'pesmol kembung'], energyKcal: 112.0, proteinG: 21.4, fatG: 2.3, carbsG: 0.0, bddPct: 80.0 },
  { code: 'TKPI-C002', name: 'Ikan patin / dori fillet segar', aliases: ['ikan dori', 'fillet ikan dori tanpa duri', 'ikan patin', 'fillet dori'], energyKcal: 97.0, proteinG: 16.0, fatG: 3.0, carbsG: 0.0, bddPct: 100.0 },
  { code: 'TKPI-D001', name: 'Tahu kedelai segar', aliases: ['tahu', 'tahu putih', 'tahu kedelai', 'perkedel tahu'], energyKcal: 80.0, proteinG: 10.9, fatG: 4.7, carbsG: 0.8, bddPct: 100.0 },
  { code: 'TKPI-D002', name: 'Tempe kedelai murni', aliases: ['tempe', 'tempe kedelai', 'tempe kedelai lokal', 'tempe orek', 'orek tempe'], energyKcal: 201.0, proteinG: 20.8, fatG: 8.8, carbsG: 13.5, bddPct: 100.0 },
  { code: 'TKPI-E001', name: 'Wortel segar', aliases: ['wortel', 'wortel segar'], energyKcal: 36.0, proteinG: 1.0, fatG: 0.6, carbsG: 7.9, bddPct: 88.0 },
  { code: 'TKPI-E002', name: 'Brokoli segar', aliases: ['brokoli', 'brokoli segar'], energyKcal: 34.0, proteinG: 2.8, fatG: 0.4, carbsG: 6.6, bddPct: 75.0 },
  { code: 'TKPI-E003', name: 'Bayam segar', aliases: ['bayam', 'sayur bayam', 'sayur bening bayam jagung'], energyKcal: 16.0, proteinG: 0.9, fatG: 0.4, carbsG: 2.9, bddPct: 71.0 },
  { code: 'TKPI-E004', name: 'Labu siam segar', aliases: ['labu siam', 'labu siam & kacang panjang', 'sayur lodeh'], energyKcal: 26.0, proteinG: 0.6, fatG: 0.1, carbsG: 6.7, bddPct: 83.0 },
  { code: 'TKPI-F001', name: 'Pisang barangan segar', aliases: ['pisang barangan', 'pisang', 'pisang segar'], energyKcal: 128.0, proteinG: 1.2, fatG: 0.2, carbsG: 31.8, bddPct: 68.0 },
  { code: 'TKPI-F002', name: 'Pepaya kalifornia segar', aliases: ['pepaya', 'pepaya kalifornia', 'pepaya kalifornia potong'], energyKcal: 46.0, proteinG: 0.5, fatG: 0.1, carbsG: 12.2, bddPct: 75.0 },
  { code: 'TKPI-F003', name: 'Semangka merah segar', aliases: ['semangka', 'semangka merah', 'semangka merah tanpa biji'], energyKcal: 28.0, proteinG: 0.5, fatG: 0.2, carbsG: 6.9, bddPct: 46.0 },
  { code: 'TKPI-F004', name: 'Melon hijau segar', aliases: ['melon', 'melon hijau', 'melon hijau segar'], energyKcal: 37.0, proteinG: 0.6, fatG: 0.1, carbsG: 8.2, bddPct: 70.0 },
  { code: 'TKPI-F005', name: 'Jeruk manis berastagi segar', aliases: ['jeruk', 'jeruk manis', 'jeruk manis berastagi'], energyKcal: 45.0, proteinG: 0.9, fatG: 0.2, carbsG: 11.2, bddPct: 72.0 },
  { code: 'TKPI-G001', name: 'Minyak kelapa sawit', aliases: ['minyak goreng', 'minyak kelapa sawit', 'minyak sawit', 'minyak'], energyKcal: 884.0, proteinG: 0.0, fatG: 100.0, carbsG: 0.0, bddPct: 100.0 }
];

function findDemoTkpiItem(name, code) {
  if (code) {
    const cleanCode = String(code).trim().toUpperCase();
    const byCode = TKPI_2019_ITEMS.find((it) => it.code === cleanCode);
    if (byCode) return byCode;
  }
  const query = String(name || '').trim().toLowerCase();
  if (!query) return null;

  for (const item of TKPI_2019_ITEMS) {
    if (item.name.toLowerCase() === query || item.aliases.some((a) => a.toLowerCase() === query)) {
      return item;
    }
  }

  const tokens = new Set((query.match(/[a-z0-9]+/g) || []).filter((w) => !TKPI_STOPWORDS.has(w) && w.length > 2));
  if (!tokens.size) return null;

  let best = null;
  let maxOverlap = 0;
  for (const item of TKPI_2019_ITEMS) {
    const keys = [item.name.toLowerCase(), ...item.aliases.map((a) => a.toLowerCase())];
    for (const k of keys) {
      const kTokens = (k.match(/[a-z0-9]+/g) || []).filter((w) => !TKPI_STOPWORDS.has(w) && w.length > 2);
      const overlap = kTokens.filter((t) => tokens.has(t)).length;
      if (overlap > maxOverlap) {
        maxOverlap = overlap;
        best = item;
      }
    }
  }
  return maxOverlap >= 1 ? best : null;
}

function calculateDemoNutrition(payload = {}) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Payload perhitungan nutrisi tidak boleh kosong.');
  }
  const ingredients = payload.ingredients;
  if (!Array.isArray(ingredients)) {
    throw new Error("Field 'ingredients' wajib berupa array/list bahan makanan.");
  }
  const rawPortions = payload.portions ?? 1;
  const portions = Number.parseInt(String(rawPortions), 10);
  if (!Number.isFinite(portions) || Number(rawPortions) !== portions || portions < 1) {
    throw new Error('Jumlah porsi (portions) minimal 1 bilangan bulat.');
  }
  const applyBdd = payload.applyEdiblePortion !== false;
  const r1 = (n) => Math.round(n * 10) / 10;
  const r2 = (n) => Math.round(n * 100) / 100;

  let cal = 0;
  let pro = 0;
  let carb = 0;
  let fat = 0;
  let gross = 0;
  let edible = 0;
  let allVerified = true;
  const breakdown = [];
  const unverified = [];
  const codes = [];

  ingredients.forEach((ing, idx) => {
    if (!ing || typeof ing !== 'object') {
      throw new Error(`Bahan #${idx + 1} harus berupa objek bahan pangan.`);
    }
    const rawName = String(ing.name || ing.foodName || '').trim();
    if (!rawName) {
      throw new Error(`Bahan #${idx + 1} tidak memiliki nama.`);
    }
    const rawAmt = ing.amountGr ?? ing.grams ?? ing.weightGrams ?? ing.amount;
    if (rawAmt === null || rawAmt === undefined || typeof rawAmt === 'boolean') {
      throw new Error(`Bahan '${rawName}' tidak memiliki nilai gramasi valid.`);
    }
    const amt = Number(rawAmt);
    if (!Number.isFinite(amt) || amt < 0) {
      throw new Error(`Bahan '${rawName}' tidak boleh memiliki gramasi negatif atau tidak valid.`);
    }
    const unitStr = String(ing.unit ?? '').trim().toLowerCase() || 'gr';
    if (!(unitStr in UNIT_TO_GRAM_FACTORS)) {
      throw new Error(`Satuan '${unitStr}' pada '${rawName}' tidak dikenali.`);
    }
    const grossGr = amt * UNIT_TO_GRAM_FACTORS[unitStr];
    const comp = findDemoTkpiItem(rawName, ing.code || ing.foodCompositionId);

    if (!comp) {
      allVerified = false;
      unverified.push(rawName);
      gross += grossGr;
      edible += grossGr;
      breakdown.push({
        name: rawName,
        code: null,
        role: ing.role || '-',
        grossWeightGram: r2(grossGr),
        edibleWeightGram: r2(grossGr),
        caloriesKcal: 0,
        proteinGram: 0,
        carbsGram: 0,
        fatGram: 0,
        isVerified: false,
        source: 'TIDAK DITEMUKAN / BELUM TERVERIFIKASI'
      });
      return;
    }

    const edibleGr = applyBdd ? grossGr * (comp.bddPct / 100) : grossGr;
    const scale = edibleGr / 100;
    const iCal = scale * comp.energyKcal;
    const iPro = scale * comp.proteinG;
    const iCarb = scale * comp.carbsG;
    const iFat = scale * comp.fatG;

    cal += iCal;
    pro += iPro;
    carb += iCarb;
    fat += iFat;
    gross += grossGr;
    edible += edibleGr;
    if (!codes.includes(comp.code)) codes.push(comp.code);

    breakdown.push({
      name: rawName,
      matchedName: comp.name,
      code: comp.code,
      role: ing.role || '-',
      grossWeightGram: r2(grossGr),
      edibleWeightGram: r2(edibleGr),
      bddPct: comp.bddPct,
      caloriesKcal: r2(iCal),
      proteinGram: r2(iPro),
      carbsGram: r2(iCarb),
      fatGram: r2(iFat),
      isVerified: true,
      source: 'Tabel Komposisi Pangan Indonesia (TKPI) - Kemenkes RI 2019'
    });
  });

  const perPortion = {
    caloriesKcal: r1(cal),
    proteinGram: r1(pro),
    carbsGram: r1(carb),
    fatGram: r1(fat),
    grossWeightGram: r1(gross),
    edibleWeightGram: r1(edible)
  };
  return {
    perPortion,
    batchTotal: {
      portions,
      caloriesKcal: r1(perPortion.caloriesKcal * portions),
      proteinGram: r1(perPortion.proteinGram * portions),
      carbsGram: r1(perPortion.carbsGram * portions),
      fatGram: r1(perPortion.fatGram * portions),
      totalWeightGram: r1(perPortion.grossWeightGram * portions)
    },
    breakdown,
    isVerified: allVerified && breakdown.length > 0,
    unverifiedIngredients: unverified,
    sources: codes.length
      ? [{ sourceName: 'Tabel Komposisi Pangan Indonesia (TKPI)', edition: 'Kemenkes RI 2019', code: codes[0], codes }]
      : []
  };
}

function validateDemoBudgetParams(currentParams, payload) {
  const merged = { ...currentParams, ...payload };
  const requiredText = ['configLabel', 'referenceSource', 'effectiveDate'];
  for (const key of requiredText) {
    if (!String(merged[key] || '').trim()) {
      return { error: `'${key}' wajib diisi.` };
    }
  }
  if (!isValidIsoDate(merged.effectiveDate)) {
    return { error: "'effectiveDate' harus berformat YYYY-MM-DD yang valid." };
  }
  const numKeys = [
    'monthlyAllocationCeiling',
    'standardFoodCostCeilingPerPortion',
    'standardOperationalCostCeilingPerPortion',
    'dailyFacilityIncentiveRate',
    'targetDailyPortionsBaseline',
    'effectiveServiceDaysInMonth',
    'warningThresholdPercent'
  ];
  const cleaned = { ...merged };
  for (const key of numKeys) {
    if (merged[key] === undefined || merged[key] === null || merged[key] === '' || typeof merged[key] === 'boolean') {
      return { error: `Nilai '${key}' wajib berupa angka.` };
    }
    const num = Number(merged[key]);
    if (!Number.isFinite(num) || num < 0) {
      return { error: `Nilai '${key}' tidak boleh negatif atau tidak valid.` };
    }
    cleaned[key] = Math.round(num);
  }
  if (cleaned.monthlyAllocationCeiling <= 0) {
    return { error: "'monthlyAllocationCeiling' harus lebih besar dari nol." };
  }
  if (cleaned.effectiveServiceDaysInMonth > 31) {
    return { error: "'effectiveServiceDaysInMonth' maksimal 31 hari." };
  }
  if (cleaned.warningThresholdPercent > 100) {
    return { error: "'warningThresholdPercent' harus 0–100." };
  }
  return { data: cleaned };
}

function toCsvContent(headers, rows) {
  const escape = (val) => {
    const str = String(val ?? '');
    if (/[",\r\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  return '\uFEFF' + [headers, ...rows].map((row) => row.map(escape).join(',')).join('\r\n');
}

export const mockApiHandlers = {
  // ─── A. AUTHENTICATION ───
  async auth_login(payload = {}) {
    const email = String(payload.email || '').trim().toLowerCase();
    const password = String(payload.password || '');
    const remember = Boolean(payload.remember);

    if (!email || !password) {
      return fail('Email dan kata sandi wajib diisi.');
    }

    const db = getDemoDatabase();
    const user = db.users.find((u) => u.email.toLowerCase() === email);

    // Demo credential check: accept demo123 or sppg2026 for active accounts
    if (!user || (password !== 'demo123' && password !== 'sppg2026')) {
      return fail('Kredensial tidak valid. Untuk Mode Demo, gunakan kata sandi: demo123');
    }

    if (user.status !== 'Aktif') {
      return fail(`Akun pengguna ini sedang berstatus '${user.status}'. Hubungi Kepala SPPG.`);
    }

    user.lastLogin = new Date().toISOString();
    saveDemoDatabase(db);

    const ttlHours = remember ? 168 : 8;
    const sessionObj = {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        unit: user.unit,
        phone: user.phone
      },
      isDemo: true,
      remember,
      expiresAt: new Date(Date.now() + ttlHours * 3600 * 1000).toISOString()
    };

    try {
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(sessionObj));
    } catch (_) {}

    return ok(sessionObj);
  },

  async auth_logout() {
    try {
      localStorage.removeItem(DEMO_SESSION_KEY);
    } catch (_) {}
    return ok({ loggedOut: true });
  },

  async auth_get_session() {
    return ok(getValidDemoSession());
  },

  async auth_reset_password(payload = {}) {
    const email = String(payload.email || '').trim().toLowerCase();
    if (!email) return fail('Masukkan alamat email terdaftar.');
    const db = getDemoDatabase();
    const found = db.users.find((u) => u.email.toLowerCase() === email);
    if (!found) {
      return fail('Email tidak ditemukan pada daftar pengguna SPPG.');
    }
    return ok({
      message: `[DEMO] Instruksi pemulihan kata sandi telah dicatat untuk ${found.name} (${found.email}). Hubungi Kepala SPPG untuk otorisasi reset lokal.`
    });
  },

  // ─── B. DASHBOARD (Dynamically Computed from Data Layer) ───
  async dashboard_get_summary(payload = {}) {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const targetDate = payload.date || '2026-11-12';
    const todayProd = db.productions.find((p) => p.date === targetDate) || db.productions[db.productions.length - 1];
    const effectiveDistDate = todayProd ? todayProd.date : targetDate;
    const activeBeneficiaries = db.beneficiaries.filter((b) => b.status === 'Aktif').length;
    const params = db.budgetParameters;

    const totalPortionsToday = todayProd ? todayProd.actualPortions : 0;
    const plannedPortionsToday = todayProd ? todayProd.plannedPortions : 0;
    const todayIncentive = todayProd && todayProd.isEffectiveServiceDay ? params.dailyFacilityIncentiveRate : 0;
    const operationalCostPerPortion =
      todayProd && todayProd.actualPortions > 0
        ? Math.round((todayProd.foodCostTotal + todayProd.operationalCostTotal) / todayProd.actualPortions)
        : 0;

    // Production line chart from productions records
    const productionTrend = db.productions.map((p) => ({
      date: p.date,
      dayLabel: p.dayLabel,
      planned: p.plannedPortions,
      actual: p.actualPortions,
      qcPassed: p.qcPassedPortions
    }));

    // Distribution breakdown today (fallback aligned to effective production date)
    let todayDistributions = db.distributions.filter((d) => d.date === targetDate);
    if (!todayDistributions.length && effectiveDistDate !== targetDate) {
      todayDistributions = db.distributions.filter((d) => d.date === effectiveDistDate);
    }
    const totalDispatched = todayDistributions.reduce((acc, d) => acc + Number(d.dispatchedPortions || 0), 0);
    const totalReceived = todayDistributions.reduce((acc, d) => acc + Number(d.receivedPortions || 0), 0);

    // Total monthly expenditures from production records
    const totalFoodSpent = db.productions.reduce((s, p) => s + Number(p.foodCostTotal || 0), 0);
    const totalOpSpent = db.productions.reduce((s, p) => s + Number(p.operationalCostTotal || 0), 0);
    const effectiveDaysCount = db.productions.filter((p) => p.isEffectiveServiceDay).length;
    const totalIncentiveAccrued = effectiveDaysCount * Number(params.dailyFacilityIncentiveRate || 0);

    // Hygiene status
    const hygieneItems = db.hygieneChecklist.items || [];
    const checkedCount = hygieneItems.filter((i) => i.checked).length;
    const uncheckedWarnings = hygieneItems.filter((i) => !i.checked);

    // Pending menu approvals
    const pendingMenus = db.menus.filter((m) => m.status === 'Menunggu Persetujuan' || m.status === 'Perlu Revisi');

    return ok({
      unitMeta: db.meta,
      kpis: {
        totalPortionsToday,
        plannedPortionsToday,
        todayBatchCode: todayProd ? todayProd.batchCode : null,
        portionFulfillmentPct: plannedPortionsToday > 0 ? (totalPortionsToday / plannedPortionsToday) * 100 : 0,
        activeBeneficiaries,
        totalRegisteredBeneficiaries: db.beneficiaries.length,
        todayIncentive,
        isEffectiveServiceDay: Boolean(todayProd && todayProd.isEffectiveServiceDay),
        operationalCostPerPortion,
        costCeilingPerPortion:
          Number(params.standardFoodCostCeilingPerPortion) + Number(params.standardOperationalCostCeilingPerPortion)
      },
      productionTrend,
      weeklyDistribution: todayDistributions.map((d) => ({
        id: d.id,
        routeCode: d.routeCode,
        destinationName: d.destinationName,
        dispatchedPortions: d.dispatchedPortions,
        receivedPortions: d.receivedPortions,
        status: d.status,
        etaTime: d.etaTime
      })),
      distributionSummary: {
        totalRoutes: todayDistributions.length,
        totalDispatched,
        totalReceived,
        completedRoutes: todayDistributions.filter((d) => d.status === 'Diterima').length
      },
      budgetComposition: {
        foodSpent: totalFoodSpent,
        operationalSpent: totalOpSpent,
        incentiveAccrued: totalIncentiveAccrued,
        totalSpent: totalFoodSpent + totalOpSpent + totalIncentiveAccrued,
        monthlyCeiling: params.monthlyAllocationCeiling
      },
      operationalProgress: todayProd ? todayProd.timeline : [],
      pendingApprovals: pendingMenus,
      hygieneStatus: {
        checkedCount,
        totalCount: hygieneItems.length,
        scorePct: hygieneItems.length > 0 ? Math.round((checkedCount / hygieneItems.length) * 100) : 100,
        warnings: uncheckedWarnings,
        expiringCertificates: db.slhsCertificates.filter((c) => c.status !== 'Aktif')
      },
      recentActivities: [
        {
          id: 'ACT-1',
          time: '07:22 WIB',
          actor: 'Dedi Kurniawan (Armada RUTE-A2)',
          action: 'Konfirmasi serah terima 938 porsi di SMP Negeri 1 Medan',
          type: 'success'
        },
        {
          id: 'ACT-2',
          time: '07:12 WIB',
          actor: 'Rahmat Hidayat (Armada RUTE-A1)',
          action: 'Konfirmasi serah terima 820 porsi di SDN 060812 Medan Baru',
          type: 'success'
        },
        {
          id: 'ACT-3',
          time: '06:15 WIB',
          actor: 'Chef Surya Darma',
          action: 'Penyelesaian pemorsian 2.945 ompreng stainless BATCH-MDN04-1112',
          type: 'info'
        },
        {
          id: 'ACT-4',
          time: '04:55 WIB',
          actor: 'Siti Rahmawati, S.Gz, RD',
          action: 'Mengajukan persetujuan Menu Jumat (13 Nov 2026)',
          type: 'warning'
        }
      ]
    });
  },

  // ─── C. BENEFICIARY MANAGEMENT ───
  async beneficiaries_list(payload = {}) {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    let list = [...db.beneficiaries];

    if (payload.search) {
      const q = String(payload.search).toLowerCase();
      list = list.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.nik.toLowerCase().includes(q) ||
          b.institution.toLowerCase().includes(q)
      );
    }
    if (payload.category && payload.category !== 'ALL') {
      list = list.filter((b) => b.category === payload.category);
    }
    if (payload.status && payload.status !== 'ALL') {
      list = list.filter((b) => b.status === payload.status);
    }
    if (payload.sortBy) {
      const dir = payload.sortDir === 'desc' ? -1 : 1;
      const key = payload.sortBy;
      list.sort((a, b) => String(a[key] || '').localeCompare(String(b[key] || ''), 'id') * dir);
    }

    return ok({
      items: list,
      totalCount: db.beneficiaries.length,
      activeCount: db.beneficiaries.filter((b) => b.status === 'Aktif').length
    });
  },

  async beneficiaries_create(payload = {}) {
    const auth = requireDemoAccess('canManageBeneficiaries');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const newId = `BNF-${1001 + db.beneficiaries.length + Math.floor(Math.random() * 90)}`;
    const record = {
      id: newId,
      nik: String(payload.nik || '').trim(),
      name: String(payload.name || '').trim(),
      category: payload.category || 'Siswa SD',
      institution: String(payload.institution || '').trim(),
      gradeOrGroup: String(payload.gradeOrGroup || '-').trim(),
      status: payload.status || 'Aktif',
      notes: String(payload.notes || 'Tidak ada alergi').trim(),
      registeredAt: payload.registeredAt || '2026-11-12'
    };
    db.beneficiaries.unshift(record);
    saveDemoDatabase(db);
    return ok(record);
  },

  async beneficiaries_update(payload = {}) {
    const auth = requireDemoAccess('canManageBeneficiaries');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const idx = db.beneficiaries.findIndex((b) => b.id === payload.id);
    if (idx === -1) return fail('Data penerima manfaat tidak ditemukan.');
    db.beneficiaries[idx] = {
      ...db.beneficiaries[idx],
      ...payload
    };
    saveDemoDatabase(db);
    return ok(db.beneficiaries[idx]);
  },

  async beneficiaries_delete(payload = {}) {
    const auth = requireDemoAccess('canManageBeneficiaries');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const idx = db.beneficiaries.findIndex((b) => b.id === payload.id);
    if (idx === -1) return fail('Data penerima manfaat tidak ditemukan.');
    const removed = db.beneficiaries.splice(idx, 1)[0];
    saveDemoDatabase(db);
    return ok({ deletedId: removed.id, name: removed.name });
  },

  async beneficiaries_import(payload = {}) {
    const auth = requireDemoAccess('canManageBeneficiaries');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const records = Array.isArray(payload.records) ? payload.records : [];
    if (!records.length) return fail('Tidak ada baris valid untuk diimpor.');
    const inserted = [];
    records.forEach((r, i) => {
      const rec = {
        id: `BNF-IMP-${Date.now().toString().slice(-4)}-${i + 1}`,
        nik: String(r.nik).trim(),
        name: String(r.name).trim(),
        category: r.category,
        institution: String(r.institution).trim(),
        gradeOrGroup: String(r.gradeOrGroup || 'Reguler').trim(),
        status: r.status || 'Aktif',
        notes: r.notes || 'Tidak ada alergi',
        registeredAt: '2026-11-12'
      };
      db.beneficiaries.unshift(rec);
      inserted.push(rec);
    });
    saveDemoDatabase(db);
    return ok({ importedCount: inserted.length, records: inserted });
  },

  // ─── D. MENU & NUTRITION ───
  async menus_list(payload = {}) {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    let items = [...db.menus].sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
    if (payload.weekLabel && payload.weekLabel !== 'ALL') {
      items = items.filter((m) => m.weekLabel === payload.weekLabel);
    }
    return ok({ items });
  },

  async nutrition_calculate(payload = {}) {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    try {
      return ok(calculateDemoNutrition(payload));
    } catch (err) {
      return fail(err.message);
    }
  },

  async menus_create(payload = {}) {
    const auth = requireDemoAccess('canManageMenus');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const newMenu = {
      id: `MNU-W46-0${db.menus.length + 1}`,
      weekLabel: payload.weekLabel || 'Minggu 46 (09–13 Nov 2026)',
      dayName: payload.dayName || 'Sabtu (Khusus)',
      date: payload.date || '2026-11-14',
      orderIndex: db.menus.length + 1,
      name: String(payload.name || '').trim(),
      targetCategory: payload.targetCategory || 'Semua Kategori (Disesuaikan Gramasi)',
      plannedPortions: Number(payload.plannedPortions) || 2900,
      caloriesKcal: Number(payload.caloriesKcal) || 640,
      proteinGram: Number(payload.proteinGram) || 28,
      carbsGram: Number(payload.carbsGram) || 82,
      fatGram: Number(payload.fatGram) || 19,
      costEstimatePerPortion: Number(payload.costEstimatePerPortion) || 11800,
      status: payload.status || 'Draft',
      reviewedBy: '-',
      reviewNotes: payload.reviewNotes || 'Draft menu baru.',
      ingredients: Array.isArray(payload.ingredients) && payload.ingredients.length
        ? payload.ingredients
        : [
            { name: 'Beras Medium Segar', amountGr: 150, role: 'Karbohidrat Utama' },
            { name: 'Lauk Protein Hewani Utama', amountGr: 85, role: 'Protein Hewani' },
            { name: 'Sayur Segar Musiman', amountGr: 90, role: 'Sayuran & Serat' },
            { name: 'Buah Lokal Segar', amountGr: 100, role: 'Buah Segar' }
          ]
    };
    db.menus.push(newMenu);
    saveDemoDatabase(db);
    return ok(newMenu);
  },

  async menus_update(payload = {}) {
    const auth = requireDemoAccess('canManageMenus');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const idx = db.menus.findIndex((m) => m.id === payload.id);
    if (idx === -1) return fail('Menu tidak ditemukan.');
    db.menus[idx] = { ...db.menus[idx], ...payload };
    saveDemoDatabase(db);
    return ok(db.menus[idx]);
  },

  async menus_submit_for_review(payload = {}) {
    const auth = requireDemoAccess('canManageMenus');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const idx = db.menus.findIndex((m) => m.id === payload.id);
    if (idx === -1) return fail('Menu tidak ditemukan.');
    db.menus[idx].status = 'Menunggu Persetujuan';
    db.menus[idx].reviewNotes = payload.notes || 'Diajukan untuk peninjauan Kepala SPPG.';
    saveDemoDatabase(db);
    return ok(db.menus[idx]);
  },

  async menus_review(payload = {}) {
    const auth = requireDemoAccess('canApproveMenu');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const idx = db.menus.findIndex((m) => m.id === payload.id);
    if (idx === -1) return fail('Menu tidak ditemukan.');
    db.menus[idx].status = payload.decision || 'Disetujui'; // 'Disetujui' | 'Perlu Revisi' | 'Ditolak'
    db.menus[idx].reviewedBy = payload.reviewer || auth.session.user.name;
    db.menus[idx].reviewNotes = payload.reviewNotes || 'Telah diverifikasi.';
    saveDemoDatabase(db);
    return ok(db.menus[idx]);
  },

  async menus_reorder(payload = {}) {
    const auth = requireDemoAccess('canManageMenus');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const orderedIds = Array.isArray(payload.orderedIds) ? payload.orderedIds : [];
    orderedIds.forEach((id, i) => {
      const m = db.menus.find((item) => item.id === id);
      if (m) m.orderIndex = i + 1;
    });
    const sorted = [...db.menus].sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
    db.menus = sorted;
    saveDemoDatabase(db);
    return ok({ items: sorted });
  },

  // ─── E. DAILY PRODUCTION ───
  async production_list() {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    return ok({ items: db.productions });
  },

  async production_create(payload = {}) {
    const auth = requireDemoAccess('canEditProduction');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const newProd = {
      id: `PRD-${String(payload.date || '2026-11-13').replace(/-/g, '')}-${Math.floor(Math.random() * 90 + 10)}`,
      date: payload.date || '2026-11-13',
      dayLabel: payload.dayLabel || 'Jumat',
      isEffectiveServiceDay: payload.isEffectiveServiceDay !== false,
      menuId: payload.menuId || 'MNU-W46-05',
      menuName: payload.menuName || 'Nasi Putih, Ikan Kembung Pesmol Kuning & Sayur Lodeh',
      batchCode: payload.batchCode || `BATCH-MDN04-${String(payload.date || '1113').slice(-4)}`,
      plannedPortions: Number(payload.plannedPortions) || 2960,
      actualPortions: Number(payload.actualPortions) || 2960,
      qcPassedPortions: Number(payload.qcPassedPortions ?? payload.actualPortions) || 2960,
      rejectedPortions: Number(payload.rejectedPortions) || 0,
      foodCostTotal: Number(payload.foodCostTotal) || 29000000,
      operationalCostTotal: Number(payload.operationalCostTotal) || 6100000,
      status: payload.status || 'Terjadwal',
      leadChef: payload.leadChef || 'Chef Surya Darma',
      notes: payload.notes || 'Jadwal produksi baru.',
      timeline: payload.timeline || [
        { time: '03:00 WIB', stage: 'Penerimaan & QC Bahan Baku Segar', done: false },
        { time: '04:00 WIB', stage: 'Pengolahan & Pemasakan Utama', done: false },
        { time: '05:30 WIB', stage: 'Uji Organoleptik & Suhu Inti (>75°C)', done: false },
        { time: '06:15 WIB', stage: 'Pemorsian & Penyegelan Ompreng Stainless', done: false },
        { time: '07:00 WIB', stage: 'Serah Terima ke Armada Distribusi', done: false }
      ]
    };
    db.productions.push(newProd);
    saveDemoDatabase(db);
    return ok(newProd);
  },

  async production_update(payload = {}) {
    const auth = requireDemoAccess('canEditProduction');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const idx = db.productions.findIndex((p) => p.id === payload.id);
    if (idx === -1) return fail('Data produksi tidak ditemukan.');
    db.productions[idx] = { ...db.productions[idx], ...payload };
    saveDemoDatabase(db);
    return ok(db.productions[idx]);
  },

  // ─── F. BUDGET & INCENTIVES ───
  async budget_get_summary() {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const params = db.budgetParameters;
    const productions = db.productions;

    const totalActualPortions = productions.reduce((s, p) => s + Number(p.actualPortions || 0), 0);
    const totalPlannedPortions = productions.reduce((s, p) => s + Number(p.plannedPortions || 0), 0);
    const effectiveServiceDays = productions.filter((p) => p.isEffectiveServiceDay).length;
    const foodExpenditure = productions.reduce((s, p) => s + Number(p.foodCostTotal || 0), 0);
    const operationalExpenditure = productions.reduce((s, p) => s + Number(p.operationalCostTotal || 0), 0);
    const totalIncentive = effectiveServiceDays * Number(params.dailyFacilityIncentiveRate || 0);
    const totalExpenditure = foodExpenditure + operationalExpenditure + totalIncentive;

    const avgFoodCostPerPortion = totalActualPortions > 0 ? Math.round(foodExpenditure / totalActualPortions) : 0;
    const avgOpCostPerPortion = totalActualPortions > 0 ? Math.round(operationalExpenditure / totalActualPortions) : 0;
    const avgTotalUnitCost =
      totalActualPortions > 0 ? Math.round((foodExpenditure + operationalExpenditure) / totalActualPortions) : 0;
    const monthlyCeiling = Number(params.monthlyAllocationCeiling || 0);
    const warningThreshold = Number(params.warningThresholdPercent ?? 90);
    const monthlyUtilizationPct = monthlyCeiling > 0 ? Math.round((totalExpenditure / monthlyCeiling) * 1000) / 10 : 0;

    const history = productions.map((p) => {
      const incentive = p.isEffectiveServiceDay ? Number(params.dailyFacilityIncentiveRate || 0) : 0;
      const totalDay = Number(p.foodCostTotal || 0) + Number(p.operationalCostTotal || 0) + incentive;
      const perPortion =
        p.actualPortions > 0
          ? Math.round((Number(p.foodCostTotal || 0) + Number(p.operationalCostTotal || 0)) / p.actualPortions)
          : 0;
      return {
        id: p.id,
        date: p.date,
        dayLabel: p.dayLabel,
        batchCode: p.batchCode,
        isEffectiveServiceDay: p.isEffectiveServiceDay,
        actualPortions: p.actualPortions,
        foodCostTotal: p.foodCostTotal,
        operationalCostTotal: p.operationalCostTotal,
        incentive,
        totalDay,
        perPortion
      };
    });

    return ok({
      parameters: params,
      summary: {
        totalActualPortions,
        totalPlannedPortions,
        effectiveServiceDays,
        foodExpenditure,
        operationalExpenditure,
        totalIncentive,
        totalExpenditure,
        avgFoodCostPerPortion,
        avgOpCostPerPortion,
        avgTotalUnitCost,
        remainingMonthlyBudget: Math.max(0, monthlyCeiling - totalExpenditure),
        monthlyUtilizationPct,
        monthlyWarningTriggered: monthlyCeiling > 0 && monthlyUtilizationPct >= warningThreshold,
        monthlyCeilingExceeded: monthlyCeiling > 0 && totalExpenditure > monthlyCeiling
      },
      history
    });
  },

  async budget_calculate(payload = {}) {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const params = db.budgetParameters;
    const portions = Number(payload.servedPortions ?? 2960);
    const foodUnit = Number(payload.foodCostPerPortion ?? params.standardFoodCostCeilingPerPortion);
    const opUnit = Number(payload.opCostPerPortion ?? params.standardOperationalCostCeilingPerPortion);
    const isEffectiveDay = payload.isEffectiveServiceDay !== false;
    const effectiveDaysCount = Number(payload.daysCount ?? 1);
    if (
      !Number.isInteger(portions) || portions < 0 ||
      !Number.isInteger(effectiveDaysCount) || effectiveDaysCount < 1 ||
      !Number.isFinite(foodUnit) || foodUnit < 0 ||
      !Number.isFinite(opUnit) || opUnit < 0
    ) {
      return fail('Parameter kalkulator anggaran tidak valid.');
    }

    const foodTotal = Math.round(portions * foodUnit * effectiveDaysCount);
    const opTotal = Math.round(portions * opUnit * effectiveDaysCount);
    const incentiveTotal = isEffectiveDay ? Number(params.dailyFacilityIncentiveRate) * effectiveDaysCount : 0;
    const grandTotal = foodTotal + opTotal + incentiveTotal;
    const combinedUnitCost = foodUnit + opUnit;
    const ceilingUnitCost =
      Number(params.standardFoodCostCeilingPerPortion) + Number(params.standardOperationalCostCeilingPerPortion);

    return ok({
      portions,
      effectiveDaysCount,
      isEffectiveDay,
      foodUnit,
      opUnit,
      combinedUnitCost,
      ceilingUnitCost,
      overCeilingWarning: combinedUnitCost > ceilingUnitCost,
      foodTotal,
      opTotal,
      incentiveTotal,
      grandTotal
    });
  },

  async budget_get_parameters() {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    return ok(db.budgetParameters);
  },

  async budget_update_parameters(payload = {}) {
    const auth = requireDemoAccess('canConfigureBudget');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const validated = validateDemoBudgetParams(db.budgetParameters, payload);
    if (validated.error) return fail(validated.error);
    db.budgetParameters = validated.data;
    saveDemoDatabase(db);
    return ok(db.budgetParameters);
  },

  // ─── G. DISTRIBUTION ───
  async distributions_list(payload = {}) {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    let items = [...db.distributions];
    if (payload.date && payload.date !== 'ALL') {
      items = items.filter((d) => d.date === payload.date);
    }
    if (payload.status && payload.status !== 'ALL') {
      items = items.filter((d) => d.status === payload.status);
    }
    return ok({ items });
  },

  async distributions_create(payload = {}) {
    const auth = requireDemoAccess('canConfirmDistribution');
    if (auth.error) return auth.error;
    if (payload.status === 'Diterima') {
      return fail("Status 'Diterima' hanya dapat ditetapkan melalui konfirmasi serah terima.");
    }
    const dispatched = Number(payload.dispatchedPortions ?? 300);
    if (!Number.isInteger(dispatched) || dispatched <= 0) {
      return fail('Jumlah porsi dikirim harus berupa bilangan bulat positif.');
    }
    const db = getDemoDatabase();
    const newDist = {
      id: `DST-20261112-0${db.distributions.length + 1}`,
      date: payload.date || '2026-11-12',
      routeCode: payload.routeCode || `RUTE-D${db.distributions.length + 1}`,
      destinationName: String(payload.destinationName || '').trim(),
      destinationType: payload.destinationType || 'Sekolah Dasar',
      address: String(payload.address || 'Kota Medan').trim(),
      driverName: String(payload.driverName || 'Armada SPPG').trim(),
      departureTime: payload.departureTime || '07:15 WIB',
      etaTime: payload.etaTime || '07:45 WIB',
      receivedTime: '-',
      dispatchedPortions: dispatched,
      receivedPortions: 0,
      status: payload.status || 'Siap Kirim',
      receiverName: '-',
      notes: payload.notes || 'Pengiriman terjadwal.'
    };
    db.distributions.push(newDist);
    saveDemoDatabase(db);
    return ok(newDist);
  },

  async distributions_update(payload = {}) {
    const auth = requireDemoAccess('canConfirmDistribution');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const idx = db.distributions.findIndex((d) => d.id === payload.id);
    if (idx === -1) return fail('Jadwal distribusi tidak ditemukan.');
    if (payload.status === 'Diterima') {
      return fail("Gunakan endpoint konfirmasi serah terima untuk mengubah status menjadi 'Diterima'.");
    }
    if (
      db.distributions[idx].status === 'Diterima' &&
      payload.dispatchedPortions !== undefined &&
      Number(payload.dispatchedPortions) !== db.distributions[idx].dispatchedPortions
    ) {
      return fail('Jumlah porsi kirim tidak dapat diubah setelah serah terima dikonfirmasi.');
    }
    if (payload.dispatchedPortions !== undefined) {
      const nextDisp = Number(payload.dispatchedPortions);
      if (!Number.isInteger(nextDisp) || nextDisp <= 0) {
        return fail('Jumlah porsi dikirim harus berupa bilangan bulat positif.');
      }
    }
    db.distributions[idx] = { ...db.distributions[idx], ...payload };
    saveDemoDatabase(db);
    return ok(db.distributions[idx]);
  },

  async distributions_confirm_receipt(payload = {}) {
    const auth = requireDemoAccess('canConfirmDistribution');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const idx = db.distributions.findIndex((d) => d.id === payload.id);
    if (idx === -1) return fail('Data pengiriman tidak ditemukan.');
    const item = db.distributions[idx];
    const received = Number(payload.receivedPortions ?? item.dispatchedPortions);
    if (!Number.isInteger(received) || received < 0 || received > item.dispatchedPortions) {
      return fail(`Porsi diterima harus bilangan bulat antara 0 dan ${item.dispatchedPortions}.`);
    }
    item.status = 'Diterima';
    item.receivedPortions = received;
    item.receiverName = String(payload.receiverName || 'Petugas Penerima Sekolah').trim();
    item.receivedTime = payload.receivedTime || '07:35 WIB';
    item.notes = String(payload.notes || item.notes).trim();
    saveDemoDatabase(db);
    return ok(item);
  },

  // ─── H. FOOD SAFETY (Hygiene, SLHS, Incidents, Food Waste) ───
  async hygiene_get_checklist() {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    return ok({
      checklist: db.hygieneChecklist,
      slhsCertificates: db.slhsCertificates,
      incidents: db.incidents,
      foodWaste: db.foodWaste
    });
  },

  async hygiene_save_checklist(payload = {}) {
    const auth = requireDemoAccess('canEditHygiene');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    if (Array.isArray(payload.items)) {
      db.hygieneChecklist.items = payload.items;
    } else if (payload.itemId) {
      const target = db.hygieneChecklist.items.find((i) => i.id === payload.itemId);
      if (!target) return fail('Item daftar periksa higienitas tidak ditemukan.');
      target.checked = Boolean(payload.checked);
      if (payload.notes !== undefined) target.notes = payload.notes;
    }
    db.hygieneChecklist.lastUpdated = new Date().toISOString();
    saveDemoDatabase(db);
    return ok(db.hygieneChecklist);
  },

  async slhs_list() {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    return ok({ items: db.slhsCertificates });
  },

  async incidents_create(payload = {}) {
    const auth = requireDemoAccess('canEditHygiene');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const newInc = {
      id: `INC-20261112-0${db.incidents.length + 1}`,
      date: payload.date || '2026-11-12',
      title: String(payload.title || '').trim(),
      severity: payload.severity || 'Sedang',
      location: String(payload.location || 'Dapur Utama SPPG').trim(),
      reportedBy: payload.reportedBy || auth.session.user.name,
      status: payload.status || 'Investigasi',
      actionTaken: String(payload.actionTaken || '').trim()
    };
    db.incidents.unshift(newInc);
    saveDemoDatabase(db);
    return ok(newInc);
  },

  async food_waste_create(payload = {}) {
    const auth = requireDemoAccess('canEditHygiene');
    if (auth.error) return auth.error;
    const dateStr = String(payload.date || '').trim();
    if (!dateStr || !isValidIsoDate(dateStr)) {
      return fail('Tanggal pencatatan food waste wajib diisi dengan format YYYY-MM-DD yang valid.');
    }
    const weight = Number(payload.weightKg);
    if (!Number.isFinite(weight) || Math.round(weight * 100) / 100 <= 0) {
      return fail('Berat sisa pangan (weightKg) harus lebih dari nol.');
    }
    const pct = Number(payload.percentageOfBatch ?? 0.8);
    if (!Number.isFinite(pct) || pct < 0) {
      return fail('Persentase sisa pangan tidak valid.');
    }
    const db = getDemoDatabase();
    const newWaste = {
      id: `WST-20261112-0${db.foodWaste.length + 1}`,
      date: dateStr,
      category: payload.category || 'Sisa Konsumsi Sekolah (Plate Waste)',
      weightKg: Math.round(weight * 100) / 100,
      percentageOfBatch: Math.round(pct * 100) / 100,
      handlingMethod: payload.handlingMethod || 'Pengolahan Kompos Organik Mitra Bank Sampah Medan',
      notes: String(payload.notes || '').trim()
    };
    db.foodWaste.unshift(newWaste);
    saveDemoDatabase(db);
    return ok(newWaste);
  },

  // ─── I. REPORTS & EXPORT ───
  async reports_generate(payload = {}) {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const rawType = String(payload.reportType || 'production').trim();
    const type = rawType === 'food_safety' ? 'food-safety' : rawType;
    const supported = new Set(['production', 'beneficiaries', 'financial', 'distribution', 'food-safety']);
    if (!supported.has(type)) {
      return fail(`Jenis laporan '${type}' tidak didukung.`);
    }

    const startDate = String(payload.startDate ?? '2026-11-01').trim();
    const endDate = String(payload.endDate ?? '2026-11-30').trim();
    if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
      return fail('Format tanggal laporan tidak valid (gunakan YYYY-MM-DD).');
    }
    if (startDate > endDate) {
      return fail('Tanggal awal tidak boleh lebih besar dari tanggal akhir.');
    }

    if (type === 'production') {
      const filtered = db.productions.filter((p) => p.date >= startDate && p.date <= endDate);
      const rows = filtered.map((p) => [
        p.date,
        p.batchCode,
        p.menuName,
        p.isEffectiveServiceDay ? 'Ya' : 'Tidak',
        p.plannedPortions,
        p.actualPortions,
        p.qcPassedPortions,
        p.status
      ]);
      return ok({
        reportType: 'production',
        title: 'Laporan Operasional Produksi Harian SPPG',
        period: `${startDate} s/d ${endDate}`,
        totalRecords: rows.length,
        headers: ['Tanggal', 'Kode Batch', 'Menu Harian', 'Hari Layanan Efektif', 'Target Porsi', 'Realisasi Porsi', 'Lolos QC', 'Status'],
        rows
      });
    }

    if (type === 'beneficiaries') {
      const rows = db.beneficiaries.map((b) => [
        b.id,
        b.nik,
        b.name,
        b.category,
        b.institution,
        b.gradeOrGroup,
        b.status,
        b.notes
      ]);
      return ok({
        reportType: 'beneficiaries',
        title: 'Laporan Rekapitulasi Penerima Manfaat MBG',
        period: `${startDate} s/d ${endDate}`,
        totalRecords: rows.length,
        headers: ['ID', 'NIK / NISN', 'Nama Lengkap', 'Kategori MBG', 'Sekolah / Posyandu', 'Kelas / Kelompok', 'Status', 'Catatan Gizi/Alergi'],
        rows
      });
    }

    if (type === 'financial') {
      const params = db.budgetParameters;
      const filtered = db.productions.filter((p) => p.date >= startDate && p.date <= endDate);
      const rows = filtered.map((p) => {
        const inc = p.isEffectiveServiceDay ? Number(params.dailyFacilityIncentiveRate || 0) : 0;
        const tot = Number(p.foodCostTotal || 0) + Number(p.operationalCostTotal || 0) + inc;
        return [p.date, p.batchCode, p.actualPortions, p.foodCostTotal, p.operationalCostTotal, inc, tot];
      });
      return ok({
        reportType: 'financial',
        title: 'Laporan Realisasi Anggaran & Insentif Layanan SPPG',
        period: `${startDate} s/d ${endDate}`,
        totalRecords: rows.length,
        headers: ['Tanggal', 'Kode Batch', 'Porsi Aktual', 'Belanja Bahan Pangan (Rp)', 'Biaya Operasional (Rp)', 'Insentif Fasilitas (Rp)', 'Total Harian (Rp)'],
        rows
      });
    }

    if (type === 'distribution') {
      const filtered = db.distributions.filter((d) => d.date >= startDate && d.date <= endDate);
      const rows = filtered.map((d) => [
        d.date,
        d.routeCode,
        d.destinationName,
        d.driverName,
        d.dispatchedPortions,
        d.receivedPortions,
        d.status === 'Diterima' ? Number(d.receivedPortions || 0) - Number(d.dispatchedPortions || 0) : 0,
        d.status,
        d.receiverName
      ]);
      return ok({
        reportType: 'distribution',
        title: 'Laporan Distribusi & Konfirmasi Serah Terima Porsi',
        period: `${startDate} s/d ${endDate}`,
        totalRecords: rows.length,
        headers: ['Tanggal', 'Kode Rute', 'Tujuan Sekolah/Posyandu', 'Pengemudi & Armada', 'Dikirim (Porsi)', 'Diterima (Porsi)', 'Selisih', 'Status', 'Penerima'],
        rows
      });
    }

    const rows = db.hygieneChecklist.items.map((i) => [
      i.id,
      i.area,
      i.parameter,
      i.checked ? 'Memenuhi Syarat' : 'Menunggu Verifikasi',
      i.notes
    ]);
    return ok({
      reportType: 'food-safety',
      title: 'Laporan Keamanan Pangan, Higienitas & SLHS',
      period: `${startDate} s/d ${endDate}`,
      totalRecords: rows.length,
      headers: ['Kode Item', 'Area Pengawasan', 'Parameter Standar Sanitasi', 'Status Verifikasi', 'Catatan Inspeksi'],
      rows
    });
  },

  async reports_export(payload = {}) {
    const res = await this.reports_generate(payload);
    if (!res.success) return res;
    const rep = res.data;
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 15);
    return ok({
      ...rep,
      filename: `laporan_${rep.reportType}_${stamp}.csv`,
      mimeType: 'text/csv;charset=utf-8',
      content: toCsvContent(rep.headers, rep.rows)
    });
  },

  // ─── J. USER MANAGEMENT ───
  async users_list() {
    const auth = requireDemoAccess('canManageUsers');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    return ok({ items: db.users });
  },

  async users_create(payload = {}) {
    const auth = requireDemoAccess('canManageUsers');
    if (auth.error) return auth.error;
    const name = String(payload.name || '').trim();
    const email = String(payload.email || '').trim().toLowerCase();
    if (!name) return fail("'Nama' wajib diisi.");
    if (!EMAIL_RE.test(email)) return fail('Format alamat email tidak valid.');
    const allowedRoles = Object.values(ROLES);
    const role = payload.role || ROLES.PENGAWAS_GIZI;
    if (!allowedRoles.includes(role)) return fail(`Peran '${role}' tidak dikenali.`);
    const status = payload.status || 'Menunggu Aktivasi';
    if (!['Aktif', 'Nonaktif', 'Menunggu Aktivasi'].includes(status)) {
      return fail('Status pengguna tidak valid.');
    }

    const db = getDemoDatabase();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return fail('Email tersebut sudah terdaftar sebagai pengguna SPPG.');
    }

    const newUser = {
      id: `USR-00${db.users.length + 1}`,
      name,
      email,
      role,
      status,
      phone: String(payload.phone || '-').trim(),
      unit: payload.unit || db.meta.sppgUnitName,
      lastLogin: null
    };
    db.users.push(newUser);
    saveDemoDatabase(db);
    return ok(newUser);
  },

  async users_update(payload = {}) {
    const auth = requireDemoAccess('canManageUsers');
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const idx = db.users.findIndex((u) => u.id === payload.id);
    if (idx === -1) return fail('Pengguna tidak ditemukan.');
    const current = db.users[idx];

    if (payload.email !== undefined) {
      const nextEmail = String(payload.email || '').trim().toLowerCase();
      if (!EMAIL_RE.test(nextEmail)) return fail('Format alamat email tidak valid.');
      if (nextEmail !== String(current.email || '').toLowerCase()) {
        return fail('Email login tidak dapat diubah dari aplikasi.');
      }
    }
    if (payload.name !== undefined && !String(payload.name || '').trim()) {
      return fail("'Nama' wajib diisi.");
    }
    if (payload.role !== undefined) {
      if (!Object.values(ROLES).includes(payload.role)) {
        return fail(`Peran '${payload.role}' tidak dikenali.`);
      }
      if (
        auth.session.user.id === current.id &&
        current.role === ROLES.KEPALA_SPPG &&
        payload.role !== ROLES.KEPALA_SPPG
      ) {
        return fail('Kepala SPPG tidak dapat menurunkan perannya sendiri.');
      }
    }
    if (payload.status !== undefined) {
      if (!['Aktif', 'Nonaktif', 'Menunggu Aktivasi'].includes(payload.status)) {
        return fail('Status pengguna tidak valid.');
      }
      if (auth.session.user.id === current.id && payload.status !== 'Aktif') {
        return fail('Anda tidak dapat menonaktifkan akun Anda sendiri.');
      }
    }

    db.users[idx] = {
      ...current,
      ...(payload.name !== undefined ? { name: String(payload.name).trim() } : {}),
      ...(payload.role !== undefined ? { role: payload.role } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.phone !== undefined ? { phone: String(payload.phone || '-').trim() } : {}),
      ...(payload.unit !== undefined ? { unit: String(payload.unit || '').trim() || current.unit } : {})
    };
    saveDemoDatabase(db);
    return ok(db.users[idx]);
  },

  async users_change_password(payload = {}) {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const currentPassword = String(payload.currentPassword || '');
    const newPassword = String(payload.newPassword || '');
    if (!currentPassword) return fail('Kata sandi saat ini wajib diisi.');
    if (currentPassword !== 'demo123' && currentPassword !== 'sppg2026') {
      return fail('Kata sandi saat ini tidak sesuai.');
    }
    if (newPassword.length < 6) {
      return fail('Kata sandi baru minimal 6 karakter.');
    }
    if (newPassword === currentPassword) {
      return fail('Kata sandi baru harus berbeda dari kata sandi saat ini.');
    }
    return ok({
      updated: true,
      message: '[DEMO] Simulasi perubahan kata sandi berhasil diverifikasi (tidak disimpan ke localStorage demi keamanan).'
    });
  },

  // ─── K. NOTIFICATIONS ───
  async notifications_list() {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    const unreadCount = db.notifications.filter((n) => !n.read).length;
    return ok({
      items: db.notifications,
      unreadCount
    });
  },

  async notifications_mark_read(payload = {}) {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    if (payload.markAll) {
      db.notifications.forEach((n) => {
        n.read = true;
      });
    } else if (payload.id) {
      const target = db.notifications.find((n) => n.id === payload.id);
      if (target) target.read = true;
    }
    saveDemoDatabase(db);
    return ok({
      items: db.notifications,
      unreadCount: db.notifications.filter((n) => !n.read).length
    });
  },

  // ─── L. SETTINGS ───
  async settings_get() {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    const db = getDemoDatabase();
    return ok({
      settings: db.settings,
      budgetParameters: db.budgetParameters
    });
  },

  async settings_update(payload = {}) {
    const auth = requireDemoSession();
    if (auth.error) return auth.error;
    if (payload.settings == null && payload.budgetParameters == null) {
      return fail('Tidak ada pengaturan yang dikirim untuk diperbarui.');
    }
    if (payload.settings != null && !canPerformAction(auth.session.user.role, 'canManageSettings')) {
      return fail('Anda tidak memiliki izin mengubah pengaturan identitas unit.');
    }
    if (payload.budgetParameters != null && !canPerformAction(auth.session.user.role, 'canConfigureBudget')) {
      return fail('Anda tidak memiliki izin mengubah parameter anggaran.');
    }

    const db = getDemoDatabase();
    let nextBudget = db.budgetParameters;
    if (payload.budgetParameters != null) {
      const validated = validateDemoBudgetParams(db.budgetParameters, payload.budgetParameters);
      if (validated.error) return fail(validated.error);
      nextBudget = validated.data;
    }
    if (payload.settings != null) {
      db.settings = { ...db.settings, ...payload.settings };
      db.meta.sppgUnitName = db.settings.unitName || db.meta.sppgUnitName;
    }
    db.budgetParameters = nextBudget;
    saveDemoDatabase(db);
    return ok({
      settings: db.settings,
      budgetParameters: db.budgetParameters
    });
  }
};
