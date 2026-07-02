// ============================================
// AdaFiyat — Galeri görselinden barkod çözme (platformdan bağımsız)
// ----------------------------------------------------------------
// expo-camera'nın scanFromURLAsync'i iOS'ta statik görselden YALNIZCA QR okur;
// EAN-13/UPC gibi ürün barkodlarını okumaz. Bu servis görseli saf JS ile çözer
// (expo-image-manipulator + jpeg-js + @zxing/library) → hem iOS hem Android'de,
// Expo Go üzerinde, yeniden derleme GEREKMEDEN çalışır. Kamerayla CANLI tarama akışı
// değişmez.
//
// OKUMA BAŞARISI: Zor görselleri de okuyabilmek için çok aşamalı, SIRALI bir
// deneme zinciri uygulanır ve İLK BAŞARILI okumada hemen durulur:
//   1) Boyut: 400 → 600 → 800 → 1000 px (artan; küçük olan hızlı ve çoğu durumda yeter)
//   2) Döndürme: 0° → 90° → 180° → 270° (eğik/ters çekilmiş barkodlar)
//   3) Filtre: önce ham (düz) görüntü, olmazsa gri tonlama + kontrast artırma
//   4) Mod: önce normal, olmazsa TRY_HARDER
// Her boyut için JPEG yalnızca BİR kez çözülür; döndürme/kontrast varyantları
// piksel dizisi üzerinde ucuza üretilir. Maliyet erken çıkışla sınırlı kalır.
// ============================================
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as jpeg from 'jpeg-js';
import {
    RGBLuminanceSource,
    BinaryBitmap,
    HybridBinarizer,
    MultiFormatReader,
    DecodeHintType,
    BarcodeFormat,
} from '@zxing/library';

// Kamera taramasıyla AYNI barkod tipleri (1D tipler önce → perakende barkodları)
const POSSIBLE_FORMATS = [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.CODE_93,
    BarcodeFormat.CODABAR,
    BarcodeFormat.ITF,
    BarcodeFormat.QR_CODE,
    BarcodeFormat.PDF_417,
];

// Sıralı deneme parametreleri (önce ucuz/yaygın, sonra pahalı/nadir)
const SIZES = [400, 600, 800, 1000];
const ROTATIONS = [0, 90, 180, 270];
const CONTRAST_FACTOR = 1.6; // gri tonlamada kontrast artırma katsayısı

// Base64 -> bayt için O(1) ters arama tablosu (indexOf'tan çok daha hızlı; Hermes'te güvenli)
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP = (() => {
    const t = new Int16Array(256).fill(-1);
    for (let i = 0; i < B64_CHARS.length; i++) t[B64_CHARS.charCodeAt(i)] = i;
    return t;
})();

function base64ToBytes(base64: string): Uint8Array {
    // padding ve geçersiz karakterleri tablo üzerinden ele al (ayrı replace pass'i yok)
    const len = base64.length;
    // Çıktı boyutunu tam hesaplamak için '=' dolgu sayısını bul
    let pad = 0;
    if (len > 0 && base64[len - 1] === '=') pad++;
    if (len > 1 && base64[len - 2] === '=') pad++;
    const byteLen = Math.floor((len * 3) / 4) - pad;
    const bytes = new Uint8Array(byteLen > 0 ? byteLen : 0);

    let p = 0;
    let buffer = 0;
    let bits = 0;
    for (let i = 0; i < len; i++) {
        const c = B64_LOOKUP[base64.charCodeAt(i)];
        if (c === -1) continue; // '=', satır sonu vs.
        buffer = (buffer << 6) | c;
        bits += 6;
        if (bits >= 8) {
            bits -= 8;
            if (p < byteLen) bytes[p++] = (buffer >> bits) & 0xff;
        }
    }
    return bytes;
}

interface RgbaImage {
    width: number;
    height: number;
    data: Uint8Array; // RGBA
}

function decodeJpeg(jpegBytes: Uint8Array): RgbaImage {
    const { width, height, data } = jpeg.decode(jpegBytes, { useTArray: true } as any);
    return { width, height, data: data as Uint8Array };
}

/**
 * RGBA görüntüden, istenen döndürme ve (opsiyonel) gri tonlama + kontrast filtresi
 * uygulanmış ZXing paketli (Int32) piksel dizisini üretir. JPEG tekrar çözülmez.
 */
function buildPacked(
    img: RgbaImage,
    rotation: number,
    contrast: boolean
): { packed: Int32Array; width: number; height: number } {
    const { width: w, height: h, data } = img;
    const swap = rotation === 90 || rotation === 270;
    const outW = swap ? h : w;
    const outH = swap ? w : h;
    const out = new Int32Array(outW * outH);

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const j = (y * w + x) * 4;
            const r = data[j];
            const g = data[j + 1];
            const b = data[j + 2];

            let val: number;
            if (contrast) {
                // Luminance (yaklaşık) → kontrast boost → gri (g,g,g) paketle
                let gray = (r * 77 + g * 150 + b * 29) >> 8; // 0.299/0.587/0.114 ~ /256
                gray = ((gray - 128) * CONTRAST_FACTOR + 128) | 0;
                if (gray < 0) gray = 0;
                else if (gray > 255) gray = 255;
                val = (gray << 16) | (gray << 8) | gray;
            } else {
                val = (r << 16) | (g << 8) | b;
            }

            // Hedef koordinatı döndürmeye göre hesapla
            let dx: number, dy: number;
            switch (rotation) {
                case 90:  dx = h - 1 - y; dy = x;           break; // 90° CW
                case 180: dx = w - 1 - x; dy = h - 1 - y;   break;
                case 270: dx = y;         dy = w - 1 - x;   break;
                default:  dx = x;         dy = y;           break; // 0°
            }
            out[dy * outW + dx] = val;
        }
    }
    return { packed: out, width: outW, height: outH };
}

/**
 * Tek bir paketli görüntüyü verilen modda (normal/TRY_HARDER) çözmeyi dener.
 */
function tryRead(
    reader: MultiFormatReader,
    packed: Int32Array,
    width: number,
    height: number,
    tryHarder: boolean
): { type: string; data: string } | null {
    const hints = new Map<DecodeHintType, any>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, POSSIBLE_FORMATS);
    if (tryHarder) hints.set(DecodeHintType.TRY_HARDER, true);
    reader.setHints(hints);

    try {
        const source = new RGBLuminanceSource(packed, width, height);
        const bitmap = new BinaryBitmap(new HybridBinarizer(source));
        const result = reader.decode(bitmap, hints);
        // Okunan değeri kamera akışıyla AYNI biçime getir: string'e çevir + trim.
        const data = String(result.getText() || '').trim();
        if (data) {
            const type = BarcodeFormat[result.getBarcodeFormat()] || 'unknown';
            return { type: String(type).toLowerCase(), data };
        }
        return null;
    } catch (e) {
        // NotFoundException → bu varyantta barkod yok
        return null;
    } finally {
        reader.reset();
    }
}

// Asıl çözümleme (çok aşamalı, sıralı). decodeBarcodeFromImage bunu timeout ile sarar.
async function decodeOnce(
    uri: string
): Promise<{ type: string; data: string } | null> {
    const reader = new MultiFormatReader();

    for (const width of SIZES) {
        let img: RgbaImage;
        try {
            const manipulated = await manipulateAsync(
                uri,
                [{ resize: { width } }],
                { compress: 0.6, format: SaveFormat.JPEG, base64: true }
            );
            if (!manipulated.base64) continue;
            img = decodeJpeg(base64ToBytes(manipulated.base64));
        } catch (e) {
            continue; // bu boyut hazırlanamadı → sonraki boyut
        }

        for (const rotation of ROTATIONS) {
            // Önce ham (düz) görüntü, olmazsa gri tonlama + kontrast
            for (const contrast of [false, true]) {
                const { packed, width: pw, height: ph } = buildPacked(img, rotation, contrast);
                // Önce normal mod, olmazsa TRY_HARDER
                for (const tryHarder of [false, true]) {
                    const res = tryRead(reader, packed, pw, ph, tryHarder);
                    if (res) {
                        console.log(
                            `[BARCODE] gallery decoded: type=${res.type} data="${res.data}" ` +
                            `len=${res.data.length} via size=${width} rot=${rotation} ` +
                            `contrast=${contrast} tryHarder=${tryHarder}`
                        );
                        return res;
                    }
                }
            }
        }
    }

    return null;
}

/**
 * Verilen görsel URI'sindeki barkodu çözer.
 * Çok aşamalı sıralı deneme yapar; ilk başarılı okumada durur. Aşırı uzun sürerse
 * (zor/okunamayan görsel) işlem iptal edilir ve null döner (UI kilitlenmesin).
 * @returns { type, data } veya barkod bulunamazsa null
 */
export async function decodeBarcodeFromImage(
    uri: string
): Promise<{ type: string; data: string } | null> {
    // Sıralı deneme zinciri için güvenlik üst sınırı. Erken çıkış sayesinde net
    // barkodlar bunun çok altında (ilk boyut/ilk denemede) çözülür.
    const TIMEOUT_MS = 12000;
    const timeout = new Promise<null>((resolve) =>
        setTimeout(() => {
            console.warn('[BARCODE] gallery decode timed out → iptal edildi');
            resolve(null);
        }, TIMEOUT_MS)
    );
    return Promise.race([decodeOnce(uri), timeout]);
}
