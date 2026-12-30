import { useLayoutEffect, useId, useRef, useState, type KeyboardEvent } from 'react';

const introKey = 'anchao.browser-search-intro.v1';

function hasSeenIntro(): boolean {
  try { return window.localStorage.getItem(introKey) === '1'; }
  catch { return false; }
}

export type BrowserIconName = 'back' | 'forward' | 'home' | 'lock' | 'search' | 'submit' | 'history' | 'bulb' | 'plus' | 'close';

export function BrowserIcon({ name }: { name: BrowserIconName }) {
  const paths: Record<BrowserIconName, string> = {
    back: 'M15 6l-6 6 6 6M9 12h10',
    forward: 'M9 6l6 6-6 6m6-6H5',
    home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
    lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v10H5zm7 4v2',
    search: 'M16 16l4 4m-2-9a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
    submit: 'M4 12h15m-6-6 6 6-6 6',
    history: 'M4 12a8 8 0 1 1 2.3 5.7M4 7v5h5m3-5v5l3 2',
    bulb: 'M9 18h6m-5 3h4M8 15a6 6 0 1 1 8 0c-.7.6-1 1-1 2H9c0-1-.3-1.4-1-2Z',
    plus: 'M12 5v14M5 12h14',
    close: 'm7 7 10 10M17 7 7 17',
  };
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function BrowserSearchBrand({ small = false }: { small?: boolean }) {
  return <span className={`chacha-brand${small ? ' chacha-brand--small' : ''}`} aria-label="查查"><span aria-hidden="true">查</span><span aria-hidden="true">查</span></span>;
}

export function BrowserSearchBox({ value, suggestions, onChange, onSearch, introduce = false, autoOpen = false }: {
  value: string;
  suggestions: readonly string[];
  onChange: (text: string) => void;
  onSearch: (text: string) => void;
  introduce?: boolean;
  autoOpen?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [intentionalFocus, setIntentionalFocus] = useState(false);
  const [active, setActive] = useState(-1);
  const [seenIntro, setSeenIntro] = useState(hasSeenIntro);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  // A school search can mount behind the outgoing scene while the desktop is inert.
  // Hand focus over once, as soon as that scene has let go of the keyboard.
  useLayoutEffect(() => {
    const field = input.current;
    if (!autoOpen || !field) return;
    const blocked = field.closest('[inert]');
    if (!blocked) return;
    const observer = new MutationObserver(() => {
      if (field.closest('[inert]')) return;
      observer.disconnect();
      if (document.activeElement === document.body) field.focus({ preventScroll: true });
    });
    observer.observe(blocked, { attributes: true, attributeFilter: ['inert'] });
    return () => observer.disconnect();
  }, [autoOpen]);
  const listOpen = (open || (autoOpen && !intentionalFocus)) && suggestions.length > 0;
  const highlighted = listOpen && active >= 0 ? suggestions[active] : undefined;
  const dismissIntro = () => {
    if (seenIntro) return;
    setSeenIntro(true);
    try { window.localStorage.setItem(introKey, '1'); } catch { /* The search still works in memory. */ }
  };
  const show = () => {
    setIntentionalFocus(true);
    setOpen(true);
    dismissIntro();
  };
  const close = () => {
    setIntentionalFocus(true);
    setOpen(false);
    setActive(-1);
  };
  const search = (query: string) => {
    if (!query.trim()) return;
    close();
    onSearch(query);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && listOpen) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    if (!suggestions.length) return;
    event.preventDefault();
    show();
    const count = suggestions.length;
    setActive((current) => current < 0
      ? (event.key === 'ArrowDown' ? 0 : count - 1)
      : (current + (event.key === 'ArrowDown' ? 1 : -1) + count) % count);
  };
  return <div className="chacha-search">
    <form className={`chacha-search__box${listOpen ? ' is-open' : ''}${introduce && !seenIntro && !listOpen ? ' is-pulsing' : ''}`}
      onSubmit={(event) => { event.preventDefault(); search(highlighted ?? input.current?.value ?? value); }}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}>
      <div className="chacha-search__field">
        <BrowserIcon name="search" />
        <input ref={input} id="browser-search" aria-label="搜索网页" role="combobox" aria-autocomplete="list"
          aria-expanded={listOpen} aria-controls={listOpen ? listId : undefined}
          aria-activedescendant={highlighted ? `${listId}-${active}` : undefined}
          value={value} placeholder="搜索离线资料库" autoComplete="off" autoFocus={autoOpen}
          onFocus={show} onClick={show} onKeyDown={onKeyDown}
          onChange={(event) => { onChange(event.target.value); setActive(-1); show(); }} />
        <button type="submit" className="chacha-search__submit" aria-label="提交搜索"><BrowserIcon name="submit" /></button>
      </div>
      {listOpen && <ul id={listId} className="chacha-search__drop" role="listbox" aria-label="历史搜索">
        {suggestions.map((query, index) => <li key={query} id={`${listId}-${index}`} role="option" aria-selected={index === active}
          onPointerDown={(event) => event.preventDefault()} onClick={() => search(query)}>
          <BrowserIcon name="history" /><span>{query}</span><small>历史搜索</small>
        </li>)}
      </ul>}
    </form>
    {introduce && <p className="chacha-search__hint" data-dismissed={seenIntro || autoOpen} aria-hidden={seenIntro || autoOpen}><BrowserIcon name="bulb" />点击搜索框，选择要查的内容</p>}
  </div>;
}
