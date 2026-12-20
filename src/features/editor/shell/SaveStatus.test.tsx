import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import bn from '@/../messages/bn.json';

import { SaveStatus } from './SaveStatus';

const status = vi.hoisted(() => ({ value: 'saved' as 'saved' | 'saving' | 'offline' }));
vi.mock('../useTreeSession', () => ({ useSaveStatus: () => status.value }));

function renderStatus(compact: boolean) {
  return render(
    <NextIntlClientProvider locale="bn" messages={bn}>
      <SaveStatus compact={compact} />
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe('SaveStatus', () => {
  it('shows the word in full size', () => {
    status.value = 'saved';
    renderStatus(false);
    expect(screen.getByText('সংরক্ষিত').className).toContain('truncate');
  });

  it('keeps "saved" for screen readers only when compact, but not the other states', () => {
    status.value = 'saved';
    renderStatus(true);
    expect(screen.getByRole('status').textContent).toBe('সংরক্ষিত');
    expect(screen.getByText('সংরক্ষিত').className).toBe('sr-only');
    cleanup();
    status.value = 'offline';
    renderStatus(true);
    expect(screen.getByText(/^অফলাইন/).className).toContain('truncate');
  });
});
