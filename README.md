# HGR Portal

Web portal internal untuk membaca data properti dari Google Spreadsheet dan menampilkannya sebagai dashboard operasional.

## Fitur Saat Ini

- Dashboard awal HGR Portal.
- Summary Unit dari sheet rekapitulasi.
- Summary Stok dan detail unit ready 100%.
- Open Blok dengan status Available, Hold, Booking, Proses, dan Belum Bisa Dijual.
- Attention Data Hold dengan indikator deadline.
- Aktivitas Open Blok berbentuk running text untuk data Hold dan Proses.
- Dark mode, search, refresh, dan last update.

## Struktur File

- `Code.gs`: backend Google Apps Script untuk mengambil data spreadsheet.
- `Index.html`: frontend HGR Portal.
- `appsscript.json`: konfigurasi Apps Script.
- `package.json`: helper script untuk push via clasp.

## Catatan

Repo ini berisi source code portal. File `.clasp.json` tidak dipush karena berisi koneksi project Apps Script lokal.

Untuk menghilangkan banner bawaan Google Apps Script, tahap berikutnya adalah memindahkan frontend ke GitHub Pages dan memakai Apps Script sebagai API backend.
