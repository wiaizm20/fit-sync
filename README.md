# Fit Sync

A personal food, gym and run tracker that runs as a Home Screen web app on iPhone. Plain HTML, CSS and JavaScript with no build step.

- Everything you enter is stored in the browser on your own device. Nothing personal is in this repository.
- An iPhone Shortcut named "Fit Sync" copies active calories and steps from Apple Health, and `sync.js` reads that text.
- Basic foods are built in (`basic.json`, from USDA FoodData Central's FNDDS 2021-2023 and SR Legacy lists, public domain). Brands and barcodes use Open Food Facts (Open Database License), then USDA.
- `zxing/` is the zxing-wasm barcode reader (MIT). `fonts/` is Barlow (SIL Open Font License).

To release a change, raise the number in `index.html`, `sw.js` (`fit-N` and each `?N`) and `VER` in `app.js`.
- Pictures picked in Settings are stored in this phone's browser storage (`fit-pics`) and in backup files, never here. All artwork in the app is original.
- Oxanium and Barlow are under the SIL Open Font License.
