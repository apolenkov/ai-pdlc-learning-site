# Пересборка сцены из чистого клона

- В Git только `*.alignment.json`; озвучку (`film/assets/vo*/`) сначала скачайте: `npm run video:fetch-sources`. После переозвучки:
  `node scripts/video/release/sources/pack-film-sources.ts <ролик>`, загрузить архив в `media-v1`, закоммитить `sources-manifest.json`.
  Манифест без `url` (`block-0`) не публикуется: архив не загружать. Удалили дубль — уберите его строку из манифеста.
  `MEDIA.sha256` хранит хеши всех mp3 и рендеров. Любую сцену любого ролика перерендерьте из каталога `film`:
  `node tools/scene.ts N render`, склейка с мастером из Registry — по `video-manifest.json` (`master.url`) через ffmpeg.
- Проверено на С2 (сцена 3): кадры совпадают с мастером, PSNR ≈ 48 дБ.
- `block-r4new`: исходная озвучка утеряна, блоки 0б–6 восстановлены из мастера (аудио по сценам, слова — whisper, текст — раскадровка).
  Тайминги слов приближённые, PSNR сцен ≈ 36 дБ; при следующей правке этих сцен озвучьте их заново (`tools/voice.ts`).
- Расхождение блока 0 «Зачем меняем процесс»: в `assets/vo` лежат файлы, совпадающие с `MEDIA.sha256` (версия мастера Registry);
  более поздняя переозвучка (части 2, 3, 6, 8) осталась у автора и в Git не входит.
- Общие файлы роликов (`tools/*.ts`, `kit/*`, шрифты, GSAP, скетчи, словари, `hyperframes.json`) — эталон в `video/_shared`;
  `npm run video:prepare` раскладывает его по роликам по `film-files.json`, копии в Git не идут; `npm run video:check` и тест
  `scripts/video/kit/video-shared.test.ts` ловят расхождения, устаревшие копии и дубли. Варианты нескольких роликов (`build-index`,
  `components.css` у landing-роликов, `mix-ducked.ts` с пределом −4,5 dBTP, `sketches.js`, блоки озвучки)
  раскладывает та же команда по `video/_shared/film-copies*.json` — см. `video/_shared/SHARED.md`.
  `kit/kit.js` собирает `build-kit.ts`, в Git его нет.
- Записи экрана `block-0` и `block-0a`: 74 из 89 mp4 из `MEDIA.sha256` лежат в Registry (пакеты `block-0a-rec`, `block-0-rec`), список с sha256 — `video/<ролик>/rec-manifest.json`;
  `node video/_shared/fetch-rec.ts block-0a` скачивает их в `film/assets/rec`. Остальные 15 (производные `*.v3.*` и старые черновые фильмы) в манифесте под `missing`:
  `*.v3.*` строят `derive-*.sh` и `retime-*.py` из исходников; побайтово тот же mp4 не гарантируется (версия ffmpeg), сверяйте кадры.
