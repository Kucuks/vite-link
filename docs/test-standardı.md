# Kucuks Test Standardı

**Belge kimliği:** `KUCUKS-TEST` · **Sürüm:** `1.0.1` · **Yürürlük tarihi:** 2026-10-10 · **Durum:** yürürlükte

Amaç, bir değişikliğin hangi davranışları koruduğunu, nerede ve nasıl test edildiğini, sonucun neyi kanıtladığını anlaşılır kılmaktır. Bu belge genel kod, mimari veya görsel kalite standardı değildir; yalnız bunların test edilebilir sonuçlarını kapsar. Test sayısı ve kod kapsamı (coverage) oranı tek başına kalite veya eksiksizlik kanıtı değildir.

**Terimler:** Sahip (owner), davranışı ve onun bakımını yöneten kaynak modül, paket veya ekip alanıdır. Tüketici (consumer), bu sözleşmeyi kullanan uygulama veya modüldür. Çıktı (artifact), derlenmiş paket/model ya da bir koşunun ürettiği doğrulanabilir dosyadır. Test koşucusu (runner) vakaları keşfedip çalıştırır; çalışma ortamı (runtime) kodun yürütüldüğü ortamdır.

## 1. Yetki, sahiplik ve ortak sürüm

- Bu belge test kapsamı, yerleşimi ve kanıt biçimini düzenler; komut çalıştırma veya erişim izni vermez ve mevcut izin/onay/duraklatma kurallarını değiştirmez. Uygulanacak komutlar görevin açık kapsamı ve yürürlükteki proje/ortam kurallarıyla belirlenir.
- Tek kanonik sürüm tutulur. Proje mevcut test rehberinde bu belgenin **kimlik, sürüm ve kalıcı kaynak referansını** belirtir; çevrimdışı kopya gerekiyorsa aynı sürümün değişmemiş kopyasını kullanır. Yerel farklar yalnız gerçek ihtiyaç, gerekçe, sahip ve yeniden değerlendirme koşulunu açıklayan kısa istisnalardır.
- `1.0.1` yürürlüktedir. Standardın yayımlanması projelere otomatik uyum kazandırmaz. Benimsenen sürüm ve açık uyum borcu mevcut proje rehberi/planında kısa ve ayrı kaydedilir; standarda referans verilmesi doğrulanmış uyum iddiası değildir.
- Yeni ortak index, manifest, test registry veya rapor ağacı zorunlu değildir. Mevcut `AGENTS.md`, test rehberi, runner config'i ve varsa registry kullanılır. Aynı komut katalogları farklı belgelere kopyalanmaz.
- Kanonik kaynak `kucuks/standards/test-standardı.md` dosyasıdır. Proje kopyası aynı içerik ve sürümü taşır; ortak kural yalnız merkezde değiştirilir, yeni sürüm yayımlanarak kopyalar güncellenir. Yerel koşucu/komut/config ve gerekli kısa istisna mevcut proje test rehberinde kalır.

Bu belge ortak teknik test standardıdır. Resmî kaynak bağlantıları araç davranışını açıklar; bütün projelere aynı araç veya klasörü zorunlu kılmaz. Daha kapsamlı mevcut public sözleşme ve release kapıları korunur. Çelişki varsa izin kuralını otomatik değiştirme; ilgili kontrolü çalıştırmadan çelişkiyi bildir.

## 2. Ne test edilir?

Değişen davranışın sahibini, etkilenen sözleşmeyi ve doğrudan tüketicilerini belirle. En dar güvenilir katmanda mevcut testi kullan veya güçlendir; eksik risk için test ekle. Her küçük diff için yeni test dosyası açma.

| Risk / değişiklik | Beklenen test kapsamı |
| --- | --- |
| İş kuralı, parser, serializer, state machine | Normal sonuç; boş/geçersiz girdiler; sınır değerleri; izin verilen durum geçişleri; anlamlı invariant'lar. |
| Public API, paket export'u, event veya UI davranışı | Yeni/değişen sözleşmenin gözlenebilir sonucu; belgelenmiş default ve hata davranışı; etkilenen consumer. |
| Auth, yetki, tenant, dosya/komut sınırı | Yetkili başarı; yetkisiz/yanlış tenant/yanlış resource reddi; stale/replay; doğrulama ve secret sızıntısı sınırları. UI'nin gizli olması yetki testi değildir. |
| Veri, queue, eşzamanlılık, realtime | Kalıcı etki; tekrar/duplicate; transaction/yarım hata; yarış; timeout/cancel; reconnect ve temizlik. |
| Veri/şema göçü | Temsilî eski veri ve eski/yeni consumer; tekrar çalıştırma; kesinti ve kısmi uygulama; beklenen veri korunumu; gerekiyorsa gerçek restore readback. |
| Dağıtılabilir paket, native veya release | Üretilmiş gerçek artifact'ın tüketimi; desteklenen ortam uyumu; başlatma/kapatma; değişen update/rollback yolu. |
| Performans açısından kritik yol | Önceden tanımlı veri/yük, ortam ve baseline ile ölçülen regresyon; kullanıcıya etkisi olan kaynak ve süre göstergeleri. |

Sonuç, yalnız “hata vermedi”, “200 döndü”, “buton var” veya “mock çağrıldı” olmamalı; ilgili output, görünür durum, kayıt veya yan etkiyi doğrulamalıdır. Beklenen reddi doğrulayan negatif test başarılı bir test olabilir.

Küçük metin/stil değişikliği veya özel implementation refactor'u, mevcut kapsam yeterliyse yeni test gerektirmez. Bir test eklenmiyorsa ilgili riskin mevcut hangi test veya incelemeyle karşılandığını kısaca belirt. Yeni public davranış, güvenlik/veri kaybı sınırı veya mevcut testin kaçırdığı tekrarlanabilir regresyon için bu gerekçe test eksikliğini örtmez.

## 3. Katman, yüzey ve ortam ayrı kaydedilir

**Katman** ne kadar sistemin birlikte çalıştığını; **yüzey** hangi girişten davranışa erişildiğini; **ortam** hangi runtime/bağımlılığın gerçek olduğunu anlatır. Örneğin `integration / API / gerçek Nest test uygulaması + izole Mongo + mail double` ile `unit / API service / mock repository` farklı kanıtlardır. API, CLI ve Agent adları tek başına test katmanı değildir.

| Katman | Ne kanıtlar? |
| --- | --- |
| Unit | İzole kural, algoritma veya owner davranışı; kontrollü clock/random/dependency. |
| Component | Public props/model/events/slots, DOM sonucu ve lifecycle; gerekli child etkileşimi. |
| Contract | Girdi/çıktı, hata kodu, event/ABI/export ve uyumluluk sınırı. Mock contract, gerçek provider kabulü değildir. |
| Integration | Birden fazla gerçek owner/adaptörün birlikte çalışması; kullanılan double açıkça belirtilir. |
| E2E | Gerçek kullanıcı/consumer girişinden sonuç ve gerekli kalıcı etkiye kadar seçilmiş akış. Local E2E üretim kabulü değildir. |

Bir senaryo farklı browser, runtime veya retry'da çalıştırıldığında koşu sayısı artar; tekil senaryo sayısı çoğalmaz. Aynı assertion'ı farklı katmanlara ancak her katman ayrı bir hata sınırını yakalıyorsa taşı.

### Uygulanabilir yüzey profilleri

- **Vue/Laflex:** Public input ve output'u kullanıcı etkileşimiyle doğrula; private ref/metot veya incidental wrapper'a bağlanma. Klavye, focus, disabled/readonly, hata/loading/empty, i18n ve unmount temizliği ilgili davranışın parçasıdır. DOM simülasyonu gerçek layout/caret/drag/media kanıtı değildir; browser gerektiren kısmı gerçek browser'da test et. Browser Mode da tek başına tam uygulama E2E'si değildir. [Vue test rehberi](https://vuejs.org/guide/scaling-up/testing.html), [Vitest ortam ayrımı](https://vitest.dev/guide/browser/why).
- **API:** Gerçek test uygulamasına HTTP isteğiyle uygun fixture/account kullan; exact status ve ilgili response veya persisted effect'i doğrula. Validation, auth, authorization/scope, pagination/retry/idempotency ve transport hatalarını uygulanabilir sözleşmeye göre kapsa. Yalnız anonymous 401/403 veya endpoint envanteri authenticated başarı kapsamı sayılmaz.
- **CLI/otomasyon:** Argüman/config/stdin, exit code, stdout/stderr sözleşmesi, beklenen dosya etkisi, dry-run, invalid input, timeout/cancel ve child cleanup'u test et. Komut enjeksiyonu ve secret redaction sınırlarını kapsa. Gereken yerde gerçek process girişini çalıştır; fake SSH testi gerçek sunucu erişimi değildir.
- **Agent:** Tool seçimi/girdisi, izin/scope/approval, planın yürütülen etkisi, retry/idempotency, stale state, iptal ve bounded work'u test et. Injection içeren tool/document girdisi yetkiyi genişletememeli. Mock transcript veya başarılı tool cevabı gerçek hedef etkisini kanıtlamaz; final iddia ilgili receipt/readback ile eşleşmeli.
- **Browser:** Temsilî kritik kullanıcı yolculuğunu gerçek router, auth ve gerektiğinde backend ile doğrula; desteklenen browser/viewport/input farklarını riske göre seç. Role/accessible name gibi kullanıcıya yakın locator kullan. `sleep` yerine `await expect(...)` veya sınırlandırılmış gözlenebilir koşul bekle. [Playwright assertions](https://playwright.dev/docs/test-assertions).
- **Native/Rust/Tauri:** Rust kuralları, IPC decoder/capability ve lifecycle'i owner'ında test et; gerçek OS/webview, cihaz veya process davranışını uygun hedef ortamda ayrıca doğrula. Tauri mock runtime native webview çalıştırmaz. Yöntemi kurulu Tauri sürümü ve hedef OS'ye göre seç. [Tauri test rehberi](https://v2.tauri.app/develop/tests/).
- **RTC/medya:** Signaling/room yetkisi, ICE/TURN yolu, capture→sender→receiver, decode, reconnect, generation fencing, mute/device değişimi ve kaynak temizliğini ayır. RTP bytes/packets artışı kesintisiz decoded PCM, fiziksel hoparlör veya algısal kalite kabulü değildir. İzole hesap/oda ve kontrollü sentetik medya kullan; fake-device, loopback, gerçek ağ/cihaz ve provider sonuçlarını ayrı raporla.
- **ML/LLM:** Deterministik adapter/schema/tool/permission testini model kalite değerlendirmesinden ayır. Model/artifact hash'i, prompt ve dataset sürümü, split, preprocessing, dil/cihaz, seed ve sampling ayarını kaydet. Temsilî ve adversarial corpus'ta görev başarısı, yanlış/red cevap, privacy/safety ve ilgili kalite metriğini ölç. Eğitim verisi ile değerlendirme verisi sızıntısını engelle; tek iyi cevap veya mock sonucu yeterli değildir. Seed farklı platformlarda tam eşitliği garanti etmez; tolerans, tekrar tasarımı ve kabul ölçütü çalışma öncesinde owner tarafından belirlenir. [PyTorch reproducibility](https://docs.pytorch.org/docs/main/notes/randomness.html).

**İleri test teknikleri:** Parser, protokol, serializer, sınır hesabı veya durum makinesi için örnek vakalar kritik değişmezi yeterince korumuyorsa property test veya fuzzing kullan. Üretim girdisinin sınırlarını, süre/kaynak bütçesini ve başarısız seed/örneği kaydet; küçültülmüş hata örneğini kalıcı regresyona dönüştür. Kritik assertion’ın temsilî bir yanlış davranışta gerçekten hata verdiğini incele veya yetkili dar çalışmada doğrula. Gerekirse sınırlı mutation testi kullan; her projeye tam mutation kampanyası veya keyfî skor hedefi dayatma. [fast-check yaklaşımı](https://fast-check.dev/docs/introduction/getting-started/), [mutation testinin amacı](https://stryker-mutator.io/docs/).

**Ortak risk kontrolleri:** Etkileşimli UI için otomatik a11y kontrollerine klavye/focus ve gereken assistive-technology denemesini ekle; axe/Lighthouse temizliği tek başına WCAG AA kanıtı değildir. Web/API güvenlik kapsamını uygulanabilir, sürümü belirtilmiş ASVS gereksinimleriyle eşleştirebilirsin; web checklist'ini Rust/ML'ye mekanik uygulama. [W3C conformance](https://www.w3.org/WAI/WCAG22/Understanding/conformance), [OWASP ASVS](https://owasp.org/projects/asvs).

Performans kabulünde yük, veri boyutu, donanım/runtime, warmup, ölçüm penceresi, tekrarlar, baseline ve ilgili dağılım/regresyon sınırı bellidir. Her projeye aynı coverage yüzdesi veya p95/ms eşiği verilmez. Ölçülmemiş hedef `TARGET_NOT_MEASURED` olarak kalır; sıfır ölçüm gibi yazılmaz. Kullanıcı yolculuğu hedefleri ölçüme yön verir. Geri şema göçü (down migration), uygulama sürümünü geri alma ve yedekten veri geri yükleme ayrı testlerdir; biri diğerinin garantisi değildir. [SLO yaklaşımı](https://sre.google/workbook/implementing-slos/).

## 4. Test dosyaları nerede tutulur?

Test, test ettiği davranışın gerçek kaynak sahibine aittir. Monorepo kökü yalnız repo araçları ve gerçek çapraz sahip akışları için kullanılır; bütün uygulama testleri oraya yığılmaz. Alt klasörü ancak ölçek veya fixture ayrımı gerektiriyorsa aç.

| Sahip / profil | Yerleşim |
| --- | --- |
| TS uygulaması | `apps/<app>/test/`; kapsam ayrımı gerektiğinde `test/unit/<owner>/`, `test/integration/<owner>/`, `test/e2e/<journey>/`. API unit için `apps/api/test/unit/<src-relative-path>/`. |
| TS workspace paketi | `packages/<package>/test/`; bağımsız engine/adaptör paketi kendi package sınırına göre sahiplenir. |
| Repo script'i | `test/scripts/`; script'in üretim klasörüne yeni test ekleme. |
| Browser akışı | Mevcut owner config'i: örneğin Lafla `apps/web/test/e2e/`, Laflex merkezi `e2e/`. Yeni paralel E2E ağacı açma. |
| Fixture/helper | Aynı test owner'ında `fixtures/`, `factories/`, `helpers/` veya mevcut eşdeğeri; test dışı production dependency yapma. |
| Rust | Unit: ilgili modülde `#[cfg(test)] mod tests`; integration: ilgili crate'in `tests/`; public örnek: uygun doctest. TS `test/` kuralı Cargo'ya zorlanmaz. |
| Python | Mevcut pytest/import düzenini koru; yeni ayrı test ağacı için yaygın `tests/test_<behavior>.py` kullanılabilir. Python'a TS klasör zorunluluğu yoktur. |
| Yerleşik farklı proje | Mevcut `tests/` veya script yanı test düzeni otomatik taşınmaz; mevcut test rehberinde kısa istisna veya sahibi belli geçiş gerekir. |

Yeni TS sahipleri için tekil `test/` tercih edilir; bu evrensel dil standardı değildir. Her katman için boş klasör açma. Mevcut `src/*.spec.ts` gibi farklı keşif düzenini yerel rehberde belirt. Taşıma gerekiyorsa runner discovery, import/alias, tsconfig ve CI aynı değişiklikte uyarlanır; kaynak koduna dokunmadan dosya taşımak yeterli değildir. [Rust test organization](https://doc.rust-lang.org/book/ch11-03-test-organization.html), [pytest good practices](https://pytest.org/en/stable/explanation/goodpractices.html).

## 5. İsim ve dosya içeriği

- İsim owner + davranış/sözleşmeyi anlatır: `permission-matching.spec.ts`, `mail-applications.integration-spec.ts`, `focus-restore.spec.ts`. Yeni isimde sprint/checkpoint numarası, geçici pazarlama süsü, görev kodu veya “test1” kullanma; mevcut kimliği yalnız isim temizliği için kırma. Gerçek `premium` entitlement davranışını anlatan domain adı meşrudur.
- Yerel discovery korunur: Bun/Vitest için çoğunlukla `*.test.ts`, API Jest için `*.spec.ts` ve mevcut integration suffix'i, Playwright için mevcut `*.spec.ts`/özel matcher. Extension değişimi runner değişimi değildir.
- Başlık koşul → beklenen davranıştır. Test; amaç/risk, gerekli test verisi ve hazırlık, **Arrange–Act–Assert** (hazırla–çalıştır–doğrula), gerekli temizlik ve davranışı sınayan doğrulama içerir. Birden fazla assertion tek aynı davranışı doğrulayabilir.
- Karmaşık veya kritik senaryoda sabit intent ID, owner/sözleşme, precondition, action ve expected result bellidir. Mevcut projenin daha ayrıntılı intent/registry alanları korunur; her basit test için ikinci JSON katalog açılmaz. `observedResult` tarihsel sabit bir yorumdan değil ilgili koşu kaydından gelir.

Örnek aşağıdaki public policy API'sinin projede bulunduğu varsayımıyla dosya düzenini gösterir; bu isimlerle yeni production modülü açma talimatı değildir. Dosya: `packages/<owner>/test/access-policy.test.ts`.

```ts
import { describe, expect, test } from 'vitest'
import { canDeleteItem } from '../src/access-policy'

describe('canDeleteItem', () => {
  test('yetkili aktör başka workspace kaydını silemez', () => {
    // Arrange: yetki var; resource başka scope'ta.
    const actor = { workspaceId: 'workspace-a', permissions: ['item.delete'] }
    const item = { workspaceId: 'workspace-b' }

    // Act
    const allowed = canDeleteItem(actor, item)

    // Assert: permission tek başına scope'u genişletmez.
    expect(allowed).toBe(false)
  })
})
```

Bu örnek ilgili başarı/eksik permission testlerini ikame etmez. Bun profilinde `bun:test`, Jest profilinde kendi ortamı kullanılır. DB/browser/worker kullanan test cleanup'u fixture veya hook'ta hata halinde de çalıştırır. API örneğinde, silme yanıtının status/body değerini kontrol ettikten sonra yetkisiz kaydın değişmediğini depodan yeniden oku. Browser örneğinde, kullanıcı düğmeye bastıktan sonra beklenen sonucu ve gerekiyorsa sayfa yeniden açıldığında kalıcı durumu doğrula; düğmenin varlığını veya click’in tamamlanmasını başarı sayma. Bunlar uygulanabilir katmanda aynı davranışı korur.

Snapshot yalnız dar ve stabil sözleşmeye ek kanıttır; otomatik snapshot yenileme regresyon çözümü değildir.

## 6. Fixture, mock, seed ve izolasyon

1. Fixture küçük, anlamlı, sürümlü ve gereken sözleşmeyi temsil eder. Factory minimum geçerli baseline üretir; vaka ilgili alanı açıkça değiştirir. Boş veya her şeyi kabul eden mock gerçek sınırı gizlememeli.
2. Unit test dependency double kullanabilir; hangi boundary'nin fake olduğu bellidir. Test edilen owner'ın kendisini mock'lama. DB transaction, provider veya package uyumluluğu iddiası gereken gerçek adapter/consumer testiyle desteklenir.
3. Seed yalnız doğrulanmış disposable/test hedefinde gereken hesap ve veriyi oluşturur. Auth başarısı maintained factory/account üzerinden ölçülür; guard kapatarak test geçirme. Üretim hesabı/verisi ve yetkisiz provider kullanma.
4. Secret değerleri fixture, source, argv, belge, log, trace/video veya rapora girmez. Auth storage state de secret içerikli kabul edilir; ignored/geçici korumalı yerde tutulur. Gerçek içeriği kopyalamak yerine güvenli sentetik kayıt kullan.
5. Clock/timezone/locale/random ve dış network etkilerini kontrol et. Async işi `await` et; timeout bounded olsun. Timer, global/env, listeners, mock ve singleton değişikliklerini geri al; açılan process/socket/worker/stream/file kaynağını kapat.
6. Paralel koşuda run/worker/test kimliğiyle gereken DB/tenant/account/queue/cache/oda/dosya izolasyonunu sağla. Browser context backend kaynağını izole etmez. State değiştiren testlere ayrı hesap veya güvenli namespace gerekir; worker hesabını yeniden kullanıyorsan vaka state'ini de resetle. Cleanup yalnız o koşunun kaynaklarına dokunur. Seri çalışma yalnız gerçek paylaşım sınırı için gerekçeli seçimdir. [Playwright auth](https://playwright.dev/docs/auth#moderate-one-account-per-parallel-worker), [parallel isolation](https://playwright.dev/docs/test-parallel#avoiding-shared-state-in-parallel-tests).

## 7. Araç seçimi ve çalıştırma

Yeni Vue/Vite unit/component sahibi için **Vitest önerilir**. Bu, mevcut Nest API Jest, Bun Web, `node:test`, Cargo veya pytest paketlerini aynı runner'a taşıma kararı değildir. Mevcut Bun Web geçişi ayrı iş olarak SFC transform, DOM ortamı, alias, mock/timer, discovery ve CI parity'siyle değerlendirilir. Nest runner değişimi DI/decorator metadata, module sistemi ve test bootstrap'ı doğrulanmadan yapılmaz; güncel Nest şablonunun seçimi mevcut kurulu sürümün geçiş kanıtı değildir. [Vue önerisi](https://vuejs.org/guide/scaling-up/testing.html), [Nest module/runner ayrımı](https://docs.nestjs.com/first-steps), [Nest SWC/Vitest](https://docs.nestjs.com/recipes/swc).

**Komut başlatıcısı, test runner'ı ve runtime ayrı kaydedilir.** `bun run api:test` Jest/Node çalıştırabilir. Manifestteki range kurulu sürümün kanıtı değildir; lock/gerçek binary sürümü ve etkili config esas alınır. Mevcut bağımlılığı güncellemek veya kurmak bu standardın yetkisi değildir. [Bun test runner](https://bun.sh/docs/test).

Yetkili çalışma sırası:

1. Değişikliği tamamla; owner, doğrudan etkilenen sözleşme/consumer ve ilgili mevcut testleri seç. Geliştirme sonu kontrolü bu dar kapsamda yapılır.
2. Wrapper'ın preparation/build/seed yan etkilerini oku. Dosya filtreli runner gerekiyorsa owner'ın mevcut config'ini ve gerekli dar hazırlığını kullan; eksik prerequisite için alakasız full-suite fallback başlatma.
3. İlgili unit/component/contract ile hızlı geri bildirim al; riske göre integration/API/CLI/browser/native/RTC ekle. Watch yalnız yetkili yerel geliştirme scope'unda kullanılır.
4. **Typecheck ayrı sonuçtur:** TS `tsc`, Vue `vue-tsc`/framework komutu, Rust `cargo check` ilgili owner'da seçilir. Vite transpile/build ve çoğu TS test koşusu tip güvenliğini kanıtlamaz; test/fixture/config tipleri de ilgili typecheck kapsamına girer. [Vite TypeScript](https://vite.dev/guide/features.html#typescript).
5. Release'te mevcut release gate daha geniştir: ilgili tam regression, güvenlik, migration, desteklenen ortam ve üretilmiş artifact consumer'ları. Dar görev PASS'i full gate veya üretim kabulü yerine yazılmaz.

Gözlemlenebilirlik sözleşmesi değiştiğinde, hata/yeniden deneme/iptal senaryosunun gereken yapılandırılmış log, metrik veya trace bilgisini doğru ilişki kimliğiyle ürettiğini ve gizli veri içermediğini doğrula. Log satırı tek başına işin kalıcı sonucunu kanıtlamaz.

CI aynı lock/toolchain, runner discovery ve gerekli fixture sözleşmesini tüketir; required kapsam boşsa veya yalnız filtered subset geçmişse full PASS üretmez. Odaklı `only` release/CI'da reddedilir. Runner'ın desteklediği `forbidOnly` ve flaky failure seçeneklerini kurulu sürümle doğrula; yeni flag'i kör ekleme. Yerel stop/izin sınırı CI dosyasının varlığıyla kalkmaz.

## 8. Sonuç, kanıt ve Status

| Durum | Anlam / kabul etkisi |
| --- | --- |
| `PASS` | İlgili koşuda gereken assertion'lar, doğru scope/ortamda başarılı; yalnız o sınırın kabulü. |
| `FAIL` | Beklenen gözlenebilir sonuç sağlanmadı veya test altyapısı koşarken hata verdi; ürün kusuru olduğu ayrıca incelenir. |
| `BLOCKED` | Gerekli prerequisite/yetki/ortam yok; ilgili kabul sağlanmadı, engel ve yeniden açma koşulu belli. |
| `NOT_RUN` | Çalıştırılmadı; örneğin kullanıcı duraklatması. Testin yazılmış olması sonucu değiştirmez. |
| `SKIPPED` | Runner vakayı atladı; required vaka için PASS değildir. |
| `N/A` | Bu profil/risk uygulanmıyor; somut gerekçe ve sahip belirtilir. Eksik araç N/A değildir. |
| `STALE` | Eski sonuç artık gereken source/artifact/config/fixture sınırını temsil etmiyor; geçerlilik durumu, yeni execution sonucu değildir. |
| `FLAKY` | Aynı amaç için tutarsız sonuç veya ilk denemede fail, retry'da pass; güvenilirlik durumu. Required kabulü kapatmaz. |

Execution sonucu, kanıtın güncelliği ve güvenilirliği ayrı tutulur. Aynı sözleşmenin eski PASS ve yeni FAIL'i tek “sonunda geçti” kaydında eritilmez. Auto-retrying assertion'ın beklenen async durumu gözlemesi ile bütün testi tekrar koşmak farklıdır. [Playwright retry sınıflaması](https://playwright.dev/docs/test-retries), [failOnFlakyTests](https://playwright.dev/docs/api/class-testconfig#test-config-fail-on-flaky-tests).

Bir koşu kanıtı en az şunları bağlar: senaryo/test kimliği ve seçilen scope; source/artifact revision veya ilgili digest; komut, config ve gerçek runner/runtime sürümü; ortam/fixture/model sürümü; expected/observed sonuç ve exit code; timestamp/run ID; first-attempt/retry/skip sayıları ve gereken temizlenmiş artifact yolu. Dirty çalışma ağacı yalnız `HEAD` ile tam temsil edilmez; ilgili source digest veya mevcut CI/artifact kimliği gerekir. Test kaynak dosyası, terminalde görülen yeşil satır veya test envanteri tek başına güncel koşu kanıtı değildir.

**Belge ve kanıt konumu:** geliştirme kanıtları repo köküne göre `../archive/{project}/development/<date>/<task-id>/` altında tutulur. Sırlar ve gerçek kişisel veri alınmaz. Runner'ın gerekli transient output'u mevcut ignored yolunda üretilir; CI artifact retention kendi sahibinde kalır. Mevcut `test/results/`, `.artifacts/` veya `validation/latest/` consumer'ları otomatik taşınmaz. Geliştirme kanıtının nihai sahibi ile bu tüketicilerin uyumu ilgili sahibi tarafından çözülür; ikinci kalıcı kopya veya `.read` rapor aynası kurulmaz. Archive yeni checkout'un test prerequisite'i değildir.

**Sayım:** Toplam senaryo, tekil senaryo kimliklerinin birleşimidir. API/CLI/UI/runner sütunları aynı senaryoyu farklı görünümde içerebilir; bunları toplayıp kapsam sayısını büyütme. Senaryo, test dosyası, assertion ve koşu sayıları ayrı ölçülerdir; browser/runtime/retry tekrarları tekil senaryo üretmez. Mevcut kimlik sistemi varsa kullan, sırf bu sayım için yeni registry açma.

Mevcut tek Status/queue sahibine kısa güncel sonuç veya açık engel ve kanıt referansı yazılır; her koşu için yeni Markdown raporu, index satırı veya history sayacı açılmaz. **Source-written, tests-authored, executed ve release-qualified ayrı durumlar**dır. Değişmeyen Status'a yapay güncelleme yapılmaz. Kaynak veya config değiştiğinde yalnız etkilenen kanıt stale değerlendirilir; eski bütün sonuçları kör silme veya tekrar koşma.

## 9. Regresyon, flaky bakım ve bitiş kabulü

- Düzeltme, ihlal edilen invariant'ı korur. Var olan test kusuru yakalamıyorsa güçlendir veya uygun owner testini ekle; aynı hata sibling/consumer yolunda da mümkünse ilgili sınırı kapsa. Test implementation satırını veya doküman cümlesini aynen tekrar etmesin.
- Source/regex/architecture check yalnız belirtilen statik sınırı kanıtlar; davranış testinin yerini almaz. Mevcut statik testler sırf bu standart kabul edildi diye silinmez; güçlü davranış kapsamına geçiş ayrı owner işidir.
- Geçmeyen assertion'ı kaldırma, güvenlik guard'ını gevşetme, baseline/snapshot/bütçeyi sebepsiz yenileme veya sınırsız retry ile sonucu gizleme. Quarantine; neden, owner, izlenen kusur, kapanış/sona erme koşulu ve kabul etkisini içerir. Kritik tek kanıt karantinadaysa eşdeğer geçici doğrulama veya açık release block gerekir; blanket skip kullanma.
- Yetkili ve gerekli kontroller geçince yeni değişiklik/şüphe olmadan tekrarlama. Gerekli fakat çalıştırılmamış kontrol mevcut queue'da prerequisite ve yeniden açma koşuluyla açık kalır; ilgisiz geliştirmeyi engellemez.

**Görev kapanışı:** İlgili sözleşme/risk coverage'ı mevcut veya yazılmış; owner/config/discovery uyumlu; yetkili dar kontrollerin gerçek sonucu ve unrun/blocked kapsam açık; gereken cleanup ve belgelenen davranış tutarlı; mevcut Status/queue doğru. Eksik runtime kanıtıyla yalnız source teslimi yapılabilir, doğrulanmış özellik veya release kabulü iddia edilemez.

**Release kapanışı:** O release için gerekli matrix ve gerçek artifact consumer'ları güncel, güvenilir PASS; required FAIL/BLOCKED/NOT_RUN/SKIPPED/STALE/FLAKY açık değil. Kabul istisnası varsa belirli risk/sahip/yetkiyle kaydedilir ve koşunun sonucunu PASS'e dönüştürmez. Testler risksiz veya kusursuz ürün garantisi vermez.
