# landing-route — ролик публичной главной

Ролик для `figure.hero-media` публичной главной (метка `<!-- landing-film -->`): 5 глав по порядку страницы — Главная, Карта PDLC, Намерение и план, Анализ, Справка. 59,3 с, 14 реплик, только голос, без музыки и эффектов. Картинка одна, английская; голоса два — русский и английский. Требования — OpenSpec `landing-route-film`.

## Что внутри

- `film/` — сборка hyperframes 0.8.172 по шаблону «окно страницы» (`kit/pagewin.*`). Надписи в сценах русские; английскую картинку делает `video/_shared/pilot-en/prepare.ts` по заменам из `pilot-en/scenes.json`.
- `film/assets/page/` — кадр опубликованной английской главной (1664 CSS × DPR 2) и прямоугольники её частей. Их пишет `film/tools/shoot-page.ts`, он же обновляет блок `R` в `kit/pagewin.js` и высоту страницы в `kit/pagewin.css`. На кадре нет самого ролика. Если на странице другое число ссылок, этапов или строк, съёмка останавливается.
- Координат вручную в сценах нет: камеру считает `PageWin.frame`, место выноски — `PageWin.corner`, оба — из прямоугольников `R`.
- `film/work/vo-input.md`, `film/work/vo-input.en.md` — тексты диктора; `film/work/scenes/NN.js` — сцены; `compositions/` собирает из них `tools/wrap-scene.ts`.
- `film/assets/vo/scene-NN.*`, `film/assets/vo-en/scene-NN.*` — русский и английский голос; `alignment.json` — время каждого знака. У сцены 1 перед речью 2 с тишины. mp3 — вне Git, в архиве из `sources-manifest.json`.
- `landing-route.vtt` — субтитры (`tools/make-vtt.ts`), `landing-route.en.vtt` — английские по английскому голосу (`tools/make-en-vtt.ts`), `landing-route.chapters.{json,vtt}` — главы по сценам (`tools/make-chapters.ts`). `course-film/` — субтитры трёх языков к каждому голосу.
- `landing-route-poster.webp` — постер 1280×720: кадр 0, подпись «● AI PDLC Learning» поднята на 80 px, чтобы панель плеера её не закрывала.
- `video-manifest.json`, `course-film.json`, `MEDIA.sha256` — размер и sha256 файлов. Их пишет `film/tools/pin-media.ts`, сверяет `scripts/video/player/landing-route-film.test.ts`.

## Как собрать

```sh
npm run video:prepare
node video/landing-route/film/tools/shoot-page.ts https://apolenkov.github.io/ai-pdlc-learning-site/
node video/voice-landing.ts --only=landing-route   # длины сцен, субтитры и главы из готового голоса, без синтеза
node video/_shared/pilot-en/prepare.ts landing-route /tmp/landing-route-en video/landing-route/film/assets/page
(cd /tmp/landing-route-en && npx --yes hyperframes@0.8.172 check &&
  npx --yes hyperframes@0.8.172 render --output "$OLDPWD/video/landing-route/film/renders/picture.mp4" --video-frame-format png)
node video/landing-route/film/tools/assemble.ts    # renders/final/: 1080p и 720p с каждым голосом
node scripts/video/release/pack-film-sources.ts landing-route
node video/landing-route/film/tools/pin-media.ts && node scripts/video/captions/pin-caption-delivery.ts
```

`tools/assemble.ts` не перекодирует картинку в 1080p, дополняет голос каждой сцены тишиной до её длины и нормализует громкость в два прохода. Сборка останавливается, если число кадров не равно сумме сцен × 30, дорожки разной длины, громкость не −16 ± 0,5 LUFS или true peak выше −4,5 dBTP.

## Правила сцен

- Голос называет только то, что есть на опубликованной главной. Если страница меняется, лишнюю фразу вырезают из готовой записи по паузам, вместе с разметкой времени и субтитрами.
- Выноска — не больше двух слов, стоит в свободном правом верхнем углу своей части страницы. Выноски одной сцены не видны одновременно: это проверяет `scripts/video/player/landing-route-film.test.ts`.
- Внизу кадра (ниже y = 825 из 1080) содержания нет: там субтитры плеера.
