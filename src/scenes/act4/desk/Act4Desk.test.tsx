import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeskInbox, DeskLogin } from './Act4Desk';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('hotel mail desk', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  beforeEach(() => {
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(async () => {
    await act(async () => { root.unmount(); });
    host.remove();
  });

  it('accepts either order and keeps the password behind both checks', async () => {
    const login = vi.fn(() => false);
    function Accounts() {
      const [checked, setChecked] = useState<string[]>([]);
      return <DeskLogin checked={checked} onCheck={id => setChecked(previous => [...previous, id])}
        onLogin={login} loginSucceeded={false} />;
    }
    await act(async () => { root.render(<Accounts />); });
    const [first, second] = host.querySelectorAll<HTMLButtonElement>('.a4-reader__mail button');
    const input = host.querySelector<HTMLInputElement>('#a4-shared-date')!;
    expect(input.disabled).toBe(true);
    await act(async () => { second.click(); });
    expect(document.activeElement).toBe(first);
    expect(input.disabled).toBe(true);
    await act(async () => { first.click(); });
    expect(input.disabled).toBe(false);
    expect(document.activeElement).toBe(input);
    await act(async () => { host.querySelector<HTMLButtonElement>('button[type="submit"]')!.click(); });
    expect(login).toHaveBeenCalledOnce();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('密码不匹配');
  });

  it('waits for the reader to open the notification and never previews the body', async () => {
    const open = vi.fn();
    await act(async () => { root.render(<DeskInbox final onOpen={open} />); });
    expect(open).not.toHaveBeenCalled();
    expect(host.textContent).toContain('关于王澳同学相关事项的说明');
    expect(host.textContent).not.toContain('无需继续核实');
    await act(async () => { host.querySelector<HTMLButtonElement>('button')!.click(); });
    expect(open).toHaveBeenCalledOnce();
  });
});
