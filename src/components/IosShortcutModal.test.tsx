import React, { act } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { expect, it, describe, vi, beforeEach } from 'vitest';
import IosShortcutModal from './IosShortcutModal';

describe('IosShortcutModal Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders button trigger by default and opens modal with step-by-step instructions', () => {
    render(<IosShortcutModal variant="button" />);
    const trigger = screen.getByRole('button', { name: /iPhone 捷徑手把手教學/i });
    expect(trigger).toBeInTheDocument();

    // Modal is initially closed
    expect(screen.queryByText(/手把手 iPhone 捷徑建立指南/i)).not.toBeInTheDocument();

    // Click trigger to open modal
    act(() => {
      fireEvent.click(trigger);
    });
    expect(screen.getByText(/手把手 iPhone 捷徑建立指南/i)).toBeInTheDocument();

    // Assert shortcuts:// deep link
    const shortcutsJumpLink = screen.getByRole('link', { name: /開啟 iPhone 捷徑 App/i });
    expect(shortcutsJumpLink).toBeInTheDocument();
    expect(shortcutsJumpLink).toHaveAttribute('href', 'shortcuts://create-shortcut');

    // Close modal via close button
    const closeBtn = screen.getByRole('button', { name: '✕' });
    act(() => {
      fireEvent.click(closeBtn);
    });
    expect(screen.queryByText(/手把手 iPhone 捷徑建立指南/i)).not.toBeInTheDocument();
  });

  it('renders banner trigger when variant="banner" and copies API endpoint', async () => {
    // Mock navigator.clipboard
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });

    render(<IosShortcutModal variant="banner" />);
    const banner = screen.getByText(/手把手 iPhone 捷徑建立教學/i);
    expect(banner).toBeInTheDocument();

    act(() => {
      fireEvent.click(banner);
    });
    expect(screen.getByText(/手把手 iPhone 捷徑建立指南/i)).toBeInTheDocument();

    // Copy API button
    const copyBtn = screen.getByRole('button', { name: /複製 API 網址/i });
    expect(copyBtn).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(copyBtn);
    });

    expect(navigator.clipboard.writeText).toHaveBeenCalled();
  });
});
