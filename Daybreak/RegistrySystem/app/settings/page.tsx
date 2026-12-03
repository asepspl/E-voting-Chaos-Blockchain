"use client";

import { useReadContract, useActiveAccount } from 'thirdweb/react';
import { votingContract } from '@/constants/contract';
import { readContract } from "thirdweb";

import { useState, useEffect } from 'react';
import { Save, CheckCircle, AlertTriangle, Printer, LockKeyhole, KeyRound, Terminal, Loader2, Database, Trash2, Globe, MapPin, Upload, Calendar, RefreshCw, Shield } from 'lucide-react';
import SidebarLayout from "@/components/SidebarLayout";
import { useLanguage } from "@/components/LanguageProvider";
import { useGlobalTheme } from "@/components/ThemeProvider";
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'framer-motion';

// Sidebar & UI label translations for all supported languages
const sidebarLabels: Record<string, Record<string, string>> = {
  id: {
    catGeneral: 'Pengaturan Umum', catSecurity: 'Keamanan', catData: 'Data', catExperimental: 'Eksperimental',
    logoLabel: 'Logo KPU', logoHint: 'Format: PNG, SVG, JPG. Ganti /public/kpu-logo.png di server.',
    uploadBtn: 'Upload Logo', previewLabel: 'Pratinjau Kartu', previewTag: 'Pratinjau Barcode',
    warnHeader: 'Peringatan :',
    otpVerify: 'Verifikasi', otpCancel: 'Batal',
  },
  en: {
    catGeneral: 'General Settings', catSecurity: 'Security', catData: 'Data', catExperimental: 'Experimental',
    logoLabel: 'KPU Logo', logoHint: 'Format: PNG, SVG, JPG. Replace /public/kpu-logo.png to persist on server.',
    uploadBtn: 'Upload Logo', previewLabel: 'Card Preview', previewTag: 'Barcode Card Preview',
    warnHeader: 'Warnings:',
    otpVerify: 'Verify', otpCancel: 'Cancel',
  },
  ms: {
    catGeneral: 'Tetapan Umum', catSecurity: 'Keselamatan', catData: 'Data', catExperimental: 'Eksperimental',
    logoLabel: 'Logo KPU', logoHint: 'Format: PNG, SVG, JPG. Gantikan /public/kpu-logo.png di pelayan.',
    uploadBtn: 'Muat Naik Logo', previewLabel: 'Pratonton Kad', previewTag: 'Pratonton Kad Barcode',
    warnHeader: 'Amaran:',
    otpVerify: 'Sahkan', otpCancel: 'Batal',
  },
  ko: {
    catGeneral: '일반 설정', catSecurity: '보안', catData: '데이터', catExperimental: '실험적',
    logoLabel: 'KPU 로고', logoHint: '형식: PNG, SVG, JPG. 서버에 저장하려면 /public/kpu-logo.png 교체.',
    uploadBtn: '로고 업로드', previewLabel: '카드 미리보기', previewTag: '바코드 카드 미리보기',
    warnHeader: '경고:',
    otpVerify: '확인', otpCancel: '취소',
  },
  zh: {
    catGeneral: '常规设置', catSecurity: '安全', catData: '数据', catExperimental: '实验性',
    logoLabel: 'KPU 徽标', logoHint: '格式：PNG、SVG、JPG。永久保存请替换服务器上的 /public/kpu-logo.png。',
    uploadBtn: '上传徽标', previewLabel: '卡片预览', previewTag: '条形码卡片预览',
    warnHeader: '警告：',
    otpVerify: '验证', otpCancel: '取消',
  },
  ar: {
    catGeneral: 'الإعدادات العامة', catSecurity: 'الأمان', catData: 'البيانات', catExperimental: 'تجريبي',
    logoLabel: 'شعار KPU', logoHint: 'الصيغ: PNG، SVG، JPG. استبدل /public/kpu-logo.png على الخادم.',
    uploadBtn: 'رفع الشعار', previewLabel: 'معاينة البطاقة', previewTag: 'معاينة بطاقة الباركود',
    warnHeader: 'تحذيرات:',
    otpVerify: 'تحقق', otpCancel: 'إلغاء',
  },
};

const getSL = (language: string) => sidebarLabels[language] || sidebarLabels.en;

interface BarcodeSettings {
  headerText: string;
  warning1: string;
  warning2: string;
  warning3: string;
}

const localTranslations = {
  id: {
    categoryTitle: "KATEGORI PENGATURAN",
    tabBarcode: "Barcode TPS",
    tab2fa: "Authenticator (2FA)",
    tabPrivateKey: "Credential Private Key",
    authTitle: "Authenticator (2FA)",
    authDesc: "Tambahkan otorisasi keamanan tambahan saat mengirim transaksi pendaftaran TPS ke blockchain menggunakan 6-digit OTP Google Authenticator.",
    authLoading: "Memuat status keamanan...",
    authEnableBtn: "Aktifkan Google Authenticator",
    authStepTitle: "Langkah Setup Google Authenticator:",
    authStep1: "Buka aplikasi Google Authenticator di smartphone Anda.",
    authStep2: "Ketuk tombol + lalu pilih Scan a QR Code, arahkan kamera ke QR Code di bawah:",
    authBackupKey: "Kunci Cadangan (Manual Entry):",
    authStep3: "Masukkan kode 6-digit yang dihasilkan Google Authenticator untuk memverifikasi:",
    authOtpPlaceholder: "Contoh: 123456",
    authVerifyBtn: "Aktifkan",
    authCancelBtn: "Batal",
    authStatusActive: "Google Authenticator Aktif",
    authActiveDesc: "Setiap transaksi pendaftaran TPS ke blockchain saat ini memerlukan konfirmasi kode OTP Google Authenticator.",
    authOtpCurrentPlaceholder: "Kode OTP saat ini",
    authDisableBtn: "Nonaktifkan",
    pkTitle: "Credential Private Key",
    pkDesc: "Configure the Relayer Private Key for decentralized vote submission to the Blockchain server",
    pkWarningTitle: "Peringatan Keamanan Kritis",
    pkWarningDesc: "Demi mencegah pencurian kunci privat bilik suara dari serangan browser sniffer atau malware, pengubahan Kunci Privat harus dilakukan secara fisik langsung pada terminal lokal mesin server Bilik Suara (Physical Presence). Kunci privat bilik tidak boleh dimasukkan via form web UI browser.",
    pkStatusTitle: "Status Kunci Privat Bilik Suara:",
    pkStatusInstalled: "Kunci Privat Relayer Bilik Suara Terpasang secara Aman di CredentialSystem/.env",
    pkCurrentKey: "Kunci saat ini:",
    pkBtnLoading: "Membuka Terminal...",
    pkBtnLaunch: "Buka CLI Konfigurasi Kunci",
    authCodeRequired: "Masukkan kode OTP 6-digit.",
    authSetupFailed: "Gagal memulai setup 2FA.",
    authCodeMismatch: "Kode OTP tidak cocok.",
    authSuccessEnabled: "Google Authenticator (2FA) berhasil diaktifkan!",
    authSuccessDisabled: "Google Authenticator (2FA) berhasil dinonaktifkan.",
    cliSuccessLaunch: "CLI Konfigurasi Kunci telah berhasil diluncurkan di mesin server.",
    cliFailLaunch: "Gagal meluncurkan CLI.",
    cliErrorLaunch: "Terjadi kesalahan saat meluncurkan CLI.",
    tabMasterKey: "Master Key Authority",
    mkaTitle: "Master Key Authority",
    mkaDesc: "ML-DSA-65 Post-Quantum — Mengelola master keypair untuk penandatanganan Verifiable Credential voter.",
    mkaWarningTitle: "Generate Key Hanya via CLI",
    mkaWarningDesc: "Demi keamanan, generate dan rotasi master key hanya dilakukan via CLI di server produksi (SSH). Kunci tidak pernah melewati browser.",
    mkaStatusTitle: "Status Master Keypair",
    mkaStatusInstalled: "Master Keypair ML-DSA-65 terkonfigurasi di RegistrySystem/.env",
    mkaCurrentKey: "Master Public Key: (tersimpan di .env — lihat CLI untuk nilai lengkap)",
    mkaBtnLaunch: "Launch CLI ZK-DID",
    mkaBtnReload: "Terapkan Kunci Baru (Tanpa Restart)"
  },
  en: {
    categoryTitle: "SETTINGS CATEGORY",
    tabBarcode: "TPS Barcode",
    tab2fa: "Authenticator (2FA)",
    tabPrivateKey: "Credential Private Key",
    authTitle: "Authenticator (2FA)",
    authDesc: "Add additional security authorization when sending TPS registration transactions to the blockchain using a 6-digit Google Authenticator OTP.",
    authLoading: "Loading security status...",
    authEnableBtn: "Enable Google Authenticator",
    authStepTitle: "Google Authenticator Setup Steps:",
    authStep1: "Open the Google Authenticator app on your smartphone.",
    authStep2: "Tap the + button then select Scan a QR Code, point your camera at the QR Code below:",
    authBackupKey: "Backup Key (Manual Entry):",
    authStep3: "Enter the 6-digit code generated by Google Authenticator to verify:",
    authOtpPlaceholder: "Example: 123456",
    authVerifyBtn: "Enable",
    authCancelBtn: "Cancel",
    authStatusActive: "Google Authenticator Active",
    authActiveDesc: "Each TPS registration transaction to the blockchain currently requires Google Authenticator OTP code confirmation.",
    authOtpCurrentPlaceholder: "Current OTP Code",
    authDisableBtn: "Disable",
    pkTitle: "Credential Private Key",
    pkDesc: "Configure the Relayer Private Key for decentralized vote submission to the Blockchain server",
    pkWarningTitle: "Critical Security Warning",
    pkWarningDesc: "To prevent booth private key theft from browser sniffing attacks or malware, the Private Key must be modified securely directly on the local terminal of the voting booth machine (Physical Presence). Never enter the booth private key directly through the browser web UI.",
    pkStatusTitle: "Booth Private Key Status:",
    pkStatusInstalled: "Booth Private Key securely installed in CredentialSystem/.env",
    pkCurrentKey: "Current Key:",
    pkBtnLoading: "Opening Terminal...",
    pkBtnLaunch: "Open Key Configuration CLI",
    authCodeRequired: "Enter the 6-digit OTP code.",
    authSetupFailed: "Failed to initiate 2FA setup.",
    authCodeMismatch: "OTP code does not match.",
    authSuccessEnabled: "Google Authenticator (2FA) successfully enabled!",
    authSuccessDisabled: "Google Authenticator (2FA) successfully disabled.",
    cliSuccessLaunch: "Key Configuration CLI has been successfully launched on the server machine.",
    cliFailLaunch: "Failed to launch CLI.",
    cliErrorLaunch: "An error occurred while launching the CLI.",
    tabMasterKey: "Master Key Authority",
    mkaTitle: "Master Key Authority",
    mkaDesc: "ML-DSA-65 Post-Quantum — Manage master keypair for signing voter Verifiable Credentials.",
    mkaWarningTitle: "Generate Key via CLI Only",
    mkaWarningDesc: "For security, generating and rotating the master key is only done via CLI on the production server (SSH). The key never passes through the browser.",
    mkaStatusTitle: "Master Keypair Status",
    mkaStatusInstalled: "Master Keypair ML-DSA-65 configured in RegistrySystem/.env",
    mkaCurrentKey: "Master Public Key: (saved in .env — see CLI for full value)",
    mkaBtnLaunch: "Launch CLI ZK-DID",
    mkaBtnReload: "Apply New Key (No Restart)"
  },
  ms: {
    categoryTitle: "KATEGORI TETAPAN",
    tabBarcode: "Barcode TPS",
    tab2fa: "Authenticator (2FA)",
    tabPrivateKey: "Credential Private Key",
    authTitle: "Authenticator (2FA)",
    authDesc: "Tambah pengesahan keselamatan tambahan semasa menghantar transaksi pendaftaran TPS ke rantaian blok menggunakan 6-digit OTP Google Authenticator.",
    authLoading: "Memuatkan status keselamatan...",
    authEnableBtn: "Aktifkan Google Authenticator",
    authStepTitle: "Langkah Tetapan Google Authenticator:",
    authStep1: "Buka aplikasi Google Authenticator pada telefon pintar anda.",
    authStep2: "Ketik butang + kemudian pilih Imbas Kod QR, halakan kamera anda pada Kod QR di bawah:",
    authBackupKey: "Kunci Sandaran (Kemasukan Manual):",
    authStep3: "Masukkan kod 6-digit yang dihasilkan oleh Google Authenticator untuk mengesahkan:",
    authOtpPlaceholder: "Contoh: 123456",
    authVerifyBtn: "Aktifkan",
    authCancelBtn: "Batal",
    authStatusActive: "Google Authenticator Aktif",
    authActiveDesc: "Setiap transaksi pendaftaran TPS ke rantaian blok kini memerlukan pengesahan kod OTP Google Authenticator.",
    authOtpCurrentPlaceholder: "Kod OTP Semasa",
    authDisableBtn: "Nyahaktifkan",
    pkTitle: "Credential Private Key",
    pkDesc: "Configure the Relayer Private Key for decentralized vote submission to the Blockchain server",
    pkWarningTitle: "Amaran Keselamatan Kritikal",
    pkWarningDesc: "Bagi mencegah kecurian kunci peribadi bilik suara daripada serangan sniffer pelayar atau malware, pertukaran Kunci Peribadi mesti dilakukan secara fizikal langsung pada terminal tempatan mesin bilik suara (Kehadiran Fizikal). Kunci peribadi bilik tidak boleh dimasukkan melalui UI web pelayar.",
    pkStatusTitle: "Status Kunci Peribadi Bilik Suara:",
    pkStatusInstalled: "Kunci Peribadi Bilik Suara dipasang dengan selamat di CredentialSystem/.env",
    pkCurrentKey: "Kunci Semasa:",
    pkBtnLoading: "Membuka Terminal...",
    pkBtnLaunch: "Buka CLI Konfigurasi Kunci",
    authCodeRequired: "Masukkan kod OTP 6-digit.",
    authSetupFailed: "Gagal memulakan persediaan 2FA.",
    authCodeMismatch: "Kod OTP tidak sepadan.",
    authSuccessEnabled: "Google Authenticator (2FA) berjaya diaktifkan!",
    authSuccessDisabled: "Google Authenticator (2FA) berjaya dinyahaktifkan.",
    cliSuccessLaunch: "CLI Konfigurasi Kunci telah berjaya dilancarkan pada mesin pelayan.",
    cliFailLaunch: "Gagal melancarkan CLI.",
    cliErrorLaunch: "Ralat berlaku semasa melancarkan CLI.",
    tabMasterKey: "Master Key Authority",
    mkaTitle: "Master Key Authority",
    mkaDesc: "ML-DSA-65 Post-Quantum — Mengurus master keypair untuk menandatangani Verifiable Credential pengundi.",
    mkaWarningTitle: "Jana Kunci Melalui CLI Sahaja",
    mkaWarningDesc: "Demi keselamatan, menjana dan memutar kunci induk hanya dilakukan melalui CLI pada pelayan pengeluaran (SSH). Kunci tidak pernah melalui pelayar.",
    mkaStatusTitle: "Status Master Keypair",
    mkaStatusInstalled: "Master Keypair ML-DSA-65 dikonfigurasikan di RegistrySystem/.env",
    mkaCurrentKey: "Master Public Key: (disimpan di .env — lihat CLI untuk nilai penuh)",
    mkaBtnLaunch: "Lancar CLI ZK-DID",
    mkaBtnReload: "Terapkan Kunci Baru (Tanpa Restart)"
  },
  ko: {
    categoryTitle: "설정 카테고리",
    tabBarcode: "TPS 바코드",
    tab2fa: "인증기 (2FA)",
    tabPrivateKey: "Credential Private Key",
    authTitle: "인증기 (2FA)",
    authDesc: "6자리 Google OTP를 사용하여 블록체인으로 TPS 등록 트랜잭션을 전송할 때 추가적인 보안 인증을 적용합니다.",
    authLoading: "보안 상태 불러오는 중...",
    authEnableBtn: "Google OTP 활성화",
    authStepTitle: "Google OTP 설정 단계:",
    authStep1: "스마트폰에서 Google OTP 앱을 엽니다.",
    authStep2: "+ 버튼을 누른 다음 QR 코드 스캔을 선택하고 아래 QR 코드를 카메라로 가리킵니다.",
    authBackupKey: "백업 키 (수동 입력):",
    authStep3: "인증을 위해 Google OTP에서 생성된 6자리 코드를 입력하세요:",
    authOtpPlaceholder: "예: 123456",
    authVerifyBtn: "활성화",
    authCancelBtn: "취소",
    authStatusActive: "Google OTP 활성화됨",
    authActiveDesc: "현재 블록체인으로의 모든 TPS 등록 트랜잭션은 Google OTP 코드 확인이 필요합니다.",
    authOtpCurrentPlaceholder: "현재 OTP 코드",
    authDisableBtn: "비활성화",
    pkTitle: "Credential Private Key",
    pkDesc: "Configure the Relayer Private Key for decentralized vote submission to the Blockchain server",
    pkWarningTitle: "경고: 심각한 보안 위험",
    pkWarningDesc: "브라우저 해킹이나 악성코드로 인한 투표소 개인 키 유출을 방지하기 위해, 개인 키는 투표소 장비의 로컬 터미널(실물 접속)에서 직접 안전하게 수정해야 합니다. 브라우저 웹 UI를 통해 개인 키를 직접 입력하지 마십시오.",
    pkStatusTitle: "투표소 개인 키 상태:",
    pkStatusInstalled: "투표소 개인 키가 CredentialSystem/.env 파일에 안전하게 설치되었습니다.",
    pkCurrentKey: "현재 키:",
    pkBtnLoading: "터미널 여는 중...",
    pkBtnLaunch: "키 구성 CLI 열기",
    authCodeRequired: "6자리 OTP 코드를 입력하세요.",
    authSetupFailed: "2FA 설정을 시작하지 못했습니다.",
    authCodeMismatch: "OTP 코드가 일치하지 않습니다.",
    authSuccessEnabled: "Google OTP(2FA)가 성공적으로 활성화되었습니다!",
    authSuccessDisabled: "Google OTP(2FA)가 성공적으로 비활성화되었습니다.",
    cliSuccessLaunch: "서버 장비에서 키 구성 CLI가 성공적으로 실행되었습니다.",
    cliFailLaunch: "CLI를 시작하지 못했습니다.",
    cliErrorLaunch: "CLI를 시작하는 동안 오류가 발생했습니다.",
    tabMasterKey: "마스터 키 권한 (MKA)",
    mkaTitle: "마스터 키 권한 (Master Key Authority)",
    mkaDesc: "ML-DSA-65 포스트-양자 — 유권자 Verifiable Credential 서명을 위한 마스터 키 쌍을 관리합니다.",
    mkaWarningTitle: "CLI를 통해서만 키 생성 가능",
    mkaWarningDesc: "보안을 위해 마스터 키 생성 및 로테이션은 운영 서버(SSH)의 CLI를 통해서만 수행됩니다. 키는 브라우저를 거치지 않습니다.",
    mkaStatusTitle: "마스터 키 쌍 상태",
    mkaStatusInstalled: "RegistrySystem/.env 파일에 ML-DSA-65 마스터 키 쌍이 구성되었습니다.",
    mkaCurrentKey: "마스터 공개 키: (.env에 저장됨 — 전체 값은 CLI 참조)",
    mkaBtnLaunch: "ZK-DID CLI 실행",
    mkaBtnReload: "새 키 적용 (재시작 없음)"
  },
  zh: {
    categoryTitle: "设置类别",
    tabBarcode: "TPS 条形码",
    tab2fa: "身份验证器 (2FA)",
    tabPrivateKey: "Credential Private Key",
    authTitle: "身份验证器 (2FA)",
    authDesc: "在使用 6 位谷歌身份验证器 (Google Authenticator) OTP 向区块链发送 TPS 注册交易时，添加额外的安全授权。",
    authLoading: "正在加载安全状态...",
    authEnableBtn: "启用谷歌身份验证器",
    authStepTitle: "谷歌身份验证器设置步骤：",
    authStep1: "在智能手机上打开 Google Authenticator 应用程序。",
    authStep2: "点击 + 按钮，然后选择扫描二维码，将摄像头对准下方的二维码：",
    authBackupKey: "备份密钥 (手动输入)：",
    authStep3: "输入谷歌身份验证器生成的 6 位代码以进行验证：",
    authOtpPlaceholder: "示例：123456",
    authVerifyBtn: "启用",
    authCancelBtn: "取消",
    authStatusActive: "谷歌身份验证器已启用",
    authActiveDesc: "目前向区块链发送的每个 TPS 注册交易都需要谷歌身份验证器 OTP 代码确认。",
    authOtpCurrentPlaceholder: "当前 OTP 代码",
    authDisableBtn: "停用",
    pkTitle: "Credential Private Key",
    pkDesc: "Configure the Relayer Private Key for decentralized vote submission to the Blockchain server",
    pkWarningTitle: "关键安全警告",
    pkWarningDesc: "为防止投票箱私钥被浏览器嗅探或恶意软件窃取，私钥修改必须在投票箱本机的本地终端上安全地进行（物理存在）。切勿通过浏览器 Web UI 直接输入投票箱私钥。",
    pkStatusTitle: "投票箱私钥 status：",
    pkStatusInstalled: "投票箱私钥已安全安装在 CredentialSystem/.env 中",
    pkCurrentKey: "当前密钥：",
    pkBtnLoading: "正在打开终端...",
    pkBtnLaunch: "打开密钥配置 CLI",
    authCodeRequired: "请输入 6 位 OTP 代码。",
    authSetupFailed: "初始化 2FA 设置失败。",
    authCodeMismatch: "OTP 代码不匹配。",
    authSuccessEnabled: "成功启用谷歌身份验证器 (2FA)！",
    authSuccessDisabled: "成功停用谷歌身份验证器 (2FA)。",
    cliSuccessLaunch: "已在服务器端成功启动密钥配置 CLI。",
    cliFailLaunch: "启动 CLI 失败。",
    cliErrorLaunch: "启动 CLI 时发生错误。",
    tabMasterKey: "主密钥权威 (MKA)",
    mkaTitle: "主密钥权威 (Master Key Authority)",
    mkaDesc: "ML-DSA-65 后量子 — 管理用于签署选民可验证凭证 (Verifiable Credentials) 的主密钥对。",
    mkaWarningTitle: "仅限通过 CLI 生成密钥",
    mkaWarningDesc: "为了安全起见，生成和轮换主密钥只能在生产服务器 (SSH) 上通过 CLI 进行。密钥绝不会通过浏览器。",
    mkaStatusTitle: "主密钥对状态",
    mkaStatusInstalled: "已在 RegistrySystem/.env 中配置 ML-DSA-65 主密钥对",
    mkaCurrentKey: "主公钥：(已保存在 .env 中 — 查看 CLI 以获取完整值)",
    mkaBtnLaunch: "启动 ZK-DID CLI",
    mkaBtnReload: "应用新密钥 (无需重启)"
  },
  ar: {
    categoryTitle: "فئة الإعدادات",
    tabBarcode: "رمز باركود TPS",
    tab2fa: "المصادقة الثنائية (2FA)",
    tabPrivateKey: "Credential Private Key",
    authTitle: "المصادقة الثنائية (2FA)",
    authDesc: "إضافة تفويض أمني إضافي عند إرسال معاملات تسجيل TPS إلى البلوكشين باستخدام رمز OTP مكون من 6 أرقام من Google Authenticator.",
    authLoading: "جاري تحميل حالة الأمان...",
    authEnableBtn: "تفعيل مصادقة Google",
    authStepTitle: "خطوات إعداد مصادقة Google:",
    authStep1: "افتح تطبيق Google Authenticator على هاتفك الذكي.",
    authStep2: "اضغط على زر + ثم اختر مسح رمز QR، ووجّه الكاميرا إلى رمز QR أدناه:",
    authBackupKey: "مفتاح النسخ الاحتياطي (إدخال يدوي):",
    authStep3: "أدخل الرمز المكون من 6 أرقام الناتج عن تطبيق Google Authenticator للتحقق:",
    authOtpPlaceholder: "مثال: 123456",
    authVerifyBtn: "تفعيل",
    authCancelBtn: "إلغاء",
    authStatusActive: "مصادقة Google نشطة",
    authActiveDesc: "تتطلب كل معاملة تسجيل TPS إلى البلوكشين حاليًا تأكيد رمز OTP من Google Authenticator.",
    authOtpCurrentPlaceholder: "رمز OTP الحالي",
    authDisableBtn: "تعطيل",
    pkTitle: "Credential Private Key",
    pkDesc: "Configure the Relayer Private Key for decentralized vote submission to the Blockchain server",
    pkWarningTitle: "تحذير أمني بالغ الأهمية",
    pkWarningDesc: "لمنع سرقة المفتاح الخاص لكشك التصويت من هجمات التجسس على المتصفح أو البرامج الضارة، يجب تعديل المفتاح الخاص بشكل آمن مباشرة على الطرفية المحلية لجهاز كشك التصويت (الحضور الفعلي). لا تقم مطلقًا بإدخال المفتاح الخاص لكشك التصويت مباشرة عبر واجهة مستخدم المتصفح.",
    pkStatusTitle: "حالة المفتاح الخاص لكشك التصويت:",
    pkStatusInstalled: "المفتاح الخاص لكشك التصويت مثبت بشكل آمن في CredentialSystem/.env",
    pkCurrentKey: "المفتاح الحالي:",
    pkBtnLoading: "جاري فتح الطرفية...",
    pkBtnLaunch: "فتح واجهة CLI لتكوين المفاتيح",
    authCodeRequired: "أدخل رمز OTP المكون من 6 أرقام.",
    authSetupFailed: "فشل بدء إعداد المصادقة الثنائية (2FA).",
    authCodeMismatch: "رمز OTP غير مطابق.",
    authSuccessEnabled: "تم تفعيل مصادقة Google (2FA) بنجاح!",
    authSuccessDisabled: "تم تعطيل مصادقة Google (2FA) بنجاح.",
    cliSuccessLaunch: "تم تشغيل واجهة CLI لتكوين المفاتيح بنجاح على جهاز الخادم.",
    cliFailLaunch: "فشل تشغيل واجهة CLI.",
    cliErrorLaunch: "حدث خطأ أثناء تشغيل واجهة CLI.",
    tabMasterKey: "سلطة المفتاح الرئيسي (MKA)",
    mkaTitle: "سلطة المفتاح الرئيسي (Master Key Authority)",
    mkaDesc: "ML-DSA-65 ما بعد الكم — إدارة زوج المفاتيح الرئيسي لتوقيع بيانات الاعتماد القابلة للتحقق (Verifiable Credentials) للناخبين.",
    mkaWarningTitle: "توليد المفاتيح عبر CLI فقط",
    mkaWarningDesc: "لدواعي الأمان، يتم تدوير وتوليد المفتاح الرئيسي فقط عبر واجهة CLI على خادم الإنتاج (SSH). لا يمر المفتاح مطلقًا عبر المتصفح.",
    mkaStatusTitle: "حالة زوج المفاتيح الرئيسي",
    mkaStatusInstalled: "تم تكوين زوج المفاتيح الرئيسي ML-DSA-65 في RegistrySystem/.env",
    mkaCurrentKey: "المفتاح العام الرئيسي: (محفوظ في .env — راجع CLI للمزيد من التفاصيل)",
    mkaBtnLaunch: "تشغيل واجهة CLI لـ ZK-DID",
    mkaBtnReload: "تطبيق المفتاح الجديد (بدون إعادة تشغيل)"
  }
}
const localTranslationsDev = {
  id: {
    tabDevMode: "Mode Developer",
    devTitle: "Mode Developer (Pengembang)",
    devDesc: "Aktifkan opsi eksperimental dan fitur tambahan untuk kebutuhan pengujian tingkat lanjut",
    devStatusLabel: "Status Mode Developer:",
    devStatusActive: "Developer Mode Aktif",
    devStatusInactive: "Nonaktif (Chaos Mode Terkunci)",
    devToggleLabel: "Aktifkan Mode Developer",
    devOtpPrompt: "Masukkan Kode OTP Google Authenticator",
    devOtpPlaceholder: "Kode OTP 6-digit",
    devBtnVerify: "Verifikasi",
    devBtnCancel: "Batal",
    devRequired2FA: "Harap aktifkan Google Authenticator terlebih dahulu di tab Authenticator (2FA).",
    chaosTitle: "Input Data dengan Program Matematika Chaos",
    chaosDesc: "Sistem chaos (atau sistem kacau) adalah sistem dinamis deterministik yang menunjukkan perilaku yang sangat sensitif terhadap kondisi awal. Fenomena ini dikenal luas sebagai \"Efek Kupu-kupu\" (Butterfly Effect), yang berarti bahwa perubahan kecil yang tidak terlihat pada parameter awal dapat menyebabkan hasil jangka panjang yang sangat berbeda dan tidak dapat diprediksi.",
    testingTitle: "Pembuatan Data Input Otomatis (Program Pengujian Eksperimental)",
    testingDesc: "Program ini mengotomatiskan pembuatan kumpulan data pemilih berkecepatan tinggi untuk melakukan pengujian beban (stress testing) dan mengevaluasi kinerja smart contract pada kondisi beban puncak.",
    otpRevokeTitle: "Revoke Whitelist TPS",
    otpLaunchTitle: "Membuka CLI Verifikasi",
  },
  en: {
    tabDevMode: "Developer Mode",
    devTitle: "Developer Mode",
    devDesc: "Enable experimental options and additional features for advanced testing requirements",
    devStatusLabel: "Developer Mode Status:",
    devStatusActive: "Activated",
    devStatusInactive: "Inactive (Chaos Mode Locked)",
    devToggleLabel: "Enable Developer Mode",
    devOtpPrompt: "Enter Google Authenticator OTP Code",
    devOtpPlaceholder: "6-digit OTP code",
    devBtnVerify: "Verify",
    devBtnCancel: "Cancel",
    devRequired2FA: "Please enable Google Authenticator first in the Authenticator (2FA) tab.",
    chaosTitle: "Input Data by Chaos Mathematic Program",
    chaosDesc: "A chaos system (or chaotic system) is a deterministic dynamic system that exhibits behavior that is highly sensitive to initial conditions. This phenomenon is widely known as the \"Butterfly Effect,\" meaning that an imperceptibly small change in the starting parameters can lead to vastly different and unpredictable long-term outcomes.",
    testingTitle: "Auto Generate Input Data (Experimental Testing Program)",
    testingDesc: "This program automates the generation of high-speed voter datasets to perform stress testing and evaluate smart contract performance under peak load conditions.",
    otpRevokeTitle: "Revoke Whitelist TPS",
    otpLaunchTitle: "Launch CLI Verification",
  },
  ms: {
    tabDevMode: "Mode Pembangun",
    devTitle: "Mod Pembangun (Developer Mode)",
    devDesc: "Aktifkan pilihan eksperimen dan ciri tambahan untuk keperluan ujian lanjutan (seperti Sistem Chaos).",
    devStatusLabel: "Status Mod Pembangun:",
    devStatusActive: "Aktif",
    devStatusInactive: "Tidak Aktif (Chaos Mode Terkunci)",
    devToggleLabel: "Aktifkan Mod Pembangun",
    devOtpPrompt: "Masukkan Kod OTP Google Authenticator",
    devOtpPlaceholder: "Kod OTP 6-digit",
    devBtnVerify: "Sahkan",
    devBtnCancel: "Batal",
    devRequired2FA: "Sila aktifkan Google Authenticator terlebih dahulu di tab Authenticator (2FA).",
    chaosTitle: "Input Data dengan Program Matematik Chaos",
    chaosDesc: "Sistem chaos (atau sistem kacau) ialah sistem dinamik deterministik yang menunjukkan tingkah laku yang sangat sensitif terhadap keadaan awal. Fenomena ini dikenali secara meluas sebagai \"Kesan Rama-rama\" (Butterfly Effect), bermakna perubahan kecil pada parameter permulaan boleh membawa kepada hasil jangka panjang yang sangat berbeza dan tidak dapat diramalkan.",
    testingTitle: "Jana Data Input Automatik (Program Ujian Eksperimental)",
    testingDesc: "Program ini mengautomasikan penjanaan dataset pengundi berkelajuan tinggi untuk menjalankan ujian tekanan (stress testing) dan menilai prestasi kontrak pintar di bawah keadaan beban puncak.",
    otpRevokeTitle: "Batalkan Whitelist TPS",
    otpLaunchTitle: "Lancar Verifikasi CLI",
  },
  ko: {
    tabDevMode: "개발자 모드",
    devTitle: "개발자 모드",
    devDesc: "고급 테스트 요구 사항(예: 카오스 시스템)을 위한 실험적 옵션 및 추가 기능을 활성화합니다.",
    devStatusLabel: "개발자 모드 상태:",
    devStatusActive: "활성화됨 (카오스 모드 해제됨)",
    devStatusInactive: "비활성화됨 (카오스 모드 잠김)",
    devToggleLabel: "개발자 모드 활성화",
    devOtpPrompt: "Google OTP 코드 입력",
    devOtpPlaceholder: "6자리 OTP 코드",
    devBtnVerify: "인증",
    devBtnCancel: "취소",
    devRequired2FA: "먼저 인증기 (2FA) 탭에서 Google OTP를 활성화해 주세요.",
    chaosTitle: "카오스 수학 프로그램으로 데이터 입력",
    chaosDesc: "카오스 시스템(또는 혼돈 시스템)은 초기 조건에 매우 민감한 동작을 보이는 결정론적 동적 시스템입니다. 이 현상은 \"나비 효과(Butterfly Effect)\"로 널리 알려져 있으며, 시작 매개변수의 아주 작은 변화가 매우 다르고 예측할 수 없는 장기적 결과를 초래할 수 있음을 의미합니다.",
    testingTitle: "입력 데이터 자동 생성 (실험적 테스트 프로그램)",
    testingDesc: "이 프로그램은 부하 테스트(stress testing)를 수행하고 피크 부하 조건에서 스마트 계약 성능을 평가하기 위해 고속 유권자 데이터 세트의 생성을 자동화합니다.",
    otpRevokeTitle: "TPS 화이트리스트 취소",
    otpLaunchTitle: "검증 CLI 실행",
  },
  zh: {
    tabDevMode: "开发者模式",
    devTitle: "开发者模式",
    devDesc: "启用实验性选项和附加功能以满足高级测试要求（例如混沌系统）。",
    devStatusLabel: "开发者模式状态：",
    devStatusActive: "已激活 (混沌模式已解锁)",
    devStatusInactive: "未激活 (混沌模式已锁定)",
    devToggleLabel: "启用开发者模式",
    devOtpPrompt: "输入谷歌身份验证器 OTP 代码",
    devOtpPlaceholder: "6 位 OTP 代码",
    devBtnVerify: "验证",
    devBtnCancel: "取消",
    devRequired2FA: "请先在身份验证器 (2FA) 标签页中启用谷歌身份验证器。",
    chaosTitle: "通过混沌数学程序输入数据",
    chaosDesc: "混沌系统是一种确定性动力系统，其行为对初始条件非常敏感。这种现象被广泛称为“蝴蝶效应”，意味着起始参数中极微小的变化也可能会导致截然不同且不可预测的长期结果。",
    testingTitle: "自动生成输入数据 (实验性测试程序)",
    testingDesc: "此程序可自动生成高速选民数据集，以进行压力测试并评估在峰值负载条件下的智能合约性能。",
    otpRevokeTitle: "吊销 TPS 白名单",
    otpLaunchTitle: "启动验证 CLI",
  },
  ar: {
    tabDevMode: "وضع المطور",
    devTitle: "وضع المطور",
    devDesc: "تمكين الخيارات التجريبية والميزات الإضافية لمتطلبات الاختبار المتقدمة (مثل نظام الفوضى).",
    devStatusLabel: "حالة وضع المطور:",
    devStatusActive: "نشط (تم فتح وضع الفوضى)",
    devStatusInactive: "غير نشط (وضع الفوضى مغلق)",
    devToggleLabel: "تمكين وضع المطور",
    devOtpPrompt: "أدخل رمز OTP الخاص بـ Google Authenticator",
    devOtpPlaceholder: "رمز OTP المكون من 6 أرقام",
    devBtnVerify: "تحقق",
    devBtnCancel: "إلغاء",
    devRequired2FA: "يرجى تفعيل Google Authenticator أولاً في علامة تبويب المصادقة الثنائية (2FA).",
    chaosTitle: "إدخال البيانات عن طريق برنامج رياضيات الفوضى",
    chaosDesc: "نظام الفوضى (أو النظام الفوضوي) هو نظام ديناميكي حتمي يظهر سلوكاً حساساً للغاية للشروط الأولية. وتُعرف هذه الظاهرة على نطاق واسع باسم \"تأثير الفراشة\" (Butterfly Effect)، مما يعني أن تغييراً طفيفاً غير محسوس في المعاملات الأولية يمكن أن يؤدي إلى نتائج طويلة المدى مختلفة تماماً وغير متوقعة.",
    testingTitle: "توليد تلقائي لبيانات الإدخال (برنامج اختبار تجريبي)",
    testingDesc: "يقوم هذا البرنامج بأتمتة توليد مجموعات بيانات ناخبين عالية السرعة لإجراء اختبار الضغط (stress testing) وتقييم أداء العقود الذكية تحت ظروف الحمل القصوى.",
    otpRevokeTitle: "إلغاء القائمة البيضاء لـ TPS",
    otpLaunchTitle: "تشغيل واجهة التحقق CLI",
  }
};

const localTranslationsMR = {
  id: {
    tabMerkleRoot: "Manajemen Merkle Root",
    mrTitle: "Manajemen Merkle Root",
    mrDesc: "Lihat dan hapus data Merkle Root yang tersimpan di penyimpanan lokal browser ini.",
    mrEmpty: "Tidak ada Merkle Root yang tersimpan.",
    mrDeleteAll: "Hapus Semua",
    mrConfirmDeleteAll: "Yakin ingin menghapus SEMUA Merkle Root? Tindakan ini tidak dapat dibatalkan.",
    mrDeletedAll: "Semua Merkle Root berhasil dihapus.",
    mrDeleted: "Merkle Root berhasil dihapus.",
    mrConfirmDelete: "Yakin ingin menghapus Merkle Root ini?",
    mrDomestic: "Domestik",
    mrOverseas: "Luar Negeri",
    mrCreated: "Dibuat pada",
    mrVoters: "Pemilih Terdaftar",
    mrTpsId: "TPS ID"
  },
  en: {
    tabMerkleRoot: "Merkle Root Manager",
    mrTitle: "Merkle Root Manager",
    mrDesc: "View and delete Merkle Root data stored in this browser's local storage.",
    mrEmpty: "No Merkle Roots stored yet.",
    mrDeleteAll: "Delete All",
    mrConfirmDeleteAll: "Are you sure you want to delete ALL Merkle Roots? This action cannot be undone.",
    mrDeletedAll: "All Merkle Roots have been deleted.",
    mrDeleted: "Merkle Root deleted successfully.",
    mrConfirmDelete: "Are you sure you want to delete this Merkle Root?",
    mrDomestic: "Domestic",
    mrOverseas: "Overseas",
    mrCreated: "Created at",
    mrVoters: "Registered Voters",
    mrTpsId: "TPS ID"
  },
  ms: {
    tabMerkleRoot: "Pengurus Merkle Root",
    mrTitle: "Pengurus Merkle Root",
    mrDesc: "Lihat dan padam data Merkle Root yang disimpan dalam storan tempatan pelayar ini.",
    mrEmpty: "Tiada Merkle Root yang disimpan.",
    mrDeleteAll: "Padam Semua",
    mrConfirmDeleteAll: "Adakah anda pasti ingin memadamkan SEMUA Merkle Root? Tindakan ini tidak boleh dibatalkan.",
    mrDeletedAll: "Semua Merkle Root telah berjaya dipadamkan.",
    mrDeleted: "Merkle Root berjaya dipadamkan.",
    mrConfirmDelete: "Adakah anda pasti ingin memadamkan Merkle Root ini?",
    mrDomestic: "Domestik",
    mrOverseas: "Luar Negeri",
    mrCreated: "Dicipta pada",
    mrVoters: "Pemilih Berdaftar",
    mrTpsId: "TPS ID"
  },
  ko: {
    tabMerkleRoot: "Merkle Root 관리",
    mrTitle: "Merkle Root 관리",
    mrDesc: "이 브라우저의 로컬 저장소에 저장된 Merkle Root 데이터를 보고 삭제합니다.",
    mrEmpty: "저장된 Merkle Root가 없습니다.",
    mrDeleteAll: "모두 삭제",
    mrConfirmDeleteAll: "모든 Merkle Root를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.",
    mrDeletedAll: "모든 Merkle Root가 삭제되었습니다.",
    mrDeleted: "Merkle Root가 삭제되었습니다.",
    mrConfirmDelete: "이 Merkle Root를 삭제하시겠습니까?",
    mrDomestic: "국내",
    mrOverseas: "해외",
    mrCreated: "생성일",
    mrVoters: "등록 유권자",
    mrTpsId: "TPS ID"
  },
  zh: {
    tabMerkleRoot: "Merkle Root 管理",
    mrTitle: "Merkle Root 管理",
    mrDesc: "查看并删除存储在此浏览器本地存储中的 Merkle Root 数据。",
    mrEmpty: "尚未存储任何 Merkle Root。",
    mrDeleteAll: "全部删除",
    mrConfirmDeleteAll: "确定要删除所有 Merkle Root 吗？此操作无法撤销。",
    mrDeletedAll: "所有 Merkle Root 已成功删除。",
    mrDeleted: "Merkle Root 已成功删除。",
    mrConfirmDelete: "确定要删除此 Merkle Root 吗？",
    mrDomestic: "国内",
    mrOverseas: "海外",
    mrCreated: "创建时间",
    mrVoters: "登记选民",
    mrTpsId: "TPS ID"
  },
  ar: {
    tabMerkleRoot: "إدارة Merkle Root",
    mrTitle: "إدارة Merkle Root",
    mrDesc: "عرض وحذف بيانات Merkle Root المخزنة في التخزين المحلي لهذا المتصفح.",
    mrEmpty: "لا توجد Merkle Root مخزنة بعد.",
    mrDeleteAll: "حذف الكل",
    mrConfirmDeleteAll: "هل أنت متأكد من حذف جميع Merkle Roots؟ لا يمكن التراجع عن هذا الإجراء.",
    mrDeletedAll: "تم حذف جميع Merkle Roots بنجاح.",
    mrDeleted: "تم حذف Merkle Root بنجاح.",
    mrConfirmDelete: "هل أنت متأكد من حذف هذا Merkle Root؟",
    mrDomestic: "محلي",
    mrOverseas: "خارجي",
    mrCreated: "تم الإنشاء في",
    mrVoters: "الناخبون المسجلون",
    mrTpsId: "رقم TPS"
  }
};


const localTranslationsImport = {
  id: {
    tabImportWhitelist: "Whitelist Data",
    importTitle: "Import Whitelist Data",
    importDesc: "Dekripsi dan unggah daftar pemilih terenkripsi (.enc) yang dihasilkan oleh KPU ke database lokal bilik suara TPS ini.",
    errorSelectTps: "Harap pilih TPS terlebih dahulu.",
    errorUploadFile: "Harap unggah file DPT terenkripsi (.enc).",
    errorPassword: "Harap masukkan password dekripsi.",
    statusDecrypting: "Mendekripsi file whitelist...",
    statusDecryptFailed: "Gagal mendekripsi whitelist. Harap periksa kembali password Anda.",
    statusInvalidFile: "Struktur file whitelist tidak valid.",
    statusImportingBatch: "Mengimpor data pemilih: {start} hingga {end}...",
    statusImportFailed: "Gagal mengimpor data ke database.",
    statusSuccess: "Berhasil mengimpor {voters} pemilih ke TPS {tps}!",
    statusErrorGeneric: "Terjadi kesalahan internal.",
    passwordLabel: "Password Dekripsi Whitelist",
    passwordPlaceholder: "Masukkan password untuk membuka file DPT",
    fileLabel: "File Whitelist Terenkripsi (.enc)",
    filePlaceholder: "Pilih file whitelist terenkripsi (.enc) atau seret ke sini",
    fileNote: "File harus berupa data resmi terenkripsi hasil ekspor dari RegistrySystem.",
    votersText: "pemilih",
    btnImporting: "Mengimpor...",
    btnImport: "Import",
    logTitle: "Riwayat Impor Whitelist DPT",
    thTime: "WAKTU IMPOR",
    thTps: "TPS TARGET",
    thCount: "JUMLAH PEMILIH",
    thFile: "NAMA FILE",
    thAction: "AKSI",
    emptyLogs: "Belum ada riwayat impor whitelist.",
    revokeConfirm: "Apakah Anda yakin ingin menghapus data pemilih untuk TPS ",
    tpsLabel: "Pilih TPS Target",
    tpsSelectPlaceholder: "-- Pilih TPS --"
  },
  en: {
    tabImportWhitelist: "Whitelist Data",
    importTitle: "Import Whitelist Data",
    importDesc: "Decrypt and upload the encrypted voter list (.enc) generated by KPU to this TPS voting booth local database.",
    errorSelectTps: "Please select a target TPS.",
    errorUploadFile: "Please upload the encrypted DPT file (.enc).",
    errorPassword: "Please enter the decryption password.",
    statusDecrypting: "Decrypting whitelist file...",
    statusDecryptFailed: "Failed to decrypt whitelist. Please double-check your password.",
    statusInvalidFile: "Invalid whitelist file structure.",
    statusImportingBatch: "Importing voters: {start} to {end}...",
    statusImportFailed: "Failed to import data to database.",
    statusSuccess: "Successfully imported {voters} voters to TPS {tps}!",
    statusErrorGeneric: "An internal error occurred.",
    passwordLabel: "Whitelist Decryption Password",
    passwordPlaceholder: "Enter password to decrypt DPT file",
    fileLabel: "Encrypted Whitelist File (.enc)",
    filePlaceholder: "Select encrypted whitelist file (.enc) or drag here",
    fileNote: "File must be official encrypted export data from RegistrySystem.",
    votersText: "voters",
    btnImporting: "Importing...",
    btnImport: "Import",
    logTitle: "DPT Whitelist Import History",
    thTime: "IMPORT TIME",
    thTps: "TARGET TPS",
    thCount: "VOTERS COUNT",
    thFile: "FILE NAME",
    thAction: "ACTION",
    emptyLogs: "No whitelist import history found.",
    revokeConfirm: "Are you sure you want to delete voter data for TPS ",
    tpsLabel: "Select Target TPS",
    tpsSelectPlaceholder: "-- Select TPS --"
  },
  ms: {
    tabImportWhitelist: "Data Whitelist",
    importTitle: "Import Whitelist Data",
    importDesc: "Nyahsulit dan muat naik senarai pemilih terenkripsi (.enc) yang dihasilkan oleh KPU ke pangkalan data tempatan bilik undi TPS ini.",
    errorSelectTps: "Sila pilih TPS sasaran.",
    errorUploadFile: "Sila muat naik fail DPT terenkripsi (.enc).",
    errorPassword: "Sila masukkan kata laluan penyahsulitan.",
    statusDecrypting: "Nyahsulit fail senarai...",
    statusDecryptFailed: "Gagal menyahsulit senarai. Sila semak semula kata laluan anda.",
    statusInvalidFile: "Struktur fail senarai tidak sah.",
    statusImportingBatch: "Mengimport pengundi: {start} hingga {end}...",
    statusImportFailed: "Gagal mengimport data ke pangkalan data.",
    statusSuccess: "Berjaya mengimport {voters} pengundi ke TPS {tps}!",
    statusErrorGeneric: "Ralat dalaman berlaku.",
    passwordLabel: "Kata Laluan Penyahsulitan",
    passwordPlaceholder: "Masukkan kata laluan untuk membuka fail DPT",
    fileLabel: "Fail Senarai Terenkripsi (.enc)",
    filePlaceholder: "Pilih fail senarai terenkripsi (.enc) atau seret ke sini",
    fileNote: "Fail mestilah data terenkripsi rasmi yang dieksport dari RegistrySystem.",
    votersText: "pengundi",
    btnImporting: "Mengimport...",
    btnImport: "Import",
    logTitle: "Sejarah Impor Whitelist DPT",
    thTime: "MASA IMPORT",
    thTps: "TPS SASARAN",
    thCount: "BILANGAN PENGUNDI",
    thFile: "NAMA FAIL",
    thAction: "TINDAKAN",
    emptyLogs: "Tiada sejarah import whitelist.",
    revokeConfirm: "Adakah anda pasti mahu memadamkan data pengundi untuk TPS ",
    tpsLabel: "Pilih TPS Sasaran",
    tpsSelectPlaceholder: "-- Pilih TPS --"
  },
  ko: {
    tabImportWhitelist: "화이트리스트 데이터",
    importTitle: "화이트리스트 데이터 가져오기",
    importDesc: "KPU에서 생성한 암호화된 유권자 명단(.enc)을 복호화하여 이 TPS 투표소 로컬 데이터베이스에 업로드합니다.",
    errorSelectTps: "대상 TPS를 선택하세요.",
    errorUploadFile: "암호화된 DPT 파일(.enc)을 업로드하세요.",
    errorPassword: "복호화 비밀번호를 입력하세요.",
    statusDecrypting: "화이트리스트 파일 복호화 중...",
    statusDecryptFailed: "화이트리스트 복호화에 실패했습니다. 비밀번호를 다시 확인하세요.",
    statusInvalidFile: "유효하지 않은 화이트리스트 파일 구조입니다.",
    statusImportingBatch: "유권자 가져오는 중: {start} ~ {end}...",
    statusImportFailed: "데이터베이스에 데이터를 가져오지 못했습니다.",
    statusSuccess: "{voters}명의 유권자를 TPS {tps}에 성공적으로 가져왔습니다!",
    statusErrorGeneric: "내부 오류가 발생했습니다.",
    passwordLabel: "화이트리스트 복호화 비밀번호",
    passwordPlaceholder: "DPT 파일 복호화 비밀번호 입력",
    fileLabel: "암호화된 화이트리스트 파일 (.enc)",
    filePlaceholder: "암호화된 화이트리스트 파일 (.enc)을 선택하거나 여기로 드래그하세요",
    fileNote: "파일은 RegistrySystem에서 공식적으로 암호화하여 내보낸 데이터여야 합니다.",
    votersText: "유권자",
    btnImporting: "가져오는 중...",
    btnImport: "가져오기",
    logTitle: "DPT 화이트리스트 가져오기 기록",
    thTime: "가져온 시간",
    thTps: "대상 TPS",
    thCount: "유권자 수",
    thFile: "파일 이름",
    thAction: "작업",
    emptyLogs: "가져오기 기록이 없습니다.",
    revokeConfirm: "이 TPS의 유권자 데이터를 삭제하시겠습니까: ",
    tpsLabel: "대상 TPS 선택",
    tpsSelectPlaceholder: "-- TPS 선택 --"
  },
  zh: {
    tabImportWhitelist: "白名单数据",
    importTitle: "导入白名单数据",
    importDesc: "解密并上传由 KPU 生成的加密选民列表 (.enc) 到此 TPS 投票箱本地数据库。",
    errorSelectTps: "请选择目标 TPS。",
    errorUploadFile: "请上传加密的 DPT 文件 (.enc)。",
    errorPassword: "请输入解密密码。",
    statusDecrypting: "正在解密白名单文件...",
    statusDecryptFailed: "解密白名单失败。请重新检查您的密码。",
    statusInvalidFile: "白名单文件结构无效。",
    statusImportingBatch: "正在导入选民：{start} 至 {end}...",
    statusImportFailed: "导入数据到数据库失败。",
    statusSuccess: "已成功导入 {voters} 名选民至 TPS {tps}！",
    statusErrorGeneric: "发生内部错误。",
    passwordLabel: "白名单解密密码",
    passwordPlaceholder: "输入密码以解密 DPT 文件",
    fileLabel: "加密的白名单文件 (.enc)",
    filePlaceholder: "选择加密的白名单文件 (.enc) 或拖到此处",
    fileNote: "文件必须是来自 RegistrySystem 的官方加密导出数据。",
    votersText: "选民",
    btnImporting: "正在导入...",
    btnImport: "导入",
    logTitle: "DPT 白名单导入历史",
    thTime: "导入时间",
    thTps: "目标 TPS",
    thCount: "选民人数",
    thFile: "文件名称",
    thAction: "操作",
    emptyLogs: "没有白名单导入历史。",
    revokeConfirm: "您确定要删除此 TPS 的选民数据吗：",
    tpsLabel: "选择目标 TPS",
    tpsSelectPlaceholder: "-- 选择 TPS --"
  },
  ar: {
    tabImportWhitelist: "بيانات القائمة البيضاء",
    importTitle: "استيراد بيانات القائمة البيضاء",
    importDesc: "فك تشفير وتحميل قائمة الناخبين المشفرة (.enc) التي أنشأتها KPU إلى قاعدة البيانات المحلية لكشك التصويت TPS هذا.",
    errorSelectTps: "يرجى تحديد TPS المستهدف.",
    errorUploadFile: "يرجى تحميل ملف DPT المشفر (.enc).",
    errorPassword: "يرجى إدخال كلمة مرور فك التشفير.",
    statusDecrypting: "جاري فك تشفير ملف القائمة البيضاء...",
    statusDecryptFailed: "فشل فك تشفير القائمة البيضاء. يرجى التحقق من كلمة المرور الخاصة بك.",
    statusInvalidFile: "هيكل ملف القائمة البيضاء غير صالح.",
    statusImportingBatch: "جاري استيراد الناخبين: {start} إلى {end}...",
    statusImportFailed: "فشل استيراد البيانات إلى قاعدة البيانات.",
    statusSuccess: "تم استيراد {voters} ناخب بنجاح إلى TPS {tps}!",
    statusErrorGeneric: "حدث خطأ داخلي.",
    passwordLabel: "كلمة مرور فك تشفير القائمة البيضاء",
    passwordPlaceholder: "أدخل كلمة المرور لفك تشفير ملف DPT",
    fileLabel: "ملف القائمة البيضاء المشفر (.enc)",
    filePlaceholder: "اختر ملف القائمة البيضاء المشفر (.enc) أو اسحبه هنا",
    fileNote: "يجب أن يكون الملف عبارة عن بيانات تصدير مشفرة رسمية من RegistrySystem.",
    votersText: "ناخبون",
    btnImporting: "جاري الاستيراد...",
    btnImport: "استيراد",
    logTitle: "سجل استيراد القائمة البيضاء DPT",
    thTime: "وقت الاستيراد",
    thTps: "TPS المستهدف",
    thCount: "عدد الناخبين",
    thFile: "اسم الملف",
    thAction: "الإجراء",
    emptyLogs: "لم يتم العثور على سجلات استيراد القائمة البيضاء.",
    revokeConfirm: "هل أنت متأكد من حذف بيانات الناخبين لـ TPS ",
    tpsLabel: "اختر TPS المستهدف",
    tpsSelectPlaceholder: "-- اختر TPS --"
  }
};

export default function SettingsPage() {
  const { t, language } = useLanguage();
  const { globalTheme: theme } = useGlobalTheme();
  const activeAccount = useActiveAccount();
  const sT = localTranslations[language] || localTranslations.en;
  const sTDev = localTranslationsDev[language] || localTranslationsDev.en;

  const [settings, setSettings] = useState<BarcodeSettings>({
    headerText: 'Komisi Pemilihan Umum\nRepublik Indonesia',
    warning1: 'Jangan membuang kertas barcode jika belum digunakan.',
    warning2: 'Barcode hanya berlaku pada TPS yang anda tempati saat ini.',
    warning3: 'Barcode ini hanya untuk sekali pakai, pastikan untuk membuang kertas ke tempat yang seharusnya.'
  });

  // KPU Logo upload state
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setLogoPreview(ev.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const [showSuccess, setShowSuccess] = useState(false);

  // Layout Tab State
  const [activeTab, setActiveTab] = useState<'barcode' | '2fa' | 'private-key' | 'master-key-authority' | 'developer-mode' | 'merkle-root' | 'import-whitelist'>('barcode');
   // ZK-DID Master Key Authority — protection states
  const [zkDidOtpVerified, setZkDidOtpVerified] = useState(false);
  const [zkDidWalletSigned, setZkDidWalletSigned] = useState(false);
  const [zkDidUnlocked, setZkDidUnlocked] = useState(false);
  const [zkDidMessage, setZkDidMessage] = useState(''); // feedback for master key panel
  // ZK-DID panel inner state
  const [zkDidInnerTab, setZkDidInnerTab] = useState<'status' | 'test'>('status');
  const [zkDidStatusData, setZkDidStatusData] = useState<any>(null);
  const [zkDidStatusLoading, setZkDidStatusLoading] = useState(false);
  const [zkDidTestNik, setZkDidTestNik] = useState('3201234567890001');
  const [zkDidTestSalt, setZkDidTestSalt] = useState('');
  const [zkDidTestTpsId, setZkDidTestTpsId] = useState('1');
  const [zkDidTestResult, setZkDidTestResult] = useState<any>(null);
  const [zkDidTestLoading, setZkDidTestLoading] = useState(false);
  const [zkDidGenLoading, setZkDidGenLoading] = useState(false);
  const [zkDidGenResult, setZkDidGenResult] = useState<{success: boolean; message: string; publicKey?: string} | null>(null);
  const sTMR = localTranslationsMR[language] || localTranslationsMR.en;

  const sTImport = localTranslationsImport[language] || localTranslationsImport.en;
  // Whitelist Import States
  const [selectedTps, setSelectedTps] = useState<string>('');
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [importStatus, setImportStatus] = useState<'idle' | 'decrypting' | 'importing' | 'success' | 'error'>('idle');
  const [importMessage, setImportMessage] = useState('');
  const [progress, setProgress] = useState(0);
  const [processedCount, setProcessedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [importLogs, setImportLogs] = useState<any[]>([]);
  const [isRevoking, setIsRevoking] = useState(false);
  const [isRefreshingLogs, setIsRefreshingLogs] = useState(false);
  const [lastLogsRefreshed, setLastLogsRefreshed] = useState<Date | null>(null);

  // Custom 2FA OTP Modal States
  const [activeOtpAction, setActiveOtpAction] = useState<'none' | 'revoke' | 'launch_cli' | 'zkdid_auth' | 'zkdid_cli'>('none');
  const [otpCode, setOtpCode] = useState('');
  const [otpTargetTps, setOtpTargetTps] = useState<number | null>(null);
  const [otpError, setOtpError] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);

  // Relayer wallet status (balance check from CredentialSystem)
  const [relayerStatus, setRelayerStatus] = useState<{
    relayerAddress?: string;
    balance?: { mon: string; isEnough: boolean; recommendedMinMon: number; shortfallMon: number };
    networkError?: string | null;
  } | null>(null);
  const [isLoadingRelayerStatus, setIsLoadingRelayerStatus] = useState(false);

  const fetchRelayerStatus = async () => {
    setIsLoadingRelayerStatus(true);
    try {
      const res = await fetch('/api/admin/relayer-status');
      if (res.ok) {
        const data = await res.json();
        if (data.success) setRelayerStatus(data);
        else setRelayerStatus({ networkError: data.message });
      } else {
        setRelayerStatus({ networkError: `HTTP ${res.status}` });
      }
    } catch (err: any) {
      setRelayerStatus({ networkError: err.message });
    } finally {
      setIsLoadingRelayerStatus(false);
    }
  };

  // Fetch TPS list from Smart Contract
  const { data: eventCount } = useReadContract({
    contract: votingContract,
    method: 'getTpsCount',
    params: [] as [],
  });

  const tpsCount = Number(eventCount || 0);
  const tpsList = Array.from({ length: tpsCount }, (_, i) => i + 1);

  // Load detailed TPS list
  interface TpsDetails {
    tpsId: number;
    uniqueTPS: string;
    provinsi: string;
    kotaDesa: string;
    alamatLengkap: string;
    registeredVoters: number;
  }
  const [tpsDetailsList, setTpsDetailsList] = useState<TpsDetails[]>([]);
  const [isLoadingTpsDetails, setIsLoadingTpsDetails] = useState(false);

  const fetchTpsDetails = async () => {
    if (tpsCount === 0) return;
    setIsLoadingTpsDetails(true);
    try {
      const promises = Array.from({ length: tpsCount }, (_, i) => {
        const id = i + 1;
        return readContract({
          contract: votingContract,
          method: "tpsEvents",
          params: [BigInt(id)],
        })
          .then(res => {
            if (!res) return null;
            return {
              tpsId: id,
              uniqueTPS: String(res[0] || ""),
              provinsi: String(res[2] || ""),
              kotaDesa: String(res[3] || ""),
              alamatLengkap: String(res[4] || ""),
              registeredVoters: Number(res[7] || 0),
            };
          })
          .catch(err => {
            console.error(`Gagal memuat detail TPS ${id}:`, err);
            return null;
          });
      });
      const list = await Promise.all(promises);
      setTpsDetailsList(list.filter(Boolean) as TpsDetails[]);
    } catch (err) {
      console.error("Gagal memuat daftar detail TPS:", err);
    } finally {
      setIsLoadingTpsDetails(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'import-whitelist') {
      fetchTpsDetails();
    }
  }, [activeTab, tpsCount]);

  // Load history logs
  const fetchImportLogs = async (isManual = false) => {
    if (isManual) setIsRefreshingLogs(true);
    try {
      const res = await fetch('/api/admin/import-logs');
      const data = await res.json();
      if (data.success) {
        setImportLogs(data.logs || []);
        if (isManual) setLastLogsRefreshed(new Date());
      }
    } catch (err) {
      console.error('Failed to fetch import logs:', err);
    } finally {
      if (isManual) setIsRefreshingLogs(false);
    }
  };

  useEffect(() => {
    fetchImportLogs(false);
  }, []);

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTps) {
      setImportStatus('error');
      setImportMessage(sTImport.errorSelectTps);
      return;
    }
    if (!file) {
      setImportStatus('error');
      setImportMessage(sTImport.errorUploadFile);
      return;
    }
    if (!password) {
      setImportStatus('error');
      setImportMessage(sTImport.errorPassword);
      return;
    }

    setImportStatus('decrypting');
    setImportMessage(sTImport.statusDecrypting);
    setProgress(0);

    try {
      const fileText = await file.text();

      // Step 1: Decrypt whitelist on server
      const decryptRes = await fetch('/api/admin/decrypt-whitelist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ encryptedData: fileText, password }),
      });

      const decryptData = await decryptRes.json();

      if (!decryptData.success) {
        setImportStatus('error');
        setImportMessage(decryptData.message || sTImport.statusDecryptFailed);
        return;
      }

      const whitelist = decryptData.whitelist;
      const saltMode = decryptData.saltMode; // 'STANDARD' | 'CHAOS' | 'TESTING' | undefined
      if (!Array.isArray(whitelist) || whitelist.length === 0) {
        setImportStatus('error');
        setImportMessage(sTImport.statusInvalidFile);
        return;
      }

      setImportStatus('importing');
      setTotalCount(whitelist.length);
      setProcessedCount(0);

      // Step 2: Batch import voters (chunk size = 100)
      const batchSize = 100;
      const totalVoters = whitelist.length;

      for (let i = 0; i < totalVoters; i += batchSize) {
        const chunk = whitelist.slice(i, i + batchSize);
        const isLastBatch = (i + batchSize) >= totalVoters;

        setImportMessage(sTImport.statusImportingBatch.replace('{start}', String(i + 1)).replace('{end}', String(Math.min(i + batchSize, totalVoters))));

        const importRes = await fetch('/api/admin/import-voters-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            voters: chunk,
            tpsId: selectedTps,
            fileName: file.name,
            totalCount: totalVoters,
            isLastBatch,
            saltMode, // Teruskan mode dari whitelist file (STANDARD/CHAOS/TESTING)
          }),
        });

        const importData = await importRes.json();
        if (!importData.success) {
          throw new Error(importData.message || sTImport.statusImportFailed);
        }

        const currentProcessed = Math.min(i + batchSize, totalVoters);
        setProcessedCount(currentProcessed);
        setProgress(Math.round((currentProcessed / totalVoters) * 100));
      }

      // Complete!
      setImportStatus('success');
      setImportMessage(sTImport.statusSuccess.replace('{voters}', String(totalVoters)).replace('{tps}', selectedTps));
      setFile(null);
      setPassword('');
      setSelectedTps('');
      fetchImportLogs(); // refresh log history

    } catch (err: any) {
      setImportStatus('error');
      setImportMessage(err.message || sTImport.statusErrorGeneric);
    }
  };

  const handleRevoke = async (tpsId: number) => {
    if (!twoFactorEnabled) {
      alert(language === 'id'
        ? 'Harap aktifkan Google Authenticator (2FA) terlebih dahulu untuk melakukan Revoke Data.'
        : 'Please enable Google Authenticator (2FA) first to Revoke Data.'
      );
      return;
    }
    setOtpTargetTps(tpsId);
    setOtpCode('');
    setOtpError('');
    setOtpLoading(false);
    setActiveOtpAction('revoke');
  };

  const submitRevokeOtp = async () => {
    if (!otpCode.trim()) {
      setOtpError(language === 'id' ? 'Kode OTP wajib diisi!' : 'OTP Code is required!');
      return;
    }
    if (otpTargetTps === null) return;

    setOtpLoading(true);
    setOtpError('');
    try {
      const res = await fetch('/api/admin/revoke-tps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tpsId: otpTargetTps, otp: otpCode.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setImportStatus('success');
        setImportMessage(data.message);
        fetchImportLogs();
        setActiveOtpAction('none');
      } else {
        setOtpError(data.message || (language === 'id' || language === 'ms' ? 'Gagal merevoke whitelist.' : 'Failed to revoke whitelist.'));
      }
    } catch (err: any) {
      setOtpError(err.message || (language === 'id' || language === 'ms' ? 'Terjadi kesalahan saat menghapus whitelist.' : 'An error occurred while deleting whitelist.'));
    } finally {
      setOtpLoading(false);
    }
  };

  const submitLaunchCliOtp = async () => {
    if (!otpCode.trim()) {
      setOtpError(language === 'id' ? 'Kode OTP wajib diisi!' : 'OTP Code is required!');
      return;
    }

    setOtpLoading(true);
    setOtpError('');
    try {
      const res = await fetch('/api/admin/launch-cli', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          otp: otpCode.trim(),
        })
      });
      const data = await res.json();
      if (data.success) {
        setCliMessage(sT.cliSuccessLaunch);
        setActiveOtpAction('none');
      } else {
        setOtpError(data.message || sT.cliFailLaunch);
      }
    } catch (err: any) {
      setOtpError(err.message || sT.cliErrorLaunch);
    } finally {
      setOtpLoading(false);
    }
  };

  const isReadyToImport = !!selectedTps && !!password && !!file;


  // 2FA States
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [loading2FA, setLoading2FA] = useState(true);
  const [showSetup, setShowSetup] = useState(false);
  const [secret, setSecret] = useState('');
  const [otpauthUrl, setOtpauthUrl] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Developer Mode States
  const [developerMode, setDeveloperMode] = useState(false);
  const [showDevSetup, setShowDevSetup] = useState(false);
  const [devOtpCode, setDevOtpCode] = useState('');
  const [devError, setDevError] = useState('');
  const [devSuccess, setDevSuccess] = useState('');
  const [devChaosActive, setDevChaosActive] = useState(false);
  const [devTestingActive, setDevTestingActive] = useState(false);

  // CLI State
  const [isLaunchingCLI, setIsLaunchingCLI] = useState(false);
  const [isReloadingEnv, setIsReloadingEnv] = useState(false);
  const [cliMessage, setCliMessage] = useState('');

  // Merkle Root Manager State
  interface MerkleRootMeta {
    merkleRoot: string;
    province: string;
    city: string;
    district: string;
    village: string;
    locationType: 'DOMESTIC' | 'OVERSEAS';
    overseasCountry: string;
    overseasEmbassy: string;
    createdAt: string;
    tpsId: number;
    registeredVoters: number;
  }
  const [merkleRoots, setMerkleRoots] = useState<MerkleRootMeta[]>([]);
  const [mrMessage, setMrMessage] = useState('');

  // Theme-sensitive styles
  const isDark = theme === 'dark';
  const colors = {
    divider: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)',
    text: isDark ? '#ECECEC' : '#111111',
    textMid: isDark ? '#AAAAAA' : '#3a3a3a',
    textSub: isDark ? '#606060' : '#888888',
    cardBg: isDark ? 'rgba(255, 255, 255, 0.02)' : 'rgba(255, 255, 255, 0.65)',
    cardBorder: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.06)',
    setupBg: isDark ? 'rgba(15, 23, 42, 0.6)' : 'rgba(0, 0, 0, 0.02)',
    setupBorder: isDark ? '#1e293b' : 'rgba(0, 0, 0, 0.06)',
    setupText: isDark ? '#cbd5e1' : '#334155',
    inputBg: isDark ? '#1e293b' : '#ffffff',
    inputBorder: isDark ? '#475569' : '#cbd5e1',
    inputText: isDark ? '#ffffff' : '#0f172a',
    warningBg: isDark ? 'rgba(239, 68, 68, 0.05)' : 'rgba(239, 68, 68, 0.03)',
    warningBorder: isDark ? 'rgba(239, 68, 68, 0.2)' : 'rgba(239, 68, 68, 0.15)',
    warningText: isDark ? '#f87171' : '#dc2626',
    activeTabBg: isDark ? 'rgba(59, 130, 246, 0.15)' : 'rgba(59, 130, 246, 0.08)',
    sidebarTitle: isDark ? '#94a3b8' : '#475569'
  };

  const loadMerkleRoots = () => {
    try {
      const stored = JSON.parse(localStorage.getItem('generatedMerkleRoots') || '[]');
      setMerkleRoots(stored);
    } catch (e) {
      console.error('Gagal memuat generatedMerkleRoots', e);
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem('barcodeSettings');
    if (saved) {
      try {
        setSettings(JSON.parse(saved));
      } catch (e) {
        console.error("Gagal membaca pengaturan barcode", e);
      }
    }

    // Ambil status 2FA dari server
    fetch('/api/admin/2fa/status')
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          setTwoFactorEnabled(data.enabled);
        }
        setLoading2FA(false);
      })
      .catch(err => {
        console.error('Gagal memuat status 2FA:', err);
        setLoading2FA(false);
      });

    // Ambil status Developer Mode dari localStorage
    const isDev = localStorage.getItem('developerMode') === 'true';
    setDeveloperMode(isDev);

    const chaosActive = localStorage.getItem('devChaosActive') !== 'false';
    const testingActive = localStorage.getItem('devTestingActive') !== 'false';
    setDevChaosActive(chaosActive);
    setDevTestingActive(testingActive);

    // Load Merkle Roots
    loadMerkleRoots();
  }, []);

  const handleToggleChaos = (val: boolean) => {
    setDevChaosActive(val);
    localStorage.setItem('devChaosActive', val ? 'true' : 'false');
  };

  const handleToggleTesting = (val: boolean) => {
    setDevTestingActive(val);
    localStorage.setItem('devTestingActive', val ? 'true' : 'false');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setSettings(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSave = () => {
    localStorage.setItem('barcodeSettings', JSON.stringify(settings));
    setShowSuccess(true);
    setTimeout(() => setShowSuccess(false), 3000);
  };

  const handleToggleDevMode = async () => {
    setDevError('');
    setDevSuccess('');
    if (developerMode) {
      setDeveloperMode(false);
      localStorage.removeItem('developerMode');
      setDevSuccess(language === 'id' ? 'Mode Developer dinonaktifkan.' : 'Developer Mode disabled.');
    } else {
      if (!twoFactorEnabled) {
        setDevError(sTDev.devRequired2FA);
        return;
      }
      setDeveloperMode(true);
      setShowDevSetup(true);
      setDevOtpCode('');
    }
  };

  const handleCancelDevMode = () => {
    setShowDevSetup(false);
    setDeveloperMode(false);
    setDevOtpCode('');
    setDevError('');
  };

  const handleVerifyDevMode = async () => {
    setDevError('');
    setDevSuccess('');
    if (!devOtpCode) {
      setDevError(sT.authCodeRequired);
      return;
    }
    try {
      const res = await fetch('/api/admin/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', token: devOtpCode })
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem('developerMode', 'true');
        setDeveloperMode(true);
        setShowDevSetup(false);
        setDevOtpCode('');
        setDevSuccess(language === 'id' ? 'Mode Developer berhasil diaktifkan!' : 'Developer Mode successfully enabled!');
      } else {
        setDevError(data.message || sT.authCodeMismatch);
      }
    } catch (err: any) {
      setDevError(err.message || (language === 'id' ? 'Terjadi kesalahan.' : 'An error occurred.'));
    }
  };

  const handleInitiate2FA = async () => {
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const res = await fetch('/api/admin/2fa/setup', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setSecret(data.secret);
        setOtpauthUrl(data.otpauth);
        setShowSetup(true);
      } else {
        setErrorMessage(data.message || sT.authSetupFailed);
      }
    } catch (err: any) {
      setErrorMessage(err.message || (language === 'id' ? 'Terjadi kesalahan.' : 'An error occurred.'));
    }
  };

  const handleVerifyAndEnable = async () => {
    setErrorMessage('');
    setSuccessMessage('');
    if (!verificationCode) {
      setErrorMessage(sT.authCodeRequired);
      return;
    }
    try {
      const res = await fetch('/api/admin/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'enable', token: verificationCode, secret })
      });
      const data = await res.json();
      if (data.success) {
        setTwoFactorEnabled(true);
        setShowSetup(false);
        setSecret('');
        setOtpauthUrl('');
        setVerificationCode('');
        setSuccessMessage(sT.authSuccessEnabled);
      } else {
        setErrorMessage(data.message || sT.authCodeMismatch);
      }
    } catch (err: any) {
      setErrorMessage(err.message || (language === 'id' ? 'Terjadi kesalahan.' : 'An error occurred.'));
    }
  };

  const handleDisable2FA = async () => {
    setErrorMessage('');
    setSuccessMessage('');
    if (!verificationCode) {
      setErrorMessage(sT.authCodeRequired);
      return;
    }
    try {
      const res = await fetch('/api/admin/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'disable', token: verificationCode })
      });
      const data = await res.json();
      if (data.success) {
        setTwoFactorEnabled(false);
        setVerificationCode('');
        setSuccessMessage(sT.authSuccessDisabled);
      } else {
        setErrorMessage(data.message || sT.authCodeMismatch);
      }
    } catch (err: any) {
      setErrorMessage(err.message || (language === 'id' ? 'Terjadi kesalahan.' : 'An error occurred.'));
    }
  };

  const handleLaunchCLI = async () => {
    if (!twoFactorEnabled) {
      setCliMessage(language === 'id'
        ? 'Harap aktifkan Google Authenticator (2FA) terlebih dahulu.'
        : 'Please enable Google Authenticator (2FA) first.'
      );
      return;
    }
    if (!activeAccount) {
      setCliMessage(language === 'id'
        ? 'Dompet admin tidak terhubung! Harap hubungkan dompet Anda terlebih dahulu.'
        : 'Admin wallet not connected! Please connect your wallet first.'
      );
      return;
    }

    setOtpCode('');
    setOtpError('');
    setOtpLoading(false);
    setActiveOtpAction('launch_cli');
  };

  const handleReloadEnv = async () => {
    setIsReloadingEnv(true);
    setCliMessage('');
    try {
      const res = await fetch('/api/admin/reload-env', {
        method: 'POST',
      });
      const data = await res.json();
      if (data.success) {
        setCliMessage(
          language === 'id'
            ? 'Konfigurasi .env berhasil dimuat ulang ke memori bilik suara!'
            : 'Configuration (.env) has been successfully reloaded into booth memory!'
        );
      } else {
        setCliMessage(
          (language === 'id' ? 'Gagal memuat ulang konfigurasi: ' : 'Failed to reload config: ') +
          data.message
        );
      }
    } catch (err: any) {
      setCliMessage(
        (language === 'id' ? 'Terjadi kesalahan: ' : 'An error occurred: ') + err.message
      );
    } finally {
      setIsReloadingEnv(false);
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // ZK-DID Master Key Authority Handlers (menggunakan global OTP modal)
  // ──────────────────────────────────────────────────────────────────────────

  /** "Buka Master Key Authority" — buka global OTP modal (zkdid_auth) */
  const handleZkDidAuthAccess = () => {
    if (!twoFactorEnabled) {
      setZkDidMessage('Harap aktifkan Google Authenticator (2FA) terlebih dahulu.');
      return;
    }
    if (!activeAccount) {
      setZkDidMessage('Wallet admin belum terhubung. Hubungkan wallet terlebih dahulu.');
      return;
    }
    setZkDidMessage('');
    setOtpCode('');
    setOtpError('');
    setOtpLoading(false);
    setActiveOtpAction('zkdid_auth');
  };

  /** "Launch CLI ZK-DID" — buka global OTP modal (zkdid_cli) */
  const handleZkDidLaunchCLI = () => {
    if (!twoFactorEnabled) {
      setZkDidMessage('Harap aktifkan Google Authenticator (2FA) terlebih dahulu.');
      return;
    }
    setZkDidMessage('');
    setOtpCode('');
    setOtpError('');
    setOtpLoading(false);
    setActiveOtpAction('zkdid_cli');
  };

  /**
   * Submit OTP untuk zkdid_auth:
   * 1. Verifikasi OTP via server
   * 2. Jika berhasil → tutup modal → langsung trigger wallet sign
   * 3. Wallet sign berhasil → unlock panel
   */
  const submitZkDidAuthOtp = async () => {
    if (!otpCode.trim()) { setOtpError('Kode OTP wajib diisi!'); return; }
    setOtpLoading(true);
    setOtpError('');
    try {
      const res = await fetch('/api/admin/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', token: otpCode.trim() }),
      });
      const data = await res.json();
      if (data.success || data.bypassed) {
        setActiveOtpAction('none'); // tutup modal
        // Auto-trigger wallet sign segera
        if (!activeAccount) { setZkDidMessage('Wallet tidak terhubung.'); return; }
        try {
          const msg = `Authorize ZK-DID Master Key Authority Access\nTimestamp: ${new Date().toISOString()}\nAction: Settings > Keamanan > Master Key Authority`;
          const sig = await activeAccount.signMessage({ message: msg });
          if (sig) {
            setZkDidUnlocked(true);
            setZkDidWalletSigned(true);
            setZkDidMessage('Akses diberikan. Panel Master Key Authority terbuka.');
          }
        } catch (signErr: any) {
          const cancelled = signErr.message?.includes('rejected') || signErr.message?.includes('denied') || signErr.message?.includes('cancelled');
          setZkDidMessage(cancelled ? 'Penandatanganan dibatalkan. Coba lagi.' : 'Gagal sign wallet: ' + signErr.message);
        }
      } else {
        setOtpError(data.message || 'Kode OTP tidak valid atau sudah kadaluarsa.');
      }
    } catch (err: any) {
      setOtpError(err.message || 'Terjadi kesalahan saat verifikasi.');
    } finally {
      setOtpLoading(false);
    }
  };

  /**
   * Submit OTP untuk zkdid_cli:
   * Verifikasi OTP → launch scripts/set-zkdid-key.ts di terminal baru
   */
  const submitZkDidCliOtp = async () => {
    if (!otpCode.trim()) { setOtpError('Kode OTP wajib diisi!'); return; }
    setOtpLoading(true);
    setOtpError('');
    try {
      const res = await fetch('/api/admin/launch-cli', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: otpCode.trim(), type: 'zkdid' }),
      });
      const data = await res.json();
      if (data.success) {
        setZkDidMessage('CLI ZK-DID Key Manager berhasil diluncurkan. Masukkan key baru di terminal, lalu klik "Terapkan Kunci Baru".');
        setActiveOtpAction('none');
      } else {
        setOtpError(data.message || 'Gagal meluncurkan CLI.');
      }
    } catch (err: any) {
      setOtpError(err.message || 'Terjadi kesalahan.');
    } finally {
      setOtpLoading(false);
    }
  };

  /** Terapkan Kunci Baru (reload .env tanpa restart) */
  const handleZkDidReloadEnv = async () => {
    setIsReloadingEnv(true);
    setZkDidMessage('');
    try {
      const res = await fetch('/api/admin/reload-env', { method: 'POST' });
      const data = await res.json();
      setZkDidMessage(data.success
        ? 'Konfigurasi .env berhasil dimuat ulang ke memori server!'
        : 'Gagal reload konfigurasi: ' + data.message
      );
    } catch (err: any) {
      setZkDidMessage('Terjadi kesalahan: ' + err.message);
    } finally {
      setIsReloadingEnv(false);
    }
  };

  /** Test VC issuance to verify master keypair works */
  const handleZkDidTestVC = async () => {
    if (!zkDidTestNik) return;
    setZkDidTestLoading(true);
    setZkDidTestResult(null);
    try {
      const salt = zkDidTestSalt ||
        Array.from(crypto.getRandomValues(new Uint8Array(32)))
          .map(b => b.toString(16).padStart(2, '0')).join('');
      const voterLeafRaw = await crypto.subtle.digest('SHA-256',
        new TextEncoder().encode(zkDidTestNik + salt));
      const voterLeaf = '0x' + Array.from(new Uint8Array(voterLeafRaw))
        .map(b => b.toString(16).padStart(2, '0')).join('');

      const res = await fetch('/api/zkdid/issue-credential', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nik: zkDidTestNik,
          salt,
          voterLeaf,
          tpsId: Number(zkDidTestTpsId) || 1,
        }),
      });
      const data = await res.json();
      setZkDidTestResult({
        success: data.success,
        message: data.message || (data.success ? 'Sukses' : 'Gagal'),
        credential: data.credential,
      });
    } catch (err: any) {
      setZkDidTestResult({ success: false, message: 'Error: ' + err.message });
    } finally {
      setZkDidTestLoading(false);
    }
  };


  return (
    <SidebarLayout title={t.pengaturan}>
      <div style={{ display: 'flex', flexDirection: 'row', width: '100%', margin: '0', alignItems: 'stretch' }} className="flex-col md:flex-row gap-0">

        {/* LEFT SETTINGS SIDEBAR */}
        <div style={{ width: '240px', flexShrink: 0, paddingRight: '2rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', borderRight: `1px solid ${colors.divider}` }} className="w-full md:w-[240px]">

          {/* Group 1: General */}
          <div style={{ fontSize: '0.68rem', fontWeight: 800, color: colors.textSub, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '0.5rem 0.75rem 0.25rem 0.75rem' }}>
            {getSL(language).catGeneral}
          </div>

          <button
            onClick={() => setActiveTab('barcode')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1rem', borderRadius: '12px', border: 'none', cursor: 'pointer', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600, transition: 'all 0.2s',
              background: activeTab === 'barcode' ? colors.activeTabBg : 'transparent',
              color: activeTab === 'barcode' ? '#60a5fa' : colors.textMid,
              borderLeft: activeTab === 'barcode' ? '3px solid #60a5fa' : '3px solid transparent',
            }}
            className={theme === 'dark' ? "hover:bg-white/5 hover:text-white" : "hover:bg-black/5 hover:text-black"}
          >
            <Printer size={18} />
            <span>{sT.tabBarcode}</span>
          </button>

          {/* Group 2: Security */}
          <div style={{ fontSize: '0.68rem', fontWeight: 800, color: colors.textSub, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '1rem 0.75rem 0.25rem 0.75rem' }}>
            {getSL(language).catSecurity}
          </div>

          <button
            onClick={() => setActiveTab('2fa')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1rem', borderRadius: '12px', border: 'none', cursor: 'pointer', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600, transition: 'all 0.2s',
              background: activeTab === '2fa' ? colors.activeTabBg : 'transparent',
              color: activeTab === '2fa' ? '#60a5fa' : colors.textMid,
              borderLeft: activeTab === '2fa' ? '3px solid #60a5fa' : '3px solid transparent',
            }}
            className={theme === 'dark' ? "hover:bg-white/5 hover:text-white" : "hover:bg-black/5 hover:text-black"}
          >
            <LockKeyhole size={18} />
            <span>{sT.tab2fa}</span>
          </button>

          <button
            onClick={() => setActiveTab('private-key')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1rem', borderRadius: '12px', border: 'none', cursor: 'pointer', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600, transition: 'all 0.2s',
              background: activeTab === 'private-key' ? colors.activeTabBg : 'transparent',
              color: activeTab === 'private-key' ? '#60a5fa' : colors.textMid,
              borderLeft: activeTab === 'private-key' ? '3px solid #60a5fa' : '3px solid transparent',
            }}
            className={theme === 'dark' ? "hover:bg-white/5 hover:text-white" : "hover:bg-black/5 hover:text-black"}
          >
            <KeyRound size={18} />
            <span>{sT.tabPrivateKey}</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('master-key-authority');
              // Reset auth state each time tab is opened for security
              setZkDidOtpVerified(false);
              setZkDidWalletSigned(false);
              setZkDidUnlocked(false);
              setZkDidMessage('');
              setZkDidGenResult(null);
              setZkDidTestResult(null);
            }}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1rem', borderRadius: '12px', border: 'none', cursor: 'pointer', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600, transition: 'all 0.2s',
              background: activeTab === 'master-key-authority' ? colors.activeTabBg : 'transparent',
              color: activeTab === 'master-key-authority' ? '#60a5fa' : colors.textMid,
              borderLeft: activeTab === 'master-key-authority' ? '3px solid #60a5fa' : '3px solid transparent',
            }}
            className={theme === 'dark' ? "hover:bg-white/5 hover:text-white" : "hover:bg-black/5 hover:text-black"}
          >
            <Shield size={18} />
            <span>{sT.tabMasterKey}</span>
          </button>

          {/* Group 3: Data */}
          <div style={{ fontSize: '0.68rem', fontWeight: 800, color: colors.textSub, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '1rem 0.75rem 0.25rem 0.75rem' }}>
            {getSL(language).catData}
          </div>

          <button
            onClick={() => { setActiveTab('import-whitelist'); fetchImportLogs(); }}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1rem', borderRadius: '12px', border: 'none', cursor: 'pointer', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600, transition: 'all 0.2s',
              background: activeTab === 'import-whitelist' ? colors.activeTabBg : 'transparent',
              color: activeTab === 'import-whitelist' ? '#60a5fa' : colors.textMid,
              borderLeft: activeTab === 'import-whitelist' ? '3px solid #60a5fa' : '3px solid transparent',
            }}
            className={theme === 'dark' ? "hover:bg-white/5 hover:text-white" : "hover:bg-black/5 hover:text-black"}
          >
            <Database size={18} />
            <span>{sTImport.tabImportWhitelist}</span>
          </button>

          <button
            onClick={() => { setActiveTab('merkle-root'); loadMerkleRoots(); setMrMessage(''); }}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1rem', borderRadius: '12px', border: 'none', cursor: 'pointer', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600, transition: 'all 0.2s',
              background: activeTab === 'merkle-root' ? colors.activeTabBg : 'transparent',
              color: activeTab === 'merkle-root' ? '#60a5fa' : colors.textMid,
              borderLeft: activeTab === 'merkle-root' ? '3px solid #60a5fa' : '3px solid transparent',
            }}
            className={theme === 'dark' ? "hover:bg-white/5 hover:text-white" : "hover:bg-black/5 hover:text-black"}
          >
            <Database size={18} />
            <span>{sTMR.tabMerkleRoot}</span>
            {merkleRoots.length > 0 && (
              <span style={{ marginLeft: 'auto', background: '#3b82f6', color: '#fff', borderRadius: '9999px', fontSize: '0.65rem', fontWeight: 800, padding: '1px 7px', minWidth: '20px', textAlign: 'center' }}>{merkleRoots.length}</span>
            )}
          </button>

          {/* Group 4: Experimental */}
          <div style={{ fontSize: '0.68rem', fontWeight: 800, color: colors.textSub, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '1rem 0.75rem 0.25rem 0.75rem' }}>
            {getSL(language).catExperimental}
          </div>

          <button
            onClick={() => setActiveTab('developer-mode')}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.65rem 1rem', borderRadius: '12px', border: 'none', cursor: 'pointer', textAlign: 'left', fontSize: '0.875rem', fontWeight: 600, transition: 'all 0.2s',
              background: activeTab === 'developer-mode' ? colors.activeTabBg : 'transparent',
              color: activeTab === 'developer-mode' ? '#60a5fa' : colors.textMid,
              borderLeft: activeTab === 'developer-mode' ? '3px solid #60a5fa' : '3px solid transparent',
            }}
            className={theme === 'dark' ? "hover:bg-white/5 hover:text-white" : "hover:bg-black/5 hover:text-black"}
          >
            <Terminal size={18} />
            <span>{sTDev.tabDevMode}</span>
          </button>

        </div>

        {/* RIGHT SETTINGS CONTENT PANEL */}
        <div style={{ flexGrow: 1, minWidth: 0, margin: 0, paddingLeft: '2rem', display: 'flex', flexDirection: 'column' }} className="w-full mt-6 md:mt-0">
           {/* Barcode tab: full-width two-card layout OUTSIDE the normal card */}
          {activeTab === 'barcode' && (
            <div style={{ display: 'flex', flexDirection: 'row', gap: '1.5rem', alignItems: 'flex-start', width: '100%', flexWrap: 'wrap' }} className="flex-col md:flex-row">

              {/* LEFT CARD: Settings Form */}
              <div style={{ flex: '1 1 0', minWidth: '380px', maxWidth: '860px', background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: '16px', padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

                <div>
                  <h2 style={{ fontSize: '1.375rem', fontWeight: 700, color: colors.text, marginBottom: '0.35rem', letterSpacing: '-0.01em' }}>{t.pengaturan} Barcode</h2>
                  <p style={{ fontSize: '0.8125rem', color: colors.textMid }}>{t.barcodeSettingsDesc}</p>
                </div>

                {showSuccess && (
                  <div className="alert alert-success">
                    <CheckCircle size={20} />
                    <span>{t.settingsSaved}</span>
                  </div>
                )}

                {/* KPU Logo Upload */}
                <div style={{ background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)', border: `1px solid ${colors.divider}`, borderRadius: '12px', padding: '1rem 1.25rem' }}>
                  <label style={{ fontSize: '0.8125rem', fontWeight: 700, color: colors.text, display: 'block', marginBottom: '0.5rem' }}>
                    {getSL(language).logoLabel}
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ width: '52px', height: '52px', borderRadius: '8px', border: `1px solid ${colors.divider}`, overflow: 'hidden', background: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {logoPreview ? (
                        <img src={logoPreview} alt="Logo Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                      ) : (
                        <img src="/kpu-logo.png" alt="KPU Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      )}
                    </div>
                    <div style={{ flex: 1 }}>
                      <label htmlFor="logo-upload-input" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)', color: colors.text, border: `1px solid ${colors.divider}`, borderRadius: '8px', padding: '0.45rem 0.9rem', fontSize: '0.8rem', fontWeight: 600 }}>
                        <Upload size={14} />
                        {language === 'id' ? 'Upload Logo' : 'Upload Logo'}
                      </label>
                      <input id="logo-upload-input" type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLogoUpload} />
                      <p style={{ fontSize: '0.7rem', color: colors.textSub, marginTop: '0.35rem', margin: 0 }}>
                        {language === 'id' ? 'Format: PNG, SVG, JPG.' : 'Format: PNG, SVG, JPG.'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="form-group" style={{ marginBottom: '0', display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
                  <label className="form-label" style={{ color: colors.text, fontSize: '0.8125rem', fontWeight: 700 }}>{t.headerTextLabel}</label>
                  <textarea className="form-input" name="headerText" rows={2} value={settings.headerText} onChange={handleChange} placeholder="Komisi Pemilihan Umum..." style={{ background: colors.inputBg, border: `1px solid ${colors.inputBorder}`, color: colors.inputText, padding: '0.65rem 0.875rem', borderRadius: '10px', fontSize: '0.875rem', resize: 'none', outline: 'none' }} />
                  <p style={{ fontSize: '0.7rem', color: colors.textSub, marginTop: '0.2rem', margin: 0 }}>{t.headerTextHint}</p>
                </div>

                <div style={{ borderTop: `1px dashed ${colors.divider}`, margin: '0.25rem 0' }} />
                <h4 style={{ fontSize: '0.875rem', fontWeight: 700, color: colors.text, margin: '0' }}>{t.warningsList}</h4>

                <div className="form-group" style={{ marginBottom: '0', display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
                  <label className="form-label" style={{ color: colors.text, fontSize: '0.8125rem', fontWeight: 700 }}>{t.warning1Label}</label>
                  <input type="text" className="form-input" name="warning1" value={settings.warning1} onChange={handleChange} style={{ background: colors.inputBg, border: `1px solid ${colors.inputBorder}`, color: colors.inputText, padding: '0.65rem 0.875rem', borderRadius: '10px', fontSize: '0.875rem', outline: 'none' }} />
                </div>

                <div className="form-group" style={{ marginBottom: '0', display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
                  <label className="form-label" style={{ color: colors.text, fontSize: '0.8125rem', fontWeight: 700 }}>{t.warning2Label}</label>
                  <input type="text" className="form-input" name="warning2" value={settings.warning2} onChange={handleChange} style={{ background: colors.inputBg, border: `1px solid ${colors.inputBorder}`, color: colors.inputText, padding: '0.65rem 0.875rem', borderRadius: '10px', fontSize: '0.875rem', outline: 'none' }} />
                </div>

                <div className="form-group" style={{ marginBottom: '0', display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
                  <label className="form-label" style={{ color: colors.text, fontSize: '0.8125rem', fontWeight: 700 }}>{t.warning3Label}</label>
                  <textarea className="form-input" name="warning3" rows={2} value={settings.warning3} onChange={handleChange} style={{ background: colors.inputBg, border: `1px solid ${colors.inputBorder}`, color: colors.inputText, padding: '0.65rem 0.875rem', borderRadius: '10px', fontSize: '0.875rem', resize: 'none', outline: 'none' }} />
                </div>

                <button className="btn btn-primary" onClick={handleSave} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center', padding: '0.75rem 1.25rem', borderRadius: '10px', fontSize: '0.875rem', background: '#3b82f6', color: '#ffffff', border: 'none', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 4px 12px rgba(59,130,246,0.2)' }}>
                  <Save size={18} />
                  {t.saveSettingsBtn}
                </button>

              </div>

              {/* RIGHT CARD: Live Barcode Preview */}
              <div style={{ width: '340px', flexShrink: 0, background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: '16px', padding: '1.25rem 1.25rem 1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', position: 'sticky', top: '1rem', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -2px rgba(0, 0, 0, 0.03)' }}>

                <span style={{ fontSize: '0.7rem', fontWeight: 800, color: colors.textSub, textTransform: 'uppercase', letterSpacing: '0.08em', alignSelf: 'flex-start', margin: 0 }}>
                  ▶ {getSL(language).previewLabel}
                </span>

                {/* The actual printed barcode card — matches physical print */}
                <div style={{
                  width: '100%',
                  background: '#ffffff',
                  color: '#000000',
                  border: '1px solid #d0d0d0',
                  borderRadius: '14px',
                  padding: '1.25rem 1.25rem 1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  boxShadow: '0 4px 20px -2px rgba(0,0,0,0.12)',
                  fontFamily: '"Inter", Arial, sans-serif',
                }}>

                  {/* Header: Logo + Institution name */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                    <div style={{ width: '48px', height: '48px', flexShrink: 0 }}>
                      {logoPreview ? (
                        <img src={logoPreview} alt="KPU Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                      ) : (
                        <img src="/kpu-logo.png" alt="KPU Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      )}
                    </div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.02em', lineHeight: '1.45', color: '#000', whiteSpace: 'pre-line' }}>
                      {settings.headerText || 'KOMISI PEMILIHAN UMUM\nREPUBLIK INDONESIA'}
                    </div>
                  </div>

                  {/* QR Code — large, centered */}
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
                    <QRCodeSVG value="https://daybreak.kpu.go.id/tps/preview-verification-data" size={200} level="M" includeMargin={false} />
                  </div>

                  {/* Region text — bold, centered, uppercase */}
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.03em', lineHeight: '1.5', marginBottom: '1rem', color: '#000' }}>
                    LATIUNG, TEUPAH SELATAN, KABUPATEN SIMEULUE, ACEH
                  </div>

                  {/* Dashed separator */}
                  <div style={{ borderTop: '1.5px dashed #b0b0b0', marginBottom: '0.85rem' }} />

                  {/* Warnings section */}
                  <div style={{ fontSize: '0.72rem', color: '#000', lineHeight: '1.6' }}>
                    <div style={{ fontWeight: 700, marginBottom: '0.4rem' }}>{getSL(language).warnHeader}</div>
                    <ol style={{ paddingLeft: '1.1rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <li>{settings.warning1 || 'Jangan membuang kertas barcode jika belum digunakan.'}</li>
                      <li>{settings.warning2 || 'Barcode hanya berlaku pada TPS yang anda tempati saat ini.'}</li>
                      <li>{settings.warning3 || 'Barcode ini hanya untuk sekali pakai, pastikan untuk membuang kertas ke tempat yang seharusnya.'}</li>
                    </ol>
                  </div>

                </div>

                <span style={{ fontSize: '0.6rem', fontWeight: 700, color: colors.textSub, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  {getSL(language).previewTag}
                </span>
              </div>

            </div>
          )}

          {/* All other tabs: wrapped inside the single shared card */}
          {activeTab !== 'barcode' && activeTab !== 'import-whitelist' && (
            <div className="card" style={{ margin: 0, width: '100%', maxWidth: '860px', background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: '16px', padding: '2rem' }}>

              {/* 2. AUTHENTICATOR (2FA) VIEW */}
              {activeTab === '2fa' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: colors.text, marginBottom: '0.5rem' }}>{sT.authTitle}</h2>
                    <p style={{ fontSize: '0.875rem', color: colors.textMid }}>
                      {sT.authDesc}
                    </p>
                  </div>

                  {errorMessage && (
                    <div className="alert" style={{ background: colors.warningBg, border: `1px solid ${colors.warningBorder}`, padding: '0.75rem', borderRadius: '8px', color: colors.warningText, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <AlertTriangle size={18} />
                      <span>{errorMessage}</span>
                    </div>
                  )}
                  {successMessage && (
                    <div className="alert" style={{ background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.2)', padding: '0.75rem', borderRadius: '8px', color: '#4ade80', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <CheckCircle size={18} />
                      <span>{successMessage}</span>
                    </div>
                  )}

                  {loading2FA ? (
                    <p style={{ color: colors.textMid, fontSize: '0.875rem' }}>{sT.authLoading}</p>
                  ) : !twoFactorEnabled ? (
                    !showSetup ? (
                      <button className="btn btn-primary" onClick={handleInitiate2FA} style={{ padding: '0.875rem', fontWeight: 700 }}>
                        {sT.authEnableBtn}
                      </button>
                    ) : (
                      <div style={{ background: colors.setupBg, padding: '1.5rem', borderRadius: '12px', border: `1px solid ${colors.setupBorder}` }}>
                        <h4 style={{ color: '#38bdf8', fontSize: '0.9rem', fontWeight: 600, marginBottom: '1rem' }}>{sT.authStepTitle}</h4>
                        <ol style={{ paddingLeft: '1.25rem', color: colors.setupText, fontSize: '0.875rem', listStyleType: 'decimal' }}>
                          <li style={{ marginBottom: '1rem' }}>
                            {sT.authStep1}
                          </li>
                          <li style={{ marginBottom: '1rem' }}>
                            {sT.authStep2}
                            <div style={{ background: 'white', padding: '1rem', display: 'inline-block', borderRadius: '8px', marginTop: '0.75rem', marginBottom: '0.5rem' }}>
                              {otpauthUrl && <QRCodeSVG value={otpauthUrl} size={160} />}
                            </div>
                            <div style={{ color: colors.textMid, fontSize: '0.75rem', marginTop: '0.25rem' }}>
                              {sT.authBackupKey} <code style={{ color: '#fbbf24', background: isDark ? '#1e293b' : '#f1f5f9', padding: '0.2rem 0.4rem', borderRadius: '4px', fontFamily: 'monospace' }}>{secret}</code>
                            </div>
                          </li>
                          <li style={{ marginBottom: '1rem' }}>
                            {sT.authStep3}
                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', maxWidth: '300px' }}>
                              <input
                                type="text"
                                placeholder={sT.authOtpPlaceholder}
                                maxLength={6}
                                className="form-input"
                                style={{ textAlign: 'center', fontSize: '1.25rem', letterSpacing: '2px', background: colors.inputBg, border: `1px solid ${colors.inputBorder}`, color: colors.inputText }}
                                value={verificationCode}
                                onChange={e => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                              />
                              <button className="btn btn-primary" onClick={handleVerifyAndEnable}>
                                {sT.authVerifyBtn}
                              </button>
                            </div>
                          </li>
                        </ol>
                        <button className="btn" onClick={() => { setShowSetup(false); setSecret(''); setOtpauthUrl(''); setVerificationCode(''); }} style={{ marginTop: '1.5rem', background: isDark ? '#334155' : '#e2e8f0', color: isDark ? 'white' : '#334155' }}>
                          {sT.authCancelBtn}
                        </button>
                      </div>
                    )
                  ) : (
                    <div style={{ background: colors.setupBg, padding: '1.5rem', borderRadius: '12px', border: `1px solid ${colors.setupBorder}` }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#4ade80', fontWeight: 'bold', marginBottom: '1rem' }}>
                        <CheckCircle size={18} />
                        <span>{sT.authStatusActive}</span>
                      </div>
                      <p style={{ fontSize: '0.875rem', color: colors.setupText, marginBottom: '1.5rem' }}>
                        {sT.authActiveDesc}
                      </p>
                      <div style={{ display: 'flex', gap: '0.5rem', maxWidth: '350px' }}>
                        <input
                          type="text"
                          placeholder={sT.authOtpCurrentPlaceholder}
                          maxLength={6}
                          className="form-input"
                          style={{ textAlign: 'center', background: colors.inputBg, border: `1px solid ${colors.inputBorder}`, color: colors.inputText }}
                          value={verificationCode}
                          onChange={e => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                        />
                        <button className="btn" onClick={handleDisable2FA} style={{ background: '#ef4444', color: 'white' }}>
                          {sT.authDisableBtn}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 3. PRIVATE KEY VIEW */}
              {activeTab === 'private-key' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>

                  {/* Header */}
                  <div>
                    <h2 style={{ fontSize: '1.375rem', fontWeight: 700, color: colors.text, marginBottom: '0.375rem', letterSpacing: '-0.01em' }}>{sT.pkTitle}</h2>
                    <p style={{ fontSize: '0.8125rem', color: colors.textMid, lineHeight: 1.6 }}>{sT.pkDesc}</p>
                  </div>

                  {/* CLI feedback */}
                  {cliMessage && (
                    <div style={{ background: isDark ? 'rgba(34,197,94,0.06)' : 'rgba(34,197,94,0.05)', border: '1px solid rgba(34,197,94,0.2)', padding: '0.875rem 1rem', borderRadius: '10px', fontSize: '0.8125rem', color: '#4ade80', display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                      <CheckCircle size={15} style={{ flexShrink: 0 }} />
                      <span>{cliMessage}</span>
                    </div>
                  )}

                  {/* Security Notice */}
                  <div style={{ background: isDark ? 'rgba(239,68,68,0.04)' : 'rgba(239,68,68,0.03)', border: `1px solid ${isDark ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.15)'}`, padding: '1.125rem 1.25rem', borderRadius: '10px' }}>
                    <p style={{ fontSize: '0.75rem', fontWeight: 700, color: isDark ? '#fca5a5' : '#dc2626', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{sT.pkWarningTitle}</p>
                    <p style={{ fontSize: '0.8125rem', color: colors.textMid, lineHeight: '1.55', margin: 0 }}>{sT.pkWarningDesc}</p>
                  </div>

                  {/* Private Key Status */}
                  <div style={{ padding: '1.25rem', background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)', border: `1px solid ${colors.divider}`, borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                    <p style={{ fontSize: '0.7rem', fontWeight: 700, color: colors.textSub, textTransform: 'uppercase', letterSpacing: '0.08em', margin: 0 }}>{sT.pkStatusTitle}</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', fontSize: '0.8125rem', color: colors.setupText }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#22c55e', flexShrink: 0 }} />
                      <span>{sT.pkStatusInstalled}</span>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: colors.textSub, margin: 0 }}>
                      {sT.pkCurrentKey}&nbsp;<code style={{ fontFamily: 'monospace', color: colors.textMid }}>0x{'*'.repeat(56)}</code>
                    </p>
                  </div>

                  {/* Relayer Wallet Status */}
                  <div style={{ padding: '1.25rem', background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)', border: `1px solid ${colors.divider}`, borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <p style={{ fontSize: '0.7rem', fontWeight: 700, color: colors.textSub, textTransform: 'uppercase', letterSpacing: '0.08em', margin: 0 }}>
                        {language === 'id' ? 'Relayer Wallet — CredentialSystem' : 'Relayer Wallet — CredentialSystem'}
                      </p>
                      <button
                        onClick={fetchRelayerStatus}
                        disabled={isLoadingRelayerStatus}
                        style={{ fontSize: '0.7rem', padding: '0.3rem 0.75rem', borderRadius: '6px', border: `1px solid ${colors.divider}`, background: 'transparent', color: colors.textMid, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.375rem', fontWeight: 600 }}
                      >
                        {isLoadingRelayerStatus ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
                        {language === 'id' ? 'Cek Saldo' : 'Check Balance'}
                      </button>
                    </div>

                    {relayerStatus === null && !isLoadingRelayerStatus && (
                      <p style={{ fontSize: '0.8rem', color: colors.textSub, margin: 0 }}>
                        {language === 'id' ? 'Klik "Cek Saldo" untuk memuat status wallet.' : 'Click "Check Balance" to load wallet status.'}
                      </p>
                    )}
                    {isLoadingRelayerStatus && (
                      <p style={{ fontSize: '0.8rem', color: colors.textSub, margin: 0 }}>{language === 'id' ? 'Memuat...' : 'Loading...'}</p>
                    )}
                    {relayerStatus && !isLoadingRelayerStatus && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {relayerStatus.networkError && (
                          <p style={{ fontSize: '0.8rem', color: '#f87171', margin: 0 }}>{relayerStatus.networkError}</p>
                        )}
                        {relayerStatus.relayerAddress && (
                          <div style={{ fontSize: '0.8rem', color: colors.textMid }}>
                            <span style={{ color: colors.textSub, marginRight: '0.4rem' }}>Address</span>
                            <code style={{ fontFamily: 'monospace', color: colors.textMid, wordBreak: 'break-all' }}>{relayerStatus.relayerAddress}</code>
                          </div>
                        )}
                        {relayerStatus.balance && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                            <div style={{ fontSize: '0.8rem', color: colors.textMid }}>
                              <span style={{ color: colors.textSub, marginRight: '0.4rem' }}>Balance</span>
                              <span style={{ fontWeight: 700, fontFamily: 'monospace', color: relayerStatus.balance.isEnough ? '#4ade80' : '#f87171' }}>
                                {relayerStatus.balance.mon} MON
                              </span>
                            </div>
                            <span style={{ fontSize: '0.7rem', padding: '0.15rem 0.6rem', borderRadius: '4px', background: relayerStatus.balance.isEnough ? 'rgba(74,222,128,0.1)' : 'rgba(248,113,113,0.1)', color: relayerStatus.balance.isEnough ? '#4ade80' : '#f87171', border: `1px solid ${relayerStatus.balance.isEnough ? 'rgba(74,222,128,0.2)' : 'rgba(248,113,113,0.2)'}`, fontWeight: 600 }}>
                              {relayerStatus.balance.isEnough ? (language === 'id' ? 'Cukup' : 'Sufficient') : (language === 'id' ? `Kurang ${relayerStatus.balance.shortfallMon} MON` : `Short ${relayerStatus.balance.shortfallMon} MON`)}
                            </span>
                          </div>
                        )}
                        {relayerStatus.balance && !relayerStatus.balance.isEnough && (
                          <p style={{ fontSize: '0.75rem', color: colors.textMid, margin: 0 }}>
                            {language === 'id'
                              ? `Kirim minimal ${relayerStatus.balance.recommendedMinMon} MON ke address relayer di atas sebelum voting dilanjutkan.`
                              : `Send at least ${relayerStatus.balance.recommendedMinMon} MON to the relayer address above before continuing voting.`
                            }
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <button
                      onClick={handleLaunchCLI}
                      disabled={isLaunchingCLI || isReloadingEnv}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center', padding: '0.875rem 1rem', borderRadius: '10px', background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)', border: `1px solid ${colors.divider}`, cursor: isLaunchingCLI || isReloadingEnv ? 'not-allowed' : 'pointer', fontWeight: 600, color: colors.text, fontSize: '0.8125rem', opacity: isLaunchingCLI || isReloadingEnv ? 0.5 : 1 }}
                    >
                      {isLaunchingCLI ? <Loader2 size={15} className="animate-spin" /> : <Terminal size={15} />}
                      <span>{isLaunchingCLI ? sT.pkBtnLoading : sT.pkBtnLaunch}</span>
                    </button>

                    <button
                      onClick={handleReloadEnv}
                      disabled={isLaunchingCLI || isReloadingEnv}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center', padding: '0.875rem 1rem', borderRadius: '10px', background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)', border: `1px solid ${colors.divider}`, cursor: isLaunchingCLI || isReloadingEnv ? 'not-allowed' : 'pointer', fontWeight: 600, color: colors.text, fontSize: '0.8125rem', opacity: isLaunchingCLI || isReloadingEnv ? 0.5 : 1 }}
                    >
                      {isReloadingEnv ? <Loader2 size={15} className="animate-spin" /> : <Database size={15} />}
                      <span>{isReloadingEnv ? (language === 'id' ? 'Memuat Ulang...' : 'Reloading...') : (language === 'id' ? 'Terapkan Kunci Baru (Tanpa Restart)' : 'Apply New Key (No Restart)')}</span>
                    </button>
                  </div>

                </div>
              )}

              {/* 3b. MASTER KEY AUTHORITY VIEW */}
              {activeTab === 'master-key-authority' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>

                  {/* Header */}
                  <div>
                    <h2 style={{ fontSize: '1.375rem', fontWeight: 700, color: colors.text, marginBottom: '0.375rem', letterSpacing: '-0.01em' }}>{sT.mkaTitle}</h2>
                    <p style={{ fontSize: '0.8125rem', color: colors.textMid, lineHeight: 1.6 }}>{sT.mkaDesc}</p>
                  </div>

                  {/* Feedback message */}
                  {zkDidMessage && (
                    <div style={{ background: zkDidMessage.includes('Gagal') || zkDidMessage.includes('dibatalkan') ? (isDark ? 'rgba(239,68,68,0.06)' : 'rgba(239,68,68,0.04)') : (isDark ? 'rgba(34,197,94,0.06)' : 'rgba(34,197,94,0.04)'), border: `1px solid ${zkDidMessage.includes('Gagal') || zkDidMessage.includes('dibatalkan') ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)'}`, padding: '0.875rem 1rem', borderRadius: '10px', fontSize: '0.8125rem', color: zkDidMessage.includes('Gagal') || zkDidMessage.includes('dibatalkan') ? '#f87171' : '#4ade80', display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                      <CheckCircle size={15} style={{ flexShrink: 0 }} />
                      <span>{zkDidMessage}</span>
                    </div>
                  )}

                  {/* Security Notice */}
                  <div style={{ background: isDark ? 'rgba(239,68,68,0.04)' : 'rgba(239,68,68,0.03)', border: `1px solid ${isDark ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.15)'}`, padding: '1.125rem 1.25rem', borderRadius: '10px' }}>
                    <p style={{ fontSize: '0.75rem', fontWeight: 700, color: isDark ? '#fca5a5' : '#dc2626', marginBottom: '0.375rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{sT.mkaWarningTitle}</p>
                    <p style={{ fontSize: '0.8125rem', color: colors.textMid, lineHeight: '1.55', margin: 0 }}>{sT.mkaWarningDesc}</p>
                  </div>

                  {/* Status Card */}
                  <div style={{ padding: '1.25rem', background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)', border: `1px solid ${colors.divider}`, borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
                    <p style={{ fontSize: '0.7rem', fontWeight: 700, color: colors.textSub, textTransform: 'uppercase', letterSpacing: '0.08em', margin: 0 }}>{sT.mkaStatusTitle}</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', fontSize: '0.8125rem', color: colors.setupText }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#22c55e', flexShrink: 0 }} />
                      <span>{sT.mkaStatusInstalled}</span>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: colors.textSub, margin: 0 }}>
                      {sT.mkaCurrentKey}
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <button
                      onClick={handleZkDidLaunchCLI}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center', padding: '0.875rem 1rem', borderRadius: '10px', background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)', border: `1px solid ${colors.divider}`, cursor: 'pointer', fontWeight: 600, color: colors.text, fontSize: '0.8125rem' }}
                    >
                      <Terminal size={15} />
                      <span>{sT.mkaBtnLaunch}</span>
                    </button>

                    <button
                      onClick={handleZkDidReloadEnv}
                      disabled={isReloadingEnv}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center', padding: '0.875rem 1rem', borderRadius: '10px', background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)', border: `1px solid ${colors.divider}`, cursor: isReloadingEnv ? 'not-allowed' : 'pointer', fontWeight: 600, color: colors.text, fontSize: '0.8125rem', opacity: isReloadingEnv ? 0.5 : 1 }}
                    >
                      {isReloadingEnv ? <Loader2 size={15} className="animate-spin" /> : <Database size={15} />}
                      <span>{isReloadingEnv ? (language === 'id' ? 'Memuat Ulang...' : 'Reloading...') : sT.mkaBtnReload}</span>
                    </button>
                  </div>

                </div>
              )}

              {/* 4. DEVELOPER MODE VIEW */}
              {activeTab === 'developer-mode' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: colors.text, marginBottom: '0.5rem' }}>{sTDev.devTitle}</h2>
                    <p style={{ fontSize: '0.875rem', color: colors.textMid }}>
                      {sTDev.devDesc}
                    </p>
                  </div>

                  {devError && (
                    <div className="alert" style={{ background: colors.warningBg, border: `1px solid ${colors.warningBorder}`, padding: '0.75rem', borderRadius: '8px', color: colors.warningText, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <AlertTriangle size={18} />
                      <span>{devError}</span>
                    </div>
                  )}
                  {devSuccess && (
                    <div className="alert" style={{ background: 'rgba(34, 197, 94, 0.1)', border: '1px solid rgba(34, 197, 94, 0.2)', padding: '0.75rem', borderRadius: '8px', color: '#4ade80', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <CheckCircle size={18} />
                      <span>{devSuccess}</span>
                    </div>
                  )}

                  <div style={{ background: colors.setupBg, padding: '1.5rem', borderRadius: '12px', border: `1px solid ${colors.setupBorder}`, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <h4 style={{ fontSize: '0.9rem', fontWeight: 700, color: colors.text, marginBottom: '0.25rem' }}>{sTDev.devStatusLabel}</h4>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8125rem', color: developerMode ? '#22c55e' : colors.textSub }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: developerMode ? '#22c55e' : '#ef4444' }} />
                          <span>{developerMode ? sTDev.devStatusActive : sTDev.devStatusInactive}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleDevMode}
                        style={{
                          width: '56px',
                          height: '32px',
                          borderRadius: '9999px',
                          background: developerMode ? '#22c55e' : (isDark ? '#334155' : '#cbd5e1'),
                          padding: '4px',
                          border: 'none',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: developerMode ? 'flex-end' : 'flex-start',
                          transition: 'background-color 0.2s',
                          position: 'relative'
                        }}
                      >
                        <motion.div
                          layout
                          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                          style={{
                            width: '24px',
                            height: '24px',
                            borderRadius: '50%',
                            background: '#ffffff',
                            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)'
                          }}
                        />
                      </button>
                    </div>
                    {developerMode && (
                      <div style={{ borderTop: `1px dashed ${colors.divider}`, paddingTop: '1.25rem', marginTop: '0.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <h5 style={{ fontSize: '0.875rem', fontWeight: 700, color: colors.text, marginBottom: '0.15rem' }}>
                              {sTDev.chaosTitle}
                            </h5>
                            <p style={{ fontSize: '0.75rem', color: colors.textMid, lineHeight: '1.4' }}>
                              {sTDev.chaosDesc}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleChaos(!devChaosActive)}
                            style={{
                              flexShrink: 0,
                              width: '46px',
                              height: '26px',
                              borderRadius: '9999px',
                              background: devChaosActive ? '#22c55e' : (isDark ? '#334155' : '#cbd5e1'),
                              padding: '3px',
                              border: 'none',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: devChaosActive ? 'flex-end' : 'flex-start',
                              transition: 'background-color 0.2s',
                            }}
                          >
                            <motion.div
                              layout
                              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                              style={{
                                width: '20px',
                                height: '20px',
                                borderRadius: '50%',
                                background: '#ffffff',
                                boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)',
                              }}
                            />
                          </button>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <h5 style={{ fontSize: '0.875rem', fontWeight: 700, color: colors.text, marginBottom: '0.15rem' }}>
                              {sTDev.testingTitle}
                            </h5>
                            <p style={{ fontSize: '0.75rem', color: colors.textMid, lineHeight: '1.4' }}>
                              {sTDev.testingDesc}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleTesting(!devTestingActive)}
                            style={{
                              flexShrink: 0,
                              width: '46px',
                              height: '26px',
                              borderRadius: '9999px',
                              background: devTestingActive ? '#22c55e' : (isDark ? '#334155' : '#cbd5e1'),
                              padding: '3px',
                              border: 'none',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: devTestingActive ? 'flex-end' : 'flex-start',
                              transition: 'background-color 0.2s',
                            }}
                          >
                            <motion.div
                              layout
                              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                              style={{
                                width: '20px',
                                height: '20px',
                                borderRadius: '50%',
                                background: '#ffffff',
                                boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)',
                              }}
                            />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 5. MERKLE ROOT MANAGER VIEW */}
              {activeTab === 'merkle-root' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {/* Header */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                    <div>
                      <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: colors.text, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <Database size={22} style={{ color: '#3b82f6' }} />
                        {sTMR.mrTitle}
                      </h2>
                      <p style={{ fontSize: '0.875rem', color: colors.textMid }}>{sTMR.mrDesc}</p>
                    </div>
                    {merkleRoots.length > 0 && (
                      <button
                        onClick={() => {
                          if (window.confirm(sTMR.mrConfirmDeleteAll)) {
                            localStorage.removeItem('generatedMerkleRoots');
                            setMerkleRoots([]);
                            setMrMessage(sTMR.mrDeletedAll);
                            setTimeout(() => setMrMessage(''), 4000);
                          }
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.1rem', borderRadius: '10px', border: '1px solid rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.08)', color: '#ef4444', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s', flexShrink: 0 }}
                        className="hover:bg-red-500/20"
                      >
                        <Trash2 size={15} />
                        {sTMR.mrDeleteAll}
                      </button>
                    )}
                  </div>

                  {/* Success message */}
                  {mrMessage && (
                    <div className="alert alert-success" style={{ marginBottom: '0' }}>
                      <CheckCircle size={16} />
                      <span>{mrMessage}</span>
                    </div>
                  )}

                  {/* Empty state */}
                  {merkleRoots.length === 0 && !mrMessage && (
                    <div style={{ textAlign: 'center', padding: '3rem 1rem', borderRadius: '14px', border: `1.5px dashed ${colors.cardBorder}`, color: colors.textSub }}>
                      <Database size={40} style={{ margin: '0 auto 1rem', opacity: 0.3 }} />
                      <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>{sTMR.mrEmpty}</p>
                    </div>
                  )}

                  {/* Merkle Root list */}
                  {merkleRoots.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {merkleRoots.map((mr, idx) => {
                        const isDomestic = mr.locationType === 'DOMESTIC';
                        const regionLabel = isDomestic
                          ? [mr.village, mr.district, mr.city, mr.province].filter(Boolean).join(', ')
                          : [mr.overseasEmbassy, mr.overseasCountry].filter(Boolean).join(', ');
                        const createdDate = mr.createdAt
                          ? new Date(mr.createdAt).toLocaleString(language === 'ar' ? 'ar-SA' : language === 'ko' ? 'ko-KR' : language === 'zh' ? 'zh-CN' : language === 'ms' ? 'ms-MY' : language === 'id' ? 'id-ID' : 'en-US')
                          : '-';
                        return (
                          <motion.div
                            key={idx}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            style={{
                              background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                              border: `1px solid ${colors.cardBorder}`,
                              borderRadius: '14px',
                              padding: '1rem 1.25rem',
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: '1rem',
                            }}
                          >
                            {/* Icon */}
                            <div style={{ flexShrink: 0, width: '38px', height: '38px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: isDomestic ? 'rgba(16,185,129,0.12)' : 'rgba(99,102,241,0.12)' }}>
                              {isDomestic
                                ? <MapPin size={18} style={{ color: '#10b981' }} />
                                : <Globe size={18} style={{ color: '#6366f1' }} />
                              }
                            </div>

                            {/* Content */}
                            <div style={{ flexGrow: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem', flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.06em', padding: '2px 8px', borderRadius: '999px', background: isDomestic ? 'rgba(16,185,129,0.15)' : 'rgba(99,102,241,0.15)', color: isDomestic ? '#10b981' : '#818cf8' }}>
                                  {isDomestic ? sTMR.mrDomestic : sTMR.mrOverseas}
                                </span>
                                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: colors.text }}>TPS #{mr.tpsId}</span>
                              </div>
                              <p style={{ fontSize: '0.875rem', fontWeight: 600, color: colors.text, marginBottom: '0.2rem', wordBreak: 'break-word' }}>{regionLabel || '—'}</p>
                              <div style={{ display: 'flex', gap: '1.2rem', flexWrap: 'wrap', marginTop: '0.3rem' }}>
                                <span style={{ fontSize: '0.72rem', color: colors.textSub }}>
                                  🗓 {sTMR.mrCreated}: <strong style={{ color: colors.textMid }}>{createdDate}</strong>
                                </span>
                                <span style={{ fontSize: '0.72rem', color: colors.textSub }}>
                                  👥 {sTMR.mrVoters}: <strong style={{ color: colors.textMid }}>{mr.registeredVoters}</strong>
                                </span>
                              </div>
                              <div style={{ marginTop: '0.5rem', padding: '0.35rem 0.6rem', background: isDark ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.04)', borderRadius: '7px', fontFamily: 'monospace', fontSize: '0.65rem', color: colors.textSub, wordBreak: 'break-all', letterSpacing: '0.03em' }}>
                                {mr.merkleRoot?.slice(0, 24)}…{mr.merkleRoot?.slice(-12)}
                              </div>
                            </div>

                            {/* Delete Button */}
                            <button
                              onClick={() => {
                                if (window.confirm(sTMR.mrConfirmDelete)) {
                                  const updated = merkleRoots.filter((_, i) => i !== idx);
                                  localStorage.setItem('generatedMerkleRoots', JSON.stringify(updated));
                                  setMerkleRoots(updated);
                                  setMrMessage(sTMR.mrDeleted);
                                  setTimeout(() => setMrMessage(''), 4000);
                                }
                              }}
                              title="Delete"
                              style={{ flexShrink: 0, padding: '0.5rem', borderRadius: '9px', border: '1px solid rgba(239,68,68,0.25)', background: 'rgba(239,68,68,0.07)', color: '#ef4444', cursor: 'pointer', transition: 'all 0.15s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                              className="hover:bg-red-500/20"
                            >
                              <Trash2 size={15} />
                            </button>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

            </div>
          )}

          {/* 6. IMPORT WHITELIST VIEW */}
          {activeTab === 'import-whitelist' && (
            <div style={{ display: 'flex', flexDirection: 'row', gap: '1.5rem', alignItems: 'flex-start', width: '100%', flexWrap: 'wrap' }} className="flex-col xl:flex-row animate-fade-in">
              
              {/* LEFT COLUMN: Import Form */}
              <div style={{ flex: '1 1 0', minWidth: '380px', maxWidth: '540px', background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: '16px', padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div>
                  <h2 style={{ fontSize: '1.375rem', fontWeight: 700, color: colors.text, marginBottom: '0.35rem', letterSpacing: '-0.01em' }}>{sTImport.importTitle}</h2>
                  <p style={{ fontSize: '0.8125rem', color: colors.textMid, lineHeight: 1.6 }}>
                    {sTImport.importDesc}
                  </p>
                </div>

                <form onSubmit={handleImport} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  
                  {/* Select Target TPS */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: colors.textSub }}>{sTImport.tpsLabel}</label>
                    <select
                      value={selectedTps}
                      onChange={(e) => setSelectedTps(e.target.value)}
                      disabled={importStatus === 'decrypting' || importStatus === 'importing' || isLoadingTpsDetails}
                      style={{ width: '100%', background: colors.inputBg, border: `1px solid ${colors.inputBorder}`, color: colors.inputText, padding: '0.65rem 0.75rem', borderRadius: '10px', fontSize: '0.875rem', outline: 'none', cursor: 'pointer' }}
                    >
                      <option value="">{isLoadingTpsDetails ? (language === 'id' ? "Memuat data TPS..." : "Loading TPS details...") : sTImport.tpsSelectPlaceholder}</option>
                      {tpsDetailsList.length > 0 ? (
                        tpsDetailsList.map((tps) => {
                          const uniqueCode = tps.uniqueTPS.includes('-') ? tps.uniqueTPS.split('-').pop() || "" : tps.uniqueTPS;
                          return (
                            <option key={tps.tpsId} value={String(tps.tpsId)}>
                              {uniqueCode} - [{tps.provinsi.toUpperCase()}, {tps.kotaDesa.toUpperCase()}] ({tps.registeredVoters} {sTImport.votersText})
                            </option>
                          );
                        })
                      ) : (
                        tpsList.map((tpsNum) => (
                          <option key={tpsNum} value={String(tpsNum)}>
                            TPS {String(tpsNum).padStart(3, '0')}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  {/* Decryption Password */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: colors.textSub }}>{sTImport.passwordLabel}</label>
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                      <LockKeyhole size={16} style={{ position: 'absolute', left: '0.75rem', color: colors.textSub }} />
                      <input
                        type="password"
                        placeholder={sTImport.passwordPlaceholder}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={importStatus === 'decrypting' || importStatus === 'importing'}
                        style={{ width: '100%', background: colors.inputBg, border: `1px solid ${colors.inputBorder}`, color: colors.inputText, padding: '0.65rem 0.75rem 0.65rem 2.25rem', borderRadius: '10px', fontSize: '0.875rem', outline: 'none' }}
                      />
                    </div>
                  </div>

                  {/* File Upload */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
                    <label style={{ fontSize: '0.75rem', fontWeight: 700, color: colors.textSub }}>{sTImport.fileLabel}</label>
                    <div style={{ position: 'relative', border: `1px dashed ${colors.divider}`, background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.01)', borderRadius: '12px', padding: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'background-color 0.2s' }} className="hover:bg-slate-50/50 dark:hover:bg-white/5">
                      <input
                        type="file"
                        accept=".enc"
                        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                        disabled={importStatus === 'decrypting' || importStatus === 'importing'}
                        style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%' }}
                      />
                      <Upload size={20} style={{ color: colors.textSub, marginBottom: '0.5rem' }} />
                      <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: colors.text, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {file ? file.name : sTImport.filePlaceholder}
                      </span>
                      <span style={{ fontSize: '0.75rem', color: colors.textSub, marginTop: '0.25rem' }}>{sTImport.fileNote}</span>
                    </div>
                  </div>

                  {/* Import Status Messages */}
                  {importStatus !== 'idle' && (
                    <div style={{ background: importStatus === 'error' ? (isDark ? 'rgba(239,68,68,0.06)' : 'rgba(239,68,68,0.04)') : (isDark ? 'rgba(34,197,94,0.06)' : 'rgba(34,197,94,0.04)'), border: `1px solid ${importStatus === 'error' ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)'}`, padding: '0.875rem 1rem', borderRadius: '10px', color: importStatus === 'error' ? '#f87171' : '#4ade80', fontSize: '0.8125rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {importStatus === 'error' && <AlertTriangle size={15} style={{ flexShrink: 0 }} />}
                        {importStatus === 'success' && <CheckCircle size={15} style={{ color: '#10b981', flexShrink: 0 }} />}
                        {(importStatus === 'decrypting' || importStatus === 'importing') && <Loader2 size={15} className="animate-spin" style={{ flexShrink: 0 }} />}
                        <span>{importMessage}</span>
                      </div>

                      {importStatus === 'importing' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.375rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: colors.textSub, fontWeight: 'bold' }}>
                            <span>Progres: {progress}%</span>
                            <span>{processedCount} / {totalCount} {sTImport.votersText}</span>
                          </div>
                          <div style={{ width: '100%', background: isDark ? '#1e293b' : '#e2e8f0', height: '6px', borderRadius: '3px', overflow: 'hidden' }}>
                            <div
                              style={{ width: `${progress}%`, background: '#3b82f6', height: '100%', borderRadius: '3px', transition: 'width 0.3s' }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={importStatus === 'decrypting' || importStatus === 'importing' || !isReadyToImport}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      justifyContent: 'center',
                      padding: '0.75rem 1rem',
                      borderRadius: '10px',
                      cursor: (importStatus === 'decrypting' || importStatus === 'importing') ? 'wait' : (isReadyToImport ? 'pointer' : 'not-allowed'),
                      fontWeight: 600,
                      border: 'none',
                      transition: 'all 0.2s ease',
                      width: '100%',
                      background: isReadyToImport
                        ? (isDark ? '#3b82f6' : '#2563eb')
                        : (isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'),
                      color: isReadyToImport
                        ? '#ffffff'
                        : colors.textSub,
                      fontSize: '0.875rem',
                      boxShadow: isReadyToImport ? '0 4px 12px rgba(59, 130, 246, 0.2)' : 'none',
                    }}
                  >
                    {(importStatus === 'decrypting' || importStatus === 'importing') ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>{sTImport.btnImporting}</span>
                      </>
                    ) : (
                      <>
                        <span>{sTImport.btnImport}</span>
                      </>
                    )}
                  </button>
                </form>
              </div>

              {/* RIGHT COLUMN: History Logs Card */}
              <div style={{ flex: '1.2 1 0', minWidth: '440px', background: colors.cardBg, border: `1px solid ${colors.cardBorder}`, borderRadius: '16px', padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: 700, color: colors.text, display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
                      <Calendar size={18} style={{ color: '#3b82f6' }} />
                      <span>{sTImport.logTitle}</span>
                    </h3>
                    <p style={{ fontSize: '0.7rem', color: colors.textSub, fontWeight: 600, margin: 0 }}>
                      {lastLogsRefreshed
                        ? <>Terakhir diperbarui: <span style={{ color: '#60a5fa' }}>{lastLogsRefreshed.toLocaleTimeString(language === 'id' || language === 'ms' ? 'id-ID' : 'en-US')}</span></>
                        : <span style={{ fontStyle: 'italic' }}>Dimuat otomatis saat halaman dibuka</span>
                      }
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchImportLogs(true)}
                    disabled={isRefreshingLogs}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      padding: '0.5rem 0.875rem',
                      borderRadius: '8px',
                      background: isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)',
                      border: `1px solid ${colors.divider}`,
                      color: colors.text,
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: isRefreshingLogs ? 'not-allowed' : 'pointer',
                      opacity: isRefreshingLogs ? 0.6 : 1,
                      transition: 'all 0.2s',
                      flexShrink: 0,
                    }}
                  >
                    <RefreshCw
                      size={12}
                      style={{ animation: isRefreshingLogs ? 'spin 1s linear infinite' : 'none' }}
                    />
                    {isRefreshingLogs
                      ? (language === 'id' || language === 'ms' ? 'Memuat...' : 'Loading...')
                      : (language === 'id' || language === 'ms' ? 'Refresh Log' : 'Refresh Log')
                    }
                  </button>
                </div>

                <div style={{ overflowX: 'auto', marginTop: '0.5rem' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8125rem' }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${colors.divider}`, color: colors.textSub, fontWeight: 700 }}>
                        <th style={{ padding: '0.75rem 0.5rem' }}>{sTImport.thTime}</th>
                        <th style={{ padding: '0.75rem 0.5rem' }}>{sTImport.thTps}</th>
                        <th style={{ padding: '0.75rem 0.5rem' }}>{sTImport.thCount}</th>
                        <th style={{ padding: '0.75rem 0.5rem' }}>{sTImport.thFile}</th>
                        <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center' }}>{sTImport.thAction}</th>
                      </tr>
                    </thead>
                    <tbody style={{ color: colors.text }}>
                      {importLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ padding: '2rem 0.5rem', textAlign: 'center', color: colors.textSub }}>
                            {sTImport.emptyLogs}
                          </td>
                        </tr>
                      ) : (
                        importLogs.map((log, idx) => (
                          <tr key={idx} style={{ borderBottom: `1px solid ${colors.divider}` }}>
                            <td style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>
                              {new Date(log.timestamp).toLocaleString(language === 'id' || language === 'ms' ? 'id-ID' : 'en-US')}
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem', fontWeight: 800 }}>
                              TPS {String(log.tpsId).padStart(3, '0')}
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem', color: '#3b82f6', fontWeight: 700 }}>
                              {log.voterCount} {sTImport.votersText}
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem', fontFamily: 'monospace', color: colors.textSub }}>
                              {log.fileName}
                            </td>
                            <td style={{ padding: '0.75rem 0.5rem', textAlign: 'center' }}>
                              <button
                                type="button"
                                disabled={isRevoking}
                                onClick={() => handleRevoke(log.tpsId)}
                                style={{
                                  background: 'rgba(239, 68, 68, 0.08)',
                                  border: '1px solid rgba(239, 68, 68, 0.2)',
                                  color: '#ef4444',
                                  padding: '0.25rem 0.6rem',
                                  borderRadius: '6px',
                                  cursor: isRevoking ? 'wait' : 'pointer',
                                  fontSize: '0.75rem',
                                  fontWeight: 600,
                                  transition: 'all 0.2s',
                                }}
                                className="hover:bg-red-500 hover:text-white hover:border-red-500"
                              >
                                Revoke
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}
        </div>

      </div>

      <AnimatePresence>
        {showDevSetup && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[999] p-4 animate-fade-in">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              style={{
                background: colors.cardBg,
                border: `1px solid ${colors.cardBorder}`,
                borderRadius: '20px',
                padding: '2rem',
                maxWidth: '400px',
                width: '100%',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
                <div style={{ padding: '0.75rem', borderRadius: '12px', background: isDark ? 'rgba(99,102,241,0.12)' : 'rgba(99,102,241,0.08)', color: '#818cf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <LockKeyhole size={22} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.125rem', fontWeight: 800, color: colors.text, margin: 0, lineHeight: '1.3' }}>
                    {sTDev.devOtpPrompt}
                  </h3>
                  <p style={{ fontSize: '0.68rem', color: colors.textSub, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0.15rem 0 0 0' }}>
                    Security Verification
                  </p>
                </div>
              </div>

              {devError && (
                <div style={{ background: isDark ? 'rgba(239,68,68,0.06)' : 'rgba(239,68,68,0.04)', border: '1px solid rgba(239,68,68,0.2)', padding: '0.75rem', borderRadius: '10px', color: '#f87171', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
                  <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                  <span>{devError}</span>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder={sTDev.devOtpPlaceholder}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      background: colors.inputBg,
                      border: `1px solid ${colors.inputBorder}`,
                      color: colors.inputText,
                      padding: '0.875rem',
                      borderRadius: '12px',
                      fontSize: '1.5rem',
                      fontWeight: 700,
                      fontFamily: 'monospace',
                      letterSpacing: '0.35em',
                      textAlign: 'center',
                      outline: 'none',
                      transition: 'border-color 0.2s, box-shadow 0.2s',
                    }}
                    value={devOtpCode}
                    onChange={e => setDevOtpCode(e.target.value.replace(/\D/g, ''))}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleVerifyDevMode();
                    }}
                    autoFocus
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={handleCancelDevMode}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '12px',
                      background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
                      border: `1px solid ${colors.divider}`,
                      color: colors.textMid,
                      fontWeight: 600,
                      fontSize: '0.875rem',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    {sTDev.devBtnCancel}
                  </button>
                  <button
                    type="button"
                    onClick={handleVerifyDevMode}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '12px',
                      background: '#3b82f6',
                      border: 'none',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.875rem',
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      boxShadow: '0 4px 12px rgba(59,130,246,0.2)'
                    }}
                  >
                    {sTDev.devBtnVerify}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {activeOtpAction !== 'none' && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[999] p-4 animate-fade-in">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              style={{
                background: colors.cardBg,
                border: `1px solid ${colors.cardBorder}`,
                borderRadius: '20px',
                padding: '2rem',
                maxWidth: '400px',
                width: '100%',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                gap: '1.25rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
                <div style={{ padding: '0.75rem', borderRadius: '12px', background: isDark ? 'rgba(99,102,241,0.12)' : 'rgba(99,102,241,0.08)', color: '#818cf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <LockKeyhole size={22} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.125rem', fontWeight: 800, color: colors.text, margin: 0, lineHeight: '1.3' }}>
                    {activeOtpAction === 'revoke'
                      ? `${sTDev.otpRevokeTitle} #${String(otpTargetTps).padStart(3, '0')}`
                      : activeOtpAction === 'zkdid_auth'
                      ? 'Buka Master Key Authority'
                      : activeOtpAction === 'zkdid_cli'
                      ? 'Launch CLI ZK-DID Key Manager'
                      : sTDev.otpLaunchTitle
                    }
                  </h3>
                  <p style={{ fontSize: '0.68rem', color: colors.textSub, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0.15rem 0 0 0' }}>
                    Google Authenticator 2FA
                  </p>
                </div>
              </div>

              {otpError && (
                <div style={{ background: isDark ? 'rgba(239,68,68,0.06)' : 'rgba(239,68,68,0.04)', border: '1px solid rgba(239,68,68,0.2)', padding: '0.75rem', borderRadius: '10px', color: '#f87171', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
                  <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                  <span>{otpError}</span>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div>
                  <input
                    type="text"
                    maxLength={6}
                    placeholder={sTDev.devOtpPlaceholder}
                    disabled={otpLoading}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      background: colors.inputBg,
                      border: `1px solid ${colors.inputBorder}`,
                      color: colors.inputText,
                      padding: '0.875rem',
                      borderRadius: '12px',
                      fontSize: '1.5rem',
                      fontWeight: 700,
                      fontFamily: 'monospace',
                      letterSpacing: '0.35em',
                      textAlign: 'center',
                      outline: 'none',
                      transition: 'border-color 0.2s, box-shadow 0.2s',
                    }}
                    value={otpCode}
                    onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        if (activeOtpAction === 'revoke') submitRevokeOtp();
                        else if (activeOtpAction === 'zkdid_auth') submitZkDidAuthOtp();
                        else if (activeOtpAction === 'zkdid_cli') submitZkDidCliOtp();
                        else submitLaunchCliOtp();
                      }
                    }}
                    autoFocus
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <button
                    type="button"
                    disabled={otpLoading}
                    onClick={() => setActiveOtpAction('none')}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '12px',
                      background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
                      border: `1px solid ${colors.divider}`,
                      color: colors.textMid,
                      fontWeight: 600,
                      fontSize: '0.875rem',
                      cursor: otpLoading ? 'not-allowed' : 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    {language === 'id' ? 'Batal' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={otpLoading}
                    onClick={
                      activeOtpAction === 'revoke' ? submitRevokeOtp :
                      activeOtpAction === 'zkdid_auth' ? submitZkDidAuthOtp :
                      activeOtpAction === 'zkdid_cli' ? submitZkDidCliOtp :
                      submitLaunchCliOtp
                    }
                    style={{
                      padding: '0.75rem',
                      borderRadius: '12px',
                      background: '#3b82f6',
                      border: 'none',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.875rem',
                      cursor: otpLoading ? 'wait' : 'pointer',
                      transition: 'all 0.2s',
                      boxShadow: '0 4px 12px rgba(59,130,246,0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem'
                    }}
                  >
                    {otpLoading && <Loader2 size={14} className="animate-spin" />}
                    <span>{language === 'id' ? 'Verifikasi' : 'Verify'}</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </SidebarLayout>
  );
}
