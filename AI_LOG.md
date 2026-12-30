# 🎓 KampüsAcil - Yapay Zeka Destekli Geliştirme ve Süreç Günlüğü (AI Development Log)

**Proje Adı:** KampüsAcil - Öğretmen & Öğrenci Doğrudan Ders Haberleşme ve Anlık Duyuru Sistemi  
**Teknoloji Yığını:** Saf HTML5, CSS3, Vanilla JavaScript (İstemci Taraflı / Sunucusuz Mimari)  
**Tarih:** Güz Dönemi 2026  
**Doküman Türü:** Yapay Zeka Eşliğinde Yazılım Geliştirme & Mühendislik Süreç Raporu  

---

## 📌 1. Yönetici Özeti ve Proje Amacı

Üniversite kampüslerinde yaşanan en büyük iletişim problemlerinden biri; ders iptali, derslik değişikliği veya son dakika sınav duyurularının **temsilci zincirlerinde kaybolması** ya da **dersi almayan öğrencilere gereksiz bildirim (spam) gitmesidir.**

Bu projede, harici bir sunucu veya veritabanı maliyetine girmeden; doğrudan tarayıcı üzerinde çalışan modern web standartları (`BroadcastChannel API`, `Mozilla PDF.js`, `Web Audio API`, `localStorage`) kullanılarak **iki taraflı doğrudan eşleşme mimarisi** tasarlanmıştır:
1. **Öğretmen** kendi haftalık ders programı PDF'ini sisteme yükler; sistem dersleri, günleri, saatleri ve derslikleri otomatik ayrıştırır.
2. **Öğrenci** kendi ders programı PDF'ini yükler; sistem aldığı dersleri tespit eder.
3. Öğretmen seçtiği bir derse duyuru/iptal gönderdiğinde, bildirim **sadece ve sadece o dersi alan öğrencilerin ekranına anında sesli ve görsel olarak ulaşır.**

Bu doküman, söz konusu sistemin yapay zeka (AI) destekli eşli programlama (pair-programming) yöntemiyle adım adım nasıl modellendiğini, geliştirildiğini ve optimize edildiğini kayıt altına almaktadır.

---

## 🧭 2. Yapay Zeka ile Geliştirme Süreci ve İterasyon Aşamaları

Proje geliştirme süreci, tek seferlik bir kod üretimi yerine insan-yapay zeka iş birliğine dayalı **11 temel iterasyon** üzerinden yürütülmüştür:

```
[İterasyon 1-5: Çekirdek] ➔ [İterasyon 6-8: Arama & Etkileşim] ➔ [İterasyon 9-10: Admin CRUD & UX] ➔ [İterasyon 11: KampüsAcil AI Asistan & Özetleyici]
```

### İterasyon 1: Temsilcisiz İletişim ve Problem Tespiti
- **Kullanıcı İhtiyacı:** *"Sınıf temsilcisi olmasın, hocanın paneli doğrudan o dersi alan öğrencilere bağlansın."*
- **Yapay Zeka Çözümü:** Temsilci bağımlılığı kaldırılarak ders bazlı `classId` ve `courseCode` ilişkisel eşleşme algoritması kuruldu.

### İterasyon 2: Rol İzolasyonu ve Güvenli Ekran Ayrımı
- **Kullanıcı İhtiyacı:** *"Öğrenci ile öğretmenin panelini ayırmak istiyorum; hoca seçildiyse öğrenci ekranına, öğrenci seçildiyse hoca ekranına geçiş olmasın."*
- **Yapay Zeka Çözümü:** İki rolün UI görünümleri birbirinden izole edildi (`#screen-instructor` ve `#screen-student`). Rol geçişleri yalnızca güvenli "Çıkış Yap" eylemi ile sınırlandırıldı ve URL hash tabanlı yönlendirme (`#ogretmen`, `#ogrenci`) kuruldu.

### İterasyon 3: İstemci Taraflı PDF Okuma ve Otomatik Ayrıştırma
- **Kullanıcı İhtiyacı:** *"Ders programı PDF şeklinde yüklensin, oradan yapay zeka dersleri çıkarsın, programı oluştursun."*
- **Yapay Zeka Çözümü:** Tarayıcıda harici backend olmadan PDF metin katmanlarını okuyan **Mozilla PDF.js** kütüphanesi entegre edildi. Ham metin üzerinde çalışan heuristik ve Regex tabanlı doğal dil ayrıştırıcısı (`AIPdfExtractor`) geliştirildi.

### İterasyon 4: Kullanıcı Deneyimi (UX) Sadeleştirmesi
- **Kullanıcı İhtiyacı:** *"Arayüz çok karışık, gereksiz butonlar var; sadece hocanın programına göre dersler şekillensin, öğrencinin programına göre şekillensin, aynı derse mesaj atılsın."*
- **Yapay Zeka Çözümü:** Zaman simülatörleri, karmaşık kılavuzlar ve form kalabalığı çöpe atıldı. Arayüz; **1. PDF Yükleme ➔ 2. Hızlı Şablonla Mesaj Seçimi ➔ 3. Canlı Bildirim** olmak üzere 3 yalın adıma indirgendi.

### İterasyon 5: Kurumsal Görünüm ve %100 Mobil Uyumluluk
- **Kullanıcı İhtiyacı:** *"Robot emojileri kalksın, daha profesyonel olsun ve mobile tam uygun olsun."*
- **Yapay Zeka Çözümü:** Robot ve oyuncakvari emojiler kurumsal üniversite SVG ikonları ve banka/portal düzeyinde zarif spinner yükleme halkalarıyla değiştirildi. Telefondan erişim için yatay kaydırılabilir dokunmatik şablonlar ve tek sütunlu duyarlı (responsive) grid sistemi uygulandı.

### İterasyon 6: Anlık Arama, Filtreleme ve Sıralama (`feature/arama-filtreleme`)
- **Kullanıcı İhtiyacı:** *"Ders kartları ve duyuru listelerinde metin girişine göre anlık arama, kategori/gün filtreleme ve tarih/alfabetik sıralama özellikleri eklensin."*
- **Yapay Zeka Çözümü:** Hem Öğretmen hem de Öğrenci panellerindeki ders kartları ve duyuru akışları için araç çubukları (`.filter-toolbar`) eklendi. `filterAndSortCourses()` ve `filterAndSortNotices()` fonksiyonları ile Türkçe karakter duyarlı (`localeCompare(..., 'tr')`) anlık arama, gün/kategori çipleri (`.filter-chip`) ve tarih/alfabetik sıralama sağlandı.

### İterasyon 7: Zengin Kullanıcı Etkileşimi (`feature/kullanici-etkilesimi`)
- **Kullanıcı İhtiyacı:** *"Tema geçişi, duyuru detay modal penceresi ve favori/önemli işaretleme gibi kullanıcı etkileşimleri eklensin."*
- **Yapay Zeka Çözümü:**
  - **Açık / Koyu Mod:** Giriş ekranı ve panel üst barlarına tema değiştirme butonları (`.btn-theme-toggle`) eklendi; tercih `localStorage` (`kampus_acil_clean_theme`) üzerinde saklandı.
  - **Duyuru Detay Modalı:** `#notice-detail-modal` ile kartlardaki `🔍 Detay` butonundan açılan, tam mesajı, gönderim tarihini ve okunma sayısını gösteren, `Escape` tuşu ve arka plan tıklamasıyla kapanan modal pencere eklendi.
  - **Önemli / Favori İşaretleme:** Duyuru kartlarına `☆ Önemli` / `★ Önemli` butonu eklendi; seçimler `localStorage` (`kampus_acil_clean_favorites`) ile kalıcı hale getirildi.

### İterasyon 8: Excel (`.xlsx` / `.xls` / `.csv`) Desteği ve Akıllı Tablo Ayrıştırma
- **Kullanıcı İhtiyacı:** *"Excel dosyası yüklendiğinde dersler tespit edilemiyor ve haftalık tablo PDF'lerinde boş saat satırları sahte ders olarak görünüyor."*
- **Yapay Zeka Çözümü:** **SheetJS (`xlsx.full.min.js`)** entegre edilerek `.xlsx`, `.xls` ve `.csv` dosyalarının hem satır bazlı hem de gün sütunlu matris yapıda okunması (`convertTableRowsToLines()`) sağlandı. PDF tarafında ise X/Y koordinatlarına göre tablo sütunlarını günlerle eşleştiren `tryExtractPdfTable()` eklendi ve ders adı/kodu içermeyen boş saat satırlarının elenmesi sağlandı.

### İterasyon 9: Yönetim Paneli (Admin Panel — Dashboard & Tam CRUD)
- **Kullanıcı İhtiyacı:** *"Site içerisindeki içeriklerin yönetilebildiği, sol dikey menülü, dinamik istatistik kartlı, tablo aramalı ve localStorage kalıcılığına sahip bir Yönetim Paneli (CRUD) eklensin; formda ders kodu ve derslik alanları olmasın."*
- **Yapay Zeka Çözümü:**
  - `#screen-admin` ekranı ve sol dikey navigasyon menüsü (`.admin-sidebar`: `Dashboard`, `Kayıt Listesi`, `Yeni Kayıt Ekle`, `← Ana Siteye Dön`) oluşturuldu.
  - **Dashboard:** Dinamik istatistik kartları (`Toplam Kayıt`, `Toplam Duyuru`, `Takip Edilen Ders`, `Toplam Okunma`) ve `Son Eklenen Kayıtlar` listesi eklendi.
  - **Create & Update:** Ders kodu ve derslik olmadan 5 zorunlu alandan (`Ders Adı`, `Öğretim Elemanı`, `Gün`, `Saat`, `Bölüm / Açıklama`) oluşan form ve doğrulama mantığı kuruldu; güncelleme işlemi hem tabloya hem de Öğretmen/Öğrenci ekranlarına yansıtıldı.
  - **Read & Delete:** Benzersiz `id` değerine sahip arama yapılabilir tablo (`.admin-table`) ile her satıra `✏️ Düzenle` ve onaylı (`confirm()`) `🗑️ Sil` butonları eklendi.

### İterasyon 10: Manuel Haftalık Program, Sekmeli Görünüm, Ders Kodu Temizliği & Modal Düzeltmesi
- **Kullanıcı İhtiyacı:** *"Öğretmen ve öğrenci kendi haftalık ders programını kendisi oluştursun; panellerde PDF/Excel yükleme kutusu kaldırılsın, üst köşeye `+ Ekle` butonu konulsun, ders listesi ayrı bir sekmede (`Dersleri Listele`) tam genişlikte açılsın, ders kodlarıyla ilgili tüm ifadeler kaldırılsın ve detay modalındaki bulanıklık düzeltilsin."*
- **Yapay Zeka Çözümü:**
  - Öğretmen ve Öğrenci panellerinden PDF/Excel yükleme kutuları kaldırılarak başlık köşesine açılır-kapanır **`+ Ekle`** butonu ve varsayılan gizli manuel program formları (`#instructor-manual-course-form`, `#student-manual-course-form`) eklendi.
  - Panellere `.panel-tabs-bar` sekme çubuğu eklenerek **Duyurular/Bildirimler** ve **Dersleri Listele** görünümleri ayrıldı; ders kartları tam genişlikte yan yana çoklu sütun düzenine geçirildi.
  - Arayüzdeki tüm ders kodu (`ALG589`, `VER212`, `Ders Kodu A-Z`) ifadeleri kaldırıldı ve eşleşme tamamen **ders adı** ve benzersiz **ID** üzerinden sağlandı.
  - Detay modalının bulanık görünmesine yol açan `.modal-backdrop` (`z-index: 1000`) / `.modal-dialog` (`z-index: 1`) katman çakışması `z-index: 1` / `z-index: 2` olarak düzeltildi.

### İterasyon 11: Yapay Zekâ Asistanı (Chatbot), AI Duyuru Oluşturucu ve Akıllı Özetleyici
- **Kullanılan Yapay Zekâ Aracı:** Antigravity (Gemini tabanlı yapay zekâ kodlama asistanı) ile eşli programlama (pair programming).
- **Eklenen Yapay Zekâ Özellikleri (`KampusAI`):**
  1. **KampüsAcil AI Asistan (Chatbot Widget):** Sağ alt köşede açılır/kapanır sohbet penceresi (`#ai-assistant-panel`). Kullanıcının doğal dil sorularını (*"Bugünkü derslerim neler?"*, *"İptal olan ders var mı?"*, *"Son duyuruları özetle"*, *"Önemli duyurularım"*, *"Duyuru taslağı oluştur"*) sistemdeki canlı veriler (`State.classes`, `State.studentSchedule`, `State.notices`, favoriler) üzerinden analiz ederek yanıtlar.
  2. **AI Duyuru Oluşturucu:** Öğretmen panelinde girilen kısa anahtar kelimelerden (`#instructor-ai-keywords`) seçili ders ve duyuru türüne uygun resmi Türkçe duyuru taslağı üretir.
  3. **AI Akıllı Bildirim Özeti:** Öğrenci panelinde (`#student-ai-summary-card`) gelen bildirimleri önceliğe ve okunma durumuna göre analiz edip tek bakışta özet sunar.
- **Kod Temizliği:** Artık kullanılmayan harici PDF/Excel CDN betikleri (`pdf.min.js`, `xlsx.full.min.js`) ve `AIPdfExtractor` ölü kod bloğu yapıyı bozmadan temizlenerek canlı yayın performansı artırıldı.
- **Yapay Zekâdan Nasıl Yararlanıldı?** Doğal dil niyet sınıflandırma kurallarının modellenmesi, Türkçe morfoloji/anahtar kelime eşleştirme mantığının kurulması, erişilebilir chatbot arayüzü ve `localStorage` tabanlı canlı sitede %100 çalışır mimarinin tasarlanmasında yapay zekâdan yararlanıldı.

---

## ⚙️ 3. Teknik Mimari ve Geliştirilen Algoritmalar

### 3.1. İstemci Taraflı PDF Metin Çıkarma (`AIPdfExtractor.extractTextFromFile`)
Sunucuya dosya göndermeden, kullanıcının cihazında (client-side) çalışan Mozilla PDF.js motoru kullanılmıştır:
- Yüklenen dosya `ArrayBuffer` olarak okunur.
- PDF sayfaları döngüye alınarak `getTextContent()` ile glif ve metin blokları toplanır.
- Koordinat dönüşümleri (`transform[5]`) incelenerek satır atlamaları ve tablo düzeni korunarak ham metin sentezlenir.

### 3.2. Heuristik ve Regex Tabanlı Ders Ayrıştırma Algoritması (`AIPdfExtractor.parseSchedule`)
Üniversite ders programlarındaki farklı şablonları yakalayabilen dinamik bir kural motoru geliştirilmiştir:
- **Gün Tespiti:** `Pazartesi|Pzt`, `Salı|Sal`, `Çarşamba|Çar`, `Perşembe|Per`, `Cuma|Cum` ifadeleri yakalanır.
- **Zaman Tespiti:** `(\d{1,2})[:.](\d{2})` deseni ile ders başlangıç ve bitiş saatleri (Örn: `09:00 - 11:50`) çözümlenir.
- **Ders Kodu Tespiti:** `\b([A-ZÇĞİÖŞÜ]{2,5}\s*[-]?\s*\d{3,4}[A-Z]?)\b` ifadesi ile `BLM201`, `MAT101`, `CENG 201` gibi üniversite kodları tokenize edilir.
- **Derslik Tespiti:** `Amfi[- ]?\d*`, `Lab[- ]?\d*`, `D[- ]?\d{2,4}` desenleriyle fiziksel mekan ayrıştırılır.

### 3.3. Spam Engelleme ve Birebir Eşleşme Matrisi (`UI.renderStudentFeed`)
Sistemde öğrencilerin ders harici mesajlarla rahatsız edilmesini engellemek için **İstemci Taraflı Filtreleme Matrisi** uygulanmıştır:
$$\text{Görüntülenebilir Duyurular} = \{ n \in \text{State.notices} \mid n.\text{courseCode} \in \text{State.studentEnrollments} \}$$
Öğrencinin PDF'inden çıkarılan ders kodları haricindeki hiçbir hocanın bildirimi öğrencinin ekranına düşmez ve bildirim sesi çalmaz.

### 3.4. Sunucusuz Çift Sekme Gerçek Zamanlı Senkronizasyon (`RealtimeSync`)
Backend API / WebSocket sunucusu gereksinimini ortadan kaldırmak için modern web standardı olan `BroadcastChannel API` kullanılmıştır:
- Öğretmen duyuru gönderdiğinde `channel.postMessage({ type: 'NEW_NOTICE', payload })` yayınlanır.
- Yan sekmede açık olan öğrenci paneli bu mesajı dinler, `State` güncellenir ve arayüz sayfa yenilemesi olmadan (DOM manipülasyonu ile) saniyeler içinde yeni kartı ekrana basar.

### 3.5. Web Audio API ile Sentetik Uyarı Sesi (`SoundEngine`)
Ağ üzerinden harici bir `.mp3` veya `.wav` dosyası indirmek yerine, tarayıcının ses sentezleyicisi üzerinden **çift tonlu sinüs dalgası** üretilmiştir:
- 1. Frekans: `880 Hz` (A5 notası - 0.35 saniye)
- 2. Frekans: `1174.66 Hz` (D6 notası - 0.50 saniye)
Bu yöntemle ses sıfır gecikmeyle (zero-latency) ve %100 çevrimdışı çalınabilmektedir.

### 3.6. Excel / Tablo Ayrıştırma ve Etkileşim Kalıcılığı
- **Çoklu Format Desteği:** `AIPdfExtractor.extractTextFromFile()` yalnızca `.pdf` ve `.txt` değil, `SheetJS` üzerinden `.xlsx`, `.xls` ve `.csv` dosyalarını da okuyarak gün/saat tabanlı satırlara dönüştürür (`convertTableRowsToLines()` ve `tryExtractPdfTable()`).
- **Yerel Tercih ve Etkileşim Yönetimi:** Kullanıcının tema tercihi (`kampus_acil_clean_theme`), önemli işaretlediği duyurular (`kampus_acil_clean_favorites`) ve okundu onayları (`kampus_acil_clean_acks`) tamamen istemci tarafında `localStorage` üzerinde tutulur.

---

## 🎨 4. Kullanıcı Deneyimi (UX) ve Hızlı Mesaj Şablonları

Öğretmenlerin ders öncesi acil durumlarda uzun uzun metin yazarak vakit kaybetmemesi amacıyla tek tıkla dolan akıllı şablonlar tasarlanmıştır:

| Şablon Türü | Otomatik Doldurulan Mesaj Taslağı | Öğrenci Ekranındaki Görsel Etiket |
| :--- | :--- | :--- |
| **🛑 Ders İptali** | *"Bugünkü dersimiz sağlık raporum sebebiyle iptal edilmiştir. Telafi dersi tarihi daha sonra duyurulacaktır."* | Kırmızı `🛑 DERS İPTALİ` Rozeti |
| **⏰ Saat Değişikliği** | *"Bugünkü dersimizin başlangıç saati 14:00 olarak güncellenmiştir. Lütfen zamanında hazır bulununuz."* | Mor `⏰ SAAT DEĞİŞTİ` Rozeti |
| **🏢 Derslik Değişikliği** | *"Bugünkü dersimiz Amfi-1 yerine Bilgisayar Laboratuvarı-2 dersliğinde yapılacaktır."* | Turuncu `🏢 DERSLİK DEĞİŞTİ` Rozeti |
| **📢 Acil Duyuru** | *"Dersimiz, sınav hazırlığı ve proje teslimi hakkında önemli bir bilgilendirme yapılmıştır."* | Mavi `📢 ACİL DUYURU` Rozeti |

---

## 🔒 5. Veri Gizliliği, Güvenlik ve KVKK / GDPR Uyumu

Bu mimaride yapay zekanın sağladığı en önemli avantajlardan biri **Veri Gizliliği Odaklı Tasarım (Privacy by Design)** ilkesidir:
1. **Sıfır Sunucu İletimi:** Yüklenen ders programı PDF'leri hiçbir harici bulut sunucusuna veya üçüncü taraf API'ye gönderilmez. Tüm OCR ve metin tarama işlemi kullanıcının kendi tarayıcısında (Local Sandbox) gerçekleşir.
2. **Kişisel Verilerin Korunması:** Öğrencinin aldığı dersler ve kimlik bilgileri sadece cihazın kendi yerel belleğinde (`localStorage`) tutulur.
3. **XSS Güvenliği:** Öğretmen tarafından girilen tüm serbest metinler arayüze basılmadan önce `escapeHTML()` sanitizasyon filtresinden geçirilerek HTML enjeksiyonları önlenir.

---

## 📊 6. Sonuç ve Proje Çıktıları

Yapay zeka eşliğinde geliştirilen bu projede:
- Üniversite derslik ve hoca-öğrenci iletişimindeki kopukluklar giderilmiştir.
- Karmaşık veritabanı ve sunucu kurulumlarına ihtiyaç duyulmadan, tamamen saf web teknolojileriyle kurumsal standartta çalışan bir platform üretilmiştir.
- Öğretmen ve öğrencilerin kendi haftalık ders programlarını oluşturabildiği, sol menülü Yönetim Paneli (Dashboard + CRUD) üzerinden içeriklerin yönetilebildiği, anlık arama/filtreleme/sıralama, koyu mod, detay modalı ve favori işaretleme özelliklerine sahip, masaüstü ve mobilde uyumlu modern bir kullanıcı arayüzü elde edilmiştir.
- `verify.py` doğrulama betiği ile `index.html` ve `app.js` arasındaki tüm DOM ID bağlantıları ve sözdizimi bütünlüğü test edilmiştir.

