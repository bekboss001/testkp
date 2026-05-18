// Данные контент-плана: рубрики, пиллары, посты.
// Здесь и редактируйте — менять в одном месте.

window.INITIAL_RUBRICS = [
  { id: 'r1', code: '01', name: 'Атмосфера', desc: 'Свет, бар, вечерний шум, лица на фоне' },
  { id: 'r2', code: '02', name: 'Бариста',   desc: 'Крафт коктейлей, slow-motion, техника' },
  { id: 'r3', code: '03', name: 'Гости',     desc: 'UGC, эмоции, цитаты завсегдатаев' },
  { id: 'r4', code: '04', name: 'События',   desc: 'DJ-сеты, дегустации, гость-бартендер' },
  { id: 'r5', code: '05', name: 'Меню',      desc: 'Новые позиции — пэйринг, история, цена' },
];

window.INITIAL_PILLARS = [
  { tag: 'Brand',     pct: 35, blurb: 'Сильный визуальный код, узнаваемость места' },
  { tag: 'Product',   pct: 30, blurb: 'Коктейли, кухня — спрос → визит' },
  { tag: 'Community', pct: 20, blurb: 'Гости, регуляры, эмоции после бара' },
  { tag: 'Promo',     pct: 15, blurb: 'События, спецы, бронь столов' },
];

window.INITIAL_POSTS = [
  { id: 'p01', date: '2026-06-02', rubric: 'r1', format: 'Reels', title: 'Открываем июнь',           cta: 'Вечером в баре с 19:00' },
  { id: 'p02', date: '2026-06-04', rubric: 'r2', format: 'Reels', title: 'Negroni в три кадра',      cta: 'Загляни на классику' },
  { id: 'p03', date: '2026-06-06', rubric: 'r4', format: 'Reels', title: 'Sat. DJ — анонс',          cta: 'Бронь столов в шапке' },
  { id: 'p04', date: '2026-06-07', rubric: 'r1', format: 'Reels', title: 'Воскресный slow',          cta: 'До 02:00, без спешки' },
  { id: 'p05', date: '2026-06-10', rubric: 'r5', format: 'Reels', title: 'Новое меню. Тизер',        cta: 'Пятница — премьера' },
  { id: 'p06', date: '2026-06-12', rubric: 'r5', format: 'Reels', title: 'Меню. Подача и звук',      cta: 'Открыли — приходи' },
  { id: 'p07', date: '2026-06-13', rubric: 'r3', format: 'Reels', title: 'Регулярные о Craft',       cta: 'Tag a friend' },
  { id: 'p08', date: '2026-06-16', rubric: 'r2', format: 'Reels', title: 'Smoke & ice — мускат',     cta: 'Только до конца месяца' },
  { id: 'p09', date: '2026-06-19', rubric: 'r4', format: 'Reels', title: 'Гость-бартендер Helsinki', cta: 'Сегодня. 21:00' },
  { id: 'p10', date: '2026-06-20', rubric: 'r1', format: 'Reels', title: 'Лето в окнах',             cta: 'Заходи на бокал' },
  { id: 'p11', date: '2026-06-23', rubric: 'r3', format: 'Reels', title: 'Один кадр — одна история', cta: 'Кто узнал себя?' },
  { id: 'p12', date: '2026-06-25', rubric: 'r4', format: 'Reels', title: 'Сет с виниловыми',         cta: 'Без брони — на стойке' },
  { id: 'p13', date: '2026-06-27', rubric: 'r2', format: 'Reels', title: 'Кофейный Espresso Martini',cta: 'Поздний вечер для своих' },
  { id: 'p14', date: '2026-06-30', rubric: 'r1', format: 'Reels', title: 'Закрываем месяц',          cta: 'Спасибо за июнь' },
];

window.RUBRIC_BY_ID = (id) => window.INITIAL_RUBRICS.find(r => r.id === id);
