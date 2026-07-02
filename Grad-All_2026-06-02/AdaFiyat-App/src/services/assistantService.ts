import { Product } from './productService';

// ai-proxy/ klasörünü deploy edince aldığınız URL (Vercel). Örn: https://....vercel.app/api/chat
export const AI_PROXY_URL = 'https://ai-proxy-smoky-phi.vercel.app/api/chat';

export interface ChatMessage { role: 'user' | 'assistant'; content: string; }
export interface AIItem { name: string; display?: string; qty?: string; category?: string; }

// Kullanıcının yazdığı dili kabaca algıla (Türkçe karakter/kelime → tr)
export function detectLang(text: string): string {
    const t = ' ' + (text || '').toLowerCase() + ' ';
    if (/[ışğüöçİıĞŞ]/.test(text)) return 'tr';
    const trWords = [' ne ', ' lazım', ' gerek', ' yapaca', ' istiyor', ' sile', ' için ', ' bana ', ' nasıl', ' malzeme', ' alay', ' hazırla'];
    if (trWords.some(w => t.includes(w))) return 'tr';
    return 'en';
}

export async function askAssistant(
    messages: ChatMessage[],
    lang: string,
    categories: string[]
): Promise<{ reply: string; items: AIItem[] }> {
    const res = await fetch(AI_PROXY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages, lang, categories }),
    });
    if (!res.ok) throw new Error('proxy ' + res.status);
    const data = await res.json();
    return { reply: data.reply || '', items: Array.isArray(data.items) ? data.items : [] };
}

function norm(s: string): string {
    return (s || '').toLowerCase()
        .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ş/g, 's').replace(/ç/g, 'c')
        .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o')
        .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Eşleştirmede yok sayılacak genel kelimeler (normalize edilmiş)
const MATCH_STOPWORDS = new Set(['su', 'suyu', 'ile', 'icin', 'adet', 'paket', 'gr', 'kg', 'ml', 'lt', 'bir', 've', 'taze', 'tane']);

// Genel NİTELEYİCİLER: tek başlarına eşleşme kuramaz (ör. "sıvı yağ"daki "sıvı"
// → "Perwoll Siyah Sıvı Deterjan"a eşleşmesin). Yalnızca baş isim eşleşince bonus verir.
const MATCH_GENERIC = new Set([
    'sivi', 'toz', 'siyah', 'beyaz', 'kirmizi', 'yesil', 'sari', 'klasik', 'hazir', 'dogal',
    'light', 'tam', 'yarim', 'yagli', 'yagsiz', 'buyuk', 'kucuk', 'mini', 'soguk', 'sicak',
    'geleneksel', 'ekstra', 'ozel', 'soslu', 'sade', 'kavrulmus', 'kizarmis', 'dilimli',
    'rende', 'ince', 'kalin', 'organik',
]);

// Katalog eş anlamlıları (kullanıcı/AI kelimesini katalogdaki karşılığına çevir)
const MATCH_SYNONYMS: { [k: string]: string } = { tavuk: 'pilic' };

// Bir token, ürün adındaki bir KELİMEYLE eşleşiyor mu? (alt-dize değil — "süt" ≠ "sütaş")
// 10 = tam kelime, 5 = ek toleranslı önek (deterjan ↔ deterjanı), 0 = yok.
function tokenWordScore(token: string, words: string[]): number {
    let best = 0;
    for (const w of words) {
        if (token === w) return 10;
        if (token.length >= 4 && w.length >= 4 && (w.startsWith(token) || token.startsWith(w))) best = Math.max(best, 5);
    }
    return best;
}

/**
 * AI ürün adını katalogdaki en uygun ürünle eşleştirir.
 * KELİME-BAZLI + BAŞ İSİM kuralı: en az bir baş isim (niteleyici olmayan kelime) eşleşmeli;
 * yoksa null döner (yanlış ürün göstermez). category geçerli eşleşmeleri sıralar.
 */
export function matchProduct(name: string, products: Product[], category?: string): Product | null {
    const q = norm(name);
    if (!q) return null;
    const tokensRaw = q.split(' ').filter(Boolean).map(t => MATCH_SYNONYMS[t] || t);
    let toks = tokensRaw.filter(t => t.length >= 3 && !MATCH_STOPWORDS.has(t));
    if (!toks.length) toks = tokensRaw.filter(t => t.length >= 3);
    if (!toks.length) return null;
    const headTokens = toks.filter(t => !MATCH_GENERIC.has(t));
    const modTokens = toks.filter(t => MATCH_GENERIC.has(t));
    if (!headTokens.length) return null;
    const cat = (category || '').trim();

    let best: Product | null = null;
    let bestScore = 0;
    let bestPrice = Infinity;
    for (const p of products) {
        const words = norm(p.name).split(' ').filter(Boolean);
        let headScore = 0, headMatched = 0;
        for (const t of headTokens) { const ts = tokenWordScore(t, words); if (ts > 0) headMatched++; headScore += ts; }
        if (headMatched === 0) continue;                       // baş isim eşleşmezse geçersiz
        let modScore = 0;
        for (const t of modTokens) { if (tokenWordScore(t, words) > 0) modScore += 2; }
        let score = headScore + modScore + headMatched;
        if (cat && p.category) score += (p.category === cat) ? 6 : -4;
        const price = typeof p.cheapestPrice === 'number' ? p.cheapestPrice : Infinity;
        if (score > bestScore || (score === bestScore && price < bestPrice)) {
            best = p; bestScore = score; bestPrice = price;
        }
    }
    return best;
}
