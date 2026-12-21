const rows=[
 [
  "en",
  "English",
  "English (Australia)",
  "SnakeLine here. What's happening?"
 ],
 [
  "zh",
  "Mandarin Chinese",
  "普通话 · Mandarin",
  "你好，这里是 SnakeLine。你那边发生什么了？"
 ],
 [
  "zh-HK",
  "Cantonese",
  "廣東話 · Cantonese",
  "你好，呢度係 SnakeLine。你嗰邊發生咩事呀？"
 ],
 [
  "es",
  "Spanish",
  "Español",
  "Hola, soy de SnakeLine. ¿Qué está pasando?"
 ],
 [
  "fr",
  "French",
  "Français",
  "Bonjour, ici SnakeLine. Que se passe-t-il ?"
 ],
 [
  "de",
  "German",
  "Deutsch",
  "Hallo, hier ist SnakeLine. Was ist passiert?"
 ],
 [
  "it",
  "Italian",
  "Italiano",
  "Ciao, qui è SnakeLine. Cosa sta succedendo?"
 ],
 [
  "pt",
  "Portuguese",
  "Português",
  "Olá, aqui é a SnakeLine. O que aconteceu?"
 ],
 [
  "ja",
  "Japanese",
  "日本語",
  "お電話ありがとうございます。SnakeLineです。どうされましたか？"
 ],
 [
  "ko",
  "Korean",
  "한국어",
  "안녕하세요, SnakeLine입니다. 무슨 일이세요?"
 ],
 [
  "hi",
  "Hindi",
  "हिन्दी",
  "नमस्ते, आप SnakeLine से बात कर रहे हैं। वहाँ क्या हुआ है?"
 ],
 [
  "ar",
  "Arabic",
  "العربية",
  "مرحباً، معك سنيك لاين. ماذا يحدث عندك؟"
 ],
 [
  "vi",
  "Vietnamese",
  "Tiếng Việt",
  "Xin chào, đây là SnakeLine. Chuyện gì đang xảy ra vậy?"
 ],
 [
  "th",
  "Thai",
  "ไทย",
  "สวัสดีค่ะ ที่นี่ SnakeLine เกิดอะไรขึ้นคะ"
 ],
 [
  "id",
  "Indonesian",
  "Bahasa Indonesia",
  "Halo, ini SnakeLine. Apa yang terjadi?"
 ],
 [
  "ms",
  "Malay",
  "Bahasa Melayu",
  "Hai, ini SnakeLine. Apa yang berlaku?"
 ],
 [
  "tl",
  "Filipino",
  "Filipino",
  "Kumusta, SnakeLine ito. Ano ang nangyayari diyan?"
 ],
 [
  "ru",
  "Russian",
  "Русский",
  "Здравствуйте, это SnakeLine. Что у вас случилось?"
 ],
 [
  "uk",
  "Ukrainian",
  "Українська",
  "Вітаю, це SnakeLine. Що у вас сталося?"
 ],
 [
  "tr",
  "Turkish",
  "Türkçe",
  "Merhaba, burası SnakeLine. Ne oldu?"
 ],
 [
  "el",
  "Greek",
  "Ελληνικά",
  "Γεια σας, εδώ SnakeLine. Τι συνέβη;"
 ],
 [
  "pl",
  "Polish",
  "Polski",
  "Dzień dobry, tu SnakeLine. Co się stało?"
 ],
 [
  "nl",
  "Dutch",
  "Nederlands",
  "Hallo, met SnakeLine. Wat is er aan de hand?"
 ],
 [
  "sv",
  "Swedish",
  "Svenska",
  "Hej, du har kommit till SnakeLine. Vad har hänt?"
 ],
 [
  "bn",
  "Bengali",
  "বাংলা",
  "হ্যালো, এটা স্নেকলাইন। কী হয়েছে বলুন।"
 ],
 [
  "ta",
  "Tamil",
  "தமிழ்",
  "வணக்கம், இது ஸ்நேக்லைன். அங்கே என்ன நடந்தது?"
 ],
 [
  "fa",
  "Persian",
  "فارسی",
  "سلام، اینجا اسنیک‌لاین است. چه اتفاقی افتاده؟"
 ]
]
export const languages=new Map(rows.map(([code,name,label,hello])=>[code,{code,name,label,hello}]))
export const options=rows.map(([code,,label])=>'<option value="'+code+'">'+label+'</option>').join('')

