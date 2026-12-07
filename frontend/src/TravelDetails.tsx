import {useEffect, useRef, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, BedDouble, Check, MapPin} from 'lucide-react';
import {cityName, countLabel, dayLabel, locale, money, text, tourName, type Language} from './i18n';
import type {Flight, Route, Tour} from './types';
import {destinationInfo} from './destinations';
import './TravelDetails.css';

type Props = {
  lang:Language; cityCode:string; route?:Route; tour?:Tour; flights:Flight[]; tours:Tour[];
  flightResults:ReactNode; onBook:(flight:Flight,tour?:Tour)=>void;
  onTour:(tour:Tour)=>void; onBack:()=>void;
};
const copy = {
  en:{back:'Back to explore',destination:'Destination',overview:'A closer look',highlights:'Worth exploring',
    stay:'Your stay',checkIn:'Check-in',checkOut:'Check-out',journey:'Your flight',included:'What is included',oneWay:'One-way flight for one passenger',
    hotelStay:'Hotel accommodation',notIncluded:'A return flight is not included.',
    unspecified:'Meals, transfers, baggage allowance and hotel star rating are not specified for this package.',
    cityPhoto:'Photo of the destination, not the hotel.',aircraft:'Aircraft',cabin:'Travel class',availability:'Available seats',
    price:'Price breakdown',flightPrice:'One-way flight',hotelPrice:'Hotel package supplement',total:'Total per person',
    continue:'Continue to booking',demo:'One-way flight and hotel stay included.',available:'Available flights',
    packages:'Stay a little longer',packageIntro:'Add a hotel stay to your journey.',details:'View package',
    noFlights:'No flights are currently available for this destination.',noRoute:'Explore other destinations for available flights.',
    plan:'Plan your journey',viewFlights:'View available flights',from:'Flights from',dates:'Upcoming dates',hotel:'Hotel',
    timezone:'All displayed flight times use Almaty time (UTC+5).'},
  ru:{back:'Назад к направлениям',destination:'Направление',overview:'Знакомство с городом',highlights:'Что посмотреть',
    stay:'Ваш отель',checkIn:'Заезд',checkOut:'Выезд',journey:'Ваш рейс',included:'Что входит в пакет',oneWay:'Перелёт в одну сторону для одного пассажира',
    hotelStay:'Проживание в отеле',notIncluded:'Обратный перелёт не включён.',
    unspecified:'Питание, трансфер, норма багажа и звёздность отеля для этого пакета не указаны.',
    cityPhoto:'На фото город назначения, а не отель.',aircraft:'Самолёт',cabin:'Класс обслуживания',availability:'Свободные места',
    price:'Из чего складывается цена',flightPrice:'Перелёт в одну сторону',hotelPrice:'Доплата за пакет с отелем',total:'Итого на человека',
    continue:'Перейти к бронированию',demo:'Перелёт в одну сторону и отель включены.',available:'Доступные рейсы',
    packages:'Останьтесь подольше',packageIntro:'Добавьте к путешествию проживание в отеле.',details:'Подробнее о пакете',
    noFlights:'Сейчас для этого направления нет доступных рейсов.',noRoute:'Посмотрите рейсы по другим направлениям.',
    plan:'Спланируйте путешествие',viewFlights:'Посмотреть рейсы',from:'Перелёт от',dates:'Ближайшие даты',hotel:'Отель',
    timezone:'Всё время рейсов указано по Алматы (UTC+5).'},
};

export default function TravelDetails({lang,cityCode,route,tour,flights,tours,flightResults,onBook,onTour,onBack}:Props) {
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{heading.current?.focus({preventScroll:true});},[cityCode,tour?.tour_id]);
  const c=copy[lang], t=(key:Parameters<typeof text>[1])=>text(lang,key);
  const destination=destinationInfo[cityCode], city=destination?.[lang];
  const name=city?.name||cityName(lang,cityCode);
  const routeFlights=flights.filter(f=>f.arrival_code===cityCode&&(!route||f.departure_code===route.departure_code));
  const available=routeFlights.filter(f=>f.remaining>0);
  const relatedTours=tours.filter(item=>item.arrival_code===cityCode&&(!route||item.departure_code===route.departure_code));
  const dates=[...new Set(available.map(f=>f.departure_time.slice(0,10)))].sort();
  const price=available.length?Math.min(...available.map(f=>f.price)):null;
  const date=(value:string)=>new Date(value.slice(0,10)+'T12:00:00').toLocaleDateString(locale(lang),{day:'numeric',month:'long',year:'numeric'});
  const time=(value:string)=>value.slice(11,16);

  return <article className="travel-details" aria-labelledby="travel-details-title">
    <div className="travel-detail-nav wrap"><button type="button" className="travel-back" onClick={onBack}><ArrowLeft size={18}/>{c.back}</button></div>
    <header className="travel-detail-hero wrap">
      {destination&&<img className="travel-detail-image" src={destination.image} alt={name} width="1600" height="800" fetchPriority="high"/>}
      <div className="travel-detail-heading">
        <p className="travel-detail-kicker">{tour?t('flightHotel'):c.destination}</p>
        <h1 id="travel-details-title" ref={heading} tabIndex={-1}>{tour?tourName(lang,tour.name):name}</h1>
        <p><MapPin size={17}/>{name}{city?.country&&` · ${city.country}`}<span className="travel-code">{cityCode}</span></p>
      </div>
    </header>

    <div className="travel-detail-layout wrap">
      <div className="travel-detail-main">
        {city&&<section className="travel-detail-section" aria-labelledby="travel-overview-title">
          <p className="travel-detail-kicker">{c.overview}</p><h2 id="travel-overview-title">{name}</h2>
          <p className="travel-intro">{city.intro}</p>
          <ul className="travel-highlights" aria-label={c.highlights}>{city.highlights.map(item=><li key={item}><MapPin size={17}/>{item}</li>)}</ul>
        </section>}

        {tour?<>
          <section className="travel-detail-section" aria-labelledby="travel-stay-title">
            <h2 id="travel-stay-title">{c.stay}</h2>
            <div className="travel-stay"><BedDouble size={30}/><div><p>{c.hotel}</p><h3>{tour.hotel_name}</h3><span>{countLabel(lang,tour.nights,'nights')}</span></div></div>
            <dl className="travel-facts"><div><dt>{c.checkIn}</dt><dd><time dateTime={tour.check_in}>{date(tour.check_in)}</time></dd></div><div><dt>{c.checkOut}</dt><dd><time dateTime={tour.check_out}>{date(tour.check_out)}</time></dd></div></dl>
            <p className="travel-caption">{c.cityPhoto}</p>
          </section>
          <section className="travel-detail-section" aria-labelledby="travel-flight-title">
            <h2 id="travel-flight-title">{c.journey}</h2>
            <div className="travel-flight-path">
              <div><span>{t('departing')}</span><strong>{time(tour.departure_time)}</strong><b>{cityName(lang,tour.departure_code)} <small>{tour.departure_code}</small></b><time dateTime={tour.departure_time}>{date(tour.departure_time)}</time></div>
              <div className="travel-flight-connector"><span>{tour.flight_no}</span><div><i/></div><span>{t('direct')}</span></div>
              <div><span>{lang==='ru'?'Прилёт':'Arrival'}</span><strong>{time(tour.arrival_time)}</strong><b>{cityName(lang,tour.arrival_code)} <small>{tour.arrival_code}</small></b><time dateTime={tour.arrival_time}>{date(tour.arrival_time)}</time></div>
            </div>
            <dl className="travel-facts"><div><dt>{c.aircraft}</dt><dd>{tour.model}</dd></div><div><dt>{c.cabin}</dt><dd>{t(tour.fare_class==='BUSINESS'?'business':'economy')}</dd></div><div><dt>{c.availability}</dt><dd>{countLabel(lang,tour.remaining,'seats')}</dd></div></dl>
            <p className="travel-caption">{c.timezone}</p>
          </section>
          <section className="travel-detail-section" aria-labelledby="travel-included-title">
            <h2 id="travel-included-title">{c.included}</h2>
            <ul className="travel-inclusions"><li><Check size={19}/>{c.oneWay}</li><li><Check size={19}/>{c.hotelStay} · {countLabel(lang,tour.nights,'nights')}</li></ul>
            <p className="travel-note">{c.notIncluded}</p><p className="travel-caption">{c.unspecified}</p>
          </section>
        </>:<>
          <section className="travel-detail-section travel-available" id="destination-flights" aria-labelledby="travel-flights-title">
            <h2 id="travel-flights-title">{c.available}</h2>
            {route&&<p className="travel-route-label">{cityName(lang,route.departure_code)} <ArrowRight size={16}/> {name}</p>}
            {routeFlights.length?flightResults:<div className="travel-empty"><h3>{c.noFlights}</h3><p>{c.noRoute}</p><button type="button" className="btn" onClick={onBack}>{c.back}<ArrowRight size={18}/></button></div>}
          </section>
          {relatedTours.length>0&&<section className="travel-detail-section" aria-labelledby="travel-packages-title">
            <h2 id="travel-packages-title">{c.packages}</h2><p className="travel-intro">{c.packageIntro}</p>
            <div className="travel-related-tours">{relatedTours.map(item=><article className="travel-related-tour" key={item.tour_id}>
              <p className="travel-detail-kicker">{countLabel(lang,item.nights,'nights')} · {dayLabel(lang,item.departure_time)}</p>
              <h3>{tourName(lang,item.name)}</h3><p><BedDouble size={17}/>{item.hotel_name}</p>
              <div><strong>{money(lang,item.price)}</strong><button type="button" className="travel-package-link" onClick={()=>onTour(item)}>{c.details}<ArrowRight size={17}/></button></div>
            </article>)}</div>
          </section>}
        </>}
      </div>

      <aside className="travel-price-card" aria-labelledby="travel-price-title">
        <p className="travel-detail-kicker">{tour?t('perPerson'):t('oneWay')}</p>
        <h2 id="travel-price-title">{tour?c.price:c.plan}</h2>
        {tour?<>
          <dl className="travel-price-breakdown"><div><dt>{c.flightPrice}</dt><dd>{money(lang,tour.flight_price)}</dd></div><div><dt>{c.hotelPrice}</dt><dd>{money(lang,tour.price-tour.flight_price)}</dd></div></dl>
          <div className="travel-grand-total"><span>{c.total}</span><strong>{money(lang,tour.price)}</strong></div>
          <button type="button" className="btn travel-continue" onClick={()=>onBook(tour,tour)} disabled={!tour.remaining}>{tour.remaining?c.continue:t('soldOut')}<ArrowRight size={18}/></button>
          <p className="travel-caption">{c.demo}</p>
        </>:price!==null?<>
          <div className="travel-grand-total"><span>{c.from}</span><strong>{money(lang,price)}</strong></div>
          <p className="travel-availability">{countLabel(lang,available.length,'flights')}</p>
          <a className="btn travel-continue" href="#destination-flights" onClick={event=>{event.preventDefault();document.getElementById('destination-flights')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}}>{c.viewFlights}<ArrowRight size={18}/></a>
          <div className="travel-next-dates"><h3>{c.dates}</h3><ul>{dates.slice(0,3).map(value=><li key={value}><time dateTime={value}>{date(value)}</time></li>)}</ul></div>
        </>:<><p className="travel-caption">{c.noFlights}</p><button type="button" className="btn travel-continue" onClick={onBack}>{c.back}<ArrowRight size={18}/></button></>}
      </aside>
    </div>
  </article>;
}
