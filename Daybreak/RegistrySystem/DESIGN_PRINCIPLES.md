# Design Principles

## Konteks Produk

RegistrySystem adalah konsol operasional untuk menyiapkan data pemilih, mendaftarkan TPS, mengelola konfigurasi, mencetak materi, dan memantau transaksi pemungutan suara. Penggunanya menjalankan pekerjaan administratif yang sensitif terhadap waktu dan kesalahan. Antarmuka harus membantu mereka bertindak dengan tepat, memahami dampak tindakan, dan memeriksa hasilnya.

Dokumen ini menjadi acuan untuk keputusan alur, konten, dan visual. Prinsip keamanan di sini adalah prinsip desain, bukan klaim bahwa implementasi saat ini telah memenuhi seluruh jaminan keamanan produksi.

## Prinsip

### 1. Dahulukan pekerjaan operasional

Susun halaman mengikuti tugas pengguna, bukan struktur internal kode atau teknologi. Tampilkan tindakan utama dan informasi yang diperlukan untuk menyelesaikan tugas; simpan detail teknis sekunder sampai dibutuhkan. Gunakan tabel dan ringkasan yang mudah dipindai untuk data operasional.

### 2. Buat status mudah dipercaya

Bedakan dengan jelas status draft, validasi, menunggu persetujuan, pemrosesan, berhasil, dan gagal. Jangan menyebut transaksi berhasil sebelum ada konfirmasi yang sesuai. Untuk operasi blockchain, tampilkan jaringan, waktu pembaruan, dan referensi transaksi saat tersedia. Status penting tidak boleh bergantung pada warna saja.

### 3. Jadikan keamanan bagian dari alur

Minta autentikasi yang sesuai sebelum tindakan berisiko, dan jelaskan tindakan apa yang sedang diotorisasi. Jangan menampilkan atau meminta rahasia yang tidak diperlukan di browser. Pertahankan batas keamanan yang disengaja, seperti pengelolaan private key melalui terminal lokal, serta beri peringatan yang spesifik dan dapat ditindaklanjuti.

### 4. Lindungi data pemilih

Kumpulkan dan tampilkan hanya data yang diperlukan untuk tugas saat ini. Samarkan pengenal sensitif pada tampilan yang tidak memerlukan nilai lengkap. Validasi data impor sebelum perubahan diterapkan; tampilkan jumlah data valid, data ditolak, dan alasan kesalahan tanpa membocorkan informasi pribadi secara berlebihan.

### 5. Jelaskan konsekuensi sebelum perubahan penting

Untuk tindakan yang sulit dibatalkan, tampilkan ringkasan objek dan dampaknya sebelum konfirmasi, misalnya lokasi TPS, jadwal, kapasitas pemilih, jaringan tujuan, atau jumlah data yang akan diproses. Bedakan tindakan berbahaya dari navigasi biasa dan hindari konfirmasi berulang untuk tindakan rutin.

### 6. Pilih default yang aman dan transparan

Gunakan nilai awal yang mengurangi risiko salah konfigurasi. Tandai dengan tegas lingkungan testnet, mainnet, dan mode eksperimental. Jangan menyembunyikan pilihan lingkungan atau membuat mode pengujian tampak seperti operasi nyata.

### 7. Bantu pengguna pulih dari kesalahan

Berikan validasi dekat dengan input dan sebutkan cara memperbaiki masalah. Pertahankan isian saat permintaan gagal jika aman dilakukan. Sediakan langkah berikutnya yang jelas untuk gangguan jaringan, penolakan autentikasi, atau transaksi yang tertunda; jangan mengubah kegagalan menjadi pesan sukses yang samar.

### 8. Konsisten dan inklusif lintas bahasa

Gunakan istilah yang sama untuk konsep yang sama di semua halaman dan bahasa. Terjemahkan status, peringatan, dan tindakan kritis secara utuh, bukan hanya label navigasi. Pastikan tata letak tetap terbaca untuk teks panjang dan bahasa dengan arah kanan-ke-kiri seperti Arab.

### 9. Gunakan visual untuk memperjelas makna

Jaga hierarki tipografi dan jarak agar halaman operasional mudah dipindai. Gunakan warna secara hemat dan konsisten untuk status atau tindakan; jangan mengandalkan dekorasi untuk membedakan informasi penting. Pertahankan kontras, fokus keyboard, label yang jelas, dan ukuran target interaksi yang nyaman.

### 10. Buat antarmuka tangguh di berbagai kondisi

Rancang keadaan memuat, kosong, gagal, dan data kedaluwarsa sebagai bagian dari halaman, bukan sebagai pengecualian. Pastikan tabel, formulir, dan tindakan utama tetap dapat digunakan pada layar kecil serta ketika koneksi atau layanan eksternal lambat.

## Panduan Penerapan

- Formulir: kelompokkan input menurut langkah kerja; tandai wajib, validasi, dan format yang diharapkan.
- Impor dan ekspor: tampilkan pratinjau atau ringkasan sebelum pengguna menerapkan perubahan.
- Tabel audit: utamakan waktu, status, identitas referensi, dan detail yang membantu investigasi; sediakan pencarian dan detail kesalahan.
- Keamanan: jangan menyajikan indikator visual sebagai bukti kriptografis. Nyatakan sumber dan batas status yang ditampilkan.
- Gerakan: gunakan animasi singkat hanya untuk membantu memahami perubahan keadaan; hormati preferensi pengurangan gerakan.
- Pengujian desain: periksa alur utama, tindakan berisiko, tampilan mobile, keyboard, bahasa terpanjang, dan semua keadaan memuat/kosong/gagal.

## Pertanyaan Sebelum Rilis

1. Apakah pengguna tahu apa yang perlu dilakukan dan apa dampaknya?
2. Apakah status yang ditampilkan sesuai dengan hasil yang benar-benar sudah diverifikasi?
3. Apakah data sensitif dan tindakan berisiko mendapatkan perlindungan yang tepat?
4. Apakah kegagalan memberi jalan pemulihan tanpa kehilangan konteks kerja?
5. Apakah alur tetap jelas pada bahasa, ukuran layar, dan kondisi jaringan yang berbeda?
