import {useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import {Check, ChevronDown} from 'lucide-react';
import './SelectField.css';

type Option = {value: string; label: string; detail?: string};
type SelectFieldProps = {
  id: string;
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
};

type Position = {left: number; width: number; maxHeight: number; top?: number; bottom?: number};

export default function SelectField({id, label, value, options, onChange, disabled = false, placeholder = '—'}: SelectFieldProps) {
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef({text: '', time: 0});
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState<Position>({left: 12, top: 12, width: 260, maxHeight: 320});
  const selected = options.findIndex(option => option.value === value);
  const unavailable = disabled || options.length === 0;
  const listId = `${id}-options`;

  function show(index = Math.max(0, selected)) {
    if (unavailable) return;
    search.current = {text: '', time: 0};
    setActive(index);
    setOpen(true);
  }

  function choose(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    setOpen(false);
    button.current?.focus({preventScroll: true});
  }

  useEffect(() => {
    if (unavailable) setOpen(false);
    else setActive(index => Math.min(index, options.length - 1));
  }, [unavailable, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      if (!button.current) return;
      const rect = button.current.getBoundingClientRect();
      const viewport = window.visualViewport;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const viewportWidth = viewport?.width ?? window.innerWidth;
      const viewportBottom = viewportTop + (viewport?.height ?? window.innerHeight);
      if (rect.bottom < viewportTop || rect.top > viewportBottom) {
        setOpen(false);
        return;
      }
      const margin = 12;
      const gap = 8;
      const below = Math.max(0, viewportBottom - rect.bottom - gap - margin);
      const above = Math.max(0, rect.top - viewportTop - gap - margin);
      const upwards = below < 220 && above > below;
      const width = Math.min(Math.max(rect.width, 260), viewportWidth - margin * 2);
      setPosition({
        width,
        left: Math.max(viewportLeft + margin, Math.min(rect.left, viewportLeft + viewportWidth - width - margin)),
        maxHeight: Math.min(340, upwards ? above : below),
        ...(upwards ? {bottom: window.innerHeight - rect.top + gap} : {top: rect.bottom + gap}),
      });
    };
    const dismiss = (event: PointerEvent) => {
      if (!button.current?.contains(event.target as Node) && !list.current?.contains(event.target as Node)) setOpen(false);
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    window.visualViewport?.addEventListener('scroll', place);
    document.addEventListener('pointerdown', dismiss);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('scroll', place);
      document.removeEventListener('pointerdown', dismiss);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !list.current) return;
    const option = list.current.children[active] as HTMLElement | undefined;
    if (!option) return;
    const top = option.offsetTop;
    const bottom = top + option.offsetHeight;
    if (top < list.current.scrollTop) list.current.scrollTop = top;
    else if (bottom > list.current.scrollTop + list.current.clientHeight) list.current.scrollTop = bottom - list.current.clientHeight;
  }, [open, active, position.maxHeight]);

  function keyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (unavailable) return;
    const last = options.length - 1;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!open) show(selected < 0 && direction < 0 ? last : Math.max(0, selected));
      else setActive(index => (index + direction + options.length) % options.length);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const index = event.key === 'Home' ? 0 : last;
      if (!open) show(index);
      else setActive(index);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) choose(active);
      else show();
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === 'Tab') {
      setOpen(false);
    } else if (event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      const now = Date.now();
      const character = event.key.toLocaleLowerCase();
      const previous = now - search.current.time < 700 ? search.current.text : '';
      const query = previous && [...previous].every(letter => letter === character) ? character : previous + character;
      search.current = {text: query, time: now};
      const start = open ? active : selected;
      const offset = query.length === 1 ? 1 : 0;
      for (let step = offset; step < options.length + offset; step++) {
        const index = (Math.max(0, start) + step) % options.length;
        if (options[index].label.toLocaleLowerCase().startsWith(query)) {
          setActive(index);
          setOpen(true);
          break;
        }
      }
    }
  }

  return <div className="select-field">
    <label className="select-field-label" id={`${id}-label`} htmlFor={id}>{label}</label>
    <button
      ref={button} id={id} type="button" className="select-field-trigger" role="combobox"
      aria-labelledby={`${id}-label`} aria-haspopup="listbox" aria-expanded={open}
      aria-controls={open ? listId : undefined} aria-activedescendant={open ? `${id}-option-${active}` : undefined}
      disabled={unavailable} onClick={() => open ? setOpen(false) : show()} onKeyDown={keyDown}
      onBlur={() => setOpen(false)}
    >
      <span>{options[selected]?.label ?? placeholder}</span><ChevronDown size={17} aria-hidden="true"/>
    </button>
    {open && createPortal(<div ref={list} id={listId} role="listbox" aria-labelledby={`${id}-label`} className="select-field-options" style={position}>
      {options.map((option, index) => <div
        key={option.value} id={`${id}-option-${index}`} role="option" aria-selected={option.value === value}
        className={`select-field-option${index === active ? ' is-active' : ''}`}
        onPointerMove={() => setActive(index)} onPointerDown={event => event.preventDefault()} onClick={() => choose(index)}
      >
        <span><span className="select-field-option-label">{option.label}</span>{option.detail && <small>{option.detail}</small>}</span>
        {option.value === value && <Check size={17} aria-hidden="true"/>}
      </div>)}
    </div>, document.body)}
  </div>;
}
