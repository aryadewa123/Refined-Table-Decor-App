import type { AtelierLanguage } from '../types';

export interface AtelierCopy {
  nav: {
    home: string;
    calendar: string;
    brief: string;
    rundown: string;
    rekap: string;
    gudang: string;
    studio3d: string;
    admin: string;
    more: string;
    signOut: string;
  };
  login: {
    eyebrow: string;
    headline: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    tokenLabel: string;
    tokenPlaceholder: string;
    caseSensitiveHint: string;
    capsLockWarning: string;
    submitToken: string;
    verifying: string;
    dividerOr: string;
    googleAdminBtn: string;
    googleChecking: string;
    invalidToken: string;
    googleNotAdmin: string;
  };
  home: {
    kicker: string;
    title: string;
    subtitle: string;
    quickRekap: string;
    quickRundown: string;
    quickGudang: string;
    quickBrief: string;
    monthPulse: string;
    totalRevenue: string;
    totalDeals: string;
    lunasCount: string;
    activeSlots: string;
    carouselTitle: string;
    carouselDesc: string;
    manageCarousel: string;
  };
  calendar: {
    kicker: string;
    title: string;
    desc: string;
    todayBtn: string;
    scheduledEvents: string;
    lunasEvents: string;
    pendingBalance: string;
    noEventsDay: string;
    addDealForDate: string;
    openBriefPdf: string;
    openRundown: string;
    openRekap: string;
  };
  rekap: {
    kicker: string;
    title: string;
    desc: string;
    addDeal: string;
    exportXlsx: string;
    closerLegend: string;
    allClosers: string;
    verifyDeal: string;
    verified: string;
    columns: {
      no: string;
      dealing: string;
      client: string;
      jenisDecor: string;
      tempat: string;
      date: string;
      total: string;
      transfer: string;
      kurang: string;
      status: string;
      charge: string;
    };
    totalLabel: string;
    crossMonthHint: string;
  };
  rundown: {
    kicker: string;
    title: string;
    desc: string;
    selectEvent: string;
    newRundown: string;
    addRow: string;
    addSubRow: string;
    exportXlsx: string;
    eventTitleLabel: string;
    subtitleLabel: string;
  };
  brief: {
    kicker: string;
    title: string;
    desc: string;
    selectEvent: string;
    exportPdf: string;
    saveBrief: string;
    paletteLabel: string;
    floralLabel: string;
    linenLabel: string;
    lightingLabel: string;
    crewNotesLabel: string;
    snapshotLabel: string;
    attachFrom3d: string;
  };
  gudang: {
    kicker: string;
    title: string;
    desc: string;
    exportXlsx: string;
    addSlot: string;
    addItem: string;
    searchPlaceholder: string;
    ringkasanTitle: string;
    standardBlockTitle: string;
    textileBlockTitle: string;
  };
  admin: {
    kicker: string;
    title: string;
    desc: string;
    rosterTitle: string;
    tokenTitle: string;
    carouselTitle: string;
    addMember: string;
    grantAdmin: string;
    revokeAdmin: string;
    rotateCrewToken: string;
    rotateAdminToken: string;
    newTokenPlaceholder: string;
    saveToken: string;
  };
}

export const TRANSLATIONS: Record<AtelierLanguage, AtelierCopy> = {
  id: {
    nav: {
      home: 'Beranda',
      calendar: 'Kalender',
      brief: 'Decor Brief',
      rundown: 'Rundown',
      rekap: 'Rekap',
      gudang: 'Gudang',
      studio3d: '3D Studio',
      admin: 'Admin',
      more: 'Menu',
      signOut: 'Keluar',
    },
    login: {
      eyebrow: 'Yabes Atelier · Portal Operasional',
      headline: 'Masuk ke Ruang Kerja Dekor.',
      subtitle:
        'Masukkan Access Token Crew atau Admin untuk membuka Kalender, Rekap Deal, Rundown, Decor Brief, dan Inventory Gudang.',
      nameLabel: 'Nama Operator',
      namePlaceholder: 'cth. Arya, Nadia, Siti',
      tokenLabel: 'Access Token',
      tokenPlaceholder: 'Masukkan Access Token (huruf besar/kecil sensitif)',
      caseSensitiveHint: 'Perhatikan huruf kapital (case-sensitive).',
      capsLockWarning: 'Caps Lock aktif',
      submitToken: 'Masuk dengan Access Token',
      verifying: 'Memverifikasi token...',
      dividerOr: 'atau masuk sebagai Admin',
      googleAdminBtn: 'Masuk dengan Google (Admin)',
      googleChecking: 'Memeriksa akun Google...',
      invalidToken: 'Access Token tidak valid. Periksa huruf besar dan kecil.',
      googleNotAdmin: 'Akun Google ini belum memiliki akses Admin.',
    },
    home: {
      kicker: 'Operasional Yabes Atelier',
      title: 'Pusat Kendali Dekor, Rekap Bulanan & Gudang.',
      subtitle:
        'Kelola jadwal acara tanpa batas zona, pantau dealing Crew & Admin dengan warna penutup deal, susun Rundown & Decor Brief PDF, serta kendalikan 9 slot Inventory Gudang.',
      quickRekap: 'Buka Rekap Deal',
      quickRundown: 'Susun Rundown',
      quickGudang: 'Inventory Gudang',
      quickBrief: 'Buat Decor Brief PDF',
      monthPulse: 'Ringkasan Bulan Aktif',
      totalRevenue: 'Total Omzet Bulan Ini',
      totalDeals: 'Total Deal Acara',
      lunasCount: 'Pembayaran Lunas',
      activeSlots: 'Slot Gudang Aktif',
      carouselTitle: 'Galeri Lookbook & Carousel',
      carouselDesc: 'Referensi tatanan meja musiman. Admin dapat memperbarui foto dan catatan komposisi secara langsung.',
      manageCarousel: 'Kelola Foto Carousel',
    },
    calendar: {
      kicker: 'Kalender Acara',
      title: 'Jadwal Dekor Bulanan',
      desc: 'Kalender fleksibel tanpa pembatasan zona—tampilkan seluruh acara dari berbagai venue dan buka Decor Brief PDF atau Rundown langsung dari tanggal acara.',
      todayBtn: 'Hari Ini',
      scheduledEvents: 'Acara Terjadwal',
      lunasEvents: 'Status Lunas',
      pendingBalance: 'Sisa Tagihan (Kurang)',
      noEventsDay: 'Belum ada jadwal dekor pada tanggal ini.',
      addDealForDate: 'Tambah Dealing untuk Tanggal Ini',
      openBriefPdf: 'Decor Brief PDF',
      openRundown: 'Rundown',
      openRekap: 'Lihat Rekap',
    },
    rekap: {
      kicker: 'Rekap Bulanan',
      title: 'REKAP DEAL DECOR',
      desc: 'Template resmi bulanan lengkap dengan warna nama Client sesuai Crew/Admin yang closing, highlight tanggal lintas bulan, serta Export .xlsx berformula otomatis.',
      addDeal: 'Tambah Dealing',
      exportXlsx: 'Export .xlsx',
      closerLegend: 'Warna Closer (Crew / Admin)',
      allClosers: 'Semua Closer',
      verifyDeal: 'Verifikasi',
      verified: 'Terverifikasi',
      columns: {
        no: 'No.',
        dealing: 'Dealing',
        client: 'Client',
        jenisDecor: 'Jenis Decor',
        tempat: 'Tempat',
        date: 'Date',
        total: 'Total',
        transfer: 'Transfer',
        kurang: 'Kurang',
        status: 'Status',
        charge: 'Charge',
      },
      totalLabel: 'TOTAL',
      crossMonthHint: 'Ungu = Tanggal acara di luar bulan dealing',
    },
    rundown: {
      kicker: 'Template Acara',
      title: 'RUNDOWN ACARA',
      desc: 'Format persis template Rundown magenta dengan subtitle waktu mulai, nomor sub-agenda opsional, dan Export .xlsx siap cetak.',
      selectEvent: 'Pilih Acara',
      newRundown: 'Rundown Baru',
      addRow: 'Tambah Baris',
      addSubRow: 'Tambah Sub-Baris (Tanpa No.)',
      exportXlsx: 'Export .xlsx',
      eventTitleLabel: 'Judul Banner Rundown',
      subtitleLabel: 'Catatan Waktu Mulai & Keterangan',
    },
    brief: {
      kicker: 'Dokumen Lapangan',
      title: 'Decor Brief & Export PDF',
      desc: 'Ringkasan arahan dekor per acara lengkap dengan palet warna, resep bunga, linen, catatan Crew, dan lampiran snapshot 3D Studio.',
      selectEvent: 'Pilih Acara',
      exportPdf: 'Export PDF',
      saveBrief: 'Simpan Decor Brief',
      paletteLabel: 'Palet Warna & Nuansa',
      floralLabel: 'Resep Bunga & Foliage',
      linenLabel: 'Spesifikasi Linen, Runner & Tableware',
      lightingLabel: 'Pencahayaan, Backdrop & Properti',
      crewNotesLabel: 'Instruksi Khusus Crew Lapangan',
      snapshotLabel: 'Lampiran Visual 3D Studio',
      attachFrom3d: 'Buka 3D Studio',
    },
    gudang: {
      kicker: 'Manajemen Stok',
      title: 'Inventory Gudang (9 Slot)',
      desc: 'Dirancang khusus untuk 9 kategori gudang utama beserta opsi tambah slot baru dan tambah barang di setiap slot dengan Export .xlsx multi-sheet.',
      exportXlsx: 'Export .xlsx Gudang',
      addSlot: 'Tambah Slot',
      addItem: 'Tambah Barang',
      searchPlaceholder: 'Cari barang, warna runner, atau kategori...',
      ringkasanTitle: '00_Ringkasan — Daftar Barang Gudang',
      standardBlockTitle: 'Perlengkapan Utama',
      textileBlockTitle: 'Runner & Taplak (Warna & Ukuran)',
    },
    admin: {
      kicker: 'Kendali Studio',
      title: 'Panel Admin, Closer & Access Token',
      desc: 'Atur hak akses Admin untuk anggota tim, ubah warna identitas closer Rekap, perbarui foto Carousel Lookbook, dan rotasi Access Token.',
      rosterTitle: 'Tim Closer & Hak Akses Admin',
      tokenTitle: 'Rotasi Access Token',
      carouselTitle: 'Manajer Foto Carousel Lookbook',
      addMember: 'Tambah Anggota',
      grantAdmin: 'Jadikan Admin',
      revokeAdmin: 'Turunkan ke Crew',
      rotateCrewToken: 'Access Token Crew Baru',
      rotateAdminToken: 'Access Token Admin Baru',
      newTokenPlaceholder: 'Masukkan token baru (case-sensitive)...',
      saveToken: 'Simpan Token',
    },
  },
  en: {
    nav: {
      home: 'Home',
      calendar: 'Calendar',
      brief: 'Decor Brief',
      rundown: 'Rundown',
      rekap: 'Rekap',
      gudang: 'Inventory',
      studio3d: '3D Studio',
      admin: 'Admin',
      more: 'More',
      signOut: 'Sign Out',
    },
    login: {
      eyebrow: 'Yabes Atelier · Operations Gate',
      headline: 'Enter the Decor Workspace.',
      subtitle:
        'Enter your Crew or Admin Access Token to open Calendar, Monthly Rekap, Rundown, Decor Brief, and Inventory Gudang.',
      nameLabel: 'Operator Name',
      namePlaceholder: 'e.g. Arya, Nadia, Siti',
      tokenLabel: 'Access Token',
      tokenPlaceholder: 'Enter Access Token (case-sensitive)',
      caseSensitiveHint: 'Token is strictly case-sensitive.',
      capsLockWarning: 'Caps Lock is on',
      submitToken: 'Enter with Access Token',
      verifying: 'Verifying token...',
      dividerOr: 'or sign in as Admin',
      googleAdminBtn: 'Sign in with Google (Admin)',
      googleChecking: 'Verifying Google account...',
      invalidToken: 'Invalid Access Token. Please check letter casing.',
      googleNotAdmin: 'This Google account does not have Admin privileges yet.',
    },
    home: {
      kicker: 'Yabes Atelier Operations',
      title: 'Decor Control Center, Monthly Rekap & Warehouse.',
      subtitle:
        'Manage zone-free event schedules, track Crew & Admin deals with closer color attribution, build Rundowns & Decor Brief PDFs, and run the 9-slot Inventory Gudang.',
      quickRekap: 'Open Rekap Deal',
      quickRundown: 'Edit Rundown',
      quickGudang: 'Inventory Gudang',
      quickBrief: 'Create Decor Brief PDF',
      monthPulse: 'Active Month Pulse',
      totalRevenue: 'Monthly Revenue',
      totalDeals: 'Booked Deals',
      lunasCount: 'Lunas Payments',
      activeSlots: 'Warehouse Slots',
      carouselTitle: 'Lookbook Carousel',
      carouselDesc: 'Seasonal table references. Admins can replace photos and styling specs directly.',
      manageCarousel: 'Manage Carousel Photos',
    },
    calendar: {
      kicker: 'Event Calendar',
      title: 'Monthly Decor Schedule',
      desc: 'Zone-free monthly view across any venue—open each event’s Decor Brief PDF, Rundown, or Monthly Rekap directly from the calendar.',
      todayBtn: 'Today',
      scheduledEvents: 'Scheduled Events',
      lunasEvents: 'Lunas Status',
      pendingBalance: 'Outstanding Balance',
      noEventsDay: 'No decor events scheduled on this date.',
      addDealForDate: 'Add Deal for This Date',
      openBriefPdf: 'Decor Brief PDF',
      openRundown: 'Rundown',
      openRekap: 'View Rekap',
    },
    rekap: {
      kicker: 'Monthly Ledger',
      title: 'REKAP DEAL DECOR',
      desc: 'Official monthly template with Crew/Admin closer colors on Client cells, violet cross-month Date cells, and formula-driven Export .xlsx.',
      addDeal: 'Add Dealing',
      exportXlsx: 'Export .xlsx',
      closerLegend: 'Closer Colors (Crew / Admin)',
      allClosers: 'All Closers',
      verifyDeal: 'Verify',
      verified: 'Verified',
      columns: {
        no: 'No.',
        dealing: 'Dealing',
        client: 'Client',
        jenisDecor: 'Jenis Decor',
        tempat: 'Tempat',
        date: 'Date',
        total: 'Total',
        transfer: 'Transfer',
        kurang: 'Kurang',
        status: 'Status',
        charge: 'Charge',
      },
      totalLabel: 'TOTAL',
      crossMonthHint: 'Violet = Event date falls outside dealing month',
    },
    rundown: {
      kicker: 'Event Schedule',
      title: 'EVENT RUNDOWN',
      desc: 'Matches the exact magenta Rundown template with start-time subtitle, optional blank-No. sub-rows, and styled Export .xlsx.',
      selectEvent: 'Select Event',
      newRundown: 'New Rundown',
      addRow: 'Add Row',
      addSubRow: 'Add Sub-Row (Blank No.)',
      exportXlsx: 'Export .xlsx',
      eventTitleLabel: 'Rundown Banner Title',
      subtitleLabel: 'Start Time & Flex Note',
    },
    brief: {
      kicker: 'Production Sheet',
      title: 'Decor Brief & Export PDF',
      desc: 'Per-event decor brief with color palette, floral recipe, linen specs, crew instructions, and attached 3D Studio snapshot.',
      selectEvent: 'Select Event',
      exportPdf: 'Export PDF',
      saveBrief: 'Save Decor Brief',
      paletteLabel: 'Palette & Mood Notes',
      floralLabel: 'Floral & Foliage Recipe',
      linenLabel: 'Linen, Runner & Tableware Spec',
      lightingLabel: 'Lighting, Backdrop & Props',
      crewNotesLabel: 'On-Site Crew Instructions',
      snapshotLabel: 'Attached 3D Studio Visual',
      attachFrom3d: 'Open 3D Studio',
    },
    gudang: {
      kicker: 'Warehouse Stockroom',
      title: 'Inventory Gudang (9 Slots)',
      desc: 'Built strictly around your 9 warehouse slots with options to add custom slots and items per slot plus multi-sheet Export .xlsx.',
      exportXlsx: 'Export .xlsx Gudang',
      addSlot: 'Add Slot',
      addItem: 'Add Item',
      searchPlaceholder: 'Search items, runner colors, or category...',
      ringkasanTitle: '00_Ringkasan — Warehouse Directory',
      standardBlockTitle: 'Core Equipment & Props',
      textileBlockTitle: 'Runner & Taplak (Colors & Sizes)',
    },
    admin: {
      kicker: 'Studio Governance',
      title: 'Admin, Closer Colors & Access Tokens',
      desc: 'Grant or revoke Admin privileges, assign Rekap closer colors, curate Lookbook Carousel photos, and rotate Crew/Admin tokens.',
      rosterTitle: 'Team Closers & Admin Privileges',
      tokenTitle: 'Access Token Rotation',
      carouselTitle: 'Lookbook Carousel Manager',
      addMember: 'Add Member',
      grantAdmin: 'Grant Admin',
      revokeAdmin: 'Set as Crew',
      rotateCrewToken: 'New Crew Access Token',
      rotateAdminToken: 'New Admin Access Token',
      newTokenPlaceholder: 'Enter new token (case-sensitive)...',
      saveToken: 'Save Token',
    },
  },
};
