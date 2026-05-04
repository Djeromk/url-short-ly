import { useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

interface ShortenResponse {
  shortUrl: string;
  code: string;
}

interface StatsResponse {
  code: string;
  originalUrl: string;
  clicks: number;
  createdAt: string;
}

export default function App() {
  const [url, setUrl] = useState('');
  const [result, setResult] = useState<ShortenResponse | null>(null);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleShorten() {
    setError('');
    setResult(null);
    setStats(null);
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/shorten`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message ?? 'Что-то пошло не так');
      }

      const data: ShortenResponse = await response.json();
      setResult(data);

      // Сразу загружаем статистику
      const statsResponse = await fetch(`${API_URL}/stats/${data.code}`);
      const statsData: StatsResponse = await statsResponse.json();
      setStats(statsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Неизвестная ошибка');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 600, margin: '60px auto', padding: '0 20px', fontFamily: 'sans-serif' }}>
      <h1>URL Shortener</h1>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input
          type="url"
          value={url}
          onChange={e => setUrl(e.target.value)}
          placeholder="https://example.com"
          style={{ flex: 1, padding: '8px 12px', fontSize: 16, borderRadius: 6, border: '1px solid #ccc' }}
          onKeyDown={e => e.key === 'Enter' && handleShorten()}
        />
        <button
          onClick={handleShorten}
          disabled={loading || !url}
          style={{ padding: '8px 20px', fontSize: 16, borderRadius: 6, cursor: 'pointer' }}
        >
          {loading ? 'Загрузка...' : 'Сократить'}
        </button>
      </div>

      {error && (
        <p style={{ color: 'red' }}>{error}</p>
      )}

      {result && (
        <div style={{ padding: 16, background: '#f0f9ff', borderRadius: 8, marginBottom: 16 }}>
          <p style={{ margin: 0, marginBottom: 8 }}>Короткая ссылка:</p>
          <a href={result.shortUrl} target="_blank" rel="noreferrer" style={{ fontSize: 18 }}>
            {result.shortUrl}
          </a>
        </div>
      )}

      {stats && (
        <div style={{ padding: 16, background: '#f9f9f9', borderRadius: 8 }}>
          <p style={{ margin: 0 }}>Переходов: <strong>{stats.clicks}</strong></p>
          <p style={{ margin: 0 }}>Создана: <strong>{new Date(stats.createdAt).toLocaleString('ru')}</strong></p>
          <p style={{ margin: 0, wordBreak: 'break-all' }}>
            Оригинал: <strong>{stats.originalUrl}</strong>
          </p>
        </div>
      )}
    </div>
  );
}
