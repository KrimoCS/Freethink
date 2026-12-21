export const formats =
  ".pdf,.docx,.pptx,.txt,.md,.csv,.tsv,.jpg,.jpeg,.webp,.png,.bmp";
const libs = new Map<string, Promise<void>>();
function load(src: string) {
  if (!libs.has(src))
    libs.set(
      src,
      new Promise<void>((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.onload = () => resolve();
        s.onerror = () => {
          libs.delete(src);
          reject(
            new Error(
              "The document reader couldn’t load. Try again or paste the text.",
            ),
          );
        };
        document.head.appendChild(s);
      }),
    );
  return libs.get(src)!;
}
async function office(file: File, slides: boolean) {
  await load("/vendor/jszip.min.js");
  const zip = await (window as any).JSZip.loadAsync(file);
  const paths: string[] = slides
    ? Object.keys(zip.files)
        .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
        .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    : ["word/document.xml"];
  const lines: string[] = [];
  const nodes = (el: Element | Document, tag: string) =>
    Array.from(el.getElementsByTagNameNS("*", tag));
  const content = (el: Element) =>
    nodes(el, "t")
      .map((t) => t.textContent)
      .join("")
      .trim();
  for (const path of paths) {
    const doc = new DOMParser().parseFromString(
      await zip.file(path).async("string"),
      "application/xml",
    );
    if (slides) {
      lines.push(nodes(doc, "p").map(content).join("\n"));
      continue;
    }
    const body = nodes(doc, "body")[0];
    for (const child of Array.from(body.children)) {
      if (child.localName === "tbl")
        for (const row of nodes(child, "tr")) {
          lines.push(
            nodes(row, "tc")
              .map((cell) =>
                nodes(cell, "p").map(content).filter(Boolean).join(" • "),
              )
              .join(" | "),
          );
        }
      else if (child.localName === "p") lines.push(content(child));
      else lines.push(nodes(child, "p").map(content).join("\n"));
    }
  }
  return lines.join("\n");
}
function pdfLines(items: any[]) {
  const groups: {
    y: number;
    pieces: { x: number; text: string; width: number }[];
  }[] = [];
  for (const item of items
    .filter((i) => i.str?.trim())
    .sort((a, b) => b.transform[5] - a.transform[5])) {
    const [, , , , x, y] = item.transform;
    if (!groups.length || Math.abs(groups[groups.length - 1].y - y) > 3.5)
      groups.push({ y, pieces: [] });
    groups[groups.length - 1].pieces.push({
      x,
      text: item.str,
      width: item.width,
    });
  }
  return groups
    .map((g) =>
      g.pieces
        .sort((a, b) => a.x - b.x)
        .map((p, i, arr) => {
          const prior = arr[i - 1];
          const dx = prior ? p.x - (prior.x + prior.width) : 0;
          return (dx > 24 ? " | " : dx > 1 ? " " : "") + p.text;
        })
        .join(""),
    )
    .join("\n");
}
export async function readFiles(files: File[], update: (v: string) => void) {
  let worker: any;
  async function recognize(source: File | HTMLCanvasElement) {
    if (!worker) {
      await load("/ocr/tesseract.min.js");
      const path = location.origin + "/ocr";
      worker = await (window as any).Tesseract.createWorker("eng", 1, {
        workerPath: path + "/worker.min.js",
        corePath: path + "/tesseract-core-lstm.js",
        langPath: path,
        workerBlobURL: false,
        cacheMethod: "none",
        gzip: false,
      });
    }
    return (await worker.recognize(source)).data.text as string;
  }
  const results: string[] = [];
  try {
    for (const file of files) {
      if (file.size > 40 * 1024 * 1024)
        throw new Error(
          "Choose a file under 40 MB or paste the relevant pages.",
        );
      let txt = "";
      const ext = file.name.split(".").pop()?.toLowerCase();
      update("Reading " + file.name + "…");
      try {
        if (ext === "pdf") {
          const url = location.origin + "/vendor/pdf.min.mjs",
            pdf = await import(/* @vite-ignore */ url);
          pdf.GlobalWorkerOptions.workerSrc =
            location.origin + "/vendor/pdf.worker.min.mjs";
          const resources = location.origin + "/vendor/";
          const loading = pdf.getDocument({
            data: new Uint8Array(await file.arrayBuffer()),
            isEvalSupported: false,
            standardFontDataUrl: resources + "standard_fonts/",
            cMapUrl: resources + "cmaps/",
            cMapPacked: true,
            wasmUrl: resources + "wasm/",
          });

          try {
            const doc = await loading.promise;
            for (let i = 1; i <= doc.numPages; i++) {
              const page = await doc.getPage(i);
              let line = pdfLines((await page.getTextContent()).items);
              if (line.trim().length < 18) {
                update("Scanning page " + i + " of " + doc.numPages + "…");
                const canvas = document.createElement("canvas"),
                  size = page.getViewport({ scale: 1 }),
                  viewport = page.getViewport({
                    scale: Math.min(
                      2.5,
                      2400 / Math.max(size.width, size.height),
                    ),
                  });
                canvas.width = viewport.width;
                canvas.height = viewport.height;
                await page.render({
                  canvas,
                  canvasContext: canvas.getContext("2d"),
                  viewport,
                }).promise;
                const ocr = await recognize(canvas);
                if (ocr.trim().length > line.trim().length) line = ocr;
              }
              txt += line + "\n";
              page.cleanup();
            }
          } finally {
            await loading.destroy();
          }
        } else if (ext === "docx" || ext === "pptx")
          txt = await office(file, ext === "pptx");
        else if (/^(jpe?g|png|webp|bmp)$/.test(ext || "")) {
          update("Scanning image…");
          txt = await recognize(file);
        } else if (
          /^(md|txt|tsv|csv)$/.test(ext || "") ||
          file.type.startsWith("text/")
        )
          txt = await file.text();
        else throw new Error();
      } catch {
        throw new Error(
          "Couldn’t read " +
            file.name +
            ". Try a PDF, DOCX, PPTX, image or plain text.",
        );
      }
      if (!txt.trim())
        throw new Error(
          "No readable text found in " +
            file.name +
            ". Try a clearer scan or paste the text.",
        );
      results.push(txt.trim());
    }
  } finally {
    if (worker) await worker.terminate();
  }
  return results.join("\n\n");
}
