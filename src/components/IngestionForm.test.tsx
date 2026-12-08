import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { expect, it, describe, vi, beforeEach } from 'vitest';
import IngestionForm from './IngestionForm';

const { mockAnalyzeSocialMediaPostAction, mockSavePlaces } = vi.hoisted(() => {
  const mockAnalyzeSocialMediaPostAction = vi.fn();
  const mockSavePlaces = vi.fn();
  return { mockAnalyzeSocialMediaPostAction, mockSavePlaces };
});

vi.mock('../app/actions', () => ({
  analyzeSocialMediaPostAction: mockAnalyzeSocialMediaPostAction,
  savePlaces: mockSavePlaces,
}));

describe('IngestionForm User Interactions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders input field, sample buttons, and image upload area', () => {
    render(<IngestionForm />);
    expect(screen.getByPlaceholderText(/貼文文字並貼在此處/i)).toBeInTheDocument();
    expect(screen.getByText(/填入台南美食範例/i)).toBeInTheDocument();
    expect(screen.getByText(/點擊選擇照片/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /開始 AI 分析/i })).toBeInTheDocument();
  });

  it('fills text when clicking the preset sample button', () => {
    render(<IngestionForm />);
    const sampleBtn = screen.getByText(/填入台南美食範例/i);
    fireEvent.click(sampleBtn);

    const textarea = screen.getByPlaceholderText(/貼文文字並貼在此處/i) as HTMLTextAreaElement;
    expect(textarea.value).toContain('台南必吃私房美食清單');
    expect(textarea.value).toContain('文章牛肉湯');
  });

  it('shows error if submitted with empty text and no image', async () => {
    render(<IngestionForm />);
    const submitBtn = screen.getByRole('button', { name: /開始 AI 分析/i });
    fireEvent.click(submitBtn);

    expect(screen.getByText(/請先輸入貼文文字或上傳截圖/i)).toBeInTheDocument();
    expect(mockAnalyzeSocialMediaPostAction).not.toHaveBeenCalled();
  });

  it('processes text, renders results with badges, and allows saving to collection', async () => {
    const onPlacesSaved = vi.fn();
    mockAnalyzeSocialMediaPostAction.mockResolvedValueOnce({
      ok: true,
      places: [
        {
          place_id: 'p1',
          name: '文章牛肉湯',
          lat: 22.99,
          lng: 120.17,
          formatted_address: '台南市安平區安平路300號',
          rating: 4.6,
          category: '美食',
          recommended_items: ['特選牛肉湯', '牛肉燥飯'],
        },
      ],
    });
    mockSavePlaces.mockResolvedValueOnce({ success: true });

    render(<IngestionForm onPlacesSaved={onPlacesSaved} />);

    const sampleBtn = screen.getByText(/填入台南美食範例/i);
    fireEvent.click(sampleBtn);

    const submitBtn = screen.getByRole('button', { name: /開始 AI 分析/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText('文章牛肉湯')).toBeInTheDocument();
    });

    expect(screen.getByText(/⭐ 4.6/i)).toBeInTheDocument();
    expect(screen.getByText('特選牛肉湯')).toBeInTheDocument();
    expect(screen.getByText('牛肉燥飯')).toBeInTheDocument();

    const saveBtn = screen.getByText(/確認儲存所選的 1 個地點/i);
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(mockSavePlaces).toHaveBeenCalledTimes(1);
      expect(onPlacesSaved).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText(/成功儲存地點！已同步至您的景點收藏庫/i)).toBeInTheDocument();
  });

  it('displays descriptive error message if savePlaces fails', async () => {
    mockAnalyzeSocialMediaPostAction.mockResolvedValueOnce({
      ok: true,
      places: [
        {
          place_id: 'p1',
          name: '文章牛肉湯',
          lat: 22.99,
          lng: 120.17,
          formatted_address: '台南市安平區安平路300號',
        },
      ],
    });
    mockSavePlaces.mockRejectedValueOnce(new Error('請先登入後再儲存景點'));

    render(<IngestionForm />);
    fireEvent.click(screen.getByText(/填入台南美食範例/i));
    fireEvent.click(screen.getByRole('button', { name: /開始 AI 分析/i }));

    await waitFor(() => {
      expect(screen.getByText('文章牛肉湯')).toBeInTheDocument();
    });

    const saveBtn = screen.getByText(/確認儲存所選的 1 個地點/i);
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(screen.getByText(/請先登入後再儲存景點/i)).toBeInTheDocument();
    });
  });

  it('displays production-safe structured rate limit error from analyzeSocialMediaPostAction', async () => {
    mockAnalyzeSocialMediaPostAction.mockResolvedValueOnce({
      ok: false,
      error: '操作過於頻繁，請於 45 秒後再試',
    });

    render(<IngestionForm />);
    fireEvent.click(screen.getByText(/填入台南美食範例/i));
    fireEvent.click(screen.getByRole('button', { name: /開始 AI 分析/i }));

    await waitFor(() => {
      expect(screen.getByText(/操作過於頻繁，請於 45 秒後再試/i)).toBeInTheDocument();
    });
  });
});
