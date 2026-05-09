import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { UrlService } from './url.service';
import { Url } from './url.entity';
import { RedisService } from '../redis/redis.service';

// Мокаем nanoid — всегда возвращает предсказуемый код
jest.mock('nanoid', () => ({
  nanoid: jest.fn(() => 'abc12345'),
}));

describe('UrlService', () => {
  let service: UrlService;
  let urlRepository: jest.Mocked<Repository<Url>>;
  let redisService: jest.Mocked<RedisService>;

  const mockUrl: Url = {
    id: 1,
    code: 'abc12345',
    originalUrl: 'https://example.com',
    clicks: 0,
    createdAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UrlService,
        {
          provide: getRepositoryToken(Url),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            findOne: jest.fn(),
            increment: jest.fn(),
          },
        },
        {
          provide: RedisService,
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<UrlService>(UrlService);
    urlRepository = module.get(getRepositoryToken(Url));
    redisService = module.get(RedisService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── shorten ───────────────────────────────────────────────────────────────

  describe('shorten()', () => {
    it('создаёт запись в БД и кладёт в Redis', async () => {
      urlRepository.create.mockReturnValue(mockUrl);
      urlRepository.save.mockResolvedValue(mockUrl);
      redisService.set.mockResolvedValue(undefined);

      const code = await service.shorten('https://example.com');

      expect(code).toBe('abc12345');
      expect(urlRepository.create).toHaveBeenCalledWith({
        code: 'abc12345',
        originalUrl: 'https://example.com',
      });
      expect(urlRepository.save).toHaveBeenCalledWith(mockUrl);
      expect(redisService.set).toHaveBeenCalledWith(
        'abc12345',
        'https://example.com',
        86400,
      );
    });

    it('возвращает именно сгенерированный код', async () => {
      urlRepository.create.mockReturnValue(mockUrl);
      urlRepository.save.mockResolvedValue(mockUrl);
      redisService.set.mockResolvedValue(undefined);

      const result = await service.shorten('https://google.com');
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });
  });

  // ─── findOriginalUrl ────────────────────────────────────────────────────────

  describe('findOriginalUrl()', () => {
    it('возвращает URL из Redis (cache hit) и инкрементирует клики', async () => {
      redisService.get.mockResolvedValue('https://example.com');
      urlRepository.increment.mockResolvedValue({ affected: 1 } as any);

      const result = await service.findOriginalUrl('abc12345', { ip: '127.0.0.1', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', referrer: 'https://example.com' });

      expect(result).toBe('https://example.com');
      expect(redisService.get).toHaveBeenCalledWith('abc12345');
      // БД не должна была запрашиваться
      expect(urlRepository.findOne).not.toHaveBeenCalled();
      // Клики инкрементируются асинхронно
      expect(urlRepository.increment).toHaveBeenCalledWith(
        { code: 'abc12345' },
        'clicks',
        1,
      );
    });

    it('достаёт URL из БД при cache miss и кэширует его', async () => {
      redisService.get.mockResolvedValue(null);
      urlRepository.findOne.mockResolvedValue(mockUrl);
      redisService.set.mockResolvedValue(undefined);
      urlRepository.increment.mockResolvedValue({ affected: 1 } as any);

      const result = await service.findOriginalUrl('abc12345', { ip: '127.0.0.1', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', referrer: 'https://example.com' });

      expect(result).toBe('https://example.com');
      expect(urlRepository.findOne).toHaveBeenCalledWith({
        where: { code: 'abc12345' },
      });
      expect(redisService.set).toHaveBeenCalledWith(
        'abc12345',
        'https://example.com',
        86400,
      );
      expect(urlRepository.increment).toHaveBeenCalled();
    });

    it('бросает NotFoundException если кода нет ни в Redis ни в БД', async () => {
      redisService.get.mockResolvedValue(null);
      urlRepository.findOne.mockResolvedValue(null);

      await expect(service.findOriginalUrl('nonexistent', { ip: '127.0.0.1', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', referrer: 'https://example.com' })).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.findOriginalUrl('nonexistent', { ip: '127.0.0.1', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', referrer: 'https://example.com' })).rejects.toThrow(
        'nonexistent',
      );
    });
  });
});
