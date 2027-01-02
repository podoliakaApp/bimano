# Dactimo

Упражнения на координацию пальцев: реалистичные 3D-руки показывают движение, фронтальная камера проверяет выполнение и считает повторы. Одно приложение для iOS и Android на Capacitor.

Документы проекта: [ТЗ MVP 1](https://claude.ai/artifact/DagbHEgQgXhBFHv4ZbRp3t) · [Технический план](https://claude.ai/artifact/QH2VtCmybbHMTYLTdjAgGA) · [Монетизация](https://claude.ai/artifact/U8MiuUtC7pQtVUYe9hJPbt) · [План MVP](https://claude.ai/artifact/NS7AtcjrdX98fP1JC7hBZh)

Список доработок по датам: [CHANGELOG.md](CHANGELOG.md).

## Стек

| Слой | Что используем |
| --- | --- |
| Оболочка | Capacitor 9 (`ios/`, `android/`) |
| Интерфейс | React 19 + TypeScript + Tailwind 4, Vite |
| 3D-руки | three.js, модели и текстуры в `public/hands/` |
| Распознавание рук | MediaPipe Hand Landmarker (`@mediapipe/tasks-vision`) в WebView, в отдельном потоке (`src/tracking/hand.worker.ts`) |
| Данные | Capacitor Preferences (настройки и история занятий, всё на устройстве) |
| Покупки | RevenueCat (StoreKit 2 / Google Play Billing), разовая покупка `pro` |
| Прочее | Haptics, Local Notifications, Device |

## Структура

```
src/
  core/        ядро без интерфейса: упражнения, распознавание поз, счёт шагов, статистика (покрыто тестами)
  hands3d/     3D-руки: сцена, скелет, решатель поз, шейдер кожи
  tracking/    HandTracker — интерфейс трекера и реализация на MediaPipe JS
  i18n/        6 языков (en, fr, de, es, uk, ru), выбор языка
  services/    настройки, история, покупки, метроном/вибрация, напоминание
  ui/          экраны и компоненты
tests/         unit-тесты ядра (vitest)
dev/lab.html   страница для проверки поз 3D-рук (только для разработки)
scripts/       копирование WASM MediaPipe, загрузка модели
public/art/    картинки упражнений из дизайна приложения (Figma Make)
```

## Первый запуск

Нужен Node.js 24 или новее.

```bash
npm ci            # заодно копирует WASM MediaPipe в public/mediapipe/wasm
npm run fetch-model    # скачивает модель распознавания рук (≈7,5 МБ) в public/mediapipe
npm run dev            # http://localhost:5173 — приложение в браузере, камера ноутбука работает
npm test               # тесты ядра
```

Без `fetch-model` модель грузится из сети Google. Команды сборки под телефоны скачивают её сами, поэтому в приложении проверка камерой работает без интернета.

## Сборка под телефоны

```bash
npm run ios        # сборка веба + cap sync + открыть Xcode (нужен Mac с актуальным Xcode)
npm run android    # сборка веба + cap sync android + открыть Android Studio (Windows, macOS или Linux)
npm run sync:android   # только обновить код в android/ после правок
```

Что уже настроено в нативных проектах:
- iOS: iPhone (портретная ориентация) и iPad (любая), iOS 17+, текст запроса камеры на 6 языках (`ios/App/App/*.lproj/InfoPlist.strings`), `CFBundleLocalizations` — система покажет выбор языка для приложения;
- Android: разрешения камеры и уведомлений, `locales_config.xml` для выбора языка приложения в Android 13+, портретная ориентация;
- иконка и заставка сделаны из `assets/icon.svg` (значок из дизайна);

Перед первой сборкой в Xcode выбери свою команду в Signing & Capabilities (Bundle ID `app.dactimo`) и добавь capability In-App Purchase.

Проверить, что iOS-версия собирается, можно без Mac: Codemagic (`codemagic.yaml`, запуск вручную: Start new build, ветка `develop`) или GitHub Actions (`.github/workflows/ios-build.yml`). Обе сборки без подписи, на телефон их не поставить.

## Покупки

Создай в App Store Connect и Google Play Console разовую покупку (non-consumable / one-time) «Pro навсегда» за $6,99, подключи их в RevenueCat к entitlement `pro` и offering по умолчанию (пакет Lifetime). Затем:

```bash
cp .env.example .env   # и впиши публичные ключи RevenueCat
```

В браузере покупка имитируется (ничего не списывается). В нативной сборке без ключей купить Pro нельзя — приложение так и сообщает.

## Язык

При первом запуске язык берётся из системы (первый поддерживаемый из списка языков устройства, сравнение по основному коду: es-MX → es), иначе английский. В «Настройки → Язык» можно выбрать любой из 6 языков; интерфейс переключается сразу. Системные окна (запрос камеры, окно оплаты) остаются на языке системы.

## Что дальше

- проверить распознавание на реальных руках и откалибровать пороги в `src/core/classify.ts`;
- нативный плагин трекера (Swift/Kotlin + MediaPipe) за интерфейсом `HandTracker`, если в WebView будет не хватать скорости или телефон будет греться;
- синхронизация выбора языка с системной настройкой Android.

## Тестовая страница для iPhone

https://podoliakaapp.github.io/dactimo/ — веб-версия для проверки камеры в Safari, Pro открыт. `npm run build:webtest` собирает её в `dist-web/`, содержимое этой папки лежит в ветке `gh-pages`. Сама страница не обновляется: после правок её нужно собрать и отправить в `gh-pages` заново.

## Страницы политики и поддержки

Тексты лежат в `site/content/` (6 языков), имя разработчика, почта и дата — в `site/config.json`. `npm run site` собирает страницы в `docs/`; названия кнопок берутся из переводов приложения. Публикация: скопировать `docs/` в ветку `gh-pages` рядом с тестовой страницей (GitHub Pages включён на этой ветке).
Меняется работа с данными (аналитика, новый сервис) — обновите тексты и дату.

## Лицензии ресурсов

3D-модели рук, мужская и женская, созданы в Meshy AI (указано в «Благодарностях» как CC BY 4.0) и лежат в `public/hands/male` и `public/hands/female`. Если перевести обе модели в Private на платном тарифе Meshy, указание авторства можно убрать. MediaPipe — Apache 2.0. three.js — MIT.

## Pro во время тестирования

В `npm run dev` и в сборках, запущенных из Android Studio или Xcode, Pro открыт. В магазинной (release) сборке — нет.
Чтобы увидеть бесплатную версию, поставьте `UNLOCK_PRO_WHILE_TESTING = false` в `src/services/testing.ts`.
