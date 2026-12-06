# Yayın öncesi kontrol listesi

Skill 08 (Adım 5) ve içerik yazan her devir bunu kullanır. Taslak yayına çıkmadan önce beş başlıktan geçer. Bir madde tutmuyorsa taslak `DURDU` olur; düzeltilince yeniden bakılır.

## 1. Boş dolgu ifadeler

Taslakta aşağıdaki ifadelerden biri varsa cümle ya silinir ya da yerine somut bir şey yazılır (sayı, ad, adım, ekran). Liste örnektir, tam değildir: aynı işi gören her kalıp sayılır.

## TR

- "günümüzün hızlı dünyasında"
- "dijital çağda"
- "hiç kuşkusuz"
- "şüphesiz ki"
- "kapsamlı bir çözüm sunuyoruz"
- "sınırları zorlayan"
- "fark yaratan"
- "bir adım öne geçin"
- "tam size göre"
- "işinizi bir üst seviyeye taşıyın"
- "kolayca ve hızla"
- "göz alıcı sonuçlar"
- "alanında lider"
- "yepyeni bir bakış açısı"
- "her şey bir arada"
- "kusursuz deneyim"
- "sizi bekleyen fırsatlar"
- "geleceğin teknolojisi"

## EN

- "in today's fast-moving world"
- "in the digital age"
- "without a doubt"
- "we offer a comprehensive solution"
- "pushing the boundaries"
- "make a real difference"
- "stay one step ahead"
- "tailor-made for you"
- "take your business to the next level"
- "quickly and effortlessly"
- "stunning results"
- "an industry leader"
- "a fresh perspective"
- "everything in one place"
- "a flawless experience"
- "opportunities are waiting for you"
- "the technology of tomorrow"
- "it goes without saying"

## 2. Kanıtsız üstünlük iddiası

"En hızlı", "en ucuz", "en kolay", "tek", "ilk", "fastest", "best", "only" gibi üstünlük sözcükleri, yanında ölçülmüş bir karşılaştırma (kaynak ve tarih) yoksa çıkarılır. Rakip adı yalnız projenin kuralı izin veriyorsa ve veri kaynaklıysa girer (skill 04 kuralı).

## 3. Her iddiada sayı ya da kanıt

- Her yetenek cümlesi bir `dosya:satır`, kayıt satırı ya da ölçülmüş sayıyla bağlanır; bağlanamıyorsa `«DOĞRULA: …»` olarak kalır ve taslak yayınlanmaz.
- Sayı uydurulmaz; kaynağı ve tarihi yazılır. Yüzde vaadi, müşteri sayısı, alıntı: yalnız gerçek kayıttan.
- Kayıtta yasak ya da koşullu iddia, kapısı açılmadan girmez.

## 4. Mevcut içerikle tekrar

Tohumun `duplicate_of` alanı doluysa ya da `workspace.content.existing.titles` içinde benzer başlık varsa, "güncelle mi, yeni mi" kararı sahibinden alınmadan yayınlanmaz. Aynı konuda ikinci sayfa, birinciyle aynı aramada yarışır.

## 5. İddia kaydına karşı denetim

Taslak projede bir dosyaysa:

```
growth-compass check --changed <taslak-dosyası>
```

Kayıtta olmayan ya da yasak iddia bulunursa taslak durur; bulgu taslağa not düşülür. Komut engellemez, bilgi verir: durdurma kararı bu listeyi uygulayanındır.
