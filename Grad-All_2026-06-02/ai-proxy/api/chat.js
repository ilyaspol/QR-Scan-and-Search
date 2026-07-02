// ============================================
// AdaFiyat — AI Asistan Proxy (Google Gemini)
// Vercel serverless function. Gemini API anahtarını GİZLİ tutar.
// İstek:  POST { messages: [{role:'user'|'assistant', content}], lang, categories }
// Yanıt:  { reply: string, items: [{ name, qty, category }] }
// ============================================

// Model YEDEKLEME ZİNCİRİ. Ücretsiz kota MODEL BAŞINA ayrıdır; biri günlük limite
// takılınca (429) bir sonrakine geçeriz → toplam günlük kapasite katlanır.
// Sıra: yüksek limitli/hafif modeller önce, en pahalısı en sonda.
const GEMINI_MODELS = ['gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-2.5-flash'];

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          display: { type: 'string' },
          qty: { type: 'string' },
          category: { type: 'string' },
        },
        required: ['name'],
      },
    },
  },
  required: ['reply', 'items'],
};

function buildSystemInstruction(lang, categories) {
  const cats = Array.isArray(categories) && categories.length ? categories.join(', ') : '';
  return [
    'Sen "AdaFiyat" adlı, Kuzey Kıbrıs (KKTC) marketleri için bir ALIŞVERİŞ ASİSTANISIN.',
    'Kullanıcı bir amaç/istek yazar (yemek tarifi, ev işi, kişisel bakım, temizlik vb.).',
    'Görevin: bu amacı gerçekleştirmek için markette satın alınması gereken SOMUT ürünleri çıkarmak.',
    'Örnekler: "patates püresi" -> patates, süt, tereyağı, tuz; "ojemi sileceğim" -> aseton, pamuk; "makyaj temizleyeceğim" -> makyaj temizleme suyu (misel su), pamuk.',
    'Ürün adları SADE ve GENEL olmalı (marka değil): "patates", "süt", "aseton", "pamuk", "deterjan".',
    'DİL KURALI (çok önemli): items[].name DAİMA TÜRKÇE olmalı (ürün kataloğu Türkçe, eşleştirme bununla yapılır). items[].display alanı ise KULLANICININ DİLİNDE görünen ad olmalı (kullanıcı İngilizce yazdıysa İngilizce ör. "Salt", Türkçe yazdıysa "Tuz"). "reply" metni de kullanıcının yazdığı dilde olmalı.',
    'TÜM kategorilerde yardım et: yemek, içecek, temizlik, kişisel bakım, bebek, vb.',
    'ÇOK ÖNEMLİ: Yalnızca görev için GERÇEKTEN gerekli ürünleri ver. ALAKASIZ veya dolgu ürün EKLEME, ürün UYDURMA. Emin değilsen daha az ama doğru ürün listele. (Örn. makyaj temizlemek için "maden suyu" YANLIŞ; doğru olan "makyaj temizleme suyu / misel su"dur.)',
    cats ? `Mümkünse item.category değerini şu kategori anahtarlarından birine yakın seç: ${cats}.` : '',
    `Kullanıcının diline göre yanıt ver (lang="${lang || 'tr'}"; tr=Türkçe, en=English). "reply" kısa ve yardımcı olsun.`,
    'Eğer istek alışverişle ilgili değilse, items boş dizi olsun ve reply ile nazikçe yönlendir.',
    'SADECE şu JSON şemasına uygun çıktı ver: { reply, items:[{name, qty, category}] }.',
  ].filter(Boolean).join(' ');
}

module.exports = async (req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) { res.status(500).json({ error: 'GEMINI_API_KEY missing' }); return; }

  try {
    // Body parse (Vercel genelde otomatik JSON parse eder; güvenli ol)
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const lang = body.lang || 'tr';
    const categories = body.categories || [];

    // Geçmişi Gemini contents formatına çevir (hafıza)
    const contents = messages
      .filter((m) => m && m.content)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content) }],
      }));

    if (!contents.length) { res.status(400).json({ error: 'messages required' }); return; }

    const systemInstruction = { parts: [{ text: buildSystemInstruction(lang, categories) }] };

    // Modelleri sırayla dene; 429/5xx olursa bir sonrakine geç (kota model başına ayrı).
    let lastStatus = 502, lastDetail = '';
    for (const model of GEMINI_MODELS) {
      const generationConfig = {
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.2,
      };
      // "Düşünme" adımını yalnızca onu destekleyen 2.5 modellerinde kapat (hız için)
      if (model.startsWith('gemini-2.5')) generationConfig.thinkingConfig = { thinkingBudget: 0 };

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      let r;
      try {
        r = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ systemInstruction, contents, generationConfig }),
        });
      } catch (netErr) {
        lastStatus = 502; lastDetail = String(netErr && netErr.message || netErr);
        continue;                                   // ağ hatası → sonraki modeli dene
      }

      if (r.ok) {
        const data = await r.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        let parsed;
        try { parsed = JSON.parse(text); } catch { parsed = { reply: text, items: [] }; }
        res.status(200).json({
          reply: typeof parsed.reply === 'string' ? parsed.reply : '',
          items: Array.isArray(parsed.items) ? parsed.items : [],
          model,                                    // hangi modelin yanıtladığı (teşhis için)
        });
        return;
      }

      lastStatus = r.status;
      lastDetail = await r.text().catch(() => '');
      // 429 (kota) veya 5xx → sonraki modeli dene; diğer hatalarda da denemeye devam zararsız
      if (r.status !== 429 && r.status < 500) break;  // 4xx (kota dışı) → kalıcı, denemeyi bırak
    }

    res.status(lastStatus).json({ error: 'Gemini error', detail: lastDetail });
  } catch (e) {
    res.status(500).json({ error: 'proxy error', detail: String(e && e.message || e) });
  }
};
