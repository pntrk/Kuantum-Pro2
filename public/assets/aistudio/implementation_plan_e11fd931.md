# Canlı Dijital Pano Yayını & Öğretmenler Odası Senkronizasyonu

İdarecinin bilgisayarından yapılan nöbet, vekalet, ders programı ve duyuru değişikliklerini gerçek zamanlı olarak bulut üzerinden yayınlayan; öğretmenler odası TV'si ve öğretmen telefonlarında yalnızca **Pano** ile **Canlı Radar** ekranlarını **salt okunur** gösteren özel link, QR kod, isteğe bağlı 4 haneli PIN ve ana ekrana kurulabilir uygulama (PWA) çözümü.

## Kullanıcı Onayı & Kritik Kararlar

> [!IMPORTANT]
> Aşağıdaki 3 tercih yanıtlarınız doğrultusunda kesinleştirilmiştir. Uygulama aşamasına geçildiğinde canlı senkronizasyon için **Firebase Firestore veritabanı kurulumu** sizden tek seferlik onay ekranı ile istenecektir.

- **Hedef Cihazlar (Onaylandı):** Hem öğretmenler odası TV / akıllı tahta (tam ekran, büyük tipografi, ekran uyumasını önleme) hem de öğretmenlerin cep telefonları (dokunmatik mobil düzen + ana ekrana uygulama olarak kurulum).
- **Erişim Güvenliği (Onaylandı):** Tahmin edilemez özel canlı yayın bağlantısı, QR kod ve isteğe bağlı **4 haneli PIN koruması**; idareci dilediğinde tek tıkla yayını durdurabilir, PIN değiştirebilir veya eski linki geçersiz kılıp yeni link üretebilir.
- **Görünür Bölümler ve Yetki (Onaylandı):** Yalnızca **Pano** ve **Canlı Radar** sekmeleri **tamamen salt okunur (izleme modu)** olarak açılır. Öğretmen ekranında hızlı yoklama, vekalet atama, duyuru ekleme/silme, program düzenleme veya okul ayarlarına giden hiçbir buton ya da menü bulunmaz.
- **Önerilen Varsayılan — Otomatik Senkronizasyon:** İdareci "Canlı Yayını Başlat" dedikten sonra nöbet, devamsızlık, vekalet veya duyurularda yapılan her değişiklik ~2 saniye içinde otomatik olarak buluta gönderilir; öğretmenler odası ekranı sayfa yenilemeden anında güncellenir.

---

## 1. Genel Bakış & Temel Konsept

- **Ne Yapar:** Okul idaresinin mevcut Dijital Pano penceresine bir **Canlı Yayın Kontrol Merkezi** ekler. Yayın açıldığında sistem okula özel bir canlı yayın bağlantısı ve QR kod üretir. Bu bağlantıyı açan TV veya telefonlar uygulamanın yönetim arayüzüne hiç girmeden doğrudan **Canlı Dijital Pano** ekranını açar ve anlık değişiklikleri canlı olarak izler.
- **Hedef Kitle & Kullanım Bağlamı:**
  - *Okul İdaresi (Yayıncı):* Kendi bilgisayarından mevcut akışıyla nöbet, vekalet ve duyuru yönetir; tek ekrandan canlı yayını açıp kapatır, QR kodu öğretmenler odasına asar veya WhatsApp grubundan paylaşır.
  - *Öğretmenler Odası TV / Akıllı Tahta:* Sabah açılır, tam ekran gece/gündüz modunda gün boyu canlı zil geri sayımını, nöbetçi kadrosunu, vekaletleri, duyuruları ve isteğe bağlı otomatik geçişle Canlı Radar'ı gösterir.
  - *Öğretmen Telefonları:* QR kodu okutarak (gerekirse 4 haneli PIN girerek) panoyu açar ve tek dokunuşla "Ana Ekrana Ekle" diyerek telefonlarına bağımsız bir uygulama gibi sabitler.
- **Temel Değer:** Yerel tarayıcı depolamasına bağlı olma sınırını ortadan kaldırır; WhatsApp'ta kaybolan mesajlar yerine tüm okulun gün boyu tek bir güncel kaynağa bakmasını sağlar.

---

## 2. Kullanıcı Deneyimi & Görsel Tasarım

### Temel Kullanıcı Akışları

1. **İdareci — Canlı Yayın Başlatma Akışı:**
   - İdareci, Dijital Pano üst çubuğundaki **Canlı Yayın** butonuna tıklar.
   - Google hesabıyla tek tıkla yayıncı oturumu doğrulanır (bulut yazma güvenliği için).
   - İsteğe bağlı olarak **4 haneli PIN** açılır veya kapatılır, ardından **Canlı Yayını Başlat** butonuna basılır.
   - Ekranda paylaşılabilir canlı bağlantı, yazdırılabilir/büyütülebilir **QR Kod**, **Linki Kopyala**, **WhatsApp'ta Paylaş**, **Şimdi Güncelle**, **Yeni Link Üret (Eskiyi İptal Et)** ve **Yayını Durdur** kontrolleri görünür.
2. **Öğretmenler Odası TV — Kesintisiz Yayın Akışı:**
   - TV tarayıcısında canlı link açılır (PIN aktifse 4 haneli tuş takımıyla tek seferlik giriş yapılır; oturum bu cihazda hatırlanır).
   - Yalnızca **Pano** ve **Canlı Radar** sekmeleri görünür; üst çubukta `Gece TV / Gündüz`, `Büyük TV Yazı`, isteğe bağlı `Otomatik Ekran Döngüsü (Kapalı / 30 sn / 60 sn)` ve `Tam Ekran` düğmeleri yer alır.
   - Ekran uyumasını önleme (`Wake Lock`) otomatik devreye girer; internet kısa süreliğine kesilirse üstte sessiz çevrimdışı uyarısı çıkar ve bağlantı dönünce son veriyi kendiliğinden çeker.
3. **Öğretmen Telefonu — Mobil & Kurulabilir Uygulama Akışı:**
   - Öğretmen QR kodu okutur; mobil görünüm tek sütunlu, yüksek kontrastlı ve başparmakla rahat kullanılacak şekilde açılır.
   - Alt bölümde sabit **Pano | Canlı Radar** sekme çubuğu (sabit alanlar toplam ekran yüksekliğinin %15'ini aşmaz, tüm dokunma alanları en az `44x44px`) yer alır.
   - Üst çubukta veya nazik bir kurulum satırında **Uygulamayı Kur** (Android/Chrome için doğrudan kurulum penceresi, iOS Safari için adım adım "Paylaş → Ana Ekrana Ekle" rehberi) sunulur.

### Görsel Kimlik & Tema

- **Estetik Yön:** Mevcut sıcak kurumsal okul dili (`Warm Porcelain` gündüz ve `Obsidian TV` / `Gece Çini` koyu modu) birebir korunur; televizyon ekranlarında uzaktan okunabilirlik, telefonlarda güneş ışığında yüksek kontrast önceliklidir.
- **Renk Paleti & Oran (60-30-10):**
  - *Gündüz Modu:* `%60` sıcak nötr zemin (`#F7F6F2`), `%30` temiz beyaz yüzeyler ve ince saç çizgisi sınırlar (`#FFFFFF`, `#E6E3DC`), `%10` kurumsal lacivert vurgu (`#26356B`) ile anlamsal durum renkleri (aktif ders `#15694B`, uyarı `#B45309`, devamsız/acil `#B91C1C`).
  - *Gece TV Modu:* `%60` derin obsidian zemin (`#090E1A`), `%30` koyu arduvaz yüzeyler (`#111827`, `#1E293B`), `%10` yüksek kontrastlı indigo-buz mavisi vurgu (`#3B82F6` / `#E0E7FF`).
- **Tipografi & Sayısal Hizalama:** Mevcut `Plus Jakarta Sans` başlık/gövde hiyerarşisi korunur; canlı saat, zil geri sayımı, ders saatleri ve özet sayaçlarda ekran kaymasını önlemek için `tabular-nums` monospace rakam disiplini uygulanır.
- **Temizlik & Sadeleştirme:** Statik etiketlerde kapsül/rozet yığını kullanılmaz; meta bilgiler temiz ayraçlarla (`·`) verilir. Canlı bağlantı göstergesi yalnızca gerçek Firestore canlı dinleme durumuna bağlı çalışır.

### Etkileşimli Geri Bildirim & Durum Yönetimi

- **Yükleniyor Durumu:** İlk bağlantı kurulurken Pano düzeniyle aynı geometride iskelet yükleme alanları gösterilir.
- **PIN Kapısı:** 4 kutulu dokunmatik PIN ekranı; yanlış PIN girildiğinde net Türkçe uyarı ve sarsılma geri bildirimi verir, cihazda doğru PIN doğrulanınca tekrar sormaz (idareci PIN'i değiştirene kadar).
- **Yayın Durduruldu / Geçersiz Link:** İdareci yayını kapattığında veya linki yenilediğinde TV/telefon ekranı anında "Bu canlı pano yayını durdurulmuş veya bağlantısı yenilenmiştir" bilgilendirme ekranına geçer.
- **Çevrimdışı / Bağlantı Koptu:** İnternet koptuğunda son alınan güncel pano verisi ekranda kalır ve köşede yalnızca bağlantı durumunu gösteren ince bir çevrimdışı uyarısı çıkar.

---

## 3. Temel Ürün Kararları & Dengelemeler

- **Karar 1 — Gerçek Zamanlı Senkronizasyon Altyapısı**
  - *Seçilen Yaklaşım:* Firebase Firestore gerçek zamanlı `onSnapshot` dinleyicisi ile anlık itme (push) modeli.
  - *Neden:* İdareci nöbetçi veya vekalet değiştirdiğinde öğretmenler odası TV'si sayfa yenilemeye veya periyodik sorgulamaya gerek kalmadan 1 saniye içinde güncellenir; ücretsiz katman kotası verimli kullanılır.
  - *Değerlendirilen Alternatifler:* Yalnızca Google Drive JSON dosyası (anlık push yok, öğretmenler için oturum gerekir) veya sadece yerel depolama (farklı cihazlarda hiç senkronize olmaz).

- **Karar 2 — Şifresiz (Google Girişsiz) Ama PIN Korumalı Güvenli Okuma Mimarisi**
  - *Seçilen Yaklaşım:* İki katmanlı erişim modeli. Her yayının tahmin edilemez 24+ karakterlik bir yayın anahtarı bulunur. PIN kapalıysa veri herkese açık olmayan bu gizli anahtar üzerinden okunur; PIN açıksa verinin kendisi Firestore'da **PIN'in SHA-256 karma özetine (hash) bağlı bir alt yolda** tutulur.
  - *Neden:* Öğretmenler odası TV'sinde veya öğretmen telefonlarında Google hesabı açma zorluğu yaşanmaz; aynı zamanda PIN aktifken doğru 4 haneli kodu bilmeyen biri ağ trafiğini incelese dahi öğretmen isimlerini, ders programını veya duyuruları veritabanından çekemez. Liste sorguları (`list`) tamamen kapalıdır.
  - *Değerlendirilen Alternatifler:* Her öğretmene Google ile giriş yaptırmak (TV tarayıcısında ve okul telefonlarında pratik değil) veya PIN'i yalnızca istemci tarafında kontrol etmek (veritabanı seviyesinde gerçek gizlilik sağlamaz).

- **Karar 3 — Salt Okunur İzolasyon ve Kompakt Veri Paketi**
  - *Seçilen Yaklaşım:* `?pano=<yayinKodu>` parametresiyle açılan cihazlar ana yönetim uygulamasını hiç yüklemez; yalnızca hafifletilmiş salt okunur Dijital Pano ve salt okunur Canlı Radar bileşenini çalıştırır. Buluta yalnızca panoda gösterilecek kompakt metin verisi (yaklaşık 20–45 KB; ham JSON veya büyük görsel verileri hariç) ve içerik değişikliği olduğunda (~2 sn gecikmeli) gönderilir.
  - *Neden:* Hem güvenlik sınırı kesindir (öğretmen yanlışlıkla hiçbir ayarı bozamaz) hem de okulun eski TV/akıllı tahta tarayıcılarında çok hızlı açılır ve Firestore kota sınırlarının çok altında kalır.

- **Karar 4 — Linkin Yanında Uygulama Gibi Kullanım (PWA)**
  - *Seçilen Yaklaşım:* Mevcut PWA altyapısı gerçek PNG uygulama ikonları, iOS dokunmatik ikonu ve pano içi "Uygulamayı Kur" yönlendirmesiyle tamamlanır; kurulan kısayol doğrudan okulun canlı pano ekranını tam ekran/uygulama penceresinde açar.
  - *Neden:* App Store / Play Store kurulumu gerektirmeden hem Android hem iPhone hem de akıllı TV'lerde tek tıkla "Okul Panosu" uygulaması gibi çalışır.

---

## 4. Teknik Mimari & Veri Stratejisi *(Teknik Referans)*

### Sistem Mimarisi & Veri Akışı

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    İDARECİ BİLGİSAYARI (Yayıncı)                        │
│                                                                         │
│  Nöbet / Vekalet / Duyuru / Program Değişikliği                         │
│        │                                                                │
│        ▼                                                                │
│  [Canlı Yayın Servisi] ──(2 sn debounce + değişiklik kontrolü)──┐       │
│  • Google Auth ile doğrulanmış yayıncı                          │       │
│  • Özel link, QR kod, 4 haneli PIN ve Yayını Durdur yönetimi    │       │
└─────────────────────────────────────────────────────────────────┼───────┘
                                                                  │
                                  Yazma (Yalnızca doğrulanmış sahip)
                                                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                       FIREBASE FIRESTORE (Bulut)                        │
│                                                                         │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ /live_board_owners/{ownerUid}  (Yalnızca yayıncı okur/yazar)      │  │
│  │  • activeBoardId, schoolId, autoSync, updatedAt                   │  │
│  ├───────────────────────────────────────────────────────────────────┤  │
│  │ /live_boards/{boardId}  (list: KAPALI · get: isActive == true)    │  │
│  │  • ownerId, schoolName, isActive, pinEnabled, updatedAt           │  │
│  ├───────────────────────────────────────────────────────────────────┤  │
│  │ /live_boards/{boardId}/payloads/{accessKey}                       │  │
│  │  • accessKey = 'public'  veya  'pin_' + sha256(boardId + PIN)     │  │
│  │  • todayDate, dutyRoster, todayAdmin, covers, announcements,      │  │
│  │    periodTimes, activeDays, compactRadarSchedule                  │  │
│  └───────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                  Gerçek zamanlı onSnapshot (Salt Okunur)
                                    │
          ┌─────────────────────────┴──────────────────────────┐
          ▼                                                    ▼
┌──────────────────────────────┐            ┌──────────────────────────────┐
│  ÖĞRETMENLER ODASI TV        │            │  ÖĞRETMEN TELEFONU (PWA)     │
│  /?pano=<boardId>            │            │  QR Kod + Ana Ekrana Ekle    │
│                              │            │                              │
│  • PIN Kapısı (aktifse)      │            │  • PIN Kapısı (aktifse)      │
│  • Salt Okunur Pano Görünümü │            │  • Mobil Alt Sekme Çubuğu    │
│  • Salt Okunur Canlı Radar   │            │    [ Pano ] [ Canlı Radar ]  │
│  • Gece TV + Büyük Yazı      │            │  • Çevrimdışı Önbellek       │
│  • Wake Lock + Otomatik Tur  │            │  • Yönetim Araçları YOK      │
└──────────────────────────────┘            └──────────────────────────────┘
```

### Veri Modeli & Durum Varlıkları

- **Yayıncı Kaydı (`live_board_owners`):** İdarecinin aktif yayın anahtarını ve otomatik senkronizasyon tercihini saklar; yalnızca ilgili Google hesabının sahibi okuyup güncelleyebilir.
- **Yayın Başlığı (`live_boards`):** Okul adı, yayının aktiflik durumu (`isActive`) ve PIN gerektirip gerektirmediği (`pinEnabled`) bilgisini tutar. Hassas öğretmen/program verisi içermez.
- **Canlı Pano Paketi (`payloads` alt koleksiyonu):** Günlük nöbetçi müdür yardımcısı, nöbet bölgeleri ve öğretmenleri (devamsızlık durumu dahil), günlük vekalet tablosu, okul duyuruları (en son 20 kayıt), ders zil saatleri, aktif günler ve Canlı Radar için sadeleştirilmiş sınıf-öğretmen-ders matrisini tutar.
- **Güvenlik Kuralları (`firestore.rules` + `firebase-blueprint.json`):** Varsayılan reddetme (`allow read, write: if false`), kimlik doğrulama ve doğrulanmış e-posta şartı (`email_verified == true`), alan tipi/boyut sınırlamaları, değiştirilemez sahip/tarih alanları (`ownerId`, `createdAt`, `request.time`) ve ESLint güvenlik denetimi ile sertleştirilerek dağıtılır.

### Etkileşimli Bileşen & Durum Eşleştirmesi

- **Canlı Yayın Kontrol Çekmecesi (İdareci — Dijital Pano içi):** Google girişi kontrolü → yayın oluşturma/yenileme → 4 haneli PIN açma/kapama ve anında yeni `accessKey` paketi yazıp eskiyi silme → QR kod oluşturma ve yazdırma → link kopyalama ve WhatsApp paylaşımı → yayını tek tıkla durdurma (`isActive: false`) ve anlık manuel gönderim.
- **Otomatik Yayın Köprüsü:** İdareci oturumu ve otomatik yayın açıkken; nöbet, devamsızlık, vekalet, duyuru veya ders programı değiştiğinde yerel olayları dinler, 2 saniye bekleyip içerik özeti değiştiyse kompakt paketi buluta yazar.
- **Bağımsız Salt Okunur Pano Görünümü (`?pano=...`):** Uygulama açılışında URL parametresini yakalar; varsa PIN doğrulama ekranını gösterir, doğrulandıktan sonra `onSnapshot` ile canlı veriyi hem **Pano** hem de `readOnly` modundaki **Canlı Radar** bileşenine aktarır. Düzenleme, yoklama alma, duyuru ekleme ve modal kapatma/yönetim çıkış kontrolleri tamamen devre dışı bırakılır.
- **TV & Mobil Yardımcıları:** TV için ekran uyumasını engelleme (`Wake Lock`), tam ekran geçişi ve isteğe bağlı sekme turu (`Pano ↔ Canlı Radar`); telefonlar için `beforeinstallprompt` + iOS Safari kurulum rehberi ve çevrimdışı durum göstergesi.

> [!NOTE]
> Canlı yayın bağlantısının öğretmenler odasındaki diğer cihazlardan kesintisiz açılabilmesi için uygulamanın **Yayınla (Publish)** edilmiş herkese açık adresi üzerinden paylaşılması önerilir; kopyalanan bağlantı ve QR kod o an açık olan alan adını otomatik olarak kullanır.
