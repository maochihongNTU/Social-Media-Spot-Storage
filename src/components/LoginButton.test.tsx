import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it, describe } from 'vitest';
import LoginButton from './LoginButton';

describe('LoginButton Component', () => {
  it('renders Google Login link pointing to /auth/login', () => {
    render(<LoginButton />);
    const googleLink = screen.getByRole('link', { name: /使用 Google 帳號登入/i });
    expect(googleLink).toBeInTheDocument();
    expect(googleLink).toHaveAttribute('href', '/auth/login');
  });

  it('does not render the removed 1-click demo button', () => {
    render(<LoginButton />);
    const demoLink = screen.queryByRole('link', { name: /免設定一鍵體驗登入/i });
    expect(demoLink).not.toBeInTheDocument();
  });
});
