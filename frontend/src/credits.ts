import './style.css';
import './credits.css';

const copy = {
  ru:{modelsAdapted:'В интерфейсе изменены ориентация, масштаб, освещение, надписи и вид разреза. Исходные GLB-файлы не изменены.',title:'Авторы материалов',intro:'Фотографии городов на главной и страницах направлений. Фотографии не изображают предлагаемые учебные отели.',astana:'Астана',semey:'Семей',istanbul:'Стамбул',almaty:'Алматы',dubai:'Дубай',shareAlike:'Изменены размер и кадрирование; подготовленная версия доступна на тех же условиях.',resized:'Изменены размер и кадрирование.',back:'Вернуться к рейсам',backLabel:'Вернуться на сайт Temirlan Airlines',language:'Язык сайта'},
  en:{modelsAdapted:'Orientation, scale, lighting, wordmark decals and cutaway adapted at runtime. Original GLB files unchanged.',title:'Visual credits',intro:'City photography on the homepage and destination pages. These photos do not depict the demo hotels.',astana:'Astana',semey:'Semey',istanbul:'Istanbul',almaty:'Almaty',dubai:'Dubai',shareAlike:'Resized and cropped; the adapted image is available under the same license.',resized:'Resized and cropped.',back:'Back to flights',backLabel:'Return to Temirlan Airlines',language:'Website language'},
};
function stored(key:string){try{return localStorage.getItem(key);}catch{return null;}}
function save(key:string,value:string){try{localStorage.setItem(key,value);}catch{}}
let lang:'ru'|'en'=stored('airlab_language')==='ru'?'ru':'en';
const languageButtons=document.querySelectorAll<HTMLButtonElement>('[data-language]');
function render(){
  const words=copy[lang];
  document.documentElement.lang=lang;
  document.documentElement.dataset.theme='light';
  document.title=`${words.title} - Temirlan Airlines`;
  document.querySelectorAll<HTMLElement>('[data-copy]').forEach(element=>{element.textContent=words[element.dataset.copy as keyof typeof words];});
  document.querySelector('.language-switch')!.setAttribute('aria-label',words.language);
  document.querySelector('.credits-back')!.setAttribute('aria-label',words.backLabel);
  languageButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.language===lang)));
}
languageButtons.forEach(button=>button.addEventListener('click',()=>{lang=button.dataset.language==='en'?'en':'ru';save('airlab_language',lang);render();}));
render();
