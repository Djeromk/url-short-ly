import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { UrlController } from './url.controller';
import { UrlService } from './url.service';

describe('UrlController', () => {
  let controller: UrlController;
  let urlService: jest.Mocked<UrlService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UrlController],
      providers: [
        {
          provide: UrlService,
          useValue: {
            shorten: jest.fn(),
            findOriginalUrl: jest.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<UrlController>(UrlController);
    urlService = module.get(UrlService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── POST /shorten ──────────────────────────────────────────────────────────

  describe('shorten()', () => {
    it('возвращает shortUrl и code', async () => {
      urlService.shorten.mockResolvedValue('abc12345');

      const result = await controller.shorten({ url: 'https://example.com' });

      expect(result).toEqual({
        shortUrl: 'http://localhost:3000/abc12345',
        code: 'abc12345',
      });
      expect(urlService.shorten).toHaveBeenCalledWith('https://example.com');
    });

    it('пробрасывает ошибку из сервиса', async () => {
      urlService.shorten.mockRejectedValue(new Error('DB error'));

      await expect(
        controller.shorten({ url: 'https://example.com' }),
      ).rejects.toThrow('DB error');
    });
  });

  // ─── GET /:code ─────────────────────────────────────────────────────────────

  describe('redirect()', () => {
    it('делает 302-редирект на оригинальный URL', async () => {
      urlService.findOriginalUrl.mockResolvedValue('https://example.com');

      const mockRes = {
        status: jest.fn().mockReturnThis(),
        redirect: jest.fn().mockReturnThis(),
      };

      await controller.redirect('abc12345', mockRes as any);

      expect(urlService.findOriginalUrl).toHaveBeenCalledWith('abc12345');
      expect(mockRes.status).toHaveBeenCalledWith(302);
      expect(mockRes.redirect).toHaveBeenCalledWith('https://example.com');
    });

    it('пробрасывает NotFoundException если код не найден', async () => {
      urlService.findOriginalUrl.mockRejectedValue(
        new NotFoundException('Ссылка с кодом xyz не найдена'),
      );

      const mockRes = {
        status: jest.fn().mockReturnThis(),
        redirect: jest.fn(),
      };

      await expect(
        controller.redirect('xyz', mockRes as any),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
