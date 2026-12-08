# PLAN-v3 — best-soccer-game-20261207-1600 (Sesi A v3, rencana saja)

**Status Sesi B (kritikus, 2026-12-08 ±12:08–13:00 WIB): SUDAH DI-PATCH.
Putusan akhir di §12: LAYAK BUILD BERSYARAT** — syaratnya adalah layout
dual-mode terpin §2.1, gerbang byte hasil hitung ulang §2.6, probe funnel
§3.1, bar objektif §3.5, gerbang duel terpin §7.2, checklist §9–§11, dan
tangga potong §6. Sesi B memverifikasi klaim Sesi A terhadap RULES.txt +
kode nyata sesi ini (config/moves/hud/render/crowd/ai/input/main/shots/
dossier.test dibaca; `node --test tests/*.test.js` dijalankan: **172 test
lolos, 0 gagal, ±125 detik**; sheet v1/v2b/r100 dibaca visual). Koreksi
Sesi B atas Sesi A dienumerasi di §1.8. Bagian yang diubah Sesi B ditandai
"(patch Sesi B)".

Kompetisi: `best-soccer-game-20261207-1600` ("Make the best soccer game"), make.fun,
akun @shifa-aulia. Sesi A v3 menulis rencana ini saja: tanpa kode game, tanpa edit
file lain, tanpa commit. Sesi B mengkritik + mem-patch file ini terhadap RULES.txt
sebelum kode apa pun ditulis. Sesi build mengeksekusi rencana yang sudah di-patch,
satu commit, lalu berhenti; bundle/duel/submit/pick adalah pekerjaan induk.

Jam (WIB, 8 Des 2026): Sesi A selesai ±12:45, Sesi B ±13:00, tes hijau 15:00,
commit 15:45, cutoff R3 17:00, entries tutup 23:00. Pick final saat ini v1
(dikembalikan induk, terverifikasi final-entry API picked_at
2026-12-08T05:00:25.634Z) — build v3 TIDAK menyentuh pick; pick-swap hanya oleh
induk sesudah grade v3 selesai terkonfirmasi (prosedur §7.3).

Sumber yang dibaca Sesi A v3 (sesi ini, sampai habis):
- `~/workspace/coding-agent/CHAMPION_ADAPTATION.md` (habis).
- `~/workspace/makefun/best-soccer-game-20261207-1600-kit/RULES.txt` (habis;
  penekanan: "The judge" 5 kriteria verbatim, "The dossier", "Heats", gate).
- `PLAN.md` v1 + `PLAN-v2.md` (termasuk patch Sesi B v2) di repo entry.
- Kode nyata: `git show`/`git diff` 6d7f831 (v1) → 7414837 (sistem v2) →
  051fe7d (presentasi v2b, yang ter-submit); file dibaca utuh: config.js,
  render.js, hud.js, crowd.js, shots.js, ai.js (diff), moves.js (diff),
  arcshot.js, package.json; daftar tests/ (23 file, 176 test).
- Sheet visual dibuka dan dibaca: `sheet-v1-full.jpg`, `sheet-v2b-full.jpg`,
  `sheet-r100-crownline.jpg` di folder duel; JSON duel v2 dibaca
  (duel-v2-vs-v1.json, duel-v2b-vs-v1.json, duel-v2-full-lite.json).

Fakta terverifikasi induk (run 1158, dipakai apa adanya):
- v1 01a2519c: R1 rank LIVE 105/9.305, skor 733985. v2 01a2532a: R2 rank LIVE
  512/12.105, skor 662155 — turun 71.830 micro dari v1; 462 posisi di bawah 50
  tempat bayar; di luar cap pool final 200 (RULES Heats: 4×50). Skor v2 sendiri
  turun, jadi bukan sekadar field membesar.
- Quota soccer: entries_made 2, day.left 5, can_submit true.
- Commit ter-submit v2 = 051fe7d di atas 7414837; v1 = 6d7f831.

---

## 1. Bedah kenapa v2 turun — bukti vs dugaan per kriteria judge

### 1.0 Lima kriteria judge verbatim (RULES.txt "The judge", kata per kata)

> Rank by these criteria, the most important first.
> 1. A complete soccer game, shown in screenshots of the game itself: a pitch,
>    two goals, two teams, a ball, a scoreboard and a clock, with a match that
>    can end. An entry that is not a playable game loses to one that is.
> 2. Fun and depth: passing, pressing, shooting and stamina that reward shaping
>    a move rather than chasing the ball.
> 3. Feel and polish: a pass that travels, a shot that rises, and a crowd that
>    reacts to the ball crossing the line.
> 4. Look and originality: a pitch with marked areas, readable kits, a ball that
>    reads at speed, and a scoreboard. An entry copying an existing commercial
>    game's names, characters, art, music or levels loses to an original one.
> 5. Structure: the outline shows the game's own source split into files with
>    one clear job each, named for what they do.
>
> The first criterion on which the two entries differ decides, unless a later
> one differs by much more.

Cara judge melihat (RULES "The dossier"): satu contact sheet JPEG — cover di
atas fitted 768×480, screenshot lain dalam sel kecil di bawahnya (skala ±0,2
dari 1280, sel ±256px lebar) — lalu outline sumber pendek. "The judge sees
your game mostly through its screenshots." Semua penilaian keterbacaan di
rencana ini diukur pada skala itu, bukan pada 1280.

### 1.1 Kriteria 1 — kelengkapan di screenshot: v2 MENURUNKAN bukti v1

- **Bukti (sheet v2b vs v1, dibaca visual sesi ini) — KUAT.** Sheet v1: pitch
  penuh bersih, bola mid-pass + garis aim putus-putus terbaca di cover 768,
  scoreboard satu baris besar, dua strip crowd tipis, strip fairness di bawah.
  Sheet v2b: elemen yang sama ada, tetapi tertutup/desaingkan oleh — plate
  "HARBOUR RADAR" di sudut kanan-bawah pitch; strip ticker "LIVE" + dua baris
  teks kecil di bawah pitch; dua banner bertumpuk di atas ("TIDELINE TRIANGLE
  LIVE" + companion "Saltmarsh Slide — Shape +1"); pill telemetry kecil kanan
  atas; papan iklan (ad boards) berteks 10–12px di kedua tepi pitch. Bola di
  cover v2b jauh lebih sulit ditemukan pada ukuran sheet daripada v1.
- **Bukti (kode) — KUAT.** `hud.js` RADAR = {x:1092, y:492, w:176, h:120}:
  plate 176×120 menutupi pitch x1092–1268, y492–612 — termasuk sudut kotak
  penalti kanan dan jalur pendekatan ke gawang kanan. `drawTickerStrip`
  menggambar band y664–720 dengan teks 13–19px. `bannerModel` companion
  menambah plate kedua y122. `crowd.js` drawBoards menggambar 5 segmen teks
  10–12px di y88 dan y618 (di dalam tepi pitch). Semua ini absen di v1
  (diff 7414837..051fe7d: hud.js +655/−..., crowd.js STAND/adBoardTexts baru).
- **Bukti (shot 2) — KUAT.** Scorer plate `drawScorerPlate` plate(350,252,
  580,168) menutupi x350–930, y252–420 — persis tengah pitch. Staging gol v2
  mensyaratkan `goal.fromX ≥ 880` (shots.js goalScore), jadi awal busur
  tembakan berada di bawah tepi kanan plate; di sel kecil shot 2 v2b, yang
  terbaca adalah plate "GOAL!" besar, bola kecil di tepi kanan mulut gawang,
  busur dan dive kiper tidak terbaca. Kriteria 1 ("shown in screenshots")
  dan kriteria 3 sama-sama dirugikan oleh plate ini.
- **Dugaan — LEMAH.** Bahwa judge platform secara spesifik menghukum radar/
  ticker. Tidak ada verdict per-pair R2 yang bisa dibaca; yang terbukti hanya
  skor turun + sheet lebih padat. Perlakuan v3: hapus penutup pitch dan teks
  kecil (§2.2), karena biayanya nol terhadap kriteria lain dan bar
  keterbacaan §3.5 bisa membuktikan perbaikannya sebelum submit.

### 1.2 Kriteria 2 — fun/depth: geometri v2 terlalu sempit untuk dibaca

- **Bukti (kode) — KUAT, dan ini temuan terpenting Sesi A v3.**
  `moves.js` triangleFor memilih segitiga valid dengan **area terkecil**
  (`candidate.area < best.area`), dengan TRIANGLE = {minSide:60, maxSide:260,
  minArea:1500} (config.js). Segitiga yang digambar v2 karena itu sempit
  **by construction**: sisi maksimum 260px pada pitch selebar 1200px, dan
  dari semua kandidat dipilih yang paling rapat. Di sheet v2b segitiga kuning
  berkerumun di lingkaran tengah, tiga pemain saling menempel — "shaping a
  move" terbaca sebagai kerumunan, bukan sebagai bentuk yang membentang.
  Induk membaca "segitiga sempit berkerumun"; kode membuktikan sebabnya.
- **Bukti (kode) — KUAT.** Trap v2: target peran berjarak kecil dari carrier
  (closer digeser 18px/22px, locker 30% jalan dari asal umpan — ai.js
  pressTrapFor), wedge digambar hanya untuk closer+locker dengan alpha 0,11
  (render.js drawTrapWedge) — peran cover tidak digambar sama sekali. Di
  sheet v2b wedge hampir tak terlihat; yang terlihat hanya teks "QUAY TRAP
  ON" di ledger. Bukti kriteria 2 v2 kembali menjadi teks, persis kelemahan
  v1 yang hendak diperbaiki PLAN-v2 §1.2 — tetapi sekarang dengan biaya
  kepadatan kriteria 1/4.
- **Bukti (mekanik) — SEDANG.** Sistem v2 nyata dan ter-tes (trap.test 293
  baris, arcshot.test, telemetry.test; probe frekuensi trap di PLAN-v2).
  Tidak ada bukti mekaniknya buruk; yang buruk adalah skala geometrinya di
  frame. Kesimpulan: pertahankan mekanik, ubah skala + pemilihan geometri
  (§2.3). Menghapus trap/triangle akan membuang kriteria 2 yang sudah
  dibayar; memperlebarnya adalah perubahan besar yang menjawab bukti.
- **Dugaan — LEMAH.** Bahwa AI triangle-support v2 (pemain ketiga diam di
  tempat, ai.js) membuat segitiga lebar mustahil tanpa perubahan AI. Sebagian
  benar: support saat ini menahan posisi. v3 karena itu mengubah support
  menjadi gerakan ke titik lebar (§2.3), bukan hanya mengubah konstanta.

### 1.8 Koreksi Sesi B atas klaim Sesi A (terverifikasi sesi ini)

- **Jumlah test: 172, bukan 176.** `node --test tests/*.test.js` sesi ini:
  172 lolos / 0 gagal dalam ±125 detik. Angka 176 di §4 Sesi A salah.
  Konsekuensi jam: satu run penuh ±2 menit — tangga §6 menganggarkan
  run berulang, bukan satu run.
- **`npm test` RUSAK, bukan "terkonfirmasi jalan".** package.json:
  `"test": "node --test tests/"` — bentuk polos yang gagal di VM ini
  (terbukti sesi ini: `test at tests:1:1 'test failed'`). Sesi A §4
  menulis "glob file atau npm test yang sudah terkonfirmasi jalan" —
  separuh salah. Terpin §4: perintah resmi `node --test tests/*.test.js`;
  build sekalian membetulkan script package.json ke bentuk glob (satu
  baris, hand-written; package.json bukan sumber game/dossier).
- **Judul 197 karakter: BENAR** (dihitung ulang Sesi B programatis: 197).
- **Pertanyaan terbuka Sesi A §8(4) TERJAWAB:** banner tidak bertabrakan
  dengan scorer plate — `bannerModel` mengembalikan null saat
  `phase === 'goal'` (hud.js:156). Scorer plate band-atas tetap dipindah
  §2.4, tetapi alasannya murni jalur busur, bukan tabrakan banner.
  Tabrakan nyata yang ditemukan Sesi B adalah scorer plate vs tribun
  jauh + scoreboard (§2.4 patch).
- **Klaim "fallback satu fungsi" TIDAK realistis apa adanya** — lihat
  §2.1 patch: tanpa layout dual-mode sejak awal, fallback menyentuh
  tribun, skala pemain, dan capture ulang (±30–45 menit, bukan 5 menit).
- **Anggaran ≤148.000 byte TIDAK masuk akal** — hitungan Sesi B §2.6:
  penghapusan terukur ±5,5–6KB, penambahan ±5–6KB, neto ≈0. Gerbang
  diganti: ≤153.600 wajib (cap tes yang ada), 148.000 turun jadi target
  regang. Memaksa 148.000 akan memotong keterbacaan (melanggar A1) demi
  angka yang tidak dipakai tie-break (§10).
- **Probe seeds 1..50 + tangga pelonggaran Sesi A kurang**: tangga hanya
  melonggarkan segitiga, padahal pengekang bisa jadi trap atau syarat
  skor/menit. Diganti probe funnel §3.1.
- Klaim terverifikasi BENAR (tidak diubah): triangleFor area terkecil
  (moves.js:196 `candidate.area < best.area`); RADAR 1092,492,176×120
  (hud.js:213); scorer plate 350,252,580×168 (hud.js:189); sumber
  153.550 byte vs cap 150×1024 (dossier.test.js:65); wedge trap hanya
  closer+locker alpha 0,11 (render.js:149–168); trap target closer
  18/22px + locker 0,3 (ai.js:93–94); pemain 24×30 (render.js:244);
  bola z·0,55 + trail 4+z·0,1 + apex ring r12 (render.js:314–327);
  goalScore fromX ≥880 (shots.js:96); duel v2 margin 1 dan 2 tidak
  decisive.

### 1.3 Kriteria 3 — feel/polish: "shot rises" kalah oleh plate dan skala

- **Bukti (sheet v2b shot 2) — KUAT.** Pada sel kecil, busur parabola
  (arcTrail titik radius 4+z·0,1, render.js drawBall) dan glove marker
  (ring r9) tenggelam di bawah scorer plate 580×168 dan berskala ±0,2:
  titik trail 4–9px di 1280 menjadi <2px di sel. Apex ring r12 menjadi ±2px.
  Kenaikan bola z·0,55 (maks ±27px di 1280) menjadi ±5px di sel. "A shot
  that rises" tidak terbukti pada ukuran judge melihatnya.
- **Bukti (crowd) — KUAT.** Zona crowd v2 digambar sebagai strip 32px
  (STAND.h) berisi dot headR 2,7–3,6px + label zona 16px + ad boards
  10–12px. Di sel kecil semua itu menjadi noise abu-abu; asimetri zona
  (yang meletup vs yang datar) tidak terbaca sebagai warna/gerak besar.
  Bandingkan r100 Crownline (sheet dibaca sesi ini): tribun atas besar
  memenuhi ±25% tinggi frame, blok warna penonton terbaca sekilas,
  scoreboard bersih satu baris, radar kecil di sudut luar pitch, pemain
  ±2× ukuran pemain kita. Polanya (bukan kontennya) yang ditiru v3:
  tribun = massa warna besar, bukan teks.
- **Bukti (pass travels) — SEDANG.** Cover v1 membuktikan pass travels lebih
  baik daripada v2b: bola mid-pass di ruang terbuka + garis aim panjang.
  Cover v2b menukar momen itu dengan segitiga sempit + bola dekat kerumunan.
  v3 mengembalikan momen pass panjang di ruang terbuka, di atas sisi panjang
  segitiga lebar (§3.1).
- **Dugaan — LEMAH.** Bahwa platform judge membandingkan langsung ke gaya
  perspektif r100. r100 adalah tetangga R1 (rank 100, 735179), bukan juara
  final; ia bukti pola tetangga teratas, bukan bukti selera judge final.
  v3 memakai pola itu karena ia menjawab kriteria 3/4 secara mekanis
  (ukuran + kedalaman terbaca), bukan karena meniru satu entry.

### 1.4 Kriteria 4 — look/originality: v2b mengotori frame, identitas utuh

- **Bukti — KUAT.** Identitas harbour orisinal tidak berubah (8 klub fiktif,
  nama sistem sendiri). Yang berubah adalah kepadatan: 5 lapis teks kecil
  (telemetry 17px ter-fit, ticker 13–19px, ad boards 10–12px, label zona
  16px, sub-banner 15px) di atas frame yang di v1 hanya membawa scoreboard
  30px + banner 34px + strip 16px. Pada 768px teks 13px menjadi 8px —
  tidak terbaca, hanya mengotori. Kriteria 4 mensyaratkan "a ball that
  reads at speed, and a scoreboard": bola v2 radius 9 (diameter 18px di
  1280; ±11px di cover 768; ±4px di sel 256) dan pemain 24×30 (render.js
  drawKitSwatch p.x−12, 24×30) sama seperti v1 — v2 tidak memperbesar
  keduanya, jadi pada frame yang lebih padat keduanya kalah lebih jauh.
- **Kesimpulan kriteria 4:** v3 memperbesar pemain/bola secara render
  (§2.4) dan menghapus lapis teks kecil; identitas harbour dipertahankan
  penuh (tidak ada nama/aset lawan yang disalin — pola tribun besar dan
  scoreboard bersih saja).

### 1.5 Kriteria 5 — structure: lulus, tetapi anggaran dossier kritis

- **Bukti — KUAT.** 19 file game/src satu-job; outline.test menjaga headline
  declarations. Tidak ada bukti v2 kalah di kriteria 5.
- **Bukti anggaran — KUAT (temuan sesi ini).** Total sumber game v2 =
  153.550 byte (wc -c game/src/*.js + index.html) terhadap cap tes dossier
  150×1024 = 153.600 byte (tests/dossier.test.js:65) — tersisa **50 byte**.
  Cap teks dossier RULES = 163.840 byte. v3 yang menambah kode proyeksi
  tanpa menghapus kode presentasi v2b akan menembus cap dan memotong file
  terakhir dari dossier (kriteria 5 rusak diam-diam). Karena itu §2.2
  penghapusan radar/ticker/boards/beams adalah juga pembiayaan anggaran:
  target sumber v3 ≤148.000 byte, ditegaskan dossier.test yang diperketat
  (§4.2). **(Patch Sesi B: target ini ditolak sesudah hitung ulang —
  gerbang keras ≤153.600, lihat §2.6.)**

### 1.6 Kejujuran duel v2 — tidak ada bukti duel yang sah

- Duel v2 tidak pernah decisive. Bukti file duel (dibaca sesi ini):
  duel-v2-vs-v1.json (lite): dua call margin 1 dan 2, teks call pertama
  berkata kedua sheet "identical... virtually indistinguishable" — game
  0,65 dari bukti yang oleh proxy-nya sendiri disebut tak terbedakan.
  duel-v2b-vs-v1.json: satu call 429 (winner null), satu call margin 2.
  Proxy utama gemini-3.5-flash mati 429; hanya lite yang jalan. Koreksi
  kecil atas ringkasan induk: margin duel v2-vs-v1 adalah 1 **dan** 2
  (bukan hanya 1) — tetap tidak decisive menurut gerbang PLAN-v2 §4.4.5
  (mean margin call-menang ≥2,5 + proxy utama hidup), dan v2 disubmit
  tanpa gerbang itu terpenuhi.
- Atribusi yang jujur: commit sistem 7414837 tidak pernah disubmit sendiri;
  yang dinilai server adalah 051fe7d (sistem + presentasi). Karena itu
  **tidak terbukti** apakah penurunan 733985→662155 disebabkan sistem v2,
  presentasi v2b, atau keduanya. Yang terbukti: paket gabungannya lebih
  buruk, dan sheet gabungannya lebih padat + geometrinya sempit. v3
  karena itu mempertahankan mekanik sistem yang ter-tes, membongkar
  presentasi + skala geometri, dan mewajibkan duel decisive sebelum
  submit (§7.2) — pola submit-tanpa-bukti v2 tidak diulang.
- Perbandingan antar-ronde (R1 field 9.305 vs R2 field 12.105) bukan
  head-to-head murni; tetapi skor micro v2 turun 71.830, jadi putusan
  "v2 lebih buruk" berdiri pada skornya sendiri, bukan pada rank saja.

### 1.7 Ringkasan diagnosis v3

- Penyebab terbukti terbesar: **kriteria 1+4 keterbacaan runtuh oleh
  kepadatan presentasi v2b** (radar di atas pitch, ticker, dua banner,
  ad boards, teks 10–17px) pada ukuran sheet judge.
- Penyebab terbukti kedua: **kriteria 2 geometri sempit by construction**
  (triangleFor memilih area terkecil, maxSide 260; wedge trap alpha 0,11
  dua peran).
- Penyebab terbukti ketiga: **kriteria 3 shot-rises tertutup scorer plate
  580×168 + skala trail/apex terlalu kecil di sel 256px; crowd zona
  terbaca sebagai noise teks, bukan massa warna/gerak.**
- Dipertahankan: mekanik arc/trap/triangle/zona/telemetry (ter-tes),
  identitas harbour, layout kriteria 1 v1, struktur file kriteria 5.
- Ditolak: menyalahkan sistem v2 secara membabi buta (tidak terbukti),
  menambah sistem baru, engine 3D, inflasi angka judul.

---

## 2. Perubahan BESAR v3 (A2)

Satu paket perubahan besar: **basis keterbacaan v1 + geometri depth BESAR +
render perspektif ringan**. Empat perubahan yang saling mengunci; masing-
masing menjawab kriteria teratas yang terbukti kalah di §1. Semua perubahan
sim bersifat geometri/konstanta ter-tes; render tidak pernah mengubah
state sim (koordinat dunia tetap 1280×720 logis; proyeksi hanya di render).

### 2.1 Pilihan render — dua opsi dinilai jujur, satu diputuskan

**Opsi (a) Perspektif ringan (REKOMENDASI UTAMA).** Satu fungsi proyeksi
murni `project(x, y)` di render.js memetakan koordinat dunia ke layar:
tepi jauh (y kecil) dimampatkan dan digeser ke dalam, tepi dekat (y besar)
diperlebar; skala pemain/bola mengikuti kedalaman (jauh ≥0,85×, dekat
≤1,6×). Pitch menjadi trapesium broadcast: tribun jauh besar di atas,
kedua gawang tetap utuh terlihat, garis pitch diproyeksikan per segmen.
Ball z diterjemahkan menjadi kenaikan vertikal layar yang lebih besar +
skala bola membesar — "shot rises" menjadi gerakan vertikal sungguhan di
frame, bukan offset 0,55. Pointer aim dipetakan balik dengan
`unproject(sx, sy)` di input (round-trip ter-tes).
- Biaya: render.js ditulis ulang di bagian proyeksi (±150 baris bersih
  sesudah penghapusan §2.2 membiayainya); input.js + main.js menyentuh
  pemetaan pointer (aim/moveTarget); hud.js tetap ruang-layar (plate tidak
  diproyeksikan). Estimasi build +60–90 menit di atas opsi (b).
- Risiko: pemain sisi jauh menyusut (dimitigasi lantai skala 0,85× +
  badan dasar diperbesar §2.4); garis pitch trapesium bisa menggeser
  keterbacaan kotak penalti jauh (dimitigasi bar downscale §3.5 sebagai
  gerbang capture, bukan harapan); bug unproject merusak mouse aim
  (dimitigasi tes round-trip + smoke mouse-only §4.4).
- Yang dikorbankan: kesederhanaan flat v1; sebagian presisi visual posisi
  pemain jauh; waktu polish shot 3/4 (dijaga tetap, §3.3–3.4).

**Opsi (b) Flat-diperbesar (FALLBACK TERPIN).** Proyeksi identitas; pemain
24×30 → 34×44, bola radius 9 → 13, trail/apex diperbesar, semua §2.2–2.4
lainnya sama.
- Biaya: render ±40 baris berubah; input tidak disentuh. Paling aman.
- Risiko: tetap terbaca sebagai diagram top-down di samping entry
  perspektif tetangga; "shot rises" tetap offset buatan; perubahan bisa
  dinilai server sebagai kosmetik (A2: perubahan kecil dinilai acak) —
  v1 flat bersih saja berhenti di 105, jadi flat-bersih-besar berisiko
  kembali ke ±105 tanpa lompatan kriteria 3/4.
- Yang dikorbankan: kedalaman visual kriteria 3/4; tribun jauh besar
  tidak punya ruang (strip tetap tipis).

**Keputusan: opsi (a) perspektif ringan**, dengan gerbang fallback keras:
proyeksi harus lolos smoke + bar cover 768 pada **14:00 WIB** (§6); bila
gagal, build beralih ke opsi (b) dengan hanya mengganti fungsi project
menjadi identitas + skala tetap — geometri lebar §2.3, declutter §2.2,
dan staging §3 tidak berubah karena semuanya bebas-proyeksi. Alasan
terikat kriteria: kriteria 3 (shot rises sebagai vertikal sungguhan +
crowd massa besar) dan kriteria 4 (kedalaman broadcast, pemain terbaca
di dua kedalaman) adalah dua kriteria yang terbukti kalah; opsi (b)
memperbaiki keterbacaan tetapi tidak mengubah bahasa visual yang kalah.
Sisa waktu memuat opsi (a) hanya karena sim tidak disentuh dan fallback
adalah satu fungsi.

**(Patch Sesi B — koreksi "hanya proyeksi" + layout dual-mode terpin.)**
Klaim Sesi A bahwa perspektif "hanya proyeksi" dan fallback "satu
fungsi" **tidak benar tanpa syarat tambahan**, terverifikasi dari kode:

1. **Pemakai koordinat layar ada di tiga tempat, bukan satu.**
   (a) `input.js` mapPointer (baris 90–94) menghasilkan koordinat layar
   1280×720 yang langsung menjadi aim/moveTarget dunia (baris 87, 114).
   (b) `main.js` handleAction pointer-down (baris 181–207): di layar
   PROGRAMME/FULLTIME titik dipakai untuk `hitButton` (koordinat layar
   murni — tombol PLAY/NEXT), di layar PLAY titik dipakai memilih rekan
   terdekat dalam PRESS_TRIGGER (koordinat dunia). Unproject membabi
   buta di lapisan input akan merusak tombol programme/full-time.
   **Desain terpin:** mapPointer tidak berubah (tetap layar);
   `input.js` mengekspor `worldPointer(state, unproject)`; `main.js`
   hanya meng-unproject saat `screen === SCREEN.PLAY` (aim, moveTarget,
   pilihan rekan); PROGRAMME/FULLTIME tetap koordinat layar. Tes:
   klik PLAY programme tetap bekerja di mode proyeksi (§4.1).
   (c) Render: name tag, ring controlled, garis aim, glove marker,
   bayangan bola — semua digambar dari koordinat dunia dan wajib lewat
   project; HUD (scoreboard/banner/plate) tetap ruang layar. Tes
   presentation yang mengasumsikan koordinat flat (presentation.test,
   crowd.test) diubah sejalan §4.2.
2. **Tribun jauh 92px tidak punya tempat di layout v2.** Band atas v2:
   scoreboard y6–60, pitch mulai y88 — ruang bebas hanya ±28px.
   Tribun 5 baris ±92px menuntut pitch dimampatkan vertikal. **Layout
   layar terpin (kedua mode sama):** scoreboard y6–60; band tribun
   jauh y62–146 (84px, digambar ruang-layar, tidak diproyeksikan);
   pitch trapesium: tepi jauh layar y150 (dunia y88; dunia x40→layar
   x150, x1240→x1130), tepi dekat layar y632 (dunia y632; x40→x24,
   x1240→x1256); tribun dekat y636–664; strip bawah y664–720.
   Konsekuensi terukur: mulut gawang dunia y312–408 di x1216 menjadi
   ±85px tinggi layar (syarat tes ≥70px, §4.1); skala vertikal pitch
   482/544 ≈ 0,886. Mode flat (b) memakai band yang sama dengan pitch
   persegi y150–632 x40–1240 — tribun tidak berubah antar-mode.
3. **Fallback realistis hanya dengan dual-mode sejak awal.** Dengan
   layout terpin di atas, fallback = `PROJECTION.enabled=false` +
   skala kedalaman tetap 1,06 (pemain 34×44) + jalankan ulang tes
   proyeksi/smoke + capture ulang 4 shot: **±25–35 menit**, selesai
   ≤14:35. Tanpa dual-mode (tribun digambar dalam ruang proyeksi),
   fallback menyentuh crowd.js + layout + capture: 45+ menit dan
   mengancam 15:00. Karena itu dual-mode adalah syarat build, bukan
   pilihan: kedua mode wajib lulus projection.test sejak commit
   pertama render.
4. **Sudut dekat tidak boleh keluar frame.** Proyeksi terpin di atas
   menjaga sudut dekat di x24/x1256 (margin ≥8px dari tepi 1280);
   pemain dekat skala 1,6 (51px lebar) wajib digambar di bawah bola +
   bayangan (urutan gambar: pitch → lane trap → segitiga → bayangan →
   pemain → bola → ring/name tag) agar bola tidak tertutup badan dekat.

### 2.2 Declutter — kembali ke basis v1, hapus penutup pitch (K1/K4)

Dihapus dari render/hud (kode + tes presentation yang menamainya diubah
sejalan, §4.2 — penghapusan dienumerasi, bukan glob):
- HARBOUR RADAR plate (hud.js drawRadar/RADAR/radarDots) — menutupi pitch.
- Ticker strip LIVE (drawTickerStrip/tickerLine) — band 56px teks kecil;
  strip bawah kembali ke pola v1: satu baris fairness ≥16px + kontrol.
- Companion banner plate (bannerModel.companion) — satu banner saja.
- Ad boards berteks (crowd.js drawBoards/adBoardTexts) — diganti massa
  tribun §2.5 tanpa teks.
- Label zona crowd 16px (drawStandZone label) — zona dibaca dari warna/
  gerak, bukan teks.
- Floodlight beams (render.js drawFloodlightBeams) — lampu sudut kecil
  dipertahankan.
- Label "AIM" 12px (drawAimLine) — ring aim dipertahankan, teks dihapus.
- Telemetry pill kecil 17px → satu readout besar terintegrasi (§2.4):
  teks ≥24px hanya saat bola loose, di band atas kanan, tanpa plate
  terpisah yang bersaing dengan scoreboard.
Dipertahankan: scoreboard broadcast (diperbesar §2.4), Shape/Stamina
pill, banner move tunggal, scorer plate (dipindah §2.4), programme +
HOW WE PLAY, full-time + shot chart.

### 2.3 Geometri depth BESAR (K2) — segitiga lebar + trap terbaca dari jarak

Konstanta terpin (config.js; tes menegaskan tiap angka):
- `TRIANGLE = { minSide: 90, maxSide: 430, minArea: 9000, minSpanX: 190,
  minSpanY: 130 }` — segitiga sah wajib membentang: spanX ≥190 **atau**
  spanY ≥130, area ≥9000 (6× lantai v2). `triangleFor` memilih kandidat
  **area terbesar** yang sah (membalik pilihan v2 yang terkecil) di antara
  triple yang memuat konteks bola (passer+receiver / owner+2 rekan).
  Chain-match banner↔geometri v2 dipertahankan (garis hanya digambar bila
  chain 3 umpan terakhir = himpunan pemain segitiga).
  **(Patch Sesi B)** Area-terbesar tanpa pagar akan memilih pemain ketiga
  terjauh yang tidak terlibat move — termasuk kiper sendiri (segitiga
  raksasa ke gawang sendiri memberi bonus kecepatan ×1,18 untuk geometri
  yang bukan move). Pagar terpin: pemain ketiga **bukan GK**, pairwise
  ketiga sisi tetap 90–430 (sudah di triangleCandidate), dan ketiga
  pemain berada di separuh lapangan yang sama dengan bola (x bola ±430).
  Bonus kecepatan hanya bila passer+receiver vertex **dan** chain-match
  (sama dengan syarat garis) — geometri tanpa chain tidak dibayar.
  Tes: konstruksi dengan GK sebagai kandidat area terbesar → GK tidak
  dipilih; umpan vertex tanpa chain-match → kecepatan normal.
- AI support lebar: pemain ketiga segitiga bergerak ke titik dukungan
  lebar — sisi sentuhan terdekat dari garis carrier→receiver, dijaga
  ≥130px dari garis itu (target di ai.js decidePlayer menggantikan
  "diam di tempat" v2). Umpan segitiga tetap speed ×1,18 cap 760
  (PASS.triangleSpeedScale/Cap tidak berubah).
- Trap diperlebar: `TRAP = { roles:['closer','locker','cover'],
  wideBand:150, isolationDist:170, minStamina:40, poolRadius:340,
  closerGap:30, lockerT:0.45, coverLane:240 }` — closer 30px sisi-gawang
  dari carrier; locker di 45% jalan asal-umpan→carrier; cover di lane
  switch 240px ke sisi jauh. Render: **tiga** poligon lane (closer,
  locker, cover) alpha 0,16 + garis tepi 3px + ring peran r22 di ketiga
  presser + stamina bar 40×7px di bawah tiap presser selama trap aktif.
  Trap tetap bubar seketika saat stamina rata-rata <40 (mekanik jujur:
  "trap breaks when legs go" tetap harfiah).
  **(Patch Sesi B — koordinat cover terpin, Sesi A hanya menyebut
  "lane switch 240px"):** target cover = titik 240px dari carrier ke
  arah touchline **berlawanan** sisi carrier, digeser 60px ke arah
  gawang tim penekan: `cover = { x: carrier.x - dir*60, y: carrier.y +
  sign(centreY - carrier.y)*240 }`, di-clamp ke pitch (y 110–610).
  Bila carrier tepat di tengah (|y−centreY| < 20, trap hanya sah lewat
  isolasi), sisi jauh = sisi locker berlawanan. Tes: jarak antar-target
  peran ≥60px pada konstruksi kanonik lebar dan tengah.
- Bukti eksistensi wajib: probe headless seeds 1..50 menghitung tick
  segitiga-lebar-aktif, tick trap-aktif, dan tick konjungsi cover
  (§3.1); angka probe masuk laporan build. Bila konjungsi 0/50,
  pelonggaran terpin satu-satu: minArea 9000→6500, lalu minSpanX
  190→160 — tercatat di config+tes, tidak pernah menulis state.

### 2.4 Shot rises terbaca di sel 256px + pemain/bola besar (K3/K4)

- Ball render: radius dasar 9 → **13** (diameter 26px di 1280; ±16px di
  cover 768; ±5px + trail + shadow di sel 256), outline 3px, skala z
  0,22/z (dari 0,14), kenaikan layar z·0,9 dalam ruang proyeksi (dari
  0,55). Trail: pita kontinu (polyline arcTrail, lebar 3+z·0,12) +
  bayangan tanah berjalan + ring apex r16 (dari r12) hanya bila
  apexPx ≥20 (aturan v2 dipertahankan). Glove marker ring r12 + garis
  4px (dari r9/3px). Keeper dive: rentang gambar 22+kecepatan·26
  (dari 16+20).
- Scorer plate dipindah keluar jalur busur: plate(370,58,540,96) di band
  atas di bawah scoreboard — "GOAL!" 54px + baris scorer 24px + baris
  apex/power 20px. Plate lama 580×168 di tengah pitch **dihapus**;
  busur dari fromX ≥760 ke mulut gawang kanan tidak tertutup plate apa
  pun. Scoreboard tetap terlihat di atasnya (skor ter-update terbaca).
  **(Patch Sesi B)** y58 bertabrakan dengan scoreboard (y6–60, x300–980)
  dan menutupi band tribun jauh tanpa aturan. Terpin: plate(370,64,540,88)
  — menutupi tribun jauh tengah (y64–152) saat gol, tidak menyentuh
  scoreboard, tidak menyentuh pitch (tepi jauh y150; tumpang 2px di
  y150–152 di x370–910 adalah tepi atas pitch tengah, bukan jalur busur
  fromX≥760 ke mulut kanan — tes rect §4.2 menegaskan). Banner tidak
  bertabrakan: bannerModel null saat phase goal (hud.js:156, terverifikasi
  Sesi B). Erupsi tribun ujung gol tetap terbaca karena plate hanya
  menutupi segmen tengah; segmen ujung (x<430, x>850) bebas plate kecuali
  x850–910 — bar §3.2 menuntut sisi meletup dapat dinamai, plate tengah
  tidak menghalangi itu.
- Staging gol: capture pada **tick gol +2** (dari +6) dengan bola masih
  di dalam mulut gawang (z ≥34, cornerGap ≤30, beatenBy height/reach,
  zona ujung ≥0,8 — syarat v2 dipertahankan kecuali fromX 880→760
  karena plate sudah pindah; busur lebih panjang lebih terbaca).
- Pemain render: badan dasar 24×30 → **32×42** sebelum skala kedalaman
  (proyeksi mengalikan 0,85–1,6); ring tanah 20px; kepala r8; ring
  controlled 30px; name tag 17px dipertahankan hanya untuk controlled.
  Fisika/sim tidak berubah: ukuran adalah render saja, jarak sim
  (PRESS.radius 34, KEEPER.diveReach 46) tidak disentuh.
- Scoreboard broadcast: plate(300,6,680,54); skor 44px; chip klub
  72×36; clock menit 28px + sublabel 13px; Shape/Stamina pill teks
  ≥20px. Readout bola besar: satu baris ≥24px di band atas kanan saat
  bola loose ("BALL 612 px/s · APEX 41px · POWER 64%"), sumber tetap
  ballTelemetry (satuan px/s+% jujur v2 dipertahankan).

### 2.5 Tribun sebagai warna/gerak BESAR (K3)

- Tribun jauh (atas): massa penonton 5 baris dalam ruang proyeksi
  (tinggi layar ±92px di 1280), terbagi blok warna per ujung — Harbour
  End warna klub tim 0, Lantern End warna klub tim 1, tengah campuran.
  Erupsi zona ≥0,7: blok ujung itu bounce 10px + bendera besar (28×16)
  + confetti di gawang; zona ≤0,2 duduk datar. Tanpa teks zona, tanpa
  ad boards. Tribun dekat (bawah): siluet 2 baris ±30px, reaksi sama
  per ujung. `stepCrowdZones` + CROWD_ZONES (4) tidak berubah — yang
  berubah hanya gambarnya (drawStandZone ditulis ulang: headR 4,6
  meletup / 3,4 datar, badan 9×6).
  **(Patch Sesi B)** "Dalam ruang proyeksi" dibatalkan: tribun jauh
  digambar **ruang-layar** di band y62–146 terpin §2.1 (84px, 5 baris),
  identik di mode proyeksi dan flat — inilah yang membuat fallback
  §2.1 realistis. Blok warna per ujung memakai batas zona yang sama
  dengan CROWD_ZONES (x<430 / tengah / x>850) agar asimetri erupsi
  selaras dengan state zona yang dites crowd.test.
- Kriteria 3 harfiah dipertahankan: erupsi penuh hanya dari event gol
  (antisipasi shot ≤0,49 seperti v2, dites crowd.test).

### 2.6 Yang TIDAK diubah (batas perubahan)

Sim: match.js (kecuali wiring konstanta baru bila perlu), ball.js fisika,
stamina.js, league.js, clubs.js, pitches.js, feats.js, sound.js,
random.js, arcshot.js (apex/beaten/telemetry tetap), input keyboard.
main.ts tidak disentuh kecuali bila Sesi B memutuskan (thinking_revised
sudah terpenuhi v1+v2; bila disentuh: mkdir+overwrite saja, tanpa
rmSync folder output). Determinisme seeded + fixed-step tetap. Anggaran
sumber: penghapusan §2.2 membiayai proyeksi; target total ≤148.000 byte.

**(Patch Sesi B — anggaran byte dihitung ulang, target 148.000 ditolak.)**
Hitungan kasar dari file nyata (wc -c sesi ini): sumber v2 153.550 byte.
Penghapusan terukur: radar+ticker+companion (hud.js ±baris 179–310)
±4,4KB, ad boards (crowd.js:146–160) ±0,8KB, floodlight beams
(render.js:359–380) ±0,7KB, label zona + label AIM ±0,3KB → total
**±6,2KB**. Penambahan terukur dari rencana: project/unproject +
pitch trapesium (helper polyline dipakai ulang) ±2,0KB, tribun 5 baris
(loop di atas kode dot lama) ±1,2KB, trap 3 lane + ring + bar ±0,8KB,
scoreboard/readout/scorer band ±0,5KB, support lebar ai ±0,5KB,
konstanta config ±0,4KB → total **±5,4KB**. Neto ≈ −0,8KB → ±152,7KB.
Kesimpulan jujur: **≤148.000 tidak tercapai** tanpa memotong konten
terbaca; ≤153.600 (cap tes dossier yang ada) tercapai dengan margin
tipis. Terpin:

- **Gerbang keras: total sumber ≤153.600 byte, tanpa truncation**
  (dossier.test cap TIDAK diperketat ke 148.000; RULES cap teks
  163.840 memberi ruang, cap tes adalah pagar kita sendiri).
- **Target regang ≤150.000** dikejar hanya lewat daftar potong ini
  (satu-satu, tercatat): (1) diagram HOW WE PLAY memakai ulang helper
  gambar segitiga/trap render (−0,8KB); (2) lampu sudut floodlight
  ikut dihapus bersama beams (−0,3KB); (3) tribun dekat 2 baris → 1
  baris siluet bila perlu (−0,6KB). Dilarang memotong: tes, teks
  fairness, ukuran huruf §3.5 (A1).
- **Checkpoint byte 14:15:** `wc -c game/src/*.js game/index.html`
  wajib ≤152.500; bila lebih, jalankan daftar potong sebelum lanjut
  fitur. Angka checkpoint masuk laporan build.

---

## 3. Rancangan 4 screenshot v3 (per kriteria, staging jujur, bar downscale)

Kontrak capture v1/v2 tetap: 4×1280×720 JPEG ≤256KiB (target ≤200KiB,
sum ≤850KiB), `shots.json` seed-hunt, `window.__shotReady`, tanpa edit/
komposit gambar. Staging hanya lewat jalur input asli: autopilot
stepMatch(state, null) menjalankan AI yang sama dengan permainan;
seed-hunt memilih seed+tick di mana sim jujur menghasilkan momennya.
Dilarang menulis score/clock/state, dilarang teleport bola, dilarang
mengedit gambar. Bila momen tidak ada, perbaiki staging/sim dan capture
ulang — tidak pernah mengarang frame.

Skala judge: cover 768×480 (0,6×), shot 2–4 sel ±256px lebar (0,2×).
Bar di bawah adalah syarat lolos visual yang dicek pada contact sheet
dossier-view sebelum duel; gagal bar = perbaiki render/staging, capture
ulang.

### 3.1 Shot 1 — `1-cover.jpg` (cover 768): segitiga lebar + trap + pass panjang

- Momen: Tideline menyerang; **segitiga lebar aktif** membentang
  melintasi pitch (spanX ≥190, area ≥9000), bola **mid-pass di sisi
  panjang** segitiga (jarak umpan ≥160px) di ruang terbuka dengan pita
  trail + readout bola besar; **Quay Trap lawan aktif** dengan tiga lane
  + tiga ring peran terlihat menutup carrier-side; banner tunggal move
  (chain-match: banner dan garis membuktikan hal yang sama); Shape ≥4;
  scoreboard 2–1 ±60–75'; tribun jauh terbaca sebagai massa warna.
- Membuktikan: K1 (pitch, 2 gawang, 2 tim, bola, scoreboard, clock satu
  frame), K2 (triangle lebar + trap 3 peran + stamina bar presser
  sebagai geometri), K3 paruh pertama (pass travels: pita + kecepatan),
  K4 (marked areas, kits besar, scoreboard).
- Seed-hunt (shots.js coverScore v3, gerbang keras): phase play; bola
  mid-pass tim 0, passFrom+passTarget vertex segitiga; triangleFor
  lebar sah + chain-match; pass distance (passFrom→passTarget) ≥160;
  pressTrapFor tim 1 aktif tick capture; Shape ≥4; banner live; minute
  55–75; skor total 2–5; nearest ≥60; bola di ruang terbuka (jarak ke
  pemain terdekat ≥60). Hunt seeds 1..300 headless, timebox 15 menit.
  Tangga pelonggaran tercatat §2.3 (minArea→6500, minSpanX→160), lalu
  minute 50–80 — satu-satu, tidak pernah menulis state.
  **(Patch Sesi B — probe funnel menggantikan probe 1..50 Sesi A.)**
  Konjungsi cover punya empat pengekang yang bisa mengikat bergantian;
  tangga yang hanya melonggarkan segitiga akan gagal bila trap yang
  mengikat. Terpin: sesudah kode geometri+AI hijau (target 14:10),
  probe headless seeds 1..100 (timebox 12 menit) menghitung **funnel**
  per seed: tick segitiga-lebar aktif, tick trap aktif, tick keduanya,
  tick coverScore lulus penuh. Pelonggaran mengikuti pengekang
  pengikat, satu-satu, tercatat di config+tes+laporan:
  (a) segitiga mengikat → minArea 9000→6500, lalu minSpanX 190→160;
  (b) trap mengikat → wideBand 150→120 (preseden v2), lalu poolRadius
  340→380; (c) konjungsi ada tapi syarat skor/menit mengikat → minute
  50–80, lalu skor total 1–6, lalu Shape ≥3. Hunt penuh 300 seed hanya
  jalan sesudah probe menunjukkan tick lulus-penuh >0 pada 100 seed
  (atau sesudah satu pelonggaran tercatat). Bila funnel tetap 0 sesudah
  dua pelonggaran: cover jatuh ke pass panjang + trap tanpa segitiga
  dan klausa "wide" judul dipotong (§5) — build lanjut, bukan berhenti
  (kondisi batal hanya §12).
- Bar 768: skor, menit, posisi bola, arah serangan, tiga vertex
  segitiga dapat dihitung, tiga presser trap dapat dihitung, banner
  terbaca — semua tanpa zoom. Bar 384: skor + clock + bola + arah
  serangan + segitiga terbaca sebagai bentuk. Bar 256 (siluet): bola
  ditemukan ≤1 detik, segitiga terbaca sebagai segitiga.

### 3.2 Shot 2 — `2-goal.jpg` (sel 256): Harbour Arc melintasi garis

- Momen: tembakan arc **melintasi garis** di sudut atas: pita busur
  kontinu dari titik tembak (fromX ≥760) ke sudut gawang, ring apex,
  bola besar di ketinggian dengan bayangan tanah terpisah, keeper
  beaten meregang dengan glove marker tertinggal jelas dari bola,
  net ripple; plate GOAL band-atas (54px) + scorer + "over the dive"/
  "beyond the glove" sesuai beatenBy; tribun ujung gol meletup (bounce
  + bendera + confetti), ujung lain datar; scoreboard ter-update.
- Membuktikan: K3 verbatim penuh (shot rises + crowd reacts to
  crossing), K1 (scoreboard integrity), K2 (arc dibayar Shape — pill
  Shape terlihat).
- Seed-hunt: goal.rising && beatenBy ∈ {height, reach} && z ≥34 saat
  crossing && cornerGap ≤30 && fromX ≥760 && zona ujung ≥0,8 && zona
  lawan ≤0,2 pada tick capture (+2) && apexPx ≥28 (busur cukup tinggi
  untuk terbaca di sel). Fallback tercatat: apexPx ≥24, lalu
  cornerGap ≤34 — tidak pernah menulis state.
- Bar 256: kata GOAL terbaca, bola terlihat di dalam mulut gawang,
  busur terbaca sebagai lengkungan (bukan titik-titik), sisi tribun
  yang meletup dapat dinamai (kiri/kanan), keeper terlihat kalah oleh
  jarak glove-ke-bola. Bar 768: scorer + menit + frasa beatenBy
  terbaca, apex ring terlihat.

### 3.3 Shot 3 — `3-league.jpg` (sel 256): programme + HOW WE PLAY

- Seperti v2 §3.3 dipertahankan (sudah benar arahnya): headline
  "TIDELINE LEAGUE — 8 CLUBS" ≥54px, grid 8 klub, plate HOW WE PLAY
  dengan tiga diagram (arc/trap/triangle — diagram triangle digambar
  **lebar** mengikuti geometri v3), PLAY terbesar, satu baris ringkas.
  Diagram diperbesar: tiap diagram ≥240px lebar, label ≥18px.
- Membuktikan: K2/K4 (depth + originality + sistem punya rumah), K1
  enterable (PLAY).
- Bar 256: headline + grid 8 + PLAY + tiga diagram terbaca sebagai
  "liga yang bisa dimainkan dengan tiga sistem bernama". Detail pips/
  tabel adalah bonus, tidak load-bearing.

### 3.4 Shot 4 — `4-fulltime.jpg` (sel 256): full time + shot chart

- Seperti v2 §3.4 dipertahankan: "FULL TIME" ≥64px + skor ≥72px,
  pencetak gol + menit, empat pill besar, shot chart mini-pitch dari
  shotLog, mini tabel 8 baris, "NEXT: vs … — Enter" terbesar.
- Membuktikan: K1 "match that can end" + ledger memori terakumulasi.
- Bar 256: FULL TIME + skor + NEXT terbaca; shot chart terbaca sebagai
  pola titik di mini-pitch.

### 3.5 Bar keterbacaan global (gerbang capture)

- Contact sheet dossier-view dibangun (harness duel) dan dibaca visual
  pada 768/384/256 sebelum duel. Checklist per shot §3.1–3.4 wajib
  lulus semua; satu gagal = perbaiki dan capture ulang.
- Type floors di 1280: skor 44, GOAL 54, banner ≥30, pill ≥20, readout
  bola ≥24, headline programme ≥54, FULL TIME ≥64. Tidak ada teks
  load-bearing <16px di frame gameplay. Tidak ada plate menutupi mulut
  gawang, lingkaran tengah, atau jalur busur shot 2.
- Anggaran: sum screenshot ≤850KiB, dossier ≤1,35MiB target (cap 1,5MiB),
  sumber ≤148.000 byte tanpa truncation — ketiganya gerbang, dites.
  **(Patch Sesi B)** Anggaran sumber mengikuti §2.6: gerbang keras
  ≤153.600, target regang ≤150.000.

**(Patch Sesi B — bar dibuat objektif, bukan "terbaca tanpa zoom".)**
"Dapat dihitung tanpa zoom" tidak bisa dicek dua orang dengan hasil
sama. Bar diganti lantai piksel terukur pada ukuran judge (cover
1280→768 = ×0,6; sel 1280→256 = ×0,2) + checklist lulus/gagal yang
ditandatangani sesi build dengan sha256 sheet:

| Elemen | Lantai terukur | Cara cek |
|---|---|---|
| Bola di sel 256 (shot 2) | cakram ≥5px incl. outline; pisah bayangan ≥3px | ukur di sheet 256; gagal = naikkan radius/outline |
| "GOAL!" di sel 256 | cap-height ≥9px (54×0,2=10,8 ✓ rancangan) | sheet 256 |
| Skor di sel 256 | digit ≥8px (44×0,2=8,8 ✓) | sheet 256 |
| Banner headline di cover 768 | ≥17px (30×0,6=18 ✓) | sheet 768 |
| Vertex segitiga di cover 768 | jarak antar-vertex layar ≥55px (spanX190 sisi jauh: 190×0,82×0,6≈93 ✓; spanY130: 130×0,886×0,6≈69 ✓) | ukur 3 vertex di sheet 768 |
| Presser trap di cover 768 | 3 ring peran terpisah ≥25px layar satu sama lain | sheet 768 |
| Busur shot 2 di sel 256 | pita kontinu ≥2px lebar, bentang horizontal ≥35px layar | sheet 256 |
| Mulut gawang (kedua mode) | tinggi layar ≥70px, margin tepi ≥8px | projection.test (§4.1) |
| File screenshot | 4 file 1280×720 JPEG ≤256KiB, sum ≤850KiB | dossier.test |

Checklist visual per shot §3.1–3.4 tetap wajib, tetapi tiap butir
dinilai lulus/gagal terhadap lantai di atas; hasil + sha256 contact
sheet masuk laporan build. Satu gagal = perbaiki render/staging,
capture ulang — bar tidak boleh diturunkan di sesi build.

---

## 4. Rencana tes TDD (red dulu, 100% hijau)

Runner `node --test tests/*.test.js` (176 test v2 saat ini; catatan:
`node --test tests/` polos gagal di VM ini — build memakai glob file
atau `npm test` yang sudah terkonfirmasi jalan; Sesi B mengunci perintah
persisnya). Sim modules browser-free. Urutan: tulis tes baru/diubah →
jalankan → konfirmasi gagal karena fitur absen/berubah → implementasi →
hijau. Tes lama yang menamai fitur terhapus (§2.2) diubah sejalan di
commit yang sama — tidak ada tes yatim, tidak ada tes dihapus diam-diam.

**(Patch Sesi B)** Perintah terpin: `node --test tests/*.test.js` —
**172 test** saat ini (dijalankan Sesi B: 172 lolos/0 gagal, ±125
detik). `npm test` saat ini menjalankan `node --test tests/` yang
gagal; build membetulkan script package.json ke bentuk glob dalam
commit yang sama. Anggaran jam: run penuh ±2 menit; tangga §6
menganggarkan ≥4 run penuh (red, hijau geometri, hijau render, final)
= ±10 menit hanya untuk run — jangan rencanakan "satu run terakhir".

### 4.1 Tes baru

- `tests/projection.test.js` (baru): project monoton (y lebih besar →
  layar lebih rendah + skala lebih besar); kedua gawang tetap di dalam
  frame (project(goalLineL/R, mouthY0/Y1) di dalam 1280×720); skala
  pemain ∈ [0,85, 1,6] untuk semua y pitch; unproject(project(p)) = p
  (toleransi 1e-6) untuk grid titik pitch termasuk sudut; project
  deterministik (dua panggilan sama); fallback identitas: flag
  PROJECTION.enabled=false → project(p)=p (jalur fallback §2.1 ter-tes,
  bukan kode mati).
  **(Patch Sesi B, tambahan wajib):** mulut gawang layar ≥70px tinggi +
  margin tepi ≥8px di kedua mode; unproject titik di band tribun/HUD
  (di luar trapesium) ter-clamp ke pitch, tidak NaN; sudut dekat
  project(40,632)/(1240,632) di dalam frame; `worldPointer` hanya
  untuk PLAY — klik tombol PLAY programme (koordinat layar) tetap
  mengenai tombol di mode proyeksi (input.test); pilihan rekan
  pointer-down memilih pemain yang sama di kedua mode untuk titik
  layar yang sama-sama menunjuk pemain itu.
- `tests/widegeometry.test.js` (baru): triangleFor memilih area
  terbesar (konstruksi dua kandidat sah → yang lebar menang; regresi
  langsung atas bug v2 area-terkecil); segitiga sempit v2 (area 2000,
  spanX 100) → null di v3; boundary minArea 8999/9000, minSpanX
  189/190, minSide 89/90, maxSide 430/431; chain-match tetap wajib
  untuk garis; **bukti eksistensi**: AI-vs-AI seeds 1..20 menghasilkan
  ≥1 tick segitiga-lebar aktif + ≥1 umpan segitiga berjarak ≥160;
  trap tiga peran: target closer/locker/cover berjarak ≥60px satu sama
  lain pada konstruksi kanonik (trap terbaca sebagai tiga titik, bukan
  kerumunan); trap bubar stamina 39/aktif 40 (dipertahankan dari
  trap.test).

### 4.2 Tes lama yang diubah (enumerasi satu-satu)

- `tests/trap.test.js`: konstanta TRIANGLE/TRAP v3; triangleFor
  area-terbesar; support lebar (pemain ketiga bergerak ke ≥130px dari
  garis carrier→receiver); probe konjungsi cover v3 (angka dicatat).
- `tests/presentation.test.js`: tes radar/ticker/companion **diganti**
  (fitur dihapus §2.2): banner tunggal tanpa companion; scorer plate di
  band atas (rect tidak beririsan jalur busur fromX≥760→mulut gawang —
  tes geometri rect); scoreboardModel skor/clock tetap; readout bola
  ≥24px-equivalent (telemetryLine tetap, penempatan di band atas);
  tidak ada teks radar/ticker di stubCtx drawMatchHud.
- `tests/crowd.test.js`: zona tetap 4; erupsi gol asimetri tetap;
  gambar: tidak ada label zona/ad-board text di stubCtx drawCrowd;
  headR meletup > datar (massa membesar, bukan teks).
- `tests/shots.test.js`: cover v3 (segitiga lebar area≥9000 span≥190,
  pass ≥160, trap aktif, banner chain-match); goal v3 (capture +2,
  fromX≥760, apexPx≥28, zona asimetri, frasa cocok beatenBy); re-run
  seed terpilih → hash scoreline/scorers/stats identik.
- `tests/honesty.test.js`: ENTRY_TITLE v3 verbatim (§5) + tiap angka
  terhitung; "wide" ditegaskan TRIANGLE.minArea/minSpanX + bukti
  eksistensi widegeometry; "4 erupting stands" = CROWD_ZONES.length;
  tidak ada klaim radar/ticker tersisa di judul/plate.
- `tests/dossier.test.js`: cap sumber diperketat ≤148.000 byte (dari
  150×1024), tanpa truncation, dossier ≤1,35MiB target, sum ≤850KiB.
  **(Patch Sesi B)** Cap TIDAK diperketat: gerbang keras ≤153.600
  (150×1024, cap yang ada) tanpa truncation; ≤150.000 dicatat sebagai
  target regang di laporan build, bukan assert. Alasan §2.6: hitungan
  neto ±152,7KB; memaksa 148.000 memotong keterbacaan (A1) demi angka
  yang tidak menentukan tie-break (§10).
- `tests/outline.test.js`: headline render.js menyebut projection/
  project; hud.js tanpa literal radar/ticker; tidak ada TODO.
- `tests/ball.test.js`: arcTrail tetap; radius render bukan sim —
  tes sim tidak berubah (radius sim BALL.radius 9 tetap; render scale
  terpisah di config RENDER, dites projection/render-state).
- `tests/input.test.js`: unproject round-trip untuk pointer aim;
  mouse-only mencapai full-time (smoke §4.4); Tab/contextmenu
  preventDefault tetap.
- `tests/determinism.test.js`: tape termasuk segitiga lebar + trap +
  arc → hash identik dua run; proyeksi tidak masuk sim (hash sim sama
  dengan PROJECTION.enabled true/false — proyeksi murni render).
- `tests/match.test.js`, `tests/moves.test.js`, `tests/ai.test.js`,
  `tests/arcshot.test.js`, `tests/telemetry.test.js`: tetap hijau;
  ai.test ditambah support-lebar; moves.test last-light-lob tetap.

### 4.3 Kasus ekstrem → tes (setiap baris adalah tes)

| Kategori | Kasus | Perilaku diharapkan |
|---|---|---|
| Kosong | triangleFor tanpa owner/pass (bola loose bebas) | null, tidak throw |
| Kosong | Trap tanpa carrier di zona | null; press v1 tetap |
| Ekstrem | project di sudut pitch (40,88)/(1240,632) | Di dalam frame; skala ter-clamp [0,85,1,6] |
| Ekstrem | unproject di luar frame (pointer di tepi canvas) | Ter-clamp ke pitch, aim valid |
| Ekstrem | Shot charge maks, apex 50 | Busur + ring apex finite; bola tidak NaN |
| Batas | Segitiga area 8999 vs 9000; spanX 189 vs 190 | null vs sah |
| Batas | Dua kandidat segitiga sah | Area terbesar dipilih (regresi v2) |
| Batas | Trap stamina 39 vs 40 | Bubar vs aktif |
| Batas | Gol beatenBy reaction | Tanpa frasa "over the dive"; lob tidak fires |
| Batas | Scorer plate vs jalur busur | Rect plate tidak beririsan koridor fromX≥760 |
| Duplikat | Goal arc + bola di net tick berikutnya | Skor +1 sekali |
| Urutan | TrapWin + foul tick sama | Urutan v1 deterministik |
| Gagal | Seed-hunt cover 0/300 | Tangga §2.3 satu-satu tercatat; dilarang menulis state |
| Gagal | Proyeksi gagal bar 768 pada 14:00 | Fallback identitas terpin (§2.1/§6), tes tetap hijau |
| Malformed | `?shot=goal` seed tanpa arc sah | Fallback staging gol rising + laporan jujur; tidak diklaim arc |
| Tipe salah | seed non-integer ke stageShot | safeSeed=1 (perilaku v2 dipertahankan, dites) |
| Timeout/jaringan | Game tanpa network request | Smoke: nol request di luar game/ (§4.4) |

### 4.4 Gerbang sebelum commit/submit (urutan tetap)

1. **Tes 100% hijau**: seluruh tests/ (lama diubah + baru).
2. **Smoke tanpa manusia**: headless load nol console error; nol network
   request di luar game/; autopilot sampai full-time; keyboard-only dan
   mouse-only mencapai full-time; `?shot=` keempatnya `__shotReady`.
3. **Bar downscale §3.5** lulus pada contact sheet.
4. **Audit keamanan** bersih sebelum commit publik (security-audit.sh;
   tanpa secret/.env tertrack).
5. **Kit check 0 gagal** + dua-run dossier proof + mounted-output proof
   (unshare tmpfs; main.ts tanpa rmSync folder output) — oleh induk
   sebelum submit, build menyiapkan commit yang lulus 1–4.

---

## 5. Judul v3 (F1 spec-sheet, angka terhitung jujur)

Judul v2 (188 karakter) diganti: v3 membuang klaim telemetry sebagai
klausa judul (readout tetap ada di game, bukan lagi janji judul) dan
menambah klaim lebar yang ter-tes. Judul usulan (**197 karakter**,
dihitung programatis di sesi ini):

> TIDELINE DERBY v3: 11v11, 90-second matches, 12 named moves, 8 clubs, 6 pitches, 88 named players, 24 feats - wide one-touch triangles, 3-man quay trap, harbour arc over the dive, 4 erupting stands

Kejujuran per angka (honesty.test v3 menegaskan semuanya):
11v11 (MATCH.playersPerTeam), 90 (MATCH.matchSeconds), 12
(MOVES.length), 8 (CLUBS.length), 6 (PITCHES.length), 88 (jumlah squad
CLUBS), 24 (FEATS.length), 3-man (TRAP.roles.length = 3), 4
(CROWD_ZONES.length). Klausa: "wide one-touch triangles" = TRIANGLE
minArea 9000/minSpanX 190 + ONE_TOUCH_MAX_HOLD 0,6 + bukti eksistensi
widegeometry.test (tanpa bukti itu klausa dipotong, judul dihitung
ulang); "3-man quay trap" = Sistem B lebar (§2.3); "harbour arc over
the dive" = arcshot beatenBy height/reach ter-tes; "4 erupting stands"
= zona erupsi per ujung ter-tes crowd.test. Tidak ada frasa/judul/aset
lawan yang disalin; "harbour/quay/tideline" adalah dunia kita.
ENTRY_TITLE di config.js satu-satunya sumber; submit `--title`
menyalinnya verbatim. Perubahan hitungan apa pun = judul dihitung ulang
+ honesty.test diperbarui di commit yang sama.
**(Patch Sesi B)** Hitungan 197 karakter terverifikasi ulang Sesi B.
Bukti eksistensi "one-touch" diperketat: widegeometry.test wajib
menunjukkan ≥1 umpan segitiga-lebar dengan holdSeconds ≤0,6 **dan**
jarak umpan ≥160 pada seeds 1..20 — segitiga lebar tanpa umpan
one-touch tidak membuktikan klausa judul. Bila bukti itu gagal:
"one-touch" dipotong dari judul (judul dihitung ulang, honesty.test
diperbarui) — "wide triangles" boleh tetap bila geometri lebar
terbukti. Bonus kecepatan segitiga hanya pada chain-match (§2.3
patch) menjaga klausa tetap harfiah.

---

## 6. Risiko + tangga potong berjam (checkpoint WIB 8 Des)

Checkpoint induk: **12:45** Sesi A selesai (file ini) · **13:00** Sesi B
selesai (patch + putusan) · **15:00** tes hijau · **15:45** commit ·
R3 cutoff 17:00 · entries tutup 23:00.

| Jam | Syarat lolos | Bila telat, potong duluan (urutan) |
|---|---|---|
| 13:00 | Sesi B patch selesai; konstanta §2.3/§2.4 terpin final | Potong: tidak ada — B memotong scope, bukan menambah |
| 14:00 | Proyeksi (a) lolos smoke + bar cover 768 pada frame uji | **Fallback ke (b) flat-diperbesar** (project=identitas); §2.2–2.5 tetap |
| 14:30 | Probe geometri: konjungsi cover >0 pada seeds 1..50 | Tangga §2.3 (minArea→6500 → minSpanX→160); bila tetap 0, cover = pass panjang + trap tanpa segitiga dan klausa judul "wide" dipotong |
| 15:00 | Tes 100% hijau + smoke §4.4.2 | Potong fitur pendukung: diagram HOW WE PLAY diperkecil scope → shot chart tetap → tribun dekat disederhanakan. **Tidak pernah** memotong tes/smoke |
| 15:30 | 4 screenshot lulus bar §3.5 | Potong: capture ulang hanya shot gagal; bila shot 2 gagal 2×, terima fallback apex≥24 tercatat |
| 15:45 | Commit satu, audit keamanan bersih, laporan build | Bila tes belum hijau: **jangan commit untuk R3**; selesaikan gerbang untuk rute final (submit ≤22:00, receipt <23:00) atau tidak sama sekali |

**(Patch Sesi B — tangga diperbarui.)** Run tes penuh ±2 menit dan
fallback ±25–35 menit mengubah aritmetika jam:

| Jam | Syarat lolos | Bila telat |
|---|---|---|
| 13:00 | Build mulai: tes merah projection+widegeometry ditulis & gagal terkonfirmasi | — |
| 13:45 | Geometri+AI hijau (widegeometry+trap+ai); render dual-mode terpasang | Potong support-lebar ke target statis lebar (tetap ≥130px dari garis) |
| 14:00 | **Putusan mode render**: proyeksi lulus smoke + bar cover 768 frame uji | Fallback (b) dimulai segera; selesai ≤14:35 |
| 14:10 | Probe funnel seeds 1..100 (§3.1) selesai, pengekang pengikat diketahui | Satu pelonggaran tercatat; probe ulang 50 seed |
| 14:15 | **Checkpoint byte** ≤152.500 (§2.6) | Daftar potong §2.6 sebelum fitur lain |
| 14:35 | Mode render final terkunci (a atau b), smoke mouse-only lulus | Bila kedua mode gagal bar: **batal** (§12), lapor blocker |
| 15:00 | Tes 100% hijau + smoke §4.4 | Potong fitur pendukung (diagram → tribun dekat); **tidak pernah** tes/smoke/audit/kejujuran |
| 15:30 | 4 screenshot lulus bar objektif §3.5 | Capture ulang shot gagal saja; shot 2 gagal 2× → fallback apex≥24 tercatat |
| 15:45 | Commit satu + audit keamanan bersih + laporan | Tes belum hijau → jangan commit untuk R3; rute final ≤22:00 atau tidak sama sekali |

Risiko terbesar, berurutan:
1. **Proyeksi merusak keterbacaan sisi jauh / mouse aim.** Mitigasi:
   lantai skala 0,85, tes round-trip, gerbang 14:00 + fallback satu
   fungsi. Ini risiko terbesar karena menyentuh semua frame.
2. **Konjungsi cover lebar+trap langka di seed-hunt.** Mitigasi: probe
   14:30 sebelum hunt penuh; tangga pelonggaran terpin; support-lebar
   AI menaikkan frekuensi secara mekanik, bukan dengan menulis state.
3. **Anggaran dossier 50-byte.** Mitigasi: penghapusan §2.2 membiayai;
   cap diperketat 148.000; truncation = berhenti dan padatkan sumber
   (hapus duplikasi, bukan tes). **(Patch Sesi B: cap 148.000 ditolak;
   gerbang ≤153.600 + checkpoint byte 14:15 + daftar potong §2.6.)**
4. **Duel tidak decisive lagi.** Mitigasi §7.2: proxy utama wajib
   hidup, v3 wajib mengalahkan v1 head-to-head; gagal = tidak submit,
   v1 tetap pick (105 di dalam pool 200 tetap bermain final apa adanya).
5. **Grade v3 tidak selesai sebelum R3 judging.** Mitigasi: pick hanya
   pindah sesudah grade-finished readback (§7.3); v1 tetap pick R3
   bila readback tidak datang ±16:30.

**Garis merah yang tidak boleh dipotong pada jam berapa pun:** tes 100%
hijau, smoke tanpa manusia, audit keamanan sebelum commit, kejujuran
screenshot (staging lewat sim asli; dilarang menulis score/clock/state,
dilarang edit gambar), bar downscale, duel decisive sebelum submit.
Rantai verifikasi yang tidak muat sebelum deadline platform = tidak
submit (safeguard deadline).

---

## 7. Duel, pick-swap, dan batasan keras build

### 7.1 Batasan keras yang diwarisi (semua sesi build)

- Semua file hand-written via write/edit bertahap; dilarang cp template,
  dilarang skrip menulis file repo (B5).
- ≥5 giliran prosa sungguhan di sesi build (B6); entrypoint main.ts
  ≥1 baris authored dari ≥2 pesan write/edit (B7 — terpenuhi v1/v2;
  bila main.ts disentuh, pertahankan).
- Entrypoint tidak rmSync folder output (mkdir + overwrite isi saja);
  uji mounted-output sebelum submit (induk).
- Stdlib saja di main.ts; game tanpa network request; determinisme
  seeded (mulberry32 random.js; tanpa Math.random/Date.now di sim).
- Satu commit identitas `shifa-aulia <shifa-aulia@make.fun>`; bundle
  --no-discover + daftar sesi eksplisit (B8, induk).
- Jangan sentuh makefun-keypair.json / credentials; jangan jalankan
  makefun-key.mjs. Langkah uang butuh persetujuan Aulia — di luar build.

### 7.2 Gerbang duel v3 (S2, lebih keras dari v2 karena v2 gagal di sini)

Lawan: tetangga papan ronde terakhir terbit (R2 bila terbit saat duel,
selain itu R1 rank100–104) dari sheet Feed kompetisi yang benar-benar
diambil + starter house-game sebagai lantai + **v1 kita** head-to-head.
Protokol: prompt judge verbatim RULES, dua urutan slot per lawan, skor
game = mean(0.5+margin/10). **LOLOS-decisive v3** = W>L keseluruhan DAN
W≥2×L DAN mean margin call-menang ≥2,5 DAN lantai margin 5 dua urutan
DAN v3 mengalahkan v1 head-to-head. Proxy utama wajib hidup (probe 1
call dulu); proxy lite saja = berhenti, tidak submit — persis pola yang
membawa v2 ke 512 tidak diulang. Alasan judge proxy wajib dibaca: bila
alasan menyebut segitiga/trap/busur tidak terlihat, perbaiki
staging/render dan duel ulang maks 1×. Jujur: proxy Gemini ≠ judge
platform glm-5.3-flash; LOLOS adalah syarat memakai kuota, bukan bukti
top-50. Bukti top-50 hanya skor ronde server.

**(Patch Sesi B — gerbang duel TERPIN untuk induk; induk yang
menjalankan duel, sesi build tidak.)**

- **Lawan (7 game, 14 call):** sheet r100–r104 (5 lawan, sheet Feed
  yang benar-benar diambil) + v1 kita head-to-head + starter
  house-game sebagai lantai. Sheet v3 dan sheet lawan dibangun
  menjadi contact sheet dossier-view yang sama (cover 768 + sel di
  bawah) sebelum call pertama.
- **LOLOS-decisive** = SEMUA berikut: (1) W > L keseluruhan;
  (2) W ≥ 2×L; (3) mean margin call-menang ≥ 2,5; (4) lantai starter
  kalah margin 5 di **kedua** urutan slot; (5) v3 mengalahkan v1 di
  **kedua** urutan slot, dengan sheet v3 dan sheet v1 terverifikasi
  berbeda hash-nya (sha256 dicatat — sheet identik = duel tidak sah).
  Skor game = mean(0.5 + margin/10) per protokol platform.
- **Proxy:** probe 1 call ke gemini-3.5-flash (proxy utama) sebelum
  duel. Proxy utama harus hidup. Proxy lite saja TIDAK cukup —
  kecuali induk memutuskan lain **dengan alasan tertulis** di laporan
  duel (keputusan itu milik induk, bukan sesi build, dan tidak boleh
  diambil diam-diam sesudah melihat hasil lite).
- **Bila proxy utama tetap 429:** berhenti. Jangan ulangi pola v2
  (submit atas bukti lite margin 1–2). Urutan yang diizinkan:
  (a) tunggu + probe ulang maks 2× berjarak ≥15 menit selama jendela
  R3/final masih memuat rantai penuh; (b) bila tetap mati, v3 tidak
  disubmit untuk R3; induk boleh menilai rute final hanya bila proxy
  utama hidup sebelum 21:00 WIB dan seluruh gerbang §4.4 muat sebelum
  23:00; (c) bila tidak, v1 tetap pick, v3 tidak disubmit, laporan
  menyatakan duel tidak terlaksana (bukan "kalah duel").
- **Gagal gerbang = tidak submit.** v1 tetap pick. Tidak ada
  "submit untuk melihat skor ronde" — kuota dan pick v1 (105, di
  dalam pool 200) tidak dipertaruhkan untuk rasa penasaran.
- **Bukti yang wajib dilampirkan induk:** sha256 tiap sheet (v3, v1,
  r100–r104, starter), log duel mentah (tiap call: urutan slot,
  winner, margin, alasan), hasil probe proxy utama, dan hitungan
  W/L + mean margin yang bisa dihitung ulang dari log. Alasan proxy
  wajib dibaca: bila alasan menyebut segitiga/trap/busur tidak
  terlihat, itu kegagalan bar §3.5 yang lolos — perbaiki staging/
  render, capture ulang, duel ulang maks 1×.

### 7.3 Pick-swap-rating (induk; build tidak menyentuh pick)

v1 sudah terkunci sebagai pick (terverifikasi induk). Sesudah duel
LOLOS: re-read quota → submit v3 (judul ENTRY_TITLE v3 verbatim) →
konfirmasi grade selesai (status readback) → pindahkan pick ke v3
sebelum cutoff R3 17:00 (readback lagi) → baca skor R3 v3 → bandingkan
**skor micro** dengan v1 733985 (bukan rank — field antar-ronde
berbeda): v3 > v1 pertahankan v3; v3 ≤ v1 pindah balik ke v1 sebelum
entries close 23:00. Bila grade v3 belum selesai ±16:30, v1 tetap pick
R3; v3 dinilai untuk rute final hanya bila duel LOLOS-decisive dan
receipt <23:00 (final heat menilai ulang dari nol; artefak terbukti
lebih kuat yang dipilih).

### 7.4 Daftar file yang diubah sesi build (perkiraan berbasis diff nyata)

Game (enumerasi satu-satu):
- `game/src/config.js` — ENTRY_TITLE v3, TRIANGLE/TRAP v3, RENDER
  (skala pemain/bola), PROJECTION konstanta.
- `game/src/render.js` — project/unproject, pitch trapesium, pemain/
  bola besar, pita busur, tiga lane trap, hapus beams/label AIM.
- `game/src/hud.js` — scoreboard broadcast, banner tunggal, scorer
  plate band-atas, readout bola besar, hapus radar/ticker/companion,
  diagram HOW WE PLAY lebar.
- `game/src/crowd.js` — tribun massa warna/gerak, hapus boards/label.
- `game/src/moves.js` — triangleFor area-terbesar + span.
- `game/src/ai.js` — support lebar segitiga, target trap lebar.
- `game/src/input.js` — unproject pointer aim/moveTarget.
- `game/src/main.js` — wiring unproject (hanya bila perlu; urutan
  impor dipertahankan).
- `game/src/shots.js` — coverScore/goalScore v3.
- Tidak diubah: arcshot.js, ball.js, match.js (kecuali wiring
  konstanta), stamina.js, clubs.js, pitches.js, feats.js, league.js,
  sound.js, random.js, main.ts (kecuali putusan Sesi B), vendor/.
Tes: baru projection.test.js + widegeometry.test.js; diubah trap,
presentation, crowd, shots, honesty, dossier, outline, input,
determinism, ai (§4.2). Aset: screenshots/1-cover.jpg, 2-goal.jpg,
3-league.jpg, 4-fulltime.jpg (capture ulang semua — render berubah);
shots.json (seed baru hasil hunt).

---

## 8. Checklist kriteria final + pelajaran yang diterapkan

Checklist final (G6 + kejujuran/keterbacaan S): tiap angka di artefak
ada sumbernya (konstanta config, dites honesty); screenshot dan kode
cocok (staging sim asli, tidak ada plate tanpa mekanik); tidak ada
placeholder/kontrol bohong; huruf+kontras terbaca saat dikecilkan (bar
§3.5); navigasi jelas (PLAY/NEXT terbesar). Kriteria final dinilai
terhadap 5 kriteria verbatim §1.0, bukan proksi dev (A4; blind rounds
menilai dengan kriteria yang sama).

Pelajaran 12-checklist yang diterapkan v3:
- **A1** Keterbacaan di atas ukuran file: semua ukuran dirancang dari
  bar 768/256 dulu; anggaran dossier dibiayai penghapusan, bukan
  memotong keterbacaan.
- **A2** Perubahan BESAR menjawab kriteria teratas: proyeksi + geometri
  lebar + declutter menyerang K1/K3/K4 lalu K2 (§1.7); kosmetik ditolak.
- **A3** Pick hanya pindah atas bukti server: pick-swap R3 skor micro
  vs 733985 (§7.3); duel margin adalah proksi.
- **A4** Kriteria FINAL di atas proksi dev: §8 checklist verbatim.
- **B5** Hand-written via write/edit; tanpa cp/skrip penulis repo.
- **B6** ≥5 giliran prosa sesi build (narasi keputusan proyeksi/
  geometri, bukan tool-only).
- **B7** Entrypoint ≥2 pesan write/edit (diwarisi; dijaga bila disentuh).
- **B8** Bundle --no-discover + sesi eksplisit (induk).
- **C9** Lock-first: v1 terkunci; v3 hanya jadi pick sesudah grade +
  duel decisive + skor ronde.
- **C10** Deadline platform: submit sampai close, pick terverifikasi
  sebelum close; rantai tidak muat = tidak submit.

Putusan Sesi A v3: **LAYAK BUILD BERSYARAT** — syaratnya konstanta
terpin §2.3–2.4, gerbang fallback 14:00 §6, bar §3.5, tes §4, dan duel
§7.2. Sesi B wajib mengkritik terutama: (1) kelayakan proyeksi dalam
jendela 13:00–15:00 terhadap kode render nyata; (2) frekuensi
konjungsi segitiga-lebar+trap (probe sebelum hunt); (3) anggaran
148.000 byte sesudah penghapusan §2.2 dihitung dari file nyata;
(4) apakah scorer plate band-atas bertabrakan dengan banner/scoreboard
pada tick gol (bannerModel null saat phase goal — verifikasi).

---

## 9. G6 — Final-criteria checklist (patch Sesi B)

Final heat menilai ulang dari nol pada 5 kriteria FINAL verbatim
RULES.txt "The judge" (A4: dev rate tidak ditimbang di final; blind
rounds memakai kriteria yang sama, tetapi final heat yang menentukan
bayaran). Rancangan v3 dinilai terhadap kriteria FINAL, bukan proksi
dev. Build dinyatakan siap duel hanya bila kolom "syarat lolos"
terpenuhi semua.

| # | Kriteria FINAL (verbatim) | Bukti yang terlihat di artifact | Kelemahan tersisa v3 | Syarat lolos sebelum duel |
|---|---|---|---|---|
| 1 | "A complete soccer game, shown in screenshots of the game itself: a pitch, two goals, two teams, a ball, a scoreboard and a clock, with a match that can end. An entry that is not a playable game loses to one that is." | Cover: pitch trapesium penuh, 2 gawang, 22 pemain 2 kit, bola mid-pass, scoreboard 44px + clock; shot 4 FULL TIME + NEXT | Trapesium memampatkan sisi jauh: gawang jauh-sisi bisa terbaca lebih kecil; plate GOAL menutupi tribun tengah | Bar §3.5: mulut gawang ≥70px kedua mode; skor+clock terbaca 768 & 256; smoke mouse-only & keyboard-only sampai full-time; tidak ada plate di atas mulut gawang/lingkaran tengah |
| 2 | "Fun and depth: passing, pressing, shooting and stamina that reward shaping a move rather than chasing the ball." | Segitiga lebar (span≥190) + 3 lane trap + ring peran + stamina bar presser + Shape pill di cover; diagram HOW WE PLAY shot 3 | Konjungsi segitiga+trap bisa langka (probe funnel §3.1); area-terbesar bisa memilih geometri tak terlibat move (pagar GK+chain §2.3) | Probe funnel >0 sesudah maks 2 pelonggaran tercatat; bukti eksistensi one-touch §5; trap bubar stamina 39/40 dites; banner↔geometri chain-match di cover |
| 3 | "Feel and polish: a pass that travels, a shot that rises, and a crowd that reacts to the ball crossing the line." | Cover: pita pass + readout px/s; shot 2: pita busur kontinu + ring apex + glove tertinggal + tribun ujung meletup vs ujung datar | Busur di sel 256 tetap elemen terkecil; erupsi pada tick +2 harus sudah ≥0,8 | Bar §3.5 shot 2 (busur ≥2px/≥35px, bola ≥5px, GOAL ≥9px); zona ujung ≥0,8 & lawan ≤0,2 pada tick capture (shots.test); antisipasi shot ≤0,49 sebelum garis (crowd.test) |
| 4 | "Look and originality: a pitch with marked areas, readable kits, a ball that reads at speed, and a scoreboard. An entry copying an existing commercial game's names, characters, art, music or levels loses to an original one." | Marked areas terproyeksi, kit 32×42 skala kedalaman, bola r13 + outline + trail, scoreboard broadcast; identitas harbour orisinal (8 klub fiktif) | Pemain jauh skala 0,85 bisa kalah dari pemain dekat 1,6; tribun massa bisa mengotori tepi pitch | Lantai skala 0,85 dites; kit contrast clubs.test tetap hijau; tidak ada teks load-bearing <16px; tidak ada nama/frasa/aset lawan (r100 hanya pola tribun/scoreboard) |
| 5 | "Structure: the outline shows the game's own source split into files with one clear job each, named for what they do." | 19 file satu-job; render.js headline menyebut projection/project; moves/ai/crowd headline sesuai job; outline tanpa truncation | Sumber ±152,7KB dekat cap: truncation akan memotong file terakhir dari outline diam-diam | Sumber ≤153.600 tanpa baris "left out" (dossier.test); outline.test hijau; outline dibaca pra-commit dan dicatat di laporan build |

Aturan keputusan judge: "The first criterion on which the two entries
differ decides, unless a later one differs by much more." Karena itu
kriteria 1 adalah gerbang: v3 yang kalah keterbacaan kriteria 1 dari
v1 tidak diselamatkan kriteria 2–3. Duel §7.2 menguji urutan ini
secara head-to-head melawan v1.

---

## 10. Tie-break check (S5) (patch Sesi B)

Mekanisme tie-break RULES.txt yang sebenarnya (bukan asumsi umum):

- **Skor sama persis (exact tie on win rate):** yang menang adalah
  yang mengambil lebih banyak game playoff di antara yang seri, lalu
  **receipt lebih awal** ("the first of the tied entries submitted
  places first"). Seri yang ditampilkan (interval 90% tumpang tindih)
  tidak memindahkan tempat.
- **Kursi pool final 200:** papan dev memberi tiap entrant tempatnya
  sendiri; seri di garis kursi diputuskan urutan papan — entrant
  dengan rate sama dengan kursi terakhir tetapi terurut sesudahnya
  terpotong.
- **Dossier byte-identical:** berbagi satu rate; receipt lebih awal
  di atas salinannya. (Tidak relevan: v3 berbeda dari v1/v2.)
- **Ukuran file BUKAN tie-break di kompetisi ini.** Tidak ada baris
  RULES yang memberi tempat karena sumber lebih kecil. Ukuran hanya
  berpengaruh lewat dua jalur tidak langsung: (a) truncation dossier
  (teks >163.840 byte memotong outline → kriteria 5 rusak); (b)
  screenshot >256KiB atau dossier >1,5MiB gagal gate.

Posisi v3:

- **Receipt:** v3 selalu lebih lambat dari v1 (733985, receipt R1).
  Pada seri persis melawan v1, v3 kalah tie-break. Tidak ada cara
  memperbaikinya selain skor lebih tinggi — ini alasan tambahan
  gerbang duel §7.2 menuntut v3 mengalahkan v1 di dua urutan, bukan
  sekadar seri.
- **Ukuran sumber:** v1 125.771 byte (terverifikasi Sesi B dari git
  6d7f831), v2 153.550, v3 target ±152,7KB (gerbang ≤153.600).
  v3 lebih besar dari v1 tetapi di bawah cap truncation 163.840 —
  outline utuh, kriteria 5 tidak dirugikan ukuran. Mengejar ukuran
  v1 akan memotong sistem v2/v3 yang menjadi bukti kriteria 2–3;
  A1 melarang mengorbankan keterbacaan demi ukuran.
- **Set screenshot + outline:** 4 screenshot lengkap (cover + 3 sel)
  dan outline 19 file satu-job adalah kelengkapan maksimum format
  ini; yang dijaga build: tidak ada truncation, headline deklarasi
  tiap file menyebut job-nya (outline.test), screenshot sum ≤850KiB
  agar dossier ≤1,5MiB.
- **Yang tidak boleh dikorbankan demi tie-break:** tidak ada. Karena
  ukuran bukan tie-break, tidak ada trade-off yang sah antara ukuran
  dan kriteria 1–4. Satu-satunya "tie-break" yang bisa dimenangkan
  v3 adalah skor: submit sedini mungkin sesudah gerbang lulus
  (receipt lebih awal mengalahkan seri melawan field, bukan melawan
  v1) — tangga §6 menjaga commit 15:45 agar receipt R3 mungkin.

---

## 11. Checklist kejujuran faktual + keterbacaan — gerbang lulus/gagal (patch Sesi B)

Checklist ini adalah **gerbang**: build yang gagal satu butir ditolak
sebelum kode ditulis ulang/di-commit — urutannya: (1) tes §4 hijau →
(2) checklist ini lulus pada contact sheet + outline → (3) baru
commit → (4) duel §7.2 → (5) submit. Commit sebelum checklist lulus
dilarang; duel sebelum checklist lulus dilarang. Tiap butir punya
cara cek dan bukti; "kira-kira jujur" bukan lulus.

| # | Gerbang | Cara cek (bisa dijalankan sesi build) | Bukti |
|---|---|---|---|
| J1 | Tiap angka judul/UI/telemetri ada konstanta sumbernya | honesty.test: 11v11/90/12/8/6/88/24/3-man/4 stands terhitung dari config; readout bola dari ballTelemetry (px/s, apex tersimpan, %) | output tes hijau |
| J2 | Klausa judul terbukti mekaniknya | widegeometry: segitiga lebar + umpan one-touch ≥160; arcshot: gol beatenBy height/reach; crowd: erupsi per ujung; trap: bubar stamina | output tes hijau; klausa gagal = judul dipotong (§5) |
| J3 | Screenshot cocok dengan source outline | staging hanya autopilot stepMatch + seed-hunt; tidak ada penulisan score/clock/state (grep shots.js: tidak ada assignment ke state.score/clock di staging); tiap plate di screenshot punya fungsi gambar + mekanik di outline | grep bersih + shots.test re-run hash identik |
| J4 | Tidak ada kosong/rusak/placeholder | smoke: nol console error, nol network request di luar game/, `?shot=` 4× __shotReady; grep TODO/placeholder/lorem di game/src = 0 | log smoke + grep |
| J5 | Tiap kontrol melakukan yang dikatakannya | smoke keyboard-only & mouse-only sampai full-time; klik PLAY/NEXT programme/fulltime bekerja di kedua mode render (§4.1) | log smoke |
| J6 | Huruf+kontras terbaca saat dikecilkan | lantai piksel §3.5 pada sheet 768/384/256; tidak ada teks load-bearing <16px di 1280 | checklist §3.5 ditandatangani + sha256 sheet |
| J7 | Navigasi jelas sekilas | PLAY terbesar di shot 3, NEXT terbesar di shot 4 (bar 256 §3.3–3.4); scoreboard satu baris terbaca cover | sheet 256 |
| J8 | Tidak ada plate menutupi bukti | tes rect: scorer plate tidak beririsan koridor busur; tidak ada plate di mulut gawang/lingkaran tengah (presentation.test) | output tes hijau |
| J9 | Gambar asli, bukan editan | capture hanya dari browser render game sendiri; tidak ada komposit/edit pasca-capture; shots.json seed tercatat | shots.json + laporan capture |

Kegagalan J1–J3 (kejujuran) menghukum lebih berat daripada kekurangan
fitur (instruksi judge + checklist S): build yang gagal J1–J3
diperbaiki dengan memotong klaim (judul/plate) atau memperbaiki
mekanik — tidak pernah dengan mengedit screenshot. Kegagalan J6–J8
diperbaiki di render/staging dan capture ulang.

---

## 12. Putusan Sesi B — LAYAK / TIDAK LAYAK (patch Sesi B)

**Putusan: LAYAK BUILD BERSYARAT.** Sesi build boleh jalan dengan
rencana ter-patch ini. Syarat wajib:

1. Layout dual-mode terpin §2.1 dibangun sejak edit render pertama;
   kedua mode lulus projection.test. Putusan mode pada 14:00;
   fallback selesai ≤14:35 bila dipilih.
2. Perintah tes terpin `node --test tests/*.test.js` (172 test saat
   ini); package.json dibetulkan sejalan. Tes ditulis merah dulu
   (§4), 100% hijau pada 15:00.
3. Probe funnel §3.1 pada 14:10; pelonggaran mengikuti pengekang
   pengikat, maks 2, tercatat. Bukti eksistensi one-touch §5.
4. Checkpoint byte 14:15 ≤152.500; gerbang keras ≤153.600 tanpa
   truncation (§2.6).
5. Bar objektif §3.5 + checklist kejujuran §11 lulus **sebelum**
   commit; urutan §11 tidak boleh dibalik.
6. Duel hanya oleh induk dengan gerbang terpin §7.2 (proxy utama
   hidup; gagal = tidak submit; v1 tetap pick). Build tidak menyentuh
   pick, bundle, submit.
7. Satu commit 15:45 sesudah audit keamanan bersih; laporan build
   memuat: mode render terpilih, angka probe funnel, byte checkpoint,
   sha256 contact sheet + checklist §3.5/§11, hasil tes.

**Kondisi batal — build berhenti dan lapor blocker (bukan memaksa):**

- Kedua mode render gagal bar cover 768 pada 14:35 → berhenti;
  laporkan mode mana gagal di elemen apa; v1 tetap pick.
- Tes belum 100% hijau pada 15:00 dan penyebabnya bukan satu tes
  yang bisa diperbaiki <30 menit → jangan commit untuk R3; induk
  menilai rute final (submit ≤22:00) hanya bila seluruh gerbang
  §4.4+§11 muat sebelum 23:00.
- Probe funnel 0 sesudah 2 pelonggaran tercatat DAN cover fallback
  (pass panjang + trap) juga 0 → berhenti; screenshot jujur tidak
  bisa dibuat, klaim tidak boleh dikarang.
- Smoke menemukan deadlock/crash yang tidak hilang sesudah satu
  putaran perbaikan terarah → berhenti.
- Byte >153.600 sesudah daftar potong §2.6 habis → berhenti sebelum
  commit (truncation merusak kriteria 5 diam-diam).

Bila TIDAK LAYAK muncul di tengah build: perubahan minimal yang
membuatnya layak adalah (a) mode flat (b) penuh dengan geometri
lebar + declutter (rencana ini sudah memuatnya sebagai fallback),
atau (b) cover tanpa klausa "wide" (§3.1). Di luar dua itu tidak ada
perubahan minimal yang jujur dalam sisa jendela — menyatakan
sebaliknya akan mengarang. Risiko sisa terbesar: konjungsi cover
(probe 14:10 adalah titik penentu) dan keterbacaan sisi jauh
proyeksi (putusan 14:00). Keduanya punya gerbang jam dan fallback
terpin; tidak ada risiko sisa yang tidak tergerbang.
