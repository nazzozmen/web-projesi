/**
 * ============================================================================
 * KAMPÜSACİL - AÇIKLAMALI JAVASCRIPT ÇEKİRDEK MOTORU (Vanilla JS)
 * Öğretmen & Öğrenci Doğrudan Ders Programı Eşleşmesi ve Anlık Haberleşme
 * 
 * BU DOSYA ARAYÜZDE NE İŞE YARIYOR?
 * 1. Rol Yönetimi: Giriş ekranı, Öğretmen Paneli ve Öğrenci Paneli geçişlerini sağlar.
 * 2. PDF & Ders Ayrıştırma: Yüklenen PDF belgesini okur, gün/saat/ders kodunu çıkarır.
 * 3. Hızlı Şablonlar: İptal, Saat ve Derslik butonlarına basınca metni otomatik doldurur.
 * 4. Çift Sekme Canlı İletişim: Hoca bir sekmeden gönderince, öğrenci sekmesine anında düşürür.
 * 5. Ses Motoru: Öğrenciye yeni bir duyuru geldiğinde sentetik uyarı zili çalar.
 * ============================================================================
 */

(function () {
  'use strict';

  // ==========================================================================
  // 1. UYGULAMA DURUMU (APPLICATION STATE)
  // Arayüzdeki tüm dinamik verilerin (dersler, duyurular, roller) anlık hafızasıdır.
  // ==========================================================================
  const State = {
    // Aktif rol: 'instructor' (Öğretmen), 'student' (Öğrenci) veya null (Giriş ekranı)
    // Arayüzde hangi ekranın (#screen-instructor veya #screen-student) açılacağını belirler.
    activeRole: null,

    // Öğretmenin yüklediği derslerin listesi [{ id, code, name, day, time, room }]
    // Arayüzde: "Programınızdaki Dersler" kartlarında ve "Duyuru Yapılacak Ders" açılır listesinde görünür.
    classes: [],

    // Öğrencinin PDF yükleyerek aldığı derslerin kodları ['BLM201', 'MAT101', ...]
    // Arayüzde: Öğrenci ekranındaki "Aldığınız Dersler (Takip Edilen)" bölümünde listelenir.
    studentEnrollments: [],

    // Öğrencinin manuel olarak oluşturduğu kendi haftalık ders programı [{ id, code, name, day, time }]
    studentSchedule: [],

    // Sistemdeki tüm duyurular [{ id, type, courseCode, courseName, message, timestamp, acknowledgedCount }]
    // Arayüzde: Öğretmenin gönderilen duyurularında ve öğrencinin canlı bildirim akışında gösterilir.
    notices: [],

    // Seçili hızlı şablon türü: 'cancel' (İptal), 'time' (Saat), 'room' (Derslik), 'urgent' (Acil)
    // Arayüzde: Hangi şablon butonunun renkli/aktif olduğunu ve bildirimin kırmızı/mor/turuncu etiketini belirler.
    selectedNoticeType: 'cancel',

    // Aktif tema ('light' veya 'dark') ve açık detay modalındaki duyuru ID'si
    theme: 'light',
    activeModalNoticeId: null,

    // Yönetim Paneli (Admin Panel) durumları
    adminView: 'dashboard',
    adminEditingId: null,
    adminSearchQuery: '',

    // Arama, filtreleme ve sıralama durumları
    filters: {
      instructorCourses: { query: '', day: 'all', sort: 'default' },
      instructorNotices: { query: '', category: 'all', sort: 'newest' },
      studentCourses: { query: '', day: 'all', sort: 'default' },
      studentNotices: { query: '', category: 'all', sort: 'newest' }
    },

    // İki sekme arasında iletişim sağlayan BroadcastChannel nesnesi
    channel: null
  };

  // ==========================================================================
  // 2. SENTETİK SES MOTORU (Web Audio API)
  // Arayüzde: Öğrenciye kendi dersiyle ilgili yeni bir duyuru geldiğinde "ding-dong" ikaz sesi çalar.
  // Harici MP3 dosyası gerektirmez, doğrudan tarayıcının ses işlemcisini kullanır.
  // ==========================================================================
  const SoundEngine = {
    audioCtx: null,

    // Ses bağlamını (AudioContext) başlatır
    init() {
      if (!this.audioCtx && (window.AudioContext || window.webkitAudioContext)) {
        const AudioClass = window.AudioContext || window.webkitAudioContext;
        this.audioCtx = new AudioClass();
      }
    },

    // Yeni bildirim düştüğünde çift tonlu (A5 -> D6) uyarı zili çalar
    playChime() {
      try {
        this.init();
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
          this.audioCtx.resume();
        }
        if (!this.audioCtx) return;

        const now = this.audioCtx.currentTime;

        // 1. Ton (880 Hz - A5 Notası)
        const osc1 = this.audioCtx.createOscillator();
        const gain1 = this.audioCtx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(880, now);
        gain1.gain.setValueAtTime(0.18, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc1.connect(gain1);
        gain1.connect(this.audioCtx.destination);
        osc1.start(now);
        osc1.stop(now + 0.35);

        // 2. Ton (1174.66 Hz - D6 Notası)
        const osc2 = this.audioCtx.createOscillator();
        const gain2 = this.audioCtx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(1174.66, now + 0.15);
        gain2.gain.setValueAtTime(0.22, now + 0.15);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc2.connect(gain2);
        gain2.connect(this.audioCtx.destination);
        osc2.start(now + 0.15);
        osc2.stop(now + 0.65);
      } catch (err) {
        console.warn('Ses ikazı verilemedi:', err);
      }
    }
  };

  // ==========================================================================
  // 3. STORAGE & VERİ YÖNETİMİ (localStorage)
  // Arayüzde: Sayfa yenilendiğinde veya tarayıcı kapatılıp açıldığında derslerin,
  // duyuruların ve okundu onaylarının kaybolmamasını sağlar.
  // ==========================================================================
  const Storage = {
    CLASSES_KEY: 'kampus_acil_clean_classes',
    NOTICES_KEY: 'kampus_acil_clean_notices',
    ENROLLMENTS_KEY: 'kampus_acil_clean_enrollments',
    STUDENT_SCHEDULE_KEY: 'kampus_acil_clean_student_schedule',
    ACKS_KEY: 'kampus_acil_clean_acks',
    FAVS_KEY: 'kampus_acil_clean_favorites',
    THEME_KEY: 'kampus_acil_clean_theme',

    // Tarayıcı hafızasından kayıtlı tüm verileri okur ve State içine yükler
    loadData() {
      try {
        State.classes = JSON.parse(localStorage.getItem(this.CLASSES_KEY) || '[]');
      } catch {
        State.classes = [];
      }

      try {
        State.notices = JSON.parse(localStorage.getItem(this.NOTICES_KEY) || '[]');
      } catch {
        State.notices = [];
      }

      try {
        State.studentEnrollments = JSON.parse(localStorage.getItem(this.ENROLLMENTS_KEY) || '[]');
      } catch {
        State.studentEnrollments = [];
      }

      try {
        State.studentSchedule = JSON.parse(localStorage.getItem(this.STUDENT_SCHEDULE_KEY) || '[]');
      } catch {
        State.studentSchedule = [];
      }

      const savedTheme = localStorage.getItem(this.THEME_KEY);
      State.theme = savedTheme === 'dark' ? 'dark' : 'light';
    },

    // Öğretmenin derslerini kaydeder
    saveClasses(classes) {
      State.classes = classes;
      localStorage.setItem(this.CLASSES_KEY, JSON.stringify(classes));
    },

    // Gönderilen duyuruları kaydeder
    saveNotices(notices) {
      State.notices = notices;
      localStorage.setItem(this.NOTICES_KEY, JSON.stringify(notices));
    },

    // Öğrencinin aldığı dersleri kaydeder
    saveEnrollments(enrollments) {
      State.studentEnrollments = enrollments;
      localStorage.setItem(this.ENROLLMENTS_KEY, JSON.stringify(enrollments));
    },

    // Öğrencinin manuel oluşturduğu haftalık ders programını kaydeder
    saveStudentSchedule(schedule) {
      State.studentSchedule = schedule;
      localStorage.setItem(this.STUDENT_SCHEDULE_KEY, JSON.stringify(schedule));
    },

    // Öğrencinin "Okudum" dediği duyuru ID'lerini getirir
    getMyAcks() {
      try {
        return JSON.parse(localStorage.getItem(this.ACKS_KEY) || '[]');
      } catch {
        return [];
      }
    },

    // Öğrenci "Okudum / Anladım" butonuna bastığında onayını kaydeder
    markAck(noticeId) {
      const acks = this.getMyAcks();
      if (!acks.includes(noticeId)) {
        acks.push(noticeId);
        localStorage.setItem(this.ACKS_KEY, JSON.stringify(acks));
      }

      // Duyurudaki "X öğrenci okudu" sayacını 1 artırır
      const notice = State.notices.find((n) => n.id === noticeId);
      if (notice) {
        notice.acknowledgedCount = (notice.acknowledgedCount || 0) + 1;
        this.saveNotices(State.notices);
      }
    },

    // Kullanıcının favori / önemli olarak işaretlediği duyuru ID'lerini getirir
    getFavorites() {
      try {
        return JSON.parse(localStorage.getItem(this.FAVS_KEY) || '[]');
      } catch {
        return [];
      }
    },

    // Duyuruyu favorilere ekler veya çıkarır; yeni durumu (true/false) döner
    toggleFavorite(noticeId) {
      const favs = this.getFavorites();
      const idx = favs.indexOf(noticeId);
      let isFav;
      if (idx === -1) {
        favs.push(noticeId);
        isFav = true;
      } else {
        favs.splice(idx, 1);
        isFav = false;
      }
      localStorage.setItem(this.FAVS_KEY, JSON.stringify(favs));
      return isFav;
    },

    // Tema tercihini kaydeder
    saveTheme(theme) {
      State.theme = theme === 'dark' ? 'dark' : 'light';
      localStorage.setItem(this.THEME_KEY, State.theme);
    }
  };

  // ==========================================================================
  // 4. ÇİFT SEKME GERÇEK ZAMANLI SENKRONİZASYON (BroadcastChannel)
  // Arayüzde: Bir sekmede öğretmen duyuru gönderdiğinde veya sildiğinde;
  // yan sekmedeki öğrencinin ekranının sayfayı yenilemeden anında güncellenmesini sağlar.
  // ==========================================================================
  const RealtimeSync = {
    init() {
      if ('BroadcastChannel' in window) {
        State.channel = new BroadcastChannel('kampus_acil_clean_channel');
        State.channel.onmessage = (event) => {
          this.handleIncoming(event.data);
        };
      }

      // Başka bir sekmede localStorage değiştiğinde ekranı tazele
      window.addEventListener('storage', () => {
        Storage.loadData();
        UI.renderAll();
      });
    },

    // Diğer açık sekmelere sinyal gönderir
    broadcast(type, payload) {
      if (State.channel) {
        State.channel.postMessage({ type, payload });
      }
    },

    // Yan sekmeden gelen canlı bildirim mesajını işler
    handleIncoming(msg) {
      if (!msg || !msg.type) return;

      if (msg.type === 'NEW_NOTICE') {
        Storage.loadData();
        UI.renderAll();

        // Eğer öğrenci bu duyurunun ait olduğu dersi alıyorsa ikaz ver
        if (State.activeRole === 'student') {
          const targetName = (msg.payload.courseName || '').trim().toLocaleLowerCase('tr');
          const isMyClass = State.studentSchedule.some(
            (s) => (s.name || '').trim().toLocaleLowerCase('tr') === targetName
          );
          if (isMyClass) {
            SoundEngine.playChime();
            Toast.show('Yeni Ders Duyurusu!', `${msg.payload.courseName}: ${msg.payload.message}`, 'danger');
          }
        }
      } else if (
        msg.type === 'NOTICE_ACKNOWLEDGED' ||
        msg.type === 'CLASSES_UPDATED' ||
        msg.type === 'NOTICES_UPDATED'
      ) {
        Storage.loadData();
        UI.renderAll();
      }
    }
  };

  // ==========================================================================
  // 5. DERS PROGRAMI & PDF AYRIŞTIRICI (AIPdfExtractor)
  // Arayüzde: PDF yükleme kutusuna dosya atıldığında çalışan motordur.
  // Mozilla PDF.js ile PDF'in metnini çıkarır, Regex kurallarıyla dersleri ayrıştırır.
  // ==========================================================================
  const AIPdfExtractor = {
    // Mozilla PDF.js kütüphanesinin web worker motorunu ayarlar
    init() {
      if (window.pdfjsLib && !window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      }
    },

    // 1. PDF, Excel (.xlsx/.xls/.csv) veya metin dosyasından satır satır okunabilir veri çıkarır
    async extractTextFromFile(file) {
      this.init();
      const fileName = file.name ? file.name.toLowerCase() : '';
      const isPdf = file.type === 'application/pdf' || fileName.endsWith('.pdf');
      const isExcel = fileName.endsWith('.xlsx') || fileName.endsWith('.xls') || fileName.endsWith('.csv');

      if (isExcel && window.XLSX) {
        try {
          const arrayBuffer = await file.arrayBuffer();
          const workbook = window.XLSX.read(arrayBuffer, { type: 'array' });
          const allLines = [];

          workbook.SheetNames.forEach((sheetName) => {
            const sheet = workbook.Sheets[sheetName];
            const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
            const lines = this.convertTableRowsToLines(rows);
            allLines.push(...lines);
          });

          if (allLines.length > 0) return allLines.join('\n');
        } catch (err) {
          console.warn('Excel okuma hatası:', err);
        }
      }

      if (isPdf && window.pdfjsLib) {
        try {
          const arrayBuffer = await file.arrayBuffer();
          const pdfDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
          let fullText = '';

          // Her sayfayı tek tek dolaş ve konum (X/Y) bilgisiyle metin katmanını oku
          for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
            const page = await pdfDoc.getPage(pageNum);
            const content = await page.getTextContent();
            const items = content.items
              .filter((it) => it.str && it.str.trim().length > 0)
              .map((it) => ({
                str: it.str.trim(),
                x: it.transform[4],
                y: it.transform[5]
              }));

            // Y değerine göre (yukarıdan aşağıya) satır grupları oluştur
            items.sort((a, b) => b.y - a.y || a.x - b.x);
            const yRows = [];
            for (const item of items) {
              const lastRow = yRows[yRows.length - 1];
              if (lastRow && Math.abs(lastRow.y - item.y) <= 6) {
                lastRow.items.push(item);
              } else {
                yRows.push({ y: item.y, items: [item] });
              }
            }

            // Tablo (gün sütunları) varsa sütunlara göre eşleştir, yoksa satır satır birleştir
            const tableText = this.tryExtractPdfTable(yRows);
            if (tableText) {
              fullText += tableText + '\n';
            } else {
              for (const row of yRows) {
                row.items.sort((a, b) => a.x - b.x);
                fullText += row.items.map((i) => i.str).join(' ') + '\n';
              }
            }
          }

          if (fullText.trim().length > 0) return fullText;
        } catch (err) {
          console.warn('PDF.js okuma hatası:', err);
        }
      }

      // PDF/Excel değilse veya hata verirse FileReader ile düz metin oku
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result || '');
        reader.onerror = () => reject(new Error('Dosya okunamadı'));
        reader.readAsText(file, 'UTF-8');
      });
    },

    // Excel 2D tablo satırlarını gün/saat bilgisi korunmuş satırlara dönüştürür
    convertTableRowsToLines(rows) {
      const dayRegex = /(Pazartesi|Salı|Sali|Çarşamba|Carsamba|Perşembe|Persembe|Cuma|Cumartesi|Pazar)/i;
      let dayColumns = null;
      const lines = [];

      for (const row of rows) {
        if (!Array.isArray(row)) continue;
        const cells = row.map((c) => String(c == null ? '' : c).replace(/\s+/g, ' ').trim());
        const nonEmpty = cells.filter(Boolean);
        if (nonEmpty.length === 0) continue;

        // Bu satırda 2 veya daha fazla gün başlığı varsa matris tablo başlığı olarak işaretle
        const foundDayCols = [];
        cells.forEach((cell, colIdx) => {
          const m = cell.match(dayRegex);
          if (m) foundDayCols.push({ colIdx, day: m[1] });
        });

        if (foundDayCols.length >= 2) {
          dayColumns = foundDayCols;
          continue;
        }

        if (dayColumns) {
          // Satırdaki saat bilgisini bul (genelde ilk sütunda olur)
          const rowTimeCell = cells.find((c) => /(\d{1,2})[:.](\d{2})/.test(c)) || '';
          dayColumns.forEach(({ colIdx, day }) => {
            const cellVal = cells[colIdx];
            if (!cellVal || dayRegex.test(cellVal) && !/(\d{1,2})[:.](\d{2})/.test(cellVal)) return;
            // Sadece saat yazan hücreleri atla
            if (/^(\d{1,2}[:.]\d{2})(\s*[-–]\s*\d{1,2}[:.]\d{2})?$/.test(cellVal)) return;
            const timePart = /(\d{1,2})[:.](\d{2})/.test(cellVal) ? '' : rowTimeCell;
            lines.push(`${day} ${timePart} | ${cellVal}`.trim());
          });
        } else {
          lines.push(nonEmpty.join(' | '));
        }
      }

      return lines;
    },

    // PDF içinde gün sütunlarından oluşan haftalık tablo varsa X koordinatına göre dersleri eşleştirir
    tryExtractPdfTable(yRows) {
      const dayRegex = /\b(Pazartesi|Salı|Sali|Çarşamba|Carsamba|Perşembe|Persembe|Cuma|Cumartesi|Pazar)\b/i;
      let headerIdx = -1;
      let dayCols = [];

      for (let i = 0; i < yRows.length; i++) {
        const matches = [];
        for (const item of yRows[i].items) {
          const m = item.str.match(dayRegex);
          if (m) matches.push({ day: m[1], x: item.x });
        }
        if (matches.length >= 2) {
          headerIdx = i;
          dayCols = matches.sort((a, b) => a.x - b.x);
          break;
        }
      }

      if (headerIdx === -1) return null;

      // Sütun başlıklarının solundaki saat sütunu sınırını belirle
      const firstDayX = dayCols[0].x - 35;
      const lines = [];
      let currentRowTime = '';

      for (let i = headerIdx + 1; i < yRows.length; i++) {
        const rowItems = yRows[i].items;
        const rowText = rowItems.map((it) => it.str).join(' ');
        const timeMatch = rowText.match(/(\d{1,2}[:.]\d{2})(?:\s*[-–]\s*(\d{1,2}[:.]\d{2}))?/);

        // Sol sütunda saat varsa aktif satır saatini güncelle
        const leftTimeItems = rowItems.filter((it) => it.x < firstDayX && /(\d{1,2})[:.](\d{2})/.test(it.str));
        if (leftTimeItems.length > 0) {
          const leftStr = leftTimeItems.map((it) => it.str).join(' ');
          const lm = leftStr.match(/(\d{1,2}[:.]\d{2})(?:\s*[-–]\s*(\d{1,2}[:.]\d{2}))?/);
          if (lm) currentRowTime = lm[0];
        } else if (timeMatch && rowItems.every((it) => /(\d{1,2}[:.]\d{2})|[-–]/.test(it.str))) {
          currentRowTime = timeMatch[0];
          continue;
        }

        // Gün sütunlarına düşen metinleri en yakın gün sütununa ata
        const buckets = new Map();
        for (const item of rowItems) {
          if (item.x < firstDayX) continue;
          if (/^(\d{1,2}[:.]\d{2})(\s*[-–]\s*\d{1,2}[:.]\d{2})?$/.test(item.str)) continue;

          let nearest = dayCols[0];
          let minDist = Math.abs(item.x - nearest.x);
          for (const col of dayCols) {
            const d = Math.abs(item.x - col.x);
            if (d < minDist) {
              minDist = d;
              nearest = col;
            }
          }
          if (!buckets.has(nearest.day)) buckets.set(nearest.day, []);
          buckets.get(nearest.day).push(item.str);
        }

        buckets.forEach((parts, day) => {
          const cellText = parts.join(' ').trim();
          if (cellText.length >= 3) {
            const timePart = currentRowTime || '09:00 - 09:50';
            lines.push(`${day} ${timePart} | ${cellText}`);
          }
        });
      }

      return lines.length > 0 ? lines.join('\n') : null;
    },

    // 2. Ham metin içinden Günleri, Saatleri, Ders Kodlarını ve Derslikleri çıkarır
    parseSchedule(rawText) {
      if (!rawText || !rawText.trim()) return [];

      const lines = rawText.split('\n').map((l) => l.trim()).filter((l) => l.length > 3);
      const days = [
        { name: 'Pazartesi', regex: /(?:Pazartesi|Pzt)\b/i },
        { name: 'Salı', regex: /(?:Salı|Sali|Sal)\b/i },
        { name: 'Çarşamba', regex: /(?:Çarşamba|Carsamba|Çar)\b/i },
        { name: 'Perşembe', regex: /(?:Perşembe|Persembe|Per)\b/i },
        { name: 'Cuma', regex: /(?:Cuma|Cum)\b/i },
        { name: 'Cumartesi', regex: /(?:Cumartesi|Cmt)\b/i },
        { name: 'Pazar', regex: /(?:Pazar|Paz)\b/i }
      ];

      const extracted = [];
      let currentDay = 'Pazartesi';

      for (const line of lines) {
        // Satır sadece bir gün başlığı mı? (Örn: "PAZARTESİ")
        for (const d of days) {
          if (d.regex.test(line)) {
            if (!/(\d{1,2})[:.](\d{2})/.test(line)) {
              currentDay = d.name;
            }
          }
        }

        // Satırda saat bilgisi (Örn: 09:00 - 11:50) var mı?
        const timeMatches = line.match(/(\d{1,2})[:.](\d{2})/g);
        if (!timeMatches) continue;

        let lineDay = currentDay;
        for (const d of days) {
          if (d.regex.test(line)) {
            lineDay = d.name;
            break;
          }
        }

        const timeStr = timeMatches.length >= 2
          ? `${timeMatches[0].replace('.', ':')} - ${timeMatches[1].replace('.', ':')}`
          : `${timeMatches[0].replace('.', ':')} - 11:50`;

        // Ders kodu yakalama (Örn: BLM201, MAT101, CENG 102)
        const codeMatch = line.match(/\b([A-ZÇĞİÖŞÜ]{2,5}\s*[-]?\s*\d{3,4}[A-Z]?)\b/);
        let courseCode = codeMatch ? codeMatch[0].replace(/\s+/g, '').toUpperCase() : null;

        // Derslik yakalama (Örn: Amfi-1, Lab-3, D204)
        const roomMatch = line.match(/\b(Amfi[- ]?[0-9A-ZÇĞİÖŞÜ]+|Lab(?:oratuvar)?[- ]?[0-9A-ZÇĞİÖŞÜ]+|D[- ]?[0-9]{2,4}|Derslik[- ]?[0-9A-ZÇĞİÖŞÜ]+|Salon[- ]?[0-9A-ZÇĞİÖŞÜ]+)\b/i);
        let room = roomMatch ? roomMatch[0].trim() : 'Derslik Tanımsız';

        // Ders adı temizleme
        let nameClean = line
          .replace(new RegExp(lineDay, 'gi'), '')
          .replace(/(?:Pzt|Sal|Çar|Per|Cum|Cmt|Paz)\b/gi, '')
          .replace(/(\d{1,2})[:.](\d{2})/g, '')
          .replace(/[-–|]/g, ' ');

        if (codeMatch) nameClean = nameClean.replace(codeMatch[0], ' ');
        if (roomMatch) nameClean = nameClean.replace(roomMatch[0], ' ');

        let courseName = nameClean.replace(/\s+/g, ' ').trim();
        // Sadece saat/gün içeren boş satırları sahte "Üniversite Dersi" olarak ekleme
        if ((!courseName || courseName.length < 2) && !courseCode) {
          continue;
        }
        if (!courseName || courseName.length < 2) {
          courseName = `${courseCode} Dersi`;
        }

        if (!courseCode) {
          const words = courseName.split(' ');
          courseCode = words.length >= 2 ? words[0].slice(0, 3).toUpperCase() + '101' : 'DRS101';
        }

        extracted.push({
          id: 'course_' + courseCode.toLowerCase() + '_' + Math.random().toString(36).substr(2, 4),
          code: courseCode,
          name: courseName,
          day: lineDay,
          time: timeStr,
          room: room
        });
      }

      return extracted;
    },

    // 3. Arayüzde %0'dan %100'e ilerleyen resmi yükleme çubuğu animasyonunu çalıştırır
    runAnimation(prefix, onComplete) {
      const card = document.getElementById(`${prefix}-ai-progress`);
      const bar = document.getElementById(`${prefix}-progress-bar`);
      const pct = document.getElementById(`${prefix}-scan-percent`);
      const txt = document.getElementById(`${prefix}-scan-status-text`);

      if (!card || !bar || !pct || !txt) {
        if (onComplete) onComplete();
        return;
      }

      card.classList.remove('hidden');
      bar.style.width = '0%';
      pct.textContent = '0%';

      const steps = [
        { p: 25, t: 'Ders programı belgesi yükleniyor...' },
        { p: 60, t: 'Ders kodları, gün ve saatler eşleştiriliyor...' },
        { p: 90, t: 'Haftalık program sisteme kaydediliyor...' },
        { p: 100, t: 'Tamamlandı! Dersleriniz hazır.' }
      ];

      let idx = 0;
      const timer = setInterval(() => {
        if (idx < steps.length) {
          bar.style.width = `${steps[idx].p}%`;
          pct.textContent = `${steps[idx].p}%`;
          txt.textContent = steps[idx].t;
          idx++;
        } else {
          clearInterval(timer);
          setTimeout(() => {
            card.classList.add('hidden');
            if (onComplete) onComplete();
          }, 350);
        }
      }, 250);
    },

    // 4. "Örnek Programı Yükle" butonuna basıldığında hazır üniversite programını yükler
    simulate(role) {
      const sample = `
        T.C. ÜNİVERSİTESİ HAFTALIK DERS PROGRAMI
        Pazartesi 09:00 - 11:50 | BLM201 Veri Yapıları ve Algoritmalar | Amfi-1
        Salı 10:00 - 12:50 | BLM203 Nesneye Yönelik Programlama | Lab-3
        Çarşamba 13:00 - 15:50 | BLM305 Veritabanı Yönetim Sistemleri | D-204
        Perşembe 09:00 - 11:50 | MAT205 Ayrık Matematik | Amfi-2
        Cuma 10:00 - 12:50 | BLM311 Bilgisayar Ağları ve Güvenlik | D-105
      `;

      const prefix = role === 'instructor' ? 'instructor' : 'student';

      this.runAnimation(prefix, () => {
        const courses = this.parseSchedule(sample);
        this.saveCoursesForRole(role, courses);
        Toast.show('Program Yüklendi', `${courses.length} adet ders başarıyla sisteme aktarıldı.`, 'success');
      });
    },

    // 5. Kullanıcının bilgisayarından/telefonundan seçtiği gerçek PDF'i işler
    async process(file, role) {
      if (!file) return;
      const prefix = role === 'instructor' ? 'instructor' : 'student';

      this.runAnimation(prefix, async () => {
        try {
          const raw = await this.extractTextFromFile(file);
          const courses = this.parseSchedule(raw);

          if (courses.length === 0) {
            Toast.show('Ders Bulunamadı', 'Belge içinde gün, saat ve ders bilgisi tespit edilemedi. Lütfen geçerli bir PDF veya Excel (.xlsx/.csv) programı yükleyiniz.', 'warning');
            return;
          }

          this.saveCoursesForRole(role, courses);
          Toast.show('Program Yüklendi', `${courses.length} adet ders belgeden başarıyla sisteme aktarıldı.`, 'success');
        } catch (err) {
          console.error(err);
          Toast.show('Hata', 'Belge okunurken bir hata oluştu.', 'danger');
        }
      });
    },

    // 6. Çıkarılan dersleri role göre State ve localStorage'a aktarır
    saveCoursesForRole(role, newCourses) {
      if (role === 'instructor') {
        // Öğretmen ekranında dersleri sisteme ekle
        const existingCodes = State.classes.map((c) => c.code.toUpperCase());
        const merged = [...State.classes];

        newCourses.forEach((c) => {
          if (!existingCodes.includes(c.code.toUpperCase())) {
            merged.push(c);
          }
        });

        Storage.saveClasses(merged);
        RealtimeSync.broadcast('CLASSES_UPDATED', merged);
      } else if (role === 'student') {
        // Öğrenci ekranında bu dersleri hem sisteme hem de öğrencinin kayıtlı derslerine ekle
        const existingCodes = State.classes.map((c) => c.code.toUpperCase());
        const mergedClasses = [...State.classes];

        newCourses.forEach((c) => {
          if (!existingCodes.includes(c.code.toUpperCase())) {
            mergedClasses.push(c);
          }
        });

        const newEnrollments = Array.from(
          new Set([...State.studentEnrollments, ...newCourses.map((c) => c.code.toUpperCase())])
        );

        Storage.saveClasses(mergedClasses);
        Storage.saveEnrollments(newEnrollments);
        RealtimeSync.broadcast('CLASSES_UPDATED', mergedClasses);
      }

      // Arayüzdeki ders kutularını ve duyuru listesini hemen yenile
      UI.renderAll();
    }
  };

  // ==========================================================================
  // 6. KULLANICI ARAYÜZÜ (UI MOTORU)
  // HTML butonlarını, formları ve ekran çizim fonksiyonlarını birbirine bağlar.
  // ==========================================================================
  const UI = {
    // Sayfa açıldığında tüm olay dinleyicilerini başlatır
    init() {
      this.applyTheme(State.theme);
      this.bindRoles();
      this.bindThemeToggles();
      this.bindNoticeModal();
      this.bindNoticeForm();
      this.bindClearButtons();
      this.bindFilters();
      this.bindPanelTabs();
      this.bindManualSchedules();
      this.bindAdminPanel();
      this.handleHashRouting();
      this.renderAll();
    },

    // Sayfadaki tema sınıfını ve tüm tema butonlarının etiketlerini günceller
    applyTheme(theme) {
      const isDark = theme === 'dark';
      document.body.classList.toggle('theme-dark', isDark);
      document.body.classList.toggle('theme-light', !isDark);

      document.querySelectorAll('.btn-theme-toggle').forEach((btn) => {
        const icon = btn.querySelector('.theme-toggle-icon');
        const label = btn.querySelector('.theme-toggle-label');
        if (icon) icon.textContent = isDark ? '☀️' : '🌙';
        if (label) label.textContent = isDark ? 'Açık Mod' : 'Koyu Mod';
      });
    },

    // Giriş ekranı ve panellerdeki tema değiştirme butonlarını dinler
    bindThemeToggles() {
      const toggleIds = [
        'role-theme-toggle-btn',
        'instructor-theme-toggle-btn',
        'student-theme-toggle-btn',
        'admin-theme-toggle-btn'
      ];

      toggleIds.forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) {
          btn.addEventListener('click', () => {
            const nextTheme = State.theme === 'dark' ? 'light' : 'dark';
            Storage.saveTheme(nextTheme);
            this.applyTheme(nextTheme);
          });
        }
      });
    },

    // Duyuru detay modal penceresi açma/kapama olaylarını bağlar
    bindNoticeModal() {
      const closeBtn = document.getElementById('notice-modal-close');
      const backdrop = document.getElementById('notice-modal-backdrop');
      const favBtn = document.getElementById('notice-modal-favorite-btn');
      const ackBtn = document.getElementById('notice-modal-ack-btn');

      if (closeBtn) {
        closeBtn.addEventListener('click', () => this.closeNoticeModal());
      }
      if (backdrop) {
        backdrop.addEventListener('click', () => this.closeNoticeModal());
      }
      if (favBtn) {
        favBtn.addEventListener('click', () => {
          if (State.activeModalNoticeId) {
            window.kampusAcilToggleFavorite(State.activeModalNoticeId);
          }
        });
      }
      if (ackBtn) {
        ackBtn.addEventListener('click', () => {
          if (State.activeModalNoticeId) {
            window.kampusAcilAckNotice(State.activeModalNoticeId);
          }
        });
      }

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && State.activeModalNoticeId) {
          this.closeNoticeModal();
        }
      });
    },

    // Seçili duyurunun detaylarını modal pencerede gösterir
    openNoticeModal(noticeId) {
      State.activeModalNoticeId = noticeId;
      this.refreshModalContent();
      const modal = document.getElementById('notice-detail-modal');
      if (modal) {
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
      }
    },

    // Detay modalını kapatır
    closeNoticeModal() {
      State.activeModalNoticeId = null;
      const modal = document.getElementById('notice-detail-modal');
      if (modal) {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
      }
    },

    // Açık modalın içeriğini (favori / okundu durumu dahil) günceller
    refreshModalContent() {
      if (!State.activeModalNoticeId) return;
      const notice = State.notices.find((n) => n.id === State.activeModalNoticeId);
      if (!notice) {
        this.closeNoticeModal();
        return;
      }

      const badgesEl = document.getElementById('notice-modal-badges');
      const titleEl = document.getElementById('notice-modal-title');
      const timeEl = document.getElementById('notice-modal-time');
      const msgEl = document.getElementById('notice-modal-message');
      const ackInfoEl = document.getElementById('notice-modal-ack-count');
      const favBtn = document.getElementById('notice-modal-favorite-btn');
      const ackBtn = document.getElementById('notice-modal-ack-btn');

      const badgeInfo = getNoticeBadge(notice.type);
      const isFav = Storage.getFavorites().includes(notice.id);
      const isAcked = Storage.getMyAcks().includes(notice.id);
      const exactTime = notice.timestamp ? new Date(notice.timestamp).toLocaleString('tr-TR') : '';

      if (badgesEl) {
        badgesEl.innerHTML = `
          <span class="status-badge ${badgeInfo.badgeClass}">${badgeInfo.label}</span>
        `;
      }
      if (titleEl) titleEl.textContent = notice.courseName || notice.courseCode;
      if (timeEl) timeEl.textContent = `${getRelativeTime(notice.timestamp)} • ${exactTime}`;
      if (msgEl) msgEl.textContent = notice.message || '';
      if (ackInfoEl) {
        ackInfoEl.textContent = `👁️ ${notice.acknowledgedCount || 0} öğrenci bu duyuruyu okudu.`;
      }
      if (favBtn) {
        favBtn.classList.toggle('active', isFav);
        favBtn.textContent = isFav ? '★ Önemli İşaretlendi' : '☆ Önemli İşaretle';
      }
      if (ackBtn) {
        const showAck = State.activeRole === 'student';
        ackBtn.classList.toggle('hidden', !showAck);
        ackBtn.classList.toggle('acknowledged', isAcked);
        ackBtn.disabled = isAcked;
        ackBtn.textContent = isAcked ? '✓ Okudunuz' : '👁️ Okudum / Anladım';
      }
    },

    // Arayüzde: Giriş ekranındaki rol kartlarına ve üst bardaki "Çıkış Yap" butonlarına tıklamayı dinler
    bindRoles() {
      const instCard = document.getElementById('select-role-instructor');
      const studCard = document.getElementById('select-role-student');
      const adminBtn = document.getElementById('select-role-admin');
      const instLogout = document.getElementById('instructor-logout-btn');
      const studLogout = document.getElementById('student-logout-btn');
      const adminBackBtn = document.getElementById('admin-back-home-btn');

      if (instCard) {
        instCard.addEventListener('click', () => this.switchRole('instructor'));
      }
      if (studCard) {
        studCard.addEventListener('click', () => this.switchRole('student'));
      }
      if (adminBtn) {
        adminBtn.addEventListener('click', () => this.switchRole('admin'));
      }
      if (instLogout) {
        instLogout.addEventListener('click', () => this.switchRole(null));
      }
      if (studLogout) {
        studLogout.addEventListener('click', () => this.switchRole(null));
      }
      if (adminBackBtn) {
        adminBackBtn.addEventListener('click', () => this.switchRole(null));
      }
    },

    // Arayüzde: Ekranlar arasında geçiş yapar (Öğretmen, Öğrenci, Yönetim Paneli veya Giriş Ekranı)
    switchRole(role) {
      State.activeRole = role;

      const screenSelect = document.getElementById('screen-role-select');
      const screenInst = document.getElementById('screen-instructor');
      const screenStud = document.getElementById('screen-student');
      const screenAdmin = document.getElementById('screen-admin');

      if (screenSelect) screenSelect.classList.toggle('hidden', role !== null);
      if (screenInst) screenInst.classList.toggle('hidden', role !== 'instructor');
      if (screenStud) screenStud.classList.toggle('hidden', role !== 'student');
      if (screenAdmin) screenAdmin.classList.toggle('hidden', role !== 'admin');

      if (role === 'instructor') {
        window.location.hash = '#ogretmen';
      } else if (role === 'student') {
        window.location.hash = '#ogrenci';
      } else if (role === 'admin') {
        window.location.hash = '#admin';
      } else {
        window.location.hash = '';
      }

      this.renderAll();
    },

    // Tarayıcının URL hash adresini (#ogretmen, #ogrenci veya #admin) kontrol ederek doğru ekranı açar
    handleHashRouting() {
      const hash = window.location.hash;
      if (hash === '#ogretmen') {
        this.switchRole('instructor');
      } else if (hash === '#ogrenci') {
        this.switchRole('student');
      } else if (hash === '#admin') {
        this.switchRole('admin');
      } else {
        this.switchRole(null);
      }
    },

    // Arayüzde: Hızlı Şablon butonlarını ve Duyuru Gönderme formunu yönetir
    bindNoticeForm() {
      const form = document.getElementById('instructor-notice-form');
      const courseSelect = document.getElementById('instructor-course-select');
      const messageInput = document.getElementById('instructor-notice-text');
      const templateBtns = document.querySelectorAll('.btn-template');

      // 1. Hızlı Şablon Butonları Etkileşimi:
      // Hoca bir şablona (İptal, Saat, Sınıf) tıklayınca metin kutusu saniyeler içinde otomatik dolar
      templateBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          templateBtns.forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');

          const type = btn.getAttribute('data-type') || 'cancel';
          const template = btn.getAttribute('data-template') || '';

          State.selectedNoticeType = type;
          if (messageInput) {
            messageInput.value = template;
            messageInput.focus();
          }
        });
      });

      // Sayfa ilk açıldığında aktif şablonun taslak yazısını kutuya yerleştir
      if (messageInput && !messageInput.value) {
        const activeBtn = document.querySelector('.btn-template.active');
        if (activeBtn) {
          messageInput.value = activeBtn.getAttribute('data-template') || '';
        }
      }

      // 2. Form Gönderme:
      // Hoca "Öğrencilere Gönder" butonuna bastığında duyuruyu oluşturup sadece o dersin öğrencisine iletir
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();

          if (!courseSelect || !courseSelect.value) {
            Toast.show('Ders Seçimi', 'Lütfen duyuru göndermek istediğiniz dersi seçin.', 'warning');
            return;
          }

          const message = messageInput ? messageInput.value.trim() : '';
          if (!message) {
            Toast.show('Mesaj Gerekli', 'Lütfen duyuru metnini yazın.', 'warning');
            return;
          }

          const selectedCourseId = courseSelect.value;
          const targetCourse = State.classes.find((c) => c.id === selectedCourseId || c.name === selectedCourseId) || {
            id: selectedCourseId,
            name: selectedCourseId
          };

          const newNotice = {
            id: 'notice_' + Date.now(),
            type: State.selectedNoticeType || 'cancel',
            courseId: targetCourse.id,
            courseName: targetCourse.name,
            message: message,
            timestamp: Date.now(),
            acknowledgedCount: 0
          };

          // Hafızaya ekle ve diğer sekmelerdeki öğrencilere anında yayınla
          const updated = [newNotice, ...State.notices];
          Storage.saveNotices(updated);
          RealtimeSync.broadcast('NEW_NOTICE', newNotice);

          // Formu sıfırla ve varsayılan şablonu geri yükle
          const activeBtn = document.querySelector('.btn-template.active');
          if (messageInput && activeBtn) {
            messageInput.value = activeBtn.getAttribute('data-template') || '';
          }

          this.renderAll();
          Toast.show('Duyuru İletildi! 🚀', `"${targetCourse.name}" dersini alan öğrencilerin ekranına anında gönderildi.`, 'success');
        });
      }
    },

    // Arayüzde: "Programı Temizle", "Derslerimi Sıfırla" ve "Tümünü Temizle" linklerini yönetir
    bindClearButtons() {
      const clearSchedBtn = document.getElementById('instructor-clear-schedule-btn');
      if (clearSchedBtn) {
        clearSchedBtn.addEventListener('click', () => {
          if (confirm('Ders programınızı temizlemek istediğinize emin misiniz?')) {
            Storage.saveClasses([]);
            RealtimeSync.broadcast('CLASSES_UPDATED', []);
            this.renderAll();
            Toast.show('Program Temizlendi', 'Dersleriniz sıfırlandı.', 'info');
          }
        });
      }

      const clearEnrollBtn = document.getElementById('student-clear-enrollments-btn');
      if (clearEnrollBtn) {
        clearEnrollBtn.addEventListener('click', () => {
          if (confirm('Aldığınız ders listesini temizlemek istediğinize emin misiniz?')) {
            Storage.saveEnrollments([]);
            Storage.saveStudentSchedule([]);
            this.renderAll();
            Toast.show('Dersleriniz Sıfırlandı', 'Aldığınız ders kayıtları temizlendi.', 'info');
          }
        });
      }

      const clearNoticesBtn = document.getElementById('instructor-clear-notices-btn');
      if (clearNoticesBtn) {
        clearNoticesBtn.addEventListener('click', () => {
          if (confirm('Gönderdiğiniz tüm duyuruları temizlemek istediğinize emin misiniz?')) {
            Storage.saveNotices([]);
            RealtimeSync.broadcast('NOTICES_UPDATED', []);
            this.renderAll();
            Toast.show('Duyurular Temizlendi', 'Tüm duyurular kaldırıldı.', 'info');
          }
        });
      }
    },

    // Arayüzde: Arama kutuları, kategori filtreleri ve sıralama seçicilerini bağlar
    bindFilters() {
      const bindCourseControls = (prefix, filterState, renderFn) => {
        const searchInput = document.getElementById(`${prefix}-search`);
        const daySelect = document.getElementById(`${prefix}-day-filter`);
        const sortSelect = document.getElementById(`${prefix}-sort`);

        if (searchInput) {
          searchInput.addEventListener('input', (e) => {
            filterState.query = e.target.value;
            renderFn();
          });
        }
        if (daySelect) {
          daySelect.addEventListener('change', (e) => {
            filterState.day = e.target.value;
            renderFn();
          });
        }
        if (sortSelect) {
          sortSelect.addEventListener('change', (e) => {
            filterState.sort = e.target.value;
            renderFn();
          });
        }
      };

      const bindNoticeControls = (prefix, groupName, filterState, renderFn) => {
        const searchInput = document.getElementById(`${prefix}-search`);
        const sortSelect = document.getElementById(`${prefix}-sort`);
        const chips = document.querySelectorAll(`.filter-chip[data-filter-group="${groupName}"]`);

        if (searchInput) {
          searchInput.addEventListener('input', (e) => {
            filterState.query = e.target.value;
            renderFn();
          });
        }
        if (sortSelect) {
          sortSelect.addEventListener('change', (e) => {
            filterState.sort = e.target.value;
            renderFn();
          });
        }
        chips.forEach((chip) => {
          chip.addEventListener('click', () => {
            chips.forEach((c) => c.classList.remove('active'));
            chip.classList.add('active');
            filterState.category = chip.getAttribute('data-category') || 'all';
            renderFn();
          });
        });
      };

      bindCourseControls('instructor-courses', State.filters.instructorCourses, () => this.renderInstructorCourses());
      bindCourseControls('student-courses', State.filters.studentCourses, () => this.renderStudentCourses());
      bindNoticeControls('instructor-notices', 'instructor-notices', State.filters.instructorNotices, () => this.renderInstructorSentFeed());
      bindNoticeControls('student-notices', 'student-notices', State.filters.studentNotices, () => this.renderStudentFeed());
    },

    // Arayüzdeki tüm dinamik bölümleri baştan sona günceller
    renderAll() {
      this.renderInstructorCourses();
      this.renderInstructorNoticeDropdown();
      this.renderInstructorSentFeed();
      this.renderStudentExistingDropdown();
      this.renderStudentCourses();
      this.renderStudentFeed();
      this.renderAdminPanel();
      this.refreshModalContent();
    },

    // Öğretmen ve Öğrenci panellerinde "Duyurular / Bildirimler" ve "Dersleri Listele" sekmelerini yönetir
    bindPanelTabs() {
      const tabBtns = document.querySelectorAll('.panel-tab-btn');
      tabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const panel = btn.getAttribute('data-panel');
          const tab = btn.getAttribute('data-tab');

          document.querySelectorAll(`.panel-tab-btn[data-panel="${panel}"]`).forEach((b) => {
            b.classList.toggle('active', b === btn);
          });

          if (panel === 'instructor') {
            const coursesSec = document.getElementById('instructor-courses-section');
            const sendSec = document.getElementById('instructor-send-section');
            const historySec = document.getElementById('instructor-history-section');
            const showCourses = tab === 'courses';
            if (coursesSec) coursesSec.classList.toggle('hidden', !showCourses);
            if (sendSec) sendSec.classList.toggle('hidden', showCourses);
            if (historySec) historySec.classList.toggle('hidden', showCourses);
          } else if (panel === 'student') {
            const coursesSec = document.getElementById('student-courses-section');
            const feedSec = document.getElementById('student-feed-section');
            const showCourses = tab === 'courses';
            if (coursesSec) coursesSec.classList.toggle('hidden', !showCourses);
            if (feedSec) feedSec.classList.toggle('hidden', showCourses);
          }
        });
      });
    },

    // Öğretmen ve Öğrencinin kendi haftalık ders programını tek seferde manuel oluşturmasını sağlar
    bindManualSchedules() {
      const bindToggle = (btnId, formId, focusId) => {
        const btn = document.getElementById(btnId);
        const form = document.getElementById(formId);
        if (!btn || !form) return;
        btn.addEventListener('click', () => {
          const isHidden = form.classList.toggle('hidden');
          btn.textContent = isHidden ? '+ Ekle' : '✕ Kapat';
          if (!isHidden) {
            const focusEl = document.getElementById(focusId);
            if (focusEl) focusEl.focus();
          }
        });
      };

      bindToggle('instructor-toggle-add-btn', 'instructor-manual-course-form', 'instructor-manual-name');
      bindToggle('student-toggle-add-btn', 'student-manual-course-form', 'student-manual-name');

      const instForm = document.getElementById('instructor-manual-course-form');
      if (instForm) {
        instForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const nameEl = document.getElementById('instructor-manual-name');
          const dayEl = document.getElementById('instructor-manual-day');
          const timeEl = document.getElementById('instructor-manual-time');

          const name = nameEl ? nameEl.value.trim() : '';
          const day = dayEl ? dayEl.value : 'Pazartesi';
          const time = timeEl ? timeEl.value.trim() : '';

          if (!name || !time) {
            Toast.show('Eksik Bilgi', 'Lütfen ders adı ve saat bilgisini giriniz.', 'warning');
            return;
          }

          const newCourse = {
            id: 'course_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
            name,
            day,
            time
          };

          const updated = [...State.classes, newCourse];
          Storage.saveClasses(updated);
          RealtimeSync.broadcast('CLASSES_UPDATED', updated);

          if (nameEl) nameEl.value = '';
          if (timeEl) timeEl.value = '';
          instForm.classList.add('hidden');
          const instToggleBtn = document.getElementById('instructor-toggle-add-btn');
          if (instToggleBtn) instToggleBtn.textContent = '+ Ekle';
          this.renderAll();
          Toast.show('Ders Eklendi', `"${name}" haftalık programınıza eklendi.`, 'success');
        });
      }

      const existingSelect = document.getElementById('student-manual-existing');
      if (existingSelect) {
        existingSelect.addEventListener('change', (e) => {
          const selected = State.classes.find((c) => c.id === e.target.value);
          if (!selected) return;
          const nameEl = document.getElementById('student-manual-name');
          const dayEl = document.getElementById('student-manual-day');
          const timeEl = document.getElementById('student-manual-time');
          if (nameEl) nameEl.value = selected.name || '';
          if (dayEl && selected.day) dayEl.value = selected.day;
          if (timeEl) timeEl.value = selected.time || '';
        });
      }

      const studForm = document.getElementById('student-manual-course-form');
      if (studForm) {
        studForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const nameEl = document.getElementById('student-manual-name');
          const dayEl = document.getElementById('student-manual-day');
          const timeEl = document.getElementById('student-manual-time');

          const name = nameEl ? nameEl.value.trim() : '';
          const day = dayEl ? dayEl.value : 'Pazartesi';
          const time = timeEl ? timeEl.value.trim() : '';

          if (!name || !time) {
            Toast.show('Eksik Bilgi', 'Lütfen ders adı ve saat bilgisini giriniz.', 'warning');
            return;
          }

          const entry = {
            id: 'stud_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
            name,
            day,
            time
          };

          const updatedSchedule = [...State.studentSchedule, entry];
          Storage.saveStudentSchedule(updatedSchedule);

          const updatedEnrollments = Array.from(new Set([...State.studentEnrollments, name.toLocaleLowerCase('tr')]));
          Storage.saveEnrollments(updatedEnrollments);

          if (nameEl) nameEl.value = '';
          if (timeEl) timeEl.value = '';
          if (existingSelect) existingSelect.value = '';
          studForm.classList.add('hidden');
          const studToggleBtn = document.getElementById('student-toggle-add-btn');
          if (studToggleBtn) studToggleBtn.textContent = '+ Ekle';
          this.renderAll();
          Toast.show('Ders Eklendi', `"${name}" öğrenci programınıza eklendi.`, 'success');
        });
      }
    },

    renderStudentExistingDropdown() {
      const select = document.getElementById('student-manual-existing');
      if (!select) return;

      if (State.classes.length === 0) {
        select.innerHTML = '<option value="">Hocaların eklediği derslerden hızlı seç (isteğe bağlı)...</option>';
        return;
      }

      select.innerHTML = '<option value="">Hocaların eklediği derslerden hızlı seç (isteğe bağlı)...</option>' +
        State.classes.map((c) => `
          <option value="${escapeHTML(c.id)}">${escapeHTML(c.name)} (${escapeHTML(c.day || '')} ${escapeHTML(c.time || '')})</option>
        `).join('');
    },

    // Yönetim Paneli olaylarını (menü geçişi, arama, form ekleme/güncelleme) bağlar
    bindAdminPanel() {
      const navBtns = document.querySelectorAll('.admin-nav-btn');
      navBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const view = btn.getAttribute('data-admin-view') || 'dashboard';
          if (view === 'form' && State.adminEditingId === null) {
            this.resetAdminForm();
          }
          this.switchAdminView(view);
        });
      });

      const quickAddBtn = document.getElementById('admin-quick-add-btn');
      const tableAddBtn = document.getElementById('admin-table-add-btn');
      const viewAllBtn = document.getElementById('admin-view-all-records-btn');
      const searchInput = document.getElementById('admin-table-search');
      const cancelBtn = document.getElementById('admin-form-cancel-btn');
      const form = document.getElementById('admin-record-form');

      if (quickAddBtn) {
        quickAddBtn.addEventListener('click', () => {
          this.resetAdminForm();
          this.switchAdminView('form');
        });
      }
      if (tableAddBtn) {
        tableAddBtn.addEventListener('click', () => {
          this.resetAdminForm();
          this.switchAdminView('form');
        });
      }
      if (viewAllBtn) {
        viewAllBtn.addEventListener('click', () => this.switchAdminView('records'));
      }
      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          State.adminSearchQuery = e.target.value;
          this.renderAdminTable();
        });
      }
      if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
          this.resetAdminForm();
          this.switchAdminView('records');
        });
      }
      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          this.handleAdminFormSubmit();
        });
      }
    },

    switchAdminView(view) {
      State.adminView = view;
      const sections = {
        dashboard: document.getElementById('admin-section-dashboard'),
        records: document.getElementById('admin-section-records'),
        form: document.getElementById('admin-section-form')
      };

      Object.keys(sections).forEach((key) => {
        if (sections[key]) {
          sections[key].classList.toggle('hidden', key !== view);
        }
      });

      document.querySelectorAll('.admin-nav-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-admin-view') === view);
      });
    },

    resetAdminForm() {
      State.adminEditingId = null;
      const form = document.getElementById('admin-record-form');
      if (form) form.reset();

      const titleEl = document.getElementById('admin-form-title');
      const submitBtn = document.getElementById('admin-form-submit-btn');
      const cancelBtn = document.getElementById('admin-form-cancel-btn');

      if (titleEl) titleEl.textContent = 'Yeni Kayıt Ekle';
      if (submitBtn) submitBtn.textContent = '💾 Kaydı Ekle';
      if (cancelBtn) cancelBtn.classList.add('hidden');
    },

    handleAdminFormSubmit() {
      const nameInput = document.getElementById('admin-field-name');
      const instructorInput = document.getElementById('admin-field-instructor');
      const daySelect = document.getElementById('admin-field-day');
      const timeInput = document.getElementById('admin-field-time');
      const deptInput = document.getElementById('admin-field-department');

      const name = nameInput ? nameInput.value.trim() : '';
      const instructor = instructorInput ? instructorInput.value.trim() : '';
      const day = daySelect ? daySelect.value.trim() : '';
      const time = timeInput ? timeInput.value.trim() : '';
      const department = deptInput ? deptInput.value.trim() : '';

      const requiredFields = [
        { val: name, el: nameInput, label: 'Ders Adı' },
        { val: instructor, el: instructorInput, label: 'Öğretim Elemanı' },
        { val: day, el: daySelect, label: 'Gün' },
        { val: time, el: timeInput, label: 'Saat' },
        { val: department, el: deptInput, label: 'Bölüm / Açıklama' }
      ];

      const missing = requiredFields.find((f) => !f.val);
      if (missing) {
        Toast.show('Zorunlu Alan Eksik', `Lütfen "${missing.label}" alanını doldurunuz.`, 'warning');
        if (missing.el) missing.el.focus();
        return;
      }

      if (State.adminEditingId) {
        const oldRecord = State.classes.find((item) => item.id === State.adminEditingId);
        const oldNameLower = oldRecord && oldRecord.name ? oldRecord.name.trim().toLocaleLowerCase('tr') : '';

        const updatedClasses = State.classes.map((item) => {
          if (item.id === State.adminEditingId) {
            return {
              ...item,
              name,
              instructor,
              day,
              time,
              department
            };
          }
          return item;
        });

        // Öğrenci programı ve duyurulardaki eşleşen kayıtları da senkronize güncelle
        const updatedSchedule = State.studentSchedule.map((s) => {
          const sNameLower = (s.name || '').trim().toLocaleLowerCase('tr');
          if (s.sourceId === State.adminEditingId || (oldNameLower && sNameLower === oldNameLower)) {
            return { ...s, sourceId: State.adminEditingId, name, instructor, day, time, department };
          }
          return s;
        });
        Storage.saveStudentSchedule(updatedSchedule);

        if (oldNameLower && oldNameLower !== name.toLocaleLowerCase('tr')) {
          const updatedNotices = State.notices.map((n) => {
            if (n.courseId === State.adminEditingId || (n.courseName || '').trim().toLocaleLowerCase('tr') === oldNameLower) {
              return { ...n, courseName: name };
            }
            return n;
          });
          Storage.saveNotices(updatedNotices);
        }

        Storage.saveClasses(updatedClasses);
        RealtimeSync.broadcast('CLASSES_UPDATED', updatedClasses);
        this.resetAdminForm();
        this.renderAll();
        this.switchAdminView('records');
        Toast.show('Kayıt Güncellendi', `"${name}" kaydı başarıyla güncellendi.`, 'success');
      } else {
        const newRecord = {
          id: 'rec_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
          name,
          instructor,
          day,
          time,
          department,
          createdAt: Date.now()
        };

        const updatedClasses = [newRecord, ...State.classes];
        Storage.saveClasses(updatedClasses);
        RealtimeSync.broadcast('CLASSES_UPDATED', updatedClasses);
        this.resetAdminForm();
        this.renderAll();
        this.switchAdminView('records');
        Toast.show('Kayıt Eklendi', `"${name}" sisteme başarıyla eklendi.`, 'success');
      }
    },

    renderAdminPanel() {
      this.renderAdminDashboard();
      this.renderAdminTable();
    },

    renderAdminDashboard() {
      const totalRecordsEl = document.getElementById('admin-stat-total-records');
      const totalNoticesEl = document.getElementById('admin-stat-total-notices');
      const enrolledEl = document.getElementById('admin-stat-enrolled');
      const acksEl = document.getElementById('admin-stat-acks');
      const recentListEl = document.getElementById('admin-recent-list');

      if (totalRecordsEl) totalRecordsEl.textContent = String(State.classes.length);
      if (totalNoticesEl) totalNoticesEl.textContent = String(State.notices.length);
      if (enrolledEl) enrolledEl.textContent = String(State.studentEnrollments.length);
      if (acksEl) {
        const totalAcks = State.notices.reduce((sum, n) => sum + (n.acknowledgedCount || 0), 0);
        acksEl.textContent = String(totalAcks);
      }

      if (!recentListEl) return;

      if (State.classes.length === 0) {
        recentListEl.innerHTML = `
          <div class="empty-state-box">
            <p>Henüz kayıt bulunmuyor</p>
            <small>"Yeni Kayıt Ekle" butonunu kullanarak ilk kaydı oluşturabilirsiniz.</small>
          </div>
        `;
        return;
      }

      const recentItems = State.classes.slice(0, 5);
      recentListEl.innerHTML = recentItems.map((item) => `
        <div class="admin-recent-item">
          <div>
            <strong>${escapeHTML(item.name)}</strong>
            <div class="admin-recent-meta">
              <span>👤 ${escapeHTML(item.instructor || 'Belirtilmedi')}</span>
              <span>📅 ${escapeHTML(item.day || 'Haftalık')} • ⏰ ${escapeHTML(item.time || '-')}</span>
              <span>🏷️ ${escapeHTML(item.department || 'Genel')}</span>
            </div>
          </div>
          <code class="admin-id-pill">${escapeHTML(item.id)}</code>
        </div>
      `).join('');
    },

    renderAdminTable() {
      const tbody = document.getElementById('admin-records-tbody');
      const countBadge = document.getElementById('admin-table-count');
      if (countBadge) countBadge.textContent = String(State.classes.length);
      if (!tbody) return;

      const query = (State.adminSearchQuery || '').trim().toLocaleLowerCase('tr');
      const filtered = State.classes.filter((item) => {
        if (!query) return true;
        const haystack = `${item.id || ''} ${item.name || ''} ${item.instructor || ''} ${item.day || ''} ${item.time || ''} ${item.department || ''}`.toLocaleLowerCase('tr');
        return haystack.includes(query);
      });

      if (filtered.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7" class="admin-table-empty">
              ${State.classes.length === 0 ? 'Henüz hiç kayıt eklenmemiş.' : 'Arama kriterine uygun kayıt bulunamadı.'}
            </td>
          </tr>
        `;
        return;
      }

      tbody.innerHTML = filtered.map((item) => `
        <tr>
          <td><code class="admin-id-pill">${escapeHTML(item.id)}</code></td>
          <td><strong>${escapeHTML(item.name)}</strong></td>
          <td>${escapeHTML(item.instructor || '-')}</td>
          <td>${escapeHTML(item.day || '-')}</td>
          <td>${escapeHTML(item.time || '-')}</td>
          <td>${escapeHTML(item.department || '-')}</td>
          <td>
            <div class="admin-row-actions">
              <button type="button" class="btn-detail" onclick="window.kampusAcilAdminEdit('${escapeHTML(item.id)}')">✏️ Düzenle</button>
              <button type="button" class="btn-delete-sched" onclick="window.kampusAcilAdminDelete('${escapeHTML(item.id)}')">🗑️ Sil</button>
            </div>
          </td>
        </tr>
      `).join('');
    },

    // Arayüzde: Öğretmenin PDF'ten çıkarılan derslerini kartlar halinde ekrana basar
    renderInstructorCourses() {
      const container = document.getElementById('instructor-courses-list');
      if (!container) return;

      if (State.classes.length === 0) {
        container.innerHTML = `
          <div class="empty-state-box">
            <p>Henüz ders programı yüklenmedi</p>
            <small>Yukarıdan ders programı PDF'inizi yükleyerek veya <strong>"⚡ Örnek Programı Yükle"</strong> butonuna basarak derslerinizi hemen çıkarabilirsiniz.</small>
          </div>
        `;
        return;
      }

      const filteredCourses = filterAndSortCourses(State.classes, State.filters.instructorCourses);
      if (filteredCourses.length === 0) {
        container.innerHTML = `
          <div class="empty-state-box">
            <p>Eşleşen ders bulunamadı</p>
            <small>Arama kelimesini veya gün filtresini değiştirerek tekrar deneyebilirsiniz.</small>
          </div>
        `;
        return;
      }

      container.innerHTML = filteredCourses.map((c) => `
        <div class="course-card-mini">
          <div class="course-card-top">
            <span class="course-card-day">${escapeHTML(c.day || 'Haftalık')}</span>
            <button type="button" class="btn-remove-mini" title="Dersi Kaldır" onclick="window.kampusAcilRemoveInstructorCourse('${escapeHTML(c.id)}')">✕</button>
          </div>
          <div class="course-card-name">${escapeHTML(c.name)}</div>
          <div class="course-card-meta">
            <span>⏰ ${escapeHTML(c.time || '09:00 - 11:50')}</span>
            ${c.instructor ? `<span>👤 ${escapeHTML(c.instructor)}</span>` : ''}
          </div>
        </div>
      `).join('');
    },

    // Arayüzde: Öğretmenin duyuru formundaki "Duyuru Yapılacak Ders" açılır listesini (select) doldurur
    renderInstructorNoticeDropdown() {
      const select = document.getElementById('instructor-course-select');
      const sendBtn = document.getElementById('instructor-send-btn');
      if (!select) return;

      if (State.classes.length === 0) {
        select.innerHTML = '<option value="">Önce yukarıdan ders programınızı yükleyin...</option>';
        select.disabled = true;
        if (sendBtn) sendBtn.disabled = true;
      } else {
        select.disabled = false;
        if (sendBtn) sendBtn.disabled = false;
        select.innerHTML = State.classes.map((c) => `
          <option value="${escapeHTML(c.id)}">${escapeHTML(c.name)} (${escapeHTML(c.day || '')} ${escapeHTML(c.time || '')})</option>
        `).join('');
      }
    },

    // Arayüzde: Öğretmenin gönderdiği duyuruları ve "Kaç öğrenci okudu" sayacını listeler
    renderInstructorSentFeed() {
      const feed = document.getElementById('instructor-sent-feed');
      if (!feed) return;

      if (State.notices.length === 0) {
        feed.innerHTML = `
          <div class="empty-state-box">
            <p>Henüz gönderilmiş bir duyurunuz yok</p>
            <small>Yukarıdaki formdan bir ders seçip duyuru gönderdiğinizde burada listelenecektir.</small>
          </div>
        `;
        return;
      }

      const filteredNotices = filterAndSortNotices(State.notices, State.filters.instructorNotices);
      if (filteredNotices.length === 0) {
        feed.innerHTML = `
          <div class="empty-state-box">
            <p>Filtreye uygun duyuru bulunamadı</p>
            <small>Arama kelimesini veya kategori seçimini değiştirerek tekrar deneyebilirsiniz.</small>
          </div>
        `;
        return;
      }

      const myFavs = Storage.getFavorites();

      feed.innerHTML = filteredNotices.map((n) => {
        const badgeInfo = getNoticeBadge(n.type);
        const isFav = myFavs.includes(n.id);
        return `
          <div class="notice-card ${badgeInfo.cardClass} ${isFav ? 'is-favorite' : ''}" style="margin-bottom:12px;">
            <div class="notice-card-top">
              <div class="notice-badges">
                <span class="status-badge ${badgeInfo.badgeClass}">${badgeInfo.label}</span>
              </div>
              <div class="notice-timestamp">
                <span>${getRelativeTime(n.timestamp)}</span>
              </div>
            </div>
            <div class="notice-body">
              <h3>${escapeHTML(n.courseName)}</h3>
              <p class="notice-text" style="font-size:0.95rem; margin-top:6px;">${escapeHTML(n.message)}</p>
            </div>
            <div class="notice-card-footer notice-actions-footer">
              <span style="font-size:0.8125rem; color:var(--color-text-muted);">
                👁️ <strong>${n.acknowledgedCount || 0}</strong> öğrenci okudu
              </span>
              <div class="notice-card-actions">
                <button type="button" class="btn-favorite ${isFav ? 'active' : ''}" onclick="window.kampusAcilToggleFavorite('${escapeHTML(n.id)}')">
                  ${isFav ? '★ Önemli' : '☆ Önemli'}
                </button>
                <button type="button" class="btn-detail" onclick="window.kampusAcilOpenNoticeModal('${escapeHTML(n.id)}')">
                  🔍 Detay
                </button>
                <button type="button" class="btn-delete-sched" onclick="window.kampusAcilDeleteNotice('${escapeHTML(n.id)}')">
                  ✕ Kaldır
                </button>
              </div>
            </div>
          </div>
        `;
      }).join('');
    },

    // Arayüzde: Öğrencinin PDF yükleyerek kaydolduğu dersleri kartlar halinde ekrana basar
    renderStudentCourses() {
      const container = document.getElementById('student-courses-list');
      if (!container) return;

      if (State.studentSchedule.length === 0) {
        container.innerHTML = `
          <div class="empty-state-box">
            <p>Henüz ders programı oluşturmadınız</p>
            <small>Yukarıdaki formdan kendi haftalık derslerinizi tek tek ekleyebilirsiniz.</small>
          </div>
        `;
        return;
      }

      const filteredCourses = filterAndSortCourses(State.studentSchedule, State.filters.studentCourses);
      if (filteredCourses.length === 0) {
        container.innerHTML = `
          <div class="empty-state-box">
            <p>Eşleşen ders bulunamadı</p>
            <small>Arama kelimesini veya gün filtresini değiştirerek tekrar deneyebilirsiniz.</small>
          </div>
        `;
        return;
      }

      container.innerHTML = filteredCourses.map((c) => `
        <div class="course-card-mini student-card">
          <div class="course-card-top">
            <span class="course-card-day">${escapeHTML(c.day || 'Haftalık')}</span>
            <button type="button" class="btn-remove-mini" title="Dersi Kaldır" onclick="window.kampusAcilRemoveStudentCourse('', '${escapeHTML(c.id || '')}')">✕</button>
          </div>
          <div class="course-card-name">${escapeHTML(c.name)}</div>
          <div class="course-card-meta">
            <span>⏰ ${escapeHTML(c.time || '09:00 - 11:50')}</span>
            ${c.instructor ? `<span>👤 ${escapeHTML(c.instructor)}</span>` : ''}
          </div>
        </div>
      `).join('');
    },

    // Arayüzde: Öğrencinin canlı bildirim akışını basar.
    // EN ÖNEMLİ ÖZELLİK: Sadece öğrencinin aldığı derslerin hocalarından gelen mesajlar görünür!
    renderStudentFeed() {
      const feed = document.getElementById('student-feed');
      if (!feed) return;

      if (State.studentSchedule.length === 0) {
        feed.innerHTML = `
          <div class="empty-state-box">
            <p>Henüz ders seçmediniz</p>
            <small>Yukarıdaki formdan kendi haftalık derslerinizi eklediğinizde sadece aldığınız derslerin hocalarından duyuru alacaksınız.</small>
          </div>
        `;
        return;
      }

      // SADECE öğrencinin aldığı derslerin duyurularını filtreler (Ders Adı üzerinden eşleşme)
      const studentNames = State.studentSchedule.map((s) => (s.name || '').trim().toLocaleLowerCase('tr'));
      const myNotices = State.notices.filter((n) =>
        n.courseName && studentNames.includes(n.courseName.trim().toLocaleLowerCase('tr'))
      );

      if (myNotices.length === 0) {
        feed.innerHTML = `
          <div class="empty-state-box">
            <p>Her şey yolunda! 🎓</p>
            <small>Aldığınız derslerde şu an için herhangi bir iptal veya değişiklik duyurusu bulunmuyor.</small>
          </div>
        `;
        return;
      }

      const filteredNotices = filterAndSortNotices(myNotices, State.filters.studentNotices);
      if (filteredNotices.length === 0) {
        feed.innerHTML = `
          <div class="empty-state-box">
            <p>Filtreye uygun bildirim bulunamadı</p>
            <small>Arama kelimesini veya kategori seçimini değiştirerek tekrar deneyebilirsiniz.</small>
          </div>
        `;
        return;
      }

      const myAcks = Storage.getMyAcks();
      const myFavs = Storage.getFavorites();

      feed.innerHTML = filteredNotices.map((n) => {
        const isAcked = myAcks.includes(n.id);
        const isFav = myFavs.includes(n.id);
        const badgeInfo = getNoticeBadge(n.type);
        return `
          <div class="notice-card ${badgeInfo.cardClass} ${isFav ? 'is-favorite' : ''}" style="margin-bottom:14px;">
            <div class="notice-card-top">
              <div class="notice-badges">
                <span class="status-badge ${badgeInfo.badgeClass}">${badgeInfo.label}</span>
              </div>
              <div class="notice-timestamp">
                <span>${getRelativeTime(n.timestamp)}</span>
              </div>
            </div>
            <div class="notice-body">
              <h3>${escapeHTML(n.courseName)}</h3>
              <p class="notice-text" style="font-size:1rem; margin-top:8px; font-weight:500;">
                ${escapeHTML(n.message)}
              </p>
            </div>
            <div class="notice-card-footer notice-actions-footer">
              <div class="notice-card-actions">
                <button type="button" class="btn-favorite ${isFav ? 'active' : ''}" onclick="window.kampusAcilToggleFavorite('${escapeHTML(n.id)}')">
                  ${isFav ? '★ Önemli' : '☆ Önemli'}
                </button>
                <button type="button" class="btn-detail" onclick="window.kampusAcilOpenNoticeModal('${escapeHTML(n.id)}')">
                  🔍 Detay
                </button>
              </div>
              <button 
                type="button" 
                class="btn-ack ${isAcked ? 'acknowledged' : ''}" 
                onclick="window.kampusAcilAckNotice('${escapeHTML(n.id)}')"
                ${isAcked ? 'disabled' : ''}
              >
                ${isAcked ? '✓ Okudunuz' : '👁️ Okudum / Anladım'}
              </button>
            </div>
          </div>
        `;
      }).join('');
    }
  };

  // ==========================================================================
  // 7. GLOBAL WINDOW FONKSİYONLARI (HTML içinden çağrılabilen buton aksiyonları)
  // ==========================================================================

  // Arayüzde: Öğretmenin gönderdiği duyuruyu listeden silmesini sağlar
  window.kampusAcilDeleteNotice = function (noticeId) {
    if (confirm('Bu duyuruyu silmek istediğinize emin misiniz?')) {
      const updated = State.notices.filter((n) => n.id !== noticeId);
      Storage.saveNotices(updated);
      RealtimeSync.broadcast('NOTICES_UPDATED', updated);
      UI.renderAll();
      Toast.show('Duyuru Silindi', 'Duyuru sistemden kaldırıldı.', 'info');
    }
  };

  // Arayüzde: Öğrencinin "Okudum / Anladım" butonuna bastığında onayını kaydeder
  window.kampusAcilAckNotice = function (noticeId) {
    Storage.markAck(noticeId);
    RealtimeSync.broadcast('NOTICE_ACKNOWLEDGED', { noticeId });
    UI.renderAll();
    Toast.show('Onaylandı', 'Duyuruyu gördüğünüz öğretmeninize teyit edildi.', 'success');
  };

  // Arayüzde: Duyuruyu favori / önemli olarak işaretler veya işareti kaldırır
  window.kampusAcilToggleFavorite = function (noticeId) {
    const isFav = Storage.toggleFavorite(noticeId);
    UI.renderAll();
    Toast.show(
      isFav ? 'Önemli İşaretlendi ★' : 'İşaret Kaldırıldı',
      isFav ? 'Duyuru önemli listenize eklendi.' : 'Duyuru önemli listenizden çıkarıldı.',
      'info'
    );
  };

  // Arayüzde: Duyuru detay modal penceresini açar
  window.kampusAcilOpenNoticeModal = function (noticeId) {
    UI.openNoticeModal(noticeId);
  };

  // Yönetim Paneli: Seçili kaydı düzenlemek üzere forma aktarır
  window.kampusAcilAdminEdit = function (recordId) {
    const record = State.classes.find((c) => c.id === recordId);
    if (!record) return;

    State.adminEditingId = recordId;
    const nameInput = document.getElementById('admin-field-name');
    const instructorInput = document.getElementById('admin-field-instructor');
    const daySelect = document.getElementById('admin-field-day');
    const timeInput = document.getElementById('admin-field-time');
    const deptInput = document.getElementById('admin-field-department');
    const titleEl = document.getElementById('admin-form-title');
    const submitBtn = document.getElementById('admin-form-submit-btn');
    const cancelBtn = document.getElementById('admin-form-cancel-btn');

    if (nameInput) nameInput.value = record.name || '';
    if (instructorInput) instructorInput.value = record.instructor || '';
    if (daySelect) daySelect.value = record.day || '';
    if (timeInput) timeInput.value = record.time || '';
    if (deptInput) deptInput.value = record.department || '';

    if (titleEl) titleEl.textContent = 'Kaydı Güncelle';
    if (submitBtn) submitBtn.textContent = '💾 Değişiklikleri Kaydet';
    if (cancelBtn) cancelBtn.classList.remove('hidden');

    UI.switchAdminView('form');
    if (nameInput) nameInput.focus();
  };

  // Yönetim Paneli: Onay alarak kaydı hem panelden hem ana siteden siler
  window.kampusAcilAdminDelete = function (recordId) {
    const target = State.classes.find((c) => c.id === recordId);
    if (!target) return;

    if (confirm(`"${target.name}" kaydını silmek istediğinize emin misiniz? Bu işlem ana siteden de kaldıracaktır.`)) {
      const updatedClasses = State.classes.filter((c) => c.id !== recordId);
      Storage.saveClasses(updatedClasses);

      const targetNameLower = (target.name || '').trim().toLocaleLowerCase('tr');
      const updatedSchedule = State.studentSchedule.filter(
        (s) => s.sourceId !== recordId && (s.name || '').trim().toLocaleLowerCase('tr') !== targetNameLower
      );
      Storage.saveStudentSchedule(updatedSchedule);

      const updatedEnrollments = State.studentEnrollments.filter(
        (val) => val.toLocaleLowerCase('tr') !== targetNameLower
      );
      Storage.saveEnrollments(updatedEnrollments);

      if (State.adminEditingId === recordId) {
        UI.resetAdminForm();
      }

      RealtimeSync.broadcast('CLASSES_UPDATED', updatedClasses);
      UI.renderAll();
      Toast.show('Kayıt Silindi', `"${target.name}" sistemden kaldırıldı.`, 'info');
    }
  };

  // Öğretmen kartından tek dersi kaldırır
  window.kampusAcilRemoveInstructorCourse = function (courseId) {
    const updated = State.classes.filter((c) => c.id !== courseId);
    Storage.saveClasses(updated);
    RealtimeSync.broadcast('CLASSES_UPDATED', updated);
    UI.renderAll();
    Toast.show('Ders Kaldırıldı', 'Ders programınızdan çıkarıldı.', 'info');
  };

  // Öğrenci kartından tek dersi kaldırır
  window.kampusAcilRemoveStudentCourse = function (courseCode, courseId) {
    const updatedSchedule = State.studentSchedule.filter(
      (c) => c.id !== courseId && (!courseCode || (c.code || '').toUpperCase() !== courseCode.toUpperCase())
    );
    Storage.saveStudentSchedule(updatedSchedule);

    if (courseCode) {
      const updatedEnrollments = State.studentEnrollments.filter(
        (code) => code.toUpperCase() !== courseCode.toUpperCase()
      );
      Storage.saveEnrollments(updatedEnrollments);
    }

    UI.renderAll();
    Toast.show('Ders Kaldırıldı', 'Ders takip listenizden çıkarıldı.', 'info');
  };

  // ==========================================================================
  // 8. TOAST BİLDİRİM MOTORU
  // Arayüzde: Ekranın sağ alt köşesinde yeşil/kırmızı/mavi kayan bilgi kutucukları çıkarır.
  // ==========================================================================
  const Toast = {
    show(title, message, type = 'info') {
      const container = document.getElementById('toast-container');
      if (!container) return;

      const toast = document.createElement('div');
      toast.className = `toast toast-${type}`;
      toast.innerHTML = `
        <div class="toast-content">
          <strong>${escapeHTML(title)}</strong>
          <p>${escapeHTML(message)}</p>
        </div>
      `;
      container.appendChild(toast);

      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        setTimeout(() => toast.remove(), 250);
      }, 3500);
    }
  };

  // ==========================================================================
  // 9. YARDIMCI FONKSİYONLAR
  // ==========================================================================

  // Duyuru türüne göre (İptal, Saat, Sınıf) etiket metnini ve CSS renk sınıflarını döner
  function getNoticeBadge(type) {
    if (type === 'time') {
      return { label: '⏰ SAAT DEĞİŞTİ', badgeClass: 'badge-purple', cardClass: 'urgent-time' };
    }
    if (type === 'room') {
      return { label: '🏢 DERSLİK DEĞİŞTİ', badgeClass: 'badge-warning', cardClass: 'urgent-room' };
    }
    if (type === 'urgent') {
      return { label: '📢 ACİL DUYURU', badgeClass: 'badge-info', cardClass: 'urgent-info' };
    }
    return { label: '🛑 DERS İPTALİ', badgeClass: 'badge-danger', cardClass: 'urgent-cancel' };
  }

  // Güvenlik: Kullanıcı metinlerindeki zararlı HTML karakterlerini temizler (XSS koruması)
  function escapeHTML(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Zaman formatı: "Az önce", "5 dk önce", "2 saat önce" şeklinde zaman etiketi üretir
  function getRelativeTime(timestamp) {
    const now = Date.now();
    const diffSec = Math.floor((now - timestamp) / 1000);
    if (diffSec < 60) return 'Az önce';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} dk önce`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours} saat önce`;
    return `${Math.floor(diffHours / 24)} gün önce`;
  }

  // Ders kartlarını arama metni, gün filtresi ve sıralama ölçütüne göre süzer
  function filterAndSortCourses(courses, filterState) {
    const query = (filterState.query || '').trim().toLocaleLowerCase('tr');
    const day = filterState.day || 'all';
    const sort = filterState.sort || 'default';

    let result = courses.filter((c) => {
      const matchesDay = day === 'all' || (c.day || '').toLocaleLowerCase('tr') === day.toLocaleLowerCase('tr');
      if (!matchesDay) return false;
      if (!query) return true;

      const haystack = `${c.name || ''} ${c.day || ''} ${c.instructor || ''} ${c.department || ''}`.toLocaleLowerCase('tr');
      return haystack.includes(query);
    });

    if (sort === 'name-asc') {
      result = [...result].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'tr', { sensitivity: 'base' }));
    } else if (sort === 'name-desc') {
      result = [...result].sort((a, b) => (b.name || '').localeCompare(a.name || '', 'tr', { sensitivity: 'base' }));
    }

    return result;
  }

  // Duyuru listesini arama metni, kategori ve sıralama ölçütüne göre süzer
  function filterAndSortNotices(notices, filterState) {
    const query = (filterState.query || '').trim().toLocaleLowerCase('tr');
    const category = filterState.category || 'all';
    const sort = filterState.sort || 'newest';

    let result = notices.filter((n) => {
      const matchesCategory = category === 'all' || (n.type || 'cancel') === category;
      if (!matchesCategory) return false;
      if (!query) return true;

      const haystack = `${n.courseName || ''} ${n.message || ''}`.toLocaleLowerCase('tr');
      return haystack.includes(query);
    });

    if (sort === 'newest') {
      result = [...result].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    } else if (sort === 'oldest') {
      result = [...result].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    } else if (sort === 'name-asc') {
      result = [...result].sort((a, b) => (a.courseName || '').localeCompare(b.courseName || '', 'tr', { sensitivity: 'base' }));
    }

    return result;
  }

  // ==========================================================================
  // 10. BAŞLATICI (Sayfa DOM içeriği yüklendiğinde çalışır)
  // ==========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    Storage.loadData();
    RealtimeSync.init();
    UI.init();
  });

})();
