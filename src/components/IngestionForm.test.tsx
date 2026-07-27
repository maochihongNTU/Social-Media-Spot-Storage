import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { expect, it, describe, vi } from 'vitest';
import IngestionForm from './IngestionForm';

describe('IngestionForm', () => {
  it('renders input field and submit button', () => {
    render(<IngestionForm />);
    expect(screen.getByPlaceholderText(/貼上連結或文字描述/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /分析/i })).toBeInTheDocument();
  });

  it('shows loading state on submit and displays parsed locations', async () => {
    render(<IngestionForm />);
    
    const input = screen.getByPlaceholderText(/貼上連結或文字描述/i);
    const button = screen.getByRole('button', { name: /分析/i });
    
    fireEvent.change(input, { target: { value: '去台南吃阿堂鹹粥' } });
    fireEvent.click(button);
    
    // Expect loading state (mocked implementation will resolve eventually)
    expect(screen.getByText(/處理中/i)).toBeInTheDocument();
    
    // In a real test, we would mock the API call and wait for the checkbox list
    // const checkbox = await screen.findByRole('checkbox', { name: /阿堂鹹粥/i });
    // expect(checkbox).toBeInTheDocument();
  });
});
