import {ArrowRight, ArrowUpRight, BedDouble} from 'lucide-react';
import {cityName, countLabel, dayLabel, money, text, tourName, type Language} from './i18n';
import {destinationInfo} from './destinations';
import type {Route, Tour} from './types';
import './JourneyCollection.css';

type Props = {
  lang: Language;
  routes: Route[];
  tours: Tour[];
  onRoute: (route: Route) => void;
  onTour: (tour: Tour) => void;
};

export default function JourneyCollection({lang, routes, tours, onRoute, onTour}: Props) {
  if (!routes.length || !tours.length) return null;
  const route = routes.find(item => item.arrival_code === 'IST') || routes.find(item => destinationInfo[item.arrival_code]);
  if (!route) return null;
  const stays = tours.filter(item => item.remaining > 0 && destinationInfo[item.arrival_code])
    .sort((a, b) => Number(a.arrival_code === route.arrival_code) - Number(b.arrival_code === route.arrival_code))
    .slice(0, 2);
  if (!stays.length) return null;
  const city = (code: string) => destinationInfo[code]?.[lang].name || cityName(lang, code);
  const firstDate = [...route.dates].sort()[0];

  return <section className="journey-collection wrap reveal" aria-labelledby="journey-collection-title">
    <div className="journey-collection-heading">
      <p className="eyebrow">{lang === 'en' ? 'DESTINATIONS' : 'НАПРАВЛЕНИЯ'}</p>
      <h2 id="journey-collection-title">{lang === 'en' ? 'Somewhere worth going.' : 'Туда, где стоит побывать.'}</h2>
    </div>
    <div className="journey-collection-grid">
      <button type="button" className="journey-card journey-feature" onClick={() => onRoute(route)}
        aria-label={`${text(lang, 'chooseDestination')}: ${city(route.departure_code)} → ${city(route.arrival_code)}`}>
        <img src={destinationInfo[route.arrival_code].image} alt="" width="900" height="650" loading="lazy" decoding="async"/>
        <span className="journey-tag glass">{text(lang, 'flights')}{firstDate && <><span aria-hidden="true">·</span>{dayLabel(lang, firstDate)}</>}</span>
        <span className="journey-caption glass glass-card">
          <span className="journey-route">{city(route.departure_code)}<ArrowRight size={15} aria-hidden="true"/>{city(route.arrival_code)}</span>
          <span className="journey-city">{city(route.arrival_code)}</span>
          <span className="journey-price-row"><span className="journey-price"><small>{text(lang, 'startingAt')}</small><strong>{money(lang, route.min_price)}</strong></span><span className="journey-arrow"><ArrowUpRight size={25} aria-hidden="true"/></span></span>
        </span>
      </button>
      {stays.map(stay => <button type="button" className="journey-card journey-stay" key={stay.tour_id} onClick={() => onTour(stay)}
        aria-label={`${lang === 'en' ? 'View package' : 'Подробнее о туре'}: ${tourName(lang, stay.name)}`}>
        <img src={destinationInfo[stay.arrival_code].image} alt="" width="900" height="650" loading="lazy" decoding="async"/>
        <span className="journey-tag glass"><BedDouble size={15} aria-hidden="true"/>{text(lang, 'flightHotel')}<span aria-hidden="true">·</span>{countLabel(lang, stay.nights, 'nights')}</span>
        <span className="journey-caption glass glass-card">
          <span className="journey-city">{city(stay.arrival_code)}</span>
          <span className="journey-route">{city(stay.departure_code)}<ArrowRight size={13} aria-hidden="true"/>{city(stay.arrival_code)}<span aria-hidden="true">·</span>{dayLabel(lang, stay.departure_time)}</span>
          <span className="journey-hotel"><BedDouble size={15} aria-hidden="true"/>{stay.hotel_name}</span>
          <span className="journey-price-row"><span className="journey-price"><small>{text(lang, 'perPerson')}</small><strong>{money(lang, stay.price)}</strong></span><span className="journey-arrow"><ArrowUpRight size={23} aria-hidden="true"/></span></span>
        </span>
      </button>)}
    </div>
  </section>;
}
