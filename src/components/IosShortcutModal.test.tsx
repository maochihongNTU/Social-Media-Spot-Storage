import React, { act } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { expect, it, describe, vi, beforeEach } from 'vitest';
import IosShortcutModal from './IosShortcutModal';

const { mockGetStatus, mockRotateToken } = vi.hoisted(() => ({
  mockGetStatus: vi.fn(),
  mockRotateToken: vi.fn(),
}));

vi.mock('@/app/actions', () => ({
  getShortcutTokenStatusAction: mockGetStatus,
  rotateShortcutTokenAction: mockRotateToken,
}));

describe('IosShortcutModal Component (Issue #3 Personal Token, Portal & Honest Clipboard UX)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetStatus.mockResolvedValue({
      hasToken: false,
      tokenPrefix: null,
      createdAt: null,
      lastUsedAt: null,
    });
    mockRotateToken.mockResolvedValue({
      ok: true,
      data: {
        rawToken: 'albo_sc_newtoken1234567890abcdef',
        tokenPrefix: 'albo_sc_newtok...',
        createdAt: '2026-12-07T15:00:00.000Z',
      },
    });
  });

  it('shows login requirement when unauthenticated and never displays hardcoded LAN IP', () => {
    render(<IosShortcutModal variant="button" isAuthenticated={false} />);
    const trigger = screen.getByRole('button', { name: /iPhone 捷徑手把手教學/i });
    expect(trigger).toBeInTheDocument();

    act(() => {
      fireEvent.click(trigger);
    });

    expect(screen.getByText(/手把手 iPhone 捷徑建立指南/i)).toBeInTheDocument();
    expect(screen.getByText(/需先登入以取得個人安全金鑰/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /前往登入/i })).toHaveAttribute('href', '/auth/login');
    expect(screen.queryByText(/192\.168\.68\.105/)).not.toBeInTheDocument();

    const shortcutsJumpLink = screen.getByRole('link', { name: /開啟 iPhone 捷徑 App/i });
    expect(shortcutsJumpLink).toHaveAttribute('href', 'shortcuts://create-shortcut');

    const closeBtn = screen.getByRole('button', { name: '✕' });
    act(() => {
      fireEvent.click(closeBtn);
    });
    expect(screen.queryByText(/手把手 iPhone 捷徑建立指南/i)).not.toBeInTheDocument();
  });

  it('allows authenticated user to generate personal Bearer token, copies headers, and clears token on close', async () => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });

    render(<IosShortcutModal variant="banner" isAuthenticated={true} />);
    const banner = screen.getByText(/手把手 iPhone 捷徑建立教學/i);

    await act(async () => {
      fireEvent.click(banner);
    });

    expect(screen.getByText(/個人捷徑安全金鑰/i)).toBeInTheDocument();
    expect(screen.getByText(/autoSave/i)).toBeInTheDocument();
    expect(screen.getAllByText(/取得詞典值/i).length).toBeGreaterThan(0);

    const generateBtn = screen.getByRole('button', { name: /產生個人金鑰/i });
    await act(async () => {
      fireEvent.click(generateBtn);
    });

    await waitFor(() => {
      expect(screen.getByText(/Bearer albo_sc_newtoken1234567890abcdef/i)).toBeInTheDocument();
    });

    const copyBearerBtn = screen.getByRole('button', { name: /複製 Bearer 金鑰/i });
    await act(async () => {
      fireEvent.click(copyBearerBtn);
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      'Bearer albo_sc_newtoken1234567890abcdef'
    );

    const copyApiBtn = screen.getByRole('button', { name: /複製 API 網址/i });
    await act(async () => {
      fireEvent.click(copyApiBtn);
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(2);

    // Close and reopen -> raw one-time token must be cleared
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '✕' }));
    });
    await act(async () => {
      fireEvent.click(banner);
    });
    expect(
      screen.queryByText(/Bearer albo_sc_newtoken1234567890abcdef/i)
    ).not.toBeInTheDocument();
  });

  it('shows honest error message when clipboard copy fails instead of fake success', async () => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockRejectedValue(new Error('NotAllowedError')),
      },
    });

    render(<IosShortcutModal variant="button" isAuthenticated={true} />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /iPhone 捷徑手把手教學/i }));
    });

    const copyApiBtn = screen.getByRole('button', { name: /複製 API 網址/i });
    await act(async () => {
      fireEvent.click(copyApiBtn);
    });

    expect(screen.getByText(/瀏覽器未允許自動複製/i)).toBeInTheDocument();
    expect(screen.queryByText(/✓ 已複製 API/i)).not.toBeInTheDocument();
  });
});
