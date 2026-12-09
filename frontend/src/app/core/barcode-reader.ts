/**
 * Thin wrapper over barcode reading. Uses the browser's own BarcodeDetector where it reads food barcodes
 * (Chrome on Android); elsewhere (Safari on iPhone) loads a WebAssembly reader, served with the app, only
 * when the scanner opens.
 */

/** What a reader needs to do: find barcodes in a video frame. */
export interface BarcodeReader {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}

/** Barcodes on food packaging. */
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

interface NativeDetector {
  getSupportedFormats(): Promise<string[]>;
  new (options: { formats: string[] }): BarcodeReader;
}

/** A reader for food barcodes. */
export async function createBarcodeReader(): Promise<BarcodeReader> {
  const native = (globalThis as { BarcodeDetector?: NativeDetector }).BarcodeDetector;
  if (native) {
    const supported = await native.getSupportedFormats().catch(() => [] as string[]);
    const formats = FORMATS.filter((f) => supported.includes(f));
    if (formats.length) return new native({ formats });
  }
  const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill');
  prepareZXingModule({
    overrides: {
      // Our own copy (see angular.json), not a CDN.
      locateFile: (path: string, prefix: string) =>
        path.endsWith('.wasm') ? new URL(`zxing/${path}`, document.baseURI).href : prefix + path,
    },
  });
  return new BarcodeDetector({ formats: FORMATS as ('ean_13' | 'ean_8' | 'upc_a' | 'upc_e')[] });
}
