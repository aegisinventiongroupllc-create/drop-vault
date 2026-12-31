/** Hand-written congratulations copy per language; {n} slot, {c} country, {s} split,  */
type Copy = { title: string; woman: string; man: string; body: string; firstYear: string; button: string };
export const FOUNDING_CONGRATS: Record<string, Copy> = {
  en: { title: "CONGRATULATIONS!", woman: "You are founding woman creator #{n} in {c}.", man: "You are founding man creator #{n} in {c}.", body: "You keep {s} for life.", firstYear: 'You keep 100/0 for your first year, then 95/5 for life.', button: "LET'S GO" },
  es: { title: "¡FELICIDADES!", woman: "Eres la creadora fundadora n.º {n} en {c}.", man: "Eres el creador fundador n.º {n} en {c}.", body: "Conservas {s} de por vida.", firstYear: 'Conservas 100/0 durante tu primer año y después 95/5 de por vida.', button: "¡VAMOS!" },
  fr: { title: "FÉLICITATIONS !", woman: "Tu es la créatrice fondatrice n° {n} en {c}.", man: "Tu es le créateur fondateur n° {n} en {c}.", body: "Tu gardes {s} à vie.", firstYear: 'Tu gardes 100/0 pendant ta première année, puis 95/5 à vie.', button: "C'EST PARTI" },
  pt: { title: "PARABÉNS!", woman: "Você é a criadora fundadora n.º {n} em {c}.", man: "Você é o criador fundador n.º {n} em {c}.", body: "Você mantém {s} para sempre.", firstYear: 'Você mantém 100/0 no primeiro ano e depois 95/5 para sempre.', button: "VAMOS LÁ" },
  "pt-br": { title: "PARABÉNS!", woman: "Você é a criadora fundadora nº {n} em {c}.", man: "Você é o criador fundador nº {n} em {c}.", body: "Você fica com {s} para sempre.", firstYear: 'Você fica com 100/0 no primeiro ano e depois 95/5 para sempre.', button: "BORA" },
  de: { title: "HERZLICHEN GLÜCKWUNSCH!", woman: "Du bist Gründungs-Creatorin Nr. {n} in {c}.", man: "Du bist Gründungs-Creator Nr. {n} in {c}.", body: "Du behältst {s} lebenslang.", firstYear: 'Du behältst im ersten Jahr 100/0 und danach lebenslang 95/5.', button: "LOS GEHT'S" },
  it: { title: "CONGRATULAZIONI!", woman: "Sei la creator fondatrice n. {n} in {c}.", man: "Sei il creator fondatore n. {n} in {c}.", body: "Mantieni {s} a vita.", firstYear: 'Mantieni 100/0 per il primo anno, poi 95/5 a vita.', button: "ANDIAMO" },
  nl: { title: "GEFELICITEERD!", woman: "Je bent oprichtende creator (vrouw) #{n} in {c}.", man: "Je bent oprichtende creator (man) #{n} in {c}.", body: "Je houdt {s} voor altijd.", firstYear: 'Je houdt 100/0 in je eerste jaar en daarna 95/5 voor altijd.', button: "AAN DE SLAG" },
  tr: { title: "TEBRİKLER!", woman: "{c} ülkesinde #{n} numaralı kurucu kadın içerik üreticisisin.", man: "{c} ülkesinde #{n} numaralı kurucu erkek içerik üreticisisin.", body: "{s} oranını ömür boyu korursun.", firstYear: 'İlk yıl 100/0, sonrasında ömür boyu 95/5 oranını korursun.', button: "HADİ BAŞLAYALIM" },
  ru: { title: "ПОЗДРАВЛЯЕМ!", woman: "Вы — основательница-автор №{n} в стране {c}.", man: "Вы — основатель-автор №{n} в стране {c}.", body: "Вы сохраняете {s} навсегда.", firstYear: 'В первый год вы получаете 100/0, а затем 95/5 пожизненно.', button: "ВПЕРЁД" },
  ar: { title: "تهانينا!", woman: "أنتِ المبدعة المؤسِّسة رقم {n} في {c}.", man: "أنت المبدع المؤسِّس رقم {n} في {c}.", body: "تحتفظ بنسبة {s} مدى الحياة.", firstYear: 'تحتفظ بنسبة 100/0 في السنة الأولى، ثم 95/5 مدى الحياة.', button: "هيا بنا" },
  hi: { title: "बधाई हो!", woman: "आप {c} में संस्थापक महिला क्रिएटर #{n} हैं।", man: "आप {c} में संस्थापक पुरुष क्रिएटर #{n} हैं।", body: "आपको जीवन भर {s} मिलेगा।", firstYear: 'पहले वर्ष 100/0 और उसके बाद आजीवन 95/5 मिलेगा।', button: "चलिए शुरू करें" },
  ja: { title: "おめでとうございます！", woman: "あなたは{c}の創設女性クリエイター第{n}号です。", man: "あなたは{c}の創設男性クリエイター第{n}号です。", body: "{s}が生涯適用されます。", firstYear: '最初の1年間は100/0、その後は生涯95/5が適用されます。', button: "はじめよう" },
  ko: { title: "축하합니다!", woman: "{c}의 창립 여성 크리에이터 #{n}입니다.", man: "{c}의 창립 남성 크리에이터 #{n}입니다.", body: "{s}가 평생 적용됩니다.", firstYear: '첫해에는 100/0, 이후에는 평생 95/5가 적용됩니다.', button: "시작하기" },
  "zh-cn": { title: "恭喜！", woman: "你是{c}第 {n} 位创始女性创作者。", man: "你是{c}第 {n} 位创始男性创作者。", body: "你将终身保持 {s}。", firstYear: '第一年保持100/0，之后终身保持95/5。', button: "开始吧" },
  "zh-tw": { title: "恭喜！", woman: "你是{c}第 {n} 位創始女性創作者。", man: "你是{c}第 {n} 位創始男性創作者。", body: "你將終身保持 {s}。", firstYear: '第一年保持100/0，之後終身保持95/5。', button: "開始吧" },
};
export function foundingCongratsCopy(lang: string): Copy {
  const l = lang.toLowerCase();
  return FOUNDING_CONGRATS[l] ?? FOUNDING_CONGRATS[l === "zh" ? "zh-cn" : l.split("-")[0]] ?? FOUNDING_CONGRATS.en;
}
export const fillCopy = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w)\}/g, (_, k) => String(v[k] ?? ""));
