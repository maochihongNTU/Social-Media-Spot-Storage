'use client';
import React, { useState } from 'react';

export default function IngestionForm() {
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // TODO: Implement API call
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <textarea 
        placeholder="貼上連結或文字描述"
        className="border p-2 rounded"
      />
      <button type="submit" className="bg-blue-500 text-white p-2 rounded">
        {loading ? '處理中...' : '分析'}
      </button>
    </form>
  );
}
