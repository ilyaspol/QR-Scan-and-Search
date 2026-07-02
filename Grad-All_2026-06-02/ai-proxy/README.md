# AdaFiyat AI Proxy (Google Gemini)

Web ve mobil uygulamanın AI asistanı bu proxy üzerinden konuşur. **Gemini API anahtarı
burada (sunucuda) gizli kalır**, istemciye konmaz.

## 1) Gemini API anahtarı al
- https://aistudio.google.com/apikey → "Create API key" (ücretsiz).

## 2) Vercel'e deploy et (ücretsiz)
```bash
npm i -g vercel
cd ai-proxy
vercel            # ilk kurulum: projeyi oluştur
vercel env add GEMINI_API_KEY     # değeri yapıştır (Production + Preview)
vercel --prod     # canlıya al
```
Deploy sonunda bir URL alırsın, örn: `https://adafiyat-ai-proxy.vercel.app`
Endpoint: **`https://.../api/chat`**

## 3) İstemciye URL'i yaz
- Web:   `AdaFiyat-Web/js/config.js` → `AI_PROXY_URL`
- Mobil: `AdaFiyat-App/src/services/assistantService.ts` → `AI_PROXY_URL`

## İstek/yanıt
POST `/api/chat`
```json
{ "messages": [{ "role": "user", "content": "patates püresi yapacağım" }], "lang": "tr", "categories": ["sut-urunleri", "temel-gida"] }
```
Yanıt:
```json
{ "reply": "Patates püresi için şunlar gerekli:", "items": [{ "name": "patates", "qty": "1 kg", "category": "sebze-meyve" }, { "name": "süt", "qty": "200 ml" }] }
```

## Cloudflare Workers alternatifi
Aynı mantık bir Worker'a da konabilir; `GEMINI_API_KEY`'i Worker secret olarak ekleyip
`fetch` ile aynı Gemini endpoint'ine istek atman yeterli.

## Not
- Ücretsiz Gemini kotası aşılırsa Gemini 429 döner; istemci nazik bir hata gösterir.
- CORS açık (`*`) — web'den çağrı için gerekli.
