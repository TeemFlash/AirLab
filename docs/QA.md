# Проверка Temirlan Airlines - белый Glass-интерфейс

Последняя проверка 5 декабря 2026 года. Локальный адрес: http://127.0.0.1:8000/.

## Удаление лишних элементов - 5 декабря 2026 года

- Убраны панель выбора фона, кнопки паузы и повторяющиеся иконки самолёта. На главной одна панорама Астаны и прежний разовый влёт самолёта. Glass, белый фон, EN по умолчанию и уменьшение движения по системной настройке сохранены.
- Сборка TypeScript/Vite прошла: [cleanup-build.txt](shots/cleanup-build.txt).
- Все 14 текущих браузерных сценариев прошли: [результат](shots/cleanup-qa-results.json), [лог](shots/cleanup-qa.log). Проверены поиск/фильтры, страницы туров и направлений, черновик брони со сворачиванием, обе темы, EN/RU и размеры 320/375/768/1440 px. JavaScript-ошибок, ошибок ресурсов и горизонтального переполнения нет.
- Проверки использовали живые GET Oracle; 12 рейсов и 3 тура. Бронирование не отправлялось, POST подписки подменён тестом. Новых записей в базе нет. Локальный сервис запущен заново после отсутствия временного systemd unit.
- Новый дизайн пока только предложен в трёх вариантах; выбранная концепция ещё не реализована. Физические телефоны, Safari и запись бронирования в Oracle в этом прогоне не проверялись.

## Предыдущая переработка по референсам Awwwards

- Сборка TypeScript/Vite прошла: [awwwards-build.txt](shots/awwwards-build.txt). Новых зависимостей и изменений базы данных нет.
- Первый экран построен вокруг фотографии и крупного названия активного города. Сохранены Glass, белый фон, EN по умолчанию и работающий поиск. Старую bento-навигацию заменила фотоподборка реальных маршрутов и доступных туров, числа каталога собраны в компактную строку.
- Первый общий прогон дал 12 успешных сценариев и два сбоя из-за одинаковых accessible names старой и новой карточки тура и зависимого шага бронирования: [первый результат](shots/awwwards-qa-existing-results.json). Имена исправлены. Оба сценария повторно прошли в [8 целевых проверках](shots/awwwards-qa-scoped-results.json). Это не один полностью успешный общий прогон.
- [9 проверок новой подборки](shots/awwwards-qa-journey-results.json) прошли: цены и отели совпадают с API, Enter/Space/касание открывают верные страницы, бронирование сохраняет сумму, проверены EN/RU, 375/768/1440 px, обе темы, задержка загрузки туров и пустой каталог. Сценарий: [journey-collection.mjs](tests/journey-collection.mjs).
- JavaScript-ошибок, ошибок загрузки изображений и новых записей брони/подписки в этих проверках нет. Проверялись интерфейс и реальные GET; POST блокировались или подменялись. Снимки имеют префикс `awwwards-qa-`.

- Финальная мобильная правка: 375/320 px × EN/RU, 4/4 прошли без обрезания подписей, пересечений и горизонтального скролла. На 320 аэропорты расположены вертикально, кнопка обмена отдельно. Результат: [awwwards-qa-final-mobile.json](shots/awwwards-qa-final-mobile.json).
- Финальный замер загрузки на 375/1440 px: 0 FAIL, 2 WARN, около 957/1225 KiB передачи; ошибочных запросов и длинных задач нет, CLS 0/0,065. Предупреждения: изображения карточек 900 px больше мобильной ширины, а фотография Алматы 900 px увеличивается для широкой панорамы и может выглядеть мягче. Это один локальный прогон, не физические устройства и не тест мобильной сети. [Результат](shots/awwwards-performance.txt), [JSON](shots/awwwards-performance.json).

## Предыдущая правка темы

По уточнению пользователя восстановлены прозрачные стеклянные поверхности на белом фоне. Сборка прошла; точечная браузерная проверка главной, списков и подробностей тура на 375/1440 px в обеих темах прошла без переполнения и JavaScript-ошибок. POST-запросов не было. Читаемость оценена визуально, численный аудит контраста не повторялся. Результат: [glass-restored-smoke.json](shots/glass-restored-smoke.json).

## Функциональные проверки до этой CSS-правки

- Сборка TypeScript/Vite прошла, новые зависимости не добавлены.
- 14 браузерных сценариев прошли, без JavaScript-ошибок и ошибок загрузки изображений. Сценарий: [tests/glass.mjs](tests/glass.mjs), исторический результат описан ниже. Файл `airport-qa-results.json` перезаписан текущим общим прогоном, его актуальная копия - `awwwards-qa-existing-results.json`.
- Английский и белая светлая тема включаются при первом входе даже с русским языком браузера и тёмной системной темой. Явно сохранённые RU/EN и тема восстанавливаются после перезагрузки.
- Проверены оформленные списки, клавиатура, выбор касанием, фильтры маршрута/даты/класса, сброс и обмен аэропортов. Кнопка обмена не перекрывает поля. Отдельные проверки компонента: [tests/select-field.mjs](tests/select-field.mjs).
- Фотографии Астаны, Семея и Алматы переключаются вручную и автоматически. Пауза и reduced-motion останавливают смену. Самолёт движется по диагонали с масштабом 0,96-1, без вращения и отскока.
- Карточки туров открывают страницу с фото города, отелем, заездом/выездом, числом ночей, рейсом и разбивкой цены из API. Переход к бронированию сохраняет сумму. Сворачивание/восстановление сохраняет поля формы.
- Проверены страницы направлений, их фото и рейсы, прямые ссылки, перезагрузка, возврат браузера и прокрутка к рейсам без потери адреса страницы. Для Семея показано отсутствие рейсов, данные не выдуманы.
- В Oracle доступны 12 будущих рейсов, четыре маршрута и три учебных пакета; минимальные цены трёх тарифных карточек совпадают с API.
- Проверены FAQ, согласие подписки и CSRF, reduced-transparency, фотоисточники и мобильное меню.
- На 320x740, 375x812, 768x1024 и 1440x1000 нет горизонтального переполнения в обеих темах. Главная, меню и страница тура дополнительно просмотрены визуально в браузере; мобильные снимки также просмотрены.

Скриншоты: [1440 light](shots/airport-1440-light.png), [375 light](shots/airport-375-light.png), [список на 375](shots/airport-dropdown-375-light.png), [тур](shots/airport-tour-1440-light.png), [направление](shots/airport-destination-1440-light.png), [Семей без рейсов](shots/airport-semey-1440-light.png).

Браузерный прогон не создавал брони и подписки: запросы бронирования блокировались, ответ подписки подменялся. Это проверка интерфейса с живым чтением каталога, не новый тест записи в Oracle.

## Предыдущие проверки сервера

До этой визуальной правки прошли 17 backend-проверок, включая CSRF, валидацию, повторы, откат, туры и подписки. Подписки проверялись в Oracle с ROLLBACK. Ранее выполненная end-to-end запись тура и повтор запроса зафиксированы в [revision-tour-booking.json](shots/revision-tour-booking.json). Серверная логика записи в этом изменении не менялась; тестовые строки повторно не создавались.

Старые отчёты `glass-*` относятся к цветному Glass-интерфейсу, `revision-*` - к версии до него. Их числовые замеры контраста/производительности и старый design gate не объявляются результатом текущей версии.

## Предыдущий замер загрузки до новой композиции

[Локальный замер](shots/airport-performance.txt) новой версии на 375 и 1440 px: 0 FAIL, 0 WARN. На телефоне около 659 KiB передачи, включая 192 KiB изображений; на компьютере около 1048 KiB. Мобильные источники снизили общий объём примерно на 389 KiB. На обеих ширинах не обнаружено ошибочных запросов, длинных задач и сдвигов вёрстки (CLS 0).

Это один локальный headless Chrome прогон на каждой ширине, без эмуляции мобильной сети и измерения FPS; не полевые Core Web Vitals. Замер выполнен после последней сборки с `picture`, отдельно от 14 функциональных сценариев. Машинный результат: [airport-performance.json](shots/airport-performance.json).

## Ограничения

Рейсы, цены и отели учебные. Тур включает один перелёт и отель; обратного рейса, оплаты и реального гостиничного инвентаря нет. Питание, трансфер, багаж и звёздность не указаны в базе. Подписка сохраняет адрес, но письма не отправляет. Самолёт остаётся изображением фиксированного ракурса, не 3D-моделью.

Проверялся Chrome на Linux с эмуляцией размеров. Физические телефоны, Safari, Firefox, экранный диктор, полное соответствие WCAG, публичное размещение и нагрузка не проверялись. Сервер `temirlan-airlines.service` слушает только 127.0.0.1:8000. Запуск и настройки - в [ARCHITECTURE.md](ARCHITECTURE.md).


## Визуальные референсы этой правки

- **Casa Momo** - [страница Awwwards](https://www.awwwards.com/sites/casa-momo), [действующий сайт](https://www.casamomo.at/). Визуально просмотрены крупная типографика поверх фотографии/видео на весь первый экран, расширение изображения при прокрутке и постепенное повышение яркости текста. Применимый приём: один выразительный визуальный акцент и движение, связанное с продвижением по странице.
- **The Brecon** - [страница Awwwards](https://www.awwwards.com/sites/the-brecon-adelboden), [действующий сайт](https://thebrecon.com/en/). Визуально просмотрены фотография на всю ширину, короткий белый заголовок, постоянно доступная панель бронирования и переход к следующей фотографии. Применимый приём: крупный городской кадр с коротким текстом и устойчивым положением формы поиска.
- **Niarra Travel** - [страница Awwwards](https://www.awwwards.com/sites/niarra-travel), [сайт](https://niarratravel.com/). В индексированном описании Awwwards есть элемент `Hover mask slideshow`. Действующий сайт завис при загрузке; анимация на нём визуально не подтверждена.
- **Travel Next Level** - [страница Awwwards](https://www.awwwards.com/sites/travel-next-level), [адрес сайта](https://travelnextlvl.de/en). В индексированном содержимом описаны подборки направлений с перетаскиванием. При непосредственном открытии `/en` получен 404; текущее оформление и движение визуально не подтверждены.

**Реализовано в AirLab:** фотография и название активного города стали главным элементом первого экрана; белый фон и стеклянный поиск сохранены; асимметричная подборка собрана из фактических маршрутов и туров. Используются смена города, раскрытие фотографий при появлении секции и небольшое движение изображения/стрелки при наведении. Из сайтов перенесены композиционные приёмы, их код, фотографии и брендинг не копировались.


## Выбор кресел: проверка 2026-12-05

Сборка TypeScript/Vite прошла: shots/seats-build.txt. Полный backend-прогон: **30 passed**, одна существующая StarletteDeprecationWarning; shots/seats-backend-final.txt. В Oracle проверены выбранное/автоматическое место, повтор запроса, уникальный индекс, запрет конфликтующего места, выходной ряд, возраст, откат и блокировка строки рейса конкурирующими соединениями. Конкурирующий тест снимает первую блокировку откатом; это не стресс-тест одновременно подтверждённых транзакций. Все тестовые записи откатываются, последовательности Oracle могут продвинуться.

**9 браузерных сценариев выбора мест прошли**: четыре схемы с точной вместимостью, последний неполный ряд A321, клавиатура, тип кресла, согласие для выхода, сохранение черновика/места при сворачивании, конфликт, повторная загрузка после ошибки, RU, подтверждение и My booking. 375/768/1440 px в двух темах без горизонтального переполнения; reduced-motion отключает переходы. Два POST бронирования подменены ответами 409/201; новых постоянных тестовых броней нет. Источник: shots/seats-ui-results.json.

Существующие сценарии: **14 Glass + 9 JourneyCollection прошли**, без ошибок JavaScript/ресурсов и без новых записей бронирования/подписки. Логи: shots/seats-glass-regression.txt, shots/seats-journey-regression.txt. Эти прогоны выполнены перед последней правкой только последнего ряда A321; после неё повторно прошли полный backend и все новые сценарии мест.

Визуально просмотрены общий экран в браузере, выбранное место на 375 px в светлой теме и на 768 px в тёмной. Снимки: shots/seats-375-light-selected.png, shots/seats-768-dark-selected.png, shots/seats-1440-light-selected.png. Это SVG-иллюстрации и учебная расстановка кресел, не фотореалистичные 3D-модели или сертифицированные схемы перевозчика. Физические телефоны, Safari, Firefox, экранный диктор, нагрузка и новая подтверждённая end-to-end запись через браузер не проверялись.


## Реалистичная версия и переходы, 2026-12-05

Сборка прошла (shots/realistic-seats-build.txt). Обновлённый tests/seats.mjs: **10 сценариев прошли**, включая четыре самолёта, неполный ряд A321, прерывание перехода Самолёт/Салон, загрузку двух изображений без ошибок, отсутствие анимации при клавиатурном выборе, reduced-motion, 375/768/1440 в обеих темах, RU, повтор загрузки, конфликт и подтверждение. Логи: shots/realistic-seats-ui.txt; результат: shots/realistic-seats-results.json. Два POST бронирования подменены; запись в Oracle не выполнялась. Сервер не менялся и backend-тесты в этой визуальной правке повторно не запускались.

В браузере просмотрены самолёт и выбор 5F; снимки 375 и 1440 светлой темы также визуально проверены. Сгенерированные изображения иллюстрируют салон, а точная занятость и номер места определяются данными API и HTML-картой. Это фотореалистичная 2D-визуализация, не 3D и не фотографии конкретного перевозчика. Физические устройства, Safari и Firefox не проверялись.


## Фон аэропорта и привязка меток, 2026-12-05

В Pinterest через браузер просмотрена выдача airplane seat selection ui и крупный пин Seat Selector: https://www.pinterest.com/pin/344455071479984800/ . Исследовалась композиция, анимация пина не проверялась. Иллюстрации аэропорта и кресла созданы image_gen, промпты добавлены в design/seat-concepts/production-prompts.md.

Сборка и 10 сценариев tests/seats.mjs прошли. Проверяются четыре модели, карты и бронирование, загрузка трёх изображений, прерывание переходов, клавиатура, уменьшение движения, 375/768/1440 в двух темах. Добавлена регрессия координат меток относительно преобразованного изображения и отсутствия перекрытия номеров для 3+3 и 2+2. Браузерные POST подменены, новых броней нет; сервер не менялся. Источники: shots/seat-alignment-{build.txt,ui.txt,results.json}.

Визуально осмотрены 9F, линия указателя на уровне кресел, аэропорт и карта в браузере, а также снимок 1440 светлой темы. Указатель бокового вида показывает ориентировочное положение ряда в иллюстрации; точное кресло задаётся картой и показано в крупном виде. Физические телефоны и Safari/Firefox не проверялись.

## Interactive aircraft and hidden scrollbars - 2026-12-05

Build passes. `tests/seats.mjs`: 10 scenarios passed, including all four real Oracle aircraft/capacities, keyboard and exit consent, mocked conflict/success, minimize/restore, RU, availability retry, and responsive 375/768/1440 light/dark. `tests/three.mjs`: 7 scenarios passed covering rendered orbit/zoom, projected selected-seat marker, wheel scrolling with hidden scrollbar, responsive canvas, GLB failure/retry, simulated WebGL context loss/retry. Browser uses software WebGL in automation; no real booking POSTs were sent. Evidence: shots/three-build.txt, three-seats-ui.txt, three-ui.txt, three-results.json.

Manual in-app browser verification: A320 exterior renders, selecting 9F opens the cutaway, pointer terminates at the orange headrest. Clicking another actual 3D chair selects 9D and updates the HTML map and Continue button. Local GLB files include licensing/source material; credits page links these sources. No database/schema change.

Limitations: cabin is illustrative; generic B737 mesh is scaled to reference length. Physical touch devices, Safari and Firefox were not tested. 3D chunk is lazy-loaded (about 166 KB gzip), models range from 174 KB to 3.5 MB; Vite reports its standard 500 KB uncompressed chunk warning.

## Landing gear, cabin fittings and airport (2026-12-05)

Production build passes. Geometry checks for all four aircraft verify six tyres touching ground, symmetric main gear, forward nose gear, and cabin fittings inside the reference shell. Eight 3D browser scenarios pass, including the Airport overview/reset and toolbar fit at 375/768/1440. Ten existing booking/seat scenarios pass using mocked booking writes. No real test reservations were created.

Manual in-app browser: updated A320 cutaway shows sidewalls, bins and luggage; selecting 9F and clicking the adjacent 3D chair changes the selection to 9D. Exterior/cabin previews of all four aircraft inspected; final A320 preview refreshed after camera adjustment. Evidence: shots/details-{build.txt,geometry.txt,three-ui.txt,seats-ui.txt}, details-exterior-*.png, details-cabin-*.png, details-airport.png. Physical phones/Safari/Firefox remain untested. Airport and cabin fittings are original illustrative geometry, not surveyed real-world assets.

## Zhumak Airlines refresh

Production build passed. Four-aircraft geometry checks include four boarding-door outlines and paired emergency-exit outlines matching API exit rows. Ten seat/booking UI scenarios, eight 3D scenarios and fourteen general interface scenarios passed in Chromium; logs are `shots/zhumak-{build,seats,three,glass}.txt`. Booking/subscription POSTs were mocked or blocked. Light-only behavior was tested with both dark OS preferences and a previously saved dark setting. Responsive checks cover 320/375/768/1440 px. Native phone, Safari and Firefox checks were not run.

The served application is run by the transient user service `zhumak-airlines.service`; it persists beyond the command session but is not enabled for reboot. New branded hero/favicons have new filenames to avoid stale cached assets. Cabin/airport geometry remains a visualization, not certified aircraft or building CAD. Base GLB UV maps retain their original resolution; new branding decals are 4096 × 512.


## Model attachment correction - 2026-12-05

User screenshots exposed floating exits, disconnected landing gear and a gap at the boarding bridge. Previous procedural geometry checks did not inspect the imported GLB surfaces and were insufficient. An orchestrator and two implementation agents separated mesh calibration from hull attachments; the root reviewed the integration and rendered views.

Actual GLB geometry now determines model height and fuselage surfaces. All four aircraft have six tyres on ground y=0, three connected struts and braces; source models contain no deployed wheel geometry to duplicate. Door outlines follow sampled hull points (offset <=0.015 m); boarding bridge seal contacts the front port door (offset <=0.005 m), and the floor matches its sill. Cabin floor, cutaway and selected-seat camera follow the calibrated model height. The malformed projected wordmark was replaced with a small Z below the windows. Header/footer brand links contain only the Z symbol and retain accessible names.

Production build and TypeScript passed. tests/calibration.mjs and tests/attachments.mjs verify all four actual meshes; tests/scene-details.mjs verifies cabin fittings. Existing tests/three.mjs (8), tests/seats.mjs (10) and tests/glass.mjs (14) passed. Browser booking POSTs were mocked or blocked; no real booking writes. After the final logo-height adjustment, build, geometry checks and four-aircraft rendered views were rerun. Evidence: shots/attachments-*.txt, shots/attachment-views-results.json and shots/attachments-{A320,B738,E190,A321}-{front,ground,orbit1,orbit2,orbit3,airport,cabin}.png. Front, rear, opposite-side and low-angle screenshots were visually reviewed for all four models; cabin and mobile layout are covered by the UI checks.

Limits: this remains an illustrative model, not manufacturer CAD or a certified aircraft configuration. Compact A320/B738 assets contain painted doors rather than separate door geometry; their locations are approximate although outlines are attached to the hull. Source UV textures and liveries remain unchanged. Physical devices, Safari and Firefox were not checked; real Oracle booking writes were not repeated.
