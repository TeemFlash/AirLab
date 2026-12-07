import {asset} from './base';
import type {Language} from './i18n';

type CityCopy = {name:string;country:string;intro:string;highlights:string[]};
export const destinationInfo:Record<string,{image:string}&Record<Language,CityCopy>> = {
  NQZ:{
    image:asset('destinations/NQZ-hd.webp'),
    en:{name:'Astana',country:'Kazakhstan',intro:'Modern architecture, wide boulevards and walks along the Yesil River.',highlights:['Baiterek monument','Nurzhol Boulevard','Yesil River embankment']},
    ru:{name:'Астана',country:'Казахстан',intro:'Современная архитектура, широкие бульвары и прогулки вдоль Есиля.',highlights:['Монумент Байтерек','Бульвар Нуржол','Набережная Есиля']},
  },
  PLX:{
    image:asset('destinations/PLX-hd.webp'),
    en:{name:'Semey',country:'Kazakhstan',intro:'A city on the Irtysh with a literary heritage, historic streets and a distinctive suspension bridge.',highlights:['Irtysh River embankment','Semey suspension bridge','Abai Theatre']},
    ru:{name:'Семей',country:'Казахстан',intro:'Город на Иртыше с литературным наследием, историческими улицами и узнаваемым подвесным мостом.',highlights:['Набережная Иртыша','Подвесной мост','Театр имени Абая']},
  },
  ALA:{
    image:asset('destinations/ALA-hd.webp'),
    en:{name:'Almaty',country:'Kazakhstan',intro:'Tree-lined streets, city cafés and mountain views at the foot of the Trans-Ili Alatau.',highlights:['Kok-Tobe','Medeu mountain valley','Park of 28 Panfilov Guardsmen']},
    ru:{name:'Алматы',country:'Казахстан',intro:'Зелёные улицы, городские кафе и виды на горы у подножия Заилийского Алатау.',highlights:['Кок-Тобе','Горная долина Медеу','Парк 28 гвардейцев-панфиловцев']},
  },
  IST:{
    image:asset('destinations/IST.webp'),
    en:{name:'Istanbul',country:'Türkiye',intro:'Historic neighbourhoods, waterfront views and lively markets on the shores of the Bosphorus.',highlights:['Sultanahmet','Bosphorus waterfront','Grand Bazaar']},
    ru:{name:'Стамбул',country:'Турция',intro:'Исторические кварталы, набережные и оживлённые рынки на берегах Босфора.',highlights:['Султанахмет','Набережные Босфора','Гранд-базар']},
  },
  DXB:{
    image:asset('destinations/DXB.webp'),
    en:{name:'Dubai',country:'United Arab Emirates',intro:'A city of waterfront promenades, modern towers and historic neighbourhoods around Dubai Creek.',highlights:['Dubai Creek','Al Fahidi Historical Neighbourhood','Dubai Marina promenade']},
    ru:{name:'Дубай',country:'ОАЭ',intro:'Город набережных, современных небоскрёбов и исторических кварталов у Дубай-Крик.',highlights:['Дубай-Крик','Исторический квартал Аль-Фахиди','Набережная Дубай Марина']},
  },
};
