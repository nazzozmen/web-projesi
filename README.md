# 🎓 KampüsAcil - Öğretmen & Öğrenci Doğrudan Ders Haberleşme Portalı

> **Üniversitelerde son dakika ders iptallerinin, derslik ve saat değişikliklerinin temsilci zincirinde kaybolmadan; yalnızca o dersi alan öğrencilere anında ulaştırılmasını sağlayan modern, sunucusuz ve saf web teknolojileriyle geliştirilmiş haberleşme sistemi.**

---

## 📌 1. Çözülen Problem ve Projenin Amacı

Üniversite kampüslerinde yaşanan en kritik operasyonel problemlerden biri, öğretim üyelerinin yapacağı acil duyuruların (**Ders İptali**, **Saat Değişikliği**, **Derslik Değişikliği**) öğrencilere ulaşma sürecindeki aksaklıklardır:
- **Temsilci Bağımlılığı:** Hocanın duyuruyu sınıf temsilcisine iletmesi, temsilcinin WhatsApp gruplarına yazması sürecinde mesajlar gecikmekte ya da kaybolmaktadır.
- **Spam & Bilgi Kirliliği:** Ortak gruplardan veya genel panolardan yapılan duyurular, o dersi almayan yüzlerce öğrenciyi gereksiz yere rahatsız etmekte ve asıl ilgilileri tarafından gözden kaçabilmektedir.

**KampüsAcil Çözümü:**
Sistemde aracı temsilci bulunmaz. Öğretmen ve öğrenci kendi haftalık ders programı PDF belgelerini sisteme yükler. Sistem, **aynı ders koduna (`BLM201`, `MAT101` vb.) sahip olanları otomatik eşleştirir.** Öğretmen duyuru gönderdiğinde bu mesaj **sadece ve sadece o dersi alan öğrencilerin ekranına anında sesli ve görsel olarak ulaşır.**

---

## 🚀 2. Hızlı Başlangıç & Canlı Sunum Senaryosu

Sistemi tarayıcınızda test etmek veya sunumda hocaya canlı göstermek için aşağıdaki 4 adımı izleyebilirsiniz:

```
[1. Sekme: Öğretmen Paneli]   ──(BroadcastChannel)──>   [2. Sekme: Öğrenci Paneli]
  - Ders Programı PDF'i Yükle                              - Kendi Ders Programını Yükle
  - Dersi Seç & Şablonla Gönder                            - Sadece Kendi Dersinin İkazını Al
```

### Adım 1: Öğretmen Olarak Giriş Yapın & Programı Yükleyin
1. Tarayıcınızda [`index.html`](file:///c:/Users/SALİHA%20NAZ/Desktop/KİŞİSEL/web-projesi/index.html) dosyasını açın.
2. Karşılama ekranında **"Öğretmen Paneli"**ni seçin.
3. PDF yükleme alanında elinizdeki üniversite ders programı PDF'ini seçin ya da doğrudan **"⚡ Örnek Programı Yükle"** butonuna basın.
4. Sistemin belgeden ders kodlarını, günleri, saatleri ve derslikleri çıkarıp kartlar halinde dizdiğini göreceksiniz.

### Adım 2: Yan Sekmede Öğrenci Olarak Giriş Yapın
1. Tarayıcınızda yeni bir sekme açarak tekrar [`index.html`](file:///c:/Users/SALİHA%20NAZ/Desktop/KİŞİSEL/web-projesi/index.html) adresine gidin.
2. Bu kez **"Öğrenci Paneli"**ne girin.
3. Aynı şekilde öğrenci ders programını yükleyin (veya **"⚡ Örnek Programı Yükle"** deyin).
4. Öğrencinin aldığı dersler sayfada listelenir ve dinleme modu aktif olur.

### Adım 3: Canlı İptal / Değişiklik Duyurusu Gönderin
1. Öğretmen sekmesine dönün.
2. Duyuru yapılacak dersi seçin (Örn: `BLM201`).
3. Hızlı şablon butonlarından birine (Örn: **`🛑 Ders İptali`** veya **`⏰ Saat Değişikliği`**) tıklayın; mesaj kutusu saniyeler içinde otomatik dolar.
4. **"🚀 Bu Dersi Alan Öğrencilere Anında Gönder"** butonuna basın.

### Adım 4: Canlı İletim ve Okundu Teyidini İnceleyin
1. Öğrenci sekmesine geçin (Sayfayı yenilemenize gerek yoktur):
   - Çift tonlu uyarı zili çalar.
   - Ekranın tepesinde renkli durum etiketiyle (`🛑 DERS İPTALİ`) duyuru kartı belirir.
2. Öğrenci **"👁️ Okudum / Anladım"** butonuna basar.
3. Öğretmen sekmesine döndüğünüzde ilgili duyurunun altındaki okundu sayacının (**"1 öğrenci okudu"**) anında güncellendiğini görürsünüz.

---

## 🛠️ 3. Teknik Mimari ve Kullanılan Teknolojiler

Proje, herhangi bir Node.js, harici backend, veritabanı veya npm kurulumuna ihtiyaç duymadan **%100 saf istemci taraflı (Client-Side Vanilla JS)** standartlarıyla çalışır:

| Teknoloji / API | Görevi ve Sistemdeki Yeri |
| :--- | :--- |
| **HTML5 & Modern CSS3** | Tamamen duyarlı (responsive), resmi üniversite standartlarında, mobil ve masaüstü uyumlu kullanıcı arayüzü. |
| **Mozilla PDF.js (v3.11)** | İstemci tarafında PDF glif ve metin katmanlarını tarayarak sunucusuz OCR/metin çıkarımı sağlar. |
| **Doğal Dil & Regex Ayrıştırıcı** | Ham PDF metninden ders kodlarını (`BLM201`), günleri, başlangıç/bitiş saatlerini ve amfileri çözer. |
| **BroadcastChannel API** | Çift sekme arasında WebSocket sunucusuna ihtiyaç duymadan gerçek zamanlı çift yönlü haberleşme kurar. |
| **Web Audio API** | Harici ses dosyası indirmeden sentetik çift tonlu (880 Hz & 1174.66 Hz) anlık ikaz sesi üretir. |
| **Web Storage (localStorage)** | Derslerin, gönderilen duyuruların ve okundu onaylarının tarayıcı kapatılsa dahi yerel bellekte korunmasını sağlar. |

---

## ⚡ 4. Hızlı Mesaj Şablonları

Öğretmenlerin ders öncesi telaşında uzun cümleler yazmasına gerek kalmadan tek tıkla dolan ve öğrenci tarafında renk kodlarıyla ayrışan şablonlar:

| Şablon Türü | Otomatik Doldurulan Mesaj Metni | Öğrenci Ekranı Görünümü |
| :--- | :--- | :--- |
| **`🛑 Ders İptali`** | *"Bugünkü dersimiz sağlık raporum sebebiyle iptal edilmiştir. Telafi dersi tarihi daha sonra duyurulacaktır."* | Kırmızı renkli `🛑 DERS İPTALİ` rozeti |
| **`⏰ Saat Değişikliği`** | *"Bugünkü dersimizin başlangıç saati 14:00 olarak güncellenmiştir. Lütfen zamanında hazır bulununuz."* | Mor renkli `⏰ SAAT DEĞİŞTİ` rozeti |
| **`🏢 Derslik Değişikliği`** | *"Bugünkü dersimiz Amfi-1 yerine Bilgisayar Laboratuvarı-2 dersliğinde yapılacaktır."* | Turuncu renkli `🏢 DERSLİK DEĞİŞTİ` rozeti |
| **`📢 Acil Duyuru`** | *"Dersimiz, sınav hazırlığı ve proje teslimi hakkında önemli bir bilgilendirme yapılmıştır."* | Mavi renkli `📢 ACİL DUYURU` rozeti |

---

## 📱 5. Mobil ve Tablet Uyumluluğu

- **Yatay Kaydırılabilir Şablonlar:** Küçük telefon ekranlarında şablon butonları alt alta yığılmaz; parmakla sağa-sola akıcı kaydırılabilen yatay çip listesi (`overflow-x: auto`) olarak görünür.
- **Tek Sütunlu Ders Akışı:** Ders kartları ve bildirimler mobil görünümde tam genişlikte okunabilir bloklara dönüşür.
- **Dokunmatik Alan Standartları:** Tüm tıklanabilir buton ve kontroller mobil erişilebilirlik gereği en az 44px dokunma yüksekliğine sahiptir.

---

## 🔒 6. Veri Güvenliği ve KVKK / GDPR Uyumu

1. **Gizlilik Odaklı Tasarım (Privacy by Design):** Kullanıcıların yüklediği ders programı PDF'leri hiçbir harici uzak sunucuya veya üçüncü taraf bulut servisine aktarılmaz; tüm okuma kullanıcının kendi tarayıcısında gerçekleşir.
2. **XSS Koruması:** Kullanıcı tarafından girilen serbest duyuru metinleri arayüze basılmadan önce `escapeHTML()` sanitizasyonundan geçirilir; kötü niyetli script çalıştırma riskleri bertaraf edilir.
3. **Sıfır İzinsiz Erişim:** Öğretmen ve Öğrenci panelleri kilitlidir; bir role girildiğinde diğeri görüntülenemez, yalnızca güvenli çıkış yapılabilir.

---

## 📂 7. Dosya ve Dizin Yapısı

```
web-projesi/
├── index.html       # Sadeleştirilmiş, semantik ve mobil uyumlu tek sayfa uygulama (SPA)
├── style.css        # Kurumsal tasarım sistemi, animasyonlar ve mobil medya sorguları
├── app.js           # Açıklamalı JavaScript motoru (PDF okuma, Regex parser, Broadcast, UI)
├── AI_LOG.md        # Akademik düzeyde Yapay Zeka Geliştirme Süreç Raporu
├── README.md        # Proje kullanım kılavuzu ve teknik mimari dokümantasyonu
└── verify.py        # ID bağlantılarını ve sözdizimi dengesini denetleyen doğrulama testi
```

---

## 👨‍💻 Geliştirici Notu
Proje, kullanıcı deneyimi ilkeleri gözetilerek; karmaşık ve gereksiz butonlardan arındırılmış, doğrudan üniversite kampüslerinin ihtiyacına cevap veren yalın bir mimariyle tamamlanmıştır.
