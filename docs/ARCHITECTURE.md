# Temirlan Airlines: как устроен сайт

Сайт для поиска и учебного бронирования авиабилетов и туров в существующей Oracle AirLab. Текущий интерфейс использует белый фон, прозрачные стеклянные панели и фотографии городов. Английский и светлая тема включены по умолчанию; RU и тёмная тема доступны переключателями. На самолёте и в шапке - TEMIRLAN AIRLINES. Изображение создано специально для этого проекта.

## Стек, который подходит этой задаче

| Часть | Инструмент | Для чего |
|---|---|---|
| Интерфейс | React + TypeScript | Компоненты поиска, списка рейсов, формы и подтверждения; проверка типов при сборке |
| Сборка | Vite | Разработка и сборка статических файлов |
| Внешний вид | CSS Grid, Flexbox, media queries | Адаптация под телефон, планшет и компьютер |
| Анимации | Motion + CSS + IntersectionObserver | Разовый подлёт самолёта, появление секций и открытие окон; reduced-motion |
| Значки | Lucide React | Единый набор иконок |
| Сервер | Python + FastAPI + Pydantic | API, проверка входных данных, документация OpenAPI |
| База | Существующая Oracle AirLab | Рейсы, пассажиры, тарифы, билеты |
| Подключение | python-oracledb | Пул из 1-5 соединений, SQL с bind-параметрами, транзакции |
| Проверки | pytest и Playwright | Ошибочные данные, запросы к базе, повторы, откат, сценарий в браузере |

Figma обычно используют для согласования макета до программирования; здесь визуальное направление уже задано референсом. Next.js полезен при развитии публичных SEO-страниц направлений, но текущему приложению достаточно React + Vite. GSAP или Three.js нужны для сложных сцен и интерактивного 3D; для этого дизайна достаточно изображения, Motion и CSS.

## Путь запроса

Браузер → HTTP API FastAPI → пул python-oracledb → Oracle AirLab → JSON → интерфейс.

SQL Developer используется для просмотра данных и SQL. Он не является сервером сайта. Браузер не получает пароль Oracle и не выполняет SQL напрямую.

## Данные

Старые строки A9 не удалялись. Добавлены 12 учебных рейсов AL101-AL112 на 11-13 декабря 2026 года: Алматы - Стамбул, Астана - Алматы, Алматы - Дубай и Стамбул - Алматы. Даты и цены тестовые, не являются предложением реальной авиакомпании. Таблица AL_WEB_FARES содержит 24 тарифа: эконом и бизнес, валюта KZT.

Сайт читает A9_AIRPORTS, A9_AIRCRAFT, A9_FLIGHTS, AL_WEB_FARES и количество активных A9_TICKETS. При бронировании создаёт A9_PASSENGERS и A9_TICKETS со статусом RESERVED. AL_WEB_REQUESTS хранит ключ повторного запроса, хеш сессии, хеш параметров и ссылку на билет. Новые sequence выдают идентификаторы пассажиров и билетов.

## Как сохраняется бронь

1. Сервер проверяет подписанную cookie, CSRF-токен и формат полей.
2. Проверяет, не выполнен ли уже этот запрос. Повтор с теми же данными возвращает тот же билет.
3. Блокирует строку рейса через SELECT FOR UPDATE, проверяет дату и статус.
4. Подсчитывает занятые места и сверяет вместимость самолёта.
5. Читает тариф из Oracle: цена из браузера не принимается.
6. Создаёт пассажира, билет и запись запроса в одной транзакции.
7. Делает COMMIT и только после него показывает подтверждение. При ошибке выполняет ROLLBACK.

Повторное использование существующего email разрешено только для пассажира из той же браузерной сессии с совпадающими именем и датой рождения. Полноценной регистрации и восстановления аккаунта пока нет.

Все времена новых рейсов трактуются как время Алматы (UTC+5). Сайт явно сообщает об этом, включая рейсы из Стамбула. Дата вылета проверяется сервером, прошедшие рейсы не продаются.

## Доступ к Oracle

Для сайта создан отдельный пользователь AIRLAB_WEB. Он не SYSDBA и не владелец схемы. Ему выданы права чтения нужных таблиц, INSERT пассажиров/билетов/запросов, доступ к двум sequence и UPDATE на рейсы для SELECT FOR UPDATE. В API нет метода изменения рейсов. Пароль хранится в локальном .env с правами 600, файл исключён из Git.

## Запуск

```bash
cd "/home/sam/Documents/UNi/Web/Lab /5/AirLab"
./run.sh
```

Сайт: http://127.0.0.1:8000
API-документация: http://127.0.0.1:8000/docs

После изменения интерфейса: `npm run build --prefix frontend`. Повторно запускать bootstrap.py не нужно: данные и пользователь уже созданы. Контейнер oracle-xe должен работать.

## Что потребуется перед публичным запуском

HTTPS и Secure-cookie, полноценные аккаунты и восстановление доступа, ограничение частоты запросов, мониторинг и резервное копирование. Для реальной продажи нужны отдельный учёт мест по классам, срок действия брони, отмена и возвраты, проверенные тарифы, интеграция с платёжным провайдером и системой перевозчика. Сейчас вместимость общая для обоих классов, бронь бессрочная, оплата отсутствует; «Моя бронь» хранит последний номер только в текущей вкладке. Нагрузка нескольких тысяч клиентов не проверялась.

Блокировка защищает параллельные операции этого API. Внешние SQL-скрипты, создающие билеты без той же блокировки, могут нарушить ограничение мест. Для промышленной системы правило необходимо централизовать в процедуре БД или отдельном механизме инвентаря.

## Документация инструментов

- https://fastapi.tiangolo.com/features/
- https://python-oracledb.readthedocs.io/en/stable/user_guide/connection_handling.html
- https://motion.dev/docs/react-accessibility

## Проверено на этой машине

- 17 pytest-проверок: валидация, каталог, фильтрация направлений и дат, CSRF, запись с откатом, повтор запроса, туры и подписки. Текущие браузерные проверки и границы проверки перечислены в QA.md.
- Через браузер выполнено одно бронирование AL101. Билет TA3A4CF59E74004AC5E3F8 сохранён со статусом RESERVED, стоимость 92 500 KZT. Повтор HTTP-запроса вернул тот же билет.
- Старые 100 рейсов и 10 билетов сохранены; сумма цен старых билетов осталась 781 688.
- Для просмотра новых рейсов и брони в SQL Developer: backend/verify.sql.
- Сценарий tests/browser.mjs создаёт одну новую учебную бронь при каждом запуске; tests/visual.mjs только проверяет отображение.

## Обновление интерфейса и туры

Самолёт прилетает справа сверху по диагонали за 4,6 секунды. Масштаб меняется только от 0,96 до 1, без крена, отскока и резкого увеличения. Анимируется transform. Это плоское изображение с фиксированным ракурсом, без WebGL и трёхмерной модели. React Motion управляет сменой вкладок, меню и выходом окон. Native dialog сохраняет фокус и блокировку фонового интерфейса. Сворачивание сохраняет поля; кнопка внизу возвращает окно. Белый фон и фотографии городов заменяют прежний цветной mesh-фон; стеклянные поверхности и лёгкие блики сохранены.

Каталог показывает только направления и даты будущих рейсов с тарифами. При смене аэропорта недоступное направление сбрасывается, дата очищается. Без фильтров показываются все доступные рейсы. Пустой результат предлагает сбросить фильтры.

Вкладки: авиабилеты, горячие туры, направления и расписание. Для туров созданы AL_WEB_TOURS и AL_WEB_TOUR_BOOKINGS. Три учебных пакета включают один перелёт и вымышленный отель; обратный рейс не включён. Общая цена пакета и параметры отеля сохраняются отдельно, цена A9_TICKETS остаётся ценой перелёта. Все записи создаются одной транзакцией. Повторный запрос не дублирует бронь. Отдельного реального гостиничного инвентаря нет.

Выполненный SQL находится в backend/tour_setup.sql; повторно создавать таблицы не нужно. Фотографии показывают города, а не учебные отели; атрибуция в /credits.html. В текущем Glass-интерфейсе используется системный шрифт; файлы шрифтов не загружаются.

Официальная документация анимаций: https://motion.dev/docs/react-animate-presence и https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement.

## Текущий локальный запуск

Сайт запущен отдельным пользовательским сервисом `temirlan-airlines.service`, чтобы завершение рабочего сеанса не останавливало HTTP-сервер. Он слушает только 127.0.0.1:8000. Автозапуск после перезагрузки компьютера не добавлялся.

- Проверить: `systemctl --user status temirlan-airlines.service`
- Перезапустить текущий сервис: `systemctl --user restart temirlan-airlines.service`
- Остановить: `systemctl --user stop temirlan-airlines.service`
- После перезагрузки можно запустить обычный `./run.sh` из каталога AirLab.

Проверка тура через браузер создала один учебный билет `TA9760E74F231B598B421C`: перелёт 28 500 KZT, пакет 78 500 KZT, Alatau Study Hotel, 2 ночи. Повтор вернул ту же бронь. Сценарий `tests/tour-booking.mjs` требует явный аргумент `--commit`, потому что создаёт запись.


## Glass, язык и темы

Английский включён по умолчанию независимо от языка браузера. RU/EN переводит интерфейс, направления, туры, даты, ошибки и подтверждения. Выбор сохраняется в localStorage (`airlab_language`). Светлая тема включена по умолчанию независимо от системной темы; явный выбор сохраняется в `airlab_theme`. Ранее сохранённые RU или тёмная тема не сбрасываются. Страница фотоисточников использует те же настройки.

В `frontend/src/style.css` переменные находятся в `:root` и `:root[data-theme=dark]`:

```css
--accent: #0d45a5;           /* основной акцент */
--glass-bg: rgba(255,255,255,.18); /* прозрачность поверхности */
--glass-blur: 26px;         /* размытие за стеклом */
--glass-blur-scrolled: 30px; /* размытие шапки при прокрутке */
--glass-saturation: 180%;   /* насыщенность за стеклом */
--radius: 28px;            /* скругление панелей */
```

После изменения выполнить `npm run build --prefix frontend`. Для обеих тем меняются соответствующие блоки переменных. Не уменьшать плотность `--glass-readable-bg` без проверки контраста: надписи и меню должны оставаться читаемыми на фотографиях.

На главной одна панорама Астаны; переключателя фона, автоматической смены и кнопок паузы нет. Самолёт появляется один раз при открытии главной. Блик карточки следует за курсором через `--x`/`--y`. Скролл отслеживается IntersectionObserver. Анимируются transform и opacity, значения blur не пересчитываются на каждом кадре. На телефонах у повторяющихся карточек отключён backdrop-filter, остаются цвет, границы и блики. Настройка reduced-motion отключает движение. При reduced-transparency или отсутствии backdrop-filter панели получают плотный фон. Доступность reduced-transparency зависит от браузера, поэтому fallback отсутствующего backdrop-filter предусмотрен отдельно.

Главная: панорама активного города с крупным названием и стеклянным поиском, компактные числа каталога, асимметричная фотоподборка реальных маршрутов и туров (JourneyCollection), список рейсов, минимальные цены эконом/бизнес/тур из Oracle, FAQ и подписка. Подборка заменила повторяющуюся bento-навигацию. Отзывы и искусственные показатели не добавлялись.

## Подписки

`POST /api/subscriptions` принимает email и явное согласие `consent: true`, проверяет cookie/CSRF, нормализует email и сохраняет его в `BARRY.AL_WEB_SUBSCRIPTIONS` вместе с датой согласия. Повтор адреса возвращает тот же успешный ответ без дублирования строки. При ошибке транзакция откатывается. Пользователь AIRLAB_WEB имеет только SELECT/INSERT на эту таблицу. SQL: `backend/subscription_setup.sql`, повторно выполнять его не нужно.

Список адресов через API не выдаётся. Отправка писем не подключена, об этом прямо написано в форме. Браузерные тесты подменяют ответ подписки, чтобы не сохранять лишние адреса; серверные проверки используют настоящую Oracle и ROLLBACK.

## Направления и подробности туров

Структура ориентируется на [Leeds Bradford Airport](https://www.leedsbradfordairport.co.uk/) и [Cleveland Hopkins Airport](https://www.clevelandairport.com/): белая навигация, крупная фотография, заметный поиск, отдельная страница предложения перед бронированием. Короткое появление меню и разворот стрелки занимают 150-180 мс.

`SelectField` заменяет системные списки поиска. Меню поддерживает стрелки, Home/End, Enter, Escape, Tab, поиск по первым буквам, выбор касанием и закрытие снаружи. Оно размещается поверх страницы и ограничивается размером экрана. Кнопка обмена аэропортов занимает отдельную колонку.

`TravelDetails` открывает `#destination/ALA/IST`, `#city/PLX` или `#tour/2`. Прямые ссылки и возврат браузера работают без отдельного маршрутизатора. Для тура показаны фото города, отель, заезд/выезд, ночи, рейс, свободные места и разбивка цены. Даты проживания поступают из API; доплата за пакет равна полной цене минус цена перелёта. Фотографии не выдаются за снимки отеля; питание, трансфер, багаж и звёздность не придуманы.

Фото Астаны, Семея и Алматы не означают наличие рейса в каждый город. При отсутствии входящих рейсов показано пустое состояние; новые направления или цены автоматически не создаются. Атрибуция фотографий находится в `/credits.html`.

На экранах шириной менее 600 px элемент `picture` выбирает WebP-фото городов шириной 750 px и самолёт шириной 800 px. Исходные крупные изображения сохранены для компьютера. Браузер загружает подходящий источник без JavaScript.


## Выбор места

Перед данными пассажира открывается SeatPicker: общий вид/разрез самолёта, схема кресел и изображение выбранного ряда. Доступность поступает из GET /api/flights/{flight_id}/seats. Четыре учебных салона соответствуют вместимости Oracle: A320 180, A321 220, Boeing 737-800 189 и E190 100. Нумерация рядов, размещение выходов и оборудования условные; оба тарифа используют одну схему. Шаг кресел, наклон спинки, розетки и Wi-Fi не заявлены. Визуализация использует сгенерированные фотореалистичные изображения с фиксированным ракурсом; это не вращаемая 3D-модель и не фотографии реального борта.

Анимация перемещает маркер выбранного ряда и раскрывает его изображение. На телефоне выбор прокручивает окно к подробностям; есть возврат к карте. Существующие Motion, токены Glass, RU/EN, обе темы и reduced-motion сохранены. Новых зависимостей нет.

Миграция backend/seat_setup.sql применена к текущей AirLab. Добавлено nullable поле A9_TICKETS.seat_no и уникальный индекс активного места в рейсе. Поле INVISIBLE сохраняет прежнее поведение SELECT * и INSERT без списка столбцов для лабораторных работ; сайт явно обращается к seat_no. В SQL Developer его можно видеть запросом из backend/verify.sql. Описание Oracle: https://docs.oracle.com/en/database/oracle/oracle-database/21/admin/managing-tables.html .

Нажатие на кресло не удерживает его. При подтверждении сервер блокирует строку рейса, повторно проверяет свободное место и вместимость и записывает пассажира, билет, место и пакет одной транзакцией. Повтор запроса возвращает прежнюю бронь. При конфликте карта обновляется, данные пассажира сохраняются. Без явного выбора назначается свободное место вне аварийного ряда. Для аварийного ряда в учебной AirLab требуется возраст 16+ на дату вылета и согласие помочь экипажу; это правило проекта, не универсальная норма авиакомпаний.

Старым билетам места не присваивались: NULL учитывается в общей вместимости и показан отдельной заметкой. Физические кресла этих пассажиров ещё не распределены. У отменённого билета место освобождается.

Образцы самолётов: https://www.aircraft.airbus.com/en/aircraft/a320-family/a320ceo , https://www.aircraft.airbus.com/en/aircraft/a320-family/a321ceo , https://www.boeing.com/commercial/737ng , https://belarus.klm.com/en/information/travel-class-extra-options/aircraft-types/embraer-190 .


### Реалистичная версия выбора кресел

По выбору пользователя комиксный вариант не используется на сайте. frontend/public/seats/aircraft-airport.webp содержит четыре пары внешнего вида/разреза, cabin-atlas.webp - иллюстрации рядов 3+3 и 2+2. Изображения созданы встроенным image_gen, промпты: design/seat-concepts/production-prompts.md. Активные изображения самолётов, салона и кресла занимают около 888 KiB; загружаются при открытии выбора кресел. Карта, подписи и занятость остаются HTML и данными Oracle.

Переходы используют CSS transform/opacity и существующий --ease: разрез 220 мс, маркер и камера 280 мс, появление панели/формы 250 мс. Переключение можно прервать повторным нажатием. Для клавиатурного выбора переходы камеры и маркера отключены; prefers-reduced-motion также выключает появление и масштабирование. На телефоне сохраняются переход к подробностям и возврат к карте. База и API в этой правке не менялись.


### Аэропорт, привязка подписей и новая карта

Фон изображений заменён на аэропорт. Указатель теперь вложен в aircraft-camera: одинаковое преобразование применяется к изображению и метке. Конечные координаты линии откалиброваны по нижней части разреза отдельно для четырёх моделей. На боковом изображении показан ряд (Row/Ряд), поскольку конкретное кресло за другими креслами в этом ракурсе не видно; расположение ряда в сгенерированной иллюстрации остаётся ориентировочным. Конкретное кресло отмечается в крупном виде и точной HTML-карте.

Подписи кресел и фотография объединены в cabin-preview-camera. Для рядов 3+3 и 2+2 заданы отдельные позиции на подушках кресел; масштабирование и перемещение больше не смещают подписи относительно фото. Подписи показывают полный номер: 9A, 9B и т.д.

Кнопки карты используют созданное image_gen изображение seat-top.webp с альфа-каналом, сохраняя HTML-кнопки, фокус, клавиатуру и состояния занятости. Пустая носовая часть уменьшена, проход выделен, выбор выделяется медным контуром. База/API не изменены. Просмотрен Pinterest Seat Selector: https://www.pinterest.com/pin/344455071479984800/ . Взяты принципы объёмного корпуса, компактной карты и отдельного вида кресла; сторонние изображения не скопированы.

## Interactive 3D aircraft (2026-12-05)

SeatPicker lazily loads Aircraft3D (Three.js / GLTFLoader / OrbitControls) only when booking is opened. Four local GLBs represent the corresponding aircraft types. Exterior is the initial view; selecting a seat opens a cutaway and moves the camera toward the matching procedural seat. Its pointer projects the same 3D anchor used by the selected chair. Raycasting selects only available seats from the API; all booking/exit-consent validation remains unchanged.

Rendering happens on resize, interaction or short camera transitions, without a permanent animation loop. DPR is capped at 1.5; reduced-motion and keyboard selection skip camera transitions. Controls provide accessible rotation/zoom/reset buttons. A failed model/WebGL context leaves the HTML seat map functional and offers retry. Unmount aborts pending fetch and releases controls, geometry, materials, textures and WebGL context. Scrollbar visuals are hidden globally while native scrolling remains enabled.

The 3D cabin is illustrative, not a carrier-certified layout. The existing calibrated 2D close-up remains a separate illustrative seat view. Sources and licenses: ASSETS.md and `/credits.html`.

## Aircraft fittings and airport scenery (2026-12-05)

`aircraftDetails.ts` adds original mesh geometry to the existing viewer: three landing-gear units with six tyres, hubs, struts and braces; cabin sidewalls/windows, two banks of overhead bins (some open with luggage), lights, bulkhead and galley storage; airport terminal, boarding bridge, tower, runway markings, apron lights, baggage tug and carts. Aircraft and cabin share a 0.65 m visual ground-clearance offset. The parts are illustrative rather than maintenance/CAD specifications.

The cutaway hides the near sidewall and nearby overhead bins according to the camera side and selected row. Visible fittings participate in seat raycasting so an opaque panel cannot be clicked through. Airport opens an overview camera; Reset view returns to the aircraft/selected seat. Existing render-on-demand, reduced motion, cleanup and booking validation are retained. No new dependency or database change.

## Dark cinematic redesign (Temirlan Airlines)

- `frontend/src/HeroPlane.tsx`: fixed, full-viewport Three.js canvas (z-index -1) with the Blender B737-800 (`public/models/hero-b737.glb`, Z-up, rotated at load). Scroll story: the plane eases to a pose per chapter (`#top`, `.marquee`, `#flights`, `.pricing-section`, `.faq-section`, `footer`), with separate poses for portrait screens. Falls back to the raster aircraft image when WebGL or the model fails; static under `prefers-reduced-motion`.
- `frontend/src/Cinematic.tsx`: preloader, custom cursor (fine pointers only), route marquee, split-text headline, magnetic button.
- `frontend/src/cinematic.css`: dark palette variables, loaded after `style.css`/`Hero.css`. The page gradient sits on `<html>` because a `body` background would cover the z-index -1 canvas.
- Known gaps: the hero GLB is meshopt-compressed (8.3 MB to 2.4 MB, 296k to 143k triangles) by `design/boeing-737-800/compress_for_web.mjs`; the original export is untouched. No smooth-scroll library.

## Airport Control Room (SQL inspector layer)

- `GET /api/catalog` and `GET /api/flights` now return `meta`: `{ms, tables, queries:[{sql, rows, binds}]}` with the exact SQL text, bind values, row counts and execution time (measured around `execute`+fetch). The SQL is the same constant that runs; there is no endpoint that runs user-supplied SQL. The text includes the `BARRY.` schema owner, so keep this for a local/demo deployment.
- `frontend/src/ControlRoom.tsx`: `RouteRadar` (SVG radar with arcs from `catalog.routes`, airport coordinates are a lookup by IATA code, unknown codes are skipped), `DeparturesBoard` (split-flap, first 8 rows of the timetable), `UnderTheHood` (drawer with SQL/timings/tables), `ErDiagram` (static diagram of the columns this site uses, edit `TABLES`/`edges` when the schema changes).
- Styles in `frontend/src/controlroom.css`. Picking a route on the radar runs `search()` with that airport pair.
