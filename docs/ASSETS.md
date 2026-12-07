# Ресурсы Temirlan Airlines

Фотографии ниже иллюстрируют реальные города в карточках учебных турпакетов. Они не являются фотографиями вымышленных отелей и не подтверждают наличие услуг. Клиентские фотографии не предоставлены. Все три кадра проверены визуально; подготовлены WebP 900 × 600, изменены размер и кадрирование, цветовые фильтры не применялись.

| Файл | Сюжет и автор | Источник | Лицензия |
|---|---|---|---|
| `frontend/public/destinations/IST.webp` | Стамбул, минареты над деревьями. Alvesgaspar. Исходное название: «Hagia Sophia Istanbul July 2022-2». | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Hagia_Sophia_Istanbul_July_2022-2.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Подготовленная версия распространяется на тех же условиях. |
| `frontend/public/destinations/ALA.webp` | Алматы у подножия гор. Bekarys Khozhanazar. | [Unsplash](https://unsplash.com/photos/a-view-of-a-city-with-mountains-in-the-background-Is8ARHv0ODw) | [Unsplash License](https://unsplash.com/license). Кадрирована нижняя часть исходного вертикального кадра. |
| `frontend/public/destinations/DXB.webp` | Панорама Дубая с Бурдж-Халифой. Tonenight. | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Dubai_Skyline_2016.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Подготовленная версия распространяется на тех же условиях. |

Публичная атрибуция: `frontend/public/credits.html`. В интерфейсе достаточно одной ссылки «Фото». Авторы не связаны с Temirlan Airlines и не выражали одобрения проекта.

Для реального туроператора изображения отелей следует заменить собственными фотографиями или материалами с разрешением поставщика. Эти изображения остаются иллюстрациями городов.

Локальный Manrope: исходные TTF и OFL.txt сохранены в `frontend/public/fonts/`. Для браузера FontTools преобразовал все пять начертаний в WOFF без установки зависимостей; fonts.css использует WOFF. Проверено сохранение cmap, списка глифов, кириллицы и значений веса OS/2. Суммарный размер загружаемых шрифтов уменьшен с 481 852 до 207 356 байт (на 57%). WOFF2 не используется, поскольку у установленного FontTools нет Python-модуля Brotli.

## Animated aircraft and background

Built-in imagegen generated aircraft.webp and ocean.webp for this project. Aircraft prompt: isolate the complete Temirlan Airlines airplane from the existing reference, retain exact lettering and perspective, transparent alpha background. Ocean prompt: empty bright photorealistic turquoise ocean and clear sky plate, no airplane or text. Encoded as WebP with ImageMagick; original PNGs retained in the Codex generated_images directory. Logo and favicon are original editable SVG monograms.

## Interactive aircraft models

`frontend/public/models/sources.json` records exact GLB sources and checksums. A320 and B737 are AMVLab logo-free models under CC BY 4.0. A321 and E190 are FlightAirMap conversions of FlightGear models under GPL v2; Blender source files, licenses and contributor notices are distributed alongside them. Attribution and source downloads appear on `/credits.html`. GLB binaries are unchanged. B738 uses the source's generic B737 model scaled to the reference length, not a certified subtype model.

`Aircraft3D.tsx` supplies original airport scenery and an illustrative cabin built from the API's seats. Neither the cabin nor airport is a surveyed airline/airport model. Existing 2D cabin previews remain illustrative.

## Zhumak Airlines refresh

The public UI now uses the original Z monogram and Zhumak Airlines wordmark. `zhumak-aircraft.webp` is the imagegen edit of the previous generated cutout; the original result remains at `/home/sam/.codex/generated_images/01a1b05e-ab58-7090-9423-b6191ee0ea48/exec-f0982952-0d6d-406d-8575-b1d981461366.png`.

High-resolution originals were downloaded for Astana (Sergey Martsynyuk, 3648 × 1276, CC BY-SA 3.0), Semey (Ivan Bykov, 4320 × 2432, CC BY 3.0), and Almaty (Bekarys Khozhanazar, 3672 × 4896, Unsplash License). Desktop WebPs are 3200 px wide. Almaty is cropped to the lower landscape area. Astana mobile is 2400 px wide. The existing attribution page contains source and license URLs; navigation to it was removed from the main booking interface at the user's request.

Aircraft GLBs are unchanged. The runtime adds an original 4096 × 512 wordmark texture projected as decals and up to 8× anisotropic sampling of supplied textures; this does not add detail to the original 1K/2K UV maps. The wave-roof terminal, door outlines and airport fittings are original procedural geometry. The watermarked airport reference was not used as a production texture or photograph.
