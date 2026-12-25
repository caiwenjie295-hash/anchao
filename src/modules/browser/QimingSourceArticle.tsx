import type { ReactNode } from 'react';
import { VisualAvatar } from '../../components/VisualAvatar';
import type { BrowserPage } from '../../data/browserData';
import { forumAvatarForAuthor } from '../../data/visualIdentityData';
import { labeledEntries, parseForumPosts, type SiteIdentity } from './browserPresentation';

export const qimingOfficialPageId = 'PAGE_A2_T06_004';
export const qimingNewsPageIds = ['PAGE_A2_T06_008', 'PAGE_A2_T06_009'];
export const qimingForumPageIds = ['PAGE_A2_T06_006', 'PAGE_A2_T06_007'];

export function qimingSourceType(pageId: string) {
  if (pageId === qimingOfficialPageId) return 'center';
  if (qimingNewsPageIds.includes(pageId)) return 'news';
  if (qimingForumPageIds.includes(pageId)) return 'forum';
}

function qimingThread(page: BrowserPage) {
  const [firstPost, ...rest] = parseForumPosts(page);
  if (!firstPost) return { posts: [] };
  if (page.id === qimingForumPageIds[0]) {
    const text = [firstPost.text, ...rest.map((paragraph) => paragraph.text)].join('\n\n');
    return { posts: [{ ...firstPost, text }] };
  }
  // The last line of this archived follow-up summarizes the thread without a byline.
  const note = rest.pop()?.text;
  return { posts: [firstPost, ...rest], note };
}

export function QimingSourceArticle({ page, identity, kind, actions, renderProfileAction }: {
  page: BrowserPage;
  identity: SiteIdentity;
  kind: NonNullable<ReturnType<typeof qimingSourceType>>;
  actions: ReactNode;
  renderProfileAction?: (label: string) => ReactNode;
}) {
  const sections = kind === 'center' ? labeledEntries(page.body) : null;
  const thread = kind === 'forum' ? qimingThread(page) : null;
  const section = kind === 'center' ? '学员案例' : kind === 'forum' ? (identity.board ?? '经历交流') : '地方新闻';
  return <div className={`qiming-source qiming-source--${kind}`}>
    <div className={`qiming-source__masthead${kind === 'center' ? ' qiming-masthead' : ''}`}>
      <strong>{identity.name}</strong>
      <span>{kind === 'center' ? '网站存档' : identity.host}</span>
    </div>
    <div className="qiming-source__edition">
      <div className="qiming-source__main">
        <header className="qiming-source__headline">
          <p>{section}</p>
          <h1 tabIndex={-1}>{page.headline}</h1>
          <div className="qiming-source__byline">
            <time dateTime={page.publishedAt}>{page.publishedAt}</time>
            <span>{thread ? `${thread.posts.length} 条发言` : `来源 ${identity.name}`}</span>
          </div>
        </header>
        {thread ? <>
          <ol className="qiming-source__posts">
            {thread.posts.map((post, index) => {
              const avatar = forumAvatarForAuthor(post.author);
              return <li key={index}>
                <VisualAvatar className="qiming-source__avatar" fallbackIcon={avatar.icon} tone={avatar.tone} />
                <div>
                  <div className="qiming-source__post-name"><strong>{post.author}</strong>{post.date && <time dateTime={post.date}>{post.date}</time>}</div>
                  <p>{post.text}</p>
                </div>
              </li>;
            })}
          </ol>
          {thread.note && <p className="qiming-source__thread-note">{thread.note}</p>}
        </> : sections ? <>
          <div className="qiming-source__profiles">
            {sections.entries.map(({ label, text }) => <section key={label}>
              <h2>{label}</h2><p>{text}</p>
              {renderProfileAction?.(label)}
            </section>)}
          </div>
          <div className="qiming-source__prose">{sections.rest.map((line) => <p key={line}>{line}</p>)}</div>
        </> : <div className="qiming-source__prose">{page.body.map((line) => <p key={line}>{line}</p>)}</div>}
        {actions && <div className="qiming-source__actions">{actions}</div>}
      </div>
      {kind === 'news' && <aside className="qiming-source__archive" aria-label="档案信息">
        <strong>旧闻档案</strong>
        <p>{identity.name}</p>
        <time dateTime={page.publishedAt}>{page.publishedAt}</time>
      </aside>}
    </div>
  </div>;
}
