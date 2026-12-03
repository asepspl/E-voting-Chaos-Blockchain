export interface CandidateInput {
  firstName:   string;
  lastName:    string;
  description: string;
  photoIPFS:   string;
  cType:       number;
}

export interface Template {
  id: string;
  name: string;
  candidates: CandidateInput[];
}

export const DEFAULT_PRESETS: Template[] = [
  {
    id: "pemilu_serentak_2024",
    name: "Pemilu Serentak 2024 (5 Kertas Suara - Edisi Komplit)",
    candidates: [

      { firstName: "Anies Baswedan", lastName: "Muhaimin Iskandar", description: "Paslon Presiden & Wapres RI No. 01. Visi: Indonesia Adil Makmur untuk Semua.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco", cType: 0 },
      { firstName: "Prabowo Subianto", lastName: "Gibran Rakabuming Raka", description: "Paslon Presiden & Wapres RI No. 02. Visi: Bersama Indonesia Maju Menuju Indonesia Emas 2045.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucp", cType: 0 },
      { firstName: "Ganjar Pranowo", lastName: "Mahfud MD", description: "Paslon Presiden & Wapres RI No. 03. Visi: Gerak Cepat Mewujudkan Negara Maritim yang Adil dan Lestari.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucq", cType: 0 },

      { firstName: "Luluk Nur Hamidah", lastName: "(Caleg PKB - No. 1)", description: "Calon Legislatif DPR RI No. Urut 1 dari Partai Kebangkitan Bangsa (PKB).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucw", cType: 1 },
      { firstName: "Fadli Zon", lastName: "(Caleg Gerindra - No. 2)", description: "Calon Legislatif DPR RI No. Urut 2 dari Partai Gerakan Indonesia Raya (Gerindra).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udg", cType: 1 },
      { firstName: "Puan Maharani", lastName: "(Caleg PDI-P - No. 3)", description: "Calon Legislatif DPR RI No. Urut 3 dari Partai Demokrasi Indonesia Perjuangan (PDI-P).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udh", cType: 1 },
      { firstName: "Airin Rachmi Diany", lastName: "(Caleg Golkar - No. 4)", description: "Calon Legislatif DPR RI No. Urut 4 dari Partai Golongan Karya (Golkar).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucx", cType: 1 },
      { firstName: "Ahmad Sahroni", lastName: "(Caleg NasDem - No. 5)", description: "Calon Legislatif DPR RI No. Urut 5 dari Partai NasDem.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uda", cType: 1 },
      { firstName: "Said Iqbal", lastName: "(Caleg Buruh - No. 6)", description: "Calon Legislatif DPR RI No. Urut 6 dari Partai Buruh.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udm", cType: 1 },
      { firstName: "Anis Matta", lastName: "(Caleg Gelora - No. 7)", description: "Calon Legislatif DPR RI No. Urut 7 dari Partai Gelombang Rakyat Indonesia (Gelora).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udn", cType: 1 },
      { firstName: "Hidayat Nur Wahid", lastName: "(Caleg PKS - No. 8)", description: "Calon Legislatif DPR RI No. Urut 8 dari Partai Keadilan Sejahtera (PKS).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udb", cType: 1 },
      { firstName: "Anas Urbaningrum", lastName: "(Caleg PKN - No. 9)", description: "Calon Legislatif DPR RI No. Urut 9 dari Partai Kebangkitan Nusantara (PKN).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udo", cType: 1 },
      { firstName: "Oesman Sapta Odang", lastName: "(Caleg Hanura - No. 10)", description: "Calon Legislatif DPR RI No. Urut 10 dari Partai Hati Nurani Rakyat (Hanura).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udp", cType: 1 },
      { firstName: "Ahmad Ridha Sabana", lastName: "(Caleg Garuda - No. 11)", description: "Calon Legislatif DPR RI No. Urut 11 dari Partai Garda Republik Indonesia (Garuda).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udq", cType: 1 },
      { firstName: "Eko Hendro Purnomo", lastName: "(Caleg PAN - No. 12)", description: "Calon Legislatif DPR RI No. Urut 12 dari Partai Amanat Nasional (PAN).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udr", cType: 1 },
      { firstName: "Yusril Ihza Mahendra", lastName: "(Caleg PBB - No. 13)", description: "Calon Legislatif DPR RI No. Urut 13 dari Partai Bulan Bintang (PBB).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uds", cType: 1 },
      { firstName: "Agus H. Yudhoyono", lastName: "(Caleg Demokrat - No. 14)", description: "Calon Legislatif DPR RI No. Urut 14 dari Partai Demokrat.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udt", cType: 1 },
      { firstName: "Kaesang Pangarep", lastName: "(Caleg PSI - No. 15)", description: "Calon Legislatif DPR RI No. Urut 15 dari Partai Solidaritas Indonesia (PSI).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udu", cType: 1 },
      { firstName: "Hary Tanoesoedibjo", lastName: "(Caleg Perindo - No. 16)", description: "Calon Legislatif DPR RI No. Urut 16 dari Partai Perindo.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udv", cType: 1 },
      { firstName: "Sandiaga Uno", lastName: "(Caleg PPP - No. 17)", description: "Calon Legislatif DPR RI No. Urut 17 dari Partai Persatuan Pembangunan (PPP).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udw", cType: 1 },
      { firstName: "Amien Rais", lastName: "(Caleg Ummat - No. 24)", description: "Calon Legislatif DPR RI No. Urut 24 dari Partai Ummat.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udx", cType: 1 },

      { firstName: "[Coblos Partai] PKB", lastName: "(No. 1)", description: "Pilihan suara murni untuk Partai Kebangkitan Bangsa (PKB).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucz", cType: 1 },
      { firstName: "[Coblos Partai] Gerindra", lastName: "(No. 2)", description: "Pilihan suara murni untuk Partai Gerakan Indonesia Raya (Gerindra).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucy", cType: 1 },
      { firstName: "[Coblos Partai] PDI-P", lastName: "(No. 3)", description: "Pilihan suara murni untuk Partai Demokrasi Indonesia Perjuangan (PDI-P).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucw", cType: 1 },
      { firstName: "[Coblos Partai] Golkar", lastName: "(No. 4)", description: "Pilihan suara murni untuk Partai Golongan Karya (Golkar).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucx", cType: 1 },
      { firstName: "[Coblos Partai] NasDem", lastName: "(No. 5)", description: "Pilihan suara murni untuk Partai NasDem.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uda", cType: 1 },
      { firstName: "[Coblos Partai] Buruh", lastName: "(No. 6)", description: "Pilihan suara murni untuk Partai Buruh.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udm", cType: 1 },
      { firstName: "[Coblos Partai] Gelora", lastName: "(No. 7)", description: "Pilihan suara murni untuk Partai Gelombang Rakyat Indonesia (Gelora).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udn", cType: 1 },
      { firstName: "[Coblos Partai] PKS", lastName: "(No. 8)", description: "Pilihan suara murni untuk Partai Keadilan Sejahtera (PKS).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udb", cType: 1 },
      { firstName: "[Coblos Partai] PKN", lastName: "(No. 9)", description: "Pilihan suara murni untuk Partai Kebangkitan Nusantara (PKN).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udo", cType: 1 },
      { firstName: "[Coblos Partai] Hanura", lastName: "(No. 10)", description: "Pilihan suara murni untuk Partai Hati Nurani Rakyat (Hanura).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udp", cType: 1 },
      { firstName: "[Coblos Partai] Garuda", lastName: "(No. 11)", description: "Pilihan suara murni untuk Partai Garda Republik Indonesia (Garuda).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udq", cType: 1 },
      { firstName: "[Coblos Partai] PAN", lastName: "(No. 12)", description: "Pilihan suara murni untuk Partai Amanat Nasional (PAN).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udr", cType: 1 },
      { firstName: "[Coblos Partai] PBB", lastName: "(No. 13)", description: "Pilihan suara murni untuk Partai Bulan Bintang (PBB).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uds", cType: 1 },
      { firstName: "[Coblos Partai] Demokrat", lastName: "(No. 14)", description: "Pilihan suara murni untuk Partai Demokrat.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udt", cType: 1 },
      { firstName: "[Coblos Partai] PSI", lastName: "(No. 15)", description: "Pilihan suara murni untuk Partai Solidaritas Indonesia (PSI).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udu", cType: 1 },
      { firstName: "[Coblos Partai] Perindo", lastName: "(No. 16)", description: "Pilihan suara murni untuk Partai Perindo.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udv", cType: 1 },
      { firstName: "[Coblos Partai] PPP", lastName: "(No. 17)", description: "Pilihan suara murni untuk Partai Persatuan Pembangunan (PPP).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udw", cType: 1 },
      { firstName: "[Coblos Partai] Ummat", lastName: "(No. 24)", description: "Pilihan suara murni untuk Partai Ummat.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udx", cType: 1 },

      { firstName: "Alfiansyah Komeng", lastName: "(Dapil Jawa Barat)", description: "Calon Anggota DPD RI Dapil Jabar No. 10. Visi: Seni budaya Jabar mendunia, Spontan Uhuy!", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udi", cType: 2 },
      { firstName: "Jihan Fahira", lastName: "(Dapil Jawa Barat)", description: "Calon Anggota DPD RI Dapil Jabar No. 12. Visi: Perlindungan hak perempuan dan anak.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udj", cType: 2 },
      { firstName: "Aanya Rina Casmayanti", lastName: "(Dapil Jawa Barat)", description: "Calon Anggota DPD RI Dapil Jabar No. 11. Visi: Kemandirian ekonomi kreatif daerah.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udy", cType: 2 },

      { firstName: "Ima Mahdiah", lastName: "(PDI-P)", description: "Caleg DPRD Provinsi DKI Jakarta Dapil 10. Visi: Kartu Jakarta Pintar tepat sasaran.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udk", cType: 3 },
      { firstName: "Merry Hotma", lastName: "(PDI-P)", description: "Caleg DPRD Provinsi DKI Jakarta Dapil 9. Visi: Peningkatan puskesmas kelurahan.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udl", cType: 3 },

      { firstName: "H. M. Yusuf", lastName: "(Golkar)", description: "Caleg DPRD Kota Tasikmalaya Dapil IV. Visi: Pembangunan jalan pemukiman dan penerangan jalan.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udm", cType: 4 },
      { firstName: "Yadi Mulyadi", lastName: "(Golkar)", description: "Caleg DPRD Kota Tasikmalaya Dapil III. Visi: Pemberdayaan warung tradisional dan pasar rakyat.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udn", cType: 4 }
    ]
  },
  {
    id: "pres_2024",
    name: "Pemilu Presiden 2024 (Pilpres)",
    candidates: [
      { firstName: "Anies Baswedan", lastName: "Muhaimin Iskandar", description: "Pasangan Calon Presiden & Wakil Presiden RI Nomor Urut 01. Visi: Indonesia Adil Makmur untuk Semua.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco", cType: 0 },
      { firstName: "Prabowo Subianto", lastName: "Gibran Rakabuming Raka", description: "Pasangan Calon Presiden & Wakil Presiden RI Nomor Urut 02. Visi: Bersama Indonesia Maju Menuju Indonesia Emas 2045.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucp", cType: 0 },
      { firstName: "Ganjar Pranowo", lastName: "Mahfud MD", description: "Pasangan Calon Presiden & Wakil Presiden RI Nomor Urut 03. Visi: Gerak Cepat Mewujudkan Negara Maritim yang Adil dan Lestari.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucq", cType: 0 }
    ]
  },
  {
    id: "pres_2019",
    name: "Pemilu Presiden 2019 (Pilpres)",
    candidates: [
      { firstName: "Joko Widodo", lastName: "Ma'ruf Amin", description: "Pasangan Calon Presiden & Wakil Presiden RI Nomor Urut 01. Visi: Indonesia Maju yang Berdaulat, Mandiri, dan Berkepribadian.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucr", cType: 0 },
      { firstName: "Prabowo Subianto", lastName: "Sandiaga Uno", description: "Pasangan Calon Presiden & Wakil Presiden RI Nomor Urut 02. Visi: Terwujudnya Bangsa dan Negara Republik Indonesia yang Adil, Makmur, Sejahtera, Bermartabat.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucs", cType: 0 }
    ]
  },
  {
    id: "pilgub_dki_2017",
    name: "Pilkada DKI Jakarta 2017 (Pilgub)",
    candidates: [
      { firstName: "Agus Harimurti Yudhoyono", lastName: "Sylviana Murni", description: "Pasangan Calon Gubernur & Wakil Gubernur DKI Jakarta Nomor Urut 1. Jakarta untuk Rakyat: Aman, Adil, Sejahtera.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uct", cType: 0 },
      { firstName: "Basuki Tjahaja Purnama", lastName: "Djarot Saiful Hidayat", description: "Pasangan Calon Gubernur & Wakil Gubernur DKI Jakarta Nomor Urut 2. Jakarta Bersih, Maju, Melayani.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucu", cType: 0 },
      { firstName: "Anies Baswedan", lastName: "Sandiaga Uno", description: "Pasangan Calon Gubernur & Wakil Gubernur DKI Jakarta Nomor Urut 3. Maju Kotanya, Bahagia Warganya.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucv", cType: 0 }
    ]
  },
  {
    id: "pileg_2024",
    name: "Pemilu Legislatif 2024 (Partai)",
    candidates: [
      { firstName: "PDI Perjuangan", lastName: "", description: "Partai Demokrasi Indonesia Perjuangan. Nomor Urut 3. Kebenaran, Keadilan, Kerakyatan.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucw", cType: 2 },
      { firstName: "Partai Golkar", lastName: "", description: "Partai Golongan Karya. Nomor Urut 4. Karya Kekaryaan untuk Indonesia Sejahtera.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucx", cType: 2 },
      { firstName: "Partai Gerindra", lastName: "", description: "Partai Gerakan Indonesia Raya. Nomor Urut 2. Indonesia Adil Makmur dan Berdaulat.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucy", cType: 2 },
      { firstName: "Partai Kebangkitan Bangsa", lastName: "", description: "Partai Kebangkitan Bangsa (PKB). Nomor Urut 1. Peduli Rakyat, Solusi Bangsa.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ucz", cType: 2 },
      { firstName: "Partai NasDem", lastName: "", description: "Partai NasDem. Nomor Urut 5. Gerakan Perubahan Restorasi Indonesia.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uda", cType: 2 },
      { firstName: "Partai Keadilan Sejahtera", lastName: "", description: "Partai Keadilan Sejahtera (PKS). Nomor Urut 8. Adil Sejahtera, Melayani Rakyat.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udb", cType: 2 }
    ]
  },
  {
    id: "pilgub_jabar_2018",
    name: "Pilkada Jawa Barat 2018 (Pilgub)",
    candidates: [
      { firstName: "Ridwan Kamil", lastName: "Uu Ruzhanul Ulum", description: "Pasangan Calon Gubernur & Wakil Gubernur Jabar Nomor Urut 1. Jabar Juara Lahir Batin dengan Kolaborasi dan Inovasi.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udc", cType: 0 },
      { firstName: "Tubagus Hasanuddin", lastName: "Anton Charliyan", description: "Pasangan Calon Gubernur & Wakil Gubernur Jabar Nomor Urut 2. Jabar Hasanah (Amanah, Sejahtera, Harmonis).", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udd", cType: 0 },
      { firstName: "Sudrajat", lastName: "Ahmad Syaikhu", description: "Pasangan Calon Gubernur & Wakil Gubernur Jabar Nomor Urut 3. Jabar Asyik: Sejahtera, Berkarakter, Agamis.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6ide", cType: 0 },
      { firstName: "Deddy Mizwar", lastName: "Dedi Mulyadi", description: "Pasangan Calon Gubernur & Wakil Gubernur Jabar Nomor Urut 4. Jabar Sejahtera, Adil, dan Makmur.", photoIPFS: "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6udf", cType: 0 }
    ]
  }
];
