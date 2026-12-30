import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AppIcon } from '../../../components/AppIcon';
import { VisualIcon } from '../../../components/VisualIcon';
import { apps, appById } from '../../../data/apps';
import { act4OldMails } from '../../../data/act4/mail';
import wallpaper from '../../../assets/compressed/assets/desktop-wallpaper.webp?url&no-inline';
import lamp from '../../../assets/compressed/ux-rhythm/IMG_A4_FINAL_READING_001.webp?url&no-inline';
import './desk.css';

function Desktop({ children }: { children: ReactNode }) {
  return <div className="a4-desk__desktop" style={{ backgroundImage: 'url("' + wallpaper + '")' }}>
    {children}
    <div aria-hidden="true" className="a4-desk__dock">
      {apps.map(app => <AppIcon key={app.appId} app={app} compact />)}
    </div>
  </div>;
}

function MailBar({ children }: { children: ReactNode }) {
  return <div className="a4-desk__bar"><AppIcon app={appById.mail} compact />{children}</div>;
}

export function Act4Desk({ stage, blockId, pageIndex, pageCount, children }: {
  stage: string; blockId: string; pageIndex: number; pageCount: number; children: ReactNode;
}) {
  const book = stage === 'T01';
  const letter = blockId === 'T10_FINAL_MAIL';
  const inbox = blockId === 'T04_ORIGINAL' || (blockId === 'T02_ORIGINAL' && pageIndex > 0);
  const scene = letter
    ? <Desktop><div className="a4-desk__window"><MailBar>邮箱　/　收件箱</MailBar>{children}</div></Desktop>
    : inbox
      ? <div className="a4-desk__window">
          <MailBar>{stage === 'T04' ? 'Wangao@163.com　/　收件箱' : '邮箱　/　搜索结果'}</MailBar>
          {children}
        </div>
      : children;
  return <div className="a4-desk" data-desk-stage={stage} data-desk-block={blockId} data-leaf={pageIndex + 1}>
    {(book || stage === 'T02' || stage === 'T04') &&
      <div className="a4-desk__lamp" aria-hidden="true" style={{ backgroundImage: 'url("' + lamp + '")' }} />}
    {book && <span className="a4-desk__folio" aria-hidden="true">{String(pageIndex + 1).padStart(2, '0')} / {String(pageCount).padStart(2, '0')}</span>}
    {scene}
  </div>;
}

const hints = ['先对照两封旧邮件的发送时间。', '两封邮件指向同一天，“那一天”就是邮件上的日期。', '可以尝试输入：20200419。'];

export function DeskLogin({ checked, onCheck, onLogin, loginSucceeded }: {
  checked: readonly string[];
  onCheck: (recipient: typeof act4OldMails[number]['id']) => void;
  onLogin: (value: string) => boolean;
  loginSucceeded: boolean;
}) {
  const [password, setPassword] = useState('');
  const [hint, setHint] = useState(0);
  const [failed, setFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ready = act4OldMails.every(mail => checked.includes(mail.id));
  const pendingFocus = useRef(false);
  const mailList = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    pendingFocus.current = false;
    const next = ready ? input.current : mailList.current?.querySelector<HTMLButtonElement>('button:enabled');
    next?.focus();
  }, [checked, ready]);
  return <section className="a4-reader__interaction a4-desk__login" aria-label="核对旧邮件并登录">
    <div className="a4-reader__mail-list" ref={mailList}>
      {act4OldMails.map(mail => {
        const done = checked.includes(mail.id);
        return <article className="a4-reader__mail" key={mail.id}>
          <h4>{mail.label}</h4><span>发件人：{mail.from}</span>
          <p>{mail.subject}</p>
          <time dateTime={mail.sentAt}>{mail.sentAt.slice(0, 10)}　{mail.sentAt.slice(11, 16)}</time>
          <button type="button" disabled={done}
            onClick={() => { pendingFocus.current = true; onCheck(mail.id); }}>
            {done ? '已核对日期' : '核对这封邮件'}
          </button>
        </article>;
      })}
    </div>
    <div className="a4-desk__credentials">
      <h3>{loginSucceeded ? '两个账号已登录' : '登录两个账号'}</h3>
      <div className="a4-desk__accounts"><span>Wangao.weibo.com</span><span>Wangao@163.com</span></div>
      {loginSucceeded ? <p role="status">登录成功。微博和邮箱记录现已展开，读完这段后继续进入王澳的微博。</p>
        : <>
          <label className="a4-reader__password-label" htmlFor="a4-shared-date">输入八位数字密码</label>{!ready && <small>请先分别核对两封邮件的日期</small>}
          <form className="a4-reader__login" onSubmit={event => {
            event.preventDefault();
            if (ready && !onLogin(password)) {
              setFailed(true);
              input.current?.select();
            }
          }}>
            <input ref={input} id="a4-shared-date" inputMode="numeric" autoComplete="off" maxLength={8}
              placeholder="八位数字密码" disabled={!ready} value={password} aria-invalid={failed}
              onChange={event => { setFailed(false); setPassword(event.target.value); }} />
            <button type="submit" disabled={!ready}>登录账号</button>
          </form>
          {failed && <p role="alert">密码不匹配，请重新核对邮件并输入八位数字。</p>}
          <button className="a4-desk__hint" type="button" disabled={hint >= hints.length} onClick={() => setHint(level => Math.min(hints.length, level + 1))}>
            {hint >= hints.length ? '已显示最后一级提示' : `查看下一级提示（${hint}/${hints.length}）`}
          </button>
          {hint > 0 && <p role="status" data-password-hint-level={hint}>{hints[hint - 1]}</p>}
        </>}
    </div>
  </section>;
}

export function DeskInbox({ final = false, onOpen }: { final?: boolean; onOpen: () => void }) {
  const inbox = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const node = inbox.current;
    if (!node || !final || typeof IntersectionObserver === 'undefined' ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    node.classList.add('a4-desk__blackout');
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        node.classList.replace('a4-desk__blackout', 'a4-desk__arrival');
        observer.disconnect();
      }
    }, { rootMargin: '0px 0px -40px 0px' });
    observer.observe(node);
    return () => {
      observer.disconnect();
      node.classList.remove('a4-desk__blackout', 'a4-desk__arrival');
    };
  }, [final]);
  const title = final ? '打开启明的最后一封邮件' : '打开这封邮件';
  const message = <div className="a4-desk__notification">
    <MailBar>{final ? '邮箱　/　新邮件' : 'Wangao@163.com　/　收件箱'}</MailBar>
    <div className="a4-desk__sender"><VisualIcon name="mail" size={24} />启明
      {!final && <time dateTime="2020-04-03T00:00">2020-04-03　00:00</time>}
    </div>
    <p>{final ? '关于王澳同学相关事项的说明' : 'VVaKe'}</p>
    <button type="button" onClick={onOpen}>{title}</button>
  </div>;
  return <section ref={inbox} className="a4-reader__interaction a4-desk__inbox" aria-label={final ? '打开最后一封邮件' : '打开 VVaKe 邮件'}>
    {final ? <Desktop>{message}</Desktop> : message}
  </section>;
}
