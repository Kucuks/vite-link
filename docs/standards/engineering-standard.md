# Kucuks Mühendislik, Mimari ve Kodlama Standardı

**Belge kimliği:** `KUCUKS-ENG` · **Sürüm:** `1.2.0` · **Yürürlük tarihi:** 2026-12-29 · **Durum:** yürürlükte (`KUCUKS-ENG 1.2.0`: SCSS-öncelikli stil mimarisi, `&-` alt-öğe isimlendirme, anti-pattern matrisi ve `la-writing` yorum disiplini eklendi) · **Kanonik kaynak:** `kucuks/standards/engineering-standard.md` · **Eşlik eden standartlar:** `KUCUKS-TEST 1.0.1`, `KUCUKS-DOC 1.0.0`, `KUCUKS-GIT 1.0.0`, `KUCUKS-DEPLOY 1.0.0`, `KUCUKS-MEMORY 1.0.0`, `KUCUKS-LEDGER 1.0.0`, `KUCUKS-CATALOG 1.0.0`

> [!IMPORTANT]
> Bu belge tüm Kucuks ekosisteminde (**Node.js 24+ / JS ESM**, **TypeScript 6.0+**, **Vue 3.5+/3.6-uyarlı**, **NestJS 11**, **Fastify 5**, **Rust Edition 2024**, **Python 3.13/3.14**, **MongoDB 8+**, **SQLite 3.51+**, **CSS/SCSS/Tailwind 4**, **PowerShell**, **Bash** ve **C/C++/C-ABI**) **mimari seçim stratejilerini, klasör yapılarını, modern kodlama tekniklerini, çok-dilli isimlendirme anayasasını, güvenlik/dayanıklılık/a11y/gerçek-zamanlı sınır kurallarını, performans mühendisliğini ve kod yorumlama disiplinini** tek kanonik anayasada birleştirir. Test stratejisi, yerleşimi ve kanıt biçimi `KUCUKS-TEST 1.0.1` yetkisindedir; bu belge onunla birebir uyumludur.

---

## 0. Yönetişim, Kapsam ve Temel İlkeler

1. **Tek Tip Dogma Yok, Deterministik Bağlamsal Seçim Var:** Her projeye aynı klasör ağacı veya çatı dayatılmaz; ancak projenin arketipi, ölçeği ve yığını belirlendiğinde hangi mimarinin, klasör yapısının ve kodlama profilinin seçileceği **belirsiz bırakılmaz**.
2. **Mevcut Kucuks Değişmezleri Korunur:** `KUCUKS-TEST 1.0.1` test yerleşimi (TS tekil `test/`, Rust `#[cfg(test)]` + `tests/`, Python `tests/`), `KUCUKS-DOC 1.0.0` dokümantasyon topolojisi (profil bazlı kök Markdown izin listesi, seyrek numaralı `.read/` kovaları ve 4-modlu `docsSurface` yüzeyi), Laflex-öncelikli UI politikası, statik aksiyon-odaklı API sözleşmeleri (birinci taraf SaaS ürünlerinde), deterministik MongoDB indeks isimlendirmesi (`persistenceIndexName`) ve `LIM` İki Bölgeli Ratchet modeli bu standardın kurucu parçalarıdır.
3. **Kayıtlı İstisna (ADR):** Gerçek bir teknik zorunluluk bir kuralı aşmayı gerektiriyorsa kural sessizce delinmez; `KUCUKS-DOC 1.0.0` ADR sözleşmesine uygun olarak `.read/30-decisions/ADR-NNNN-<slug>.md` veya yerel `AGENTS.md` içinde **gerekçe, kapsam, sahip ve yeniden değerlendirme koşulu** ile kaydedilir.
4. **Mekanik Denetim Önceliği:** İnsana bırakılan kural zamanla erir. Yapısal kurallar mümkün olan en erken kapıda (**derleyici → linter → sınır/DAG denetimi → güvenlik/sözleşme kapısı → CI**) otomatik zorlanır.
5. **Tek Kanonik Kaynak ve Sürüm Disiplini:** Kanonik kaynak `kucuks/standards/engineering-standard.md` dosyasıdır. Projeler mevcut `AGENTS.md` veya mimari rehberinde bu belgenin **kimlik, sürüm ve kaynak referansını** belirtir; çevrimdışı kopya gerekiyorsa aynı sürümün değişmemiş kopyası kullanılır. Belgenin kabulü mevcut projelere otomatik uyum iddiası vermez; açık uyum borcu Bölge 2 ratchet düzeninde izlenir. Bu belge komut çalıştırma veya erişim izni vermez; mevcut izin/onay/duraklatma kuralları önceliklidir.

---

## 1. Kucuks Portföy Arketip Taksonomisi ve Mevcut Kayma Denetimi

`G:\Projects` altındaki 26 etkin projenin tam dosya ve manifest denetimi (15.102 TS, 13.628 JS/MJS/CJS, 3.449 Python, 1.664 Vue, 1.229 Rust, 754 CSS/SCSS, 547 PowerShell, 523 C/C++/H, 312 Bash, 36+ SQL), tüm ekosistemin **6 net arketipe** ayrıldığını ortaya koymaktadır:

| Arketip | Tanım | Mevcut Kucuks Projeleri | Birincil Teknoloji Yığını |
| --- | --- | --- | --- |
| **A — Kurumsal Çok-Ürünlü SaaS + Masaüstü Monorepo** | Çok kiracılı veya çok ürünlü platform; API + Web + Tauri Masaüstü + paylaşılan sözleşme paketleri | `full-starter`, `lafla`, `lala`, `laflow`, `lafon` | Bun 1.4, Node 24+, TS 6, NestJS 11 + Fastify 5, MongoDB 8 / Mongoose 9, Redis, Vue 3.5+/3.6-hazır, Pinia 4, Laflex, Tailwind 4, Vite 8, Tauri 2 (Rust) |
| **B — Odaklanmış Servis / Hibrit API + İstemci** | Tekil iş alanlı API, güvenlik servisi veya çevrimdışı-öncelikli ürün; opsiyonel Rust hızlandırıcı veya mobil/masaüstü istemci | `LaGuard`, `quran-app`, `lafin` | TS 6, Saf Fastify 5 / `node:http` / Yalın NestJS, MongoDB veya SQLite, Vue 3.5+/3.6-hazır, Rust Edition 2024 |
| **C — Native-First / Masaüstü / Sistem Yazılımı** | Çekirdek motoru Rust/C-ABI olan yüksek performanslı masaüstü, sistem servisi veya CLI; UI ince kabuk | `lacast`, `LaShifter`, `LaVPN` | Rust Edition 2024 (`resolver = "3"`), Tauri 2, SQLite (`rusqlite`), C-ABI, Vue 3.5+/3.6-hazır |
| **D — Kütüphane / Tasarım Sistemi / SDK / Motor Monoreposu** | İç veya dış tüketim için yayımlanan çok paketli UI, içerik, medya veya biçimlendirme ekosistemleri | `laflex`, `ladoc`, `LaRTC`, `laformatter` | TS 6, JS ESM, Vite 8 (Rolldown), Vue 3.5+/3.6-hazır, CSS/SCSS, `node:sqlite`, Vitest 4, Playwright, Oxlint |
| **E — Tek Paket Kütüphane / CLI / Otomasyon Aracı** | Tek yayın birimi, geliştirici aracı, IDE eklentisi, MCP köprüsü veya operasyon betiği | `vite-link`, `lafavicon`, `kucuks-signing`, `LaFigaro`, `LaxAI`, `kucuks` | TS 6 + `tsup` / Node 24+ native TS / Python 3.13+ (`uv`) / PowerShell / Bash |
| **F — Çok-Dilli AI / Veri / Bilimsel Platform** | Python merkezli derin öğrenme/veri/değerlendirme sütunları + Rust/PyO3 + C-ABI çekirdek + TS çalışma zamanı | `LIM` | Python 3.11–3.14 (`uv`, `ruff`, `basedpyright`, `import-linter`), Rust/PyO3, C/C++, PyArrow, TS |

### 1.1 Portföy Denetiminde Tespit Edilen Kritik Kaymalar (Empirical Drift Audit)

| # | Gözlenen Kayma | Etkilenen Projeler | Hedef Standart Çözümü |
| --- | --- | --- | --- |
| 1 | API kökünde 16 yatay teknik klasör (`bootstrap/`, `guards/`, `utils/`, `types/`, `db/`...) vs 4 kök (`app/core/modules/shared`) | `lala`, `laflow`, `lafon` vs `full-starter`, `lafla`, `LaGuard` | Tüm API'lerde kanonik 4 kök (`app/`, `core/`, `modules/`, `shared/`); `utils/` ve `types/` yasak |
| 2 | Web/Vue tarafında 5 farklı klasör düzeni + `unplugin-auto-import` gizli sihir + `App.ts`/`App.vue` ikiliği | `full-starter`/`lafla`, `lala`/`laflow`, `LaShifter`, `quran-app`, `LaVPN` | Ölçeğe göre 3 uygulama + 1 kütüphane profili; `unplugin-auto-import` yasak; açık import zorunlu |
| 3 | Composable dosya adı çelişkisi: `use-roles.ts` / `use-windows-tunnel.ts` vs `useAssurance.ts` / `useMeaning.ts` | `full-starter`, `LaVPN` vs `lala`, `quran-app` | Dosya adı her zaman `kebab-case` (`use-roles.ts`), export edilen fonksiyon `camelCase` (`useRoles`) |
| 4 | Masaüstü uygulama ve adaptör adı kayması: `apps/native` vs `apps/tauri` vs `apps/studio-desktop`; `native-adapter` vs `tauri-desktop-adapter` | `full-starter`, `lafla`, `lafon`, `lala`, `lacast` | Tek masaüstü uygulaması her zaman `apps/native/`; adaptör `packages/native-adapter/` |
| 5 | Rust crate yerleşimi ve Edition kayması: `crates/*` (Ed. 2021) vs `packages/*` (Ed. 2024) vs `native/crates/*` vs `rust/` | `lacast`, `LaShifter`, `LaVPN`, `LaGuard`, `LIM`, `lala`, `full-starter` | Yeni Rust crate'leri Edition 2024 + `resolver = "3"`; Rust kütüphaneleri `crates/`, TS paketleri `packages/` |
| 6 | Aynı dosyada göreli (`../../core/...`) ve alias (`src/core/...`) import karışımı + tekil/çoğul uyuşmazlığı (`workspace.controller.ts` → `WorkspacesController`) | `full-starter` (`bootstrap/index.ts`, `workspace.controller.ts`) | Modül içi `./`, modül dışı tek alias (`@/core/...` veya paket adı); dosya ve sınıf tekil/çoğul birebir |
| 7 | `tsconfig` ve `oxlint` gevşeklikleri: `laflex` (`noImplicitAny: false`), `full-starter` (global `no-explicit-any: off`, web `scripthost` & `allowJs: true`, API `noUncheckedIndexedAccess` eksik) | `full-starter`, `laflex`, `lafla`, `lala` | Profil bazlı 5 katı `tsconfig` şablonu + global `no-explicit-any: error` (Zone 2 yalnız ratchet istisnası) |
| 8 | Aktif kaynak adlarında sürüm/checkpoint kodları (`file-inspection-v2.ts`, `r505-screen-profile.ts`) ve `src/` içine sızmış `.d.ts`/`.d.ts.map` | `LaGuard`, `LaRTC`, `lala` (`laops-security-primitives`) | Aktif dosya adlarında sürüm/revizyon kodu yasak; derleme çıktısı yalnızca `dist/` içinde |
| 9 | SQLite PRAGMA eksikleri: `ladoc` (`foreign_keys` ve `trusted_schema` yok), `LaShifter` (`STRICT` tablo ve `temp_store/cache_size` yok) | `ladoc`, `LaShifter` | Tüm SQLite motorlarında zorunlu PRAGMA başlatma profili + `STRICT` tablolar |
| 10 | MongoDB şemasında çift `toJSON` dönüşümü (yerel şema + global plugin çakışması) | `full-starter` (`workspace.schema.ts` + `mongo-connection.module.ts`) | Tek DTO dönüşüm sahibi (`*.mapper.ts`); çakışan şema-içi `toJSON` yasak |
| 11 | Düz kök Python betikleri (`pyproject.toml` yok, `__pycache__` kökte) vs olgun `LIM` `uv` workspace'i | `LaFigaro`, `kucuks-signing` vs `LIM` | Tüm Python projelerinde `pyproject.toml` + `uv` + `ruff` + `basedpyright`; kütüphanelerde `src/` düzeni |

---

## 2. Mimari Seçim Motoru ve Tercih Stratejileri

Doğru mimari, en karmaşık mimari değildir; **değişim hızını, sınır netliğini ve çalışma zamanı performansını en az seremoniyle sağlayan** mimaridir.

### 2.1 Backend Çatı ve İç Mimari Seçim Stratejisi

```mermaid
flowchart TD
    A["Yeni Backend / Servis Gereksinimi"] --> B{"CPU-yoğun / Sistem / Medya / Düşük Gecikme?"}
    B -- "Evet (mikrosaniye, FFI, OS servis, GPU/AV)" --> C["Rust (Axum / Tokio / Native Daemon)"]
    B -- "Hayır" --> D{"ML / PyTorch / Bilimsel Veri Hattı?"}
    D -- "Evet" --> E["Python 3.13+ (uv + FastAPI/Worker + PyO3)"]
    D -- "Hayır (TypeScript / Node.js 24+)" --> F{"Çok Modüllü Kurumsal SaaS / Karmaşık DI / Auth+RBAC+Audit+Queue?"}
    F -- "Evet (3+ iş alanı, uzun ömürlü platform)" --> G["NestJS 11 + Fastify 5 Adapter"]
    F -- "Hayır" --> H{"Yüksek HTTP Throughput / Hafif Mikroservis / Edge / Gateway?"}
    H -- "Evet (JSON Schema + düşük RAM + hızlı boot)" --> I["Saf Fastify 5 + TypeBox + Encapsulated Plugins"]
    H -- "Hayır (sıfır dış bağımlılık, 1-5 endpoint, yan süreç)" --> J["Saf node:http (LaGuard modeli)"]
```

#### Backend İç Mimari Derinlik Matrisi

| Kriter | **Seviye 1: Yalın Modüler** | **Seviye 2: Modüler Monolit (`app/core/modules/shared`)** *(Kucuks Varsayılan)* | **Seviye 3: Modül İçi Altıgen (Hexagonal)** |
| --- | --- | --- | --- |
| **Seçim Tetikleyicisi** | `<= 4` küçük iş alanı, düşük kural karmaşıklığı, gateway/proxy/sidecar | `3+` iş alanı, ortak platform çekirdeği (auth, RBAC, audit, queue, storage) | Finansal defter, politika motoru, çoklu DB/taşıma adaptörü, yüksek değişmez yoğunluğu |
| **Katman Akışı** | `route → service → store` | `app → modules → core → shared` (`core` asla `modules` import etmez) | `adapters/inbound → application (ports + use-cases) → domain` ← `adapters/outbound` |
| **Çekirdek Kural** | İş mantığı route handler içine gömülmez | Modüller arası erişim yalnız public service/port veya domain event ile | `domain/` sıfır framework, sıfır Mongoose/Fastify/NestJS importu içerir |
| **Ne Zaman Aşırı Mühendisliktir?** | 15+ modüllü platformda sınırlar erir | Tek endpoint'li yan süreçte gereksiz klasör açmak | Basit CRUD (`preferences`, `bookmarks`) için Port+Adapter+Entity açmak |
| **Kucuks Örnekleri** | `LaGuard` API, `quran-app` API | `full-starter`, `lafla`, `lala`, `laflow`, `lafon` | `laflow` muhasebe defteri, `LaGuard` policy, `ladoc` repository portları |

> [!TIP]
> **Hibrit Derinlik Kuralı (Selective Hexagonal):** Aynı Modüler Monolit içinde modüller farklı derinlikte olabilir. `modules/preferences/` 4 dosyayla (Seviye 2) kalırken, aynı API'deki `modules/billing/` veya `modules/access-control/` kendi içinde `domain/ + application/ + adapters/` (Seviye 3) kullanır.

#### API Rota, Doğrulama ve Python Çatı Tercih Matrisi

| Karar Alanı | Seçenekler | Kesin Tercih Kuralı |
| --- | --- | --- |
| **HTTP Rota Stili** | **A) Kucuks Statik Aksiyon-RPC:** `POST /workspace/createWorkspace`, `GET /workspace/getWorkspace?id=...` (`:id` yol parametresi yok; fiil+varlık zorunlu) <br>**B) Kamu RESTful Kaynak Rotaları:** `POST /v1/workspaces`, `GET /v1/workspaces/:id` | Birinci taraf Kucuks SaaS/Web/Tauri ürünleri (otomatik client üretimi, sıkı endpoint envanteri, `full-starter` soyundan gelenler) → **A (Statik Aksiyon-RPC)**. Üçüncü taraf açık geliştirici OpenAPI, webhook alıcı veya standart protokol → **B (RESTful + ADR)**. |
| **TS Doğrulama & Serileştirme** | **TypeBox** vs **Zod 4 (Standard Schema v1)** vs **`class-validator`** | **Saf Fastify 5:** Her zaman **TypeBox** (native JSON Schema → AJV + `fast-json-stringify`, sıfır çeviri). <br>**Yeni NestJS 11 + Fastify 5:** Yüksek throughput / OpenAPI öncelikliyse **TypeBox**; karmaşık domain refine/transform gerekiyorsa **Zod 4 (Standard Schema)** pipe. <br>**`class-validator`:** Yalnız mevcut `full-starter` soyundan gelen Zone 2 modüllerinde korunur; yeni projelerde başlatılmaz. |
| **Python Çatı / Çalışma Zamanı** | **Saf Script/CLI** vs **FastAPI/Litestar** vs **ML/Veri Worker** vs **MCP Sunucusu** vs **PyO3 Hibrit** | Araç/otomasyon/MCP (`LaFigaro`, `kucuks-signing`) → `uv` + `src/` + `typer`/`argparse` + `pydantic v2`. <br>Python HTTP servisi → **FastAPI** (Pydantic v2 + ASGI) veya yüksek throughput'ta **Litestar**. <br>Sıcak döngü / DSP / tokenizer / binary ayrıştırıcı (`LIM`) → **Rust + PyO3 (`maturin`)**. |

---

### 2.2 Frontend (Vue 3.5+ / Vue 3.6-Hazır) Mimari ve Durum Yönetimi Stratejisi

```mermaid
flowchart TD
    A["Vue 3.5+/3.6 Uygulaması veya Paketi"] --> B{"Dışa Yayımlanan Bileşen / Tasarım Sistemi mi?"}
    B -- "Evet" --> C["Profil D: Kütüphane Mimarisi (laflex)"]
    B -- "Hayır" --> D{"Ekran <= 8 ve Tekil Ürün / İnce Tauri Kabuğu mu?"}
    D -- "Evet" --> E["Profil 1: Mikro Uygulama (app + platform + features + shared)"]
    D -- "Hayır" --> F{"Çoklu Ürün Kabuğu / Backoffice / Platform Köprüleri / 15+ Domain mi?"}
    F -- "Evet" --> G["Profil 3: Kurumsal Çok-Ürünlü Kabuk (full-starter / lafla)"]
    F -- "Hayır (8-25 ekran, tek ürün)" --> H["Profil 2: Özellik Odaklı / Feature-First (LaShifter / quran-app)"]
```

- **Feature-Sliced Design (FSD) Kararı:** Tam FSD'nin 6 katmanlı katı seremonisi yerine Kucuks'un **Profil 3** mimarisi (`app / products & backoffice / domains / platform & generated & shared`) kullanılır; FSD'nin tek yönlü bağımlılık disiplinini korurken çok-ürünlü ve Tauri köprülü gerçekliğe sürtünmesiz uyar.

#### Vue 3.5+/3.6 Durum Yönetimi ve Sunucu Verisi Karar Matrisi

| Durum Türü | Zorunlu Mekanizma | Asla Kullanma |
| --- | --- | --- |
| **Tek bileşen yerel UI durumu** (modal açık, sekme, form girdisi) | Yerel `ref()` / `defineModel()` | Pinia store'a geçici modal/form state'i doldurmak |
| **Alt ağaç paylaşımlı bileşen durumu** (tablo, form grubu, editör bağlamı) | Tipli `InjectionKey<T>` ile `provide()` / fail-fast `inject()` | Global Pinia store veya 4 katman prop-drilling |
| **Büyük salt-okunur listeler, log akışları, 3D/medya/canvas** | **`shallowRef()`** veya `markRaw()` | 1000+ satırlık diziyi derin `reactive()` içine almak |
| **Uygulama geneli istemci durumu** (aktif oturum, seçili workspace, tema, desktop host durumu) | **Pinia Setup Store** (`defineStore('id', () => ...)`) + bileşende `storeToRefs()` | Seçenekli (Options) Pinia store veya store'u `storeToRefs` olmadan destructure etmek |
| **Sunucu verisi (async cache, yenileme, iyimser güncelleme, sayfalama)** | Orta/büyük web uygulamasında **Pinia Colada / TanStack Query (Vue)** veya tek tip domain composable (`AbortSignal` + `onWatcherCleanup`) | Her bileşende çıplak `onMounted(() => fetch(...))` ile yarış koşullu veri çekimi |

---

### 2.3 Monorepo Paket Çıkarma (Package Extraction) Karar Matrisi

| Durum | Karar | Kanonik Hedef |
| --- | --- | --- |
| Yalnızca 1 uygulama kullanıyor (`apps/api` veya `apps/web`) | **Paket Çıkarma!** İlgili uygulamanın `modules/` veya `domains/` içinde tut | `apps/<app>/src/...` |
| `2+` uygulama paylaşıyor (API + Web + Native) **veya** bağımsız npm/Cargo yayını gerekiyor | **`packages/*`** (TS) veya **`crates/*`** (Rust) olarak çıkar | `packages/<role>/` veya `crates/<role>/` |
| Saf sözleşme + runtime adaptörü ayrımı gerekiyor (tarayıcıda Node modülü çalışmaz) | **2 paket:** `<name>-contracts` (saf, 0 runtime bağımlılığı) + `<name>-node` / `<name>-browser` | `packages/contracts/` + `packages/native-adapter/` |
| Çapraz uygulama import isteği (`apps/web` → `apps/api/src/...`) | **KESİNLİKLE YASAK!** Ortak tip/şema `packages/contracts` veya `generated/` üzerinden akar | `packages/contracts/` veya `apps/web/src/generated/` |

---

### 2.4 Eşzamanlılık, Gerçek Zamanlı İletişim ve IPC Tercih Matrisi

| İhtiyaç | Seçilecek Mekanizma | Gerekçe & Kucuks Karşılığı |
| --- | --- | --- |
| Standart istek/yanıt (CRUD, aksiyon) | HTTP/2 + Fastify 5 (JSON / TypeBox) | Önbelleklenebilir, denetlenebilir, standart rate-limit/auth |
| Tek yönlü sunucu → istemci akışı (log, AI token stream, bildirim) | **SSE (Server-Sent Events)** veya NDJSON stream | WebSocket durum yükü olmadan proxy-dostu akış |
| Çift yönlü düşük gecikmeli oda/sohbet/işbirliği | **WebSocket / Socket.IO** (`packages/realtime-contracts`) | `full-starter`, `lafla`, `lala`, `lafon` gerçek zamanlı odalar |
| Gerçek zamanlı ses/video/ekran paylaşımı | **WebRTC / Mediasoup** (`LaRTC`, `lacast`) | RTP/SRTP/E2EE medya düzlemi; kontrol sinyalleşmesinden kesin ayrı |
| Güvenilir arka plan işi / yeniden deneme / zamanlama | **Redis Kuyruğu + Outbox** (sunucu) veya **SQLite Kalıcı Kuyruk** (yerel/masaüstü `LaShifter`) | HTTP isteğinden bağımsız dayanıklı yürütme ve idempotency |
| Masaüstü WebView ↔ Yerel OS/Rust | **Tauri 2 IPC Commands + `tauri::ipc::Channel`** (`packages/desktop-bridge`) | En az yetki (`capabilities/`), sıkı `serde(deny_unknown_fields)` |
| Yüksek hızlı dil-içi hızlandırma (Python↔Rust veya Node↔Rust) | **PyO3** (`LIM`) / **NAPI-RS** (sıcak çağrı `< 1ms`) veya **Child Process JSON-RPC** (çökme izolasyonu gerekiyorsa) | Bellek sınırı ve çökme izolasyonu ihtiyacına göre seçim |

---

### 2.5 Veritabanı Seçim Stratejisi (MongoDB 8+ vs SQLite 3.51+ vs Hibrit)

```mermaid
flowchart TD
    A["Veri Kalıcılığı İhtiyacı"] --> B{"Yerel Cihaz / Tauri Masaüstü / CLI / Gömülü Kuyruk / İçerik Önbelleği?"}
    B -- "Evet" --> C["SQLite 3.51+ (WAL + STRICT + Tek-Yazıcı)"]
    B -- "Hayır (Sunucu Tarafı)" --> D{"Çok-Düğümlü Yatay Ölçek / Çoklu Pod Eşzamanlı Yazma / Esnek Belge?"}
    D -- "Evet" --> E["MongoDB 8+ (Replica Set + ESR İndeks + Redis)"]
    D -- "Hayır (Tek sunucu, okuma ağırlıklı, <= 500 yazma/sn)" --> F["SQLite 3.51+ (WAL + Tek-Yazıcı Kanalı + VACUUM INTO / Litestream Yedek)"]
```

- **Asla Yapma:** Masaüstü lokal kuyruk/cache için ağ bağımlı MongoDB kurma; çoklu sunucu pod'unun NFS/SMB ağ diski üzerinden aynı SQLite dosyasına yazmasına **asla** izin verme.

---

## 3. Kusursuz Klasör Yapıları ve Sınır Yasaları

### 3.1 Evrensel Repo Kökü ve Paylaşılan `packages/` Taksonomisi

```text
<repo-root>/
├── AGENTS.md                   # Kök AI ve mühendislik kuralları (KUCUKS-DOC 1.0.0 profil izin listesi)
├── README.md                   # İnsana yönelik giriş ve hızlı başlangıç (KUCUKS-DOC 1.0.0)
├── .read/                      # İç mühendislik gerçeği (Profil M/L, seyrek kovalar 00-start/..80-reference/; KUCUKS-DOC 1.0.0)
├── docs/                       # 4-modlu docsSurface yüzeyi (none | internal-ops | repo-developer | public-ladoc-portal; KUCUKS-DOC 1.0.0)
├── apps/                       # Çalıştırılabilir son ürünler: api/, web/, native/, cli/, worker/
├── packages/                   # Paylaşılan TS paketleri (kanonik roller)
│   ├── contracts/              # Saf domain tipleri, yetki sözlüğü, hata kodları (0 runtime bağımlılığı)
│   ├── api-contracts/          # HTTP işlem tanımları / OpenAPI üretilen tipler
│   ├── realtime-contracts/     # Socket/SSE olay ve oda sözleşmeleri
│   ├── desktop-bridge/         # Tauri IPC kanal adları, payload sözleşmeleri
│   ├── native-adapter/         # Host köprü adaptörü (Web noop ↔ Tauri gerçek)
│   ├── renderer-build/         # Paylaşılan Vite/Laflex/Tailwind derleme önayarı
│   └── testkit/                # Ortak fake clock, fabrika, sözleşme test yardımcıları
├── crates/                     # [Çoklu Rust crate'li repolarda] Saf Rust workspace kütüphaneleri
├── test/                       # Yalnızca repo-düzeyi script/çapraz-sahip testleri (KUCUKS-TEST 1.0.1)
├── scripts/                    # Repo otomasyon betikleri
├── deploy/  (veya infra/)      # Container, Compose, systemd, dağıtım tanımları
├── .editorconfig
├── .gitattributes
├── .gitignore
├── .oxlintrc.json
├── tsconfig.base.json
└── package.json / Cargo.toml / pyproject.toml
```

- **Rust Crate & Masaüstü Tekilleştirmesi:** Yeni tüm çok-dilli veya Rust projelerinde Rust kütüphaneleri **`crates/<crate-name>/`**, TS paketleri **`packages/<pkg-name>/`**, masaüstü Tauri kabuğu **`apps/native/`** (`apps/native/src-tauri/`) altında tutulur. `apps/tauri/` veya `packages/tauri-desktop-adapter/` açılmaz.

### 3.2 Blueprint A — NestJS 11 + Fastify 5 API (`apps/api/`)

```text
apps/api/
├── src/
│   ├── main.ts                          # Yalnızca DNS sırası + bootstrapApi() (<= 15 satır)
│   ├── app/                             # Yaşam döngüsü & kompozisyon (iş kuralı YOK)
│   │   ├── app.module.ts
│   │   ├── bootstrap/                   # createApplication, listen, preflight, logger, realtime
│   │   ├── composition/                 # ProcessRole (api/worker/all) & manifest profil çözümleyici
│   │   ├── config/                      # Fail-fast ortam şeması doğrulaması (tek config sahibi!)
│   │   ├── commands/                    # Operasyon komutları (db:indexes, migrations)
│   │   └── openapi/                     # Swagger / OpenAPI üreticisi
│   ├── core/                            # Platform çekirdeği (modules/'dan ASLA import etmez!)
│   │   ├── access-control/              # RBAC, yetki önayarları, güvenlik kapsamı guard'ları
│   │   ├── audit/                       # Değiştirilemez denetim izi
│   │   ├── auth/                        # JWT/DPoP, oturum, MFA, reauth
│   │   ├── database/                    # MongoConnectionModule, COLLECTIONS, persistence-indexes
│   │   ├── encryption/
│   │   ├── http/                        # Yanıt zarfı, hata filtresi, rate-limit, AsyncLocalStorage context
│   │   ├── log/                         # Pino redaction & korelasyon ID
│   │   ├── mail/
│   │   ├── observability/               # Health probes, metrikler, trace
│   │   ├── ports/                       # Çekirdeğin modüllerden beklediği ters bağımlılık portları
│   │   ├── queue/                       # Kuyruk & Outbox dispatcher
│   │   ├── redis/
│   │   └── storage/
│   ├── modules/                         # İş alanları (Bounded Contexts)
│   │   ├── workspace/                   # [SEVIYE 2 — Standart Modüler Dilim]
│   │   │   ├── workspace.module.ts
│   │   │   ├── workspace.controller.ts  # İnce HTTP giriş noktası
│   │   │   ├── workspace.service.ts     # Uygulama orkestrasyonu
│   │   │   ├── workspace.dto.ts         # Giriş/çıkış sözleşmesi
│   │   │   ├── workspace.schema.ts      # Mongoose şeması + deterministik indeksler
│   │   │   ├── workspace.mapper.ts      # POJO → ResponseDto (tek dönüşüm noktası)
│   │   │   ├── workspace.policy.ts      # Saf deterministik iş/yetki kuralları (0 I/O)
│   │   │   └── invite/                  # Alt-domain (yalnızca modül > 8 dosya olduğunda)
│   │   └── billing/                     # [SEVIYE 3 — Karmaşık Çekirdek İçin Seçici Altıgen]
│   │       ├── billing.module.ts        # DI bağlantısı (Port → Adapter)
│   │       ├── domain/                  # Saf TS: entities/, value-objects/, policies/, events/ (0 framework!)
│   │       ├── application/             # ports/ (Symbol + interface) & use-cases/
│   │       └── adapters/                # inbound/http/ (controller + dto) & outbound/persistence/ (mongo repo)
│   └── shared/                          # Yalnızca alan-bağımsız, rol-adlı yapıtaşları (utils/types YASAK!)
│       ├── decorators/
│       ├── errors/
│       ├── time/
│       └── validation/
├── test/                                # KUCUKS-TEST 1.0.1 — src/ içine test KONMAZ
│   ├── unit/                            # src/ göreli yolunu aynalar
│   ├── integration/
│   ├── contract/
│   ├── security/
│   └── fixtures/
├── tsconfig.json                        # tsconfig.nest.json profili
└── package.json
```

### 3.3 Blueprint B — Saf Fastify 5 Servisi (`apps/api/`)

```text
apps/api/
├── src/
│   ├── server.ts                        # Env doğrula, buildApp(), listen(), SIGINT/SIGTERM shutdown
│   ├── app.ts                           # buildApp(deps): testte app.inject() ile portsuz çalışır
│   ├── config/
│   │   └── env.ts                       # TypeBox ile fail-fast ortam sözleşmesi
│   ├── plugins/                         # YALNIZCA altyapı (fp() ile encapsulation kırılır)
│   │   ├── database.ts                  # MongoDB veya SQLite + onClose temizliği
│   │   ├── error-handler.ts             # Merkezi RFC 9457 / Kucuks hata haritalama
│   │   ├── observability.ts             # Pino redaction, AsyncLocalStorage, request-id
│   │   ├── schemas.ts                   # fastify.addSchema() ile paylaşılan $ref şemaları
│   │   └── security.ts                  # Helmet, CORS, rate-limit, auth hook, decorateRequest
│   ├── modules/                         # KAPSÜLLÜ iş alanları (fp() ASLA KULLANILMAZ!)
│   │   └── inspection/
│   │       ├── index.ts                 # Encapsulated FastifyPluginAsyncTypebox
│   │       ├── inspection.routes.ts     # Route + TypeBox params/body/response ($ref) şemaları
│   │       ├── inspection.schemas.ts    # TypeBox şemaları + Static<> tipleri
│   │       ├── inspection.service.ts    # İş mantığı + port çağrıları
│   │       └── inspection.repository.ts # DB erişimi
│   └── shared/
│       └── errors.ts
├── test/
│   ├── unit/
│   └── integration/                     # app.inject() ile gerçek Fastify instance testleri
├── tsconfig.json                        # tsconfig.node.json (NodeNext + erasableSyntaxOnly: true!)
└── package.json
```

### 3.4 Blueprint C — Vue 3.5+ / Vue 3.6-Hazır Yapıları (3 Uygulama + 1 Kütüphane Profili)

#### Profil 1 — Mikro / Yardımcı Uygulama (`<= 8` ekran, örn. `LaVPN` hedef düzeni)
```text
apps/native/src/
├── main.ts
├── app/
│   ├── App.vue
│   └── styles.css
├── platform/                            # Tauri invoke / OS köprüsü / lokal storage
│   └── tunnel-host.ts
├── features/                            # Her özellik kendi bileşen + composable + durumunu taşır
│   ├── connection/
│   │   ├── ConnectionStatusCard.vue
│   │   └── use-windows-tunnel.ts
│   ├── mesh/
│   ├── servers/
│   └── settings/
└── shared/
    ├── components/                      # Yalnızca Laflex'te olmayan ürüne özel ortak bileşenler
    └── formatting/
```

#### Profil 2 — Özellik Odaklı Uygulama (`8–25` ekran, örn. `LaShifter`, `quran-app`)
```text
apps/web/src/  (veya apps/native/src/)
├── main.ts
├── app/
│   ├── App.vue
│   ├── router.ts
│   ├── providers.ts
│   └── styles/
├── platform/                            # HTTP istemcisi, desktop bridge, IndexedDB/SQLite adaptörü
├── features/                            # Dikey kullanıcı özellikleri (kardeş iç import YOK)
│   └── queue/
│       ├── index.ts                     # Özellik public yüzeyi (route, panel, store)
│       ├── components/
│       ├── composables/                 # use-queue-items.ts
│       ├── stores/                      # use-queue-store.ts (Pinia Setup Store)
│       └── views/                       # QueueOverviewPage.vue
├── locales/                             # tr.json, en.json
└── shared/
    ├── ui/                              # Laflex sarmalayıcıları / ürüne özel atomlar
    ├── composables/
    └── formatting/
```

#### Profil 3 — Kurumsal Çok-Ürünlü Kabuk (`full-starter`, `lafla`, `lala` hedef düzeni)
```text
apps/web/src/
├── main.ts
├── app/                                 # Kabuk, bootstrap, router, layouts, global i18n, App.vue
├── generated/                           # Otomatik üretilen OpenAPI/client kodları (ELLE DÜZENLENMEZ!)
├── platform/                            # Altyapı adaptörleri: http/, realtime/, host/, storage/, observability/
├── domains/                             # Çekirdek iş alanları (identity/, workspace/, notifications/, files/)
│   └── workspace/
│       ├── index.ts                     # Domain public export kapısı
│       ├── domain.ts                    # Domain manifest/route kaydı
│       ├── components/
│       ├── composables/                 # use-roles.ts (kebab-case!)
│       ├── stores/                      # use-workspace-store.ts
│       ├── locales/
│       └── views/                       # WorkspaceMembersPage.vue, RoleEditPage.vue (Index.vue YOK!)
├── products/                            # Son kullanıcı ürün yüzeyleri (dashboard/, chat/, mail/...)
├── backoffice/                          # Yönetim/operasyon paneli (lazy-loaded route grubu)
├── shared/                              # Laflex-tamamlayıcı ortak UI, formatlama, erişilebilirlik
└── styles/                              # tokens/, base/, laflex.scss, main.scss
```

#### Profil D — Vue Bileşen Kütüphanesi / Tasarım Sistemi (`laflex` Modeli)
```text
packages/laflex/
├── src/
│   ├── index.ts                         # Tree-shakeable adlandırılmış exportlar
│   ├── plugin.ts                        # Vue app.use() eklentisi
│   ├── vite.ts                          # Vite/Rolldown derleyici eklentisi
│   ├── core/                            # Çekirdek primitifler, token motoru, a11y yöneticisi
│   ├── components/                      # Atomik bileşenler (her biri kendi klasöründe)
│   │   └── Button/
│   │       ├── Button.vue               # <script setup lang="ts"> (Vapor-ready aday)
│   │       ├── button.types.ts          # Public props/emits/slots arayüzleri
│   │       ├── button.styles.ts         # Varyant/sınıf eşlemeleri
│   │       └── index.ts                 # Named export
│   ├── blocks/                          # Birleşik ürün blokları (AppShell/, DataTable/, CommandPalette/)
│   ├── composables/                     # use-focus-trap.ts, use-virtual-list.ts
│   ├── directives/                      # v-click-outside.ts
│   ├── theme/                           # CSS token şemaları ve karanlık/aydınlık önayarları
│   └── locale/                          # tr.ts, en.ts
├── test/                                # Vitest component + a11y + Vapor interop testleri
└── package.json                         # "sideEffects": ["**/*.css", "**/*.scss"], açık "exports"
```

**Katı Vue Bağımlılık Yönü (Profil 3):**
`app` → `products | backoffice` → `domains` → `platform | generated | shared`

### 3.5 Blueprint D — Rust Edition 2024 Workspace & Tauri 2

```text
<repo-root>/
├── Cargo.toml                           # [workspace] resolver = "3", package/dependencies/lints
├── Cargo.lock                           # Uygulama/workspace'te Git'e GİRER
├── clippy.toml                          # allow-unwrap-in-tests = true, allow-expect-in-tests = true
├── rust-toolchain.toml                  # Sabitlenmiş kanal + rustfmt + clippy
├── apps/
│   ├── cli/                             # İnce CLI girişi (anyhow + clap)
│   └── native/                          # Vue UI + Tauri 2 kabuğu
│       ├── src/                         # Vue 3.5+/3.6 UI
│       └── src-tauri/                   # İnce IPC adaptörü (iş kuralı crates/'de!)
│           ├── Cargo.toml
│           ├── capabilities/            # Tauri 2 en az yetki (least-privilege) capability JSON'ları
│           └── src/
│               ├── main.rs              # 5 satır: lib::run() çağrısı
│               ├── lib.rs               # Tauri builder, state, plugin kaydı
│               ├── commands/            # İnce #[tauri::command] yönlendiricileri
│               └── error.rs             # Serialize edilebilir IPC hata zarfı (code + message)
└── crates/
    ├── <domain>-contracts/              # Saf serde tipleri, hata kodları, wire şemaları (0 I/O)
    ├── <domain>-core/                   # İş mantığı, durum makineleri (thiserror v2)
    ├── <domain>-store/                  # SQLite/depolama adaptörü (rusqlite/sqlx)
    └── <domain>-platform/               # OS-spesifik adaptörler (#[cfg(windows/macos/linux)])
```

### 3.6 Blueprint E — Python 3.13/3.14 `uv` Projesi & Çok-Sütunlu Platform

```text
<project>/
├── pyproject.toml                       # Tek gerçek kaynak: dependencies, uv, ruff, basedpyright, pytest
├── uv.lock                              # Deterministik kilit dosyası
├── .python-version                      # 3.13 veya 3.14
├── src/
│   └── <package_name>/
│       ├── __init__.py                  # Yalnızca public re-export ve __all__
│       ├── py.typed                     # PEP 561 tip işaretçisi
│       ├── contracts.py                 # Frozen slots dataclasses, StrEnum, Protocol
│       ├── service.py                   # Saf iş mantığı
│       ├── store.py                     # SQLite / dış I/O adaptörü
│       └── cli.py                       # İnce CLI / MCP giriş noktası
└── tests/
    ├── conftest.py
    └── test_<behavior>.py
```
*(Çok-sütunlu AI/veri platformlarında `LIM` 3-katmanlı modeli uygulanır: `<org>_core/` → `packages/<org>-engine/` + `native/crates/<org>-pyo3/` → 0 kardeş-sütun çapraz importlu domain sütunları.)*

### 3.7 Blueprint F — Tek Paket TS Kütüphane / CLI (`vite-link` Altın Standardı)

```text
<library>/
├── src/
│   ├── index.ts                         # Açık, dar public API yüzeyi
│   ├── types.ts                         # Public sözleşme tipleri
│   ├── core/                            # Runtime-bağımsız çekirdek algoritma
│   ├── adapters/                        # Node / Vite / Bun adaptörleri
│   ├── config/                          # Şema doğrulamalı yapılandırma yükleyici
│   └── cli/                             # [CLI ise] ince argüman ayrıştırıcı (cac/node:util parseArgs)
├── test/
│   ├── unit/
│   └── integration/
├── package.json                         # "type": "module", açık "exports", "sideEffects": false
├── tsconfig.json
├── tsconfig.build.json
├── tsup.config.ts
├── .oxlintrc.json
└── vitest.config.ts
```

### 3.8 Evrensel Sınır, Import, Barrel ve Dosya Boyutu Yasaları

1. **Import Yönü ve Teklik:** Modül içi (`<= 1` seviye) `./`; modül/katman dışı her zaman tanımlı alias (`@/core/...`, `@org/contracts`). Aynı dosyada `../../core/...` ile `src/core/...` karıştırılmaz. Döngüsel bağımlılık = `0`.
2. **Barrel (`index.ts`) Disiplini:** Paket/modül dış sınırında yalnızca adlandırılmış re-export (`export { Foo, type Bar } from './foo'`); derin dahili barrel ve `export *` yasaktır.
3. **Torba Klasör & Derleme Çıktısı Yasağı:** `utils/`, `helpers/`, `common/`, `misc/`, `types/` açılmaz. `src/` içine `.js`, `.d.ts`, `.d.ts.map` yazılmaz (yalnızca `dist/`).
4. **Boyut Sınırları:** Üretim dosyası hedef `<= 300`, tavan **`500` satır**; fonksiyon hedef `<= 40` satır, en fazla **3 girinti seviyesi** (guard clauses / early return).
5. **Mekanik Sınır Denetimi:** Rust → Cargo DAG; Python → `import-linter`; TS/Vue/NestJS → `oxlint` (`import/no-cycle`) + `.dependency-cruiser.cjs` / `audit:boundaries`.

---

## 4. Çok-Dilli Modern İsimlendirme Anayasası

### 4.1 Evrensel Polyglot Kasa Matrisi

| Yapı / Sembol | TS / JS / Vue | Rust (RFC 430) | Python 3.13+ | MongoDB / SQLite | CSS / TW4 | PowerShell / Bash | C / C-ABI |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Paket / Crate / Repo** | `kebab-case` | `kebab-case` | Dist: `kebab-case`, Mod: `snake_case` | — | `kebab-case` | `kebab-case` | `kebab-case` |
| **Kaynak Dosya** | `kebab-case.ts` / `PascalCase.vue` (≥2 kelime) / `use-kebab.ts` | `snake_case.rs` | `snake_case.py` | Göç: `0001_slug.sql` | `kebab-case.css` | PS: `Verb-Noun.ps1` / Bash: `kebab-case.sh` | `snake_case.h/.c` |
| **Tip / Sınıf / Struct** | `PascalCase` (`I` öneki YOK) | `PascalCase` (`HttpClient`) | `PascalCase` (ML: `RMSNorm`) | Model: `PascalCase` (tekil) | — | PS: `PascalCase` | `OrgTypeName` / `org_name_t` |
| **Fonksiyon / Değişken** | `camelCase` (`useCamelCase`) | `snake_case` | `snake_case` | — | Token: `--kucuks-color-surface` | PS: `Verb-Noun`, `$camelCase` / Bash: `snake_case` | `org_mod_verb_noun` |
| **Sabit / Hata Kodu / Env** | Sabit: `SCREAMING_SNAKE`; Code: `'snake_case'` | Const: `SCREAMING_SNAKE`; Varyant: `PascalCase`; Code: `"snake_case"` | `SCREAMING_SNAKE` (`StrEnum`: `"snake_case"`) | — | — | Env: `SCREAMING_SNAKE`; CLI: `--kebab-case` | `ORG_*` |
| **Tablo / Koleksiyon / İndeks** | Olay: `<domain>.<entity>.<past>` | — | — | Mongo: `COLLECTIONS`, `camelCase`, `persistenceIndexName`; SQLite: `snake_case`, `idx_*`/`uq_*` | i18n: `<domain>.<view>.<key>` | Git: `feat/scope-slug`, Conventional Commits | Log: `snake_case` |

### 4.2 Gerilimlerin Kesin Çözümü ve Semantik Sözlük

1. **`I` Öneki Yasağı (TS):** `IUser`, `IHandler`, `IWorkspaceService` yeni kodda yasak; rol adını yaz (`WorkspaceRepository`, `ApiEnvelope<T>`).
2. **Tekil / Çoğul Birebir Uyumu:** `workspace.controller.ts` → `WorkspaceController`, `workspace.service.ts` → `WorkspaceService`.
3. **Tel Yükü (Wire) Kasa Yasası:** Web / HTTP / Tauri IPC (TS ↔ Vue ↔ NestJS/Fastify ↔ Tauri) → **`camelCase`** (Rust'ta `#[serde(rename_all = "camelCase", deny_unknown_fields)]`). Çok-dilli ML / Veri / Arrow / CLI / SQLite / Python↔Rust (`LIM`) → **`snake_case`**. Dönüşüm yalnızca sınır adaptöründe yapılır.
4. **Vue Çok-Kelimeli Bileşen Yasası:** Dosya-tabanlı Nuxt `pages/` hariç tüm SFC'ler en az 2 kelimeli `PascalCase.vue` (`RoleListPage.vue`, `RoleEditPage.vue`; `Index.vue`/`Edit.vue` yasak).
5. **Pozitif Boolean Yasası:** Her zaman pozitif anlamlı + `is`/`has`/`can`/`should` öneki (`isEnabled`, `canDelete`; `isNotDisabled` yasak).
6. **Kısaltma İzin / Yasak Listesi:**
   - **İzinli:** `id`, `url`, `uri`, `http`, `db`, `sql`, `ms`, `io`, `ui`, `api`, `dto`, `ipc`, `rtc`, `tls`, `jwt`, `mfa`, `sso`, `oidc`, `rbac`, `cli`, `fs`, `os`, `cpu`, `gpu`, `eof`, `ttl`, `min`, `max`, `avg`, `p95`, `p99`.
   - **Yasak:** `usr`, `mgr`, `val`, `tmp`, `chk`, `proc`, `btn`, `cfg`, `ctx` (`context`), `res`/`req` (2-satırlık HTTP callback dışı `request`/`response`), `err` (`error`), `cb` (`onComplete`).
7. **Sıfır Sürüm / Bilet / Sprint Eki:** Aktif dosyalarda `-v2`, `_new`, `_final`, `r505-`, `p01_` yasak.
8. **Kesin Fiil Sözlüğü + Fiziksel Birim Ekleri:** `compute*`/`normalize*`/`parse*` (saf, 0 I/O), `build*`/`create*`, `find*` (`null`/`None` döner), `get*` (yoksa açık hata), `list*` (her zaman dizi), `load*`/`save*`/`fetch*` (I/O), `verify*`/`assert*` (fail-closed), `apply*`/`update*`, `is*`/`has*`/`can*`. Fiziksel büyüklükler birimsiz bırakılmaz: `timeoutMs`/`timeout_ms`, `ttlSeconds`/`ttl_s`, `quotaBytes`/`quota_bytes`, `sampleRateHz`, `retryCount`, `errorRatio`.

---

## 5. Tüm Diller ve Çatılar İçin Modern Kodlama Teknikleri (2026 Altın Standartlar)

> **Not:** Bölüm 9.1 **Yorum ve Dokümantasyon Dil Önceliği Yasası** uyarınca aşağıdaki kanonik Kucuks örneklerindeki satır-içi ve API yorumları Kucuks merkez varsayılanı olan Kanonik Teknik İngilizce ile yazılmıştır; kendi yerleşik yorum dili bulunan projelerde proje varsayılanı önceliklidir.

### 5.1 Node.js 24+ LTS, Modern JS/ESM (`.mjs`) ve Bun 1.4+

- **Bun ↔ Node Sınır Yasası:** Bun 1.4+ monorepo paket yöneticisi ve yerel görev koşucusudur; Node.js 24+ LTS üretim sunucu, npm paket ve native TS çalışma zamanıdır. **`packages/*` içindeki evrensel kütüphanelere `Bun.*` API'leri ASLA sızdırılmaz** — yalnızca Web Standards (`fetch`, `crypto.subtle`, `ReadableStream`, `AbortSignal`) ve `node:*` modülleri kullanılır.
- **Zorunlu ES2023–2025 & Node.js 24+ Primitifleri:**
  1. **Explicit Resource Management:** `using` / `await using` + `DisposableStack` / `AsyncDisposableStack` ile dosya, soket, DB, kilit temizliği (sızıntısız ters-sıra `dispose`).
  2. **Değişmez Koleksiyon Metotları:** `.sort()`/`.reverse()` yerine **`.toSorted()`**, **`.toReversed()`**, **`.with(i, v)`**; gruplamada **`Object.groupBy()`** / **`Map.groupBy()`**; küme cebrinde **`Set.prototype.union()` / `intersection()` / `difference()`**; derin kopyada **`structuredClone()`** (`JSON.parse(JSON.stringify())` yasak!).
  3. **Hata Zinciri (`Error.cause`):** Alt katman hatalarını sarmalarken kök nedeni asla kaybetme: `new StorageError('Failed to write receipt', { cause: error })`.
  4. **Bağlam Yayılımı (`AsyncLocalStorage`):** `requestId`, `tenantId`, `actorId` izleme bağlamını her fonksiyon imzasına parametre yığmak yerine `node:async_hooks` `AsyncLocalStorage` ile taşı.
  5. **Akışlar & CLI:** Büyük dosya/ağ aktarımlarında **`node:stream/promises` `pipeline()`** (gerçek backpressure); sıfır-bağımlılıklı CLI betiklerinde **`node:util` `parseArgs()`**.
  6. **Saf `.mjs` / `.js` Dosyaları (`ladoc`, `laformatter`, `kucuks/scripts`):** Derleme adımı olmayan her `.mjs` betiği dosya başında **`// @ts-check`** ve JSDoc `@param`/`@returns`/`@typedef` ile tip denetiminden geçer.

```ts
// @ts-check (for plain .mjs files)
import { AsyncLocalStorage } from 'node:async_hooks'
import { setDefaultResultOrder } from 'node:dns'
import { createServer } from 'node:http'

// WHY: Prevents dual-stack Linux containers from stalling 5s on broken IPv6 routes.
setDefaultResultOrder('ipv4first')

export interface RequestTraceContext {
  readonly requestId: string
  readonly startedAtMs: number
}

export const requestContext = new AsyncLocalStorage<RequestTraceContext>()

export interface ManagedPool extends AsyncDisposable {
  ping(): Promise<boolean>
}

export async function runWithManagedResources(
  port: number,
  openPool: () => Promise<ManagedPool>,
): Promise<void> {
  await using resources = new AsyncDisposableStack()
  let pool: ManagedPool
  try {
    pool = resources.use(await openPool())
  } catch (error) {
    throw new Error('Failed to initialize managed resource pool', { cause: error })
  }

  const server = createServer((request, response) => {
    const context: RequestTraceContext = {
      requestId: request.headers['x-request-id']?.toString() ?? crypto.randomUUID(),
      startedAtMs: Date.now(),
    }
    requestContext.run(context, () => {
      void pool
        .ping()
        .then((healthy) => {
          if (response.destroyed || response.headersSent) return
          response.writeHead(healthy ? 200 : 503, {
            'content-type': 'application/json',
            'x-request-id': context.requestId,
          })
          response.end(JSON.stringify({ status: healthy ? 'ok' : 'degraded', requestId: context.requestId }))
        })
        .catch(() => {
          if (response.destroyed || response.headersSent) return
          response.writeHead(503, {
            'content-type': 'application/json',
            'x-request-id': context.requestId,
          })
          response.end(JSON.stringify({ status: 'unavailable', requestId: context.requestId }))
        })
    })
  })
  server.keepAliveTimeout = 5_000
  server.headersTimeout = 5_000
  server.requestTimeout = 10_000

  resources.defer(async () => {
    server.closeIdleConnections()
    await Promise.race([
      new Promise<void>((resolve) => server.close(() => resolve())),
      new Promise<void>((resolve) => setTimeout(resolve, 10_000).unref()),
    ])
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '0.0.0.0', () => {
      server.off('error', reject)
      resolve()
    })
  })

  await new Promise<void>((resolve) => {
    const onSignal = (): void => {
      process.off('SIGINT', onSignal)
      process.off('SIGTERM', onSignal)
      resolve()
    }
    process.once('SIGINT', onSignal)
    process.once('SIGTERM', onSignal)
  })
}
```

---

### 5.2 TypeScript 6.0+ (3 Derleyici Profili ve Modern Tip Mühendisliği)

- **3 Net Profil (Bölüm 10.1):** **Bundler Erasable-Strict** (`Vite`/`Rolldown`/`packages/*`), **Node Native TS Erasable-Strict** (`NodeNext` + `allowImportingTsExtensions` — Saf Fastify 5 & CLI), **NestJS Decorator** (yalnız NestJS 11 API).
- **Zorunlu 2026 TS Teknikleri:**
  1. `enum` / `namespace` yerine `as const` dizi + union.
  2. **`satisfies`:** Yapılandırma ve harita sözleşmelerini doğrularken literal anahtar/değer daraltmasını korur.
  3. **`<const T>` ve `NoInfer<T>`:** Generic fabrika ve yetki/rota builder'larında literal çıkarımı zorlar ve ikinci parametrenin ilk parametrenin tipini bozmasını engeller.
  4. **Template Literal Types:** Yetki anahtarları (`` `${Module}.${Action}` ``) ve olay adları derleme zamanında doğrulanır.
  5. **`isolatedDeclarations` Disiplini (`packages/*`):** Dışa aktarılan tüm fonksiyonların ve sabitlerin **açık dönüş tipi** yazılır (Rolldown/Oxc 10× hızlı paralel `.d.ts` üretimi).
  6. **Derleme Zamanı Değişmezlik & Tip Daraltma:** `readonly T[]`, `ReadonlyMap`, `ReadonlySet`, `x is T` tip yüklemleri ve `asserts x is T` doğrulama fonksiyonları.

```ts
export const WORKSPACE_STATES = ['active', 'archived', 'locked', 'soft_deleted'] as const
export type WorkspaceState = (typeof WORKSPACE_STATES)[number]

declare const brandSymbol: unique symbol
export type Brand<T, Name extends string> = T & { readonly [brandSymbol]: Name }
export type WorkspaceId = Brand<string, 'WorkspaceId'>

export type PermissionKey<M extends string, A extends string> = `${M}.${A}`
export type WorkspacePermission = PermissionKey<'workspace', 'read' | 'update' | 'archive'>

// `satisfies` validates shape while preserving exact literal values.
export const DEFAULT_LIMITS = {
  maxUploadBytes: 50 * 1024 * 1024,
  rateLimitPerMinute: 60,
} as const satisfies Record<string, number>

// `NoInfer<T>` guarantees `fallback` must match the union inferred from `allowed` (zero `as` casts).
export function pickAllowedState<const T extends string>(
  allowed: readonly T[],
  candidate: string,
  fallback: NoInfer<T>,
): T {
  return allowed.find((item) => item === candidate) ?? fallback
}

// Explicit return type satisfies `isolatedDeclarations: true`.
export type Result<T, E extends { readonly code: string }> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E }

export function assertNonEmptyString(value: unknown, fieldName: string): asserts value is string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Expected non-empty string for ${fieldName}`)
  }
}

export type AccessVerdict =
  | { readonly kind: 'allow' }
  | { readonly kind: 'deny'; readonly code: 'scope_mismatch' | 'workspace_locked' }

export function formatAccessVerdict(verdict: AccessVerdict): string {
  switch (verdict.kind) {
    case 'allow':
      return 'ALLOW'
    case 'deny':
      return `DENY:${verdict.code}`
    default: {
      const unreachable: never = verdict
      throw new Error(`Unhandled AccessVerdict: ${String(unreachable)}`)
    }
  }
}
```

---

### 5.3 Vue 3.5.40+ / Vue 3.6-Hazır, Pinia 4 ve Vite 8

Vue 3.6 (`alien-signals` + opt-in **Vapor Mode**) RC aşamasındadır; her yeni Vue 3.5.40+ bileşeni **sıfır yeniden yazımla Vue 3.6 ve Vapor Mode'a hazır** yazılır:

1. **Kesin Yasaklar:** Options API, `mixins`, `App.ts`/`App.vue` ikiliği ve `unplugin-auto-import` gizli global importları **yasaktır**.
2. **Vue 3.5+ Modern SFC Primitifleri:**
   - **Generic SFC (`generic="T extends { id: string }"`):** Liste, tablo, seçici ve ağaç bileşenlerinde `any`/`unknown` yerine tam generic tip güvenliği.
   - **Reaktif Props Destructure** + **`defineModel()`** + **`defineSlots<T>()`** + **`defineExpose<T>()`** + **`defineOptions({ inheritAttrs: false })`**.
   - **`useTemplateRef()`** (DOM ref) + **`useId()`** (SSR-uyumlu benzersiz erişilebilirlik ID'si) + **`onWatcherCleanup()`** (yarışsız iptal).
   - **`shallowRef()` / `markRaw()`** (50+ öğeli listeler, medya/canvas) + **`computed()` %100 saf**.
   - **`v-memo`** (VDOM kalan ağır liste satırlarında seçici diff atlama) + **`onErrorCaptured`** (izole widget hata sınırları).
3. **Bileşen-Dışı Reaktivite (`effectScope()`):** WebRTC (`LaRTC`), yayın kontrolcüsü (`lacast`) veya servis katmanında oluşturulan tüm `watch`/`computed` zincirleri **`effectScope()`** içinde gruplanır ve oturum kapanışında tek `scope.stop()` ile sıfır sızıntıyla temizlenir.
4. **Fail-Fast Tipli Bağlam (`InjectionKey<T>`):** Alt ağaç paylaşımında çıplak string key yasaktır; `provide` + fail-fast `useRequiredContext()` fabrikası kullanılır.
5. **Pinia Yalnız Setup Store + `storeToRefs()`:** Composable girdileri `MaybeRefOrGetter<T>` + `toValue()`, dönüş state'leri `readonly()`.

```vue
<!-- Generic, Vapor-ready, a11y-safe Vue 3.5+/3.6 SFC -->
<script setup lang="ts" generic="T extends { readonly id: string }">
import { useId, useTemplateRef } from 'vue'

defineOptions({ inheritAttrs: false })

const {
  items,
  label,
  emptyText = 'No records',
} = defineProps<{
  items: readonly T[]
  label: string
  emptyText?: string
}>()

const selectedId = defineModel<string | null>('selectedId', { default: null })
const emit = defineEmits<{ activate: [item: T] }>()
defineSlots<{ row(props: { item: T; isSelected: boolean }): unknown }>()

const listboxId = useId()
const listElement = useTemplateRef<HTMLUListElement>('listElement')
defineExpose({ focusList: () => listElement.value?.focus() })
</script>

<template>
  <section :aria-labelledby="listboxId">
    <h2 :id="listboxId">{{ label }}</h2>
    <p v-if="items.length === 0">{{ emptyText }}</p>
    <ul v-else ref="listElement">
      <li
        v-for="item in items"
        :key="item.id"
        v-memo="[item, selectedId === item.id]"
      >
        <button
          type="button"
          :aria-current="selectedId === item.id ? 'true' : undefined"
          @click="selectedId = item.id; emit('activate', item)"
        >
          <slot name="row" :item="item" :is-selected="selectedId === item.id" />
        </button>
      </li>
    </ul>
  </section>
</template>
```

```ts
// Typed InjectionKey + fail-fast inject & headless effectScope pattern
import { effectScope, inject, provide, type EffectScope, type InjectionKey } from 'vue'

export interface WorkspaceHostContext {
  readonly workspaceId: string
  readonly canManageRoles: boolean
}

const WORKSPACE_HOST_KEY: InjectionKey<WorkspaceHostContext> = Symbol('WorkspaceHostContext')

export function provideWorkspaceHost(context: WorkspaceHostContext): void {
  provide(WORKSPACE_HOST_KEY, context)
}

export function useWorkspaceHost(): WorkspaceHostContext {
  const context = inject(WORKSPACE_HOST_KEY)
  if (!context) throw new Error('useWorkspaceHost() requires an ancestor provideWorkspaceHost()')
  return context
}

export function createHeadlessSessionScope(init: () => void): () => void {
  const scope: EffectScope = effectScope(true)
  scope.run(init)
  return () => scope.stop()
}
```

**Vue 3.6 Kademeli Vapor Mode Sınır Matrisi:**

| Bileşen Profili | Vue 3.6 Modu | Gerekçe |
| --- | --- | --- |
| Yüksek frekanslı yapraklar (tablo satırı, mesaj öğesi, canlı telemetri, liste kartı) | **`<script setup vapor lang="ts">`** *(1. öncelik)* | VDOM diff maliyeti 0; ince taneli doğrudan DOM mutasyonu |
| Standart form/modal/sayfa kabuğu, Laflex kompleks bileşenleri, `TransitionGroup`, `h()` | **Standart VDOM** (`alien-signals` otomatik hızlanır) | VDOM ↔ Vapor `vaporInteropPlugin` sınır riskini izole tutar |
| Options API, `mixins`, yan-etkili karmaşık dinamik slotlar | **YASAK** | Vapor Mode tarafından desteklenmez |

---

### 5.4 NestJS 11 + Fastify 5 ve Saf Fastify 5

#### NestJS 11 + Fastify 5 Modern Kuralları
1. **`Scope.REQUEST` Provider Yasağı:** Request-scoped DI provider'lar her HTTP isteğinde tüm bağımlılık alt-ağacını yeniden kurar ve GC/CPU maliyeti yaratır. Tüm provider'lar **singleton** kalır; istek-içi kimlik/tenant/korelasyon bağlamı **`AsyncLocalStorage`** (`node:async_hooks` veya `nestjs-cls`) üzerinden okunur.
2. **`ConfigurableModuleBuilder`:** Dinamik altyapı modüllerinde elle `forRoot`/`forRootAsync` boilerplate yerine NestJS 11 `ConfigurableModuleBuilder` kullanılır.
3. **Çoklu-Taşıma `ExecutionContext`:** Hem HTTP hem WebSocket'te çalışan guard/interceptor'lar `context.getType()` ile taşıma tipini açıkça dallandırır.
4. **İnce Controller + `Symbol` Port DI + Saf Policy + Mapper:** Controller'da iş kuralı veya DB sorgusu yazılmaz; `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` (veya yeni modüllerde TypeBox / Standard Schema pipe) girişte bilinmeyen alanları reddeder.

```ts
// NestJS 11 modern dynamic module + singleton Port DI + pure policy
import { ConfigurableModuleBuilder, ForbiddenException, Inject, Injectable, Module, NotFoundException } from '@nestjs/common'

export interface AuditModuleOptions {
  readonly retentionDays: number
  readonly hashChainEnabled: boolean
}

export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN } =
  new ConfigurableModuleBuilder<AuditModuleOptions>()
    .setClassMethodName('forRoot')
    .build()

@Module({})
export class AuditModule extends ConfigurableModuleClass {}

export const WORKSPACE_REPOSITORY = Symbol('WORKSPACE_REPOSITORY')

export interface WorkspaceRecord {
  readonly id: string
  readonly name: string
  readonly workspaceState: 'active' | 'archived' | 'locked' | 'soft_deleted'
}

export interface WorkspaceRepository {
  findById(id: string): Promise<WorkspaceRecord | null>
}

export function canReadWorkspace(actorWorkspaceId: string, record: WorkspaceRecord): boolean {
  return actorWorkspaceId === record.id && record.workspaceState === 'active'
}

@Injectable()
export class WorkspaceService {
  constructor(@Inject(WORKSPACE_REPOSITORY) private readonly repository: WorkspaceRepository) {}

  async getWorkspace(actorWorkspaceId: string, targetId: string): Promise<WorkspaceRecord> {
    const record = await this.repository.findById(targetId)
    if (!record) throw new NotFoundException('workspace_not_found')
    if (!canReadWorkspace(actorWorkspaceId, record)) throw new ForbiddenException('workspace_unavailable')
    return record
  }
}
```

#### Saf Fastify 5 Altın Kuralları (TypeBox + `$ref` + V8 Monomorphic `decorateRequest` + Hook Yaşam Döngüsü)

| Fastify Hook | Tam Sorumluluk | Buraya KOYMA |
| --- | --- | --- |
| `onRequest` | Request ID, `AsyncLocalStorage` başlatma, rate-limit, IP engelleme | Body okuma (henüz parse edilmedi!) |
| `preParsing` | Sıkıştırma / payload boyut tavanı akış denetimi | İş mantığı / DB çağrısı |
| `preValidation` | Ham girdi normalizasyonu (yalnız gerekirse) | Manuel şema doğrulama (AJV yapar) |
| `preHandler` | Kimlik doğrulama (`JWT`/`DPoP`), RBAC/scope yetki kontrolü | Yanıt serileştirme |
| `onSend` | Güvenlik başlıkları, sıkıştırma, metrik süresi kaydı | İş durumu mutasyonu |

```ts
import fp from 'fastify-plugin'
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox'
import { Type } from '@sinclair/typebox'

declare module 'fastify' {
  interface FastifyRequest {
    actorId: string | null
  }
}

export const ProblemSchema = Type.Object(
  { code: Type.String(), message: Type.String(), requestId: Type.String() },
  { $id: 'ProblemReply' },
)

// Infrastructure plugin: breaks encapsulation intentionally to register shared $ref schemas
// and pre-declare request properties so V8 keeps a single monomorphic hidden class.
export const sharedSchemasPlugin = fp(async (app) => {
  app.addSchema(ProblemSchema)
  app.decorateRequest('actorId', null)
})

const WorkspaceQuerySchema = Type.Object(
  { id: Type.String({ minLength: 1, maxLength: 64 }) },
  { additionalProperties: false },
)

const WorkspaceReplySchema = Type.Object({
  id: Type.String(),
  name: Type.String(),
  workspaceCode: Type.String(),
  workspaceState: Type.Union([Type.Literal('active'), Type.Literal('archived'), Type.Literal('locked')]),
})

// WHY: NOT wrapped in `fp()` so route hooks and local schemas remain strictly encapsulated.
export const workspaceRoutes: FastifyPluginAsyncTypebox = async (app) => {
  app.get(
    '/getWorkspace',
    {
      schema: {
        querystring: WorkspaceQuerySchema,
        // PERF: Compiled fast-json-stringify + automatic stripping of unmodeled internal fields.
        response: {
          200: WorkspaceReplySchema,
          404: Type.Ref(ProblemSchema),
        },
      },
    },
    async (request, reply) => {
      const workspace = await app.workspaceService.findById(request.query.id)
      if (!workspace) {
        return reply.code(404).send({
          code: 'workspace_not_found',
          message: 'Requested workspace does not exist.',
          requestId: request.id,
        })
      }
      return workspace
    },
  )
}
```

---

### 5.5 Rust Edition 2024 & Tauri 2

1. **Edition 2024 Zorunlulukları (MSRV `1.88+`):** `edition = "2024"`, `resolver = "3"`, `let`-chains (`if let Some(a) = x && a.is_valid()` — `1.88+`), `async |x|` (`1.85+`), `impl Trait + use<'a>`, FFI'da **`#[unsafe(no_mangle)]`** + **`unsafe extern "C"`** + `unsafe fn` içinde açık `unsafe { ... }` bloğu.
2. **Typestate & Newtype Pattern:** Kimlikler çıplak `String`/`i64` değil Newtype (`struct JobId(i64)`); kritik yaşam döngüleri (bağlantı, oturum, yayın hattı) geçersiz geçişleri derleme zamanında engelleyen Typestate veya kapalı durum makinesiyle modellenir.
3. **Zero-Copy & Akıllı Sahiplik:** Parametrede `&str`/`&[T]`/`&Path`; koşullu tahsiste `Cow<'_, str>`; değişmez paylaşılan veri için `Arc<str>` / `Box<[T]>`; medya/ağ/RTC (`lacast`, `LaVPN`) sıcak çerçevelerinde **`bytes::Bytes`** (sıfır kopya dilim paylaşımı); bir defalık başlatmada **`std::sync::OnceLock` / `LazyLock`** (`lazy_static` yasak!).
4. **Yapılandırılmış Tokio Eşzamanlılığı & Cancel-Safety Yasası:**
   - Arka plan görevleri **`tokio::task::JoinSet`** + **`tokio_util::sync::CancellationToken`** ile yönetilir; sahipsiz `tokio::spawn` yasaktır.
   - **`tokio::select!` Cancel-Safety:** Yalnızca iptal-güvenli (`rx.recv()`, `cancel.cancelled()`) gelecekler doğrudan `select!` dalına yazılır. `tx.send().await` iptal-güvensizdir — `select!` içinde `tx.reserve().await` veya ayrı görev kullanılır.
   - **Mutex Ayrımı:** Kilidi `.await` ötesine taşımayan kısa bellek korumalarında her zaman **`std::sync::Mutex`** (daha hızlı); `tokio::sync::Mutex` yalnızca kilit altında `.await` zorunlu olan paylaşımlı I/O kaynağında kullanılır.
5. **Gözlemlenebilirlik, Hata & FFI/Tauri 2:**
   - Kütüphanelerde `thiserror` v2 + `code() -> &'static str` + `#[non_exhaustive]` + `#[must_use]`; ikililerde `anyhow`.
   - `println!`/`eprintln!` yerine **`tracing`** (`#[instrument(skip(secret, db))]`).
   - FFI (`extern "C"`): Panik sınırı **asla geçemez** — her C-ABI girişi `std::panic::catch_unwind` ile sarılıp hata kodu döner.
   - Tauri 2: Yüksek frekanslı ilerleme/telemetri akışında global event yerine **`tauri::ipc::Channel<T>`** kullanılır; `on_event.send(...)` hata verirse (WebView kapandıysa) döngü temiz kırılır.

```rust
use std::marker::PhantomData;
use std::sync::Arc;
use thiserror::Error;
use tokio::sync::mpsc;
use tokio_util::sync::CancellationToken;

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct OutputKey(Arc<str>);

impl OutputKey {
    pub fn parse(raw: &str) -> Result<Self, QueueError> {
        if raw.trim().is_empty() {
            return Err(QueueError::InvalidPath);
        }
        Ok(Self(Arc::from(raw)))
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

// Typestate prevents publishing an unverified job at compile time.
pub struct Staged;
pub struct Verified;

pub struct PublishReceipt<State> {
    pub output_key: OutputKey,
    pub sha256_hex: Arc<str>,
    _state: PhantomData<State>,
}

impl PublishReceipt<Staged> {
    #[must_use]
    pub fn mark_verified(self) -> PublishReceipt<Verified> {
        PublishReceipt {
            output_key: self.output_key,
            sha256_hex: self.sha256_hex,
            _state: PhantomData,
        }
    }
}

#[non_exhaustive]
#[derive(Debug, Error)]
pub enum QueueError {
    #[error("storage operation failed: {0}")]
    Storage(#[from] rusqlite::Error),
    #[error("output path must be non-empty valid UTF-8")]
    InvalidPath,
    #[error("background writer channel is closed")]
    WriterClosed,
}

impl QueueError {
    #[must_use]
    pub const fn code(&self) -> &'static str {
        match self {
            Self::Storage(_) => "queue_storage",
            Self::InvalidPath => "invalid_path",
            Self::WriterClosed => "writer_closed",
        }
    }
}

/// Cancel-safe worker loop: both `rx.recv()` and `cancel.cancelled()` are cancel-safe.
pub async fn run_worker_loop<T>(
    mut rx: mpsc::Receiver<T>,
    cancel: CancellationToken,
    mut handle: impl AsyncFnMut(T),
) {
    loop {
        tokio::select! {
            biased;
            () = cancel.cancelled() => break,
            maybe_item = rx.recv() => {
                let Some(item) = maybe_item else { break };
                handle(item).await;
            }
        }
    }
}

#[derive(Debug, serde::Serialize)]
pub struct IpcError {
    pub code: &'static str,
    pub message: String,
}

/// Tauri 2 streaming progress command using `tauri::ipc::Channel` (stops cleanly on drop).
#[tauri::command]
pub async fn stream_job_progress(
    on_event: tauri::ipc::Channel<u8>,
    cancel: tauri::State<'_, CancellationToken>,
) -> Result<(), IpcError> {
    let token = cancel.inner().clone();
    // INVARIANT: Terminates on either app shutdown token or WebView channel drop (no orphan loop).
    tokio::spawn(async move {
        let mut tick = tokio::time::interval(std::time::Duration::from_millis(250));
        loop {
            tokio::select! {
                biased;
                () = token.cancelled() => break,
                _ = tick.tick() => {
                    if on_event.send(100).is_err() {
                        break;
                    }
                }
            }
        }
    });
    Ok(())
}
```

---

### 5.6 Python 3.13 / 3.14 (`uv` + `ruff` + `basedpyright` + `import-linter`)

1. **Modern Tip Sistemi (PEP 585/604/695/698/705/742):**
   - `from __future__ import annotations`, yerleşik generic'ler (`list[str]`, `X | None`), PEP 695 `type Alias[T] = ...` & `def fn[T](...)`.
   - **`@override`** (PEP 698 — alt sınıfta sessiz metot kaymasını yakalar).
   - **`TypeIs[T]`** (PEP 742 — `TypeGuard` yerine çift yönlü sağlam daraltma).
   - **`TypedDict` + `ReadOnly[T]`** (PEP 705) — değişmez sözlük sözleşmeleri; **`NewType`** — sıfır-maliyetli markalı kimlikler (`WorkspaceId = NewType("WorkspaceId", str)`).
   - **`match` / `case` + `typing.assert_never()`:** Ayrıştırılmış union'larda derleme zamanı kapsamlılık denetimi.
2. **Yapılandırılmış Async & Kaynak Güvenliği:**
   - Çıplak `asyncio.gather()` ve sahipsiz `create_task()` yasak → **`async with asyncio.TaskGroup()`** + **`async with asyncio.timeout(5.0)`** + **`except*`** (`ExceptionGroup`).
   - Çoklu kaynak yaşam döngüsünde **`contextlib.ExitStack` / `AsyncExitStack`**.
   - Hata zincirleme zorunlu: **`raise DomainError(...) from exc`** (çıplak `except Exception: pass` kesinlikle yasak!).
3. **ML / Veri (`LIM`) & Süreç Güvenliği:**
   - Çıkarımda (inference) her zaman **`with torch.inference_mode():`** (autograd grafiği + version counter kapalı).
   - Ağırlık/model serileştirmede **`safetensors`** zorunlu; güvenilmez girdide `pickle` veya `torch.load(..., weights_only=False)` **kesinlikle yasak** (RCE vektörü).
   - Büyük akışlarda `itertools.batched()` ve `memoryview`; dış komutlarda yalnızca **`subprocess.run([...], shell=False, check=True, timeout=...)`**.
   - Free-threading (`3.13t`/`3.14t`) hazırlığı: değişebilir modül-düzeyi global cache yasak; `asyncio` içinde bloklayan I/O `asyncio.to_thread()` ile ayrılır.

```python
from __future__ import annotations

import asyncio
import hashlib
import hmac
from abc import ABC, abstractmethod
from dataclasses import dataclass
from enum import StrEnum
from pathlib import Path
from typing import NewType, Protocol, ReadOnly, TypedDict, TypeIs, assert_never, override

from pydantic import BaseModel, ConfigDict, Field

ArtifactId = NewType("ArtifactId", str)


class VerificationState(StrEnum):
    PENDING = "pending"
    VERIFIED = "verified"
    REJECTED = "rejected"


class DigestSummaryDict(TypedDict):
    artifact_id: ReadOnly[ArtifactId]
    sha256_hex: ReadOnly[str]
    size_bytes: ReadOnly[int]


class ArtifactManifestPayload(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    artifact_id: str = Field(min_length=1, max_length=128)
    artifact_path: Path
    sha256_hex: str = Field(pattern=r"^[a-f0-9]{64}$")
    size_bytes: int = Field(ge=0)


@dataclass(frozen=True, slots=True)
class ArtifactDigest:
    artifact_id: ArtifactId
    artifact_path: Path
    sha256_hex: str
    size_bytes: int
    state: VerificationState = VerificationState.PENDING

    @classmethod
    def from_payload(cls, payload: ArtifactManifestPayload) -> ArtifactDigest:
        return cls(
            artifact_id=ArtifactId(payload.artifact_id),
            artifact_path=payload.artifact_path,
            sha256_hex=payload.sha256_hex,
            size_bytes=payload.size_bytes,
        )


def is_verified_hex(value: object) -> TypeIs[str]:
    return isinstance(value, str) and len(value) == 64


def describe_state(state: VerificationState) -> str:
    match state:
        case VerificationState.PENDING:
            return "awaiting_check"
        case VerificationState.VERIFIED:
            return "trusted"
        case VerificationState.REJECTED:
            return "blocked"
        case unreachable:
            assert_never(unreachable)


class VerificationError(RuntimeError):
    """Raised when an artifact cannot be read during checksum verification."""


class DigestVerifier(Protocol):
    async def verify(self, digest: ArtifactDigest) -> bool: ...


class BaseFileVerifier(ABC):
    @abstractmethod
    async def verify(self, digest: ArtifactDigest) -> bool: ...


def _matches_sha256_sync(path: Path, expected_hex: str) -> bool:
    try:
        with path.open("rb") as handle:
            actual_hex = hashlib.file_digest(handle, "sha256").hexdigest()
    except OSError as exc:
        raise VerificationError(f"Unable to hash artifact: {path}") from exc
    return hmac.compare_digest(actual_hex, expected_hex)


class Sha256FileVerifier(BaseFileVerifier):
    @override
    async def verify(self, digest: ArtifactDigest) -> bool:
        return await asyncio.to_thread(_matches_sha256_sync, digest.artifact_path, digest.sha256_hex)


async def verify_batch(
    verifier: DigestVerifier,
    digests: tuple[ArtifactDigest, ...],
    timeout_s: float = 10.0,
) -> list[bool]:
    async with asyncio.timeout(timeout_s), asyncio.TaskGroup() as group:
        tasks = [group.create_task(verifier.verify(item)) for item in digests]
    return [task.result() for task in tasks]
```

---

### 5.7 SCSS-Öncelikli Modern Stil Mimarisi (Dart Sass, Tokenlar, `&-` İsimlendirme & Tailwind 4 Sınırı)

Portföyde ~2.000 `.scss` dosyası (`lafla`: 1.041, `laflex`: 569, `lafon`: 112, `lala`: 68, `full-starter`, `lacast`, `LaTridy`) bulunur. **Birincil stil dili SCSS'tir**; saf `.css` yalnızca derleyicisiz statik çıktı, sıfır-bağımlılıklı yerel araç veya üçüncü-parti paket sınırı gibi teknik zorunluluk olduğunda kullanılır.

1. **Dart Sass Modül Sistemi (`sass-embedded`):** `@use` / `@forward` ve yerleşik `sass:math`, `sass:map`, `sass:color` modülleri kullanılır; çok-tüketicili tasarım sistemi girişlerinde `@use ... with ($config)` tercih edilir. Eski `@import`, global `$değişken` ve kaldırılan `darken()`/`lighten()` **yasaktır**.
2. **Tasarım Tokenları ve Tema:** Çalışma zamanı renk/yüzey/tema değişkenleri SCSS partial içinde **CSS Custom Properties** (`--lx-*`, `--lf-*`), **`oklch(...)`**, **`color-mix(in oklch, ...)`** ve **`light-dark()`** ile tanımlanır (2'den fazla özel marka temasında SCSS `$themes` map + `@each` ile `:root[data-theme='...']` üretilir). Compile-time SCSS `$map` yalnız `z-index` ve breakpoint sabitleri içindir; hardcoded `#hex` + `body.dark` tekrarı yasaktır.
3. **Kaskat, Nesting, `@mixin` ve Tek-Tireli Alt-Öğe (`&-title`):**
   - Kaskat sırası dosya girişinde tek kez `@layer reset, tokens, base, components, utilities;` ile sabitlenir; sıfır `!important` savaşı.
   - İç içe geçme (nesting) en fazla **`3` seviye** ile sınırlıdır; durumlar `[data-state='...']` veya `:has()` ile yazılır; parametrik **`@mixin`** kullanılır, seçici patlaması üreten **`@extend`** yasaktır.
   - **Alt-Öğe İsimlendirme (`&-title`):** Çift alt çizgi BEM (`&__title`) yerine **tek tireli alt-öğe (`&-title`, `&-actions`, `&-footer`)** kullanılır (`.scene-card` -> `.scene-card-title`). Uygulama içi tekil Vue bileşenlerinde `<style lang="scss" scoped>` + `&-` düzeni uygulanır.
4. **RTL Mantıksal Özellikler, `@container` ve Görsel Değişmezler:** Fiziksel `left`/`right`/`margin-left` yerine **`margin-inline`**, **`padding-block`**, **`inset-inline-start`**, **`border-block-end`** kullanılır; bileşen duyarlılığında **`@container`**, animasyonlarda `@media (prefers-reduced-motion: reduce)` zorunludur. **Kucuks Tek Kenarlık Değişmezi:** Yalnızca tek fiziksel kenarlık (`border-block-end`/`inline-start` vb.) çizen kuralda `border-radius` yasaktır.
5. **Tailwind CSS 4 Sınırı:** Yeni projelerde saf SCSS varsayılandır. Mevcut Tailwind 4 kurulu uygulamalarda bileşen ve token SCSS'te kalır; Tailwind yalnızca `@theme` üzerinden aynı `--lx-*` değişkenlerine bağlanan üst sayfa düzeni (`grid`/`flex`/`gap`) içindir (`@apply` yasaktır).

```scss
// styles/tokens/_index.scss
@forward './theme';
@forward './spacing';

// components/_workspace-card.scss
@use 'sass:map';
@use '../tokens' as tok;

@layer reset, tokens, base, components, utilities;

/// Renders a keyboard focus ring aligned with active semantic tokens.
/// @param {Length} $offset [2px] - Outline offset outside the border box.
@mixin focus-ring($offset: 2px) {
  &:focus-visible {
    outline: 2px solid var(--lx-accent);
    outline-offset: $offset;
  }
}

@layer components {
  .workspace-card {
    container-type: inline-size;
    display: grid;
    gap: tok.$space-sm;
    padding-block: 1rem;
    padding-inline: 1.25rem;
    border: 1px solid var(--lx-border);
    border-radius: var(--lx-radius-md);
    background: var(--lx-surface);
    @include focus-ring;

    &-title {
      font-weight: 600;
      overflow-wrap: anywhere;
    }

    &-divider {
      // INVARIANT: Single-sided dividers keep square corners (no border-radius).
      border-block-end: 1px solid var(--lx-border);
    }

    &[data-state='selected'] {
      border-color: var(--lx-accent);
    }

    @container (inline-size >= 36rem) {
      grid-template-columns: minmax(0, 1.5fr) minmax(14rem, 1fr);
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

### 5.8 PowerShell (`.ps1`/`.psm1`), Bash (`.sh`) ve C / C++ / C-ABI FFI

#### PowerShell (547 dosya, 12 proje — Windows PS 5.1 & PS 7 Uyumlu)
- Her betik başında **`Set-StrictMode -Version Latest`** ve **`$ErrorActionPreference = 'Stop'`**.
- Giriş noktalarında **`[CmdletBinding(SupportsShouldProcess)]`** + güçlü tiplenmiş `param(...)`.
- Komut çağırmada **splatting** (`@args`) kullanılır; **`Invoke-Expression` kesinlikle yasaktır** (enjeksiyon vektörü).
- Windows PowerShell 5.1 uyumu gereken ortak betiklerde (`kucuks/scripts/`): `&&`/`||` ve `??` yerine `;` + **`if ($LASTEXITCODE -ne 0) { throw ... }`**; dosya okuma/yazmada açık **`-Encoding UTF8`**.

```powershell
#Requires -Version 5.1
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory)]
    [ValidateNotNullOrEmpty()]
    [string]$TargetAlias
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$sshArgs = @('-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', $TargetAlias, 'true')
if ($PSCmdlet.ShouldProcess($TargetAlias, 'Verify SSH connectivity')) {
    & ssh @sshArgs
    if ($LASTEXITCODE -ne 0) {
        throw "SSH probe failed for target '$TargetAlias' with exit code $LASTEXITCODE."
    }
}
```

#### Shell / Bash (312 dosya, 9 proje)
- İlk satır **`#!/usr/bin/env bash`**, hemen altında **`set -euo pipefail`** ve **`IFS=$'\n\t'`**.
- İstisnasız her değişken açılımı çift tırnaklı (`"$target_path"`), diziler `"${args[@]}"`.
- Geçici dosya/dizinler **`mktemp`** + **`trap cleanup EXIT`** ile sızıntısız temizlenir; tüm `.sh` dosyaları **`shellcheck`** kapısından geçer.

```bash
#!/usr/bin/env bash
set -euo pipefail
IFS=$'\n\t'

work_dir="$(mktemp -d)"
cleanup() {
  rm -rf -- "$work_dir"
}
trap cleanup EXIT

readonly target_file="${1:?usage: verify-checksum.sh <file>}"
sha256sum -- "$target_file" > "$work_dir/digest.txt"
```

#### C / C++ / C-ABI FFI (523 dosya, 6 proje — `LIM`, `lacast`, `LaShifter`, `LaVPN`, `laflex`)
- **Sabit Genişlik & `const`-Doğruluğu:** `<stdint.h>` / `<stddef.h>` (`uint32_t`, `int64_t`, `size_t`); salt-okunur tamponlar her zaman `const uint8_t*` + açık `size_t len` çifti.
- **Sahiplik Simetrisi Yasası:** Belleği hangi taraf/allocator ayırdıysa **yalnızca o taraf** serbest bırakır (`lim_buffer_alloc` ↔ `lim_buffer_free`).
- **Sıfır ABI İstisna/Panik Sızıntısı:** `extern "C"` sınırından C++ exception veya Rust panic **asla** geçmez; tüm fonksiyonlar sabit `int32_t` hata kodu (`0 = OK`) döner.
- **C++20 Modernleştirme:** Ham `new`/`delete` yerine `std::unique_ptr` (RAII), işaretçi+uzunluk yerine **`std::span<const std::byte>`**, Rust→C başlık dosyalarında elle kopyalama yerine **`cbindgen`** tek-kaynak üretimi.

```rust
/// Sums `len` bytes from `ptr` and writes the wrapping 32-bit result to `out_sum`.
///
/// # Safety
/// Caller must guarantee `ptr` is valid for reads of `len` bytes and `out_sum` is
/// non-null, properly aligned, and valid for a single `u32` write.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn lim_core_sum_bytes(ptr: *const u8, len: usize, out_sum: *mut u32) -> i32 {
    if ptr.is_null() || out_sum.is_null() || !out_sum.is_aligned() {
        return -1;
    }
    let result = std::panic::catch_unwind(|| {
        // SAFETY: Non-null checked above; caller upholds readable `len`-byte slice contract.
        let bytes = unsafe { std::slice::from_raw_parts(ptr, len) };
        let sum = bytes.iter().fold(0u32, |acc, &byte| acc.wrapping_add(u32::from(byte)));
        // SAFETY: Non-null and aligned checked above; caller upholds exclusive writable `out_sum`.
        unsafe { out_sum.write(sum) };
    });
    if result.is_ok() { 0 } else { -2 }
}
```

---

### 5.9 Çapraz-Sınır Hata, Merkezi API İstemcisi (`laxios`) ve Gözlemlenebilirlik Sözleşmesi

| Sınır | İç Hata Kaynağı | Dışarıya Çıkan Sözleşme | Sır / Yığın İzi Yasası |
| --- | --- | --- | --- |
| **HTTP (NestJS / Fastify)** | Typed `DomainError` / `Result::Err` | `{ code: 'snake_case', message, requestId }` + doğru HTTP durum kodu | Üretimde ham `stack`, SQL/Mongo hatası veya iç dosya yolu **asla** dönülmez |
| **Tauri 2 IPC (Rust → Vue)** | `thiserror` enum (`err.code()`) | `#[derive(Serialize)] struct IpcError { code: &'static str, message: String }` | `rusqlite` veya OS dahili hata metni UI'a ham dökülmez; `tracing` loguna yazılır |
| **Python CLI / MCP / API** | Domain exception (`from exc`) | Yapılandırılmış JSON hata zarfı + deterministik çıkış kodu (`exit != 0`) | Parola/token/OAuth kimlik bilgisi `stderr`/log'a **asla** yazılmaz |
| **Yapılandırılmış Log (Tüm Yığın)** | Pino / `tracing` / `structlog` | JSON: `ts`, `level`, `service`, `request_id`, `event`, `duration_ms`, `error_code` | `authorization`, `cookie`, `clientSecret`, `token`, `password` otomatik redact |

- **Merkezi Tipli API İstemci Katmanı (`laxios` + OpenAPI):** Web ve masaüstü istemcileri ham `fetch`/`axios` çağrılarını UI bileşenlerine dağıtmaz; tüm endpoint'ler backend OpenAPI/Swagger sözleşmesiyle senkron merkezi `laxios` istemci katmanında (auth refresh, DPoP, `AbortSignal`, retry tek noktada) toplanır.
- **Paketlenmemiş Kaynak Disiplini:** Tüm kaynak kod ve kütüphane geliştirme yüzeyleri okunabilir, paketlenmemiş (`src/`) kaynak olarak tutulur; derlenmiş/paketlenmiş çıktılar (`dist/`, `.cjs` bundle) asla elle düzenlenmez veya kaynak dosya gibi sürüm içine alınmaz.

---

### 5.10 Tüm Dillerde Kesin Kaçınılacaklar (Anti-Pattern Matrisi)

Yeni kodda ve dokunulan dosyalarda aşağıdaki yapılar reddedilir:

| Ekosistem | Kesin Kaçınılacak Yapı | Neden / Risk |
| --- | --- | --- |
| **SCSS / Stil** | `@import`, global `$var`, `darken()`/`lighten()`, `@extend`, `4+` seviye nesting, `!important`, `@apply`, zorunluluk yokken saf `.css`, fiziksel `left`/`right`, tek kenarlıkta `border-radius`, `&__` yerine `&-` uyumsuzluğu | Dart Sass 3.0 kırılımı, seçici şişmesi, RTL kırılması ve tema/kaskat çatışması |
| **TypeScript** | `enum` / `const enum` / `namespace`, `as any` / `as unknown as`, çıplak `string` ID takası, `packages/*` içinde dönüş tipsiz export | `erasableSyntaxOnly` uyumsuzluğu, sessiz çalışma zamanı hataları ve yavaş `.d.ts` üretimi |
| **Node.js / Bun** | `packages/*` içine `Bun.*` sızdırma, temizliksiz açık I/O kaynağı, `cause` olmadan hata yeniden fırlatma, yerinde `.sort()`/`.reverse()`, `JSON.parse(JSON.stringify())` klonlama | Node 24 tüketici çökmesi, FD/dosya kilidi sızıntısı ve sessiz veri mutasyonu |
| **Vue 3 / Pinia** | Options API, `mixins`, gizli `unplugin-auto-import`, çıplak string `inject('...')`, `onWatcherCleanup` olmadan async `watch`, Options Store | Vue 3.6 Vapor Mode uyumsuzluğu, yarış durumları (stale fetch) ve tip kaybı |
| **NestJS 11** | `@Injectable({ scope: Scope.REQUEST })`, doğrulamasız `interface` DTO, controller içinde iş kuralı/DB sorgusu | Her istekte DI ağacı yeniden kurulumu (GC baskısı) ve mass-assignment güvenlik açığı |
| **Fastify 5** | Response şemasız doğrudan DB belgesi dönme, `request` nesnesine sonradan dinamik özellik ekleme, rota eklentisini `fp()` ile sarma | Gizli alan (`passwordHash`) sızıntısı, V8 deoptimization ve kanca sızıntısı |
| **Rust / Tauri 2** | İmkansız durumlara izin veren boolean bayrak çorbası, sahipsiz `tokio::spawn`, global `app.emit` akışı, üretim yolunda `.unwrap()`, `lazy_static`, `catch_unwind` olmadan `extern "C"` | Kapanmayan zombi görevler, üretim paniği ve FFI sınırında tanımsız davranış (UB) |
| **Python 3.13+** | Tiplenmemiş `dict[str, Any]`, eski `Optional`/`List`, çıplak `except Exception: pass`, `shell=True`, güvenilmez girdide `pickle.load` / `weights_only=False` | RCE güvenlik açığı, sessiz yutulan arızalar ve yüksek bellek yükü |
| **MongoDB 8+** | Sınırsız `.skip()`, gereksiz tam hydrated doküman, üretimde `autoIndex: true`, read-modify-write yarışlı yazma, parada JS `Number` float, transaction içinde harici HTTP/mail | `COLLSCAN`, lost-update, kuruş yuvarlama hatası ve kilitli uzun transaction |
| **SQLite 3.51+** | `foreign_keys=OFF` / WAL kapalı varsayılan PRAGMA, `STRICT` olmayan tablo, `BEGIN DEFERRED` yazma, `SELECT` + ayrı `UPDATE` kuyruk yarışı | Referans bütünlüğü kaybı, ani `SQLITE_BUSY` ve çift iş sahiplenme |
| **Shell / FFI** | PowerShell'de `Invoke-Expression` veya PS 5.1'de `&&`/`||`, `$LASTEXITCODE` kontrolsüz çağrı, Bash'te tırnaksız değişken, FFI'da çapraz allocator `free()` | Komut enjeksiyonu, sessiz başarısızlık ve heap bozulması |
| **API & Yorumlar** | UI bileşenlerine dağılmış ham `fetch`/`axios`, ham `err.stack` döndürme, WHAT anlatan yorum, yorum satırında ölü kod, sahipsiz `// TODO`, yorumda sır/kişisel yol | Kırılgan istemci, iç şema ifşası ve çürüyen bağlam gürültüsü |

---

## 6. Veritabanı Mühendisliği: MongoDB 8+ ve SQLite 3.51+

### 6.1 MongoDB 8+ / Mongoose 9+ / Driver 7+ Altın Standartları

1. **Embedding vs Referencing:** Üst sınırı garanti altındaki (`<= 50–100` öğe) ve ebeveynle okunan veriyi **göm**; sınırsız büyüyen ilişkileri (mesajlar, üyeler, denetim kayıtları) **asla** gömme, **referansla**.
2. **ESR Bileşik İndeks Yasası:** Her bileşik indeks **Equality → Sort → Range** sırasındadır. İki ayrı dizi alanı aynı indekse konmaz. Kritik sorgular `.explain('executionStats')` ile `IXSCAN` ve `totalKeysExamined / nReturned <= 2` için doğrulanır.
3. **Deterministik İndeks, TTL & `autoIndex: false`:** Üretimde `autoIndex: false`; tüm indeksler `COLLECTIONS.*` ve `namePersistenceIndexes(schema)` ile belirlenip `db:indexes` komutuyla kurulur. Geçici oturum/token/doğrulama kayıtları mutlaka **TTL indeks (`expireAfterSeconds`)** ile otomatik temizlenir.
4. **İyimser Eşzamanlılık (Optimistic Concurrency Control — OCC) & Finansal Hassasiyet:**
   - Eşzamanlı güncellenebilen belgelerde (kota, bakiye, rol, ayar) lost-update'i önlemek için atomik **`revision` kıyasla-artır** (`findOneAndUpdate({ _id, revision }, { $set: ..., $inc: { revision: 1 } })`) zorunludur.
   - Parasal/muhasebe tutarlarında (`laflow`, ticaret) JS `Number` (IEEE-754 float) **kesinlikle yasaktır** — **BSON `Decimal128`** veya tam sayı alt-birim (`amountMinorUnits`, kuruş/cent) kullanılır.
5. **Aggregation & Change Streams:** Pipeline başında en seçici **`$match`** ve hemen ardından **`$project`** konur; `$lookup` hedef alanında indeks zorunludur. Change Stream tüketicileri `resumeToken` bilgisini kalıcı depolar.
6. **Sıcak Okuma + Keyset Sayfalama + OCC + Kısa Transaction Altın Örneği:**

```ts
import { Types, type ClientSession, type Model } from 'mongoose'

export interface AuditPageCursor {
  readonly createdAtMs: number
  readonly id: string
}

// PERF: Uses ESR index `{ workspaceId: 1, category: 1, createdAt: -1, _id: -1 }`,
// `.lean()` to skip Mongoose hydration, explicit projection, and O(log N) keyset pagination.
export async function listWorkspaceAuditPage(
  model: Model<AuditDocument>,
  workspaceId: Types.ObjectId,
  category: string,
  limitCount: number,
  cursor?: AuditPageCursor,
) {
  const filter: Record<string, unknown> = { workspaceId, category }
  if (cursor) {
    const cursorDate = new Date(cursor.createdAtMs)
    const cursorId = new Types.ObjectId(cursor.id)
    filter.$or = [
      { createdAt: { $lt: cursorDate } },
      { createdAt: cursorDate, _id: { $lt: cursorId } },
    ]
  }

  return model
    .find(filter)
    .select({ _id: 1, actorId: 1, action: 1, createdAt: 1 })
    .sort({ createdAt: -1, _id: -1 })
    .limit(Math.min(limitCount, 100))
    .lean()
    .exec()
}

// INVARIANT: Atomic revision CAS prevents silent lost-updates under concurrent writers.
export async function reserveQuotaOptimistically(
  model: Model<WorkspaceDocument>,
  workspaceId: Types.ObjectId,
  expectedRevision: number,
  deltaBytes: number,
): Promise<boolean> {
  const updated = await model
    .findOneAndUpdate(
      { _id: workspaceId, revision: expectedRevision },
      { $inc: { uploadReservedBytes: deltaBytes, revision: 1 } },
      { new: true, projection: { _id: 1 } },
    )
    .lean()
    .exec()
  return updated !== null
}

// INVARIANT: Never perform external HTTP, mail, or object-storage calls inside withTransaction().
export async function runAtomicTransfer(
  session: ClientSession,
  operation: (activeSession: ClientSession) => Promise<void>,
): Promise<void> {
  await session.withTransaction(async () => {
    await operation(session)
  })
}
```

---

### 6.2 SQLite 3.51+ Altın Standartları (`node:sqlite` & Rust `rusqlite`)

#### 1. Zorunlu Bağlantı Başlatma PRAGMA Profili & Modern SQLite Özellikleri
```sql
PRAGMA journal_mode = WAL;          -- Concurrent readers alongside single writer
PRAGMA foreign_keys = ON;           -- Mandatory per connection (defaults to OFF)
PRAGMA trusted_schema = OFF;        -- Defense-in-depth against schema-based code execution
PRAGMA busy_timeout = 5000;         -- Wait up to 5s before returning SQLITE_BUSY
PRAGMA temp_store = MEMORY;         -- Keep temporary b-trees and sort buffers in RAM
PRAGMA cache_size = -32000;         -- ~32 MiB page cache (-64000 for server workloads)
PRAGMA wal_autocheckpoint = 4000;   -- Batch passive checkpoints to reduce I/O churn
```
- **`PRAGMA synchronous`:** Genel önbellek/masaüstü/web → `NORMAL`; ani elektrik kesintisinde sıfır commit kaybı gereken kuyruk/makbuz defterleri (`LaShifter`) → `FULL` (`// WHY:` ile belgeli).
- **`PRAGMA mmap_size`:** Yalnızca doğrulanmış **SQLite `>= 3.51.3`** üzerinde (`67108864`–`134217728`); eski sistem SQLite'ında çoklu-süreç yazma altında `0`.
- **Modern SQLite 3.45–3.51 Teknikleri:**
  - **`STRICT` Tablolar** (+ uygun küçük KV lookup tablolarında `WITHOUT ROWID`).
  - **Atomik `RETURNING *` ve `UPSERT` (`ON CONFLICT DO UPDATE`):** Kuyruk işi sahiplenme veya ekle-güncelle işlemleri tek gidiş-dönüşte atomik yapılır (`SELECT` + `UPDATE` yarışını bitirir!).
  - **İkili `JSONB` (`3.45+`):** Sık sorgulanan yarı-yapılandırılmış veriler metin JSON yerine `BLOB` sütunda `jsonb(?)` ile saklanır (ayrıştırma maliyeti %50–70 düşer); okunurken `json(col)` veya `jsonb_extract(col, '$.key')` kullanılır.
  - **İndekslenmiş Üretilmiş Sütunlar (`GENERATED ALWAYS AS (...) VIRTUAL/STORED`)** + yerel tam metin aramada **`FTS5`** (`quran-app`, `ladoc`).

```sql
-- Modern SQLite 3.45+ schema with STRICT, binary JSONB, generated column index, and atomic RETURNING
CREATE TABLE jobs (
    id              INTEGER PRIMARY KEY,
    request_key     TEXT UNIQUE,
    output_key      TEXT NOT NULL,
    status          TEXT NOT NULL CHECK (status IN ('queued', 'running', 'succeeded', 'failed')),
    payload_jsonb   BLOB NOT NULL,
    priority        INTEGER GENERATED ALWAYS AS (COALESCE(CAST(json_extract(payload_jsonb, '$.priority') AS INTEGER), 0)) VIRTUAL,
    created_at_ms   INTEGER NOT NULL
) STRICT;

CREATE INDEX idx_jobs_ready ON jobs(status, priority DESC, id ASC);

-- Atomic single-roundtrip job claim (zero race condition between SELECT and UPDATE)
UPDATE jobs
   SET status = 'running'
 WHERE id = (
     SELECT id FROM jobs WHERE status = 'queued' ORDER BY priority DESC, id ASC LIMIT 1
 )
RETURNING id, output_key, json(payload_jsonb) AS payload_json;
```

#### 2. Node.js 24+ `node:sqlite` Altın İstemcisi (Zero-Dependency, True LRU, Safe Cleanup)
```ts
import { DatabaseSync, type StatementSync } from 'node:sqlite'

export class ManagedSqliteClient implements Disposable {
  readonly #db: DatabaseSync
  readonly #statements = new Map<string, StatementSync>()
  #closed = false

  constructor(filePath: string, options: { readonly durableFullSync?: boolean } = {}) {
    this.#db = new DatabaseSync(filePath)
    const syncMode = options.durableFullSync ? 'FULL' : 'NORMAL'
    this.#db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = ${syncMode};
      PRAGMA foreign_keys = ON;
      PRAGMA trusted_schema = OFF;
      PRAGMA busy_timeout = 5000;
      PRAGMA temp_store = MEMORY;
      PRAGMA cache_size = -32000;
      PRAGMA wal_autocheckpoint = 4000;
    `)
  }

  #assertOpen(): void {
    if (this.#closed) throw new Error('ManagedSqliteClient is already closed.')
  }

  prepareCached(sql: string): StatementSync {
    this.#assertOpen()
    const cached = this.#statements.get(sql)
    if (cached) {
      // PERF: Refresh insertion order to maintain true O(1) LRU eviction.
      this.#statements.delete(sql)
      this.#statements.set(sql, cached)
      return cached
    }
    if (this.#statements.size >= 256) {
      const oldest = this.#statements.keys().next().value
      if (oldest !== undefined) this.#statements.delete(oldest)
    }
    const stmt = this.#db.prepare(sql)
    this.#statements.set(sql, stmt)
    return stmt
  }

  writeTransaction<T>(operation: () => T): T {
    this.#assertOpen()
    // INVARIANT: BEGIN IMMEDIATE acquires the write lock up front so busy_timeout
    // applies instead of failing immediately on a read-to-write lock upgrade.
    this.#db.exec('BEGIN IMMEDIATE')
    try {
      const result = operation()
      this.#db.exec('COMMIT')
      return result
    } catch (error) {
      try {
        this.#db.exec('ROLLBACK')
      } catch {
        // WHY: Preserve the original error when SQLite already auto-rolled back.
      }
      throw error
    }
  }

  close(): void {
    if (this.#closed) return
    this.#closed = true
    this.#statements.clear()
    try {
      this.#db.exec('PRAGMA optimize;')
    } catch {
      // WHY: Best-effort planner update must never prevent closing the underlying handle.
    } finally {
      this.#db.close()
    }
  }

  [Symbol.dispose](): void {
    this.close()
  }
}
```

#### 3. Rust `rusqlite` PRAGMA, Fail-Closed `user_version` Göç ve `prepare_cached`
```rust
use rusqlite::{Connection, TransactionBehavior, params};
use std::time::Duration;

const EXPECTED_SCHEMA_VERSION: i64 = 1;

#[derive(Debug, thiserror::Error)]
pub enum StoreOpenError {
    #[error("sqlite failure: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("database schema version {found} is newer than supported version {supported}")]
    SchemaTooNew { found: i64, supported: i64 },
}

/// Opens a hardened SQLite connection and applies fail-closed atomic `user_version` migrations.
pub fn open_hardened_connection(path: &std::path::Path) -> Result<Connection, StoreOpenError> {
    let mut db = Connection::open(path)?;
    db.busy_timeout(Duration::from_secs(5))?;
    db.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         PRAGMA foreign_keys = ON;
         PRAGMA trusted_schema = OFF;
         PRAGMA temp_store = MEMORY;
         PRAGMA cache_size = -32000;
         PRAGMA wal_autocheckpoint = 4000;",
    )?;

    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let current: i64 = tx.pragma_query_value(None, "user_version", |row| row.get(0))?;
    if current > EXPECTED_SCHEMA_VERSION {
        return Err(StoreOpenError::SchemaTooNew {
            found: current,
            supported: EXPECTED_SCHEMA_VERSION,
        });
    }
    if current == 0 {
        tx.execute_batch(
            "CREATE TABLE jobs (
                 id INTEGER PRIMARY KEY,
                 output_key TEXT NOT NULL,
                 status TEXT NOT NULL CHECK (status IN ('queued','running','succeeded','failed')),
                 created_at_ms INTEGER NOT NULL
             ) STRICT;
             CREATE UNIQUE INDEX uq_jobs_active_output
                 ON jobs(output_key) WHERE status IN ('queued','running');
             PRAGMA user_version = 1;",
        )?;
    }
    tx.commit()?;
    Ok(db)
}

pub fn count_active_jobs(db: &Connection) -> Result<i64, rusqlite::Error> {
    // PERF: Reuses compiled SQLite bytecode across repeated polling calls.
    let mut stmt = db.prepare_cached("SELECT COUNT(*) FROM jobs WHERE status IN (?1, ?2)")?;
    stmt.query_row(params!["queued", "running"], |row| row.get(0))
}
```

#### 4. Sıfır-Kesintili Göç (Expand-Contract), Canlı Yedekleme ve WAL Bakımı
- **Expand-Contract:** Alan/sütun değişimi asla tek adımda kırıcı yapılmaz: **1) Expand** (nullable/default ekle, çift yaz/oku) → **2) Backfill** (idempotent parça parça doldur) → **3) Contract** (tüm örnekler geçtikten sonra eskiyi kaldır).
- **Canlı Yedekleme:** WAL aktifken `.sqlite` dosyasını ham `cp`/`Copy-Item` ile kopyalamak **yasaktır**. Her zaman **`VACUUM INTO 'backup.sqlite'`** veya SQLite Online Backup API (sunucuda Litestream) kullanılır.
- **WAL Bakımı:** Uzun açık okuma cursor'ı bırakılmaz; uzun ömürlü süreçlerde 24 saatte bir / düşük trafikte `PRAGMA optimize = 0x10002;` ve gerekirse `PRAGMA wal_checkpoint(RESTART);` çalıştırılır.

---

## 7. Çapraz-Kesen Mühendislik Sütunları (Güvenlik, Konfigürasyon, Dayanıklılık, Sözleşme, a11y/RTL, Gerçek-Zamanlı & AI-Determinizm)

### 7.1 Güvenli Kodlama Standartları (Secure-by-Default)

| Saldırı / Risk Yüzeyi | Zorunlu Kucuks Savunma Kalıbı | Kesin Yasak |
| --- | --- | --- |
| **Yol Geçişi & Zip-Slip** (`LaShifter`, `lafin`, `ladoc`, `LaGuard`) | Kök dizini ve hedef yolu normalize/canonicalize et; hedefin kök içinde olduğunu doğrula: TS `resolved.startsWith(root + path.sep)`, Python `target.resolve().is_relative_to(root.resolve())`, Rust `canonical.strip_prefix(&root)` | `path.join(root, userInput)` sonucunu doğrulamadan okumak/yazmak veya arşiv açmak |
| **SSRF & Dış İstekler** (`full-starter`, `lafla`, `LaGuard`) | İzinli şema (`https:`), DNS çözümlemesi sonrası loopback/RFC1918/link-local (`169.254.169.254`, `::1`, `fc00::/7`) reddi, yönlendirme yeniden doğrulaması, timeout + yanıt bayt tavanı | Kullanıcı URL'sine doğrudan `fetch(url)` atmak |
| **Komut Enjeksiyonu** | Yalnızca argüman dizisi: Node `execFile`/`spawn(..., { shell: false })`, Rust `Command::new(bin).args(...)`, Python `subprocess.run([...], shell=False)`, PS splatting | Güvenilmez girdiyi `exec`, `sh -c`, `shell=True` veya `Invoke-Expression` içine birleştirmek |
| **NoSQL / Prototip / Kütle Atama** | Sınır şemalarında kapalı nesne (`additionalProperties: false`, `extra="forbid"`, `deny_unknown_fields`); Mongo sorgularında tiplenmiş ilkel filtre; güvenilmez anahtar sözlüklerinde `Map` veya `Object.create(null)` | `req.body`'yi doğrudan `model.find(req.body)` veya `Object.assign(target, body)` içine vermek |
| **Kriptografi & Zamanlama** | Sabit-zamanlı karşılaştırma (`crypto.timingSafeEqual`, `hmac.compare_digest`, Rust `subtle::ConstantTimeEq`); parola KDF **Argon2id/scrypt**; şifreleme **AES-256-GCM / ChaCha20-Poly1305** | `===` ile gizli token/HMAC kıyaslamak; güvenlik için MD5/SHA-1; özel kripto yazmak |
| **Serileştirme & Tauri 2 Sınırı** | JSON payload boyut + derinlik tavanı; Python'da `safetensors` & `yaml.safe_load`; Tauri 2 `capabilities/*.json` en az yetki + katı CSP (`script-src 'self'`, sıfır `eval`) | `pickle.loads`, `torch.load(weights_only=False)`, Tauri'de geniş dosya sistemi wildcard izni |

```ts
import { resolve, sep } from 'node:path'

// SECURITY: Enforces exact root or trailing separator to prevent prefix bypass (`/root-evil`).
// For existing paths on disk, also verify `fs.realpathSync()` against real root to block symlink escapes.
export function resolveConfinedPath(rootDir: string, untrustedRelative: string): string {
  const normalizedRoot = resolve(rootDir)
  const candidate = resolve(normalizedRoot, untrustedRelative)
  const isWindows = process.platform === 'win32'
  const lhs = isWindows ? candidate.toLowerCase() : candidate
  const rhs = isWindows ? normalizedRoot.toLowerCase() : normalizedRoot
  if (lhs !== rhs && !lhs.startsWith(rhs + sep)) {
    throw new Error('path_traversal_rejected')
  }
  return candidate
}
```

### 7.2 Yapılandırma ve Sır Yönetimi Standardı

- **Tek Fail-Fast Yapılandırma Sahibi:** İş modülleri içine dağınık `process.env.FOO`, `os.environ["FOO"]` veya `std::env::var("FOO")` yazmak **yasaktır**. Tüm ortam girdileri uygulama açılışında tek bir `config/env` şemasında (TypeBox/Zod/Pydantic/`serde`) doğrulanıp **değişmez (readonly/frozen)** bir config nesnesi olarak DI ile enjekte edilir; eksik/geçersiz anahtarda süreç port açmadan fail-fast durur.
- **Sır İzolasyonu:** `.env.example` gerçek şemayla senkron tutulur ve sıfır gerçek değer içerir. İstemci bundle önekli değişkenlere (`VITE_*`, `PUBLIC_*`) asla gizli anahtar konmaz. Sırlar Git'e, CLI argümanlarına (`argv`), loglara veya crash raporlarına yazılmaz.

### 7.3 Ağ Dayanıklılığı, İdempotency ve Outbox Kalıbı

- **Zorunlu Sınırlar:** Her dış I/O çağrısı **bağlantı + istek zaman aşımı** ve **`AbortSignal`/iptal token'ı** taşır; sınırsız `Promise.all(10_000 items)` yasaktır — her toplu I/O sınırlı eşzamanlılıkla (`Semaphore` / bounded worker pool) yürütülür.
- **Yeniden Deneme (Retry) Yasası:** Yalnızca geçici hatalarda (`429`, `502`/`503`/`504`, ağ kopması) ve **yalnızca idempotent işlemlerde** sınırlı üstel geri çekilme + tam titreşim (**exponential backoff + full jitter**, en fazla 3–5 deneme) uygulanır. `400`/`401`/`403`/`404`/`422` hataları asla retry edilmez.
- **İdempotency-Key & Transactional Outbox:** Ödeme, davet, kaynak oluşturma, webhook ve e-posta gibi yan etkili mutasyonlar istemci `Idempotency-Key` kaydıyla tekilleştirilir. "DB'ye yaz + e-posta/olay/kuyruk gönder" ikilisi yarı-başarısızlık bırakmamak için aynı DB transaction'ında **Outbox tablosuna/koleksiyonuna** yazılıp arka plan işçisiyle dağıtılır.

### 7.4 Sözleşme Evrimi, Paket Yayını ve Bağımlılık Hijyeni

- **Katkısal-Öncelikli (Additive-First) Evrim:** HTTP, WebSocket, Tauri IPC ve DB sözleşmelerinde çalışan alanlar yerinde yeniden adlandırılmaz, silinmez veya tipi daraltılmaz: **yeni opsiyonel alan ekle → çift oku → `@deprecated` + sunset sürümü işaretle → yalnızca major sürümde kaldır**.
- **Paket Yayın Yasası (`packages/*`):** `"type": "module"`, açık `"exports"` haritası (iç dosya sızıntısını engeller), `"sideEffects": false` (CSS varsa `["**/*.css", "**/*.scss"]`), açık `"engines"`, yayınlanan TS paketlerinde `isolatedDeclarations: true` ve `0` `Bun.*` bağımlılığı.
- **Bağımlılık Hijyeni:** Kilit dosyaları (`bun.lock`, `Cargo.lock`, `uv.lock`) uygulama/workspace'te Git'e girer. 10 satırlık yardımcı için dış mikro-paket eklenmez. Rust'ta büyük crate'ler `default-features = false` + yalnızca gereken özelliklerle açılır (`LaShifter` `rusqlite` modeli).

### 7.5 Erişilebilirlik (a11y) ve Çok-Dilli / RTL Mühendisliği

- **Önce Semantik HTML:** Tıklanabilir aksiyon `<button>`, gezinme `<a href>`, iletişim kutusu `<dialog>`/`laflex` modal; `<div>` üzerine `@click` yapıştırmak yasaktır. Form etiketleri Vue 3.5 **`useId()`** ile bağlanır; modal/drawer kapanınca odak tetikleyici öğeye geri döner.
- **Otomatik RTL & Yerelleştirme (`quran-app`, `laflex`, `lafla`):** Tüm yeni CSS mantıksal özellikler (`inline-start`, `inline-end`, `block-start`, `block-end`) kullanır. Ürün UI'ında sabit kodlanmış metin yasaktır; tiplenmiş `i18n` anahtarları (`packages/i18n-contracts`) kullanılır. Tarih, para, sayı ve çoğullama elle birleştirilmez — **`Intl.DateTimeFormat` / `Intl.NumberFormat` / `Intl.RelativeTimeFormat`** kullanılır. Tüm zamanlar depoda **UTC** (epoch ms veya ISO-8601 `Z`), saat dilimi dönüşümü yalnızca sunum sınırında yapılır.

### 7.6 Gerçek-Zamanlı, Medya, Worker ve Sıfır-Tahsis Sıcak Döngü Yasaları (`LaRTC`, `lacast`, `LIM`)

- **Ses / Medya Sıcak İplik Yasası:** `AudioWorklet` `process()` ve Rust gerçek-zamanlı ses/video geri çağrılarında **sıfır heap tahsisi (`new`/`Vec::push`/allocation), sıfır kilit (`Mutex`), sıfır bloklayan I/O ve sıfır loglama** yapılır — önceden ayrılmış halka tampon (ring buffer), scratch pool ve `Acquire`/`Release` atomikler kullanılır.
- **Nesil Çitleme (Generation Fencing):** Yeniden bağlanma, cihaz değişimi veya oda geçişi içeren async medya/ağ denetleyicilerinde monotonik `generationId` tutulur; eski nesle ait geç dönen async yanıtlar sessizce atılır (hayalet durum bozulmasını önler).
- **Sahiplik Transferi & Açık Temizlik:** WebWorker'lar arası büyük çerçeveler kopyalanmaz, `postMessage(frame, [frame.buffer])` ile transfer edilir; `VideoFrame`, `MediaStreamTrack`, WebGPU texture/buffer ve `AudioContext` kaynakları `finally` / `onWatcherCleanup` / `Drop` içinde açıkça `.close()` / `.stop()` edilir.

### 7.7 AI-Ajan Dostu Kod Tabanı Mühendisliği (AI-Native Determinism)

Tüm Kucuks depolarında insan mühendisler ile AI ajanların sıfır halüsinasyon ve sıfır regresyonla çalışması için:
1. **Sıfır Gizli Sihir:** Açık importlar (`unplugin-auto-import` yok), açık dönüş tipleri (`isolatedDeclarations`), tek gerçek sözleşme kaynağı (elle senkronlanan ikiz DTO yok).
2. **Üretilen Kod İşareti:** Otomatik üretilen her dosya ilk satırda `// GENERATED BY <script> — DO NOT EDIT MANUALLY` taşır ve yeniden üretim komutu `package.json`/`justfile` içinde tekil tanımlıdır.
3. **Kapsamlı Eşleme Yasası:** Domain enum/union switch'lerinde sessiz `default: return null` veya Rust `_ => {}` yutucusu yasaktır — yeni varyant eklendiğinde derleyici eksik tüm dalları kırmızı yakmalıdır (`never` / `assert_never` / Rust exhaustive `match`).
4. **Yük Taşıyan Yorum İşaretleri:** Kırılgan sıralama, güvenlik veya kilit değişmezleri mutlaka `INVARIANT:` / `SECURITY:` / `WHY:` ile işaretlenir ki bir insan veya AI ajan "kod temizliği" yaparken yük taşıyan bir korumayı silmesin.

---

## 8. Performans Mühendisliği, Referans Bütçeler ve Profilleme Playbook'u

> [!IMPORTANT]
> **Ölçüm Yasası (`KUCUKS-TEST 1.0.1`):** Aşağıdaki sayılar yalnızca **başlangıç tasarım bütçeleridir**. Bir projede fiilen ölçülmemiş her hedef raporda **`TARGET_NOT_MEASURED`** olarak kalır; asla ölçülmüş gibi sunulmaz. Kabul için veri boyutu, yük, donanım, warmup, tekrar sayısı ve **p50 / p95 / p99** kaydedilir.

### 8.1 Referans Başlangıç Bütçeleri (Starting SLO Targets)

| Katman / İşlem | Hedef Başlangıç Bütçesi | Kırmızı Alarm (Regresyon Sınırı) |
| --- | --- | --- |
| **Node.js / Fastify Event-Loop Gecikmesi** | p99 `< 15 ms` | `> 50 ms` (senkron blokaj araması zorunlu) |
| **API İndeksli Tekil Okuma (Mongo/SQLite)** | p95 `< 30 ms` (lokal/LAN) | `> 100 ms` veya `COLLSCAN` |
| **API Yazma + Kısa Transaction** | p95 `< 80 ms` | `> 250 ms` veya lock contention / retry fırtınası |
| **Vue Web İlk Giriş JS (gzip)** | `< 180 KiB` (uygulama kabuğu) | `> 350 KiB` (route/vendor code-split zorunlu) |
| **Vue Etkileşim / Kaydırma Kare Bütçesi** | `<= 16.6 ms` (60 Hz) / `<= 8.3 ms` (120 Hz) | Uzun görev (`Long Task`) `> 50 ms` |
| **SQLite Tek Yazma Transaction Süresi** | p95 `< 10 ms` (toplu yazma: 500–2000 satır/tx) | `> 50 ms` veya WAL dosyası `> 128 MiB` |
| **MongoDB İndeks Seçiciliği & Belge Boyutu** | `keysExamined / nReturned <= 2`, belge `< 1 MiB` | `COLLSCAN` veya büyüyen sınırsız dizi |

### 8.2 Önce Ölç, Sonra Optimize Et — Dil Bazlı Profilleme Playbook'u

| Runtime | 1. Teşhis Aracı | 2. Derin Profilleyici | Hedef Sıcak Yol & Derleme Profili |
| --- | --- | --- | --- |
| **Node.js / Fastify** | `autocannon` / `oha` + `perf_hooks.monitorEventLoopDelay()` | `node --cpu-prof` / `--heap-prof` / `clinic flame` | `schema.response`, `decorateRequest`, stream `pipeline()`, bounded LRU, CPU işleri `worker_threads`/Rust |
| **Vue / Vite 8** | Chrome DevTools Performance + Lighthouse | `rollup-plugin-visualizer` + Vue DevTools Timeline | `shallowRef` + virtualizer + `v-memo` + lazy routes + Vue 3.6 `<script setup vapor>` |
| **Rust** | `cargo bench` (`divan` / `criterion`) | `cargo flamegraph` + `dhat` (heap tahsis profili) | `dev` (bağımlılıklar `opt-level = 2`), `release` (`lto = "thin"`, `codegen-units = 1`), `dist` (`lto = "fat"`, `strip = "symbols"`, `panic = "abort"`) |
| **Python** | `pytest-benchmark` / `cProfile` | `py-spy` / `scalene` / `torch.profiler` | `slots=True`, `torch.inference_mode()`, vektörizasyon, `itertools.batched`, sıcak döngü → Rust/PyO3 |
| **MongoDB** | `.explain('executionStats')` | MongoDB Slow Query Profiler (`> 50 ms`) | ESR bileşik indeks + `.lean()` + projection + keyset pagination + OCC + `bulkWrite` |
| **SQLite** | `EXPLAIN QUERY PLAN` | `sqlite3_analyzer` + `PRAGMA wal_checkpoint(PASSIVE)` | `WAL` + `BEGIN IMMEDIATE` + `prepare_cached` + `RETURNING` + `JSONB` + tek-yazıcı kuyruğu |

---

## 9. Kod Yorumlama ve Dokümantasyon Nihai Tekniği

### 9.1 Temel Felsefe, Yorum Dil Önceliği ve Gizli Veri Yasağı

İyi yazılmış kod **ne** yaptığını tipler ve isimlerle anlatır. Yorum yalnızca derleyicinin ve isimlerin taşıyamadığı **neden, değişmez, güvenlik kanıtı ve dış sözleşmeyi** taşır.

- **Yorum ve Dokümantasyon Dil Önceliği Yasası (Proje Önceliği → Kucuks Varsayılanı):**
  1. **Proje Varsayılanı Önceliklidir:** İlgili projede yerleşik olarak kullanılan veya yerel `AGENTS.md` içinde tanımlı bir yorum/dokümantasyon dili varsa **o projenin varsayılanı** uygulanır; mevcut tutarlı bir projenin yorumları sırf bu standart için topluca başka dile çevrilmez.
  2. **Kucuks Merkez Varsayılanı (Fallback):** Projede açık bir dil tercihi tanımlı değilse `kucuks` üzerindeki varsayılan kural devreye girer: tüm kaynak kod içi satır yorumları ve public doc-comment'ler (`src/`, `crates/`, `packages/`, `lim_*`, `.sql`, `.css`, `.ps1`, `.sh`, `.h`) **Kanonik Teknik İngilizce**, iç mühendislik belgeleri (`.read/`, `ADR`, `kucuks/docs/`, `kucuks/standards/`) **Türkçe** yazılır (kod tanımlayıcıları her durumda kanonik alan İngilizcesidir).
  3. **Sıfır Karışım Yasası:** Aktif dil tercihi ne olursa olsun **aynı kaynak dosya içinde Türkçe ve İngilizce yorum asla karıştırılmaz**.
- **Sıfır Gizli Veri Yasası:** Yorumlara veya doc örneklerine gerçek token, iç IP adresi, üretim e-postası, parola, kişisel kullanıcı yolu (`C:/Users/...`) veya müşteri verisi **asla** yazılmaz (yalnızca sentetik `example.com` / `ws_demo_01`).
- **Anti-Slop & Kısalık Disiplini (`la-writing HARD`):**
  1. Kod yorumları ve doc-comment'lerde dolgu sıfatlar, yardımcı fiil şişirmesi (`seamlessly`, `robust`, `ensures that`, `leverages`, `comprehensive`, `kusursuz`, `sağlamak`, `gerçekleştirmek`), uydurma sayısal iddialar ve yapay sohbet tonu (`real talk`, `let's be honest`) yasaktır.
  2. Satır içi yorumlar `1–2` somut satırda tutulur; kaynak dosya içinde dekoratif ASCII ayırıcı afişler (`// ============`, `// ------------`) ve çok paragraflı anlatılar yasaktır.
  3. Korunan direktifler (`SAFETY:`, `INVARIANT:`, `SPDX-License-Identifier`, `noqa`, `eslint-disable`, `oxlint-disable`, `@ts-expect-error`, `clippy::`, `kucuks-doc:allow-synthetic`) refactor veya yorum temizliği sırasında asla sessizce silinmez veya gevşetilmez.

### 9.2 7 Katmanlı Yorum Karar Matrisi

| Durum | Karar | Gerekçe |
| --- | --- | --- |
| **1. Kodu tekrar eden anlatım** (`// Increment counter by 1`) | **YAZMA / SİL** | Sıfır bilgi; ilk çürüyen gürültüdür. |
| **2. Karmaşık ifadeyi açıklama ihtiyacı** | **YORUM YAZMA → REFACTOR ET** | Açıklayıcı isim (`isWithinGraceWindow`) veya saf yardımcıya çıkar. |
| **3. Yorum satırına alınmış eski kod** | **DERHAL SİL** | Tarihçe Git'in işidir. |
| **4. Yazar / tarih / bilet günlüğü** (`// Fixed by Ali 2026-05`) | **YAZMA / SİL** | `git blame` ve commit geçmişi tek kaynaktır. |
| **5. Sürpriz iş kuralı, dış sistem tuhaflığı, sıralama/kilit şartı** | **ZORUNLU (`WHY:` / `INVARIANT:`)** | Kodu "iyileştirmeye" kalkan ilk kişi bunu bilmezse regresyon üretir. |
| **6. `unsafe`, tip zorlama (`as`), güvenlik sınırı, ölçülü perf ödünleşimi** | **ZORUNLU (`SAFETY:` / `SECURITY:` / `PERF:`)** | Bilinçli risk denetlenebilir olmalıdır. |
| **7. Public API / paket export / composable / şema kısıtı** | **ZORUNLU (TSDoc / Rustdoc / Google Docstring / SQL)** | IDE sözleşmesi, otomatik API belgesi ve çalıştırılabilir doctest. |

### 9.3 Standart Yapılandırılmış Etiket Protokolü

| Etiket | Kullanım Amacı |
| --- | --- |
| `WHY:` | Sezgisel olmayan tasarım kararı, protokol kısıtı veya dış sistem davranışı. |
| `INVARIANT:` | Refactor sırasında **asla bozulmaması gereken** durum, sıralama veya kilit değişmezi. |
| `SAFETY:` | Rust `unsafe` blokları, FFI sınırları veya zorunlu TS tip daraltmaları için güvenlik kanıtı. |
| `SECURITY:` | Yetki sınırı, zamanlama saldırısı önlemi (constant-time), enjeksiyon veya sır redaction gerekçesi. |
| `PERF:` | Görünüşte karmaşık olan kodun ölçülü performans nedeni (`shallowRef`, `prepare_cached`, zero-copy). |
| `COMPAT:` | Belirli bir OS, tarayıcı, Tauri veya üst bağımlılık hatası için geçici çözüm (**kaldırma koşuluyla birlikte**). |
| `FIXME(ISS-*):` | `.read/40-development/known-issues.md` (`KUCUKS-MEMORY 1.0.0`) içindeki açık kusur kaydına bağlı bilinen geçici kusur. |
| `TODO(owner\|#ref\|until):` | Çıplak `// TODO: fix` **yasaktır**. Sahip, referans ve somut kapanış koşulu zorunludur. |

### 9.4 Dil Bazlı Altın Doc-Comment Örnekleri (Tüm 6 Ekosistem)

**1) TypeScript (TSDoc — tipi tekrar etme, sözleşme ve hata koşulunu yaz):**
```ts
/**
 * Computes a deterministic, driver-independent MongoDB index name.
 *
 * @remarks
 * Truncates the human-readable prefix to 100 chars and appends a 12-char SHA-256
 * digest of canonical keys + behavioral options so index renames never collide.
 *
 * @throws {Error} When `collection` is empty or violates snake_case naming.
 */
export function persistenceIndexName(
  collection: string,
  key: Record<string, unknown>,
  options: object = {},
): string { /* ... */ }
```

**2) Vue 3.5+/3.6 SFC (Props, Model & Slots TSDoc):**
```vue
<script setup lang="ts">
export interface WorkspaceQuotaBarProps {
  /** Reserved storage currently held by active uploads, in bytes. */
  reservedBytes: number
  /** Hard workspace storage ceiling, in bytes. Must be > 0. */
  quotaBytes: number
}

const { reservedBytes, quotaBytes } = defineProps<WorkspaceQuotaBarProps>()
defineSlots<{
  /** Optional trailing action button rendered next to the usage percentage. */
  actions?: () => unknown
}>()
</script>
```

**3) Rust (Rustdoc — `# Errors`, `# Safety` ve çalıştırılabilir doctest):**
```rust
/// Reserves an output path inside the durable SQLite queue.
///
/// # Errors
/// Returns [`QueueError::TargetReserved`] if another queued or running job already
/// claims `output_key`, or [`QueueError::Storage`] on SQLite I/O failure.
///
/// # Examples
/// ```no_run
/// # use std::path::Path;
/// # use job_queue::Queue;
/// let queue = Queue::open(Path::new("jobs.sqlite3"))?;
/// # Ok::<(), job_queue::QueueError>(())
/// ```
pub fn reserve_output(&self, output_key: &str) -> Result<i64, QueueError> { /* ... */ }
```

**4) Python (Google Docstring — tip imzasını tekrar etme):**
```python
def verify_artifact_checksum(artifact_path: Path, expected_sha256: str) -> bool:
    """Verifies a local file against its expected hexadecimal SHA-256 digest.

    Streams the file in 1 MiB chunks to bound peak memory on multi-gigabyte models.

    Args:
        artifact_path: Local path to the immutable artifact file.
        expected_sha256: Lowercase 64-character hex digest from the release manifest.

    Returns:
        True when the computed digest matches using constant-time comparison.

    Raises:
        FileNotFoundError: If `artifact_path` does not exist on disk.
    """
```

**5) SQL Şema & Kısmi İndeks Yorumu:**
```sql
-- INVARIANT: Only one active job may reserve a destination path at a time;
-- completed/failed rows stay archived for audit without blocking re-runs.
CREATE UNIQUE INDEX uq_jobs_active_output
    ON jobs(output_key)
    WHERE status IN ('queued', 'running', 'publishing');
```

**6) SCSS (SassDoc `///` — CSS çıktısına asla sızmaz; `/* ... */` blok yorumu yerine):**
```scss
/// Applies a focus-visible outline using semantic Laflex tokens.
/// @param {Length} $offset [2px] - Offset distance from the element border.
/// @example scss
///   .lx-btn { @include focus-ring(3px); }
@mixin focus-ring($offset: 2px) {
  &:focus-visible {
    outline: 2px solid var(--lx-accent);
    outline-offset: $offset;
  }
}
```

### 9.5 Yorum Çürümesini Önleme (Anti-Rot), PR/İnceleme Yorumları ve Kompakt ADR Şablonu

- **PR & AI Kuralı:** Bir kod değişikliği mevcut bir `WHY:`/`INVARIANT:` yorumunu geçersiz kılıyorsa **eski yorumu güncellememek P1 inceleme kusuru** sayılır.
- **PR Açıklaması & Kod İnceleme Yorumu (`la-writing HARD`):** PR açıklamaları en fazla 3 somut bölümden oluşur (`Change & Cause`, `Risk & Trade-Off`, `Proof` — `KUCUKS-TEST 1.0.1` katmanlarıyla). İnceleme yorumları övgü/dolgu açılışı yapmadan doğrudan hüküm ve konumla başlar (`Blocking (src/orders.ts:44):` veya `Nit:`), arıza senaryosunu tek cümlede belirtip somut düzeltmeyi verir.
- **3 Satır Kuralı:** Bir gerekçe 3–5 satırı aşan mimari ödünleşimler içeriyorsa kod içine paragraf yazılmaz; `KUCUKS-DOC 1.0.0` ADR sözleşmesine göre `.read/30-decisions/ADR-NNNN-<slug>.md` açılır (1. satır YAML frontmatter + kanonik başlıklar) ve koda tek satır `// WHY: See .read/30-decisions/ADR-0014-single-writer-sqlite.md` bağlanır.

```markdown
---
id: "ADR-0014"
status: "accepted"
date: "YYYY-MM-DD"
owner: "<modül/ekip>"
---
# ADR-0014: <Kısa Karar Başlığı>

## Bağlam
<Çözülen teknik veya iş problemi, 3-5 satır>

## Karar
<Seçilen somut mimari/araç ve sınırları>

## Değerlendirilen Alternatifler
- **Alternatif A:** <Neden elendi>
- **Alternatif B:** <Neden elendi>

## Sonuçlar
- **Kazançlar / Ödünleşimler:** <Somut etki>
- **Yeniden Değerlendirme Tetikleyicisi:** <Hangi ölçek/sürümde tekrar açılır>
```

---

## 10. Kanonik Yapılandırma Şablonları, Sınır Kapıları ve İki Bölgeli Ratchet

### 10.1 Kanonik TypeScript 6.0+ Profilleri (5 Net Profil)

**1) `tsconfig.base.json` (Bundler / Vite / Rolldown / tsup Tabanı):**
```json
{
  "$schema": "https://json.schemastore.org/tsconfig",
  "compilerOptions": {
    "target": "ES2025",
    "lib": ["ES2025", "ESNext.Disposable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "erasableSyntaxOnly": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "types": ["node"]
  }
}
```

**2) `tsconfig.node.json` (Node.js 24+ Native TS / Saf Fastify 5 / CLI):**
```json
{
  "extends": "./tsconfig.base.json",
  "compilerOptions": {
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "allowImportingTsExtensions": true,
    "noEmit": true
  }
}
```

**3) `tsconfig.package.json` (Yayınlanan `packages/*` — Rolldown/Oxc Hızlı `.d.ts`):**
```json
{
  "extends": "./tsconfig.base.json",
  "compilerOptions": {
    "isolatedDeclarations": true,
    "declaration": true,
    "declarationMap": true,
    "rootDir": "./src",
    "outDir": "./dist"
  }
}
```

**4) `tsconfig.vue.json` (Vue 3.5+/3.6 + Vite 8):**
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "lib": ["ES2025", "ESNext.Disposable", "DOM", "DOM.Iterable"],
    "jsx": "preserve",
    "noEmit": true,
    "types": ["vite/client"],
    "paths": { "@/*": ["./src/*"] }
  }
}
```

**5) `tsconfig.nest.json` (Yalnızca NestJS 11 Decorator API'leri):**
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "erasableSyntaxOnly": false,
    "verbatimModuleSyntax": false,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "strictPropertyInitialization": false,
    "rootDir": "./src",
    "outDir": "./dist",
    "types": ["node", "jest"],
    "paths": { "@/*": ["./src/*"] }
  }
}
```

### 10.2 Kanonik `.oxlintrc.json` (Doğrulanmış Oxlint 1.x + Nuxt/NestJS Uyumlu)
```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["eslint", "typescript", "unicorn", "oxc", "vue", "import"],
  "rules": {
    "no-explicit-any": "error",
    "no-unused-vars": "error",
    "no-console": "warn",
    "eqeqeq": "error",
    "import/no-cycle": "error",
    "typescript/consistent-type-imports": "error",
    "typescript/no-non-null-assertion": "error",
    "unicorn/filename-case": ["error", { "case": "kebabCase" }]
  },
  "overrides": [
    {
      "files": ["**/*.vue"],
      "rules": {
        "unicorn/filename-case": ["error", { "case": "pascalCase" }]
      }
    },
    {
      "files": ["**/pages/**/*.vue", "**/layouts/**/*.vue"],
      "rules": {
        "unicorn/filename-case": "off"
      }
    },
    {
      "files": ["apps/api/src/**/*.ts"],
      "rules": {
        "typescript/consistent-type-imports": "off"
      }
    }
  ],
  "ignorePatterns": ["**/dist/**", "**/coverage/**", "**/generated/**", "**/target/**"]
}
```

### 10.3 Kanonik Rust Workspace (`Cargo.toml` + `clippy.toml`)
```toml
# Cargo.toml
[workspace]
resolver = "3"

[workspace.package]
edition = "2024"
rust-version = "1.88"

[workspace.lints.rust]
unsafe_code = "warn"
missing_debug_implementations = "warn"

[workspace.lints.clippy]
all = { level = "deny", priority = -1 }
pedantic = { level = "warn", priority = -1 }
unwrap_used = "deny"
expect_used = "deny"
redundant_clone = "deny"
undocumented_unsafe_blocks = "deny"
dbg_macro = "deny"
todo = "deny"

[profile.dev.package."*"]
opt-level = 2

[profile.release]
opt-level = 3
lto = "thin"
codegen-units = 1
strip = "symbols"

[profile.dist]
inherits = "release"
lto = "fat"
panic = "abort"
```
```toml
# clippy.toml
allow-unwrap-in-tests = true
allow-expect-in-tests = true
```

### 10.4 Kanonik Python `pyproject.toml` (Ruff + BasedPyright + Import-Linter)
```toml
[project]
requires-python = ">=3.13"

[tool.ruff]
target-version = "py313"
line-length = 100

[tool.ruff.lint]
select = ["E", "F", "W", "I", "UP", "B", "SIM", "N", "PTH", "RUF", "PERF", "D", "S"]
ignore = ["D100", "D104", "D107"]

[tool.ruff.lint.pydocstyle]
convention = "google"

[tool.ruff.lint.per-file-ignores]
"tests/**" = ["D", "S101"]

[tool.basedpyright]
pythonVersion = "3.13"
typeCheckingMode = "strict"

[tool.importlinter]
root_package = "my_platform"

[[tool.importlinter.contracts]]
name = "Domain pillars stay independent"
type = "independence"
modules = ["my_platform.audio", "my_platform.vision"]
```

### 10.5 Kanonik TS Mimari Sınır Denetimi (`.dependency-cruiser.cjs`)
```js
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'api-core-must-not-import-modules',
      severity: 'error',
      from: { path: '^apps/api/src/core/' },
      to: { path: '^apps/api/src/modules/' },
    },
    {
      name: 'web-shared-must-not-import-domains-or-products',
      severity: 'error',
      from: { path: '^apps/web/src/(shared|platform)/' },
      to: { path: '^apps/web/src/(domains|products|backoffice|app)/' },
    },
    {
      name: 'no-cross-app-imports',
      severity: 'error',
      from: { path: '^apps/([^/]+)/' },
      to: { path: '^apps/[^/]+/', pathNot: '^apps/$1/' },
    },
  ],
}
```

### 10.6 İki Bölgeli Yönetişim ve Sıralı CI Kapı Matrisi

| Bölge | Kapsam | Zorunluluk |
| --- | --- | --- |
| **Bölge 1 — Yeni & Aktif Sınır (Strict)** | Tüm yeni projeler, yeni modüller/paketler ve dokunulan yeni dosyalar | `%100` `KUCUKS-ENG 1.2.0` uyumu |
| **Bölge 2 — Miras / Çalışan Projeler (Monotonic Ratchet)** | Mevcut büyük çalışan kod tabanları (`lala`, `laflow`, `lafon`, `lacast`, eski `laflex` parçaları) | Büyük yeniden yazım yasak; borç baseline'a kilitlenir ve **yalnızca azalabilir** |

**CI Kapı Sırası (`KUCUKS-TEST 1.0.1` ile tam uyumlu — typecheck ayrı kapıdır):**

| Yığın | 1. Biçim & Lint | 2. Ayrı Tip / Derleme Kapısı | 3. Sınır & Güvenlik Kapısı | 4. Davranış & Sözleşme Testi |
| --- | --- | --- | --- | --- |
| **TS / JS / Fastify / NestJS** | `oxlint` + `prettier --check` | `tsc --noEmit` | `dependency-cruiser` / `audit:boundaries` + secret scan | Vitest / Jest unit + gerçek integration |
| **Vue 3.5+/3.6 & CSS** | `oxlint` + `prettier --check` | `vue-tsc --noEmit` | Katman DAG + Laflex-first + RTL/a11y | Vitest component + Playwright E2E/axe |
| **Rust** | `cargo fmt --all -- --check` + `cargo clippy --all-targets --all-features -- -D warnings` | `cargo check --workspace` | Cargo crate DAG + `cargo deny` / `audit` | `cargo test --workspace` (doctest dahil) |
| **Python** | `uv run ruff format --check` + `uv run ruff check` | `uv run basedpyright` | `uv run lint-imports` + Ruff `S` (Bandit) | `uv run pytest` |
| **PowerShell / Bash** | `Invoke-ScriptAnalyzer` / `shellcheck` | PS parser / `bash -n` | Sır & komut-enjeksiyon denetimi | Pester / Bats / gerçek smoke |

### 10.7 15 Maddelik İnsan & AI Ajan Ön-Kontrol Listesi (Pre-Flight Checklist)

1. Doğru arketip ve mimari derinlik seçildi mi (aşırı mühendislik veya düz yığın yok)?
2. Yeni klasör/dosya adı kanonik kasa, tekil/çoğul uyumu ve torba-yasak kuralına uyuyor mu?
3. Bağımlılık yönü tek yönlü mü (`core ↛ modules`, `shared ↛ domains`, `apps/web ↛ apps/api`, 0 döngü)?
4. Aktif dosya/sembol adında `-v2`, sprint/bilet kodu veya `I`-öneki var mı? (0 olmalı)
5. Fiziksel büyüklüklerde birim eki (`_ms`, `_bytes`, `_count`, `_pct`) ve kesin fiil sözlüğü uygulandı mı?
6. Dış sınır girdileri `unknown` → kapalı şema doğrulamasından geçti mi; çekirdekte `any`, `as` hilesi veya sessiz `_`/`default` yutucusu yok mu?
7. Yapılandırma tek fail-fast config sahibinden mi okunuyor; dağınık `process.env`/`os.environ`/`std::env::var` veya sızan sır yok mu?
8. Yol geçişi, SSRF, komut enjeksiyonu, zamanlama-güvenli kıyaslama ve serileştirme sınırları korundu mu?
9. Dış I/O çağrılarında timeout, `AbortSignal`, sınırlı eşzamanlılık ve (yan etkili mutasyonlarda) `Idempotency-Key` / Outbox var mı?
10. Vue kodunda `<script setup lang="ts">`, açık importlar, `shallowRef`, `useTemplateRef`, `useId`, `onWatcherCleanup`, `effectScope`, Laflex-first ve mantıksal CSS (RTL-hazır) uygulandı mı?
11. Fastify rotalarında `$ref` + `response` şeması (2xx + 4xx) + `decorateRequest`; NestJS'te singleton provider (`Scope.REQUEST` yok) + ince controller + saf policy + mapper var mı?
12. MongoDB sorgularında `.lean()` + projection + ESR indeks + OCC (`revision`) + `Decimal128` (para); SQLite'ta `STRICT` + zorunlu PRAGMA + `BEGIN IMMEDIATE` + `RETURNING` var mı?
13. Rust kodunda üretim `.unwrap()`/`.expect()` sıfır, `select!` cancel-safe, bloklayan I/O Tokio worker dışında, FFI `catch_unwind` ve Tauri `Channel` uyumlu mu?
14. Python kodunda `slots=True`, `StrEnum`, `match/assert_never`, `TaskGroup`/`timeout()`, `safetensors`, `shell=False`; PowerShell/Bash'te `StrictMode`/`set -euo pipefail` uyumlu mu?
15. Satır-içi yorumlar yalnızca `WHY:`/`INVARIANT:`/`SAFETY:`/`SECURITY:`/`PERF:`/`COMPAT:` taşıyor, 0 sır içeriyor, aktif proje diline (tercih yoksa Kucuks varsayılanına) tek dilde uyuyor ve `typecheck` + `lint` + sınır + `KUCUKS-TEST 1.0.1` kapıları tamamlandı mı?

---

## 11. Kucuks Portföyü Somut İyileştirme Yol Haritası

| Öncelik | Proje(ler) | Tespit Edilen Somut Borç | Sıfır-Kesintili Aksiyon |
| --- | --- | --- | --- |
| **P0** | `full-starter` | `.oxlintrc.json` global `no-explicit-any: off`; API `tsconfig` `noUncheckedIndexedAccess`/`exactOptionalPropertyTypes` eksik; Web `tsconfig` `scripthost` & `allowJs: true`; `workspace.schema.ts` + `mongo-connection.module.ts` çift `toJSON`; `WorkspacesController` tekil/çoğul kayması | İlk önce `full-starter`'ı `%100` `KUCUKS-ENG 1.2.0` altın şablonuna yükselt — türeyen her yeni proje doğuştan kusursuz olur |
| **P1** | `ladoc`, `LaShifter` | `ladoc` `sqlite-repository.mjs`'de `PRAGMA foreign_keys = ON` ve `trusted_schema = OFF` eksik; `LaShifter` SQLite tabloları `STRICT` değil | PRAGMA profilini güncelle; yeni tablo/göçlerde `STRICT` + `RETURNING` ekle; `LaShifter` `synchronous = FULL` seçimini `// WHY:` ile belgele |
| **P1** | `laflex` | `tsconfig.json` içinde `"noImplicitAny": false` + `"allowJs": true` | Zone 2 ratchet ile `noImplicitAny: true` ve `allowJs: false` geçişini kapat |
| **P2** | `lala`, `laflow`, `lafon` | Eski 16-klasör API + 21-klasör Web düzeni + `unplugin-auto-import` + `lala` `laops-security-primitives/src/` içinde `.d.ts` artıkları | `src/` derleme artıklarını temizle; yeni modülleri `app/core/modules/shared` ve açık importlarla aç |
| **P2** | `LaGuard`, `LaRTC` | Aktif dosya adlarında `-v2` (`file-inspection-v2.ts`) ve `r505-` (`r505-screen-profile.ts`) | Sonraki kırıcı olmayan refactor döngüsünde semantik yetenek adlarına geçir |
| **P2** | `LaVPN` | Düz `apps/native/src/*.vue` yığını | Profil 1 (`app/`, `platform/`, `features/`, `shared/`) düzenine taşı |
| **P3** | `lacast`, `full-starter/apps/native`, `LIM` | Rust Edition 2021 (`resolver = "2"`) | `cargo fix --edition` ile Edition 2024 + `resolver = "3"` + `[workspace.lints]` + `clippy.toml` geçişi |
| **P3** | `LaFigaro`, `kucuks-signing`, `kucuks` | Düz kök `.py` dosyaları (`pyproject.toml` yok); `.ps1`/`.sh` için merkezi `PSScriptAnalyzer`/`shellcheck` kapısı yok | `uv init` + `pyproject.toml` (`ruff` + `basedpyright`) + `src/` paketleme; betik repo'larında `StrictMode`/`shellcheck` kapısı |
