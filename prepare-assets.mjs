import {
  copyFileSync as copy,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { gunzipSync } from "node:zlib";
for (const dir of ["public/fonts", "public/vendor", "public/ocr"])
  mkdirSync(dir, { recursive: true });
// Vite copies public/ verbatim, independently of dev server file restrictions.
for (const file of readdirSync("public", { recursive: true, withFileTypes: true })) {
  if (
    file.isSymbolicLink() ||
    /^(?:\.env(?:\..*)?|\.npmrc|\.yarnrc\.yml|\.git)$|\.(?:pem|key|p12|pfx)$/i.test(file.name)
  )
    throw new Error("Remove private configuration, keys or links from public/ before serving.");
}
const install = (src, dest) => copy("node_modules/" + src, "public/" + dest);
for (const name of ["pdf.min.mjs", "pdf.worker.min.mjs"])
  install("pdfjs-dist/build/" + name, "vendor/" + name);
for (const name of ["tesseract.min.js", "worker.min.js"])
  install("tesseract.js/dist/" + name, "ocr/" + name);
for (const ext of ["wasm", "js"])
  install(
    "tesseract.js-core/tesseract-core-lstm." + ext,
    "ocr/tesseract-core-lstm." + ext,
  );
install("jszip/dist/jszip.min.js", "vendor/jszip.min.js");
install(
  "@fontsource-variable/caveat/files/caveat-latin-wght-normal.woff2",
  "fonts/caveat.woff2",
);
install(
  "@fontsource-variable/dm-sans/files/dm-sans-latin-standard-normal.woff2",
  "fonts/dm.woff2",
);
writeFileSync(
  "public/ocr/eng.traineddata",
  gunzipSync(
    readFileSync(
      "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
    ),
  ),
);
for (const [src, dest] of [
  ["pdfjs-dist/LICENSE", "vendor/pdf-license.txt"],
  ["jszip/LICENSE.markdown", "vendor/jszip-license.txt"],
  ["tesseract.js/LICENSE.md", "ocr/license.md"],
  ["tesseract.js-core/LICENSE", "ocr/core-license.txt"],
  ["@fontsource-variable/dm-sans/LICENSE", "fonts/dm-LICENSE.txt"],
  ["@fontsource-variable/caveat/LICENSE", "fonts/caveat-LICENSE.txt"],
])
  install(src, dest);
for (const reader of ["tesseract.min.js", "worker.min.js"])
  install(
    "tesseract.js/dist/" + reader + ".LICENSE.txt",
    "ocr/" + reader + ".LICENSE.txt",
  );
copy("eng-license.txt", "public/ocr/eng-license.txt");
for (const pkg of ["react", "react-dom", "lucide-react"])
  install(pkg + "/LICENSE", "vendor/" + pkg + "-license.txt");
for (const folder of ["standard_fonts", "cmaps", "wasm"]) {
  mkdirSync("public/vendor/" + folder, { recursive: true });
  for (const name of readdirSync("node_modules/pdfjs-dist/" + folder)) {
    if (name.toLowerCase().includes("quickjs")) continue;
    install(
      "pdfjs-dist/" + folder + "/" + name,
      "vendor/" + folder + "/" + name,
    );
  }
}
