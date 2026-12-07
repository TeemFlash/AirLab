export type Language = 'ru' | 'en';

const ru = {
  flights:'Авиабилеты', tours:'Горячие туры', directions:'Направления', schedule:'Расписание',
  home:'Temirlan Airlines, главная', skip:'Перейти к поиску', navigation:'Основная навигация', mobileNavigation:'Мобильная навигация',
  myBooking:'Моя бронь', openMenu:'Открыть меню', closeMenu:'Закрыть меню', language:'Язык сайта',
  heroFirst:'Ближе', heroLast:'к миру.', heroSubtitle:'Авиабилеты и отели.',
  findFlights:'Найти рейсы', chooseDestination:'Выбрать направление', aircraft:'Самолёт Temirlan Airlines', nextFlight:'Ближайший рейс',
  oneWay:'В одну сторону', from:'Откуда', to:'Куда', allAirports:'Все аэропорты', allDirections:'Все направления', swap:'Поменять аэропорты местами',
  departureDate:'Дата вылета', anyDate:'Любая дата', onePassenger:'1 пассажир', cabin:'Класс обслуживания', economy:'Эконом', business:'Бизнес',
  timezone:'Время Алматы · UTC+5', retry:'Повторить', sections:'Разделы путешествий', allFlights:'Все рейсы', yourFlights:'Ваши рейсы', timetable:'Расписание рейсов',
  loading:'Загрузка…', loadingFlights:'Загружаем рейсы', flightCount:'Рейсов', routeCount:'Маршрутов', tourCount:'Туров с отелем', resetFilters:'Сбросить фильтры',
  flightHotel:'Перелёт + отель', direct:'Прямой', choose:'Выбрать', selectFlight:'Выбрать рейс',
  timetableUnavailable:'Расписание недоступно', noFlights:'На эту дату рейсов нет', otherDates:'Посмотрите другие даты и направления.', showAllFlights:'Показать все рейсы',
  departing:'Вылет', startingAt:'от', loadTours:'Загрузить туры', educationalTour:'Учебный тур', perPerson:'На 1 человека', selectTour:'Выбрать тур',
  tourNote:'Учебные пакеты: перелёт в одну сторону и отель. Обратный билет не включён.', noTours:'Туры пока недоступны.', onTime:'По расписанию', soldOut:'Нет мест',
  exploreTitle:'Всё для вашего маршрута', exploreLabel:'ПЛАНИРУЙТЕ ПРОЩЕ', featureSearch:'Найдите свой рейс', featureSearchText:'Сравните даты, направления и доступные тарифы.',
  featureRoutes:'Куда отправимся?', featureRoutesText:'Все направления с действующими рейсами.', featureBooking:'Бронь под рукой', featureBookingText:'Последняя бронь доступна в этой вкладке.',
  featureTours:'Перелёт и отель', featureToursText:'Учебные пакеты с указанной стоимостью и числом ночей.',
  pricingLabel:'ВЫБЕРИТЕ ФОРМАТ', pricingTitle:'Ваше путешествие. Ваш выбор.', pricingEconomy:'Эконом', pricingBusiness:'Бизнес', pricingTour:'Перелёт + отель',
  economyDetail:'Билет в одну сторону для одного пассажира.', businessDetail:'Тариф Business на доступных рейсах.', tourDetail:'Перелёт в одну сторону и учебный отель.',
  viewEconomy:'Смотреть Эконом', viewBusiness:'Смотреть Бизнес', viewTours:'Выбрать тур', unavailable:'Пока недоступно', pricingNote:'Стоимость от минимальной доступной цены. Итоговая сумма показана до подтверждения брони.',
  faqLabel:'ПЕРЕД ВЫЛЕТОМ', faqTitle:'Частые вопросы', faq1:'Какие направления доступны?', faq1Answer:'Во вкладке «Направления» показаны маршруты, для которых сейчас есть рейсы. В поиске доступны только их аэропорты и даты.',
  faq2:'Что входит в тур?', faq2Answer:'Один перелёт в указанном направлении и проживание в учебном отеле. Число ночей и полная цена указаны на карточке. Обратный билет не включён.',
  faq3:'Как работает бронирование?', faq3Answer:'Выберите рейс или тур, заполните данные пассажира и подтвердите бронь. После сохранения появится номер бронирования. Деньги не списываются.',
  faq4:'Где найти подтверждение?', faq4Answer:'Нажмите «Моя бронь». Последнее подтверждение хранится в текущей вкладке браузера. Сохраните номер бронирования перед закрытием вкладки.',
  newsletterTitle:'Узнавать о новых направлениях', newsletterText:'Сохраните адрес для будущих уведомлений.', email:'Email', emailPlaceholder:'you@example.com',
  subscribe:'Подписаться', subscribeConsent:'Согласен на сохранение email для уведомлений.', subscriptionSaved:'Email сохранён. В учебной версии письма пока не отправляются.',
  subscriptionNote:'Учебная подписка. Отправка писем пока не подключена.', saving:'Сохраняем…',
  photos:'Авторы', backTop:'Наверх', restore:'Развернуть окно', minimize:'Свернуть окно', close:'Закрыть окно',
  noBooking:'Пока нет брони', chooseFlightTour:'Выберите рейс или тур.', findFlight:'Найти рейс', confirmed:'Бронь подтверждена', bonVoyage:'Счастливого пути.', bookingNumber:'Номер бронирования',
  total:'Итого', demoBooking:'Учебная бронь · без списания денег', done:'Готово', bookingTour:'Бронирование тура', flight:'Рейс', educationalPackage:'учебный пакет',
  fullName:'Имя и фамилия', residence:'Город проживания', birthDate:'Дата рождения', bookingConsent:'Согласен на обработку данных. Учебная бронь, без оплаты.', confirmBooking:'Подтвердить бронь',
  networkError:'Сервер недоступен. Повторите попытку.', dataError:'Не удалось загрузить данные. Попробуйте ещё раз.', formError:'Проверьте данные формы.',
};
export type TextKey = keyof typeof ru;
const en: Record<TextKey,string> = {
  flights:'Flights', tours:'Hot tours', directions:'Destinations', schedule:'Schedule',
  home:'Temirlan Airlines, home', skip:'Skip to flight search', navigation:'Main navigation', mobileNavigation:'Mobile navigation',
  myBooking:'My booking', openMenu:'Open menu', closeMenu:'Close menu', language:'Website language',
  heroFirst:'Closer', heroLast:'to the world.', heroSubtitle:'Flights and hotel stays.',
  findFlights:'Find flights', chooseDestination:'Choose a destination', aircraft:'Temirlan Airlines aircraft', nextFlight:'Next departure',
  oneWay:'One way', from:'From', to:'To', allAirports:'All airports', allDirections:'All destinations', swap:'Swap airports',
  departureDate:'Departure date', anyDate:'Any date', onePassenger:'1 passenger', cabin:'Travel class', economy:'Economy', business:'Business',
  timezone:'Almaty time · UTC+5', retry:'Try again', sections:'Travel sections', allFlights:'All flights', yourFlights:'Your flights', timetable:'Flight schedule',
  loading:'Loading…', loadingFlights:'Loading flights', flightCount:'Flights', routeCount:'Routes', tourCount:'Hotel packages', resetFilters:'Clear filters',
  flightHotel:'Flight + hotel', direct:'Direct', choose:'Select', selectFlight:'Select flight',
  timetableUnavailable:'Schedule unavailable', noFlights:'No flights on this date', otherDates:'Try another date or destination.', showAllFlights:'Show all flights',
  departing:'Departing', startingAt:'from', loadTours:'Load tours', educationalTour:'Demo tour', perPerson:'Per person', selectTour:'Select tour',
  tourNote:'Demo packages include a one-way flight and a hotel stay. A return flight is not included.', noTours:'Tours are currently unavailable.', onTime:'Scheduled', soldOut:'Sold out',
  exploreTitle:'Everything for your journey', exploreLabel:'PLAN WITH EASE', featureSearch:'Find your flight', featureSearchText:'Compare dates, destinations and available fares.',
  featureRoutes:'Where to next?', featureRoutesText:'Every destination with available flights.', featureBooking:'Your booking at hand', featureBookingText:'Your latest booking is available in this tab.',
  featureTours:'A flight and a stay', featureToursText:'Demo packages with a clear total price and number of nights.',
  pricingLabel:'CHOOSE YOUR WAY', pricingTitle:'Your journey. Your choice.', pricingEconomy:'Economy', pricingBusiness:'Business', pricingTour:'Flight + hotel',
  economyDetail:'A one-way ticket for one passenger.', businessDetail:'Business fares on available flights.', tourDetail:'A one-way flight and a demo hotel stay.',
  viewEconomy:'Explore Economy', viewBusiness:'Explore Business', viewTours:'Choose a tour', unavailable:'Currently unavailable', pricingNote:'Prices start at the lowest available fare. The final total is shown before you confirm.',
  faqLabel:'BEFORE YOU FLY', faqTitle:'Frequently asked questions', faq1:'Which destinations are available?', faq1Answer:'The Destinations tab shows routes with available flights. Search offers the airports and dates served by these routes.',
  faq2:'What does a tour include?', faq2Answer:'One flight in the indicated direction and a stay at a demo hotel. Each card shows the number of nights and full package price. A return ticket is not included.',
  faq3:'How does booking work?', faq3Answer:'Choose a flight or tour, enter passenger details and confirm. Once saved, you will receive a booking number. No money is charged.',
  faq4:'Where can I find my confirmation?', faq4Answer:'Open My booking. Your latest confirmation is stored in the current browser tab. Save the booking number before closing the tab.',
  newsletterTitle:'Hear about new destinations', newsletterText:'Save your email for future updates.', email:'Email', emailPlaceholder:'you@example.com',
  subscribe:'Subscribe', subscribeConsent:'I agree to store my email for updates.', subscriptionSaved:'Email saved. This demo does not send emails yet.',
  subscriptionNote:'Demo subscription. Email delivery is not connected yet.', saving:'Saving…',
  photos:'Credits', backTop:'Back to top', restore:'Restore window', minimize:'Minimize window', close:'Close window',
  noBooking:'No booking yet', chooseFlightTour:'Choose a flight or a tour.', findFlight:'Find a flight', confirmed:'Booking confirmed', bonVoyage:'Have a great trip.', bookingNumber:'Booking number',
  total:'Total', demoBooking:'Demo booking · no payment charged', done:'Done', bookingTour:'Tour booking', flight:'Flight', educationalPackage:'demo package',
  fullName:'Full name', residence:'City of residence', birthDate:'Date of birth', bookingConsent:'I agree to the processing of my data. Demo booking, no payment.', confirmBooking:'Confirm booking',
  networkError:'The server is unavailable. Please try again.', dataError:'Unable to load data. Please try again.', formError:'Please check your form details.',
};
const errors:Record<string,string> = {
  'Место недоступно. Выберите другое место.':'This seat is no longer available. Choose another seat.',
  'Схема мест для этого самолёта недоступна.':'The seat map for this aircraft is unavailable.',
  'Для ряда у выхода требуется возраст от 16 лет и подтверждение условий.':'Exit-row seats require age 16 or above and acceptance of the exit-row conditions.',
  'Выберите разные аэропорты.':'Choose different airports.',
  'Этот запрос уже использован. Начните новое бронирование.':'This request was already used. Start a new booking.',
  'Этот рейс больше недоступен для бронирования.':'This flight is no longer available for booking.',
  'На рейсе больше нет свободных мест.':'There are no seats left on this flight.',
  'Выбранный тариф недоступен.':'This fare is unavailable.',
  'Тур недоступен для выбранного рейса и тарифа.':'This tour is unavailable for the selected flight and fare.',
  'Email уже зарегистрирован. В учебной версии используйте новый адрес или ту же сессию и данные пассажира.':'This email is already registered. For this demo, use another email or the same session and passenger details.',
  'Сессия истекла. Обновите страницу.':'Your session has expired. Reload the page.',
  'Запись уже существует. Проверьте данные и повторите запрос.':'This record already exists. Check your details and try again.',
  'База данных временно недоступна. Попробуйте позже.':'The database is temporarily unavailable. Please try again later.',
  'База временно недоступна. Повторите попытку.':'The database is temporarily unavailable. Please try again.',
};
export const text = (lang:Language,key:TextKey) => (lang==='ru'?ru:en)[key];
export function errorText(lang:Language,message:string) {
  if(message==='networkError'||message==='dataError'||message==='formError') return text(lang,message);
  return lang==='en' ? errors[message]||en.formError : message;
}
const cities:Record<string,[string,string]> = {
  ALA:['Алматы','Almaty'], NQZ:['Астана','Astana'], IST:['Стамбул','Istanbul'], DXB:['Дубай','Dubai'],
  Алматы:['Алматы','Almaty'], Астана:['Астана','Astana'], Ыстанбұл:['Стамбул','Istanbul'], Стамбул:['Стамбул','Istanbul'], Дубай:['Дубай','Dubai'],
};
export const cityName = (lang:Language,value:string) => cities[value]?.[lang==='ru'?0:1]||value;
const tourNames:Record<string,string> = {'Выходные в Алматы':'A weekend in Almaty','Стамбул на выходные':'A weekend in Istanbul','Пять ночей в Дубае':'Five nights in Dubai'};
export const tourName = (lang:Language,value:string) => lang==='en'?tourNames[value]||value:value;
export const locale = (lang:Language) => lang==='ru'?'ru-RU':'en-GB';
export const money = (lang:Language,n:number) => new Intl.NumberFormat(locale(lang),{maximumFractionDigits:0}).format(n)+' ₸';
export const dayLabel = (lang:Language,d:string) => new Date(d.slice(0,10)+'T12:00:00').toLocaleDateString(locale(lang),{day:'numeric',month:'long'});
export function countLabel(lang:Language,n:number,kind:'flights'|'routes'|'seats'|'nights') {
  const forms={flights:['рейс','рейса','рейсов','flight','flights'],routes:['маршрут','маршрута','маршрутов','route','routes'],seats:['место','места','мест','seat','seats'],nights:['ночь','ночи','ночей','night','nights']}[kind];
  const plural=new Intl.PluralRules(locale(lang)).select(n);
  const index=lang==='en'?(plural==='one'?3:4):(plural==='one'?0:plural==='few'?1:2);
  return `${n} ${forms[index]}`;
}
